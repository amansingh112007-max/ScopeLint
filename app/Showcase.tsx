import { ArrowRight } from "lucide-react";

export function Wordmark({ home }: { home: () => void }) {
  return (
    <button className="wordmark" onClick={home} aria-label="ScopeLint home">
      <img width="30" height="30" src="/favicon.svg" alt="" />
      ScopeLint
    </button>
  );
}

export default function Showcase({
  enter,
}: {
  enter: (mode: "open" | "new" | "sample") => void;
}) {
  return (
    <div className="showcase">
      <header className="topbar">
        <div className="barInner">
          <Wordmark
            home={() => {
              document.documentElement.scrollTop = 0;
            }}
          />
          <nav aria-label="Main">
            <button onClick={() => enter("open")}>
              Open workspace <ArrowRight />
            </button>
          </nav>
        </div>
      </header>
      <main>
        <section className="intro">
          <h1>Turn client requests into clear specifications.</h1>
          <p>
            ScopeLint flags vague requirements, missing decisions and
            contradictions. Review each finding against the original text before
            you commit to the scope.
          </p>
          <div className="introActions">
            <button className="btn primary" onClick={() => enter("new")}>
              Start Analysis <ArrowRight />
            </button>
            <button className="btn" onClick={() => enter("sample")}>
              Try Sample
            </button>
          </div>
        </section>
        <ol className="workflow" aria-label="How ScopeLint works">
          <li>
            <strong>Analyze</strong>Paste a request or upload a TXT or PDF file.
          </li>
          <li>
            <strong>Review</strong>Check the evidence and record answers to open
            questions.
          </li>
          <li>
            <strong>Export</strong>Check readiness and save the specification as
            Markdown or PDF.
          </li>
        </ol>
      </main>
      <footer>ScopeLint · Tech Titans</footer>
    </div>
  );
}
