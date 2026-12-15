/**
 * Collage FX Engine
 *
 * Bitmap-baked effects for image layers. Everything here renders into the image pixels, so the
 * result is identical on the live canvas and in every raster export (PNG / JPG / WebP / PDF).
 *
 *  - Lo-fi print simulation: ordered (Bayer) dither, rotated AM halftone screen, Xerox photocopy
 *  - Torn / ripped paper edges with an optional paper rim and contact shadow
 *
 * Pixel and geometry functions are pure and deterministic (seeded) so designs re-render
 * identically across sessions, collaborators and exports.
 */
import type { DitherAlgorithm, PrintEffectConfig, TornEdgeConfig } from '../types';

export interface ImageDataLike {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export type Rgb = [number, number, number];

// ---------------------------------------------------------------------------
// Deterministic randomness
// ---------------------------------------------------------------------------

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stateless hash noise in [0, 1) for an integer lattice coordinate. */
export function hashNoise(seed: number, n: number): number {
  let h = Math.imul((n | 0) ^ 0x27d4eb2d, 0x165667b1) ^ Math.imul(seed | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------
// Color helpers
// ---------------------------------------------------------------------------

export function parseHexColor(input: string | undefined, fallback: Rgb): Rgb {
  if (!input || typeof input !== 'string') {
    return fallback;
  }
  const hex = input.trim().replace(/^#/, '');
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map((c) => c + c)
          .join('')
      : hex.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return fallback;
  }
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function luminance01(data: Uint8ClampedArray, i: number): number {
  return (0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!) / 255;
}

function applyContrast(l: number, contrast: number): number {
  return clamp01((l - 0.5) * contrast + 0.5);
}

/** Writes a tone (0 = ink, 1 = paper) into the output pixel, honouring a transparent paper. */
function writeTone(
  out: Uint8ClampedArray,
  i: number,
  tone: number,
  ink: Rgb,
  paper: Rgb | null,
  sourceAlpha: number
): void {
  if (paper) {
    out[i] = ink[0] + (paper[0] - ink[0]) * tone;
    out[i + 1] = ink[1] + (paper[1] - ink[1]) * tone;
    out[i + 2] = ink[2] + (paper[2] - ink[2]) * tone;
    out[i + 3] = sourceAlpha;
  } else {
    out[i] = ink[0];
    out[i + 1] = ink[1];
    out[i + 2] = ink[2];
    out[i + 3] = sourceAlpha * (1 - tone);
  }
}

export interface ResolvedPrintParams {
  ink: Rgb;
  paper: Rgb | null;
  contrast: number;
  levels: number;
  noise: number;
  seed: number;
  angle: number;
  ditherAlgorithm: DitherAlgorithm;
}

export interface DitherDuotonePreset {
  id: string;
  label: string;
  algorithm: DitherAlgorithm;
  inkColor: string;
  paperColor: string;
  cellSize: number;
  contrast: number;
  levels: number;
}

export const DITHER_DUOTONE_PRESETS: readonly DitherDuotonePreset[] = [
  {
    id: 'mac-1984',
    label: 'Mac 1984',
    algorithm: 'atkinson',
    inkColor: '#111318',
    paperColor: '#f4f1ea',
    cellSize: 2,
    contrast: 1.2,
    levels: 2,
  },
  {
    id: 'riso-red',
    label: 'Riso Red',
    algorithm: 'floyd-steinberg',
    inkColor: '#e11d48',
    paperColor: '#faf7f0',
    cellSize: 2,
    contrast: 1.25,
    levels: 2,
  },
  {
    id: 'acid-lime',
    label: 'Acid Lime',
    algorithm: 'atkinson',
    inkColor: '#090b0e',
    paperColor: '#ccff00',
    cellSize: 3,
    contrast: 1.3,
    levels: 2,
  },
  {
    id: 'blueprint',
    label: 'Blueprint',
    algorithm: 'floyd-steinberg',
    inkColor: '#1d4ed8',
    paperColor: '#eff6ff',
    cellSize: 2,
    contrast: 1.15,
    levels: 2,
  },
  {
    id: 'crt-cyan',
    label: 'CRT Cyan',
    algorithm: 'bayer',
    inkColor: '#0b0f1a',
    paperColor: '#00f0ff',
    cellSize: 3,
    contrast: 1.35,
    levels: 2,
  },
  {
    id: 'gothic-ink',
    label: 'Gothic',
    algorithm: 'atkinson',
    inkColor: '#09090b',
    paperColor: '#dc2626',
    cellSize: 3,
    contrast: 1.4,
    levels: 2,
  },
];

export function resolvePrintParams(config: PrintEffectConfig): ResolvedPrintParams {
  const defaultInk: Rgb = config.mode === 'xerox' ? [22, 22, 24] : [17, 17, 17];
  const defaultPaper: Rgb = config.mode === 'xerox' ? [240, 237, 228] : [245, 241, 230];
  const ditherAlgorithm: DitherAlgorithm =
    config.ditherAlgorithm === 'atkinson' || config.ditherAlgorithm === 'floyd-steinberg'
      ? config.ditherAlgorithm
      : 'bayer';
  return {
    ink: parseHexColor(config.inkColor, defaultInk),
    paper: config.paperColor === 'transparent' ? null : parseHexColor(config.paperColor, defaultPaper),
    contrast: Math.max(0.2, Math.min(3, config.contrast ?? (config.mode === 'xerox' ? 1.6 : 1.1))),
    levels: Math.max(2, Math.min(4, Math.round(config.levels ?? 2))),
    noise: clamp01(config.noise ?? 0.45),
    seed: Number.isFinite(config.seed) ? (config.seed as number) : 1337,
    angle: Number.isFinite(config.angle) ? (config.angle as number) : 45,
    ditherAlgorithm,
  };
}

// ---------------------------------------------------------------------------
// Ordered dither (8x8 Bayer)
// ---------------------------------------------------------------------------

const BAYER_8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54,
  22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29,
  53, 21,
].map((v) => (v + 0.5) / 64);

/** Lo-fi ordered dither to `levels` tones between ink and paper. Run on a downsampled bitmap for chunky pixels. */
export function applyOrderedDither(src: ImageDataLike, params: ResolvedPrintParams): ImageDataLike {
  const { width, height, data } = src;
  const out = new Uint8ClampedArray(data.length);
  const steps = params.levels - 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = data[i + 3]!;
      if (alpha === 0) {
        continue;
      }
      const l = applyContrast(luminance01(data, i), params.contrast);
      const v = l * steps;
      const base = Math.floor(v);
      const threshold = BAYER_8[(y & 7) * 8 + (x & 7)]!;
      const tone = Math.min(steps, base + (v - base > threshold ? 1 : 0)) / steps;
      writeTone(out, i, tone, params.ink, params.paper, alpha);
    }
  }
  return { data: out, width, height };
}

/**
 * Classic 1984 Bill Atkinson error-diffusion dither (diffuses 6/8 of quantization error to 6 neighbors).
 * Preserves crisp midtone detail and clean paper highlights for authentic retro Macintosh / zine prints.
 */
export function applyAtkinsonDither(src: ImageDataLike, params: ResolvedPrintParams): ImageDataLike {
  const { width, height, data } = src;
  const out = new Uint8ClampedArray(data.length);
  const steps = params.levels - 1;
  const lum = new Float32Array(width * height);

  for (let idx = 0; idx < width * height; idx++) {
    const i = idx * 4;
    lum[idx] = data[i + 3]! === 0 ? 1 : applyContrast(luminance01(data, i), params.contrast);
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const i = idx * 4;
      const alpha = data[i + 3]!;
      if (alpha === 0) {
        continue;
      }
      const oldVal = clamp01(lum[idx]!);
      const tone = Math.round(oldVal * steps) / steps;
      const err = (oldVal - tone) / 8;
      writeTone(out, i, tone, params.ink, params.paper, alpha);

      if (x + 1 < width) {
        lum[idx + 1] = lum[idx + 1]! + err;
      }
      if (x + 2 < width) {
        lum[idx + 2] = lum[idx + 2]! + err;
      }
      if (y + 1 < height) {
        if (x - 1 >= 0) {
          lum[idx + width - 1] = lum[idx + width - 1]! + err;
        }
        lum[idx + width] = lum[idx + width]! + err;
        if (x + 1 < width) {
          lum[idx + width + 1] = lum[idx + width + 1]! + err;
        }
      }
      if (y + 2 < height) {
        lum[idx + width * 2] = lum[idx + width * 2]! + err;
      }
    }
  }
  return { data: out, width, height };
}

/**
 * Classic Floyd-Steinberg error-diffusion dither (7/16, 3/16, 5/16, 1/16 weights).
 * Produces smooth fine-grain archival newsprint & risograph gradients.
 */
export function applyFloydSteinbergDither(src: ImageDataLike, params: ResolvedPrintParams): ImageDataLike {
  const { width, height, data } = src;
  const out = new Uint8ClampedArray(data.length);
  const steps = params.levels - 1;
  const lum = new Float32Array(width * height);

  for (let idx = 0; idx < width * height; idx++) {
    const i = idx * 4;
    lum[idx] = data[i + 3]! === 0 ? 1 : applyContrast(luminance01(data, i), params.contrast);
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const i = idx * 4;
      const alpha = data[i + 3]!;
      if (alpha === 0) {
        continue;
      }
      const oldVal = clamp01(lum[idx]!);
      const tone = Math.round(oldVal * steps) / steps;
      const err = oldVal - tone;
      writeTone(out, i, tone, params.ink, params.paper, alpha);

      if (x + 1 < width) {
        lum[idx + 1] = lum[idx + 1]! + (err * 7) / 16;
      }
      if (y + 1 < height) {
        if (x - 1 >= 0) {
          lum[idx + width - 1] = lum[idx + width - 1]! + (err * 3) / 16;
        }
        lum[idx + width] = lum[idx + width]! + (err * 5) / 16;
        if (x + 1 < width) {
          lum[idx + width + 1] = lum[idx + width + 1]! + err / 16;
        }
      }
    }
  }
  return { data: out, width, height };
}

export function applyDitherByAlgorithm(src: ImageDataLike, params: ResolvedPrintParams): ImageDataLike {
  if (params.ditherAlgorithm === 'atkinson') {
    return applyAtkinsonDither(src, params);
  }
  if (params.ditherAlgorithm === 'floyd-steinberg') {
    return applyFloydSteinbergDither(src, params);
  }
  return applyOrderedDither(src, params);
}

// ---------------------------------------------------------------------------
// Xerox photocopy
// ---------------------------------------------------------------------------

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** High-contrast toner copy: crushed tones, grain, roller streaks and stray toner specks. */
export function applyXerox(src: ImageDataLike, params: ResolvedPrintParams): ImageDataLike {
  const { width, height, data } = src;
  const out = new Uint8ClampedArray(data.length);
  const rng = mulberry32(params.seed);
  const noise = params.noise;

  // Roller streaks: sparse vertical bands of lighter / darker toner.
  const streak = new Float32Array(width);
  let current = 0;
  for (let x = 0; x < width; x++) {
    if (rng() < 0.012) {
      current = (rng() - 0.55) * 0.5 * noise;
    } else {
      current *= 0.93;
    }
    streak[x] = current;
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = data[i + 3]!;
      if (alpha === 0) {
        continue;
      }
      let l = applyContrast(luminance01(data, i), params.contrast);
      l += (rng() - 0.5) * 0.32 * noise + streak[x]!;
      let tone = smoothstep(0.44, 0.56, l);
      if (rng() < 0.0035 * noise) {
        tone = 0; // stray toner speck
      } else if (tone < 1 && rng() < 0.02 * noise) {
        tone = Math.min(1, tone + 0.6); // dropout in solid areas
      }
      writeTone(out, i, tone, params.ink, params.paper, alpha);
    }
  }
  return { data: out, width, height };
}

// ---------------------------------------------------------------------------
// Hand-drawn ink roughness (organic edge wobble + dry-brush grain)
// ---------------------------------------------------------------------------

/** Organic hand-drawn ink finish: wobbles luminance edges and adds dry-brush ink bleed. */
export function applyInkRoughness(src: ImageDataLike, params: ResolvedPrintParams): ImageDataLike {
  const { width, height, data } = src;
  const out = new Uint8ClampedArray(data.length);
  const rng = mulberry32(params.seed);
  const roughness = params.noise;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = data[i + 3]!;
      if (alpha === 0) {
        continue;
      }
      // Subtle deterministic organic jitter along x/y so straight edges feel hand-inked
      const jx = Math.round((hashNoise(params.seed, y * 131 + (x >> 2)) - 0.5) * 2.5 * roughness);
      const jy = Math.round((hashNoise(params.seed + 77, x * 131 + (y >> 2)) - 0.5) * 2.5 * roughness);
      const sx = Math.min(width - 1, Math.max(0, x + jx));
      const sy = Math.min(height - 1, Math.max(0, y + jy));
      const si = (sy * width + sx) * 4;
      const sAlpha = data[si + 3]!;
      if (sAlpha === 0) {
        continue;
      }

      const l = applyContrast(luminance01(data, si), params.contrast);
      // Edge emphasis: darken strokes/contours and add dry-brush ink breaks
      const nx = Math.min(width - 1, sx + 1);
      const ny = Math.min(height - 1, sy + 1);
      const edge =
        Math.abs(l - luminance01(data, (sy * width + nx) * 4)) + Math.abs(l - luminance01(data, (ny * width + sx) * 4));
      let tone = smoothstep(0.32, 0.72, l - edge * 0.65);
      if (tone < 0.85 && rng() < 0.08 * roughness) {
        tone = Math.min(1, tone + 0.35);
      }
      writeTone(out, i, tone, params.ink, params.paper, sAlpha);
    }
  }
  return { data: out, width, height };
}

// ---------------------------------------------------------------------------
// AM halftone screen
// ---------------------------------------------------------------------------

export interface HalftoneDot {
  x: number;
  y: number;
  r: number;
}

/**
 * Dots on a rotated screen. Dot area tracks darkness (radius grows with sqrt(darkness)) and full
 * black dots overlap their neighbours, like a real screened plate.
 */
export function computeHalftoneDots(
  width: number,
  height: number,
  cell: number,
  angleDeg: number,
  sampleDarkness: (x: number, y: number) => number
): HalftoneDot[] {
  const dots: HalftoneDot[] = [];
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = width / 2;
  const cy = height / 2;
  const reach = Math.ceil(Math.hypot(width, height) / 2 / cell) + 1;
  const maxR = (cell / 2) * Math.SQRT2;
  for (let j = -reach; j <= reach; j++) {
    for (let i = -reach; i <= reach; i++) {
      const gx = i * cell;
      const gy = j * cell;
      const x = cx + gx * cos - gy * sin;
      const y = cy + gx * sin + gy * cos;
      if (x < -cell || y < -cell || x > width + cell || y > height + cell) {
        continue;
      }
      const darkness = clamp01(
        sampleDarkness(Math.min(width - 1, Math.max(0, x)), Math.min(height - 1, Math.max(0, y)))
      );
      const r = maxR * Math.sqrt(darkness);
      if (r > 0.2) {
        dots.push({ x, y, r });
      }
    }
  }
  return dots;
}

// ---------------------------------------------------------------------------
// Torn paper geometry
// ---------------------------------------------------------------------------

export interface Point {
  x: number;
  y: number;
}

export type EdgeOffsetFn = (t: number) => number;

/**
 * Deterministic rip profile for one edge: a slow wobble (the tear path) plus fine fibre jitter.
 * Returns an inward offset in [0, amplitude].
 */
export function makeTornOffsetFn(seed: number, edgeIndex: number, amplitude: number, roughness: number): EdgeOffsetFn {
  const knot = Math.max(6, amplitude * (3.2 - roughness * 1.6));
  const fibre = Math.max(2, amplitude * 0.35);
  const edgeSeed = seed * 31 + edgeIndex * 7919;
  return (t: number) => {
    const k = t / knot;
    const k0 = Math.floor(k);
    const f = k - k0;
    const blend = (1 - Math.cos(f * Math.PI)) / 2;
    const wobble = hashNoise(edgeSeed, k0) * (1 - blend) + hashNoise(edgeSeed, k0 + 1) * blend;
    const jitter = hashNoise(edgeSeed + 101, Math.floor(t / fibre));
    const v = 0.14 + 0.58 * wobble + (0.12 + 0.16 * roughness) * jitter;
    return amplitude * Math.min(1, v);
  };
}

/**
 * Builds a simple clockwise polygon inside [0,w] x [0,h] where each edge is pushed inward by its
 * offset function. Corner points use both adjacent profiles so edges never self-intersect.
 */
export function buildInsetOutline(
  width: number,
  height: number,
  offsets: { top: EdgeOffsetFn; right: EdgeOffsetFn; bottom: EdgeOffsetFn; left: EdgeOffsetFn },
  step: number
): Point[] {
  const s = Math.max(1, step);
  const tl: Point = { x: offsets.left(0), y: offsets.top(0) };
  const tr: Point = { x: width - offsets.right(0), y: offsets.top(width) };
  const br: Point = { x: width - offsets.right(height), y: height - offsets.bottom(width) };
  const bl: Point = { x: offsets.left(height), y: height - offsets.bottom(0) };
  const points: Point[] = [tl];
  for (let x = tl.x + s; x < tr.x; x += s) {
    points.push({ x, y: offsets.top(x) });
  }
  points.push(tr);
  for (let y = tr.y + s; y < br.y; y += s) {
    points.push({ x: width - offsets.right(y), y });
  }
  points.push(br);
  for (let x = br.x - s; x > bl.x; x -= s) {
    points.push({ x, y: height - offsets.bottom(x) });
  }
  points.push(bl);
  for (let y = bl.y - s; y > tl.y; y -= s) {
    points.push({ x: offsets.left(y), y });
  }
  return points;
}

export interface TornOutlines {
  /** Paper silhouette (casts the shadow). */
  outer: Point[];
  /** Photo area inside the paper rim (equals outer when there is no rim). */
  inner: Point[];
}

export interface TornGeometryOptions {
  width: number;
  height: number;
  /** Bitmap pixels per layer pixel, so the rip scale is stable on screen. */
  pixelsPerLayerPx: number;
  config: TornEdgeConfig;
  shadowMargin?: number;
}

export function computeTornOutlines(opts: TornGeometryOptions): TornOutlines {
  const { width, height, config } = opts;
  const ppl = Math.max(0.05, opts.pixelsPerLayerPx);
  const roughness = clamp01(config.roughness ?? 0.55);
  const edges = {
    top: config.edges?.top ?? true,
    right: config.edges?.right ?? true,
    bottom: config.edges?.bottom ?? true,
    left: config.edges?.left ?? true,
  };
  const seed = Number.isFinite(config.seed) ? (config.seed as number) : 7;
  const maxInset = Math.min(width, height) / 4;
  const amplitude = Math.min(maxInset * 0.6, (4 + roughness * 16) * ppl);
  const border = Math.min(maxInset * 0.5, Math.max(0, (config.paperBorder ?? 0) * ppl));
  const margin = Math.min(maxInset * 0.3, Math.max(0, opts.shadowMargin ?? 0));
  const step = Math.max(1.5, amplitude / 4);

  const names = ['top', 'right', 'bottom', 'left'] as const;
  const outerFns = {} as Record<(typeof names)[number], EdgeOffsetFn>;
  const innerFns = {} as Record<(typeof names)[number], EdgeOffsetFn>;
  names.forEach((name, idx) => {
    if (edges[name]) {
      const rip = makeTornOffsetFn(seed, idx, amplitude, roughness);
      const fibre = makeTornOffsetFn(seed + 977, idx, Math.max(1, Math.min(border, amplitude) * 0.5), 1);
      outerFns[name] = (t) => margin + rip(t);
      innerFns[name] = (t) => margin + rip(t) + border + (border > 0 ? fibre(t) : 0);
    } else {
      outerFns[name] = () => 0;
      innerFns[name] = () => border;
    }
  });

  const outer = buildInsetOutline(width, height, outerFns, step);
  const inner = border > 0 ? buildInsetOutline(width, height, innerFns, step) : outer;
  return { outer, inner };
}

export function outlineToSvgPath(points: Point[]): string {
  if (points.length === 0) {
    return '';
  }
  const fmt = (n: number) => (Math.round(n * 100) / 100).toString();
  return `M${points.map((p) => `${fmt(p.x)} ${fmt(p.y)}`).join(' L')} Z`;
}

// ---------------------------------------------------------------------------
// Canvas renderer (browser)
// ---------------------------------------------------------------------------

export interface CollageRenderSpec {
  src: string;
  printEffect?: PrintEffectConfig;
  tornEdge?: TornEdgeConfig;
  /** Visible crop in natural image pixels. */
  crop: { x: number; y: number; width: number; height: number };
  /** Natural image pixels per layer pixel (crop.width / layer.width). */
  naturalPerLayerPx: number;
  maxDimension?: number;
}

export function isCollageFxActive(
  layer: { printEffect?: PrintEffectConfig; tornEdge?: TornEdgeConfig } | null
): boolean {
  return Boolean(layer?.printEffect?.enabled || layer?.tornEdge?.enabled);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Collage FX: image failed to load'));
    img.src = src;
  });
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function traceOutline(ctx: CanvasRenderingContext2D, points: Point[], dx: number, dy: number): void {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x + dx, p.y + dy) : ctx.lineTo(p.x + dx, p.y + dy)));
  ctx.closePath();
}

function applyPrintEffectToCanvas(
  canvas: HTMLCanvasElement,
  config: PrintEffectConfig,
  bitmapPerLayerPx: number
): HTMLCanvasElement {
  const params = resolvePrintParams(config);
  const W = canvas.width;
  const H = canvas.height;
  const source = canvas.getContext('2d');
  if (!source) {
    return canvas;
  }

  if (config.mode === 'xerox') {
    const img = source.getImageData(0, 0, W, H);
    const result = applyXerox(img, params);
    img.data.set(result.data);
    source.putImageData(img, 0, 0);
    return canvas;
  }

  if (config.mode === 'ink') {
    const img = source.getImageData(0, 0, W, H);
    const result = applyInkRoughness(img, params);
    img.data.set(result.data);
    source.putImageData(img, 0, 0);
    return canvas;
  }

  if (config.mode === 'dither') {
    const pixel = Math.max(1, Math.round((config.cellSize ?? 3) * bitmapPerLayerPx));
    const small = createCanvas(W / pixel, H / pixel);
    const sctx = small.getContext('2d');
    if (!sctx) {
      return canvas;
    }
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(canvas, 0, 0, small.width, small.height);
    const img = sctx.getImageData(0, 0, small.width, small.height);
    const result = applyDitherByAlgorithm(img, params);
    img.data.set(result.data);
    sctx.putImageData(img, 0, 0);
    const out = createCanvas(W, H);
    const octx = out.getContext('2d');
    if (!octx) {
      return canvas;
    }
    octx.imageSmoothingEnabled = false;
    octx.drawImage(small, 0, 0, W, H);
    return out;
  }

  // Halftone
  const cell = Math.max(3, (config.cellSize ?? 7) * bitmapPerLayerPx);
  const sampleW = Math.max(1, Math.round(W / cell) * 2);
  const sampleH = Math.max(1, Math.round(H / cell) * 2);
  const sampler = createCanvas(sampleW, sampleH);
  const sctx = sampler.getContext('2d');
  if (!sctx) {
    return canvas;
  }
  sctx.imageSmoothingEnabled = true;
  sctx.drawImage(canvas, 0, 0, sampler.width, sampler.height);
  const sdata = sctx.getImageData(0, 0, sampler.width, sampler.height).data;
  const sx = sampler.width / W;
  const sy = sampler.height / H;
  const darknessAt = (x: number, y: number) => {
    const ix = Math.min(sampler.width - 1, Math.floor(x * sx));
    const iy = Math.min(sampler.height - 1, Math.floor(y * sy));
    const i = (iy * sampler.width + ix) * 4;
    if (sdata[i + 3]! < 8) {
      return 0;
    }
    return 1 - applyContrast(luminance01(sdata, i), params.contrast);
  };
  const dots = computeHalftoneDots(W, H, cell, params.angle, darknessAt);

  const out = createCanvas(W, H);
  const octx = out.getContext('2d');
  if (!octx) {
    return canvas;
  }
  if (params.paper) {
    octx.fillStyle = `rgb(${params.paper.join(',')})`;
    octx.fillRect(0, 0, W, H);
  }
  octx.fillStyle = `rgb(${params.ink.join(',')})`;
  octx.beginPath();
  for (const dot of dots) {
    octx.moveTo(dot.x + dot.r, dot.y);
    octx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
  }
  octx.fill();
  // Keep the original silhouette (cutouts stay cut out).
  octx.globalCompositeOperation = 'destination-in';
  octx.drawImage(canvas, 0, 0);
  octx.globalCompositeOperation = 'source-over';
  return out;
}

function applyTornEdgeToCanvas(
  canvas: HTMLCanvasElement,
  config: TornEdgeConfig,
  cropPx: { x: number; y: number; width: number; height: number },
  bitmapPerLayerPx: number
): HTMLCanvasElement {
  const W = canvas.width;
  const H = canvas.height;
  const shadow = config.shadow !== false;
  const shadowBlur = shadow ? Math.max(2, 7 * bitmapPerLayerPx) : 0;
  const { outer, inner } = computeTornOutlines({
    width: cropPx.width,
    height: cropPx.height,
    pixelsPerLayerPx: bitmapPerLayerPx,
    config,
    shadowMargin: shadow ? shadowBlur * 0.9 : 0,
  });
  const hasRim = (config.paperBorder ?? 0) > 0;

  const out = createCanvas(W, H);
  const ctx = out.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  if (hasRim || shadow) {
    ctx.save();
    if (shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
      ctx.shadowBlur = shadowBlur;
      ctx.shadowOffsetY = shadowBlur * 0.35;
    }
    ctx.fillStyle = config.paperColor || '#f7f4ec';
    traceOutline(ctx, outer, cropPx.x, cropPx.y);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  traceOutline(ctx, inner, cropPx.x, cropPx.y);
  ctx.clip();
  if (!hasRim && shadow) {
    ctx.clearRect(0, 0, W, H); // photo replaces the shadow-casting paper inside the rip
  }
  ctx.drawImage(canvas, 0, 0);
  ctx.restore();
  return out;
}

/**
 * Bakes print FX and torn edges into a new bitmap. Resolves to a blob URL, or null when the
 * source cannot be read (e.g. a cross-origin image without CORS), so callers keep the original.
 */
export async function renderCollageImage(spec: CollageRenderSpec): Promise<string | null> {
  if (typeof document === 'undefined') {
    return null;
  }
  const img = await loadImage(spec.src);
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) {
    return null;
  }
  const maxDim = spec.maxDimension ?? 2400;
  const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
  let canvas = createCanvas(naturalW * scale, naturalH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const bitmapPerLayerPx = Math.max(0.05, spec.naturalPerLayerPx * scale);

  try {
    if (spec.printEffect?.enabled) {
      canvas = applyPrintEffectToCanvas(canvas, spec.printEffect, bitmapPerLayerPx);
    }
    if (spec.tornEdge?.enabled) {
      canvas = applyTornEdgeToCanvas(
        canvas,
        spec.tornEdge,
        {
          x: spec.crop.x * scale,
          y: spec.crop.y * scale,
          width: spec.crop.width * scale,
          height: spec.crop.height * scale,
        },
        bitmapPerLayerPx
      );
    }
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
    return blob ? URL.createObjectURL(blob) : null;
  } catch {
    // Tainted canvas (cross-origin pixels) or a browser without 2D canvas support
    return null;
  }
}
