import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/Layout";
import { getSlip, deleteSlip, copyText, type SlipRecord } from "../lib/api";
import { byteLength, formatBytes, expiresLabel } from "../../shared/format";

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

  useEffect(() => {
    document.title = `Slip — ${code}`;
    let active = true;
    setState({ status: "loading" });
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

  const { slip } = state;
  return (
    <Layout>
      <div className="viewcard">
        <div className="top">
          <span>
            {code} · {formatBytes(byteLength(slip.content))}
          </span>
          <span>{expiresLabel(slip.expiresAt)}</span>
        </div>
        {/* React escapes text content, so user input renders safely (no XSS). */}
        <pre className="code">{slip.content}</pre>
      </div>
      <div className="controls" style={{ marginTop: 16 }}>
        <button className="btn btn-ticket" onClick={() => onCopyAll(slip.content)}>
          Copy all
        </button>
        <a className="btn btn-ghost" href={`/raw/${encodeURIComponent(code)}`}>
          Raw
        </a>
        {slip.owned && (
          <button className="btn btn-ghost btn-danger" onClick={onDelete}>
            Delete now
          </button>
        )}
      </div>
      <div className={`toast${toast ? " show" : ""}`}>{toast}</div>
    </Layout>
  );
}
