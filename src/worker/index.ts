// Slip backend — Hono on Cloudflare Workers.
// Serves the JSON API + the raw-text endpoint, plus email/password auth (JWT in
// an httpOnly cookie), and falls back to the React SPA for every other path.

import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { byteLength, expiresLabel, formatBytes } from "../shared/format";
import { MAX_BYTES, TTL, makeUniqueCode, normalizeLang, slipKey, type SlipRecord } from "./slips";
import {
  COOKIE_NAME,
  TOKEN_TTL_SECONDS,
  createToken,
  hashPassword,
  readToken,
  userKey,
  verifyPassword,
  type Session,
  type User,
} from "./auth";
import type { Context } from "hono";

type Bindings = {
  SLIP_KV: KVNamespace;
  ASSETS: Fetcher;
  JWT_SECRET: string;
};

type AppContext = Context<{ Bindings: Bindings }>;

const app = new Hono<{ Bindings: Bindings }>();

// --- helpers ----------------------------------------------------------------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function currentSession(c: AppContext): Promise<Session | null> {
  const token = getCookie(c, COOKIE_NAME);
  if (!token) return null;
  return readToken(token, c.env.JWT_SECRET);
}

function issueSession(c: AppContext, token: string) {
  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: new URL(c.req.url).protocol === "https:",
    path: "/",
    maxAge: TOKEN_TTL_SECONDS,
  });
}

function userSlipKey(userId: string, code: string): string {
  return `userslip:${userId}:${code}`;
}

// Metadata stored on the per-user index entry so "My Slips" needs only a list().
type SlipIndexMeta = {
  code: string;
  createdAt: number;
  expiresAt: number | null;
  private: boolean;
  lang?: string;
  encrypted: boolean;
  bytes: number;
  preview: string;
};

// --- auth -------------------------------------------------------------------

app.post("/api/auth/register", async (c) => {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid request body." }, 400);
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!EMAIL_RE.test(email)) return c.json({ error: "Enter a valid email address." }, 400);
  if (password.length < 8) return c.json({ error: "Password must be at least 8 characters." }, 400);

  const kv = c.env.SLIP_KV;
  if (await kv.get(userKey(email))) return c.json({ error: "That email is already registered." }, 409);

  const user: User = {
    id: crypto.randomUUID(),
    email,
    passwordHash: await hashPassword(password),
    createdAt: Date.now(),
  };
  await kv.put(userKey(email), JSON.stringify(user));

  issueSession(c, await createToken(user, c.env.JWT_SECRET));
  return c.json({ user: { id: user.id, email: user.email } }, 201);
});

app.post("/api/auth/login", async (c) => {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid request body." }, 400);
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  const raw = await c.env.SLIP_KV.get(userKey(email));
  const user = raw ? (JSON.parse(raw) as User) : null;
  // Always run a verification to keep timing roughly constant whether or not the
  // user exists.
  const ok = await verifyPassword(
    password,
    user?.passwordHash ?? "pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
  );
  if (!user || !ok) return c.json({ error: "Wrong email or password." }, 401);

  issueSession(c, await createToken(user, c.env.JWT_SECRET));
  return c.json({ user: { id: user.id, email: user.email } });
});

app.post("/api/auth/logout", (c) => {
  deleteCookie(c, COOKIE_NAME, { path: "/" });
  return c.body(null, 204);
});

app.get("/api/auth/me", async (c) => {
  const session = await currentSession(c);
  if (!session) return c.json({ user: null });
  return c.json({ user: { id: session.sub, email: session.email } });
});

// --- slips ------------------------------------------------------------------

app.get("/api/health", (c) => c.json({ ok: true }));

app.post("/api/slips", async (c) => {
  let payload: { content?: unknown; ttl?: unknown; private?: unknown; lang?: unknown };
  try {
    payload = await c.req.json();
  } catch {
    return c.json({ error: "Invalid request body." }, 400);
  }

  const content = typeof payload.content === "string" ? payload.content : "";
  if (!content.trim()) return c.json({ error: "Nothing to share — paste some text." }, 400);
  const bytes = byteLength(content);
  if (bytes > MAX_BYTES) {
    return c.json({ error: `Too big — keep it under ${formatBytes(MAX_BYTES)}.` }, 413);
  }

  const ttlKey = typeof payload.ttl === "string" && payload.ttl in TTL ? payload.ttl : "1d";
  const ttl = TTL[ttlKey];
  const isPrivate = payload.private === true;
  const lang = normalizeLang(payload.lang);
  // Content encrypted client-side arrives as an opaque envelope; the server never
  // sees the plaintext. We only note it so My Slips can show a lock, not garble.
  const encrypted = content.startsWith("slip-enc:1:");

  const kv = c.env.SLIP_KV;
  const session = await currentSession(c);
  const code = await makeUniqueCode(kv, isPrivate);
  const createdAt = Date.now();
  const expiresAt = ttl ? createdAt + ttl * 1000 : null;
  const record: SlipRecord = { content, createdAt, expiresAt, private: isPrivate };
  if (lang) record.lang = lang;
  if (session) record.userId = session.sub;

  const putOpts = ttl ? { expirationTtl: ttl } : undefined;
  await kv.put(slipKey(code), JSON.stringify(record), putOpts);

  // Slips created while authenticated are tied to the user via an index entry
  // that shares the slip's TTL (so it disappears when the slip expires).
  if (session) {
    const meta: SlipIndexMeta = {
      code,
      createdAt,
      expiresAt,
      private: isPrivate,
      encrypted,
      bytes,
      // An encrypted slip's content is ciphertext, so don't leak a preview of it.
      preview: encrypted ? "" : content.replace(/\s+/g, " ").trim().slice(0, 120),
    };
    if (lang) meta.lang = lang;
    await kv.put(userSlipKey(session.sub, code), "", { ...putOpts, metadata: meta });
  }

  const origin = new URL(c.req.url).origin;
  return c.json({
    code,
    url: `${origin}/${code}`,
    expiresAt,
    expiresLabel: expiresLabel(expiresAt),
  });
});

// List the current user's slips.
app.get("/api/my/slips", async (c) => {
  const session = await currentSession(c);
  if (!session) return c.json({ error: "Not signed in." }, 401);

  const origin = new URL(c.req.url).origin;
  const list = await c.env.SLIP_KV.list({ prefix: `userslip:${session.sub}:` });
  const slips = list.keys
    .map((k) => k.metadata as SlipIndexMeta | undefined)
    .filter((m): m is SlipIndexMeta => !!m)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((m) => ({
      ...m,
      url: `${origin}/${m.code}`,
      expiresLabel: expiresLabel(m.expiresAt),
    }));
  return c.json({ slips });
});

// Fetch a slip's record (used by the view page). `owned` reflects the caller.
app.get("/api/slips/:code", async (c) => {
  const raw = await c.env.SLIP_KV.get(slipKey(c.req.param("code")));
  if (!raw) return c.json({ error: "Not found" }, 404);
  const data = JSON.parse(raw) as SlipRecord;
  const session = await currentSession(c);
  return c.json({
    content: data.content,
    createdAt: data.createdAt,
    expiresAt: data.expiresAt,
    private: data.private,
    lang: data.lang ?? null,
    owned: !!data.userId && data.userId === session?.sub,
  });
});

// Delete a slip. Owned slips can only be deleted by their owner; anonymous
// (ownerless) slips remain deletable by anyone with the code.
app.delete("/api/slips/:code", async (c) => {
  const code = c.req.param("code");
  const kv = c.env.SLIP_KV;
  const raw = await kv.get(slipKey(code));
  if (!raw) return c.body(null, 204);
  const data = JSON.parse(raw) as SlipRecord;

  if (data.userId) {
    const session = await currentSession(c);
    if (session?.sub !== data.userId) {
      return c.json({ error: "Only the owner can delete this slip." }, 403);
    }
    await kv.delete(userSlipKey(data.userId, code));
  }

  await kv.delete(slipKey(code));
  return c.body(null, 204);
});

// Raw text — exact original bytes, for curl/wget/scripts.
app.get("/raw/:code", async (c) => {
  const raw = await c.env.SLIP_KV.get(slipKey(c.req.param("code")));
  if (!raw) return c.text("Not found", 404);
  const data = JSON.parse(raw) as SlipRecord;
  return c.text(data.content, 200, { "x-content-type-options": "nosniff" });
});

// Everything else: hand off to the SPA. With `not_found_handling:
// single-page-application`, unmatched routes (e.g. /swift-otter) return index.html.
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
