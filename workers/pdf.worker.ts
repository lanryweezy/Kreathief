/**
 * Dedicated Print PDF Worker
 *
 * Delegates all vector/text/shape/rotation/CMYK/PDF-X compilation to the
 * unified services/pdf/vectorPdfEngine.ts so worker PDFs have 100% parity
 * with main-thread native PDF exports.
 */
import { compileArtboardsToVectorPdf, type VectorPdfOptions } from '../services/pdf/vectorPdfEngine';

export interface PdfWorkerMessagePayload {
  width: number;
  height: number;
  layers: any[];
  fileName?: string;
  options?: {
    bleed?: number;
    cropMarks?: boolean;
    colorProfile?: string;
    quality?: string;
    backgroundColor?: string;
    targetDPI?: number;
    customFontBytes?: Record<string, Uint8Array | ArrayBuffer>;
    resolveLocalFonts?: boolean;
    slugText?: string;
  };
}

export async function renderPdfWorkerJob(payload: PdfWorkerMessagePayload): Promise<Blob> {
  const { width, height, layers = [], fileName = 'design', options = {} } = payload;
  const unitScale = options.targetDPI && options.targetDPI > 0 ? 72 / options.targetDPI : 1;

  const engineOptions: VectorPdfOptions = {
    bleed: options.bleed ?? 0,
    cropMarks: options.cropMarks ?? false,
    colorProfile: options.colorProfile ?? 'sRGB',
    quality: options.quality ?? 'print',
    fileName,
    unitScale,
    customFontBytes: options.customFontBytes,
    resolveLocalFonts: options.resolveLocalFonts ?? true,
    slugText: options.slugText,
  };

  return compileArtboardsToVectorPdf(
    [
      {
        name: fileName,
        width: Math.max(1, width || 100),
        height: Math.max(1, height || 100),
        backgroundColor: options.backgroundColor,
        layers,
      },
    ],
    options.backgroundColor || 'transparent',
    engineOptions
  );
}

if (typeof self !== 'undefined' && typeof (self as any).postMessage === 'function') {
  self.onmessage = async (e: MessageEvent<PdfWorkerMessagePayload>) => {
    try {
      const blob = await renderPdfWorkerJob(e.data);
      self.postMessage({ type: 'SUCCESS', payload: blob, fileName: e.data?.fileName || 'design' });
    } catch (error: any) {
      self.postMessage({ type: 'ERROR', error: error?.message || 'PDF worker export failed' });
    }
  };
}
