import { log } from '../../utils/log';
import { cacheHeaders, noStoreHeaders } from '../../utils/cacheHeaders';
import { isPrivateOrBlockedHostname } from '../../utils/ssrfGuard';
import { requireAuth } from '../_auth';
import { corsHeaders, getOrigin, handleOptions } from '../_cors';
import { checkAndDeductCredits, getFreepikCreditCost, refundCredits } from '../_credits';
import { claimAsyncJobRefund, registerJobOwnership, verifyJobOwnershipWithMeta } from '../_jobOwnership';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';
import { moderatePromptText } from '../_moderation';

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;
const MAX_DATA_IMAGE_CHARS = 10 * 1024 * 1024; // 10 MB base64 image cap
const ALLOWED_BASE_PATHS = new Set([
  '/ai/mystic',
  '/ai/beta/remove-background',
  '/ai/image-upscaler',
  '/ai/image-upscaler-precision',
  '/ai/image-style-transfer',
  '/ai/image-expand',
]);

const ALLOWED_RESOLUTIONS = new Set(['1k', '2k', '4k']);
const ALLOWED_ASPECT_RATIOS = new Set([
  'square_1_1',
  'classic_4_3',
  'traditional_3_4',
  'widescreen_16_9',
  'social_story_9_16',
  'smartphone_horizontal_20_9',
  'smartphone_vertical_9_20',
  'standard_3_2',
  'portrait_2_3',
  'horizontal_2_1',
  'vertical_1_2',
  'social_5_4',
  'social_post_4_5',
  '1:1',
  '4:3',
  '3:4',
  '16:9',
  '9:16',
  '3:2',
  '2:3',
  '4:5',
  '5:4',
]);

type PaidFreepikAction = 'generate' | 'remove_bg' | 'upscale' | 'upscale_precision' | 'style_transfer' | 'expand';

const PAID_ACTION_ENDPOINTS: Record<PaidFreepikAction, string> = {
  generate: '/ai/mystic',
  remove_bg: '/ai/beta/remove-background',
  upscale: '/ai/image-upscaler',
  upscale_precision: '/ai/image-upscaler-precision',
  style_transfer: '/ai/image-style-transfer',
  expand: '/ai/image-expand',
};

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 30_000): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    clearTimeout(timeout);
    return res;
  } catch (err: any) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') {
      throw new Error(`Freepik API timeout after ${timeoutMs}ms`);
    }
    throw err;
  }
}

function isValidImageInputUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 4096) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    return !isPrivateOrBlockedHostname(parsed.hostname);
  } catch {
    return false;
  }
}

function isValidImageDataInput(raw: unknown): raw is string {
  if (typeof raw !== 'string') {
    return false;
  }
  if (raw.length < 16 || raw.length > MAX_DATA_IMAGE_CHARS) {
    return false;
  }
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(raw) || /^[A-Za-z0-9+/=\s]+$/.test(raw);
}

function validateAndSanitizeFreepikPayload(
  action: PaidFreepikAction,
  rawPayload: unknown
): { ok: true; body: Record<string, unknown> } | { ok: false; error: string } {
  if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
    return { ok: false, error: 'Request payload must be a JSON object.' };
  }
  const payload = rawPayload as Record<string, unknown>;

  if (action === 'generate') {
    const prompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
    if (!prompt || prompt.length > 2000) {
      return { ok: false, error: 'prompt is required and must be 2000 characters or fewer.' };
    }
    const moderation = moderatePromptText(prompt);
    if (!moderation.allowed) {
      return { ok: false, error: moderation.reason || 'Prompt blocked by safety policy.' };
    }
    const safeBody: Record<string, unknown> = { prompt };

    if (typeof payload.resolution === 'string') {
      const res = payload.resolution.trim().toLowerCase();
      if (!ALLOWED_RESOLUTIONS.has(res)) {
        return { ok: false, error: 'Unsupported resolution. Allowed values: 1k, 2k, 4k.' };
      }
      safeBody.resolution = res;
    }
    if (typeof payload.aspect_ratio === 'string') {
      const ar = payload.aspect_ratio.trim();
      if (!ALLOWED_ASPECT_RATIOS.has(ar)) {
        return { ok: false, error: 'Unsupported aspect_ratio value.' };
      }
      safeBody.aspect_ratio = ar;
    }
    if (typeof payload.model === 'string' && /^[a-z0-9_-]{2,48}$/i.test(payload.model.trim())) {
      safeBody.model = payload.model.trim();
    }
    if (typeof payload.creative_detailing === 'number' && Number.isFinite(payload.creative_detailing)) {
      safeBody.creative_detailing = Math.min(100, Math.max(0, Math.round(payload.creative_detailing)));
    }
    if (typeof payload.hdr === 'number' && Number.isFinite(payload.hdr)) {
      safeBody.hdr = Math.min(100, Math.max(0, Math.round(payload.hdr)));
    }
    // Always on: a client must not be able to turn the safety filter off.
    safeBody.filter_nsfw = true;
    if (typeof payload.engine === 'string' && /^[a-z0-9_-]{2,48}$/i.test(payload.engine.trim())) {
      safeBody.engine = payload.engine.trim();
    }
    return { ok: true, body: safeBody };
  }

  // Image-transforming endpoints require either a validated `image` (data URI / base64) or public HTTPS `image_url`
  const safeBody: Record<string, unknown> = {};
  if ('image' in payload && payload.image !== undefined) {
    if (!isValidImageDataInput(payload.image)) {
      return { ok: false, error: 'Invalid image payload.' };
    }
    safeBody.image = payload.image;
  } else if ('image_url' in payload && payload.image_url !== undefined) {
    if (!isValidImageInputUrl(payload.image_url)) {
      return { ok: false, error: 'Invalid or blocked image_url.' };
    }
    safeBody.image_url = payload.image_url.trim();
  } else {
    return { ok: false, error: 'Either image or image_url is required.' };
  }

  if (action === 'upscale' || action === 'upscale_precision') {
    const rawFactor = payload.upscale_factor ?? payload.scale_factor;
    if (rawFactor !== undefined) {
      const factor = Number(rawFactor);
      if (factor !== 2 && factor !== 4) {
        return { ok: false, error: 'upscale_factor must be 2 or 4.' };
      }
      safeBody.upscale_factor = factor;
    }
    if (typeof payload.optimized_for === 'string' && /^[a-z0-9_-]{2,48}$/i.test(payload.optimized_for.trim())) {
      safeBody.optimized_for = payload.optimized_for.trim();
    }
    if (typeof payload.creativity === 'number' && Number.isFinite(payload.creativity)) {
      safeBody.creativity = Math.min(10, Math.max(-10, Math.round(payload.creativity)));
    }
    if (typeof payload.hdr === 'number' && Number.isFinite(payload.hdr)) {
      safeBody.hdr = Math.min(10, Math.max(-10, Math.round(payload.hdr)));
    }
    if (typeof payload.resemblance === 'number' && Number.isFinite(payload.resemblance)) {
      safeBody.resemblance = Math.min(10, Math.max(-10, Math.round(payload.resemblance)));
    }
    if (typeof payload.fractality === 'number' && Number.isFinite(payload.fractality)) {
      safeBody.fractality = Math.min(10, Math.max(-10, Math.round(payload.fractality)));
    }
    return { ok: true, body: safeBody };
  }

  if (action === 'style_transfer') {
    const style = typeof payload.style === 'string' ? payload.style.trim() : '';
    const prompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
    if (!style && !prompt) {
      return { ok: false, error: 'style or prompt is required for style_transfer.' };
    }
    if (style) {
      if (style.length > 1000) {
        return { ok: false, error: 'style must be 1000 characters or fewer.' };
      }
      safeBody.style = style;
    }
    if (prompt) {
      if (prompt.length > 2000) {
        return { ok: false, error: 'prompt must be 2000 characters or fewer.' };
      }
      safeBody.prompt = prompt;
    }
    if (typeof payload.strength === 'number' && Number.isFinite(payload.strength)) {
      safeBody.strength = Math.min(100, Math.max(0, payload.strength));
    }
    return { ok: true, body: safeBody };
  }

  if (action === 'expand') {
    for (const side of ['left', 'right', 'top', 'bottom'] as const) {
      if (typeof payload[side] === 'number' && Number.isFinite(payload[side])) {
        safeBody[side] = Math.min(2048, Math.max(0, Math.round(payload[side] as number)));
      }
    }
    if (typeof payload.prompt === 'string' && payload.prompt.trim()) {
      safeBody.prompt = payload.prompt.trim().slice(0, 1000);
    }
    return { ok: true, body: safeBody };
  }

  // remove_bg
  return { ok: true, body: safeBody };
}

export default async function handler(req: Request) {
  const origin = getOrigin(req);
  const responseCors = corsHeaders(origin, 'GET, POST, OPTIONS', 'Content-Type, Authorization, X-Job-Owner-Token');

  if (req.method === 'OPTIONS') {
    return handleOptions(origin, 'GET, POST, OPTIONS', 'Content-Type, Authorization, X-Job-Owner-Token');
  }

  let authUser: { id: string; email?: string; role?: string };
  try {
    authUser = await requireAuth(req);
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
  const rateLimitKey = `freepik:${authUser.id || clientIp}`;
  if (!(await checkRateLimitAsync(rateLimitKey, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    return new Response(JSON.stringify({ error: 'Too many requests' }), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
        ...noStoreHeaders(),
      },
    });
  }

  const freepikKey = process.env.FREEPIK_API_KEY;
  if (!freepikKey) {
    return new Response(JSON.stringify({ error: 'Freepik API key not configured on server' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
      },
    });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get('action') || '';
    const BASE_URL = 'https://api.freepik.com/v1';

    if (action === 'search') {
      const query = url.searchParams.get('query') || '';
      const type = url.searchParams.get('type') || 'photos';
      const page = url.searchParams.get('page') || '1';

      const response = await fetchWithTimeout(
        `${BASE_URL}/resources?locale=en-US&term=${encodeURIComponent(query)}&page=${encodeURIComponent(page)}&limit=20&filters[content_type]=${encodeURIComponent(type)}`,
        {
          headers: {
            'x-freepik-api-key': freepikKey,
            'Accept-Language': 'en-US',
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error('Freepik Search failed');
      }

      const data = await response.json();
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ...responseCors,
          ...cacheHeaders(),
        },
      });
    }

    if (action === 'search_icons') {
      const query = url.searchParams.get('query') || '';
      const page = url.searchParams.get('page') || '1';

      const response = await fetchWithTimeout(
        `${BASE_URL}/icons?locale=en-US&term=${encodeURIComponent(query)}&page=${encodeURIComponent(page)}&limit=50`,
        {
          headers: {
            'x-freepik-api-key': freepikKey,
            'Accept-Language': 'en-US',
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error('Freepik Icon Search failed');
      }

      const data = await response.json();
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ...responseCors,
          ...cacheHeaders(),
        },
      });
    }

    if (action === 'download_resource') {
      const resourceId = url.searchParams.get('resourceId');
      const format = url.searchParams.get('format') || 'jpg';
      if (!resourceId || !/^[a-zA-Z0-9_-]{1,64}$/.test(resourceId)) {
        return new Response(JSON.stringify({ error: 'Valid resourceId is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...responseCors },
        });
      }
      if (!/^(jpg|jpeg|png|svg|eps|psd)$/i.test(format)) {
        return new Response(JSON.stringify({ error: 'Unsupported format' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...responseCors },
        });
      }

      const response = await fetchWithTimeout(
        `${BASE_URL}/resources/${encodeURIComponent(resourceId)}/download/${encodeURIComponent(format)}`,
        {
          headers: {
            'x-freepik-api-key': freepikKey,
            'Accept-Language': 'en-US',
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error('Freepik Resource Download failed');
      }

      const data = await response.json();
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ...responseCors,
          ...cacheHeaders(),
        },
      });
    }

    // Async AI task polling (supports both GET and POST; enforces job-owner verification against IDOR)
    if (action === 'poll') {
      const taskId = (url.searchParams.get('taskId') || '').trim();
      const basePath = (url.searchParams.get('basePath') || '/ai/mystic').trim();

      if (!taskId || !/^[a-zA-Z0-9_-]{4,128}$/.test(taskId)) {
        return new Response(JSON.stringify({ error: 'Valid taskId is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      if (!ALLOWED_BASE_PATHS.has(basePath)) {
        return new Response(JSON.stringify({ error: 'Invalid basePath' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      const ownerToken = req.headers.get('x-job-owner-token') || url.searchParams.get('jobOwnerToken');
      const ownership = await verifyJobOwnershipWithMeta('freepik', taskId, authUser.id, ownerToken);
      if (!ownership.owned) {
        return new Response(JSON.stringify({ error: 'You do not have permission to access this task.' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      const response = await fetchWithTimeout(`${BASE_URL}${basePath}/${encodeURIComponent(taskId)}`, {
        headers: {
          'x-freepik-api-key': freepikKey,
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) {
        return new Response(JSON.stringify({ error: `Freepik poll failed (${response.status})` }), {
          status: response.status >= 400 && response.status < 500 ? response.status : 502,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      const data = await response.json();
      const rawStatus = String(data?.data?.status || data?.status || '').toUpperCase();
      if (rawStatus === 'FAILED' || rawStatus === 'ERROR' || rawStatus === 'CANCELED') {
        const refundAmount = ownership.creditCost && ownership.creditCost > 0 ? ownership.creditCost : 1;
        const canRefund = await claimAsyncJobRefund('freepik', taskId);
        if (canRefund) {
          await refundCredits(authUser.id, refundAmount, `freepik_async_${rawStatus.toLowerCase()}`);
        }
      }
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ...responseCors,
          ...noStoreHeaders(),
        },
      });
    }

    // Paid Freepik AI POST endpoints -- all strictly validated, credit-metered, and refunded on upstream failure
    if (req.method === 'POST' && action in PAID_ACTION_ENDPOINTS) {
      const paidAction = action as PaidFreepikAction;
      let rawPayload: unknown;
      try {
        rawPayload = await req.json();
      } catch {
        return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      const validated = validateAndSanitizeFreepikPayload(paidAction, rawPayload);
      if (!validated.ok) {
        return new Response(JSON.stringify({ error: validated.error }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
        });
      }

      const creditCost = getFreepikCreditCost(paidAction);
      const creditCheck = await checkAndDeductCredits(authUser.id, creditCost);
      if (!creditCheck.allowed) {
        return new Response(
          JSON.stringify({
            error: `Insufficient AI credits (${creditCost} required). Please upgrade your plan or purchase a credit pack.`,
            remaining: creditCheck.remaining ?? 0,
          }),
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

      const endpointPath = PAID_ACTION_ENDPOINTS[paidAction];
      try {
        const response = await fetchWithTimeout(`${BASE_URL}${endpointPath}`, {
          method: 'POST',
          headers: {
            'x-freepik-api-key': freepikKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(validated.body),
        });

        if (!response.ok) {
          await refundCredits(authUser.id, creditCost, `freepik_${paidAction}_http_${response.status}`);
          const detail = await response.text().catch(() => '');
          return new Response(
            JSON.stringify({
              error: `Freepik ${paidAction} failed (${response.status})`,
              detail: detail.slice(0, 300),
            }),
            {
              status: response.status >= 400 && response.status < 500 ? response.status : 502,
              headers: { 'Content-Type': 'application/json', ...responseCors, ...noStoreHeaders() },
            }
          );
        }

        const data = await response.json();
        const taskId = typeof data?.data?.task_id === 'string' ? data.data.task_id : null;
        let ownerToken: string | null = null;
        if (taskId) {
          const registered = await registerJobOwnership('freepik', taskId, authUser.id, { creditCost });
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
        await refundCredits(authUser.id, creditCost, `freepik_${paidAction}_exception`);
        throw upstreamErr;
      }
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
      },
    });
  } catch (error: any) {
    log.error('API Route Error', error, { url: req.url });
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...responseCors,
      },
    });
  }
}
