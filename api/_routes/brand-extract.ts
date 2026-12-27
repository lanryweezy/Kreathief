import { log } from '../../utils/log';
import { noStoreHeaders } from '../../utils/cacheHeaders';
import { requireAuth } from '../_auth';
import { corsHeaders, getOrigin, handleOptions } from '../_cors';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';
import { assertPublicUrlWithDns } from '../_ssrf';
import { isSafePublicBrandUrl, parseBrandTokensFromHtml } from '../../utils/brandExtractParser';

const MAX_HTML_CHARS = 350_000;
const FETCH_TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 3;

async function readTextWithCharLimit(res: Response, maxChars: number): Promise<string> {
  if (!res.body || typeof res.body.getReader !== 'function') {
    const text = await res.text();
    return text.slice(0, maxChars);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let out = '';
  try {
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      if (next.value && next.value.byteLength > 0) {
        out += decoder.decode(next.value, { stream: true });
        if (out.length >= maxChars) {
          await reader.cancel().catch(() => {});
          return out.slice(0, maxChars);
        }
      }
    }
    out += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  return out.slice(0, maxChars);
}

export default async function handler(req: Request) {
  const origin = getOrigin(req);
  const responseCors = corsHeaders(origin, 'POST, OPTIONS', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return handleOptions(origin, 'POST, OPTIONS', 'Content-Type, Authorization');
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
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
      headers: { 'Content-Type': 'application/json', ...responseCors },
    });
  }

  const clientIp = getTrustedClientIp(req);
  if (!(await checkRateLimitAsync(`brand-extract:${authUser.id}:${clientIp}`, 20, 60_000))) {
    return new Response(JSON.stringify({ error: 'Too many extraction requests. Try again shortly.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }

  try {
    const body = await req.json();
    const check = isSafePublicBrandUrl(String(body?.url || ''));
    if (!check.safe || !check.normalizedUrl) {
      return new Response(JSON.stringify({ error: check.reason || 'Invalid or unsafe URL' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
      });
    }

    const dnsCheck = await assertPublicUrlWithDns(check.normalizedUrl, {
      allowedProtocols: new Set(['http:', 'https:']),
      requireDotInHostname: true,
    });
    if (!dnsCheck.safe) {
      return new Response(JSON.stringify({ error: dnsCheck.reason || 'Invalid or unsafe URL' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const jsonHeaders = {
      'Content-Type': 'application/json',
      ...responseCors,
      ...noStoreHeaders(),
    };
    const fail = (msg: string, status: number) =>
      new Response(JSON.stringify({ error: msg }), { status, headers: jsonHeaders });

    try {
      // Security: Never use redirect: 'follow' on user-supplied URLs -- post-fetch checks run
      // AFTER the server has already connected to private/metadata redirect targets (SSRF).
      // Validate every redirect hop both lexically and via DNS before issuing the next fetch.
      let currentUrl = check.normalizedUrl;
      let upstream: Response | null = null;
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        upstream = await fetch(currentUrl, {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; KreathiefBrandBot/1.0)',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          },
          signal: controller.signal,
        });
        if (upstream.status >= 300 && upstream.status < 400) {
          const location = upstream.headers.get('location');
          if (!location) {
            break;
          }
          if (hop === MAX_REDIRECTS) {
            return fail('Too many redirects.', 400);
          }
          let resolvedNext: string;
          try {
            resolvedNext = new URL(location, currentUrl).toString();
          } catch {
            return fail('Invalid redirect target.', 400);
          }
          const hopCheck = isSafePublicBrandUrl(resolvedNext);
          if (!hopCheck.safe || !hopCheck.normalizedUrl) {
            return fail('Redirect target is not permitted.', 400);
          }
          const hopDnsCheck = await assertPublicUrlWithDns(hopCheck.normalizedUrl, {
            allowedProtocols: new Set(['http:', 'https:']),
            requireDotInHostname: true,
          });
          if (!hopDnsCheck.safe) {
            return fail('Redirect target is not permitted.', 400);
          }
          currentUrl = hopCheck.normalizedUrl;
          continue;
        }
        break;
      }

      if (!upstream || !upstream.ok) {
        return fail(`Website returned HTTP ${upstream?.status ?? 502}`, 502);
      }

      const rawHtml = await readTextWithCharLimit(upstream, MAX_HTML_CHARS);
      const extracted = parseBrandTokensFromHtml(rawHtml, currentUrl);
      return new Response(JSON.stringify(extracted), { status: 200, headers: jsonHeaders });
    } catch (fetchErr: any) {
      log.warn('[api/brand-extract] Upstream fetch failed', fetchErr);
      return fail('Could not reach website for brand extraction.', 502);
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    log.error('[api/brand-extract] Handler error', err);
    return new Response(JSON.stringify({ error: 'Invalid request payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
    });
  }
}
