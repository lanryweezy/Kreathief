/**
 * Signature Style Finishing Engine
 *
 * When a brief explicitly asks for a 2027 signature style (Bedazzled, Mixed Media, Photo Collage,
 * Lo-Fi Dither / Xerox, ...), the agent executes that style's finishing spec on the generated
 * layout instead of only describing it: rhinestone headline, baked print FX on photos, torn hero
 * photo with paper rim, and Collage Kit tape / staple overlays pinned to it.
 */
import type { ImageLayer, Layer, TextLayer } from '../types';
import type { DesignStyleEntry, StyleFinishingSpec } from './designStyleDatabase';
import { COLLAGE_KIT_PACK } from '../constants/collageKitPack';
import { defaultGemPitchForFontSize } from '../utils/rhinestoneFilter';
import { generateLayerId } from '../utils/layers/layerUtils';

type OverlayKind = NonNullable<StyleFinishingSpec['overlays']>[number];

const OVERLAY_ASSET: Record<OverlayKind, string> = {
  tape: 'ck-masking-tape',
  washi: 'ck-washi-stripes',
  staple: 'ck-staple',
  pin: 'ck-push-pin',
};

function svgDataUri(assetId: string): string | null {
  const item = COLLAGE_KIT_PACK.items.find((i) => i.id === assetId);
  return item ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(item.svgData)}` : null;
}

function seedFromId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  }
  return (h >>> 0) % 100000;
}

function hexLuminance(color: unknown): number | null {
  if (typeof color !== 'string') {
    return null;
  }
  const m = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) {
    return null;
  }
  const hex =
    m[1]!.length === 3
      ? m[1]!
          .split('')
          .map((c) => c + c)
          .join('')
      : m[1]!;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function isPhotographic(layer: Layer): layer is ImageLayer {
  if (layer.type !== 'image') {
    return false;
  }
  const src = String((layer as ImageLayer).src || '');
  const name = String(layer.name || '').toLowerCase();
  return !src.startsWith('data:image/svg') && !/logo|icon|badge|sticker|qr/.test(name);
}

function overlayLayer(
  kind: OverlayKind,
  rect: { x: number; y: number; width: number; height: number; rotation: number }
): ImageLayer | null {
  const src = svgDataUri(OVERLAY_ASSET[kind]);
  if (!src) {
    return null;
  }
  return {
    id: generateLayerId('image'),
    type: 'image',
    name: `Collage ${kind.charAt(0).toUpperCase()}${kind.slice(1)}`,
    src,
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    rotation: rect.rotation,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    aiProvenance: { source: 'procedural', role: 'collage-overlay' },
  } as ImageLayer;
}

function buildOverlays(hero: ImageLayer, kinds: OverlayKind[]): ImageLayer[] {
  const out: ImageLayer[] = [];
  const cx = hero.x + hero.width / 2;
  for (const kind of kinds) {
    if (kind === 'tape') {
      const w = Math.max(90, Math.min(260, hero.width * 0.32));
      const h = w * 0.28;
      for (const [cornerX, rotation] of [
        [hero.x, -38],
        [hero.x + hero.width, 38],
      ] as const) {
        const layer = overlayLayer('tape', { x: cornerX - w / 2, y: hero.y - h / 2, width: w, height: h, rotation });
        if (layer) {
          out.push(layer);
        }
      }
    } else if (kind === 'washi') {
      const w = Math.max(110, Math.min(300, hero.width * 0.42));
      const h = w * 0.26;
      const layer = overlayLayer('washi', { x: cx - w / 2, y: hero.y - h * 0.55, width: w, height: h, rotation: -4 });
      if (layer) {
        out.push(layer);
      }
    } else if (kind === 'staple') {
      const w = Math.max(40, Math.min(90, hero.width * 0.14));
      const h = w * 0.3;
      const layer = overlayLayer('staple', {
        x: hero.x + hero.width * 0.78 - w / 2,
        y: hero.y + h * 0.4,
        width: w,
        height: h,
        rotation: 6,
      });
      if (layer) {
        out.push(layer);
      }
    } else if (kind === 'pin') {
      const s = Math.max(28, Math.min(64, hero.width * 0.1));
      const layer = overlayLayer('pin', { x: cx - s / 2, y: hero.y - s * 0.35, width: s, height: s, rotation: 0 });
      if (layer) {
        out.push(layer);
      }
    }
  }
  return out;
}

export interface SignatureFinishingResult {
  layers: Layer[];
  notes: string[];
}

/** Collage Kit overlays (tape corners, washi strip, staple, pin) positioned on an image layer. */
export function buildCollageOverlaysForImage(image: ImageLayer, kinds: OverlayKind[]): ImageLayer[] {
  return buildOverlays(image, kinds);
}

export function applySignatureStyleFinishing(
  layers: Layer[],
  style: DesignStyleEntry,
  canvasSize: { width: number; height: number }
): SignatureFinishingResult {
  const spec = style.artDirection?.finishing;
  if (!spec) {
    return { layers, notes: [] };
  }
  const notes: string[] = [];
  let next = layers.map((l) => l);
  const canvasArea = Math.max(1, canvasSize.width * canvasSize.height);

  // 1. Rhinestone / crystal pave headline
  if (spec.headlineSurface) {
    const headline = next
      .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
      .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0))[0];
    if (headline && (headline.fontSize || 0) >= 24) {
      const luminance = hexLuminance(headline.color);
      const needsBrightFill = spec.headlineSurface === 'rhinestone' && (luminance === null || luminance < 0.22);
      next = next.map((l) =>
        l.id === headline.id
          ? ({
              ...l,
              ...(needsBrightFill ? { color: style.palette.primary, gradient: undefined } : {}),
              fontWeight: '900',
              surfaceEffect: {
                enabled: true,
                preset: spec.headlineSurface!,
                intensity: 1.1,
                scale: defaultGemPitchForFontSize(headline.fontSize),
              },
            } as Layer)
          : l
      );
      notes.push(`${style.name}: set "${String(headline.text || '').slice(0, 24)}" in rhinestone pave.`);
    }
  }

  // Photographic images: background (>= 85% of the canvas) vs hero (largest of the rest)
  const photos = next.filter(isPhotographic);
  const isBackground = (l: ImageLayer) => (l.width * l.height) / canvasArea >= 0.85;
  const hero = photos.filter((l) => !isBackground(l)).sort((a, b) => b.width * b.height - a.width * a.height)[0];

  // 2. Baked lo-fi print simulation on every photo
  if (spec.imagePrintEffect && photos.length > 0) {
    const ids = new Set(photos.map((p) => p.id));
    next = next.map((l) =>
      ids.has(l.id)
        ? ({ ...l, printEffect: { enabled: true, seed: seedFromId(l.id), ...spec.imagePrintEffect } } as Layer)
        : l
    );
    notes.push(`${style.name}: rendered ${photos.length} photo(s) as ${spec.imagePrintEffect.mode} print.`);
  }

  // 3. Torn hero photo + 4. Collage Kit overlays pinned to it
  if (hero && (spec.imageTornEdge || spec.overlays?.length)) {
    const heroIndex = next.findIndex((l) => l.id === hero.id);
    let heroLayer = next[heroIndex] as ImageLayer;
    if (spec.imageTornEdge) {
      heroLayer = {
        ...heroLayer,
        tornEdge: { enabled: true, seed: seedFromId(hero.id), ...spec.imageTornEdge },
        rotation: heroLayer.rotation ? heroLayer.rotation : seedFromId(hero.id) % 2 === 0 ? -2.5 : 2.5,
        shadow: undefined,
      };
      next[heroIndex] = heroLayer;
      notes.push(`${style.name}: tore the hero photo edge with a paper rim.`);
    }
    if (spec.overlays?.length) {
      const overlays = buildOverlays(heroLayer, spec.overlays);
      if (overlays.length > 0) {
        next = [...next.slice(0, heroIndex + 1), ...overlays, ...next.slice(heroIndex + 1)];
        notes.push(`${style.name}: pinned the hero with ${spec.overlays.join(' + ')}.`);
      }
    }
  }

  return { layers: next, notes };
}
