/**
 * Cutout Grounding Engine (Pillar 3, Items 22 & 23)
 *
 * Zero-cost ($0), instant (<5ms) studio realism for human and 3D prop cutouts:
 *  1. 1-Click Auto Contact Shadow & Floor Grounding:
 *     Generates a realistic dual-layer floor shadow (tight ambient-occlusion contact core
 *     + feathered directional studio penumbra) positioned cleanly behind the cutout's base.
 *  2. 1-Click Automatic Cutout Color & Temperature Match:
 *     Samples the active poster's backdrop color/luminance/temperature (and optional RGBA pixels
 *     via `utils/colorMatchEngine.ts`) to compute natural exposure, contrast, warmth, and ambient
 *     color tint so dropped cutouts never look "pasted on."
 */

import type { Artboard, ColorTint, ImageLayer, Layer, LayerFilters, RelightConfig } from '../types';
import { computeColorStatistics } from './colorMatchEngine';
import { generateLayerId } from './layers/layerUtils';

export type ContactShadowPresetId = 'studio-overhead' | 'studio-left' | 'studio-right' | 'dramatic-low';

export interface ContactShadowPreset {
  id: ContactShadowPresetId;
  label: string;
  shortLabel: string;
  description: string;
  /** Horizontal offset ratio relative to target width (-0.25..+0.25) */
  offsetXRatio: number;
  /** Width multiplier relative to target width */
  widthRatio: number;
  /** Height multiplier relative to target height */
  heightRatio: number;
  /** Tight ambient-occlusion core opacity */
  coreOpacity: number;
  /** Soft directional penumbra opacity */
  penumbraOpacity: number;
  /** Subtle skew/offset of the penumbra relative to contact core */
  penumbraShiftX: number;
}

export const CONTACT_SHADOW_PRESETS: ContactShadowPreset[] = [
  {
    id: 'studio-overhead',
    label: 'Soft Overhead',
    shortLabel: 'Overhead',
    description: 'Centered studio key light with tight floor contact AO',
    offsetXRatio: 0,
    widthRatio: 0.92,
    heightRatio: 0.16,
    coreOpacity: 0.62,
    penumbraOpacity: 0.34,
    penumbraShiftX: 0,
  },
  {
    id: 'studio-left',
    label: 'Key Left -> Cast Right',
    shortLabel: 'Cast Right',
    description: 'Key light on left casting a natural directional shadow right',
    offsetXRatio: 0.12,
    widthRatio: 1.08,
    heightRatio: 0.17,
    coreOpacity: 0.58,
    penumbraOpacity: 0.36,
    penumbraShiftX: 16,
  },
  {
    id: 'studio-right',
    label: 'Key Right -> Cast Left',
    shortLabel: 'Cast Left',
    description: 'Key light on right casting a natural directional shadow left',
    offsetXRatio: -0.12,
    widthRatio: 1.08,
    heightRatio: 0.17,
    coreOpacity: 0.58,
    penumbraOpacity: 0.36,
    penumbraShiftX: -16,
  },
  {
    id: 'dramatic-low',
    label: 'Dramatic Editorial',
    shortLabel: 'Dramatic',
    description: 'Deep grounded anchor shadow for bold poster & fashion layouts',
    offsetXRatio: 0.08,
    widthRatio: 1.24,
    heightRatio: 0.21,
    coreOpacity: 0.74,
    penumbraOpacity: 0.44,
    penumbraShiftX: 12,
  },
];

export const CONTACT_SHADOW_META_PREFIX = 'kreathief-contact-shadow:';

export function getContactShadowPreset(presetId: ContactShadowPresetId = 'studio-overhead'): ContactShadowPreset {
  return CONTACT_SHADOW_PRESETS.find((p) => p.id === presetId) || CONTACT_SHADOW_PRESETS[0];
}

export function getContactShadowMetaTag(targetLayerId: string, presetId: ContactShadowPresetId): string {
  return `${CONTACT_SHADOW_META_PREFIX}${targetLayerId}:${presetId}`;
}

export function parseContactShadowMetaTag(
  altText?: string
): { targetLayerId: string; presetId: ContactShadowPresetId } | null {
  if (!altText || !altText.startsWith(CONTACT_SHADOW_META_PREFIX)) {
    return null;
  }
  const body = altText.slice(CONTACT_SHADOW_META_PREFIX.length);
  const lastColon = body.lastIndexOf(':');
  if (lastColon <= 0) {
    return null;
  }
  const targetLayerId = body.slice(0, lastColon);
  const presetId = body.slice(lastColon + 1) as ContactShadowPresetId;
  return { targetLayerId, presetId };
}

/**
 * Generates an alpha-feathered dual-layer SVG radial floor shadow (AO contact core + soft directional penumbra).
 * Renders identically across live DOM canvas and PNG/JPG/PDF exports with zero CSS box clipping.
 */
export function buildContactShadowSvgDataUri(
  presetId: ContactShadowPresetId = 'studio-overhead',
  shadowColorHex = '#06080D'
): string {
  const preset = getContactShadowPreset(presetId);
  const rgb = parseHexToRgb(shadowColorHex) || { r: 6, g: 8, b: 13 };
  const colorRgb = `rgb(${rgb.r},${rgb.g},${rgb.b})`;
  const penumbraCx = 200 + preset.penumbraShiftX;

  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 120" width="400" height="120" preserveAspectRatio="none">',
    '  <defs>',
    '    <radialGradient id="ks-penumbra" cx="50%" cy="50%" r="50%">',
    `      <stop offset="0%" stop-color="${colorRgb}" stop-opacity="${preset.penumbraOpacity.toFixed(2)}" />`,
    `      <stop offset="52%" stop-color="${colorRgb}" stop-opacity="${(preset.penumbraOpacity * 0.45).toFixed(2)}" />`,
    `      <stop offset="100%" stop-color="${colorRgb}" stop-opacity="0" />`,
    '    </radialGradient>',
    '    <radialGradient id="ks-ao" cx="50%" cy="50%" r="50%">',
    `      <stop offset="0%" stop-color="${colorRgb}" stop-opacity="${preset.coreOpacity.toFixed(2)}" />`,
    `      <stop offset="45%" stop-color="${colorRgb}" stop-opacity="${(preset.coreOpacity * 0.48).toFixed(2)}" />`,
    `      <stop offset="100%" stop-color="${colorRgb}" stop-opacity="0" />`,
    '    </radialGradient>',
    '  </defs>',
    `  <ellipse cx="${penumbraCx}" cy="64" rx="184" ry="48" fill="url(#ks-penumbra)" />`,
    '  <ellipse cx="200" cy="58" rx="118" ry="22" fill="url(#ks-ao)" />',
    '</svg>',
  ].join('');

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Computes a physically grounded floor contact shadow ImageLayer anchored precisely beneath the subject's feet/base.
 */
export function buildContactShadowLayer(
  targetLayer: Pick<Layer, 'id' | 'name' | 'x' | 'y' | 'width' | 'height' | 'rotation'>,
  presetId: ContactShadowPresetId = 'studio-overhead',
  options: { shadowColorHex?: string; existingId?: string } = {}
): ImageLayer {
  const preset = getContactShadowPreset(presetId);
  const targetW = Math.max(40, targetLayer.width || 240);
  const targetH = Math.max(40, targetLayer.height || 240);

  const shadowWidth = Math.round(targetW * preset.widthRatio);
  const shadowHeight = Math.max(24, Math.min(180, Math.round(targetH * preset.heightRatio)));

  const centerX = targetLayer.x + targetW * 0.5 + targetW * preset.offsetXRatio;
  const x = Math.round(centerX - shadowWidth * 0.5);
  // Sit slightly tucked under the bottom edge so feet / base merge seamlessly into the AO core
  const y = Math.round(targetLayer.y + targetH - shadowHeight * 0.62);

  const src = buildContactShadowSvgDataUri(presetId, options.shadowColorHex || '#06080D');

  return {
    id: options.existingId || generateLayerId('img'),
    type: 'image',
    name: `${targetLayer.name || 'Cutout'} Contact Shadow`,
    src,
    altText: getContactShadowMetaTag(targetLayer.id, presetId),
    x,
    y,
    width: shadowWidth,
    height: shadowHeight,
    rotation: 0,
    opacity: 0.92,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    blendMode: 'multiply',
    filters: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      grayscale: 0,
      blur: 0,
      sepia: 0,
      hueRotate: 0,
      vignette: 0,
      opacity: 1,
    },
  };
}

/**
 * Inserts (or updates in-place) a floor contact shadow immediately beneath `targetLayerId` in the artboard layer stack.
 */
export function applyContactShadowToLayers(
  layers: Layer[],
  targetLayerId: string,
  presetId: ContactShadowPresetId = 'studio-overhead',
  shadowColorHex = '#06080D'
): { layers: Layer[]; shadowLayer: ImageLayer; updatedExisting: boolean } | null {
  const targetIdx = layers.findIndex((l) => l.id === targetLayerId);
  if (targetIdx === -1) {
    return null;
  }
  const target = layers[targetIdx];

  const existingIdx = layers.findIndex((l) => {
    if (l.type !== 'image') {
      return false;
    }
    const meta = parseContactShadowMetaTag((l as ImageLayer).altText);
    return meta?.targetLayerId === targetLayerId;
  });

  const existingId = existingIdx !== -1 ? layers[existingIdx].id : undefined;
  const shadowLayer = buildContactShadowLayer(target, presetId, { shadowColorHex, existingId });

  const nextLayers = [...layers];
  if (existingIdx !== -1) {
    nextLayers.splice(existingIdx, 1);
  }
  const refreshedTargetIdx = nextLayers.findIndex((l) => l.id === targetLayerId);
  const insertAt = Math.max(0, refreshedTargetIdx);
  nextLayers.splice(insertAt, 0, shadowLayer);

  return {
    layers: nextLayers,
    shadowLayer,
    updatedExisting: existingIdx !== -1,
  };
}

// ---------------------------------------------------------------------------
// Item 23: Automatic Cutout Color & Temperature Match ($0 Deterministic Engine)
// ---------------------------------------------------------------------------

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface CutoutColorMatchResult {
  patch: Partial<ImageLayer>;
  sampledHex: string;
  moodLabel: string;
  summary: string;
  luma: number;
  warmth: number;
}

export function parseHexToRgb(colorStr?: string): RgbColor | null {
  if (!colorStr || typeof colorStr !== 'string') {
    return null;
  }
  const trimmed = colorStr.trim();

  // Extract first hex from CSS gradient or solid string
  const hexMatch = trimmed.match(/#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/);
  if (hexMatch) {
    const raw = hexMatch[1];
    if (raw.length === 3) {
      return {
        r: parseInt(raw[0] + raw[0], 16),
        g: parseInt(raw[1] + raw[1], 16),
        b: parseInt(raw[2] + raw[2], 16),
      };
    }
    return {
      r: parseInt(raw.slice(0, 2), 16),
      g: parseInt(raw.slice(2, 4), 16),
      b: parseInt(raw.slice(4, 6), 16),
    };
  }

  const rgbMatch = trimmed.match(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (rgbMatch) {
    return {
      r: Math.min(255, parseInt(rgbMatch[1], 10)),
      g: Math.min(255, parseInt(rgbMatch[2], 10)),
      b: Math.min(255, parseInt(rgbMatch[3], 10)),
    };
  }
  return null;
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/**
 * Resolves the dominant backdrop color of the current artboard (checks background shape fills
 * covering >= 65% of the artboard first, then artboard.backgroundColor, then canvasBackgroundColor).
 */
export function resolvePosterBackdropColor(
  artboard: Pick<Artboard, 'width' | 'height' | 'backgroundColor' | 'layers'> | null,
  fallbackHex = '#101013',
  excludeLayerId?: string
): RgbColor {
  if (artboard) {
    const boardArea = Math.max(1, (artboard.width || 1080) * (artboard.height || 1080));
    // Scan from bottom-most layer upward for a full-bleed backdrop shape
    for (const layer of artboard.layers) {
      if (layer.id === excludeLayerId || layer.visible === false) {
        continue;
      }
      const coverage = ((layer.width || 0) * (layer.height || 0)) / boardArea;
      if (coverage >= 0.65 && (layer.type === 'rectangle' || layer.type === 'circle' || layer.type === 'path')) {
        const shape = layer as any;
        const gradColor = shape.gradient?.enabled ? shape.gradient.startColor || shape.gradient.endColor : undefined;
        const parsed = parseHexToRgb(gradColor || shape.color);
        if (parsed) {
          return parsed;
        }
      }
    }
    const boardBg = parseHexToRgb(artboard.backgroundColor);
    if (boardBg) {
      return boardBg;
    }
  }
  return parseHexToRgb(fallbackHex) || { r: 16, g: 16, b: 19 };
}

/**
 * Deterministic cutout-to-poster color, exposure, contrast, and temperature harmonization.
 * Accepts either an artboard backdrop hex/RGB OR sampled RGBA backdrop pixels (fed through `computeColorStatistics`).
 */
export function computeCutoutColorMatchPatch(
  cutoutLayer: ImageLayer,
  backdropInput: {
    backdropRgb?: RgbColor;
    backdropHex?: string;
    backdropPixels?: Uint8ClampedArray | Uint8Array;
    artboard?: Pick<Artboard, 'width' | 'height' | 'backgroundColor' | 'layers'> | null;
    fallbackHex?: string;
  }
): CutoutColorMatchResult {
  let rgb: RgbColor;

  if (backdropInput.backdropPixels && backdropInput.backdropPixels.length >= 4) {
    const stats = computeColorStatistics(backdropInput.backdropPixels);
    rgb = {
      r: Math.round(stats.mean.r),
      g: Math.round(stats.mean.g),
      b: Math.round(stats.mean.b),
    };
  } else if (backdropInput.backdropRgb) {
    rgb = backdropInput.backdropRgb;
  } else if (backdropInput.backdropHex) {
    rgb = parseHexToRgb(backdropInput.backdropHex) || { r: 16, g: 16, b: 19 };
  } else {
    rgb = resolvePosterBackdropColor(
      backdropInput.artboard || null,
      backdropInput.fallbackHex || '#101013',
      cutoutLayer.id
    );
  }

  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;

  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const chroma = maxC - minC;
  // Positive = warm amber/red/gold, Negative = cool blue/cyan/slate
  const warmth = Math.max(-1, Math.min(1, (r - b) * 1.15 + (g - b) * 0.2));

  // Exposure: darken slightly on dark obsidian/nightlife posters so white-lit cutouts settle in; brighten slightly on sunlit high-key posters
  const brightness = Math.round(Math.max(85, Math.min(108, 91 + luma * 15)));
  // Contrast: boost slightly on dark/dramatic or moody backgrounds; soften slightly on airy pastel backgrounds
  const contrast = Math.round(Math.max(96, Math.min(114, 108 - luma * 9 + chroma * 6)));
  // Saturation: match poster energy without oversaturating skin tones
  const saturation = Math.round(Math.max(88, Math.min(114, 94 + chroma * 20)));
  // Subtle warmth via sepia when poster is genuinely warm
  const sepia = warmth > 0.12 ? Math.round(Math.min(14, warmth * 15)) : 0;
  // Gentle temperature nudge via hueRotate
  const hueRotate =
    warmth < -0.14 ? Math.round(Math.max(-9, warmth * 10)) : warmth > 0.22 ? Math.round(Math.min(6, warmth * 6)) : 0;

  // Ambient bounce color tint (kept refined: 8% to 20% opacity so subject remains crisp and realistic)
  const sampledHex = rgbToHex(rgb);
  const tintOpacity = Number(Math.max(0.08, Math.min(0.2, 0.08 + chroma * 0.12 + (1 - luma) * 0.04)).toFixed(2));
  const tintBlendMode: ColorTint['blendMode'] = luma < 0.25 ? 'soft-light' : chroma > 0.35 ? 'color' : 'soft-light';

  let moodLabel = 'Neutral Studio';
  if (luma < 0.22 && chroma < 0.18) {
    moodLabel = 'Dark Obsidian';
  } else if (luma < 0.3 && warmth < -0.1) {
    moodLabel = 'Cool Nightlife';
  } else if (warmth > 0.18 && luma >= 0.22) {
    moodLabel = 'Warm Golden';
  } else if (warmth < -0.15) {
    moodLabel = 'Cool Editorial';
  } else if (luma > 0.78) {
    moodLabel = 'High-Key Daylight';
  }

  const prevFilters: LayerFilters = {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    grayscale: 0,
    blur: 0,
    sepia: 0,
    hueRotate: 0,
    vignette: 0,
    opacity: 1,
    ...(cutoutLayer.filters || {}),
  };

  const nextFilters: LayerFilters = {
    ...prevFilters,
    brightness,
    contrast,
    saturation,
    sepia,
    hueRotate,
  };

  const nextTint: ColorTint = {
    enabled: true,
    color: sampledHex,
    opacity: tintOpacity,
    blendMode: tintBlendMode,
  };

  // Add subtle ambient rim relight preview on moody / high-chroma scenes
  const nextRelight: RelightConfig | undefined =
    luma < 0.35 || chroma > 0.32
      ? {
          enabled: true,
          x: 0.22,
          y: 0.18,
          color: sampledHex,
          intensity: Math.round(Math.max(20, Math.min(48, 22 + chroma * 28))),
          ambientTone: warmth > 0.12 ? 'warm' : warmth < -0.12 ? 'cool' : luma < 0.25 ? 'dramatic' : 'neutral',
        }
      : undefined;

  return {
    patch: {
      filters: nextFilters,
      colorTint: nextTint,
      ...(nextRelight ? { relight: nextRelight } : {}),
    },
    sampledHex,
    moodLabel,
    summary: `Matched cutout to ${moodLabel} poster tone (${sampledHex}) — Exposure ${brightness}%, Contrast ${contrast}%, Temp ${warmth >= 0 ? '+' : ''}${Math.round(warmth * 100)}%.`,
    luma: Number(luma.toFixed(3)),
    warmth: Number(warmth.toFixed(3)),
  };
}

/**
 * Resets automatic cutout color matching back to clean studio defaults.
 */
export function buildResetCutoutColorMatchPatch(cutoutLayer: ImageLayer): Partial<ImageLayer> {
  return {
    filters: {
      ...(cutoutLayer.filters || {
        grayscale: 0,
        blur: 0,
        vignette: 0,
        opacity: 1,
      }),
      brightness: 100,
      contrast: 100,
      saturation: 100,
      sepia: 0,
      hueRotate: 0,
    },
    colorTint: {
      enabled: false,
      color: '#ffffff',
      opacity: 0,
      blendMode: 'soft-light',
    },
    relight: undefined,
  };
}
