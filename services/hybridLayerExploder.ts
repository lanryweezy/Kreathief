/**
 * Hybrid Picture-to-Editable-Layers Engine (Qwen-Image-Layered + Vision OCR + Alpha Auto-Trim)
 *
 * Combines:
 * 1. Qwen-Image-Layered (VLD-MMDiT via fal-ai/qwen-image-layered) for occlusion-completed RGBA object separation (3-8 layers)
 * 2. Gemini Vision Structural OCR & Typography Decompiler for live editable TextLayers with matched studio fonts
 * 3. Client-side Alpha Bounding-Box Auto-Trimming so every movable RGBA object hugs its true pixels (not full-canvas padding)
 * 4. Smart Raster-Text Deduplication to prevent double-vision baked text underneath live editable TextLayers
 * 5. Deterministic offline fallback when cloud providers are unavailable
 */

import { v4 as uuidv4 } from 'uuid';
import { ImageLayer, Layer, ShapeLayer, TextLayer } from '../types';
import { aiModelsService } from './aiModelsService';
import { decompileFlatImageWithLLM, DecompiledElement } from './imageDecompilerService';
import {
  extractEditableASTFromFlatImage,
  reconstructLayersFromAST,
  type BrandRemixTokenKit,
} from './designReverseEngine';
import { ensureReadableColorOnBg } from './designCompositionEngine';
import { smartTextEraseInpaint } from './inpaintService';
import { callBackendGeminiAPI } from './geminiService';
import { MODEL_FAST } from '../constants';
import { persistTemporaryMediaUrl } from './assetPersistenceService';
import { log } from '../utils/log';

export type LayerExplodeMode = 'full' | 'rgba_only' | 'text_only';

export interface HybridExplodeOptions {
  mode?: LayerExplodeMode;
  decomposeProvider?: 'qwen' | 'nano-banana-3';
  numLayers?: number; // 3..8 (default 4)
  trimTransparentBounds?: boolean; // default true
  deduplicateRasterText?: boolean; // default true
  cleanBackgroundText?: boolean; // default true: inpaint baked text out of layer 0 when not isolated by Qwen
  extractVectorShapes?: boolean; // default true: convert detected buttons/badges into live ShapeLayers
  autoAnimate?: boolean; // default false: apply staggered kinetic entrance choreography across exploded layers
  applyBrandKit?: BrandRemixTokenKit | null; // optional: restyle extracted shapes & live text with active Brand Kit
  targetLanguage?: string; // optional: translate all extracted live TextLayers (e.g. "Spanish", "French", "Yoruba")
  persistAssets?: boolean; // default true in browser: migrate temporary fal.media URLs to permanent storage
  onAssetPersisted?: (layerId: string, permanentUrl: string) => void;
  /** Optional dependency injection for unit testing */
  decomposeFn?: (imageUrl: string, numLayers: number) => Promise<string[]>;
  decompileVisionFn?: (imageSrc: string) => Promise<{ elements: DecompiledElement[] }>;
  trimRgbaFn?: (src: string, parent: RectBox) => Promise<TrimmedRgbaResult>;
  inpaintFn?: (imageUrl: string, maskDataUrl: string, prompt: string, maskAreaRatio?: number) => Promise<string | null>;
  translateFn?: (texts: string[], targetLanguage: string) => Promise<string[]>;
  persistFn?: (url: string) => Promise<string>;
}

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TrimmedRgbaResult {
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  trimmed: boolean;
  nonTransparentRatio: number;
}

export interface HybridExplodeStats {
  rgbaCount: number;
  shapeCount: number;
  textCount: number;
  deduplicatedRasterTextCount: number;
  trimmedCount: number;
  backgroundTextCleaned: boolean;
  animated: boolean;
  brandRestyled: boolean;
  localizedLanguage?: string;
  persistedAssetCount: number;
  usedQwen: boolean;
  decomposeProvider?: 'qwen' | 'nano-banana-3';
  usedVisionOCR: boolean;
  usedOfflineFallback: boolean;
  elapsedMs: number;
}

export interface HybridExplodeResult {
  backgroundLayer: ImageLayer;
  objectLayers: ImageLayer[];
  shapeLayers: ShapeLayer[];
  textLayers: TextLayer[];
  /** Ordered bottom-to-top ready for canvas insertion */
  allLayers: Layer[];
  stats: HybridExplodeStats;
}

const STUDIO_FONT_MAP: Array<{ pattern: RegExp; font: string }> = [
  { pattern: /playfair|didot|bodoni|vogue|caslon|garamond/i, font: 'Playfair Display' },
  { pattern: /cormorant|editorial\s*serif|times/i, font: 'Cormorant Garamond' },
  { pattern: /lora|georgia|merriweather/i, font: 'Lora' },
  { pattern: /bebas|impact|anton|condensed|poster/i, font: 'Bebas Neue' },
  { pattern: /oswald|din|knockout/i, font: 'Oswald' },
  { pattern: /syne|extended|wide|streetwear|brutalist/i, font: 'Syne' },
  { pattern: /space\s*grotesk|grotesk|akzidenz|suisse/i, font: 'Space Grotesk' },
  { pattern: /montserrat|futura|gotham|avenir|proxima/i, font: 'Montserrat' },
  { pattern: /poppins|circular|geometric/i, font: 'Poppins' },
  { pattern: /dm\s*sans|helvetica|arial|sf\s*pro|neue/i, font: 'DM Sans' },
  { pattern: /roboto|open\s*sans|lato/i, font: 'Roboto' },
  { pattern: /mono|courier|jetbrains|fira\s*code/i, font: 'JetBrains Mono' },
];

/**
 * Maps any detected font family string to a reliable Kreathief studio Google Font.
 */
export function matchBestStudioFont(rawFont?: string): string {
  if (!rawFont || !rawFont.trim()) {
    return 'Inter';
  }
  const trimmed = rawFont.trim().replace(/^["']|["']$/g, '');
  // An exact studio font name (e.g. "Cormorant Garamond" from a model's SVG) is kept as-is;
  // only fuzzy/foreign names go through the pattern table, which would otherwise remap it.
  const exact = STUDIO_FONT_MAP.find((entry) => entry.font.toLowerCase() === trimmed.toLowerCase());
  if (exact) {
    return exact.font;
  }
  for (const entry of STUDIO_FONT_MAP) {
    if (entry.pattern.test(trimmed)) {
      return entry.font;
    }
  }
  return trimmed;
}

/**
 * Computes intersection area between two rectangles.
 */
export function computeRectIntersectionArea(a: RectBox, b: RectBox): number {
  const xOverlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const yOverlap = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return xOverlap * yOverlap;
}

/**
 * Computes what fraction (0..1) of `layerBox` is covered by the union/sum of `textBoxes`.
 * Used to detect Qwen-Image-Layered raster layers that are purely baked text so we can
 * replace them with live editable TextLayers without double-vision.
 */
export function computeTextCoverageRatio(layerBox: RectBox, textBoxes: RectBox[]): number {
  const layerArea = Math.max(1, layerBox.width * layerBox.height);
  if (textBoxes.length === 0) {
    return 0;
  }

  let coveredArea = 0;
  for (const tb of textBoxes) {
    // Expand text box slightly by 8px to account for anti-aliasing & drop shadows
    const paddedText: RectBox = {
      x: tb.x - 8,
      y: tb.y - 8,
      width: tb.width + 16,
      height: tb.height + 16,
    };
    coveredArea += computeRectIntersectionArea(layerBox, paddedText);
  }

  return Math.min(1, coveredArea / layerArea);
}

/**
 * Scans an RGBA image URL in an offscreen canvas to crop transparent alpha padding
 * and map the tight bounding box back into parent ImageLayer canvas coordinates.
 * Falls back safely to parent bounds in headless/Node or cross-origin restricted contexts.
 */
export async function trimRgbaLayerToTightBounds(src: string, parent: RectBox): Promise<TrimmedRgbaResult> {
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  if (typeof document === 'undefined' || typeof Image === 'undefined' || isJsdom) {
    return {
      src,
      x: parent.x,
      y: parent.y,
      width: parent.width,
      height: parent.height,
      trimmed: false,
      nonTransparentRatio: 1,
    };
  }

  return new Promise<TrimmedRgbaResult>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const finish = (res: TrimmedRgbaResult) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(res);
    };

    const fallback = () =>
      finish({
        src,
        x: parent.x,
        y: parent.y,
        width: parent.width,
        height: parent.height,
        trimmed: false,
        nonTransparentRatio: 1,
      });

    const timer = setTimeout(fallback, 4000);
    img.onerror = fallback;
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;
        if (!naturalW || !naturalH) {
          return fallback();
        }

        const canvas = document.createElement('canvas');
        canvas.width = naturalW;
        canvas.height = naturalH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return fallback();
        }

        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, naturalW, naturalH);
        const pixels = imageData.data;

        let minX = naturalW;
        let minY = naturalH;
        let maxX = -1;
        let maxY = -1;
        let opaqueCount = 0;

        for (let py = 0; py < naturalH; py++) {
          for (let px = 0; px < naturalW; px++) {
            const alpha = pixels[(py * naturalW + px) * 4 + 3];
            if (alpha > 12) {
              opaqueCount++;
              if (px < minX) {
                minX = px;
              }
              if (px > maxX) {
                maxX = px;
              }
              if (py < minY) {
                minY = py;
              }
              if (py > maxY) {
                maxY = py;
              }
            }
          }
        }

        const totalPixels = naturalW * naturalH;
        const nonTransparentRatio = opaqueCount / Math.max(1, totalPixels);

        if (maxX < minX || maxY < minY || opaqueCount === 0) {
          return finish({
            src,
            x: parent.x,
            y: parent.y,
            width: parent.width,
            height: parent.height,
            trimmed: false,
            nonTransparentRatio: 0,
          });
        }

        // Add 2px feather margin to avoid clipping soft drop shadows
        const pad = 2;
        const cropX = Math.max(0, minX - pad);
        const cropY = Math.max(0, minY - pad);
        const cropW = Math.min(naturalW - cropX, maxX - minX + 1 + pad * 2);
        const cropH = Math.min(naturalH - cropY, maxY - minY + 1 + pad * 2);

        // If crop is essentially the full image (>96% area), skip re-encoding
        if ((cropW * cropH) / totalPixels > 0.96) {
          return finish({
            src,
            x: parent.x,
            y: parent.y,
            width: parent.width,
            height: parent.height,
            trimmed: false,
            nonTransparentRatio,
          });
        }

        const outCanvas = document.createElement('canvas');
        outCanvas.width = cropW;
        outCanvas.height = cropH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          return fallback();
        }
        outCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

        const scaleX = parent.width / naturalW;
        const scaleY = parent.height / naturalH;

        finish({
          src: outCanvas.toDataURL('image/png'),
          x: Math.round(parent.x + cropX * scaleX),
          y: Math.round(parent.y + cropY * scaleY),
          width: Math.max(16, Math.round(cropW * scaleX)),
          height: Math.max(16, Math.round(cropH * scaleY)),
          trimmed: true,
          nonTransparentRatio,
        });
      } catch {
        // SecurityError (tainted canvas) or memory error -> keep original URL & bounds
        fallback();
      }
    };

    img.src = src;
  });
}

/**
 * Converts normalized Vision OCR elements into positioned live Kreathief TextLayers
 * anchored strictly inside the parent ImageLayer's coordinate frame.
 */
function buildLiveTextLayers(elements: DecompiledElement[], parentLayer: ImageLayer): TextLayer[] {
  const textElems = elements.filter((e) => e.type === 'text' && typeof e.text === 'string' && e.text.trim().length > 0);

  return textElems.map((elem, idx) => {
    const b = elem.boundsNormalized || { x: 0.1, y: 0.1 + idx * 0.15, w: 0.8, h: 0.12 };
    const x = Math.round(parentLayer.x + b.x * parentLayer.width);
    const y = Math.round(parentLayer.y + b.y * parentLayer.height);
    const width = Math.max(40, Math.round(b.w * parentLayer.width));
    const height = Math.max(24, Math.round(b.h * parentLayer.height));

    // Estimate font size proportional to parent height if VLM returned a generic size
    const estimatedFontSize = elem.fontSize
      ? Math.max(12, Math.min(220, Math.round(elem.fontSize * (parentLayer.height / 1080))))
      : Math.max(14, Math.min(160, Math.round(height * 0.65)));

    return {
      id: `expl_text_${uuidv4().slice(0, 8)}`,
      type: 'text',
      name: elem.name || `Editable Text ${idx + 1}`,
      text: elem.text!.trim(),
      fontSize: estimatedFontSize,
      fontFamily: matchBestStudioFont(elem.fontFamily),
      fontWeight: elem.fontWeight || '700',
      color: elem.color || '#FFFFFF',
      textAlign: elem.textAlign || 'left',
      fontStyle: 'normal',
      textDecoration: 'none',
      letterSpacing: 0,
      lineHeight: 1.15,
      textTransform: 'none',
      x,
      y,
      width,
      height,
      rotation: parentLayer.rotation || 0,
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: (parentLayer.zIndex || 0) + 100 + idx,
    };
  });
}

/**
 * Converts Vision-detected buttons, pills, and badges into live vector-editable ShapeLayers.
 */
function buildLiveShapeLayers(elements: DecompiledElement[], parentLayer: ImageLayer): ShapeLayer[] {
  const shapeElems = elements.filter((e) => e.type === 'button' || e.type === 'shape');

  return shapeElems.map((elem, idx) => {
    const b = elem.boundsNormalized || { x: 0.2, y: 0.75, w: 0.4, h: 0.08 };
    const x = Math.round(parentLayer.x + b.x * parentLayer.width);
    const y = Math.round(parentLayer.y + b.y * parentLayer.height);
    const width = Math.max(24, Math.round(b.w * parentLayer.width));
    const height = Math.max(20, Math.round(b.h * parentLayer.height));
    const isPill = elem.shapeType === 'pill';
    const cornerRadius = isPill ? Math.round(height / 2) : (elem.cornerRadius ?? (elem.type === 'button' ? 12 : 6));

    return {
      id: `expl_shape_${uuidv4().slice(0, 8)}`,
      type: elem.shapeType === 'circle' ? 'circle' : 'rectangle',
      name: elem.name || (elem.type === 'button' ? `Editable Button ${idx + 1}` : `Editable Badge ${idx + 1}`),
      x,
      y,
      width,
      height,
      rotation: parentLayer.rotation || 0,
      opacity: 0.96,
      visible: true,
      locked: false,
      color: elem.fill || '#D4AF37',
      cornerRadius,
      zIndex: (parentLayer.zIndex || 0) + 60 + idx,
    };
  });
}

/**
 * Generates a white-on-black PNG erasure mask covering all extracted text boxes
 * (with 6px padding for anti-aliasing and drop shadows) so neural inpainting can
 * cleanly remove baked-in text from the background image without leaving ghosts.
 */
export function buildTextErasureMaskDataUrl(parentBox: RectBox, textBoxes: RectBox[]): string | null {
  if (textBoxes.length === 0) {
    return null;
  }
  const maskW = Math.max(64, Math.min(1024, Math.round(parentBox.width)));
  const maskH = Math.max(64, Math.min(1024, Math.round(parentBox.height)));
  const scaleX = maskW / Math.max(1, parentBox.width);
  const scaleY = maskH / Math.max(1, parentBox.height);

  // In headless/jsdom environments where 2D canvas is unavailable, return an SVG data URI mask
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  if (typeof document === 'undefined' || isJsdom) {
    const rects = textBoxes
      .map((tb) => {
        const rx = Math.max(0, Math.round((tb.x - parentBox.x - 6) * scaleX));
        const ry = Math.max(0, Math.round((tb.y - parentBox.y - 6) * scaleY));
        const rw = Math.min(maskW - rx, Math.round((tb.width + 12) * scaleX));
        const rh = Math.min(maskH - ry, Math.round((tb.height + 12) * scaleY));
        return `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="#ffffff"/>`;
      })
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${maskW}" height="${maskH}"><rect width="100%" height="100%" fill="#000000"/>${rects}</svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const canvas = document.createElement('canvas');
  canvas.width = maskW;
  canvas.height = maskH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, maskW, maskH);
  ctx.fillStyle = '#ffffff';
  for (const tb of textBoxes) {
    const rx = Math.max(0, Math.round((tb.x - parentBox.x - 6) * scaleX));
    const ry = Math.max(0, Math.round((tb.y - parentBox.y - 6) * scaleY));
    const rw = Math.min(maskW - rx, Math.round((tb.width + 12) * scaleX));
    const rh = Math.min(maskH - ry, Math.round((tb.height + 12) * scaleY));
    ctx.fillRect(rx, ry, rw, rh);
  }
  return canvas.toDataURL('image/png');
}

/**
 * Calibrates extracted TextLayers so live typography fits cleanly inside its original
 * bounding box without awkward wrapping, applies editorial letter-spacing for uppercase
 * display/badges, and auto-centers button copy inside matching extracted ShapeLayers.
 */
export function calibrateExtractedTextLayers(textLayers: TextLayer[], shapeLayers: ShapeLayer[]): TextLayer[] {
  return textLayers.map((tl) => {
    const calibrated: TextLayer = { ...tl };
    const text = calibrated.text.trim();
    const isUppercase = text === text.toUpperCase() && /[A-Z]/.test(text);

    // 1. Font-width character fit calibration so single-line headlines do not overflow
    const charWidthRatio = /bebas|oswald/i.test(calibrated.fontFamily)
      ? 0.44
      : /syne/i.test(calibrated.fontFamily)
        ? 0.66
        : 0.56;
    const longestLine = text.split('\n').reduce((max, line) => Math.max(max, line.length), 1);
    const maxSingleLineFontSize = Math.floor(calibrated.width / Math.max(1, longestLine * charWidthRatio));
    if (calibrated.height <= calibrated.fontSize * 1.65 && maxSingleLineFontSize >= 12) {
      calibrated.fontSize = Math.min(calibrated.fontSize, maxSingleLineFontSize);
    }

    // 2. Editorial uppercase & tracking polish
    if (isUppercase) {
      calibrated.textTransform = 'uppercase';
      calibrated.letterSpacing = calibrated.fontSize <= 22 ? 1.5 : 0.5;
    }

    // 3. Snap CTA/badge text centered inside its matching extracted vector ShapeLayer
    const parentShape = shapeLayers.find((shape) => {
      const overlap = computeRectIntersectionArea(
        { x: calibrated.x, y: calibrated.y, width: calibrated.width, height: calibrated.height },
        { x: shape.x, y: shape.y, width: shape.width, height: shape.height }
      );
      const textArea = Math.max(1, calibrated.width * calibrated.height);
      return overlap / textArea >= 0.7;
    });

    if (parentShape) {
      calibrated.textAlign = 'center';
      calibrated.x = Math.round(parentShape.x + 8);
      calibrated.width = Math.max(24, Math.round(parentShape.width - 16));
      calibrated.y = Math.round(parentShape.y + Math.max(0, (parentShape.height - calibrated.height) / 2));
    }

    return calibrated;
  });
}

/**
 * Applies staggered CapCut-style kinetic entrance animations across all exploded layers.
 */
export function applyKineticPosterChoreography(
  backgroundLayer: ImageLayer,
  objectLayers: ImageLayer[],
  shapeLayers: ShapeLayer[],
  textLayers: TextLayer[]
): void {
  backgroundLayer.animation = {
    type: 'fade',
    duration: 0.6,
    delay: 0,
    easing: 'ease-out',
    iterationCount: 1,
  };

  objectLayers.forEach((obj, idx) => {
    obj.animation = {
      type: 'zoom',
      direction: 'in',
      duration: 0.55,
      delay: Number((0.15 + idx * 0.12).toFixed(2)),
      easing: 'ease-out',
      iterationCount: 1,
    };
  });

  shapeLayers.forEach((shape, idx) => {
    shape.animation = {
      type: 'slide',
      direction: 'up',
      duration: 0.45,
      delay: Number((0.4 + idx * 0.08).toFixed(2)),
      easing: 'ease-out',
      iterationCount: 1,
    };
  });

  textLayers.forEach((txt, idx) => {
    txt.animation = {
      type: 'slide',
      direction: 'up',
      duration: 0.5,
      delay: Number((0.25 + idx * 0.1).toFixed(2)),
      easing: 'ease-out',
      iterationCount: 1,
    };
  });
}

/**
 * Restyles extracted vector ShapeLayers and live editable TextLayers using the active Brand Kit,
 * while guaranteeing WCAG-readable text contrast on restyled buttons and badges.
 */
export function applyBrandKitToExplodedLayers(
  shapeLayers: ShapeLayer[],
  textLayers: TextLayer[],
  brandKit: BrandRemixTokenKit
): boolean {
  const colors = brandKit.colors || [];
  const accentColor = colors[2] || colors[1] || colors[0];
  const headingFont = Array.isArray(brandKit.fonts) ? brandKit.fonts[0] : brandKit.fonts?.heading;
  const bodyFont = Array.isArray(brandKit.fonts) ? brandKit.fonts[1] || brandKit.fonts[0] : brandKit.fonts?.body;

  if (!accentColor && !headingFont && !bodyFont) {
    return false;
  }

  if (accentColor) {
    shapeLayers.forEach((shape) => {
      shape.color = accentColor;
    });
  }

  textLayers.forEach((txt) => {
    const isHeadline = (txt.fontSize || 24) >= 36;
    if (isHeadline && headingFont) {
      txt.fontFamily = headingFont;
    } else if (!isHeadline && bodyFont) {
      txt.fontFamily = bodyFont;
    }

    // Ensure CTA/badge text sitting inside a restyled vector shape maintains >= 4.5:1 WCAG contrast
    const parentShape = shapeLayers.find((shape) => {
      const overlap = computeRectIntersectionArea(
        { x: txt.x, y: txt.y, width: txt.width, height: txt.height },
        { x: shape.x, y: shape.y, width: shape.width, height: shape.height }
      );
      return overlap / Math.max(1, txt.width * txt.height) >= 0.7;
    });

    if (parentShape && parentShape.color) {
      txt.color = ensureReadableColorOnBg(txt.color, parentShape.color);
    }
  });

  return true;
}

async function defaultTranslateTexts(texts: string[], targetLanguage: string): Promise<string[]> {
  const prompt = `Translate each graphic design text item below into natural, punchy ${targetLanguage} suitable for an advertisement or poster.
Preserve brand names, prices, and uppercase/title styling where appropriate.
Return ONLY a JSON array of translated strings in the exact same order (no markdown, no commentary).

Input:
${JSON.stringify(texts)}`;

  const res: any = await callBackendGeminiAPI({
    modelName: MODEL_FAST,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json' },
  });

  const rawText = res?.text || res?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const parsed = JSON.parse(rawText);
  if (Array.isArray(parsed) && parsed.length === texts.length) {
    return parsed.map((item, idx) => (typeof item === 'string' && item.trim() ? item.trim() : texts[idx]));
  }
  return texts;
}

/**
 * Translates all extracted live TextLayers into `targetLanguage` and re-runs typography
 * calibration so translated headlines and CTA labels fit cleanly inside their boxes.
 */
export async function localizeExtractedTextLayers(
  textLayers: TextLayer[],
  shapeLayers: ShapeLayer[],
  targetLanguage: string,
  translateFn?: (texts: string[], targetLanguage: string) => Promise<string[]>
): Promise<TextLayer[]> {
  if (!targetLanguage.trim() || textLayers.length === 0) {
    return textLayers;
  }
  try {
    const translator = translateFn || defaultTranslateTexts;
    const translated = await translator(
      textLayers.map((t) => t.text),
      targetLanguage.trim()
    );
    const updated = textLayers.map((tl, idx) => ({
      ...tl,
      text: translated[idx] || tl.text,
    }));
    return calibrateExtractedTextLayers(updated, shapeLayers);
  } catch (err) {
    log.warn('[HybridLayerExploder] Text localization failed, keeping original copy', {
      targetLanguage,
      error: err instanceof Error ? err.message : String(err),
    });
    return textLayers;
  }
}

/**
 * Main Entry Point: Explodes a flat ImageLayer into occlusion-completed movable RGBA objects,
 * live vector ShapeLayers (buttons/badges), AND live editable TextLayers with tight alpha
 * bounding boxes, zero double-vision, and automatic background text erasure.
 */
export async function explodeImageToEditableLayers(
  layer: ImageLayer,
  options: HybridExplodeOptions = {}
): Promise<HybridExplodeResult> {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const mode: LayerExplodeMode = options.mode || 'full';
  const numLayers = Math.max(3, Math.min(8, Math.round(options.numLayers ?? 4)));
  const trimTransparentBounds = options.trimTransparentBounds !== false;
  const deduplicateRasterText = options.deduplicateRasterText !== false;
  const cleanBackgroundText = options.cleanBackgroundText !== false;
  const extractVectorShapes = options.extractVectorShapes !== false;

  const decomposeProvider = options.decomposeProvider || 'qwen';
  const decomposeFn =
    options.decomposeFn ||
    ((url: string, count: number) =>
      decomposeProvider === 'nano-banana-3'
        ? aiModelsService.decomposeImageIntoLayersWithNB3(url, count)
        : aiModelsService.decomposeImageIntoLayers(url, count));
  const decompileVisionFn = options.decompileVisionFn || ((src: string) => decompileFlatImageWithLLM(src));
  const trimRgbaFn = options.trimRgbaFn || trimRgbaLayerToTightBounds;
  const inpaintFn =
    options.inpaintFn ||
    ((imgUrl: string, maskUrl: string, prompt: string, ratio?: number) =>
      smartTextEraseInpaint(imgUrl, maskUrl, prompt, ratio ?? 0.1));

  const baseName = (layer.name || 'Image').replace(/\s*[-—]\s*.*$/, '').trim() || 'Image';
  const parentBox: RectBox = {
    x: layer.x,
    y: layer.y,
    width: layer.width,
    height: layer.height,
  };

  let qwenUrls: string[] = [];
  let visionElements: DecompiledElement[] = [];
  let usedQwen = false;
  let usedVisionOCR = false;
  let usedOfflineFallback = false;

  // Stage 1: Parallel Dual-Engine Execution (Qwen-Image-Layered + Vision Structural OCR)
  const shouldRunQwen = mode === 'full' || mode === 'rgba_only';
  const shouldRunVision = mode === 'full' || mode === 'text_only';

  const [qwenRes, visionRes] = await Promise.allSettled([
    shouldRunQwen ? decomposeFn(layer.src, numLayers) : Promise.resolve([]),
    shouldRunVision ? decompileVisionFn(layer.src) : Promise.resolve({ elements: [] }),
  ]);

  if (qwenRes.status === 'fulfilled' && Array.isArray(qwenRes.value) && qwenRes.value.length >= 2) {
    qwenUrls = qwenRes.value.filter((u) => typeof u === 'string' && u.length > 0);
    usedQwen = qwenUrls.length >= 2;
  } else if (qwenRes.status === 'rejected') {
    log.warn('[HybridLayerExploder] Qwen-Image-Layered unavailable, continuing with fallback', {
      error: qwenRes.reason instanceof Error ? qwenRes.reason.message : String(qwenRes.reason),
    });
  }

  if (visionRes.status === 'fulfilled' && Array.isArray(visionRes.value?.elements)) {
    const rawElems = visionRes.value.elements;
    // Ignore procedural placeholder fallback from decompileFlatImageWithLLM when real OCR failed
    const isProceduralPlaceholder = rawElems.some(
      (e) => e.text === 'YOUR EDITABLE HEADLINE' || e.text === 'CLICK TO CUSTOMIZE'
    );
    if (!isProceduralPlaceholder && rawElems.length > 0) {
      visionElements = rawElems;
      usedVisionOCR = true;
    }
  } else if (visionRes.status === 'rejected') {
    log.warn('[HybridLayerExploder] Vision OCR unavailable, continuing with available layers', {
      error: visionRes.reason instanceof Error ? visionRes.reason.message : String(visionRes.reason),
    });
  }

  // Stage 2: Build & calibrate live editable TextLayers and vector ShapeLayers from Vision OCR
  const shapeLayers: ShapeLayer[] =
    extractVectorShapes && mode === 'full' ? buildLiveShapeLayers(visionElements, layer) : [];
  let textLayers: TextLayer[] = calibrateExtractedTextLayers(buildLiveTextLayers(visionElements, layer), shapeLayers);

  const textBoxes: RectBox[] = textLayers.map((t) => ({
    x: t.x,
    y: t.y,
    width: t.width,
    height: t.height,
  }));
  const vectorCoverageBoxes: RectBox[] = [
    ...textBoxes,
    ...shapeLayers.map((s) => ({ x: s.x, y: s.y, width: s.width, height: s.height })),
  ];

  // Stage 3: Build occlusion-completed Background + tightly trimmed Movable RGBA Object Layers
  const roleLabels = [
    'Inpainted Background',
    'Midground Element',
    'Hero Subject (RGBA)',
    'Foreground Accent',
    'Overlay Detail',
    'Floating Prop',
    'Ambient Light Layer',
    'Top Graphic Layer',
  ];

  const backgroundLayer: ImageLayer = {
    ...layer,
    name: usedQwen ? `${baseName} - ${roleLabels[0]}` : `${baseName} - Background`,
    src: usedQwen ? qwenUrls[0] : layer.src,
    aiProvenance: {
      ...layer.aiProvenance,
      source: 'generated',
      role: 'background',
    },
  };

  const objectLayers: ImageLayer[] = [];
  let deduplicatedRasterTextCount = 0;
  let trimmedCount = 0;

  if (usedQwen) {
    const foregroundUrls = qwenUrls.slice(1);
    const trimmedResults = await Promise.all(
      foregroundUrls.map((url) =>
        trimTransparentBounds
          ? trimRgbaFn(url, parentBox)
          : Promise.resolve({
              src: url,
              x: parentBox.x,
              y: parentBox.y,
              width: parentBox.width,
              height: parentBox.height,
              trimmed: false,
              nonTransparentRatio: 1,
            })
      )
    );

    trimmedResults.forEach((trimRes, idx) => {
      // Discard completely empty ghost layers (< 0.05% opaque pixels)
      if (trimRes.nonTransparentRatio < 0.0005) {
        return;
      }

      if (trimRes.trimmed) {
        trimmedCount++;
      }

      // Stage 4: Smart Raster-Text & Vector-Badge Deduplication (Zero Double-Vision)
      if (deduplicateRasterText && vectorCoverageBoxes.length > 0) {
        const layerBox: RectBox = {
          x: trimRes.x,
          y: trimRes.y,
          width: trimRes.width,
          height: trimRes.height,
        };
        const coverage = computeTextCoverageRatio(layerBox, vectorCoverageBoxes);
        if (coverage >= 0.55) {
          deduplicatedRasterTextCount++;
          return;
        }
      }

      objectLayers.push({
        ...layer,
        id: `qwen_rgba_${uuidv4().slice(0, 8)}`,
        name: `${baseName} - ${roleLabels[idx + 1] || `RGBA Layer ${idx + 2}`}`,
        src: trimRes.src,
        x: trimRes.x,
        y: trimRes.y,
        width: trimRes.width,
        height: trimRes.height,
        locked: false,
        visible: true,
        zIndex: (layer.zIndex || 0) + idx + 1,
        aiProvenance: {
          source: 'generated',
          prompt: layer.aiProvenance?.prompt || baseName,
          role: idx === foregroundUrls.length - 1 ? 'hero-cutout' : 'vector-accent',
        },
      });
    });
  }

  // Stage 4.5: Erase baked-in text from Background when Qwen didn't isolate it (or in text_only mode)
  let backgroundTextCleaned = false;
  const shouldCleanBgText =
    cleanBackgroundText &&
    usedVisionOCR &&
    textBoxes.length > 0 &&
    (mode === 'text_only' || deduplicatedRasterTextCount === 0);

  if (shouldCleanBgText) {
    const maskDataUrl = buildTextErasureMaskDataUrl(parentBox, textBoxes);
    if (maskDataUrl) {
      try {
        const maskAreaRatio = computeTextCoverageRatio(parentBox, textBoxes);
        const cleanedUrl = await inpaintFn(
          backgroundLayer.src,
          maskDataUrl,
          'Clean seamless background texture with all text and lettering completely removed, matching surrounding lighting, color, and grain.',
          maskAreaRatio
        );
        if (cleanedUrl) {
          backgroundLayer.src = cleanedUrl;
          backgroundLayer.name = `${baseName} - Clean Background (Text Removed)`;
          backgroundTextCleaned = true;
        }
      } catch (err) {
        log.warn('[HybridLayerExploder] Background text erasure skipped', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  // Stage 5: Deterministic Offline Fallback when neither Qwen nor Vision OCR returned layers
  if (!usedQwen && textLayers.length === 0) {
    usedOfflineFallback = true;
    const ast = extractEditableASTFromFlatImage(layer, {
      width: Math.max(300, Math.round(layer.width)),
      height: Math.max(300, Math.round(layer.height)),
    });
    const extracted = reconstructLayersFromAST(ast);
    const extractedTexts = extracted
      .filter((l): l is TextLayer => l.type === 'text')
      .map((t, idx) => ({
        ...t,
        id: `expl_fallback_txt_${uuidv4().slice(0, 8)}`,
        x: Math.round(layer.x + t.x),
        y: Math.round(layer.y + t.y),
        zIndex: (layer.zIndex || 0) + 100 + idx,
      }));
    textLayers = extractedTexts;
  }

  let localizedLanguage: string | undefined;
  if (options.targetLanguage && textLayers.length > 0) {
    textLayers = await localizeExtractedTextLayers(
      textLayers,
      shapeLayers,
      options.targetLanguage,
      options.translateFn
    );
    localizedLanguage = options.targetLanguage.trim();
  }

  const brandRestyled = options.applyBrandKit
    ? applyBrandKitToExplodedLayers(shapeLayers, textLayers, options.applyBrandKit)
    : false;

  const animated = Boolean(options.autoAnimate);
  if (animated) {
    applyKineticPosterChoreography(backgroundLayer, objectLayers, shapeLayers, textLayers);
  }

  // Stage 6: Persist temporary provider URLs (fal.media, etc.) so saved projects never break.
  // In live browser mode without an explicit synchronous `persistFn`, run non-blockingly in the
  // background so exploded layers hit the canvas 1.5s-3s faster.
  let persistedAssetCount = 0;
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
  const shouldPersist = options.persistFn ? true : options.persistAssets !== false && !isJsdom;
  if (shouldPersist) {
    const persister = options.persistFn || ((url: string) => persistTemporaryMediaUrl(url, { folder: 'exploded' }));
    const imageTargets = [backgroundLayer, ...objectLayers];
    const runPersist = async () => {
      await Promise.all(
        imageTargets.map(async (imgLayer) => {
          const before = imgLayer.src;
          const after = await persister(before);
          if (after && after !== before) {
            imgLayer.src = after;
            persistedAssetCount++;
            options.onAssetPersisted?.(imgLayer.id, after);
          }
        })
      );
    };
    if (options.persistFn) {
      await runPersist();
    } else {
      void runPersist();
    }
  }

  const allLayers: Layer[] = [backgroundLayer, ...objectLayers, ...shapeLayers, ...textLayers];
  const elapsedMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);

  return {
    backgroundLayer,
    objectLayers,
    shapeLayers,
    textLayers,
    allLayers,
    stats: {
      rgbaCount: (usedQwen ? 1 : 0) + objectLayers.length,
      shapeCount: shapeLayers.length,
      textCount: textLayers.length,
      deduplicatedRasterTextCount,
      trimmedCount,
      backgroundTextCleaned,
      animated,
      brandRestyled,
      localizedLanguage,
      persistedAssetCount,
      usedQwen,
      decomposeProvider,
      usedVisionOCR,
      usedOfflineFallback,
      elapsedMs,
    },
  };
}
