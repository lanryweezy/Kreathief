import type {
  AnimationSettings,
  CubicBezierTuple,
  KeyframeProperty,
  Layer,
  PropertyKeyframe,
  PropertyKeyframeTrack,
} from '../../types';

/**
 * Precision Keyframe Graph Evaluator, Null Parenting Rig & SVG Trim Paths
 * Pure zero-dependency math shared by live preview, MP4 export, and Lottie JSON export.
 */

export const CUBIC_BEZIER_PRESETS: Array<{ id: string; label: string; tuple: CubicBezierTuple }> = [
  { id: 'linear', label: 'Linear', tuple: [0, 0, 1, 1] },
  { id: 'ease-out', label: 'Ease Out', tuple: [0.33, 1, 0.68, 1] },
  { id: 'expo-out', label: 'Expo Snap', tuple: [0.16, 1, 0.3, 1] },
  { id: 'ease-in-out', label: 'Smooth S', tuple: [0.65, 0, 0.35, 1] },
  { id: 'overshoot', label: 'Overshoot', tuple: [0.34, 1.56, 0.64, 1] },
  { id: 'editorial', label: 'Editorial', tuple: [0.22, 1, 0.36, 1] },
];

function sampleBezierCoord(t: number, p1: number, p2: number): number {
  const mt = 1 - t;
  return 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t;
}

function sampleBezierDerivative(t: number, p1: number, p2: number): number {
  const mt = 1 - t;
  return 3 * mt * mt * p1 + 6 * mt * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

/**
 * Evaluates a cubic-Bezier timing curve matching CSS `cubic-bezier(x1, y1, x2, y2)`
 * and After Effects keyframe velocity tangents. Uses Newton-Raphson with bisection fallback.
 */
export function solveCubicBezier(x: number, tuple: CubicBezierTuple): number {
  const clamped = Math.max(0, Math.min(1, x));
  if (clamped === 0) {
    return 0;
  }
  if (clamped === 1) {
    return 1;
  }
  const [rawX1, y1, rawX2, y2] = tuple;
  const x1 = Math.max(0, Math.min(1, rawX1));
  const x2 = Math.max(0, Math.min(1, rawX2));

  if (x1 === y1 && x2 === y2) {
    return clamped;
  }

  let t = clamped;
  for (let i = 0; i < 6; i++) {
    const err = sampleBezierCoord(t, x1, x2) - clamped;
    if (Math.abs(err) < 1e-6) {
      return sampleBezierCoord(t, y1, y2);
    }
    const deriv = sampleBezierDerivative(t, x1, x2);
    if (Math.abs(deriv) < 1e-6) {
      break;
    }
    t = Math.max(0, Math.min(1, t - err / deriv));
  }

  let lo = 0;
  let hi = 1;
  t = clamped;
  for (let i = 0; i < 14; i++) {
    const est = sampleBezierCoord(t, x1, x2);
    if (Math.abs(est - clamped) < 1e-6) {
      break;
    }
    if (est < clamped) {
      lo = t;
    } else {
      hi = t;
    }
    t = (lo + hi) * 0.5;
  }
  return sampleBezierCoord(t, y1, y2);
}

export function formatCubicBezierCss(tuple: CubicBezierTuple): string {
  const [x1, y1, x2, y2] = tuple;
  return `cubic-bezier(${x1.toFixed(2)}, ${y1.toFixed(2)}, ${x2.toFixed(2)}, ${y2.toFixed(2)})`;
}

export interface EvaluatedKeyframeDelta {
  dx?: number;
  dy?: number;
  scaleX?: number;
  scaleY?: number;
  rotationDeg?: number;
  opacity?: number;
  trimStart?: number;
  trimEnd?: number;
}

function sortKeyframes(keyframes: PropertyKeyframe[]): PropertyKeyframe[] {
  return [...keyframes].sort((a, b) => a.time - b.time);
}

/** Evaluates a single property track at `timeSec` with per-segment cubic-Bezier easing. */
export function evaluatePropertyTrack(track: PropertyKeyframeTrack, timeSec: number): number | undefined {
  if (!track.keyframes || track.keyframes.length === 0) {
    return undefined;
  }
  const sorted = sortKeyframes(track.keyframes);
  if (timeSec <= sorted[0].time) {
    return sorted[0].value;
  }
  const last = sorted[sorted.length - 1];
  if (timeSec >= last.time) {
    return last.value;
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (timeSec >= a.time && timeSec <= b.time) {
      const span = b.time - a.time;
      if (span <= 1e-6) {
        return b.value;
      }
      const rawT = (timeSec - a.time) / span;
      const easedT = a.cubicBezier ? solveCubicBezier(rawT, a.cubicBezier) : rawT;
      return a.value + (b.value - a.value) * easedT;
    }
  }
  return last.value;
}

/** Evaluates all keyframe tracks attached to an AnimationSettings object at `timeSec`. */
export function evaluateKeyframeTracks(
  tracks: PropertyKeyframeTrack[] | undefined,
  timeSec: number
): EvaluatedKeyframeDelta {
  const out: EvaluatedKeyframeDelta = {};
  if (!tracks || tracks.length === 0) {
    return out;
  }
  for (const track of tracks) {
    const v = evaluatePropertyTrack(track, timeSec);
    if (v === undefined) {
      continue;
    }
    switch (track.property) {
      case 'x':
        out.dx = v;
        break;
      case 'y':
        out.dy = v;
        break;
      case 'scaleX':
        out.scaleX = v;
        break;
      case 'scaleY':
        out.scaleY = v;
        break;
      case 'rotation':
        out.rotationDeg = v;
        break;
      case 'opacity':
        out.opacity = Math.max(0, Math.min(1, v));
        break;
      case 'trimStart':
        out.trimStart = Math.max(0, Math.min(100, v));
        break;
      case 'trimEnd':
        out.trimEnd = Math.max(0, Math.min(100, v));
        break;
    }
  }
  return out;
}

export function hasKeyframeTracks(anim?: AnimationSettings): boolean {
  return Boolean(anim?.keyframes?.some((t) => Array.isArray(t.keyframes) && t.keyframes.length > 0));
}

export function hasTrimPathMotion(anim?: AnimationSettings): boolean {
  return Boolean(
    anim?.trimPath?.enabled ||
    anim?.keyframes?.some((t) => (t.property === 'trimStart' || t.property === 'trimEnd') && t.keyframes.length > 0)
  );
}

/**
 * Safely resolves the ordered parent chain for a layer (nearest parent -> root),
 * preventing infinite loops on accidental cycles (e.g., A -> B -> A).
 */
export function getParentLayerChain(layer: Layer, allLayers: Layer[]): Layer[] {
  const byId = new Map<string, Layer>();
  for (const item of allLayers) {
    byId.set(item.id, item);
  }
  const chain: Layer[] = [];
  const visited = new Set<string>([layer.id]);
  let parentId = layer.animation?.parentLayerId ?? null;
  while (parentId && !visited.has(parentId)) {
    const parent = byId.get(parentId);
    if (!parent) {
      break;
    }
    visited.add(parent.id);
    chain.push(parent);
    parentId = parent.animation?.parentLayerId ?? null;
  }
  return chain;
}

export interface TrimPathDashResult {
  strokeDasharray: string;
  strokeDashoffset: string;
  isHidden: boolean;
}

/**
 * Computes SVG stroke-dasharray / stroke-dashoffset for After Effects-style Trim Paths.
 * Accepts start/end percentages in [0, 100] and optional offset percentage.
 */
export function computeTrimPathDashStyle(
  startPct: number,
  endPct: number,
  offsetPct = 0,
  pathLength = 100
): TrimPathDashResult {
  const safeLen = Math.max(1, pathLength);
  const s = Math.max(0, Math.min(100, Math.min(startPct, endPct)));
  const e = Math.max(0, Math.min(100, Math.max(startPct, endPct)));
  const visiblePct = e - s;
  if (visiblePct <= 0.01) {
    return {
      strokeDasharray: `0 ${safeLen}`,
      strokeDashoffset: '0',
      isHidden: true,
    };
  }
  const visibleLen = (visiblePct / 100) * safeLen;
  const gapLen = safeLen;
  const shiftPct = (s + offsetPct) % 100;
  const offsetLen = -((shiftPct / 100) * safeLen);
  return {
    strokeDasharray: `${visibleLen.toFixed(2)} ${gapLen.toFixed(2)}`,
    strokeDashoffset: `${offsetLen.toFixed(2)}`,
    isHidden: false,
  };
}

/** Helper to upsert a single keyframe onto a property track without mutating input. */
export function upsertKeyframeOnTracks(
  existingTracks: PropertyKeyframeTrack[] | undefined,
  property: KeyframeProperty,
  keyframe: PropertyKeyframe
): PropertyKeyframeTrack[] {
  const tracks = existingTracks ? existingTracks.map((t) => ({ ...t, keyframes: [...t.keyframes] })) : [];
  let target = tracks.find((t) => t.property === property);
  if (!target) {
    target = { property, keyframes: [] };
    tracks.push(target);
  }
  const matchIdx = target.keyframes.findIndex((k) => Math.abs(k.time - keyframe.time) < 0.015);
  if (matchIdx >= 0) {
    target.keyframes[matchIdx] = keyframe;
  } else {
    target.keyframes.push(keyframe);
  }
  target.keyframes.sort((a, b) => a.time - b.time);
  return tracks;
}
