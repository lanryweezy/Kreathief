/**
 * falVideoService.ts
 * Unified Frontier Image-to-Video, Start/End Frame Bridging & Video-to-Video Edit Client
 *
 * Supports all 5 flagship fal.ai frontier video models (+ Veo 3 / Kling v2.1 Pro):
 * - fal-ai/kling-video/v3/pro/image-to-video  (Cinema I2V + Start/End Frame + Camera Rig + Native Audio)
 * - fal-ai/veo3/fast                          (Fast Cinema Video + Native Audio)
 * - fal-ai/veo3.1/image-to-video              (Flagship Veo 3.1 I2V + Native Audio)
 * - fal-ai/bytedance/seedance/v1/pro/image-to-video (Fast 1080p I2V + End-Frame Bridging)
 * - fal-ai/kling-video/o1/video-to-video/edit (Video-to-Video Edit / Style & Motion Restyle)
 *
 * Features:
 * - Proxied securely through `/api/fal` (mode: queue_submit / queue_status / queue_result)
 * - Structured live polling progress with queue position & elapsed time
 * - Clean AbortSignal cancellation (zero leaked timers or stale state)
 * - Typed Paid-Plan Gate (`PAID_PLAN_REQUIRED`), credit errors, and auto-refund reporting
 * - Automatic Supabase Storage persistence (`users/{id}/ai-videos/{uuid}.mp4`)
 */

import { getFalModelCreditCost, requiresPaidPlanForModel, type VideoResolutionTier } from '../config/creditCosts';
export type { VideoResolutionTier };
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';
import { log } from '../utils/log';
import { persistTemporaryMediaUrl } from './assetPersistenceService';

export type FrontierVideoModelId =
  | 'fal-ai/kling-video/v3/pro/image-to-video'
  | 'fal-ai/veo3/fast'
  | 'fal-ai/veo3.1/image-to-video'
  | 'fal-ai/bytedance/seedance/v1/pro/image-to-video'
  | 'fal-ai/happy-wan/image-to-video'
  | 'fal-ai/magi-2/image-to-video'
  | 'fal-ai/kling-video/o1/video-to-video/edit'
  | 'fal-ai/kling-video/v2.1/pro/image-to-video'
  | 'fal-ai/veo3';

export type VideoAspectRatio = '9:16' | '16:9' | '1:1' | '4:5';
export type VideoDurationOption = '5' | '8' | '10';

export interface CinemaCameraControl {
  type?: string;
  config?: {
    horizontal?: number;
    vertical?: number;
    pan?: number;
    tilt?: number;
    roll?: number;
    zoom?: number;
  };
  promptDirective?: string;
}

export interface FrontierVideoModelSpec {
  id: FrontierVideoModelId;
  label: string;
  shortLabel: string;
  badge: string;
  tagline: string;
  credits: number;
  requiresPaidPlan: boolean;
  mode: 'i2v' | 't2v_or_i2v' | 'v2v';
  supportsStartEndFrame: boolean;
  endFrameField?: 'tail_image_url' | 'end_image_url';
  supportsCameraControl: boolean;
  supportsNativeAudio: boolean;
  supportedDurations: readonly VideoDurationOption[];
  defaultDuration: VideoDurationOption;
}

export const FRONTIER_VIDEO_MODELS: readonly FrontierVideoModelSpec[] = [
  {
    id: 'fal-ai/happy-wan/image-to-video',
    label: 'Happy Wan Long-Shot I2V (Budget)',
    shortLabel: 'Happy Wan',
    badge: 'BEST VALUE',
    tagline: '$0.05/s at 480p Draft to $0.20/s 1080p Final — ideal for rapid iteration',
    credits: getFalModelCreditCost('fal-ai/happy-wan/image-to-video', '1080p'),
    requiresPaidPlan: false,
    mode: 'i2v',
    supportsStartEndFrame: true,
    endFrameField: 'end_image_url',
    supportsCameraControl: false,
    supportsNativeAudio: false,
    supportedDurations: ['5', '8', '10'],
    defaultDuration: '5',
  },
  {
    id: 'fal-ai/magi-2/image-to-video',
    label: 'Magi 2 1080p + Audio (Sand AI)',
    shortLabel: 'Magi 2 Audio',
    badge: '$0.10/S AUDIO',
    tagline: 'Flat $0.10/s 1080p cinema with synchronized native audio',
    credits: getFalModelCreditCost('fal-ai/magi-2/image-to-video', '1080p'),
    requiresPaidPlan: false,
    mode: 'i2v',
    supportsStartEndFrame: false,
    supportsCameraControl: false,
    supportsNativeAudio: true,
    supportedDurations: ['5', '8', '10'],
    defaultDuration: '5',
  },
  {
    id: 'fal-ai/kling-video/v3/pro/image-to-video',
    label: 'Kling v3 Pro Cinema I2V',
    shortLabel: 'Kling v3 Pro',
    badge: 'CINEMA',
    tagline: 'Start/End frame bridging, 6-axis camera rigs, native audio',
    credits: getFalModelCreditCost('fal-ai/kling-video/v3/pro/image-to-video'),
    requiresPaidPlan: requiresPaidPlanForModel('fal-ai/kling-video/v3/pro/image-to-video'),
    mode: 'i2v',
    supportsStartEndFrame: true,
    endFrameField: 'tail_image_url',
    supportsCameraControl: true,
    supportsNativeAudio: true,
    supportedDurations: ['5', '10'],
    defaultDuration: '5',
  },
  {
    id: 'fal-ai/bytedance/seedance/v1/pro/image-to-video',
    label: 'Seedance v1 Pro 1080p',
    shortLabel: 'Seedance Pro',
    badge: 'FAST 1080P',
    tagline: 'Crisp 1080p motion with start/end frame transitions, lowest cost',
    credits: getFalModelCreditCost('fal-ai/bytedance/seedance/v1/pro/image-to-video'),
    requiresPaidPlan: requiresPaidPlanForModel('fal-ai/bytedance/seedance/v1/pro/image-to-video'),
    mode: 'i2v',
    supportsStartEndFrame: true,
    endFrameField: 'end_image_url',
    supportsCameraControl: false,
    supportsNativeAudio: false,
    supportedDurations: ['5', '10'],
    defaultDuration: '5',
  },
  {
    id: 'fal-ai/veo3/fast',
    label: 'Google Veo 3 Fast',
    shortLabel: 'Veo 3 Fast',
    badge: 'AUDIO',
    tagline: 'Fast cinema video with synchronized native sound & dialogue',
    credits: getFalModelCreditCost('fal-ai/veo3/fast'),
    requiresPaidPlan: requiresPaidPlanForModel('fal-ai/veo3/fast'),
    mode: 't2v_or_i2v',
    supportsStartEndFrame: false,
    supportsCameraControl: false,
    supportsNativeAudio: true,
    supportedDurations: ['5', '8'],
    defaultDuration: '5',
  },
  {
    id: 'fal-ai/veo3.1/image-to-video',
    label: 'Google Veo 3.1 Cinema I2V',
    shortLabel: 'Veo 3.1 I2V',
    badge: 'FLAGSHIP',
    tagline: 'Highest photographic realism, lighting fidelity & native audio',
    credits: getFalModelCreditCost('fal-ai/veo3.1/image-to-video'),
    requiresPaidPlan: requiresPaidPlanForModel('fal-ai/veo3.1/image-to-video'),
    mode: 'i2v',
    supportsStartEndFrame: true,
    endFrameField: 'end_image_url',
    supportsCameraControl: false,
    supportsNativeAudio: true,
    supportedDurations: ['5', '8'],
    defaultDuration: '5',
  },
  {
    id: 'fal-ai/kling-video/o1/video-to-video/edit',
    label: 'Kling O1 Video-to-Video Edit',
    shortLabel: 'Kling O1 V2V',
    badge: 'V2V EDIT',
    tagline: 'Restyle, relight, or transform an existing video clip via prompt',
    credits: getFalModelCreditCost('fal-ai/kling-video/o1/video-to-video/edit'),
    requiresPaidPlan: requiresPaidPlanForModel('fal-ai/kling-video/o1/video-to-video/edit'),
    mode: 'v2v',
    supportsStartEndFrame: false,
    supportsCameraControl: false,
    supportsNativeAudio: false,
    supportedDurations: ['5', '10'],
    defaultDuration: '5',
  },
] as const;

export type VideoJobStage =
  | 'submitting'
  | 'queued'
  | 'generating'
  | 'finalizing'
  | 'persisting'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface VideoJobProgress {
  stage: VideoJobStage;
  percent: number; // 0..100
  message: string;
  requestId?: string;
  queuePosition?: number;
  elapsedMs: number;
}

export interface GenerateFrontierVideoParams {
  model: FrontierVideoModelId;
  prompt: string;
  imageUrl?: string; // Start frame for I2V
  endImageUrl?: string; // Optional End frame for Artboard 1 -> Artboard 2 bridging
  videoUrl?: string; // Source video for Kling O1 V2V Edit
  aspectRatio?: VideoAspectRatio;
  resolution?: VideoResolutionTier;
  duration?: VideoDurationOption;
  negativePrompt?: string;
  generateAudio?: boolean;
  cfgScale?: number;
  cameraControl?: CinemaCameraControl;
  signal?: AbortSignal;
  persistToSupabase?: boolean; // default true
  persistFn?: (url: string) => Promise<string>;
  onProgress?: (progress: VideoJobProgress) => void;
  pollIntervalMs?: number;
  maxPolls?: number;
}

export interface GeneratedFrontierVideoResult {
  videoUrl: string; // Permanent Supabase URL when persisted, otherwise provider URL
  rawProviderUrl: string;
  persisted: boolean;
  requestId: string;
  model: FrontierVideoModelId;
  creditsUsed: number;
  resolution: VideoResolutionTier;
  durationSec: number;
  hasNativeAudio: boolean;
}

export type FalVideoErrorCode =
  | 'PAID_PLAN_REQUIRED'
  | 'INSUFFICIENT_CREDITS'
  | 'CANCELLED'
  | 'INVALID_INPUT'
  | 'UPSTREAM_FAILED'
  | 'TIMEOUT';

export class FalVideoError extends Error {
  readonly code: FalVideoErrorCode;
  readonly status?: number;
  readonly creditsRefunded: number;
  readonly creditCost?: number;
  readonly requiredPlan?: string;

  constructor(
    message: string,
    opts: {
      code: FalVideoErrorCode;
      status?: number;
      creditsRefunded?: number;
      creditCost?: number;
      requiredPlan?: string;
    }
  ) {
    super(message);
    this.name = 'FalVideoError';
    this.code = opts.code;
    this.status = opts.status;
    this.creditsRefunded = opts.creditsRefunded ?? 0;
    this.creditCost = opts.creditCost;
    this.requiredPlan = opts.requiredPlan;
  }
}

export function getFrontierVideoModelSpec(model: FrontierVideoModelId): FrontierVideoModelSpec {
  const found = FRONTIER_VIDEO_MODELS.find((m) => m.id === model);
  if (found) {
    return found;
  }
  return {
    id: model,
    label: model,
    shortLabel: model.split('/').pop() || model,
    badge: 'VIDEO',
    tagline: 'Frontier AI video generation',
    credits: getFalModelCreditCost(model),
    requiresPaidPlan: requiresPaidPlanForModel(model),
    mode: model.includes('video-to-video') ? 'v2v' : 'i2v',
    supportsStartEndFrame: model.includes('kling') || model.includes('seedance') || model.includes('veo3.1'),
    endFrameField: model.includes('kling') ? 'tail_image_url' : 'end_image_url',
    supportsCameraControl: model.includes('kling-video/v3') || model.includes('kling-video/v2.1'),
    supportsNativeAudio: model.includes('veo3') || model.includes('kling-video/v3'),
    supportedDurations: ['5', '10'],
    defaultDuration: '5',
  };
}

/**
 * Builds the exact model-specific sanitized request payload accepted by `/api/fal`.
 */
export function buildFrontierVideoPayload(params: GenerateFrontierVideoParams): Record<string, unknown> {
  const spec = getFrontierVideoModelSpec(params.model);
  const basePrompt = params.prompt.trim();
  if (!basePrompt) {
    throw new FalVideoError('Please provide a motion prompt describing the camera or scene action.', {
      code: 'INVALID_INPUT',
    });
  }

  if (spec.mode === 'v2v' && !params.videoUrl?.trim()) {
    throw new FalVideoError('Kling O1 Video-to-Video Edit requires a source videoUrl.', {
      code: 'INVALID_INPUT',
    });
  }

  if (spec.mode === 'i2v' && !params.imageUrl?.trim()) {
    throw new FalVideoError(`${spec.shortLabel} requires a start frame imageUrl.`, {
      code: 'INVALID_INPUT',
    });
  }

  const promptDirective = params.cameraControl?.promptDirective?.trim();
  const resolvedPrompt =
    promptDirective && !basePrompt.toLowerCase().includes(promptDirective.toLowerCase())
      ? `${basePrompt}. Camera direction: ${promptDirective}`
      : basePrompt;

  const payload: Record<string, unknown> = {
    prompt: resolvedPrompt.slice(0, 2000),
    aspect_ratio: params.aspectRatio || '9:16',
    resolution: params.resolution || '1080p',
    duration: params.duration || spec.defaultDuration,
  };

  if (params.negativePrompt?.trim()) {
    payload.negative_prompt = params.negativePrompt.trim().slice(0, 800);
  }

  if (params.imageUrl?.trim()) {
    payload.image_url = params.imageUrl.trim();
  }

  if (params.endImageUrl?.trim() && spec.supportsStartEndFrame && spec.endFrameField) {
    payload[spec.endFrameField] = params.endImageUrl.trim();
  }

  if (params.videoUrl?.trim() && spec.mode === 'v2v') {
    payload.video_url = params.videoUrl.trim();
  }

  if (spec.supportsNativeAudio && typeof params.generateAudio === 'boolean') {
    payload.generate_audio = params.generateAudio;
  }

  if (typeof params.cfgScale === 'number' && Number.isFinite(params.cfgScale)) {
    payload.cfg_scale = Math.max(0, Math.min(20, Number(params.cfgScale.toFixed(2))));
  }

  if (spec.supportsCameraControl && params.cameraControl) {
    const camPayload: Record<string, unknown> = {};
    if (params.cameraControl.type) {
      camPayload.type = params.cameraControl.type;
    }
    if (params.cameraControl.config) {
      const cfg: Record<string, number> = {};
      for (const [k, v] of Object.entries(params.cameraControl.config)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          cfg[k] = Math.max(-10, Math.min(10, v));
        }
      }
      if (Object.keys(cfg).length > 0) {
        camPayload.config = cfg;
      }
    }
    if (Object.keys(camPayload).length > 0) {
      payload.camera_control = camPayload;
    }
  }

  return payload;
}

export function extractVideoUrlFromFalResponse(data: unknown): string | null {
  if (!data || typeof data !== 'object') {
    return null;
  }
  const obj = data as Record<string, unknown>;
  const videoObj = obj.video as Record<string, unknown> | undefined;
  const outputObj = obj.output as Record<string, unknown> | undefined;
  const outputVideoObj = outputObj?.video as Record<string, unknown> | undefined;
  const dataObj = obj.data as Record<string, unknown> | undefined;
  const dataVideoObj = dataObj?.video as Record<string, unknown> | undefined;

  const candidates = [
    videoObj?.url,
    obj.video_url,
    outputVideoObj?.url,
    outputObj?.video_url,
    dataVideoObj?.url,
    typeof obj.url === 'string' && /\.(mp4|webm|mov)(\?|$)/i.test(obj.url) ? obj.url : null,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      return c.trim();
    }
  }
  return null;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new FalVideoError('Video generation cancelled.', { code: 'CANCELLED' }));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new FalVideoError('Video generation cancelled.', { code: 'CANCELLED' }));
    };

    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new FalVideoError('Video generation cancelled.', { code: 'CANCELLED' });
  }
}

/**
 * Convenience helper for UI components to manage cancellable Frontier Video jobs.
 */
export function createVideoJobController(): AbortController {
  return new AbortController();
}

/**
 * Persists a temporary fal.media video URL into permanent Supabase Storage (`users/{id}/ai-videos/{uuid}.mp4`).
 * Never converts multi-megabyte MP4s into inline data URIs; falls back cleanly to original URL if unauthenticated.
 */
export async function persistVideoToSupabase(
  rawUrl: string,
  customPersistFn?: (url: string) => Promise<string>
): Promise<{ url: string; persisted: boolean }> {
  if (!rawUrl) {
    return { url: rawUrl, persisted: false };
  }
  try {
    const persistedUrl = customPersistFn
      ? await customPersistFn(rawUrl)
      : await persistTemporaryMediaUrl(rawUrl, {
          folder: 'ai-videos',
          timeoutMs: 30_000,
          allowInlineDataUrl: false,
        });
    const persisted = Boolean(persistedUrl && persistedUrl !== rawUrl);
    return { url: persistedUrl || rawUrl, persisted };
  } catch (err) {
    log.warn('[FalVideo] Video Supabase persistence fallback to provider URL', {
      error: err instanceof Error ? err.message : String(err),
    });
    return { url: rawUrl, persisted: false };
  }
}

/**
 * Submits, polls, and persists a Frontier AI Video job across Kling v3, Seedance Pro,
 * Veo 3 Fast, Veo 3.1 I2V, or Kling O1 V2V Edit.
 */
export async function generateFrontierVideo(
  params: GenerateFrontierVideoParams
): Promise<GeneratedFrontierVideoResult> {
  const startedAt = Date.now();
  const spec = getFrontierVideoModelSpec(params.model);
  const resolvedResolution: VideoResolutionTier = params.resolution || '1080p';
  const creditsUsed = getFalModelCreditCost(params.model, resolvedResolution);
  const durationSec = Number(params.duration || spec.defaultDuration) || 5;

  const emit = (
    stage: VideoJobStage,
    percent: number,
    message: string,
    extra?: { requestId?: string; queuePosition?: number }
  ) => {
    params.onProgress?.({
      stage,
      percent: Math.max(0, Math.min(100, Math.round(percent))),
      message,
      elapsedMs: Date.now() - startedAt,
      ...extra,
    });
  };

  throwIfAborted(params.signal);
  const body = buildFrontierVideoPayload(params);

  emit('submitting', 5, `Submitting ${spec.shortLabel} cinema job...`);

  let submitRes: Response;
  try {
    submitRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'queue_submit', queueModel: params.model, body }),
      signal: params.signal,
    });
  } catch (err) {
    if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      emit('cancelled', 0, 'Video generation cancelled.');
      throw new FalVideoError('Video generation cancelled.', { code: 'CANCELLED' });
    }
    throw new FalVideoError(err instanceof Error ? err.message : 'Failed to reach /api/fal.', {
      code: 'UPSTREAM_FAILED',
    });
  }

  syncCreditsFromResponseHeaders(submitRes);
  const submitData = (await submitRes.json().catch(() => ({}))) as Record<string, unknown>;

  if (!submitRes.ok) {
    const refunded = Number(submitData.creditsRefunded || 0);
    if (submitRes.status === 403 && submitData.code === 'PAID_PLAN_REQUIRED') {
      const msg =
        typeof submitData.error === 'string'
          ? submitData.error
          : 'Frontier AI Video models require an active Kreathief Pro or Team plan.';
      emit('failed', 0, msg);
      throw new FalVideoError(msg, {
        code: 'PAID_PLAN_REQUIRED',
        status: 403,
        creditCost: Number(submitData.creditCost || creditsUsed),
        requiredPlan: typeof submitData.requiredPlan === 'string' ? submitData.requiredPlan : 'pro',
      });
    }
    if (submitRes.status === 402) {
      const msg =
        typeof submitData.error === 'string'
          ? submitData.error
          : `Insufficient AI credits (${creditsUsed} cr required).`;
      emit('failed', 0, msg);
      throw new FalVideoError(msg, {
        code: 'INSUFFICIENT_CREDITS',
        status: 402,
        creditCost: creditsUsed,
      });
    }
    const errMsg =
      typeof submitData.error === 'string'
        ? submitData.error
        : typeof submitData.detail === 'string'
          ? submitData.detail
          : `Video job submission failed (${submitRes.status})`;
    const fullMsg = refunded > 0 ? `${errMsg} (${refunded} credits refunded).` : errMsg;
    emit('failed', 0, fullMsg);
    throw new FalVideoError(fullMsg, {
      code: submitRes.status === 400 ? 'INVALID_INPUT' : 'UPSTREAM_FAILED',
      status: submitRes.status,
      creditsRefunded: refunded,
    });
  }

  let rawProviderUrl = extractVideoUrlFromFalResponse(submitData);
  const requestId = typeof submitData.request_id === 'string' ? submitData.request_id : `sync_${Date.now()}`;
  const jobOwnerToken = typeof submitData.jobOwnerToken === 'string' ? submitData.jobOwnerToken : undefined;

  if (!rawProviderUrl) {
    if (!submitData.request_id || typeof submitData.request_id !== 'string') {
      throw new FalVideoError('Fal video queue did not return a request_id.', { code: 'UPSTREAM_FAILED' });
    }

    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    const pollIntervalMs = params.pollIntervalMs ?? (isTest ? 10 : 3000);
    const maxPolls = params.maxPolls ?? 90; // 90 * 3s = 4.5 minutes max for heavy Veo 3.1 / Kling v3 Pro jobs

    emit('queued', 12, `Queued on GPU cluster (${spec.shortLabel})...`, { requestId });

    for (let i = 0; i < maxPolls; i++) {
      await sleepWithAbort(pollIntervalMs, params.signal);

      let statusRes: Response;
      try {
        statusRes = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'queue_status',
            queueModel: params.model,
            requestId,
            jobOwnerToken,
          }),
          signal: params.signal,
        });
      } catch (err) {
        if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
          emit('cancelled', 0, 'Video generation cancelled.', { requestId });
          throw new FalVideoError('Video generation cancelled.', { code: 'CANCELLED' });
        }
        continue;
      }

      if (!statusRes.ok) {
        continue;
      }

      const statusData = (await statusRes.json().catch(() => ({}))) as Record<string, unknown>;
      syncCreditsFromResponseHeaders(statusRes);
      const st = String(statusData.status || 'IN_PROGRESS').toUpperCase();
      const queuePos =
        typeof statusData.queue_position === 'number' && Number.isFinite(statusData.queue_position)
          ? statusData.queue_position
          : undefined;

      if (st === 'IN_QUEUE') {
        const pct = Math.min(28, 12 + i * 2);
        const posLabel = queuePos !== undefined ? ` (position #${queuePos + 1})` : '';
        emit('queued', pct, `Waiting for GPU slot${posLabel}...`, { requestId, queuePosition: queuePos });
        continue;
      }

      if (st === 'IN_PROGRESS') {
        const pct = Math.min(86, 30 + Math.round((i / Math.max(1, Math.min(maxPolls, 32))) * 56));
        emit('generating', pct, `Synthesizing ${durationSec}s cinema frames (${spec.shortLabel})...`, { requestId });
        continue;
      }

      if (st === 'COMPLETED') {
        emit('finalizing', 90, 'Retrieving rendered cinema video...', { requestId });
        const resultRes = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'queue_result',
            queueModel: params.model,
            requestId,
            jobOwnerToken,
          }),
          signal: params.signal,
        });
        syncCreditsFromResponseHeaders(resultRes);
        const resultData = (await resultRes.json().catch(() => ({}))) as Record<string, unknown>;
        if (!resultRes.ok) {
          const refunded = Number(resultData.creditsRefunded || 0);
          const msg =
            refunded > 0
              ? `Video synthesis failed (${refunded} credits automatically refunded).`
              : `Failed to retrieve completed video (${resultRes.status}).`;
          emit('failed', 0, msg, { requestId });
          throw new FalVideoError(msg, {
            code: 'UPSTREAM_FAILED',
            status: resultRes.status,
            creditsRefunded: refunded,
          });
        }
        rawProviderUrl = extractVideoUrlFromFalResponse(resultData);
        if (!rawProviderUrl) {
          emit('failed', 0, 'Video job finished without a playable video URL.', { requestId });
          throw new FalVideoError('Video job finished without a playable video URL.', {
            code: 'UPSTREAM_FAILED',
          });
        }
        break;
      }

      if (st === 'FAILED' || st === 'CANCELLED' || st === 'ERROR') {
        const refunded = Number(statusData.creditsRefunded || 0);
        const detail = typeof statusData.error === 'string' ? statusData.error : 'GPU generation failed';
        const msg = refunded > 0 ? `${detail} (${refunded} credits automatically refunded).` : `${detail}.`;
        emit('failed', 0, msg, { requestId });
        throw new FalVideoError(msg, {
          code: 'UPSTREAM_FAILED',
          creditsRefunded: refunded,
        });
      }
    }

    if (!rawProviderUrl) {
      emit('failed', 0, 'Video generation timed out. Check your library or retry.', { requestId });
      throw new FalVideoError('Video generation timed out.', { code: 'TIMEOUT' });
    }
  }

  throwIfAborted(params.signal);

  let finalVideoUrl = rawProviderUrl;
  let persisted = false;
  if (params.persistToSupabase !== false) {
    emit('persisting', 95, 'Saving cinema clip to Kreathief Cloud...', { requestId });
    const saved = await persistVideoToSupabase(rawProviderUrl, params.persistFn);
    finalVideoUrl = saved.url;
    persisted = saved.persisted;
  }

  emit('completed', 100, 'Cinema video ready.', { requestId });

  return {
    videoUrl: finalVideoUrl,
    rawProviderUrl,
    persisted,
    requestId,
    model: params.model,
    creditsUsed,
    resolution: resolvedResolution,
    durationSec,
    hasNativeAudio: Boolean(spec.supportsNativeAudio && params.generateAudio),
  };
}
