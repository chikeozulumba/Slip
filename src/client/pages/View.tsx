import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import { getSlip, deleteSlip, copyText, type SlipRecord } from "../lib/api";
import { byteLength, formatBytes, expiresLabel } from "../../shared/format";
import { isEncrypted, decrypt } from "../lib/crypto";
import { highlight } from "../lib/highlight";

type State =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error"; message: string }
  | { status: "ready"; slip: SlipRecord }
  | { status: "deleted" };

export default function View() {
  const { code = "" } = useParams();
  const [state, setState] = useState<State>({ status: "loading" });
  const [toast, setToast] = useState("");
  // For encrypted slips: the passphrase form and, once unlocked, the plaintext.
  const [passphrase, setPassphrase] = useState("");
  const [plaintext, setPlaintext] = useState<string | null>(null);
  const [unlockError, setUnlockError] = useState("");

  useEffect(() => {
    document.title = `Slip — ${code}`;
    let active = true;
    setState({ status: "loading" });
    setPlaintext(null);
    setPassphrase("");
    setUnlockError("");
    getSlip(code)
      .then((slip) => {
        if (!active) return;
        setState(slip ? { status: "ready", slip } : { status: "missing" });
      })
      .catch((e: Error) => active && setState({ status: "error", message: e.message }));
    return () => {
      active = false;
    };
  }, [code]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 1700);
  }

  async function onCopyAll(content: string) {
    const ok = await copyText(content);
    flash(ok ? "Copied to clipboard" : "Copy failed — select manually");
  }

  async function onDelete() {
    if (!confirm("Delete this slip permanently?")) return;
    const ok = await deleteSlip(code);
    if (ok) setState({ status: "deleted" });
    else flash("Could not delete");
  }

  const slip = state.status === "ready" ? state.slip : null;
  const encrypted = !!slip && isEncrypted(slip.content);
  const locked = encrypted && plaintext === null;
  // The text actually shown: stored content, or the decrypted plaintext.
  const text = encrypted ? plaintext ?? "" : slip?.content ?? "";

  async function onUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!slip) return;
    setUnlockError("");
    try {
      setPlaintext(await decrypt(slip.content, passphrase));
    } catch (err) {
      setUnlockError((err as Error).message);
    }
  }

  // Highlight only what's displayed. Encrypted slips carry no language hint, so
  // they autodetect once decrypted.
  const highlighted = useMemo(
    () => (locked || !slip ? "" : highlight(text, slip.lang ?? undefined)),
    [text, slip, locked],
  );

  if (state.status === "loading") {
    return (
      <Layout>
        <p className="note">Loading…</p>
      </Layout>
    );
  }

  if (state.status === "missing") {
    return (
      <Layout>
        <div className="center404">
          <h1>404</h1>
          <p>This slip doesn't exist, or it expired and was cleaned up.</p>
          <p>
            <Link to="/">Create a new slip</Link>
          </p>
        </div>
      </Layout>
    );
  }

  if (state.status === "deleted") {
    return (
      <Layout>
        <div className="center404">
          <h1>Gone.</h1>
          <p>This slip was deleted.</p>
          <p>
            <Link to="/">Make a new one</Link>
          </p>
        </div>
      </Layout>
    );
  }

  if (state.status === "error") {
    return (
      <Layout>
        <p className="err">{state.message}</p>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="viewcard">
        <div className="top">
          <span>
            {code} · {formatBytes(byteLength(slip!.content))}
            {encrypted && " · 🔒 encrypted"}
          </span>
          <span>{expiresLabel(slip!.expiresAt)}</span>
        </div>
        {locked ? (
          <form className="unlock" onSubmit={onUnlock}>
            <p>This slip is end-to-end encrypted. Enter its passphrase to read it.</p>
            <input
              className="input"
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Passphrase"
              autoComplete="off"
              autoFocus
            />
            <button className="btn btn-primary" type="submit" style={{ marginTop: 12 }}>
              Decrypt
            </button>
            <p className="err" role="alert" aria-live="polite">
              {unlockError}
            </p>
          </form>
        ) : (
          // hljs escapes the source text, so this HTML is safe to inject.
          <pre className="code hljs">
            <code dangerouslySetInnerHTML={{ __html: highlighted }} />
          </pre>
        )}
      </div>
      {!locked && (
        <div className="controls" style={{ marginTop: 16 }}>
          <button className="btn btn-ticket" onClick={() => onCopyAll(text)}>
            Copy all
          </button>
          {!encrypted && (
            <a className="btn btn-ghost" href={`/raw/${encodeURIComponent(code)}`}>
              Raw
            </a>
          )}
          {slip!.owned && (
            <button className="btn btn-ghost btn-danger" onClick={onDelete}>
              Delete now
            </button>
          )}
        </div>
      )}
      <div className={`toast${toast ? " show" : ""}`}>{toast}</div>
    </Layout>
  );
}
