/**
 * falAvatarService.ts
 * HeyGen-Killer Talking Avatar & Lip-Sync Service (Task 13)
 *
 * Integrates all 3 fal.ai talking-head & lip-sync models through the async `/api/fal` queue:
 *  - fal-ai/bytedance/omnihuman                (65 cr, Paid — 1 portrait photo + 1 audio -> expressive talking presenter)
 *  - fal-ai/kling-video/lipsync/audio-to-video (50 cr, Paid — video + audio -> studio lip-sync)
 *  - fal-ai/sync-lipsync/v2                    (50 cr, Paid — video + audio -> high-precision multilingual dubbing)
 *
 * Features:
 *  - Local blob: -> safe data: URI resolution for uploaded portraits/voice tracks
 *  - Live polling progress, AbortSignal cancellation, paid-plan & auto-refund typed errors
 *  - Permanent Supabase Storage persistence (`users/{id}/ai-avatars/{uuid}.mp4`)
 *  - Ready-to-place Talking Presenter PiP layer builder (`createTalkingPresenterPipLayer`)
 *    compatible with Kreathief's 3D Gold/Neon Photo Frames & MP4 compositor
 */

import { v4 as uuidv4 } from '../utils/uuid';
import type { ImageLayer } from '../types';
import { getFalModelCreditCost, requiresPaidPlanForModel } from '../config/creditCosts';
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';
import { log } from '../utils/log';
import { persistTemporaryMediaUrl } from './assetPersistenceService';
import { extractVideoUrlFromFalResponse } from './falVideoService';
import { generateVoiceoverAudio, type VoiceoverModelId } from './falAudioService';

export type AvatarLipSyncModelId =
  | 'fal-ai/bytedance/omnihuman'
  | 'fal-ai/kling-video/lipsync/audio-to-video'
  | 'fal-ai/sync-lipsync/v2';

export interface AvatarModelSpec {
  id: AvatarLipSyncModelId;
  label: string;
  shortLabel: string;
  badge: string;
  tagline: string;
  mode: 'portrait_to_video' | 'video_lipsync';
  credits: number;
  requiresPaidPlan: boolean;
}

export const AVATAR_LIPSYNC_MODELS: readonly AvatarModelSpec[] = [
  {
    id: 'fal-ai/bytedance/omnihuman',
    label: 'ByteDance OmniHuman Presenter',
    shortLabel: 'OmniHuman Avatar',
    badge: 'AVATAR',
    tagline: '1 portrait photo + audio track -> expressive talking presenter video',
    mode: 'portrait_to_video',
    credits: getFalModelCreditCost('fal-ai/bytedance/omnihuman'),
    requiresPaidPlan: requiresPaidPlanForModel('fal-ai/bytedance/omnihuman'),
  },
  {
    id: 'fal-ai/kling-video/lipsync/audio-to-video',
    label: 'Kling LipSync Studio',
    shortLabel: 'Kling LipSync',
    badge: 'LIP-SYNC',
    tagline: 'Sync any existing speaker video cleanly to a new voiceover track',
    mode: 'video_lipsync',
    credits: getFalModelCreditCost('fal-ai/kling-video/lipsync/audio-to-video'),
    requiresPaidPlan: requiresPaidPlanForModel('fal-ai/kling-video/lipsync/audio-to-video'),
  },
  {
    id: 'fal-ai/sync-lipsync/v2',
    label: 'Sync LipSync v2 Dubbing',
    shortLabel: 'Sync v2 Dub',
    badge: 'DUBBING',
    tagline: 'Ultra-accurate facial lip-sync for multilingual video dubbing & ads',
    mode: 'video_lipsync',
    credits: getFalModelCreditCost('fal-ai/sync-lipsync/v2'),
    requiresPaidPlan: requiresPaidPlanForModel('fal-ai/sync-lipsync/v2'),
  },
] as const;

export type AvatarJobStage =
  | 'preparing'
  | 'submitting'
  | 'queued'
  | 'generating'
  | 'finalizing'
  | 'persisting'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface AvatarJobProgress {
  stage: AvatarJobStage;
  percent: number;
  message: string;
  requestId?: string;
  queuePosition?: number;
  elapsedMs: number;
}

export interface GenerateAvatarParams {
  model: AvatarLipSyncModelId;
  audioUrl: string;
  imageUrl?: string; // Required for OmniHuman portrait talking presenter
  videoUrl?: string; // Required for Kling LipSync & Sync LipSync v2
  signal?: AbortSignal;
  persistToSupabase?: boolean; // default true
  persistFn?: (url: string) => Promise<string>;
  onProgress?: (progress: AvatarJobProgress) => void;
  pollIntervalMs?: number;
  maxPolls?: number;
}

export interface GeneratedAvatarResult {
  videoUrl: string;
  rawProviderUrl: string;
  persisted: boolean;
  requestId: string;
  model: AvatarLipSyncModelId;
  creditsUsed: number;
  posterUrl?: string;
  audioUrl: string;
}

export type FalAvatarErrorCode =
  | 'PAID_PLAN_REQUIRED'
  | 'INSUFFICIENT_CREDITS'
  | 'CANCELLED'
  | 'INVALID_INPUT'
  | 'UPSTREAM_FAILED'
  | 'TIMEOUT';

export class FalAvatarError extends Error {
  readonly code: FalAvatarErrorCode;
  readonly status?: number;
  readonly creditsRefunded: number;
  readonly creditCost?: number;
  readonly requiredPlan?: string;

  constructor(
    message: string,
    opts: {
      code: FalAvatarErrorCode;
      status?: number;
      creditsRefunded?: number;
      creditCost?: number;
      requiredPlan?: string;
    }
  ) {
    super(message);
    this.name = 'FalAvatarError';
    this.code = opts.code;
    this.status = opts.status;
    this.creditsRefunded = opts.creditsRefunded ?? 0;
    this.creditCost = opts.creditCost;
    this.requiredPlan = opts.requiredPlan;
  }
}

export function getAvatarModelSpec(model: AvatarLipSyncModelId): AvatarModelSpec {
  return AVATAR_LIPSYNC_MODELS.find((m) => m.id === model) || AVATAR_LIPSYNC_MODELS[0];
}

export function createAvatarJobController(): AbortController {
  return new AbortController();
}

async function resolveBlobUrlToDataUri(rawUrl: string, kind: 'image' | 'audio' | 'video'): Promise<string> {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('blob:')) {
    return trimmed;
  }
  const maxBytes = kind === 'image' ? 8 * 1024 * 1024 : kind === 'audio' ? 11 * 1024 * 1024 : 18 * 1024 * 1024;
  const fallbackMime = kind === 'image' ? 'image/png' : kind === 'audio' ? 'audio/mpeg' : 'video/mp4';

  const res = await fetch(trimmed);
  if (!res.ok) {
    throw new FalAvatarError(`Could not read local ${kind} file for avatar synthesis.`, { code: 'INVALID_INPUT' });
  }
  const blob = await res.blob();
  if (blob.size > maxBytes) {
    throw new FalAvatarError(
      `Local ${kind} file exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)}MB direct upload limit.`,
      { code: 'INVALID_INPUT' }
    );
  }
  const mime = blob.type && blob.type.startsWith(`${kind}/`) ? blob.type : fallbackMime;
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

/**
 * Validates and builds the exact model-specific sanitized payload accepted by `/api/fal`.
 */
export function buildAvatarLipSyncPayload(params: {
  model: AvatarLipSyncModelId;
  audioUrl: string;
  imageUrl?: string;
  videoUrl?: string;
}): Record<string, unknown> {
  const spec = getAvatarModelSpec(params.model);
  const audioUrl = params.audioUrl?.trim() || '';
  if (!audioUrl) {
    throw new FalAvatarError('An audio track (voiceover or uploaded speech) is required for talking avatar/lip-sync.', {
      code: 'INVALID_INPUT',
    });
  }

  if (spec.mode === 'portrait_to_video') {
    const imageUrl = params.imageUrl?.trim() || '';
    if (!imageUrl) {
      throw new FalAvatarError('OmniHuman Talking Presenter requires a portrait photo (imageUrl).', {
        code: 'INVALID_INPUT',
      });
    }
    return {
      image_url: imageUrl,
      audio_url: audioUrl,
    };
  }

  const videoUrl = params.videoUrl?.trim() || '';
  if (!videoUrl) {
    throw new FalAvatarError(`${spec.shortLabel} requires a source speaker video (videoUrl).`, {
      code: 'INVALID_INPUT',
    });
  }

  return {
    video_url: videoUrl,
    audio_url: audioUrl,
  };
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new FalAvatarError('Avatar synthesis cancelled.', { code: 'CANCELLED' }));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new FalAvatarError('Avatar synthesis cancelled.', { code: 'CANCELLED' }));
    };
    const cleanup = () => signal?.removeEventListener('abort', onAbort);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new FalAvatarError('Avatar synthesis cancelled.', { code: 'CANCELLED' });
  }
}

/**
 * Persists a generated talking avatar MP4 permanently into Supabase Storage (`ai-avatars` folder).
 */
export async function persistAvatarVideoToSupabase(
  rawUrl: string,
  customPersistFn?: (url: string) => Promise<string>
): Promise<{ url: string; persisted: boolean }> {
  if (!rawUrl) {
    return { url: rawUrl, persisted: false };
  }
  try {
    const savedUrl = customPersistFn
      ? await customPersistFn(rawUrl)
      : await persistTemporaryMediaUrl(rawUrl, {
          folder: 'ai-avatars',
          timeoutMs: 30_000,
          allowInlineDataUrl: false,
        });
    return { url: savedUrl || rawUrl, persisted: Boolean(savedUrl && savedUrl !== rawUrl) };
  } catch (err) {
    log.warn('[FalAvatar] Supabase persistence fallback to provider URL', {
      error: err instanceof Error ? err.message : String(err),
    });
    return { url: rawUrl, persisted: false };
  }
}

/**
 * Runs OmniHuman Talking Presenter, Kling LipSync, or Sync LipSync v2 via the async `/api/fal` queue.
 */
export async function generateTalkingAvatar(params: GenerateAvatarParams): Promise<GeneratedAvatarResult> {
  const startedAt = Date.now();
  const spec = getAvatarModelSpec(params.model);
  const creditsUsed = spec.credits;

  const emit = (
    stage: AvatarJobStage,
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

  // Validate required inputs before attempting any blob fetches
  buildAvatarLipSyncPayload({
    model: params.model,
    audioUrl: params.audioUrl,
    imageUrl: params.imageUrl,
    videoUrl: params.videoUrl,
  });

  emit('preparing', 4, `Preparing ${spec.mode === 'portrait_to_video' ? 'portrait & voiceover' : 'video & audio'}...`);

  const [resolvedAudioUrl, resolvedImageUrl, resolvedVideoUrl] = await Promise.all([
    resolveBlobUrlToDataUri(params.audioUrl, 'audio'),
    params.imageUrl ? resolveBlobUrlToDataUri(params.imageUrl, 'image') : Promise.resolve(undefined),
    params.videoUrl ? resolveBlobUrlToDataUri(params.videoUrl, 'video') : Promise.resolve(undefined),
  ]);

  throwIfAborted(params.signal);

  const body = buildAvatarLipSyncPayload({
    model: params.model,
    audioUrl: resolvedAudioUrl,
    imageUrl: resolvedImageUrl,
    videoUrl: resolvedVideoUrl,
  });

  emit('submitting', 8, `Submitting ${spec.shortLabel} job...`);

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
      emit('cancelled', 0, 'Avatar synthesis cancelled.');
      throw new FalAvatarError('Avatar synthesis cancelled.', { code: 'CANCELLED' });
    }
    throw new FalAvatarError(err instanceof Error ? err.message : 'Failed to reach /api/fal.', {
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
          : 'Talking Avatars & Lip-Sync require an active Kreathief Pro or Team plan.';
      emit('failed', 0, msg);
      throw new FalAvatarError(msg, {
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
      throw new FalAvatarError(msg, {
        code: 'INSUFFICIENT_CREDITS',
        status: 402,
        creditCost: creditsUsed,
      });
    }
    const baseErr =
      typeof submitData.error === 'string'
        ? submitData.error
        : typeof submitData.detail === 'string'
          ? submitData.detail
          : `Avatar job submission failed (${submitRes.status})`;
    const fullMsg = refunded > 0 ? `${baseErr} (${refunded} credits refunded).` : baseErr;
    emit('failed', 0, fullMsg);
    throw new FalAvatarError(fullMsg, {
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
      throw new FalAvatarError('Fal avatar queue did not return a request_id.', { code: 'UPSTREAM_FAILED' });
    }

    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    const pollIntervalMs = params.pollIntervalMs ?? (isTest ? 10 : 3000);
    const maxPolls = params.maxPolls ?? 100; // OmniHuman can take 2-4 min for longer speech clips

    emit('queued', 14, `Queued on GPU cluster (${spec.shortLabel})...`, { requestId });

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
          emit('cancelled', 0, 'Avatar synthesis cancelled.', { requestId });
          throw new FalAvatarError('Avatar synthesis cancelled.', { code: 'CANCELLED' });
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
        const pct = Math.min(28, 14 + i * 2);
        const posLabel = queuePos !== undefined ? ` (position #${queuePos + 1})` : '';
        emit('queued', pct, `Waiting for GPU slot${posLabel}...`, { requestId, queuePosition: queuePos });
        continue;
      }

      if (st === 'IN_PROGRESS') {
        const pct = Math.min(86, 30 + Math.round((i / Math.max(1, Math.min(maxPolls, 36))) * 56));
        emit(
          'generating',
          pct,
          spec.mode === 'portrait_to_video'
            ? 'Animating facial expressions & lip-sync...'
            : 'Aligning audio lip movements...',
          { requestId }
        );
        continue;
      }

      if (st === 'COMPLETED') {
        emit('finalizing', 90, 'Retrieving talking presenter clip...', { requestId });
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
              ? `Avatar synthesis failed (${refunded} credits automatically refunded).`
              : `Failed to retrieve talking avatar video (${resultRes.status}).`;
          emit('failed', 0, msg, { requestId });
          throw new FalAvatarError(msg, {
            code: 'UPSTREAM_FAILED',
            status: resultRes.status,
            creditsRefunded: refunded,
          });
        }
        rawProviderUrl = extractVideoUrlFromFalResponse(resultData);
        if (!rawProviderUrl) {
          emit('failed', 0, 'Avatar job finished without a playable video URL.', { requestId });
          throw new FalAvatarError('Avatar job finished without a playable video URL.', {
            code: 'UPSTREAM_FAILED',
          });
        }
        break;
      }

      if (st === 'FAILED' || st === 'CANCELLED' || st === 'ERROR') {
        const refunded = Number(statusData.creditsRefunded || 0);
        const detail = typeof statusData.error === 'string' ? statusData.error : 'Avatar synthesis failed';
        const msg = refunded > 0 ? `${detail} (${refunded} credits automatically refunded).` : `${detail}.`;
        emit('failed', 0, msg, { requestId });
        throw new FalAvatarError(msg, { code: 'UPSTREAM_FAILED', creditsRefunded: refunded });
      }
    }

    if (!rawProviderUrl) {
      emit('failed', 0, 'Avatar synthesis timed out.', { requestId });
      throw new FalAvatarError('Avatar synthesis timed out.', { code: 'TIMEOUT' });
    }
  }

  throwIfAborted(params.signal);

  let finalVideoUrl = rawProviderUrl;
  let persisted = false;
  if (params.persistToSupabase !== false) {
    emit('persisting', 95, 'Saving talking presenter video to Kreathief Cloud...', { requestId });
    const saved = await persistAvatarVideoToSupabase(rawProviderUrl, params.persistFn);
    finalVideoUrl = saved.url;
    persisted = saved.persisted;
  }

  emit('completed', 100, 'Talking presenter ready.', { requestId });

  return {
    videoUrl: finalVideoUrl,
    rawProviderUrl,
    persisted,
    requestId,
    model: params.model,
    creditsUsed,
    posterUrl: params.imageUrl,
    audioUrl: params.audioUrl,
  };
}

/**
 * 1-call combo: synthesizes an AI voiceover from a text script (MiniMax / ElevenLabs / Kokoro)
 * and feeds it directly into ByteDance OmniHuman with a single portrait photo.
 */
export async function generateScriptedTalkingAvatar(params: {
  imageUrl: string;
  script: string;
  voicePresetId?: string;
  voiceModel?: VoiceoverModelId;
  signal?: AbortSignal;
  onProgress?: (progress: AvatarJobProgress) => void;
  persistFn?: (url: string) => Promise<string>;
}): Promise<GeneratedAvatarResult & { scriptText: string; voiceLabel: string }> {
  const startedAt = Date.now();
  params.onProgress?.({
    stage: 'preparing',
    percent: 2,
    message: 'Synthesizing presenter voiceover script...',
    elapsedMs: 0,
  });

  const vo = await generateVoiceoverAudio({
    text: params.script,
    model: params.voiceModel || 'fal-ai/minimax/speech-02-turbo',
    voicePresetId: params.voicePresetId,
  });

  const avatar = await generateTalkingAvatar({
    model: 'fal-ai/bytedance/omnihuman',
    imageUrl: params.imageUrl,
    audioUrl: vo.audioUrl,
    signal: params.signal,
    persistFn: params.persistFn,
    onProgress: (p) =>
      params.onProgress?.({
        ...p,
        elapsedMs: Date.now() - startedAt,
      }),
  });

  return {
    ...avatar,
    scriptText: vo.scriptText,
    voiceLabel: vo.voiceLabel,
  };
}

/**
 * Builds a ready-to-insert Talking Presenter PiP layer (native `ImageLayer` with `videoSrc`)
 * that clips smoothly into circular badges or our 3D Gold/Neon Photo Frames and syncs to Timeline & MP4 export.
 */
export function createTalkingPresenterPipLayer(params: {
  videoUrl: string;
  posterUrl?: string;
  name?: string;
  artboardWidth: number;
  artboardHeight: number;
  shape?: 'circle' | 'rounded' | 'rect';
  placement?: 'bottom-right' | 'bottom-left' | 'center-hero';
  durationSec?: number;
  maskLayerId?: string;
}): ImageLayer {
  const w = params.artboardWidth || 1080;
  const h = params.artboardHeight || 1920;
  const placement = params.placement || 'bottom-right';
  const shape = params.shape || 'circle';

  const size = placement === 'center-hero' ? Math.round(Math.min(w, h) * 0.52) : Math.round(Math.min(w, h) * 0.34);

  const marginX = Math.round(w * 0.06);
  // Keep bottom PiP safely above TikTok/Reels bottom UI bar on 9:16 artboards
  const bottomMargin = h > w ? Math.round(h * 0.22) : Math.round(h * 0.06);

  const x =
    placement === 'center-hero'
      ? Math.round((w - size) / 2)
      : placement === 'bottom-left'
        ? marginX
        : Math.round(w - size - marginX);
  const y = placement === 'center-hero' ? Math.round((h - size) / 2) : Math.round(h - size - bottomMargin);

  return {
    id: uuidv4(),
    type: 'image',
    name: params.name || 'Talking Presenter PiP',
    src: params.posterUrl || '',
    videoSrc: params.videoUrl,
    videoLoop: false,
    videoMuted: false,
    videoVolume: 1.0,
    videoStartOffset: 0,
    videoDuration: params.durationSec || 8,
    videoPlaybackRate: 1,
    isVideoBackdrop: false,
    x,
    y,
    width: size,
    height: size,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    cornerRadius: shape === 'circle' ? Math.round(size / 2) : shape === 'rounded' ? 32 : 0,
    maskLayerId: params.maskLayerId,
    stroke: shape === 'circle' ? { color: '#F59E0B', width: 6 } : undefined,
    shadow: {
      color: 'rgba(0,0,0,0.65)',
      blur: 28,
      offsetX: 0,
      offsetY: 10,
    },
    animation: {
      type: 'zoom',
      direction: 'in',
      duration: 0.55,
      delay: 0.15,
      easing: 'spring',
      iterationCount: 1,
    },
  };
}
