/**
 * openrouterVideoService.ts
 * Unified OpenRouter Video Generation, Video-to-Video Editing, Extension & Upscaling Client
 *
 * Uses OpenRouter's dedicated `/api/v1/videos` asynchronous API (proxied securely through
 * `/api/openrouter` with mode: `video_submit` | `video_status` | `video_content`) so users
 * can generate, bridge, edit, extend, and upscale cinema video inside Kreathief using only
 * `OPENROUTER_API_KEY` — zero fal.ai credits required.
 */

import { getOpenRouterVideoCreditCost, type VideoResolutionTier } from '../config/creditCosts';
import { supabase } from '../lib/supabase/client';
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';
import { v4 as uuidv4 } from '../utils/uuid';
import {
  persistVideoToSupabase,
  type VideoAspectRatio,
  type VideoJobProgress,
  type VideoJobStage,
} from './falVideoService';

export type OpenRouterVideoModelId =
  | 'x-ai/grok-imagine-video-1.5-lite'
  | 'alibaba/happywan'
  | 'bytedance/seedance-2.6-flash'
  | 'alibaba/wan-3.0'
  | 'google/veo-3.1-fast'
  | 'meta/muse-video-2'
  | 'black-forest-labs/flux-video-edit'
  | 'runway/aleph-2'
  | 'black-forest-labs/flux-video-upscale';

export type OpenRouterVideoTask = 'generate' | 'edit' | 'extend' | 'upscale';

export interface OpenRouterVideoModelSpec {
  id: OpenRouterVideoModelId;
  label: string;
  shortLabel: string;
  badge: string;
  tagline: string;
  supportedTasks: readonly OpenRouterVideoTask[];
  supportsFirstFrame: boolean;
  supportsLastFrame: boolean;
  supportsVideoInput: boolean;
  requiresVideoInput: boolean;
  supportsNativeAudio: boolean;
  supportedResolutions: readonly ('480p' | '720p' | '1080p')[];
  defaultResolution: '480p' | '720p' | '1080p';
  supportedDurations: readonly number[];
  defaultDuration: number;
  supportedAspectRatios: readonly string[];
}

export const OPENROUTER_VIDEO_MODELS: readonly OpenRouterVideoModelSpec[] = [
  {
    id: 'x-ai/grok-imagine-video-1.5-lite',
    label: 'Grok Imagine Video 1.5 Lite (Budget)',
    shortLabel: 'Grok 1.5 Lite',
    badge: '2c/S BUDGET',
    tagline: 'Lowest-cost OpenRouter T2V & I2V with native audio (1-15s)',
    supportedTasks: ['generate'],
    supportsFirstFrame: true,
    supportsLastFrame: false,
    supportsVideoInput: false,
    requiresVideoInput: false,
    supportsNativeAudio: true,
    supportedResolutions: ['480p', '720p', '1080p'],
    defaultResolution: '480p',
    supportedDurations: [4, 5, 6, 8, 10, 12, 15],
    defaultDuration: 5,
    supportedAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9'],
  },
  {
    id: 'alibaba/happywan',
    label: 'Happy Wan (Generate, Bridge, Edit & Extend)',
    shortLabel: 'Happy Wan',
    badge: 'ALL-ROUNDER',
    tagline: 'Start/End frame bridge, video editing, clip extension & audio (2-45s)',
    supportedTasks: ['generate', 'edit', 'extend'],
    supportsFirstFrame: true,
    supportsLastFrame: true,
    supportsVideoInput: true,
    requiresVideoInput: false,
    supportsNativeAudio: true,
    supportedResolutions: ['480p', '720p', '1080p'],
    defaultResolution: '480p',
    supportedDurations: [4, 5, 6, 8, 10, 15],
    defaultDuration: 5,
    supportedAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
  },
  {
    id: 'bytedance/seedance-2.6-flash',
    label: 'ByteDance Seedance 2.6 Flash',
    shortLabel: 'Seedance 2.6',
    badge: 'FAST HD',
    tagline: 'Crisp 720p/1080p motion with start/end frame bridging & synced audio',
    supportedTasks: ['generate'],
    supportsFirstFrame: true,
    supportsLastFrame: true,
    supportsVideoInput: true,
    requiresVideoInput: false,
    supportsNativeAudio: true,
    supportedResolutions: ['720p', '1080p'],
    defaultResolution: '720p',
    supportedDurations: [4, 5, 6, 8, 10, 12, 15],
    defaultDuration: 5,
    supportedAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
  },
  {
    id: 'alibaba/wan-3.0',
    label: 'Alibaba Wan 3.0 Cinema',
    shortLabel: 'Wan 3.0',
    badge: 'BRIDGE + AUDIO',
    tagline: 'High-consistency start/end keyframe transitions & audio up to 30s',
    supportedTasks: ['generate'],
    supportsFirstFrame: true,
    supportsLastFrame: true,
    supportsVideoInput: true,
    requiresVideoInput: false,
    supportsNativeAudio: true,
    supportedResolutions: ['480p', '720p', '1080p'],
    defaultResolution: '720p',
    supportedDurations: [4, 5, 6, 8, 10, 15],
    defaultDuration: 5,
    supportedAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
  },
  {
    id: 'google/veo-3.1-fast',
    label: 'Google Veo 3.1 Fast',
    shortLabel: 'Veo 3.1 Fast',
    badge: 'FLAGSHIP',
    tagline: 'Photorealistic lighting, first/last frame control & synchronized sound',
    supportedTasks: ['generate'],
    supportsFirstFrame: true,
    supportsLastFrame: true,
    supportsVideoInput: false,
    requiresVideoInput: false,
    supportsNativeAudio: true,
    supportedResolutions: ['720p', '1080p'],
    defaultResolution: '720p',
    supportedDurations: [4, 6, 8],
    defaultDuration: 6,
    supportedAspectRatios: ['16:9', '9:16'],
  },
  {
    id: 'meta/muse-video-2',
    label: 'Meta Muse Video 2 (Generate, Edit & Extend)',
    shortLabel: 'Muse Video 2',
    badge: 'EDIT + EXTEND',
    tagline: 'Multimodal video generation, editing & extension with audio (720p)',
    supportedTasks: ['generate', 'edit', 'extend'],
    supportsFirstFrame: false,
    supportsLastFrame: false,
    supportsVideoInput: true,
    requiresVideoInput: false,
    supportsNativeAudio: true,
    supportedResolutions: ['720p'],
    defaultResolution: '720p',
    supportedDurations: [4, 5, 6, 8, 10],
    defaultDuration: 5,
    supportedAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
  },
  {
    id: 'black-forest-labs/flux-video-edit',
    label: 'FLUX Video Edit (AI Restyle & Relight)',
    shortLabel: 'FLUX Video Edit',
    badge: '3c/S V2V EDIT',
    tagline: 'Dedicated prompt-driven video-to-video restyle, relight & object edits',
    supportedTasks: ['edit'],
    supportsFirstFrame: false,
    supportsLastFrame: false,
    supportsVideoInput: true,
    requiresVideoInput: true,
    supportsNativeAudio: false,
    supportedResolutions: [],
    defaultResolution: '720p',
    supportedDurations: [],
    defaultDuration: 5,
    supportedAspectRatios: [],
  },
  {
    id: 'runway/aleph-2',
    label: 'Runway Aleph-2 Pro Video Edit',
    shortLabel: 'Runway Aleph-2',
    badge: 'PRO V2V',
    tagline: 'In-context cinema video transformation with optional reference frames',
    supportedTasks: ['edit'],
    supportsFirstFrame: true,
    supportsLastFrame: true,
    supportsVideoInput: true,
    requiresVideoInput: true,
    supportsNativeAudio: false,
    supportedResolutions: [],
    defaultResolution: '720p',
    supportedDurations: [],
    defaultDuration: 5,
    supportedAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9'],
  },
  {
    id: 'black-forest-labs/flux-video-upscale',
    label: 'FLUX Video Upscale V2 (2x-4x HD/4K)',
    shortLabel: 'FLUX Upscale',
    badge: 'UPSCALE',
    tagline: 'Sharpens clips up to 4x resolution via OpenRouter (no fal credits)',
    supportedTasks: ['upscale'],
    supportsFirstFrame: false,
    supportsLastFrame: false,
    supportsVideoInput: true,
    requiresVideoInput: true,
    supportsNativeAudio: false,
    supportedResolutions: [],
    defaultResolution: '1080p',
    supportedDurations: [],
    defaultDuration: 5,
    supportedAspectRatios: [],
  },
] as const;

export const OPENROUTER_GENERATE_MODELS = OPENROUTER_VIDEO_MODELS.filter((m) => m.supportedTasks.includes('generate'));
export const OPENROUTER_BRIDGE_MODELS = OPENROUTER_VIDEO_MODELS.filter(
  (m) => m.supportedTasks.includes('generate') && m.supportsFirstFrame && m.supportsLastFrame
);
export const OPENROUTER_EDIT_MODELS = OPENROUTER_VIDEO_MODELS.filter(
  (m) =>
    m.supportedTasks.includes('edit') || m.supportedTasks.includes('extend') || m.supportedTasks.includes('upscale')
);

export function getOpenRouterVideoModelSpec(model: OpenRouterVideoModelId): OpenRouterVideoModelSpec {
  return OPENROUTER_VIDEO_MODELS.find((m) => m.id === model) || OPENROUTER_VIDEO_MODELS[1];
}

/**
 * Maps legacy fal.ai video model identifiers cleanly onto equivalent live OpenRouter models.
 */
export function mapFalModelToOpenRouterVideoModel(falOrOpenRouterModel: string): OpenRouterVideoModelId {
  const known = OPENROUTER_VIDEO_MODELS.find((m) => m.id === falOrOpenRouterModel);
  if (known) {
    return known.id;
  }
  const lower = String(falOrOpenRouterModel || '').toLowerCase();
  if (lower.includes('video-upscaler') || lower.includes('upscale')) {
    return 'black-forest-labs/flux-video-upscale';
  }
  if (lower.includes('video-to-video') || lower.includes('/o1/') || lower.includes('edit')) {
    return 'black-forest-labs/flux-video-edit';
  }
  if (lower.includes('veo3') || lower.includes('veo-3')) {
    return 'google/veo-3.1-fast';
  }
  if (lower.includes('seedance')) {
    return 'bytedance/seedance-2.6-flash';
  }
  if (lower.includes('magi-2') || lower.includes('muse')) {
    return 'meta/muse-video-2';
  }
  if (lower.includes('wan-3') || lower.includes('wan-t2v')) {
    return 'alibaba/wan-3.0';
  }
  return 'alibaba/happywan';
}

export type OpenRouterVideoErrorCode =
  | 'INSUFFICIENT_CREDITS'
  | 'CANCELLED'
  | 'INVALID_INPUT'
  | 'UPSTREAM_FAILED'
  | 'TIMEOUT';

export class OpenRouterVideoError extends Error {
  readonly code: OpenRouterVideoErrorCode;
  readonly status?: number;
  readonly creditsRefunded: number;

  constructor(
    message: string,
    opts: {
      code: OpenRouterVideoErrorCode;
      status?: number;
      creditsRefunded?: number;
    }
  ) {
    super(message);
    this.name = 'OpenRouterVideoError';
    this.code = opts.code;
    this.status = opts.status;
    this.creditsRefunded = opts.creditsRefunded ?? 0;
  }
}

export interface OpenRouterVideoRequestParams {
  model: OpenRouterVideoModelId;
  task?: OpenRouterVideoTask;
  prompt?: string;
  imageUrl?: string;
  endImageUrl?: string;
  videoUrl?: string;
  aspectRatio?: VideoAspectRatio | '3:4' | '4:3' | '21:9';
  resolution?: VideoResolutionTier;
  duration?: number;
  generateAudio?: boolean;
  upscaleFactor?: number;
  creativity?: 0 | 1;
  signal?: AbortSignal;
  persistToSupabase?: boolean;
  persistFn?: (url: string) => Promise<string>;
  onProgress?: (progress: VideoJobProgress) => void;
  pollIntervalMs?: number;
  maxPolls?: number;
}

export interface OpenRouterVideoResult {
  videoUrl: string;
  rawProviderUrl: string;
  persisted: boolean;
  jobId: string;
  model: OpenRouterVideoModelId;
  task: OpenRouterVideoTask;
  creditsUsed: number;
  resolution: VideoResolutionTier;
  durationSec: number;
  hasNativeAudio: boolean;
  blob?: Blob | null;
}

function normalizeAspectRatioForModel(
  aspectRatio: string | undefined,
  spec: OpenRouterVideoModelSpec
): string | undefined {
  if (spec.supportedAspectRatios.length === 0 || !aspectRatio) {
    return undefined;
  }
  const normalized = aspectRatio === '4:5' ? '3:4' : aspectRatio;
  if (spec.supportedAspectRatios.includes(normalized)) {
    return normalized;
  }
  // Veo 3.1 only supports 16:9 or 9:16
  if (normalized === '3:4' || normalized === '2:3' || normalized === '9:21') {
    return spec.supportedAspectRatios.includes('9:16') ? '9:16' : spec.supportedAspectRatios[0];
  }
  return spec.supportedAspectRatios.includes('16:9') ? '16:9' : spec.supportedAspectRatios[0];
}

function normalizeDurationForModel(duration: number | undefined, spec: OpenRouterVideoModelSpec): number | undefined {
  if (spec.supportedDurations.length === 0) {
    return undefined;
  }
  const target = Number.isFinite(duration) ? Number(duration) : spec.defaultDuration;
  if (spec.supportedDurations.includes(target)) {
    return target;
  }
  // Pick closest supported clip duration
  return spec.supportedDurations.reduce((best, curr) =>
    Math.abs(curr - target) < Math.abs(best - target) ? curr : best
  );
}

function normalizeResolutionForModel(
  resolution: VideoResolutionTier | undefined,
  spec: OpenRouterVideoModelSpec
): VideoResolutionTier | undefined {
  if (spec.supportedResolutions.length === 0) {
    return undefined;
  }
  const requested = resolution || spec.defaultResolution;
  if ((spec.supportedResolutions as readonly string[]).includes(requested)) {
    return requested;
  }
  return spec.defaultResolution;
}

/**
 * Builds an OpenRouter `/api/v1/videos`-compliant sanitized request body.
 */
export function buildOpenRouterVideoPayload(params: OpenRouterVideoRequestParams): Record<string, unknown> {
  const spec = getOpenRouterVideoModelSpec(params.model);
  const task: OpenRouterVideoTask =
    params.task && spec.supportedTasks.includes(params.task) ? params.task : spec.supportedTasks[0];
  const prompt = (params.prompt || '').trim();

  if (task !== 'upscale' && !prompt) {
    throw new OpenRouterVideoError('Please enter a prompt describing the video scene or edit.', {
      code: 'INVALID_INPUT',
    });
  }

  const videoUrl = params.videoUrl?.trim() || '';
  if ((spec.requiresVideoInput || task === 'edit' || task === 'extend' || task === 'upscale') && !videoUrl) {
    throw new OpenRouterVideoError(
      `${spec.shortLabel} requires a source video clip (upload a clip or use active canvas video).`,
      {
        code: 'INVALID_INPUT',
      }
    );
  }

  const payload: Record<string, unknown> = {
    mode: 'video_submit',
    model: spec.id,
  };

  if (task !== 'upscale') {
    payload.prompt = prompt.slice(0, 2000);
  }

  // Only pass explicit `task` to models that declare `supported_tasks` on OpenRouter
  if (
    spec.id === 'alibaba/happywan' ||
    spec.id === 'meta/muse-video-2' ||
    spec.id === 'black-forest-labs/flux-video-edit'
  ) {
    if (task === 'generate' || task === 'edit' || task === 'extend') {
      payload.task = task;
    }
  }

  const resolvedDuration = normalizeDurationForModel(params.duration, spec);
  if (resolvedDuration !== undefined) {
    payload.duration = resolvedDuration;
  }

  const resolvedAspect = normalizeAspectRatioForModel(params.aspectRatio, spec);
  if (resolvedAspect) {
    payload.aspect_ratio = resolvedAspect;
  }

  const resolvedResolution = normalizeResolutionForModel(params.resolution, spec);
  if (resolvedResolution) {
    payload.resolution = resolvedResolution;
  }

  if (spec.supportsNativeAudio && typeof params.generateAudio === 'boolean') {
    payload.generate_audio = params.generateAudio;
  }

  // Frame images (Start Frame / End Frame)
  const frameImages: Array<{
    type: 'image_url';
    image_url: { url: string };
    frame_type: 'first_frame' | 'last_frame';
  }> = [];
  if (params.imageUrl?.trim() && spec.supportsFirstFrame) {
    frameImages.push({
      type: 'image_url',
      image_url: { url: params.imageUrl.trim() },
      frame_type: 'first_frame',
    });
  }
  if (params.endImageUrl?.trim() && spec.supportsLastFrame) {
    frameImages.push({
      type: 'image_url',
      image_url: { url: params.endImageUrl.trim() },
      frame_type: 'last_frame',
    });
  }
  if (frameImages.length > 0 && !(task === 'edit' && spec.id === 'black-forest-labs/flux-video-edit')) {
    payload.frame_images = frameImages;
  }

  // Input references (source video for V2V Edit / Extend / Upscale)
  const inputReferences: Array<Record<string, unknown>> = [];
  if (videoUrl && spec.supportsVideoInput) {
    inputReferences.push({
      type: 'video_url',
      video_url: { url: videoUrl },
    });
  }
  if (inputReferences.length > 0) {
    payload.input_references = inputReferences;
  }

  if (task === 'upscale') {
    payload.upscale_factor = Math.max(1, Math.min(5, Math.round(params.upscaleFactor ?? 2)));
    payload.creativity = params.creativity === 1 ? 1 : 0;
  }

  return payload;
}

/**
 * Uploads a local user-selected video file to Supabase Storage (when signed in) to obtain
 * a fast, public HTTPS URL for OpenRouter video editing/upscaling, or encodes small clips
 * (<= 3MB) as a base64 data URI for local/guest sessions.
 */
export async function prepareSourceVideoForOpenRouter(file: File | Blob, fileName = 'source.mp4'): Promise<string> {
  const mime = file.type && file.type.startsWith('video/') ? file.type.split(';')[0] : 'video/mp4';
  const ext = mime.includes('webm') ? 'webm' : fileName.toLowerCase().endsWith('.mov') ? 'mov' : 'mp4';

  // 1. Prefer permanent public HTTPS upload to Supabase Storage so large MP4s work smoothly
  try {
    if (supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData?.session?.user?.id;
      if (userId) {
        const path = `users/${userId}/ai-videos/src_${uuidv4()}.${ext}`;
        const { error } = await supabase.storage.from('assets').upload(path, file, {
          contentType: mime,
          upsert: false,
        });
        if (!error) {
          const { data: pub } = supabase.storage.from('assets').getPublicUrl(path);
          if (pub?.publicUrl) {
            return pub.publicUrl;
          }
        }
      }
    }
  } catch {
    // Fall through to inline data URI for compact local clips
  }

  // 2. Compact base64 data URI fallback (safe under Vercel 4.5MB JSON request body limit)
  if (file.size > 3 * 1024 * 1024) {
    throw new OpenRouterVideoError(
      'Sign in to edit video files larger than 3 MB (cloud staging required), or paste a public HTTPS video URL.',
      { code: 'INVALID_INPUT' }
    );
  }
  const buf = await file.arrayBuffer();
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
    return Promise.reject(new OpenRouterVideoError('OpenRouter video job cancelled.', { code: 'CANCELLED' }));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new OpenRouterVideoError('OpenRouter video job cancelled.', { code: 'CANCELLED' }));
    };
    const cleanup = () => signal?.removeEventListener('abort', onAbort);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Executes a full OpenRouter async video job (T2V, I2V, Start/End Frame Bridge,
 * AI Video-to-Video Edit, Clip Extend, or AI Video Upscale) via `/api/openrouter`.
 */
export async function generateOrEditOpenRouterVideo(
  params: OpenRouterVideoRequestParams
): Promise<OpenRouterVideoResult> {
  const startedAt = Date.now();
  const spec = getOpenRouterVideoModelSpec(params.model);
  const task: OpenRouterVideoTask =
    params.task && spec.supportedTasks.includes(params.task) ? params.task : spec.supportedTasks[0];
  const resolvedResolution: VideoResolutionTier =
    normalizeResolutionForModel(params.resolution, spec) || spec.defaultResolution;
  const resolvedDuration = normalizeDurationForModel(params.duration, spec) || spec.defaultDuration;
  const expectedCredits = getOpenRouterVideoCreditCost(spec.id, resolvedResolution, task);

  const emit = (stage: VideoJobStage, percent: number, message: string, requestId?: string) => {
    params.onProgress?.({
      stage,
      percent: Math.max(0, Math.min(100, Math.round(percent))),
      message,
      requestId,
      elapsedMs: Date.now() - startedAt,
    });
  };

  if (params.signal?.aborted) {
    throw new OpenRouterVideoError('OpenRouter video job cancelled.', { code: 'CANCELLED' });
  }

  const submitBody = buildOpenRouterVideoPayload(params);
  const actionVerb =
    task === 'edit' ? 'Editing' : task === 'extend' ? 'Extending' : task === 'upscale' ? 'Upscaling' : 'Generating';

  emit('submitting', 6, `Submitting ${spec.shortLabel} via OpenRouter...`);

  let submitRes: Response;
  try {
    submitRes = await authFetch('/api/openrouter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submitBody),
      signal: params.signal,
    });
  } catch (err) {
    if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      emit('cancelled', 0, 'Video job cancelled.');
      throw new OpenRouterVideoError('OpenRouter video job cancelled.', { code: 'CANCELLED' });
    }
    throw new OpenRouterVideoError(err instanceof Error ? err.message : 'Could not reach /api/openrouter.', {
      code: 'UPSTREAM_FAILED',
    });
  }

  syncCreditsFromResponseHeaders(submitRes);
  const submitData = (await submitRes.json().catch(() => ({}))) as Record<string, unknown>;

  if (!submitRes.ok) {
    const refunded = Number(submitData.creditsRefunded || 0);
    const baseErr =
      typeof submitData.error === 'string'
        ? submitData.error
        : `OpenRouter video submission failed (${submitRes.status})`;
    if (submitRes.status === 402) {
      emit('failed', 0, baseErr);
      throw new OpenRouterVideoError(baseErr, { code: 'INSUFFICIENT_CREDITS', status: 402 });
    }
    const msg = refunded > 0 ? `${baseErr} (${refunded} cr refunded).` : baseErr;
    emit('failed', 0, msg);
    throw new OpenRouterVideoError(msg, {
      code: submitRes.status === 400 ? 'INVALID_INPUT' : 'UPSTREAM_FAILED',
      status: submitRes.status,
      creditsRefunded: refunded,
    });
  }

  const jobId = String(submitData.jobId || submitData.id || '').trim();
  const jobOwnerToken = typeof submitData.jobOwnerToken === 'string' ? submitData.jobOwnerToken : undefined;
  const creditsUsed = Number(submitData.creditsUsed || expectedCredits);
  if (!jobId) {
    throw new OpenRouterVideoError('OpenRouter did not return a video job ID.', { code: 'UPSTREAM_FAILED' });
  }

  emit('queued', 14, `Queued on OpenRouter (${spec.shortLabel})...`, jobId);

  const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  const pollIntervalMs = params.pollIntervalMs ?? (isTest ? 10 : 4000);
  const maxPolls = params.maxPolls ?? 90; // 90 * 4s = 6 min max

  let directPublicUrl: string | null = null;
  let requiresContentProxy = false;
  let completed = false;

  for (let i = 0; i < maxPolls; i++) {
    await sleepWithAbort(pollIntervalMs, params.signal);

    let statusRes: Response;
    try {
      statusRes = await authFetch('/api/openrouter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'video_status',
          jobId,
          jobOwnerToken,
        }),
        signal: params.signal,
      });
    } catch (err) {
      if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
        emit('cancelled', 0, 'Video job cancelled.', jobId);
        throw new OpenRouterVideoError('OpenRouter video job cancelled.', { code: 'CANCELLED' });
      }
      continue;
    }

    if (!statusRes.ok) {
      continue;
    }

    const statusData = (await statusRes.json().catch(() => ({}))) as Record<string, unknown>;
    const status = String(statusData.status || 'processing').toLowerCase();

    if (status === 'queued') {
      emit('queued', Math.min(28, 14 + i * 2), `Waiting in OpenRouter GPU queue (${spec.shortLabel})...`, jobId);
      continue;
    }

    if (status === 'processing') {
      const serverProgress =
        typeof statusData.progress === 'number' && Number.isFinite(statusData.progress)
          ? Math.max(25, Math.min(88, Math.round(statusData.progress)))
          : Math.min(86, 30 + Math.round((i / Math.max(1, Math.min(maxPolls, 30))) * 56));
      emit('generating', serverProgress, `${actionVerb} video via ${spec.shortLabel}...`, jobId);
      continue;
    }

    if (status === 'failed') {
      const refunded = Number(statusData.creditsRefunded || 0);
      const detail = typeof statusData.error === 'string' ? statusData.error : 'OpenRouter video synthesis failed';
      const msg = refunded > 0 ? `${detail} (${refunded} cr refunded).` : detail;
      emit('failed', 0, msg, jobId);
      throw new OpenRouterVideoError(msg, { code: 'UPSTREAM_FAILED', creditsRefunded: refunded });
    }

    if (status === 'completed') {
      completed = true;
      directPublicUrl = typeof statusData.videoUrl === 'string' && statusData.videoUrl ? statusData.videoUrl : null;
      requiresContentProxy = Boolean(statusData.requiresContentProxy) || !directPublicUrl;
      break;
    }
  }

  if (!completed) {
    emit('failed', 0, 'OpenRouter video generation timed out.', jobId);
    throw new OpenRouterVideoError('OpenRouter video generation timed out.', { code: 'TIMEOUT' });
  }

  let finalVideoUrl = directPublicUrl || '';
  let rawProviderUrl = directPublicUrl || '';
  let persisted = false;
  let downloadedBlob: Blob | null = null;

  if (requiresContentProxy) {
    emit('finalizing', 92, 'Retrieving rendered video from OpenRouter...', jobId);
    const contentRes = await authFetch('/api/openrouter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'video_content',
        jobId,
        jobOwnerToken,
        index: 0,
        persistToSupabase: params.persistToSupabase !== false,
      }),
      signal: params.signal,
    });

    if (!contentRes.ok) {
      const errData = (await contentRes.json().catch(() => ({}))) as Record<string, unknown>;
      const msg =
        typeof errData.error === 'string'
          ? errData.error
          : `Failed to retrieve completed video (${contentRes.status}).`;
      emit('failed', 0, msg, jobId);
      throw new OpenRouterVideoError(msg, { code: 'UPSTREAM_FAILED', status: contentRes.status });
    }

    const contentType = contentRes.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const payload = (await contentRes.json()) as Record<string, unknown>;
      finalVideoUrl = String(payload.videoUrl || payload.signedUrl || '').trim();
      rawProviderUrl = String(payload.signedUrl || payload.videoUrl || '').trim();
      persisted = Boolean(payload.persisted);
    } else {
      downloadedBlob = await contentRes.blob();
      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        finalVideoUrl = URL.createObjectURL(downloadedBlob);
        rawProviderUrl = finalVideoUrl;
      }
    }
  } else if (finalVideoUrl && params.persistToSupabase !== false) {
    emit('persisting', 95, 'Saving video to Kreathief Cloud...', jobId);
    const saved = await persistVideoToSupabase(finalVideoUrl, params.persistFn);
    finalVideoUrl = saved.url;
    persisted = saved.persisted;
  }

  if (!finalVideoUrl) {
    emit('failed', 0, 'OpenRouter completed the job without a playable video stream.', jobId);
    throw new OpenRouterVideoError('OpenRouter completed the job without a playable video stream.', {
      code: 'UPSTREAM_FAILED',
    });
  }

  emit('completed', 100, 'OpenRouter video ready.', jobId);

  return {
    videoUrl: finalVideoUrl,
    rawProviderUrl: rawProviderUrl || finalVideoUrl,
    persisted,
    jobId,
    model: spec.id,
    task,
    creditsUsed,
    resolution: resolvedResolution,
    durationSec: resolvedDuration,
    hasNativeAudio: Boolean(spec.supportsNativeAudio && params.generateAudio),
    blob: downloadedBlob,
  };
}
