/**
 * Text Rendering Utilities
 * Helper functions for rendering text on path and warped text
 */

import { TextLayer } from '../types';
import { GeometryOracle } from './geometryOracle';
import { warpRegistry } from './layers/warpRegistry';

/**
 * Apply text shadow from layer to canvas context
 */
function applyTextShadow(ctx: CanvasRenderingContext2D, layer: TextLayer): void {
  const shadow = layer.shadow;
  if (shadow) {
    ctx.shadowColor = shadow.color || 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = shadow.blur || 0;
    ctx.shadowOffsetX = shadow.offsetX || 0;
    ctx.shadowOffsetY = shadow.offsetY || 0;
  }
}

/**
 * Reset shadow settings on canvas context
 */
function resetShadow(ctx: CanvasRenderingContext2D): void {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/**
 * Apply stroke before fill if textStroke exists
 */
function applyTextStroke(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, layer: TextLayer): void {
  const stroke = layer.stroke;
  if (stroke && stroke.width > 0) {
    ctx.strokeStyle = stroke.color || '#000000';
    ctx.lineWidth = stroke.width;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
  }
}

/**
 * Apply CSS-like text transformations (uppercase, lowercase) to a string
 */
export function applyTextTransform(text: string, transform?: 'none' | 'uppercase' | 'lowercase'): string {
  if (!text) {
    return text;
  }
  if (transform === 'uppercase') {
    return text.toUpperCase();
  }
  if (transform === 'lowercase') {
    return text.toLowerCase();
  }
  return text;
}

/**
 * Convert straight quotes to typographic curly quotes and double hyphens to em-dashes.
 */
export function applySmartQuotes(text: string): string {
  // Convert straight double quotes to curly quotes
  let result = text.replace(/(^|[\s[{(])"/g, '$1\u201c');
  result = result.replace(/"/g, '\u201d');

  // Convert straight single quotes to curly quotes
  result = result.replace(/(^|[\s[{(])'/g, '$1\u2018');
  result = result.replace(/'/g, '\u2019');

  // Convert double hyphens to em-dash
  result = result.replace(/--/g, '\u2014');

  return result;
}

/**
 * Helper for rendering text along a path
 */
export const renderTextOnPath = (canvas: HTMLCanvasElement, layer: TextLayer) => {
  const ctx = canvas.getContext('2d');
  if (!ctx || !layer.textPath) {
    return;
  }

  const { text: originalText, color, fontSize, fontFamily, fontWeight, fontStyle, width, textTransform } = layer;
  const text = applyTextTransform(originalText, textTransform);
  const dpr = 2; // High DPI

  canvas.width = width * dpr;
  canvas.height = width * dpr; // Square aspect for paths usually
  ctx.scale(dpr, dpr);
  ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  try {
    ctx.textRendering = 'optimizeLegibility';
  } catch (_e) {}

  // Apply text effects
  applyTextShadow(ctx, layer);

  const pathMetrics = GeometryOracle.measurePath(layer.textPath);
  const textWidth = ctx.measureText(text).width;

  // Center text on path
  const startOffset = (pathMetrics.totalLength - textWidth) / 2;

  let currentDistance = startOffset;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const charWidth = ctx.measureText(char).width;

    // Position at center of character
    const charMiddleDistance = currentDistance + charWidth / 2;

    if (charMiddleDistance >= 0 && charMiddleDistance <= pathMetrics.totalLength) {
      const { x, y, angle } = pathMetrics.getPointAt(charMiddleDistance);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      applyTextStroke(ctx, char, 0, 0, layer);
      ctx.fillText(char, 0, 0);
      ctx.restore();
    }

    currentDistance += charWidth;
  }

  resetShadow(ctx);
};

/**
 * Helper for rendering warped text to a canvas
 * Supports: arc, flag, rise, wave, fish, circle, distort, angle, mesh
 */
export const renderWarpedText = (canvas: HTMLCanvasElement, layer: TextLayer) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  const {
    text: originalText,
    color,
    fontSize,
    fontFamily,
    fontWeight,
    fontStyle,
    warpStyle,
    transformType,
    curve = 0,
    transformIntensity = 50,
    transformDirection = 0,
    width,
    lineHeight = 1.2,
    textAlign = 'left',
    letterSpacing = 0,
    textTransform,
  } = layer;

  const text = applyTextTransform(originalText, textTransform);
  const tracking = typeof letterSpacing === 'number' && Number.isFinite(letterSpacing) ? letterSpacing : 0;

  const dpr = 2;
  const font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
  const intensity = (transformType ? transformIntensity : curve) / 100;
  const effectType = transformType || warpStyle;

  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) {
    return;
  }

  tempCtx.font = font;
  const lines = width > 0 ? resolveTextLines(layer, (t) => tempCtx.measureText(t).width) : text.split('\n');
  const totalLineHeight = fontSize * lineHeight;
  const textBlockHeight = Math.max(1, lines.length) * totalLineHeight;

  tempCanvas.width = Math.max(1, Math.round(width * dpr));
  tempCanvas.height = Math.max(1, Math.round((textBlockHeight + fontSize * 2) * dpr));
  tempCtx.scale(dpr, dpr);
  tempCtx.imageSmoothingEnabled = true;
  tempCtx.imageSmoothingQuality = 'high';

  tempCtx.font = font;
  tempCtx.fillStyle = color;
  tempCtx.textBaseline = 'top';
  // Always draw glyphs left-aligned relative to their explicit charX center offset so
  // center/right alignment never shifts glyphs by an extra half or full character width.
  tempCtx.textAlign = 'left';
  try {
    tempCtx.textRendering = 'optimizeLegibility';
  } catch (_e) {}

  // Apply text effects
  applyTextShadow(tempCtx, layer);

  const measureTrackedLine = (lineStr: string): number => {
    if (!lineStr) {
      return 0;
    }
    if (tracking !== 0) {
      let total = 0;
      for (let i = 0; i < lineStr.length; i++) {
        total += tempCtx.measureText(lineStr[i]).width;
        if (i < lineStr.length - 1) {
          total += tracking;
        }
      }
      return total;
    }
    return tempCtx.measureText(lineStr).width;
  };

  // Render each line independently with per-line alignment and character transformations
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const y = lineIdx * totalLineHeight + fontSize;
    const lineWidth = measureTrackedLine(line);
    let charX = textAlign === 'center' ? (width - lineWidth) / 2 : textAlign === 'right' ? width - lineWidth : 0;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const charWidth = tempCtx.measureText(char).width;
      const progress = i / Math.max(line.length - 1, 1); // 0 to 1 across the line
      const angle = (transformDirection * Math.PI) / 180;

      tempCtx.save();
      tempCtx.translate(charX + charWidth / 2, y);

      // Apply different transform types
      if (effectType) {
        warpRegistry.applyTransform(effectType, tempCtx, progress, intensity, angle);
      }

      applyTextStroke(tempCtx, char, -charWidth / 2, 0, layer);
      tempCtx.fillText(char, -charWidth / 2, 0);
      tempCtx.restore();
      charX += charWidth + (i < line.length - 1 ? tracking : 0);
    }
  }

  resetShadow(tempCtx);

  // Copy to main canvas
  canvas.width = tempCanvas.width;
  canvas.height = tempCanvas.height;
  ctx.drawImage(tempCanvas, 0, 0);
};

const MAX_TEXT_LINES_CACHE = 400;
const textLinesCache = new Map<string, string[]>();
let sharedMeasureCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;

function getSharedMeasureContext(): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null {
  if (sharedMeasureCtx) {
    return sharedMeasureCtx;
  }
  if (typeof document !== 'undefined') {
    sharedMeasureCtx = document.createElement('canvas').getContext('2d');
  } else if (typeof OffscreenCanvas !== 'undefined') {
    sharedMeasureCtx = new OffscreenCanvas(1, 1).getContext('2d');
  }
  return sharedMeasureCtx;
}

/**
 * Resolve exactly how text wraps across lines, to be shared by all renderers (Canvas, PDF, SVG).
 * Accounts for layer.letterSpacing when measuring candidate lines and reuses a shared scratch context
 * plus a bounded cache once document fonts are settled.
 */
export const resolveTextLines = (layer: TextLayer, measureTextFn?: (text: string) => number): string[] => {
  const {
    text: originalText,
    width,
    textTransform,
    fontStyle = 'normal',
    fontWeight,
    fontSize,
    fontFamily,
    letterSpacing = 0,
  } = layer;
  const text = applyTextTransform(originalText, textTransform) || '';
  const manualLines = text.split('\n');

  if (!width) {
    return manualLines;
  }

  const tracking = typeof letterSpacing === 'number' && Number.isFinite(letterSpacing) ? letterSpacing : 0;
  const fontSpec = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
  const canCache =
    !measureTextFn && (typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded');
  const cacheKey = canCache ? `${fontSpec}|${width}|${tracking}|${text}` : '';
  if (cacheKey) {
    const hit = textLinesCache.get(cacheKey);
    if (hit) {
      return hit.slice();
    }
  }

  let measure = measureTextFn;
  if (!measure) {
    const tempCtx = getSharedMeasureContext();

    if (tempCtx) {
      tempCtx.font = fontSpec;
      measure = (t: string) => tempCtx.measureText(t).width;
    } else {
      measure = (t: string) => t.length * (fontSize * 0.6); // Very rough fallback
    }
  }

  const measureWithTracking = (t: string): number => {
    const baseWidth = measure!(t);
    if (tracking === 0 || t.length <= 1) {
      return baseWidth;
    }
    return baseWidth + (t.length - 1) * tracking;
  };

  const allLines: string[] = [];
  const wrapText = (lineText: string, maxWidth: number): string[] => {
    const words = lineText.split(' ');
    const wrappedLines: string[] = [];
    let currentLine = '';

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      const testWidth = measureWithTracking(candidate);

      if (testWidth > maxWidth && currentLine !== '') {
        wrappedLines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = candidate;
      }
    }
    wrappedLines.push(currentLine);
    return wrappedLines;
  };

  manualLines.forEach((line) => {
    allLines.push(...wrapText(line, width));
  });

  if (cacheKey) {
    if (textLinesCache.size >= MAX_TEXT_LINES_CACHE) {
      const oldestKey = textLinesCache.keys().next().value;
      if (oldestKey !== undefined) {
        textLinesCache.delete(oldestKey);
      }
    }
    textLinesCache.set(cacheKey, allLines.slice());
  }

  return allLines;
};

/**
 * Render multiline text onto a 2D canvas context.
 * Handles word wrap, letter spacing, text alignment, and line height.
 */
export const renderMultilineText = (ctx: CanvasRenderingContext2D, layer: TextLayer) => {
  const {
    text: originalText,
    color,
    fontSize,
    fontFamily,
    fontWeight,
    fontStyle = 'normal',
    width,
    lineHeight = 1.2,
    textAlign = 'left',
    letterSpacing = 0,
    textTransform,
  } = layer;

  const text = applyTextTransform(originalText, textTransform);

  const font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;

  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  try {
    ctx.textRendering = 'optimizeLegibility';
  } catch (_e) {}

  // Apply text effects
  applyTextShadow(ctx, layer);

  const allLines = resolveTextLines(layer, (t) => ctx.measureText(t).width);

  // Safe line height computation
  const lineHeightStr = lineHeight || 1.2;
  let lineHeightPx = fontSize * 1.2; // default
  if (typeof lineHeightStr === 'number') {
    lineHeightPx = fontSize * lineHeightStr;
  } else if (typeof lineHeightStr === 'string' && !isNaN(parseFloat(lineHeightStr as string))) {
    // Check if it's px or relative
    if ((lineHeightStr as string).endsWith('px')) {
      lineHeightPx = parseFloat(lineHeightStr as string);
    } else {
      lineHeightPx = fontSize * parseFloat(lineHeightStr as string);
    }
  }

  const spaceBeforeOffset = (layer as any).spaceBefore || 0;

  allLines.forEach((line, lineIndex) => {
    const yOffset = lineIndex * lineHeightPx + spaceBeforeOffset;
    let startX = 0;

    // Calculate line width with letter spacing
    let lineWidth = 0;
    if (letterSpacing !== 0) {
      for (let i = 0; i < line.length; i++) {
        lineWidth += ctx.measureText(line[i]).width;
        if (i < line.length - 1) {
          lineWidth += letterSpacing;
        }
      }
    } else {
      lineWidth = ctx.measureText(line).width;
    }

    if (textAlign === 'center') {
      startX = (width - lineWidth) / 2;
    } else if (textAlign === 'right') {
      startX = width - lineWidth;
    } else {
      startX = 0; // default left
    }

    if (letterSpacing !== 0) {
      let currentX = startX;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        applyTextStroke(ctx, char, currentX, yOffset, layer);
        ctx.fillText(char, currentX, yOffset);
        currentX += ctx.measureText(char).width + letterSpacing;
      }
    } else {
      applyTextStroke(ctx, line, startX, yOffset, layer);
      ctx.fillText(line, startX, yOffset);
    }
  });

  resetShadow(ctx);
};

/**
 * Convert a text layer to SVG path outlines by rendering to canvas then tracing with ImageTracer.
 * Returns an SVG string containing the text as vector paths.
 */
export async function convertTextToOutlines(layer: TextLayer, options?: { scale?: number }): Promise<string> {
  const scale = options?.scale || 2;
  const {
    text: originalText,
    fontSize,
    fontFamily,
    fontWeight,
    fontStyle = 'normal',
    letterSpacing = 0,
    lineHeight = 1.2,
    textAlign = 'left',
    textTransform,
  } = layer;

  const text = applyTextTransform(originalText, textTransform);

  const font = `${fontStyle} ${fontWeight} ${fontSize * scale}px ${fontFamily}`;

  const tempCanvas = document.createElement('canvas');
  const tempCtx = tempCanvas.getContext('2d');
  if (!tempCtx) {
    throw new Error('Could not create canvas context');
  }

  tempCtx.font = font;
  const lines = text.split('\n');
  const lineHeightPx = fontSize * scale * lineHeight;

  let maxWidth = 0;
  for (const line of lines) {
    const metrics = tempCtx.measureText(line);
    if (metrics.width > maxWidth) {
      maxWidth = metrics.width;
    }
  }

  const padding = fontSize * scale;
  tempCanvas.width = Math.ceil(maxWidth + padding * 2);
  tempCanvas.height = Math.ceil(lines.length * lineHeightPx + padding * 2);

  tempCtx.font = font;
  tempCtx.fillStyle = '#000000';
  tempCtx.textBaseline = 'top';

  let charX = padding;
  if (textAlign === 'center') {
    charX = (tempCanvas.width - maxWidth) / 2;
  } else if (textAlign === 'right') {
    charX = tempCanvas.width - maxWidth - padding;
  }

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const y = padding + lineIdx * lineHeightPx;
    let currentX = charX;

    if (letterSpacing !== 0) {
      for (let i = 0; i < line.length; i++) {
        tempCtx.fillText(line[i], currentX, y);
        currentX += tempCtx.measureText(line[i]).width + letterSpacing * scale;
      }
    } else {
      tempCtx.fillText(line, charX, y);
    }
  }

  const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);

  const ImageTracerModule = await import('imagetracerjs');
  const ImageTracer = ImageTracerModule.default || ImageTracerModule;

  const svgString: string = await new Promise((resolve, reject) => {
    ImageTracer.imageToSVG(imageData, (svg: string) => resolve(svg), { scale: 1 / scale });
  });

  return svgString;
}
