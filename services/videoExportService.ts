/**
 * High-Performance Client-Side Video & Animation Exporter
 * Captures animated design frames and Smart Animate presentations to MP4/WebM video files using MediaRecorder.
 */

import { Layer, Artboard, AnimationSettings } from '../types';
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
import { motionAudioEngine } from '../utils/motion/motionAudioEngine';
import { muxMp4FromWebCodecs, type Mp4EncodedSample, type Mp4MuxAudioConfig } from '../utils/motion/mp4IsoMuxer';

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

  return preferredFormat === 'mp4' ? 'video/mp4' : 'video/webm';
}

export interface PreCachedLayerBitmap {
  layer: Layer;
  source: ImageBitmap | HTMLCanvasElement;
  isImageBitmap: boolean;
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
  scale: number
): void {
  for (const item of bitmaps) {
    const { layer, source: bmp, originX, originY, bitmapWidth, bitmapHeight } = item;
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
    if (Math.abs(m.rotationDeg) > 0.01) {
      targetCtx.rotate((m.rotationDeg * Math.PI) / 180);
    }
    if (Math.abs(m.scaleX - 1) > 0.002 || Math.abs(m.scaleY - 1) > 0.002) {
      targetCtx.scale(m.scaleX, m.scaleY);
    }
    targetCtx.drawImage(bmp, drawX, drawY, bitmapWidth, bitmapHeight);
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

    // Optional deterministic AAC-LC audio encoding from offline faded stereo AudioBuffer
    let audioMuxConfig: Mp4MuxAudioConfig | null = null;
    const audioTrack = params.artboard.motionSettings?.audioTrack;
    const AudioEncoderCtor = g.AudioEncoder;
    const AudioDataCtor = g.AudioData;

    if (
      params.includeAudio &&
      audioTrack &&
      !audioTrack.muted &&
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
          params.onProgress?.(0.88, 'Encoding stereo AAC soundtrack...');
          const renderedAudio = await motionAudioEngine.renderExportAudioBuffer(audioTrack, params.duration, 48000);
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
  } catch {
    try {
      if (videoEncoder.state !== 'closed') {
        videoEncoder.close();
      }
    } catch {
      // Ignore cleanup error
    }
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
    baseLayers.some((l) => hasAnyMotion(l.animation)) || hasArtboardMotion(artboard.motionSettings);
  const sharedFrameImageCache = new Map<string, HTMLImageElement>();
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

    if (preCachedBitmaps && targetCtx) {
      if (preBakedBgCanvas) {
        targetCtx.drawImage(preBakedBgCanvas, 0, 0, width, height);
      } else {
        targetCtx.fillStyle = resolvedBg;
        targetCtx.fillRect(0, 0, width, height);
      }
      drawPreCachedBitmapsFrame(targetCtx, preCachedBitmaps, currentTimeSec, duration, scale);
    } else {
      const animatedNodes = baseLayers.map((l) => layerToDesignNode(animateLayerAtTime(l, currentTimeSec, duration)));
      await exportToCanvas(renderTarget, animatedNodes, {
        format: 'png',
        scale,
        selectionOnly: false,
        background: true,
        backgroundColor: resolvedBg,
        textureOverlay: (artboard as any).textureOverlay || null,
        quality: 1,
        preloadedImageCache: sharedFrameImageCache,
      });
    }

    if (frameBufferCanvas) {
      const cam = evaluateCameraAtTime(artboard.motionSettings, currentTimeSec, duration);
      ctx.save();
      ctx.translate(width / 2 + cam.tx * scale, height / 2 + cam.ty * scale);
      if (Math.abs(cam.rotateDeg) > 0.001) {
        ctx.rotate((cam.rotateDeg * Math.PI) / 180);
      }
      ctx.scale(cam.scale, cam.scale);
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
      renderFrame: async (_frameIdx, currentTimeSec) => {
        await renderFrameToCanvas(currentTimeSec);
      },
    });
    if (webCodecsBlob && webCodecsBlob.size > 0) {
      disposePreCachedBitmaps(preCachedBitmaps);
      return webCodecsBlob;
    }
  }

  // FALLBACK PATH (WebM or browsers without WebCodecs): Pre-cached ImageBitmap + Web Audio MediaRecorder
  const audioTrack = artboard.motionSettings?.audioTrack;
  const exportAudio =
    options.includeAudio !== false && audioTrack && !audioTrack.muted
      ? await motionAudioEngine.createExportAudioTrack(audioTrack, duration)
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

    recorder.start();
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

  const mimeType = getSupportedVideoMimeType(options.format);
  const stream = canvas.captureStream(fps);
  const recorder = createSafeMediaRecorder(stream, mimeType, options.bitrate || 6_000_000);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const totalSlides = artboards.length;
  const totalDuration = totalSlides * slideDurationSeconds;
  const totalFrames = Math.round(totalDuration * fps);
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
    const sharedSlideImageCache = new Map<string, HTMLImageElement>();
    const overlayCanvas = document.createElement('canvas');
    overlayCanvas.width = width;
    overlayCanvas.height = height;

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
      const slideIndex = Math.min(totalSlides - 1, Math.floor(currentSec / slideDurationSeconds));
      const slideLocalSec = currentSec - slideIndex * slideDurationSeconds;
      const currentAb = artboards[slideIndex];
      const nextAb = slideIndex < totalSlides - 1 ? artboards[slideIndex + 1] : null;
      const nodes = (currentAb.layers || []).map((l) =>
        layerToDesignNode(animateLayerAtTime(l, slideLocalSec, slideDurationSeconds))
      );
      const currentBg = (currentAb as any).backgroundColor || options.backgroundColor || '#0f172a';

      const progress = frame / totalFrames;
      options.onProgress?.(progress, `Slide ${slideIndex + 1} of ${totalSlides} (${Math.round(progress * 100)}%)`);

      ctx.fillStyle = currentBg;
      ctx.fillRect(0, 0, width, height);

      await exportToCanvas(canvas, nodes, {
        format: 'png',
        scale,
        selectionOnly: false,
        background: true,
        backgroundColor: currentBg,
        textureOverlay: (currentAb as any).textureOverlay || null,
        quality: 1,
        preloadedImageCache: sharedSlideImageCache,
      });

      // Crossfade into the next slide during the transitionSeconds window
      if (nextAb && transitionSeconds > 0 && slideLocalSec >= slideDurationSeconds - transitionSeconds) {
        const transT = applyEasing(
          (slideLocalSec - (slideDurationSeconds - transitionSeconds)) / transitionSeconds,
          'ease-in-out'
        );
        const overlayCtx = overlayCanvas.getContext('2d');
        overlayCtx?.clearRect(0, 0, width, height);
        const nextNodes = (nextAb.layers || []).map((l) => layerToDesignNode(animateLayerAtTime(l, 0)));
        const nextBg = (nextAb as any).backgroundColor || options.backgroundColor || '#0f172a';
        await exportToCanvas(overlayCanvas, nextNodes, {
          format: 'png',
          scale,
          selectionOnly: false,
          background: true,
          backgroundColor: nextBg,
          textureOverlay: (nextAb as any).textureOverlay || null,
          quality: 1,
          preloadedImageCache: sharedSlideImageCache,
        });
        ctx.save();
        ctx.globalAlpha = transT;
        ctx.drawImage(overlayCanvas, 0, 0);
        ctx.restore();
      }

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
  const width = options.width || 1080;
  const height = options.height || 1350;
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
    const sharedSlideImageCache = new Map<string, HTMLImageElement>();
    const overlayCanvas = document.createElement('canvas');
    overlayCanvas.width = width;
    overlayCanvas.height = height;

    const aspect = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
    const baseMax = Math.min(width, height) * 0.72;
    const drawW = aspect >= 1 ? baseMax : baseMax * aspect;
    const drawH = aspect >= 1 ? baseMax / aspect : baseMax;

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

      // Orbiting 3D mockup render + traveling specular rim-light sheen
      ctx.save();
      ctx.translate(width * 0.5, height * 0.47 + floatY);
      ctx.rotate(tiltRad);
      ctx.scale(yawScaleX, 1);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

      const sheenX = -drawW * 0.7 + t * drawW * 1.4;
      const sheen = ctx.createLinearGradient(sheenX - 80, -drawH / 2, sheenX + 80, drawH / 2);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.14)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = sheen;
      ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      options.onProgress?.(frame / totalFrames, `Rendering 3D Turntable (${Math.round((frame / totalFrames) * 100)}%)`);
      frame++;
      const nextDeadlineMs = recordingStartMs + frame * frameIntervalMs;
      const delayMs = Math.max(0, nextDeadlineMs - performance.now());
      setTimeout(step, delayMs);
    };

    step();
  });
}
