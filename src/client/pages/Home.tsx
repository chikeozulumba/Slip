import { useState } from "react";
import Layout from "../components/Layout";
import { copyText, createSlip, type CreateResponse } from "../lib/api";

const TTLS = [
  { key: "1h", label: "1 hour" },
  { key: "1d", label: "1 day" },
  { key: "1w", label: "1 week" },
  { key: "never", label: "Never" },
] as const;

export default function Home() {
  const [content, setContent] = useState("");
  const [ttl, setTtl] = useState<string>("1d");
  const [isPrivate, setIsPrivate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CreateResponse | null>(null);
  const [copyLabel, setCopyLabel] = useState("Copy link");

  async function onCreate() {
    setError("");
    if (!content.trim()) {
      setError("Nothing to share yet — paste something first.");
      return;
    }
    setBusy(true);
    try {
      const data = await createSlip({ content, ttl, private: isPrivate });
      setResult(data);
      setCopyLabel("Copy link");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onCopy() {
    if (!result) return;
    const ok = await copyText(result.url);
    setCopyLabel(ok ? "Copied ✓" : "Copy failed");
    setTimeout(() => setCopyLabel("Copy link"), 1600);
  }

  function onNew() {
    setContent("");
    setResult(null);
    setError("");
  }

  return (
    <Layout>
      <label className="field" htmlFor="content">
        Paste your snippet
      </label>
      <textarea
        id="content"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Paste anything text."
        style={{ resize: "none" }}
      />

      <div className="controls">
        <div className="seg" role="group" aria-label="Link expiry">
          {TTLS.map((t) => (
            <button
              key={t.key}
              type="button"
              data-ttl={t.key}
              aria-pressed={ttl === t.key}
              onClick={() => setTtl(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="toggle">
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(e) => setIsPrivate(e.target.checked)}
          />
          <span className="track"></span>Unguessable link
        </label>
      </div>
      <p className="note">
        Friendly links (like <b>swift-otter</b>) are easy to type on your laptop
        but guessable. Turn on <b>Unguessable link</b> for anything sensitive.
      </p>

      <button className="btn btn-primary" onClick={onCreate} disabled={busy}>
        {busy ? "Creating…" : "Create link"}
      </button>
      <p className="err" role="alert" aria-live="polite">
        {error}
      </p>

      {result && (
        <div className="ticket">
          <div className="stub">
            <span>Your link</span>
            <span>{result.expiresLabel}</span>
          </div>
          <div className="perf"></div>
          <div className="body">
            <div className="link-big">{result.url}</div>
            <div className="row">
              <button className="btn btn-ticket" onClick={onCopy}>
                {copyLabel}
              </button>
              <a
                className="btn btn-ghost"
                href={result.url}
                target="_blank"
                rel="noopener"
              >
                Open
              </a>
              <button className="btn btn-ghost" onClick={onNew}>
                New slip
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
