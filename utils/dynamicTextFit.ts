/**
 * Dynamic Auto-Fit Text Engine (Boundary-Responsive Type).
 *
 * Automatically computes the largest crisp fontSize that fits a multi-line text
 * string cleanly inside (boxWidth x boxHeight) with zero vertical or horizontal
 * overflow. Uses Canvas 2D measureText in browser environments and a calibrated
 * glyph-width fallback in headless/Node environments.
 */

export interface AutoFitOptions {
  fontFamily?: string;
  fontWeight?: string | number;
  fontStyle?: string;
  lineHeight?: number;
  letterSpacing?: number;
  minFontSize?: number;
  maxFontSize?: number;
  paddingX?: number;
  paddingY?: number;
}

let cachedMeasureCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (cachedMeasureCtx !== undefined) {
    return cachedMeasureCtx;
  }
  if (typeof document === 'undefined') {
    cachedMeasureCtx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = '700 20px sans-serif';
      const probe = ctx.measureText('MMMM').width;
      cachedMeasureCtx = Number.isFinite(probe) && probe > 4 ? ctx : null;
    } else {
      cachedMeasureCtx = null;
    }
  } catch {
    cachedMeasureCtx = null;
  }
  return cachedMeasureCtx;
}

function measureTextWidthPx(
  text: string,
  fontSize: number,
  fontFamily: string,
  fontWeight: string | number,
  fontStyle: string,
  letterSpacing: number
): number {
  const ctx = getMeasureContext();
  const extraSpacing = Math.max(0, text.length - 1) * letterSpacing;
  if (ctx) {
    ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
    return ctx.measureText(text).width + extraSpacing;
  }
  // Calibrated fallback width factor for Node/Vitest (uppercase/bold slightly wider)
  const isBold = Number(fontWeight) >= 600 || String(fontWeight).toLowerCase() === 'bold';
  const baseFactor = isBold ? 0.62 : 0.56;
  let width = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === ' ') {
      width += fontSize * 0.28;
    } else if (/[ilI1.,!|']/.test(ch)) {
      width += fontSize * 0.3;
    } else if (/[mwMW@]/.test(ch)) {
      width += fontSize * (baseFactor + 0.24);
    } else if (/[A-Z]/.test(ch)) {
      width += fontSize * (baseFactor + 0.08);
    } else {
      width += fontSize * baseFactor;
    }
  }
  return width + extraSpacing;
}

function countWrappedLines(
  text: string,
  maxWidth: number,
  fontSize: number,
  fontFamily: string,
  fontWeight: string | number,
  fontStyle: string,
  letterSpacing: number
): { lineCount: number; widestLinePx: number } {
  const paragraphs = text.replace(/\r/g, '').split('\n');
  let lineCount = 0;
  let widestLinePx = 0;

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lineCount += 1;
      continue;
    }

    let currentLine = words[0];
    let currentWidth = measureTextWidthPx(currentLine, fontSize, fontFamily, fontWeight, fontStyle, letterSpacing);
    if (currentWidth > widestLinePx) {
      widestLinePx = currentWidth;
    }

    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${currentLine} ${words[i]}`;
      const candidateWidth = measureTextWidthPx(candidate, fontSize, fontFamily, fontWeight, fontStyle, letterSpacing);
      if (candidateWidth <= maxWidth) {
        currentLine = candidate;
        currentWidth = candidateWidth;
        if (currentWidth > widestLinePx) {
          widestLinePx = currentWidth;
        }
      } else {
        lineCount += 1;
        currentLine = words[i];
        currentWidth = measureTextWidthPx(currentLine, fontSize, fontFamily, fontWeight, fontStyle, letterSpacing);
        if (currentWidth > widestLinePx) {
          widestLinePx = currentWidth;
        }
      }
    }
    lineCount += 1;
  }

  return { lineCount: Math.max(1, lineCount), widestLinePx };
}

/**
 * Computes the optimal fontSize (integer px) so `text` fills `(boxWidth x boxHeight)` cleanly
 * without overflowing horizontally or vertically.
 */
export function computeAutoFitFontSize(
  text: string,
  boxWidth: number,
  boxHeight: number,
  options: AutoFitOptions = {}
): number {
  const cleanText = String(text || '').trim();
  const minSize = Math.max(6, Math.round(options.minFontSize ?? 10));
  const maxSize = Math.max(minSize, Math.round(options.maxFontSize ?? 320));

  if (!cleanText || !Number.isFinite(boxWidth) || !Number.isFinite(boxHeight) || boxWidth <= 8 || boxHeight <= 8) {
    return Math.min(maxSize, Math.max(minSize, 24));
  }

  const fontFamily = options.fontFamily || 'Inter, sans-serif';
  const fontWeight = options.fontWeight || '700';
  const fontStyle = options.fontStyle || 'normal';
  const lineHeight = Math.max(0.8, Math.min(3.0, Number(options.lineHeight) || 1.15));
  const letterSpacing = Number(options.letterSpacing) || 0;
  const availW = Math.max(16, boxWidth - (options.paddingX ?? 12));
  const availH = Math.max(16, boxHeight - (options.paddingY ?? 8));

  let low = minSize;
  let high = Math.min(maxSize, Math.max(minSize, Math.floor(availH / lineHeight) + 4));
  let best = minSize;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const { lineCount, widestLinePx } = countWrappedLines(
      cleanText,
      availW,
      mid,
      fontFamily,
      fontWeight,
      fontStyle,
      letterSpacing
    );
    const totalHeight = lineCount * mid * lineHeight;
    const fits = widestLinePx <= availW * 1.01 && totalHeight <= availH * 1.01;
    if (fits) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return Math.max(minSize, Math.min(maxSize, best));
}
