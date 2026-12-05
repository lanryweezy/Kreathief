/**
 * Job ownership registry & HMAC token verification for async AI polling endpoints
 * (Fal queue, Replicate predictions, Freepik tasks).
 * Prevents polling IDOR where another authenticated user polls a victim's job ID.
 */

export type AsyncJobProvider = 'fal' | 'replicate' | 'freepik';

const JOB_TTL_SECONDS = 60 * 60 * 2; // 2 hours
const MAX_LOCAL_ENTRIES = 2000;

const localOwnershipMap = new Map<string, { userId: string; expiresAt: number }>();

function makeKey(provider: AsyncJobProvider, jobId: string): string {
  return `job_owner:${provider}:${jobId}`;
}

function getSigningSecret(): string | null {
  const secret = (
    process.env.JOB_TOKEN_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_JWT_SECRET ||
    ''
  ).trim();
  return secret || null;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(padded, 'base64'));
    }
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function timingSafeEqualString(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

async function signPayload(payloadB64: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return toBase64Url(new Uint8Array(sig));
}

function pruneLocalMap(nowMs: number): void {
  if (localOwnershipMap.size < MAX_LOCAL_ENTRIES) {
    return;
  }
  for (const [k, entry] of localOwnershipMap.entries()) {
    if (entry.expiresAt <= nowMs) {
      localOwnershipMap.delete(k);
    }
  }
  if (localOwnershipMap.size >= MAX_LOCAL_ENTRIES) {
    const oldestKey = localOwnershipMap.keys().next().value;
    if (oldestKey) {
      localOwnershipMap.delete(oldestKey);
    }
  }
}

async function storeInUpstash(key: string, userId: string): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    await fetch(`${url}/set/${encodeURIComponent(key)}/${encodeURIComponent(userId)}?EX=${JOB_TTL_SECONDS}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
  } catch {
    // Non-fatal; HMAC token and local map remain active
  } finally {
    clearTimeout(timer);
  }
}

async function readFromUpstash(key: string): Promise<string | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(`${url}/get/${encodeURIComponent(key)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    if (!res.ok) {
      return null;
    }
    const json = (await res.json()) as { result?: unknown };
    return typeof json?.result === 'string' && json.result ? json.result : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function issueJobOwnerToken(
  provider: AsyncJobProvider,
  jobId: string,
  userId: string
): Promise<string | null> {
  const secret = getSigningSecret();
  if (!secret || !jobId || !userId) {
    return null;
  }
  const exp = Math.floor(Date.now() / 1000) + JOB_TTL_SECONDS;
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify({ p: provider, j: jobId, u: userId, exp })));
  const sigB64 = await signPayload(payloadB64, secret);
  return `${payloadB64}.${sigB64}`;
}

export async function verifyJobOwnerToken(
  token: string | null | undefined,
  expected: { provider: AsyncJobProvider; jobId: string; userId: string }
): Promise<boolean> {
  if (!token || typeof token !== 'string') {
    return false;
  }
  const secret = getSigningSecret();
  if (!secret) {
    return false;
  }
  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return false;
  }
  const expectedSig = await signPayload(parts[0], secret);
  if (!timingSafeEqualString(parts[1], expectedSig)) {
    return false;
  }
  const bytes = fromBase64Url(parts[0]);
  if (!bytes) {
    return false;
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      p?: string;
      j?: string;
      u?: string;
      exp?: number;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    return (
      parsed.p === expected.provider &&
      parsed.j === expected.jobId &&
      parsed.u === expected.userId &&
      typeof parsed.exp === 'number' &&
      parsed.exp > nowSec
    );
  } catch {
    return false;
  }
}

/**
 * Registers ownership of an async AI job and issues a stateless HMAC token for cold-start-safe polling.
 */
export async function registerJobOwnership(
  provider: AsyncJobProvider,
  jobId: string,
  userId: string
): Promise<{ token: string | null }> {
  const nowMs = Date.now();
  pruneLocalMap(nowMs);
  const key = makeKey(provider, jobId);
  localOwnershipMap.set(key, { userId, expiresAt: nowMs + JOB_TTL_SECONDS * 1000 });
  await storeInUpstash(key, userId);
  const token = await issueJobOwnerToken(provider, jobId, userId);
  return { token };
}

/**
 * Verifies that `userId` owns `jobId` for `provider`.
 * Fails closed when the job is unknown or owned by another user.
 */
export async function verifyJobOwnership(
  provider: AsyncJobProvider,
  jobId: string,
  userId: string,
  ownerToken?: string | null
): Promise<boolean> {
  if (!jobId || !userId) {
    return false;
  }

  if (ownerToken) {
    const tokenValid = await verifyJobOwnerToken(ownerToken, { provider, jobId, userId });
    if (tokenValid) {
      return true;
    }
    // An explicitly provided invalid/wrong-user token is always rejected
    return false;
  }

  const key = makeKey(provider, jobId);
  const local = localOwnershipMap.get(key);
  if (local) {
    if (local.expiresAt <= Date.now()) {
      localOwnershipMap.delete(key);
    } else {
      return local.userId === userId;
    }
  }

  const remoteOwner = await readFromUpstash(key);
  if (remoteOwner) {
    return remoteOwner === userId;
  }

  return false;
}

export function clearLocalJobOwnershipForTests(): void {
  localOwnershipMap.clear();
}
