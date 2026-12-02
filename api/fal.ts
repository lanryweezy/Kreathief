import { noStoreHeaders } from '../utils/cacheHeaders.js';
import { requireAuth } from './_auth.js';
import { checkAndDeductCredits, getEndpointCreditCost } from './_credits.js';
import { checkRateLimitAsync } from './_rateLimit.js';

export const config = {
  runtime: 'nodejs',
  maxDuration: 60,
};

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

let lastCleanup = Date.now();

function applyHeaders(res: any, headers: Record<string, string>) {
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
}

export default async function handler(req: any, res: any) {
  const origin = process.env.VITE_FRONTEND_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null);
  if (!origin) {
    return res.status(500).json({ error: 'Server misconfigured' });
  }

  const now = Date.now();
  if (now - lastCleanup > CLEANUP_INTERVAL_MS) {
    for (const [ip, state] of rateLimitMap.entries()) {
      if (now > state.resetTime) {
        rateLimitMap.delete(ip);
      }
    }
    lastCleanup = now;
  }

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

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

  const forwardedFor = req.headers?.['x-forwarded-for'];
  const clientIp = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor) || 'unknown';
  const rateLimitKey = `fal:${authUser?.id || clientIp}`;
  if (!(await checkRateLimitAsync(rateLimitKey, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    return res.status(429).json({ error: 'Too many requests' });
  }

  let payload: any = {};
  try {
    payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  const { endpoint, body, mode, queueModel, requestId } = payload;
  const apiKey = process.env.FAL_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'FAL API key not configured on server' });
  }

  // Async Queue API for long-running video generation jobs (Kling, Luma, MiniMax, Wan)
  const allowedQueueModels = [
    'fal-ai/kling-video/v3/pro',
    'fal-ai/kling-video/v2/master/text-to-video',
    'fal-ai/kling-video/v1.6/standard/text-to-video',
    'fal-ai/luma-dream-machine',
    'fal-ai/minimax/video-01',
    'fal-ai/wan-t2v',
  ];

  if (mode === 'queue_submit' || mode === 'queue_status' || mode === 'queue_result') {
    if (!queueModel || !allowedQueueModels.includes(queueModel)) {
      return res.status(403).json({ error: 'Queue model not allowed' });
    }

    if (mode === 'queue_submit') {
      const creditCheck = await checkAndDeductCredits(authUser?.id, 5);
      if (!creditCheck.allowed) {
        applyHeaders(res, {
          'Access-Control-Expose-Headers': 'X-Credits-Remaining',
          'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
          ...noStoreHeaders(),
        });
        return res.status(402).json({
          error: 'Insufficient AI credits for video generation (5 credits required).',
          remaining: creditCheck.remaining ?? 0,
        });
      }

      const safeQueueBody: Record<string, unknown> = {};
      if (body && typeof body === 'object') {
        for (const key of ['prompt', 'negative_prompt', 'aspect_ratio', 'duration', 'image_url']) {
          if (key in body) {
            safeQueueBody[key] = body[key];
          }
        }
      }

      const submitRes = await fetch(`https://queue.fal.run/${queueModel}`, {
        method: 'POST',
        headers: {
          Authorization: `Key ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(safeQueueBody),
      });

      const submitData = await submitRes.json().catch(() => ({}));
      applyHeaders(res, {
        ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
        ...noStoreHeaders(),
      });
      return res.status(submitRes.ok ? 200 : submitRes.status).json(submitData);
    }

    if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(requestId)) {
      return res.status(400).json({ error: 'Invalid requestId' });
    }

    const queueUrl =
      mode === 'queue_status'
        ? `https://queue.fal.run/${queueModel}/requests/${requestId}/status`
        : `https://queue.fal.run/${queueModel}/requests/${requestId}`;

    const pollRes = await fetch(queueUrl, {
      method: 'GET',
      headers: { Authorization: `Key ${apiKey}`, Accept: 'application/json' },
    });
    const pollData = await pollRes.json().catch(() => ({}));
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
    'https://fal.run/fal-ai/ideogram/v4',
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

  const creditCheck = await checkAndDeductCredits(authUser?.id, getEndpointCreditCost(endpoint));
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
    const safeBody: any = {};
    if (body && typeof body === 'object') {
      const allowedFields = [
        'prompt',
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
        'num_layers',
      ];

      for (const key of Object.keys(body)) {
        if (allowedFields.includes(key)) {
          safeBody[key] = body[key];
        }
      }
      if (typeof safeBody.num_images === 'number') {
        safeBody.num_images = Math.min(Math.max(1, Math.floor(safeBody.num_images)), 4);
      }
      if (typeof safeBody.num_layers === 'number') {
        safeBody.num_layers = Math.min(Math.max(1, Math.floor(safeBody.num_layers)), 8);
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 58_000);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Key ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(safeBody),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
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
    console.error('[Fal API] Route Error', error, { endpoint: payload?.endpoint });
    return res.status(500).json({ error: 'Internal server error' });
  }
}
