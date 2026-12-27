import { assertPublicUrlWithDns } from '../_ssrf';
import { corsHeaders, getOrigin } from '../_cors';
import { fetchWithTimeout } from '../_fetch';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 60;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_REDIRECTS = 2;

const ALLOWED_IMAGE_MIME = /^image\/(png|jpeg|jpg|webp|gif|avif|svg\+xml|bmp|x-icon|vnd\.microsoft\.icon)$/i;

function jsonError(message: string, status: number, origin: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(origin, 'GET, OPTIONS', 'Content-Type, Authorization'),
      'Cache-Control': 'no-store',
    },
  });
}

async function readBodyWithByteLimit(res: Response, maxBytes: number): Promise<Uint8Array | 'TOO_LARGE'> {
  if (!res.body || typeof res.body.getReader !== 'function') {
    const buf = new Uint8Array(await res.arrayBuffer());
    return buf.byteLength > maxBytes ? 'TOO_LARGE' : buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      const { value } = next;
      if (!value || value.byteLength === 0) {
        continue;
      }
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return 'TOO_LARGE';
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

/**
 * SSRF-hardened CORS Image Proxy for WYSIWYG Canvas/PDF/SVG Exports.
 * Fetches public remote images (Supabase, Unsplash, Logo.dev, user links) with DNS-pinned
 * private-IP blocking and streams bytes back with CORS headers so 2D canvases never taint.
 */
export default async function handler(req: Request): Promise<Response> {
  const origin = getOrigin(req);
  const responseCors = corsHeaders(origin, 'GET, OPTIONS', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: responseCors,
    });
  }

  if (req.method !== 'GET') {
    return jsonError('Method not allowed', 405, origin);
  }

  const clientIp = getTrustedClientIp(req);
  if (!(await checkRateLimitAsync(`image-proxy:${clientIp}`, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    return jsonError('Too many image proxy requests', 429, origin);
  }

  const reqUrl = new URL(req.url);
  const rawTarget = reqUrl.searchParams.get('url')?.trim();
  if (!rawTarget) {
    return jsonError('Missing url parameter', 400, origin);
  }

  let currentUrl = rawTarget;
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const validated = await assertPublicUrlWithDns(currentUrl, {
        allowedProtocols: new Set(['https:', 'http:']),
        requireDotInHostname: true,
      });
      if (!validated.safe) {
        return jsonError(validated.reason || 'Blocked or invalid image URL', 403, origin);
      }

      const upstream = await fetchWithTimeout(
        validated.url.href,
        {
          method: 'GET',
          redirect: 'manual',
          headers: {
            Accept: 'image/avif,image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.8',
            'User-Agent': 'Kreathief-Export-Proxy/1.0',
          },
        },
        8000
      );

      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get('location');
        if (!location || hop === MAX_REDIRECTS) {
          return jsonError('Upstream redirect limit exceeded', 502, origin);
        }
        currentUrl = new URL(location, validated.url.href).href;
        continue;
      }

      if (!upstream.ok) {
        return jsonError(
          `Upstream image fetch failed (${upstream.status})`,
          upstream.status === 404 ? 404 : 502,
          origin
        );
      }

      const rawContentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_IMAGE_MIME.test(rawContentType)) {
        return jsonError('Upstream resource is not a supported image type', 415, origin);
      }

      const contentLenHeader = Number(upstream.headers.get('content-length') || 0);
      if (contentLenHeader > MAX_IMAGE_BYTES) {
        return jsonError('Image exceeds maximum export proxy size limit', 413, origin);
      }

      const bytes = await readBodyWithByteLimit(upstream, MAX_IMAGE_BYTES);
      if (bytes === 'TOO_LARGE') {
        return jsonError('Image exceeds maximum export proxy size limit', 413, origin);
      }
      if (bytes.byteLength === 0) {
        return jsonError('Empty upstream image response', 502, origin);
      }

      const isSvg = rawContentType === 'image/svg+xml';
      const bodyBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      return new Response(bodyBuffer, {
        status: 200,
        headers: {
          'Content-Type': rawContentType,
          'Content-Length': String(bytes.byteLength),
          ...responseCors,
          'Cross-Origin-Resource-Policy': 'cross-origin',
          'X-Content-Type-Options': 'nosniff',
          // Sandbox SVG payloads so proxied SVGs can never execute scripts or navigate on kreathief.com
          ...(isSvg
            ? {
                'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
                'Content-Disposition': 'inline; filename="proxied.svg"',
              }
            : {}),
          'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        },
      });
    }

    return jsonError('Unable to resolve upstream image', 502, origin);
  } catch (err: any) {
    const msg = err instanceof Error ? err.message : 'Blocked or invalid image URL';
    const isBlocked = /private|blocked|protocol|hostname|invalid/i.test(msg);
    return jsonError(isBlocked ? msg : 'Failed to proxy remote image', isBlocked ? 403 : 502, origin);
  }
}
