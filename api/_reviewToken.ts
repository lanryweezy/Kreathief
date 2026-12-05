/**
 * Stateless HMAC-SHA256 access tokens for unlocked review share links (/r/:slug).
 * Works in Vercel Edge runtime, Node 20+, and Vitest via Web Crypto.
 */

const DEFAULT_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function getSigningSecret(): string | null {
  const secret = (
    process.env.REVIEW_TOKEN_SECRET ||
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

async function computeFingerprint(value: string): Promise<string> {
  if (!value) {
    return '';
  }
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toBase64Url(new Uint8Array(digest)).slice(0, 16);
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

export async function issueReviewAccessToken(params: {
  slug: string;
  passwordHash?: string | null;
  ttlSeconds?: number;
}): Promise<string | null> {
  const secret = getSigningSecret();
  if (!secret) {
    return null;
  }
  const ttl = Math.max(60, Math.min(60 * 60 * 24, Math.floor(params.ttlSeconds ?? DEFAULT_TTL_SECONDS)));
  const exp = Math.floor(Date.now() / 1000) + ttl;
  const ph = await computeFingerprint(params.passwordHash || '');
  const payload = JSON.stringify({ s: params.slug, ph, exp });
  const payloadB64 = toBase64Url(new TextEncoder().encode(payload));
  const sigB64 = await signPayload(payloadB64, secret);
  return `${payloadB64}.${sigB64}`;
}

export async function verifyReviewAccessToken(
  token: string | null | undefined,
  expected: { slug: string; passwordHash?: string | null }
): Promise<boolean> {
  if (!token || typeof token !== 'string') {
    return false;
  }
  const secret = getSigningSecret();
  if (!secret) {
    return false;
  }

  const parts = token.trim().split('.');
  if (parts.length !== 2) {
    return false;
  }
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) {
    return false;
  }

  const expectedSig = await signPayload(payloadB64, secret);
  if (!timingSafeEqualString(sigB64, expectedSig)) {
    return false;
  }

  const payloadBytes = fromBase64Url(payloadB64);
  if (!payloadBytes) {
    return false;
  }

  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      s?: string;
      ph?: string;
      exp?: number;
    };
    if (parsed.s !== expected.slug) {
      return false;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp !== 'number' || parsed.exp <= nowSec) {
      return false;
    }
    const expectedPh = await computeFingerprint(expected.passwordHash || '');
    return timingSafeEqualString(String(parsed.ph || ''), expectedPh);
  } catch {
    return false;
  }
}
