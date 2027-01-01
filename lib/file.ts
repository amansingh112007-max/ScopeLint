export async function readFile(file: File) {
  if (!file.size || file.size > 3000000)
    throw Error("Choose a nonempty file up to 3 MB.");
  if (!/\.(txt|pdf)$/i.test(file.name))
    throw Error("Choose a TXT or text-based PDF file.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  if (pdf !== /\.pdf$/i.test(file.name))
    throw Error("The file contents do not match its extension.");
  let text = "";
  if (pdf) {
    text = await new Promise<string>((resolve, reject) => {
      const worker = new Worker("/extract.js", { type: "module" });
      const finish = (error?: string, result?: string) => {
        clearTimeout(timer);
        worker.terminate();
        if (error) reject(Error(error));
        else resolve(result || "");
      };
      const timer = setTimeout(
        () => finish("PDF timeout. Paste the text instead."),
        12000,
      );
      worker.onmessage = (e) => {
        if (typeof e.data.text === "string" || e.data.error)
          finish(e.data.error, e.data.text);
      };
      worker.onerror = () =>
        finish("PDF parser unavailable. Paste the text instead.");
      worker.postMessage(bytes, [bytes.buffer]);
    });
  } else {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes).trim();
    } catch {
      throw Error("Please choose a UTF-8 text file.");
    }
  }
  if (!text || /[\x00-\x08\x0e-\x1f]/.test(text))
    throw Error(
      "No readable text found. Scans and binary files are not supported.",
    );
  if (text.length > 20000)
    throw Error("Choose a shorter file (20,000 characters maximum).");
  return text.replace(/\r\n?/g, "\n");
}
export function redact(s: string) {
  return s
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/(?:\+?\d[\d ().-]{7,}\d)/g, "[number]")
    .replace(
      /\b(password|api[_ -]?key|secret|token)\s*[:=]\s*\S+/gi,
      "$1: [hidden]",
    );
}
export async function api<T = unknown>(
  path: string,
  data?: unknown,
): Promise<T> {
  const isAI = path === "analyze" || path === "gemini-test";
  const seconds = isAI ? 90 : 28;
  let r: Response;
  try {
    r = await fetch("/api/" + path, {
      method: data ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        "X-ScopeLint": "workspace",
      },
      body: data ? JSON.stringify(data) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(seconds * 1000),
    });
    return await readReply<T>(r);
  } catch (e) {
    if (e instanceof Error && ["TimeoutError", "AbortError"].includes(e.name))
      throw Error(
        path === "gemini-direct"
          ? "ScopeLint’s session and quota check timed out (28 seconds). Google has not been called. Refresh the workspace."
          : isAI
            ? "ScopeLint’s server did not finish the AI request within 90 seconds. Use Direct to Google with your personal key."
            : "ScopeLint’s database or session request timed out after 28 seconds.",
      );
    if (e instanceof TypeError)
      throw Error(
        path === "gemini-direct"
          ? "Could not complete ScopeLint’s quota check. Google has not been called. Refresh the workspace."
          : "Could not reach ScopeLint’s server. Check your network.",
      );
    throw e;
  }
}
export async function readReply<T>(r: Response): Promise<T> {
  if (!r.ok) {
    const meta = (await r.json().catch(() => null)) as {
      code?: string;
      status?: number;
      seconds?: number;
      deadline?: number;
      model?: string;
      providerStatus?: number;
    } | null;
    const model =
      typeof meta?.model === "string" &&
      /^gemini-[a-z0-9.-]{1,90}$/.test(meta.model)
        ? " (" + meta.model + ")"
        : "";
    const deadline =
      meta?.deadline === 75 || meta?.deadline === 90
        ? meta.deadline + " seconds"
        : "the request deadline";
    const elapsed =
      typeof meta?.seconds === "number" &&
      meta.seconds >= 0 &&
      meta.seconds < 1000
        ? " after " + meta.seconds + "s"
        : "";
    const message: Record<string, string> = {
      access:
        "Gemini denied access. Check the key permissions and project settings.",
      key: "Gemini key rejected. Check for missing characters or an expired key.",
      missing: "Connect Gemini before running an AI review.",
      limit:
        "This account reached 20 Gemini requests this hour. Try again next hour.",
      quota: "Google’s Gemini quota was reached. Check usage in AI Studio.",
      model: "The configured model is unavailable. Check GEMINI_MODEL.",
      request: "Google rejected the request. Check model and key settings.",
      timeout:
        "ScopeLint stopped waiting for Google after " +
        deadline +
        model +
        ". The request may still have run at Google. Try once more later or use local analysis.",
      google_timeout:
        "Google returned HTTP " +
        (meta?.providerStatus === 408 ? 408 : 504) +
        elapsed +
        model +
        ". Google’s deadline expired. Try again later.",
      format: "Gemini returned an unreadable result. Try the request again.",
      config:
        "Connection settings changed. Reload ScopeLint before trying again.",
      upstream:
        "ScopeLint’s server could not connect to Google" +
        elapsed +
        model +
        ". For a personal key, choose Direct to Google.",
      browser_network:
        "This browser couldn’t connect directly to Google" +
        elapsed +
        model +
        ". Check your network or choose Via ScopeLint.",
      overloaded:
        "Gemini is temporarily unavailable (503). Wait a minute before trying again.",
      provider: "Google returned an internal error (500). Try again later.",
      gateway:
        "The Gemini request returned HTTP " +
        (Number.isInteger(meta?.status) ? meta?.status : "error") +
        ". Check the connection method.",
      evidence:
        "Gemini replied but failed the sample evidence check. Try again.",
      empty: "Gemini returned no findings.",
      incomplete:
        "Gemini could not complete this analysis. Try a shorter, redacted request.",
    };
    if (meta?.code && Object.hasOwn(message, meta.code))
      throw Error(message[meta.code]);
    throw Error(
      r.status === 429
        ? "Hourly AI limit reached."
        : r.status === 409
          ? "Saved project limit reached."
          : r.status === 401
            ? "Sign in to access saved projects."
            : "Service unavailable.",
    );
  }
  return r.json() as Promise<T>;
}
