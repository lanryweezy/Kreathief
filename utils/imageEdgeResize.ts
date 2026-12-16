import type { ResizeHandle } from '../types';

export interface ImageCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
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

  if (!layer.crop) {
    // No explicit crop: fill exact layer box cleanly
    return {
      renderWidth: frameW,
      renderHeight: frameH,
      offsetX: 0,
      offsetY: 0,
      scaleX: frameW / natW,
      scaleY: frameH / natH,
      crop: { x: 0, y: 0, width: natW, height: natH },
    };
  }

  const crop = clampCropRect(layer.crop, natW, natH);
  const sx = frameW / Math.max(1e-6, crop.width);
  const sy = frameH / Math.max(1e-6, crop.height);

  return {
    renderWidth: natW * sx,
    renderHeight: natH * sy,
    offsetX: crop.x === 0 ? 0 : -crop.x * sx,
    offsetY: crop.y === 0 ? 0 : -crop.y * sy,
    scaleX: sx,
    scaleY: sy,
    crop,
  };
}
