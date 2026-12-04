import { VectorPoint } from '../types';

export const PEN_CLOSE_SNAP_SCREEN_PX = 12;

function isEditableElement(el: unknown): boolean {
  if (!el || !(el instanceof HTMLElement)) {
    return false;
  }
  const contentEditableAttr = el.getAttribute?.('contenteditable');
  if (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable ||
    contentEditableAttr === 'true' ||
    contentEditableAttr === ''
  ) {
    return true;
  }
  return Boolean(el.closest?.('[contenteditable="true"], [contenteditable=""]'));
}

/**
 * Returns true when global Pen tool keyboard shortcuts must stand down because the user
 * is typing inside an input/textarea/select/contentEditable field or an open modal dialog.
 */
export function isPenShortcutBlockedTarget(target: EventTarget | null): boolean {
  if (typeof document !== 'undefined') {
    if (document.querySelector('[role="dialog"]')) {
      return true;
    }
    if (isEditableElement(document.activeElement)) {
      return true;
    }
  }
  return isEditableElement(target);
}

/**
 * Constrains `target` relative to `origin` to the nearest exact 45-degree angle
 * (0, 45, 90, 135, 180, 225, 270, 315 deg), projecting distance cleanly along that ray.
 */
export function constrainPointTo45Deg(
  origin: { x: number; y: number },
  target: { x: number; y: number }
): { x: number; y: number; angleDeg: number } {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) {
    return { x: origin.x, y: origin.y, angleDeg: 0 };
  }
  const rawAngleRad = Math.atan2(dy, dx);
  const stepRad = Math.PI / 4;
  const snappedRad = Math.round(rawAngleRad / stepRad) * stepRad;
  const snappedDeg = ((Math.round((snappedRad * 180) / Math.PI) % 360) + 360) % 360;

  return {
    x: origin.x + Math.cos(snappedRad) * dist || 0,
    y: origin.y + Math.sin(snappedRad) * dist || 0,
    angleDeg: snappedDeg,
  };
}

/**
 * Constrains a Bezier tangent handle vector `(dx, dy)` to the nearest exact 45-degree ray.
 */
export function constrainHandleTo45Deg(dx: number, dy: number): { x: number; y: number } {
  const constrained = constrainPointTo45Deg({ x: 0, y: 0 }, { x: dx, y: dy });
  return { x: constrained.x, y: constrained.y };
}

/**
 * Checks whether a candidate cursor point is within the screen-space close-path snap
 * ring around the starting anchor (`path.points[0]`).
 */
export function isWithinCloseRadius(
  point: { x: number; y: number },
  firstAnchor: { x: number; y: number },
  zoom: number,
  screenRadiusPx: number = PEN_CLOSE_SNAP_SCREEN_PX
): boolean {
  const safeZoom = Math.max(0.05, zoom || 1);
  const worldRadius = screenRadiusPx / safeZoom;
  return Math.hypot(point.x - firstAnchor.x, point.y - firstAnchor.y) <= worldRadius;
}

/**
 * Builds the live SVG path string for the Pen tool's rubber-band preview from `lastPt`
 * to the live cursor (or cleanly into `closingFirstPt` with its `handleIn` when closing).
 */
export function buildRubberBandPathD(
  lastPt: VectorPoint,
  cursor: { x: number; y: number },
  closingFirstPt?: VectorPoint | null
): string {
  const targetX = closingFirstPt ? closingFirstPt.x : cursor.x;
  const targetY = closingFirstPt ? closingFirstPt.y : cursor.y;
  const hasOut = Boolean(lastPt.handleOut && (lastPt.handleOut.x !== 0 || lastPt.handleOut.y !== 0));
  const hasClosingIn = Boolean(
    closingFirstPt?.handleIn && (closingFirstPt.handleIn.x !== 0 || closingFirstPt.handleIn.y !== 0)
  );

  if (hasOut || hasClosingIn) {
    const cp1x = lastPt.x + (lastPt.handleOut?.x ?? 0);
    const cp1y = lastPt.y + (lastPt.handleOut?.y ?? 0);
    const cp2x = closingFirstPt ? closingFirstPt.x + (closingFirstPt.handleIn?.x ?? 0) : targetX;
    const cp2y = closingFirstPt ? closingFirstPt.y + (closingFirstPt.handleIn?.y ?? 0) : targetY;
    return `M ${lastPt.x} ${lastPt.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${targetX} ${targetY}`;
  }

  return `M ${lastPt.x} ${lastPt.y} L ${targetX} ${targetY}`;
}

/**
 * Computes the next `VectorPoint` when dragging one of its Bezier handles (`in` or `out`):
 * - `breakTangent` (Alt held): breaks the anchor to `'corner'` (independent cusp) and moves
 *   ONLY the dragged handle while preserving the opposite handle verbatim.
 * - `constrain45` (Shift held): locks the dragged handle vector to exact 45-degree increments.
 * - Normal drag: preserves symmetric mirroring (`symmetric`) or collinear opposite length (`smooth`).
 */
export function updatePointHandle(
  point: VectorPoint,
  handleType: 'in' | 'out',
  rawHandle: { x: number; y: number },
  options: { breakTangent: boolean; constrain45?: boolean; snapFn?: (v: number) => number }
): VectorPoint {
  const snap = options.snapFn ?? ((v: number) => v);
  const adjusted = options.constrain45 ? constrainHandleTo45Deg(rawHandle.x, rawHandle.y) : rawHandle;
  const nextHandle = { x: snap(adjusted.x) || 0, y: snap(adjusted.y) || 0 };

  const pt: VectorPoint = {
    ...point,
    handleIn: point.handleIn ? { ...point.handleIn } : undefined,
    handleOut: point.handleOut ? { ...point.handleOut } : undefined,
  };

  if (options.breakTangent) {
    pt.type = 'corner';
    if (handleType === 'in') {
      pt.handleIn = nextHandle;
    } else {
      pt.handleOut = nextHandle;
    }
    return pt;
  }

  if (handleType === 'in') {
    pt.handleIn = nextHandle;
    if (pt.type === 'symmetric') {
      pt.handleOut = { x: -nextHandle.x || 0, y: -nextHandle.y || 0 };
    } else if (pt.type === 'smooth' && pt.handleOut) {
      const oppDist = Math.hypot(pt.handleOut.x, pt.handleOut.y);
      const len = Math.hypot(nextHandle.x, nextHandle.y);
      if (len > 0) {
        pt.handleOut = {
          x: (-nextHandle.x / len) * oppDist || 0,
          y: (-nextHandle.y / len) * oppDist || 0,
        };
      }
    }
  } else {
    pt.handleOut = nextHandle;
    if (pt.type === 'symmetric') {
      pt.handleIn = { x: -nextHandle.x || 0, y: -nextHandle.y || 0 };
    } else if (pt.type === 'smooth' && pt.handleIn) {
      const oppDist = Math.hypot(pt.handleIn.x, pt.handleIn.y);
      const len = Math.hypot(nextHandle.x, nextHandle.y);
      if (len > 0) {
        pt.handleIn = {
          x: (-nextHandle.x / len) * oppDist || 0,
          y: (-nextHandle.y / len) * oppDist || 0,
        };
      }
    }
  }

  return pt;
}
