import { log } from '../../utils/log';
import { requireAuth } from '../_auth';
import { fetchWithTimeout } from '../_fetch';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';

export default async function handler(req: Request) {
  const origin =
    process.env.VITE_FRONTEND_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://www.kreathief.com');

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Kreathief-Guest',
      },
    });
  }

  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let authUser: { id: string };
  try {
    authUser = await requireAuth(req);
  } catch (err) {
    if (err instanceof Response) {
      return err;
    }
    return new Response(JSON.stringify({ error: 'Authentication required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin },
    });
  }

  const clientIp = getTrustedClientIp(req);
  // Stitch: Complete distributed rate-limit migration to match all other api/_rateLimit routes
  // (e.g. api/brand-extract.ts); sync checkRateLimit in api/_rateLimit.ts is legacy fallback only.
  if (!(await checkRateLimitAsync(`logo-search:${authUser.id}:${clientIp}`, 30, 60000))) {
    return new Response(JSON.stringify({ error: 'Too many requests' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin },
    });
  }

  const secretKey = process.env.LOGO_DEV_SECRET_KEY;
  if (!secretKey) {
    return new Response(JSON.stringify({ error: 'Logo.dev secret key not configured' }), {
      status: 503,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
      },
    });
  }

  const url = new URL(req.url);
  const query = url.searchParams.get('q')?.trim();
  if (!query) {
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
      },
    });
  }

  try {
    const response = await fetchWithTimeout(
      `https://api.logo.dev/search?q=${encodeURIComponent(query)}`,
      {
        headers: {
          Authorization: `Bearer ${secretKey}`,
        },
      },
      10_000
    );

    if (!response.ok) {
      log.warn('[api/logo-search] Logo.dev upstream error', { status: response.status });
      return new Response(JSON.stringify({ error: `Logo.dev upstream error (${response.status})` }), {
        status: response.status,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': origin,
        },
      });
    }

    const data = await response.json();
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': origin,
        },
      });
    }
    log.error('[api/logo-search] Failed to query Logo.dev', err);
    return new Response(JSON.stringify({ error: 'Failed to search brands' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': origin,
      },
    });
  }
}
