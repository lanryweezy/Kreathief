import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import { corsHeaders, getOrigin } from './_cors.js';

export interface AuthUser {
  id: string;
  email?: string;
  role?: string;
}

const JWT_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

let cachedJwksUrl = '';
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getAuthVerificationConfig() {
  const rawSupabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
  const jwtSecretRaw = (process.env.SUPABASE_JWT_SECRET || '').trim();
  const jwtSecret = jwtSecretRaw ? new TextEncoder().encode(jwtSecretRaw) : null;

  let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
  if (rawSupabaseUrl) {
    if (cachedJwks && cachedJwksUrl === rawSupabaseUrl) {
      jwks = cachedJwks;
    } else {
      try {
        cachedJwks = createRemoteJWKSet(new URL(`${rawSupabaseUrl}/auth/v1/.well-known/jwks.json`));
        cachedJwksUrl = rawSupabaseUrl;
        jwks = cachedJwks;
      } catch {
        jwks = null;
      }
    }
  }

  return { rawSupabaseUrl, jwtSecret, jwks };
}

function getHeaderValue(request: Request | any, name: string): string | null {
  const rawHeaders = request?.headers;
  if (!rawHeaders) {
    return null;
  }
  if (typeof rawHeaders.get === 'function') {
    const val = rawHeaders.get(name) ?? rawHeaders.get(name.toLowerCase());
    return typeof val === 'string' ? val : null;
  }
  const target = name.toLowerCase();
  for (const [key, val] of Object.entries(rawHeaders)) {
    if (key.toLowerCase() === target) {
      if (Array.isArray(val)) {
        return val.join(', ');
      }
      return typeof val === 'string' ? val : val !== undefined && val !== null ? String(val) : null;
    }
  }
  return null;
}

function decodeBase64Flexible(input: string): string | null {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  try {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(padded, 'base64').toString('utf8');
    }
    if (typeof atob === 'function') {
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    }
  } catch {
    return null;
  }
  return null;
}

function extractJwtFromCookiePayload(rawValue: string): string | undefined {
  let candidate = rawValue.trim();
  if (!candidate) {
    return undefined;
  }

  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    // Keep raw value if already decoded or contains literal '%'
  }

  // Supabase SSR / v2 encodes session JSON cookies with a "base64-" prefix
  if (candidate.startsWith('base64-')) {
    const decoded = decodeBase64Flexible(candidate.slice('base64-'.length));
    if (decoded) {
      candidate = decoded.trim();
    }
  }

  if (JWT_PATTERN.test(candidate)) {
    return candidate;
  }

  // Try parsing JSON object ({ access_token: "..." }) or legacy JSON array (["<jwt>", ...])
  try {
    const parsed = JSON.parse(candidate);
    if (typeof parsed === 'string' && JWT_PATTERN.test(parsed.trim())) {
      return parsed.trim();
    }
    if (Array.isArray(parsed) && typeof parsed[0] === 'string' && JWT_PATTERN.test(parsed[0].trim())) {
      return parsed[0].trim();
    }
    if (parsed && typeof parsed === 'object' && typeof (parsed as any).access_token === 'string') {
      const token = (parsed as any).access_token.trim();
      if (JWT_PATTERN.test(token)) {
        return token;
      }
    }
  } catch {
    // Not JSON
  }

  return undefined;
}

/**
 * Extracts a Supabase access_token JWT from single or chunked (.0, .1, ...) sb-*-auth-token cookies,
 * supporting raw JWTs, URL-encoded JSON objects/arrays, and `base64-` prefixed Supabase SSR cookies.
 */
export function extractSupabaseAccessTokenFromCookie(cookieHeader: string): string | undefined {
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return undefined;
  }

  const singleCookies = new Map<string, string>();
  const chunkedCookies = new Map<string, Array<{ index: number; value: string }>>();

  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) {
      continue;
    }
    const name = part.slice(0, eqIdx).trim();
    const value = part.slice(eqIdx + 1).trim();
    if (!name) {
      continue;
    }

    const chunkMatch = /^(sb-[^.]+-auth-token)\.(\d+)$/.exec(name);
    if (chunkMatch) {
      const baseName = chunkMatch[1];
      const idx = Number(chunkMatch[2]);
      const list = chunkedCookies.get(baseName) || [];
      list.push({ index: idx, value });
      chunkedCookies.set(baseName, list);
      continue;
    }

    if (/^sb-[^=]+-auth-token$/.test(name)) {
      singleCookies.set(name, value);
    }
  }

  for (const value of singleCookies.values()) {
    const token = extractJwtFromCookiePayload(value);
    if (token) {
      return token;
    }
  }

  for (const chunks of chunkedCookies.values()) {
    chunks.sort((a, b) => a.index - b.index);
    const combined = chunks.map((c) => c.value).join('');
    const token = extractJwtFromCookiePayload(combined);
    if (token) {
      return token;
    }
  }

  return undefined;
}

function buildAuthErrorResponse(request: Request | any, status: number, message: string): Response {
  const origin = getOrigin(request);
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(origin),
    },
  });
}

export async function requireAuth(request: Request | any): Promise<AuthUser> {
  // SECURITY: QA bypass is only allowed in development/test environments.
  // Production deployments must set VITE_USE_QA_BYPASS=false in Vercel env.
  const isDevEnv = process.env.VERCEL_ENV !== 'production' && process.env.NODE_ENV !== 'production';
  if (isDevEnv && process.env.VITE_USE_QA_BYPASS === 'true') {
    console.warn('[Auth] QA bypass active -- NOT for production use');
    return { id: 'qa-bypass-user', role: 'admin' };
  }

  const authHeader = getHeaderValue(request, 'Authorization');
  const cookieHeader = getHeaderValue(request, 'Cookie');

  let token: string | undefined;

  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    const candidate = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (candidate) {
      token = candidate;
    }
  } else if (cookieHeader) {
    token = extractSupabaseAccessTokenFromCookie(cookieHeader);
  }

  if (!token) {
    throw buildAuthErrorResponse(request, 401, 'Authentication required');
  }

  const { rawSupabaseUrl, jwtSecret, jwks } = getAuthVerificationConfig();

  if (!jwks && !jwtSecret) {
    console.error(
      '[Auth] Neither SUPABASE_URL (JWKS) nor SUPABASE_JWT_SECRET is set -- JWT verification will fail closed'
    );
    throw buildAuthErrorResponse(request, 500, 'Authentication service misconfigured');
  }

  try {
    const allowedIssuers = rawSupabaseUrl ? [rawSupabaseUrl, `${rawSupabaseUrl}/auth/v1`] : undefined;
    const header = decodeProtectedHeader(token);
    const verifyOpts = {
      audience: 'authenticated',
      ...(allowedIssuers ? { issuer: allowedIssuers } : {}),
    };

    const { payload } =
      header.alg === 'HS256' && jwtSecret
        ? await jwtVerify(token, jwtSecret, { algorithms: ['HS256'], ...verifyOpts })
        : jwks
          ? await jwtVerify(token, jwks, { algorithms: ['ES256', 'RS256'], ...verifyOpts })
          : await jwtVerify(token, jwtSecret!, { algorithms: ['HS256'], ...verifyOpts });

    if (typeof payload.sub !== 'string' || !payload.sub.trim()) {
      throw new Error('Missing sub claim');
    }

    return {
      id: payload.sub,
      email: payload.email as string | undefined,
      role: payload.role as string | undefined,
    };
  } catch {
    throw buildAuthErrorResponse(request, 401, 'Invalid or expired token');
  }
}
