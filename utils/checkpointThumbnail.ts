import type { Artboard, ShapeLayer, TextLayer } from '../types';

/**
 * Generates an ultra-fast (< 2ms), CORS-safe lightweight visual thumbnail data URL
 * representing an artboard's layout (background, shapes, image blocks, and text lines)
 * for the Version History & Local Auto-Save Timeline.
 */
export function generateArtboardMiniThumbnail(
  artboard: Artboard | undefined,
  fallbackBg: string = '#121216',
  maxWidth: number = 144,
  maxHeight: number = 96
): string | undefined {
  if (!artboard || typeof document === 'undefined') {
    return undefined;
  }

  try {
    const abW = Math.max(1, artboard.width || 1080);
    const abH = Math.max(1, artboard.height || 1080);
    const scale = Math.min(maxWidth / abW, maxHeight / abH);
    const cw = Math.max(24, Math.round(abW * scale));
    const ch = Math.max(24, Math.round(abH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return undefined;
    }

    // Background
    ctx.fillStyle = artboard.backgroundColor || fallbackBg || '#121216';
    ctx.fillRect(0, 0, cw, ch);

    for (const layer of artboard.layers || []) {
      if (layer.visible === false) {
        continue;
      }
      const x = (layer.x || 0) * scale;
      const y = (layer.y || 0) * scale;
      const w = Math.max(2, (layer.width || 40) * scale);
      const h = Math.max(2, (layer.height || 24) * scale);

      ctx.save();
      ctx.globalAlpha = Math.max(0.05, Math.min(1, layer.opacity ?? 1));
      if (layer.rotation) {
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate((layer.rotation * Math.PI) / 180);
        ctx.translate(-(x + w / 2), -(y + h / 2));
      }

      if (layer.type === 'text') {
        const tl = layer as TextLayer;
        ctx.fillStyle = tl.color || '#ffffff';
        const barH = Math.max(2, Math.min(h * 0.65, (tl.fontSize || 32) * scale * 0.72));
        ctx.fillRect(x, y + (h - barH) / 2, Math.min(cw, w), barH);
      } else if (layer.type === 'image') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, h);
      } else {
        const sl = layer as ShapeLayer;
        ctx.fillStyle = sl.color && sl.color !== 'transparent' ? sl.color : 'rgba(255, 255, 255, 0.25)';
        if (sl.type === 'circle') {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, w, h);
        }
      }
      ctx.restore();
    }

    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  }
}

/**
 * Produces a lightweight deterministic fingerprint of artboards to avoid saving
 * redundant identical auto-save checkpoints.
 */
export function computeArtboardFingerprint(artboards: Artboard[] | undefined): string {
  if (!Array.isArray(artboards) || artboards.length === 0) {
    return 'empty';
  }
  return artboards
    .map((ab) => {
      const layerSig = (ab.layers || [])
        .map(
          (l) =>
            `${l.id}:${l.type}:${Math.round(l.x)}:${Math.round(l.y)}:${Math.round(l.width || 0)}:${Math.round(l.height || 0)}:${l.visible === false ? 0 : 1}:${l.type === 'text' ? (l as TextLayer).text?.slice(0, 12) : ''}`
        )
        .join(',');
      return `${ab.id}:${ab.backgroundColor || ''}:${ab.width}x${ab.height}[${layerSig}]`;
    })
    .join('|');
}
