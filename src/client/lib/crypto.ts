// Client-side end-to-end encryption for slips.
//
// When a passphrase is supplied on the paste page, the content is encrypted in
// the browser before it ever reaches the Worker. The server only ever stores the
// opaque envelope below, so it can't read the plaintext — and neither can anyone
// who finds the link without the passphrase.
//
// Envelope format (a single string stored as the slip's `content`):
//   slip-enc:1:<base64 salt>:<base64 iv>:<base64 ciphertext>
// AES-256-GCM with a key derived from the passphrase via PBKDF2-SHA256.

const PREFIX = "slip-enc:1:";
const PBKDF2_ITERATIONS = 210_000;

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

const MALFORMED = "This encrypted slip is malformed.";
const WRONG_PASSPHRASE = "Wrong passphrase — could not decrypt.";

function decodeEnvelopeField(b64: string): Uint8Array<ArrayBuffer> {
  if (!b64 || b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
    throw new Error(MALFORMED);
  }
  try {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  } catch {
    throw new Error(MALFORMED);
  }
}

function parseEnvelope(envelope: string): {
  salt: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
  ct: Uint8Array<ArrayBuffer>;
} {
  const parts = envelope.slice(PREFIX.length).split(":");
  if (parts.length !== 3) throw new Error(MALFORMED);
  const salt = decodeEnvelopeField(parts[0]);
  const iv = decodeEnvelopeField(parts[1]);
  const ct = decodeEnvelopeField(parts[2]);
  // AES-GCM envelope: 16-byte salt, 12-byte IV, non-empty ciphertext+tag.
  if (salt.length !== 16 || iv.length !== 12 || ct.length === 0) {
    throw new Error(MALFORMED);
  }
  return { salt, iv, ct };
}

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

// Is this stored content an encrypted envelope? Cheap prefix check, safe to call
// on any slip content (or a My Slips preview).
export function isEncrypted(content: string): boolean {
  return content.startsWith(PREFIX);
}

export async function encrypt(plaintext: string, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const ct = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(plaintext),
    ),
  );
  return PREFIX + [toB64(salt), toB64(iv), toB64(ct)].join(":");
}

// Throws if the passphrase is wrong or the envelope is malformed.
export async function decrypt(envelope: string, passphrase: string): Promise<string> {
  if (!isEncrypted(envelope)) throw new Error(MALFORMED);
  const { salt, iv, ct } = parseEnvelope(envelope);
  const key = await deriveKey(passphrase, salt);
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error(WRONG_PASSPHRASE);
  }
}
