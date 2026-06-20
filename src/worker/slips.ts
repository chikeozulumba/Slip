// Slip storage logic: friendly/unguessable code generation and the KV record shape.
// Runtime: Cloudflare Workers. Storage: Workers KV (binding name: SLIP_KV).

export const MAX_BYTES = 1024 * 1024; // 1 MB cap per slip

// Expiry options -> seconds of TTL (null = never expires)
export const TTL: Record<string, number | null> = {
  "1h": 3600,
  "1d": 86400,
  "1w": 604800,
  never: null,
};

export type SlipRecord = {
  content: string;
  createdAt: number;
  expiresAt: number | null;
  private: boolean;
  // Optional syntax-highlighting hint (a highlight.js language id) chosen on the
  // paste page. "auto"/absent means the view page autodetects. Content encrypted
  // client-side stays plain text here.
  lang?: string;
  userId?: string;
};

// Cap the stored hint so a hand-crafted request can't bloat the record; the
// client only ever sends short ids from its known list.
export function normalizeLang(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.trim().toLowerCase();
  if (!v || v === "auto") return undefined;
  if (!/^[a-z0-9+#-]{1,20}$/.test(v)) return undefined;
  return v;
}

// Slips are stored under a `slip:` prefix so a lookup by code can never read a
// `user:` or `userslip:` record through the public /api/slips/:code endpoint.
export function slipKey(code: string): string {
  return `slip:${code}`;
}

// Friendly two-word codes: easy to read aloud and type on a laptop.
const ADJ = [
  "swift",
  "calm",
  "brave",
  "bright",
  "clever",
  "cosmic",
  "crisp",
  "daring",
  "eager",
  "fancy",
  "gentle",
  "happy",
  "jolly",
  "keen",
  "lively",
  "lucky",
  "mellow",
  "merry",
  "nimble",
  "noble",
  "plucky",
  "proud",
  "quiet",
  "rapid",
  "ready",
  "royal",
  "sandy",
  "shiny",
  "silent",
  "sleek",
  "snappy",
  "sunny",
  "tidy",
  "vivid",
  "witty",
  "zesty",
  "amber",
  "azure",
  "coral",
  "dusky",
];
const ANIMALS = [
  "otter",
  "panda",
  "koala",
  "gecko",
  "llama",
  "tapir",
  "lemur",
  "finch",
  "raven",
  "heron",
  "civet",
  "dingo",
  "ferret",
  "marten",
  "ocelot",
  "quokka",
  "wombat",
  "badger",
  "beaver",
  "falcon",
  "ibis",
  "jackal",
  "kestrel",
  "manta",
  "narwhal",
  "oryx",
  "puffin",
  "robin",
  "salmon",
  "tern",
  "urchin",
  "vervet",
  "walrus",
  "yak",
  "zebra",
  "bison",
  "crane",
  "eagle",
  "fox",
  "gull",
];

const PRIVATE_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // no look-alikes

function randInt(max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

function friendlyCode(): string {
  return `${ADJ[randInt(ADJ.length)]}-${ANIMALS[randInt(ANIMALS.length)]}`;
}

function privateCode(len = 16): string {
  let out = "";
  for (let i = 0; i < len; i++)
    out += PRIVATE_ALPHABET[randInt(PRIVATE_ALPHABET.length)];
  return out;
}

export async function makeUniqueCode(
  kv: KVNamespace,
  isPrivate: boolean,
): Promise<string> {
  // For friendly codes, retry a few times on collision, then add a short suffix.
  if (isPrivate) {
    for (let i = 0; i < 5; i++) {
      const code = privateCode();
      if (!(await kv.get(slipKey(code)))) return code;
    }
    return privateCode(22);
  }
  for (let i = 0; i < 6; i++) {
    const code = friendlyCode();
    if (!(await kv.get(slipKey(code)))) return code;
  }
  return `${friendlyCode()}-${randInt(900) + 100}`;
}
