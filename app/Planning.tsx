import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { compare, plan, snapshot, planningSections } from "../lib/planning";
import type { Project } from "../lib/engine";

export function PlanningBrief({ p }: { p: Project }) {
  return (
    <>
      {planningSections(p).map((s) => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          {s.lines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </section>
      ))}
    </>
  );
}
export function Planning({
  p,
  change,
  revise,
}: {
  p: Project;
  change: (q: Project) => void;
  revise: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const info = plan(p);
  const diff = compare(p);
  const baseline = p.baseline;
  const fields = [
    ["hours", "Estimated work (hours)"],
    ["weekly", "Team hours per week"],
    ["rate", "Hourly rate" + (info.budget ? " (" + info.currency + ")" : "")],
  ] as const;
  return (
    <details className="planning">
      <summary>
        Feasibility and scope changes
        <ChevronDown />
      </summary>
      <div className="planBody">
        <section>
          <h3>Budget and timeline</h3>
          <p>
            {[info.budget, info.duration, info.status]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <small>
            Check the detected constraints against the request. Enter your
            team’s estimates for this release. Costs cover labor only. Estimates
            and scope changes appear in exported briefs.
          </small>
          <div className="planInputs">
            {fields.map(([k, name]) => (
              <label key={k}>
                {name}
                <input
                  type="number"
                  min="0.01"
                  max="1000000000"
                  step="any"
                  placeholder="Unset"
                  value={p.estimates?.[k] ?? ""}
                  onChange={(e) => {
                    const value = e.currentTarget.valueAsNumber;
                    if (value > 1e9) return;
                    change({
                      ...p,
                      estimates: {
                        ...p.estimates,
                        [k]: value > 0 ? value : undefined,
                      },
                    });
                  }}
                />
              </label>
            ))}
          </div>
          <ul>
            {info.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        <section>
          <h3>
            {baseline
              ? "Compare with v" + baseline.version
              : "Scope creep review"}
          </h3>
          <small>
            {baseline
              ? "Check additions and changed commitments with the client. A missing finding may reflect different analysis."
              : "Set a baseline, then edit the full request to compare revisions. The first edit also creates a baseline automatically."}
          </small>
          {baseline &&
            (diff.length ? (
              <ul>
                {diff.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            ) : (
              <p>No changes detected in tracked findings.</p>
            ))}
          <small>
            The baseline retains short excerpts and answers with this draft.
            Remove it before sharing sensitive changes.
          </small>
          <div className="actions">
            {confirm ? (
              <>
                <button className="btn small" onClick={() => setConfirm(false)}>
                  Cancel
                </button>
                <button
                  className="btn small"
                  onClick={() => {
                    change({ ...p, baseline: undefined });
                    setConfirm(false);
                  }}
                >
                  Remove baseline
                </button>
                <button
                  className="btn small primary"
                  onClick={() => {
                    change({ ...p, baseline: snapshot(p) });
                    setConfirm(false);
                  }}
                >
                  Replace with v{p.version}
                </button>
              </>
            ) : (
              <>
                <button
                  className="btn small"
                  onClick={() =>
                    baseline
                      ? setConfirm(true)
                      : change({ ...p, baseline: snapshot(p) })
                  }
                >
                  {baseline ? "Manage baseline" : "Set baseline"}
                </button>
                <button className="btn small primary" onClick={revise}>
                  Edit request
                </button>
              </>
            )}
          </div>
        </section>
      </div>
    </details>
  );
}
