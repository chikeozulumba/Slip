import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import Layout from "../components/Layout";
import { copyText, createSlip, type CreateResponse } from "../lib/api";
import { encrypt } from "../lib/crypto";
import { LANGS } from "../lib/highlight";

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
  const [lang, setLang] = useState<string>("auto");
  const [passphrase, setPassphrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CreateResponse | null>(null);
  const [copyLabel, setCopyLabel] = useState("Copy link");
  const [showQr, setShowQr] = useState(false);

  async function onCreate() {
    setError("");
    if (!content.trim()) {
      setError("Nothing to share yet — paste something first.");
      return;
    }
    setBusy(true);
    try {
      // Encrypt in the browser when a passphrase is set, so the server only ever
      // stores ciphertext. The language hint is dropped for encrypted slips —
      // the server can't (and shouldn't) infer anything from the content.
      const encrypted = passphrase.length > 0;
      const payloadContent = encrypted
        ? await encrypt(content, passphrase)
        : content;
      const data = await createSlip({
        content: payloadContent,
        ttl,
        private: isPrivate,
        lang: encrypted ? "auto" : lang,
      });
      setResult(data);
      setCopyLabel("Copy link");
      setShowQr(false);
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
    setPassphrase("");
    setResult(null);
    setError("");
    setShowQr(false);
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

      <div className="controls">
        <label className="selectfield">
          <span>Syntax</span>
          <select
            className="select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            disabled={passphrase.length > 0}
            aria-label="Syntax highlighting language"
          >
            {LANGS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="selectfield" style={{ flex: 1 }}>
          <span>Passphrase</span>
          <input
            className="input"
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder="Optional — encrypts before upload"
            autoComplete="off"
          />
        </label>
      </div>
      <p className="note">
        {passphrase.length > 0 ? (
          <>
            <b>End-to-end encrypted.</b> Your text is encrypted in this browser;
            the server never sees it. The reader must enter this passphrase —{" "}
            <b>there's no recovery</b> if it's lost.
          </>
        ) : (
          <>
            Friendly links (like <b>swift-otter</b>) are easy to type but
            guessable. Add a <b>passphrase</b> for true end-to-end encryption.
          </>
        )}
      </p>

      <button className="btn btn-primary" onClick={onCreate} disabled={busy}>
        {busy ? "Creating…" : "Create slip"}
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
            {showQr && (
              <div className="qr">
                <QRCodeSVG
                  value={result.url}
                  size={168}
                  marginSize={2}
                  level="M"
                />
                <span>Scan with the other device's camera.</span>
              </div>
            )}
            <div className="row">
              <button className="btn btn-ticket" onClick={onCopy}>
                {copyLabel}
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => setShowQr((v) => !v)}
                aria-pressed={showQr}
              >
                {showQr ? "Hide QR" : "QR code"}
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
