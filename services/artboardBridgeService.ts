/**
 * artboardBridgeService.ts
 * Start/End Artboard Keyframe Bridging Engine (Artboard 1 -> Artboard 2)
 *
 * Renders Artboard 1 as the Start Frame (`image_url`) and Artboard 2 as the End Frame
 * (`tail_image_url` on Kling v3 Pro / `end_image_url` on Seedance Pro & Veo 3.1 I2V)
 * using Kreathief's deterministic WYSIWYG canvas renderer (`exportDesignToImage`),
 * then bridges them via `generateFrontierVideo` with Higgsfield-style cinema camera rigs.
 */

import type { Artboard, ArtboardVideoBackdrop } from '../types';
import { exportDesignToImage } from './exportService';
import {
  FRONTIER_VIDEO_MODELS,
  generateFrontierVideo,
  type FrontierVideoModelId,
  type GeneratedFrontierVideoResult,
  type VideoAspectRatio,
  type VideoDurationOption,
  type VideoJobProgress,
  type VideoResolutionTier,
} from './falVideoService';
import {
  generateOrEditOpenRouterVideo,
  mapFalModelToOpenRouterVideoModel,
  type OpenRouterVideoModelId,
} from './openrouterVideoService';
import {
  composeCinemaDirectorPrompt,
  type CinemaCameraRigId,
  type CinemaOpticalPresetId,
} from '../constants/cinemaCameraRigs';
import { createArtboardVideoBackdrop } from '../utils/motion/videoBackdropSync';
import { packReferenceMegaSheet, resolveAtElementMentions } from './elementConsistencyService';

export const BRIDGE_CAPABLE_VIDEO_MODELS = FRONTIER_VIDEO_MODELS.filter((m) => m.supportsStartEndFrame);

export interface RenderKeyframeOptions {
  maxDimension?: number; // default 1280px so data URI stays crisp and under /api/fal 10MB cap
  quality?: number; // default 0.92
  renderFn?: typeof exportDesignToImage;
}

export function inferBridgeAspectRatio(artboard: Artboard): VideoAspectRatio {
  const w = Math.max(1, artboard.width || 1080);
  const h = Math.max(1, artboard.height || 1080);
  const ratio = w / h;
  if (ratio >= 1.45) {
    return '16:9';
  }
  if (ratio <= 0.68) {
    return '9:16';
  }
  if (ratio < 0.9) {
    return '4:5';
  }
  return '1:1';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:')) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode keyframe image as data URI'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error encoding keyframe'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Renders an artboard deterministically via Kreathief's WYSIWYG 2D Canvas renderer
 * into a crisp JPEG data URI safe for `/api/fal` `image_url` / `tail_image_url`.
 */
export async function renderArtboardKeyframeDataUrl(
  artboard: Artboard,
  opts: RenderKeyframeOptions = {}
): Promise<string> {
  const baseW = Math.max(1, artboard.width || 1080);
  const baseH = Math.max(1, artboard.height || 1080);
  const maxDim = Math.max(512, Math.min(1920, opts.maxDimension ?? 1280));
  const scale = Math.min(1, maxDim / Math.max(baseW, baseH));
  const outW = Math.max(64, Math.round(baseW * scale));
  const outH = Math.max(64, Math.round(baseH * scale));
  const resolvedBg = artboard.backgroundColor || '#0A0A0C';
  const renderer = opts.renderFn || exportDesignToImage;

  const blob = await renderer(artboard.layers || [], {
    width: outW,
    height: outH,
    format: 'jpeg',
    quality: opts.quality ?? 0.92,
    background: resolvedBg !== 'transparent',
    backgroundColor: resolvedBg,
    textureOverlay: artboard.textureOverlay || null,
    artboardId: artboard.id,
    baseWidth: baseW,
    baseHeight: baseH,
  });

  if (!blob || blob.size === 0) {
    throw new Error(`Could not render keyframe for artboard "${artboard.name || artboard.id}".`);
  }

  return blobToDataUrl(blob);
}

export interface AnimateBetweenArtboardsParams {
  startArtboard: Artboard;
  endArtboard: Artboard;
  provider?: 'openrouter' | 'fal';
  model?: FrontierVideoModelId | OpenRouterVideoModelId;
  prompt?: string;
  rigId?: CinemaCameraRigId;
  opticalId?: CinemaOpticalPresetId;
  cameraIntensity?: number;
  resolution?: VideoResolutionTier;
  duration?: VideoDurationOption;
  generateAudio?: boolean;
  preserveTypographySafeZone?: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: VideoJobProgress) => void;
  renderKeyframeFn?: (artboard: Artboard) => Promise<string>;
  generateVideoFn?: typeof generateFrontierVideo;
}

export interface AnimateBetweenArtboardsResult {
  video: GeneratedFrontierVideoResult;
  startFrameDataUrl: string;
  endFrameDataUrl: string;
  videoBackdrop: ArtboardVideoBackdrop;
  aspectRatio: VideoAspectRatio;
}

/**
 * Full Start/End Artboard Keyframe Bridging pipeline:
 * 1. Deterministically renders Artboard 1 (Start) and Artboard 2 (End) via WYSIWYG Canvas.
 * 2. Composes cinema prompt + 6-axis camera rig + optical lens via `composeCinemaDirectorPrompt`.
 * 3. Submits Start (`imageUrl`) + End (`endImageUrl`) to Kling v3 Pro / Seedance Pro / Veo 3.1 I2V.
 * 4. Returns persisted cinema video + ready-to-attach `ArtboardVideoBackdrop`.
 */
export async function animateBetweenArtboards(
  params: AnimateBetweenArtboardsParams
): Promise<AnimateBetweenArtboardsResult> {
  const startedAt = Date.now();
  const model = params.model || 'fal-ai/kling-video/v3/pro/image-to-video';
  const aspectRatio = inferBridgeAspectRatio(params.startArtboard);
  const renderKeyframe = params.renderKeyframeFn || ((ab: Artboard) => renderArtboardKeyframeDataUrl(ab));
  const useOpenRouter =
    !params.generateVideoFn &&
    (params.provider === 'openrouter' || (!String(model).startsWith('fal-ai/') && params.provider !== 'fal'));
  const videoRunner = params.generateVideoFn || generateFrontierVideo;

  params.onProgress?.({
    stage: 'submitting',
    percent: 3,
    message: `Rendering Start Frame (${params.startArtboard.name || 'Artboard 1'}) & End Frame (${params.endArtboard.name || 'Artboard 2'})...`,
    elapsedMs: Date.now() - startedAt,
  });

  const [startFrameDataUrl, endFrameDataUrl] = await Promise.all([
    renderKeyframe(params.startArtboard),
    renderKeyframe(params.endArtboard),
  ]);

  const defaultPrompt = `Seamless cinematic visual transition morphing smoothly from "${params.startArtboard.name || 'Start Scene'}" into "${params.endArtboard.name || 'End Scene'}" with studio lighting continuity and smooth parallax depth`;
  const baseRawPrompt = params.prompt?.trim() || defaultPrompt;
  const { matchedElements } = resolveAtElementMentions(baseRawPrompt);
  const packedRefs = matchedElements.length > 0 ? await packReferenceMegaSheet(matchedElements, 10) : null;
  const promptWithLocks = packedRefs?.promptAppendix ? `${baseRawPrompt} ${packedRefs.promptAppendix}` : baseRawPrompt;

  const composed = composeCinemaDirectorPrompt({
    basePrompt: promptWithLocks,
    rigId: params.rigId || 'dolly-push-in',
    opticalId: params.opticalId || 'none',
    intensity: params.cameraIntensity ?? 1.0,
    preserveTypographySafeZone: params.preserveTypographySafeZone ?? true,
  });

  const video: GeneratedFrontierVideoResult = useOpenRouter
    ? await (async () => {
        const orModel = mapFalModelToOpenRouterVideoModel(String(model));
        const res = await generateOrEditOpenRouterVideo({
          model: orModel,
          task: 'generate',
          prompt: composed.prompt,
          imageUrl: startFrameDataUrl,
          endImageUrl: endFrameDataUrl,
          aspectRatio,
          resolution: params.resolution || '720p',
          duration: Number(params.duration || 5) || 5,
          generateAudio: params.generateAudio ?? false,
          signal: params.signal,
          onProgress: params.onProgress,
        });
        return {
          videoUrl: res.videoUrl,
          rawProviderUrl: res.rawProviderUrl,
          persisted: res.persisted,
          requestId: res.jobId,
          model: res.model as unknown as FrontierVideoModelId,
          creditsUsed: res.creditsUsed,
          resolution: res.resolution,
          durationSec: res.durationSec,
          hasNativeAudio: res.hasNativeAudio,
        };
      })()
    : await videoRunner({
        model: model as FrontierVideoModelId,
        prompt: composed.prompt,
        negativePrompt: composed.negativePrompt,
        imageUrl: startFrameDataUrl,
        endImageUrl: endFrameDataUrl,
        aspectRatio,
        resolution: params.resolution || '1080p',
        duration: params.duration || '5',
        generateAudio: params.generateAudio ?? false,
        cfgScale: composed.cfgScale,
        cameraControl: composed.cameraControl,
        signal: params.signal,
        onProgress: params.onProgress,
      });

  const videoBackdrop = createArtboardVideoBackdrop({
    videoUrl: video.videoUrl,
    posterUrl: startFrameDataUrl,
    name: `${params.startArtboard.name || 'Artboard 1'} -> ${params.endArtboard.name || 'Artboard 2'}`,
    model: video.model,
    duration: video.durationSec,
    muted: !video.hasNativeAudio,
    vignetteOverlay: 0.12,
  });

  return {
    video,
    startFrameDataUrl,
    endFrameDataUrl,
    videoBackdrop,
    aspectRatio,
  };
}
