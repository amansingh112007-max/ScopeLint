Uint8Array.prototype.toHex ??= function () {
  return Array.from(this, (x) => x.toString(16).padStart(2, "0")).join("");
};
// Run both the PDF facade and parser inside a disposable, time-limited worker.
import * as parser from "./pdf.worker.min.mjs";
import * as pdf from "./pdf.min.mjs";
globalThis.pdfjsWorker = parser;
self.onmessage = async (e) => {
  try {
    const task = pdf.getDocument({
      data: e.data,
      isEvalSupported: false,
      useWorkerFetch: false,
      useSystemFonts: false,
      disableFontFace: true,
      useWasm: false,
      stopAtErrors: true,
    });
    task.onPassword = () =>
      self.postMessage({ error: "Please choose an unencrypted PDF." });
    const doc = await task.promise;
    if (doc.numPages > 25) throw Error("Please limit PDFs to 25 pages.");
    let text = "";
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      for (const part of content.items) {
        if ("str" in part) text += part.str + (part.hasEOL ? "\n" : " ");
        if (text.trim().length > 20000)
          throw Error("Choose a shorter file (20,000 characters maximum).");
      }
      text += "\n\n";
      page.cleanup();
    }
    self.postMessage({ text: text.trim() });
  } catch (e) {
    self.postMessage({
      error: /^Please limit|^Choose a shorter/.test(e.message)
        ? e.message
        : "Cannot read this PDF. Try a text-based PDF or paste the text.",
    });
  }
};
