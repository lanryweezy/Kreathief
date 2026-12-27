/**
 * lutEngine.ts
 * Ported & Fixed from TIMEFRAME- `services/lutParser.ts`
 *
 * Fixes TIMEFRAME-'s double-escaped newline/whitespace bug (`'\\n'` and `/\\s+/`)
 * so real Adobe/DaVinci `.cube` 3D LUT files parse cleanly.
 * Adds trilinear 3D lookup evaluation + 6 curated studio film LUT presets.
 */

export interface ParsedLut3D {
  title: string;
  size: number;
  domainMin: [number, number, number];
  domainMax: [number, number, number];
  data: Float32Array; // length === size * size * size * 3
}

export interface BuiltInLutPreset {
  id: string;
  label: string;
  description: string;
  applyPixel: (r: number, g: number, b: number) => [number, number, number];
}

/**
 * Parses standard Adobe / DaVinci Resolve `.cube` 3D LUT files.
 */
export function parseCubeLut(cubeText: string): ParsedLut3D | null {
  if (!cubeText || typeof cubeText !== 'string') {
    return null;
  }
  // Fixed regexes (TIMEFRAME- used double-escaped '\\n' and /\\s+/)
  const lines = cubeText.split(/\r?\n/);
  let title = 'Custom LUT';
  let size = 0;
  let domainMin: [number, number, number] = [0, 0, 0];
  let domainMax: [number, number, number] = [1, 1, 1];
  const values: number[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    if (trimmed.startsWith('TITLE')) {
      title = trimmed.replace(/^TITLE\s+/, '').replace(/^["']|["']$/g, '') || title;
      continue;
    }
    if (trimmed.startsWith('LUT_3D_SIZE')) {
      const parsed = parseInt(trimmed.split(/\s+/)[1], 10);
      if (Number.isFinite(parsed) && parsed >= 2 && parsed <= 65) {
        size = parsed;
      }
      continue;
    }
    if (trimmed.startsWith('DOMAIN_MIN')) {
      const p = trimmed.split(/\s+/).slice(1).map(Number);
      if (p.length >= 3 && p.every(Number.isFinite)) {
        domainMin = [p[0], p[1], p[2]];
      }
      continue;
    }
    if (trimmed.startsWith('DOMAIN_MAX')) {
      const p = trimmed.split(/\s+/).slice(1).map(Number);
      if (p.length >= 3 && p.every(Number.isFinite)) {
        domainMax = [p[0], p[1], p[2]];
      }
      continue;
    }
    const parts = trimmed.split(/\s+/);
    if (parts.length >= 3) {
      const r = Number(parts[0]);
      const g = Number(parts[1]);
      const b = Number(parts[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        values.push(r, g, b);
      }
    }
  }

  const expectedLen = size * size * size * 3;
  if (size < 2 || values.length < expectedLen) {
    return null;
  }

  return {
    title,
    size,
    domainMin,
    domainMax,
    data: new Float32Array(values.slice(0, expectedLen)),
  };
}

function sampleLutPoint(lut: ParsedLut3D, ri: number, gi: number, bi: number): [number, number, number] {
  const s = lut.size;
  const idx = (bi * s * s + gi * s + ri) * 3;
  return [lut.data[idx], lut.data[idx + 1], lut.data[idx + 2]];
}

/**
 * Evaluates a 3D LUT at normalized [0..1] RGB using trilinear interpolation.
 */
export function evaluateLut3D(lut: ParsedLut3D, rIn: number, gIn: number, bIn: number): [number, number, number] {
  const norm = (v: number, min: number, max: number) => Math.max(0, Math.min(1, (v - min) / Math.max(1e-6, max - min)));
  const maxIdx = lut.size - 1;
  const r = norm(rIn, lut.domainMin[0], lut.domainMax[0]) * maxIdx;
  const g = norm(gIn, lut.domainMin[1], lut.domainMax[1]) * maxIdx;
  const b = norm(bIn, lut.domainMin[2], lut.domainMax[2]) * maxIdx;

  const r0 = Math.floor(r);
  const g0 = Math.floor(g);
  const b0 = Math.floor(b);
  const r1 = Math.min(maxIdx, r0 + 1);
  const g1 = Math.min(maxIdx, g0 + 1);
  const b1 = Math.min(maxIdx, b0 + 1);
  const dr = r - r0;
  const dg = g - g0;
  const db = b - b0;

  const c000 = sampleLutPoint(lut, r0, g0, b0);
  const c100 = sampleLutPoint(lut, r1, g0, b0);
  const c010 = sampleLutPoint(lut, r0, g1, b0);
  const c110 = sampleLutPoint(lut, r1, g1, b0);
  const c001 = sampleLutPoint(lut, r0, g0, b1);
  const c101 = sampleLutPoint(lut, r1, g0, b1);
  const c011 = sampleLutPoint(lut, r0, g1, b1);
  const c111 = sampleLutPoint(lut, r1, g1, b1);

  const lerp = (a: number, bVal: number, t: number) => a + (bVal - a) * t;
  const out: [number, number, number] = [0, 0, 0];
  for (let ch = 0; ch < 3; ch++) {
    const c00 = lerp(c000[ch], c100[ch], dr);
    const c10 = lerp(c010[ch], c110[ch], dr);
    const c01 = lerp(c001[ch], c101[ch], dr);
    const c11 = lerp(c011[ch], c111[ch], dr);
    out[ch] = Math.max(0, Math.min(1, lerp(lerp(c00, c10, dg), lerp(c01, c11, dg), db)));
  }
  return out;
}

export function applyLutToPixels(pixels: Uint8ClampedArray, lut: ParsedLut3D, intensity = 1): Uint8ClampedArray {
  const mix = Math.max(0, Math.min(1, intensity));
  const out = new Uint8ClampedArray(pixels);
  for (let i = 0; i + 3 < out.length; i += 4) {
    if (out[i + 3] === 0) {
      continue;
    }
    const r = out[i] / 255;
    const g = out[i + 1] / 255;
    const b = out[i + 2] / 255;
    const [lr, lg, lb] = evaluateLut3D(lut, r, g, b);
    out[i] = Math.round((r + (lr - r) * mix) * 255);
    out[i + 1] = Math.round((g + (lg - g) * mix) * 255);
    out[i + 2] = Math.round((b + (lb - b) * mix) * 255);
  }
  return out;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const BUILT_IN_CINEMA_LUTS: readonly BuiltInLutPreset[] = [
  {
    id: 'nollywood-cinema',
    label: 'Nollywood Cinema',
    description: 'Rich amber highlights, deep warm contrast, flattering skin tones',
    applyPixel: (r, g, b) => [
      clamp01(Math.pow(r, 0.94) * 1.06 + 0.02),
      clamp01(Math.pow(g, 0.98) * 1.01),
      clamp01(Math.pow(b, 1.08) * 0.92),
    ],
  },
  {
    id: 'kodak-2383-warm',
    label: 'Kodak 2383 Warm',
    description: 'Classic theatrical print film curve with lifted warm blacks',
    applyPixel: (r, g, b) => [
      clamp01(0.03 + r * 0.98 + (r - 0.5) * 0.08),
      clamp01(0.02 + g * 0.95 + (g - 0.5) * 0.05),
      clamp01(0.03 + b * 0.88 - (0.5 - b) * 0.03),
    ],
  },
  {
    id: 'clean-editorial',
    label: 'Clean Editorial',
    description: 'Crisp studio whites, subtle neutral contrast',
    applyPixel: (r, g, b) => [
      clamp01((r - 0.5) * 1.08 + 0.51),
      clamp01((g - 0.5) * 1.08 + 0.51),
      clamp01((b - 0.5) * 1.08 + 0.51),
    ],
  },
  {
    id: 'church-royal-gold',
    label: 'Royal Gold',
    description: 'Warm cathedral highlight glow with refined shadow depth',
    applyPixel: (r, g, b) => [clamp01(r * 1.07 + 0.025), clamp01(g * 1.03 + 0.01), clamp01(b * 0.9)],
  },
  {
    id: 'obsidian-noir',
    label: 'Obsidian Noir',
    description: 'High-contrast architectural monochrome',
    applyPixel: (r, g, b) => {
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const c = clamp01((l - 0.5) * 1.24 + 0.5);
      return [c, c, clamp01(c * 1.02)];
    },
  },
  {
    id: 'teal-orange',
    label: 'Teal & Orange',
    description: 'Blockbuster shadow-teal / highlight-amber separation',
    applyPixel: (r, g, b) => {
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      return [
        clamp01(r + (l > 0.45 ? 0.06 : -0.04)),
        clamp01(g + (l < 0.45 ? 0.02 : 0)),
        clamp01(b + (l < 0.45 ? 0.08 : -0.06)),
      ];
    },
  },
];
