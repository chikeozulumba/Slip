import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import Layout from "../components/Layout";
import { useAuth } from "../lib/auth";
import { listMySlips, deleteSlip, copyText, type MySlip } from "../lib/api";
import { formatBytes } from "../../shared/format";

export default function MySlips() {
  const { user, loading: authLoading } = useAuth();
  const [slips, setSlips] = useState<MySlip[] | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!user) return;
    listMySlips()
      .then(setSlips)
      .catch((e: Error) => setError(e.message));
  }, [user]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 1700);
  }

  async function onCopy(url: string) {
    flash((await copyText(url)) ? "Link copied" : "Copy failed");
  }

  async function onDelete(code: string) {
    if (!confirm("Delete this slip permanently?")) return;
    if (await deleteSlip(code)) {
      setSlips((cur) => (cur ? cur.filter((s) => s.code !== code) : cur));
    } else {
      flash("Could not delete");
    }
  }

  if (authLoading) {
    return (
      <Layout>
        <p className="note">Loading…</p>
      </Layout>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  return (
    <Layout>
      <h2 className="page-title">My Slips</h2>

      {error && <p className="err">{error}</p>}

      {slips === null && !error && <p className="note">Loading your slips…</p>}

      {slips !== null && slips.length === 0 && (
        <div className="center404">
          <p>You haven't saved any slips yet.</p>
          <p>
            <Link to="/">Create your first one</Link>
          </p>
        </div>
      )}

      {slips !== null && slips.length > 0 && (
        <ul className="sliplist">
          {slips.map((s) => (
            <li key={s.code} className="slipitem">
              <div className="slipitem-head">
                <Link className="slipitem-code" to={`/${s.code}`}>
                  {s.code}
                  {s.private ? " · private" : ""}
                  {s.encrypted ? " · 🔒" : ""}
                  {s.lang ? ` · ${s.lang}` : ""}
                </Link>
                <span className="slipitem-meta">
                  {formatBytes(s.bytes)} · {s.expiresLabel}
                </span>
              </div>
              <div className="slipitem-preview">
                {s.encrypted ? "🔒 Encrypted — open to decrypt" : s.preview || "—"}
              </div>
              <div className="row">
                <button className="btn btn-ticket" onClick={() => onCopy(s.url)}>
                  Copy link
                </button>
                <Link className="btn btn-ghost" to={`/${s.code}`}>
                  Open
                </Link>
                <button className="btn btn-ghost btn-danger" onClick={() => onDelete(s.code)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className={`toast${toast ? " show" : ""}`}>{toast}</div>
    </Layout>
  );
}
