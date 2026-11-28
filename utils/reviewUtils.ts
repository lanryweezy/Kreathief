// Shared zero-dependency review/share helpers usable in browser and Vercel Edge runtime.

const SLUG_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
const SLUG_REGEX = /^[a-z0-9_-]{6,32}$/i;

export function generateShortSlug(length = 8): string {
  const safeLen = Math.max(6, Math.min(32, Math.floor(length)));
  const bytes = new Uint8Array(safeLen);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < safeLen; i++) {
    out += SLUG_ALPHABET[bytes[i] % SLUG_ALPHABET.length];
  }
  return out;
}

export function isValidShortSlug(slug: string): boolean {
  return typeof slug === 'string' && SLUG_REGEX.test(slug.trim());
}

export function canonicalJsonStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    if (value === undefined || typeof value === 'function' || typeof value === 'symbol') {
      return 'null';
    }
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    const items = value.map((item) => canonicalJsonStringify(item));
    return `[${items.join(',')}]`;
  }

  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined && typeof record[k] !== 'function' && typeof record[k] !== 'symbol')
    .sort();
  const entries = keys.map((k) => `${JSON.stringify(k)}:${canonicalJsonStringify(record[k])}`);
  return `{${entries.join(',')}}`;
}

export async function computeProjectVersionHash(snapshot: unknown): Promise<string> {
  const canonical = canonicalJsonStringify(snapshot ?? {});
  const data = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatShortVersionHash(hash: string | null | undefined): string {
  const clean = typeof hash === 'string' ? hash.trim() : '';
  if (!clean) {
    return 'V-UNHASHED';
  }
  return `V-${clean.slice(0, 12).toUpperCase()}`;
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const pairs = hex.match(/.{2}/g) || [];
  const bytes = new Uint8Array(new ArrayBuffer(pairs.length));
  for (let i = 0; i < pairs.length; i++) {
    bytes[i] = parseInt(pairs[i], 16) || 0;
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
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

export async function hashSharePassword(password: string, saltHex?: string): Promise<string> {
  let salt = saltHex;
  if (!salt) {
    const saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
    salt = bytesToHex(saltBytes);
  }
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  const hashHex = bytesToHex(new Uint8Array(bits));
  return `pbkdf2$${salt}$${hashHex}`;
}

export async function verifySharePassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash || typeof password !== 'string') {
    return false;
  }
  if (!storedHash.startsWith('pbkdf2$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3) {
    return false;
  }
  const [, saltHex, expectedHash] = parts;
  if (!saltHex || !expectedHash || !/^[0-9a-f]+$/i.test(saltHex)) {
    return false;
  }
  const derived = await hashSharePassword(password, saltHex);
  return timingSafeEqualString(derived, storedHash);
}

export function isShareExpired(expiresAt?: string | null, nowMs = Date.now()): boolean {
  if (!expiresAt) {
    return false;
  }
  const parsed = Date.parse(expiresAt);
  if (!Number.isFinite(parsed)) {
    return false;
  }
  return parsed <= nowMs;
}

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const host = hostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');
  if (!host) {
    return true;
  }
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa')
  ) {
    return true;
  }
  if (/^(fe80:|fc[0-9a-f]{2}:|fd[0-9a-f]{2}:)/i.test(host)) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      return true;
    }
  }
  return false;
}

export function isSafeNotificationWebhookUrl(
  rawUrl: string,
  options?: { allowHttpInTests?: boolean }
): { safe: boolean; normalizedUrl?: string; reason?: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { safe: false, reason: 'Webhook URL is empty.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { safe: false, reason: 'Invalid webhook URL format.' };
  }

  const allowedProtocols = options?.allowHttpInTests ? new Set(['https:', 'http:']) : new Set(['https:']);
  if (!allowedProtocols.has(parsed.protocol)) {
    return { safe: false, reason: 'Webhook URL must use HTTPS.' };
  }
  if (parsed.username || parsed.password) {
    return { safe: false, reason: 'Webhook URL cannot contain embedded credentials.' };
  }
  if (isPrivateOrBlockedHostname(parsed.hostname)) {
    return { safe: false, reason: 'Webhook URL points to a blocked internal or local host.' };
  }

  return { safe: true, normalizedUrl: parsed.toString() };
}

export function buildShortReviewUrl(origin: string, slug: string, options?: { mode?: 'view' | 'comment' }): string {
  const baseOrigin = (origin || 'https://kreathief.com').replace(/\/$/, '');
  const cleanSlug = slug.trim();
  const baseUrl = `${baseOrigin}/r/${encodeURIComponent(cleanSlug)}`;
  if (options?.mode === 'view') {
    return `${baseUrl}?mode=view`;
  }
  return baseUrl;
}
