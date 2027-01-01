"use client";
import { useState, useEffect, useRef } from "react";
import {
  PanelsLeftRight,
  MessagesSquare,
  FileText,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  Plus,
  Pencil,
  Check,
  CircleCheck,
  TriangleAlert,
  CircleHelp,
  CircleMinus,
  Search,
  SlidersHorizontal,
  Cloud,
  CloudCheck,
  Folder,
  Trash2,
  RotateCcw,
  Copy,
  Printer,
  FileDown,
  X,
  Info,
  LockKeyhole,
  Quote,
  MessageSquareText,
  BookOpen,
  AlertCircle,
  ScanLine,
  ListChecks,
  Undo2,
  ChartNoAxesColumn,
  Save,
} from "lucide-react";
import type { Proof } from "../lib/live";
import { Gem, Connect } from "./Gemini";
import Showcase, { Wordmark } from "./Showcase";
import { Planning, PlanningBrief } from "./Planning";

import {
  Layers2,
  Mail,
  Highlighter,
  EyeOff,
  MousePointer2,
  Ellipsis,
  Keyboard,
  ChevronLeft,
} from "lucide-react";
import { Modal, Import, Edit } from "./forms";
import {
  sample,
  examples,
  analyze,
  score,
  questions,
  supported,
  passage,
  resolved,
  levels,
  projectSchema,
  type Item,
  type Project,
} from "../lib/engine";
import { group, summary, markdown, status } from "../lib/brief";
import { api } from "../lib/file";
const tabs = ["Analysis", "Clarification Questions", "Specification Preview"];
const navIcons = [PanelsLeftRight, MessagesSquare, FileText];
const icons = {
  Supported: CircleCheck,
  Ambiguous: CircleHelp,
  Gap: TriangleAlert,
  Conflict: AlertCircle,
  Unsupported: AlertCircle,
  Excluded: CircleMinus,
};
const filterLabels = [
  "All",
  "Supported",
  "Ambiguous",
  "Gaps",
  "Flagged",
  "Excluded",
  "Dismissed",
];
function category(i: Item) {
  return i.dismissed
    ? 6
    : i.kind === "Supported"
      ? 1
      : i.kind === "Ambiguous"
        ? 2
        : i.kind === "Gap"
          ? 3
          : i.kind === "Excluded"
            ? 5
            : 4;
}
const descriptions: Record<string, string> = {
  "Online payments": "Customers can pay for their orders online.",
  "Menu browsing": "Customers can view the café menu before ordering.",
  "Mobile platforms": "The app must work on iOS and Android.",
  "Drink customization":
    "Customers can customize their drinks before checkout.",
};
function Tag({ item: i }: { item: Item }) {
  return (
    <span className={"tag " + i.kind}>
      {i.dismissed
        ? "Dismissed"
        : !supported(i) && resolved(i)
          ? "Answered"
          : i.kind === "Gap"
            ? i.risk === "High"
              ? "High-risk gap"
              : "Gap"
            : i.kind}
    </span>
  );
}
type Snippet = { text: string; at: number };
function Evidence({
  enabled,
  selectedText,
  p,
  i,
  pick,
}: {
  p: Project;
  i?: Item;
  pick: (i: Item) => void;
  enabled: boolean;
  selectedText: (value?: Snippet) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = container.current?.querySelector("mark");
    const box = container.current;
    if (el && box && box.scrollHeight > box.clientHeight)
      box.scrollTop +=
        el.getBoundingClientRect().top -
        box.getBoundingClientRect().top -
        box.clientHeight / 2;
  }, [i?.id, p.id]);
  function capture() {
    const selection = window.getSelection(),
      body = container.current?.querySelector("p");
    if (!body || !selection || selection.isCollapsed || !selection.rangeCount)
      return selectedText();
    const range = selection.getRangeAt(0);
    if (!body.contains(range.commonAncestorContainer)) return selectedText();
    const start = range.cloneRange();
    start.selectNodeContents(body);
    start.setEnd(range.startContainer, range.startOffset);
    const value = range.toString();
    const at =
      start.toString().length + value.length - value.trimStart().length;
    selectedText(
      value.trim() && p.source.startsWith(value.trim(), at)
        ? { text: value.trim(), at }
        : undefined,
    );
  }
  const ranges: Item[] = [];
  const available = [
    ...(i ? [i] : []),
    ...p.items.filter(
      (x) => !x.dismissed && x.id !== i?.id && x.kind !== "Gap",
    ),
  ];
  for (const x of available) {
    if (!x.quote || x.pos < 0 || !p.source.startsWith(x.quote, x.pos)) continue;
    if (
      !ranges.some(
        (r) => x.pos < r.pos + r.quote.length && r.pos < x.pos + x.quote.length,
      )
    )
      ranges.push(x);
  }
  ranges.sort((a, b) => a.pos - b.pos);
  const after = (index: number) =>
    index < 0 ? 0 : ranges[index].pos + ranges[index].quote.length;
  const nodes = ranges.map((x, index) => {
    const prefix = p.source.slice(after(index - 1), x.pos);
    return (
      <span key={x.id}>
        {prefix}
        <button
          className={"annotation " + x.kind + (x.id === i?.id ? " picked" : "")}
          type="button"
          title={x.title}
          aria-label={"Review " + x.title}
          onClick={() => {
            if (!window.getSelection()?.toString().trim()) pick(x);
          }}
        >
          {x.id === i?.id ? <mark>{x.quote}</mark> : x.quote}
        </button>
      </span>
    );
  });
  return (
    <div ref={container} className="sourceScroll">
      <p
        className="pre"
        onPointerUp={capture}
        onKeyUp={capture}
        onTouchEnd={() => setTimeout(capture, 30)}
      >
        {enabled ? (
          <>
            {nodes}
            {p.source.slice(after(ranges.length - 1))}
          </>
        ) : (
          p.source
        )}
      </p>
    </div>
  );
}
function Brief({ p, print = false }: { p: Project; print?: boolean }) {
  return (
    <article className="brief panel">
      <div className="between">
        <div className="inline">
          <img width="26" alt="" src="/favicon.svg" />
          <b>ScopeLint</b>
        </div>
        <span>Specification · v{p.version}</span>
      </div>
      <h1>{p.name}</h1>
      <p>{summary(p)}</p>

      {group(p).map((g) => (
        <section key={g.name}>
          <h2>{g.name}</h2>
          {g.items.map((i) => (
            <div key={i.id} className="record">
              <h3>{i.title}</h3>
              <small>{status(i)}</small>
              {i.question && <p>{i.question}</p>}
              {i.answer && (
                <p>
                  <strong>Recorded answer</strong> · {i.answer}
                </p>
              )}
              {passage(p.source, i) && (
                <blockquote>
                  {i.kind === "Gap" ? "Context" : "Source"} · “
                  {passage(p.source, i)}”
                </blockquote>
              )}
              {i.opposing && <blockquote>Conflict · “{i.opposing}”</blockquote>}
              {i.reason && <small>Risk note · {i.reason}</small>}
            </div>
          ))}
        </section>
      ))}
      <small>
        Approvals are recorded manually by the reviewer. Dismissed items are
        omitted.
      </small>
      {print ? (
        <PlanningBrief p={p} />
      ) : (
        <details className="briefPlanning">
          <summary>Feasibility and scope changes</summary>
          <PlanningBrief p={p} />
        </details>
      )}
    </article>
  );
}
function App() {
  const [studio, setStudio] = useState(false);
  const [focused, setFocused] = useState(false);
  const [marks, setMarks] = useState(true);
  const [snippet, setSnippet] = useState<Snippet>();
  const [included, include] = useState<string[] | null>(null);
  const [hover, setHover] = useState<string>();

  // The server always renders the showcase. Drafts are
  // restored on the client before the workspace is opened.
  const [{ project: p, rest: stash, error: restoreError }, setDrafts] =
    useState(() => {
      if (typeof window !== "undefined")
        try {
          const data = JSON.parse(
            sessionStorage.getItem("scope-tab-v1") || "[]",
          );
          const [project, ...rest] = projectSchema.array().max(30).parse(data);
          if (project) return { project, rest, error: "" };
        } catch {
          return {
            project: sample(),
            rest: [],
            error: "Could not restore this tab.",
          };
        }
      return { project: sample(), rest: [], error: "" };
    });
  const P = (project: Project) =>
    setDrafts((previous) => ({ ...previous, project }));
  const Stash = (rest: Project[]) =>
    setDrafts((previous) => ({ ...previous, rest }));
  const [sort, Sort] = useState(false);
  const [tab, Tab] = useState(0),
    [active, Active] = useState(
      () => p.items.find((i) => !i.dismissed)?.id || "",
    ),
    [filter, Filter] = useState(0),
    [open, Open] = useState(""),
    [toast, Toast] = useState(restoreError);
  const [search, SearchText] = useState(""),
    [filters, Filters] = useState(false),
    [risk, Risk] = useState(""),
    [answer, Answer] = useState(""),
    [ai, AI] = useState(false);
  const [records, Records] = useState<
      { id: string; name: string; updated: number }[]
    >([]),
    [online, Online] = useState(true),
    [busy, Busy] = useState(false),
    [saved, Saved] = useState(""),
    [remove, Remove] = useState("");
  const storageError = useRef(false);
  const [connecting, setConnecting] = useState(false);
  const [proof, setProof] = useState<Proof>();
  const sessionKey = useRef<string | undefined>(undefined);
  const [undo, setUndo] = useState<Project>();
  const [onlyOpen, setOnlyOpen] = useState(false);
  const disconnect = () => {
    sessionKey.current = undefined;
    setProof(undefined);
    setConnecting(false);
  };
  const openGemini = () => setConnecting(true);
  useEffect(() => {
    const clear = () => {
      sessionKey.current = undefined;
      setProof(undefined);
      setConnecting(false);
    };
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);

  useEffect(() => {
    api<{ ai: boolean }>("config")
      .then((c) => AI(c.ai))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!studio) return;
    try {
      sessionStorage.setItem("scope-tab-v1", JSON.stringify([p, ...stash]));
    } catch {
      if (!storageError.current)
        Toast(
          "Tab storage is full or unavailable. Save your project before reloading.",
        );
      storageError.current = true;
    }
  }, [p, stash, studio]);
  useEffect(() => {
    if (toast && studio) {
      const t = setTimeout(() => Toast(""), 4000);
      return () => clearTimeout(t);
    }
  }, [toast, studio]);
  const close = () => Open("");
  const selected = p.items.find((i) => i.id === active);
  const all = p.items.filter((i) => !i.dismissed);
  const findings = questions(all);
  const pending = findings.filter((i) => !resolved(i));
  const progress = score(p.items);
  const chosen = pending.filter((i, n) =>
    included ? included.includes(i.id) : n < 5,
  );
  const choose = (i?: Item) => {
    Active(i?.id || "");
    Answer(i?.answer || "");
  };
  const reset = () => {
    Sort(false);
    setOnlyOpen(false);
    Filter(0);
    Risk("");
    SearchText("");
    Filters(false);
  };
  function switchTo(n: number) {
    Tab(n);
    setSnippet(undefined);
    setHover(undefined);
    reset();
    choose(n === 1 ? findings[0] : all[0]);
    close();
  }
  function load(q: Project, msg = "") {
    setUndo(undefined);
    setSnippet(undefined);
    include(null);
    setFocused(false);
    setMarks(true);
    setHover(undefined);
    Stash([p, ...stash].filter((x) => x.id !== q.id).slice(0, 29));
    P(q);
    choose(q.items.find((i) => !i.dismissed));
    Tab(0);
    reset();
    close();
    Toast(msg);
  }
  function update(i: Item, message = "", focus = false) {
    setSnippet(undefined);
    setHover(undefined);
    setUndo(p);
    const exists = p.items.some((f) => f.id === i.id);
    P({
      ...p,
      items: exists
        ? p.items.map((x) => (x.id === i.id ? i : x))
        : [i, ...p.items],
    });
    if (focus) {
      reset();
      choose(i);
      Tab(0);
    }
    if (i.dismissed) choose();
    Toast(message);
    close();
  }
  const visible = p.items.filter(
    (i) =>
      (filter ? category(i) === filter : !i.dismissed) &&
      (!onlyOpen || !resolved(i)) &&
      (!risk || i.risk === risk) &&
      [i.title, i.quote, i.question, i.answer, i.kind]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  if (sort)
    visible.sort((a, b) => levels.indexOf(a.risk) - levels.indexOf(b.risk));
  const show =
    visible.find((i) => i.id === active) || (focused ? visible[0] : undefined);
  // Keep the selection valid when a filter removes the focused row.
  if (tab === 0 && focused && show && show.id !== active) choose(show);
  function toggleFocus() {
    if (!focused && !show) choose(visible[0]);
    setFocused((f) => !f);
    setHover(undefined);
  }
  const previewItem =
    (!focused && visible.find((i) => i.id === hover && i.quote)) || show;
  const order = show ? visible.indexOf(show) + 1 : 0;
  const shown = focused && show ? [show] : visible;

  const projects = [p, ...stash];
  function focusFinding(x: Item) {
    reset();
    setSnippet(undefined);
    setMarks(true);
    setHover(undefined);
    Tab(0);
    choose(x);
    setTimeout(() => {
      const el = document.querySelector(".finding.selected");
      if (el && el.scrollIntoView) {
        const r = el.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight)
          el.scrollIntoView({ block: "center", behavior: "auto" });
      }
    }, 30);
  }
  function move(step: number, unresolved = false) {
    setSnippet(undefined);
    setHover(undefined);
    const list = unresolved ? all.filter((x) => !resolved(x)) : visible;
    if (!list.length) return;
    const index = list.findIndex((x) => x.id === active);
    const next =
      list[
        index < 0
          ? step === 1
            ? 0
            : list.length - 1
          : (index + step + list.length) % list.length
      ];
    if (unresolved) focusFinding(next);
    else {
      choose(next);
      setTimeout(() => {
        const el = document.querySelector(".finding.selected");
        if (el?.scrollIntoView) el.scrollIntoView({ block: "nearest" });
      }, 30);
    }
  }
  function restore() {
    if (undo && undo.id === p.id) {
      P(undo);
      setUndo(undefined);
      reset();
      choose(
        undo.items.find((x) => !x.dismissed && x.id === active) ||
          undo.items.find((x) => !x.dismissed),
      );
      Toast("Change undone");
    }
  }
  useEffect(() => {
    const syncView = () => {
      if (window.location.hash === "#gemini") {
        window.history.replaceState(window.history.state, "", "#workspace");
        setStudio(true);
        setConnecting(true);
        return;
      }
      const inWorkspace = window.location.hash === "#workspace";
      if (!inWorkspace) {
        Open("");
        setConnecting(false);
      }
      setStudio(inWorkspace);
    };
    syncView();
    window.addEventListener("hashchange", syncView);
    return () => window.removeEventListener("hashchange", syncView);
  }, []);
  useEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [studio]);

  useEffect(() => {
    if (!studio) return;
    const key = (e: KeyboardEvent) => {
      if (
        tab !== 0 ||
        open ||
        connecting ||
        e.defaultPrevented ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,select,textarea,[contenteditable]"))
      )
        return;
      if (e.key === "f") {
        e.preventDefault();
        toggleFocus();
      }
      if (e.key === "Escape") {
        if (focused) setFocused(false);
        else if (filters) reset();
      }
      if (e.key === "j" || e.key === "k") {
        e.preventDefault();
        move(e.key === "j" ? 1 : -1);
      }
      if (e.key === "/") {
        e.preventDefault();
        Filters(true);
        setTimeout(
          () =>
            document
              .querySelector<HTMLInputElement>(".filterbar input")
              ?.focus(),
          10,
        );
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  async function library() {
    Open("projects");
    Busy(true);
    try {
      Records(await api<typeof records>("projects"));
      Online(true);
    } catch {
      Online(false);
    } finally {
      Busy(false);
    }
  }
  async function save() {
    Busy(true);
    try {
      await api("projects", p);
      Saved(JSON.stringify(p));
      Toast("Saved to your private projects");
      close();
    } catch (e) {
      Toast((e as Error).message + " Your work is still in this tab.");
      close();
    } finally {
      Busy(false);
    }
  }
  async function removeProject() {
    const other = projects.filter((x) => x.id !== remove);
    Busy(true);
    try {
      if (records.some((x) => x.id === remove))
        await api("remove", { id: remove });
      if (remove === p.id) {
        include(null);
        setSnippet(undefined);
        setHover(undefined);
        setFocused(false);
        setMarks(true);
        setUndo(undefined);
        const next = other.shift() || sample();
        P(next);
        choose(next.items[0]);
        reset();
        Tab(0);
      }
      Stash(other);
      Saved("");
      close();
      Toast("Project removed");
    } catch {
      close();
      Toast("Could not delete project. Try again.");
    } finally {
      Busy(false);
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([markdown(p)], { type: "text/markdown;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download =
      (p.name.replace(/[^\p{L}\p{N} -]/gu, "") || "ScopeLint") +
      "-v" +
      p.version +
      ".md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    close();
  }
  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s);
      Toast("Copied to clipboard");
    } catch {
      Toast("Clipboard unavailable. Select and copy the text instead.");
    }
    close();
  }
  function verification(i: Item) {
    if (!supported(i)) return null;
    return (
      <button
        className={i.verified ? "btn small" : "btn small primary"}
        onClick={() =>
          update(
            { ...i, verified: !i.verified, approved: false },
            i.verified ? "Verification removed" : "Evidence verified",
          )
        }
      >
        {i.verified ? <Undo2 /> : <Check />}
        {i.verified ? "Unverify" : "Verify"}
      </button>
    );
  }
  function approval(i: Item) {
    return (
      resolved(i) && (
        <button
          className="btn small"
          onClick={() => {
            choose(i);
            Open("approve");
          }}
        >
          <CircleCheck />
          {i.approved ? "Approved" : "Record approval"}
        </button>
      )
    );
  }
  function details(i: Item) {
    const fact = supported(i);
    return (
      <div className="expanded">
        {i.gemini && (
          <span className="origin">
            <Gem /> Gemini suggestion · Check the source before accepting
          </span>
        )}
        {focused && i.quote && (
          <blockquote className="context">
            <small>Source passage</small>
            {passage(p.source, i)}
          </blockquote>
        )}
        {fact && p.demo && descriptions[i.title] && (
          <p>{descriptions[i.title]}</p>
        )}
        {!fact && <p>{i.question}</p>}
        {i.quote && !focused && (
          <div className="quote">
            <Quote />{" "}
            <span>
              {i.kind === "Gap" ? "Context · " : ""}“
              {i.kind === "Conflict" ? passage(p.source, i) : i.quote}”
            </span>
          </div>
        )}
        {i.opposing && (
          <div className="quote">
            <Quote />“{i.opposing}”
          </div>
        )}
        {i.answer && (
          <p>
            <b>Answer</b> · {i.answer}
          </p>
        )}
        {i.reason && <small>Risk note · {i.reason}</small>}
        <div className="tools">
          {i.dismissed ? (
            <button
              className="btn small"
              onClick={() =>
                update({ ...i, dismissed: false }, "Restored", true)
              }
            >
              <RotateCcw />
              Restore
            </button>
          ) : (
            <>
              {fact ? (
                verification(i)
              ) : (
                <button
                  className="btn small primary"
                  onClick={() => {
                    choose(i);
                    Open("answer");
                  }}
                >
                  <MessageSquareText />
                  {i.answer ? "Edit answer" : "Answer"}
                </button>
              )}
              {approval(i)}
              <button className="btn small" onClick={() => Open("edit")}>
                <Pencil />
                Edit
              </button>
              <button
                className="soft small"
                onClick={() =>
                  update(
                    { ...i, dismissed: true },
                    "Dismissed · Restore from the Dismissed filter",
                  )
                }
              >
                <X />
                Dismiss
              </button>
            </>
          )}
          <span className={"risk " + i.risk}>
            <ChartNoAxesColumn />
            {i.risk} risk
          </span>
        </div>
      </div>
    );
  }
  if (!studio)
    return (
      <Showcase
        enter={(mode) => {
          if (mode === "new") Open("new");
          if (mode === "sample") {
            const demo = sample();
            const pristine =
              p.id === demo.id && JSON.stringify(p) === JSON.stringify(demo);
            load(pristine ? demo : { ...demo, id: crypto.randomUUID() });
          }
          window.location.hash = "workspace";
          setStudio(true);
        }}
      />
    );
  const isSaved = saved === JSON.stringify(p);
  return (
    <>
      <div className="app" id="workspace">
        <header className="topbar studio-nav">
          <div className="barInner">
            <Wordmark
              home={() => {
                window.location.hash = "overview";
                setStudio(false);
              }}
            />
            <nav aria-label="Project views">
              {tabs.map((label, n) => {
                const Icon = navIcons[n];
                return (
                  <button
                    key={label}
                    className={tab === n ? "current" : ""}
                    aria-current={tab === n ? "page" : undefined}
                    onClick={() => switchTo(n)}
                    aria-label={label}
                    title={label}
                  >
                    <Icon />
                    <span>{label}</span>
                    {n === 1 && pending.length > 0 && <b>{pending.length}</b>}
                  </button>
                );
              })}
            </nav>
            <button
              className="settings"
              onClick={() => Open("menu")}
              aria-haspopup="dialog"
              title="Project settings"
            >
              <Ellipsis /> Settings
            </button>
          </div>
        </header>
        <main className="wrap">
          <div className="projectBar">
            <div className="projectText">
              <h1>{p.name}</h1>
              <div className="projectMeta">
                <span>Draft v{p.version}</span>
                <i />
                <span
                  className={p.ai ? "aiMode" : p.fallback ? "fallbackMode" : ""}
                  title={p.ai ? p.model : undefined}
                >
                  {p.ai
                    ? "Gemini + local analysis"
                    : p.fallback
                      ? "Local analysis · Gemini fallback"
                      : "Local analysis"}
                </span>
                <i />
                <span>
                  {all.filter(resolved).length} of {all.length} reviewed
                </span>
              </div>
            </div>
            <section className="readiness" aria-label="Spec readiness">
              <button
                className="scoreTitle"
                onClick={() => Open("score")}
                title="View score breakdown"
              >
                Spec readiness{" "}
                <strong className="ring">
                  {progress.value === null ? "—" : progress.value + "%"}
                </strong>
                <Info />
              </button>
              <div className="progressLine">
                <span style={{ width: (progress.value || 0) + "%" }} />
              </div>
              <div className="scoreActions">
                {progress.blockers.length > 0 && (
                  <span className="blockers">
                    {progress.blockers.length} blocker
                    {progress.blockers.length === 1 ? "" : "s"}
                  </span>
                )}
                <button
                  className="link nextReview"
                  aria-label={
                    progress.blockers.length
                      ? "Review next blocker"
                      : all.some((i) => !resolved(i))
                        ? "Next open finding"
                        : "Preview specification"
                  }
                  onClick={() => {
                    if (progress.blockers.length) {
                      const list = progress.blockers;
                      focusFinding(
                        list[
                          (list.findIndex((x) => x.id === active) + 1) %
                            list.length
                        ],
                      );
                    } else if (all.some((i) => !resolved(i))) {
                      if (tab === 0) move(1, true);
                      else focusFinding(all.find((i) => !resolved(i))!);
                    } else switchTo(2);
                  }}
                >
                  {progress.blockers.length
                    ? "Review blockers"
                    : all.some((i) => !resolved(i))
                      ? "Next open finding"
                      : "Preview specification"}
                  <ChevronRight />
                </button>
              </div>
            </section>
            <div className="inline titleActions">
              <button
                className="btn save"
                aria-label="Save project"
                onClick={() => Open("save")}
              >
                {isSaved ? <CloudCheck /> : <Cloud />}
                <span>{isSaved ? "Saved" : "Save"}</span>
              </button>
              <button className="btn primary" onClick={() => Open("export")}>
                <Download />
                Export specification
              </button>
            </div>
          </div>
          {tab === 0 ? (
            <div className={"columns" + (focused ? " focused" : "")}>
              <aside>
                <section className="panel source">
                  <div className="panelTitle between">
                    <h2>
                      <Mail />
                      Client request
                    </h2>
                    <div className="inline">
                      <button
                        className="icon"
                        aria-pressed={!marks}
                        title={marks ? "Hide highlights" : "Show highlights"}
                        aria-label={
                          marks ? "Hide highlights" : "Show highlights"
                        }
                        onClick={() => setMarks(!marks)}
                      >
                        {marks ? <Highlighter /> : <EyeOff />}
                      </button>
                      <button
                        className="soft"
                        aria-label="Edit request text"
                        onClick={() => Open("source")}
                      >
                        <Pencil />
                        Edit
                      </button>
                    </div>
                  </div>
                  <div className="sourceBody">
                    <div className="inline sender">
                      <span>
                        {p.demo ? "Sample · Café request" : p.filename}
                      </span>
                      <small>{p.source.trim().split(/\s+/).length} words</small>
                    </div>
                    <Evidence
                      p={p}
                      i={marks ? previewItem : undefined}
                      enabled={marks}
                      pick={focusFinding}
                      selectedText={setSnippet}
                    />
                  </div>
                  <div className="sourceFoot">
                    {snippet ? (
                      <>
                        <button
                          className="link"
                          disabled={
                            p.items.length >= 120 || snippet.text.length > 650
                          }
                          onClick={() => Open("clip")}
                        >
                          <Plus />
                          {snippet.text.length > 650
                            ? "Select up to 650 characters"
                            : "Create finding from selection"}
                        </button>
                        <button
                          className="icon"
                          aria-label="Clear selection"
                          onClick={() => {
                            setSnippet(undefined);
                            window.getSelection()?.removeAllRanges();
                          }}
                        >
                          <X />
                        </button>
                      </>
                    ) : (
                      <>
                        <MousePointer2 />
                        <span>
                          {marks
                            ? "Click a highlight or select text to add a finding."
                            : "Select text to add a finding."}
                        </span>
                      </>
                    )}
                  </div>
                </section>
                <Planning
                  key={p.id}
                  p={p}
                  change={P}
                  revise={() => Open("source")}
                />
              </aside>
              <section className="panel findings">
                <div className="panelTitle between">
                  <h2>
                    Findings<span className="count">{all.length}</span>
                  </h2>
                  <div className="inline reviewTools">
                    {undo && undo.id === p.id && (
                      <button
                        className="icon"
                        aria-label="Undo last change"
                        title="Undo last change"
                        onClick={restore}
                      >
                        <Undo2 />
                      </button>
                    )}
                    <button
                      aria-label={focused ? "Exit focus mode" : "Focus mode"}
                      aria-pressed={focused}
                      className="icon"
                      title={focused ? "Exit focus mode (F)" : "Focus mode (F)"}
                      onClick={toggleFocus}
                    >
                      {focused ? <ListChecks /> : <ScanLine />}
                    </button>
                    <button
                      className={"icon " + (filters ? "tinted" : "")}
                      title="Search and filter (/)"
                      aria-label="Filter and search"
                      onClick={() => {
                        Filters(!filters);
                        setOnlyOpen(false);
                        Sort(false);
                        Risk("");
                        SearchText("");
                      }}
                    >
                      <SlidersHorizontal />
                    </button>
                    <button
                      className="btn small"
                      disabled={p.items.length >= 120}
                      onClick={() => Open("add")}
                    >
                      <Plus />
                      Add
                    </button>
                  </div>
                </div>

                {filters && (
                  <div className="filterbar inline">
                    <Search />
                    <input
                      autoFocus
                      placeholder="Search findings"
                      value={search}
                      onChange={(e) => SearchText(e.target.value)}
                    />
                    <select
                      aria-label="Filter risk"
                      value={risk}
                      onChange={(e) => Risk(e.target.value)}
                    >
                      <option value="">All risks</option>
                      {levels.map((l) => (
                        <option key={l} value={l}>
                          {l} risk
                        </option>
                      ))}
                    </select>
                    <button
                      aria-pressed={sort}
                      className={sort ? "btn small primary" : "btn small"}
                      style={{ flexShrink: 0 }}
                      onClick={() => Sort(!sort)}
                    >
                      High first
                    </button>
                    <button
                      aria-pressed={onlyOpen}
                      className={onlyOpen ? "btn small primary" : "btn small"}
                      onClick={() => setOnlyOpen(!onlyOpen)}
                    >
                      Unreviewed
                    </button>
                  </div>
                )}
                <div className="pills">
                  {filterLabels.map((label, n) => {
                    const count = n
                      ? p.items.filter((i) => category(i) === n).length
                      : all.length;
                    return count || n === 0 || filter === n ? (
                      <button
                        key={n}
                        className={filter === n ? "active" : ""}
                        onClick={() => {
                          Filter(n);
                          setHover(undefined);
                          choose();
                        }}
                      >
                        {label}
                        <span>{count}</span>
                      </button>
                    ) : null;
                  })}
                </div>
                {!visible.length && (
                  <div className="empty">
                    No matching findings.
                    <button className="link" onClick={reset}>
                      Clear filters
                    </button>
                  </div>
                )}
                {focused && show && (
                  <div className="between focusHead">
                    <button className="link" onClick={toggleFocus}>
                      <ListChecks />
                      Show list
                    </button>
                    <div className="inline">
                      <button
                        aria-label="Previous finding"
                        className="icon"
                        disabled={visible.length < 2}
                        onClick={() => move(-1)}
                      >
                        <ChevronLeft />
                      </button>
                      <span aria-live="polite">
                        {order} of {visible.length}
                      </span>
                      <button
                        aria-label="Next finding"
                        disabled={visible.length < 2}
                        className="icon"
                        onClick={() => move(1)}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                  </div>
                )}
                {shown.map((i) => {
                  const Icon = icons[i.kind],
                    isActive = i.id === show?.id;
                  return (
                    <div
                      key={i.id}
                      onPointerEnter={(e) => {
                        if (e.pointerType === "mouse" && !focused && !snippet)
                          setHover(i.id);
                      }}
                      onPointerLeave={() => setHover(undefined)}
                      className={
                        "finding " + (isActive ? "selected " : "") + i.kind
                      }
                    >
                      <button
                        className="row"
                        aria-expanded={isActive}
                        aria-disabled={focused || undefined}
                        onClick={() => {
                          if (!focused) choose(isActive ? undefined : i);
                          setHover(undefined);
                          setSnippet(undefined);
                        }}
                      >
                        <Icon className="kindIcon" />
                        <span className="itemTitle">{i.title}</span>
                        {resolved(i) && !i.dismissed && (
                          <Check aria-label="Reviewed" className="done" />
                        )}
                        <Tag item={i} />
                        {!focused &&
                          (isActive ? <ChevronUp /> : <ChevronDown />)}
                      </button>
                      {isActive && details(i)}
                    </div>
                  );
                })}
                {focused && show && (
                  <div className="focusFoot">
                    <button
                      className="btn"
                      onClick={() => move(1)}
                      disabled={visible.length < 2}
                    >
                      Next finding
                      <ChevronRight />
                    </button>
                    <button
                      className="link"
                      disabled={!all.some((i) => !resolved(i))}
                      onClick={() => move(1, true)}
                    >
                      Jump to unreviewed
                    </button>
                  </div>
                )}
              </section>
            </div>
          ) : tab === 1 ? (
            <section className="panel questions">
              <div className="panelTitle between">
                <h2>
                  Questions <span className="count">{pending.length} open</span>
                </h2>
                <button
                  className="btn small"
                  disabled={!chosen.length}
                  onClick={() =>
                    copy(
                      chosen
                        .map((i, n) => n + 1 + ". " + i.question)
                        .join("\n"),
                    )
                  }
                >
                  <Copy />
                  Copy selected ({chosen.length})
                </button>
              </div>
              {pending.length > 0 && (
                <div className="between batch">
                  <small>Select the questions you want to send.</small>
                  <button
                    className="link"
                    onClick={() =>
                      include(
                        chosen.length === pending.length
                          ? []
                          : pending.map((x) => x.id),
                      )
                    }
                  >
                    {chosen.length === pending.length
                      ? "Clear selection"
                      : "Select all"}
                  </button>
                </div>
              )}
              {!findings.length && (
                <div className="empty">
                  No clarification questions. Add a gap or ambiguity in the
                  workspace.
                </div>
              )}
              {findings.map((i) => (
                <div className="question" key={i.id}>
                  <div className="inline">
                    {!resolved(i) && (
                      <input
                        type="checkbox"
                        aria-label={"Include " + i.title}
                        checked={chosen.some((x) => x.id === i.id)}
                        onChange={(e) =>
                          include(
                            e.target.checked
                              ? [...chosen.map((x) => x.id), i.id]
                              : chosen
                                  .filter((x) => x.id !== i.id)
                                  .map((x) => x.id),
                          )
                        }
                      />
                    )}
                    <Tag item={i} />
                    <strong>{i.title}</strong>
                    <small>{i.risk} risk</small>
                  </div>
                  <p>{i.question}</p>
                  {i.answer && <blockquote>{i.answer}</blockquote>}
                  <div className="inline tools">
                    <button
                      className="btn small"
                      onClick={() => {
                        choose(i);
                        Open("answer");
                      }}
                    >
                      <MessageSquareText />
                      {i.answer ? "Edit answer" : "Record answer"}
                    </button>
                    {approval(i)}
                    <button
                      className="soft small"
                      onClick={() => {
                        focusFinding(i);
                      }}
                    >
                      View source
                    </button>
                  </div>
                </div>
              ))}
            </section>
          ) : (
            <Brief p={p} />
          )}
        </main>
      </div>
      <div className="print">
        <Brief p={p} print />
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button onClick={() => Toast("")} aria-label="Dismiss message">
            <X />
          </button>
        </div>
      )}
      {(open === "new" || open === "source") && (
        <Import
          p={open === "source" ? p : undefined}
          enabled={ai || !!proof}
          getSessionKey={() => sessionKey.current}
          direct={proof?.direct ?? false}
          preferAI={!!proof}
          connect={openGemini}
          close={close}
          done={load}
        />
      )}
      {connecting && (
        <Connect
          server={ai}
          getSessionKey={() => sessionKey.current}
          proof={proof}
          connected={(key, result) => {
            sessionKey.current = key || undefined;
            setProof(result);
          }}
          close={() => setConnecting(false)}
          disconnect={disconnect}
          review={() => {
            setConnecting(false);
            if (!open) Open("source");
          }}
        />
      )}
      {open === "samples" && (
        <Modal title="Sample requests" close={close}>
          <div className="stack">
            <p>
              Explore a fresh example. Your current draft stays in this tab.
            </p>
            {examples.map(([name, source], n) => (
              <button
                className="choice sampleChoice"
                key={name}
                onClick={() =>
                  load({
                    ...sample(),
                    name,
                    source,
                    id: crypto.randomUUID(),
                    filename: "Sample request",
                    demo: n === 0,
                    items: n === 0 ? sample().items : analyze(source),
                  })
                }
              >
                <strong>{name}</strong>
                <small>{source}</small>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {open === "shortcuts" && (
        <Modal title="Workspace shortcuts" close={close}>
          <div className="stack">
            {[
              ["Next finding", "J"],
              ["Previous finding", "K"],
              ["Toggle focus mode", "F"],
              ["Search findings", "/"],
              ["Exit focus or close filters", "Esc"],
            ].map(([label, key]) => (
              <div key={key} className="between">
                {label}
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {(open === "edit" || open === "add" || open === "clip") && (
        <Edit
          seed={open === "clip" ? snippet : undefined}
          p={p}
          item={open === "edit" ? selected : undefined}
          close={close}
          done={(i) =>
            update(
              i,
              i.kind === "Unsupported"
                ? "Flagged for missing or conflicting evidence"
                : "Finding saved",
              true,
            )
          }
        />
      )}
      {open === "score" && (
        <Modal title="Spec readiness" close={close}>
          <div className="stack">
            <div className="notice">
              <Info />
              {summary(p)}
            </div>
            {progress.rows.map((r) => (
              <div key={r.label}>
                <div className="between">
                  <strong>
                    {r.label} · {r.weight}%
                  </strong>
                  <small>
                    {r.total ? r.done + " of " + r.total : "Not applicable"}
                  </small>
                </div>
                <progress value={r.done} max={r.total || 1} />
              </div>
            ))}
            <small>
              Only applicable categories count. Review all findings and record
              client approvals before sign-off. High-risk gaps, conflicts and
              unsupported claims block readiness.
            </small>
            {progress.blockers.map((i) => (
              <button
                className="between red"
                key={i.id}
                onClick={() => {
                  close();
                  focusFinding(i);
                }}
              >
                <TriangleAlert />
                {i.title}
                <ChevronRight />
              </button>
            ))}
          </div>
        </Modal>
      )}
      {open === "answer" && selected && (
        <Modal title="Record client answer" close={close}>
          <div className="stack">
            <strong>{selected.question}</strong>
            {selected.quote && (
              <blockquote>
                {passage(p.source, selected)} {selected.opposing}
              </blockquote>
            )}
            <textarea
              value={answer}
              placeholder="Enter the client’s decision…"
              rows={4}
              maxLength={650}
              onChange={(e) => Answer(e.target.value)}
            />
            <small>
              Record only what the client confirmed. Changing this answer resets
              approval.
            </small>
            <div className="actions">
              {selected.answer && (
                <button
                  className="btn"
                  onClick={() =>
                    update(
                      { ...selected, answer: "", approved: false },
                      "Reopened",
                    )
                  }
                >
                  Reopen
                </button>
              )}
              <button
                className="btn primary"
                disabled={!answer.trim()}
                onClick={() =>
                  update(
                    { ...selected, answer: answer.trim(), approved: false },
                    "Decision recorded",
                  )
                }
              >
                Save answer
              </button>
            </div>
          </div>
        </Modal>
      )}
      {open === "approve" && selected && (
        <Modal
          title={
            selected.approved ? "Remove approval?" : "Record client approval?"
          }
          close={close}
        >
          <div className="stack">
            <b>{selected.title}</b>
            <blockquote>
              {selected.answer || passage(p.source, selected)}
            </blockquote>
            <p>
              This is a manual review record. Only mark it approved if the
              client has explicitly agreed.
            </p>
            <div className="actions">
              <button className="btn" onClick={close}>
                Cancel
              </button>
              <button
                className="btn primary"
                onClick={() =>
                  update(
                    { ...selected, approved: !selected.approved },
                    "Approval updated",
                  )
                }
              >
                {selected.approved ? "Remove approval" : "Client approved"}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {open === "export" && (
        <Modal title="Export specification" close={close}>
          <div className="stack">
            <div className="notice">
              <Info />
              {summary(p)}. Check source excerpts, estimates and any baseline
              changes before sharing.
            </div>
            <button className="choice" onClick={() => switchTo(2)}>
              <BookOpen />
              Preview specification
            </button>
            <button className="choice" onClick={download}>
              <FileDown />
              Download Markdown
            </button>
            <button
              className="choice"
              onClick={() => {
                close();
                setTimeout(() => window.print(), 150);
              }}
            >
              <Printer />
              Print / Save as PDF
            </button>
            <button className="choice" onClick={() => copy(markdown(p))}>
              <Copy />
              Copy Markdown
            </button>
          </div>
        </Modal>
      )}
      {open === "privacy" && (
        <Modal title="Privacy and security" close={close}>
          <div className="stack">
            <h3>
              <ShieldCheck />{" "}
              {p.ai
                ? "Gemini-assisted analysis" + (p.model ? " · " + p.model : "")
                : p.fallback
                  ? "Local analysis · Gemini fallback"
                  : "Local analysis"}
            </h3>
            <p>
              Files are read in your browser.{" "}
              {ai || proof
                ? "Gemini runs only if you opt in when analyzing."
                : "Gemini is not configured. Local English rules can miss context and unfamiliar features."}{" "}
              Verify each claim against the complete source.
            </p>
            <p>
              This tab keeps up to 30 drafts in session storage. “Save” sends
              the project, including source text and decisions, to your private
              account. Saved copies stay until deleted.
            </p>
            <p>
              Masking detects common emails, numbers and labeled secrets. Check
              names and other private data yourself, including filenames.
            </p>
            <button className="choice" onClick={() => Open("clear")}>
              <Trash2 />
              Clear this tab’s drafts
            </button>
          </div>
        </Modal>
      )}
      {open === "clear" && (
        <Modal title="Clear this tab?" close={close}>
          <div className="stack">
            <p>
              Unsaved changes will be lost. Your private saved copies will
              remain available.
            </p>
            <button
              className="btn primary"
              onClick={() => {
                sessionStorage.removeItem("scope-tab-v1");
                disconnect();
                setUndo(undefined);
                Stash([]);
                setSnippet(undefined);
                setFocused(false);
                include(null);
                P(sample());
                Saved("");
                reset();
                Tab(0);
                Active("r0");
                close();
              }}
            >
              Clear drafts and reset demo
            </button>
          </div>
        </Modal>
      )}
      {open === "menu" && (
        <Modal title="Project settings" close={close}>
          <div className="stack settingsList">
            <button className="choice" onClick={() => Open("new")}>
              <Plus />
              New project
            </button>
            <button
              className="choice connect"
              onClick={() => {
                close();
                openGemini();
              }}
            >
              <Gem />
              {proof
                ? "Gemini connected"
                : ai
                  ? "Test Gemini"
                  : "Connect Gemini"}
            </button>
            <button className="choice" onClick={() => Open("shortcuts")}>
              <Keyboard />
              Keyboard shortcuts
            </button>
            <button className="choice" onClick={() => Open("samples")}>
              <Layers2 />
              Sample requests
            </button>
            <button className="choice" onClick={library}>
              <Folder />
              Projects
            </button>
            <button className="choice" onClick={() => Open("source")}>
              <Pencil />
              Rename or edit source
            </button>
            <button className="choice" onClick={() => Open("privacy")}>
              <ShieldCheck />
              Privacy and security
            </button>
            <button
              className="choice"
              onClick={() => {
                load({ ...sample(), id: crypto.randomUUID() });
              }}
            >
              <RotateCcw />
              Open fresh café demo
            </button>
          </div>
        </Modal>
      )}
      {open === "save" && (
        <Modal title="Save private project" close={close} busy={busy}>
          <div className="stack">
            <div className="notice">
              <LockKeyhole />
              Your signed-in account only
            </div>
            <p>
              Save the full source, findings and decisions for “{p.name}”.
              Saving again replaces the saved copy of this draft.
            </p>
            <div className="actions">
              <button className="btn" disabled={busy} onClick={close}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy} onClick={save}>
                <Save />
                {busy ? "Saving…" : "Save project"}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {open === "projects" && (
        <Modal title="Projects" close={close}>
          <div className="stack">
            <button className="btn primary" onClick={() => Open("new")}>
              <Plus />
              New project
            </button>
            <strong>In this tab</strong>
            {projects.map((x) => (
              <div className="inline projectLine" key={x.id}>
                <button className="choice" onClick={() => load(x)}>
                  <Folder />
                  {x.name} · v{x.version}
                  {p.id === x.id && <Check />}
                </button>
                <button
                  disabled={busy || !online}
                  aria-label={"Remove " + x.name}
                  className="icon"
                  onClick={() => {
                    Remove(x.id);
                    Open("remove");
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <strong>Private saved copies</strong>
            {busy ? (
              "Loading…"
            ) : !online ? (
              "Saved projects unavailable."
            ) : !records.length ? (
              <small>
                No saved projects yet. Use Save to keep a draft across sessions.
              </small>
            ) : (
              records.map((x) => (
                <div className="inline projectLine" key={x.id}>
                  <button
                    className="choice"
                    onClick={async () => {
                      Busy(true);
                      try {
                        const q = projectSchema.parse(
                          await api("projects?id=" + encodeURIComponent(x.id)),
                        );
                        load(
                          { ...q, id: crypto.randomUUID() },
                          "Opened as a new working copy",
                        );
                      } catch {
                        close();
                        Toast("Could not open saved copy");
                      } finally {
                        Busy(false);
                      }
                    }}
                  >
                    <Cloud />
                    {x.name} · {new Date(x.updated).toLocaleDateString()}
                  </button>
                  <button
                    className="icon"
                    aria-label="Remove saved copy"
                    onClick={() => {
                      Remove(x.id);
                      Open("remove");
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))
            )}
          </div>
        </Modal>
      )}
      {open === "remove" && (
        <Modal title="Delete project?" close={close} busy={busy}>
          <div className="stack">
            <p>
              This permanently removes this draft and its matching private saved
              copy, if present.
            </p>
            <div className="actions">
              <button className="btn" onClick={close} disabled={busy}>
                Cancel
              </button>
              <button
                className="btn primary"
                disabled={busy}
                onClick={removeProject}
              >
                Delete project
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
export default App;
