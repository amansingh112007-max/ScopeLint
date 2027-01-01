"use client";
import { useState, useEffect } from "react";
import {
  CircleCheck,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  TriangleAlert,
  Unplug,
} from "lucide-react";

import { DEFAULT_MODEL } from "../lib/provider";
import { Modal } from "./forms";

import {
  testConnection,
  testReview,
  testSource,
  type Proof,
} from "../lib/live";
export function Gem() {
  return (
    <svg
      className="gem"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 0C13.2 7.7 16.3 10.8 24 12C16.3 13.2 13.2 16.3 12 24C10.8 16.3 7.7 13.2 0 12C7.7 10.8 10.8 7.7 12 0" />
    </svg>
  );
}
export function Connect({
  server,
  getSessionKey,
  close,
  connected,
  disconnect,
  proof,
  review,
}: {
  server: boolean;
  getSessionKey: () => string | undefined;
  close: () => void;
  connected: (key: string, result: Proof) => void;
  disconnect: () => void;
  proof?: Proof;
  review: () => void;
}) {
  const [key, setKey] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [route, setRoute] = useState(proof?.direct ?? true);
  const direct = !server && route;
  const [stage, setStage] = useState("");
  const [started, setStarted] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!busy || !started) return;
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [busy, started]);
  async function test(full = false) {
    if (busy) return;
    setStarted(Date.now());
    setElapsed(0);

    const credential = server
      ? undefined
      : proof
        ? getSessionKey()
        : key.trim();
    setStage("Waiting for Gemini");
    setBusy(true);
    setError("");
    try {
      const result = full
        ? await testReview(credential, setStage, direct)
        : await testConnection(credential, direct, setStage);
      if (!result.quote || !result.model)
        throw Error("The connection check was incomplete.");
      connected(credential || "", { ...result, direct });
      setKey("");
    } catch (e) {
      setError((full ? "Full test failed. " : "") + (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const fullTest = (
    <div className="full-test">
      <small>
        One Google request tests the sample below, evidence checks, a recorded
        answer and Markdown export. ScopeLint saves, reopens and removes a
        temporary private draft. Google usage charges may apply.
      </small>
      <blockquote>{testSource}</blockquote>
      <small>
        Allow up to {direct ? 90 : 75} seconds for Gemini’s response. The
        default model is {DEFAULT_MODEL}. No automatic retries.
      </small>
      <button
        type="button"
        disabled={busy || (!proof && !server && !key.trim())}
        onClick={() => test(true)}
        className="btn primary"
      >
        <Gem />
        Run full test
      </button>
    </div>
  );
  const feedback = busy ? (
    <div className="notice" role="status">
      <LoaderCircle className="spin" />
      <span>
        {stage} · {elapsed}s elapsed
      </span>
    </div>
  ) : error ? (
    <div className="warn" role="alert">
      <TriangleAlert />
      {error}
    </div>
  ) : null;
  return (
    <Modal
      title={proof ? "Gemini connected" : "Connect Gemini"}
      close={close}
      busy={busy}
    >
      {proof ? (
        <div className="stack">
          <div className="success notice">
            <CircleCheck />{" "}
            {error
              ? "Previous successful test"
              : proof.report
                ? "Full test passed"
                : "Live test passed"}{" "}
            · {proof.model}
          </div>
          <div>
            Gemini returned {proof.count}{" "}
            {proof.count === 1 ? "finding" : "findings"} for the test message.
            This quote matched the sample exactly.
            <blockquote>“{proof.quote}”</blockquote>
          </div>
          <small>
            {server
              ? "Using the private server configuration."
              : direct
                ? "Direct to Google from this tab."
                : "Connected through ScopeLint for this tab."}{" "}
            You choose what to send on each review.
          </small>
          {proof.report ? (
            <ul className="check-report">
              {proof.report.map((line) => (
                <li key={line}>
                  <CircleCheck />
                  {line}
                </li>
              ))}
            </ul>
          ) : (
            !busy && fullTest
          )}
          {proof.report && !busy && (
            <button className="btn" onClick={() => test(true)}>
              Run full test again
            </button>
          )}
          {feedback}
          <div className="actions">
            {!server && (
              <button disabled={busy} className="btn" onClick={disconnect}>
                <Unplug />
                Disconnect
              </button>
            )}
            <button disabled={busy} className="btn primary" onClick={review}>
              <Gem />
              Review current request
            </button>
          </div>
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            test();
          }}
          autoComplete="off"
        >
          {!server ? (
            <>
              <label>
                Gemini API key
                <input
                  aria-label="Gemini API key"
                  disabled={busy}
                  type="password"
                  value={key}
                  onChange={(e) => {
                    setError("");
                    setKey(e.target.value);
                  }}
                  placeholder="Paste your key here"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoComplete="off"
                  required
                  maxLength={256}
                />
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="link"
              >
                Get a key in Google AI Studio
              </a>
              <label>
                Connection method
                <select
                  disabled={busy}
                  value={direct ? "direct" : "server"}
                  onChange={(e) => {
                    setRoute(e.target.value === "direct");
                    setError("");
                  }}
                >
                  <option value="direct">Direct to Google</option>
                  <option value="server">Via ScopeLint</option>
                </select>
              </label>
              <div className="notice">
                <LockKeyhole />
                {direct
                  ? "Your browser sends the key and request directly to Google. ScopeLint’s server checks your quota without receiving the key."
                  : "ScopeLint forwards your key and request to Google."}{" "}
                The key stays in memory until you disconnect or reload.
              </div>
            </>
          ) : (
            <div className="notice">
              <KeyRound /> Using the server’s configured key.
            </div>
          )}
          {feedback}
          {!busy && fullTest}
          <small>
            For a connection check only, use Test connection. It sends the same
            sample once without saving a draft.
          </small>
          <div className="actions">
            <button
              className="btn"
              type="button"
              disabled={busy}
              onClick={close}
            >
              Cancel
            </button>
            <button
              disabled={busy || (!server && !key.trim())}
              className="btn primary"
            >
              {busy ? <LoaderCircle className="spin" /> : <Gem />}
              Test connection
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
