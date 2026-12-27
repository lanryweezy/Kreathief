export const ZOOM_PRESET_STEPS = [0.1, 0.15, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8, 10] as const;

export interface ViewportRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ViewportPan {
  x: number;
  y: number;
}

/**
 * Computes the next pan offset so the world point currently beneath screen
 * coordinate (anchorX, anchorY) stays locked in place when zoom changes.
 */
export function computeZoomAroundPoint(
  currentZoom: number,
  nextZoom: number,
  currentPan: ViewportPan,
  anchorX: number,
  anchorY: number
): ViewportPan {
  const safeCurrent = Math.max(currentZoom || 1, 0.01);
  const worldX = (anchorX - currentPan.x) / safeCurrent;
  const worldY = (anchorY - currentPan.y) / safeCurrent;
  return {
    x: anchorX - worldX * nextZoom,
    y: anchorY - worldY * nextZoom,
  };
}

/**
 * Steps to the next crisp preset zoom stop (always landing cleanly on 50%, 100%, 200%, etc.).
 */
export function computeStepZoom(
  currentZoom: number,
  direction: 'in' | 'out',
  minZoom: number = 0.08,
  maxZoom: number = 10
): number {
  const eps = 0.015;
  if (direction === 'in') {
    for (const step of ZOOM_PRESET_STEPS) {
      if (step > currentZoom + eps) {
        return Math.min(maxZoom, step);
      }
    }
    return maxZoom;
  }

  for (let i = ZOOM_PRESET_STEPS.length - 1; i >= 0; i--) {
    const step = ZOOM_PRESET_STEPS[i];
    if (step < currentZoom - eps) {
      return Math.max(minZoom, step);
    }
  }
  return minZoom;
}

/**
 * Returns consistent horizontal/vertical chrome clearance (floating toolbar + bottom artboard bar)
 * so portrait (4:5, 9:16) and wide artboards never clip behind studio chrome at fit zoom.
 */
export function computeDefaultChromePadding(
  viewportWidth: number,
  viewportHeight: number,
  hasBottomTimeline: boolean = false
): { padX: number; padY: number } {
  const padX = Math.round(Math.max(80, Math.min(120, viewportWidth * 0.09)));
  const basePadY = hasBottomTimeline ? 140 : 128;
  const padY = Math.round(Math.max(basePadY, Math.min(180, viewportHeight * 0.16)));
  return { padX, padY };
}

/**
 * Fits and centers a world-space bounding rect cleanly inside a viewport with padding.
 */
export function computeFitRectViewport(
  rect: ViewportRect,
  viewportWidth: number,
  viewportHeight: number,
  padX: number = 96,
  padY: number = 140,
  minZoom: number = 0.08,
  maxZoom: number = 4
): { zoom: number; pan: ViewportPan } {
  const safeVw = Math.max(1, viewportWidth);
  const safeVh = Math.max(1, viewportHeight);
  const availW = Math.max(40, safeVw - padX);
  const availH = Math.max(40, safeVh - padY);
  const targetW = Math.max(1, rect.width);
  const targetH = Math.max(1, rect.height);
  const fitZoom = Math.max(minZoom, Math.min(maxZoom, Math.min(availW / targetW, availH / targetH)));
  const centerX = rect.x + targetW / 2;
  const centerY = rect.y + targetH / 2;
  return {
    zoom: fitZoom,
    pan: {
      x: safeVw / 2 - centerX * fitZoom,
      y: safeVh / 2 - centerY * fitZoom,
    },
  };
}
