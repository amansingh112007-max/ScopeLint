"use client";
import { useEffect, useRef, useState } from "react";
import {
  X,
  Upload,
  ScanText,
  ShieldCheck,
  TriangleAlert,
  LoaderCircle,
  FileText,
  Sparkles,
  Check,
  EyeOff,
} from "lucide-react";
import { constraints, snapshot } from "../lib/planning";
import { geminiReview } from "../lib/live";
import { redact, readFile } from "../lib/file";
import {
  examples,
  analyze,
  kinds,
  levels,
  checkClaim,
  supported,
  type Item,
  type Project,
  type Kind,
  type Risk,
  type Candidate,
} from "../lib/engine";

export function Modal({
  title,
  close,
  children,
  busy = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) close();
      }}
    >
      <div className="dialogbox">
        <div className="between">
          <h2>{title}</h2>
          <button
            className="icon"
            disabled={busy}
            onClick={close}
            aria-label="Close"
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Import({
  p,
  close,
  done,
  enabled,
  getSessionKey,
  direct,
  preferAI,
  connect,
}: {
  p?: Project;
  close: () => void;
  done: (p: Project, msg: string) => void;
  enabled: boolean;
  getSessionKey: () => string | undefined;
  direct: boolean;
  preferAI: boolean;
  connect: () => void;
}) {
  const [name, N] = useState(p?.name || ""),
    [text, T] = useState(p?.source || ""),
    [file, F] = useState(p?.filename || "Pasted text"),
    [error, E] = useState(""),
    [busy, B] = useState(""),
    [overrideAI, A] = useState<boolean>();
  const ai = enabled && (overrideAI ?? preferAI);
  const input = useRef<HTMLInputElement>(null);
  async function load(f: File) {
    B("Reading file");
    E("");
    try {
      const t = await readFile(f);
      T(t);
      F(f.name.slice(-160));
      if (!name) N(f.name.replace(/\.\w+$/, "").slice(0, 80));
    } catch (err) {
      E((err as Error).message);
    } finally {
      B("");
    }
  }
  async function run() {
    if (busy) return;
    const source = text.trim();
    if (p && source === p.source && !ai) {
      done({ ...p, name: name.trim() }, "Project updated");
      return;
    }
    B("Analyzing");
    let model: string | undefined,
      extra: Candidate[] = [],
      fallback = "";
    if (ai)
      try {
        const result = await geminiReview(source, getSessionKey(), direct, B);
        extra = result.findings;
        model = result.model;
      } catch (err) {
        fallback = (err as Error).message;
      }
    const items = analyze(source, extra);
    done(
      {
        id: crypto.randomUUID(),
        name: name.trim(),
        source,
        filename: file,
        items,
        demo: false,
        version: p ? p.version + 1 : 1,
        baseline: p ? (p.baseline ?? snapshot(p)) : undefined,
        estimates:
          p?.estimates &&
          constraints(p.source).currency !== constraints(source).currency
            ? { ...p.estimates, rate: undefined }
            : p?.estimates,
        ai: !!model,
        fallback: fallback ? true : undefined,
        model,
      },
      fallback
        ? fallback + " Showing local results."
        : (ai ? "Gemini review complete" : "Local analysis complete") +
            " · " +
            items.length +
            " findings",
    );
  }
  const sensitive = redact(text) !== text;
  return (
    <Modal
      title={p ? "Edit source" : "New project"}
      close={close}
      busy={!!busy}
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <label>
          Project name
          <input
            placeholder="e.g. Café ordering app"
            value={name}
            maxLength={80}
            onChange={(e) => N(e.target.value)}
            required
          />
        </label>
        <div>
          <div className="between">
            <strong>Client request</strong>
            <div className="inline">
              <input
                type="file"
                ref={input}
                hidden
                accept=".txt,.pdf"
                onChange={(e) => {
                  if (e.target.files?.[0]) load(e.target.files[0]);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                className="link"
                disabled={!!busy}
                onClick={() => input.current?.click()}
              >
                <Upload />
                Import file
              </button>
            </div>
          </div>
          <textarea
            aria-label="Client request"
            rows={8}
            placeholder="Paste a chat, email or meeting notes, or drop a TXT or PDF here…"
            maxLength={20000}
            required
            value={text}
            disabled={!!busy}
            onChange={(e) => {
              T(e.target.value);
              E("");
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]);
            }}
          />
          <div className="between meta">
            <span>
              {file === "Pasted text" ? "TXT or text PDF · 3 MB max" : file}
            </span>
            {text.length.toLocaleString("en-US")} / 20,000
          </div>
        </div>
        {!p && !text && (
          <div className="inline examples">
            Try a sample{" "}
            {examples.map(([label, body], n) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  T(body);
                  N(label);
                  F("Sample request");
                  E("");
                }}
              >
                {["Café", "Clinic", "Campus", "Store"][n]}
              </button>
            ))}
          </div>
        )}
        {sensitive && (
          <div className="warn">
            <EyeOff />
            Possible private data detected.
            <button
              className="link"
              type="button"
              onClick={() => T(redact(text))}
            >
              Mask details
            </button>
          </div>
        )}
        {enabled ? (
          <label className="inline">
            <input
              type="checkbox"
              checked={ai}
              onChange={(e) => A(e.target.checked)}
            />
            <Sparkles /> Send this text to Gemini for review
          </label>
        ) : (
          <button type="button" className="link geminiLink" onClick={connect}>
            <Sparkles />
            Connect Gemini for AI review
          </button>
        )}
        <div className="notice">
          <ShieldCheck />
          {ai
            ? "Only the displayed request will be sent for analysis. Remove confidential details first."
            : "Local analysis runs in this browser. Review the text and remove private details first."}
        </div>
        {p && (text.trim() !== p.source || ai) && (
          <small>
            Reanalysis compares the new draft with your baseline, retaining
            excerpts and decisions. Check carried estimates. Your previous draft
            stays in this tab.
          </small>
        )}
        {error && (
          <div role="alert" className="warn">
            <TriangleAlert />
            {error}
          </div>
        )}
        <div className="actions">
          <button
            disabled={!!busy}
            type="button"
            className="btn"
            onClick={close}
          >
            Cancel
          </button>
          <button
            disabled={!!busy || !text.trim() || !name.trim() || !!error}
            className="btn primary"
          >
            {busy ? <LoaderCircle className="spin" /> : <ScanText />}
            {busy ||
              (p && text.trim() === p.source && !ai
                ? "Save changes"
                : ai
                  ? "Analyze with Gemini"
                  : "Analyze request")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function Edit({
  seed,
  p,
  item,
  close,
  done,
}: {
  p: Project;
  item?: Item;
  seed?: { text: string; at: number };
  close: () => void;
  done: (i: Item) => void;
}) {
  const [title, T] = useState(item?.title || ""),
    [kind, K] = useState<Kind>(item?.kind || "Supported"),
    [risk, R] = useState<Risk>(item?.risk || "Medium"),
    [quote, Q] = useState(item?.quote || seed?.text || ""),
    [question, A] = useState(item?.question || ""),
    [reason, S] = useState(item?.reason || "");
  const checked = checkClaim(
    p.source,
    {
      title: title.trim(),
      kind,
      risk,
      quote: quote.trim(),
      question: question.trim(),
    },
    item?.id || "",
    quote.trim() === seed?.text
      ? seed.at
      : quote.trim() === item?.quote
        ? item.pos
        : undefined,
  );
  const needsNote = item && risk !== item.risk;
  const flag = checked.kind === "Unsupported";
  return (
    <Modal title={item ? "Edit finding" : "Add requirement"} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const unchanged =
            item &&
            title === item.title &&
            quote === item.quote &&
            kind === item.kind &&
            question === item.question;
          done({
            ...(unchanged ? item : checked),
            risk,
            id: item?.id || crypto.randomUUID(),
            opposing: item?.opposing,
            reason: reason.trim(),
          });
        }}
      >
        <label>
          Title
          <input
            value={title}
            required
            maxLength={140}
            onChange={(e) => T(e.target.value)}
            placeholder="e.g. Live delivery map"
          />
        </label>
        <div className="two">
          <label>
            Classification
            <select value={kind} onChange={(e) => K(e.target.value as Kind)}>
              {kinds
                .filter(
                  (k) =>
                    !["Conflict", "Unsupported"].includes(k) ||
                    k === item?.kind,
                )
                .map((k) => (
                  <option key={k}>{k}</option>
                ))}
            </select>
          </label>
          <label>
            Risk
            <select value={risk} onChange={(e) => R(e.target.value as Risk)}>
              {levels.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        {needsNote && (
          <label>
            Why change the risk?
            <input
              maxLength={300}
              required
              value={reason}
              onChange={(e) => S(e.target.value)}
            />
          </label>
        )}
        <label>
          Exact source quote
          <textarea
            value={quote}
            onChange={(e) => Q(e.target.value)}
            maxLength={650}
            rows={2}
            placeholder="Paste the client’s exact words"
          />
        </label>
        <details>
          <summary>
            <FileText /> View original text
          </summary>
          <p className="pre">{p.source}</p>
        </details>
        {flag && (
          <div className="warn">
            <TriangleAlert />
            Missing or conflicting evidence. This will be flagged as
            unsupported.
          </div>
        )}
        {!supported(checked) && !flag && (
          <label>
            Clarification question
            <textarea
              required
              rows={2}
              value={question}
              onChange={(e) => A(e.target.value)}
              maxLength={400}
            />
          </label>
        )}
        {item && (
          <small>
            Changing the claim or evidence clears its previous review and
            approval.
          </small>
        )}
        <div className="actions">
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={
              !title.trim() ||
              (!!needsNote && !reason.trim()) ||
              (!supported(checked) && !flag && !question.trim())
            }
          >
            <Check />
            {item ? "Save changes" : "Add finding"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
