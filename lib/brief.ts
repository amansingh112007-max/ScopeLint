import { planningSections } from "./planning";
import {
  passage,
  score,
  supported,
  resolved,
  type Item,
  type Project,
} from "./engine";
export function group(p: Project) {
  const live = p.items.filter((i) => !i.dismissed);
  return [
    {
      name: "Verified requirements",
      items: live.filter((i) => i.kind === "Supported" && i.verified),
    },
    {
      name: "Verified exclusions",
      items: live.filter((i) => i.kind === "Excluded" && i.verified),
    },
    {
      name: "Decisions recorded",
      items: live.filter((i) => !supported(i) && resolved(i)),
    },
    {
      name: "Awaiting evidence review",
      items: live.filter((i) => supported(i) && !i.verified),
    },
    {
      name: "Unresolved questions and conflicts",
      items: live.filter((i) => !supported(i) && !resolved(i)),
    },
  ].filter((g) => g.items.length);
}
export const status = (i: Item) =>
  [
    i.kind,
    i.risk + " risk",
    i.approved ? "client approval recorded" : "approval pending",
  ].join(" · ");
export function summary(p: Project) {
  const s = score(p.items);
  return (
    (s.value === null ? "Unscored" : s.value + "% ready") +
    " · " +
    (s.ready
      ? "Reviewed and approved"
      : s.blockers.length
        ? s.blockers.length +
          " blocking issue" +
          (s.blockers.length > 1 ? "s" : "")
        : "Review or approval pending")
  );
}
export function markdown(p: Project) {
  const clean = (s: string) =>
    s.replace(/[\r\n]+/g, " ").replace(/[\\!#*\[\]<>_\x60~|&]/g, "\\$&");
  return [
    "# " + clean(p.name),
    "Draft v" + p.version + " · " + summary(p),
    ...group(p).flatMap((g) => [
      "## " + g.name,
      ...g.items.map((i) =>
        [
          "### " + clean(i.title),
          "*" + status(i) + "*",
          i.question && clean(i.question),
          i.answer && "Recorded answer: " + clean(i.answer),
          passage(p.source, i) &&
            "> " +
              (i.kind === "Gap" ? "Context: " : "Source: ") +
              clean(passage(p.source, i)),
          i.opposing && "> Conflicting passage: " + clean(i.opposing),
          i.reason && "Risk note: " + clean(i.reason),
        ]
          .filter(Boolean)
          .join("\n\n"),
      ),
    ]),
    ...planningSections(p).flatMap((s) => [
      "## " + s.title,
      ...s.lines.map((line) => "- " + clean(line)),
    ]),
    "Generated with ScopeLint. Approvals are recorded manually by the reviewer.",
  ].join("\n\n");
}
