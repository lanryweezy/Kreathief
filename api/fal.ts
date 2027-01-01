import { noStoreHeaders } from '../utils/cacheHeaders.js';
import { isPrivateOrBlockedHostname } from '../utils/ssrfGuard.js';
import { requireAuth } from './_auth.js';
import { corsHeaders, getOrigin } from './_cors.js';
import {
  checkAndDeductCredits,
  checkUserPaidPlan,
  getFalCreditCost,
  refundCredits,
  requiresPaidPlanForFalModel,
} from './_credits.js';

export { getFalCreditCost, requiresPaidPlanForFalModel };
import { fetchWithTimeout } from './_fetch.js';
import { claimAsyncJobRefund, registerJobOwnership, verifyJobOwnershipWithMeta } from './_jobOwnership.js';
import { moderatePromptText, screenGeneratedImageMetadata } from './_moderation.js';
import { checkRateLimitAsync, getTrustedClientIp } from './_rateLimit.js';

export const config = {
  runtime: 'nodejs',
  maxDuration: 60,
};

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 25;
const MAX_POLL_REQUESTS_PER_WINDOW = 120;

type MediaInputKind = 'image' | 'audio' | 'video';

const MAX_DATA_URI_BYTES: Record<MediaInputKind, number> = {
  image: 10 * 1024 * 1024,
  audio: 15 * 1024 * 1024,
  video: 25 * 1024 * 1024,
};

export function isSafeMediaInput(raw: unknown, kind: MediaInputKind = 'image'): boolean {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }
  const dataPrefix = `data:${kind}/`;
  if (trimmed.startsWith(dataPrefix)) {
    return trimmed.length <= MAX_DATA_URI_BYTES[kind];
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

function sanitizeCameraControl(raw: unknown): Record<string, unknown> | string | undefined {
  if (typeof raw === 'string') {
    const clean = raw.trim().slice(0, 64);
    return clean || undefined;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof obj.type === 'string' && obj.type.trim()) {
    out.type = obj.type.trim().slice(0, 64);
  }
  if (obj.config && typeof obj.config === 'object' && !Array.isArray(obj.config)) {
    const cfg = obj.config as Record<string, unknown>;
    const safeCfg: Record<string, number> = {};
    for (const axis of ['horizontal', 'vertical', 'pan', 'tilt', 'roll', 'zoom']) {
      if (cfg[axis] !== undefined) {
        const n = Number(cfg[axis]);
        if (Number.isFinite(n)) {
          safeCfg[axis] = Math.max(-10, Math.min(10, n));
        }
      }
    }
    if (Object.keys(safeCfg).length > 0) {
      out.config = safeCfg;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export const ALLOWED_FAL_QUEUE_MODELS: readonly string[] = [
  // 1. Frontier Video (I2V + Start/End Frame + V2V Edit + T2V + Native Audio)
  'fal-ai/kling-video/v3/pro',
  'fal-ai/kling-video/v3/pro/image-to-video',
  'fal-ai/kling-video/v2.1/pro/image-to-video',
  'fal-ai/kling-video/v2/master/text-to-video',
  'fal-ai/kling-video/v1.6/standard/text-to-video',
  'fal-ai/kling-video/o1/video-to-video/edit',
  'fal-ai/veo3',
  'fal-ai/veo3/fast',
  'fal-ai/veo3.1/image-to-video',
  'fal-ai/bytedance/seedance/v1/pro/image-to-video',
  'fal-ai/happy-wan/image-to-video',
  'fal-ai/happy-wan/text-to-video',
  'fal-ai/magi-2/image-to-video',
  'fal-ai/magi-2/text-to-video',
  'fal-ai/wan/v2.2-a14b/image-to-video',
  'fal-ai/luma-dream-machine',
  'fal-ai/minimax/video-01',
  'fal-ai/wan-t2v',
  // 2. Speech / AI Voiceover (TTS)
  'fal-ai/elevenlabs/tts/multilingual-v2',
  'fal-ai/elevenlabs/tts/turbo-v2.5',
  'fal-ai/minimax/speech-02-hd',
  'fal-ai/minimax/speech-02-turbo',
  'fal-ai/kokoro/american-english',
  // 3. Word-Level Auto-Captions (STT)
  'fal-ai/whisper',
  // 4. Talking Avatars & Lip-Sync
  'fal-ai/bytedance/omnihuman',
  'fal-ai/kling-video/lipsync/audio-to-video',
  'fal-ai/sync-lipsync/v2',
  // 5. Music & Video-to-SFX
  'fal-ai/stable-audio-25',
  'fal-ai/mmaudio-v2',
  // 6. Image-to-3D Mesh & Video Upscale
  'fal-ai/trellis',
  'fal-ai/hunyuan3d/v2',
  'fal-ai/video-upscaler',
  // Nano Banana 3 async image decomposition & upsampling
  'google/nano-banana-3/layer-decomposition',
  'google/nano-banana-3/svg-layering',
  'google/nano-banana-3/upsample',
];

export const ALLOWED_FAL_SYNC_ENDPOINTS: readonly string[] = [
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
  // Seedream / Qwen / Ideogram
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
  // Recraft
  'https://fal.run/fal-ai/recraft/vectorize',
  'https://fal.run/fal-ai/recraft/v4/pro/text-to-image',
  'https://fal.run/fal-ai/recraft/v4.1/pro/text-to-image',
  // Bria, SAM & image utilities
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
  // Fast Multimodal Audio, TTS, Whisper STT & SFX (low-latency synchronous support)
  'https://fal.run/fal-ai/elevenlabs/tts/multilingual-v2',
  'https://fal.run/fal-ai/elevenlabs/tts/turbo-v2.5',
  'https://fal.run/fal-ai/minimax/speech-02-hd',
  'https://fal.run/fal-ai/minimax/speech-02-turbo',
  'https://fal.run/fal-ai/kokoro/american-english',
  'https://fal.run/fal-ai/whisper',
  'https://fal.run/fal-ai/stable-audio-25',
  'https://fal.run/fal-ai/mmaudio-v2',
];

const MEDIA_FIELD_KINDS: Record<string, MediaInputKind> = {
  image_url: 'image',
  input_image_url: 'image',
  tail_image_url: 'image',
  end_image_url: 'image',
  mask_url: 'image',
  image: 'image',
  audio_url: 'audio',
  video_url: 'video',
};

const QUEUE_ALLOWED_FIELDS = new Set([
  'prompt',
  'negative_prompt',
  'aspect_ratio',
  'resolution',
  'duration',
  'seconds_total',
  'image_url',
  'input_image_url',
  'tail_image_url',
  'end_image_url',
  'audio_url',
  'video_url',
  'text',
  'voice',
  'voice_id',
  'language',
  'speed',
  'generate_audio',
  'chunk_level',
  'task',
  'diarize',
  'camera_control',
  'cfg_scale',
  'num_layers',
  'seed',
  'scale_factor',
  'upscale_factor',
  'texture_size',
  'mesh_simplify',
  'textured_mesh',
]);

const SYNC_ALLOWED_FIELDS = new Set([
  'prompt',
  'negative_prompt',
  'image_url',
  'tail_image_url',
  'end_image_url',
  'image_urls',
  'mask_url',
  'image',
  'audio_url',
  'video_url',
  'text',
  'voice',
  'voice_id',
  'language',
  'speed',
  'generate_audio',
  'chunk_level',
  'task',
  'diarize',
  'camera_control',
  'cfg_scale',
  'duration',
  'seconds_total',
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
]);

export function sanitizeFalPayload(
  body: unknown,
  allowedFieldSet: Set<string>
): { ok: true; data: Record<string, unknown> } | { ok: false; error: string } {
  const safeBody: Record<string, unknown> = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: true, data: safeBody };
  }
  const src = body as Record<string, unknown>;
  for (const key of Object.keys(src)) {
    if (!allowedFieldSet.has(key) || src[key] === undefined) {
      continue;
    }
    const val = src[key];

    if (key in MEDIA_FIELD_KINDS) {
      if (!isSafeMediaInput(val, MEDIA_FIELD_KINDS[key])) {
        return { ok: false, error: `Invalid or blocked ${key}` };
      }
      safeBody[key] = (val as string).trim();
      continue;
    }

    if (key === 'image_urls') {
      if (!Array.isArray(val) || val.length > 8 || !val.every((u) => isSafeMediaInput(u, 'image'))) {
        return { ok: false, error: 'Invalid or blocked image_urls' };
      }
      safeBody.image_urls = val.map((u) => (u as string).trim());
      continue;
    }

    if (key === 'text') {
      if (typeof val !== 'string' || !val.trim()) {
        return { ok: false, error: 'Invalid text payload' };
      }
      safeBody.text = val.trim().slice(0, 4000);
      continue;
    }

    if (key === 'voice' || key === 'voice_id') {
      if (typeof val === 'string' && val.trim()) {
        safeBody[key] = val.trim().slice(0, 120);
      }
      continue;
    }

    if (key === 'language') {
      if (typeof val === 'string' && val.trim()) {
        safeBody.language = val.trim().slice(0, 32);
      }
      continue;
    }

    if (key === 'generate_audio' || key === 'diarize' || key === 'apply_mask' || key === 'textured_mesh') {
      safeBody[key] = Boolean(val);
      continue;
    }

    if (key === 'texture_size') {
      const n = Number(val);
      if (Number.isFinite(n)) {
        safeBody.texture_size = Math.max(512, Math.min(2048, Math.round(n)));
      }
      continue;
    }

    if (key === 'mesh_simplify') {
      const n = Number(val);
      if (Number.isFinite(n)) {
        safeBody.mesh_simplify = Number(Math.max(0.8, Math.min(0.98, n)).toFixed(3));
      }
      continue;
    }

    if (key === 'chunk_level') {
      if (val === 'word' || val === 'segment') {
        safeBody.chunk_level = val;
      } else {
        return { ok: false, error: 'Invalid chunk_level (must be "word" or "segment")' };
      }
      continue;
    }

    if (key === 'task') {
      if (val === 'transcribe' || val === 'translate') {
        safeBody.task = val;
      }
      continue;
    }

    if (key === 'camera_control') {
      const sanitizedCam = sanitizeCameraControl(val);
      if (sanitizedCam !== undefined) {
        safeBody.camera_control = sanitizedCam;
      }
      continue;
    }

    if (key === 'cfg_scale') {
      const n = Number(val);
      if (Number.isFinite(n)) {
        safeBody.cfg_scale = Math.max(0, Math.min(20, n));
      }
      continue;
    }

    if (key === 'speed') {
      const n = Number(val);
      if (Number.isFinite(n)) {
        safeBody.speed = Math.max(0.5, Math.min(2.0, n));
      }
      continue;
    }

    if (key === 'seconds_total') {
      const n = Number(val);
      if (Number.isFinite(n)) {
        safeBody.seconds_total = Math.max(1, Math.min(60, Math.round(n)));
      }
      continue;
    }

    if (key === 'num_images') {
      const parsedNum = Number(val);
      safeBody.num_images = Number.isFinite(parsedNum) ? Math.min(Math.max(1, Math.floor(parsedNum)), 4) : 1;
      continue;
    }

    if (key === 'scale_factor' || key === 'upscale_factor') {
      const n = Number(val);
      if (Number.isFinite(n)) {
        safeBody[key] = Math.max(1, Math.min(4, Math.round(n)));
      }
      continue;
    }

    if (key === 'num_layers') {
      const parsedLayers = Number(val);
      safeBody.num_layers = Number.isFinite(parsedLayers) ? Math.min(Math.max(1, Math.floor(parsedLayers)), 8) : 4;
      continue;
    }

    safeBody[key] = val;
  }

  return { ok: true, data: safeBody };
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

  // Async Queue API for long-running multimodal jobs: Frontier Video (Kling, Veo 3, Seedance,
  // Luma, MiniMax, Wan), Avatars/Lip-Sync (OmniHuman, Sync), Audio/TTS/Whisper/Music/SFX,
  // Image-to-3D (Trellis, Hunyuan3D), Video Upscaling, and Nano Banana 3 layer decomposition.
  if (mode === 'queue_submit' || mode === 'queue_status' || mode === 'queue_result') {
    if (!queueModel || !ALLOWED_FAL_QUEUE_MODELS.includes(queueModel)) {
      return res.status(403).json({ error: 'Queue model not allowed' });
    }

    if (mode === 'queue_submit') {
      // Sanitize & SSRF-validate BEFORE credit deduction so blocked URLs fail fast with 400.
      const sanitizedQueue = sanitizeFalPayload(body, QUEUE_ALLOWED_FIELDS);
      if (!sanitizedQueue.ok) {
        applyHeaders(res, noStoreHeaders());
        return res.status(400).json({ error: sanitizedQueue.error });
      }
      const safeQueueBody = sanitizedQueue.data;

      // Same tiered table used for refunds on failure, so charge and refund always match.
      const requestedResolution =
        typeof safeQueueBody.resolution === 'string' && /^(480p|720p|1080p)$/i.test(safeQueueBody.resolution.trim())
          ? safeQueueBody.resolution.trim().toLowerCase()
          : undefined;
      if (requestedResolution) {
        safeQueueBody.resolution = requestedResolution;
      }
      const queueCreditCost = getFalCreditCost(queueModel, 1, requestedResolution);

      // Paid-plan gate for high-cost Frontier Video & Talking Avatar models (>= 50 cr)
      if (requiresPaidPlanForFalModel(queueModel, requestedResolution)) {
        const planCheck = await checkUserPaidPlan(authUser?.id);
        if (!planCheck.isPaid) {
          applyHeaders(res, noStoreHeaders());
          return res.status(403).json({
            error: 'Frontier AI Video & Talking Avatar models require an active Kreathief Pro or Team plan.',
            code: 'PAID_PLAN_REQUIRED',
            requiredPlan: 'pro',
            currentPlan: planCheck.plan,
            creditCost: queueCreditCost,
          });
        }
      }

      const creditCheck = await checkAndDeductCredits(authUser?.id, queueCreditCost);
      if (!creditCheck.allowed) {
        applyHeaders(res, {
          'Access-Control-Expose-Headers': 'X-Credits-Remaining',
          'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
          ...noStoreHeaders(),
        });
        return res.status(402).json({
          error: `Insufficient AI credits (${queueCreditCost} credits required).`,
          creditCost: queueCreditCost,
          remaining: creditCheck.remaining ?? 0,
        });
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
          const refundRes = await refundCredits(
            authUser?.id,
            queueCreditCost,
            `fal_queue_submit_http_${submitRes.status}`
          );
          applyHeaders(res, {
            'Access-Control-Expose-Headers': 'X-Credits-Refunded, X-Credits-Remaining',
            ...(refundRes.refunded ? { 'X-Credits-Refunded': String(queueCreditCost) } : {}),
            ...(refundRes.remaining !== null ? { 'X-Credits-Remaining': String(refundRes.remaining) } : {}),
            ...noStoreHeaders(),
          });
          return res.status(submitRes.status >= 400 && submitRes.status < 500 ? submitRes.status : 502).json({
            ...(submitData && typeof submitData === 'object' ? submitData : {}),
            creditsRefunded: refundRes.refunded ? queueCreditCost : 0,
          });
        }

        let ownerToken: string | null = null;
        if (typeof submitData?.request_id === 'string' && submitData.request_id) {
          const registered = await registerJobOwnership('fal', submitData.request_id, authUser.id, {
            creditCost: queueCreditCost,
          });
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
        const refundRes = await refundCredits(authUser?.id, queueCreditCost, 'fal_queue_submit_exception');
        console.error('[Fal API] Queue submit failed', err, { queueModel });
        applyHeaders(res, {
          'Access-Control-Expose-Headers': 'X-Credits-Refunded, X-Credits-Remaining',
          ...(refundRes.refunded ? { 'X-Credits-Refunded': String(queueCreditCost) } : {}),
          ...(refundRes.remaining !== null ? { 'X-Credits-Remaining': String(refundRes.remaining) } : {}),
          ...noStoreHeaders(),
        });
        return res.status(502).json({
          error: 'Fal queue submission failed',
          creditsRefunded: refundRes.refunded ? queueCreditCost : 0,
        });
      }
    }

    if (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(requestId)) {
      return res.status(400).json({ error: 'Invalid requestId' });
    }

    const rawOwnerToken =
      (typeof jobOwnerToken === 'string' ? jobOwnerToken : null) ||
      (typeof req.headers?.['x-job-owner-token'] === 'string' ? req.headers['x-job-owner-token'] : null);
    const ownership = await verifyJobOwnershipWithMeta('fal', requestId, authUser.id, rawOwnerToken);
    if (!ownership.owned) {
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
    const isTerminalStatusFailure = jobStatus === 'FAILED' || jobStatus === 'CANCELLED' || jobStatus === 'ERROR';
    const isTerminalResultHttpFailure =
      mode === 'queue_result' && !pollRes.ok && (pollRes.status >= 500 || pollRes.status === 422);

    let creditsRefunded = 0;
    let refundedRemaining: number | null = null;
    if (isTerminalStatusFailure || isTerminalResultHttpFailure) {
      const refundClaimed = await claimAsyncJobRefund('fal', requestId);
      if (refundClaimed) {
        const refundAmount = ownership.creditCost ?? getFalCreditCost(queueModel);
        const reason = isTerminalStatusFailure
          ? `fal_async_job_${jobStatus.toLowerCase()}`
          : `fal_async_result_http_${pollRes.status}`;
        const refundRes = await refundCredits(authUser.id, refundAmount, reason);
        if (refundRes.refunded) {
          creditsRefunded = refundAmount;
          refundedRemaining = refundRes.remaining;
        }
      }
    }
    applyHeaders(res, {
      ...(creditsRefunded > 0
        ? {
            'Access-Control-Expose-Headers': 'X-Credits-Refunded, X-Credits-Remaining',
            'X-Credits-Refunded': String(creditsRefunded),
            ...(refundedRemaining !== null ? { 'X-Credits-Remaining': String(refundedRemaining) } : {}),
          }
        : {}),
      ...noStoreHeaders(),
    });
    return res
      .status(pollRes.ok ? 200 : pollRes.status)
      .json(
        creditsRefunded > 0 && pollData && typeof pollData === 'object' ? { ...pollData, creditsRefunded } : pollData
      );
  }

  if (!ALLOWED_FAL_SYNC_ENDPOINTS.includes(endpoint)) {
    return res.status(403).json({ error: 'Endpoint not allowed' });
  }

  // Sanitize and clamp safeBody BEFORE credit deduction so num_images is metered accurately (no 4x arbitrage).
  const sanitizedSync = sanitizeFalPayload(body, SYNC_ALLOWED_FIELDS);
  if (!sanitizedSync.ok) {
    applyHeaders(res, noStoreHeaders());
    return res.status(400).json({ error: sanitizedSync.error });
  }
  const safeBody = sanitizedSync.data;

  if (typeof safeBody.prompt === 'string') {
    const promptMod = moderatePromptText(safeBody.prompt);
    if (!promptMod.allowed) {
      applyHeaders(res, noStoreHeaders());
      return res.status(400).json({
        error: promptMod.reason || 'Prompt blocked by safety policy.',
        code: 'CONTENT_MODERATION_BLOCKED',
      });
    }
  }

  const creditCost = getFalCreditCost(endpoint, safeBody.num_images);

  // Defensive paid-plan gate for any high-cost sync endpoint (>= 50 cr)
  if (requiresPaidPlanForFalModel(endpoint)) {
    const planCheck = await checkUserPaidPlan(authUser?.id);
    if (!planCheck.isPaid) {
      applyHeaders(res, noStoreHeaders());
      return res.status(403).json({
        error: 'This high-cost AI model requires an active Kreathief Pro or Team plan.',
        code: 'PAID_PLAN_REQUIRED',
        requiredPlan: 'pro',
        currentPlan: planCheck.plan,
        creditCost,
      });
    }
  }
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
    const imgMod = screenGeneratedImageMetadata(data);
    if (!imgMod.allowed) {
      await refundCredits(authUser?.id, creditCost, 'fal_nsfw_output_blocked');
      applyHeaders(res, noStoreHeaders());
      return res.status(422).json({
        error: imgMod.reason || 'Generated media blocked by safety filter.',
        code: 'GENERATED_IMAGE_BLOCKED',
      });
    }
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
