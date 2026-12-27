/**
 * colorMatchEngine.ts
 * Ported & Adapted from TIMEFRAME- `lib/colorAnalysis.ts`
 *
 * Deterministic O(n) Color-Match Engine (Lift / Gamma / Gain / Offset) +
 * Live 256-bin RGB & BT.709 Luma Histogram Scopes.
 * Zero AI cost ($0 credits), zero external dependencies, runs in <15ms locally.
 */

export interface ColorHistogram {
  red: Uint32Array;
  green: Uint32Array;
  blue: Uint32Array;
  luma: Uint32Array;
}

export interface ColorStatistics {
  mean: { r: number; g: number; b: number; luma: number };
  stddev: { r: number; g: number; b: number; luma: number };
  median: { r: number; g: number; b: number; luma: number };
  shadowMean: { r: number; g: number; b: number };
  midtoneMean: { r: number; g: number; b: number };
  highlightMean: { r: number; g: number; b: number };
  pixelCount: number;
}

export interface ColorGradeDelta {
  lift: { r: number; g: number; b: number; w: number };
  gamma: { r: number; g: number; b: number; w: number };
  gain: { r: number; g: number; b: number; w: number };
  offset: { r: number; g: number; b: number; w: number };
  confidence: number;
}

const LUMA_R = 0.2126;
const LUMA_G = 0.7152;
const LUMA_B = 0.0722;

export function computeColorHistogram(pixels: Uint8ClampedArray | Uint8Array): ColorHistogram {
  const red = new Uint32Array(256);
  const green = new Uint32Array(256);
  const blue = new Uint32Array(256);
  const luma = new Uint32Array(256);

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) {
      continue;
    }
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    red[r]++;
    green[g]++;
    blue[b]++;
    const l = Math.round(r * LUMA_R + g * LUMA_G + b * LUMA_B);
    luma[Math.min(255, Math.max(0, l))]++;
  }

  return { red, green, blue, luma };
}

function histogramPercentile(histogram: Uint32Array, percentile: number, totalPixels: number): number {
  const target = Math.floor(totalPixels * percentile);
  let cumulative = 0;
  for (let i = 0; i < 256; i++) {
    cumulative += histogram[i];
    if (cumulative >= target) {
      return i;
    }
  }
  return 255;
}

export function computeColorStatistics(pixels: Uint8ClampedArray | Uint8Array): ColorStatistics {
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumL = 0;
  let sumR2 = 0;
  let sumG2 = 0;
  let sumB2 = 0;
  let sumL2 = 0;
  let count = 0;

  let shadowR = 0;
  let shadowG = 0;
  let shadowB = 0;
  let shadowCount = 0;
  let midR = 0;
  let midG = 0;
  let midB = 0;
  let midCount = 0;
  let hiR = 0;
  let hiG = 0;
  let hiB = 0;
  let hiCount = 0;

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) {
      continue;
    }
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const l = r * LUMA_R + g * LUMA_G + b * LUMA_B;

    sumR += r;
    sumG += g;
    sumB += b;
    sumL += l;
    sumR2 += r * r;
    sumG2 += g * g;
    sumB2 += b * b;
    sumL2 += l * l;
    count++;

    if (l < 64) {
      shadowR += r;
      shadowG += g;
      shadowB += b;
      shadowCount++;
    } else if (l < 192) {
      midR += r;
      midG += g;
      midB += b;
      midCount++;
    } else {
      hiR += r;
      hiG += g;
      hiB += b;
      hiCount++;
    }
  }

  if (count === 0) {
    const zero = { r: 0, g: 0, b: 0, luma: 0 };
    const zeroRgb = { r: 0, g: 0, b: 0 };
    return {
      mean: zero,
      stddev: zero,
      median: zero,
      shadowMean: zeroRgb,
      midtoneMean: zeroRgb,
      highlightMean: zeroRgb,
      pixelCount: 0,
    };
  }

  const meanR = sumR / count;
  const meanG = sumG / count;
  const meanB = sumB / count;
  const meanL = sumL / count;
  const hist = computeColorHistogram(pixels);
  const safeDiv = (a: number, b: number) => (b > 0 ? a / b : 0);
  const safeSqrt = (v: number) => Math.sqrt(Math.max(0, v));

  return {
    mean: { r: meanR, g: meanG, b: meanB, luma: meanL },
    stddev: {
      r: safeSqrt(sumR2 / count - meanR * meanR),
      g: safeSqrt(sumG2 / count - meanG * meanG),
      b: safeSqrt(sumB2 / count - meanB * meanB),
      luma: safeSqrt(sumL2 / count - meanL * meanL),
    },
    median: {
      r: histogramPercentile(hist.red, 0.5, count),
      g: histogramPercentile(hist.green, 0.5, count),
      b: histogramPercentile(hist.blue, 0.5, count),
      luma: histogramPercentile(hist.luma, 0.5, count),
    },
    shadowMean: {
      r: safeDiv(shadowR, shadowCount),
      g: safeDiv(shadowG, shadowCount),
      b: safeDiv(shadowB, shadowCount),
    },
    midtoneMean: {
      r: safeDiv(midR, midCount),
      g: safeDiv(midG, midCount),
      b: safeDiv(midB, midCount),
    },
    highlightMean: {
      r: safeDiv(hiR, hiCount),
      g: safeDiv(hiG, hiCount),
      b: safeDiv(hiB, hiCount),
    },
    pixelCount: count,
  };
}

export function computeColorGradeDelta(
  referencePixels: Uint8ClampedArray | Uint8Array,
  targetPixels: Uint8ClampedArray | Uint8Array
): ColorGradeDelta {
  const ref = computeColorStatistics(referencePixels);
  const tgt = computeColorStatistics(targetPixels);
  const norm = (rVal: number, tVal: number) => (rVal - tVal) / 255;

  const lift = {
    r: norm(ref.shadowMean.r, tgt.shadowMean.r),
    g: norm(ref.shadowMean.g, tgt.shadowMean.g),
    b: norm(ref.shadowMean.b, tgt.shadowMean.b),
    w: norm(
      ref.shadowMean.r * LUMA_R + ref.shadowMean.g * LUMA_G + ref.shadowMean.b * LUMA_B,
      tgt.shadowMean.r * LUMA_R + tgt.shadowMean.g * LUMA_G + tgt.shadowMean.b * LUMA_B
    ),
  };

  const gamma = {
    r: norm(ref.midtoneMean.r, tgt.midtoneMean.r),
    g: norm(ref.midtoneMean.g, tgt.midtoneMean.g),
    b: norm(ref.midtoneMean.b, tgt.midtoneMean.b),
    w: norm(
      ref.midtoneMean.r * LUMA_R + ref.midtoneMean.g * LUMA_G + ref.midtoneMean.b * LUMA_B,
      tgt.midtoneMean.r * LUMA_R + tgt.midtoneMean.g * LUMA_G + tgt.midtoneMean.b * LUMA_B
    ),
  };

  const gain = {
    r: norm(ref.highlightMean.r, tgt.highlightMean.r),
    g: norm(ref.highlightMean.g, tgt.highlightMean.g),
    b: norm(ref.highlightMean.b, tgt.highlightMean.b),
    w: norm(
      ref.highlightMean.r * LUMA_R + ref.highlightMean.g * LUMA_G + ref.highlightMean.b * LUMA_B,
      tgt.highlightMean.r * LUMA_R + tgt.highlightMean.g * LUMA_G + tgt.highlightMean.b * LUMA_B
    ),
  };

  const offset = {
    r: norm(ref.mean.r, tgt.mean.r),
    g: norm(ref.mean.g, tgt.mean.g),
    b: norm(ref.mean.b, tgt.mean.b),
    w: norm(ref.mean.luma, tgt.mean.luma),
  };

  const varianceRatio = Math.min(ref.stddev.luma, tgt.stddev.luma) / Math.max(ref.stddev.luma, tgt.stddev.luma, 1);
  const pixelConfidence = Math.min(ref.pixelCount, tgt.pixelCount) > 1000 ? 1 : 0.5;
  return { lift, gamma, gain, offset, confidence: Number((varianceRatio * pixelConfidence).toFixed(3)) };
}

/**
 * Applies a computed ColorGradeDelta smoothly onto target RGBA pixels in-place or cloned.
 */
export function applyColorGradeDeltaToPixels(
  pixels: Uint8ClampedArray,
  delta: ColorGradeDelta,
  strength = 0.65
): Uint8ClampedArray {
  const s = Math.max(0, Math.min(1, strength));
  const out = new Uint8ClampedArray(pixels);
  const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

  for (let i = 0; i + 3 < out.length; i += 4) {
    if (out[i + 3] === 0) {
      continue;
    }
    const r = out[i] / 255;
    const g = out[i + 1] / 255;
    const b = out[i + 2] / 255;
    const l = r * LUMA_R + g * LUMA_G + b * LUMA_B;

    // Smooth shadow / midtone / highlight zone weights
    const wShadow = Math.max(0, 1 - l * 2.2);
    const wHighlight = Math.max(0, (l - 0.55) * 2.2);
    const wMid = Math.max(0, 1 - wShadow - wHighlight);

    const adjR = (delta.lift.r * wShadow + delta.gamma.r * wMid + delta.gain.r * wHighlight) * s;
    const adjG = (delta.lift.g * wShadow + delta.gamma.g * wMid + delta.gain.g * wHighlight) * s;
    const adjB = (delta.lift.b * wShadow + delta.gamma.b * wMid + delta.gain.b * wHighlight) * s;

    out[i] = clamp255((r + adjR) * 255);
    out[i + 1] = clamp255((g + adjG) * 255);
    out[i + 2] = clamp255((b + adjB) * 255);
  }
  return out;
}
