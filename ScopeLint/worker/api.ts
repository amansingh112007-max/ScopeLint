import { projectSchema } from "../lib/engine";
import {
  generate,
  validKey,
  send,
  fail,
  probeText,
  DEFAULT_MODEL,
} from "../lib/provider";
import { z } from "zod";
const modelName = (env: Cloudflare.Env) => env.GEMINI_MODEL || DEFAULT_MODEL;
async function read(req: Request, limit: number) {
  if (Number(req.headers.get("content-length")) > limit) throw Error();
  const reader = req.body!.getReader();
  let length = 0,
    text = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
      await reader.cancel();
      throw Error();
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}
export async function api(req: Request, env: Cloudflare.Env) {
  const url = new URL(req.url);
  const owner =
    req.headers.get("oai-authenticated-user-id") ||
    (import.meta.env?.DEV ? "preview-user" : "");
  if (!owner) return fail(401);
  const db = env.DB!;
  if (
    req.headers.get("x-scopelint") !== "workspace" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail(403);
  if (req.method === "GET" && url.pathname === "/api/config")
    return send({ ai: !!env.GEMINI_API_KEY, model: modelName(env) });
  if (req.method === "GET" && url.pathname === "/api/projects") {
    const id = url.searchParams.get("id");
    if (id) {
      const result = await db
        .prepare("SELECT body FROM projects WHERE owner=? AND id=?")
        .bind(owner, id)
        .first<string>("body");
      return result ? send(JSON.parse(result)) : fail(404);
    }
    return send(
      (
        await db
          .prepare(
            "SELECT id,name,updated FROM projects WHERE owner=? ORDER BY updated DESC LIMIT 100",
          )
          .bind(owner)
          .all()
      ).results,
    );
  }
  if (
    req.method !== "POST" ||
    req.headers.get("origin") !== url.origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return fail(403);
  let body;
  try {
    body = await read(req, 240000);
  } catch {
    return fail(400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return fail(400);
  if (url.pathname === "/api/remove") {
    const id = z.string().uuid().safeParse(body.id);
    if (!id.success) return fail(400);
    await db
      .prepare("DELETE FROM projects WHERE owner=? AND id=?")
      .bind(owner, id.data)
      .run();
    return send({ ok: true });
  }
  if (url.pathname === "/api/projects") {
    const parsed = projectSchema.safeParse(body);
    if (!parsed.success) return fail(400);
    const p = parsed.data;
    if (
      p.items.some(
        (i) => i.quote && (i.pos < 0 || !p.source.startsWith(i.quote, i.pos)),
      )
    )
      return fail(400);
    const ok = await db
      .prepare(
        "INSERT INTO projects(owner,id,name,body,updated) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM projects WHERE owner=? AND id<>?)<100 ON CONFLICT(owner,id) DO UPDATE SET body=excluded.body,name=excluded.name,updated=excluded.updated",
      )
      .bind(owner, p.id, p.name, JSON.stringify(p), Date.now(), owner, p.id)
      .run();
    return ok.meta.changes ? send({ ok: true }) : fail(409);
  }
  const probe = url.pathname === "/api/gemini-test";
  const direct = url.pathname === "/api/gemini-direct";
  if (!probe && !direct && url.pathname !== "/api/analyze") return fail(404);
  // Only reserve quota and provide the model for a personal, direct call.
  // Never accept a prompt or a key on the reservation route.
  if (
    direct &&
    (env.GEMINI_API_KEY || Object.keys(body).some((k) => k !== "consent"))
  )
    return fail(400, "config");
  const localKey = body?.sessionKey;
  if (localKey !== undefined && !validKey(localKey)) return fail(400, "key");
  const key = env.GEMINI_API_KEY || localKey;
  if (!direct && !key) return fail(400, "missing");
  if (probe || direct) body = { source: probeText, consent: body.consent };
  const input = z
    .object({
      source: z.string().trim().min(1).max(20000),
      consent: z.literal(true),
    })
    .safeParse(body);
  if (!input.success) return fail(400);
  const used = await db
    .prepare(
      "INSERT INTO limits(owner,bucket,used) VALUES(?,?,1) ON CONFLICT(owner) DO UPDATE SET used=CASE WHEN limits.bucket=excluded.bucket THEN limits.used+1 ELSE 1 END,bucket=excluded.bucket RETURNING used",
    )
    .bind(owner, Math.floor(Date.now() / 3600000))
    .first<number>("used");
  if (!used || used > 20) return fail(429, "limit");
  const model = modelName(env);
  if (!/^[\w.-]{1,96}$/.test(model)) return fail(503, "model");
  if (direct) return send({ model });
  return generate(
    input.data.source,
    key,
    model,
    probe,
    body.includeModel === true,
  );
}
