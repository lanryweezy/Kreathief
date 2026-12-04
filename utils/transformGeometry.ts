import { Layer, ResizeHandle } from '../types';

export const ROTATION_SHIFT_STEP_DEG = 15;
export const ROTATION_CARDINAL_SNAP_THRESHOLD_DEG = 3;
export const CARDINAL_ANGLES = [0, 90, 180, 270, 360] as const;

export interface RotationSnapResult {
  angle: number;
  snapped: boolean;
  snapKind: 'shift-15' | 'cardinal' | null;
}

export interface TransformHudInfo {
  type: 'resize' | 'rotate';
  clientX: number;
  clientY: number;
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  rotation?: number;
  snapped?: boolean;
  aspectLocked?: boolean;
  handle?: ResizeHandle;
}

/**
 * Normalizes any angle in degrees into the canonical [0, 360) range.
 */
export function normalizeAngle(deg: number): number {
  if (!Number.isFinite(deg)) {
    return 0;
  }
  const mod = ((deg % 360) + 360) % 360;
  return mod === 360 ? 0 : mod;
}

/**
 * Snaps a raw rotation angle:
 * - When Shift is held: hard-snaps to exact 15-degree increments (0, 15, 30, 45, ..., 345).
 * - Otherwise: applies a subtle magnetic detent within +/-3 degrees of cardinal angles (0, 90, 180, 270).
 */
export function snapRotationAngle(
  rawDegrees: number,
  isShift: boolean,
  cardinalThresholdDeg: number = ROTATION_CARDINAL_SNAP_THRESHOLD_DEG
): RotationSnapResult {
  const norm = normalizeAngle(rawDegrees);

  if (isShift) {
    const snapped = normalizeAngle(Math.round(norm / ROTATION_SHIFT_STEP_DEG) * ROTATION_SHIFT_STEP_DEG);
    return { angle: snapped, snapped: true, snapKind: 'shift-15' };
  }

  for (const cardinal of CARDINAL_ANGLES) {
    if (Math.abs(norm - cardinal) <= cardinalThresholdDeg) {
      return { angle: cardinal % 360, snapped: true, snapKind: 'cardinal' };
    }
  }

  return { angle: norm, snapped: false, snapKind: null };
}

/**
 * Determines whether a resize drag should lock aspect ratio.
 * - Edge handles (n, s, e, w) always allow free single-axis resizing/cropping.
 * - Corner handles (nw, ne, sw, se) aspect-lock images, groups, multi-selections,
 *   circles, stars, and text by default, with Shift toggling free scale.
 * - Other shapes (rectangles, paths, etc.) free-scale by default, with Shift locking aspect.
 */
export function shouldLockAspectRatio(
  layer: Pick<Layer, 'type' | 'isGroup'> | undefined,
  isGroupProxy: boolean,
  handle: ResizeHandle,
  isShift: boolean
): boolean {
  if (handle.length !== 2) {
    return false;
  }
  const defaultLocked =
    isGroupProxy ||
    Boolean(layer?.isGroup) ||
    layer?.type === 'group' ||
    layer?.type === 'image' ||
    layer?.type === 'text' ||
    layer?.type === 'circle' ||
    layer?.type === 'star';

  return isShift ? !defaultLocked : defaultLocked;
}

const HANDLE_BASE_ANGLE_DEG: Record<ResizeHandle, number> = {
  e: 0,
  se: 45,
  s: 90,
  sw: 135,
  w: 180,
  nw: 225,
  n: 270,
  ne: 315,
};

const RESIZE_CURSORS_BY_SECTOR = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'] as const;

export type RotatedResizeCursor = (typeof RESIZE_CURSORS_BY_SECTOR)[number];

/**
 * Returns the true screen-space resize cursor for a handle after accounting for
 * the layer's rotation angle, quantized cleanly across 45-degree sectors.
 */
export function getRotatedResizeCursor(handle: ResizeHandle, rotationDeg: number = 0): RotatedResizeCursor {
  const base = HANDLE_BASE_ANGLE_DEG[handle] ?? 0;
  const totalMod180 = (((base + (rotationDeg || 0)) % 180) + 180) % 180;
  const sector = Math.round(totalMod180 / 45) % 4;
  return RESIZE_CURSORS_BY_SECTOR[sector];
}

/**
 * Computes the inverse scale factor (`1 / zoom`) used to keep selection handles,
 * borders, and rotate knobs crisp and constant-size on screen at any zoom level.
 */
export function getHandleInverseScale(zoom: number): number {
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return 1 / Math.max(0.08, Math.min(10, safeZoom));
}
