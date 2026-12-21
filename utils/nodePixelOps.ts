/**
 * Real Client-Side 2D Canvas Pixel Operations for Kreathief Node Graph Edit Nodes.
 * Safely degrades to pass-through in non-browser/jsdom test environments.
 */

function canUseBrowserCanvas(): boolean {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return false;
  }
  const isVitest = typeof process !== 'undefined' && Boolean(process.env?.VITEST || process.env?.NODE_ENV === 'test');
  return !isVitest;
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export async function bakeImageFilterToDataUrl(
  src: string,
  filters: {
    brightness?: number;
    contrast?: number;
    saturation?: number;
    hue?: number;
    blur?: number;
    sepia?: number;
    grayscale?: number;
  }
): Promise<string> {
  if (!src || !canUseBrowserCanvas()) {
    return src;
  }
  const img = await loadCanvasImage(src);
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    return src;
  }
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return src;
  }

  const filterParts = [
    `brightness(${filters.brightness ?? 100}%)`,
    `contrast(${filters.contrast ?? 100}%)`,
    `saturate(${filters.saturation ?? 100}%)`,
    filters.hue ? `hue-rotate(${filters.hue}deg)` : '',
    filters.blur ? `blur(${filters.blur}px)` : '',
    filters.sepia ? `sepia(${filters.sepia}%)` : '',
    filters.grayscale ? `grayscale(${filters.grayscale}%)` : '',
  ].filter(Boolean);

  ctx.filter = filterParts.join(' ');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return src;
  }
}

export async function bakeResizeToDataUrl(
  src: string,
  targetWidth: number,
  targetHeight: number,
  fit: 'cover' | 'contain' | 'fill' = 'cover'
): Promise<string> {
  if (!src || !canUseBrowserCanvas()) {
    return src;
  }
  const img = await loadCanvasImage(src);
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    return src;
  }
  const w = Math.max(16, Math.min(2048, Math.round(targetWidth || 1080)));
  const h = Math.max(16, Math.min(2048, Math.round(targetHeight || 1080)));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return src;
  }

  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = w / h;
  if (fit === 'fill') {
    ctx.drawImage(img, 0, 0, w, h);
  } else if (fit === 'contain') {
    const drawW = srcRatio > dstRatio ? w : h * srcRatio;
    const drawH = srcRatio > dstRatio ? w / srcRatio : h;
    ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
  } else {
    const drawW = srcRatio > dstRatio ? h * srcRatio : w;
    const drawH = srcRatio > dstRatio ? h : w / srcRatio;
    ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
  }
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return src;
  }
}

export async function bakeTextOverlayToDataUrl(
  src: string,
  overlay: {
    text?: string;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: string;
    color?: string;
    x?: number;
    y?: number;
    textAlign?: CanvasTextAlign;
    shadow?: boolean;
    stroke?: boolean;
  }
): Promise<string> {
  if (!src || !canUseBrowserCanvas()) {
    return src;
  }
  const img = await loadCanvasImage(src);
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    return src;
  }
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return src;
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const label = String(overlay.text || '').trim();
  if (label) {
    const size = Math.max(18, Math.round((overlay.fontSize ?? 72) * (canvas.width / 1080)));
    ctx.font = `${overlay.fontWeight || '900'} ${size}px "${overlay.fontFamily || 'Inter'}", sans-serif`;
    ctx.textAlign = overlay.textAlign || 'center';
    ctx.textBaseline = 'middle';
    const px = Math.round(((overlay.x ?? 50) / 100) * canvas.width);
    const py = Math.round(((overlay.y ?? 50) / 100) * canvas.height);

    if (overlay.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = Math.round(size * 0.25);
      ctx.shadowOffsetY = Math.round(size * 0.08);
    }
    if (overlay.stroke) {
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = Math.max(2, Math.round(size * 0.08));
      ctx.strokeText(label, px, py);
    }
    ctx.fillStyle = overlay.color || '#FFFFFF';
    ctx.fillText(label, px, py);
  }

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return src;
  }
}
