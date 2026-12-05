/**
 * Native PDF Generation Service
 *
 * Delegates vector & print PDF compilation to the unified engine in
 * services/pdf/vectorPdfEngine.ts (pdf-lib + @pdf-lib/fontkit) while adding
 * main-thread raster fallback for individual layers with complex DOM/canvas effects
 * (blend modes, CSS filters, warped text, shadows, gradients) and custom strategy hooks.
 */
import { pushGraphicsState, popGraphicsState, translate, rotateDegrees } from 'pdf-lib';
import { Layer, ShapeLayer, TextLayer, Artboard } from '../types';
import { downloadBlob, exportDesignToImage } from './exportService';
import { logSecurityEvent } from '../utils/securityLogger';
import { log } from '../utils/log';
import {
  compileArtboardsToVectorPdf,
  defaultLoadImageBytes,
  DEFAULT_PX_TO_PT,
  type PdfColorProfile,
  type VectorPdfOptions,
  type VectorPdfPageContext,
} from './pdf/vectorPdfEngine';

export type NativePdfContext = VectorPdfPageContext;

export interface NativePdfOptions {
  bleed?: number;
  cropMarks?: boolean;
  fileName?: string;
  /** Enable Pro-tier auto-upscale of low-DPI images before embedding */
  isPro?: boolean;
  colorProfile?: PdfColorProfile;
  quality?: 'print' | 'digital' | string;
  unitScale?: number;
  customFontBytes?: Record<string, Uint8Array | ArrayBuffer>;
  fontFetcher?: VectorPdfOptions['fontFetcher'];
  resolveLocalFonts?: boolean;
  slugText?: string;
}

export interface NativePdfLayerRenderStrategy {
  render(ctx: NativePdfContext, layer: Layer, isPro: boolean): void | Promise<void>;
}

/**
 * Extension hook allowing callers to register custom per-layer-type PDF renderers.
 * Standard types (text, image, table, shapes, polygons, paths) are handled natively
 * by services/pdf/vectorPdfEngine.ts.
 */
export const nativePdfLayerRenderStrategies = new Map<string, NativePdfLayerRenderStrategy>();

/**
 * Checks if a layer has complex effects that require main-thread raster fallback.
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
  const sl = layer as Partial<ShapeLayer>;
  if (sl.gradient?.enabled || sl.imageFill || (sl as any).backgroundImage) {
    return true;
  }
  return false;
}

/**
 * Rasterize a single layer into PNG bytes using the main-thread canvas exporter.
 */
async function rasterizeLayerBytes(layer: Layer, width: number, height: number): Promise<Uint8Array> {
  const blob = await exportDesignToImage([layer as any], { width, height, format: 'png', background: false });
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Loads image bytes with DOM canvas normalization fallback for WebP/SVG images.
 */
async function loadMainThreadImageBytes(src: string): Promise<{ bytes: Uint8Array; isJpeg: boolean }> {
  if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg') || src.startsWith('data:image/png')) {
    return defaultLoadImageBytes(src);
  }
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return defaultLoadImageBytes(src);
  }
  return new Promise((resolve, reject) => {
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
    img.onerror = () => {
      defaultLoadImageBytes(src).then(resolve).catch(reject);
    };
    img.src = src;
  });
}

function buildEngineOptions(options: NativePdfOptions): VectorPdfOptions {
  const isPro = options.isPro ?? false;

  return {
    bleed: options.bleed ?? 0,
    cropMarks: options.cropMarks ?? false,
    fileName: options.fileName,
    colorProfile: options.colorProfile ?? 'sRGB',
    quality: options.quality ?? 'print',
    unitScale: options.unitScale ?? DEFAULT_PX_TO_PT,
    customFontBytes: options.customFontBytes,
    fontFetcher: options.fontFetcher,
    resolveLocalFonts: options.resolveLocalFonts ?? true,
    slugText: options.slugText,
    loadImageBytes: loadMainThreadImageBytes,
    renderLayerOverride: async (ctx, layer: Layer) => {
      const customStrategy = nativePdfLayerRenderStrategies.get(layer.type as string);
      if (customStrategy) {
        await customStrategy.render(ctx, layer, isPro);
        return true;
      }

      if (!hasComplexEffects(layer)) {
        return false;
      }

      try {
        const s = ctx.unitScale;
        const rasterWidth = Math.max(1, Math.ceil((layer.width || 100) * 2));
        const rasterHeight = Math.max(1, Math.ceil(((layer as any).height || layer.width || 100) * 2));
        const zeroPosLayer = { ...layer, x: 0, y: 0, rotation: 0 } as any;
        const bytes = await rasterizeLayerBytes(zeroPosLayer, rasterWidth, rasterHeight);
        const pngImage = await ctx.pdfDoc.embedPng(bytes);

        const x = (layer.x || 0) * s;
        const yTop = (layer.y || 0) * s;
        const drawW = (layer.width || 0) * s;
        const drawH = ((layer as any).height || layer.width || 0) * s;
        const yBottom = ctx.pageH - yTop - drawH;
        const cx = x + drawW / 2;
        const cy = yBottom + drawH / 2;
        const rot = typeof layer.rotation === 'number' && Number.isFinite(layer.rotation) ? layer.rotation % 360 : 0;

        if (rot !== 0) {
          ctx.page.pushOperators(pushGraphicsState(), translate(cx, cy), rotateDegrees(-rot), translate(-cx, -cy));
        }
        try {
          ctx.page.drawImage(pngImage, {
            x,
            y: yBottom,
            width: drawW,
            height: drawH,
            opacity: ctx.opacity,
          });
        } finally {
          if (rot !== 0) {
            ctx.page.pushOperators(popGraphicsState());
          }
        }
      } catch (err) {
        log.warn('[NativePDF] Raster fallback failed for layer', { layerId: layer.id, error: err });
      }
      return true;
    },
  };
}

/**
 * Export a single artboard to a native vector/print PDF.
 */
export async function exportArtboardToNativePdf(
  artboard: Artboard,
  backgroundColor: string,
  options: NativePdfOptions = {}
): Promise<Blob> {
  return compileArtboardsToVectorPdf([artboard], backgroundColor, buildEngineOptions(options));
}

/**
 * Export multiple artboards as a multi-page native vector/print PDF.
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

  const blob = await compileArtboardsToVectorPdf(
    artboards,
    backgroundColor,
    buildEngineOptions({ ...options, fileName })
  );
  downloadBlob(blob, fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
  logSecurityEvent('DATA_EXPORT', 'current_user', {
    fileName,
    format: 'native_pdf',
    pages: artboards.length,
  });
}
