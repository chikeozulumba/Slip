import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";

export default function Layout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  async function onLogout() {
    await logout();
    navigate("/");
  }

  return (
    <div className="wrap">
      <div className="brand">
        <Link className="mark" to="/">
          <b>S</b>lip<b>I</b>t
        </Link>
        <span className="tag">paste here, open there</span>
        <nav className="nav">
          {loading ? null : user ? (
            <>
              <Link to="/my">My Slips</Link>
              <span className="who">{user.email}</span>
              <button type="button" className="linkbtn" onClick={onLogout}>
                Log out
              </button>
            </>
          ) : (
            <Link to="/login">Log in</Link>
          )}
        </nav>
      </div>
      {children}
    </div>
  );
}
