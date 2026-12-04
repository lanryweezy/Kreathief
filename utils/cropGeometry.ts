import { ImageLayer } from '../types';

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CropHandle = 'move' | 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';

export interface CropAspectPreset {
  id: 'free' | '1:1' | '4:5' | '16:9' | '4:3';
  label: string;
  ratio: number | null;
}

export const CROP_ASPECT_PRESETS: readonly CropAspectPreset[] = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
];

export const MIN_CROP_PX = 20;

function normalizeZero(v: number): number {
  return v === 0 ? 0 : v;
}

function clamp(v: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }
  return Math.max(min, Math.min(max, v));
}

/**
 * Inverse-rotates a screen-space pointer delta `(dxScreen, dyScreen)` through `-rotationDeg`
 * and converts it into layer-local natural image pixels.
 */
export function screenDeltaToLayerLocalCropDelta(
  dxScreen: number,
  dyScreen: number,
  zoom: number,
  imgScale: number,
  rotationDeg: number = 0
): { x: number; y: number } {
  const safeZoom = Math.max(0.05, zoom || 1);
  const safeImgScale = Math.max(1e-6, imgScale || 1);
  const artDx = dxScreen / safeZoom;
  const artDy = dyScreen / safeZoom;

  if (!rotationDeg) {
    return {
      x: normalizeZero(artDx / safeImgScale),
      y: normalizeZero(artDy / safeImgScale),
    };
  }

  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  // Inverse of CSS clockwise rotate(theta): R(-theta)
  const localArtDx = artDx * cos + artDy * sin;
  const localArtDy = -artDx * sin + artDy * cos;

  return {
    x: normalizeZero(localArtDx / safeImgScale),
    y: normalizeZero(localArtDy / safeImgScale),
  };
}

export interface ComputeCropDragParams {
  handle: CropHandle;
  startCrop: CropRect;
  dx: number;
  dy: number;
  naturalWidth: number;
  naturalHeight: number;
  minSize?: number;
  lockedAspectRatio?: number | null;
}

/**
 * Computes the next natural-pixel `CropRect` for any of the 8 crop handles (`n/s/e/w`,
 * `nw/ne/sw/se`) or `'move'`, supporting strict aspect-ratio locking (via Shift or preset)
 * with boundary clamping that never distorts the locked ratio.
 */
export function computeCropRectFromDrag({
  handle,
  startCrop,
  dx,
  dy,
  naturalWidth,
  naturalHeight,
  minSize = MIN_CROP_PX,
  lockedAspectRatio = null,
}: ComputeCropDragParams): CropRect {
  const effectiveMin = Math.min(minSize, naturalWidth, naturalHeight);

  if (handle === 'move') {
    return {
      x: normalizeZero(clamp(startCrop.x + dx, 0, Math.max(0, naturalWidth - startCrop.width))),
      y: normalizeZero(clamp(startCrop.y + dy, 0, Math.max(0, naturalHeight - startCrop.height))),
      width: startCrop.width,
      height: startCrop.height,
    };
  }

  const right = startCrop.x + startCrop.width;
  const bottom = startCrop.y + startCrop.height;

  // Free aspect-ratio mode across all 8 handles
  if (!lockedAspectRatio || lockedAspectRatio <= 0) {
    let x = startCrop.x;
    let y = startCrop.y;
    let width = startCrop.width;
    let height = startCrop.height;

    if (handle === 'w' || handle === 'nw' || handle === 'sw') {
      x = clamp(startCrop.x + dx, 0, right - effectiveMin);
      width = right - x;
    } else if (handle === 'e' || handle === 'ne' || handle === 'se') {
      width = clamp(startCrop.width + dx, effectiveMin, naturalWidth - startCrop.x);
    }

    if (handle === 'n' || handle === 'nw' || handle === 'ne') {
      y = clamp(startCrop.y + dy, 0, bottom - effectiveMin);
      height = bottom - y;
    } else if (handle === 's' || handle === 'sw' || handle === 'se') {
      height = clamp(startCrop.height + dy, effectiveMin, naturalHeight - startCrop.y);
    }

    return {
      x: normalizeZero(x),
      y: normalizeZero(y),
      width: normalizeZero(width),
      height: normalizeZero(height),
    };
  }

  // Aspect-locked mode
  const ratio = lockedAspectRatio;
  const minW = Math.max(effectiveMin, effectiveMin * ratio);
  const minH = minW / ratio;

  // 1) Corner handles: anchor the opposite corner firmly
  if (handle === 'nw' || handle === 'ne' || handle === 'sw' || handle === 'se') {
    const isLeft = handle === 'nw' || handle === 'sw';
    const isTop = handle === 'nw' || handle === 'ne';
    const anchorX = isLeft ? right : startCrop.x;
    const anchorY = isTop ? bottom : startCrop.y;

    const maxAvailW = isLeft ? anchorX : naturalWidth - anchorX;
    const maxAvailH = isTop ? anchorY : naturalHeight - anchorY;
    const maxW = Math.min(maxAvailW, maxAvailH * ratio);

    const candW = isLeft ? startCrop.width - dx : startCrop.width + dx;
    const candH = isTop ? startCrop.height - dy : startCrop.height + dy;

    const relDeltaW = Math.abs(candW - startCrop.width) / Math.max(1, startCrop.width);
    const relDeltaH = Math.abs(candH - startCrop.height) / Math.max(1, startCrop.height);

    const desiredW = relDeltaW >= relDeltaH ? candW : candH * ratio;
    const clampedMinW = Math.min(minW, maxW);
    const width = clamp(desiredW, clampedMinW, maxW);
    const height = width / ratio;

    return {
      x: normalizeZero(isLeft ? anchorX - width : anchorX),
      y: normalizeZero(isTop ? anchorY - height : anchorY),
      width: normalizeZero(width),
      height: normalizeZero(height),
    };
  }

  // 2) Horizontal edge handles (`e` / `w`): anchor opposite vertical edge, expand/shrink vertically around centerY
  if (handle === 'e' || handle === 'w') {
    const isLeft = handle === 'w';
    const anchorX = isLeft ? right : startCrop.x;
    const centerY = startCrop.y + startCrop.height / 2;
    const maxAvailW = isLeft ? anchorX : naturalWidth - anchorX;
    const maxW = Math.min(maxAvailW, naturalHeight * ratio);
    const candW = isLeft ? startCrop.width - dx : startCrop.width + dx;
    const width = clamp(candW, Math.min(minW, maxW), maxW);
    const height = width / ratio;
    const x = isLeft ? anchorX - width : anchorX;
    const y = clamp(centerY - height / 2, 0, Math.max(0, naturalHeight - height));

    return {
      x: normalizeZero(x),
      y: normalizeZero(y),
      width: normalizeZero(width),
      height: normalizeZero(height),
    };
  }

  // 3) Vertical edge handles (`n` / `s`): anchor opposite horizontal edge, expand/shrink horizontally around centerX
  const isTop = handle === 'n';
  const anchorY = isTop ? bottom : startCrop.y;
  const centerX = startCrop.x + startCrop.width / 2;
  const maxAvailH = isTop ? anchorY : naturalHeight - anchorY;
  const maxH = Math.min(maxAvailH, naturalWidth / ratio);
  const candH = isTop ? startCrop.height - dy : startCrop.height + dy;
  const height = clamp(candH, Math.min(minH, maxH), maxH);
  const width = height * ratio;
  const y = isTop ? anchorY - height : anchorY;
  const x = clamp(centerX - width / 2, 0, Math.max(0, naturalWidth - width));

  return {
    x: normalizeZero(x),
    y: normalizeZero(y),
    width: normalizeZero(width),
    height: normalizeZero(height),
  };
}

/**
 * Fits the largest centered crop rectangle of exact aspect ratio `ratio` inside `currentCrop`
 * (or expands cleanly within `[0, naturalWidth] x [0, naturalHeight]` if needed).
 */
export function fitCropToAspectRatio(
  currentCrop: CropRect,
  naturalWidth: number,
  naturalHeight: number,
  ratio: number
): CropRect {
  if (!ratio || ratio <= 0) {
    return { ...currentCrop };
  }

  const centerX = currentCrop.x + currentCrop.width / 2;
  const centerY = currentCrop.y + currentCrop.height / 2;

  let width: number;
  let height: number;
  if (currentCrop.width / Math.max(1, currentCrop.height) > ratio) {
    height = currentCrop.height;
    width = height * ratio;
  } else {
    width = currentCrop.width;
    height = width / ratio;
  }

  // Ensure it fits within full natural image bounds while keeping exact ratio
  if (width > naturalWidth) {
    width = naturalWidth;
    height = width / ratio;
  }
  if (height > naturalHeight) {
    height = naturalHeight;
    width = height * ratio;
  }

  const x = clamp(centerX - width / 2, 0, Math.max(0, naturalWidth - width));
  const y = clamp(centerY - height / 2, 0, Math.max(0, naturalHeight - height));

  return {
    x: normalizeZero(x),
    y: normalizeZero(y),
    width: normalizeZero(width),
    height: normalizeZero(height),
  };
}

/**
 * Computes exact post-crop artboard geometry `(x, y, width, height)` for an `ImageLayer`
 * at ANY `rotation`, keeping every visible pixel stationary on screen when `applyCrop` commits.
 */
export function computeRotatedAppliedCropGeometry(
  layer: Pick<ImageLayer, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'naturalWidth' | 'naturalHeight' | 'crop'>,
  nextCrop: CropRect
): { x: number; y: number; width: number; height: number; crop: CropRect } {
  const naturalWidth = layer.naturalWidth || layer.width;
  const naturalHeight = layer.naturalHeight || layer.height;
  const oldCropX = layer.crop?.x || 0;
  const oldCropY = layer.crop?.y || 0;
  const oldCropW = layer.crop?.width || naturalWidth;
  const oldCropH = layer.crop?.height || naturalHeight;
  const canvasScale = layer.width / Math.max(1e-6, oldCropW);

  const newWidth = nextCrop.width * canvasScale;
  const newHeight = nextCrop.height * canvasScale;
  const rotationDeg = layer.rotation || 0;

  if (!rotationDeg) {
    return {
      x: normalizeZero(layer.x + (nextCrop.x - oldCropX) * canvasScale),
      y: normalizeZero(layer.y + (nextCrop.y - oldCropY) * canvasScale),
      width: normalizeZero(newWidth),
      height: normalizeZero(newHeight),
      crop: { ...nextCrop },
    };
  }

  // Layer rotates around its center (layer.x + layer.width / 2, layer.y + layer.height / 2).
  // Shift the center by R(+theta) applied to the local center displacement of the new crop box.
  const oldCenterX = layer.x + layer.width / 2;
  const oldCenterY = layer.y + layer.height / 2;
  const localDeltaCenterX = (nextCrop.x + nextCrop.width / 2 - (oldCropX + oldCropW / 2)) * canvasScale;
  const localDeltaCenterY = (nextCrop.y + nextCrop.height / 2 - (oldCropY + oldCropH / 2)) * canvasScale;

  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const worldDeltaX = localDeltaCenterX * cos - localDeltaCenterY * sin;
  const worldDeltaY = localDeltaCenterX * sin + localDeltaCenterY * cos;

  const newCenterX = oldCenterX + worldDeltaX;
  const newCenterY = oldCenterY + worldDeltaY;

  return {
    x: normalizeZero(newCenterX - newWidth / 2),
    y: normalizeZero(newCenterY - newHeight / 2),
    width: normalizeZero(newWidth),
    height: normalizeZero(newHeight),
    crop: { ...nextCrop },
  };
}

/**
 * Computes the upright artboard-space bottom-center anchor point below a (possibly rotated)
 * crop box so the floating Crop Action Bar stays readable and unrotated at any angle.
 */
export function computeRotatedCropToolbarAnchor(
  layer: Pick<ImageLayer, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'crop'>,
  crop: CropRect,
  imgScale: number
): { x: number; y: number } {
  const oldCropX = layer.crop?.x || 0;
  const oldCropY = layer.crop?.y || 0;
  const centerX = layer.x + layer.width / 2;
  const centerY = layer.y + layer.height / 2;

  // Crop box corners in layer-local coordinates relative to layer center
  const localLeft = (crop.x - oldCropX) * imgScale - layer.width / 2;
  const localTop = (crop.y - oldCropY) * imgScale - layer.height / 2;
  const localRight = localLeft + crop.width * imgScale;
  const localBottom = localTop + crop.height * imgScale;

  const corners = [
    { x: localLeft, y: localTop },
    { x: localRight, y: localTop },
    { x: localRight, y: localBottom },
    { x: localLeft, y: localBottom },
  ];

  const rad = ((layer.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const c of corners) {
    const wx = centerX + c.x * cos - c.y * sin;
    const wy = centerY + c.x * sin + c.y * cos;
    if (wx < minX) {
      minX = wx;
    }
    if (wx > maxX) {
      maxX = wx;
    }
    if (wy > maxY) {
      maxY = wy;
    }
  }

  return {
    x: normalizeZero((minX + maxX) / 2),
    y: normalizeZero(maxY),
  };
}
