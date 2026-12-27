/**
 * falMusicSfxService.ts
 * AI Music (`fal-ai/stable-audio-25`, 5 cr) & Video-to-SFX (`fal-ai/mmaudio-v2`, 5 cr)
 * Service for Kreathief Motion Timeline & Deterministic MP4 Mixing (Task 17).
 *
 * - Generates duration-matched royalty-free beats (Afrobeats, Gospel Pad, Club Bass, Cinematic)
 * - Runs MMAudio v2 against either an active canvas video OR a fast preview render of the
 *   animated 2D artboard to produce synchronized whooshes, risers, bass hits, and studio foley
 * - Decodes waveform peaks + beat transients and persists audio permanently to Supabase Storage
 */

import type { Artboard, ArtboardAudioTrack } from '../types';
import { getFalModelCreditCost } from '../config/creditCosts';
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';
import { log } from '../utils/log';
import { motionAudioEngine } from '../utils/motion/motionAudioEngine';
import { isVideoImageLayer } from '../utils/motion/videoBackdropSync';
import { persistTemporaryMediaUrl } from './assetPersistenceService';

export type AiMusicPresetId = 'afrobeats' | 'gospel-pad' | 'club-bass' | 'cinematic';
export type VideoSfxPresetId = 'whooshes-hits' | 'church-glory' | 'club-hype' | 'luxury-foley';

export interface AiMusicPreset {
  id: AiMusicPresetId;
  label: string;
  shortLabel: string;
  bpm: number;
  prompt: string;
  tagline: string;
}

export interface VideoSfxPreset {
  id: VideoSfxPresetId;
  label: string;
  shortLabel: string;
  prompt: string;
  tagline: string;
}

export const AI_MUSIC_PRESETS: readonly AiMusicPreset[] = [
  {
    id: 'afrobeats',
    label: 'Afrobeats Groove',
    shortLabel: 'Afrobeats',
    bpm: 108,
    prompt:
      'Modern Lagos Afrobeats instrumental beat, warm log drum groove, lush electric guitar plucks, crisp shaker percussion, upbeat summer bounce, clean studio mix, no vocals',
    tagline: '108 BPM log drums, warm guitar plucks & shaker bounce',
  },
  {
    id: 'gospel-pad',
    label: 'Gospel Worship Pad',
    shortLabel: 'Gospel Pad',
    bpm: 76,
    prompt:
      'Uplifting warm cathedral gospel worship synth pad, soft grand piano chords, gentle shimmering strings swell, reverent inspiring atmosphere, clean instrumental mix, no vocals',
    tagline: '76 BPM warm cathedral synth pad & gentle grand piano',
  },
  {
    id: 'club-bass',
    label: 'Club Bass Drop',
    shortLabel: 'Club Bass',
    bpm: 126,
    prompt:
      'High-energy Detty December Afro-house club instrumental, punchy 808 sub bass, crisp hi-hat groove, driving festival synth stabs, nightclub energy, clean mix, no vocals',
    tagline: '126 BPM Afro-house sub-bass & festival synth energy',
  },
  {
    id: 'cinematic',
    label: 'Cinematic Commercial',
    shortLabel: 'Cinematic',
    bpm: 96,
    prompt:
      'Modern luxury commercial cinematic score, deep pulsing cello strings, subtle atmospheric brass swell, sleek percussion tension, premium brand film music, instrumental no vocals',
    tagline: '96 BPM deep strings, subtle swells & luxury film tension',
  },
] as const;

export const VIDEO_SFX_PRESETS: readonly VideoSfxPreset[] = [
  {
    id: 'whooshes-hits',
    label: 'Motion Whooshes & Hits',
    shortLabel: 'Whooshes & Hits',
    prompt:
      'Crisp modern motion graphic whooshes, sleek UI pop accents, subtle cinematic sub-bass transition impacts, clean studio foley synced to visual motion',
    tagline: 'Clean transition whooshes, kinetic pops & bass hits',
  },
  {
    id: 'church-glory',
    label: 'Heavenly Shimmer & Swell',
    shortLabel: 'Heavenly FX',
    prompt:
      'Ethereal golden chime shimmer, soft reverent wind swell, warm harp sparkle accents synced to radiant light motion',
    tagline: 'Golden shimmer chimes & soft atmospheric swells',
  },
  {
    id: 'club-hype',
    label: 'Laser Sweep & Bass Drops',
    shortLabel: 'Club FX',
    prompt:
      'Nightlife laser sweep zaps, crisp snare riser, punchy club sub-bass drop impacts synced to fast kinetic cuts',
    tagline: 'Laser sweeps, risers & punchy club bass drops',
  },
  {
    id: 'luxury-foley',
    label: 'Luxury Brand Foley',
    shortLabel: 'Luxury Foley',
    prompt:
      'Minimalist metallic shimmer clicks, silky glass resonance, refined air whooshes and subtle low-end thumps for high-end product reveal',
    tagline: 'Sleek glass resonance & minimalist air whooshes',
  },
] as const;

export function getAiMusicPreset(id: AiMusicPresetId | string): AiMusicPreset {
  return AI_MUSIC_PRESETS.find((p) => p.id === id) || AI_MUSIC_PRESETS[0];
}

export function getVideoSfxPreset(id: VideoSfxPresetId | string): VideoSfxPreset {
  return VIDEO_SFX_PRESETS.find((p) => p.id === id) || VIDEO_SFX_PRESETS[0];
}

/**
 * Extracts a playable audio/media URL from fal.ai Stable Audio 2.5 or MMAudio v2 payloads.
 */
export function extractAudioOrMediaUrlFromFalResponse(data: unknown): string | null {
  if (!data || typeof data !== 'object') {
    return null;
  }
  const obj = data as Record<string, unknown>;
  const candidates: unknown[] = [
    (obj.audio_file as Record<string, unknown> | undefined)?.url,
    (obj.audio as Record<string, unknown> | undefined)?.url,
    (obj.video as Record<string, unknown> | undefined)?.url,
    obj.audio_url,
    obj.url,
    ((obj.data as Record<string, unknown> | undefined)?.audio_file as Record<string, unknown> | undefined)?.url,
    ((obj.data as Record<string, unknown> | undefined)?.audio as Record<string, unknown> | undefined)?.url,
    ((obj.data as Record<string, unknown> | undefined)?.video as Record<string, unknown> | undefined)?.url,
    ((obj.output as Record<string, unknown> | undefined)?.audio as Record<string, unknown> | undefined)?.url,
    ((obj.output as Record<string, unknown> | undefined)?.video as Record<string, unknown> | undefined)?.url,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) {
      return c.trim();
    }
  }
  return null;
}

async function blobToDataUri(blob: Blob, fallbackMime: string): Promise<string> {
  const mime = blob.type && blob.type.includes('/') ? blob.type.split(';')[0] : fallbackMime;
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

async function resolveVideoUrlForMmaudio(rawUrl: string): Promise<string> {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('blob:')) {
    return trimmed;
  }
  const res = await fetch(trimmed);
  if (!res.ok) {
    throw new Error('Could not read local video clip for Video-to-SFX.');
  }
  const blob = await res.blob();
  if (blob.size > 18 * 1024 * 1024) {
    throw new Error('Local video exceeds the 18MB limit for MMAudio v2 SFX generation.');
  }
  return blobToDataUri(blob, 'video/mp4');
}

async function runFalAudioOrSfxModel(params: {
  model: 'fal-ai/stable-audio-25' | 'fal-ai/mmaudio-v2';
  body: Record<string, unknown>;
  signal?: AbortSignal;
  onStatus?: (msg: string) => void;
}): Promise<string> {
  const { model, body, signal, onStatus } = params;

  // 1. Try fast sync endpoint first
  try {
    const syncRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: `https://fal.run/${model}`, body }),
      signal,
    });
    syncCreditsFromResponseHeaders(syncRes);

    if (syncRes.ok) {
      const syncData = (await syncRes.json().catch(() => null)) as unknown;
      const syncUrl = extractAudioOrMediaUrlFromFalResponse(syncData);
      if (syncUrl) {
        return syncUrl;
      }
    } else if (syncRes.status === 400 || syncRes.status === 401 || syncRes.status === 402 || syncRes.status === 403) {
      const errData = (await syncRes.json().catch(() => ({}))) as Record<string, unknown>;
      const msg =
        typeof errData.error === 'string'
          ? errData.error
          : syncRes.status === 402
            ? `Insufficient AI credits (${getFalModelCreditCost(model)} cr required).`
            : `Audio request rejected (${syncRes.status}).`;
      throw new Error(msg);
    }
  } catch (err) {
    if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw new Error('Audio generation cancelled.');
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (/Insufficient|Authentication|rejected|18MB|400|401|402|403/i.test(msg)) {
      throw err;
    }
    log.warn(`[FalMusicSfx] Sync ${model} fallback to async queue`, { error: msg });
  }

  // 2. Async queue submit + poll
  onStatus?.(`Queueing ${model === 'fal-ai/stable-audio-25' ? 'Stable Audio 2.5' : 'MMAudio v2'}...`);
  const submitRes = await authFetch('/api/fal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'queue_submit', queueModel: model, body }),
    signal,
  });
  syncCreditsFromResponseHeaders(submitRes);

  const submitData = (await submitRes.json().catch(() => ({}))) as Record<string, unknown>;
  if (!submitRes.ok) {
    const refunded = Number(submitData.creditsRefunded || 0);
    const base =
      typeof submitData.error === 'string' ? submitData.error : `Queue submission failed (${submitRes.status})`;
    throw new Error(refunded > 0 ? `${base} (${refunded} credits refunded).` : base);
  }

  const directUrl = extractAudioOrMediaUrlFromFalResponse(submitData);
  if (directUrl) {
    return directUrl;
  }

  const requestId = typeof submitData.request_id === 'string' ? submitData.request_id : '';
  const jobOwnerToken = typeof submitData.jobOwnerToken === 'string' ? submitData.jobOwnerToken : undefined;
  if (!requestId) {
    throw new Error(`${model} did not return a request_id.`);
  }

  const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  const pollIntervalMs = isTest ? 10 : 2000;

  for (let i = 0; i < 60; i++) {
    if (signal?.aborted) {
      throw new Error('Audio generation cancelled.');
    }
    await new Promise((r) => setTimeout(r, pollIntervalMs));
    if (signal?.aborted) {
      throw new Error('Audio generation cancelled.');
    }

    const statusRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'queue_status', queueModel: model, requestId, jobOwnerToken }),
      signal,
    });
    if (!statusRes.ok) {
      continue;
    }
    const statusData = (await statusRes.json().catch(() => ({}))) as Record<string, unknown>;
    syncCreditsFromResponseHeaders(statusRes);
    const st = String(statusData.status || '').toUpperCase();

    if (st === 'IN_QUEUE') {
      onStatus?.('Waiting for audio GPU worker...');
    } else if (st === 'IN_PROGRESS') {
      onStatus?.(
        model === 'fal-ai/stable-audio-25'
          ? 'Composing studio instrumental beat...'
          : 'Synthesizing frame-synced SFX...'
      );
    } else if (st === 'COMPLETED') {
      const resultRes = await authFetch('/api/fal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'queue_result', queueModel: model, requestId, jobOwnerToken }),
        signal,
      });
      syncCreditsFromResponseHeaders(resultRes);
      const resultData = (await resultRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!resultRes.ok) {
        const refunded = Number(resultData.creditsRefunded || 0);
        throw new Error(
          refunded > 0
            ? `Audio synthesis failed (${refunded} credits refunded).`
            : `Failed to fetch audio result (${resultRes.status}).`
        );
      }
      const mediaUrl = extractAudioOrMediaUrlFromFalResponse(resultData);
      if (!mediaUrl) {
        throw new Error('Audio synthesis finished without a playable media URL.');
      }
      return mediaUrl;
    } else if (st === 'FAILED' || st === 'CANCELLED' || st === 'ERROR') {
      const refunded = Number(statusData.creditsRefunded || 0);
      const detail = typeof statusData.error === 'string' ? statusData.error : 'Audio generation failed';
      throw new Error(refunded > 0 ? `${detail} (${refunded} credits refunded).` : detail);
    }
  }

  throw new Error('Audio generation timed out.');
}

export interface GenerateAiMusicParams {
  presetId: AiMusicPresetId;
  customPrompt?: string;
  durationSec?: number;
  signal?: AbortSignal;
  persistToSupabase?: boolean;
  persistFn?: (url: string) => Promise<string>;
  onStatus?: (status: string) => void;
}

export interface GeneratedAiMusicResult {
  track: ArtboardAudioTrack;
  audioUrl: string;
  rawProviderUrl: string;
  persisted: boolean;
  presetId: AiMusicPresetId;
  prompt: string;
  creditsUsed: number;
}

/**
 * Generates a duration-matched royalty-free background music track via `fal-ai/stable-audio-25` (5 cr)
 * and decodes waveform peaks + beat transients for the Motion Timeline & MP4 mix.
 */
export async function generateAiMusicTrack(params: GenerateAiMusicParams): Promise<GeneratedAiMusicResult> {
  const preset = getAiMusicPreset(params.presetId);
  const secondsTotal = Math.max(3, Math.min(45, Math.round(params.durationSec || 8)));
  const finalPrompt = params.customPrompt?.trim()
    ? `${preset.prompt}. Additional direction: ${params.customPrompt.trim()}`
    : preset.prompt;

  params.onStatus?.(`Composing ${secondsTotal}s ${preset.shortLabel} beat...`);

  const rawProviderUrl = await runFalAudioOrSfxModel({
    model: 'fal-ai/stable-audio-25',
    body: {
      prompt: finalPrompt,
      seconds_total: secondsTotal,
    },
    signal: params.signal,
    onStatus: params.onStatus,
  });

  let finalUrl = rawProviderUrl;
  let persisted = false;
  if (params.persistToSupabase !== false) {
    params.onStatus?.('Saving beat to Kreathief Cloud...');
    try {
      const saved = params.persistFn
        ? await params.persistFn(rawProviderUrl)
        : await persistTemporaryMediaUrl(rawProviderUrl, {
            folder: 'ai-audio',
            timeoutMs: 25_000,
            allowInlineDataUrl: false,
          });
      if (saved && saved !== rawProviderUrl) {
        finalUrl = saved;
        persisted = true;
      }
    } catch {
      // Fallback safely to provider URL
    }
  }

  params.onStatus?.('Analyzing beat waveform & BPM...');
  const track = await motionAudioEngine.decodeAndAnalyzeUrl(
    finalUrl,
    {
      name: `${preset.label} (${secondsTotal}s)`,
      kind: 'music',
      providerModel: 'fal-ai/stable-audio-25',
      durationFallbackSec: secondsTotal,
      volume: 0.78,
      fadeIn: 0.25,
      fadeOut: 0.65,
    },
    96
  );

  // Preserve preset BPM if offline waveform fallback returned default 120
  if (!track.transients || track.transients.length < 3) {
    track.detectedBpm = preset.bpm;
  }

  return {
    track,
    audioUrl: finalUrl,
    rawProviderUrl,
    persisted,
    presetId: preset.id,
    prompt: finalPrompt,
    creditsUsed: getFalModelCreditCost('fal-ai/stable-audio-25'),
  };
}

export interface GenerateVideoSfxParams {
  videoUrl?: string;
  artboard?: Artboard | null;
  stylePresetId?: VideoSfxPresetId;
  customPrompt?: string;
  durationSec?: number;
  signal?: AbortSignal;
  persistToSupabase?: boolean;
  persistFn?: (url: string) => Promise<string>;
  renderPreviewVideoFn?: (artboard: Artboard, durationSec: number) => Promise<Blob>;
  onStatus?: (status: string) => void;
}

export interface GeneratedVideoSfxResult {
  track: ArtboardAudioTrack;
  audioUrl: string;
  rawProviderUrl: string;
  persisted: boolean;
  stylePresetId: VideoSfxPresetId;
  prompt: string;
  creditsUsed: number;
}

/**
 * Resolves the best source video URL for `fal-ai/mmaudio-v2`:
 *  1. Explicit `videoUrl`
 *  2. Active artboard's `videoBackdrop.src` or topmost visible video layer
 *  3. Lightweight preview render of the animated 2D artboard (`exportArtboardToVideo`)
 */
async function resolveSourceVideoForArtboardSfx(params: GenerateVideoSfxParams, durationSec: number): Promise<string> {
  if (params.videoUrl?.trim()) {
    return resolveVideoUrlForMmaudio(params.videoUrl);
  }

  const ab = params.artboard;
  if (ab?.motionSettings?.videoBackdrop?.src) {
    return resolveVideoUrlForMmaudio(ab.motionSettings.videoBackdrop.src);
  }

  const videoLayer = (ab?.layers || []).find((l) => l.visible !== false && isVideoImageLayer(l));
  if (videoLayer && isVideoImageLayer(videoLayer)) {
    return resolveVideoUrlForMmaudio(videoLayer.videoSrc);
  }

  if (!ab) {
    throw new Error('Open an artboard or attach a video clip before running Auto-SFX.');
  }

  params.onStatus?.('Rendering fast silent motion preview for MMAudio v2...');
  let previewBlob: Blob;
  if (params.renderPreviewVideoFn) {
    previewBlob = await params.renderPreviewVideoFn(ab, durationSec);
  } else {
    const { exportArtboardToVideo } = await import('./videoExportService');
    previewBlob = await exportArtboardToVideo(ab, {
      fps: 12,
      scale: 0.4,
      durationSeconds: durationSec,
      format: 'webm',
      bitrate: 1_200_000,
      includeAudio: false,
    });
  }

  if (!previewBlob || previewBlob.size === 0) {
    throw new Error('Could not render motion preview clip for MMAudio v2.');
  }
  return blobToDataUri(previewBlob, 'video/webm');
}

/**
 * Generates frame-synchronized whooshes, hits, and studio foley directly from the rendered video
 * using `fal-ai/mmaudio-v2` (5 cr), returning a dedicated `kind: 'sfx'` track ready for Timeline
 * playback and MP4 mixing with automatic voiceover ducking.
 */
export async function generateVideoSfxTrack(params: GenerateVideoSfxParams): Promise<GeneratedVideoSfxResult> {
  const stylePreset = getVideoSfxPreset(params.stylePresetId || 'whooshes-hits');
  const durationSec = Math.max(2, Math.min(16, Math.round(params.durationSec || 6)));
  const finalPrompt = params.customPrompt?.trim()
    ? `${stylePreset.prompt}. ${params.customPrompt.trim()}`
    : stylePreset.prompt;

  const videoUrl = await resolveSourceVideoForArtboardSfx(params, durationSec);

  params.onStatus?.(`Generating synced ${stylePreset.shortLabel} via MMAudio v2...`);
  const rawProviderUrl = await runFalAudioOrSfxModel({
    model: 'fal-ai/mmaudio-v2',
    body: {
      video_url: videoUrl,
      prompt: finalPrompt,
      duration: durationSec,
      cfg_scale: 4.5,
    },
    signal: params.signal,
    onStatus: params.onStatus,
  });

  let finalUrl = rawProviderUrl;
  let persisted = false;
  if (params.persistToSupabase !== false) {
    params.onStatus?.('Saving synced SFX track to Kreathief Cloud...');
    try {
      const saved = params.persistFn
        ? await params.persistFn(rawProviderUrl)
        : await persistTemporaryMediaUrl(rawProviderUrl, {
            folder: 'ai-sfx',
            timeoutMs: 25_000,
            allowInlineDataUrl: false,
          });
      if (saved && saved !== rawProviderUrl) {
        finalUrl = saved;
        persisted = true;
      }
    } catch {
      // Keep provider URL fallback
    }
  }

  params.onStatus?.('Decoding SFX waveform...');
  const track = await motionAudioEngine.decodeAndAnalyzeUrl(
    finalUrl,
    {
      name: `Auto-SFX: ${stylePreset.shortLabel}`,
      kind: 'sfx',
      providerModel: 'fal-ai/mmaudio-v2',
      durationFallbackSec: durationSec,
      volume: 0.9,
      fadeIn: 0.05,
      fadeOut: 0.2,
    },
    96
  );

  return {
    track,
    audioUrl: finalUrl,
    rawProviderUrl,
    persisted,
    stylePresetId: stylePreset.id,
    prompt: finalPrompt,
    creditsUsed: getFalModelCreditCost('fal-ai/mmaudio-v2'),
  };
}
