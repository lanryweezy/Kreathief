import type { ResizeHandle } from '../types';

export interface ImageCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageDrawRect {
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
 * Single source of truth for crop & object-fit image draw geometry shared between
 * live LayerItems.tsx (`computeImageRenderGeometry`) and exportService.ts (`exportToCanvas`).
 */
export function computeImageDrawRect(
  naturalW: number,
  naturalH: number,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  fit: 'cover' | 'contain' | 'fill' = 'fill',
  crop?: ImageCropRect | null,
  offsetX = 0,
  offsetY = 0,
  zoomScale = 1
): ImageDrawRect {
  const safeNatW = Math.max(1, Number.isFinite(naturalW) ? naturalW : 1);
  const safeNatH = Math.max(1, Number.isFinite(naturalH) ? naturalH : 1);
  const safeBoxW = Math.max(1, Number.isFinite(boxW) ? boxW : 1);
  const safeBoxH = Math.max(1, Number.isFinite(boxH) ? boxH : 1);

  if (crop && crop.width > 0 && crop.height > 0) {
    const safeCrop = clampCropRect(crop, safeNatW, safeNatH);
    return {
      sx: safeCrop.x,
      sy: safeCrop.y,
      sw: safeCrop.width,
      sh: safeCrop.height,
      dx: boxX,
      dy: boxY,
      dw: safeBoxW,
      dh: safeBoxH,
    };
  }

  let sx = 0;
  let sy = 0;
  let sw = safeNatW;
  let sh = safeNatH;
  let dx = boxX;
  let dy = boxY;
  let dw = safeBoxW;
  let dh = safeBoxH;

  const imgRatio = safeNatW / safeNatH;
  const boxRatio = safeBoxW / safeBoxH;

  if (fit === 'cover') {
    if (imgRatio > boxRatio) {
      sw = safeNatH * boxRatio;
      sx = (safeNatW - sw) / 2;
    } else {
      sh = safeNatW / boxRatio;
      sy = (safeNatH - sh) / 2;
    }
    const safeZoom = Math.max(0.1, zoomScale || 1);
    if (safeZoom !== 1) {
      const zoomedW = sw / safeZoom;
      const zoomedH = sh / safeZoom;
      sx += (sw - zoomedW) / 2;
      sy += (sh - zoomedH) / 2;
      sw = zoomedW;
      sh = zoomedH;
    }
    if (offsetX || offsetY) {
      sx = Math.max(0, Math.min(safeNatW - sw, sx - (offsetX / safeBoxW) * sw));
      sy = Math.max(0, Math.min(safeNatH - sh, sy - (offsetY / safeBoxH) * sh));
    }
  } else if (fit === 'contain') {
    if (imgRatio > boxRatio) {
      dh = safeBoxW / imgRatio;
      dy = boxY + (safeBoxH - dh) / 2;
    } else {
      dw = safeBoxH * imgRatio;
      dx = boxX + (safeBoxW - dw) / 2;
    }
  }

  return { sx, sy, sw, sh, dx, dy, dw, dh };
}

/**
 * Clamps any crop rectangle strictly inside [0, naturalWidth] x [0, naturalHeight]
 * so an image layer never opens empty gaps or throws out-of-bounds drawImage errors.
 */
export function clampCropRect(
  crop: ImageCropRect | undefined | null,
  naturalWidth: number,
  naturalHeight: number
): ImageCropRect {
  const natW = Math.max(1, Number.isFinite(naturalWidth) ? naturalWidth : 1);
  const natH = Math.max(1, Number.isFinite(naturalHeight) ? naturalHeight : 1);

  if (!crop) {
    return { x: 0, y: 0, width: natW, height: natH };
  }

  const rawW = Number.isFinite(crop.width) && crop.width > 0 ? crop.width : natW;
  const rawH = Number.isFinite(crop.height) && crop.height > 0 ? crop.height : natH;
  const w = Math.max(1, Math.min(natW, rawW));
  const h = Math.max(1, Math.min(natH, rawH));
  const x = Math.max(0, Math.min(natW - w, Number.isFinite(crop.x) ? crop.x : 0));
  const y = Math.max(0, Math.min(natH - h, Number.isFinite(crop.y) ? crop.y : 0));

  return { x, y, width: w, height: h };
}

/**
 * Computes a cover-fitted crop rectangle inside [0, naturalWidth] x [0, naturalHeight]
 * matching the target frame aspect ratio (frameW / frameH), anchored near the previous crop center.
 */
function computeCoverCrop(
  frameW: number,
  frameH: number,
  naturalWidth: number,
  naturalHeight: number,
  anchorCenterX: number,
  anchorCenterY: number
): ImageCropRect {
  const safeFrameW = Math.max(1, frameW);
  const safeFrameH = Math.max(1, frameH);
  const frameRatio = safeFrameW / safeFrameH;
  const natRatio = naturalWidth / naturalHeight;

  let cropW: number;
  let cropH: number;
  if (natRatio > frameRatio) {
    cropH = naturalHeight;
    cropW = Math.min(naturalWidth, cropH * frameRatio);
  } else {
    cropW = naturalWidth;
    cropH = Math.min(naturalHeight, cropW / frameRatio);
  }

  const x = Math.max(0, Math.min(naturalWidth - cropW, anchorCenterX - cropW / 2));
  const y = Math.max(0, Math.min(naturalHeight - cropH, anchorCenterY - cropH / 2));
  return { x, y, width: cropW, height: cropH };
}

export interface ComputeEdgeResizeCropArgs {
  handle: Extract<ResizeHandle, 'n' | 's' | 'e' | 'w'>;
  initialWidth: number;
  initialHeight: number;
  newWidth: number;
  newHeight: number;
  naturalWidth: number;
  naturalHeight: number;
  oldCrop?: ImageCropRect | null;
  isAlt?: boolean;
}

/**
 * Computes the updated image crop when dragging a single edge handle (n, s, e, w).
 *
 * Design guarantees:
 * 1. Shrinking inward crops cleanly from the dragged edge while keeping the opposite edge fixed.
 * 2. Expanding outward first reveals any hidden cropped pixels on that side.
 * 3. Expanding beyond the natural image edge smoothly cover-scales the image so the frame
 *    NEVER opens dead blank space and NEVER jumps/pushes content unexpectedly.
 */
export function computeImageEdgeResizeCrop({
  handle,
  initialWidth,
  initialHeight,
  newWidth,
  newHeight,
  naturalWidth,
  naturalHeight,
  oldCrop,
  isAlt = false,
}: ComputeEdgeResizeCropArgs): ImageCropRect {
  const natW = Math.max(1, naturalWidth || initialWidth || 1);
  const natH = Math.max(1, naturalHeight || initialHeight || 1);
  const safeInitW = Math.max(1, initialWidth);
  const safeInitH = Math.max(1, initialHeight);
  const safeNewW = Math.max(1, newWidth);
  const safeNewH = Math.max(1, newHeight);

  const base = clampCropRect(oldCrop, natW, natH);
  const scaleX = safeInitW / Math.max(1e-6, base.width);
  const scaleY = safeInitH / Math.max(1e-6, base.height);
  const centerX = base.x + base.width / 2;
  const centerY = base.y + base.height / 2;

  if (handle === 'e' || handle === 'w') {
    const desiredW = safeNewW / scaleX;

    if (isAlt) {
      const halfDelta = (desiredW - base.width) / 2;
      const nextX = base.x - halfDelta;
      if (desiredW <= natW && nextX >= 0 && nextX + desiredW <= natW) {
        return clampCropRect({ ...base, x: nextX, width: desiredW }, natW, natH);
      }
      return computeCoverCrop(safeNewW, safeNewH, natW, natH, centerX, centerY);
    }

    if (handle === 'e') {
      const maxAvailableW = natW - base.x;
      if (desiredW <= maxAvailableW + 1e-3) {
        return clampCropRect({ ...base, width: desiredW }, natW, natH);
      }
      // Expanding past right natural boundary: cover-fill smoothly without empty gap
      return computeCoverCrop(safeNewW, safeNewH, natW, natH, centerX, centerY);
    } else {
      // handle === 'w'
      const rightEdge = base.x + base.width;
      const nextX = rightEdge - desiredW;
      if (nextX >= -1e-3 && desiredW <= rightEdge + 1e-3) {
        return clampCropRect({ ...base, x: Math.max(0, nextX), width: desiredW }, natW, natH);
      }
      return computeCoverCrop(safeNewW, safeNewH, natW, natH, centerX, centerY);
    }
  }

  // Vertical edge handles: 'n' or 's'
  const desiredH = safeNewH / scaleY;

  if (isAlt) {
    const halfDelta = (desiredH - base.height) / 2;
    const nextY = base.y - halfDelta;
    if (desiredH <= natH && nextY >= 0 && nextY + desiredH <= natH) {
      return clampCropRect({ ...base, y: nextY, height: desiredH }, natW, natH);
    }
    return computeCoverCrop(safeNewW, safeNewH, natW, natH, centerX, centerY);
  }

  if (handle === 's') {
    const maxAvailableH = natH - base.y;
    if (desiredH <= maxAvailableH + 1e-3) {
      return clampCropRect({ ...base, height: desiredH }, natW, natH);
    }
    // Expanding past bottom natural boundary: cover-fill smoothly without empty gap
    return computeCoverCrop(safeNewW, safeNewH, natW, natH, centerX, centerY);
  } else {
    // handle === 'n'
    const bottomEdge = base.y + base.height;
    const nextY = bottomEdge - desiredH;
    if (nextY >= -1e-3 && desiredH <= bottomEdge + 1e-3) {
      return clampCropRect({ ...base, y: Math.max(0, nextY), height: desiredH }, natW, natH);
    }
    // Expanding past top natural boundary: cover-fill smoothly while keeping bottom anchored
    return computeCoverCrop(safeNewW, safeNewH, natW, natH, centerX, centerY);
  }
}

/**
 * Computes exact CSS layout geometry for rendering an ImageLayer inside its frame
 * without distortion, empty gaps, or Tailwind max-width clipping.
 */
export function computeImageRenderGeometry(layer: {
  width: number;
  height: number;
  naturalWidth?: number;
  naturalHeight?: number;
  crop?: ImageCropRect | null;
  imageFit?: 'cover' | 'contain' | 'fill';
}): {
  renderWidth: number;
  renderHeight: number;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  crop: ImageCropRect;
} {
  const frameW = Math.max(1, layer.width || 1);
  const frameH = Math.max(1, layer.height || 1);
  const natW = Math.max(1, layer.naturalWidth || frameW);
  const natH = Math.max(1, layer.naturalHeight || frameH);

  // Derive directly from shared computeImageDrawRect so live DOM & 2D Canvas export never drift
  const rect = computeImageDrawRect(natW, natH, 0, 0, frameW, frameH, layer.imageFit || 'fill', layer.crop || null);

  const sx = rect.dw / Math.max(1e-6, rect.sw);
  const sy = rect.dh / Math.max(1e-6, rect.sh);

  return {
    renderWidth: natW * sx,
    renderHeight: natH * sy,
    offsetX: rect.sx === 0 ? rect.dx : rect.dx - rect.sx * sx,
    offsetY: rect.sy === 0 ? rect.dy : rect.dy - rect.sy * sy,
    scaleX: sx,
    scaleY: sy,
    crop: { x: rect.sx, y: rect.sy, width: rect.sw, height: rect.sh },
  };
}
