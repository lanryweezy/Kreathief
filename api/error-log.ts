import { log } from '../utils/log';
import { cacheHeaders, noStoreHeaders } from '../utils/cacheHeaders';
import { corsHeaders, getOrigin, handleOptions, isOriginAllowed } from './_cors';
import { checkRateLimitAsync, getTrustedClientIp } from './_rateLimit';

export const config = {
  runtime: 'edge',
};

// Simple API key for client-side error reporting
const ERROR_LOG_KEY = process.env.ERROR_LOG_KEY;

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;

export default async function handler(req: Request) {
  const origin = process.env.VITE_FRONTEND_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null);
  if (!origin) {
    return new Response(JSON.stringify({ error: 'Server misconfigured' }), { status: 500 });
  }

  const resolvedOrigin = getOrigin(req);
  const responseCors = corsHeaders(resolvedOrigin, 'POST, OPTIONS', 'Content-Type, X-API-Key');

  if (req.method === 'OPTIONS') {
    return handleOptions(resolvedOrigin, 'POST, OPTIONS', 'Content-Type, X-API-Key');
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...responseCors },
    });
  }

  // Accept either valid X-API-Key or an allowlisted same-origin browser request (supporting navigator.sendBeacon)
  const apiKey = req.headers.get('X-API-Key');
  const reqOrigin = req.headers.get('origin');
  const refererHeader = req.headers.get('referer');
  let refererOrigin: string | null = null;
  if (refererHeader) {
    try {
      refererOrigin = new URL(refererHeader).origin;
    } catch {
      refererOrigin = null;
    }
  }
  const secFetchSite = req.headers.get('sec-fetch-site');
  const isSameOriginBrowser =
    secFetchSite === 'same-origin' ||
    (reqOrigin ? isOriginAllowed(reqOrigin) : false) ||
    (refererOrigin ? isOriginAllowed(refererOrigin) : false);
  const hasValidApiKey = Boolean(ERROR_LOG_KEY && apiKey === ERROR_LOG_KEY);
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';

  if (!hasValidApiKey && !isSameOriginBrowser) {
    if (isProd || ERROR_LOG_KEY) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...responseCors },
      });
    }
  }

  const clientIp = getTrustedClientIp(req);
  if (!(await checkRateLimitAsync(`error-log:${clientIp}`, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    return new Response(JSON.stringify({ error: 'Too many requests' }), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
      },
    });
  }

  let payload: any = {};
  try {
    const bodyText = await req.text();
    if (bodyText.length > 10000) {
      return new Response(JSON.stringify({ error: 'Body too large' }), {
        status: 413,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin },
      });
    }
    payload = JSON.parse(bodyText);
    // Sanitize: only allow known fields
    const allowed = {
      message: String(payload.message || '').slice(0, 500),
      filename: String(payload.filename || '').slice(0, 200),
      lineno: Number(payload.lineno) || 0,
    };
    payload = allowed;
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
      },
    });
  }

  try {
    log.error('[Client Error via Beacon]', new Error(payload.message || 'Unknown error'), payload);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
        ...noStoreHeaders(),
      },
    });
  } catch (error: any) {
    log.error('API Route Error', error, { url: req.url });
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
      },
    });
  }
}
