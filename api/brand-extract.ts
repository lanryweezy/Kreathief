import { log } from '../utils/log';
import { noStoreHeaders } from '../utils/cacheHeaders';
import { requireAuth } from './_auth';
import { checkRateLimitAsync } from './_rateLimit';
import { isSafePublicBrandUrl, parseBrandTokensFromHtml } from '../utils/brandExtractParser';

export const config = {
  runtime: 'edge',
};

const MAX_HTML_CHARS = 350_000;
const FETCH_TIMEOUT_MS = 6000;

export default async function handler(req: Request) {
  const origin =
    process.env.VITE_FRONTEND_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://www.kreathief.com');

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Kreathief-Guest',
      },
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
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

  const clientIp =
    req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!(await checkRateLimitAsync(`brand-extract:${authUser.id}:${clientIp}`, 20, 60_000))) {
    return new Response(JSON.stringify({ error: 'Too many extraction requests. Try again shortly.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin, ...noStoreHeaders() },
    });
  }

  try {
    const body = await req.json();
    const check = isSafePublicBrandUrl(String(body?.url || ''));
    if (!check.safe || !check.normalizedUrl) {
      return new Response(JSON.stringify({ error: check.reason || 'Invalid or unsafe URL' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin, ...noStoreHeaders() },
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const upstream = await fetch(check.normalizedUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; KreathiefBrandBot/1.0)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!upstream.ok) {
        return new Response(JSON.stringify({ error: `Website returned HTTP ${upstream.status}` }), {
          status: 502,
          headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin, ...noStoreHeaders() },
        });
      }

      const finalCheck = isSafePublicBrandUrl(upstream.url || check.normalizedUrl);
      if (!finalCheck.safe) {
        return new Response(JSON.stringify({ error: 'Redirect target is not permitted.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin, ...noStoreHeaders() },
        });
      }

      const rawHtml = await upstream.text();
      const boundedHtml = rawHtml.slice(0, MAX_HTML_CHARS);
      const extracted = parseBrandTokensFromHtml(boundedHtml, upstream.url || check.normalizedUrl);

      return new Response(JSON.stringify(extracted), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': origin,
          ...noStoreHeaders(),
        },
      });
    } catch (fetchErr: any) {
      clearTimeout(timer);
      log.warn('[api/brand-extract] Upstream fetch failed', fetchErr);
      return new Response(JSON.stringify({ error: 'Could not reach website for brand extraction.' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin, ...noStoreHeaders() },
      });
    }
  } catch (err) {
    log.error('[api/brand-extract] Handler error', err);
    return new Response(JSON.stringify({ error: 'Invalid request payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin, ...noStoreHeaders() },
    });
  }
}
