/**
 * Native PDF Generation Service
 *
 * Renders artboard layers directly to pdf-lib using native vector primitives.
 * Text is selectable, shapes are vector, images are embedded at full resolution.
 * Falls back to raster embedding for individual layers with complex effects.
 */
import { PDFDocument, PDFPage, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import { Layer, ShapeLayer, TextLayer, ImageLayer, Artboard } from '../types';
import { getLayerClipPath } from '../utils/layerRendering';
import { downloadBlob, exportDesignToImage } from './exportService';
import { logSecurityEvent } from '../utils/securityLogger';
import { log } from '../utils/log';
import { resolveTextLines } from '../utils/textRendering';

// Conversion: 1px = 0.75pt (at 72 DPI)
const PX_TO_PT = 72 / 96;

function pxToPt(px: number): number {
  return px * PX_TO_PT;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

function parseColor(color: string): { r: number; g: number; b: number; a: number } {
  if (!color) {
    return { r: 0, g: 0, b: 0, a: 1 };
  }

  if (color.startsWith('#')) {
    const rgbVal = hexToRgb(color);
    if (color.length === 9) {
      const a = parseInt(color.substring(7, 9), 16) / 255;
      return { ...rgbVal, a };
    }
    return { ...rgbVal, a: 1 };
  }

  if (color.startsWith('rgba')) {
    const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (match) {
      return {
        r: parseInt(match[1], 10),
        g: parseInt(match[2], 10),
        b: parseInt(match[3], 10),
        a: match[4] ? parseFloat(match[4]) : 1,
      };
    }
  }

  if (color.startsWith('rgb')) {
    const match = color.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (match) {
      return {
        r: parseInt(match[1], 10),
        g: parseInt(match[2], 10),
        b: parseInt(match[3], 10),
        a: 1,
      };
    }
  }

  return { r: 0, g: 0, b: 0, a: 1 };
}

function toRgbColor(color: string) {
  const parsed = parseColor(color);
  return rgb(parsed.r / 255, parsed.g / 255, parsed.b / 255);
}

function buildRoundedRectPath(w: number, h: number, rawRadius: number): string {
  const r = Math.min(rawRadius, w / 2, h / 2);
  return `M ${r} 0 L ${w - r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h - r} Q ${w} ${h} ${w - r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`;
}

export interface NativePdfContext {
  pdfDoc: PDFDocument;
  page: PDFPage;
  pageW: number;
  pageH: number;
  opacity: number;
  getFont: (style: 'normal' | 'bold' | 'italic' | 'bolditalic') => Promise<PDFFont>;
}

function createPdfContext(pdfDoc: PDFDocument, page: PDFPage, pageW: number, pageH: number): NativePdfContext {
  const fontCache = new Map<string, PDFFont>();
  const styleToStandard: Record<'normal' | 'bold' | 'italic' | 'bolditalic', StandardFonts> = {
    normal: StandardFonts.Helvetica,
    bold: StandardFonts.HelveticaBold,
    italic: StandardFonts.HelveticaOblique,
    bolditalic: StandardFonts.HelveticaBoldOblique,
  };

  const getFont = async (style: 'normal' | 'bold' | 'italic' | 'bolditalic'): Promise<PDFFont> => {
    const cached = fontCache.get(style);
    if (cached) {
      return cached;
    }
    try {
      const embedded = await pdfDoc.embedFont(styleToStandard[style]);
      fontCache.set(style, embedded);
      return embedded;
    } catch {
      const fallbackCached = fontCache.get('normal');
      if (fallbackCached) {
        return fallbackCached;
      }
      const normalFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
      fontCache.set('normal', normalFont);
      return normalFont;
    }
  };

  return {
    pdfDoc,
    page,
    pageW,
    pageH,
    opacity: 1,
    getFont,
  };
}

/**
 * Checks if a layer has complex effects that require raster fallback.
 */
function hasComplexEffects(layer: Layer): boolean {
  if ((layer as any).blendMode && (layer as any).blendMode !== 'normal') {
    return true;
  }
  if ((layer as any).maskPath || (layer as any).maskDataURL) {
    return true;
  }
  if ((layer as any).filters) {
    const f = (layer as any).filters;
    if (f.blur > 0 || f.grayscale > 0 || f.sepia > 0 || f.hueRotate !== 0) {
      return true;
    }
  }
  if ((layer as any).shadow) {
    return true;
  }
  if (layer.type === 'text') {
    const tl = layer as TextLayer;
    if (tl.gradient?.enabled) {
      return true;
    }
    if (tl.curve && tl.curve !== 0) {
      return true;
    }
    if (tl.warpStyle && tl.warpStyle !== 'none') {
      return true;
    }
    if (tl.styleType && tl.styleType !== 'normal') {
      return true;
    }
    if (tl.textPath) {
      return true;
    }
    if (tl.neonGlow?.enabled) {
      return true;
    }
  }
  const type = layer.type as any;
  if (
    type === 'rectangle' ||
    type === 'circle' ||
    type === 'path' ||
    type === 'triangle' ||
    type === 'star' ||
    type === 'polygon'
  ) {
    const sl = layer as ShapeLayer;
    if (sl.gradient?.enabled) {
      return true;
    }
    if (sl.imageFill) {
      return true;
    }
    if (sl.backgroundImage) {
      return true;
    }
  }
  return false;
}

/**
 * Rasterize a single layer into PNG bytes using the existing canvas strategy.
 */
async function rasterizeLayerBytes(layer: Layer, width: number, height: number): Promise<Uint8Array> {
  const blob = await exportDesignToImage([layer as any], { width, height, format: 'png', background: false });
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Load an image and normalize it into PNG bytes for pdf-lib embedding.
 */
function loadImageBytes(src: string): Promise<{ bytes: Uint8Array; isJpeg: boolean }> {
  return new Promise((resolve, reject) => {
    if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg') || src.startsWith('data:image/png')) {
      const b64 = src.split(',')[1] || '';
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        arr[i] = bin.charCodeAt(i);
      }
      resolve({ bytes: arr, isJpeg: !src.startsWith('data:image/png') });
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not create canvas context'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Could not encode image to PNG'));
          return;
        }
        blob
          .arrayBuffer()
          .then((buf) => resolve({ bytes: new Uint8Array(buf), isJpeg: false }))
          .catch(reject);
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

/**
 * Draw a text layer natively using pdf-lib.
 */
async function drawTextLayer(ctx: NativePdfContext, layer: TextLayer): Promise<void> {
  const color = toRgbColor(layer.color);
  const fontSizePt = layer.fontSize * PX_TO_PT;

  let fontStyle: 'normal' | 'bold' | 'italic' | 'bolditalic' = 'normal';
  const weight = parseInt(layer.fontWeight, 10) || 400;
  const isItalic = layer.fontStyle === 'italic';
  if (weight >= 700 && isItalic) {
    fontStyle = 'bolditalic';
  } else if (weight >= 700) {
    fontStyle = 'bold';
  } else if (isItalic) {
    fontStyle = 'italic';
  }

  const font = await ctx.getFont(fontStyle);

  const lines = resolveTextLines(layer);
  const lineHeight = layer.fontSize * (layer.lineHeight || 1.2);
  const align: 'left' | 'center' | 'right' | 'justify' = layer.textAlign || 'left';
  const yStart = ctx.pageH - pxToPt(layer.y + layer.fontSize);
  const boxW = pxToPt(layer.width);
  const leftX = pxToPt(layer.x);

  lines.forEach((rawLine, i) => {
    let line = rawLine;
    if (layer.textTransform === 'uppercase') {
      line = line.toUpperCase();
    }
    if (layer.textTransform === 'lowercase') {
      line = line.toLowerCase();
    }

    const lineW = font.widthOfTextAtSize(line, fontSizePt);
    let drawX = leftX;
    if (align === 'center') {
      drawX = leftX + (boxW - lineW) / 2;
    } else if (align === 'right') {
      drawX = leftX + boxW - lineW;
    }

    const yPos = yStart - pxToPt(lineHeight * i);
    ctx.page.drawText(line, {
      x: drawX,
      y: yPos,
      size: fontSizePt,
      font,
      color,
      opacity: ctx.opacity,
      maxWidth: boxW > 0 ? boxW : undefined,
    });
  });
}

/**
 * Draw a shape layer natively using pdf-lib.
 */
function drawShapeLayer(ctx: NativePdfContext, layer: ShapeLayer): void {
  const fillColor = toRgbColor(layer.color);
  const x = pxToPt(layer.x);
  const yTop = pxToPt(layer.y);
  const w = pxToPt(layer.width);
  const h = pxToPt(layer.height);

  const stroke = (layer as any).stroke;
  const borderWidth = stroke && stroke.width > 0 ? pxToPt(stroke.width) : undefined;
  const borderColor = borderWidth ? toRgbColor(stroke.color || '#000000') : undefined;
  const shapeType = layer.type as string;

  if (shapeType === 'rectangle' || shapeType === 'shape') {
    const radius = layer.cornerRadius ? pxToPt(layer.cornerRadius) : 0;
    if (radius > 0 && w > 0 && h > 0) {
      ctx.page.drawSvgPath(buildRoundedRectPath(w, h, radius), {
        x,
        y: ctx.pageH - yTop,
        color: fillColor,
        opacity: ctx.opacity,
        borderColor,
        borderWidth,
      });
    } else {
      ctx.page.drawRectangle({
        x,
        y: ctx.pageH - yTop - h,
        width: w,
        height: h,
        color: fillColor,
        opacity: ctx.opacity,
        borderColor,
        borderWidth,
      });
    }
  } else if (shapeType === 'circle') {
    ctx.page.drawEllipse({
      x: x + w / 2,
      y: ctx.pageH - (yTop + h / 2),
      xScale: w / 2,
      yScale: h / 2,
      color: fillColor,
      opacity: ctx.opacity,
      borderColor,
      borderWidth,
    });
  } else if (shapeType === 'path' && layer.pathData) {
    drawSvgPathToPdf(ctx, layer.pathData, fillColor, stroke);
  } else {
    const clipPath = getLayerClipPath(layer);
    if (clipPath && clipPath.startsWith('polygon')) {
      drawPolygonToPdf(ctx, clipPath, layer, borderWidth, borderColor);
    } else {
      ctx.page.drawRectangle({
        x,
        y: ctx.pageH - yTop - h,
        width: w,
        height: h,
        color: fillColor,
        opacity: ctx.opacity,
        borderColor,
        borderWidth,
      });
    }
  }
}

function drawSvgPathToPdf(
  ctx: NativePdfContext,
  pathData: string,
  fillColor: ReturnType<typeof rgb>,
  stroke: any
): void {
  const strokeWidth = stroke && stroke.width > 0 ? pxToPt(stroke.width) : 0.75;
  const strokeColor = stroke && stroke.width > 0 ? toRgbColor(stroke.color || '#000000') : fillColor;

  const commands = pathData.match(/[MLHVCSQTAZ][^MLHVCSQTAZ]*/gi) || [];
  let currentX = 0;
  let currentY = 0;
  let startX = 0;
  let startY = 0;

  for (const cmd of commands) {
    const type = cmd[0].toUpperCase();
    const nums = cmd
      .slice(1)
      .trim()
      .split(/[\s,]+/)
      .map(parseFloat)
      .filter((n) => !isNaN(n));

    if (type === 'M' && nums.length >= 2) {
      currentX = pxToPt(nums[0]);
      currentY = ctx.pageH - pxToPt(nums[1]);
      startX = currentX;
      startY = currentY;
    } else if (type === 'L' && nums.length >= 2) {
      const lx = pxToPt(nums[0]);
      const ly = ctx.pageH - pxToPt(nums[1]);
      ctx.page.drawLine({
        start: { x: currentX, y: currentY },
        end: { x: lx, y: ly },
        thickness: strokeWidth,
        color: strokeColor,
        opacity: ctx.opacity,
      });
      currentX = lx;
      currentY = ly;
    } else if (type === 'H' && nums.length >= 1) {
      const hx = pxToPt(nums[0]);
      ctx.page.drawLine({
        start: { x: currentX, y: currentY },
        end: { x: hx, y: currentY },
        thickness: strokeWidth,
        color: strokeColor,
        opacity: ctx.opacity,
      });
      currentX = hx;
    } else if (type === 'V' && nums.length >= 1) {
      const vy = ctx.pageH - pxToPt(nums[0]);
      ctx.page.drawLine({
        start: { x: currentX, y: currentY },
        end: { x: currentX, y: vy },
        thickness: strokeWidth,
        color: strokeColor,
        opacity: ctx.opacity,
      });
      currentY = vy;
    } else if (type === 'Z') {
      ctx.page.drawLine({
        start: { x: currentX, y: currentY },
        end: { x: startX, y: startY },
        thickness: strokeWidth,
        color: strokeColor,
        opacity: ctx.opacity,
      });
      currentX = startX;
      currentY = startY;
    }
  }
}

function drawPolygonToPdf(
  ctx: NativePdfContext,
  clipPath: string,
  layer: ShapeLayer,
  borderWidth?: number,
  borderColor?: ReturnType<typeof rgb>
): void {
  const match = clipPath.match(/polygon\((.*)\)/);
  if (!match) {
    return;
  }

  const fillColor = toRgbColor(layer.color);
  const points = match[1].split(',').map((p) => {
    const [xPerc, yPerc] = p.trim().split(/\s+/).map(parseFloat);
    return {
      x: pxToPt(layer.x + (xPerc / 100) * layer.width),
      y: pxToPt(layer.y + (yPerc / 100) * layer.height),
    };
  });

  if (points.length < 3) {
    return;
  }
  const svgPoints = points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ') + ' Z';
  ctx.page.drawSvgPath(svgPoints, {
    x: 0,
    y: ctx.pageH,
    color: fillColor,
    opacity: ctx.opacity,
    borderColor,
    borderWidth,
  });
}

async function drawImageLayer(ctx: NativePdfContext, layer: ImageLayer): Promise<void> {
  if (!layer.src) {
    return;
  }

  try {
    const { bytes, isJpeg } = await loadImageBytes(layer.src);
    const embedded = isJpeg ? await ctx.pdfDoc.embedJpg(bytes) : await ctx.pdfDoc.embedPng(bytes);

    const x = pxToPt(layer.x);
    const w = pxToPt(layer.width);
    const h = pxToPt(layer.height);
    const yBottom = ctx.pageH - pxToPt(layer.y) - h;

    ctx.page.drawImage(embedded, {
      x,
      y: yBottom,
      width: w,
      height: h,
      opacity: ctx.opacity,
    });
  } catch (err) {
    log.warn('[NativePDF] Failed to embed image layer', { layerId: layer.id, error: err });
  }
}

async function drawTableLayer(ctx: NativePdfContext, layer: any): Promise<void> {
  const x = pxToPt(layer.x);
  const yTop = pxToPt(layer.y);
  const w = pxToPt(layer.width);
  const h = pxToPt(layer.height);

  const cols: string[] = layer.columns || [];
  const rows: string[][] = layer.rows || [];
  const totalRows = rows.length + 1;
  const colWidth = cols.length > 0 ? w / cols.length : w;
  const rowHeight = totalRows > 0 ? h / totalRows : 20;

  const fontSize = (layer.fontSize || 10) * PX_TO_PT;
  const font = await ctx.getFont('normal');

  const headerColor = toRgbColor(layer.headerColor || '#333333');
  const headerBottomY = ctx.pageH - yTop - rowHeight;
  ctx.page.drawRectangle({
    x,
    y: headerBottomY,
    width: w,
    height: rowHeight,
    color: headerColor,
    opacity: ctx.opacity,
  });

  const headerTextColor = toRgbColor(layer.textColor || '#ffffff');
  cols.forEach((col, i) => {
    ctx.page.drawText(col, {
      x: x + colWidth * i + 4,
      y: headerBottomY + rowHeight * 0.35,
      size: fontSize,
      font,
      color: headerTextColor,
      maxWidth: Math.max(4, colWidth - 8),
    });
  });

  const cellColor = toRgbColor(layer.cellColor || '#ffffff');
  const rowTextColor = toRgbColor(layer.textColor || '#000000');
  const borderColor = toRgbColor(layer.borderColor || '#e0e0e0');

  rows.forEach((row, rowIdx) => {
    const ryBottom = ctx.pageH - yTop - rowHeight * (rowIdx + 2);
    ctx.page.drawRectangle({
      x,
      y: ryBottom,
      width: w,
      height: rowHeight,
      color: cellColor,
      borderColor,
      borderWidth: 0.5,
      opacity: ctx.opacity,
    });

    row.forEach((cell, colIdx) => {
      ctx.page.drawText(cell || '', {
        x: x + colWidth * colIdx + 4,
        y: ryBottom + rowHeight * 0.35,
        size: fontSize,
        font,
        color: rowTextColor,
        maxWidth: Math.max(4, colWidth - 8),
      });
    });
  });
}

function drawCropMarks(page: PDFPage, pageW: number, pageH: number, bleed: number): void {
  const markLen = pxToPt(20);
  const bleedPt = pxToPt(bleed);
  const markColor = rgb(0, 0, 0);
  const topY = pageH - bleedPt;
  const bottomY = bleedPt;

  // Top-left
  page.drawLine({
    start: { x: bleedPt - markLen, y: topY },
    end: { x: bleedPt - 2, y: topY },
    thickness: 0.25,
    color: markColor,
  });
  page.drawLine({
    start: { x: bleedPt, y: topY + markLen },
    end: { x: bleedPt, y: topY + 2 },
    thickness: 0.25,
    color: markColor,
  });
  // Top-right
  page.drawLine({
    start: { x: pageW - bleedPt + 2, y: topY },
    end: { x: pageW - bleedPt + markLen, y: topY },
    thickness: 0.25,
    color: markColor,
  });
  page.drawLine({
    start: { x: pageW - bleedPt, y: topY + markLen },
    end: { x: pageW - bleedPt, y: topY + 2 },
    thickness: 0.25,
    color: markColor,
  });
  // Bottom-left
  page.drawLine({
    start: { x: bleedPt - markLen, y: bottomY },
    end: { x: bleedPt - 2, y: bottomY },
    thickness: 0.25,
    color: markColor,
  });
  page.drawLine({
    start: { x: bleedPt, y: bottomY - 2 },
    end: { x: bleedPt, y: bottomY - markLen },
    thickness: 0.25,
    color: markColor,
  });
  // Bottom-right
  page.drawLine({
    start: { x: pageW - bleedPt + 2, y: bottomY },
    end: { x: pageW - bleedPt + markLen, y: bottomY },
    thickness: 0.25,
    color: markColor,
  });
  page.drawLine({
    start: { x: pageW - bleedPt, y: bottomY - 2 },
    end: { x: pageW - bleedPt, y: bottomY - markLen },
    thickness: 0.25,
    color: markColor,
  });
}

export interface NativePdfOptions {
  bleed?: number;
  cropMarks?: boolean;
  fileName?: string;
  /** Enable Pro-tier auto-upscale of low-DPI images before embedding */
  isPro?: boolean;
}

export interface NativePdfLayerRenderStrategy {
  render(ctx: NativePdfContext, layer: Layer, isPro: boolean): void | Promise<void>;
}

export const nativePdfLayerRenderStrategies = new Map<string, NativePdfLayerRenderStrategy>();

nativePdfLayerRenderStrategies.set('text', {
  render: (ctx, layer) => drawTextLayer(ctx, layer as TextLayer),
});

nativePdfLayerRenderStrategies.set('image', {
  render: async (ctx, layer) => await drawImageLayer(ctx, layer as ImageLayer),
});

nativePdfLayerRenderStrategies.set('table', {
  render: (ctx, layer) => drawTableLayer(ctx, layer as any),
});

async function drawLayerToPdf(ctx: NativePdfContext, layer: Layer, isPro = false): Promise<void> {
  if (hasComplexEffects(layer)) {
    try {
      const rasterWidth = Math.ceil(layer.width * 2);
      const rasterHeight = Math.ceil((layer as any).height * 2 || layer.width * 2);
      const zeroPosLayer = { ...layer, x: 0, y: 0 } as any;
      const bytes = await rasterizeLayerBytes(zeroPosLayer, rasterWidth, rasterHeight);
      const pngImage = await ctx.pdfDoc.embedPng(bytes);

      const drawW = pxToPt(layer.width);
      const drawH = pxToPt((layer as any).height || layer.width);
      ctx.page.drawImage(pngImage, {
        x: pxToPt(layer.x),
        y: ctx.pageH - pxToPt(layer.y) - drawH,
        width: drawW,
        height: drawH,
        opacity: ctx.opacity,
      });
    } catch (err) {
      log.warn('[NativePDF] Raster fallback failed for layer', { layerId: layer.id, error: err });
    }
    return;
  }

  const strategy = nativePdfLayerRenderStrategies.get(layer.type as string);
  if (strategy) {
    await strategy.render(ctx, layer, isPro);
  } else {
    drawShapeLayer(ctx, layer as ShapeLayer);
  }
}

async function renderArtboardOnPage(
  pdfDoc: PDFDocument,
  artboard: Artboard,
  backgroundColor: string,
  options: NativePdfOptions
): Promise<void> {
  const { bleed = 0, cropMarks = false } = options;
  const pageW = pxToPt(artboard.width + bleed * 2);
  const pageH = pxToPt(artboard.height + bleed * 2);
  const page = pdfDoc.addPage([pageW, pageH]);
  const ctx = createPdfContext(pdfDoc, page, pageW, pageH);

  const bg = artboard.backgroundColor || backgroundColor;
  if (bg && bg !== 'transparent') {
    page.drawRectangle({
      x: 0,
      y: 0,
      width: pageW,
      height: pageH,
      color: toRgbColor(bg),
    });
  }

  const visibleLayers = (artboard.layers || []).filter((l: any) => l.visible !== false);
  for (const layer of visibleLayers) {
    if (layer.type === 'adjustment' || layer.type === 'group') {
      continue;
    }
    ctx.opacity = layer.opacity !== undefined ? layer.opacity : 1;
    const offsetLayer = bleed > 0 ? ({ ...layer, x: layer.x + bleed, y: layer.y + bleed } as any) : layer;
    await drawLayerToPdf(ctx, offsetLayer, options.isPro ?? false);
  }

  if (cropMarks && bleed > 0) {
    drawCropMarks(page, pageW, pageH, bleed);
  }
}

/**
 * Export a single artboard to a native vector PDF.
 */
export async function exportArtboardToNativePdf(
  artboard: Artboard,
  backgroundColor: string,
  options: NativePdfOptions = {}
): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  await renderArtboardOnPage(pdfDoc, artboard, backgroundColor, options);
  const pdfBytes = await pdfDoc.save();
  return new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
}

/**
 * Export multiple artboards as a multi-page native PDF.
 */
export async function exportToNativePdf(
  artboards: Artboard[],
  backgroundColor: string,
  fileName: string,
  options: NativePdfOptions = {}
): Promise<void> {
  if (artboards.length === 0) {
    throw new Error('No artboards to export');
  }

  const pdfDoc = await PDFDocument.create();
  for (const artboard of artboards) {
    await renderArtboardOnPage(pdfDoc, artboard, backgroundColor, options);
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
  downloadBlob(blob, fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
  logSecurityEvent('DATA_EXPORT', 'current_user', {
    fileName,
    format: 'native_pdf',
    pages: artboards.length,
  });
}
