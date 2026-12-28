/**
 * Reference Reel -> Motion Style Sheet Extractor
 *
 * 100% deterministic, client-side, $0 AI credits.
 * Samples video frames + audio transients from any uploaded reference MP4/WebM/MOV
 * and extracts:
 *   - Scene cut timestamps & per-scene durations
 *   - BPM & audio pacing (via motionAudioEngine, with cut-cadence fallback)
 *   - Caption cadence & kinetic text preset recommendation
 *   - Dominant 4-swatch color palette (WCAG contrast-checked primaryText)
 *   - Transition & cubic-Bezier easing curve mapped to Kreathief's motion engine
 */

import type {
  AnimationEasing,
  AnimationSettings,
  Artboard,
  ArtboardCameraPreset,
  ArtboardMotionSettings,
  CubicBezierTuple,
  KineticTextAnimation,
  Layer,
} from '../types';
import { ARTBOARD_TRANSITION_OPTIONS, type ArtboardTransitionId } from '../utils/motion/artboardTransitions';
import { motionAudioEngine } from '../utils/motion/motionAudioEngine';
import { getContrastRatio, getLuminance, hexToRGB, rgbToHex } from '../utils/colorUtils';
import { authFetch } from '../utils/authFetch';
import { log } from '../utils/log';
import {
  buildMotionBlueprintFromStyleSheet,
  type MotionBlueprint,
  type MotionBrandContext,
  type MotionShot,
  type MotionShotLayout,
} from './motionBlueprintEngine';

export type ReferencePacingProfile = 'rapid-viral' | 'editorial' | 'cinematic';

export interface ReferenceShotKeyframe {
  shotIndex: number;
  timestampSec: number;
  durationSec: number;
  dataUrl: string;
}

export interface ReferenceColorSwatch {
  hex: string;
  share: number; // 0..1
}

export interface ReferenceCaptionCadence {
  wordsPerBeat: number;
  avgCaptionHoldSec: number;
  style: KineticTextAnimation;
  label: string;
}

export interface ReferenceMotionPalette {
  background: string;
  surface: string;
  primaryText: string;
  accent: string;
  swatches: ReferenceColorSwatch[];
}

export interface ReferenceMotionStyleSheet {
  sourceName: string;
  durationSec: number;
  width: number;
  height: number;
  aspectRatio: string;
  cutTimestamps: number[];
  sceneDurations: number[];
  avgShotDurationSec: number;
  pacingProfile: ReferencePacingProfile;
  bpm: number;
  beatTimestamps: number[];
  captionCadence: ReferenceCaptionCadence;
  recommendedTransition: ArtboardTransitionId;
  recommendedEasing: AnimationEasing;
  recommendedCubicBezier: CubicBezierTuple;
  recommendedCamera: ArtboardCameraPreset;
  palette: ReferenceMotionPalette;
  audioAnalyzed: boolean;
  keyframes?: ReferenceShotKeyframe[];
  storyboardDataUrl?: string;
}

export interface ApplyStyleSheetOptions {
  applyDurations?: boolean;
  applyMotion?: boolean;
  applyPalette?: boolean;
}

export interface StyleSheetApplyPlan {
  artboardPatches: Array<{
    id: string;
    backgroundColor?: string;
    motionSettings: ArtboardMotionSettings;
  }>;
  layerUpdates: Array<{
    artboardId: string;
    layerId: string;
    patch: Partial<Layer>;
  }>;
}

/**
 * Converts RGBA ImageData buffer into a compact BT.709 grayscale luma array.
 */
export function rgbaToLuma(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  const count = Math.floor(rgba.length / 4);
  const out = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const base = i * 4;
    out[i] = Math.round(0.2126 * rgba[base] + 0.7152 * rgba[base + 1] + 0.0722 * rgba[base + 2]);
  }
  return out;
}

/**
 * Normalized mean absolute luminance difference in [0, 1] between two equal-sized frames.
 */
export function computeFrameDistance(prevLuma: Uint8Array, nextLuma: Uint8Array): number {
  const len = Math.min(prevLuma.length, nextLuma.length);
  if (len === 0) {
    return 0;
  }
  let sum = 0;
  for (let i = 0; i < len; i++) {
    sum += Math.abs(nextLuma[i] - prevLuma[i]);
  }
  return sum / (len * 255);
}

/**
 * Combined cut score sensitive to both full-frame cuts and graphic/text swaps on
 * constant dark or light backgrounds (blends mean luma delta + changed-pixel ratio).
 */
export function computeSceneChangeScore(prevLuma: Uint8Array, nextLuma: Uint8Array): number {
  const len = Math.min(prevLuma.length, nextLuma.length);
  if (len === 0) {
    return 0;
  }
  let sum = 0;
  let changedPixels = 0;
  for (let i = 0; i < len; i++) {
    const d = Math.abs(nextLuma[i] - prevLuma[i]);
    sum += d;
    if (d >= 20) {
      changedPixels++;
    }
  }
  const meanDiff = sum / (len * 255);
  const changedRatio = changedPixels / len;
  return Math.max(meanDiff, changedRatio * 0.55);
}

/**
 * Adaptive scene-cut detector over frame-to-frame luminance deltas.
 * Always begins with timestamp 0 and enforces a minimum shot length (`minGapSec`).
 */
export function detectSceneCuts(
  frameDiffs: number[],
  sampleIntervalSec: number,
  durationSec: number,
  options?: { minGapSec?: number; sensitivity?: number }
): number[] {
  const cuts: number[] = [0];
  if (frameDiffs.length < 2 || sampleIntervalSec <= 0 || durationSec <= 0) {
    return cuts;
  }

  const minGapSec = options?.minGapSec ?? 0.55;
  const sensitivity = options?.sensitivity ?? 1.35;

  let sum = 0;
  for (let i = 0; i < frameDiffs.length; i++) {
    sum += frameDiffs[i];
  }
  const mean = sum / frameDiffs.length;

  let varSum = 0;
  for (let i = 0; i < frameDiffs.length; i++) {
    const d = frameDiffs[i] - mean;
    varSum += d * d;
  }
  const std = Math.sqrt(varSum / frameDiffs.length);
  const threshold = Math.max(0.04, mean + std * sensitivity, mean * 2.2);

  let lastCutSec = 0;
  for (let i = 0; i < frameDiffs.length; i++) {
    const diff = frameDiffs[i];
    const isLocalPeak =
      (i === 0 || diff >= frameDiffs[i - 1]) && (i === frameDiffs.length - 1 || diff >= frameDiffs[i + 1]);
    const t = Number(((i + 1) * sampleIntervalSec).toFixed(2));
    if (t >= durationSec - 0.35) {
      continue;
    }
    if (isLocalPeak && diff >= threshold && t - lastCutSec >= minGapSec) {
      cuts.push(t);
      lastCutSec = t;
    }
  }

  return cuts;
}

function rgbDistance(hexA: string, hexB: string): number {
  const a = hexToRGB(hexA);
  const b = hexToRGB(hexB);
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function colorSaturation(hex: string): number {
  const { r, g, b } = hexToRGB(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

/**
 * Picks a WCAG-legible primary text color against any background hex.
 */
export function pickReadableTextColor(backgroundHex: string): string {
  const whiteRatio = getContrastRatio(backgroundHex, '#fafafa');
  const inkRatio = getContrastRatio(backgroundHex, '#111114');
  return whiteRatio >= inkRatio ? '#fafafa' : '#111114';
}

/**
 * Quantizes raw RGB triplets into a 15-bit histogram and extracts up to `maxSwatches`
 * perceptually distinct dominant colors plus derived semantic roles.
 */
export function extractPaletteFromRgbSamples(
  rgbSamples: Uint8Array | number[],
  maxSwatches = 4
): ReferenceMotionPalette {
  const fallbackSwatches: ReferenceColorSwatch[] = [
    { hex: '#101014', share: 0.45 },
    { hex: '#26262e', share: 0.25 },
    { hex: '#fafafa', share: 0.18 },
    { hex: '#f59e0b', share: 0.12 },
  ];

  const pixelCount = Math.floor(rgbSamples.length / 3);
  if (pixelCount === 0) {
    return {
      background: '#101014',
      surface: '#26262e',
      primaryText: '#fafafa',
      accent: '#f59e0b',
      swatches: fallbackSwatches,
    };
  }

  // 5-bit per channel histogram -> 32768 buckets
  const counts = new Uint32Array(32768);
  const sumR = new Float64Array(32768);
  const sumG = new Float64Array(32768);
  const sumB = new Float64Array(32768);

  for (let i = 0; i < pixelCount; i++) {
    const base = i * 3;
    const r = rgbSamples[base];
    const g = rgbSamples[base + 1];
    const b = rgbSamples[base + 2];
    const bucket = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    counts[bucket]++;
    sumR[bucket] += r;
    sumG[bucket] += g;
    sumB[bucket] += b;
  }

  const ranked: Array<{ bucket: number; count: number; hex: string }> = [];
  for (let b = 0; b < 32768; b++) {
    const c = counts[b];
    if (c === 0) {
      continue;
    }
    const r = Math.round(sumR[b] / c);
    const g = Math.round(sumG[b] / c);
    const bl = Math.round(sumB[b] / c);
    ranked.push({ bucket: b, count: c, hex: rgbToHex(r, g, bl) });
  }
  ranked.sort((a, b) => b.count - a.count);

  const selected: Array<{ hex: string; count: number }> = [];
  for (const item of ranked) {
    if (selected.length >= maxSwatches) {
      break;
    }
    if (selected.every((s) => rgbDistance(s.hex, item.hex) >= 48)) {
      selected.push({ hex: item.hex, count: item.count });
    }
  }

  // Fill with neutral fallbacks only if the reference is a single flat solid color
  if (selected.length === 0) {
    selected.push({ hex: ranked[0].hex, count: ranked[0].count });
  }
  const totalSelected = selected.reduce((acc, s) => acc + s.count, 0) || 1;
  const swatches: ReferenceColorSwatch[] = selected.map((s) => ({
    hex: s.hex,
    share: Number((s.count / totalSelected).toFixed(3)),
  }));

  const background = swatches[0].hex;
  const primaryText = pickReadableTextColor(background);

  // Accent: most saturated non-background swatch, or fallback contrasting swatch
  const nonBg = swatches.slice(1);
  let accent =
    nonBg[0]?.hex ||
    (getLuminance(hexToRGB(background).r, hexToRGB(background).g, hexToRGB(background).b) < 0.4
      ? '#f59e0b'
      : '#2563eb');
  let bestSat = -1;
  for (const sw of nonBg) {
    const sat = colorSaturation(sw.hex);
    if (sat > bestSat) {
      bestSat = sat;
      accent = sw.hex;
    }
  }

  const surface = nonBg.find((sw) => sw.hex !== accent)?.hex || nonBg[0]?.hex || background;

  return {
    background,
    surface,
    primaryText,
    accent,
    swatches,
  };
}

function formatAspectLabel(width: number, height: number): string {
  if (!width || !height) {
    return '9:16';
  }
  const ratio = width / height;
  if (Math.abs(ratio - 9 / 16) < 0.12) {
    return '9:16';
  }
  if (Math.abs(ratio - 4 / 5) < 0.12) {
    return '4:5';
  }
  if (Math.abs(ratio - 1) < 0.12) {
    return '1:1';
  }
  if (Math.abs(ratio - 16 / 9) < 0.15) {
    return '16:9';
  }
  return `${width}x${height}`;
}

export interface DeriveStyleSignalsInput {
  sourceName: string;
  durationSec: number;
  width: number;
  height: number;
  cutTimestamps: number[];
  avgCutSharpness: number; // mean diff at detected cuts, 0..1
  detectedBpm: number | null;
  beatTimestamps: number[];
  palette: ReferenceMotionPalette;
  audioAnalyzed: boolean;
  keyframes?: ReferenceShotKeyframe[];
  storyboardDataUrl?: string;
}

/**
 * Pure builder combining visual cut analysis, palette extraction, and audio tempo
 * into a ready-to-apply `ReferenceMotionStyleSheet`.
 */
export function deriveMotionStyleFromSignals(input: DeriveStyleSignalsInput): ReferenceMotionStyleSheet {
  const safeDuration = Math.max(1, Number(input.durationSec.toFixed(2)));
  const sortedCuts = Array.from(new Set([0, ...input.cutTimestamps.filter((t) => t > 0 && t < safeDuration)])).sort(
    (a, b) => a - b
  );

  const sceneDurations: number[] = [];
  for (let i = 0; i < sortedCuts.length; i++) {
    const start = sortedCuts[i];
    const end = i < sortedCuts.length - 1 ? sortedCuts[i + 1] : safeDuration;
    const clamped = Math.max(0.8, Math.min(8.0, Number((end - start).toFixed(2))));
    sceneDurations.push(clamped);
  }
  if (sceneDurations.length === 0) {
    sceneDurations.push(Math.min(5, safeDuration));
  }

  const avgShotDurationSec = Number((sceneDurations.reduce((a, b) => a + b, 0) / sceneDurations.length).toFixed(2));

  let pacingProfile: ReferencePacingProfile;
  if (avgShotDurationSec <= 1.65) {
    pacingProfile = 'rapid-viral';
  } else if (avgShotDurationSec <= 3.3) {
    pacingProfile = 'editorial';
  } else {
    pacingProfile = 'cinematic';
  }

  // Fallback BPM from average shot cadence when audio track is silent/unavailable
  const inferredBpm = Math.max(76, Math.min(165, Math.round((60 / Math.max(0.6, avgShotDurationSec)) * 2)));
  const bpm =
    input.detectedBpm && input.detectedBpm >= 60 && input.detectedBpm <= 200
      ? Math.round(input.detectedBpm)
      : inferredBpm;

  const beatStep = 60 / bpm;
  const beatTimestamps =
    input.beatTimestamps.length > 0
      ? input.beatTimestamps
      : Array.from({ length: Math.min(48, Math.floor(safeDuration / beatStep)) }, (_, i) =>
          Number((i * beatStep).toFixed(2))
        );

  let captionCadence: ReferenceCaptionCadence;
  let recommendedTransition: ArtboardTransitionId;
  let recommendedEasing: AnimationEasing;
  let recommendedCubicBezier: CubicBezierTuple;
  let recommendedCamera: ArtboardCameraPreset;

  if (pacingProfile === 'rapid-viral') {
    captionCadence = {
      wordsPerBeat: 1,
      avgCaptionHoldSec: Number(Math.max(0.5, Math.min(1.4, avgShotDurationSec * 0.7)).toFixed(2)),
      style: 'word-pop',
      label: 'Word Pop',
    };
    recommendedTransition = input.avgCutSharpness > 0.28 ? 'flash-cut' : 'zoom-in';
    recommendedEasing = 'expo-out';
    recommendedCubicBezier = [0.16, 1, 0.3, 1];
    recommendedCamera = 'beat-punch';
  } else if (pacingProfile === 'editorial') {
    captionCadence = {
      wordsPerBeat: 2,
      avgCaptionHoldSec: Number(Math.max(1.0, Math.min(2.4, avgShotDurationSec * 0.75)).toFixed(2)),
      style: 'mask-rise',
      label: 'Mask Rise',
    };
    recommendedTransition = input.avgCutSharpness > 0.26 ? 'slide-left' : 'crossfade';
    recommendedEasing = 'spring';
    recommendedCubicBezier = [0.22, 1.15, 0.36, 1];
    recommendedCamera = 'dolly-push';
  } else {
    captionCadence = {
      wordsPerBeat: 4,
      avgCaptionHoldSec: Number(Math.max(1.8, Math.min(3.5, avgShotDurationSec * 0.8)).toFixed(2)),
      style: 'mask-rise',
      label: 'Smooth Rise',
    };
    recommendedTransition = 'blur-dissolve';
    recommendedEasing = 'ease-out';
    recommendedCubicBezier = [0.25, 0.1, 0.25, 1];
    recommendedCamera = 'ken-burns';
  }

  return {
    sourceName: input.sourceName,
    durationSec: safeDuration,
    width: input.width,
    height: input.height,
    aspectRatio: formatAspectLabel(input.width, input.height),
    cutTimestamps: sortedCuts,
    sceneDurations,
    avgShotDurationSec,
    pacingProfile,
    bpm,
    beatTimestamps,
    captionCadence,
    recommendedTransition,
    recommendedEasing,
    recommendedCubicBezier,
    recommendedCamera,
    palette: input.palette,
    audioAnalyzed: input.audioAnalyzed,
  };
}

/**
 * Pure planner that maps an extracted style sheet onto Kreathief's artboards and layers
 * so updates can be applied cleanly in a single undoable history step.
 */
export function buildStyleSheetApplyPlan(
  artboards: Artboard[],
  styleSheet: ReferenceMotionStyleSheet,
  options?: ApplyStyleSheetOptions
): StyleSheetApplyPlan {
  const applyDurations = options?.applyDurations !== false;
  const applyMotion = options?.applyMotion !== false;
  const applyPalette = options?.applyPalette !== false;

  const artboardPatches: StyleSheetApplyPlan['artboardPatches'] = [];
  const layerUpdates: StyleSheetApplyPlan['layerUpdates'] = [];

  artboards.forEach((board, boardIdx) => {
    const prevMotion = board.motionSettings || {};
    const nextMotion: ArtboardMotionSettings = { ...prevMotion };

    if (applyDurations) {
      const dur =
        styleSheet.sceneDurations[boardIdx % styleSheet.sceneDurations.length] ?? styleSheet.avgShotDurationSec;
      nextMotion.duration = Math.max(0.8, Math.min(8.0, Number(dur.toFixed(2))));
      nextMotion.bpm = styleSheet.bpm;
    }

    if (applyMotion) {
      nextMotion.transition = styleSheet.recommendedTransition;
      nextMotion.camera = styleSheet.recommendedCamera;
    }

    const patch: StyleSheetApplyPlan['artboardPatches'][number] = {
      id: board.id,
      motionSettings: nextMotion,
    };
    if (applyPalette) {
      patch.backgroundColor = styleSheet.palette.background;
    }
    artboardPatches.push(patch);

    const beatStagger = Math.max(0.06, Math.min(0.28, Number(((60 / Math.max(60, styleSheet.bpm)) * 0.25).toFixed(2))));

    board.layers.forEach((layer, layerIdx) => {
      const patchLayer: Partial<Layer> = {};

      if (applyMotion) {
        const existingAnim: Partial<AnimationSettings> = layer.animation || {};
        const nextAnim: AnimationSettings = {
          type: existingAnim.type && existingAnim.type !== 'none' ? existingAnim.type : 'slide',
          direction: existingAnim.direction || 'up',
          duration: Math.max(0.25, Math.min(0.85, Number((styleSheet.avgShotDurationSec * 0.35).toFixed(2)))),
          iterationCount: 1,
          ...existingAnim,
          // Always apply the extracted curve & beat stagger
          easing: styleSheet.recommendedEasing,
          cubicBezier: styleSheet.recommendedCubicBezier,
          delay: Number((layerIdx * beatStagger).toFixed(2)),
        };
        if (layer.type === 'text') {
          nextAnim.textKinetic = styleSheet.captionCadence.style;
        }
        patchLayer.animation = nextAnim;
      }

      if (applyPalette && layer.type === 'text') {
        const fill = layerIdx === 0 ? styleSheet.palette.primaryText : styleSheet.palette.primaryText;
        (patchLayer as { color?: string }).color = fill;
      }

      if (Object.keys(patchLayer).length > 0) {
        layerUpdates.push({
          artboardId: board.id,
          layerId: layer.id,
          patch: patchLayer,
        });
      }
    });
  });

  return { artboardPatches, layerUpdates };
}

function waitForEvent(target: EventTarget, eventName: string, timeoutMs = 8000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      target.removeEventListener(eventName, onOk);
      reject(new Error(`Timed out waiting for ${eventName}`));
    }, timeoutMs);
    const onOk = () => {
      clearTimeout(timer);
      target.removeEventListener(eventName, onOk);
      resolve();
    };
    target.addEventListener(eventName, onOk, { once: true });
  });
}

/**
 * Extracts a deterministic `ReferenceMotionStyleSheet` directly in the browser
 * from an uploaded MP4/WebM/MOV file (0 AI credits, zero server upload).
 */
export async function extractMotionStyleSheetFromVideo(
  file: File,
  onProgress?: (percent: number, stage: string) => void
): Promise<ReferenceMotionStyleSheet> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.src = objectUrl;

  try {
    onProgress?.(5, 'Reading video metadata');
    await waitForEvent(video, 'loadedmetadata', 10000);

    const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5;
    const width = video.videoWidth || 1080;
    const height = video.videoHeight || 1920;

    // Sample up to 120 frames, capped at 5 fps for fast deterministic analysis
    const maxSamples = 120;
    const rawSampleRate = Math.min(5, Math.max(2, maxSamples / durationSec));
    const sampleCount = Math.max(4, Math.min(maxSamples, Math.floor(durationSec * rawSampleRate)));
    const sampleIntervalSec = durationSec / sampleCount;

    const canvas = document.createElement('canvas');
    const sw = 64;
    const sh = 36;
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context for frame sampling.');
    }

    const frameDiffs: number[] = [];
    const rgbAccumulator: number[] = [];
    let prevLuma: Uint8Array | null = null;
    const paletteStride = Math.max(1, Math.floor(sampleCount / 14));

    for (let i = 0; i < sampleCount; i++) {
      const targetTime = Math.min(durationSec - 0.05, Math.max(0, i * sampleIntervalSec));
      if (Math.abs(video.currentTime - targetTime) > 0.01) {
        const seeked = waitForEvent(video, 'seeked', 5000);
        video.currentTime = targetTime;
        await seeked;
      }
      ctx.drawImage(video, 0, 0, sw, sh);
      const imageData = ctx.getImageData(0, 0, sw, sh).data;
      const luma = rgbaToLuma(imageData);

      if (prevLuma) {
        frameDiffs.push(computeSceneChangeScore(prevLuma, luma));
      }
      prevLuma = luma;

      if (i % paletteStride === 0) {
        // Stride by 4 pixels for speed while keeping full-frame color distribution
        for (let p = 0; p < imageData.length; p += 16) {
          rgbAccumulator.push(imageData[p], imageData[p + 1], imageData[p + 2]);
        }
      }

      if (i % 4 === 0 || i === sampleCount - 1) {
        const pct = 10 + Math.round(((i + 1) / sampleCount) * 70);
        onProgress?.(pct, `Sampling frame ${i + 1}/${sampleCount}`);
      }
    }

    const cutTimestamps = detectSceneCuts(frameDiffs, sampleIntervalSec, durationSec);
    let cutDiffSum = 0;
    let cutDiffCount = 0;
    for (let c = 1; c < cutTimestamps.length; c++) {
      const idx = Math.max(0, Math.min(frameDiffs.length - 1, Math.round(cutTimestamps[c] / sampleIntervalSec) - 1));
      cutDiffSum += frameDiffs[idx];
      cutDiffCount++;
    }
    const avgCutSharpness = cutDiffCount > 0 ? cutDiffSum / cutDiffCount : 0.18;
    const palette = extractPaletteFromRgbSamples(rgbAccumulator, 4);

    // Capture up to 6 representative shot midpoint keyframes + contact sheet for VLM breakdown & UI preview
    onProgress?.(82, 'Capturing shot keyframes');
    const keyframes: ReferenceShotKeyframe[] = [];
    let storyboardDataUrl: string | undefined;
    try {
      const maxShots = Math.min(6, cutTimestamps.length);
      const thumbW = 240;
      const thumbH = Math.max(120, Math.min(320, Math.round((height / Math.max(1, width)) * thumbW)));
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = thumbW;
      thumbCanvas.height = thumbH;
      const tCtx = thumbCanvas.getContext('2d');

      if (tCtx) {
        for (let s = 0; s < maxShots; s++) {
          const start = cutTimestamps[s];
          const end = s + 1 < cutTimestamps.length ? cutTimestamps[s + 1] : durationSec;
          const dur = Math.max(0.8, Math.min(8.0, Number((end - start).toFixed(2))));
          const mid = Math.min(durationSec - 0.05, Math.max(0, start + (end - start) * 0.45));
          if (Math.abs(video.currentTime - mid) > 0.02) {
            const seeked = waitForEvent(video, 'seeked', 4000);
            video.currentTime = mid;
            await seeked;
          }
          tCtx.drawImage(video, 0, 0, thumbW, thumbH);
          keyframes.push({
            shotIndex: s + 1,
            timestampSec: Number(mid.toFixed(2)),
            durationSec: dur,
            dataUrl: thumbCanvas.toDataURL('image/jpeg', 0.65),
          });
        }

        if (keyframes.length > 0) {
          const cols = Math.min(3, keyframes.length);
          const rows = Math.ceil(keyframes.length / cols);
          const pad = 8;
          const labelH = 20;
          const sheetCanvas = document.createElement('canvas');
          sheetCanvas.width = cols * thumbW + (cols + 1) * pad;
          sheetCanvas.height = rows * (thumbH + labelH) + (rows + 1) * pad;
          const sCtx = sheetCanvas.getContext('2d');
          if (sCtx) {
            sCtx.fillStyle = '#09090B';
            sCtx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);
            sCtx.font = '600 12px monospace';
            for (let k = 0; k < keyframes.length; k++) {
              const kf = keyframes[k];
              const col = k % cols;
              const row = Math.floor(k / cols);
              const x = pad + col * (thumbW + pad);
              const y = pad + row * (thumbH + labelH + pad);
              const img = await new Promise<HTMLImageElement | null>((resolve) => {
                const el = new Image();
                el.onload = () => resolve(el);
                el.onerror = () => resolve(null);
                el.src = kf.dataUrl;
              });
              if (img) {
                sCtx.drawImage(img, x, y, thumbW, thumbH);
              }
              sCtx.fillStyle = '#E4E4E7';
              sCtx.fillText(`SHOT 0${kf.shotIndex} (${kf.durationSec}s)`, x + 4, y + thumbH + 14);
            }
            storyboardDataUrl = sheetCanvas.toDataURL('image/jpeg', 0.72);
          }
        }
      }
    } catch (kfErr) {
      log.warn('[referenceReelExtractor] Keyframe contact sheet capture skipped', kfErr);
    }

    // Best-effort audio tempo extraction (reuses Kreathief's motionAudioEngine)
    let detectedBpm: number | null = null;
    let beatTimestamps: number[] = [];
    let audioAnalyzed = false;

    onProgress?.(90, 'Analyzing audio pacing');
    try {
      const { track } = await motionAudioEngine.decodeAndAnalyzeFile(file, 64);
      const bpmCandidate = track?.detectedBpm;
      if (typeof bpmCandidate === 'number' && Number.isFinite(bpmCandidate) && bpmCandidate > 0) {
        detectedBpm = bpmCandidate;
        beatTimestamps = Array.isArray(track.transients) ? track.transients : [];
        audioAnalyzed = true;
      }
    } catch (audioErr) {
      log.warn('[referenceReelExtractor] No decodable audio track; using cut-cadence BPM', audioErr);
    }

    onProgress?.(100, 'Style sheet extracted');

    const baseSheet = deriveMotionStyleFromSignals({
      sourceName: file.name,
      durationSec,
      width,
      height,
      cutTimestamps,
      avgCutSharpness,
      detectedBpm,
      beatTimestamps,
      palette,
      audioAnalyzed,
    });

    return {
      ...baseSheet,
      keyframes: keyframes.length > 0 ? keyframes : undefined,
      storyboardDataUrl,
    };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

const VALID_SHOT_LAYOUTS: MotionShotLayout[] = [
  'hero-title',
  'split-showcase',
  'stat-callout',
  'feature-grid',
  'cta-endcard',
];

const VALID_SHOT_CAMERAS: ArtboardCameraPreset[] = ['static', 'ken-burns', 'dolly-push', 'beat-punch', 'handheld'];

const VALID_SHOT_TRANSITIONS: ArtboardTransitionId[] = ARTBOARD_TRANSITION_OPTIONS.map((t) => t.id);

/**
 * Pure parser that safely merges multimodal VLM shot-breakdown JSON onto a deterministic
 * base `MotionBlueprint`, preserving valid timings and rejecting malformed enums.
 */
export function parseVisionBreakdownResponse(
  rawContent: string,
  baseBlueprint: MotionBlueprint
): MotionBlueprint | null {
  try {
    const cleaned = rawContent
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned);
    if (!parsed || !Array.isArray(parsed.shots) || parsed.shots.length === 0) {
      return null;
    }

    const mergedShots: MotionShot[] = baseBlueprint.shots.map((fallbackShot, idx) => {
      const candidate = parsed.shots[idx];
      if (!candidate || typeof candidate !== 'object') {
        return fallbackShot;
      }

      const layoutRaw = String(candidate.layout || '').toLowerCase() as MotionShotLayout;
      const layout: MotionShotLayout = VALID_SHOT_LAYOUTS.includes(layoutRaw) ? layoutRaw : fallbackShot.layout;

      const cameraRaw = String(candidate.camera || '').toLowerCase() as ArtboardCameraPreset;
      const camera: ArtboardCameraPreset = VALID_SHOT_CAMERAS.includes(cameraRaw) ? cameraRaw : fallbackShot.camera;

      const transRaw = String(candidate.transition || '').toLowerCase() as ArtboardTransitionId;
      const transition: ArtboardTransitionId = VALID_SHOT_TRANSITIONS.includes(transRaw)
        ? transRaw
        : fallbackShot.transition;

      const bullets = Array.isArray(candidate.bullets)
        ? candidate.bullets
            .map((b: unknown) => String(b || '').trim())
            .filter(Boolean)
            .slice(0, 3)
        : fallbackShot.bullets;

      return {
        ...fallbackShot,
        title:
          typeof candidate.title === 'string' && candidate.title.trim()
            ? candidate.title.trim().slice(0, 40)
            : fallbackShot.title,
        layout,
        eyebrow:
          typeof candidate.eyebrow === 'string' && candidate.eyebrow.trim()
            ? candidate.eyebrow.trim().slice(0, 42)
            : fallbackShot.eyebrow,
        headline:
          typeof candidate.headline === 'string' && candidate.headline.trim()
            ? candidate.headline.trim().slice(0, 88)
            : fallbackShot.headline,
        subcopy:
          typeof candidate.subcopy === 'string' && candidate.subcopy.trim()
            ? candidate.subcopy.trim().slice(0, 140)
            : fallbackShot.subcopy,
        statValue:
          typeof candidate.statValue === 'string' && candidate.statValue.trim()
            ? candidate.statValue.trim().slice(0, 14)
            : fallbackShot.statValue,
        bullets: bullets && bullets.length > 0 ? bullets : fallbackShot.bullets,
        ctaLabel:
          typeof candidate.ctaLabel === 'string' && candidate.ctaLabel.trim()
            ? candidate.ctaLabel.trim().slice(0, 28)
            : fallbackShot.ctaLabel,
        camera,
        transition,
        useAltBackground: layout === 'stat-callout' || layout === 'cta-endcard',
      };
    });

    return {
      ...baseBlueprint,
      name:
        typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 64) : baseBlueprint.name,
      shots: mergedShots,
    };
  } catch {
    return null;
  }
}

export interface ReferenceVisionBlueprintResult {
  blueprint: MotionBlueprint;
  usedVision: boolean;
  note?: string;
}

/**
 * Analyzes an extracted reference video's storyboard contact sheet via OpenRouter multimodal vision
 * to reconstruct a shot-by-shot `MotionBlueprint` tailored to the user's brand and product.
 * Falls back cleanly to deterministic zero-credit reconstruction if offline or unauthenticated.
 */
export async function analyzeReferenceVideoToMotionBlueprint(
  styleSheet: ReferenceMotionStyleSheet,
  brandContext: Partial<MotionBrandContext>,
  options?: { useVision?: boolean }
): Promise<ReferenceVisionBlueprintResult> {
  const baseBlueprint = buildMotionBlueprintFromStyleSheet(styleSheet, brandContext);
  const wantVision = options?.useVision !== false;

  if (!wantVision || !styleSheet.storyboardDataUrl) {
    return {
      blueprint: baseBlueprint,
      usedVision: false,
      note: wantVision ? 'No storyboard frame available; rebuilt deterministically.' : undefined,
    };
  }

  const brandName = brandContext.brandName?.trim() || brandContext.brandKit?.name?.trim() || 'Kreathief';
  const tagline = brandContext.tagline?.trim() || 'Design and launch faster in one editable studio.';
  const productUrl = brandContext.productUrl?.trim() || brandContext.brandKit?.domain?.trim() || 'kreathief.com';
  const ctaText = brandContext.ctaText?.trim() || 'START FREE';
  const shotSummary = baseBlueprint.shots
    .map((s) => `Shot ${s.index}: ${s.durationSec}s (default layout: ${s.layout})`)
    .join('\n');

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 22_000) : null;

  try {
    const res = await authFetch('/api/openrouter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: JSON.stringify({
        model: 'anthropic/claude-haiku-5.5',
        max_tokens: 1100,
        temperature: 0.25,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `You are a senior motion graphics director converting a reference launch video storyboard into an editable shot-by-shot Motion.md plan for a new brand.

Reference video pacing: ${styleSheet.pacingProfile}, ${styleSheet.bpm} BPM, aspect ${styleSheet.aspectRatio}, ${baseBlueprint.shots.length} shots:
${shotSummary}

Target brand to rebuild this video for:
- Brand: ${brandName}
- Offer / Tagline: ${tagline}
- URL: ${productUrl}
- Primary CTA: ${ctaText}

Inspect the attached shot contact sheet. Preserve the exact pacing, visual energy, and narrative progression of the reference video, but write original, crisp, zero-fluff copy tailored specifically to ${brandName}. Never use emojis or filler hype.

Return ONLY valid JSON with this exact shape:
{
  "name": string,
  "shots": [
    {
      "title": string (2-4 words),
      "layout": one of ["hero-title", "split-showcase", "stat-callout", "feature-grid", "cta-endcard"],
      "eyebrow": string (short uppercase kicker, max 30 chars),
      "headline": string (punchy display headline, max 52 chars),
      "subcopy": string (1 crisp sentence, max 90 chars),
      "statValue": string (short metric like "10x" or "450GSM" if layout is "stat-callout", else ""),
      "bullets": string[] (exactly 3 concise points if layout is "feature-grid", else []),
      "ctaLabel": string (if layout is "cta-endcard", else ""),
      "camera": one of ["static", "ken-burns", "dolly-push", "beat-punch", "handheld"],
      "transition": one of ["crossfade", "slide-left", "slide-up", "zoom-in", "flash-cut", "blur-dissolve"]
    }
  ]
}
The shots array MUST have exactly ${baseBlueprint.shots.length} items, ending with a "cta-endcard" shot.`,
              },
              {
                type: 'image_url',
                image_url: { url: styleSheet.storyboardDataUrl },
              },
            ],
          },
        ],
      }),
    });

    if (res.ok) {
      const payload = await res.json();
      const rawContent = payload?.choices?.[0]?.message?.content;
      const enhanced = typeof rawContent === 'string' ? parseVisionBreakdownResponse(rawContent, baseBlueprint) : null;
      if (enhanced) {
        return { blueprint: enhanced, usedVision: true };
      }
    }
  } catch (err) {
    log.warn('[referenceReelExtractor] VLM shot breakdown unavailable; using deterministic blueprint', err);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }

  return {
    blueprint: baseBlueprint,
    usedVision: false,
    note: 'AI shot breakdown unavailable; rebuilt from local cut rhythm (0 credits).',
  };
}
