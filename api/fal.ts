import { noStoreHeaders } from '../utils/cacheHeaders.js';
import { isPrivateOrBlockedHostname } from '../utils/ssrfGuard.js';
import { requireAuth } from './_auth.js';
import { corsHeaders, getOrigin } from './_cors.js';
import { checkAndDeductCredits, getFalCreditCost, refundCredits } from './_credits.js';
import { fetchWithTimeout } from './_fetch.js';
import { registerJobOwnership, verifyJobOwnership } from './_jobOwnership.js';
import { checkRateLimitAsync, getTrustedClientIp } from './_rateLimit.js';

export const config = {
  runtime: 'nodejs',
  maxDuration: 60,
};

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 25;
const MAX_POLL_REQUESTS_PER_WINDOW = 120;

const REFUNDED_ASYNC_FAL_JOBS = new Set<string>();

function isSafeMediaInput(raw: unknown): boolean {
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

function applyHeaders(res: any, headers: Record<string, string>) {
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
}

export default async function handler(req: any, res: any) {
  const origin = getOrigin(req);
  applyHeaders(
    res,
    corsHeaders(origin, 'GET, POST, OPTIONS', 'Content-Type, Authorization, X-Job-Owner-Token, X-Kreathief-Guest')
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  let authUser: { id: string; email?: string; role?: string };
  try {
    authUser = await requireAuth(req);
  } catch (error) {
    if (error instanceof Response) {
      const text = await error.text();
      res.setHeader('Content-Type', error.headers.get('Content-Type') || 'application/json');
      return res.status(error.status).send(text);
    }
    return res.status(500).json({ error: 'Internal server error' });
  }

  if (req.method !== 'POST') {
    applyHeaders(res, noStoreHeaders());
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let payload: any = {};
  try {
    payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  const { endpoint, body, mode, queueModel, requestId, jobOwnerToken } = payload;
  const isPollMode = mode === 'queue_status' || mode === 'queue_result';
  const clientIp = getTrustedClientIp(req);
  const rateLimitKey = isPollMode ? `fal_poll:${authUser?.id || clientIp}` : `fal:${authUser?.id || clientIp}`;
  const rateMax = isPollMode ? MAX_POLL_REQUESTS_PER_WINDOW : MAX_REQUESTS_PER_WINDOW;
  if (!(await checkRateLimitAsync(rateLimitKey, rateMax, RATE_LIMIT_WINDOW_MS))) {
    return res.status(429).json({ error: 'Too many requests' });
  }

  const apiKey = process.env.FAL_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'FAL API key not configured on server' });
  }

  // Async Queue API for long-running jobs: video (Kling, Luma, MiniMax, Wan) and slow image
  // decomposition (Nano Banana 3 layer split ~100-130s, SVG layering ~55s) that would exceed the
  // 58s synchronous proxy timeout below.
  const allowedQueueModels = [
    'fal-ai/kling-video/v3/pro',
    'fal-ai/kling-video/v2/master/text-to-video',
    'fal-ai/kling-video/v1.6/standard/text-to-video',
    'fal-ai/luma-dream-machine',
    'fal-ai/minimax/video-01',
    'fal-ai/wan-t2v',
    'google/nano-banana-3/layer-decomposition',
    'google/nano-banana-3/svg-layering',
    'google/nano-banana-3/upsample',
  ];

  if (mode === 'queue_submit' || mode === 'queue_status' || mode === 'queue_result') {
    if (!queueModel || !allowedQueueModels.includes(queueModel)) {
      return res.status(403).json({ error: 'Queue model not allowed' });
    }

    if (mode === 'queue_submit') {
      // Same tiered table used for refunds on failure, so charge and refund always match
      // (video = 5, NB3 layer split / SVG layering = 3).
      const queueCreditCost = getFalCreditCost(queueModel);
      const creditCheck = await checkAndDeductCredits(authUser?.id, queueCreditCost);
      if (!creditCheck.allowed) {
        applyHeaders(res, {
          'Access-Control-Expose-Headers': 'X-Credits-Remaining',
          'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
          ...noStoreHeaders(),
        });
        return res.status(402).json({
          error: `Insufficient AI credits (${queueCreditCost} credits required).`,
          remaining: creditCheck.remaining ?? 0,
        });
      }

      const safeQueueBody: Record<string, unknown> = {};
      if (body && typeof body === 'object') {
        for (const key of ['prompt', 'negative_prompt', 'aspect_ratio', 'duration', 'image_url', 'num_layers']) {
          if (key in body) {
            if (key === 'image_url' && !isSafeMediaInput(body[key])) {
              await refundCredits(authUser?.id, queueCreditCost, 'fal_invalid_media_url');
              return res.status(400).json({ error: 'Invalid or blocked image_url' });
            }
            if (key === 'num_layers') {
              const n = Number(body[key]);
              safeQueueBody[key] = Number.isFinite(n) ? Math.min(Math.max(1, Math.floor(n)), 8) : 4;
              continue;
            }
            safeQueueBody[key] = body[key];
          }
        }
      }

      try {
        const submitRes = await fetchWithTimeout(
          `https://queue.fal.run/${queueModel}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Key ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(safeQueueBody),
          },
          20_000
        );

        const submitData = await submitRes.json().catch(() => ({}));
        if (!submitRes.ok) {
          await refundCredits(authUser?.id, queueCreditCost, `fal_queue_submit_http_${submitRes.status}`);
          applyHeaders(res, noStoreHeaders());
          return res
            .status(submitRes.status >= 400 && submitRes.status < 500 ? submitRes.status : 502)
            .json(submitData);
        }

        let ownerToken: string | null = null;
        if (typeof submitData?.request_id === 'string' && submitData.request_id) {
          const registered = await registerJobOwnership('fal', submitData.request_id, authUser.id);
          ownerToken = registered.token;
        }

        applyHeaders(res, {
          'Access-Control-Expose-Headers': 'X-Credits-Remaining, X-Job-Owner-Token',
          ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
          ...(ownerToken ? { 'X-Job-Owner-Token': ownerToken } : {}),
          ...noStoreHeaders(),
        });
        return res.status(200).json(ownerToken ? { ...submitData, jobOwnerToken: ownerToken } : submitData);
      } catch (err) {
        await refundCredits(authUser?.id, queueCreditCost, 'fal_queue_submit_exception');
        console.error('[Fal API] Queue submit failed', err, { queueModel });
        applyHeaders(res, noStoreHeaders());
        return res.status(502).json({ error: 'Fal queue submission failed' });
      }
    }

    if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(requestId)) {
      return res.status(400).json({ error: 'Invalid requestId' });
    }

    const rawOwnerToken =
      (typeof jobOwnerToken === 'string' ? jobOwnerToken : null) ||
      (typeof req.headers?.['x-job-owner-token'] === 'string' ? req.headers['x-job-owner-token'] : null);
    const ownsJob = await verifyJobOwnership('fal', requestId, authUser.id, rawOwnerToken);
    if (!ownsJob) {
      applyHeaders(res, noStoreHeaders());
      return res.status(403).json({ error: 'You do not have permission to access this job.' });
    }

    const queueUrl =
      mode === 'queue_status'
        ? `https://queue.fal.run/${queueModel}/requests/${requestId}/status`
        : `https://queue.fal.run/${queueModel}/requests/${requestId}`;

    const pollRes = await fetchWithTimeout(
      queueUrl,
      {
        method: 'GET',
        headers: { Authorization: `Key ${apiKey}`, Accept: 'application/json' },
      },
      15_000
    );
    const pollData = await pollRes.json().catch(() => ({}));
    const jobStatus = String(pollData?.status || '').toUpperCase();
    if (
      (jobStatus === 'FAILED' || jobStatus === 'CANCELLED' || jobStatus === 'ERROR') &&
      !REFUNDED_ASYNC_FAL_JOBS.has(requestId)
    ) {
      if (REFUNDED_ASYNC_FAL_JOBS.size > 2000) {
        REFUNDED_ASYNC_FAL_JOBS.clear();
      }
      REFUNDED_ASYNC_FAL_JOBS.add(requestId);
      const refundAmount = getFalCreditCost(queueModel);
      await refundCredits(authUser.id, refundAmount, `fal_async_job_${jobStatus.toLowerCase()}`);
    }
    applyHeaders(res, noStoreHeaders());
    return res.status(pollRes.ok ? 200 : pollRes.status).json(pollData);
  }

  const allowedEndpoints = [
    // FLUX
    'https://fal.run/fal-ai/flux/dev',
    'https://fal.run/fal-ai/flux/dev/image-to-image',
    'https://fal.run/fal-ai/flux/schnell',
    'https://fal.run/fal-ai/flux-pro',
    'https://fal.run/fal-ai/flux-pro/v1.1',
    'https://fal.run/fal-ai/flux-pro/v1.1-ultra',
    'https://fal.run/fal-ai/flux-pro/v1/fill',
    'https://fal.run/fal-ai/flux-2-pro',
    'https://fal.run/fal-ai/flux-2-pro/edit',
    'https://fal.run/fal-ai/flux-3-image',
    'https://fal.run/fal-ai/flux-3-image/edit',
    'https://fal.run/fal-ai/flux-3-image-klein',
    // Google Nano Banana
    'https://fal.run/fal-ai/nano-banana',
    'https://fal.run/fal-ai/nano-banana/edit',
    'https://fal.run/fal-ai/nano-banana-2',
    'https://fal.run/fal-ai/nano-banana-2/edit',
    'https://fal.run/fal-ai/nano-banana-2-1',
    'https://fal.run/fal-ai/nano-banana-2-1/edit',
    'https://fal.run/fal-ai/nano-banana-pro',
    'https://fal.run/fal-ai/nano-banana-pro/edit',
    'https://fal.run/google/nano-banana-3',
    'https://fal.run/google/nano-banana-3/edit',
    'https://fal.run/google/nano-banana-3/layer-decomposition',
    'https://fal.run/google/nano-banana-3/svg-layering',
    'https://fal.run/google/nano-banana-3/upsample',
    // Seedream / Qwen / Ideogram (dead 403 seedream v5.5 & v5/flash pruned)
    'https://fal.run/fal-ai/bytedance/seedream/v5/lite/text-to-image',
    'https://fal.run/fal-ai/bytedance/seedream/v4.5/text-to-image',
    'https://fal.run/fal-ai/bytedance/seedream/v4.5/edit',
    'https://fal.run/fal-ai/qwen-image',
    'https://fal.run/fal-ai/qwen-image-edit',
    'https://fal.run/fal-ai/qwen-image-2-1',
    'https://fal.run/fal-ai/qwen-image-2-1/edit',
    'https://fal.run/fal-ai/qwen-image-layered',
    'https://fal.run/fal-ai/ideogram/v3',
    'https://fal.run/ideogram/v4',
    'https://fal.run/ideogram/v4.6',
    'https://fal.run/ideogram/v4.6/edit',
    // OpenAI & Luma
    'https://fal.run/fal-ai/gpt-image-2',
    'https://fal.run/fal-ai/gpt-image-2-5',
    'https://fal.run/fal-ai/gpt-image-2-6-sunburst',
    'https://fal.run/fal-ai/gpt-image-2-6-sunburst/edit',
    'https://fal.run/fal-ai/gpt-image-2-6-flare',
    'https://fal.run/fal-ai/luma/photon',
    // Recraft (verified active raster endpoints; dead 403 SVG endpoints pruned)
    'https://fal.run/fal-ai/recraft/vectorize',
    'https://fal.run/fal-ai/recraft/v4/pro/text-to-image',
    'https://fal.run/fal-ai/recraft/v4.1/pro/text-to-image',
    // Bria, SAM & utilities
    'https://fal.run/fal-ai/bria/background/remove',
    'https://fal.run/fal-ai/birefnet/v2',
    'https://fal.run/fal-ai/sam-3/image',
    'https://fal.run/fal-ai/evf-sam',
    'https://fal.run/fal-ai/fast-sdxl/inpainting',
    'https://fal.run/fal-ai/fast-sdxl',
    'https://fal.run/fal-ai/aura-sr',
    'https://fal.run/fal-ai/esrgan',
    'https://fal.run/fal-ai/clarity-upscaler',
    'https://fal.run/fal-ai/ccsr',
    'https://fal.run/fal-ai/creative-upscaler',
  ];

  if (!allowedEndpoints.includes(endpoint)) {
    return res.status(403).json({ error: 'Endpoint not allowed' });
  }

  // Sanitize and clamp safeBody BEFORE credit deduction so num_images is metered accurately (no 4x arbitrage).
  const safeBody: any = {};
  if (body && typeof body === 'object') {
    const allowedFields = [
      'prompt',
      'negative_prompt',
      'image_url',
      'image_urls',
      'mask_url',
      'image',
      'image_size',
      'aspect_ratio',
      'resolution',
      'num_images',
      'guidance_scale',
      'num_inference_steps',
      'strength',
      'width',
      'height',
      'seed',
      'style',
      'scale',
      'scale_factor',
      'upscale_factor',
      'apply_mask',
      'factor',
      'creativity',
      'resemblance',
      'detail',
      'output_format',
      'background',
      'num_layers',
    ];

    for (const key of Object.keys(body)) {
      if (allowedFields.includes(key)) {
        safeBody[key] = body[key];
      }
    }
    for (const urlKey of ['image_url', 'mask_url', 'image']) {
      if (safeBody[urlKey] !== undefined && !isSafeMediaInput(safeBody[urlKey])) {
        return res.status(400).json({ error: `Invalid or blocked ${urlKey}` });
      }
    }
    if (safeBody.image_urls !== undefined) {
      if (
        !Array.isArray(safeBody.image_urls) ||
        safeBody.image_urls.length > 8 ||
        !safeBody.image_urls.every((u: unknown) => isSafeMediaInput(u))
      ) {
        return res.status(400).json({ error: 'Invalid or blocked image_urls' });
      }
    }
    if (safeBody.num_images !== undefined) {
      const parsedNum = Number(safeBody.num_images);
      safeBody.num_images = Number.isFinite(parsedNum) ? Math.min(Math.max(1, Math.floor(parsedNum)), 4) : 1;
    }
    if (safeBody.num_layers !== undefined) {
      const parsedLayers = Number(safeBody.num_layers);
      safeBody.num_layers = Number.isFinite(parsedLayers) ? Math.min(Math.max(1, Math.floor(parsedLayers)), 8) : 4;
    }
  }

  const creditCost = getFalCreditCost(endpoint, safeBody.num_images);
  const creditCheck = await checkAndDeductCredits(authUser?.id, creditCost);
  if (!creditCheck.allowed) {
    applyHeaders(res, {
      'Access-Control-Expose-Headers': 'X-Credits-Remaining',
      'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
      ...noStoreHeaders(),
    });
    return res.status(402).json({
      error: 'Insufficient AI generation credits. Please upgrade your plan or purchase a credit pack.',
      remaining: creditCheck.remaining ?? 0,
    });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 58_000);
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Key ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(safeBody),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!response.ok) {
      await refundCredits(authUser?.id, creditCost, `fal_http_${response.status}`);
      const errText = await response.text().catch(() => '');
      const isClientError = response.status >= 400 && response.status < 500;
      console.warn('[Fal API] Rejected request', {
        endpoint,
        status: response.status,
        fields: Object.keys(safeBody).sort(),
        detail: errText.slice(0, 500),
      });

      applyHeaders(res, noStoreHeaders());
      return res.status(isClientError ? response.status : 502).json({
        error: `Fal.ai API ${response.status}`,
        detail: errText.slice(0, 500),
      });
    }

    const data = await response.json();
    applyHeaders(res, {
      'Access-Control-Expose-Headers': 'X-Credits-Remaining',
      ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
      ...noStoreHeaders(),
    });
    return res.status(200).json(data);
  } catch (error: any) {
    await refundCredits(authUser?.id, creditCost, 'fal_exception');
    console.error('[Fal API] Route Error', error, { endpoint: payload?.endpoint });
    return res.status(500).json({ error: 'Internal server error' });
  }
}
