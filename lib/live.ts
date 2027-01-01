import { api, readReply } from "./file";
import {
  generate,
  validKey,
  probeText,
  DIRECT_TIMEOUT_MS,
  PROXY_TIMEOUT_MS,
} from "./provider";
import { analyze, projectSchema, questions, type Candidate } from "./engine";
import { markdown } from "./brief";

export const testSource = probeText;
export type Proof = {
  model: string;
  quote: string;
  count: number;
  report?: string[];
  direct?: boolean;
};

async function fromBrowser<T>(
  source: string,
  key: string | undefined,
  probe: boolean,
  progress: (stage: string) => void,
) {
  if (!validKey(key))
    throw Error("Check your Gemini key and paste the complete value.");
  if (!source.trim() || source.length > 20000)
    throw Error("Enter 1 to 20,000 characters.");
  progress("Checking your ScopeLint session and quota");
  const { model } = await api<{ model: string }>("gemini-direct", {
    consent: true,
  });
  if (!model) throw Error("No model was configured.");
  progress(
    "Waiting for " + model + " (up to " + DIRECT_TIMEOUT_MS / 1000 + "s)",
  );
  return readReply<T>(await generate(source, key, model, probe, true, true));
}
export async function testConnection(
  sessionKey: string | undefined,
  direct: boolean,
  progress: (stage: string) => void = () => {},
) {
  return direct
    ? fromBrowser<Proof>(testSource, sessionKey, true, progress)
    : (progress(
        "Waiting for Gemini via ScopeLint (up to " +
          PROXY_TIMEOUT_MS / 1000 +
          "s)",
      ),
      api<Proof>("gemini-test", { sessionKey, consent: true }));
}
export async function geminiReview(
  source: string,
  sessionKey?: string,
  direct = false,
  progress: (stage: string) => void = () => {},
) {
  if (direct)
    return fromBrowser<{ model: string; findings: Candidate[] }>(
      source,
      sessionKey,
      false,
      progress,
    );
  progress(
    "Waiting for Gemini via ScopeLint (up to " + PROXY_TIMEOUT_MS / 1000 + "s)",
  );
  const response = await api<{ model: string; findings: Candidate[] }>(
    "analyze",
    {
      consent: true,
      source,
      sessionKey,
      includeModel: true,
    },
  );
  if (!response.model || !response.findings?.length)
    throw Error("Gemini returned no findings.");
  return response;
}

// Exercise the same authenticated routes as a manual review, never the local fallback.
export async function testReview(
  sessionKey: string | undefined,
  progress: (stage: string) => void,
  direct = false,
): Promise<Proof> {
  const source = testSource;
  const report: string[] = [];
  const { model, findings } = await geminiReview(
    source,
    sessionKey,
    direct,
    progress,
  );
  report.push("Gemini returned " + findings.length + " findings");
  progress("Checking the source");
  const match = (kind: string, phrase: string) =>
    findings.find(
      (f) =>
        f.kind === kind && source.includes(f.quote) && f.quote.includes(phrase),
    );
  const payment = match("Supported", "pay online");
  const exclusion = match("Excluded", "delivery");
  if (!payment || !exclusion)
    throw Error(
      "Gemini replied but did not correctly quote both the payment requirement and delivery exclusion.",
    );
  const items = analyze(source, findings);
  const pay = items.find(
    (i) => i.kind === "Supported" && i.gemini && i.quote.includes("pay online"),
  );
  const delivery = items.find(
    (i) => i.kind === "Excluded" && i.gemini && i.quote.includes("delivery"),
  );
  const question = questions(items).find((i) => i.title === "Payment provider");
  if (
    !pay ||
    !delivery ||
    !question ||
    items.some((i) => i.approved || i.verified)
  )
    throw Error("Evidence, exclusion or review status check failed.");
  report.push("Matched payment and delivery to the source");
  // Simulated reviewer actions are confined to this synthetic draft.
  pay.verified = true;
  delivery.verified = true;
  question.answer = "Use the sandbox payment provider.";
  const id = crypto.randomUUID();
  const name = "ScopeLint test " + id.slice(0, 8);
  const draft = projectSchema.parse({
    id,
    name,
    source,
    items,
    model,
    ai: true,
    version: 1,
    demo: true,
    filename: "Synthetic test",
  });
  const path = "projects?id=" + id;
  try {
    progress("Saving and reopening a temporary draft");
    await api("projects", draft);
    const restored = projectSchema.parse(await api(path));
    if (JSON.stringify(restored) !== JSON.stringify(draft))
      throw Error("The reopened draft differs from the test draft.");
    report.push("Saved and reopened the private draft");
    progress("Checking the exported brief");
    const brief = markdown(restored);
    if (
      ![
        "## Verified requirements",
        "## Verified exclusions",
        "## Decisions recorded",
        question.answer,
        ...source.split(". ").map((x) => x.trim()),
      ].every((t) => brief.includes(t)) ||
      brief.includes("client approval recorded")
    )
      throw Error(
        "The exported brief did not preserve the expected evidence and decision.",
      );
    report.push("Verified the Markdown brief and recorded answer");
  } finally {
    progress("Removing the temporary draft");
    try {
      await api("remove", { id });
      const confirmation = await api<{ id: string }[]>("projects");
      if (confirmation.some((p) => p.id === id)) throw Error();
    } catch {
      throw Error(
        "Could not confirm cleanup. Check your saved projects for " +
          name +
          ".",
      );
    }
  }
  report.push("Confirmed removal of the test draft");
  return { model, quote: payment.quote, count: findings.length, report };
}
