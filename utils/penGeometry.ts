import { Stroke, VectorPath, VectorPoint } from '../types';

export const PEN_CLOSE_SNAP_SCREEN_PX = 12;

export interface PenStyleOptions {
  hasFill: boolean;
  hasStroke: boolean;
  strokeWidth: number;
  strokeColor: string;
  fillColor: string;
}

export interface VectorPathBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface CommittedVectorLayerPayload {
  x: number;
  y: number;
  width: number;
  height: number;
  viewBox: string;
  vectorPath: VectorPath;
  color: string;
  stroke?: Stroke;
}

function normalizeZero(val: number): number {
  return val === 0 ? 0 : val;
}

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
    x: normalizeZero(origin.x + Math.cos(snappedRad) * dist),
    y: normalizeZero(origin.y + Math.sin(snappedRad) * dist),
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
  const nextHandle = { x: normalizeZero(snap(adjusted.x)), y: normalizeZero(snap(adjusted.y)) };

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
      pt.handleOut = { x: normalizeZero(-nextHandle.x), y: normalizeZero(-nextHandle.y) };
    } else if (pt.type === 'smooth' && pt.handleOut) {
      const oppDist = Math.hypot(pt.handleOut.x, pt.handleOut.y);
      const len = Math.hypot(nextHandle.x, nextHandle.y);
      if (len > 0) {
        pt.handleOut = {
          x: normalizeZero((-nextHandle.x / len) * oppDist),
          y: normalizeZero((-nextHandle.y / len) * oppDist),
        };
      }
    }
  } else {
    pt.handleOut = nextHandle;
    if (pt.type === 'symmetric') {
      pt.handleIn = { x: normalizeZero(-nextHandle.x), y: normalizeZero(-nextHandle.y) };
    } else if (pt.type === 'smooth' && pt.handleIn) {
      const oppDist = Math.hypot(pt.handleIn.x, pt.handleIn.y);
      const len = Math.hypot(nextHandle.x, nextHandle.y);
      if (len > 0) {
        pt.handleIn = {
          x: normalizeZero((-nextHandle.x / len) * oppDist),
          y: normalizeZero((-nextHandle.y / len) * oppDist),
        };
      }
    }
  }

  return pt;
}

/**
 * Evaluates a cubic Bezier curve `B(t)` for `t in [0, 1]`.
 */
export function evaluateCubicBezier(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number
): { x: number; y: number } {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const mt3 = mt2 * mt;
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: normalizeZero(mt3 * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t3 * p3.x),
    y: normalizeZero(mt3 * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t3 * p3.y),
  };
}

function getSegmentControlPoints(prev: VectorPoint, next: VectorPoint) {
  const isCurved = Boolean(
    (prev.handleOut && (prev.handleOut.x !== 0 || prev.handleOut.y !== 0)) ||
    (next.handleIn && (next.handleIn.x !== 0 || next.handleIn.y !== 0))
  );
  const p0 = { x: prev.x, y: prev.y };
  const p1 = { x: prev.x + (prev.handleOut?.x ?? 0), y: prev.y + (prev.handleOut?.y ?? 0) };
  const p2 = { x: next.x + (next.handleIn?.x ?? 0), y: next.y + (next.handleIn?.y ?? 0) };
  const p3 = { x: next.x, y: next.y };
  return { isCurved, p0, p1, p2, p3 };
}

/**
 * Finds the closest point and parameter `t in [0, 1]` on a straight or cubic Bezier segment.
 * Uses analytical projection for straight segments and symmetric multi-pass coarse + bracket
 * refinement for cubic Beziers.
 */
export function findClosestPointOnSegment(
  prev: VectorPoint,
  next: VectorPoint,
  target: { x: number; y: number }
): { t: number; point: { x: number; y: number }; dist: number } {
  const { isCurved, p0, p1, p2, p3 } = getSegmentControlPoints(prev, next);

  if (!isCurved) {
    const dx = p3.x - p0.x;
    const dy = p3.y - p0.y;
    const lenSq = dx * dx + dy * dy;
    const rawT = lenSq > 1e-9 ? ((target.x - p0.x) * dx + (target.y - p0.y) * dy) / lenSq : 0.5;
    const t = Math.max(0.02, Math.min(0.98, rawT));
    const point = { x: normalizeZero(p0.x + dx * t), y: normalizeZero(p0.y + dy * t) };
    return { t, point, dist: Math.hypot(point.x - target.x, point.y - target.y) };
  }

  const SAMPLES = 32;
  let bestT = 0.5;
  let bestDistSq = Infinity;

  for (let i = 1; i < SAMPLES; i++) {
    const t = i / SAMPLES;
    const pt = evaluateCubicBezier(p0, p1, p2, p3, t);
    const dSq = (pt.x - target.x) ** 2 + (pt.y - target.y) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = t;
    }
  }

  // Symmetric local bracket refinement on [bestT - step, bestT + step]
  let step = 1 / SAMPLES;
  for (let iter = 0; iter < 6; iter++) {
    const lo = Math.max(0.01, bestT - step);
    const hi = Math.min(0.99, bestT + step);
    const subSteps = 8;
    for (let j = 0; j <= subSteps; j++) {
      const t = lo + ((hi - lo) * j) / subSteps;
      const pt = evaluateCubicBezier(p0, p1, p2, p3, t);
      const dSq = (pt.x - target.x) ** 2 + (pt.y - target.y) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestT = t;
      }
    }
    step /= 4;
  }

  const bestPoint = evaluateCubicBezier(p0, p1, p2, p3, bestT);
  return { t: bestT, point: bestPoint, dist: Math.sqrt(bestDistSq) };
}

/**
 * Inserts a new anchor point onto segment `segIndex` (from `points[segIndex]` to
 * `points[(segIndex + 1) % points.length]`) using exact De Casteljau cubic Bezier
 * subdivision when curved, keeping the curve silhouette 100% mathematically identical.
 */
export function insertPointIntoPathSegment(
  path: VectorPath,
  segIndex: number,
  target: { x: number; y: number },
  newPointId: string
): { path: VectorPath; insertedIndex: number } {
  const n = path.points.length;
  if (n < 2 || segIndex < 0 || (!path.isClosed && segIndex >= n - 1) || (path.isClosed && segIndex >= n)) {
    return { path, insertedIndex: -1 };
  }

  const nextIdx = (segIndex + 1) % n;
  const prev = path.points[segIndex]!;
  const next = path.points[nextIdx]!;
  const { isCurved, p0, p1, p2, p3 } = getSegmentControlPoints(prev, next);
  const { t, point } = findClosestPointOnSegment(prev, next, target);

  const newPoints: VectorPoint[] = path.points.map((pt) => ({
    ...pt,
    handleIn: pt.handleIn ? { ...pt.handleIn } : undefined,
    handleOut: pt.handleOut ? { ...pt.handleOut } : undefined,
  }));

  let insertedPoint: VectorPoint;

  if (isCurved) {
    // Exact De Casteljau subdivision of cubic Bezier [p0, p1, p2, p3] at parameter t
    const p01 = { x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t };
    const p12 = { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t };
    const p23 = { x: p2.x + (p3.x - p2.x) * t, y: p2.y + (p3.y - p2.y) * t };
    const p012 = { x: p01.x + (p12.x - p01.x) * t, y: p01.y + (p12.y - p01.y) * t };
    const p123 = { x: p12.x + (p23.x - p12.x) * t, y: p12.y + (p23.y - p12.y) * t };
    const mid = { x: normalizeZero(p012.x + (p123.x - p012.x) * t), y: normalizeZero(p012.y + (p123.y - p012.y) * t) };

    newPoints[segIndex] = {
      ...newPoints[segIndex]!,
      handleOut: { x: normalizeZero(p01.x - p0.x), y: normalizeZero(p01.y - p0.y) },
    };
    newPoints[nextIdx] = {
      ...newPoints[nextIdx]!,
      handleIn: { x: normalizeZero(p23.x - p3.x), y: normalizeZero(p23.y - p3.y) },
    };

    insertedPoint = {
      id: newPointId,
      x: mid.x,
      y: mid.y,
      type: 'smooth',
      handleIn: { x: normalizeZero(p012.x - mid.x), y: normalizeZero(p012.y - mid.y) },
      handleOut: { x: normalizeZero(p123.x - mid.x), y: normalizeZero(p123.y - mid.y) },
    };
  } else {
    insertedPoint = {
      id: newPointId,
      x: point.x,
      y: point.y,
      type: 'corner',
    };
  }

  const insertedIndex = segIndex + 1;
  newPoints.splice(insertedIndex, 0, insertedPoint);
  return {
    path: { ...path, points: newPoints },
    insertedIndex,
  };
}

function solveCubic1DExtremaTs(v0: number, v1: number, v2: number, v3: number): number[] {
  // Derivative of cubic Bezier B'(t) = 3 * (a*t^2 + 2*b*t + c) = 0
  const a = -v0 + 3 * v1 - 3 * v2 + v3;
  const b = 2 * (v0 - 2 * v1 + v2);
  const c = v1 - v0;
  const roots: number[] = [];

  if (Math.abs(a) < 1e-9) {
    if (Math.abs(b) > 1e-9) {
      const t = -c / b;
      if (t > 0 && t < 1) {
        roots.push(t);
      }
    }
    return roots;
  }

  const disc = b * b - 4 * a * c;
  if (disc < 0) {
    return roots;
  }
  const sqrtDisc = Math.sqrt(disc);
  const t1 = (-b + sqrtDisc) / (2 * a);
  const t2 = (-b - sqrtDisc) / (2 * a);
  if (t1 > 0 && t1 < 1) {
    roots.push(t1);
  }
  if (t2 > 0 && t2 < 1 && Math.abs(t2 - t1) > 1e-9) {
    roots.push(t2);
  }
  return roots;
}

/**
 * Computes the exact tight axis-aligned bounding box of a `VectorPath` including all
 * analytical cubic Bezier extrema (so curved arcs are NEVER clipped on layer commit).
 */
export function computeVectorPathBounds(path: VectorPath, padding: number = 0): VectorPathBounds {
  if (!path.points.length) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const include = (x: number, y: number) => {
    if (x < minX) {
      minX = x;
    }
    if (y < minY) {
      minY = y;
    }
    if (x > maxX) {
      maxX = x;
    }
    if (y > maxY) {
      maxY = y;
    }
  };

  for (const pt of path.points) {
    include(pt.x, pt.y);
  }

  const segCount = path.isClosed ? path.points.length : Math.max(0, path.points.length - 1);
  for (let i = 0; i < segCount; i++) {
    const prev = path.points[i]!;
    const next = path.points[(i + 1) % path.points.length]!;
    const { isCurved, p0, p1, p2, p3 } = getSegmentControlPoints(prev, next);
    if (!isCurved) {
      continue;
    }
    const candidateTs = [
      ...solveCubic1DExtremaTs(p0.x, p1.x, p2.x, p3.x),
      ...solveCubic1DExtremaTs(p0.y, p1.y, p2.y, p3.y),
    ];
    for (const t of candidateTs) {
      const pt = evaluateCubicBezier(p0, p1, p2, p3, t);
      include(pt.x, pt.y);
    }
  }

  const pad = Math.max(0, padding);
  const pMinX = normalizeZero(minX - pad);
  const pMinY = normalizeZero(minY - pad);
  const pMaxX = normalizeZero(maxX + pad);
  const pMaxY = normalizeZero(maxY + pad);

  return {
    minX: pMinX,
    minY: pMinY,
    maxX: pMaxX,
    maxY: pMaxY,
    width: Math.max(1, pMaxX - pMinX),
    height: Math.max(1, pMaxY - pMinY),
  };
}

/**
 * Builds an artboard-local `ShapeLayer` geometry + style payload from a workspace-space
 * `VectorPath`, preserving Bezier extrema bounds, stroke padding, and PenToolbar fill/stroke options.
 */
export function buildCommittedVectorLayerPayload(
  path: VectorPath,
  artboardOrigin: { x: number; y: number } = { x: 0, y: 0 },
  style?: Partial<PenStyleOptions>,
  fallbackColor: string = '#7d2ae8'
): CommittedVectorLayerPayload {
  const hasStroke = style?.hasStroke ?? true;
  const strokeWidth = Math.max(1, style?.strokeWidth ?? 2);
  const strokeColor = style?.strokeColor || fallbackColor;
  const hasFill = style?.hasFill ?? false;
  const fillColor = style?.fillColor || fallbackColor;

  // Pad tight bounds by half stroke width so stroked curves never clip against viewBox edges
  const strokePad = hasStroke ? Math.ceil(strokeWidth / 2) : 0;
  const bounds = computeVectorPathBounds(path, strokePad);

  const shiftedPoints = path.points.map((p) => ({
    ...p,
    x: normalizeZero(p.x - bounds.minX),
    y: normalizeZero(p.y - bounds.minY),
    handleIn: p.handleIn ? { ...p.handleIn } : undefined,
    handleOut: p.handleOut ? { ...p.handleOut } : undefined,
  }));

  const committedPath: VectorPath = {
    points: shiftedPoints,
    isClosed: path.isClosed,
  };

  return {
    x: normalizeZero(bounds.minX - artboardOrigin.x),
    y: normalizeZero(bounds.minY - artboardOrigin.y),
    width: bounds.width,
    height: bounds.height,
    viewBox: `0 0 ${bounds.width} ${bounds.height}`,
    vectorPath: committedPath,
    color: hasFill ? fillColor : 'transparent',
    stroke: hasStroke
      ? {
          color: strokeColor,
          width: strokeWidth,
          cap: 'round',
          join: 'round',
        }
      : undefined,
  };
}

export function cloneVectorPath(path: VectorPath): VectorPath {
  return {
    isClosed: path.isClosed,
    points: path.points.map((p) => ({
      ...p,
      handleIn: p.handleIn ? { ...p.handleIn } : undefined,
      handleOut: p.handleOut ? { ...p.handleOut } : undefined,
    })),
  };
}

/**
 * Reconstructs a world-space editable VectorPath from any committed ShapeLayer
 * (finished Pen Tool path, AI-converted circle/rectangle/triangle, or SVG pathData)
 * so designers can always re-enter live anchor & Bezier handle editing after drawing.
 */
export function extractWorldVectorPathFromShape(
  layer: {
    type?: string;
    x: number;
    y: number;
    width: number;
    height: number;
    viewBox?: string;
    vectorPath?: VectorPath;
    pathData?: string;
  },
  artboardOrigin: { x: number; y: number } = { x: 0, y: 0 }
): VectorPath {
  const originX = artboardOrigin.x + (layer.x || 0);
  const originY = artboardOrigin.y + (layer.y || 0);
  const w = Math.max(1, layer.width || 100);
  const h = Math.max(1, layer.height || 100);

  // 1. Existing committed vectorPath (scale from viewBox to current width/height + offset to world)
  if (layer.vectorPath && Array.isArray(layer.vectorPath.points) && layer.vectorPath.points.length >= 2) {
    let vbX = 0;
    let vbY = 0;
    let vbW = w;
    let vbH = h;
    if (layer.viewBox) {
      const nums = layer.viewBox
        .trim()
        .split(/[\s,]+/)
        .map(Number)
        .filter((n) => Number.isFinite(n));
      if (nums.length === 4 && nums[2] > 0 && nums[3] > 0) {
        [vbX, vbY, vbW, vbH] = nums;
      }
    }
    const sx = w / Math.max(1e-6, vbW);
    const sy = h / Math.max(1e-6, vbH);

    return {
      isClosed: Boolean(layer.vectorPath.isClosed),
      points: layer.vectorPath.points.map((p, idx) => ({
        id: p.id || `pt_${idx}`,
        x: originX + (p.x - vbX) * sx,
        y: originY + (p.y - vbY) * sy,
        type: p.type || 'corner',
        handleIn: p.handleIn ? { x: p.handleIn.x * sx, y: p.handleIn.y * sy } : undefined,
        handleOut: p.handleOut ? { x: p.handleOut.x * sx, y: p.handleOut.y * sy } : undefined,
      })),
    };
  }

  // 2. Circle / Ellipse -> 4-point smooth cubic Bezier circle (kappa = 0.55228475)
  if (layer.type === 'circle') {
    const rx = w / 2;
    const ry = h / 2;
    const cx = originX + rx;
    const cy = originY + ry;
    const kx = rx * 0.55228475;
    const ky = ry * 0.55228475;
    return {
      isClosed: true,
      points: [
        { id: 'c_top', x: cx, y: cy - ry, type: 'symmetric', handleIn: { x: -kx, y: 0 }, handleOut: { x: kx, y: 0 } },
        { id: 'c_right', x: cx + rx, y: cy, type: 'symmetric', handleIn: { x: 0, y: -ky }, handleOut: { x: 0, y: ky } },
        {
          id: 'c_bottom',
          x: cx,
          y: cy + ry,
          type: 'symmetric',
          handleIn: { x: kx, y: 0 },
          handleOut: { x: -kx, y: 0 },
        },
        { id: 'c_left', x: cx - rx, y: cy, type: 'symmetric', handleIn: { x: 0, y: ky }, handleOut: { x: 0, y: -ky } },
      ],
    };
  }

  // 3. Triangle -> 3 corner anchor points
  if (layer.type === 'triangle') {
    return {
      isClosed: true,
      points: [
        { id: 't_0', x: originX + w / 2, y: originY, type: 'corner' },
        { id: 't_1', x: originX + w, y: originY + h, type: 'corner' },
        { id: 't_2', x: originX, y: originY + h, type: 'corner' },
      ],
    };
  }

  // 4. Default rectangle / polygon fallback -> 4 corner anchor points
  return {
    isClosed: true,
    points: [
      { id: 'r_0', x: originX, y: originY, type: 'corner' },
      { id: 'r_1', x: originX + w, y: originY, type: 'corner' },
      { id: 'r_2', x: originX + w, y: originY + h, type: 'corner' },
      { id: 'r_3', x: originX, y: originY + h, type: 'corner' },
    ],
  };
}
