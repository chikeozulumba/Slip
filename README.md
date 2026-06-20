# Slip

A personal cross-device clipboard. Paste a snippet on your phone, get a short
friendly link (like `slip.you.workers.dev/swift-otter`), and open it on your
laptop. Built for the "copy an error log on my Android phone → read it on my PC"
workflow, without bouncing it through a chat app.

- **Friendly short links** — two readable words, easy to type on the other device.
- **Per-paste expiry** — 1 hour, 1 day, 1 week, or never. Handled natively by KV.
- **Unguessable mode** — a toggle that mints a long random link for sensitive text.
- **Copy all / Raw / Delete now** on the view page.
- **One file, no database to run** — Cloudflare Worker + KV.

## How it works

```
  phone  ──POST /api/slips──▶  Worker  ──put──▶  KV  (auto-expires via TTL)
                                  │
  laptop ──GET /swift-otter──▶  Worker  ──get──▶  KV  ──▶  rendered page + Copy all
```

The Worker serves the paste page, stores each slip in KV under its code, and
serves the view page. KV's built-in `expirationTtl` deletes expired slips for
you — there's no cleanup job.

## Deploy (free tier, ~5 minutes)

You need a free [Cloudflare](https://dash.cloudflare.com/sign-up) account and
Node.js installed.

```bash
# 1. Install deps
npm install

# 2. Log in (opens a browser)
npx wrangler login

# 3. Create the KV namespace
npx wrangler kv namespace create SLIP_KV
#    -> copy the printed id into wrangler.toml (replace PASTE_YOUR_KV_NAMESPACE_ID_HERE)

# 4. Ship it
npm run deploy
```

Wrangler prints your URL, e.g. `https://slip.<your-subdomain>.workers.dev`.
Bookmark it on both devices and you're done.

### Run locally first (optional)

```bash
npm run dev      # serves at http://localhost:8787 with a local KV
npm test         # runs the test suite (no account needed)
```

### Use your own domain (optional)

In the Cloudflare dashboard, add a route or custom domain to the Worker — e.g.
`c.yourdomain.com` — for even shorter links.

## Notes & limits

- **Size cap:** 200 KB per slip (plenty for logs; tune `MAX_BYTES` in
  `src/worker.js`).
- **Privacy:** friendly word-links are short and therefore *guessable* by
  someone enumerating combinations. For anything sensitive, use the
  **Unguessable link** toggle, which generates a long random code. Slips are not
  encrypted at rest in KV, so don't store secrets you'd be unwilling to keep on
  Cloudflare; short expiry is your friend here.
- **Free tier:** Workers + KV free limits (100k reads/day, 1k writes/day) are far
  beyond personal use.

## Ideas to extend

- Add a QR code on the result card for phone-to-phone handoff.
- Add optional passphrase + client-side encryption for true end-to-end privacy.
- Syntax highlighting on the view page by file type.
