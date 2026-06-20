// Thin client for the Hono backend.

export type CreateResponse = {
  code: string;
  url: string;
  expiresAt: number | null;
  expiresLabel: string;
};

export type SlipRecord = {
  content: string;
  createdAt: number;
  expiresAt: number | null;
  private: boolean;
  lang: string | null;
  owned: boolean;
};

export type AuthUser = { id: string; email: string };

export type MySlip = {
  code: string;
  url: string;
  createdAt: number;
  expiresAt: number | null;
  expiresLabel: string;
  private: boolean;
  lang?: string;
  encrypted: boolean;
  bytes: number;
  preview: string;
};

export async function createSlip(body: {
  content: string;
  ttl: string;
  private: boolean;
  lang?: string;
}): Promise<CreateResponse> {
  const res = await fetch("/api/slips", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data as CreateResponse;
}

export async function getSlip(code: string): Promise<SlipRecord | null> {
  const res = await fetch(`/api/slips/${encodeURIComponent(code)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Could not load this slip.");
  return (await res.json()) as SlipRecord;
}

export async function deleteSlip(code: string): Promise<boolean> {
  const res = await fetch(`/api/slips/${encodeURIComponent(code)}`, { method: "DELETE" });
  return res.ok;
}

// --- auth -------------------------------------------------------------------

async function authRequest(path: string, email: string, password: string): Promise<AuthUser> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data.user as AuthUser;
}

export function login(email: string, password: string): Promise<AuthUser> {
  return authRequest("/api/auth/login", email, password);
}

export function register(email: string, password: string): Promise<AuthUser> {
  return authRequest("/api/auth/register", email, password);
}

export async function logout(): Promise<void> {
  await fetch("/api/auth/logout", { method: "POST" });
}

export async function me(): Promise<AuthUser | null> {
  const res = await fetch("/api/auth/me");
  if (!res.ok) return null;
  const data = await res.json();
  return data.user as AuthUser | null;
}

export async function listMySlips(): Promise<MySlip[]> {
  const res = await fetch("/api/my/slips");
  if (!res.ok) throw new Error("Could not load your slips.");
  const data = await res.json();
  return data.slips as MySlip[];
}

// Copy with a graceful fallback for browsers/contexts without the async clipboard API.
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(t);
    return ok;
  }
}
