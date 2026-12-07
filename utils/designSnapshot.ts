/**
 * Design Snapshot — flattens a Layer[] stack to a downscaled JPEG data URL.
 *
 * This is the AI critic's eyes: a deliberately simplified re-implementation
 * of the canvas painter (rects, ellipses, paths, gradients, text, images)
 * good enough for a VLM to judge hierarchy, spacing, contrast and composition
 * without mounting the live editor DOM.
 */
import { Layer, TextLayer, Gradient } from '../types';
import { renderMultilineText } from './textRendering';
import { fontManager } from '../services/fontManager';

const BLENDABLE: Record<string, GlobalCompositeOperation> = {
  multiply: 'multiply',
  screen: 'screen',
  overlay: 'overlay',
  darken: 'darken',
  lighten: 'lighten',
};

function loadImage(src: string, timeoutMs = 5000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), timeoutMs);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function toCanvasGradient(ctx: CanvasRenderingContext2D, grad: Gradient, w: number, h: number): CanvasGradient | null {
  if (!grad || !Array.isArray(grad.colors) || grad.colors.length === 0) {
    return null;
  }
  const norm = (p: number) => (p > 1 ? p / 100 : p);
  let canvasGrad: CanvasGradient;
  if (grad.type === 'radial') {
    canvasGrad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) / 2);
  } else {
    const angleRad = ((grad.angle ?? 180) * Math.PI) / 180;
    const len = Math.abs(w * Math.cos(angleRad)) + Math.abs(h * Math.sin(angleRad));
    const cx = w / 2;
    const cy = h / 2;
    const dx = (Math.cos(angleRad) * len) / 2;
    const dy = (Math.sin(angleRad) * len) / 2;
    canvasGrad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
  }
  for (const stop of grad.colors) {
    try {
      canvasGrad.addColorStop(Math.max(0, Math.min(1, norm(stop.position))), stop.color);
    } catch (_e) {
      /* invalid stop — skip */
    }
  }
  return canvasGrad;
}

function traceShapePath(ctx: CanvasRenderingContext2D, type: string, w: number, h: number, radius: number) {
  ctx.beginPath();
  if (type === 'circle' || type === 'ellipse') {
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (type === 'triangle') {
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
  } else if (w > 0 && h > 0 && radius > 0 && typeof (ctx as any).roundRect === 'function') {
    (ctx as any).roundRect(0, 0, w, h, Math.min(radius, w / 2, h / 2));
  } else {
    ctx.rect(0, 0, w, h);
  }
}

async function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  preloadedImages?: Map<string, HTMLImageElement | null>
) {
  const anyLayer = layer as any;
  const w = anyLayer.width || 0;
  const h = anyLayer.height || 0;
  if (w <= 0 || h <= 0) {
    return;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, anyLayer.opacity ?? 1));
  const blend = BLENDABLE[anyLayer.blendMode as string];
  if (blend) {
    ctx.globalCompositeOperation = blend;
  }

  // Pivot transform: translate to center, rotate, draw from top-left origin.
  ctx.translate((anyLayer.x || 0) + w / 2, (anyLayer.y || 0) + h / 2);
  const rotation = (Number(anyLayer.rotation) || 0) * (Math.PI / 180);
  if (rotation) {
    ctx.rotate(rotation);
  }
  ctx.translate(-w / 2, -h / 2);

  if (layer.type === 'text') {
    const textLayer = layer as TextLayer;
    try {
      renderMultilineText(ctx, textLayer);
    } catch (_e) {
      ctx.fillStyle = textLayer.color || '#000';
      ctx.font = `${textLayer.fontSize || 24}px sans-serif`;
      ctx.fillText(String(textLayer.text || '').slice(0, 80), 0, 0);
    }
  } else if (layer.type === 'image') {
    const src = anyLayer.src || '';
    const img = preloadedImages && preloadedImages.has(src) ? preloadedImages.get(src) : await loadImage(src);
    if (img) {
      ctx.save();
      if (anyLayer.flipX || anyLayer.flipY) {
        ctx.translate(anyLayer.flipX ? w : 0, anyLayer.flipY ? h : 0);
        ctx.scale(anyLayer.flipX ? -1 : 1, anyLayer.flipY ? -1 : 1);
      }
      // Preserve natural aspect ratio via cover-crop when non-cutout background proportions differ
      const iw = img.naturalWidth || img.width || w;
      const ih = img.naturalHeight || img.height || h;
      const isCutout = anyLayer.aiProvenance?.role === 'hero-cutout';
      if (!isCutout && iw > 0 && ih > 0 && Math.abs(iw / ih - w / h) > 0.08) {
        const scaleRatio = Math.max(w / iw, h / ih);
        const sw = w / scaleRatio;
        const sh = h / scaleRatio;
        const sx = Math.max(0, (iw - sw) / 2);
        const sy = Math.max(0, (ih - sh) / 2);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      } else {
        ctx.drawImage(img, 0, 0, w, h);
      }
      ctx.restore();
    } else {
      // Visible "asset missing" placeholder so the critic can flag it.
      ctx.fillStyle = 'rgba(120,120,130,0.35)';
      ctx.fillRect(0, 0, w, h);
    }
  } else if (layer.type === 'path' && anyLayer.pathData) {
    try {
      const path = new Path2D(anyLayer.pathData);
      const fill = anyLayer.gradient ? toCanvasGradient(ctx, anyLayer.gradient, w, h) : anyLayer.color;
      if (fill) {
        ctx.fillStyle = fill as string | CanvasGradient;
        ctx.fill(path);
      }
    } catch (_e) {
      /* unparseable path — skip */
    }
  } else {
    // Shapes: rectangle / circle / everything else as rounded box.
    const radius = typeof anyLayer.cornerRadius === 'number' ? anyLayer.cornerRadius : 0;
    traceShapePath(ctx, layer.type, w, h, radius);
    const gradient = anyLayer.gradient || anyLayer.backgroundGradient;
    const fill = gradient ? toCanvasGradient(ctx, gradient, w, h) : anyLayer.fill || anyLayer.color;
    if (fill) {
      ctx.fillStyle = fill as string | CanvasGradient;
      ctx.fill();
    }
    const stroke = anyLayer.stroke;
    if (stroke && typeof stroke.width === 'number' && stroke.width > 0 && stroke.color) {
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Render a layer stack to a JPEG data URL (longest edge ≈ maxSide px).
 * Async because images must decode before painting.
 */
export async function renderLayersToDataUrl(
  layers: Layer[],
  canvasWidth: number,
  canvasHeight: number,
  options: { maxSide?: number; background?: string } = {}
): Promise<string> {
  const maxSide = options.maxSide ?? 640;
  const scale = Math.min(1, maxSide / Math.max(canvasWidth, canvasHeight, 1));
  const outW = Math.max(1, Math.round(canvasWidth * scale));
  const outH = Math.max(1, Math.round(canvasHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('[DesignSnapshot] 2D context unavailable');
  }

  ctx.fillStyle = options.background || '#ffffff';
  ctx.fillRect(0, 0, outW, outH);

  // Preflight web fonts to ensure canvas snapshot text uses exact loaded typography
  try {
    await fontManager.loadFontsForLayers(layers);
    await (document as any).fonts?.ready;
  } catch (_e) {}

  const ordered = [...layers]
    .filter((l) => (l as any).visible !== false)
    .sort((a, b) => ((a as any).zIndex ?? 0) - ((b as any).zIndex ?? 0));

  // Preload all unique image layer sources concurrently to avoid sequential decode waterfalls
  const uniqueSrcs = Array.from(
    new Set(
      ordered
        .filter((l) => l.type === 'image' && typeof (l as any).src === 'string' && (l as any).src.length > 0)
        .map((l) => (l as any).src as string)
    )
  );
  const preloadedImages = new Map<string, HTMLImageElement | null>();
  if (uniqueSrcs.length > 0) {
    const loaded = await Promise.all(uniqueSrcs.map((s) => loadImage(s, 4500)));
    uniqueSrcs.forEach((s, i) => preloadedImages.set(s, loaded[i]));
  }

  ctx.scale(scale, scale);
  for (const layer of ordered) {
    try {
      await drawLayer(ctx, layer, preloadedImages);
    } catch (_e) {
      /* one bad layer must not lose the whole snapshot */
    }
  }

  return canvas.toDataURL('image/jpeg', 0.82);
}

/**
 * Pixel-true backdrop luminance sampler for text legibility verification.
 * Renders all non-text layers to a compact offscreen canvas and computes mean WCAG
 * relative luminance directly under each text layer's bounding box.
 */
export async function sampleBackdropLuminanceForTextBoxes(
  layers: Layer[],
  canvasWidth: number,
  canvasHeight: number,
  background?: string
): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  if (typeof document === 'undefined') {
    return result;
  }
  const textLayers = layers.filter((l) => l.type === 'text' && (l as any).visible !== false);
  if (textLayers.length === 0) {
    return result;
  }

  const maxSide = 256;
  const scale = Math.min(1, maxSide / Math.max(canvasWidth, canvasHeight, 1));
  const outW = Math.max(1, Math.round(canvasWidth * scale));
  const outH = Math.max(1, Math.round(canvasHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return result;
  }

  ctx.fillStyle = background || '#09090b';
  ctx.fillRect(0, 0, outW, outH);

  const nonText = layers
    .filter((l) => l.type !== 'text' && (l as any).visible !== false)
    .sort((a, b) => ((a as any).zIndex ?? 0) - ((b as any).zIndex ?? 0));

  const uniqueSrcs = Array.from(
    new Set(
      nonText
        .filter((l) => l.type === 'image' && typeof (l as any).src === 'string' && (l as any).src.length > 0)
        .map((l) => (l as any).src as string)
    )
  );
  const preloaded = new Map<string, HTMLImageElement | null>();
  if (uniqueSrcs.length > 0) {
    const imgs = await Promise.all(uniqueSrcs.map((s) => loadImage(s, 3000)));
    uniqueSrcs.forEach((s, i) => preloaded.set(s, imgs[i]));
  }

  ctx.save();
  ctx.scale(scale, scale);
  for (const layer of nonText) {
    try {
      await drawLayer(ctx, layer, preloaded);
    } catch (_e) {}
  }
  ctx.restore();

  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };

  for (const tl of textLayers) {
    try {
      const rx = Math.max(0, Math.min(outW - 1, Math.floor((tl.x || 0) * scale)));
      const ry = Math.max(0, Math.min(outH - 1, Math.floor((tl.y || 0) * scale)));
      const rw = Math.max(1, Math.min(outW - rx, Math.ceil((tl.width || 40) * scale)));
      const rh = Math.max(1, Math.min(outH - ry, Math.ceil((tl.height || 24) * scale)));
      const data = ctx.getImageData(rx, ry, rw, rh).data;
      let lumSum = 0;
      const count = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        lumSum += 0.2126 * lin(data[i]) + 0.7152 * lin(data[i + 1]) + 0.0722 * lin(data[i + 2]);
      }
      if (count > 0) {
        result.set(tl.id, lumSum / count);
      }
    } catch {
      // Tainted canvas (CORS) — skip pixel sampling for this layer
    }
  }
  return result;
}
