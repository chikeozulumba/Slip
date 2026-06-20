import worker from "../src/worker.js";
import assert from "node:assert";

// Minimal in-memory mock of a Workers KV namespace.
function mockKV() {
  const store = new Map();
  return {
    _store: store,
    _puts: [],
    async get(key) {
      const e = store.get(key);
      return e ? e.value : null;
    },
    async put(key, value, opts) {
      this._puts.push({ key, opts: opts || null });
      store.set(key, { value, opts: opts || null });
    },
    async delete(key) {
      store.delete(key);
    },
  };
}

const env = () => ({ SLIP_KV: mockKV() });
const req = (path, init) => new Request("https://slip.test" + path, init);
const post = (body) =>
  req("/api/slips", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

let passed = 0;
async function test(name, fn) {
  try { await fn(); console.log("  ok  " + name); passed++; }
  catch (e) { console.error("FAIL  " + name + "\n      " + e.message); process.exitCode = 1; }
}

// 1. Home page renders
await test("GET / serves the paste page", async () => {
  const r = await worker.fetch(req("/"), env());
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /Slip/);
  assert.match(html, /<textarea/);
  assert.match(r.headers.get("content-type"), /text\/html/);
});

// 2. Create returns a friendly code + stores it
await test("POST creates a friendly slip and stores it in KV", async () => {
  const e = env();
  const r = await worker.fetch(post({ content: "hello logs", ttl: "1d" }), e);
  assert.equal(r.status, 200);
  const data = await r.json();
  assert.match(data.code, /^[a-z]+-[a-z]+$/, "code should be two lowercase words");
  assert.equal(data.url, "https://slip.test/" + data.code);
  assert.ok(await e.SLIP_KV.get(data.code), "record must exist in KV");
});

// 3. View page shows content + a copy control
await test("GET /:code renders the content for reading", async () => {
  const e = env();
  const c = await (await worker.fetch(post({ content: "stack trace here", ttl: "1h" }), e)).json();
  const r = await worker.fetch(req("/" + c.code), e);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /stack trace here/);
  assert.match(html, /Copy all/);
});

// 4. Raw endpoint returns exact bytes as text/plain
await test("GET /raw/:code returns the exact original text", async () => {
  const e = env();
  const original = "line1\nline2\n  indented";
  const c = await (await worker.fetch(post({ content: original, ttl: "1w" }), e)).json();
  const r = await worker.fetch(req("/raw/" + c.code), e);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /text\/plain/);
  assert.equal(await r.text(), original);
});

// 5. XSS: angle brackets are escaped in the HTML view
await test("view page escapes HTML in user content (no XSS)", async () => {
  const e = env();
  const c = await (await worker.fetch(post({ content: "<script>alert(1)</script>", ttl: "1d" }), e)).json();
  const html = await (await worker.fetch(req("/" + c.code), e)).text();
  assert.ok(!html.includes("<script>alert(1)</script>"), "raw script must not appear");
  assert.match(html, /&lt;script&gt;/);
});

// 6. Private option => long codeword, no dash
await test("private slips get a long unguessable code", async () => {
  const e = env();
  const c = await (await worker.fetch(post({ content: "secret token", ttl: "1d", private: true }), e)).json();
  assert.ok(c.code.length >= 16, "private code should be long");
  assert.ok(!c.code.includes("-"), "private code should not be word-style");
});

// 7. Oversized content is rejected
await test("oversized content returns 413", async () => {
  const big = "x".repeat(200 * 1024 + 1);
  const r = await worker.fetch(post({ content: big, ttl: "1d" }), env());
  assert.equal(r.status, 413);
});

// 8. Empty content is rejected
await test("empty content returns 400", async () => {
  const r = await worker.fetch(post({ content: "   ", ttl: "1d" }), env());
  assert.equal(r.status, 400);
});

// 9. TTL maps to KV expirationTtl
await test("expiry option is passed to KV as expirationTtl", async () => {
  const e = env();
  await (await worker.fetch(post({ content: "x", ttl: "1h" }), e)).json();
  const put = e.SLIP_KV._puts.at(-1);
  assert.equal(put.opts.expirationTtl, 3600);
});

// 10. "never" stores without a TTL
await test("never-expire slips store without a TTL", async () => {
  const e = env();
  const c = await (await worker.fetch(post({ content: "keep me", ttl: "never" }), e)).json();
  const put = e.SLIP_KV._puts.at(-1);
  assert.equal(put.opts, null);
  assert.equal(c.expiresAt, null);
});

// 11. Delete removes it; then 404
await test("DELETE removes the slip and view 404s after", async () => {
  const e = env();
  const c = await (await worker.fetch(post({ content: "temp", ttl: "1d" }), e)).json();
  const d = await worker.fetch(req("/api/slips/" + c.code, { method: "DELETE" }), e);
  assert.equal(d.status, 204);
  const v = await worker.fetch(req("/" + c.code), e);
  assert.equal(v.status, 404);
});

// 12. Unknown code => 404 page
await test("unknown code shows the 404 page", async () => {
  const r = await worker.fetch(req("/does-not-exist"), env());
  assert.equal(r.status, 404);
  assert.match(await r.text(), /doesn't exist/);
});

console.log("\n" + passed + " checks passed.");
