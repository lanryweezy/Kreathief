/**
 * Physical Typography Measurement & Visual-First Composition Engine
 * (Sprint 1, Sprint 2 & Sprint 3 — K04 Visual-First Composition & K05 Professional Typography)
 *
 * 1. Measures text physically using HTML5 Canvas 2D `measureText` (with a calibrated
 *    per-glyph advance-width engine for headless/jsdom environments where canvas
 *    returns 0).
 * 2. Iteratively fits `fontSize` and container `width`/`height` to eliminate:
 *    - Horizontal word overflow / broken words
 *    - Vertical container clipping
 *    - Single-word orphan lines on multi-word headlines and subcopy
 * 3. Recomposes foreground typography around inspected visual assets (`VisualAssetInspection`)
 *    so headlines occupy real negative space instead of obscuring the primary subject,
 *    and guarantees pixel-level WCAG contrast over photographic regions.
 */

import { Layer, TextLayer } from '../types';
import { VisualAssetInspection, Rect, rectOverlapRatio, evaluateTextRegionOnAsset } from './visualAssetInspector';

export interface MeasuredTextLayout {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  width: number;
  height: number;
  maxLineWidth: number;
  overflowResolved: boolean;
  orphanResolved: boolean;
  fontLoaded: boolean;
}

export interface FitTextOptions {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight?: string | number;
  letterSpacing?: number;
  lineHeight?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase';
  containerWidth: number;
  maxAvailableWidth?: number;
  maxAvailableHeight?: number;
  minFontSize?: number;
  role?: 'headline' | 'subheadline' | 'eyebrow' | 'body' | 'cta';
}

const CONDENSED_FONTS = new Set([
  'bebas neue',
  'anton',
  'oswald',
  'barlow condensed',
  'fjalla one',
  'teko',
  'six caps',
]);

const WIDE_DISPLAY_FONTS = new Set([
  'syne',
  'monument extended',
  'unbounded',
  'archivo black',
  'dela gothic one',
  'orbitron',
  'michroma',
  'kreathief005',
  'kreathief006',
  'kreathief007',
  'kreathief008',
  'kreathief009',
  'kreathief010',
  'kreathief011',
  'kreathief012',
  'kreathief013',
  'kreathief014',
  'kreathief015',
  'kreathief016',
  'kreathief017',
  'kreathief018',
  'kreathief019',
  'kreathief020',
  'kreathief021',
  'kreathief022',
  'kreathief023',
]);

const MONO_FONTS = new Set(['jetbrains mono', 'space mono', 'fira code', 'ibm plex mono', 'courier prime']);

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (sharedMeasureCtx) {
    return sharedMeasureCtx;
  }
  if (typeof document === 'undefined') {
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    sharedMeasureCtx = canvas.getContext('2d');
    return sharedMeasureCtx;
  } catch {
    return null;
  }
}

/**
 * Verifies whether the requested font family is currently loaded in the browser's FontFaceSet.
 */
export function isFontFamilyLoaded(
  fontFamily: string,
  fontSize: number = 24,
  fontWeight: string | number = '700'
): boolean {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts?.check) {
    return true;
  }
  try {
    const cleanFamily = fontFamily.split(',')[0].replace(/['"]/g, '').trim();
    return document.fonts.check(`${fontWeight} ${fontSize}px "${cleanFamily}"`);
  } catch {
    return true;
  }
}

/**
 * Calibrated glyph advance factor (in em units) used when running in headless Node/jsdom
 * or as a lower-bound sanity check against unloaded web fonts.
 */
function estimateGlyphWidthEm(ch: string, fontFamily: string, weightNum: number): number {
  const familyLower = fontFamily.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
  const familyScale = CONDENSED_FONTS.has(familyLower)
    ? 0.46
    : WIDE_DISPLAY_FONTS.has(familyLower)
      ? 0.68
      : MONO_FONTS.has(familyLower)
        ? 0.6
        : 0.56;

  const weightScale = weightNum >= 800 ? 1.08 : weightNum >= 600 ? 1.03 : 1.0;

  if (ch === ' ') {
    return 0.28 * familyScale * 1.6;
  }
  if ('iIl1|!.,:;'.includes(ch)) {
    return 0.26 * familyScale * 1.6 * weightScale;
  }
  if ('mMwW@%'.includes(ch)) {
    return 0.84 * familyScale * 1.6 * weightScale;
  }
  if (ch >= 'A' && ch <= 'Z') {
    return 0.74 * familyScale * 1.6 * weightScale;
  }
  return 0.54 * familyScale * 1.6 * weightScale;
}

/**
 * Measures the physical pixel width of a single string without wrapping.
 */
export function measureStringWidthPx(
  text: string,
  fontFamily: string,
  fontSize: number,
  fontWeight: string | number = '700',
  letterSpacing: number = 0
): number {
  if (!text) {
    return 0;
  }
  const weightNum = typeof fontWeight === 'number' ? fontWeight : parseInt(String(fontWeight), 10) || 600;
  const trackingTotal = Math.max(0, text.length - 1) * letterSpacing;

  // Calibrated metric calculation
  let calibratedWidth = 0;
  for (let i = 0; i < text.length; i++) {
    calibratedWidth += estimateGlyphWidthEm(text[i], fontFamily, weightNum) * fontSize;
  }
  calibratedWidth += trackingTotal;

  const ctx = getMeasureContext();
  if (ctx) {
    try {
      const cleanFamily = fontFamily.split(',')[0].replace(/['"]/g, '').trim();
      ctx.font = `${weightNum} ${fontSize}px "${cleanFamily}", sans-serif`;
      const m = ctx.measureText(text);
      // jsdom returns 0 for measureText; real browsers return positive width.
      if (m && typeof m.width === 'number' && m.width > 1) {
        // Take the max of browser measurement and 85% of calibrated width to guard against
        // fallback-font under-measurement when a wide custom display font hasn't finished decoding.
        return Math.max(m.width + trackingTotal, calibratedWidth * 0.88);
      }
    } catch {
      // Fall through to calibrated width
    }
  }

  return calibratedWidth;
}

/**
 * Wraps words into lines within `maxWidth` using physical string measurement.
 */
export function wrapTextIntoLines(
  transformedText: string,
  fontFamily: string,
  fontSize: number,
  fontWeight: string | number,
  letterSpacing: number,
  maxWidth: number,
  wordSafetyFactor: number = 1.0
): { lines: string[]; maxLineWidth: number; longestWordWidth: number; hasOverflowingWord: boolean } {
  const paragraphs = transformedText.split(/\r?\n/);
  const lines: string[] = [];
  let maxLineWidth = 0;
  let longestWordWidth = 0;
  let hasOverflowingWord = false;

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      continue;
    }

    let currentLine = words[0];
    let currentWidth = measureStringWidthPx(currentLine, fontFamily, fontSize, fontWeight, letterSpacing);
    if (currentWidth > longestWordWidth) {
      longestWordWidth = currentWidth;
    }
    if (currentWidth * wordSafetyFactor > maxWidth) {
      hasOverflowingWord = true;
    }

    for (let i = 1; i < words.length; i++) {
      const word = words[i];
      const wordWidth = measureStringWidthPx(word, fontFamily, fontSize, fontWeight, letterSpacing);
      if (wordWidth > longestWordWidth) {
        longestWordWidth = wordWidth;
      }
      if (wordWidth * wordSafetyFactor > maxWidth) {
        hasOverflowingWord = true;
      }
      const candidate = `${currentLine} ${word}`;
      const candidateWidth = measureStringWidthPx(candidate, fontFamily, fontSize, fontWeight, letterSpacing);
      if (candidateWidth <= maxWidth) {
        currentLine = candidate;
        currentWidth = candidateWidth;
      } else {
        lines.push(currentLine);
        if (currentWidth > maxLineWidth) {
          maxLineWidth = currentWidth;
        }
        currentLine = word;
        currentWidth = wordWidth;
      }
    }

    lines.push(currentLine);
    if (currentWidth > maxLineWidth) {
      maxLineWidth = currentWidth;
    }
  }

  return {
    lines: lines.length > 0 ? lines : [''],
    maxLineWidth,
    longestWordWidth,
    hasOverflowingWord,
  };
}

function hasSingleWordOrphan(
  lines: string[],
  fontFamily: string,
  fontSize: number,
  fontWeight: string | number,
  letterSpacing: number,
  containerWidth: number
): boolean {
  if (lines.length < 2) {
    return false;
  }
  const totalWords = lines.reduce((acc, l) => acc + l.trim().split(/\s+/).filter(Boolean).length, 0);
  if (totalWords < 4) {
    return false;
  }

  const lastLine = lines[lines.length - 1].trim();
  const lastLineWords = lastLine.split(/\s+/).filter(Boolean);
  if (lastLineWords.length !== 1) {
    return false;
  }

  const lastWidth = measureStringWidthPx(lastLine, fontFamily, fontSize, fontWeight, letterSpacing);
  return lastWidth < containerWidth * 0.32;
}

/**
 * Measures and iteratively fits a text block so there is:
 *  - Zero horizontal word overflow (no broken words)
 *  - Zero vertical container overflow
 *  - Zero unintended single-word orphan lines
 */
export function measureAndFitTextBlock(opts: FitTextOptions): MeasuredTextLayout {
  const rawText = (opts.text || '').trim();
  const transform = opts.textTransform || 'none';
  const transformedText =
    transform === 'uppercase' ? rawText.toUpperCase() : transform === 'lowercase' ? rawText.toLowerCase() : rawText;

  const fontFamily = opts.fontFamily || 'Inter';
  const fontWeight = opts.fontWeight || '700';
  const lineHeight = opts.lineHeight && opts.lineHeight >= 0.9 ? opts.lineHeight : 1.15;
  const letterSpacing = opts.letterSpacing ?? 0;
  const minFontSize = opts.minFontSize ?? (opts.role === 'headline' ? 18 : 11);

  let width = Math.max(60, Math.round(opts.containerWidth));
  const maxAvailW = Math.max(width, Math.round(opts.maxAvailableWidth ?? width));
  const maxAvailH = opts.maxAvailableHeight ? Math.max(24, Math.round(opts.maxAvailableHeight)) : undefined;

  let fontSize = Math.max(minFontSize, Math.round(opts.fontSize || 24));
  const fontLoaded = isFontFamilyLoaded(fontFamily, fontSize, fontWeight);

  let overflowResolved = false;
  let orphanResolved = false;

  // Iterative fitting loop (up to 28 steps)
  // Guard single words with extra headroom so wide display/serif webfonts never snap-split mid-word (e.g. ARCHITECTU/RAL)
  for (let step = 0; step < 28; step++) {
    const wordSafetyFactor = !fontLoaded || fontSize >= 36 ? 1.16 : 1.06;
    const wrapped = wrapTextIntoLines(
      transformedText,
      fontFamily,
      fontSize,
      fontWeight,
      letterSpacing,
      width,
      wordSafetyFactor
    );
    const estHeight = Math.ceil(wrapped.lines.length * fontSize * lineHeight + fontSize * 0.22);
    const verticalOverflow = maxAvailH !== undefined && estHeight > maxAvailH;
    const orphan = hasSingleWordOrphan(wrapped.lines, fontFamily, fontSize, fontWeight, letterSpacing, width);
    const requiredWordWidth = Math.ceil(wrapped.longestWordWidth * wordSafetyFactor);
    const wordFitsSafely = !wrapped.hasOverflowingWord && requiredWordWidth <= width;

    if (wordFitsSafely && !verticalOverflow && !orphan) {
      // Reserve horizontal headroom when bold display webfonts may render wider than fallback canvas metrics
      const metricBuffer =
        !fontLoaded || fontSize >= 36
          ? Math.ceil(wrapped.maxLineWidth * 1.14 + 16)
          : Math.ceil(wrapped.maxLineWidth + 8);
      const safeWidth = Math.min(maxAvailW, Math.max(width, metricBuffer));
      return {
        lines: wrapped.lines,
        fontSize,
        lineHeight,
        letterSpacing,
        width: safeWidth,
        height: estHeight,
        maxLineWidth: Math.ceil(wrapped.maxLineWidth),
        overflowResolved,
        orphanResolved,
        fontLoaded,
      };
    }

    // First try widening the container up to maxAvailableWidth if a word overflows or orphans
    if ((!wordFitsSafely || orphan) && width < maxAvailW) {
      width = Math.min(maxAvailW, Math.max(Math.round(width * 1.12) + 8, requiredWordWidth + 8));
      if (!wordFitsSafely) {
        overflowResolved = true;
      }
      if (orphan) {
        orphanResolved = true;
      }
      continue;
    }

    // Otherwise step fontSize down cleanly until the longest word fits without mid-word splitting
    if (fontSize > minFontSize) {
      const nextSize = Math.max(minFontSize, fontSize - Math.max(1, Math.round(fontSize * 0.06)));
      if (nextSize === fontSize) {
        break;
      }
      fontSize = nextSize;
      if (!wordFitsSafely || verticalOverflow) {
        overflowResolved = true;
      }
      if (orphan) {
        orphanResolved = true;
      }
      continue;
    }

    break;
  }

  const finalWrap = wrapTextIntoLines(transformedText, fontFamily, fontSize, fontWeight, letterSpacing, width);
  // If single word still exceeds width at minFontSize, expand width to fit the longest word
  const finalWidth = Math.max(width, Math.min(maxAvailW, Math.ceil(finalWrap.maxLineWidth + 6)));
  const finalHeight = Math.ceil(finalWrap.lines.length * fontSize * lineHeight + fontSize * 0.22);

  return {
    lines: finalWrap.lines,
    fontSize,
    lineHeight,
    letterSpacing,
    width: finalWidth,
    height: finalHeight,
    maxLineWidth: Math.ceil(finalWrap.maxLineWidth),
    overflowResolved,
    orphanResolved,
    fontLoaded,
  };
}

/**
 * Applies physical typography measurement and iterative fitting to all text layers
 * on a canvas, resolving vertical text-on-text collisions and ensuring zero clipping.
 */
export function fitAndMeasureTypographyLayers(
  inputLayers: Layer[],
  canvasSize: { width: number; height: number }
): { layers: Layer[]; adjustments: string[] } {
  const adjustments: string[] = [];
  const W = canvasSize.width;
  const H = canvasSize.height;
  const padX = Math.max(16, Math.round(W * 0.05));

  const layers = inputLayers.map((l) => ({ ...l }) as Layer);

  // Identify CTA button shapes by name OR by structural button geometry (solid accent rect framing short text)
  const isStructuralButtonShape = (l: Layer): boolean => {
    if (l.type !== 'rectangle' && l.type !== 'group') {
      return false;
    }
    if (/\b(cta|button|btn)\b/i.test(l.name || '')) {
      return true;
    }
    const bw = l.width || 0;
    const bh = l.height || 0;
    if (bw < 110 || bw > Math.min(580, W * 0.65) || bh < 34 || bh > 120) {
      return false;
    }
    return layers.some(
      (other) =>
        other.type === 'text' &&
        (other.text || '').trim().length > 0 &&
        (other.text || '').trim().length <= 42 &&
        (other.x || 0) >= (l.x || 0) - 16 &&
        (other.y || 0) >= (l.y || 0) - 16 &&
        (other.x || 0) + (other.width || 0) <= (l.x || 0) + bw + 20 &&
        (other.y || 0) + (other.height || 0) <= (l.y || 0) + bh + 20
    );
  };
  const ctaShapes = layers.filter(isStructuralButtonShape);

  for (const layer of layers) {
    if (layer.type !== 'text') {
      continue;
    }
    const tl = layer as TextLayer;
    const nameLower = (tl.name || '').toLowerCase();

    const isCtaText =
      /\b(cta|button text|action)\b/i.test(nameLower) ||
      ctaShapes.some(
        (s) =>
          (tl.x || 0) >= (s.x || 0) - 16 &&
          (tl.y || 0) >= (s.y || 0) - 16 &&
          (tl.x || 0) + (tl.width || 0) <= (s.x || 0) + (s.width || 0) + 20 &&
          (tl.y || 0) + (tl.height || 0) <= (s.y || 0) + (s.height || 0) + 20
      );
    const isBadgeText = /\b(badge|pill text|eyebrow|tag|category)\b/i.test(nameLower);
    const isHeadline =
      !isCtaText && !isBadgeText && (/\b(headline|title|masthead|hero)\b/i.test(nameLower) || (tl.fontSize || 0) >= 36);

    const role: FitTextOptions['role'] = isCtaText ? 'cta' : isBadgeText ? 'eyebrow' : isHeadline ? 'headline' : 'body';

    const maxAvailW = isCtaText
      ? Math.max(tl.width || 160, Math.round(W * 0.45))
      : Math.max(tl.width || 200, W - Math.max(padX, tl.x) - padX);

    const maxAvailH = isHeadline ? Math.round(H * 0.42) : Math.round(H * 0.28);

    const measured = measureAndFitTextBlock({
      text: tl.text || '',
      fontFamily: tl.fontFamily || 'Inter',
      fontSize: tl.fontSize || 24,
      fontWeight: tl.fontWeight || '600',
      letterSpacing: tl.letterSpacing || 0,
      lineHeight: tl.lineHeight || (isHeadline ? 1.08 : 1.35),
      textTransform: tl.textTransform || 'none',
      containerWidth: tl.width || Math.round(W * 0.7),
      maxAvailableWidth: maxAvailW,
      maxAvailableHeight: maxAvailH,
      role,
    });

    if (measured.fontSize !== tl.fontSize) {
      adjustments.push(
        `Typography fit: "${tl.name || 'Text'}" scaled ${tl.fontSize}px -> ${measured.fontSize}px (${measured.lines.length} line(s))`
      );
    }

    tl.fontSize = measured.fontSize;
    tl.width = Math.min(W - padX, measured.width);
    tl.height = measured.height;
    tl.x = Math.max(padX, Math.min(tl.x, W - tl.width - padX));
    tl.y = Math.max(padX, Math.min(tl.y, H - tl.height - padX));

    // Keep CTA text vertically and horizontally aligned with its nearest button shape
    if (isCtaText && ctaShapes.length > 0) {
      const tlCx = (tl.x || 0) + (tl.width || 0) / 2;
      const tlCy = (tl.y || 0) + (tl.height || 0) / 2;
      let btn = ctaShapes[0];
      let bestDist = Infinity;
      for (const candidate of ctaShapes) {
        const cCx = (candidate.x || 0) + (candidate.width || 0) / 2;
        const cCy = (candidate.y || 0) + (candidate.height || 0) / 2;
        const dist = Math.hypot(cCx - tlCx, cCy - tlCy);
        if (dist < bestDist) {
          bestDist = dist;
          btn = candidate;
        }
      }
      btn.width = Math.max(btn.width || 180, measured.maxLineWidth + 48);
      btn.height = Math.max(btn.height || 48, measured.height + 18);
      btn.x = Math.max(padX, Math.min(btn.x, W - btn.width - padX));
      btn.y = Math.max(padX, Math.min(btn.y, H - btn.height - padX));
      tl.x = btn.x;
      tl.width = btn.width;
      tl.y = Math.round(btn.y + ((btn.height || 48) - measured.height) / 2);
      tl.textAlign = 'center';
    }

    // Enforce WCAG 2.1 contrast against the underlying surface (button, frosted card, scrim, or canvas background)
    const surfaceHex = resolveUnderlyingSurfaceHex(tl, layers, canvasSize);
    const currentTextHex = normalizeColorToHex(tl.color || '#ffffff') || '#ffffff';
    if (computeContrastRatioHex(currentTextHex, surfaceHex) < 4.2) {
      const fixedColor = computeRelativeLumHex(surfaceHex) > 0.34 ? '#090a0f' : '#f8fafc';
      tl.color = fixedColor;
      adjustments.push(
        `Contrast guard: recolored "${tl.name}" from ${currentTextHex} to ${fixedColor} over ${surfaceHex}`
      );
    }
  }

  return { layers, adjustments };
}

export function normalizeColorToHex(color: unknown): string | null {
  if (typeof color !== 'string') {
    return null;
  }
  const trimmed = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const rgbaMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i);
  if (rgbaMatch) {
    const alpha = rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1;
    if (alpha < 0.35) {
      return null;
    }
    const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
    return `#${toHex(parseInt(rgbaMatch[1], 10))}${toHex(parseInt(rgbaMatch[2], 10))}${toHex(parseInt(rgbaMatch[3], 10))}`;
  }
  return null;
}

export function computeRelativeLumHex(hex: string): number {
  const clean = hex.replace(/^#/, '');
  if (clean.length !== 6) {
    return 0.05;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeContrastRatioHex(hexA: string, hexB: string): number {
  const l1 = computeRelativeLumHex(hexA);
  const l2 = computeRelativeLumHex(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function resolveUnderlyingSurfaceHex(
  tl: TextLayer,
  layers: Layer[],
  canvasSize: { width: number; height: number }
): string {
  // Check overlapping non-text shapes/groups from smallest area (buttons/pills) to largest (cards/scrims/backgrounds)
  const candidates: Array<{ hex: string; area: number }> = [];
  const tlCenterX = tl.x + (tl.width || 100) / 2;
  const tlCenterY = tl.y + (tl.height || 24) / 2;

  for (const l of layers) {
    if (l.id === tl.id || l.type === 'text' || l.type === 'image' || l.visible === false) {
      continue;
    }
    const anyL = l as any;
    if (typeof anyL.opacity === 'number' && anyL.opacity < 0.55) {
      continue;
    }
    if (anyL.blendMode && anyL.blendMode !== 'normal') {
      continue;
    }
    if (/glow|border|frame|orb|decor/i.test(String(l.name || ''))) {
      continue;
    }

    const containsCenter =
      tlCenterX >= l.x - 16 &&
      tlCenterX <= l.x + l.width + 16 &&
      tlCenterY >= l.y - 16 &&
      tlCenterY <= l.y + l.height + 16;
    if (!containsCenter) {
      continue;
    }

    let resolvedHex = normalizeColorToHex(anyL.color || anyL.fill);
    if (!resolvedHex && anyL.gradient && Array.isArray(anyL.gradient.colors) && anyL.gradient.colors.length > 0) {
      const lastStop = anyL.gradient.colors[anyL.gradient.colors.length - 1];
      resolvedHex = normalizeColorToHex(lastStop?.color);
    }
    if (resolvedHex) {
      candidates.push({ hex: resolvedHex, area: Math.max(1, l.width * l.height) });
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.area - b.area);
    return candidates[0].hex;
  }

  return '#0f172a';
}

/**
 * Visual-First Recomposition (Sprint 1 & Sprint 3 — K04 & K06):
 * Inspects the actual rendered image asset (`VisualAssetInspection`), checks whether
 * foreground typography unintentionally obscures the primary focal subject, and if so,
 * relocates the foreground typography lockup into the optimal negative-space region
 * while enforcing pixel-level WCAG contrast against the image.
 */
export function recomposeLayersAroundAsset(
  inputLayers: Layer[],
  canvasSize: { width: number; height: number },
  inspection: VisualAssetInspection
): { layers: Layer[]; adjustments: string[] } {
  const adjustments: string[] = [];
  const W = canvasSize.width;
  const H = canvasSize.height;

  // First physically measure and fit all typography layers
  const fitted = fitAndMeasureTypographyLayers(inputLayers, canvasSize);
  const layers = fitted.layers.map((l) => ({ ...l }) as Layer);
  adjustments.push(...fitted.adjustments);

  // Determine hero-cutout zIndex if a cutout layer is present (so intentional behind-subject
  // masthead typography at zIndex < cutoutZIndex is preserved and never moved)
  const cutoutLayer = layers.find((l) => l.type === 'image' && l.aiProvenance?.role === 'hero-cutout');
  const cutoutZ = cutoutLayer ? ((cutoutLayer as any).zIndex ?? 6) : 999;

  // Foreground text layers that should NOT obscure the primary focal subject
  const foregroundTextLayers = layers.filter((l) => {
    if (l.type !== 'text') {
      return false;
    }
    const z = (l as any).zIndex ?? 10;
    const isBehindCutoutMasthead = cutoutLayer && z < cutoutZ && ((l as TextLayer).fontSize || 0) >= 72;
    return !isBehindCutoutMasthead;
  }) as TextLayer[];

  // Ensure behind-cutout masthead typography stays legible (never buried > 12% under the cutout)
  if (cutoutLayer) {
    const mastheads = layers.filter(
      (l) => l.type === 'text' && ((l as any).zIndex ?? 10) < cutoutZ && ((l as TextLayer).fontSize || 0) >= 72
    ) as TextLayer[];
    for (const mh of mastheads) {
      const mhRect: Rect = {
        x: mh.x,
        y: mh.y,
        width: mh.width || W * 0.8,
        height: mh.height || (mh.fontSize || 80) * 1.4,
      };
      const cutoutRect: Rect = {
        x: cutoutLayer.x,
        y: cutoutLayer.y,
        width: cutoutLayer.width || W * 0.5,
        height: cutoutLayer.height || H * 0.45,
      };
      const overlap = rectOverlapRatio(mhRect, cutoutRect);
      if (overlap > 0.18) {
        const mhBottom = mhRect.y + mhRect.height;
        const maxBottom = H - 140;
        const desiredY = Math.min(mhBottom + 12, maxBottom - cutoutRect.height);
        if (desiredY > cutoutLayer.y) {
          cutoutLayer.y = Math.round(desiredY);
          adjustments.push(
            `Nudged hero cutout down to y=${cutoutLayer.y}px so masthead "${(mh.text || '').slice(0, 20)}" remains legible`
          );
        }
      }
    }
  }

  if (foregroundTextLayers.length === 0) {
    return { layers, adjustments };
  }

  // Primary headline is the largest foreground text layer
  const primaryHeadline = [...foregroundTextLayers].sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0))[0];

  const headlineRect: Rect = {
    x: primaryHeadline.x,
    y: primaryHeadline.y,
    width: primaryHeadline.width || 200,
    height: primaryHeadline.height || 60,
  };

  const subjectOverlap = rectOverlapRatio(headlineRect, inspection.subjectBounds);
  const bestRegion = inspection.negativeSpaceRegions[0];

  // Relocate the foreground typography stack if the primary headline significantly
  // obscures the primary subject (> 18% overlap) and a cleaner negative-space region exists
  if (bestRegion && subjectOverlap > 0.18 && bestRegion.subjectOverlapRatio < subjectOverlap - 0.1) {
    const regionRect = bestRegion.rect;
    adjustments.push(
      `Visual-first composition: relocated typography from subject zone (${Math.round(subjectOverlap * 100)}% overlap) to "${bestRegion.id}" negative space (${Math.round(bestRegion.subjectOverlapRatio * 100)}% overlap)`
    );

    // Order foreground stack: eyebrow/tag -> primary headline -> subtitle/body -> CTA
    const eyebrows = foregroundTextLayers.filter((l) => /\b(eyebrow|tag|category|pill text)\b/i.test(l.name || ''));
    const ctas = foregroundTextLayers.filter((l) => /\b(cta|button text|action)\b/i.test(l.name || ''));
    const bodies = foregroundTextLayers.filter(
      (l) => l !== primaryHeadline && !eyebrows.includes(l) && !ctas.includes(l)
    );

    let cursorY = regionRect.y;
    const targetX = regionRect.x;
    const targetW = regionRect.width;

    // 1. Eyebrow
    for (const eb of eyebrows) {
      const m = measureAndFitTextBlock({
        text: eb.text || '',
        fontFamily: eb.fontFamily || 'Inter',
        fontSize: eb.fontSize || 14,
        fontWeight: eb.fontWeight || '700',
        letterSpacing: eb.letterSpacing || 2,
        lineHeight: eb.lineHeight || 1.2,
        textTransform: eb.textTransform || 'uppercase',
        containerWidth: targetW,
        maxAvailableWidth: targetW,
        role: 'eyebrow',
      });
      eb.x = targetX;
      eb.y = cursorY;
      eb.width = Math.min(targetW, m.width);
      eb.height = m.height;
      eb.textAlign = bestRegion.recommendedTextAlign;
      cursorY += m.height + 12;
    }

    // 2. Primary Headline
    const hlMeasured = measureAndFitTextBlock({
      text: primaryHeadline.text || '',
      fontFamily: primaryHeadline.fontFamily || 'Kreathief023',
      fontSize: primaryHeadline.fontSize || 48,
      fontWeight: primaryHeadline.fontWeight || '900',
      letterSpacing: primaryHeadline.letterSpacing ?? -1,
      lineHeight: primaryHeadline.lineHeight || 1.08,
      textTransform: primaryHeadline.textTransform || 'uppercase',
      containerWidth: targetW,
      maxAvailableWidth: targetW,
      maxAvailableHeight: Math.round(regionRect.height * 0.5),
      role: 'headline',
    });
    primaryHeadline.x = targetX;
    primaryHeadline.y = cursorY;
    primaryHeadline.fontSize = hlMeasured.fontSize;
    primaryHeadline.width = Math.min(targetW, hlMeasured.width);
    primaryHeadline.height = hlMeasured.height;
    primaryHeadline.textAlign = bestRegion.recommendedTextAlign;
    cursorY += hlMeasured.height + 14;

    // 3. Supporting body / subheadline
    for (const body of bodies) {
      const bm = measureAndFitTextBlock({
        text: body.text || '',
        fontFamily: body.fontFamily || 'Inter',
        fontSize: body.fontSize || 18,
        fontWeight: body.fontWeight || '500',
        letterSpacing: body.letterSpacing || 0,
        lineHeight: body.lineHeight || 1.35,
        textTransform: body.textTransform || 'none',
        containerWidth: targetW,
        maxAvailableWidth: targetW,
        maxAvailableHeight: Math.round(regionRect.height * 0.28),
        role: 'body',
      });
      body.x = targetX;
      body.y = Math.min(H - bm.height - 20, cursorY);
      body.fontSize = bm.fontSize;
      body.width = Math.min(targetW, bm.width);
      body.height = bm.height;
      body.textAlign = bestRegion.recommendedTextAlign;
      cursorY = body.y + bm.height + 18;
    }

    // 4. CTA button + text
    const ctaBtn = layers.find(
      (l) => (l.type === 'rectangle' || l.type === 'group') && /\b(cta|button|btn)\b/i.test(l.name || '')
    );
    for (const ctaTxt of ctas) {
      const btnH = ctaBtn?.height || 48;
      const btnY = Math.min(H - btnH - 20, cursorY);
      if (ctaBtn) {
        ctaBtn.x = targetX;
        ctaBtn.y = btnY;
      }
      ctaTxt.x = targetX;
      ctaTxt.y = Math.round(btnY + (btnH - (ctaTxt.height || 20)) / 2);
      if (ctaBtn) {
        ctaTxt.width = ctaBtn.width;
        ctaTxt.textAlign = 'center';
      }
      cursorY = btnY + btnH + 12;
    }
  }

  // Pixel-level contrast evaluation over the inspected asset for every foreground text layer
  // (excluding CTA text which sits inside a solid button shape)
  const ctaShapes = layers.filter(
    (l) => (l.type === 'rectangle' || l.type === 'group') && /\b(cta|button|btn|badge|pill)\b/i.test(l.name || '')
  );

  for (const tl of foregroundTextLayers) {
    const insideSolidBadgeOrButton = ctaShapes.some(
      (s) =>
        tl.x >= s.x - 4 &&
        tl.y >= s.y - 4 &&
        tl.x + (tl.width || 0) <= s.x + (s.width || 0) + 8 &&
        tl.y + (tl.height || 0) <= s.y + (s.height || 0) + 8
    );
    if (insideSolidBadgeOrButton) {
      continue;
    }

    const evalResult = evaluateTextRegionOnAsset(inspection, {
      x: tl.x,
      y: tl.y,
      width: tl.width || 200,
      height: tl.height || 40,
    });

    // Ensure high contrast against actual image pixels
    const currentIsLight = /^#(f|e|d)/i.test(tl.color || '#ffffff');
    const currentRatio = currentIsLight ? evalResult.contrastRatioWithWhite : evalResult.contrastRatioWithDark;

    if (currentRatio < 4.5) {
      tl.color = evalResult.recommendedTextColor;
      adjustments.push(
        `Image-aware contrast: "${tl.name || 'Text'}" recolored to ${tl.color} against image luminance ${evalResult.meanLuminance.toFixed(2)}`
      );
    }

    if (evalResult.needsScrim && !(tl as any).textShadow) {
      (tl as any).textShadow = {
        color: tl.color === '#090a0f' ? 'rgba(255, 255, 255, 0.75)' : 'rgba(5, 5, 12, 0.82)',
        blur: 18,
        offsetX: 0,
        offsetY: 4,
      };
      adjustments.push(
        `Image-aware contrast: applied protective optical shadow to "${tl.name || 'Text'}" over high-variance image region`
      );
    }
  }

  return { layers, adjustments };
}

export interface LayoutRectifierOptions {
  /** Safe margin inset ratio on all four edges (default 0.045 = 4.5%). */
  safeMarginRatio?: number;
  /** Minimum vertical breathing gap between stacked foreground text blocks in px (default 14). */
  minVerticalGapPx?: number;
  /** Horizontal clustering tolerance for snapping left-aligned rails to a shared column in px (default 20). */
  railSnapTolerancePx?: number;
  /** Baseline grid unit in px (default 4). */
  gridUnitPx?: number;
}

export interface LayoutRectifierReport {
  layers: Layer[];
  railsSnapped: number;
  collisionsResolved: number;
  safeZoneClamps: number;
  adjustments: string[];
}

function isRectifiableTextLayer(layer: Layer): layer is TextLayer {
  return layer.type === 'text' && layer.visible !== false && !layer.locked;
}

function horizontalOverlapPx(a: { x: number; w: number }, b: { x: number; w: number }): number {
  return Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
}

function snapToGrid(value: number, unit: number): number {
  return Math.round(value / unit) * unit;
}

/**
 * Two-stage mathematical LayoutRectifier (Shen, Shamir & Igarashi, arXiv:2508.11177).
 *
 * Stage 1 — Rail & Grid Alignment:
 *   Clusters foreground text layers whose left edges sit within `railSnapTolerancePx` and snaps
 *   them to a shared mathematical column rail on a 4px rhythm while clamping inside safe zones.
 *
 * Stage 2 — Measured Bounding-Box Collision Resolution:
 *   Sorts foreground text layers top-to-bottom (excluding text nested inside CTA/badge pills)
 *   and pushes colliding siblings apart by `minVerticalGapPx` using their actual measured heights,
 *   then re-clamps overflowing stacks cleanly inside the bottom safe zone.
 */
export function rectifyLayoutGrid(
  rawLayers: Layer[],
  canvasSize: { width: number; height: number },
  options: LayoutRectifierOptions = {}
): LayoutRectifierReport {
  const W = Math.max(200, canvasSize.width || 1080);
  const H = Math.max(200, canvasSize.height || 1080);
  const marginX = Math.max(20, Math.round(W * (options.safeMarginRatio ?? 0.045)));
  const marginY = Math.max(20, Math.round(H * (options.safeMarginRatio ?? 0.045)));
  const minGap = Math.max(8, options.minVerticalGapPx ?? 14);
  const railTol = Math.max(6, options.railSnapTolerancePx ?? 20);
  const gridUnit = Math.max(1, options.gridUnitPx ?? 4);

  const layers: Layer[] = rawLayers.map((l) => ({ ...l }));
  const adjustments: string[] = [];
  let railsSnapped = 0;
  let collisionsResolved = 0;
  let safeZoneClamps = 0;

  // Identify button/pill container shapes (by name OR structural button geometry) so nested CTA/badge labels
  // stay locked inside their container instead of getting snapped onto a left column rail.
  const pillContainers = layers.filter(
    (l) =>
      l.type !== 'text' &&
      l.type !== 'image' &&
      l.visible !== false &&
      (/\b(cta|button|btn|badge|pill|tag|chip)\b/i.test(l.name || '') ||
        ((l.type === 'rectangle' || l.type === 'group') &&
          (l.width || 0) >= 100 &&
          (l.width || 0) <= Math.min(580, W * 0.65) &&
          (l.height || 0) >= 32 &&
          (l.height || 0) <= 120))
  );

  const isInsidePill = (tl: TextLayer): boolean =>
    pillContainers.some(
      (c) =>
        tl.x >= c.x - 16 &&
        tl.y >= c.y - 16 &&
        tl.x + (tl.width || 0) <= c.x + (c.width || 0) + 20 &&
        tl.y + (tl.height || 0) <= c.y + (c.height || 0) + 20
    );

  const freeTextLayers = layers.filter((l): l is TextLayer => isRectifiableTextLayer(l) && !isInsidePill(l));

  // Stage 1: Safe-zone clamp + left-rail column snapping
  const leftAligned = freeTextLayers.filter((l) => (l.textAlign || 'left') === 'left');
  const railClusters: TextLayer[][] = [];

  for (const tl of leftAligned) {
    let placed = false;
    for (const cluster of railClusters) {
      const anchorX = cluster[0].x;
      if (Math.abs(tl.x - anchorX) <= railTol) {
        cluster.push(tl);
        placed = true;
        break;
      }
    }
    if (!placed) {
      railClusters.push([tl]);
    }
  }

  for (const cluster of railClusters) {
    if (cluster.length < 2) {
      continue;
    }
    const meanX = cluster.reduce((sum, item) => sum + item.x, 0) / cluster.length;
    const targetRail = Math.max(marginX, snapToGrid(meanX, gridUnit));
    for (const item of cluster) {
      if (Math.abs(item.x - targetRail) >= 2) {
        item.x = targetRail;
        railsSnapped += 1;
      }
    }
  }
  if (railsSnapped > 0) {
    adjustments.push(`LayoutRectifier: snapped ${railsSnapped} text layers onto shared column rails`);
  }

  // Clamp every free text layer into horizontal & vertical safe zones
  for (const tl of freeTextLayers) {
    const measuredH = Math.max(16, tl.height || Math.round((tl.fontSize || 24) * (tl.lineHeight || 1.2)));
    const measuredW = Math.max(40, Math.min(W - marginX * 2, tl.width || 240));
    const clampedX = Math.max(marginX, Math.min(W - marginX - measuredW, snapToGrid(tl.x, gridUnit)));
    const clampedY = Math.max(marginY, Math.min(H - marginY - measuredH, snapToGrid(tl.y, gridUnit)));
    if (Math.abs(clampedX - tl.x) >= 2 || Math.abs(clampedY - tl.y) >= 2 || measuredW !== tl.width) {
      tl.x = clampedX;
      tl.y = clampedY;
      tl.width = measuredW;
      safeZoneClamps += 1;
    }
  }

  // Stage 2: Top-to-bottom measured collision resolution
  const sorted = [...freeTextLayers].sort((a, b) => a.y - b.y || a.x - b.x);
  for (let i = 1; i < sorted.length; i += 1) {
    const curr = sorted[i];
    const currW = Math.max(40, curr.width || 240);
    const currH = Math.max(16, curr.height || Math.round((curr.fontSize || 24) * (curr.lineHeight || 1.2)));

    for (let j = 0; j < i; j += 1) {
      const prev = sorted[j];
      const prevW = Math.max(40, prev.width || 240);
      const prevH = Math.max(16, prev.height || Math.round((prev.fontSize || 24) * (prev.lineHeight || 1.2)));

      const horizOverlap = horizontalOverlapPx({ x: prev.x, w: prevW }, { x: curr.x, w: currW });
      const minSharedWidth = Math.min(prevW, currW) * 0.15;
      if (horizOverlap < minSharedWidth) {
        continue;
      }

      const requiredTop = prev.y + prevH + minGap;
      if (curr.y < requiredTop) {
        const nextY = snapToGrid(requiredTop, gridUnit);
        if (nextY + currH <= H - marginY) {
          curr.y = nextY;
          collisionsResolved += 1;
        } else {
          // Bottom safe-zone squeeze: compress upward slack or tighten curr height slightly
          const maxAllowedY = Math.max(marginY, H - marginY - currH);
          if (maxAllowedY > curr.y) {
            curr.y = snapToGrid(maxAllowedY, gridUnit);
            collisionsResolved += 1;
          }
        }
      }
    }
  }

  if (collisionsResolved > 0) {
    adjustments.push(`LayoutRectifier: resolved ${collisionsResolved} measured text-stack collisions`);
  }

  return {
    layers,
    railsSnapped,
    collisionsResolved,
    safeZoneClamps,
    adjustments,
  };
}
