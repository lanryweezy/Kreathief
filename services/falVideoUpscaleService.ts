/**
 * falVideoUpscaleService.ts
 * AI Video Upscaler Service via `fal-ai/video-upscaler` (Task 19 — 15 credits)
 *
 * Sharpens locally exported MP4/WebM animations or 720p AI video clips to crisp 1080p Full HD
 * or 4K Ultra HD through the async `/api/fal` queue with live progress, cancellation,
 * automatic credit refund handling, and transparent pre-run credit & dimension previews.
 */

import { getFalModelCreditCost } from '../config/creditCosts';
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';
import { extractVideoUrlFromFalResponse } from './falVideoService';

export type VideoUpscaleTarget = '1080p' | '4k';

export interface VideoUpscaleOption {
  id: VideoUpscaleTarget;
  label: string;
  shortLabel: string;
  scaleFactor: 2 | 4;
  credits: number;
  tagline: string;
}

export const VIDEO_UPSCALE_MODEL_ID = 'fal-ai/video-upscaler' as const;

export const VIDEO_UPSCALE_OPTIONS: readonly VideoUpscaleOption[] = [
  {
    id: '1080p',
    label: '1080p Full HD (2x)',
    shortLabel: '1080p HD',
    scaleFactor: 2,
    credits: getFalModelCreditCost(VIDEO_UPSCALE_MODEL_ID),
    tagline: 'Crisp 2x neural sharpening for IG Reels, TikTok & YouTube',
  },
  {
    id: '4k',
    label: '4K Ultra HD (4x)',
    shortLabel: '4K UHD',
    scaleFactor: 4,
    credits: getFalModelCreditCost(VIDEO_UPSCALE_MODEL_ID),
    tagline: 'Maximum 4x cinema detail for LED walls, TV & brand ads',
  },
] as const;

export function getVideoUpscaleOption(target: VideoUpscaleTarget): VideoUpscaleOption {
  return VIDEO_UPSCALE_OPTIONS.find((o) => o.id === target) || VIDEO_UPSCALE_OPTIONS[0];
}

export function getVideoUpscaleCreditCost(): number {
  return getFalModelCreditCost(VIDEO_UPSCALE_MODEL_ID);
}

/**
 * Computes clean target output dimensions for a given artboard size and upscale tier (1080p / 4K).
 */
export function computeVideoUpscaleDimensions(
  baseWidth: number,
  baseHeight: number,
  target: VideoUpscaleTarget
): { width: number; height: number; scaleFactor: 2 | 4 } {
  const safeW = Math.max(16, Math.round(baseWidth || 1080));
  const safeH = Math.max(16, Math.round(baseHeight || 1920));
  const aspect = safeW / safeH;

  if (target === '4k') {
    const longEdge = 3840;
    const width = aspect >= 1 ? longEdge : Math.round(longEdge * aspect);
    const height = aspect >= 1 ? Math.round(longEdge / aspect) : longEdge;
    return {
      width: Math.max(2, width & ~1),
      height: Math.max(2, height & ~1),
      scaleFactor: 4,
    };
  }

  const longEdge = 1920;
  const width = aspect >= 1 ? longEdge : Math.round(longEdge * aspect);
  const height = aspect >= 1 ? Math.round(longEdge / aspect) : longEdge;
  return {
    width: Math.max(2, width & ~1),
    height: Math.max(2, height & ~1),
    scaleFactor: 2,
  };
}

export type VideoUpscaleErrorCode =
  | 'INSUFFICIENT_CREDITS'
  | 'CANCELLED'
  | 'INVALID_INPUT'
  | 'PAYLOAD_TOO_LARGE'
  | 'UPSTREAM_FAILED'
  | 'TIMEOUT';

export class FalVideoUpscaleError extends Error {
  readonly code: VideoUpscaleErrorCode;
  readonly status?: number;
  readonly creditsRefunded: number;

  constructor(
    message: string,
    opts: {
      code: VideoUpscaleErrorCode;
      status?: number;
      creditsRefunded?: number;
    }
  ) {
    super(message);
    this.name = 'FalVideoUpscaleError';
    this.code = opts.code;
    this.status = opts.status;
    this.creditsRefunded = opts.creditsRefunded ?? 0;
  }
}

export interface VideoUpscaleProgress {
  stage: 'encoding' | 'submitting' | 'queued' | 'upscaling' | 'downloading' | 'completed';
  percent: number;
  message: string;
}

export interface UpscaleVideoParams {
  videoBlob?: Blob;
  videoUrl?: string;
  target: VideoUpscaleTarget;
  signal?: AbortSignal;
  onProgress?: (progress: VideoUpscaleProgress) => void;
  pollIntervalMs?: number;
  maxPolls?: number;
  fetchUpscaledBlobFn?: (url: string) => Promise<Blob>;
}

export interface UpscaledVideoResult {
  upscaledUrl: string;
  blob: Blob | null;
  target: VideoUpscaleTarget;
  scaleFactor: 2 | 4;
  creditsUsed: number;
  requestId: string;
}

export function createVideoUpscaleController(): AbortController {
  return new AbortController();
}

export function buildVideoUpscalePayload(params: {
  videoUrl: string;
  target: VideoUpscaleTarget;
}): Record<string, unknown> {
  const cleanUrl = params.videoUrl?.trim() || '';
  if (!cleanUrl) {
    throw new FalVideoUpscaleError('A rendered video clip is required for AI Video Upscaling.', {
      code: 'INVALID_INPUT',
    });
  }
  const opt = getVideoUpscaleOption(params.target);
  return {
    video_url: cleanUrl,
    scale_factor: opt.scaleFactor,
    upscale_factor: opt.scaleFactor,
  };
}

const MAX_VIDEO_UPLOAD_BYTES = 18 * 1024 * 1024; // Matches /api/fal media data-URI cap

async function videoBlobToDataUri(blob: Blob): Promise<string> {
  if (blob.size > MAX_VIDEO_UPLOAD_BYTES) {
    throw new FalVideoUpscaleError(
      'Rendered video exceeds the 18MB AI upscaler upload limit. Reduce duration or export scale to 1x before upscaling.',
      { code: 'PAYLOAD_TOO_LARGE' }
    );
  }
  const mime = blob.type && blob.type.startsWith('video/') ? blob.type.split(';')[0] : 'video/mp4';
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const base64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(buf).toString('base64');
  return `data:${mime};base64,${base64}`;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new FalVideoUpscaleError('AI video upscale cancelled.', { code: 'CANCELLED' }));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new FalVideoUpscaleError('AI video upscale cancelled.', { code: 'CANCELLED' }));
    };
    const cleanup = () => signal?.removeEventListener('abort', onAbort);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Upscales a rendered video Blob or URL to crisp 1080p or 4K via `fal-ai/video-upscaler` (15 cr).
 */
export async function upscaleExportedVideo(params: UpscaleVideoParams): Promise<UpscaledVideoResult> {
  const opt = getVideoUpscaleOption(params.target);

  if (params.signal?.aborted) {
    throw new FalVideoUpscaleError('AI video upscale cancelled.', { code: 'CANCELLED' });
  }

  let resolvedVideoUrl = params.videoUrl?.trim() || '';
  if (!resolvedVideoUrl && params.videoBlob) {
    params.onProgress?.({
      stage: 'encoding',
      percent: 8,
      message: `Uploading clip for ${opt.shortLabel} AI upscale...`,
    });
    resolvedVideoUrl = await videoBlobToDataUri(params.videoBlob);
  }

  const body = buildVideoUpscalePayload({
    videoUrl: resolvedVideoUrl,
    target: params.target,
  });

  params.onProgress?.({
    stage: 'submitting',
    percent: 16,
    message: `Submitting to AI Video Upscaler (${opt.shortLabel})...`,
  });

  let submitRes: Response;
  try {
    submitRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'queue_submit',
        queueModel: VIDEO_UPSCALE_MODEL_ID,
        body,
      }),
      signal: params.signal,
    });
  } catch (err) {
    if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw new FalVideoUpscaleError('AI video upscale cancelled.', { code: 'CANCELLED' });
    }
    throw new FalVideoUpscaleError(err instanceof Error ? err.message : 'Could not reach /api/fal.', {
      code: 'UPSTREAM_FAILED',
    });
  }

  syncCreditsFromResponseHeaders(submitRes);
  const submitData = (await submitRes.json().catch(() => ({}))) as Record<string, unknown>;

  if (!submitRes.ok) {
    const refunded = Number(submitData.creditsRefunded || 0);
    if (submitRes.status === 402) {
      const msg =
        typeof submitData.error === 'string'
          ? submitData.error
          : `Insufficient AI credits (${opt.credits} cr required for AI Video Upscale).`;
      throw new FalVideoUpscaleError(msg, { code: 'INSUFFICIENT_CREDITS', status: 402 });
    }
    const base =
      typeof submitData.error === 'string'
        ? submitData.error
        : `Video upscaler submission failed (${submitRes.status})`;
    throw new FalVideoUpscaleError(refunded > 0 ? `${base} (${refunded} credits refunded).` : base, {
      code: submitRes.status === 400 ? 'INVALID_INPUT' : 'UPSTREAM_FAILED',
      status: submitRes.status,
      creditsRefunded: refunded,
    });
  }

  let upscaledUrl = extractVideoUrlFromFalResponse(submitData);
  const requestId = typeof submitData.request_id === 'string' ? submitData.request_id : `upscale_${Date.now()}`;
  const jobOwnerToken = typeof submitData.jobOwnerToken === 'string' ? submitData.jobOwnerToken : undefined;

  if (!upscaledUrl) {
    if (!submitData.request_id || typeof submitData.request_id !== 'string') {
      throw new FalVideoUpscaleError('Video upscaler queue did not return a request_id.', {
        code: 'UPSTREAM_FAILED',
      });
    }

    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    const pollIntervalMs = params.pollIntervalMs ?? (isTest ? 10 : 2500);
    const maxPolls = params.maxPolls ?? 90;

    params.onProgress?.({
      stage: 'queued',
      percent: 24,
      message: `Queued for neural ${opt.shortLabel} upscaling...`,
    });

    for (let i = 0; i < maxPolls; i++) {
      await sleepWithAbort(pollIntervalMs, params.signal);

      const statusRes = await authFetch('/api/fal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'queue_status',
          queueModel: VIDEO_UPSCALE_MODEL_ID,
          requestId,
          jobOwnerToken,
        }),
        signal: params.signal,
      }).catch(() => null);

      if (!statusRes || !statusRes.ok) {
        continue;
      }

      const statusData = (await statusRes.json().catch(() => ({}))) as Record<string, unknown>;
      syncCreditsFromResponseHeaders(statusRes);
      const st = String(statusData.status || 'IN_PROGRESS').toUpperCase();

      if (st === 'IN_QUEUE') {
        params.onProgress?.({
          stage: 'queued',
          percent: Math.min(35, 24 + i * 2),
          message: 'Waiting for GPU video upscaler...',
        });
      } else if (st === 'IN_PROGRESS') {
        const pct = Math.min(86, 36 + Math.round((i / Math.max(1, Math.min(maxPolls, 25))) * 50));
        params.onProgress?.({
          stage: 'upscaling',
          percent: pct,
          message: `Enhancing frames to ${opt.shortLabel}...`,
        });
      } else if (st === 'COMPLETED') {
        const resultRes = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'queue_result',
            queueModel: VIDEO_UPSCALE_MODEL_ID,
            requestId,
            jobOwnerToken,
          }),
          signal: params.signal,
        });
        syncCreditsFromResponseHeaders(resultRes);
        const resultData = (await resultRes.json().catch(() => ({}))) as Record<string, unknown>;
        if (!resultRes.ok) {
          const refunded = Number(resultData.creditsRefunded || 0);
          throw new FalVideoUpscaleError(
            refunded > 0
              ? `Video upscaling failed (${refunded} credits refunded).`
              : `Failed to retrieve upscaled video (${resultRes.status}).`,
            {
              code: 'UPSTREAM_FAILED',
              status: resultRes.status,
              creditsRefunded: refunded,
            }
          );
        }
        upscaledUrl = extractVideoUrlFromFalResponse(resultData);
        if (!upscaledUrl) {
          throw new FalVideoUpscaleError('Video upscaler completed without a playable URL.', {
            code: 'UPSTREAM_FAILED',
          });
        }
        break;
      } else if (st === 'FAILED' || st === 'CANCELLED' || st === 'ERROR') {
        const refunded = Number(statusData.creditsRefunded || 0);
        const detail = typeof statusData.error === 'string' ? statusData.error : 'Video upscaling failed';
        throw new FalVideoUpscaleError(refunded > 0 ? `${detail} (${refunded} credits refunded).` : detail, {
          code: 'UPSTREAM_FAILED',
          creditsRefunded: refunded,
        });
      }
    }

    if (!upscaledUrl) {
      throw new FalVideoUpscaleError('AI video upscaling timed out.', { code: 'TIMEOUT' });
    }
  }

  params.onProgress?.({
    stage: 'downloading',
    percent: 94,
    message: `Downloading ${opt.shortLabel} master clip...`,
  });

  let blob: Blob | null = null;
  try {
    if (params.fetchUpscaledBlobFn) {
      blob = await params.fetchUpscaledBlobFn(upscaledUrl);
    } else {
      const dlRes = await fetch(upscaledUrl, { signal: params.signal });
      if (dlRes.ok) {
        blob = await dlRes.blob();
      }
    }
  } catch {
    // Allow direct URL fallback download if CORS blocks fetch
    blob = null;
  }

  params.onProgress?.({
    stage: 'completed',
    percent: 100,
    message: `${opt.shortLabel} AI upscale complete.`,
  });

  return {
    upscaledUrl,
    blob,
    target: params.target,
    scaleFactor: opt.scaleFactor,
    creditsUsed: opt.credits,
    requestId,
  };
}
