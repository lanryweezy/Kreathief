/**
 * videoBackdropSync.ts
 * Unified deterministic video frame-sync & Canvas2D drawing engine shared between:
 *  - Live 60fps Canvas (`SyncedVideoElement.tsx`, `CanvasRenderer.tsx`, `LayerItems.tsx`)
 *  - Deterministic MP4 / WebM Compositor (`videoExportService.ts`)
 */

import { v4 as uuidv4 } from '../uuid';
import type { Artboard, ArtboardVideoBackdrop, ImageLayer, Layer } from '../../types';

export interface VideoSyncTimingOptions {
  startOffset?: number;
  playbackRate?: number;
  loop?: boolean;
  videoDuration?: number;
}

/**
 * Pure deterministic timestamp calculator mapping timeline `timeSec` into a source video timestamp.
 */
export function computeSyncedVideoTime(timelineSec: number, opts: VideoSyncTimingOptions = {}): number {
  const safeTimeline = Number.isFinite(timelineSec) ? Math.max(0, timelineSec) : 0;
  const startOffset = Number.isFinite(opts.startOffset) ? Math.max(0, Number(opts.startOffset)) : 0;
  const rate = Number.isFinite(opts.playbackRate) ? Math.max(0.25, Math.min(4, Number(opts.playbackRate))) : 1;
  const rawTime = startOffset + safeTimeline * rate;

  const duration =
    typeof opts.videoDuration === 'number' && Number.isFinite(opts.videoDuration) && opts.videoDuration > 0.05
      ? opts.videoDuration
      : undefined;

  if (!duration) {
    return Number(rawTime.toFixed(4));
  }

  const shouldLoop = opts.loop !== false;
  if (shouldLoop) {
    const wrapped = rawTime % duration;
    return Number(Math.max(0, Math.min(duration - 0.01, wrapped)).toFixed(4));
  }

  return Number(Math.max(0, Math.min(duration - 0.02, rawTime)).toFixed(4));
}

export interface VideoDrawRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

/**
 * Computes exact source/destination rectangles for drawing a video frame into a target box
 * using `cover`, `contain`, or `fill` without aspect-ratio distortion.
 */
export function computeVideoDrawRect(
  videoWidth: number,
  videoHeight: number,
  destX: number,
  destY: number,
  destWidth: number,
  destHeight: number,
  fit: 'cover' | 'contain' | 'fill' = 'cover'
): VideoDrawRect {
  const vw = Math.max(1, videoWidth || destWidth || 1);
  const vh = Math.max(1, videoHeight || destHeight || 1);
  const dw = Math.max(1, destWidth || 1);
  const dh = Math.max(1, destHeight || 1);

  if (fit === 'fill') {
    return { sx: 0, sy: 0, sw: vw, sh: vh, dx: destX, dy: destY, dw, dh };
  }

  const videoAspect = vw / vh;
  const destAspect = dw / dh;

  if (fit === 'contain') {
    if (videoAspect > destAspect) {
      const renderedH = dw / videoAspect;
      return {
        sx: 0,
        sy: 0,
        sw: vw,
        sh: vh,
        dx: destX,
        dy: destY + (dh - renderedH) / 2,
        dw,
        dh: renderedH,
      };
    }
    const renderedW = dh * videoAspect;
    return {
      sx: 0,
      sy: 0,
      sw: vw,
      sh: vh,
      dx: destX + (dw - renderedW) / 2,
      dy: destY,
      dw: renderedW,
      dh,
    };
  }

  // Default: 'cover' (center-crop source video to fill destination box cleanly)
  if (videoAspect > destAspect) {
    const cropW = vh * destAspect;
    return {
      sx: (vw - cropW) / 2,
      sy: 0,
      sw: cropW,
      sh: vh,
      dx: destX,
      dy: destY,
      dw,
      dh,
    };
  }
  const cropH = vw / destAspect;
  return {
    sx: 0,
    sy: (vh - cropH) / 2,
    sw: vw,
    sh: cropH,
    dx: destX,
    dy: destY,
    dw,
    dh,
  };
}

export function isVideoImageLayer(layer: Layer | null | undefined): layer is ImageLayer & { videoSrc: string } {
  return Boolean(layer && layer.type === 'image' && typeof layer.videoSrc === 'string' && layer.videoSrc.trim());
}

export function hasArtboardVideoContent(artboard: Artboard | null | undefined): boolean {
  if (!artboard) {
    return false;
  }
  if (artboard.motionSettings?.videoBackdrop?.src) {
    return true;
  }
  return (artboard.layers || []).some((l) => l.visible !== false && isVideoImageLayer(l));
}

/**
 * Collects every unique active video URL used by an artboard (backdrop + visible video layers).
 */
export function collectArtboardVideoUrls(artboard: Artboard): string[] {
  const urls = new Set<string>();
  const backdropSrc = artboard.motionSettings?.videoBackdrop?.src?.trim();
  if (backdropSrc) {
    urls.add(backdropSrc);
  }
  for (const l of artboard.layers || []) {
    if (l.visible !== false && isVideoImageLayer(l)) {
      urls.add(l.videoSrc.trim());
    }
  }
  return Array.from(urls);
}

/**
 * Preloads a hidden HTMLVideoElement ready for deterministic Canvas2D frame extraction during MP4 export.
 */
export async function preloadVideoElement(src: string, timeoutMs = 15_000): Promise<HTMLVideoElement | null> {
  if (typeof document === 'undefined' || !src?.trim()) {
    return null;
  }

  return new Promise<HTMLVideoElement | null>((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    let settled = false;
    const done = (result: HTMLVideoElement | null) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      video.onloadeddata = null;
      video.oncanplay = null;
      video.onerror = null;
      resolve(result);
    };

    const timer = setTimeout(() => {
      done(video.readyState >= 2 ? video : null);
    }, timeoutMs);

    video.onloadeddata = () => done(video);
    video.oncanplay = () => done(video);
    video.onerror = () => done(null);

    try {
      video.src = src;
      video.load();
    } catch {
      done(null);
    }
  });
}

/**
 * Deterministically seeks an HTMLVideoElement to `targetSec` and waits for the decoded frame (`seeked`).
 */
export async function seekVideoDeterministically(
  video: HTMLVideoElement,
  targetSec: number,
  timeoutMs = 1500
): Promise<void> {
  if (!video || !Number.isFinite(targetSec)) {
    return;
  }
  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
  const clamped = duration ? Math.max(0, Math.min(duration - 0.015, targetSec)) : Math.max(0, targetSec);

  if (Math.abs((video.currentTime || 0) - clamped) <= 0.012 && video.readyState >= 2) {
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      video.removeEventListener('seeked', finish);
      video.removeEventListener('error', finish);
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    video.addEventListener('seeked', finish, { once: true });
    video.addEventListener('error', finish, { once: true });
    try {
      video.currentTime = clamped;
    } catch {
      finish();
    }
  });
}

/**
 * Draws a preloaded HTMLVideoElement frame onto a 2D canvas context with exact fit, flip,
 * rounded corners, opacity, and optional contrast scrim.
 */
export function drawVideoFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  destX: number,
  destY: number,
  destWidth: number,
  destHeight: number,
  opts: {
    fit?: 'cover' | 'contain' | 'fill';
    opacity?: number;
    cornerRadius?: number;
    maskPath?: string;
    maskScale?: number;
    flipX?: boolean;
    flipY?: boolean;
    vignetteOverlay?: number;
  } = {}
): boolean {
  if (!ctx || !video || video.readyState < 2) {
    return false;
  }
  const vw = video.videoWidth || destWidth;
  const vh = video.videoHeight || destHeight;
  if (vw <= 0 || vh <= 0) {
    return false;
  }

  const rect = computeVideoDrawRect(vw, vh, destX, destY, destWidth, destHeight, opts.fit || 'cover');
  ctx.save();

  if (typeof opts.opacity === 'number' && Number.isFinite(opts.opacity)) {
    ctx.globalAlpha *= Math.max(0, Math.min(1, opts.opacity));
  }

  const trimmedMaskPath = typeof opts.maskPath === 'string' ? opts.maskPath.trim() : '';
  if (trimmedMaskPath && typeof Path2D === 'function') {
    try {
      const maskScale =
        typeof opts.maskScale === 'number' && Number.isFinite(opts.maskScale) && opts.maskScale > 0
          ? opts.maskScale
          : 1;
      const clipPath = new Path2D(trimmedMaskPath);
      ctx.translate(destX, destY);
      if (Math.abs(maskScale - 1) > 0.001) {
        ctx.scale(maskScale, maskScale);
      }
      ctx.clip(clipPath);
      if (Math.abs(maskScale - 1) > 0.001) {
        ctx.scale(1 / maskScale, 1 / maskScale);
      }
      ctx.translate(-destX, -destY);
    } catch {
      // Fallback gracefully if malformed SVG path
    }
  } else {
    const radius = Math.max(0, Math.min(opts.cornerRadius || 0, destWidth / 2, destHeight / 2));
    if (radius > 0.5) {
      ctx.beginPath();
      ctx.moveTo(destX + radius, destY);
      ctx.lineTo(destX + destWidth - radius, destY);
      ctx.quadraticCurveTo(destX + destWidth, destY, destX + destWidth, destY + radius);
      ctx.lineTo(destX + destWidth, destY + destHeight - radius);
      ctx.quadraticCurveTo(destX + destWidth, destY + destHeight, destX + destWidth - radius, destY + destHeight);
      ctx.lineTo(destX + radius, destY + destHeight);
      ctx.quadraticCurveTo(destX, destY + destHeight, destX, destY + destHeight - radius);
      ctx.lineTo(destX, destY + radius);
      ctx.quadraticCurveTo(destX, destY, destX + radius, destY);
      ctx.closePath();
      ctx.clip();
    }
  }

  if (opts.flipX || opts.flipY) {
    ctx.translate(destX + destWidth / 2, destY + destHeight / 2);
    ctx.scale(opts.flipX ? -1 : 1, opts.flipY ? -1 : 1);
    ctx.translate(-(destX + destWidth / 2), -(destY + destHeight / 2));
  }

  try {
    ctx.drawImage(video, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
  } catch {
    ctx.restore();
    return false;
  }

  const scrim = opts.vignetteOverlay ?? 0;
  if (scrim > 0.01) {
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.max(0, Math.min(0.75, scrim))})`;
    ctx.fillRect(destX, destY, destWidth, destHeight);
  }

  ctx.restore();
  return true;
}

export function disposePreloadedVideos(videoMap: Map<string, HTMLVideoElement>): void {
  for (const video of videoMap.values()) {
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // Ignore cleanup errors
    }
  }
  videoMap.clear();
}

/**
 * Helper to create a clean full-bleed or positioned Video Layer (ImageLayer with `videoSrc`)
 * that sits behind Kreathief typography, logos, 3D cutouts, and CTA badges.
 */
export function createVideoBackdropLayer(params: {
  videoUrl: string;
  posterUrl?: string;
  name?: string;
  width: number;
  height: number;
  duration?: number;
  muted?: boolean;
  loop?: boolean;
  isBackdrop?: boolean;
}): ImageLayer {
  return {
    id: uuidv4(),
    type: 'image',
    name: params.name || 'AI Cinema Video Backdrop',
    src: params.posterUrl || '',
    videoSrc: params.videoUrl,
    videoLoop: params.loop !== false,
    videoMuted: params.muted !== false,
    videoVolume: params.muted === false ? 0.9 : 0,
    videoStartOffset: 0,
    videoDuration: params.duration || 5,
    videoPlaybackRate: 1,
    isVideoBackdrop: params.isBackdrop !== false,
    x: 0,
    y: 0,
    width: params.width,
    height: params.height,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
  };
}

/**
 * Helper to build an ArtboardVideoBackdrop config object for `artboard.motionSettings.videoBackdrop`.
 */
export function createArtboardVideoBackdrop(params: {
  videoUrl: string;
  posterUrl?: string;
  name?: string;
  model?: string;
  duration?: number;
  muted?: boolean;
  vignetteOverlay?: number;
}): ArtboardVideoBackdrop {
  return {
    id: `vbg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    src: params.videoUrl,
    posterSrc: params.posterUrl,
    name: params.name || 'AI Cinema Backdrop',
    model: params.model,
    duration: params.duration || 5,
    startOffset: 0,
    loop: true,
    muted: params.muted !== false,
    volume: params.muted === false ? 0.9 : 0,
    opacity: 1,
    fit: 'cover',
    playbackRate: 1,
    vignetteOverlay: params.vignetteOverlay ?? 0,
  };
}
