import { v4 as uuidv4 } from './uuid';
import type { ImageLayer, Layer, ShapeLayer } from '../types';
import { createTalkingPresenterPipLayer } from '../services/falAvatarService';

export type SmartPhotoApertureShape = 'circle' | 'arch' | 'shield' | 'rounded-rect';

export interface SmartPhotoApertureSpec {
  shape: SmartPhotoApertureShape;
  /** Horizontal inset fraction per side (0.11 = 11% left & 11% right -> 78% width) */
  insetX: number;
  /** Vertical inset fraction per side */
  insetY: number;
  /** Optional vertical center offset ratio */
  offsetY: number;
  cornerRadiusRatio?: number;
  pathData?: string;
  viewBox?: string;
}

const HOLLOW_FRAME_STRONG_RE =
  /\b(pastor[-_\s]?frame|minister[-_\s]?frame|portrait[-_\s]?frame|dj[-_\s]?neon[-_\s]?ring|neon[-_\s]?ring[-_\s]?frame|rave[-_\s]?frame|barbed[-_\s]?chrome[-_\s]?frame|photo[-_\s]?frame|picture[-_\s]?frame|circular[-_\s]?frame|arched[-_\s]?frame|shield[-_\s]?frame)\b/i;

const HOLLOW_FRAME_FALLBACK_RE = /\b(frame|ring frame|portrait ring|wreath frame|mirror frame)\b/i;
const EXCLUDED_NON_FRAME_RE = /\b(wireframe|keyframe|frame rate|eyeglasses|glasses|sunglasses|bicycle|bike|truss)\b/i;

const CIRCLE_FRAME_RE = /\b(circle|circular|ring|round|halo|wreath|oval)\b/i;
const ARCH_FRAME_RE = /\b(arch|arched|cathedral|window|doorway|dome)\b/i;
const SHIELD_FRAME_RE = /\b(shield|crest|emblem|badge)\b/i;

/**
 * Returns true when an ImageLayer represents a hollow 3D frame (e.g., Gold Circular Minister
 * Frame, Gold Arched Frame, Neon DJ Ring Frame, Chrome Rave Frame) that can act as a
 * drag-and-drop Smart Photo Mask Slot.
 */
export function isHollowSmartPhotoFrame(
  layer:
    | Layer
    | Partial<{ type?: string; name?: string; src?: string; id?: string; videoSrc?: string }>
    | null
    | undefined
): boolean {
  if (!layer || layer.type !== 'image') {
    return false;
  }
  const img = layer as Partial<Pick<ImageLayer, 'id' | 'name' | 'src' | 'videoSrc'>>;
  if (img.id?.startsWith('smart_slot_photo_') || Boolean(img.videoSrc?.trim())) {
    return false;
  }
  const haystack = `${img.id || ''} ${img.name || ''} ${img.src || ''}`;
  if (EXCLUDED_NON_FRAME_RE.test(haystack)) {
    return false;
  }
  if (HOLLOW_FRAME_STRONG_RE.test(haystack)) {
    return true;
  }
  return HOLLOW_FRAME_FALLBACK_RE.test(haystack);
}

/**
 * Computes the normalized inner aperture geometry for a hollow 3D frame so a dropped
 * portrait clips snugly inside the 3D rim with zero edge gaps or bleed.
 */
export function getSmartFrameApertureSpec(
  layer: Partial<Pick<ImageLayer, 'name' | 'src' | 'id'>>
): SmartPhotoApertureSpec {
  const haystack = `${layer.id || ''} ${layer.name || ''} ${layer.src || ''}`;

  if (CIRCLE_FRAME_RE.test(haystack)) {
    return {
      shape: 'circle',
      insetX: 0.11,
      insetY: 0.11,
      offsetY: 0,
    };
  }

  if (ARCH_FRAME_RE.test(haystack)) {
    return {
      shape: 'arch',
      insetX: 0.12,
      insetY: 0.1,
      offsetY: 0.01,
      pathData: 'M 8,100 L 8,44 A 42,42 0 0 1 92,44 L 92,100 Z',
      viewBox: '0 0 100 100',
    };
  }

  if (SHIELD_FRAME_RE.test(haystack)) {
    return {
      shape: 'shield',
      insetX: 0.13,
      insetY: 0.11,
      offsetY: -0.01,
      pathData: 'M 50,4 L 92,20 L 88,58 C 84,78 68,90 50,96 C 32,90 16,78 12,58 L 8,20 Z',
      viewBox: '0 0 100 100',
    };
  }

  return {
    shape: 'rounded-rect',
    insetX: 0.11,
    insetY: 0.11,
    offsetY: 0,
    cornerRadiusRatio: 0.08,
  };
}

export function getSlottedPhotoLayerId(frameLayerId: string): string {
  return `smart_slot_photo_${frameLayerId}`;
}

/**
 * Builds the clipped ShapeLayer (with `imageFill` fit='cover') positioned precisely inside
 * a hollow 3D frame's aperture. Placing this layer immediately behind the 3D frame causes
 * the ornate 3D rim to overlap the photo edge cleanly on both live canvas and WYSIWYG export.
 */
export function buildSlottedPhotoLayerForFrame(
  frameLayer: ImageLayer,
  photoSrc: string,
  photoName?: string
): ShapeLayer {
  const spec = getSmartFrameApertureSpec(frameLayer);
  const innerWidth = Math.max(24, Math.round(frameLayer.width * (1 - spec.insetX * 2)));
  const innerHeight = Math.max(24, Math.round(frameLayer.height * (1 - spec.insetY * 2)));
  const innerX = Math.round(frameLayer.x + (frameLayer.width - innerWidth) / 2);
  const innerY = Math.round(frameLayer.y + (frameLayer.height - innerHeight) / 2 + frameLayer.height * spec.offsetY);

  const shapeType: ShapeLayer['type'] =
    spec.shape === 'circle' ? 'circle' : spec.shape === 'rounded-rect' ? 'rectangle' : 'path';

  const baseLayer: ShapeLayer = {
    id: getSlottedPhotoLayerId(frameLayer.id),
    type: shapeType,
    name: photoName ? `${photoName} (In Frame)` : `${frameLayer.name || 'Frame'} Photo`,
    x: innerX,
    y: innerY,
    width: innerWidth,
    height: innerHeight,
    rotation: frameLayer.rotation || 0,
    opacity: frameLayer.opacity ?? 1,
    locked: false,
    visible: true,
    color: 'transparent',
    cornerRadius:
      spec.shape === 'rounded-rect'
        ? Math.round(Math.min(innerWidth, innerHeight) * (spec.cornerRadiusRatio ?? 0.08))
        : 0,
    backgroundImage: photoSrc,
    imageFill: {
      src: photoSrc,
      fit: 'cover',
      offsetX: 0,
      offsetY: 0,
      scale: 1,
      opacity: 1,
    },
    ...(spec.pathData ? { pathData: spec.pathData, viewBox: spec.viewBox || '0 0 100 100' } : {}),
  };

  return baseLayer;
}

/**
 * Inserts (or replaces) a clipped photo slot immediately behind the target hollow 3D frame
 * inside the given layers array, returning the updated layers array and created photo layer.
 */
export function slotPhotoIntoHollowFrameLayers(
  layers: Layer[],
  frameLayerId: string,
  photoSrc: string,
  photoName?: string
): { nextLayers: Layer[]; photoLayer: ShapeLayer } | null {
  const frameLayer = layers.find((l) => l.id === frameLayerId);
  if (!frameLayer || frameLayer.type !== 'image' || !isHollowSmartPhotoFrame(frameLayer)) {
    return null;
  }

  const slotId = getSlottedPhotoLayerId(frameLayer.id);
  const photoLayer = buildSlottedPhotoLayerForFrame(frameLayer, photoSrc, photoName);

  // Remove any previously slotted portrait for this exact frame so drops replace cleanly
  const withoutExistingSlot = layers.filter((l) => l.id !== slotId);
  const frameIndex = withoutExistingSlot.findIndex((l) => l.id === frameLayer.id);
  if (frameIndex === -1) {
    return null;
  }

  const nextLayers = [...withoutExistingSlot];
  nextLayers.splice(frameIndex, 0, photoLayer);
  return { nextLayers, photoLayer };
}

/**
 * Finds the topmost visible hollow 3D frame whose artboard-local bounding box contains (x, y).
 */
export function findHollowFrameAtPoint(layers: Layer[], x: number, y: number): ImageLayer | null {
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    if (!layer || layer.visible === false || layer.type !== 'image') {
      continue;
    }
    if (!isHollowSmartPhotoFrame(layer)) {
      continue;
    }
    if (x >= layer.x && x <= layer.x + layer.width && y >= layer.y && y <= layer.y + layer.height) {
      return layer;
    }
  }
  return null;
}

/**
 * Returns every visible hollow 3D Photo Frame on an artboard, ordered topmost-first.
 */
export function getHollowSmartPhotoFrames(layers: Layer[]): ImageLayer[] {
  const frames: ImageLayer[] = [];
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    if (layer && layer.visible !== false && layer.type === 'image' && isHollowSmartPhotoFrame(layer)) {
      frames.push(layer);
    }
  }
  return frames;
}

export type Smart3DPresenterFrameId =
  | 'gold-minister-ring'
  | 'gold-cathedral-arch'
  | 'neon-dj-ring'
  | 'chrome-street-frame';

export interface Smart3DPresenterFramePreset {
  id: Smart3DPresenterFrameId;
  label: string;
  shortLabel: string;
  layerName: string;
  apertureShape: SmartPhotoApertureShape;
  recommendedFor: 'pastor' | 'dj' | 'founder' | 'realtor';
  src: string;
  aspectRatio: number; // width / height
}

const NEON_DJ_RING_FRAME_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  <defs>
    <linearGradient id="neonRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#22D3EE"/>
      <stop offset="50%" stop-color="#E879F9"/>
      <stop offset="100%" stop-color="#F59E0B"/>
    </linearGradient>
    <filter id="neonOuterGlow" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="10" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <circle cx="256" cy="256" r="218" stroke="url(#neonRingGrad)" stroke-width="26" opacity="0.45" filter="url(#neonOuterGlow)"/>
  <circle cx="256" cy="256" r="218" stroke="url(#neonRingGrad)" stroke-width="18"/>
  <circle cx="256" cy="256" r="206" stroke="#FFFFFF" stroke-width="3" opacity="0.8"/>
  <circle cx="256" cy="256" r="232" stroke="#22D3EE" stroke-width="2.5" stroke-dasharray="18 12" opacity="0.75"/>
</svg>`;

const NEON_DJ_RING_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(NEON_DJ_RING_FRAME_SVG)}`;

export const SMART_3D_PRESENTER_FRAMES: readonly Smart3DPresenterFramePreset[] = [
  {
    id: 'gold-minister-ring',
    label: '24K Gold Minister Ring (3D)',
    shortLabel: 'Gold Ring',
    layerName: 'Pastor Portrait Gold Circular Frame 3D',
    apertureShape: 'circle',
    recommendedFor: 'pastor',
    src: 'https://alssgjiisoleisuvmwvd.supabase.co/storage/v1/object/public/studio-assets/nb3/nb3-nigeria-church-gospel-2027/full/nb3-27-chu-pastor-frame-circle.webp',
    aspectRatio: 1,
  },
  {
    id: 'gold-cathedral-arch',
    label: '24K Gold Cathedral Arch (3D)',
    shortLabel: 'Gold Arch',
    layerName: 'Gold Cathedral Arch Minister Frame 3D',
    apertureShape: 'arch',
    recommendedFor: 'realtor',
    src: 'https://alssgjiisoleisuvmwvd.supabase.co/storage/v1/object/public/studio-assets/nb3/nb3-nigeria-church-gospel-2027/full/nb3-27-chu-pastor-frame-arch.webp',
    aspectRatio: 0.86,
  },
  {
    id: 'neon-dj-ring',
    label: 'Neon DJ Ring Frame',
    shortLabel: 'Neon Ring',
    layerName: 'DJ Neon Ring Frame 3D',
    apertureShape: 'circle',
    recommendedFor: 'dj',
    src: NEON_DJ_RING_DATA_URI,
    aspectRatio: 1,
  },
  {
    id: 'chrome-street-frame',
    label: 'Barbed Chrome Frame (3D)',
    shortLabel: 'Chrome Frame',
    layerName: 'Barbed Chrome Portrait Frame 3D',
    apertureShape: 'rounded-rect',
    recommendedFor: 'founder',
    src: '/images/studio-2026/nb3-27-swp-barbed-chrome-frame.webp',
    aspectRatio: 1,
  },
] as const;

export function getSmart3DPresenterFramePreset(id: Smart3DPresenterFrameId): Smart3DPresenterFramePreset {
  return SMART_3D_PRESENTER_FRAMES.find((f) => f.id === id) || SMART_3D_PRESENTER_FRAMES[0];
}

/**
 * Creates a ready-to-drop hollow 3D Gold/Neon/Chrome Photo Frame layer sized cleanly for
 * Talking Presenter PiP inside TikTok/Reels safe zones.
 */
export function createSmart3DPhotoFrameLayer(params: {
  presetId: Smart3DPresenterFrameId;
  artboardWidth: number;
  artboardHeight: number;
  placement?: 'bottom-right' | 'bottom-left' | 'center-hero';
}): ImageLayer {
  const preset = getSmart3DPresenterFramePreset(params.presetId);
  const w = params.artboardWidth || 1080;
  const h = params.artboardHeight || 1920;
  const placement = params.placement || 'bottom-right';

  const baseSize = placement === 'center-hero' ? Math.round(Math.min(w, h) * 0.56) : Math.round(Math.min(w, h) * 0.38);

  const frameW = Math.round(baseSize * (preset.aspectRatio >= 1 ? 1 : preset.aspectRatio));
  const frameH = Math.round(baseSize / (preset.aspectRatio >= 1 ? preset.aspectRatio : 1));

  const marginX = Math.round(w * 0.05);
  const bottomMargin = h > w ? Math.round(h * 0.21) : Math.round(h * 0.05);

  const x =
    placement === 'center-hero'
      ? Math.round((w - frameW) / 2)
      : placement === 'bottom-left'
        ? marginX
        : Math.round(w - frameW - marginX);
  const y = placement === 'center-hero' ? Math.round((h - frameH) / 2) : Math.round(h - frameH - bottomMargin);

  return {
    id: `smart_3d_frame_${preset.id}_${uuidv4().slice(0, 8)}`,
    type: 'image',
    name: preset.layerName,
    src: preset.src,
    x,
    y,
    width: frameW,
    height: frameH,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    cornerRadius: 0,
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

/**
 * Generates an exact pixel-scaled SVG clip path for non-rectangular hollow 3D frame apertures
 * (`arch` or `shield`) so CSS `clip-path: path(...)` and Canvas2D `Path2D` clip identically.
 */
export function buildScaledApertureSvgPath(
  spec: SmartPhotoApertureSpec,
  width: number,
  height: number
): string | undefined {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const px = (n: number) => Number(((n / 100) * w).toFixed(2));
  const py = (n: number) => Number(((n / 100) * h).toFixed(2));

  if (spec.shape === 'arch') {
    const left = px(4);
    const right = px(96);
    const rx = Number(((right - left) / 2).toFixed(2));
    const ry = py(42);
    const archBaseY = py(44);
    return `M ${left} ${h} L ${left} ${archBaseY} A ${rx} ${ry} 0 0 1 ${right} ${archBaseY} L ${right} ${h} Z`;
  }

  if (spec.shape === 'shield') {
    return (
      `M ${px(50)} ${py(2)} L ${px(94)} ${py(18)} L ${px(90)} ${py(58)} ` +
      `C ${px(86)} ${py(79)} ${px(69)} ${py(91)} ${px(50)} ${py(98)} ` +
      `C ${px(31)} ${py(91)} ${px(14)} ${py(79)} ${px(10)} ${py(58)} ` +
      `L ${px(6)} ${py(18)} Z`
    );
  }

  return undefined;
}

export interface SlottedVideoOptions {
  videoUrl: string;
  posterUrl?: string;
  name?: string;
  durationSec?: number;
  muted?: boolean;
  loop?: boolean;
}

/**
 * Builds a Talking Presenter video `ImageLayer` clipped precisely inside a hollow 3D frame's
 * aperture (circle, cathedral arch, shield, or rounded-rect). Placing this layer immediately
 * behind the 3D frame causes the 3D Gold/Neon rim to overlap the presenter cleanly on both
 * live canvas and deterministic MP4 export.
 */
export function buildSlottedVideoLayerForFrame(frameLayer: ImageLayer, opts: SlottedVideoOptions): ImageLayer {
  const spec = getSmartFrameApertureSpec(frameLayer);
  const innerWidth = Math.max(24, Math.round(frameLayer.width * (1 - spec.insetX * 2)));
  const innerHeight = Math.max(24, Math.round(frameLayer.height * (1 - spec.insetY * 2)));
  const innerX = Math.round(frameLayer.x + (frameLayer.width - innerWidth) / 2);
  const innerY = Math.round(frameLayer.y + (frameLayer.height - innerHeight) / 2 + frameLayer.height * spec.offsetY);

  const cornerRadius =
    spec.shape === 'circle'
      ? Math.round(Math.min(innerWidth, innerHeight) / 2)
      : spec.shape === 'rounded-rect'
        ? Math.round(Math.min(innerWidth, innerHeight) * (spec.cornerRadiusRatio ?? 0.08))
        : 0;

  const scaledMaskPath = buildScaledApertureSvgPath(spec, innerWidth, innerHeight);

  return {
    id: getSlottedPhotoLayerId(frameLayer.id),
    type: 'image',
    name: opts.name ? `${opts.name} (In 3D Frame)` : `${frameLayer.name || '3D Frame'} Talking Presenter`,
    src: opts.posterUrl || '',
    videoSrc: opts.videoUrl,
    videoLoop: opts.loop ?? false,
    videoMuted: opts.muted ?? true,
    videoVolume: 1.0,
    videoStartOffset: 0,
    videoDuration: opts.durationSec || 8,
    videoPlaybackRate: 1,
    isVideoBackdrop: false,
    x: innerX,
    y: innerY,
    width: innerWidth,
    height: innerHeight,
    rotation: frameLayer.rotation || 0,
    opacity: frameLayer.opacity ?? 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    cornerRadius,
    ...(scaledMaskPath ? { maskType: 'lasso' as const, maskPath: scaledMaskPath } : {}),
    animation: frameLayer.animation
      ? { ...frameLayer.animation }
      : {
          type: 'zoom',
          direction: 'in',
          duration: 0.55,
          delay: 0.15,
          easing: 'spring',
          iterationCount: 1,
        },
  };
}

/**
 * Inserts (or replaces) a clipped Talking Presenter video immediately behind the target
 * hollow 3D Gold/Neon Photo Frame inside `layers`.
 */
export function slotVideoIntoHollowFrameLayers(
  layers: Layer[],
  frameLayerId: string,
  opts: SlottedVideoOptions
): { nextLayers: Layer[]; presenterLayer: ImageLayer; frameLayer: ImageLayer } | null {
  const frameLayer = layers.find((l) => l.id === frameLayerId);
  if (!frameLayer || frameLayer.type !== 'image' || !isHollowSmartPhotoFrame(frameLayer)) {
    return null;
  }

  const slotId = getSlottedPhotoLayerId(frameLayer.id);
  const presenterLayer = buildSlottedVideoLayerForFrame(frameLayer, opts);

  const withoutExistingSlot = layers.filter((l) => l.id !== slotId);
  const frameIndex = withoutExistingSlot.findIndex((l) => l.id === frameLayer.id);
  if (frameIndex === -1) {
    return null;
  }

  const nextLayers = [...withoutExistingSlot];
  nextLayers.splice(frameIndex, 0, presenterLayer);
  return { nextLayers, presenterLayer, frameLayer };
}

/**
 * Unified Talking Presenter placement resolver:
 *  - Auto-clips directly behind a detected/chosen hollow 3D Photo Frame when `autoClipToFrame` is true.
 *  - Otherwise creates a clean PiP `ImageLayer` inside TikTok/Reels safe zones.
 */
export function placeTalkingPresenterOnArtboard(
  layers: Layer[],
  params: {
    artboardWidth: number;
    artboardHeight: number;
    videoUrl: string;
    posterUrl?: string;
    name?: string;
    durationSec?: number;
    muted?: boolean;
    autoClipToFrame?: boolean;
    targetFrameId?: string | null;
    fallbackShape?: 'circle' | 'rounded' | 'rect';
    fallbackPlacement?: 'bottom-right' | 'bottom-left' | 'center-hero';
  }
): { nextLayers: Layer[]; presenterLayer: ImageLayer; clippedToFrame: ImageLayer | null } {
  const shouldClip = params.autoClipToFrame !== false;

  if (shouldClip) {
    const frames = getHollowSmartPhotoFrames(layers);
    const targetFrame =
      (params.targetFrameId ? frames.find((f) => f.id === params.targetFrameId) : null) || frames[0] || null;

    if (targetFrame) {
      const slotted = slotVideoIntoHollowFrameLayers(layers, targetFrame.id, {
        videoUrl: params.videoUrl,
        posterUrl: params.posterUrl,
        name: params.name,
        durationSec: params.durationSec,
        muted: params.muted ?? true,
      });
      if (slotted) {
        return {
          nextLayers: slotted.nextLayers,
          presenterLayer: slotted.presenterLayer,
          clippedToFrame: slotted.frameLayer,
        };
      }
    }
  }

  const pipLayer = createTalkingPresenterPipLayer({
    videoUrl: params.videoUrl,
    posterUrl: params.posterUrl,
    name: params.name,
    artboardWidth: params.artboardWidth,
    artboardHeight: params.artboardHeight,
    shape: params.fallbackShape || 'circle',
    placement: params.fallbackPlacement || 'bottom-right',
    durationSec: params.durationSec,
  });

  if (typeof params.muted === 'boolean') {
    pipLayer.videoMuted = params.muted;
  }

  return {
    nextLayers: [...layers, pipLayer],
    presenterLayer: pipLayer,
    clippedToFrame: null,
  };
}
