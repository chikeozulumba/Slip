// Slip — a personal cross-device clipboard.
// Paste on one device, open a short friendly link on another.
// Runtime: Cloudflare Workers. Storage: Workers KV (binding name: SLIP_KV).

const MAX_BYTES = 200 * 1024; // 200 KB cap per slip

// Expiry options -> seconds of TTL (null = never expires)
const TTL = {
  "1h": 3600,
  "1d": 86400,
  "1w": 604800,
  never: null,
};

// Friendly two-word codes: easy to read aloud and type on a laptop.
const ADJ = [
  "swift", "calm", "brave", "bright", "clever", "cosmic", "crisp", "daring",
  "eager", "fancy", "gentle", "happy", "jolly", "keen", "lively", "lucky",
  "mellow", "merry", "nimble", "noble", "plucky", "proud", "quiet", "rapid",
  "ready", "royal", "sandy", "shiny", "silent", "sleek", "snappy", "sunny",
  "tidy", "vivid", "witty", "zesty", "amber", "azure", "coral", "dusky",
];
const ANIMALS = [
  "otter", "panda", "koala", "gecko", "llama", "tapir", "lemur", "finch",
  "raven", "heron", "civet", "dingo", "ferret", "marten", "ocelot", "quokka",
  "wombat", "badger", "beaver", "falcon", "ibis", "jackal", "kestrel", "manta",
  "narwhal", "oryx", "puffin", "robin", "salmon", "tern", "urchin", "vervet",
  "walrus", "yak", "zebra", "bison", "crane", "eagle", "fox", "gull",
];

const PRIVATE_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // no look-alikes

function randInt(max) {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

function friendlyCode() {
  return `${ADJ[randInt(ADJ.length)]}-${ANIMALS[randInt(ANIMALS.length)]}`;
}

function privateCode(len = 16) {
  let out = "";
  for (let i = 0; i < len; i++) out += PRIVATE_ALPHABET[randInt(PRIVATE_ALPHABET.length)];
  return out;
}

async function makeUniqueCode(kv, isPrivate) {
  // For friendly codes, retry a few times on collision, then add a short suffix.
  if (isPrivate) {
    for (let i = 0; i < 5; i++) {
      const code = privateCode();
      if (!(await kv.get(code))) return code;
    }
    return privateCode(22);
  }
  for (let i = 0; i < 6; i++) {
    const code = friendlyCode();
    if (!(await kv.get(code))) return code;
  }
  return `${friendlyCode()}-${randInt(900) + 100}`;
}

function escapeHtml(s) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function byteLength(s) {
  return new TextEncoder().encode(s).length;
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function expiresLabel(expiresAt) {
  if (!expiresAt) return "Never expires";
  const ms = expiresAt - Date.now();
  if (ms <= 0) return "Expired";
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `Expires in ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `Expires in ${hrs} h`;
  return `Expires in ${Math.round(hrs / 24)} days`;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function htmlResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
    },
  });
}

// ---------------------------------------------------------------------------
// Styling — one shared sheet. Ink-navy desk, warm paper slip, single gold accent.
// ---------------------------------------------------------------------------
const STYLES = `
:root{
  --ink:#0E1422; --ink-2:#161E30; --line:#26304a;
  --paper:#F4F1E8; --paper-line:#ddd6c4; --ink-text:#1c2230;
  --gold:#E0A53B; --gold-press:#c98f2a; --danger:#d8633a;
  --text:#E7ECF6; --dim:#94a0ba;
}
*{box-sizing:border-box}
html,body{margin:0}
body{
  background:
    radial-gradient(1200px 600px at 70% -10%, #1a2748 0%, transparent 60%),
    var(--ink);
  color:var(--text);
  font-family:"Space Grotesk", ui-sans-serif, system-ui, sans-serif;
  -webkit-font-smoothing:antialiased;
  min-height:100vh;
}
.wrap{max-width:640px;margin:0 auto;padding:22px 18px 64px}
a{color:var(--gold);text-decoration:none}
a:hover{text-decoration:underline}

.brand{display:flex;align-items:baseline;gap:10px;margin:6px 2px 22px}
.brand .mark{font-weight:700;font-size:22px;letter-spacing:-0.02em}
.brand .mark b{color:var(--gold)}
.brand .tag{font-size:13px;color:var(--dim);font-family:"JetBrains Mono",monospace}

label.field{display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;
  color:var(--dim);margin:0 0 8px 2px;font-family:"JetBrains Mono",monospace}

textarea{
  width:100%;min-height:42vh;resize:vertical;padding:16px;
  background:var(--ink-2);color:var(--text);
  border:1px solid var(--line);border-radius:14px;
  font-family:"JetBrains Mono",ui-monospace,monospace;font-size:14px;line-height:1.55;
}
textarea:focus-visible{outline:2px solid var(--gold);outline-offset:2px;border-color:transparent}

.controls{display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin:16px 0 4px}
.seg{display:inline-flex;background:var(--ink-2);border:1px solid var(--line);
  border-radius:11px;padding:4px;gap:2px}
.seg button{appearance:none;border:0;background:transparent;color:var(--dim);
  font-family:"JetBrains Mono",monospace;font-size:13px;padding:7px 12px;border-radius:8px;cursor:pointer}
.seg button[aria-pressed="true"]{background:var(--gold);color:#1c1607;font-weight:600}
.seg button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}

.toggle{display:inline-flex;align-items:center;gap:9px;cursor:pointer;font-size:13.5px;color:var(--dim)}
.toggle input{position:absolute;opacity:0;width:0;height:0}
.toggle .track{width:38px;height:22px;border-radius:999px;background:var(--line);position:relative;transition:background .15s}
.toggle .track::after{content:"";position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#cdd5e6;transition:transform .15s}
.toggle input:checked + .track{background:var(--gold)}
.toggle input:checked + .track::after{transform:translateX(16px);background:#1c1607}
.toggle input:focus-visible + .track{outline:2px solid var(--gold);outline-offset:2px}

.btn{appearance:none;border:0;cursor:pointer;font-family:"Space Grotesk",sans-serif;
  font-weight:600;font-size:16px;border-radius:13px;padding:15px 18px}
.btn-primary{background:var(--gold);color:#1c1607;width:100%;margin-top:18px}
.btn-primary:hover{background:var(--gold-press)}
.btn-primary:active{transform:translateY(1px)}
.btn-primary:disabled{opacity:.55;cursor:default;transform:none}
.btn:focus-visible{outline:2px solid var(--gold);outline-offset:3px}

.note{font-size:12.5px;color:var(--dim);margin:8px 2px 0;line-height:1.5}
.err{color:#f0a08a;font-size:13.5px;margin-top:12px;min-height:18px}

/* The signature: a perforated tear-off slip. */
.ticket{background:var(--paper);color:var(--ink-text);border-radius:14px;
  margin-top:8px;overflow:hidden;box-shadow:0 18px 40px -24px #000;
  animation:slip-in .28s cubic-bezier(.2,.7,.3,1) both}
@media (prefers-reduced-motion:reduce){.ticket{animation:none}}
@keyframes slip-in{from{opacity:0;transform:translateY(10px) scale(.99)}to{opacity:1;transform:none}}
.ticket .stub{padding:14px 18px 10px;font-family:"JetBrains Mono",monospace;font-size:11px;
  letter-spacing:.12em;text-transform:uppercase;color:#897f63;display:flex;justify-content:space-between;gap:10px}
.perf{height:0;border-top:2px dashed var(--paper-line);margin:0 14px;position:relative}
.perf::before,.perf::after{content:"";position:absolute;top:-11px;width:20px;height:20px;border-radius:50%;background:var(--ink)}
.perf::before{left:-24px}.perf::after{right:-24px}
.ticket .body{padding:16px 18px 20px}
.link-big{font-family:"JetBrains Mono",monospace;font-weight:700;font-size:clamp(18px,5.5vw,26px);
  word-break:break-all;line-height:1.25;color:var(--ink-text)}
.ticket .meta{font-family:"JetBrains Mono",monospace;font-size:12.5px;color:#7a7256;margin-top:10px}
.ticket .row{display:flex;gap:10px;margin-top:16px;flex-wrap:wrap}
.btn-ticket{background:var(--ink);color:var(--text);font-size:14px;padding:11px 16px;border-radius:10px}
.btn-ticket:hover{background:#1d2740}
.btn-ghost{background:transparent;color:#8a8064;border:1px solid var(--paper-line);font-size:14px;padding:11px 16px;border-radius:10px}
.btn-ghost:hover{background:#ebe6d7}
.btn-danger{color:var(--danger);border-color:#e3c4b6}

/* View page content block */
.viewcard{background:var(--paper);color:var(--ink-text);border-radius:14px;overflow:hidden;
  box-shadow:0 18px 40px -24px #000}
.viewcard .top{display:flex;justify-content:space-between;align-items:center;gap:12px;
  padding:14px 18px;font-family:"JetBrains Mono",monospace;font-size:12.5px;color:#7a7256;flex-wrap:wrap}
pre.code{margin:0;padding:18px;background:#fbfaf4;color:#22262e;overflow:auto;max-height:62vh;
  font-family:"JetBrains Mono",ui-monospace,monospace;font-size:13.5px;line-height:1.6;white-space:pre-wrap;word-break:break-word}
.toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%) translateY(20px);
  background:var(--gold);color:#1c1607;font-weight:600;padding:11px 18px;border-radius:11px;
  opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;font-size:14px}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}

.center404{text-align:center;padding:64px 0}
.center404 h1{font-size:48px;margin:0 0 6px}
.center404 p{color:var(--dim)}
`;

const HEAD = (title) => `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%230E1422'/%3E%3Crect x='8' y='6' width='16' height='20' rx='2' fill='%23F4F1E8'/%3E%3Cpath d='M8 16h16' stroke='%23E0A53B' stroke-width='2' stroke-dasharray='2 2'/%3E%3C/svg%3E">
<style>${STYLES}</style></head><body><div class="wrap">`;

const BRAND = `<div class="brand"><a class="mark" href="/"><b>S</b>lip</a><span class="tag">paste here, open there</span></div>`;
const FOOT = `</div></body></html>`;

function pageHome() {
  return HEAD("Slip — paste here, open there") + BRAND + `
<label class="field" for="content">Paste your snippet</label>
<textarea id="content" placeholder="Paste error logs, a token, a code block — anything text."></textarea>

<div class="controls">
  <div class="seg" role="group" aria-label="Link expiry">
    <button type="button" data-ttl="1h">1 hour</button>
    <button type="button" data-ttl="1d" aria-pressed="true">1 day</button>
    <button type="button" data-ttl="1w">1 week</button>
    <button type="button" data-ttl="never">Never</button>
  </div>
  <label class="toggle"><input type="checkbox" id="private"><span class="track"></span>Unguessable link</label>
</div>
<p class="note">Friendly links (like <b>swift-otter</b>) are easy to type on your laptop but guessable. Turn on <b>Unguessable link</b> for anything sensitive.</p>

<button class="btn btn-primary" id="create">Create link</button>
<p class="err" id="err" role="alert" aria-live="polite"></p>

<div id="result"></div>

<script>
(function(){
  var ttl="1d";
  var seg=document.querySelectorAll('.seg button');
  seg.forEach(function(b){b.addEventListener('click',function(){
    seg.forEach(function(x){x.setAttribute('aria-pressed','false')});
    b.setAttribute('aria-pressed','true'); ttl=b.dataset.ttl;
  });});

  var btn=document.getElementById('create');
  var err=document.getElementById('err');
  var ta=document.getElementById('content');

  async function copy(text){
    try{ await navigator.clipboard.writeText(text); return true; }
    catch(e){
      var t=document.createElement('textarea'); t.value=text; document.body.appendChild(t);
      t.select(); var ok=false; try{ ok=document.execCommand('copy'); }catch(_){}
      document.body.removeChild(t); return ok;
    }
  }

  btn.addEventListener('click', async function(){
    err.textContent='';
    var content=ta.value;
    if(!content.trim()){ err.textContent='Nothing to share yet — paste something first.'; ta.focus(); return; }
    btn.disabled=true; btn.textContent='Creating…';
    try{
      var res=await fetch('/api/slips',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({content:content, ttl:ttl, private:document.getElementById('private').checked})});
      var data=await res.json();
      if(!res.ok){ throw new Error(data.error||'Something went wrong.'); }
      render(data);
    }catch(e){ err.textContent=e.message; }
    finally{ btn.disabled=false; btn.textContent='Create link'; }
  });

  function render(data){
    var url=data.url;
    var box=document.getElementById('result');
    box.innerHTML=
      '<div class="ticket">'+
        '<div class="stub"><span>Your link</span><span>'+esc(data.expiresLabel)+'</span></div>'+
        '<div class="perf"></div>'+
        '<div class="body">'+
          '<div class="link-big" id="theurl">'+esc(url)+'</div>'+
          '<div class="row">'+
            '<button class="btn btn-ticket" id="copybtn">Copy link</button>'+
            '<a class="btn btn-ghost" href="'+esc(url)+'" target="_blank" rel="noopener">Open</a>'+
            '<button class="btn btn-ghost" id="newbtn">New slip</button>'+
          '</div>'+
        '</div>'+
      '</div>';
    document.getElementById('copybtn').addEventListener('click', async function(){
      var ok=await copy(url); this.textContent= ok?'Copied ✓':'Copy failed';
      var b=this; setTimeout(function(){b.textContent='Copy link';},1600);
    });
    document.getElementById('newbtn').addEventListener('click', function(){
      ta.value=''; box.innerHTML=''; ta.focus();
    });
    box.scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  function esc(s){var d=document.createElement('div'); d.textContent=s; return d.innerHTML;}
})();
</script>` + FOOT;
}

function pageView(code, data) {
  const size = formatBytes(byteLength(data.content));
  const exp = expiresLabel(data.expiresAt);
  return HEAD(`Slip — ${code}`) + BRAND + `
<div class="viewcard">
  <div class="top">
    <span>${escapeHtml(code)} · ${size}</span>
    <span>${escapeHtml(exp)}</span>
  </div>
  <pre class="code" id="slip-content">${escapeHtml(data.content)}</pre>
</div>
<div class="controls" style="margin-top:16px">
  <button class="btn btn-ticket" id="copyall">Copy all</button>
  <a class="btn btn-ghost" href="/raw/${escapeHtml(code)}">Raw</a>
  <button class="btn btn-ghost btn-danger" id="del">Delete now</button>
</div>
<div class="toast" id="toast"></div>
<script>
(function(){
  var code=${JSON.stringify(code)};
  var pre=document.getElementById('slip-content');
  var toast=document.getElementById('toast');
  function flash(msg){ toast.textContent=msg; toast.classList.add('show');
    setTimeout(function(){toast.classList.remove('show');},1700); }
  async function copy(text){
    try{ await navigator.clipboard.writeText(text); return true; }
    catch(e){ var t=document.createElement('textarea'); t.value=text; document.body.appendChild(t);
      t.select(); var ok=false; try{ok=document.execCommand('copy');}catch(_){}
      document.body.removeChild(t); return ok; }
  }
  document.getElementById('copyall').addEventListener('click', async function(){
    var ok=await copy(pre.textContent); flash(ok?'Copied to clipboard':'Copy failed — select manually');
  });
  document.getElementById('del').addEventListener('click', async function(){
    if(!confirm('Delete this slip permanently?')) return;
    var res=await fetch('/api/slips/'+encodeURIComponent(code),{method:'DELETE'});
    if(res.ok){ document.querySelector('.viewcard').outerHTML=
      '<div class="center404"><h1>Gone.</h1><p>This slip was deleted.</p><p><a href="/">Make a new one</a></p></div>';
      document.querySelector('.controls').remove(); }
    else flash('Could not delete');
  });
})();
</script>` + FOOT;
}

function pageNotFound() {
  return htmlResponse(HEAD("Slip — not found") + BRAND + `
<div class="center404">
  <h1>404</h1>
  <p>This slip doesn't exist, or it expired and was cleaned up.</p>
  <p><a href="/">Create a new slip</a></p>
</div>` + FOOT, 404);
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
export default {
  async fetch(request, env) {
    const kv = env.SLIP_KV;
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (path === "/favicon.ico") return new Response(null, { status: 204 });
    if (path === "/" ) {
      if (method !== "GET") return new Response("Method not allowed", { status: 405 });
      return htmlResponse(pageHome());
    }
    if (path === "/api/health") return json({ ok: true });

    // Create
    if (path === "/api/slips" && method === "POST") {
      let payload;
      try { payload = await request.json(); }
      catch { return json({ error: "Invalid request body." }, 400); }

      const content = typeof payload.content === "string" ? payload.content : "";
      if (!content.trim()) return json({ error: "Nothing to share — paste some text." }, 400);
      if (byteLength(content) > MAX_BYTES)
        return json({ error: `Too big — keep it under ${formatBytes(MAX_BYTES)}.` }, 413);

      const ttlKey = Object.prototype.hasOwnProperty.call(TTL, payload.ttl) ? payload.ttl : "1d";
      const ttl = TTL[ttlKey];
      const isPrivate = payload.private === true;

      const code = await makeUniqueCode(kv, isPrivate);
      const createdAt = Date.now();
      const expiresAt = ttl ? createdAt + ttl * 1000 : null;
      const record = { content, createdAt, expiresAt, private: isPrivate };

      const opts = ttl ? { expirationTtl: ttl } : undefined;
      await kv.put(code, JSON.stringify(record), opts);

      return json({
        code,
        url: `${url.origin}/${code}`,
        expiresAt,
        expiresLabel: expiresLabel(expiresAt),
      });
    }

    // Raw text
    if (path.startsWith("/raw/") && method === "GET") {
      const code = decodeURIComponent(path.slice(5));
      const raw = await kv.get(code);
      if (!raw) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } });
      const data = JSON.parse(raw);
      return new Response(data.content, {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" },
      });
    }

    // JSON fetch + delete by code
    if (path.startsWith("/api/slips/")) {
      const code = decodeURIComponent(path.slice("/api/slips/".length));
      if (method === "GET") {
        const raw = await kv.get(code);
        if (!raw) return json({ error: "Not found" }, 404);
        return json(JSON.parse(raw));
      }
      if (method === "DELETE") {
        await kv.delete(code);
        return new Response(null, { status: 204 });
      }
      return new Response("Method not allowed", { status: 405 });
    }

    // View page: /:code
    if (method === "GET") {
      const code = decodeURIComponent(path.slice(1));
      if (code && !code.includes("/")) {
        const raw = await kv.get(code);
        if (!raw) return pageNotFound();
        return htmlResponse(pageView(code, JSON.parse(raw)));
      }
    }

    return pageNotFound();
  },
};
