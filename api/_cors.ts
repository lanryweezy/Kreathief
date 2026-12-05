/**
 * Shared multi-origin CORS allowlist helper for Vercel serverless and Edge functions.
 * Never reflects arbitrary untrusted origins.
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://kreathief.com',
  'https://www.kreathief.com',
  'https://app.kreathief.com',
  'https://kreathief.app',
  'https://www.kreathief.app',
];

function normalizeOrigin(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function readRequestOriginHeader(req?: Request | any): string | null {
  if (!req || !req.headers) {
    return null;
  }
  if (typeof req.headers.get === 'function') {
    const header = req.headers.get('origin') ?? req.headers.get('Origin');
    return typeof header === 'string' ? header : null;
  }
  for (const [k, v] of Object.entries(req.headers)) {
    if (k.toLowerCase() === 'origin') {
      if (Array.isArray(v)) {
        return typeof v[0] === 'string' ? v[0] : null;
      }
      return typeof v === 'string' ? v : null;
    }
  }
  return null;
}

export function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>(DEFAULT_ALLOWED_ORIGINS);

  const envMulti = [process.env.ALLOWED_ORIGINS, process.env.CORS_ALLOWED_ORIGINS].filter(Boolean).join(',');
  if (envMulti) {
    for (const part of envMulti.split(',')) {
      const normalized = normalizeOrigin(part);
      if (normalized) {
        allowed.add(normalized);
      }
    }
  }

  const singleCandidates = [
    process.env.VITE_FRONTEND_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined,
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
  ];
  for (const candidate of singleCandidates) {
    const normalized = normalizeOrigin(candidate);
    if (normalized) {
      allowed.add(normalized);
    }
  }

  return allowed;
}

function isLocalDevOrigin(origin: string): boolean {
  if (process.env.VERCEL_ENV === 'production') {
    return false;
  }
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

export function isOriginAllowed(rawOrigin: string | null | undefined): boolean {
  const normalized = normalizeOrigin(rawOrigin);
  if (!normalized) {
    return false;
  }
  if (getAllowedOrigins().has(normalized)) {
    return true;
  }
  return isLocalDevOrigin(normalized);
}

export function getPrimaryOrigin(): string {
  const candidates = [
    process.env.VITE_FRONTEND_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    'https://kreathief.com',
  ];
  for (const candidate of candidates) {
    const normalized = normalizeOrigin(candidate);
    if (normalized) {
      return normalized;
    }
  }
  return 'https://kreathief.com';
}

/**
 * Resolves the Access-Control-Allow-Origin value for a request using the multi-origin allowlist.
 * If the incoming Origin is allowlisted, echoes that exact Origin so multi-domain deployments
 * (apex, www, preview URLs, local dev) all work seamlessly. Untrusted origins are never reflected.
 */
export function getOrigin(req?: Request | any): string {
  const requestOrigin = readRequestOriginHeader(req);
  if (requestOrigin) {
    const normalized = normalizeOrigin(requestOrigin);
    if (normalized && isOriginAllowed(normalized)) {
      return normalized;
    }
    return getPrimaryOrigin();
  }
  return getPrimaryOrigin();
}

export function corsHeaders(
  origin: string,
  allowedMethods = 'GET, POST, OPTIONS',
  allowedHeaders = 'Content-Type, Authorization, X-Review-Token'
): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': allowedMethods,
    'Access-Control-Allow-Headers': allowedHeaders,
    Vary: 'Origin',
  };
  if (origin && origin !== '*' && origin !== 'null') {
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  return headers;
}

export function handleOptions(
  origin: string,
  allowedMethods = 'GET, POST, OPTIONS',
  allowedHeaders = 'Content-Type, Authorization, X-Review-Token'
): Response {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(origin, allowedMethods, allowedHeaders),
  });
}
