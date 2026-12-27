import type React from 'react';
import type {
  AnimationEasing,
  AnimationSettings,
  ArtboardMotionSettings,
  KineticTextAnimation,
  Layer,
} from '../../types';
import {
  evaluateKeyframeTracks,
  getParentLayerChain,
  hasKeyframeTracks,
  hasTrimPathMotion,
  solveCubicBezier,
} from './keyframeGraph';

/**
 * Unified Deterministic Motion Evaluator
 * Single source of truth for BOTH live 60fps canvas timeline playback AND MP4/WebM video export.
 * Supports:
 * - Full direction (up/down/left/right/in/out) & intensity
 * - True physics easing curves (spring, elastic, back-out, expo-out, bounce, glitch, cubic)
 * - 3D flip (rotateY / foreshortened scaleX)
 * - Deterministic SVG Motion Path sampling with optional tangent auto-rotate
 * - 3-Stage Layer Motion: Enter -> Idle Loop -> Exit
 */

export interface EvaluatedMotionTransform {
  dx: number;
  dy: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  flipRotateYDeg: number;
  opacity: number;
  isHidden: boolean;
}

const IDENTITY_TRANSFORM: EvaluatedMotionTransform = {
  dx: 0,
  dy: 0,
  scaleX: 1,
  scaleY: 1,
  rotationDeg: 0,
  flipRotateYDeg: 0,
  opacity: 1,
  isHidden: false,
};

/**
 * Evaluates all supported easing curves cleanly on [0, 1].
 * Note: Physics curves (spring, elastic, back-out) can intentionally overshoot > 1 for natural pop.
 */
export function evaluateEasing(t: number, easing: AnimationEasing = 'ease-out'): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x * x;
    case 'ease-in-out':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'expo-out':
      return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
    case 'back-out': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'spring': {
      if (x <= 0) {
        return 0;
      }
      if (x >= 1) {
        return 1;
      }
      return 1 - Math.exp(-6.2 * x) * Math.cos(11.5 * x);
    }
    case 'elastic': {
      if (x <= 0) {
        return 0;
      }
      if (x >= 1) {
        return 1;
      }
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case 'glitch': {
      if (x < 0.18) {
        return 0;
      }
      if (x < 0.28) {
        return 0.85;
      }
      if (x < 0.36) {
        return 0.22;
      }
      if (x < 0.48) {
        return 0.92;
      }
      if (x < 0.82) {
        return 1;
      }
      if (x < 0.9) {
        return 0.72;
      }
      return 1;
    }
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      let v = x;
      if (v < 1 / d1) {
        return n1 * v * v;
      }
      if (v < 2 / d1) {
        v -= 1.5 / d1;
        return n1 * v * v + 0.75;
      }
      if (v < 2.5 / d1) {
        v -= 2.25 / d1;
        return n1 * v * v + 0.9375;
      }
      v -= 2.625 / d1;
      return n1 * v * v + 0.984375;
    }
    case 'ease-out':
    default:
      return 1 - Math.pow(1 - x, 3);
  }
}

/**
 * Maps an AnimationEasing to a valid CSS animation-timing-function string
 * (preventing invalid CSS like `animation-timing-function: bounce`).
 */
export function easingToCssTimingFunction(easing: AnimationEasing = 'ease-out'): string {
  switch (easing) {
    case 'linear':
      return 'linear';
    case 'ease-in':
      return 'cubic-bezier(0.32, 0, 0.67, 0)';
    case 'ease-in-out':
      return 'cubic-bezier(0.65, 0, 0.35, 1)';
    case 'expo-out':
      return 'cubic-bezier(0.16, 1, 0.3, 1)';
    case 'back-out':
      return 'cubic-bezier(0.34, 1.56, 0.64, 1)';
    case 'spring':
      return 'cubic-bezier(0.22, 1.38, 0.36, 1)';
    case 'elastic':
      return 'cubic-bezier(0.2, 1.45, 0.32, 1)';
    case 'bounce':
      return 'cubic-bezier(0.34, 1.56, 0.64, 1)';
    case 'glitch':
      return 'steps(4, end)';
    case 'ease-out':
    default:
      return 'cubic-bezier(0.33, 1, 0.68, 1)';
  }
}

interface SampledPathPoint {
  x: number;
  y: number;
  angleDeg: number;
}

const PATH_CACHE = new Map<string, SampledPathPoint[]>();

/**
 * Pre-samples an SVG path string into 65 evenly spaced points + tangent angles.
 * Uses native SVGPathElement when available in browser DOM, with a clean polyline parser
 * fallback for headless/Node environments (tests/workers).
 */
function getSampledPath(pathData: string): SampledPathPoint[] {
  const cached = PATH_CACHE.get(pathData);
  if (cached) {
    return cached;
  }

  const samples: SampledPathPoint[] = [];
  if (typeof document !== 'undefined' && typeof document.createElementNS === 'function') {
    try {
      const svgPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      svgPath.setAttribute('d', pathData);
      if (typeof svgPath.getTotalLength === 'function' && typeof svgPath.getPointAtLength === 'function') {
        const total = svgPath.getTotalLength();
        if (total > 0) {
          const steps = 64;
          for (let i = 0; i <= steps; i++) {
            const dist = (i / steps) * total;
            const pt = svgPath.getPointAtLength(dist);
            const ptNext = svgPath.getPointAtLength(Math.min(total, dist + Math.max(0.5, total * 0.01)));
            const ptPrev = svgPath.getPointAtLength(Math.max(0, dist - Math.max(0.5, total * 0.01)));
            const angleDeg = (Math.atan2(ptNext.y - ptPrev.y, ptNext.x - ptPrev.x) * 180) / Math.PI;
            samples.push({ x: pt.x, y: pt.y, angleDeg });
          }
        }
      }
    } catch {
      // Fall through to coordinate parser
    }
  }

  if (samples.length === 0) {
    // Parse M/L/C/Q numeric coordinate pairs for deterministic headless evaluation
    const nums = (pathData.match(/-?\d*\.?\d+/g) || []).map(Number).filter((n) => Number.isFinite(n));
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      pts.push({ x: nums[i], y: nums[i + 1] });
    }
    if (pts.length >= 2) {
      for (let i = 0; i < pts.length; i++) {
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const angleDeg = (Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI;
        samples.push({ x: pts[i].x, y: pts[i].y, angleDeg });
      }
    }
  }

  if (PATH_CACHE.size > 128) {
    const firstKey = PATH_CACHE.keys().next().value;
    if (firstKey !== undefined) {
      PATH_CACHE.delete(firstKey);
    }
  }
  PATH_CACHE.set(pathData, samples);
  return samples;
}

function samplePathAt(pathData: string, progress: number): SampledPathPoint | null {
  const samples = getSampledPath(pathData);
  if (samples.length === 0) {
    return null;
  }
  if (samples.length === 1) {
    return samples[0];
  }
  const t = Math.max(0, Math.min(1, progress));
  const scaled = t * (samples.length - 1);
  const idx = Math.floor(scaled);
  const nextIdx = Math.min(samples.length - 1, idx + 1);
  const frac = scaled - idx;
  const a = samples[idx];
  const b = samples[nextIdx];
  return {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
    angleDeg: a.angleDeg + (b.angleDeg - a.angleDeg) * frac,
  };
}

export function hasAnyMotion(anim?: AnimationSettings): boolean {
  if (!anim) {
    return false;
  }
  const hasEnter = Boolean(anim.type && anim.type !== 'none');
  const hasLoop = Boolean(anim.loop && anim.loop.type && anim.loop.type !== 'none');
  const hasExit = Boolean(anim.exit && anim.exit.type && anim.exit.type !== 'none');
  const hasKinetic = Boolean(anim.textKinetic && anim.textKinetic !== 'none');
  return hasEnter || hasLoop || hasExit || hasKinetic || hasKeyframeTracks(anim) || hasTrimPathMotion(anim);
}

export function hasArtboardMotion(settings?: ArtboardMotionSettings): boolean {
  if (!settings) {
    return false;
  }
  const hasCam = Boolean(settings.camera && settings.camera !== 'static');
  const hasOverlay = Boolean(settings.overlay && settings.overlay !== 'none');
  const hasCaptions = Boolean(settings.captionTrack?.enabled && (settings.captionTrack.words?.length ?? 0) > 0);
  const hasVideoBackdrop = Boolean(settings.videoBackdrop?.src);
  return hasCam || hasOverlay || hasCaptions || hasVideoBackdrop;
}

export interface EvaluatedCameraTransform {
  scale: number;
  tx: number;
  ty: number;
  rotateDeg: number;
}

const IDENTITY_CAMERA: EvaluatedCameraTransform = {
  scale: 1,
  tx: 0,
  ty: 0,
  rotateDeg: 0,
};

/**
 * Evaluates artboard-wide virtual camera motion deterministically at `timeSec`.
 * Identical math drives both live DOM wrapper transforms and MP4 video frames.
 */
export function evaluateCameraAtTime(
  settings: ArtboardMotionSettings | undefined,
  timeSec: number,
  totalDuration = 5
): EvaluatedCameraTransform {
  if (!settings || !settings.camera || settings.camera === 'static') {
    return IDENTITY_CAMERA;
  }

  const intensity = Math.max(0.2, Math.min(2.5, settings.cameraIntensity ?? 1));
  const dur = Math.max(1, totalDuration);
  const progress = Math.max(0, Math.min(1, timeSec / dur));

  switch (settings.camera) {
    case 'ken-burns': {
      const ease = evaluateEasing(progress, 'ease-in-out');
      return {
        scale: 1 + 0.09 * intensity * ease,
        tx: (ease - 0.5) * 28 * intensity,
        ty: (ease - 0.5) * -12 * intensity,
        rotateDeg: (ease - 0.5) * 0.6 * intensity,
      };
    }
    case 'dolly-push': {
      const ease = evaluateEasing(progress, 'expo-out');
      return {
        scale: 1 + 0.14 * intensity * ease,
        tx: 0,
        ty: -10 * intensity * ease,
        rotateDeg: 0,
      };
    }
    case 'beat-punch': {
      const bpm = Math.max(60, Math.min(200, settings.bpm || 124));
      const beatPeriod = 60 / bpm;
      const beatPhase = (timeSec % beatPeriod) / beatPeriod;
      const punch = Math.exp(-7.5 * beatPhase);
      return {
        scale: 1 + 0.055 * intensity * punch,
        tx: Math.sin(timeSec * 2.1) * 4 * intensity * punch,
        ty: Math.cos(timeSec * 1.7) * 3 * intensity * punch,
        rotateDeg: Math.sin(Math.floor(timeSec / beatPeriod) * 2.3) * 0.85 * intensity * punch,
      };
    }
    case 'handheld': {
      return {
        scale: 1 + 0.035 * intensity,
        tx: (Math.sin(timeSec * 1.9) * 8 + Math.sin(timeSec * 4.3) * 3) * intensity,
        ty: (Math.cos(timeSec * 1.5) * 7 + Math.cos(timeSec * 3.7) * 2.5) * intensity,
        rotateDeg: (Math.sin(timeSec * 1.3) * 0.9 + Math.cos(timeSec * 3.1) * 0.35) * intensity,
      };
    }
    default:
      return IDENTITY_CAMERA;
  }
}

export interface KineticTextToken {
  text: string;
  opacity: number;
  dy: number;
  scale: number;
  isLineBreak?: boolean;
}

export interface EvaluatedKineticText {
  mode: KineticTextAnimation;
  tokens: KineticTextToken[];
  plainText: string;
  showCaret: boolean;
}

const GLITCH_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+';

/**
 * Evaluates 5 pro kinetic typography modes deterministically at `timeSec`.
 */
export function evaluateKineticTextAtTime(
  rawText: string,
  anim: AnimationSettings | undefined,
  timeSec: number
): EvaluatedKineticText {
  const mode: KineticTextAnimation = anim?.textKinetic || 'none';
  if (mode === 'none' || !rawText) {
    return { mode: 'none', tokens: [], plainText: rawText, showCaret: false };
  }

  const delay = Math.max(0, anim?.delay || 0);
  const duration = Math.max(0.25, anim?.duration || 1.1);
  const elapsed = timeSec - delay;
  const progress = Math.max(0, Math.min(1, elapsed / duration));
  const intensity = anim?.intensity ?? 1;

  if (mode === 'typewriter') {
    const totalChars = rawText.length;
    const visibleCount = elapsed <= 0 ? 0 : Math.min(totalChars, Math.ceil(progress * totalChars));
    const slice = rawText.slice(0, visibleCount);
    const caretBlink = Math.floor(Math.max(0, timeSec) * 3.2) % 2 === 0;
    return {
      mode,
      tokens: [{ text: slice, opacity: 1, dy: 0, scale: 1 }],
      plainText: slice,
      showCaret: elapsed >= 0 && (progress < 1 || caretBlink),
    };
  }

  if (mode === 'glitch-decode') {
    const chars = Array.from(rawText);
    const decoded = chars.map((ch, idx) => {
      if (ch === ' ' || ch === '\n' || ch === '\t') {
        return ch;
      }
      if (elapsed <= 0) {
        return ' ';
      }
      const lockAt = (idx + 1) / Math.max(1, chars.length);
      if (progress >= lockAt) {
        return ch;
      }
      const step = Math.floor(timeSec * 22);
      const hash = Math.abs((idx * 31 + step * 17 + ch.charCodeAt(0) * 13) % GLITCH_ALPHABET.length);
      return GLITCH_ALPHABET[hash];
    });
    const outStr = decoded.join('');
    return {
      mode,
      tokens: [{ text: outStr, opacity: elapsed <= 0 ? 0 : 1, dy: 0, scale: 1 }],
      plainText: outStr,
      showCaret: false,
    };
  }

  if (mode === 'mask-rise') {
    const lines = rawText.split('\n');
    const tokens: KineticTextToken[] = [];
    const staggerSpan = Math.min(0.45, lines.length > 1 ? 0.35 : 0);
    lines.forEach((line, idx) => {
      const start = lines.length > 1 ? (idx / (lines.length - 1)) * staggerSpan : 0;
      const localT = Math.max(0, Math.min(1, (progress - start) / Math.max(0.15, 1 - staggerSpan)));
      const eased = evaluateEasing(localT, 'expo-out');
      tokens.push({
        text: line,
        opacity: elapsed <= 0 ? 0 : Math.min(1, localT * 1.6),
        dy: (1 - eased) * 44 * intensity,
        scale: 1,
        isLineBreak: idx < lines.length - 1,
      });
    });
    return { mode, tokens, plainText: rawText, showCaret: false };
  }

  if (mode === 'word-pop') {
    const parts = rawText.split(/(\s+)/);
    const wordIndices: number[] = [];
    parts.forEach((p, idx) => {
      if (p.trim().length > 0) {
        wordIndices.push(idx);
      }
    });
    const totalWords = Math.max(1, wordIndices.length);
    const tokens: KineticTextToken[] = parts.map((part, idx) => {
      if (part === '\n') {
        return { text: '', opacity: 1, dy: 0, scale: 1, isLineBreak: true };
      }
      if (part.trim().length === 0) {
        return { text: part, opacity: 1, dy: 0, scale: 1 };
      }
      const wPos = wordIndices.indexOf(idx);
      const start = (wPos / totalWords) * 0.65;
      const localT = Math.max(0, Math.min(1, (progress - start) / 0.35));
      const pop = evaluateEasing(localT, 'back-out');
      return {
        text: part,
        opacity: elapsed <= 0 ? 0 : Math.min(1, localT * 2.2),
        dy: (1 - Math.min(1.1, pop)) * 22 * intensity,
        scale: Math.max(0.2, 0.55 + 0.45 * pop),
      };
    });
    return { mode, tokens, plainText: rawText, showCaret: false };
  }

  const chars = Array.from(rawText);
  const totalChars = Math.max(1, chars.length);
  const tokens: KineticTextToken[] = chars.map((ch, idx) => {
    if (ch === '\n') {
      return { text: '', opacity: 1, dy: 0, scale: 1, isLineBreak: true };
    }
    const start = (idx / totalChars) * 0.55;
    const localT = Math.max(0, Math.min(1, (progress - start) / 0.45));
    const eased = evaluateEasing(localT, 'spring');
    const wave = elapsed > 0 ? Math.sin(timeSec * 4.5 - idx * 0.42) * 4 * intensity * Math.min(1, localT) : 0;
    return {
      text: ch,
      opacity: elapsed <= 0 ? 0 : Math.min(1, localT * 2.4),
      dy: (1 - eased) * 26 * intensity + wave,
      scale: Math.max(0.4, 0.75 + 0.25 * eased),
    };
  });
  return { mode, tokens, plainText: rawText, showCaret: false };
}

export function getArtboardMotionDuration(layers: Layer[], fallbackSec = 5): number {
  let maxEnd = 0;
  for (const layer of layers) {
    const anim = layer.animation;
    if (!hasAnyMotion(anim) || !anim) {
      continue;
    }
    const enterEnd = anim.type !== 'none' ? (anim.delay || 0) + (anim.duration || 0.8) : 0;
    const exitEnd =
      anim.exit && anim.exit.type !== 'none'
        ? (anim.exit.startTime ?? Math.max(enterEnd + 1.5, fallbackSec - anim.exit.duration)) + anim.exit.duration
        : 0;
    maxEnd = Math.max(maxEnd, enterEnd, exitEnd);
  }
  return Math.max(3, Math.ceil((maxEnd + 0.5) * 2) / 2, fallbackSec);
}

/**
 * Evaluates a layer's deterministic motion transform at exact timestamp `timeSec`
 * across all 3 stages: Enter -> Idle Loop -> Exit.
 */
export function evaluateLayerMotionAtTime(layer: Layer, timeSec: number, totalDuration = 5): EvaluatedMotionTransform {
  const anim = layer.animation;
  if (!hasAnyMotion(anim) || !anim) {
    return IDENTITY_TRANSFORM;
  }

  let dx = 0;
  let dy = 0;
  let scaleX = 1;
  let scaleY = 1;
  let rotationDeg = 0;
  let flipRotateYDeg = 0;
  let opacity = 1;
  let isHidden = false;

  const enterDuration = Math.max(0.05, anim.duration || 0.8);
  const delay = Math.max(0, anim.delay || 0);
  const intensity = anim.intensity ?? 1;
  const hasEnter = anim.type !== 'none';
  const enterEnd = delay + enterDuration;

  // ── STAGE 1: ENTER / PRIMARY ANIMATION ───────────────────────────────────
  if (hasEnter) {
    const elapsed = timeSec - delay;
    const isEntranceHideable =
      anim.type === 'fade' || anim.type === 'slide' || anim.type === 'zoom' || anim.type === 'flip';

    if (elapsed < 0) {
      if (isEntranceHideable) {
        return {
          dx: 0,
          dy: 0,
          scaleX: anim.type === 'zoom' ? 0.65 : 1,
          scaleY: anim.type === 'zoom' ? 0.65 : 1,
          rotationDeg: 0,
          flipRotateYDeg: anim.type === 'flip' ? 90 : 0,
          opacity: 0,
          isHidden: true,
        };
      }
    } else {
      const isInfinite = anim.iterationCount === 'infinite';
      const rawProgress = isInfinite ? (elapsed % enterDuration) / enterDuration : Math.min(1, elapsed / enterDuration);
      const p = anim.cubicBezier
        ? solveCubicBezier(rawProgress, anim.cubicBezier)
        : evaluateEasing(rawProgress, anim.easing);

      switch (anim.type) {
        case 'fade': {
          const isOut = anim.direction === 'out';
          opacity *= isOut ? Math.max(0, 1 - p) : Math.max(0, Math.min(1, p));
          break;
        }
        case 'slide': {
          const dist = 120 * intensity * (1 - p);
          const dir = anim.direction || 'up';
          if (dir === 'left') {
            dx += dist;
          } else if (dir === 'right') {
            dx -= dist;
          } else if (dir === 'down') {
            dy -= dist;
          } else {
            // 'up' or 'in' defaults to rising gracefully from below
            dy += dist;
          }
          opacity *= Math.max(0, Math.min(1, rawProgress * 1.45));
          break;
        }
        case 'zoom': {
          const isOut = anim.direction === 'out';
          const startScale = isOut ? 1.38 * Math.max(0.75, intensity) : Math.max(0.2, 1 - 0.42 * intensity);
          const s = Math.max(0.05, startScale + (1 - startScale) * p);
          scaleX *= s;
          scaleY *= s;
          opacity *= Math.max(0, Math.min(1, rawProgress * 1.35));
          break;
        }
        case 'rotate': {
          const targetAngle = anim.angle ?? 360;
          if (isInfinite) {
            rotationDeg += targetAngle * rawProgress;
          } else {
            rotationDeg += -targetAngle * (1 - p);
            opacity *= Math.max(0, Math.min(1, rawProgress * 1.5));
          }
          break;
        }
        case 'flip': {
          const angleY = 90 * (1 - p);
          flipRotateYDeg += angleY;
          scaleX *= Math.max(0.02, Math.abs(Math.cos((angleY * Math.PI) / 180)));
          opacity *= Math.max(0, Math.min(1, rawProgress * 1.5));
          break;
        }
        case 'bounce': {
          const cycles = isInfinite ? 1 : 2;
          const damp = isInfinite ? 1 : Math.max(0, 1 - rawProgress * 0.45);
          dy -= Math.abs(Math.sin(rawProgress * Math.PI * cycles)) * 28 * intensity * damp;
          break;
        }
        case 'pulse': {
          const pulseScale = 1 + Math.sin(rawProgress * Math.PI * 2) * 0.08 * intensity;
          scaleX *= pulseScale;
          scaleY *= pulseScale;
          break;
        }
        case 'shake': {
          const damp = isInfinite ? 1 : Math.max(0, 1 - rawProgress);
          dx += Math.sin(rawProgress * Math.PI * 6) * 14 * intensity * damp;
          break;
        }
        case 'float': {
          dy += Math.sin((elapsed / enterDuration) * Math.PI * 2) * 14 * intensity;
          break;
        }
        case 'path': {
          if (anim.pathData) {
            const startPt = samplePathAt(anim.pathData, 0);
            const curPt = samplePathAt(anim.pathData, Math.max(0, Math.min(1, p)));
            if (startPt && curPt) {
              dx += curPt.x - startPt.x;
              dy += curPt.y - startPt.y;
              if (anim.autoRotate !== false) {
                rotationDeg += curPt.angleDeg;
              }
            }
          }
          break;
        }
      }
    }
  }

  // ── STAGE 2: IDLE LOOP ANIMATION (after entrance completes) ──────────────
  if (anim.loop && anim.loop.type !== 'none') {
    const loopStart = hasEnter ? enterEnd : delay;
    if (timeSec >= loopStart) {
      const loopElapsed = timeSec - loopStart;
      const loopDur = Math.max(0.25, anim.loop.duration || 2.4);
      const loopPhase = (loopElapsed % loopDur) / loopDur;
      const loopIntensity = anim.loop.intensity ?? 1;
      // Smooth 0.25s fade-in envelope so loop joins seamlessly after entrance
      const blendIn = Math.min(1, loopElapsed / 0.25);

      switch (anim.loop.type) {
        case 'float':
          dy += Math.sin(loopPhase * Math.PI * 2) * 12 * loopIntensity * blendIn;
          break;
        case 'pulse': {
          const ps = 1 + Math.sin(loopPhase * Math.PI * 2) * 0.065 * loopIntensity * blendIn;
          scaleX *= ps;
          scaleY *= ps;
          break;
        }
        case 'bounce':
          dy -= Math.abs(Math.sin(loopPhase * Math.PI * 2)) * 20 * loopIntensity * blendIn;
          break;
        case 'shake':
          dx += Math.sin(loopPhase * Math.PI * 8) * 8 * loopIntensity * blendIn;
          break;
        case 'rotate':
          rotationDeg += loopPhase * 360 * loopIntensity;
          break;
      }
    }
  }

  // ── STAGE 3: EXIT ANIMATION ──────────────────────────────────────────────
  if (anim.exit && anim.exit.type !== 'none') {
    const exitDur = Math.max(0.1, anim.exit.duration || 0.5);
    const exitStart = anim.exit.startTime ?? Math.max(enterEnd, totalDuration - exitDur);
    if (timeSec >= exitStart) {
      const exitRaw = Math.min(1, (timeSec - exitStart) / exitDur);
      const ep = evaluateEasing(exitRaw, anim.exit.easing || 'ease-in');
      const exitIntensity = anim.exit.intensity ?? 1;

      switch (anim.exit.type) {
        case 'fade':
          opacity *= Math.max(0, 1 - ep);
          break;
        case 'slide': {
          const dist = 120 * exitIntensity * ep;
          const dir = anim.exit.direction || 'down';
          if (dir === 'left') {
            dx -= dist;
          } else if (dir === 'right') {
            dx += dist;
          } else if (dir === 'up') {
            dy -= dist;
          } else {
            dy += dist;
          }
          opacity *= Math.max(0, 1 - exitRaw);
          break;
        }
        case 'zoom': {
          const s = Math.max(0.05, 1 - 0.45 * exitIntensity * ep);
          scaleX *= s;
          scaleY *= s;
          opacity *= Math.max(0, 1 - exitRaw);
          break;
        }
        case 'flip': {
          const angleY = 90 * ep;
          flipRotateYDeg += angleY;
          scaleX *= Math.max(0.02, Math.abs(Math.cos((angleY * Math.PI) / 180)));
          opacity *= Math.max(0, 1 - exitRaw);
          break;
        }
      }
      if (exitRaw >= 1) {
        opacity = 0;
        isHidden = true;
      }
    }
  }

  // Precision per-property keyframe track overrides (cubic-Bezier graph editor curves)
  if (hasKeyframeTracks(anim)) {
    const kf = evaluateKeyframeTracks(anim.keyframes, timeSec);
    if (kf.dx !== undefined) {
      dx += kf.dx;
    }
    if (kf.dy !== undefined) {
      dy += kf.dy;
    }
    if (kf.scaleX !== undefined) {
      scaleX *= kf.scaleX;
    }
    if (kf.scaleY !== undefined) {
      scaleY *= kf.scaleY;
    }
    if (kf.rotationDeg !== undefined) {
      rotationDeg += kf.rotationDeg;
    }
    if (kf.opacity !== undefined) {
      opacity *= kf.opacity;
    }
  }

  return {
    dx,
    dy,
    scaleX,
    scaleY,
    rotationDeg,
    flipRotateYDeg,
    opacity: Math.max(0, Math.min(1, opacity)),
    isHidden: isHidden || opacity <= 0.001,
  };
}

/**
 * Evaluates a layer's motion transform including cycle-safe null/layer parenting inheritance.
 * Walks `parentLayerId` from child to root, composing parent animated deltas onto the child.
 */
export function evaluateLayerMotionWithParent(
  layer: Layer,
  allLayers: Layer[] | undefined,
  timeSec: number,
  totalDuration = 5
): EvaluatedMotionTransform {
  const local = evaluateLayerMotionAtTime(layer, timeSec, totalDuration);
  if (!allLayers || allLayers.length === 0 || !layer.animation?.parentLayerId) {
    return local;
  }
  const chain = getParentLayerChain(layer, allLayers);
  if (chain.length === 0) {
    return local;
  }
  let { dx, dy, scaleX, scaleY, rotationDeg, flipRotateYDeg, opacity, isHidden } = local;
  for (const parent of chain) {
    const pm = evaluateLayerMotionAtTime(parent, timeSec, totalDuration);
    dx += pm.dx;
    dy += pm.dy;
    scaleX *= pm.scaleX;
    scaleY *= pm.scaleY;
    rotationDeg += pm.rotationDeg;
    flipRotateYDeg += pm.flipRotateYDeg;
    opacity *= pm.opacity;
    isHidden = isHidden || pm.isHidden;
  }
  return {
    dx,
    dy,
    scaleX,
    scaleY,
    rotationDeg,
    flipRotateYDeg,
    opacity: Math.max(0, Math.min(1, opacity)),
    isHidden: isHidden || opacity <= 0.001,
  };
}

/**
 * Applies deterministic motion state directly onto a Layer copy for 2D canvas & MP4/WebM export.
 */
export function applyMotionToLayerForCanvas(layer: Layer, timeSec: number, totalDuration = 5): Layer {
  const m = evaluateLayerMotionAtTime(layer, timeSec, totalDuration);
  let nextLayer: Layer = layer;

  if (layer.type === 'text' && layer.animation?.textKinetic && layer.animation.textKinetic !== 'none') {
    const rawText = String((layer as any).text || '');
    const kt = evaluateKineticTextAtTime(rawText, layer.animation, timeSec);
    if (kt.mode === 'typewriter' || kt.mode === 'glitch-decode') {
      nextLayer = {
        ...nextLayer,
        text: kt.plainText,
      } as Layer;
    } else if (kt.tokens.length > 0) {
      // Preserve true per-line / per-word / per-character kinetic choreography for Canvas & MP4 export
      nextLayer = {
        ...nextLayer,
        _kineticTextState: kt,
      } as unknown as Layer;
    }
  }

  if (
    m === IDENTITY_TRANSFORM ||
    (m.dx === 0 &&
      m.dy === 0 &&
      m.scaleX === 1 &&
      m.scaleY === 1 &&
      m.rotationDeg === 0 &&
      m.opacity === 1 &&
      !m.isHidden)
  ) {
    return nextLayer;
  }

  const baseW = nextLayer.width || 100;
  const baseH = nextLayer.height || 100;
  const nw = Math.max(1, baseW * m.scaleX);
  const nh = Math.max(1, baseH * m.scaleY);

  return {
    ...nextLayer,
    x: nextLayer.x + m.dx + (baseW - nw) / 2,
    y: nextLayer.y + m.dy + (baseH - nh) / 2,
    width: nw,
    height: nh,
    rotation: (nextLayer.rotation || 0) + m.rotationDeg,
    opacity: (nextLayer.opacity ?? 1) * m.opacity,
  };
}

/**
 * Converts an evaluated motion transform into a GPU-friendly CSS style snippet.
 */
export function motionStateToCssStyle(m: EvaluatedMotionTransform): React.CSSProperties {
  const parts: string[] = [];
  if (Math.abs(m.dx) > 0.05 || Math.abs(m.dy) > 0.05) {
    parts.push(`translate3d(${m.dx.toFixed(2)}px, ${m.dy.toFixed(2)}px, 0)`);
  }
  if (Math.abs(m.rotationDeg) > 0.05) {
    parts.push(`rotate(${m.rotationDeg.toFixed(2)}deg)`);
  }
  if (Math.abs(m.flipRotateYDeg) > 0.05) {
    parts.push(`perspective(900px) rotateY(${m.flipRotateYDeg.toFixed(2)}deg)`);
  } else if (Math.abs(m.scaleX - 1) > 0.002 || Math.abs(m.scaleY - 1) > 0.002) {
    parts.push(`scale(${m.scaleX.toFixed(4)}, ${m.scaleY.toFixed(4)})`);
  }

  return {
    transform: parts.length > 0 ? parts.join(' ') : undefined,
    opacity: m.opacity,
    animationName: 'none',
    willChange: 'transform, opacity',
  };
}

/**
 * Safely merges base layer CSS style with motion CSS style so base rotation/flip/opacity are never clobbered.
 */
export function mergeLayerMotionStyle(
  baseStyle: React.CSSProperties,
  motionStyle: React.CSSProperties
): React.CSSProperties {
  if (!motionStyle || Object.keys(motionStyle).length === 0) {
    return baseStyle;
  }
  const combinedTransform =
    baseStyle.transform && motionStyle.transform
      ? `${motionStyle.transform} ${baseStyle.transform}`
      : motionStyle.transform || baseStyle.transform;

  const baseOpacity = typeof baseStyle.opacity === 'number' ? baseStyle.opacity : 1;
  const motionOpacity = typeof motionStyle.opacity === 'number' ? motionStyle.opacity : undefined;

  return {
    ...baseStyle,
    ...motionStyle,
    transform: combinedTransform,
    opacity: motionOpacity !== undefined ? baseOpacity * motionOpacity : baseStyle.opacity,
  };
}
