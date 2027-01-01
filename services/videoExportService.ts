/**
 * High-Performance Client-Side Video & Animation Exporter
 * Captures animated design frames and Smart Animate presentations to MP4/WebM video files using MediaRecorder.
 */

import { Layer, Artboard, AnimationSettings } from '../types';
import { log } from '../utils/log';
import { exportDesignToImage, exportToCanvas, layerToDesignNode } from './exportService';
import {
  applyMotionToLayerForCanvas,
  evaluateCameraAtTime,
  evaluateEasing,
  evaluateLayerMotionAtTime,
  hasAnyMotion,
  hasArtboardMotion,
} from '../utils/motion/motionEngine';
import { renderMotionOverlayToCanvas } from '../utils/motion/motionOverlays';
import { renderKaraokeCaptionsToCanvas } from '../utils/motion/karaokeCaptions';
import {
  collectArtboardVideoUrls,
  computeSyncedVideoTime,
  disposePreloadedVideos,
  drawVideoFrameToCanvas,
  hasArtboardVideoContent,
  isVideoImageLayer,
  preloadVideoElement,
  seekVideoDeterministically,
} from '../utils/motion/videoBackdropSync';
import { motionAudioEngine } from '../utils/motion/motionAudioEngine';
import { muxMp4FromWebCodecs, type Mp4EncodedSample, type Mp4MuxAudioConfig } from '../utils/motion/mp4IsoMuxer';
import { renderArtboardTransition, type ArtboardTransitionId } from '../utils/motion/artboardTransitions';

function applyEasing(t: number, easing: AnimationSettings['easing'] = 'ease-out'): number {
  return evaluateEasing(t, easing);
}

function animateLayerAtTime(layer: Layer, timeSec: number, totalDuration = 5): Layer {
  return applyMotionToLayerForCanvas(layer, timeSec, totalDuration);
}

export interface VideoExportOptions {
  fps?: number; // 30 or 60
  durationSeconds?: number; // total duration
  format?: 'webm' | 'mp4';
  bitrate?: number; // bits per second, e.g. 5_000_000 (5 Mbps)
  onProgress?: (progress: number, stage: string) => void;
  scale?: number;
  backgroundColor?: string;
  includeAudio?: boolean;
  useFastBitmapCache?: boolean;
  transition?: ArtboardTransitionId;
  signal?: AbortSignal;
}

/**
 * Checks supported video mime types in the current browser, preferring the requested container format
 * and audio+video codec combinations when an audio soundtrack is attached.
 */
export function getSupportedVideoMimeType(preferredFormat?: 'webm' | 'mp4', hasAudio = false): string {
  const mp4Types = hasAudio
    ? [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4;codecs=avc1.42E01E',
        'video/mp4;codecs=avc1',
        'video/mp4',
      ]
    : ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'];
  const webmTypes = hasAudio
    ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm']
    : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const types = preferredFormat === 'mp4' ? [...mp4Types, ...webmTypes] : [...webmTypes, ...mp4Types];

  for (const t of types) {
    if (
      typeof MediaRecorder !== 'undefined' &&
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(t)
    ) {
      return t;
    }
  }

  // Return empty string so MediaRecorder chooses the host browser's native default codec instead of throwing on unsupported mimeType
  return '';
}

export interface PreCachedLayerBitmap {
  layer: Layer;
  source: ImageBitmap | HTMLCanvasElement;
  isImageBitmap: boolean;
  videoSrc?: string;
  originX: number; // artboard px where bitmap (0,0) sits
  originY: number;
  bitmapWidth: number; // scaled px
  bitmapHeight: number;
}

function disposePreCachedBitmaps(bitmaps: PreCachedLayerBitmap[] | null | undefined): void {
  if (!bitmaps) {
    return;
  }
  for (const item of bitmaps) {
    if (item.isImageBitmap && typeof (item.source as ImageBitmap).close === 'function') {
      try {
        (item.source as ImageBitmap).close();
      } catch {
        // Ignore already-closed ImageBitmap
      }
    }
  }
}

function canUseFastBitmapCacheForLayers(layers: Layer[]): boolean {
  if (layers.length === 0 || layers.length > 48) {
    return false;
  }
  for (const l of layers) {
    if (l.maskLayerId || l.isMasking || l.isGroup) {
      return false;
    }
    if (l.type === 'text' && l.animation?.textKinetic && l.animation.textKinetic !== 'none') {
      return false;
    }
  }
  return true;
}

/**
 * Pre-rasterizes each visible layer ONCE into a tight, padded offscreen bitmap canvas
 * so every animated frame composites via hardware-accelerated drawImage (~10x faster than redrawing vectors/shadows per frame).
 */
async function preRasterizeLayerBitmaps(
  layers: Layer[],
  scale: number,
  sharedImageCache: Map<string, HTMLImageElement>
): Promise<PreCachedLayerBitmap[]> {
  const results: PreCachedLayerBitmap[] = [];

  for (const layer of layers) {
    if (layer.visible === false) {
      continue;
    }
    const w = Math.max(1, layer.width || 100);
    const h = Math.max(1, layer.height || 100);

    // Native video layers render live seeked frames per timestamp instead of static raster bitmaps
    if (isVideoImageLayer(layer)) {
      const placeholder = document.createElement('canvas');
      placeholder.width = 1;
      placeholder.height = 1;
      results.push({
        layer,
        source: placeholder,
        isImageBitmap: false,
        videoSrc: layer.videoSrc,
        originX: layer.x,
        originY: layer.y,
        bitmapWidth: Math.max(1, Math.round(w * scale)),
        bitmapHeight: Math.max(1, Math.round(h * scale)),
      });
      continue;
    }
    const diag = Math.hypot(w, h);
    const shadowBlur = layer.shadow?.blur || 0;
    const shadowOff = Math.max(Math.abs(layer.shadow?.offsetX || 0), Math.abs(layer.shadow?.offsetY || 0));
    const strokePad = (layer.stroke?.width || 0) * 2;
    const pad = Math.ceil(Math.max(48, (diag - Math.min(w, h)) * 0.5 + shadowBlur * 2 + shadowOff + strokePad + 24));

    const originX = layer.x - pad;
    const originY = layer.y - pad;
    const localW = Math.ceil(w + pad * 2);
    const localH = Math.ceil(h + pad * 2);
    const bmpW = Math.max(1, Math.round(localW * scale));
    const bmpH = Math.max(1, Math.round(localH * scale));

    const offscreen = document.createElement('canvas');
    offscreen.width = bmpW;
    offscreen.height = bmpH;

    const shiftedLayer: Layer = {
      ...layer,
      x: pad,
      y: pad,
    };

    await exportToCanvas(offscreen, [layerToDesignNode(shiftedLayer)], {
      format: 'png',
      scale,
      selectionOnly: false,
      background: false,
      quality: 1,
      preloadedImageCache: sharedImageCache,
      skipBlobEncoding: true,
    });

    let source: ImageBitmap | HTMLCanvasElement = offscreen;
    let isImageBitmap = false;
    if (typeof createImageBitmap === 'function') {
      try {
        source = await createImageBitmap(offscreen);
        isImageBitmap = true;
      } catch {
        source = offscreen;
      }
    }

    results.push({
      layer,
      source,
      isImageBitmap,
      originX,
      originY,
      bitmapWidth: bmpW,
      bitmapHeight: bmpH,
    });
  }

  return results;
}

function mapBlendModeToCompositeOp(blendMode?: string): GlobalCompositeOperation {
  const allowed: Record<string, GlobalCompositeOperation> = {
    normal: 'source-over',
    multiply: 'multiply',
    screen: 'screen',
    overlay: 'overlay',
    darken: 'darken',
    lighten: 'lighten',
    'color-dodge': 'color-dodge',
    'color-burn': 'color-burn',
    'hard-light': 'hard-light',
    'soft-light': 'soft-light',
    difference: 'difference',
    exclusion: 'exclusion',
    hue: 'hue',
    saturation: 'saturation',
    color: 'color',
    luminosity: 'luminosity',
  };
  return (blendMode && allowed[blendMode]) || 'source-over';
}

function drawPreCachedBitmapsFrame(
  targetCtx: CanvasRenderingContext2D,
  bitmaps: PreCachedLayerBitmap[],
  timeSec: number,
  totalDuration: number,
  scale: number,
  preloadedVideos?: Map<string, HTMLVideoElement>
): void {
  for (const item of bitmaps) {
    const { layer, source: bmp, videoSrc, originX, originY, bitmapWidth, bitmapHeight } = item;
    const m = evaluateLayerMotionAtTime(layer, timeSec, totalDuration);
    if (m.isHidden || m.opacity <= 0.001) {
      continue;
    }

    const cx = (layer.x + (layer.width || 100) / 2) * scale;
    const cy = (layer.y + (layer.height || 100) / 2) * scale;
    const drawX = originX * scale - cx;
    const drawY = originY * scale - cy;

    targetCtx.save();
    targetCtx.globalAlpha = Math.max(0, Math.min(1, m.opacity));
    if (layer.blendMode && layer.blendMode !== 'normal') {
      targetCtx.globalCompositeOperation = mapBlendModeToCompositeOp(layer.blendMode);
    }
    targetCtx.translate(cx + m.dx * scale, cy + m.dy * scale);
    const totalRot = (videoSrc ? layer.rotation || 0 : 0) + m.rotationDeg;
    if (Math.abs(totalRot) > 0.01) {
      targetCtx.rotate((totalRot * Math.PI) / 180);
    }
    if (Math.abs(m.scaleX - 1) > 0.002 || Math.abs(m.scaleY - 1) > 0.002) {
      targetCtx.scale(m.scaleX, m.scaleY);
    }

    if (videoSrc && preloadedVideos?.has(videoSrc)) {
      const videoEl = preloadedVideos.get(videoSrc)!;
      const imgLayer = layer as Extract<Layer, { type: 'image' }>;
      const layerW = (layer.width || 100) * scale;
      const layerH = (layer.height || 100) * scale;
      drawVideoFrameToCanvas(targetCtx, videoEl, -layerW / 2, -layerH / 2, layerW, layerH, {
        fit: 'cover',
        opacity: layer.opacity ?? 1,
        cornerRadius: (imgLayer.cornerRadius || 0) * scale,
        maskPath: imgLayer.maskType === 'lasso' ? imgLayer.maskPath : undefined,
        maskScale: scale,
        flipX: Boolean(imgLayer.flipX),
        flipY: Boolean(imgLayer.flipY),
      });
    } else {
      targetCtx.drawImage(bmp, drawX, drawY, bitmapWidth, bitmapHeight);
    }
    targetCtx.restore();
  }
}

/**
 * Deterministic WebCodecs H.264 + AAC-LC MP4 Encoder (faster than realtime, zero dropped frames,
 * native WhatsApp Status / iPhone / Reels playback). Returns null if WebCodecs is unsupported.
 */
async function tryExportWithWebCodecsMp4(params: {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  duration: number;
  bitrate: number;
  artboard: Artboard;
  includeAudio: boolean;
  onProgress?: (progress: number, stage: string) => void;
  signal?: AbortSignal;
  renderFrame: (frameIndex: number, currentTimeSec: number) => Promise<void>;
}): Promise<Blob | null> {
  const g = globalThis as any;
  const VideoEncoderCtor = g.VideoEncoder;
  const VideoFrameCtor = g.VideoFrame;
  if (typeof VideoEncoderCtor !== 'function' || typeof VideoFrameCtor !== 'function') {
    return null;
  }

  // H.264 requires even pixel dimensions
  const encW = Math.max(2, params.width & ~1);
  const encH = Math.max(2, params.height & ~1);
  const candidateCodecs = ['avc1.640028', 'avc1.4d0028', 'avc1.42001f'];
  let chosenConfig: any = null;

  for (const codec of candidateCodecs) {
    const cfg = {
      codec,
      width: encW,
      height: encH,
      bitrate: params.bitrate,
      framerate: params.fps,
      avc: { format: 'avc' },
    };
    try {
      const support = await VideoEncoderCtor.isConfigSupported(cfg);
      if (support?.supported) {
        chosenConfig = cfg;
        break;
      }
    } catch {
      // Try next H.264 profile
    }
  }

  if (!chosenConfig) {
    return null;
  }

  const videoSamples: Mp4EncodedSample[] = [];
  let avcC: Uint8Array | null = null;
  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoderCtor({
    output: (chunk: any, meta: any) => {
      if (!avcC && meta?.decoderConfig?.description) {
        const desc = meta.decoderConfig.description;
        avcC =
          desc instanceof Uint8Array
            ? new Uint8Array(desc)
            : ArrayBuffer.isView(desc)
              ? new Uint8Array(desc.buffer, desc.byteOffset, desc.byteLength)
              : new Uint8Array(desc);
      }
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      videoSamples.push({
        data: bytes,
        durationUs: chunk.duration || Math.round(1_000_000 / params.fps),
        isKeyFrame: chunk.type === 'key',
      });
    },
    error: (err: any) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  try {
    videoEncoder.configure(chosenConfig);

    const encCanvas =
      encW === params.canvas.width && encH === params.canvas.height ? params.canvas : document.createElement('canvas');
    if (encCanvas !== params.canvas) {
      encCanvas.width = encW;
      encCanvas.height = encH;
    }
    const encCtx = encCanvas !== params.canvas ? encCanvas.getContext('2d', { alpha: false }) : null;
    const frameDurUs = Math.round(1_000_000 / params.fps);
    const keyInterval = Math.max(15, Math.round(params.fps * 2));

    for (let i = 0; i < params.totalFrames; i++) {
      if (params.signal?.aborted) {
        throw new DOMException('Export cancelled', 'AbortError');
      }
      if (encoderError) {
        throw encoderError;
      }
      const progress = (i / params.totalFrames) * 0.85;
      params.onProgress?.(
        progress,
        `Encoding H.264 frame ${i + 1} of ${params.totalFrames} (${Math.round(progress * 100)}%)`
      );
      await params.renderFrame(i, i / params.fps);
      if (encCtx) {
        encCtx.drawImage(params.canvas, 0, 0, encW, encH);
      }

      const vFrame = new VideoFrameCtor(encCanvas, {
        timestamp: Math.round((i * 1_000_000) / params.fps),
        duration: frameDurUs,
      });
      videoEncoder.encode(vFrame, { keyFrame: i === 0 || i % keyInterval === 0 });
      vFrame.close();

      // Throttle encode queue to prevent memory spikes on long 60fps reels
      while (videoEncoder.encodeQueueSize > 8 && !encoderError) {
        await new Promise((r) => setTimeout(r, 4));
      }
    }

    await videoEncoder.flush();
    videoEncoder.close();

    if (encoderError || videoSamples.length === 0 || !avcC || (avcC as Uint8Array).byteLength < 7) {
      return null;
    }

    // Optional deterministic AAC-LC audio encoding from offline faded stereo AudioBuffer (Soundtrack + AI Voiceover mix)
    let audioMuxConfig: Mp4MuxAudioConfig | null = null;
    const audioTrack = params.artboard.motionSettings?.audioTrack;
    const sfxTrack = params.artboard.motionSettings?.sfxTrack;
    const voiceoverTrack = params.artboard.motionSettings?.voiceoverTrack;
    const activeTracks = [audioTrack, sfxTrack, voiceoverTrack].filter((t): t is NonNullable<typeof t> =>
      Boolean(t?.url && !t.muted)
    );
    const AudioEncoderCtor = g.AudioEncoder;
    const AudioDataCtor = g.AudioData;

    if (
      params.includeAudio &&
      activeTracks.length > 0 &&
      typeof AudioEncoderCtor === 'function' &&
      typeof AudioDataCtor === 'function'
    ) {
      try {
        const audioSupport = await AudioEncoderCtor.isConfigSupported({
          codec: 'mp4a.40.2',
          sampleRate: 48000,
          numberOfChannels: 2,
          bitrate: 128_000,
        });
        if (audioSupport?.supported) {
          params.onProgress?.(0.88, 'Encoding stereo AAC audio mix...');
          const renderedAudio = await motionAudioEngine.renderExportAudioTracks(activeTracks, params.duration, 48000);
          if (renderedAudio && renderedAudio.length > 0) {
            const audioSamples: Mp4EncodedSample[] = [];
            let audioAsc: Uint8Array | undefined;
            const audioEnc = new AudioEncoderCtor({
              output: (chunk: any, meta: any) => {
                if (!audioAsc && meta?.decoderConfig?.description) {
                  const d = meta.decoderConfig.description;
                  audioAsc =
                    d instanceof Uint8Array
                      ? new Uint8Array(d)
                      : ArrayBuffer.isView(d)
                        ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength)
                        : new Uint8Array(d);
                }
                const bytes = new Uint8Array(chunk.byteLength);
                chunk.copyTo(bytes);
                audioSamples.push({
                  data: bytes,
                  durationUs: chunk.duration || Math.round((1024 * 1_000_000) / 48000),
                  isKeyFrame: true,
                });
              },
              error: () => {
                // Non-fatal: continue with video-only MP4 if AAC encoding errors
              },
            });

            audioEnc.configure({
              codec: 'mp4a.40.2',
              sampleRate: renderedAudio.sampleRate,
              numberOfChannels: Math.min(2, renderedAudio.numberOfChannels),
              bitrate: 128_000,
            });

            const numCh = Math.min(2, renderedAudio.numberOfChannels);
            const ch0 = renderedAudio.getChannelData(0);
            const ch1 = numCh > 1 ? renderedAudio.getChannelData(1) : ch0;
            const chunkSize = 1024;

            for (let offset = 0; offset < renderedAudio.length; offset += chunkSize) {
              const frames = Math.min(chunkSize, renderedAudio.length - offset);
              const planar = new Float32Array(frames * numCh);
              planar.set(ch0.subarray(offset, offset + frames), 0);
              if (numCh > 1) {
                planar.set(ch1.subarray(offset, offset + frames), frames);
              }
              const audioData = new AudioDataCtor({
                format: 'f32-planar',
                sampleRate: renderedAudio.sampleRate,
                numberOfFrames: frames,
                numberOfChannels: numCh,
                timestamp: Math.round((offset * 1_000_000) / renderedAudio.sampleRate),
                data: planar,
              });
              audioEnc.encode(audioData);
              audioData.close();
            }

            await audioEnc.flush();
            audioEnc.close();

            if (audioSamples.length > 0) {
              audioMuxConfig = {
                sampleRate: renderedAudio.sampleRate,
                channelCount: numCh,
                audioSpecificConfig: audioAsc,
                samples: audioSamples,
              };
            }
          }
        }
      } catch {
        audioMuxConfig = null;
      }
    }

    params.onProgress?.(0.96, 'Muxing fast-start H.264 MP4 container...');
    const mp4Bytes = muxMp4FromWebCodecs(
      {
        width: encW,
        height: encH,
        fps: params.fps,
        avcC,
        samples: videoSamples,
      },
      audioMuxConfig
    );
    params.onProgress?.(1, 'MP4 export complete');
    return new Blob([mp4Bytes.buffer as ArrayBuffer], { type: 'video/mp4' });
  } catch (err) {
    try {
      if (videoEncoder.state !== 'closed') {
        videoEncoder.close();
      }
    } catch (closeErr) {
      log.warn('[VideoExport] Failed closing VideoEncoder after error', { error: closeErr });
    }
    if ((err as { name?: string })?.name === 'AbortError' || params.signal?.aborted) {
      throw err instanceof Error ? err : new DOMException('Export cancelled', 'AbortError');
    }
    log.warn('[VideoExport] WebCodecs MP4 encode failed, falling back to MediaRecorder', { error: err });
    return null;
  }
}

function createSafeMediaRecorder(stream: MediaStream, mimeType: string, bitrate: number): MediaRecorder {
  const recorderOptions: MediaRecorderOptions = {
    videoBitsPerSecond: bitrate,
  };
  if (
    mimeType &&
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.isTypeSupported === 'function' &&
    MediaRecorder.isTypeSupported(mimeType)
  ) {
    recorderOptions.mimeType = mimeType;
  }
  return new MediaRecorder(stream, recorderOptions);
}

function stopMediaStreamTracks(stream: MediaStream | null | undefined): void {
  if (!stream || typeof stream.getTracks !== 'function') {
    return;
  }
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore already-stopped media tracks
    }
  }
}

/**
 * Renders and records an animated artboard into a video Blob.
 */
export async function exportArtboardToVideo(artboard: Artboard, options: VideoExportOptions = {}): Promise<Blob> {
  const fps = options.fps || 30;
  const duration = options.durationSeconds || 5;
  const scale = options.scale || 1;
  const width = Math.round((artboard.width || 1080) * scale);
  const height = Math.round((artboard.height || 1080) * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });

  if (!ctx) {
    throw new Error('Failed to create canvas 2D rendering context');
  }

  const totalFrames = Math.round(duration * fps);
  const frameIntervalMs = 1000 / fps;
  const baseLayers = artboard.layers || [];
  const resolvedBg = (artboard as any).backgroundColor || options.backgroundColor || '#ffffff';
  const hasAnimatedLayers =
    baseLayers.some((l) => hasAnyMotion(l.animation)) ||
    hasArtboardMotion(artboard.motionSettings) ||
    hasArtboardVideoContent(artboard);
  const sharedFrameImageCache = new Map<string, HTMLImageElement>();
  const preloadedVideos = new Map<string, HTMLVideoElement>();
  const videoUrlsToPreload = collectArtboardVideoUrls(artboard);
  let videoSnapCanvas: HTMLCanvasElement | null = null;
  if (videoUrlsToPreload.length > 0) {
    videoSnapCanvas = document.createElement('canvas');
    options.onProgress?.(0.02, 'Preloading AI video backdrop streams...');
    await Promise.all(
      videoUrlsToPreload.map(async (url) => {
        const videoEl = await preloadVideoElement(url);
        if (videoEl) {
          preloadedVideos.set(url, videoEl);
        }
      })
    );
  }
  const hasCameraMotion = Boolean(artboard.motionSettings?.camera && artboard.motionSettings.camera !== 'static');
  const frameBufferCanvas = hasCameraMotion ? document.createElement('canvas') : null;
  if (frameBufferCanvas) {
    frameBufferCanvas.width = width;
    frameBufferCanvas.height = height;
  }

  // If no layers have keyframe animations, capture a single true-WYSIWYG canvas frame via
  // exportDesignToImage so fonts, effects, masks, and WebP images are 100% pixel-identical.
  let staticFrameImg: HTMLImageElement | null = null;
  let preCachedBitmaps: PreCachedLayerBitmap[] | null = null;
  let preBakedBgCanvas: HTMLCanvasElement | null = null;

  if (!hasAnimatedLayers) {
    try {
      options.onProgress?.(0.05, 'Capturing high-fidelity design canvas...');
      const frameBlob = await exportDesignToImage(baseLayers, {
        width,
        height,
        format: 'png',
        quality: 0.98,
        background: resolvedBg !== 'transparent',
        backgroundColor: resolvedBg,
        textureOverlay: (artboard as any).textureOverlay || null,
        artboardId: artboard.id,
        baseWidth: artboard.width || 1080,
        baseHeight: artboard.height || 1080,
      });
      if (frameBlob && frameBlob.size > 0) {
        const frameUrl = URL.createObjectURL(frameBlob);
        try {
          staticFrameImg = await new Promise<HTMLImageElement>((res, rej) => {
            const im = new Image();
            im.onload = () => res(im);
            im.onerror = () => rej(new Error('Failed to decode static video frame'));
            im.src = frameUrl;
          });
        } finally {
          URL.revokeObjectURL(frameUrl);
        }
      }
    } catch {
      staticFrameImg = null;
    }
  } else if (options.useFastBitmapCache !== false && canUseFastBitmapCacheForLayers(baseLayers)) {
    try {
      options.onProgress?.(0.03, 'Pre-caching high-resolution layer bitmaps...');
      preCachedBitmaps = await preRasterizeLayerBitmaps(baseLayers, scale, sharedFrameImageCache);
      // Pre-bake background + optional texture overlay once
      preBakedBgCanvas = document.createElement('canvas');
      preBakedBgCanvas.width = width;
      preBakedBgCanvas.height = height;
      await exportToCanvas(preBakedBgCanvas, [], {
        format: 'png',
        scale,
        selectionOnly: false,
        background: true,
        backgroundColor: resolvedBg,
        textureOverlay: (artboard as any).textureOverlay || null,
        quality: 1,
        preloadedImageCache: sharedFrameImageCache,
      });
    } catch {
      disposePreCachedBitmaps(preCachedBitmaps);
      preCachedBitmaps = null;
      preBakedBgCanvas = null;
    }
  }

  const renderFrameToCanvas = async (currentTimeSec: number): Promise<void> => {
    ctx.fillStyle = resolvedBg;
    ctx.fillRect(0, 0, width, height);

    if (staticFrameImg) {
      ctx.drawImage(staticFrameImg, 0, 0, width, height);
      return;
    }

    const renderTarget = frameBufferCanvas || canvas;
    const targetCtx = renderTarget.getContext('2d');

    // Seek all active AI video backdrops and video layers deterministically to exact timeline timestamp
    const videoBackdrop = artboard.motionSettings?.videoBackdrop;
    const seekPromises: Promise<void>[] = [];
    if (videoBackdrop?.src && preloadedVideos.has(videoBackdrop.src)) {
      const vEl = preloadedVideos.get(videoBackdrop.src)!;
      const synced = computeSyncedVideoTime(currentTimeSec, {
        startOffset: videoBackdrop.startOffset,
        playbackRate: videoBackdrop.playbackRate,
        loop: videoBackdrop.loop,
        videoDuration: Number.isFinite(vEl.duration) && vEl.duration > 0 ? vEl.duration : videoBackdrop.duration,
      });
      seekPromises.push(seekVideoDeterministically(vEl, synced));
    }
    for (const l of baseLayers) {
      if (l.visible !== false && isVideoImageLayer(l) && preloadedVideos.has(l.videoSrc)) {
        const vEl = preloadedVideos.get(l.videoSrc)!;
        const synced = computeSyncedVideoTime(currentTimeSec, {
          startOffset: l.videoStartOffset,
          playbackRate: l.videoPlaybackRate,
          loop: l.videoLoop,
          videoDuration: Number.isFinite(vEl.duration) && vEl.duration > 0 ? vEl.duration : l.videoDuration,
        });
        seekPromises.push(seekVideoDeterministically(vEl, synced));
      }
    }
    if (seekPromises.length > 0) {
      await Promise.all(seekPromises);
    }

    const drawBackdropIfPresent = (destCtx: CanvasRenderingContext2D | null): boolean => {
      if (!destCtx || !videoBackdrop?.src || !preloadedVideos.has(videoBackdrop.src)) {
        return false;
      }
      return drawVideoFrameToCanvas(destCtx, preloadedVideos.get(videoBackdrop.src)!, 0, 0, width, height, {
        fit: videoBackdrop.fit || 'cover',
        opacity: videoBackdrop.opacity ?? 1,
        vignetteOverlay: videoBackdrop.vignetteOverlay ?? 0,
      });
    };

    if (preCachedBitmaps && targetCtx) {
      if (preBakedBgCanvas) {
        targetCtx.drawImage(preBakedBgCanvas, 0, 0, width, height);
      } else {
        targetCtx.fillStyle = resolvedBg;
        targetCtx.fillRect(0, 0, width, height);
      }
      drawBackdropIfPresent(targetCtx);
      drawPreCachedBitmapsFrame(targetCtx, preCachedBitmaps, currentTimeSec, duration, scale, preloadedVideos);
    } else {
      if (targetCtx) {
        targetCtx.fillStyle = resolvedBg;
        targetCtx.fillRect(0, 0, width, height);
      }
      const drewBackdrop = drawBackdropIfPresent(targetCtx);

      // Snapshot any seeked video layers into data-URI cache overrides so exportToCanvas composites masks/blends accurately.
      // Single-pass loop skips hidden/zero-opacity layers and reuses one snapCanvas across all frames to eliminate GC thrash.
      const visibleFrameLayers: Layer[] = [];
      for (let li = 0; li < baseLayers.length; li++) {
        const l = baseLayers[li];
        if (l.visible === false || (l.opacity ?? 1) <= 0.001) {
          continue;
        }
        const animated = animateLayerAtTime(l, currentTimeSec, duration);
        if (animated.visible === false || (animated.opacity ?? 1) <= 0.001) {
          continue;
        }
        if (isVideoImageLayer(animated) && preloadedVideos.has(animated.videoSrc)) {
          const vEl = preloadedVideos.get(animated.videoSrc)!;
          if (vEl.readyState >= 2) {
            const snapCanvas = videoSnapCanvas || (videoSnapCanvas = document.createElement('canvas'));
            const nextW = Math.max(1, Math.min(1080, vEl.videoWidth || Math.round((animated.width || 540) * scale)));
            const nextH = Math.max(1, Math.min(1920, vEl.videoHeight || Math.round((animated.height || 540) * scale)));
            if (snapCanvas.width !== nextW) {
              snapCanvas.width = nextW;
            }
            if (snapCanvas.height !== nextH) {
              snapCanvas.height = nextH;
            }
            const snapCtx = snapCanvas.getContext('2d');
            if (snapCtx) {
              snapCtx.drawImage(vEl, 0, 0, nextW, nextH);
              visibleFrameLayers.push({ ...animated, src: snapCanvas.toDataURL('image/jpeg', 0.9) });
              continue;
            }
          }
        }
        visibleFrameLayers.push(animated);
      }

      const animatedNodes = visibleFrameLayers.map((l) => layerToDesignNode(l));
      await exportToCanvas(renderTarget, animatedNodes, {
        format: 'png',
        scale,
        selectionOnly: false,
        background: !drewBackdrop,
        backgroundColor: resolvedBg,
        textureOverlay: (artboard as any).textureOverlay || null,
        quality: 1,
        preloadedImageCache: sharedFrameImageCache,
        skipBlobEncoding: true,
        skipFontPreload: currentTimeSec > 0,
      });
    }

    if (frameBufferCanvas) {
      const cam = evaluateCameraAtTime(artboard.motionSettings, currentTimeSec, duration);
      // Guarantee overscan coverage when panning/tilting so frame edges never expose empty seams
      const panOverscan =
        1 +
        2 * Math.max(Math.abs((cam.tx * scale) / width), Math.abs((cam.ty * scale) / height)) +
        Math.abs(Math.sin((cam.rotateDeg * Math.PI) / 180)) * 0.25 +
        0.004;
      const safeScale = Math.max(cam.scale, panOverscan);
      ctx.save();
      ctx.translate(width / 2 + cam.tx * scale, height / 2 + cam.ty * scale);
      if (Math.abs(cam.rotateDeg) > 0.001) {
        ctx.rotate((cam.rotateDeg * Math.PI) / 180);
      }
      ctx.scale(safeScale, safeScale);
      ctx.drawImage(frameBufferCanvas, -width / 2, -height / 2, width, height);
      ctx.restore();
    }

    if (artboard.motionSettings?.overlay && artboard.motionSettings.overlay !== 'none') {
      renderMotionOverlayToCanvas(
        ctx,
        width,
        height,
        artboard.motionSettings.overlay,
        currentTimeSec,
        artboard.motionSettings.overlayIntensity ?? 1,
        artboard.motionSettings.bpm ?? 124
      );
    }

    if (artboard.motionSettings?.captionTrack?.enabled && artboard.motionSettings.captionTrack.words.length > 0) {
      renderKaraokeCaptionsToCanvas(ctx, width, height, artboard.motionSettings.captionTrack, currentTimeSec);
    }
  };

  // PRIMARY MP4 PATH: Deterministic WebCodecs H.264 + AAC-LC .mp4 (zero dropped frames, faster than realtime, native WhatsApp/iPhone)
  if ((options.format || 'mp4') === 'mp4') {
    const webCodecsBlob = await tryExportWithWebCodecsMp4({
      canvas,
      width,
      height,
      fps,
      totalFrames,
      duration,
      bitrate: options.bitrate || 6_000_000,
      artboard,
      includeAudio: options.includeAudio !== false,
      onProgress: options.onProgress,
      signal: options.signal,
      renderFrame: async (_frameIdx, currentTimeSec) => {
        await renderFrameToCanvas(currentTimeSec);
      },
    });
    if (webCodecsBlob && webCodecsBlob.size > 0) {
      disposePreCachedBitmaps(preCachedBitmaps);
      disposePreloadedVideos(preloadedVideos);
      return webCodecsBlob;
    }
  }

  // FALLBACK PATH (WebM or browsers without WebCodecs): Pre-cached ImageBitmap + Web Audio MediaRecorder
  const audioTrack = artboard.motionSettings?.audioTrack;
  const sfxTrack = artboard.motionSettings?.sfxTrack;
  const voiceoverTrack = artboard.motionSettings?.voiceoverTrack;
  const activeTracks = [audioTrack, sfxTrack, voiceoverTrack].filter((t): t is NonNullable<typeof t> =>
    Boolean(t?.url && !t.muted)
  );
  const exportAudio =
    options.includeAudio !== false && activeTracks.length > 0
      ? await motionAudioEngine.createExportAudioTracks(activeTracks, duration)
      : null;

  const mimeType = getSupportedVideoMimeType(options.format, Boolean(exportAudio));
  const canvasStream = canvas.captureStream(fps);
  let recordingStream: MediaStream = canvasStream;
  if (exportAudio && typeof MediaStream !== 'undefined') {
    const audioTracks = exportAudio.stream.getAudioTracks();
    if (audioTracks.length > 0) {
      recordingStream = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);
    }
  }

  const recorder = createSafeMediaRecorder(recordingStream, mimeType, options.bitrate || 6_000_000);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  return new Promise<Blob>((resolve, reject) => {
    let settled = false;
    const teardownStreams = () => {
      stopMediaStreamTracks(canvasStream);
      if (recordingStream !== canvasStream) {
        stopMediaStreamTracks(recordingStream);
      }
      exportAudio?.cleanup();
      disposePreCachedBitmaps(preCachedBitmaps);
      disposePreloadedVideos(preloadedVideos);
    };

    const finishError = (err: unknown) => {
      if (settled) {
        return;
      }
      settled = true;
      teardownStreams();
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch {
        // Ignore stop errors during teardown
      }
      reject(err);
    };

    recorder.onstop = () => {
      teardownStreams();
      if (settled) {
        return;
      }
      settled = true;
      const resolvedMime = (recorder.mimeType || mimeType).split(';')[0] || 'video/webm';
      resolve(new Blob(chunks, { type: resolvedMime }));
    };

    recorder.onerror = (err) => {
      finishError(err);
    };

    recorder.start(250);
    exportAudio?.start();

    const recordingStartMs = performance.now();
    let frameIndex = 0;

    const renderLoop = async () => {
      if (settled) {
        return;
      }
      if (frameIndex >= totalFrames) {
        options.onProgress?.(1, 'Finalizing video packaging...');
        setTimeout(() => {
          if (recorder.state !== 'inactive') {
            try {
              recorder.requestData();
            } catch {
              // Ignore if browser does not allow requestData before stop
            }
            recorder.stop();
          } else {
            teardownStreams();
          }
        }, 200);
        return;
      }

      const progress = frameIndex / totalFrames;
      const currentTimeSec = frameIndex / fps;
      options.onProgress?.(
        progress,
        `Rendering frame ${frameIndex + 1} of ${totalFrames} (${Math.round(progress * 100)}%)`
      );

      await renderFrameToCanvas(currentTimeSec);

      frameIndex++;
      const nextDeadlineMs = recordingStartMs + frameIndex * frameIntervalMs;
      const delayMs = Math.max(0, nextDeadlineMs - performance.now());
      setTimeout(() => {
        renderLoop().catch(finishError);
      }, delayMs);
    };

    renderLoop().catch(finishError);
  });
}

/**
 * Renders a multi-slide presentation into a video reel with Smart Animate slide transitions.
 */
export async function exportSlideshowToVideo(
  artboards: Artboard[],
  slideDurationSeconds = 3,
  transitionSeconds = 0.8,
  options: VideoExportOptions = {}
): Promise<Blob> {
  const fps = options.fps || 30;
  const scale = options.scale || 1;
  const firstAb = artboards[0] || { width: 1080, height: 1080 };
  const width = Math.round((firstAb.width || 1080) * scale);
  const height = Math.round((firstAb.height || 1080) * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });

  if (!ctx) {
    throw new Error('Canvas 2D context creation failed');
  }

  // Wait briefly for loaded Google Fonts so frame 1 never flashes fallback system metrics
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready.catch((err) => {
        log.warn('[VideoExport] document.fonts.ready rejected', { error: err });
      }),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
  }

  const totalSlides = Math.max(1, artboards.length);
  const slideDurations =
    artboards.length > 0
      ? artboards.map((ab) => {
          const custom = Number(ab?.motionSettings?.duration);
          return Number.isFinite(custom) && custom >= 0.5 ? custom : slideDurationSeconds;
        })
      : [slideDurationSeconds];
  const slideStarts: number[] = [];
  let runningStart = 0;
  for (let i = 0; i < slideDurations.length; i++) {
    slideStarts.push(runningStart);
    runningStart += slideDurations[i];
  }
  const totalDuration = Math.max(0.5, runningStart);
  const resolveSlideAtTime = (sec: number): { index: number; localSec: number; duration: number } => {
    const t = Math.max(0, sec + 1e-6);
    for (let i = 0; i < slideDurations.length; i++) {
      if (t < slideStarts[i] + slideDurations[i] || i === slideDurations.length - 1) {
        return {
          index: i,
          localSec: Math.max(0, sec - slideStarts[i]),
          duration: slideDurations[i],
        };
      }
    }
    return { index: 0, localSec: Math.max(0, sec), duration: slideDurationSeconds };
  };
  const totalFrames = Math.max(1, Math.round(totalDuration * fps));
  const frameIntervalMs = 1000 / fps;
  const sharedSlideImageCache = new Map<string, HTMLImageElement>();
  const loadedFontBoardIds = new Set<string>();
  const sceneCanvas = document.createElement('canvas');
  sceneCanvas.width = width;
  sceneCanvas.height = height;
  const overlayCanvas = document.createElement('canvas');
  overlayCanvas.width = width;
  overlayCanvas.height = height;

  const renderSlideToBuffer = async (
    targetCanvas: HTMLCanvasElement,
    ab: Artboard,
    localSec: number,
    activeSlideDuration: number
  ) => {
    const targetCtx = targetCanvas.getContext('2d');
    if (!targetCtx) {
      return;
    }
    const bg = (ab as any).backgroundColor || options.backgroundColor || '#09090b';
    const srcLayers = ab.layers || [];
    const nodes: ReturnType<typeof layerToDesignNode>[] = [];
    for (let i = 0; i < srcLayers.length; i++) {
      const l = srcLayers[i];
      if (l.visible === false || (l.opacity ?? 1) <= 0.001) {
        continue;
      }
      const animated = animateLayerAtTime(l, localSec, activeSlideDuration);
      if (animated.visible === false || (animated.opacity ?? 1) <= 0.001) {
        continue;
      }
      nodes.push(layerToDesignNode(animated));
    }
    const boardKey = ab.id || `${srcLayers.length}`;
    const shouldSkipFontPreload = loadedFontBoardIds.has(boardKey);
    loadedFontBoardIds.add(boardKey);
    await exportToCanvas(sceneCanvas, nodes, {
      format: 'png',
      scale,
      selectionOnly: false,
      background: true,
      backgroundColor: bg,
      textureOverlay: (ab as any).textureOverlay || null,
      quality: 1,
      preloadedImageCache: sharedSlideImageCache,
      skipBlobEncoding: true,
      skipFontPreload: shouldSkipFontPreload,
    });
    const cam = evaluateCameraAtTime(ab.motionSettings, localSec, activeSlideDuration);
    const panOverscan =
      1 +
      2 * Math.max(Math.abs((cam.tx * scale) / width), Math.abs((cam.ty * scale) / height)) +
      Math.abs(Math.sin((cam.rotateDeg * Math.PI) / 180)) * 0.25 +
      0.004;
    const safeScale = Math.max(cam.scale, panOverscan);
    targetCtx.fillStyle = bg;
    targetCtx.fillRect(0, 0, width, height);
    targetCtx.save();
    targetCtx.translate(width / 2 + cam.tx * scale, height / 2 + cam.ty * scale);
    if (Math.abs(cam.rotateDeg) > 0.001) {
      targetCtx.rotate((cam.rotateDeg * Math.PI) / 180);
    }
    targetCtx.scale(safeScale, safeScale);
    targetCtx.drawImage(sceneCanvas, -width / 2, -height / 2, width, height);
    targetCtx.restore();
    if (ab.motionSettings?.overlay && ab.motionSettings.overlay !== 'none') {
      renderMotionOverlayToCanvas(
        targetCtx,
        width,
        height,
        ab.motionSettings.overlay,
        localSec,
        ab.motionSettings.overlayIntensity ?? 1,
        ab.motionSettings.bpm ?? 124
      );
    }
  };

  const renderCompositeFrame = async (currentSec: number) => {
    // Epsilon guards floating-point frame timestamps from repeating the outgoing slide
    const resolved = resolveSlideAtTime(currentSec);
    const slideIndex = resolved.index;
    const slideLocalSec = resolved.localSec;
    const activeDur = resolved.duration;
    const currentAb = artboards[slideIndex];
    const nextAb = slideIndex < totalSlides - 1 ? artboards[slideIndex + 1] : null;
    await renderSlideToBuffer(canvas, currentAb, slideLocalSec, activeDur);

    // Keep incoming slide alive at its real transition timestamp rather than frozen at t=0
    const effTransition = Math.min(transitionSeconds, Math.max(0.1, activeDur * 0.4));
    if (nextAb && effTransition > 0 && slideLocalSec >= activeDur - effTransition) {
      const transElapsed = slideLocalSec - (activeDur - effTransition);
      const transT = applyEasing(Math.max(0, Math.min(1, transElapsed / effTransition)), 'ease-in-out');
      const nextDur = slideDurations[slideIndex + 1] ?? slideDurationSeconds;
      await renderSlideToBuffer(overlayCanvas, nextAb, transElapsed, nextDur);
      const perSceneTransition = (currentAb.motionSettings?.transition ||
        options.transition ||
        'crossfade') as ArtboardTransitionId;
      renderArtboardTransition(ctx, overlayCanvas, width, height, transT, perSceneTransition);
    }
  };

  if ((options.format || 'mp4') === 'mp4' && artboards[0]) {
    const webCodecsBlob = await tryExportWithWebCodecsMp4({
      canvas,
      width,
      height,
      fps,
      totalFrames,
      duration: totalDuration,
      bitrate: options.bitrate || 6_000_000,
      artboard: artboards[0],
      includeAudio: options.includeAudio !== false,
      onProgress: options.onProgress,
      signal: options.signal,
      renderFrame: async (_frameIdx, currentTimeSec) => {
        await renderCompositeFrame(currentTimeSec);
      },
    });
    if (webCodecsBlob && webCodecsBlob.size > 0) {
      return webCodecsBlob;
    }
  }

  const mimeType = getSupportedVideoMimeType(options.format);
  const stream = canvas.captureStream(fps);
  const recorder = createSafeMediaRecorder(stream, mimeType, options.bitrate || 6_000_000);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  return new Promise<Blob>((resolve, reject) => {
    let settled = false;
    const finishError = (err: unknown) => {
      if (settled) {
        return;
      }
      settled = true;
      stopMediaStreamTracks(stream);
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch {
        // Ignore stop errors during teardown
      }
      reject(err);
    };

    recorder.onstop = () => {
      stopMediaStreamTracks(stream);
      if (settled) {
        return;
      }
      settled = true;
      const resolvedMime = (recorder.mimeType || mimeType).split(';')[0] || 'video/webm';
      resolve(new Blob(chunks, { type: resolvedMime }));
    };
    recorder.onerror = finishError;
    recorder.start();

    const recordingStartMs = performance.now();
    let frame = 0;

    const render = async () => {
      if (settled) {
        return;
      }
      if (frame >= totalFrames) {
        options.onProgress?.(1, 'Encoding video reel...');
        setTimeout(() => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          } else {
            stopMediaStreamTracks(stream);
          }
        }, 200);
        return;
      }

      const currentSec = frame / fps;
      const slideIndex = resolveSlideAtTime(currentSec).index;
      const progress = frame / totalFrames;
      options.onProgress?.(progress, `Slide ${slideIndex + 1} of ${totalSlides} (${Math.round(progress * 100)}%)`);

      await renderCompositeFrame(currentSec);

      frame++;
      const nextDeadlineMs = recordingStartMs + frame * frameIntervalMs;
      const delayMs = Math.max(0, nextDeadlineMs - performance.now());
      setTimeout(() => {
        render().catch(finishError);
      }, delayMs);
    };

    render().catch(finishError);
  });
}

export interface TurntableVideoOptions {
  width?: number;
  height?: number;
  aspect?: '9:16' | '4:5' | '1:1';
  durationSeconds?: number;
  fps?: number;
  backgroundColor?: string;
  productLabel?: string;
  onProgress?: (progress: number, stage: string) => void;
}

/**
 * 3D Product Turntable MP4/WebM Exporter:
 * Renders a seamless 5-second looping 3D orbital product showcase video
 * (foreshortened perspective oscillation, floating levitation, dynamic rim-light
 * specular sweep, and studio floor contact shadow) encoded via MediaRecorder.
 */
export async function export3DMockupTurntableVideo(
  mockupImageSrc: string,
  options: TurntableVideoOptions = {}
): Promise<Blob> {
  const aspectPreset = options.aspect || '9:16';
  const defaultDims =
    aspectPreset === '9:16'
      ? { w: 1080, h: 1920 }
      : aspectPreset === '1:1'
        ? { w: 1080, h: 1080 }
        : { w: 1080, h: 1350 };
  const width = options.width || defaultDims.w;
  const height = options.height || defaultDims.h;
  const durationSeconds = options.durationSeconds || 5;
  const fps = options.fps || 30;
  const bg = options.backgroundColor || '#09090B';

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load mockup image for 3D turntable export'));
    el.src = mockupImageSrc;
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for turntable export');
  }

  const mimeType = getSupportedVideoMimeType('mp4');
  const stream = canvas.captureStream(fps);
  const recorder = createSafeMediaRecorder(stream, mimeType, 6_000_000);
  const chunks: BlobPart[] = [];
  const frameIntervalMs = 1000 / fps;

  return new Promise<Blob>((resolve, reject) => {
    let settled = false;
    const finishError = (err: unknown) => {
      if (settled) {
        return;
      }
      settled = true;
      stopMediaStreamTracks(stream);
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      } catch {
        // Ignore stop errors during teardown
      }
      reject(err);
    };

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };
    recorder.onerror = () => finishError(new Error('MediaRecorder failed during 3D turntable export'));
    recorder.onstop = () => {
      stopMediaStreamTracks(stream);
      if (settled) {
        return;
      }
      settled = true;
      const resolvedMime = (recorder.mimeType || mimeType).split(';')[0] || 'video/mp4';
      resolve(new Blob(chunks, { type: resolvedMime }));
    };

    recorder.start();
    const totalFrames = Math.max(1, Math.round(durationSeconds * fps));
    const recordingStartMs = performance.now();
    let frame = 0;

    const aspect = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
    const baseMax = Math.min(width, height) * 0.72;
    const drawW = aspect >= 1 ? baseMax : baseMax * aspect;
    const drawH = aspect >= 1 ? baseMax / aspect : baseMax;
    const rawOverlayCanvas = document.createElement('canvas');
    const overlayCanvas = rawOverlayCanvas !== canvas ? rawOverlayCanvas : null;
    if (overlayCanvas) {
      overlayCanvas.width = Math.max(1, Math.ceil(drawW));
      overlayCanvas.height = Math.max(1, Math.ceil(drawH));
    }
    const overlayCtx = overlayCanvas?.getContext('2d') ?? null;

    const step = () => {
      if (settled) {
        return;
      }
      if (frame >= totalFrames) {
        options.onProgress?.(1, 'Finalizing 3D turntable video...');
        setTimeout(() => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          } else {
            stopMediaStreamTracks(stream);
          }
        }, 180);
        return;
      }

      const t = frame / totalFrames;
      const theta = t * Math.PI * 2; // Seamless 360-radian loop
      const yawScaleX = 0.86 + 0.14 * Math.cos(theta); // Smooth 3D orbital yaw
      const floatY = Math.sin(theta) * 18; // Subtle studio levitation
      const tiltRad = Math.sin(theta) * 0.035;

      // Studio radial backdrop
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
      const radial = ctx.createRadialGradient(
        width * 0.5 + Math.sin(theta) * 90,
        height * 0.44,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.65
      );
      radial.addColorStop(0, 'rgba(212, 175, 55, 0.16)');
      radial.addColorStop(0.55, 'rgba(139, 92, 246, 0.06)');
      radial.addColorStop(1, 'rgba(9, 9, 11, 0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);

      // Dynamic floor contact shadow
      ctx.save();
      ctx.translate(width * 0.5, height * 0.82);
      ctx.scale(yawScaleX * 0.9, 0.22);
      const shadowGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, drawW * 0.55);
      shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
      shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, drawW * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Orbiting 3D mockup render + traveling specular rim-light sheen clipped to product alpha
      ctx.save();
      ctx.translate(width * 0.5, height * 0.47 + floatY);
      ctx.rotate(tiltRad);
      ctx.scale(yawScaleX, 1);
      if (overlayCanvas && overlayCtx && typeof overlayCtx.clearRect === 'function') {
        overlayCtx.globalCompositeOperation = 'source-over';
        overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        overlayCtx.drawImage(img, 0, 0, drawW, drawH);
        const sheenX = -drawW * 0.2 + t * drawW * 1.4;
        const sheen = overlayCtx.createLinearGradient(sheenX - 80, 0, sheenX + 80, drawH);
        sheen.addColorStop(0, 'rgba(255,255,255,0)');
        sheen.addColorStop(0.5, 'rgba(255,255,255,0.14)');
        sheen.addColorStop(1, 'rgba(255,255,255,0)');
        overlayCtx.globalCompositeOperation = 'source-atop';
        overlayCtx.fillStyle = sheen;
        overlayCtx.fillRect(0, 0, drawW, drawH);
        ctx.drawImage(overlayCanvas, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      }
      ctx.restore();

      if (options.productLabel) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.font = '700 22px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(options.productLabel.toUpperCase(), width * 0.5, height * 0.92);
        ctx.restore();
      }

      options.onProgress?.(frame / totalFrames, `Rendering 3D Turntable (${Math.round((frame / totalFrames) * 100)}%)`);
      frame++;
      const nextDeadlineMs = recordingStartMs + frame * frameIntervalMs;
      const delayMs = Math.max(0, nextDeadlineMs - performance.now());
      setTimeout(step, delayMs);
    };

    step();
  });
}
