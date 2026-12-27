/**
 * Real Client-Side 2D Canvas Pixel Operations & Credit Estimator for Kreathief Node Graph.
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

export async function bakeCompositeLayersToDataUrl(
  baseSrc: string,
  overlaySrc: string,
  blendMode: GlobalCompositeOperation = 'source-over',
  opacity = 1
): Promise<string> {
  if (!baseSrc && !overlaySrc) {
    return '';
  }
  if (!overlaySrc) {
    return baseSrc;
  }
  if (!baseSrc) {
    return overlaySrc;
  }
  if (!canUseBrowserCanvas()) {
    return overlaySrc;
  }
  const [baseImg, overImg] = await Promise.all([loadCanvasImage(baseSrc), loadCanvasImage(overlaySrc)]);
  if (!baseImg) {
    return overlaySrc;
  }
  if (!overImg) {
    return baseSrc;
  }
  const w = Math.max(baseImg.naturalWidth, overImg.naturalWidth, 512);
  const h = Math.max(baseImg.naturalHeight, overImg.naturalHeight, 512);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return baseSrc;
  }

  ctx.drawImage(baseImg, 0, 0, w, h);
  ctx.save();
  ctx.globalCompositeOperation = (blendMode as string) === 'normal' ? 'source-over' : blendMode;
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
  const ratio = Math.min(w / overImg.naturalWidth, h / overImg.naturalHeight);
  const drawW = overImg.naturalWidth * ratio;
  const drawH = overImg.naturalHeight * ratio;
  ctx.drawImage(overImg, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
  ctx.restore();

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return baseSrc;
  }
}

import { getFalModelCreditCost } from '../config/creditCosts';

const NODE_CREDIT_COSTS: Record<string, number> = {
  'ai-flux': 2,
  'ai-gemini': 2,
  'ai-recraft': 2,
  'ai-inpaint': 2,
  'bg-remove': 1,
  upscale: 1,
  vectorize: 1,
  'mockup-product': 1,
  'mockup-scene': 2,
  'cinema-video': 65,
  'start-end-bridge': 65,
  'video-edit-o1': 65,
  'talking-presenter': 65,
  'video-dub': 57,
};

/**
 * Estimates total AI credit cost for the active graph, excluding bypassed and 0-credit local nodes.
 * For dynamic model-backed cinema/avatar/dubbing nodes, resolves exact model-tier credit costs from settings.
 */
export function estimateNodeGraphCredits(
  nodes: Array<{ type: string; bypassed?: boolean; settings?: Record<string, unknown> }>
): number {
  let total = 0;
  for (const node of nodes) {
    if (node.bypassed) {
      continue;
    }
    if (
      (node.type === 'cinema-video' || node.type === 'start-end-bridge' || node.type === 'video-edit-o1') &&
      typeof node.settings?.model === 'string' &&
      node.settings.model.trim()
    ) {
      total += getFalModelCreditCost(node.settings.model);
      continue;
    }
    if (node.type === 'talking-presenter') {
      const avatarModel =
        typeof node.settings?.model === 'string' && node.settings.model.trim()
          ? node.settings.model
          : 'fal-ai/bytedance/omnihuman';
      let cost = getFalModelCreditCost(avatarModel);
      const hasInlineScript = typeof node.settings?.script === 'string' && node.settings.script.trim().length > 0;
      const hasInlineAudio = typeof node.settings?.audioUrl === 'string' && node.settings.audioUrl.trim().length > 0;
      if (hasInlineScript && !hasInlineAudio) {
        const voiceModel =
          typeof node.settings?.voiceModel === 'string' && node.settings.voiceModel.trim()
            ? node.settings.voiceModel
            : 'fal-ai/minimax/speech-02-turbo';
        cost += getFalModelCreditCost(voiceModel);
      }
      total += cost;
      continue;
    }
    if (node.type === 'video-dub') {
      const skipWhisper =
        typeof node.settings?.sourceScript === 'string' && node.settings.sourceScript.trim().length > 0;
      const voiceModel =
        typeof node.settings?.voiceModel === 'string' && node.settings.voiceModel.trim()
          ? node.settings.voiceModel
          : 'fal-ai/elevenlabs/tts/multilingual-v2';
      const lipSyncModel =
        typeof node.settings?.lipSyncModel === 'string' && node.settings.lipSyncModel.trim()
          ? node.settings.lipSyncModel
          : 'fal-ai/sync-lipsync/v2';
      total +=
        (skipWhisper ? 0 : getFalModelCreditCost('fal-ai/whisper')) +
        getFalModelCreditCost(voiceModel) +
        getFalModelCreditCost(lipSyncModel);
      continue;
    }
    total += NODE_CREDIT_COSTS[node.type] ?? 0;
  }
  return total;
}
