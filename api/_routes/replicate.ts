import { log } from '../../utils/log';
import { noStoreHeaders } from '../../utils/cacheHeaders';
import { isPrivateOrBlockedHostname } from '../../utils/ssrfGuard';
import { requireAuth } from '../_auth';
import { corsHeaders, getOrigin, handleOptions } from '../_cors';
import { checkAndDeductCredits, refundCredits } from '../_credits';
import { fetchWithTimeout } from '../_fetch';
import { claimAsyncJobRefund, registerJobOwnership, verifyJobOwnershipWithMeta } from '../_jobOwnership';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 30;
const REPLICATE_UPSCALE_COST = 2;
const REPLICATE_ESRGAN_MODEL_PATH = '/models/nightmareai/real-esrgan/predictions';

function isValidImageInput(raw: unknown): raw is string {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith('data:image/')) {
    return trimmed.length <= 10 * 1024 * 1024;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return false;
    }
    return !isPrivateOrBlockedHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export default async function handler(req: Request) {
  const origin = getOrigin(req);
  const responseCors = corsHeaders(origin, 'GET, POST, OPTIONS', 'Content-Type, Authorization, X-Job-Owner-Token');

  if (req.method === 'OPTIONS') {
    return handleOptions(origin, 'GET, POST, OPTIONS', 'Content-Type, Authorization, X-Job-Owner-Token');
  }

  let userId: string;
  try {
    const auth = await requireAuth(req);
    userId = auth.id;
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...responseCors },
    });
  }

  const clientIp = getTrustedClientIp(req);
  if (!(await checkRateLimitAsync(`replicate:${userId || clientIp}`, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    return new Response(JSON.stringify({ error: 'Too many requests' }), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
        ...noStoreHeaders(),
      },
    });
  }

  const apiKey = process.env.REPLICATE_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'Replicate credentials not configured on server' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
      },
    });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action');
    const BASE_URL = 'https://api.replicate.com/v1';

    if (action === 'start' && req.method === 'POST') {
      let payload: any;
      try {
        payload = await req.json();
      } catch {
        return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      const { image, scale, face_enhance } = payload || {};
      if (!isValidImageInput(image)) {
        return new Response(JSON.stringify({ error: 'Valid image URL or data URI is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }
      const safeScale = Math.min(4, Math.max(1, Number(scale) || 2));

      const creditCheck = await checkAndDeductCredits(userId, REPLICATE_UPSCALE_COST);
      if (!creditCheck.allowed) {
        return new Response(
          JSON.stringify({ error: 'Insufficient AI credits', remaining: creditCheck.remaining ?? 0 }),
          {
            status: 402,
            headers: {
              'Content-Type': 'application/json',
              'Access-Control-Expose-Headers': 'X-Credits-Remaining',
              'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
              ...responseCors,
              ...noStoreHeaders(),
            },
          }
        );
      }

      // Use official Replicate model endpoint unless a verified 64-char hex version hash is explicitly configured via env
      const configuredVersion = (process.env.REPLICATE_ESRGAN_VERSION || '').trim();
      const usePinnedVersion = /^[0-9a-f]{64}$/i.test(configuredVersion);
      const targetUrl = usePinnedVersion ? `${BASE_URL}/predictions` : `${BASE_URL}${REPLICATE_ESRGAN_MODEL_PATH}`;
      const requestBody = usePinnedVersion
        ? {
            version: configuredVersion,
            input: {
              image,
              scale: safeScale,
              face_enhance: Boolean(face_enhance),
            },
          }
        : {
            input: {
              image,
              scale: safeScale,
              face_enhance: Boolean(face_enhance),
            },
          };

      try {
        const response = await fetchWithTimeout(
          targetUrl,
          {
            method: 'POST',
            headers: {
              Authorization: `Token ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
          },
          20_000
        );

        if (!response.ok) {
          await refundCredits(userId, REPLICATE_UPSCALE_COST, `replicate_start_http_${response.status}`);
          const detail = await response.text().catch(() => '');
          return new Response(
            JSON.stringify({
              error: `Replicate start failed (${response.status})`,
              detail: detail.slice(0, 300),
            }),
            {
              status: response.status >= 400 && response.status < 500 ? response.status : 502,
              headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
            }
          );
        }

        const data = await response.json();
        let ownerToken: string | null = null;
        if (typeof data?.id === 'string' && data.id) {
          const registered = await registerJobOwnership('replicate', data.id, userId, {
            creditCost: REPLICATE_UPSCALE_COST,
          });
          ownerToken = registered.token;
        }

        return new Response(JSON.stringify(ownerToken ? { ...data, jobOwnerToken: ownerToken } : data), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Expose-Headers': 'X-Credits-Remaining, X-Job-Owner-Token',
            ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
            ...(ownerToken ? { 'X-Job-Owner-Token': ownerToken } : {}),
            ...responseCors,
            ...noStoreHeaders(),
          },
        });
      } catch (upstreamErr) {
        await refundCredits(userId, REPLICATE_UPSCALE_COST, 'replicate_start_exception');
        throw upstreamErr;
      }
    }

    if (action === 'poll' && req.method === 'GET') {
      const id = (url.searchParams.get('id') || '').trim();
      if (!id || !/^[a-zA-Z0-9_-]{4,128}$/.test(id)) {
        return new Response(JSON.stringify({ error: 'Valid id is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      const ownerToken = req.headers.get('x-job-owner-token') || url.searchParams.get('jobOwnerToken');
      const ownership = await verifyJobOwnershipWithMeta('replicate', id, userId, ownerToken);
      if (!ownership.owned) {
        return new Response(JSON.stringify({ error: 'You do not have permission to access this prediction.' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      const response = await fetchWithTimeout(
        `${BASE_URL}/predictions/${encodeURIComponent(id)}`,
        {
          headers: {
            Authorization: `Token ${apiKey}`,
            Accept: 'application/json',
          },
        },
        20_000
      );

      if (!response.ok) {
        return new Response(JSON.stringify({ error: `Replicate poll failed (${response.status})` }), {
          status: response.status >= 400 && response.status < 500 ? response.status : 502,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      const data = await response.json();
      const predStatus = String(data?.status || '').toLowerCase();
      let creditsRefunded = 0;
      let refundedRemaining: number | null = null;
      if (predStatus === 'failed' || predStatus === 'canceled') {
        const claimed = await claimAsyncJobRefund('replicate', id);
        if (claimed) {
          const refundAmount = ownership.creditCost ?? REPLICATE_UPSCALE_COST;
          const refundRes = await refundCredits(userId, refundAmount, `replicate_poll_${predStatus}`);
          if (refundRes.refunded) {
            creditsRefunded = refundAmount;
            refundedRemaining = refundRes.remaining;
          }
        }
      }

      return new Response(
        JSON.stringify(creditsRefunded > 0 && data && typeof data === 'object' ? { ...data, creditsRefunded } : data),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            ...(creditsRefunded > 0
              ? {
                  'Access-Control-Expose-Headers': 'X-Credits-Refunded, X-Credits-Remaining',
                  'X-Credits-Refunded': String(creditsRefunded),
                  ...(refundedRemaining !== null ? { 'X-Credits-Remaining': String(refundedRemaining) } : {}),
                }
              : {}),
            ...responseCors,
            ...noStoreHeaders(),
          },
        }
      );
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...responseCors },
    });
  } catch (error: any) {
    log.error('API Route Error', error, { url: req.url });
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...responseCors },
    });
  }
}
