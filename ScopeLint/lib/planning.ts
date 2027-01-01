import { passage, featureTitle, type Project } from "./engine";
const numbers = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
];
const format = (n: number) =>
  n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function constraints(source: string) {
  // Prefer explicitly labelled constraints. Avoid guessing between competing amounts.
  function select(pattern: RegExp, label: RegExp, skip: RegExp) {
    const candidates = [...source.matchAll(pattern)].filter(
      (m) =>
        !skip.test(
          source.slice(m.index! + m[0].length, m.index! + m[0].length + 35),
        ),
    );
    if (
      candidates.some(
        (m, i) =>
          i > 0 &&
          /^\s*(?:or|to|through|and|[-–—])\s*$/i.test(
            source.slice(
              candidates[i - 1].index! + candidates[i - 1][0].length,
              m.index,
            ),
          ),
      )
    )
      return undefined;
    const preferred = candidates.filter((m) =>
      label.test(source.slice(Math.max(0, m.index! - 60), m.index)),
    );
    const choices = preferred.length ? preferred : candidates;
    return choices.length === 1 ? choices[0] : undefined;
  }
  const money = select(
    /(?:₹|INR\b|\bRs\.?|\$|USD\b|€|EUR\b|£|GBP\b)\s*(\d[\d,]{0,18}(?:\.\d+)?)(?:\s*(lakhs?\b|crores?\b|k\b|million\b))?/gi,
    /\b(?:budget|spend|cost cap|funding)[^.!?\n\d]{0,32}$/i,
    /^\s*(?:per\b|\/|each\b|a (?:month|week|year|day)\b|(?:delivery )?fee\b)/i,
  );
  const scale = money?.[2]?.toLowerCase() || "";
  const value = money
    ? Number(money[1].replaceAll(",", "")) *
      (scale === "k"
        ? 1000
        : scale.startsWith("lakh")
          ? 1e5
          : scale.startsWith("crore")
            ? 1e7
            : scale === "million"
              ? 1e6
              : 1)
    : 0;
  const currency = /^(₹|rs|inr)/i.test(money?.[0] || "")
    ? "₹"
    : /^(€|eur)/i.test(money?.[0] || "")
      ? "€"
      : /^(£|gbp)/i.test(money?.[0] || "")
        ? "£"
        : "$";
  const period = select(
    /\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[ -]+(day|week|month)s?\b/gi,
    /\b(?:within|deadline|timeline|launch|finish|complete[d]?|ready|ship|deliver|due)[^.!?\n\d]{0,32}$/i,
    /^\s*(?:free |money.back )?(?:trial|subscription|return|refund|retention|warranty|notice|history)\b/i,
  );
  const unit = period?.[2].toLowerCase();
  const weeks = period
    ? (Number(period[1]) || numbers.indexOf(period[1].toLowerCase())) *
      (unit === "day" ? 1 / 7 : unit === "month" ? 30 / 7 : 1)
    : 0;
  return {
    currency,
    value: Number.isFinite(value) ? value : 0,
    weeks: Number.isFinite(weeks) ? weeks : 0,
    budget: value > 0 && Number.isFinite(value) ? currency + format(value) : "",
    duration:
      weeks > 0 && Number.isFinite(weeks) ? period![0].slice(0, 80) : "",
  };
}
function trackedEvidence(p: Project, item: Project["items"][number]) {
  const sentence = passage(p.source, item);
  const offset = item.pos - p.source.lastIndexOf(sentence, item.pos);
  const clause =
    sentence
      .slice(0, offset)
      .split(/, | but | and then /i)
      .pop()! + sentence.slice(offset).split(/, | but | and then /i)[0];
  const detailed =
    item.title === "Mobile platforms" ||
    /\d+\s*(?:%|ms\b|seconds?\b|users?\b|requests?\b|[kmgt]b\b|orders?\b|locations?\b|minutes?\b|restaurants?\b|languages?\b)/i.test(
      clause,
    );
  return (detailed && sentence ? clause : item.quote).slice(0, 160);
}
export function snapshot(p: Project) {
  const { budget, duration } = constraints(p.source);
  return {
    version: p.version,
    budget,
    duration,
    features: p.items
      .filter((i) => !i.dismissed && !["Gap", "Unsupported"].includes(i.kind))
      .map((i) => ({
        title: i.title,
        kind: i.kind,
        quote: trackedEvidence(p, i),
        approved: i.approved,
        answer: i.answer.slice(0, 160),
      })),
  };
}
export function compare(p: Project) {
  const old = p.baseline;
  if (!old) return [];
  const now = snapshot(p);
  const lines: string[] = [];
  const norm = (v: string) =>
    v
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const unmatched = [...now.features];
  for (const a of old.features) {
    const idx = unmatched.findIndex((b) => norm(a.title) === norm(b.title));
    const prefix = a.approved ? "Previously approved · " : "";
    if (idx === -1) {
      lines.push(prefix + "Missing from revision · " + a.title);
      continue;
    }
    const [b] = unmatched.splice(idx, 1);
    if (a.kind !== b.kind)
      lines.push(
        prefix +
          (a.kind === "Excluded" ? "Reintroduced" : "Status changed") +
          " · " +
          b.title +
          " (" +
          a.kind +
          " → " +
          b.kind +
          ")",
      );
    else if (norm(a.quote) !== norm(b.quote))
      lines.push(
        prefix +
          "Evidence changed · " +
          b.title +
          " (“" +
          a.quote +
          "” → “" +
          b.quote +
          "”)",
      );
    else if (a.answer !== b.answer)
      lines.push(
        prefix +
          "Decision changed · " +
          b.title +
          " (" +
          (a.answer || "open") +
          " → " +
          (b.answer || "needs reconfirmation") +
          ")",
      );
  }
  for (const b of unmatched)
    lines.push(
      (b.kind === "Excluded" ? "New exclusion" : "Added") +
        " · " +
        b.title +
        (b.quote ? " — “" + b.quote + "”" : ""),
    );
  for (const k of ["budget", "duration"] as const)
    if (old[k] !== now[k])
      lines.push(
        (k === "budget" ? "Budget" : "Timeline") +
          " changed · " +
          (old[k] || "unspecified") +
          " → " +
          (now[k] || "unspecified"),
      );
  return lines;
}
export function plan(p: Project) {
  const c = constraints(p.source);
  const { hours, rate, weekly } = p.estimates || {};
  const lines: string[] = [];
  const active = p.items.filter((i) => !i.dismissed && i.kind !== "Excluded");
  const names = new Set(
    active
      .filter((i) => i.kind === "Supported" || i.kind === "Ambiguous")
      .map((i) => featureTitle(i.title)),
  );
  const conflicts = active.filter(
    (i) => i.kind === "Conflict" && !i.answer.trim(),
  ).length;
  let overBudget = false,
    overCapacity = false;
  if (conflicts)
    lines.push(
      "Resolve " +
        conflicts +
        " open conflict" +
        (conflicts === 1 ? "" : "s") +
        " before committing to a release.",
    );
  if (c.duration && c.weeks <= 2 && names.size >= 5)
    lines.push(
      names.size +
        " requested capabilities in " +
        c.duration +
        ". Agree on a smaller first release or confirm team capacity.",
    );
  if (names.has("Delivery tracking"))
    lines.push(
      "Confirm the driver location feed, update frequency and permissions before estimating live tracking.",
    );
  if (c.budget && rate) {
    const limit = c.value / rate;
    lines.push(
      "Budget covers " +
        format(limit) +
        " hours at " +
        c.currency +
        format(rate) +
        "/hour." +
        (hours
          ? " Estimated cost " +
            c.currency +
            format(hours * rate) +
            "." +
            (hours > limit
              ? " Over budget by " +
                c.currency +
                format(hours * rate - c.value) +
                "."
              : "")
          : ""),
    );
    if (hours && hours > limit) overBudget = true;
  }
  if (c.duration && weekly) {
    const capacity = c.weeks * weekly;
    lines.push(
      "Team capacity is " +
        format(capacity) +
        " hours at " +
        format(weekly) +
        " hours/week." +
        (hours
          ? " Estimated effort " +
            format(hours) +
            " hours." +
            (hours > capacity
              ? " Short by " + format(hours - capacity) + " hours."
              : "")
          : "") +
        (c.duration.toLowerCase().includes("month")
          ? " Assumes 30 days per month."
          : ""),
    );
    if (hours && hours > capacity) overCapacity = true;
  }
  if (!c.budget || !c.duration)
    lines.push(
      "Confirm " +
        (!c.budget && !c.duration
          ? "budget and timeline"
          : !c.budget
            ? "budget"
            : "timeline") +
        " with the client.",
    );
  if (!hours || !rate || !weekly)
    lines.push(
      "A cost and capacity check needs estimated effort, hourly rate and weekly team hours.",
    );
  const status = overBudget
    ? overCapacity
      ? "Over budget and capacity"
      : "Over budget"
    : overCapacity
      ? "Over capacity"
      : conflicts
        ? "Resolve conflicts"
        : !c.budget || !c.duration || !hours || !rate || !weekly
          ? "Needs estimates"
          : "Within entered limits";
  return { ...c, status, lines };
}
export function planningSections(p: Project) {
  const info = plan(p),
    changes = compare(p);
  const sections = [
    {
      title: "Feasibility",
      lines: [
        info.status +
          " · " +
          (info.budget || "Budget unspecified") +
          " · " +
          (info.duration || "Timeline unspecified"),
        ...info.lines,
      ],
    },
  ];
  if (p.baseline)
    sections.push({
      title: "Scope changes since v" + p.baseline.version,
      lines: changes.length
        ? changes
        : ["No changes detected in tracked findings."],
    });
  return sections;
}
