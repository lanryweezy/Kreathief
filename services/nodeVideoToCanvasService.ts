/**
 * nodeVideoToCanvasService.ts
 * "Send Video Shot to Studio Canvas" Bridge from /node to /editor (Task 10)
 *
 * Converts a generated AI video node output (`cinema-video`, `start-end-bridge`, `video-edit-o1`)
 * into a ready-to-edit Kreathief Studio artboard with:
 *  - The clip mounted as a Timeline-synced `ArtboardVideoBackdrop` (with subtle contrast scrim)
 *  - Editable Headline, Subheadline/Badge, and Brand CTA button layers pre-placed strictly
 *    inside TikTok / IG Reels / YT Shorts safe zones
 *  - Instant Timeline playback settings + optional session handoff across routes
 */

import { v4 as uuidv4 } from '../utils/uuid';
import type { Artboard, Layer, ShapeLayer, TextLayer } from '../types';
import { createArtboardVideoBackdrop } from '../utils/motion/videoBackdropSync';

export const VIDEO_HANDOFF_STORAGE_KEY = 'kreathief_pending_node_video_handoff_v1';

export interface NodeVideoToCanvasPayload {
  videoUrl: string;
  posterSrc?: string;
  name?: string;
  model?: string;
  durationSec?: number;
  aspectRatio?: '9:16' | '16:9' | '1:1' | '4:5' | string;
  hasNativeAudio?: boolean;
  prompt?: string;
  headline?: string;
  subheadline?: string;
  ctaText?: string;
  brandPrimaryColor?: string;
  brandTextColor?: string;
  brandFontFamily?: string;
}

export interface BuiltEditableVideoArtboard {
  artboard: Artboard;
  width: number;
  height: number;
  durationSec: number;
}

export function resolveCanvasDimensionsForAspectRatio(aspectRatio?: string): { width: number; height: number } {
  switch (aspectRatio) {
    case '16:9':
      return { width: 1920, height: 1080 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '4:5':
      return { width: 1080, height: 1350 };
    case '9:16':
    default:
      return { width: 1080, height: 1920 };
  }
}

/**
 * Extracts a short punchy headline from a cinema prompt if the user did not supply custom copy.
 */
function deriveHeadlineFromPrompt(prompt?: string): string {
  const clean = String(prompt || '')
    .replace(/camera direction:.*$/i, '')
    .replace(/[^a-zA-Z0-9\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) {
    return 'NEW CINEMA DROP';
  }
  const words = clean.split(' ').slice(0, 4).join(' ');
  return words.toUpperCase();
}

/**
 * Builds a complete editable Kreathief Artboard with the AI video clip as a synced background
 * video track and editable Headline + Brand CTA layers positioned strictly inside TikTok/Reels safe zones.
 *
 * TikTok/Reels 9:16 (1080x1920) safe margins:
 * - Top status/following bar: 0..240px (content starts >= 250px)
 * - Right engagement rail: x > 920px (content fits within x: 80..900px or centered width <= 840px)
 * - Bottom caption/audio bar: 1460..1920px (CTA sits cleanly at y: 1290..1410px)
 */
export function buildEditableVideoReelArtboard(
  payload: NodeVideoToCanvasPayload,
  opts: { targetX?: number } = {}
): BuiltEditableVideoArtboard {
  const { width, height } = resolveCanvasDimensionsForAspectRatio(payload.aspectRatio);
  const isVerticalReel = height > width;
  const durationSec = Math.max(4, Math.min(30, Math.round(payload.durationSec || 5)));
  const primaryColor = payload.brandPrimaryColor || '#F59E0B';
  const headlineFont = payload.brandFontFamily || 'Montserrat';
  const headlineText = (payload.headline || deriveHeadlineFromPrompt(payload.prompt)).trim();
  const subText = (payload.subheadline || 'EDITABLE STUDIO OVERLAY').trim();
  const ctaText = (payload.ctaText || 'TAP TO EXPLORE').trim();

  // Safe-zone coordinates scaled cleanly for 9:16, 4:5, 1:1, and 16:9
  const safeContentW = Math.round(isVerticalReel ? width * 0.78 : width * 0.72);
  const safeLeftX = isVerticalReel ? Math.round((width - safeContentW) * 0.42) : Math.round((width - safeContentW) / 2);

  const badgeY = Math.round(isVerticalReel ? height * 0.145 : height * 0.12); // 278px on 1920h (>= 250px safe)
  const headlineY = Math.round(isVerticalReel ? height * 0.19 : height * 0.2); // 365px on 1920h
  const ctaW = Math.round(Math.min(540, safeContentW * 0.72));
  const ctaH = Math.round(isVerticalReel ? 96 : 80);
  const ctaX = Math.round(safeLeftX + (safeContentW - ctaW) / 2);
  const ctaY = Math.round(isVerticalReel ? height * 0.69 : height * 0.76); // 1325px on 1920h (above 1460px safe bottom)

  const badgeLayer: TextLayer = {
    id: uuidv4(),
    type: 'text',
    name: 'Safe-Zone Eyebrow Badge',
    text: subText,
    x: safeLeftX,
    y: badgeY,
    width: safeContentW,
    height: 52,
    rotation: 0,
    opacity: 0.95,
    locked: false,
    visible: true,
    fontSize: isVerticalReel ? 28 : 24,
    fontFamily: 'Inter',
    fontWeight: '800',
    fontStyle: 'normal',
    textDecoration: 'none',
    textTransform: 'uppercase',
    color: primaryColor,
    textAlign: 'center',
    letterSpacing: 4,
    lineHeight: 1.2,
    shadow: { color: 'rgba(0,0,0,0.75)', blur: 12, offsetX: 0, offsetY: 3 },
    animation: {
      type: 'slide',
      direction: 'down',
      duration: 0.55,
      delay: 0.1,
      easing: 'expo-out',
      iterationCount: 1,
      exit: { type: 'fade', duration: 0.4, easing: 'ease-in' },
    },
  };

  const headlineLayer: TextLayer = {
    id: uuidv4(),
    type: 'text',
    name: 'Editable Reel Headline',
    text: headlineText,
    x: safeLeftX,
    y: headlineY,
    width: safeContentW,
    height: isVerticalReel ? 240 : 180,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: isVerticalReel ? 84 : 72,
    fontFamily: headlineFont,
    fontWeight: '900',
    fontStyle: 'normal',
    textDecoration: 'none',
    textTransform: 'uppercase',
    color: payload.brandTextColor || '#FFFFFF',
    textAlign: 'center',
    lineHeight: 1.05,
    letterSpacing: -1,
    shadow: { color: 'rgba(0,0,0,0.85)', blur: 24, offsetX: 0, offsetY: 6 },
    animation: {
      type: 'slide',
      direction: 'up',
      duration: 0.7,
      delay: 0.25,
      easing: 'spring',
      iterationCount: 1,
      textKinetic: 'word-pop',
      exit: { type: 'fade', duration: 0.45, easing: 'ease-in' },
    },
  };

  const ctaBgLayer: ShapeLayer = {
    id: uuidv4(),
    type: 'rectangle',
    name: 'Brand CTA Pill',
    x: ctaX,
    y: ctaY,
    width: ctaW,
    height: ctaH,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: primaryColor,
    cornerRadius: Math.round(ctaH / 2),
    shadow: { color: 'rgba(0,0,0,0.55)', blur: 20, offsetX: 0, offsetY: 8 },
    animation: {
      type: 'zoom',
      direction: 'in',
      duration: 0.55,
      delay: 0.65,
      easing: 'back-out',
      iterationCount: 1,
      loop: { type: 'pulse', duration: 1.8, intensity: 0.45 },
      exit: { type: 'fade', duration: 0.4, easing: 'ease-in' },
    },
  };

  const ctaLabelLayer: TextLayer = {
    id: uuidv4(),
    type: 'text',
    name: 'Brand CTA Label',
    text: ctaText,
    x: ctaX,
    y: ctaY + Math.round((ctaH - 44) / 2),
    width: ctaW,
    height: 44,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: isVerticalReel ? 32 : 28,
    fontFamily: 'Inter',
    fontWeight: '900',
    fontStyle: 'normal',
    textDecoration: 'none',
    textTransform: 'uppercase',
    color: '#0A0A0C',
    textAlign: 'center',
    letterSpacing: 1.5,
    lineHeight: 1.2,
    animation: {
      type: 'zoom',
      direction: 'in',
      duration: 0.55,
      delay: 0.65,
      easing: 'back-out',
      iterationCount: 1,
      loop: { type: 'pulse', duration: 1.8, intensity: 0.45 },
      exit: { type: 'fade', duration: 0.4, easing: 'ease-in' },
    },
  };

  const layers: Layer[] = [badgeLayer, headlineLayer, ctaBgLayer, ctaLabelLayer];

  const videoBackdrop = createArtboardVideoBackdrop({
    videoUrl: payload.videoUrl,
    posterUrl: payload.posterSrc,
    name: payload.name || 'Cinema Video Shot',
    model: payload.model,
    duration: durationSec,
    muted: !payload.hasNativeAudio,
    vignetteOverlay: 0.22,
  });

  const artboard: Artboard = {
    id: uuidv4(),
    name: payload.name || 'Cinema Video Shot (Editable)',
    x: opts.targetX ?? 0,
    y: 0,
    width,
    height,
    backgroundColor: '#0A0A0C',
    layers,
    motionSettings: {
      camera: 'static',
      overlay: 'none',
      bpm: 124,
      socialSafeZone: isVerticalReel ? 'reels' : 'none',
      videoBackdrop,
    },
  };

  return { artboard, width, height, durationSec };
}

/**
 * Extracts a normalized NodeVideoToCanvasPayload from any NodeGraph export output object,
 * or returns null when the output is a regular static image (not a video shot).
 */
export function extractNodeVideoPayload(
  result: Record<string, any> | null | undefined
): NodeVideoToCanvasPayload | null {
  if (!result || typeof result !== 'object') {
    return null;
  }
  const vid = result.video || (result.canvas?.isVideo ? result.canvas : null);
  const videoUrl = typeof vid === 'string' ? vid : vid?.src;
  if (!videoUrl || typeof videoUrl !== 'string') {
    return null;
  }
  return {
    videoUrl,
    posterSrc: vid?.posterSrc || result.canvas?.posterSrc,
    name: result.canvas?.name || vid?.name || 'Cinema Video Shot',
    model: vid?.model || result.canvas?.model,
    durationSec: Number(vid?.durationSec || result.canvas?.durationSec || 5),
    aspectRatio: vid?.aspectRatio || result.canvas?.aspectRatio || '9:16',
    hasNativeAudio: Boolean(vid?.hasNativeAudio || result.canvas?.hasNativeAudio),
    prompt: vid?.prompt || result.canvas?.prompt,
  };
}

/**
 * Stages a video handoff payload in sessionStorage for cross-route /node -> /editor transitions.
 */
export function stageVideoShotForEditor(payload: NodeVideoToCanvasPayload): boolean {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return false;
  }
  try {
    window.sessionStorage.setItem(VIDEO_HANDOFF_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Consumes and clears any staged /node video shot payload when /editor mounts.
 */
export function consumeStagedVideoShotForEditor(): NodeVideoToCanvasPayload | null {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(VIDEO_HANDOFF_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    window.sessionStorage.removeItem(VIDEO_HANDOFF_STORAGE_KEY);
    const parsed = JSON.parse(raw) as NodeVideoToCanvasPayload;
    return parsed?.videoUrl ? parsed : null;
  } catch {
    return null;
  }
}
