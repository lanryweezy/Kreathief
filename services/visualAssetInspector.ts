/**
 * Visual Asset Inspector (Sprint 1 & Sprint 3 — K04 Visual-First Composition)
 *
 * Inspects actual generated or loaded imagery to establish:
 *  1. 8x8 regional WCAG luminance and local contrast/variance maps
 *  2. Subject bounding box (via RGBA alpha silhouette for cutouts, or
 *     edge/contrast saliency for full-bleed photographs)
 *  3. Ranked negative-space regions where typography can be composed without
 *     obscuring the primary subject
 *  4. Pixel-level evaluation underneath any candidate text rectangle
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type NegativeSpaceRegionId =
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'upper-left'
  | 'upper-right'
  | 'lower-left'
  | 'lower-right';

export interface NegativeSpaceRegion {
  id: NegativeSpaceRegionId;
  rect: Rect;
  meanLuminance: number;
  variance: number;
  subjectOverlapRatio: number;
  recommendedTextAlign: 'left' | 'center' | 'right';
  score: number;
}

export interface SampledPhotoPalette {
  /** Most prevalent opaque pigment in the hero visual */
  dominantHex: string;
  /** Highest-chroma distinct accent pigment sampled from the hero visual */
  accentHex: string;
  /** Harmonized tonal surface color derived from the dominant pigment */
  surfaceHex: string;
  /** Whether the hero visual reads overall dark */
  isDark: boolean;
}

export interface VisualAssetInspection {
  imageUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  isCutout: boolean;
  gridSize: number;
  /** gridSize x gridSize matrix of WCAG relative luminance [0..1] */
  luminanceGrid: number[][];
  /** gridSize x gridSize matrix of local pixel variance [0..1] */
  varianceGrid: number[][];
  /** gridSize x gridSize matrix of subject saliency/alpha [0..1] */
  saliencyGrid: number[][];
  /** Detected bounding box of the primary focal subject in canvas coordinates */
  subjectBounds: Rect & { centerX: number; centerY: number; coverageRatio: number };
  /** Candidate composition regions ranked best-first for typography placement */
  negativeSpaceRegions: NegativeSpaceRegion[];
  /** Overall mean luminance of the asset [0..1] */
  overallLuminance: number;
  /** Dominant, accent, and surface pigments sampled directly from the hero image pixels */
  sampledPalette?: SampledPhotoPalette;
}

export interface TextRegionEvaluation {
  meanLuminance: number;
  variance: number;
  subjectOverlapRatio: number;
  recommendedTextColor: string;
  contrastRatioWithWhite: number;
  contrastRatioWithDark: number;
  needsScrim: boolean;
}

const GRID_N = 8;
const SAMPLE_DIM = 64;

function srgbChannelToLinear(c255: number): number {
  const s = c255 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function rgbToRelativeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * srgbChannelToLinear(r) + 0.7152 * srgbChannelToLinear(g) + 0.0722 * srgbChannelToLinear(b);
}

export function wcagContrastFromLuminance(lumA: number, lumB: number): number {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === 0) {
    return 0;
  }
  return (max - min) / max;
}

/**
 * Extracts dominant, accent, and tonal surface pigments directly from an RGBA pixel buffer
 * so buttons, badges, and gradients harmonize automatically with the hero photo.
 */
export function extractSampledPaletteFromPixels(
  rgba: Uint8ClampedArray,
  bufWidth: number,
  bufHeight: number
): SampledPhotoPalette {
  const totalPixels = Math.max(1, bufWidth * bufHeight);
  const buckets = new Map<number, { count: number; rSum: number; gSum: number; bSum: number }>();

  for (let i = 0; i < totalPixels; i++) {
    const a = rgba[i * 4 + 3];
    if (a < 40) {
      continue;
    }
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    // 4-bit per channel quantization (4096 bins) for fast, deterministic color clustering
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const existing = buckets.get(key);
    if (existing) {
      existing.count++;
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
    } else {
      buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
    }
  }

  if (buckets.size === 0) {
    return {
      dominantHex: '#121318',
      accentHex: '#d4a373',
      surfaceHex: '#1d1f27',
      isDark: true,
    };
  }

  const clusters = Array.from(buckets.values())
    .map((b) => {
      const r = b.rSum / b.count;
      const g = b.gSum / b.count;
      const bl = b.bSum / b.count;
      return {
        count: b.count,
        r,
        g,
        b: bl,
        sat: rgbSaturation(r, g, bl),
        lum: rgbToRelativeLuminance(r, g, bl),
      };
    })
    .sort((a, b) => b.count - a.count);

  const dominant = clusters[0];
  const isDark = dominant.lum < 0.34;

  // Pick the most chromatic cluster that is visibly distinct from dominant
  let bestAccent = clusters[0];
  let bestAccentScore = -1;
  for (const c of clusters) {
    const dist = Math.hypot(c.r - dominant.r, c.g - dominant.g, c.b - dominant.b);
    const prominence = Math.min(1, c.count / Math.max(1, totalPixels * 0.04));
    // Prefer vivid pigments with at least modest presence and clear separation from dominant
    const separationBonus = dist >= 55 ? 1.0 : dist / 55;
    const luminancePenalty = c.lum < 0.03 || c.lum > 0.94 ? 0.35 : 1.0;
    const score = (c.sat * 1.8 + 0.15) * separationBonus * (0.4 + 0.6 * prominence) * luminancePenalty;
    if (score > bestAccentScore) {
      bestAccentScore = score;
      bestAccent = c;
    }
  }

  // If photo is nearly monochrome, craft a warm editorial accent harmonized with its tone
  let accentR = bestAccent.r;
  let accentG = bestAccent.g;
  let accentB = bestAccent.b;
  const accentDist = Math.hypot(accentR - dominant.r, accentG - dominant.g, accentB - dominant.b);
  if (bestAccent.sat < 0.14 || accentDist < 32) {
    if (isDark) {
      accentR = clampByte(dominant.r + 175);
      accentG = clampByte(dominant.g + 135);
      accentB = clampByte(dominant.b + 85);
    } else {
      accentR = clampByte(dominant.r * 0.25 + 18);
      accentG = clampByte(dominant.g * 0.28 + 20);
      accentB = clampByte(dominant.b * 0.32 + 28);
    }
  }

  // Tonal surface step derived from dominant pigment (lifted on dark, gently deepened on light)
  const surfaceR = isDark ? clampByte(dominant.r + 22) : clampByte(dominant.r - 18);
  const surfaceG = isDark ? clampByte(dominant.g + 22) : clampByte(dominant.g - 18);
  const surfaceB = isDark ? clampByte(dominant.b + 26) : clampByte(dominant.b - 16);

  return {
    dominantHex: rgbToHex(dominant.r, dominant.g, dominant.b),
    accentHex: rgbToHex(accentR, accentG, accentB),
    surfaceHex: rgbToHex(surfaceR, surfaceG, surfaceB),
    isDark,
  };
}

export function rectIntersectionArea(a: Rect, b: Rect): number {
  const xOverlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const yOverlap = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return xOverlap * yOverlap;
}

export function rectOverlapRatio(target: Rect, subject: Rect): number {
  const targetArea = Math.max(1, target.width * target.height);
  return rectIntersectionArea(target, subject) / targetArea;
}

/**
 * Builds candidate typography zones on the canvas and scores each zone by:
 *  - Subject clearance (heavily penalizing zones that overlap the primary subject)
 *  - Low pixel variance (calm negative space is strongly preferred over busy detail)
 *  - Extremes of luminance (very dark or very light zones provide natural high contrast)
 */
export function rankNegativeSpaceRegions(
  canvasWidth: number,
  canvasHeight: number,
  subjectBounds: Rect,
  luminanceGrid: number[][],
  varianceGrid: number[][]
): NegativeSpaceRegion[] {
  const padX = Math.round(canvasWidth * 0.07);
  const padY = Math.round(canvasHeight * 0.07);
  const innerW = canvasWidth - padX * 2;
  const innerH = canvasHeight - padY * 2;

  const candidates: Array<{
    id: NegativeSpaceRegionId;
    rect: Rect;
    align: 'left' | 'center' | 'right';
  }> = [
    {
      id: 'left',
      rect: {
        x: padX,
        y: padY + Math.round(innerH * 0.1),
        width: Math.round(innerW * 0.46),
        height: Math.round(innerH * 0.8),
      },
      align: 'left',
    },
    {
      id: 'right',
      rect: {
        x: padX + Math.round(innerW * 0.54),
        y: padY + Math.round(innerH * 0.1),
        width: Math.round(innerW * 0.46),
        height: Math.round(innerH * 0.8),
      },
      align: 'left',
    },
    {
      id: 'bottom',
      rect: {
        x: padX,
        y: padY + Math.round(innerH * 0.54),
        width: Math.round(innerW * 0.86),
        height: Math.round(innerH * 0.44),
      },
      align: 'left',
    },
    {
      id: 'top',
      rect: {
        x: padX,
        y: padY,
        width: Math.round(innerW * 0.86),
        height: Math.round(innerH * 0.42),
      },
      align: 'left',
    },
    {
      id: 'lower-left',
      rect: {
        x: padX,
        y: padY + Math.round(innerH * 0.5),
        width: Math.round(innerW * 0.52),
        height: Math.round(innerH * 0.46),
      },
      align: 'left',
    },
    {
      id: 'lower-right',
      rect: {
        x: padX + Math.round(innerW * 0.48),
        y: padY + Math.round(innerH * 0.5),
        width: Math.round(innerW * 0.52),
        height: Math.round(innerH * 0.46),
      },
      align: 'left',
    },
    {
      id: 'upper-left',
      rect: {
        x: padX,
        y: padY,
        width: Math.round(innerW * 0.52),
        height: Math.round(innerH * 0.46),
      },
      align: 'left',
    },
    {
      id: 'upper-right',
      rect: {
        x: padX + Math.round(innerW * 0.48),
        y: padY,
        width: Math.round(innerW * 0.52),
        height: Math.round(innerH * 0.46),
      },
      align: 'left',
    },
  ];

  const scored: NegativeSpaceRegion[] = candidates.map((c) => {
    const stats = sampleGridStatsForRect(c.rect, canvasWidth, canvasHeight, luminanceGrid, varianceGrid);
    const overlap = rectOverlapRatio(c.rect, subjectBounds);
    // Clear of subject (weight 65) + low variance/calm backdrop (weight 25) + clear luminance polarity (weight 10)
    const clearanceScore = Math.max(0, 1 - overlap * 1.4) * 65;
    const calmnessScore = Math.max(0, 1 - stats.variance * 2.5) * 25;
    const polarityScore = Math.abs(stats.meanLuminance - 0.5) * 20;
    const score = Math.round((clearanceScore + calmnessScore + polarityScore) * 10) / 10;

    return {
      id: c.id,
      rect: c.rect,
      meanLuminance: stats.meanLuminance,
      variance: stats.variance,
      subjectOverlapRatio: Math.round(overlap * 1000) / 1000,
      recommendedTextAlign: c.align,
      score,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored;
}

function sampleGridStatsForRect(
  rect: Rect,
  canvasWidth: number,
  canvasHeight: number,
  luminanceGrid: number[][],
  varianceGrid: number[][]
): { meanLuminance: number; variance: number } {
  const n = luminanceGrid.length || GRID_N;
  const c0 = Math.max(0, Math.min(n - 1, Math.floor((rect.x / Math.max(1, canvasWidth)) * n)));
  const c1 = Math.max(c0, Math.min(n - 1, Math.floor(((rect.x + rect.width) / Math.max(1, canvasWidth)) * n)));
  const r0 = Math.max(0, Math.min(n - 1, Math.floor((rect.y / Math.max(1, canvasHeight)) * n)));
  const r1 = Math.max(r0, Math.min(n - 1, Math.floor(((rect.y + rect.height) / Math.max(1, canvasHeight)) * n)));

  let lumSum = 0;
  let varSum = 0;
  let count = 0;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      lumSum += luminanceGrid[r]?.[c] ?? 0.1;
      varSum += varianceGrid[r]?.[c] ?? 0.05;
      count++;
    }
  }
  const meanLuminance = count > 0 ? lumSum / count : 0.1;
  const variance = count > 0 ? varSum / count : 0.05;
  return { meanLuminance, variance };
}

/**
 * Evaluates a specific text layer rectangle against an inspected visual asset.
 */
export function evaluateTextRegionOnAsset(inspection: VisualAssetInspection, textRect: Rect): TextRegionEvaluation {
  const stats = sampleGridStatsForRect(
    textRect,
    inspection.canvasWidth,
    inspection.canvasHeight,
    inspection.luminanceGrid,
    inspection.varianceGrid
  );
  const subjectOverlapRatio = rectOverlapRatio(textRect, inspection.subjectBounds);

  const whiteLum = rgbToRelativeLuminance(248, 250, 252); // #f8fafc
  const darkLum = rgbToRelativeLuminance(9, 10, 15); // #090a0f

  const contrastRatioWithWhite = wcagContrastFromLuminance(whiteLum, stats.meanLuminance);
  const contrastRatioWithDark = wcagContrastFromLuminance(darkLum, stats.meanLuminance);

  const recommendedTextColor = contrastRatioWithWhite >= contrastRatioWithDark ? '#f8fafc' : '#090a0f';
  const bestContrast = Math.max(contrastRatioWithWhite, contrastRatioWithDark);

  // A region needs a scrim if even the best text color fails 4.5:1 WCAG AA or if pixel variance is high
  const needsScrim = bestContrast < 4.5 || stats.variance > 0.22;

  return {
    meanLuminance: stats.meanLuminance,
    variance: stats.variance,
    subjectOverlapRatio,
    recommendedTextColor,
    contrastRatioWithWhite,
    contrastRatioWithDark,
    needsScrim,
  };
}

/**
 * Pure pixel-buffer analyzer: given an RGBA Uint8ClampedArray of size `width x height`,
 * computes the 8x8 luminance, variance, and saliency grids, locates the primary
 * subject bounding box, and ranks negative-space regions.
 * Exported directly so unit tests can verify visual-first composition deterministically
 * on synthetic pixel buffers (e.g., watch on left, watch in center with right negative space, etc.).
 */
export function analyzeRgbaPixelBuffer(
  rgba: Uint8ClampedArray,
  bufWidth: number,
  bufHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  imageUrl: string = 'buffer://rgba',
  layerFrame?: { x: number; y: number; width: number; height: number }
): VisualAssetInspection {
  const luminanceGrid: number[][] = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(0));
  const varianceGrid: number[][] = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(0));
  const saliencyGrid: number[][] = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(0));

  let transparentPixels = 0;
  const totalPixels = Math.max(1, bufWidth * bufHeight);
  const lumPerPixel = new Float32Array(totalPixels);
  const alphaPerPixel = new Float32Array(totalPixels);

  let globalLumSum = 0;
  for (let i = 0; i < totalPixels; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    const a = rgba[i * 4 + 3] / 255;
    if (a < 0.15) {
      transparentPixels++;
    }
    const lum = rgbToRelativeLuminance(r, g, b);
    lumPerPixel[i] = lum;
    alphaPerPixel[i] = a;
    globalLumSum += lum * a;
  }

  const isCutout = transparentPixels / totalPixels > 0.12;
  const overallLuminance = globalLumSum / totalPixels;

  const cellW = bufWidth / GRID_N;
  const cellH = bufHeight / GRID_N;

  for (let gr = 0; gr < GRID_N; gr++) {
    for (let gc = 0; gc < GRID_N; gc++) {
      const x0 = Math.floor(gc * cellW);
      const x1 = Math.min(bufWidth, Math.ceil((gc + 1) * cellW));
      const y0 = Math.floor(gr * cellH);
      const y1 = Math.min(bufHeight, Math.ceil((gr + 1) * cellH));

      let sumLum = 0;
      let sumLumSq = 0;
      let sumSaliency = 0;
      let count = 0;

      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const idx = y * bufWidth + x;
          const lum = lumPerPixel[idx];
          const a = alphaPerPixel[idx];
          sumLum += lum;
          sumLumSq += lum * lum;

          if (isCutout) {
            sumSaliency += a > 0.15 ? 1 : 0;
          } else {
            // Edge + local contrast saliency relative to global luminance
            const rightLum = x + 1 < bufWidth ? lumPerPixel[idx + 1] : lum;
            const downLum = y + 1 < bufHeight ? lumPerPixel[idx + bufWidth] : lum;
            const grad = Math.abs(lum - rightLum) + Math.abs(lum - downLum);
            const dev = Math.abs(lum - overallLuminance);
            sumSaliency += Math.min(1, grad * 2.2 + dev * 1.4);
          }
          count++;
        }
      }

      if (count > 0) {
        const mean = sumLum / count;
        const variance = Math.max(0, sumLumSq / count - mean * mean);
        luminanceGrid[gr][gc] = Math.round(mean * 1000) / 1000;
        varianceGrid[gr][gc] = Math.round(Math.sqrt(variance) * 1000) / 1000;
        saliencyGrid[gr][gc] = Math.round((sumSaliency / count) * 1000) / 1000;
      }
    }
  }

  // Locate primary subject bounding box from saliencyGrid
  let maxSaliency = 0;
  for (let gr = 0; gr < GRID_N; gr++) {
    for (let gc = 0; gc < GRID_N; gc++) {
      if (saliencyGrid[gr][gc] > maxSaliency) {
        maxSaliency = saliencyGrid[gr][gc];
      }
    }
  }

  const threshold = isCutout ? 0.15 : Math.max(0.18, maxSaliency * 0.55);
  let minR = GRID_N;
  let maxR = -1;
  let minC = GRID_N;
  let maxC = -1;
  let activeCells = 0;

  for (let gr = 0; gr < GRID_N; gr++) {
    for (let gc = 0; gc < GRID_N; gc++) {
      if (saliencyGrid[gr][gc] >= threshold) {
        if (gr < minR) {
          minR = gr;
        }
        if (gr > maxR) {
          maxR = gr;
        }
        if (gc < minC) {
          minC = gc;
        }
        if (gc > maxC) {
          maxC = gc;
        }
        activeCells++;
      }
    }
  }

  const frameX = layerFrame ? layerFrame.x : 0;
  const frameY = layerFrame ? layerFrame.y : 0;
  const frameW = layerFrame && layerFrame.width > 0 ? layerFrame.width : canvasWidth;
  const frameH = layerFrame && layerFrame.height > 0 ? layerFrame.height : canvasHeight;

  let subjectRect: Rect;
  if (maxR >= minR && maxC >= minC) {
    subjectRect = {
      x: Math.round(frameX + (minC / GRID_N) * frameW),
      y: Math.round(frameY + (minR / GRID_N) * frameH),
      width: Math.round(((maxC - minC + 1) / GRID_N) * frameW),
      height: Math.round(((maxR - minR + 1) / GRID_N) * frameH),
    };
  } else {
    // Fallback center subject assumption when uniform
    subjectRect = {
      x: Math.round(frameX + frameW * 0.25),
      y: Math.round(frameY + frameH * 0.2),
      width: Math.round(frameW * 0.5),
      height: Math.round(frameH * 0.6),
    };
  }

  const areaScale = (frameW * frameH) / Math.max(1, canvasWidth * canvasHeight);
  const coverageRatio = (activeCells / (GRID_N * GRID_N)) * Math.min(1, areaScale);
  const subjectBounds = {
    ...subjectRect,
    centerX: Math.round(subjectRect.x + subjectRect.width / 2),
    centerY: Math.round(subjectRect.y + subjectRect.height / 2),
    coverageRatio: Math.round(coverageRatio * 1000) / 1000,
  };

  const negativeSpaceRegions = rankNegativeSpaceRegions(
    canvasWidth,
    canvasHeight,
    subjectBounds,
    luminanceGrid,
    varianceGrid
  );

  const sampledPalette = extractSampledPaletteFromPixels(rgba, bufWidth, bufHeight);

  return {
    imageUrl,
    canvasWidth,
    canvasHeight,
    isCutout,
    gridSize: GRID_N,
    luminanceGrid,
    varianceGrid,
    saliencyGrid,
    subjectBounds,
    negativeSpaceRegions,
    overallLuminance: Math.round(overallLuminance * 1000) / 1000,
    sampledPalette,
  };
}

/**
 * Heuristic fallback inspection when running in a non-DOM environment (Node/Vitest)
 * or when a cross-origin image cannot be read into a 2D canvas. Infers subject position
 * and luminance from prompt/URL cues or layer geometry.
 */
export function buildFallbackInspection(
  imageUrl: string,
  canvasWidth: number,
  canvasHeight: number,
  hintPrompt: string = '',
  isCutout: boolean = false
): VisualAssetInspection {
  const lower = `${imageUrl} ${hintPrompt}`.toLowerCase();
  const isLight = /\b(light|white|cream|pastel|daylight|minimalist|paper|alabaster|ivory)\b/.test(lower);
  const baseLum = isLight ? 0.82 : 0.11;

  // Detect directional subject placement hints if present
  const subjectOnLeft = /\b(left side|on the left|left-aligned subject)\b/.test(lower);
  const subjectOnRight = /\b(right side|on the right|right-aligned subject)\b/.test(lower);
  const subjectAtTop = /\b(top half|upper half)\b/.test(lower);

  const luminanceGrid: number[][] = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(baseLum));
  const varianceGrid: number[][] = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(0.04));
  const saliencyGrid: number[][] = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(0.05));

  const cStart = subjectOnLeft ? 0 : subjectOnRight ? 4 : 2;
  const cEnd = subjectOnLeft ? 3 : subjectOnRight ? 7 : 5;
  const rStart = subjectAtTop ? 0 : 1;
  const rEnd = subjectAtTop ? 3 : 5;

  for (let r = rStart; r <= rEnd; r++) {
    for (let c = cStart; c <= cEnd; c++) {
      saliencyGrid[r][c] = 0.85;
      varianceGrid[r][c] = 0.28;
    }
  }

  const subjectRect: Rect = {
    x: Math.round((cStart / GRID_N) * canvasWidth),
    y: Math.round((rStart / GRID_N) * canvasHeight),
    width: Math.round(((cEnd - cStart + 1) / GRID_N) * canvasWidth),
    height: Math.round(((rEnd - rStart + 1) / GRID_N) * canvasHeight),
  };

  const subjectBounds = {
    ...subjectRect,
    centerX: Math.round(subjectRect.x + subjectRect.width / 2),
    centerY: Math.round(subjectRect.y + subjectRect.height / 2),
    coverageRatio: ((cEnd - cStart + 1) * (rEnd - rStart + 1)) / (GRID_N * GRID_N),
  };

  const negativeSpaceRegions = rankNegativeSpaceRegions(
    canvasWidth,
    canvasHeight,
    subjectBounds,
    luminanceGrid,
    varianceGrid
  );

  const sampledPalette: SampledPhotoPalette = isLight
    ? {
        dominantHex: '#f4f1ea',
        accentHex: '#b45309',
        surfaceHex: '#e6e1d6',
        isDark: false,
      }
    : {
        dominantHex: '#101218',
        accentHex: '#e07a5f',
        surfaceHex: '#1c1f29',
        isDark: true,
      };

  return {
    imageUrl,
    canvasWidth,
    canvasHeight,
    isCutout,
    gridSize: GRID_N,
    luminanceGrid,
    varianceGrid,
    saliencyGrid,
    subjectBounds,
    negativeSpaceRegions,
    overallLuminance: baseLum,
    sampledPalette,
  };
}

/**
 * Loads an image URL in the browser onto a 64x64 offscreen canvas and runs
 * full pixel-level inspection (luminance, local contrast variance, alpha/saliency
 * subject bounds, and negative space ranking). Gracefully falls back when offline/headless.
 */
export async function inspectVisualAsset(
  imageUrl: string,
  canvasWidth: number,
  canvasHeight: number,
  options: {
    hintPrompt?: string;
    isCutout?: boolean;
    timeoutMs?: number;
    layerFrame?: { x: number; y: number; width: number; height: number };
  } = {}
): Promise<VisualAssetInspection> {
  const isJsDom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');

  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    isJsDom ||
    !imageUrl
  ) {
    return buildFallbackInspection(imageUrl, canvasWidth, canvasHeight, options.hintPrompt, options.isCutout);
  }

  const timeoutMs = options.timeoutMs ?? 2500;

  return new Promise<VisualAssetInspection>((resolve) => {
    let settled = false;
    const finish = (result: VisualAssetInspection) => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(result);
    };

    const timer = setTimeout(() => {
      finish(buildFallbackInspection(imageUrl, canvasWidth, canvasHeight, options.hintPrompt, options.isCutout));
    }, timeoutMs);

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        clearTimeout(timer);
        try {
          const canvas = document.createElement('canvas');
          canvas.width = SAMPLE_DIM;
          canvas.height = SAMPLE_DIM;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish(buildFallbackInspection(imageUrl, canvasWidth, canvasHeight, options.hintPrompt, options.isCutout));
            return;
          }
          ctx.drawImage(img, 0, 0, SAMPLE_DIM, SAMPLE_DIM);
          const imageData = ctx.getImageData(0, 0, SAMPLE_DIM, SAMPLE_DIM);
          finish(
            analyzeRgbaPixelBuffer(
              imageData.data,
              SAMPLE_DIM,
              SAMPLE_DIM,
              canvasWidth,
              canvasHeight,
              imageUrl,
              options.layerFrame
            )
          );
        } catch {
          finish(buildFallbackInspection(imageUrl, canvasWidth, canvasHeight, options.hintPrompt, options.isCutout));
        }
      };
      img.onerror = () => {
        clearTimeout(timer);
        finish(buildFallbackInspection(imageUrl, canvasWidth, canvasHeight, options.hintPrompt, options.isCutout));
      };
      img.src = imageUrl;
    } catch {
      clearTimeout(timer);
      finish(buildFallbackInspection(imageUrl, canvasWidth, canvasHeight, options.hintPrompt, options.isCutout));
    }
  });
}
