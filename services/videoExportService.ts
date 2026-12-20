/**
 * High-Performance Client-Side Video & Animation Exporter
 * Captures animated design frames and Smart Animate presentations to MP4/WebM video files using MediaRecorder.
 */

import { Layer, Artboard, AnimationSettings } from '../types';
import { exportDesignToImage, exportToCanvas, layerToDesignNode } from './exportService';

function applyEasing(t: number, easing: AnimationSettings['easing'] = 'ease-out'): number {
  let x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x;
    case 'ease-in-out':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) {
        return n1 * x * x;
      }
      if (x < 2 / d1) {
        return n1 * (x -= 1.5 / d1) * x + 0.75;
      }
      if (x < 2.5 / d1) {
        return n1 * (x -= 2.25 / d1) * x + 0.9375;
      }
      return n1 * (x -= 2.625 / d1) * x + 0.984375;
    }
    case 'ease-out':
    default:
      return 1 - Math.pow(1 - x, 3);
  }
}

function animateLayerAtTime(layer: Layer, timeSec: number): Layer {
  const anim = layer.animation;
  if (!anim || anim.type === 'none') {
    return layer;
  }

  const duration = Math.max(0.1, anim.duration || 0.8);
  const delay = Math.max(0, anim.delay || 0);
  const elapsed = timeSec - delay;

  if (elapsed < 0) {
    // Before entrance animation starts, keep entrance types hidden
    if (anim.type === 'fade' || anim.type === 'slide' || anim.type === 'zoom') {
      return { ...layer, opacity: 0 };
    }
    return layer;
  }

  const rawProgress =
    anim.iterationCount === 'infinite' ? (elapsed % duration) / duration : Math.min(1, elapsed / duration);
  const p = applyEasing(rawProgress, anim.easing);
  const baseOpacity = layer.opacity ?? 1;
  const intensity = anim.intensity ?? 1;

  switch (anim.type) {
    case 'fade':
      return { ...layer, opacity: baseOpacity * p };
    case 'slide': {
      const dist = 120 * intensity * (1 - p);
      const dx = anim.direction === 'left' ? dist : anim.direction === 'right' ? -dist : 0;
      const dy = anim.direction === 'down' ? -dist : anim.direction === 'left' || anim.direction === 'right' ? 0 : dist;
      return { ...layer, x: layer.x + dx, y: layer.y + dy, opacity: baseOpacity * Math.min(1, p * 1.4) };
    }
    case 'zoom': {
      const scale = 0.65 + 0.35 * p;
      const nw = layer.width * scale;
      const nh = layer.height * scale;
      return {
        ...layer,
        x: layer.x + (layer.width - nw) / 2,
        y: layer.y + (layer.height - nh) / 2,
        width: nw,
        height: nh,
        opacity: baseOpacity * p,
      };
    }
    case 'rotate':
      return { ...layer, rotation: (layer.rotation || 0) + (anim.angle ?? 360) * p };
    case 'bounce': {
      const jump = Math.abs(Math.sin(rawProgress * Math.PI * 2)) * 28 * intensity * (1 - rawProgress * 0.4);
      return { ...layer, y: layer.y - jump };
    }
    case 'pulse': {
      const pulseScale = 1 + Math.sin(rawProgress * Math.PI * 2) * 0.08 * intensity;
      const nw = layer.width * pulseScale;
      const nh = layer.height * pulseScale;
      return {
        ...layer,
        x: layer.x + (layer.width - nw) / 2,
        y: layer.y + (layer.height - nh) / 2,
        width: nw,
        height: nh,
      };
    }
    case 'shake':
      return { ...layer, x: layer.x + Math.sin(rawProgress * Math.PI * 6) * 14 * intensity * (1 - rawProgress) };
    case 'float':
      return { ...layer, y: layer.y + Math.sin(elapsed * 2.2) * 16 * intensity };
    default:
      return layer;
  }
}

export interface VideoExportOptions {
  fps?: number; // 30 or 60
  durationSeconds?: number; // total duration
  format?: 'webm' | 'mp4';
  bitrate?: number; // bits per second, e.g. 5_000_000 (5 Mbps)
  onProgress?: (progress: number, stage: string) => void;
  scale?: number;
  backgroundColor?: string;
}

/**
 * Checks supported video mime types in the current browser, preferring the requested container format.
 */
export function getSupportedVideoMimeType(preferredFormat?: 'webm' | 'mp4'): string {
  const mp4Types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'];
  const webmTypes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8,opus', 'video/webm'];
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
  const hasAnimatedLayers = baseLayers.some((l) => l.animation && l.animation.type && l.animation.type !== 'none');
  const sharedFrameImageCache = new Map<string, HTMLImageElement>();

  // If no layers have keyframe animations, capture a single true-WYSIWYG canvas frame via
  // exportDesignToImage so fonts, effects, masks, and WebP images are 100% pixel-identical.
  let staticFrameImg: HTMLImageElement | null = null;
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

    recorder.onerror = (err) => {
      finishError(err);
    };

    recorder.start();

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
            stopMediaStreamTracks(stream);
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

      // Clear & render frame onto the MediaRecorder canvas
      ctx.fillStyle = resolvedBg;
      ctx.fillRect(0, 0, width, height);

      if (staticFrameImg) {
        ctx.drawImage(staticFrameImg, 0, 0, width, height);
      } else {
        const animatedNodes = baseLayers.map((l) => layerToDesignNode(animateLayerAtTime(l, currentTimeSec)));
        await exportToCanvas(canvas, animatedNodes, {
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
      const nodes = (currentAb.layers || []).map((l) => layerToDesignNode(animateLayerAtTime(l, slideLocalSec)));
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
