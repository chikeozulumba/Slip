import { describe, it, expect } from "vitest";
import app from "../src/worker/index";

// Minimal in-memory mock of a Workers KV namespace (get/put/delete/list + metadata).
function mockKV() {
  const store = new Map<string, { value: string; opts: { metadata?: unknown } | null }>();
  return {
    _store: store,
    _puts: [] as { key: string; opts: unknown }[],
    async get(key: string) {
      return store.get(key)?.value ?? null;
    },
    async put(key: string, value: string, opts?: { metadata?: unknown }) {
      this._puts.push({ key, opts: opts ?? null });
      store.set(key, { value, opts: opts ?? null });
    },
    async delete(key: string) {
      store.delete(key);
    },
    async list({ prefix = "" }: { prefix?: string } = {}) {
      const keys = [...store.entries()]
        .filter(([k]) => k.startsWith(prefix))
        .map(([name, e]) => ({ name, metadata: e.opts?.metadata }));
      return { keys, list_complete: true, cacheStatus: null };
    },
  };
}

// ASSETS is only used by the SPA fallback, which these API tests don't hit.
const env = () => ({
  SLIP_KV: mockKV(),
  ASSETS: { fetch: async () => new Response(null) },
  JWT_SECRET: "test-secret",
});

// Register a user and return the Cookie header to authenticate later requests.
async function authCookie(e: ReturnType<typeof env>, email: string) {
  const r = await app.request(
    `${base}/api/auth/register`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "password123" }),
    },
    e,
  );
  return r.headers.get("set-cookie")!.split(";")[0];
}

const base = "https://slip.test";
const post = (body: unknown, e: ReturnType<typeof env>) =>
  app.request(
    `${base}/api/slips`,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
    e,
  );

describe("Slip API", () => {
  it("POST creates a friendly slip and stores it in KV", async () => {
    const e = env();
    const r = await post({ content: "hello logs", ttl: "1d" }, e);
    expect(r.status).toBe(200);
    const data = await r.json();
    expect(data.code).toMatch(/^[a-z]+-[a-z]+$/);
    expect(data.url).toBe(`${base}/${data.code}`);
    expect(await e.SLIP_KV.get(`slip:${data.code}`)).toBeTruthy();
  });

  it("GET /api/slips/:code returns the stored record", async () => {
    const e = env();
    const c = await (await post({ content: "stack trace here", ttl: "1h" }, e)).json();
    const r = await app.request(`/api/slips/${c.code}`, {}, e);
    expect(r.status).toBe(200);
    const rec = await r.json();
    expect(rec.content).toBe("stack trace here");
  });

  it("GET /raw/:code returns the exact original text", async () => {
    const e = env();
    const original = "line1\nline2\n  indented";
    const c = await (await post({ content: original, ttl: "1w" }, e)).json();
    const r = await app.request(`/raw/${c.code}`, {}, e);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toMatch(/text\/plain/);
    expect(await r.text()).toBe(original);
  });

  it("private slips get a long unguessable code", async () => {
    const e = env();
    const c = await (await post({ content: "secret token", ttl: "1d", private: true }, e)).json();
    expect(c.code.length).toBeGreaterThanOrEqual(16);
    expect(c.code).not.toContain("-");
  });

  it("oversized content returns 413", async () => {
    const big = "x".repeat(200 * 1024 + 1);
    const r = await post({ content: big, ttl: "1d" }, env());
    expect(r.status).toBe(413);
  });

  it("empty content returns 400", async () => {
    const r = await post({ content: "   ", ttl: "1d" }, env());
    expect(r.status).toBe(400);
  });

  it("expiry option is passed to KV as expirationTtl", async () => {
    const e = env();
    await post({ content: "x", ttl: "1h" }, e);
    const put = e.SLIP_KV._puts.at(-1)!;
    expect((put.opts as { expirationTtl: number }).expirationTtl).toBe(3600);
  });

  it("never-expire slips store without a TTL", async () => {
    const e = env();
    const c = await (await post({ content: "keep me", ttl: "never" }, e)).json();
    const put = e.SLIP_KV._puts.at(-1)!;
    expect(put.opts).toBeNull();
    expect(c.expiresAt).toBeNull();
  });

  it("DELETE removes the slip; then it 404s", async () => {
    const e = env();
    const c = await (await post({ content: "temp", ttl: "1d" }, e)).json();
    const d = await app.request(`/api/slips/${c.code}`, { method: "DELETE" }, e);
    expect(d.status).toBe(204);
    const v = await app.request(`/api/slips/${c.code}`, {}, e);
    expect(v.status).toBe(404);
  });

  it("unknown code returns 404 from the API", async () => {
    const r = await app.request("/api/slips/does-not-exist", {}, env());
    expect(r.status).toBe(404);
  });

  it("stores a valid language hint and returns it on the view endpoint", async () => {
    const e = env();
    const c = await (await post({ content: "print('hi')", ttl: "1d", lang: "python" }, e)).json();
    const rec = await (await app.request(`/api/slips/${c.code}`, {}, e)).json();
    expect(rec.lang).toBe("python");
  });

  it("ignores an invalid language hint (defaults to autodetect)", async () => {
    const e = env();
    const c = await (await post({ content: "x", ttl: "1d", lang: "../../etc/passwd" }, e)).json();
    const rec = await (await app.request(`/api/slips/${c.code}`, {}, e)).json();
    expect(rec.lang).toBeNull();
  });

  it("health check responds ok", async () => {
    const r = await app.request("/api/health", {}, env());
    expect(await r.json()).toEqual({ ok: true });
  });
});

describe("Auth & ownership", () => {
  const json = (path: string, body: unknown, e: ReturnType<typeof env>, cookie?: string) =>
    app.request(
      `${base}${path}`,
      {
        method: "POST",
        headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
        body: JSON.stringify(body),
      },
      e,
    );

  it("registers a user and sets an httpOnly session cookie", async () => {
    const e = env();
    const r = await json("/api/auth/register", { email: "a@b.com", password: "password123" }, e);
    expect(r.status).toBe(201);
    expect((await r.json()).user.email).toBe("a@b.com");
    expect(r.headers.get("set-cookie")).toMatch(/slip_session=.*HttpOnly/i);
  });

  it("rejects duplicate registration and short passwords", async () => {
    const e = env();
    await json("/api/auth/register", { email: "a@b.com", password: "password123" }, e);
    expect((await json("/api/auth/register", { email: "a@b.com", password: "password123" }, e)).status).toBe(409);
    expect((await json("/api/auth/register", { email: "c@b.com", password: "short" }, e)).status).toBe(400);
  });

  it("logs in with correct password and rejects wrong ones", async () => {
    const e = env();
    await json("/api/auth/register", { email: "a@b.com", password: "password123" }, e);
    expect((await json("/api/auth/login", { email: "a@b.com", password: "password123" }, e)).status).toBe(200);
    expect((await json("/api/auth/login", { email: "a@b.com", password: "nope" }, e)).status).toBe(401);
  });

  it("ties slips to the user and lists them in My Slips", async () => {
    const e = env();
    const cookie = await authCookie(e, "owner@b.com");
    await json("/api/slips", { content: "mine", ttl: "1d" }, e, cookie);
    const r = await app.request(`${base}/api/my/slips`, { headers: { cookie } }, e);
    const { slips } = await r.json();
    expect(slips).toHaveLength(1);
    expect(slips[0].preview).toBe("mine");
    expect(slips[0].encrypted).toBe(false);
  });

  it("never previews encrypted slip content in My Slips", async () => {
    const e = env();
    const cookie = await authCookie(e, "owner@b.com");
    // The client encrypts before upload; the server only sees the opaque envelope.
    await json("/api/slips", { content: "slip-enc:1:AAAA:BBBB:CCCC", ttl: "1d" }, e, cookie);
    const r = await app.request(`${base}/api/my/slips`, { headers: { cookie } }, e);
    const { slips } = await r.json();
    expect(slips[0].encrypted).toBe(true);
    expect(slips[0].preview).toBe("");
  });

  it("My Slips requires authentication", async () => {
    const r = await app.request(`${base}/api/my/slips`, {}, env());
    expect(r.status).toBe(401);
  });

  it("only the owner can delete an owned slip", async () => {
    const e = env();
    const cookie = await authCookie(e, "owner@b.com");
    const c = await (await json("/api/slips", { content: "secret", ttl: "1d" }, e, cookie)).json();

    // Anonymous delete is forbidden.
    const anon = await app.request(`${base}/api/slips/${c.code}`, { method: "DELETE" }, e);
    expect(anon.status).toBe(403);
    expect(await e.SLIP_KV.get(`slip:${c.code}`)).toBeTruthy();

    // Owner can delete; the user index entry is cleaned up too.
    const owner = await app.request(`${base}/api/slips/${c.code}`, { method: "DELETE", headers: { cookie } }, e);
    expect(owner.status).toBe(204);
    expect(await e.SLIP_KV.get(`slip:${c.code}`)).toBeNull();
    const list = await app.request(`${base}/api/my/slips`, { headers: { cookie } }, e);
    expect((await list.json()).slips).toHaveLength(0);
  });

  it("anonymous slips remain deletable by anyone", async () => {
    const e = env();
    const c = await (await post({ content: "public", ttl: "1d" }, e)).json();
    const r = await app.request(`${base}/api/slips/${c.code}`, { method: "DELETE" }, e);
    expect(r.status).toBe(204);
  });

  it("exposes ownership on the view endpoint", async () => {
    const e = env();
    const cookie = await authCookie(e, "owner@b.com");
    const c = await (await json("/api/slips", { content: "x", ttl: "1d" }, e, cookie)).json();
    const ownerView = await (await app.request(`${base}/api/slips/${c.code}`, { headers: { cookie } }, e)).json();
    expect(ownerView.owned).toBe(true);
    const anonView = await (await app.request(`${base}/api/slips/${c.code}`, {}, e)).json();
    expect(anonView.owned).toBe(false);
  });
});
