// Authentication: user records in KV, PBKDF2 password hashing (Web Crypto — no
// native bcrypt in Workers), and JWT session tokens via hono/jwt.

import { sign, verify } from "hono/jwt";

export type User = {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: number;
};

export type Session = {
  sub: string; // user id
  email: string;
  exp: number; // unix seconds
};

export const COOKIE_NAME = "slip_session";
export const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function userKey(email: string): string {
  return `user:${email.trim().toLowerCase()}`;
}

// --- password hashing -------------------------------------------------------

const PBKDF2_ITERATIONS = 100_000;

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromB64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a[i] ^ b[i];
  return r === 0;
}

async function deriveBits(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await deriveBits(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterStr, saltB64, hashB64] = stored.split("$");
  if (scheme !== "pbkdf2") return false;
  const iterations = parseInt(iterStr, 10);
  if (!Number.isFinite(iterations)) return false;
  const hash = await deriveBits(password, fromB64(saltB64), iterations);
  return constantTimeEqual(hash, fromB64(hashB64));
}

// --- session tokens ---------------------------------------------------------

export async function createToken(user: User, secret: string): Promise<string> {
  const payload: Session = {
    sub: user.id,
    email: user.email,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  };
  return sign(payload, secret, "HS256");
}

export async function readToken(token: string, secret: string): Promise<Session | null> {
  try {
    return (await verify(token, secret, "HS256")) as Session;
  } catch {
    return null;
  }
}
