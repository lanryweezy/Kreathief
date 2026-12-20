import type { ImageLayer, Layer, ShapeLayer } from '../types';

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
  layer: Layer | Partial<{ type?: string; name?: string; src?: string; id?: string }> | null | undefined
): boolean {
  if (!layer || layer.type !== 'image') {
    return false;
  }
  const img = layer as Partial<Pick<ImageLayer, 'id' | 'name' | 'src'>>;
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
