import { log } from '../utils/log';
import { cacheHeaders, noStoreHeaders } from '../utils/cacheHeaders';
import { requireAuth } from './_auth';
import { corsHeaders, getOrigin, handleOptions } from './_cors';
import { checkRateLimitAsync, getTrustedClientIp } from './_rateLimit';

export const config = { runtime: 'edge' };

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 30;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

interface CachedEntry {
  data: unknown;
  exp: number;
}

const cache = new Map<string, CachedEntry>();

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 25_000): Promise<Response> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...init, signal: c.signal });
    clearTimeout(t);
    return r;
  } catch (e: unknown) {
    clearTimeout(t);
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error(`Tenor timeout ${timeoutMs}ms`);
    }
    throw e;
  }
}

function getCached(key: string): unknown | null {
  const entry = cache.get(key);
  if (!entry) {
    return null;
  }
  if (Date.now() >= entry.exp) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key: string, data: unknown): void {
  const now = Date.now();
  if (cache.size >= MAX_CACHE_ENTRIES) {
    for (const [k, v] of cache.entries()) {
      if (now >= v.exp) {
        cache.delete(k);
      }
    }
  }
  while (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    cache.delete(oldestKey);
  }
  cache.set(key, { data, exp: now + CACHE_TTL_MS });
}

export default async function handler(req: Request) {
  const origin = getOrigin(req);
  const responseCors = corsHeaders(origin, 'GET, OPTIONS', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return handleOptions(origin, 'GET, OPTIONS', 'Content-Type, Authorization');
  }

  let authUser: { id: string } | null = null;
  try {
    authUser = await requireAuth(req);
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return new Response(JSON.stringify({ error: 'Internal server error during authentication' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }

  const clientIp = getTrustedClientIp(req);
  const rateLimitKey = `tenor:${authUser?.id || clientIp}`;
  if (!(await checkRateLimitAsync(rateLimitKey, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    return new Response(JSON.stringify({ error: 'Too many requests' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }

  const apiKey = process.env.TENOR_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'Tenor API key not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action');
    const BASE = 'https://tenor.googleapis.com/v2';

    if (action === 'search') {
      const q = url.searchParams.get('query') || '';
      const pos = url.searchParams.get('pos') || '';
      const ck = `tenor:s:${q}:${pos}`;
      const cached = getCached(ck);
      if (cached) {
        return new Response(JSON.stringify(cached), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...cacheHeaders(300) },
        });
      }
      const targetUrl = `${BASE}/search?q=${encodeURIComponent(q)}&key=${apiKey}&client_key=kreathief&searchfilter=sticker&media_filter=png,webp,gif,tinywebp,tinygif&limit=24${pos ? `&pos=${encodeURIComponent(pos)}` : ''}`;
      const r = await fetchWithTimeout(targetUrl);
      if (!r.ok) {
        throw new Error(`Tenor search failed with status ${r.status}`);
      }
      const d = await r.json();
      setCache(ck, d);
      return new Response(JSON.stringify(d), {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...responseCors, ...cacheHeaders(300) },
      });
    }

    if (action === 'trending') {
      const pos = url.searchParams.get('pos') || '';
      const ck = `tenor:t:${pos}`;
      const cached = getCached(ck);
      if (cached) {
        return new Response(JSON.stringify(cached), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...cacheHeaders(300) },
        });
      }
      const targetUrl = `${BASE}/featured?key=${apiKey}&client_key=kreathief&searchfilter=sticker&media_filter=png,webp,gif,tinywebp,tinygif&limit=24${pos ? `&pos=${encodeURIComponent(pos)}` : ''}`;
      const r = await fetchWithTimeout(targetUrl);
      if (!r.ok) {
        throw new Error(`Tenor trending failed with status ${r.status}`);
      }
      const d = await r.json();
      setCache(ck, d);
      return new Response(JSON.stringify(d), {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...responseCors, ...cacheHeaders(300) },
      });
    }

    return new Response(JSON.stringify({ error: 'Invalid action parameter' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  } catch (error: unknown) {
    log.error('[Tenor API] Handler error:', error);
    return new Response(JSON.stringify({ error: 'Failed to fetch stickers' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }
}
