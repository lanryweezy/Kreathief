import { Artboard, TextLayer, ImageLayer } from '../types';
import { v4 as uuidv4 } from './uuid';
import { log } from './log';

type PdfJsModule = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<PdfJsModule> | null = null;

interface PdfTextRun {
  str: string;
  transform: number[];
  width?: number;
  height?: number;
  fontName?: string;
}

function isPdfTextRun(item: unknown): item is PdfTextRun {
  if (typeof item !== 'object' || item === null) {
    return false;
  }
  const candidate = item as Partial<PdfTextRun>;
  return typeof candidate.str === 'string' && Array.isArray(candidate.transform);
}

const loadPdfJs = async (): Promise<PdfJsModule> => {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.js?url')]).then(
      ([pdfjsLib, workerUrlMod]) => {
        const workerSrc =
          typeof workerUrlMod === 'string' ? workerUrlMod : (workerUrlMod as { default: string }).default;
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
        return pdfjsLib;
      }
    );
  }
  return pdfjsPromise;
};

const MAX_PDF_IMPORT_PAGES = 20;
const PDF_PAGE_GAP_PX = 120;

export function normalizePdfFontFamily(rawFontName?: string): string {
  if (!rawFontName || typeof rawFontName !== 'string') {
    return 'Inter';
  }
  const trimmed = rawFontName.trim();
  // PDF.js emits synthetic internal font IDs like "g_d0_f1" or "g_font_1"
  if (!trimmed || /^g_(d\d+_f\d+|font_\d+)/i.test(trimmed)) {
    return 'Inter';
  }
  // Strip PDF embedded subset prefixes like "ABCDEE+Montserrat-Bold"
  const withoutSubset = trimmed.replace(/^[A-Z]{6}\+/, '');
  const baseFamily = withoutSubset.split(/[-_,]/)[0]?.trim();
  return baseFamily && baseFamily.length >= 2 ? baseFamily : 'Inter';
}

export function extractPdfFontSize(transform: number[], fallbackHeight?: number): number {
  if (Array.isArray(transform) && transform.length >= 4) {
    const scaleX = Math.hypot(Number(transform[0]) || 0, Number(transform[1]) || 0);
    const scaleY = Math.hypot(Number(transform[2]) || 0, Number(transform[3]) || 0);
    const computed = scaleY > 0.5 ? scaleY : scaleX;
    if (Number.isFinite(computed) && computed > 0.5) {
      return Math.max(8, Math.min(400, Math.round(computed * 10) / 10));
    }
  }
  const h = Number(fallbackHeight) || 16;
  return Math.max(8, Math.min(400, Math.round(h)));
}

export const importPdfAsArtboards = async (file: File): Promise<Artboard[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const pdfjsLib = await loadPdfJs();
        const typedarray = new Uint8Array(e.target?.result as ArrayBuffer);
        const pdf = await pdfjsLib.getDocument(typedarray).promise;
        const artboards: Artboard[] = [];
        const totalPages = Math.min(pdf.numPages, MAX_PDF_IMPORT_PAGES);
        let offsetX = 0;

        if (pdf.numPages > MAX_PDF_IMPORT_PAGES) {
          log.warn(
            `[pdfImport] PDF has ${pdf.numPages} pages; capping import at ${MAX_PDF_IMPORT_PAGES} pages to protect memory.`
          );
        }

        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 1.0 });

          const artboard: Artboard = {
            id: uuidv4(),
            name: `Page ${pageNum}`,
            x: offsetX,
            y: 0,
            width: viewport.width,
            height: viewport.height,
            backgroundColor: '#ffffff',
            layers: [],
          };
          offsetX += Math.round(viewport.width) + PDF_PAGE_GAP_PX;

          // Render full page to canvas to preserve images, vectors, and layout exactly
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport }).promise;
            const bgDataUrl = canvas.toDataURL('image/png');

            const bgLayer: ImageLayer = {
              id: uuidv4(),
              type: 'image',
              name: 'Original PDF (Visual Reference)',
              src: bgDataUrl,
              x: 0,
              y: 0,
              width: viewport.width,
              height: viewport.height,
              rotation: 0,
              opacity: 1,
              visible: true,
              locked: true, // Lock it so they don't accidentally move it
              cornerRadius: 0,
              blendMode: 'normal',
              flipX: false,
              flipY: false,
            };
            artboard.layers.push(bgLayer);
          }

          // Extract actual editable text content on top
          const textContent = await page.getTextContent();

          for (const rawItem of textContent.items) {
            if (!isPdfTextRun(rawItem) || rawItem.str.trim().length === 0) {
              continue;
            }

            const fontSize = extractPdfFontSize(rawItem.transform, rawItem.height);
            const textHeight = Math.max(fontSize, rawItem.height || fontSize * 1.2);

            const textLayer: TextLayer = {
              id: uuidv4(),
              type: 'text',
              name: rawItem.str.substring(0, 18),
              text: rawItem.str,
              x: rawItem.transform[4] || 0,
              y: viewport.height - (rawItem.transform[5] || 0) - textHeight, // Convert to top-left origin
              width: Math.max(20, rawItem.width || fontSize * rawItem.str.length * 0.6),
              height: textHeight,
              rotation: 0,
              opacity: 1,
              visible: true,
              locked: false,

              fontSize,
              fontFamily: normalizePdfFontFamily(rawItem.fontName),
              fontWeight: '400',
              fontStyle: 'normal',
              textDecoration: 'none',
              color: '#000000', // Basic fallback
              textAlign: 'left',
              letterSpacing: 0,
              lineHeight: 1.2,
              textTransform: 'none',
              blendMode: 'normal',
            };

            artboard.layers.push(textLayer);
          }

          artboards.push(artboard);
        }

        resolve(artboards);
      } catch (err) {
        log.error('PDF parsing error:', err);
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
};
