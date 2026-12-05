/// <reference lib="webworker" />

/**
 * Export Worker
 * Offloads raster canvas rendering, unified vector/print PDF compilation,
 * and multi-artboard ZIP bundling off the main thread.
 */
import JSZip from 'jszip';
import { compileArtboardsToVectorPdf } from '../services/pdf/vectorPdfEngine';
import { getShapeDefinition, isRegistryPolygonShape, parseShapePolygonPoints } from '../utils/layers/shapeRegistry';
import { resolveTextLines } from '../utils/textRendering';

export type ExportWorkerPayload = {
  id: string;
  action: 'RENDER_PDF' | 'RENDER_CANVAS' | 'GENERATE_ZIP';
  artboards: any[];
  options: any;
};

function createWorkerCanvas(width: number, height: number): OffscreenCanvas | HTMLCanvasElement {
  const safeW = Math.max(1, Math.round(width || 1));
  const safeH = Math.max(1, Math.round(height || 1));
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(safeW, safeH);
  }
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = safeW;
    canvas.height = safeH;
    return canvas;
  }
  throw new Error('No 2D canvas surface available in export worker');
}

async function canvasToBlob(
  canvas: OffscreenCanvas | HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  if ('convertToBlob' in canvas && typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type: mimeType, quality });
  }
  return new Promise<Blob>((resolve, reject) => {
    (canvas as HTMLCanvasElement).toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to encode canvas to Blob'));
        }
      },
      mimeType,
      quality
    );
  });
}

async function renderArtboardToBlob(artboard: any, options: any = {}): Promise<Blob> {
  const scale = typeof options.scale === 'number' && options.scale > 0 ? options.scale : 1;
  const width = Math.max(1, Math.round((options.width || artboard?.width || 1080) * scale));
  const height = Math.max(1, Math.round((options.height || artboard?.height || 1080) * scale));
  const format = String(options.format || 'png').toLowerCase();
  const mimeType =
    format === 'jpeg' || format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  const quality = typeof options.quality === 'number' ? Math.max(0.1, Math.min(1, options.quality)) : 0.92;

  const canvas = createWorkerCanvas(width, height);
  const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
  if (!ctx) {
    throw new Error('Failed to acquire 2D context in export worker');
  }

  ctx.save();
  ctx.scale(scale, scale);

  const bg =
    options.backgroundColor || artboard?.backgroundColor || (options.background === false ? 'transparent' : '#ffffff');
  if (bg && bg !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width / scale, height / scale);
  }

  const layers: any[] = Array.isArray(artboard?.layers) ? artboard.layers : [];
  const layerMap = new Map<string, any>();
  const referencedMaskIds = new Set<string>();
  for (const l of layers) {
    if (l?.id) {
      layerMap.set(l.id, l);
    }
    if (l?.maskLayerId) {
      referencedMaskIds.add(l.maskLayerId);
    }
  }

  const isHidden = (layer: any): boolean => {
    if (!layer || layer.visible === false || layer.isMasking || referencedMaskIds.has(layer.id)) {
      return true;
    }
    const visited = new Set<string>([layer.id]);
    let pid = layer.groupId;
    while (pid && !visited.has(pid)) {
      visited.add(pid);
      const parent = layerMap.get(pid);
      if (!parent) {
        break;
      }
      if (parent.visible === false) {
        return true;
      }
      pid = parent.groupId;
    }
    return false;
  };

  for (const layer of layers) {
    if (layer.type === 'group' || layer.isGroup || layer.type === 'adjustment' || isHidden(layer)) {
      continue;
    }

    const x = layer.x || 0;
    const y = layer.y || 0;
    const w = layer.width || 0;
    const h = layer.height || 0;
    const rawType = String(layer.type || 'rectangle').toLowerCase();
    const shapeType = String(layer.shapeType || rawType).toLowerCase();

    ctx.save();
    ctx.globalAlpha = typeof layer.opacity === 'number' ? Math.max(0, Math.min(1, layer.opacity)) : 1;

    if (layer.rotation) {
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate((layer.rotation * Math.PI) / 180);
      ctx.translate(-(x + w / 2), -(y + h / 2));
    }

    if (rawType === 'text') {
      const fontSize = layer.fontSize || 16;
      const lineHeight = fontSize * (layer.lineHeight || 1.2);
      ctx.font = `${layer.fontStyle || 'normal'} ${layer.fontWeight || 400} ${fontSize}px ${layer.fontFamily || 'sans-serif'}`;
      ctx.fillStyle = typeof layer.fill === 'string' ? layer.fill : layer.color || '#000000';
      ctx.textBaseline = 'top';
      ctx.textAlign = (layer.textAlign as CanvasTextAlign) || 'left';
      const lines = resolveTextLines(layer, (t) => ctx.measureText(t).width);
      const tx = layer.textAlign === 'center' ? x + w / 2 : layer.textAlign === 'right' ? x + w : x;
      lines.forEach((line, idx) => {
        ctx.fillText(line, tx, y + idx * lineHeight);
      });
    } else if (rawType === 'image' && (layer.src || layer.imageUrl)) {
      try {
        const res = await fetch(layer.src || layer.imageUrl);
        if (res.ok) {
          const imgBlob = await res.blob();
          const bitmap = await createImageBitmap(imgBlob);
          try {
            ctx.drawImage(bitmap, x, y, w, h);
          } finally {
            bitmap.close();
          }
        }
      } catch {
        // Skip unreachable image gracefully
      }
    } else {
      const fillColor =
        typeof layer.fill === 'string' ? layer.fill : layer.color || layer.fill?.stops?.[0]?.color || '#000000';
      ctx.fillStyle = fillColor;
      const isEllipse =
        rawType === 'circle' || rawType === 'ellipse' || shapeType === 'circle' || shapeType === 'ellipse';
      const polygonType = isRegistryPolygonShape(shapeType)
        ? shapeType
        : isRegistryPolygonShape(rawType)
          ? rawType
          : null;

      if (isEllipse) {
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (layer.pathData && typeof Path2D !== 'undefined') {
        ctx.save();
        ctx.translate(x, y);
        ctx.fill(new Path2D(layer.pathData));
        ctx.restore();
      } else if (polygonType) {
        const clipPath = getShapeDefinition(polygonType);
        const pts = clipPath ? parseShapePolygonPoints(clipPath, w, h, false) : [];
        if (pts.length >= 3) {
          ctx.beginPath();
          pts.forEach((pt, idx) => {
            if (idx === 0) {
              ctx.moveTo(x + pt.x, y + pt.y);
            } else {
              ctx.lineTo(x + pt.x, y + pt.y);
            }
          });
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.fillRect(x, y, w, h);
      }
    }

    ctx.restore();
  }

  ctx.restore();
  return canvasToBlob(canvas, mimeType, quality);
}

/**
 * Executes an ExportWorkerPayload job and returns a real binary Blob (PNG/JPEG/WebP, PDF, or ZIP).
 */
export async function handleExportWorkerJob(payload: ExportWorkerPayload): Promise<Blob> {
  const { action, artboards = [], options = {} } = payload;

  if (action === 'RENDER_CANVAS') {
    const target = artboards[0] || {
      width: options.width || 1080,
      height: options.height || 1080,
      backgroundColor: options.backgroundColor || '#ffffff',
      layers: [],
    };
    return renderArtboardToBlob(target, options);
  }

  if (action === 'RENDER_PDF') {
    const pages =
      artboards.length > 0
        ? artboards
        : [
            {
              width: options.width || 1080,
              height: options.height || 1080,
              backgroundColor: options.backgroundColor || '#ffffff',
              layers: [],
            },
          ];
    return compileArtboardsToVectorPdf(pages, options.backgroundColor || '#ffffff', {
      bleed: options.bleed ?? 0,
      cropMarks: options.cropMarks ?? false,
      colorProfile: options.colorProfile ?? 'sRGB',
      quality: options.quality ?? 'print',
      fileName: options.fileName || 'design',
      unitScale: options.unitScale,
      customFontBytes: options.customFontBytes,
      resolveLocalFonts: options.resolveLocalFonts ?? true,
      slugText: options.slugText,
    });
  }

  if (action === 'GENERATE_ZIP') {
    const zip = new JSZip();
    const format = String(options.format || 'png').toLowerCase();
    const ext =
      format === 'pdf' ? 'pdf' : format === 'jpeg' || format === 'jpg' ? 'jpg' : format === 'webp' ? 'webp' : 'png';

    for (let i = 0; i < artboards.length; i++) {
      const ab = artboards[i];
      const safeName =
        String(ab?.name || `artboard-${i + 1}`)
          .replace(/[^a-z0-9-_]+/gi, '_')
          .replace(/^_+|_+$/g, '') || `artboard-${i + 1}`;
      const blob =
        format === 'pdf'
          ? await compileArtboardsToVectorPdf([ab], options.backgroundColor || ab?.backgroundColor || '#ffffff', {
              ...options,
              fileName: safeName,
            })
          : await renderArtboardToBlob(ab, options);
      zip.file(`${safeName}.${ext}`, await blob.arrayBuffer());
    }

    return zip.generateAsync({ type: 'blob' });
  }

  throw new Error(`Unsupported export worker action: ${String(action)}`);
}

if (typeof self !== 'undefined' && typeof (self as any).postMessage === 'function') {
  self.onmessage = async (e: MessageEvent<ExportWorkerPayload>) => {
    const { id } = e.data;

    try {
      const resultBlob = await handleExportWorkerJob(e.data);
      self.postMessage({ id, status: 'SUCCESS', payload: resultBlob });
    } catch (err: any) {
      self.postMessage({ id, status: 'ERROR', error: err?.message || 'Export worker failed' });
    }
  };
}
