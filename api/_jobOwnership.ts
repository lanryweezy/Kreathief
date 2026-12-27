/**
 * Job ownership registry & HMAC token verification for async AI polling endpoints
 * (Fal queue, Replicate predictions, Freepik tasks).
 * Prevents polling IDOR where another authenticated user polls a victim's job ID.
 */

export type AsyncJobProvider = 'fal' | 'replicate' | 'freepik' | 'openrouter';

const JOB_TTL_SECONDS = 60 * 60 * 2; // 2 hours
const MAX_LOCAL_ENTRIES = 2000;

const localOwnershipMap = new Map<string, { userId: string; creditCost?: number; expiresAt: number }>();
const localRefundedJobs = new Set<string>();

function makeKey(provider: AsyncJobProvider, jobId: string): string {
  return `job_owner:${provider}:${jobId}`;
}

function makeCostKey(provider: AsyncJobProvider, jobId: string): string {
  return `job_cost:${provider}:${jobId}`;
}

function makeRefundKey(provider: AsyncJobProvider, jobId: string): string {
  return `job_refund:${provider}:${jobId}`;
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

async function storeInUpstash(key: string, value: string, ttlSeconds = JOB_TTL_SECONDS): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    await fetch(`${url}/set/${encodeURIComponent(key)}/${encodeURIComponent(value)}?EX=${ttlSeconds}`, {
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

async function setNxInUpstash(
  key: string,
  value: string,
  ttlSeconds: number
): Promise<'claimed' | 'duplicate' | 'unavailable'> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return 'unavailable';
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(`${url}/set/${encodeURIComponent(key)}/${encodeURIComponent(value)}/EX/${ttlSeconds}/NX`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    if (!res.ok) {
      return 'unavailable';
    }
    const json = (await res.json()) as { result?: unknown };
    return json?.result === 'OK' ? 'claimed' : 'duplicate';
  } catch {
    return 'unavailable';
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
  userId: string,
  creditCost?: number
): Promise<string | null> {
  const secret = getSigningSecret();
  if (!secret || !jobId || !userId) {
    return null;
  }
  const exp = Math.floor(Date.now() / 1000) + JOB_TTL_SECONDS;
  const payloadObj: Record<string, unknown> = { p: provider, j: jobId, u: userId, exp };
  if (typeof creditCost === 'number' && Number.isFinite(creditCost) && creditCost > 0) {
    payloadObj.c = Math.floor(creditCost);
  }
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payloadObj)));
  const sigB64 = await signPayload(payloadB64, secret);
  return `${payloadB64}.${sigB64}`;
}

async function parseVerifiedJobOwnerToken(
  token: string | null | undefined,
  expected: { provider: AsyncJobProvider; jobId: string; userId: string }
): Promise<{ valid: boolean; creditCost?: number }> {
  if (!token || typeof token !== 'string') {
    return { valid: false };
  }
  const secret = getSigningSecret();
  if (!secret) {
    return { valid: false };
  }
  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false };
  }
  const expectedSig = await signPayload(parts[0], secret);
  if (!timingSafeEqualString(parts[1], expectedSig)) {
    return { valid: false };
  }
  const bytes = fromBase64Url(parts[0]);
  if (!bytes) {
    return { valid: false };
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      p?: string;
      j?: string;
      u?: string;
      exp?: number;
      c?: number;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    const valid =
      parsed.p === expected.provider &&
      parsed.j === expected.jobId &&
      parsed.u === expected.userId &&
      typeof parsed.exp === 'number' &&
      parsed.exp > nowSec;
    if (!valid) {
      return { valid: false };
    }
    const creditCost =
      typeof parsed.c === 'number' && Number.isFinite(parsed.c) && parsed.c > 0 ? Math.floor(parsed.c) : undefined;
    return { valid: true, creditCost };
  } catch {
    return { valid: false };
  }
}

export async function verifyJobOwnerToken(
  token: string | null | undefined,
  expected: { provider: AsyncJobProvider; jobId: string; userId: string }
): Promise<boolean> {
  const res = await parseVerifiedJobOwnerToken(token, expected);
  return res.valid;
}

/**
 * Registers ownership of an async AI job and issues a stateless HMAC token for cold-start-safe polling.
 * Optionally persists the exact charged creditCost in the signed token and Redis so refunds never drift across cold starts.
 */
export async function registerJobOwnership(
  provider: AsyncJobProvider,
  jobId: string,
  userId: string,
  options?: { creditCost?: number }
): Promise<{ token: string | null }> {
  const nowMs = Date.now();
  pruneLocalMap(nowMs);
  const key = makeKey(provider, jobId);
  const creditCost =
    typeof options?.creditCost === 'number' && Number.isFinite(options.creditCost) && options.creditCost > 0
      ? Math.floor(options.creditCost)
      : undefined;
  localOwnershipMap.set(key, { userId, creditCost, expiresAt: nowMs + JOB_TTL_SECONDS * 1000 });
  await storeInUpstash(key, userId);
  if (creditCost !== undefined) {
    await storeInUpstash(makeCostKey(provider, jobId), String(creditCost));
  }
  const token = await issueJobOwnerToken(provider, jobId, userId, creditCost);
  return { token };
}

/**
 * Verifies ownership and returns any signed/persisted creditCost associated with the job.
 */
export async function verifyJobOwnershipWithMeta(
  provider: AsyncJobProvider,
  jobId: string,
  userId: string,
  ownerToken?: string | null
): Promise<{ owned: boolean; creditCost?: number }> {
  if (!jobId || !userId) {
    return { owned: false };
  }

  const key = makeKey(provider, jobId);
  const local = localOwnershipMap.get(key);
  const localCost = local && local.expiresAt > Date.now() ? local.creditCost : undefined;

  if (ownerToken) {
    const parsed = await parseVerifiedJobOwnerToken(ownerToken, { provider, jobId, userId });
    if (parsed.valid) {
      return { owned: true, creditCost: parsed.creditCost ?? localCost };
    }
    // An explicitly provided invalid/wrong-user token is always rejected
    return { owned: false };
  }

  if (local) {
    if (local.expiresAt <= Date.now()) {
      localOwnershipMap.delete(key);
    } else if (local.userId === userId) {
      return { owned: true, creditCost: local.creditCost };
    } else {
      return { owned: false };
    }
  }

  const remoteOwner = await readFromUpstash(key);
  if (remoteOwner && remoteOwner === userId) {
    const remoteCostRaw = await readFromUpstash(makeCostKey(provider, jobId));
    const parsedCost = remoteCostRaw ? Number(remoteCostRaw) : NaN;
    return {
      owned: true,
      creditCost: Number.isFinite(parsedCost) && parsedCost > 0 ? Math.floor(parsedCost) : undefined,
    };
  }

  return { owned: false };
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
  const res = await verifyJobOwnershipWithMeta(provider, jobId, userId, ownerToken);
  return res.owned;
}

/**
 * Atomically claims a one-time refund lock for a failed async job across serverless instances.
 * Returns true only on the first claim; subsequent polls on any instance return false.
 */
export async function claimAsyncJobRefund(provider: AsyncJobProvider, jobId: string): Promise<boolean> {
  if (!jobId) {
    return false;
  }
  const refundKey = makeRefundKey(provider, jobId);
  if (localRefundedJobs.has(refundKey)) {
    return false;
  }

  const redisResult = await setNxInUpstash(refundKey, '1', 60 * 60 * 24);
  if (redisResult === 'duplicate') {
    if (localRefundedJobs.size > MAX_LOCAL_ENTRIES) {
      localRefundedJobs.clear();
    }
    localRefundedJobs.add(refundKey);
    return false;
  }

  if (localRefundedJobs.size > MAX_LOCAL_ENTRIES) {
    localRefundedJobs.clear();
  }
  localRefundedJobs.add(refundKey);
  return true;
}

export function clearLocalJobOwnershipForTests(): void {
  localOwnershipMap.clear();
  localRefundedJobs.clear();
}
