/**
 * Unified Vector & Print PDF Engine
 *
 * Shared worker-safe pdf-lib + @pdf-lib/fontkit rendering core used by:
 * - services/nativePdfService.ts (main-thread vector PDF + complex-effect raster fallback)
 * - workers/pdf.worker.ts (dedicated print PDF worker)
 * - workers/export.worker.ts (background RENDER_PDF jobs)
 *
 * Supports:
 * - Custom TTF/OTF/WOFF font embedding via @pdf-lib/fontkit with StandardFonts fallback
 * - Full ShapeRegistry polygon/symbol shapes and custom SVG paths
 * - Center-pivot layer rotation via native PDF CTM operators
 * - Visibility, masking, and group hierarchy filtering with inherited group opacity
 * - sRGB and CMYK (FOGRA39, SWOP, GRACoL, CMYK) vector colors, CMYK registration crop marks,
 *   K-only slug text, and PDF/X-1a TrimBox/BleedBox/OutputIntents metadata
 */
import fontkit from '@pdf-lib/fontkit';
import {
  PDFDocument,
  PDFName,
  PDFPage,
  PDFString,
  PDFFont,
  StandardFonts,
  cmyk,
  rgb,
  pushGraphicsState,
  popGraphicsState,
  translate,
  rotateDegrees,
  type Color,
} from 'pdf-lib';
import { getShapeDefinition, isRegistryPolygonShape, parseShapePolygonPoints } from '../../utils/layers/shapeRegistry';
import { resolveTextLines } from '../../utils/textRendering';
import { log } from '../../utils/log';

export const DEFAULT_PX_TO_PT = 72 / 96;

export type PdfColorProfile = 'sRGB' | 'srgb' | 'CMYK' | 'cmyk' | 'FOGRA39' | 'SWOP' | 'GRACoL' | string;

export interface VectorPdfArtboard {
  id?: string;
  name?: string;
  width: number;
  height: number;
  backgroundColor?: string;
  layers: any[];
}

export interface VectorPdfOptions {
  bleed?: number;
  cropMarks?: boolean;
  fileName?: string;
  colorProfile?: PdfColorProfile;
  quality?: 'print' | 'digital' | string;
  /** Scale factor from layer coordinate units to PDF points. Defaults to 72/96 (0.75). */
  unitScale?: number;
  /** Optional map of fontFamily (or `${fontFamily}:${style}`) -> TTF/OTF/WOFF font bytes. */
  customFontBytes?: Record<string, Uint8Array | ArrayBuffer>;
  /** Optional async resolver for custom font binaries (e.g. local /fonts/*.ttf). */
  fontFetcher?: (
    fontFamily: string,
    style: 'normal' | 'bold' | 'italic' | 'bolditalic'
  ) => Promise<Uint8Array | ArrayBuffer | null>;
  /** When true, attempts to fetch local Kreathief brand TTFs from /fonts/<family>.ttf if available. */
  resolveLocalFonts?: boolean;
  /** Optional image byte loader override (defaults to fetch/data-URI decoding). */
  loadImageBytes?: (src: string) => Promise<{ bytes: Uint8Array; isJpeg: boolean }>;
  /** Optional per-layer override (e.g. main-thread raster fallback or custom strategy). Return true if handled. */
  renderLayerOverride?: (ctx: VectorPdfPageContext, layer: any) => Promise<boolean> | boolean;
  /** Optional slug text rendered in K-only registration ink when cropMarks & bleed are enabled. */
  slugText?: string;
}

export interface VectorPdfPageContext {
  pdfDoc: PDFDocument;
  page: PDFPage;
  pageW: number;
  pageH: number;
  unitScale: number;
  isCmyk: boolean;
  opacity: number;
  getFont: (style: 'normal' | 'bold' | 'italic' | 'bolditalic', fontFamily?: string) => Promise<PDFFont>;
  toColor: (colorStr: string) => Color;
}

export function isCmykColorProfile(colorProfile?: string): boolean {
  if (!colorProfile) {
    return false;
  }
  const normalized = colorProfile.trim().toLowerCase();
  return normalized === 'cmyk' || normalized === 'fogra39' || normalized === 'swop' || normalized === 'gracol';
}

export function normalizeCanonicalCmykProfile(colorProfile?: string): 'FOGRA39' | 'SWOP' | 'GRACoL' | 'CMYK' | 'sRGB' {
  if (!colorProfile) {
    return 'sRGB';
  }
  const normalized = colorProfile.trim().toLowerCase();
  if (normalized === 'fogra39') {
    return 'FOGRA39';
  }
  if (normalized === 'swop') {
    return 'SWOP';
  }
  if (normalized === 'gracol') {
    return 'GRACoL';
  }
  if (normalized === 'cmyk') {
    return 'CMYK';
  }
  return 'sRGB';
}

export function parseCssColorRgba(color: string): { r: number; g: number; b: number; a: number } {
  if (!color || typeof color !== 'string') {
    return { r: 0, g: 0, b: 0, a: 1 };
  }
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const clean = trimmed.slice(1);
    if (clean.length === 3) {
      return {
        r: parseInt(clean[0] + clean[0], 16) || 0,
        g: parseInt(clean[1] + clean[1], 16) || 0,
        b: parseInt(clean[2] + clean[2], 16) || 0,
        a: 1,
      };
    }
    if (clean.length >= 6) {
      const a = clean.length === 8 ? (parseInt(clean.substring(6, 8), 16) || 255) / 255 : 1;
      return {
        r: parseInt(clean.substring(0, 2), 16) || 0,
        g: parseInt(clean.substring(2, 4), 16) || 0,
        b: parseInt(clean.substring(4, 6), 16) || 0,
        a,
      };
    }
  }

  const rgbaMatch = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (rgbaMatch) {
    return {
      r: parseInt(rgbaMatch[1], 10) || 0,
      g: parseInt(rgbaMatch[2], 10) || 0,
      b: parseInt(rgbaMatch[3], 10) || 0,
      a: rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1,
    };
  }

  return { r: 0, g: 0, b: 0, a: 1 };
}

export function rgbToCmykNormalized(r: number, g: number, b: number): [number, number, number, number] {
  const rn = Math.max(0, Math.min(1, r / 255));
  const gn = Math.max(0, Math.min(1, g / 255));
  const bn = Math.max(0, Math.min(1, b / 255));
  const c = 1 - rn;
  const m = 1 - gn;
  const y = 1 - bn;
  const k = Math.min(c, m, y);
  if (k >= 1) {
    return [0, 0, 0, 1];
  }
  return [(c - k) / (1 - k), (m - k) / (1 - k), (y - k) / (1 - k), k];
}

export function toPdfColor(colorStr: string, isCmyk: boolean): Color {
  const parsed = parseCssColorRgba(colorStr);
  if (isCmyk) {
    const [c, m, y, k] = rgbToCmykNormalized(parsed.r, parsed.g, parsed.b);
    return cmyk(c, m, y, k);
  }
  return rgb(parsed.r / 255, parsed.g / 255, parsed.b / 255);
}

export function buildRoundedRectSvgPath(w: number, h: number, rawRadius: number): string {
  const r = Math.min(Math.max(0, rawRadius), w / 2, h / 2);
  return `M ${r} 0 L ${w - r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h - r} Q ${w} ${h} ${w - r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`;
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function defaultLoadImageBytes(imgSrc: string): Promise<{ bytes: Uint8Array; isJpeg: boolean }> {
  if (imgSrc.startsWith('data:image/')) {
    const isJpeg = imgSrc.startsWith('data:image/jpeg') || imgSrc.startsWith('data:image/jpg');
    const commaIdx = imgSrc.indexOf(',');
    const b64 = commaIdx >= 0 ? imgSrc.slice(commaIdx + 1) : '';
    return { bytes: decodeBase64ToBytes(b64), isJpeg };
  }
  const isJpeg = imgSrc.includes('image/jpeg') || imgSrc.includes('image/jpg') || /\.jpe?g(\?|$)/i.test(imgSrc);
  const res = await fetch(imgSrc);
  if (!res.ok) {
    throw new Error(`Failed to fetch image (${res.status})`);
  }
  const buffer = await res.arrayBuffer();
  return { bytes: new Uint8Array(buffer), isJpeg };
}

interface HierarchyMeta {
  layerMap: Map<string, any>;
  referencedMaskIds: Set<string>;
  parentGroupByChildId: Map<string, string>;
}

function buildLayerHierarchy(layers: any[]): HierarchyMeta {
  const layerMap = new Map<string, any>();
  const referencedMaskIds = new Set<string>();
  const parentGroupByChildId = new Map<string, string>();

  for (const l of layers) {
    if (!l?.id) {
      continue;
    }
    layerMap.set(l.id, l);
    if (l.maskLayerId) {
      referencedMaskIds.add(l.maskLayerId);
    }
  }

  for (const l of layers) {
    if (!l?.id) {
      continue;
    }
    if ((l.type === 'group' || l.isGroup) && Array.isArray(l.children)) {
      for (const cid of l.children) {
        if (!parentGroupByChildId.has(cid)) {
          parentGroupByChildId.set(cid, l.id);
        }
      }
    }
    if (l.groupId && layerMap.has(l.groupId)) {
      parentGroupByChildId.set(l.id, l.groupId);
    }
  }

  return { layerMap, referencedMaskIds, parentGroupByChildId };
}

function isHiddenOrMasking(layer: any, meta: HierarchyMeta): boolean {
  if (!layer) {
    return true;
  }
  if (layer.visible === false || layer.isMasking || meta.referencedMaskIds.has(layer.id)) {
    return true;
  }
  const visited = new Set<string>([layer.id]);
  let parentId = layer.groupId || meta.parentGroupByChildId.get(layer.id);
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = meta.layerMap.get(parentId);
    if (!parent) {
      break;
    }
    if (parent.visible === false) {
      return true;
    }
    parentId = parent.groupId || meta.parentGroupByChildId.get(parent.id);
  }
  return false;
}

function resolveInheritedOpacity(layer: any, meta: HierarchyMeta): number {
  let opacity = typeof layer.opacity === 'number' && Number.isFinite(layer.opacity) ? layer.opacity : 1;
  const visited = new Set<string>([layer.id]);
  let parentId = layer.groupId || meta.parentGroupByChildId.get(layer.id);
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = meta.layerMap.get(parentId);
    if (!parent) {
      break;
    }
    const parentOp = typeof parent.opacity === 'number' && Number.isFinite(parent.opacity) ? parent.opacity : 1;
    opacity *= parentOp;
    parentId = parent.groupId || meta.parentGroupByChildId.get(parent.id);
  }
  return Math.max(0, Math.min(1, opacity));
}

function withCenterRotation(
  page: PDFPage,
  cx: number,
  cy: number,
  rotationDeg: number | undefined,
  draw: () => void
): void {
  const rot = typeof rotationDeg === 'number' && Number.isFinite(rotationDeg) ? rotationDeg % 360 : 0;
  if (rot === 0) {
    draw();
    return;
  }
  page.pushOperators(pushGraphicsState(), translate(cx, cy), rotateDegrees(-rot), translate(-cx, -cy));
  try {
    draw();
  } finally {
    page.pushOperators(popGraphicsState());
  }
}

function attachPdfXMetadata(
  pdfDoc: PDFDocument,
  page: PDFPage,
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
  bleedPt: number,
  canonicalProfile: 'FOGRA39' | 'SWOP' | 'GRACoL' | 'CMYK'
): void {
  const bleedX = Math.max(0, trimX - bleedPt);
  const bleedY = Math.max(0, trimY - bleedPt);
  const bleedW = trimW + bleedPt * 2;
  const bleedH = trimH + bleedPt * 2;
  const { width: mediaW, height: mediaH } = page.getSize();

  page.setCropBox(0, 0, mediaW, mediaH);
  page.setTrimBox(trimX, trimY, trimW, trimH);
  page.setBleedBox(bleedX, bleedY, bleedW, bleedH);

  // Set PDF/X-1a Info dictionary entries
  const infoRef = pdfDoc.context.trailerInfo.Info;
  if (infoRef) {
    const infoDict = pdfDoc.context.lookup(infoRef);
    if (infoDict && typeof (infoDict as any).set === 'function') {
      (infoDict as any).set(PDFName.of('Trapped'), PDFName.of('False'));
      (infoDict as any).set(PDFName.of('GTS_PDFXVersion'), PDFString.of('PDF/X-1a:2001'));
      (infoDict as any).set(PDFName.of('GTS_PDFXConformance'), PDFString.of('PDF/X-1a:2001'));
    }
  }

  // OutputIntents catalog dictionary
  const profileConditionMap: Record<'FOGRA39' | 'SWOP' | 'GRACoL' | 'CMYK', { id: string; info: string }> = {
    FOGRA39: { id: 'FOGRA39L', info: 'Coated FOGRA39 (ISO 12647-2:2004)' },
    SWOP: { id: 'CGATS TR 001', info: 'US Web Coated (SWOP) v2' },
    GRACoL: { id: 'CGATS TR 006', info: 'GRACoL 2006 Coated1 (ISO 12647-2)' },
    CMYK: { id: 'FOGRA39L', info: 'DeviceCMYK Coated Press Output' },
  };
  const cond = profileConditionMap[canonicalProfile];
  const outputIntent = pdfDoc.context.obj({
    Type: PDFName.of('OutputIntent'),
    S: PDFName.of('GTS_PDFX'),
    OutputConditionIdentifier: PDFString.of(cond.id),
    RegistryName: PDFString.of('http://www.color.org'),
    Info: PDFString.of(cond.info),
  });
  pdfDoc.catalog.set(PDFName.of('OutputIntents'), pdfDoc.context.obj([outputIntent]));
}

function drawPrintCropMarks(
  page: PDFPage,
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
  isCmyk: boolean,
  slugFont?: PDFFont,
  slugText?: string
): void {
  const markLen = 14;
  const gap = 3;
  // CMYK registration color hits all 4 plates (100% C, M, Y, K); RGB uses pure black
  const markColor = isCmyk ? cmyk(1, 1, 1, 1) : rgb(0, 0, 0);
  const left = trimX;
  const right = trimX + trimW;
  const bottom = trimY;
  const top = trimY + trimH;
  const thickness = 0.35;

  // Top-left
  page.drawLine({
    start: { x: left - markLen - gap, y: top },
    end: { x: left - gap, y: top },
    thickness,
    color: markColor,
  });
  page.drawLine({
    start: { x: left, y: top + gap },
    end: { x: left, y: top + gap + markLen },
    thickness,
    color: markColor,
  });
  // Top-right
  page.drawLine({
    start: { x: right + gap, y: top },
    end: { x: right + gap + markLen, y: top },
    thickness,
    color: markColor,
  });
  page.drawLine({
    start: { x: right, y: top + gap },
    end: { x: right, y: top + gap + markLen },
    thickness,
    color: markColor,
  });
  // Bottom-left
  page.drawLine({
    start: { x: left - markLen - gap, y: bottom },
    end: { x: left - gap, y: bottom },
    thickness,
    color: markColor,
  });
  page.drawLine({
    start: { x: left, y: bottom - gap - markLen },
    end: { x: left, y: bottom - gap },
    thickness,
    color: markColor,
  });
  // Bottom-right
  page.drawLine({
    start: { x: right + gap, y: bottom },
    end: { x: right + gap + markLen, y: bottom },
    thickness,
    color: markColor,
  });
  page.drawLine({
    start: { x: right, y: bottom - gap - markLen },
    end: { x: right, y: bottom - gap },
    thickness,
    color: markColor,
  });

  if (slugFont && slugText) {
    const slugColor = isCmyk ? cmyk(0, 0, 0, 0.85) : rgb(0.15, 0.15, 0.15);
    page.drawText(slugText, {
      x: left,
      y: Math.max(4, bottom - gap - 10),
      size: 6,
      font: slugFont,
      color: slugColor,
    });
  }
}

function createFontResolver(pdfDoc: PDFDocument, options: VectorPdfOptions) {
  const fontCache = new Map<string, PDFFont>();
  let fontkitRegistered = false;

  const ensureFontkit = () => {
    if (!fontkitRegistered) {
      pdfDoc.registerFontkit(fontkit as any);
      fontkitRegistered = true;
    }
  };

  const styleToStandard: Record<'normal' | 'bold' | 'italic' | 'bolditalic', StandardFonts> = {
    normal: StandardFonts.Helvetica,
    bold: StandardFonts.HelveticaBold,
    italic: StandardFonts.HelveticaOblique,
    bolditalic: StandardFonts.HelveticaBoldOblique,
  };

  const lookupCustomFontBytes = async (
    family: string,
    style: 'normal' | 'bold' | 'italic' | 'bolditalic'
  ): Promise<Uint8Array | null> => {
    const cleanFamily = family.replace(/['"]/g, '').trim();
    if (!cleanFamily) {
      return null;
    }

    const map = options.customFontBytes;
    if (map) {
      const direct = map[`${cleanFamily}:${style}`] || map[cleanFamily] || map[cleanFamily.toLowerCase()];
      if (direct) {
        return direct instanceof Uint8Array ? direct : new Uint8Array(direct);
      }
    }

    if (options.fontFetcher) {
      try {
        const fetched = await options.fontFetcher(cleanFamily, style);
        if (fetched) {
          return fetched instanceof Uint8Array ? fetched : new Uint8Array(fetched);
        }
      } catch {
        // Fall through to local/standard fonts
      }
    }

    if (options.resolveLocalFonts && /^Kreathief\d+$/i.test(cleanFamily) && typeof fetch === 'function') {
      try {
        const res = await fetch(`/fonts/${cleanFamily}.ttf`);
        if (res.ok) {
          return new Uint8Array(await res.arrayBuffer());
        }
      } catch {
        // Fall through to StandardFonts
      }
    }

    return null;
  };

  return async (style: 'normal' | 'bold' | 'italic' | 'bolditalic', fontFamily?: string): Promise<PDFFont> => {
    const cleanFamily = (fontFamily || '').replace(/['"]/g, '').trim();
    const customCacheKey = cleanFamily ? `custom:${cleanFamily}:${style}` : '';

    if (customCacheKey && fontCache.has(customCacheKey)) {
      return fontCache.get(customCacheKey)!;
    }

    if (cleanFamily) {
      const customBytes = await lookupCustomFontBytes(cleanFamily, style);
      if (customBytes && customBytes.byteLength > 0) {
        try {
          ensureFontkit();
          const embeddedCustom = await pdfDoc.embedFont(customBytes);
          fontCache.set(customCacheKey, embeddedCustom);
          return embeddedCustom;
        } catch (err) {
          log.warn('[VectorPdfEngine] Failed to embed custom font, falling back to StandardFonts', {
            fontFamily: cleanFamily,
            error: err,
          });
        }
      }
    }

    const stdKey = `std:${style}`;
    const cachedStd = fontCache.get(stdKey);
    if (cachedStd) {
      return cachedStd;
    }

    try {
      const embedded = await pdfDoc.embedFont(styleToStandard[style]);
      fontCache.set(stdKey, embedded);
      return embedded;
    } catch {
      const fallbackCached = fontCache.get('std:normal');
      if (fallbackCached) {
        return fallbackCached;
      }
      const normalFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
      fontCache.set('std:normal', normalFont);
      return normalFont;
    }
  };
}

function drawVectorShape(ctx: VectorPdfPageContext, layer: any): void {
  const s = ctx.unitScale;
  const x = (layer.x || 0) * s;
  const yTop = (layer.y || 0) * s;
  const w = Math.max(0, (layer.width || 0) * s);
  const h = Math.max(0, (layer.height || 0) * s);
  if (w === 0 && h === 0 && !layer.pathData) {
    return;
  }

  const fillHex =
    typeof layer.fill === 'string' ? layer.fill : layer.color || layer.fill?.stops?.[0]?.color || '#000000';
  const fillColor = ctx.toColor(fillHex);

  const rawStrokeWidth = layer.strokeWidth || layer.stroke?.width || 0;
  const borderWidth = rawStrokeWidth > 0 ? rawStrokeWidth * s : undefined;
  const strokeColorHex =
    layer.strokeColor || (typeof layer.stroke === 'string' ? layer.stroke : layer.stroke?.color) || '#000000';
  const borderColor = borderWidth ? ctx.toColor(strokeColorHex) : undefined;

  const rawType = String(layer.type || 'rectangle').toLowerCase();
  const shapeType = String(layer.shapeType || rawType).toLowerCase();

  const cx = x + w / 2;
  const cy = ctx.pageH - (yTop + h / 2);

  withCenterRotation(ctx.page, cx, cy, layer.rotation, () => {
    const isCircle = rawType === 'circle' || rawType === 'ellipse' || shapeType === 'circle' || shapeType === 'ellipse';
    if (isCircle) {
      ctx.page.drawEllipse({
        x: cx,
        y: cy,
        xScale: w / 2,
        yScale: h / 2,
        color: fillColor,
        opacity: ctx.opacity,
        borderColor,
        borderWidth,
      });
      return;
    }

    if (layer.pathData && typeof layer.pathData === 'string') {
      const vbStr = String(layer.viewBox || '');
      const vbParts = vbStr.split(/\s+/).map(Number);
      const scalePath = vbParts.length === 4 && vbParts[2] > 0 ? w / vbParts[2] : s;
      ctx.page.drawSvgPath(layer.pathData, {
        x,
        y: ctx.pageH - yTop,
        scale: scalePath,
        color: fillColor,
        opacity: ctx.opacity,
        borderColor,
        borderWidth,
      });
      return;
    }

    const polygonType = isRegistryPolygonShape(shapeType)
      ? shapeType
      : isRegistryPolygonShape(rawType)
        ? rawType
        : null;
    if (polygonType) {
      const clipPath = getShapeDefinition(polygonType);
      const pts = clipPath ? parseShapePolygonPoints(clipPath, w, h, false) : [];
      if (pts.length >= 3) {
        const pathD =
          pts.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(3)} ${pt.y.toFixed(3)}`).join(' ') + ' Z';
        ctx.page.drawSvgPath(pathD, {
          x,
          y: ctx.pageH - yTop,
          color: fillColor,
          opacity: ctx.opacity,
          borderColor,
          borderWidth,
        });
        return;
      }
    }

    const rawRadius = layer.cornerRadiusPerCorner
      ? Math.max(layer.cornerRadiusPerCorner.tl || 0, layer.cornerRadiusPerCorner.tr || 0)
      : typeof layer.cornerRadius === 'number'
        ? layer.cornerRadius
        : 0;
    const radiusPt = rawRadius * s;
    if (radiusPt > 0 && w > 0 && h > 0) {
      ctx.page.drawSvgPath(buildRoundedRectSvgPath(w, h, radiusPt), {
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
  });
}

async function drawVectorText(ctx: VectorPdfPageContext, layer: any): Promise<void> {
  const s = ctx.unitScale;
  const textFill = typeof layer.fill === 'string' ? layer.fill : layer.color || '#000000';
  const color = ctx.toColor(textFill);
  const rawFontSize = layer.fontSize || 16;
  const fontSizePt = rawFontSize * s;

  let fontStyle: 'normal' | 'bold' | 'italic' | 'bolditalic' = 'normal';
  const weight = parseInt(String(layer.fontWeight || '400'), 10) || 400;
  const isItalic = layer.fontStyle === 'italic';
  if (weight >= 600 && isItalic) {
    fontStyle = 'bolditalic';
  } else if (weight >= 600) {
    fontStyle = 'bold';
  } else if (isItalic) {
    fontStyle = 'italic';
  }

  const font = await ctx.getFont(fontStyle, layer.fontFamily);
  const lines = resolveTextLines(layer, (t) => font.widthOfTextAtSize(t, fontSizePt) / s);
  const lineHeightPx = rawFontSize * (layer.lineHeight || 1.2);
  const align: 'left' | 'center' | 'right' | 'justify' = layer.textAlign || 'left';

  const leftX = (layer.x || 0) * s;
  const topY = (layer.y || 0) * s;
  const boxW = (layer.width || 0) * s;
  const boxH = (layer.height || lineHeightPx * Math.max(1, lines.length)) * s;
  const yStart = ctx.pageH - ((layer.y || 0) + rawFontSize) * s;

  const cx = leftX + boxW / 2;
  const cy = ctx.pageH - (topY + boxH / 2);

  withCenterRotation(ctx.page, cx, cy, layer.rotation, () => {
    lines.forEach((line, i) => {
      const lineW = font.widthOfTextAtSize(line, fontSizePt);
      let drawX = leftX;
      if (align === 'center') {
        drawX = leftX + (boxW - lineW) / 2;
      } else if (align === 'right') {
        drawX = leftX + boxW - lineW;
      }
      const yPos = yStart - lineHeightPx * i * s;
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
  });
}

async function drawVectorImage(
  ctx: VectorPdfPageContext,
  layer: any,
  imageLoader: (src: string) => Promise<{ bytes: Uint8Array; isJpeg: boolean }>
): Promise<void> {
  const src = layer.imageUrl || layer.src;
  if (!src) {
    return;
  }

  try {
    const { bytes, isJpeg } = await imageLoader(src);
    const embedded = isJpeg ? await ctx.pdfDoc.embedJpg(bytes) : await ctx.pdfDoc.embedPng(bytes);
    const s = ctx.unitScale;
    const x = (layer.x || 0) * s;
    const yTop = (layer.y || 0) * s;
    const w = (layer.width || 0) * s;
    const h = (layer.height || 0) * s;
    const yBottom = ctx.pageH - yTop - h;
    const cx = x + w / 2;
    const cy = yBottom + h / 2;

    withCenterRotation(ctx.page, cx, cy, layer.rotation, () => {
      ctx.page.drawImage(embedded, {
        x,
        y: yBottom,
        width: w,
        height: h,
        opacity: ctx.opacity,
      });
    });
  } catch (err) {
    log.warn('[VectorPdfEngine] Failed to embed image layer', { layerId: layer.id, error: err });
  }
}

async function drawVectorTable(ctx: VectorPdfPageContext, layer: any): Promise<void> {
  const s = ctx.unitScale;
  const x = (layer.x || 0) * s;
  const yTop = (layer.y || 0) * s;
  const w = (layer.width || 0) * s;
  const h = (layer.height || 0) * s;

  const cols: string[] = layer.columns || [];
  const rows: string[][] = layer.rows || [];
  const totalRows = rows.length + 1;
  const colWidth = cols.length > 0 ? w / cols.length : w;
  const rowHeight = totalRows > 0 ? h / totalRows : 20 * s;

  const fontSize = (layer.fontSize || 10) * s;
  const font = await ctx.getFont('normal', layer.fontFamily);

  const headerColor = ctx.toColor(layer.headerColor || '#333333');
  const headerBottomY = ctx.pageH - yTop - rowHeight;
  const cx = x + w / 2;
  const cy = ctx.pageH - (yTop + h / 2);

  withCenterRotation(ctx.page, cx, cy, layer.rotation, () => {
    ctx.page.drawRectangle({
      x,
      y: headerBottomY,
      width: w,
      height: rowHeight,
      color: headerColor,
      opacity: ctx.opacity,
    });

    const headerTextColor = ctx.toColor(layer.textColor || '#ffffff');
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

    const cellColor = ctx.toColor(layer.cellColor || '#ffffff');
    const rowTextColor = ctx.toColor(layer.textColor || '#000000');
    const borderColor = ctx.toColor(layer.borderColor || '#e0e0e0');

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
  });
}

/**
 * Renders one artboard onto a newly added page of `pdfDoc`.
 */
export async function renderVectorArtboardPage(
  pdfDoc: PDFDocument,
  artboard: VectorPdfArtboard,
  backgroundColor: string,
  options: VectorPdfOptions = {},
  sharedGetFont?: (style: 'normal' | 'bold' | 'italic' | 'bolditalic', fontFamily?: string) => Promise<PDFFont>
): Promise<PDFPage> {
  const unitScale = options.unitScale ?? DEFAULT_PX_TO_PT;
  const bleedUnits = Math.max(0, options.bleed || 0);
  const cropMarks = Boolean(options.cropMarks);
  const isCmyk = isCmykColorProfile(options.colorProfile);
  const canonicalProfile = normalizeCanonicalCmykProfile(options.colorProfile);

  const trimW = Math.max(1, (artboard.width || 100) * unitScale);
  const trimH = Math.max(1, (artboard.height || 100) * unitScale);
  const bleedPt = bleedUnits * unitScale;
  const markMarginPt = cropMarks && bleedPt > 0 ? 18 : 0;

  const pageW = trimW + (bleedPt + markMarginPt) * 2;
  const pageH = trimH + (bleedPt + markMarginPt) * 2;
  const originOffsetUnits = bleedUnits + markMarginPt / unitScale;

  const page = pdfDoc.addPage([pageW, pageH]);
  const getFont = sharedGetFont || createFontResolver(pdfDoc, options);
  const imageLoader = options.loadImageBytes || defaultLoadImageBytes;

  const ctx: VectorPdfPageContext = {
    pdfDoc,
    page,
    pageW,
    pageH,
    unitScale,
    isCmyk,
    opacity: 1,
    getFont,
    toColor: (c) => toPdfColor(c, isCmyk),
  };

  // Fill background across BleedBox (not crop mark margin)
  const bg = artboard.backgroundColor || backgroundColor;
  if (bg && bg !== 'transparent') {
    page.drawRectangle({
      x: markMarginPt,
      y: markMarginPt,
      width: trimW + bleedPt * 2,
      height: trimH + bleedPt * 2,
      color: ctx.toColor(bg),
    });
  }

  const layers = artboard.layers || [];
  const meta = buildLayerHierarchy(layers);

  for (const layer of layers) {
    if (
      !layer ||
      layer.type === 'group' ||
      layer.isGroup ||
      layer.type === 'adjustment' ||
      isHiddenOrMasking(layer, meta)
    ) {
      continue;
    }

    ctx.opacity = resolveInheritedOpacity(layer, meta);
    const positionedLayer =
      originOffsetUnits !== 0
        ? { ...layer, x: (layer.x || 0) + originOffsetUnits, y: (layer.y || 0) + originOffsetUnits }
        : layer;

    if (options.renderLayerOverride) {
      const handled = await options.renderLayerOverride(ctx, positionedLayer);
      if (handled) {
        continue;
      }
    }

    const rawType = String(positionedLayer.type || 'rectangle').toLowerCase();
    if (rawType === 'text') {
      await drawVectorText(ctx, positionedLayer);
    } else if (rawType === 'image') {
      await drawVectorImage(ctx, positionedLayer, imageLoader);
    } else if (rawType === 'table') {
      await drawVectorTable(ctx, positionedLayer);
    } else {
      drawVectorShape(ctx, positionedLayer);
    }
  }

  const trimX = markMarginPt + bleedPt;
  const trimY = markMarginPt + bleedPt;

  if (isCmyk && canonicalProfile !== 'sRGB') {
    attachPdfXMetadata(pdfDoc, page, trimX, trimY, trimW, trimH, bleedPt, canonicalProfile);
  } else if (bleedPt > 0 || markMarginPt > 0) {
    page.setCropBox(0, 0, pageW, pageH);
    page.setTrimBox(trimX, trimY, trimW, trimH);
    page.setBleedBox(markMarginPt, markMarginPt, trimW + bleedPt * 2, trimH + bleedPt * 2);
  }

  if (cropMarks && bleedPt > 0) {
    let slugFont: PDFFont | undefined;
    const slugText =
      options.slugText ||
      (isCmyk ? `${options.fileName || artboard.name || 'design'} | ${canonicalProfile} | PDF/X-1a` : undefined);
    if (slugText) {
      slugFont = await getFont('normal');
    }
    drawPrintCropMarks(page, trimX, trimY, trimW, trimH, isCmyk, slugFont, slugText);
  }

  return page;
}

/**
 * Compiles one or more artboards into a unified vector/print PDF Blob.
 */
export async function compileArtboardsToVectorPdf(
  artboards: VectorPdfArtboard[],
  backgroundColor = '#ffffff',
  options: VectorPdfOptions = {}
): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  const canonicalProfile = normalizeCanonicalCmykProfile(options.colorProfile);
  const quality = options.quality || 'print';

  pdfDoc.setTitle(options.fileName || artboards[0]?.name || 'design');
  pdfDoc.setCreator('Kreathief Vector PDF Engine');
  pdfDoc.setProducer('Kreathief PDF/X Engine (pdf-lib + fontkit)');
  pdfDoc.setSubject(
    `ColorProfile:${canonicalProfile};Quality:${quality};Colorspace:${isCmykColorProfile(options.colorProfile) ? 'DeviceCMYK' : 'DeviceRGB'}`
  );

  const sharedGetFont = createFontResolver(pdfDoc, options);
  for (const artboard of artboards) {
    await renderVectorArtboardPage(pdfDoc, artboard, backgroundColor, options, sharedGetFont);
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
}
