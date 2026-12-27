/**
 * 1-Click AI Backdrop Swap with Perspective Shadow (Pillar 5, Item 37)
 *
 * Replaces a product/cutout's background with curated architectural studio surfaces
 * (Stone, Carrara Marble, Walnut Wood, Neon Concrete, Obsidian Slate, Sunlit Plaster)
 * while preserving razor-sharp product edges, realistic perspective floor contact shadows,
 * and automatic color-temperature harmonization ($0 instant client-side synthesis).
 */

import type { Artboard, ImageLayer, Layer } from '../types';
import {
  applyContactShadowToLayers,
  computeCutoutColorMatchPatch,
  type ContactShadowPresetId,
} from './cutoutGroundingEngine';
import { generateLayerId } from './layers/layerUtils';

export interface StudioBackdropPreset {
  id: string;
  label: string;
  material: 'stone' | 'marble' | 'wood' | 'neon-concrete' | 'obsidian' | 'plaster';
  baseHex: string;
  secondaryHex: string;
  accentHex: string;
  shadowPreset: ContactShadowPresetId;
  horizonRatio: number;
}

export const STUDIO_BACKDROP_PRESETS: StudioBackdropPreset[] = [
  {
    id: 'studio-stone',
    label: 'Studio Stone',
    material: 'stone',
    baseHex: '#D8D2C8',
    secondaryHex: '#B8B0A2',
    accentHex: '#F3EFE7',
    shadowPreset: 'studio-left',
    horizonRatio: 0.68,
  },
  {
    id: 'carrara-marble',
    label: 'Carrara Marble',
    material: 'marble',
    baseHex: '#ECEEF0',
    secondaryHex: '#CFD5DC',
    accentHex: '#FFFFFF',
    shadowPreset: 'studio-overhead',
    horizonRatio: 0.7,
  },
  {
    id: 'warm-walnut-wood',
    label: 'Walnut Wood',
    material: 'wood',
    baseHex: '#5C3D28',
    secondaryHex: '#3B2517',
    accentHex: '#9C6B43',
    shadowPreset: 'studio-right',
    horizonRatio: 0.66,
  },
  {
    id: 'neon-concrete',
    label: 'Neon Concrete',
    material: 'neon-concrete',
    baseHex: '#12151E',
    secondaryHex: '#0A0C12',
    accentHex: '#22D3EE',
    shadowPreset: 'dramatic-low',
    horizonRatio: 0.69,
  },
  {
    id: 'obsidian-slate',
    label: 'Obsidian Slate',
    material: 'obsidian',
    baseHex: '#15161B',
    secondaryHex: '#09090C',
    accentHex: '#F59E0B',
    shadowPreset: 'dramatic-low',
    horizonRatio: 0.71,
  },
  {
    id: 'sunlit-plaster',
    label: 'Sunlit Plaster',
    material: 'plaster',
    baseHex: '#E8D9C5',
    secondaryHex: '#CBB497',
    accentHex: '#FFF6E8',
    shadowPreset: 'studio-left',
    horizonRatio: 0.67,
  },
];

/**
 * Generates a crisp studio wall + perspective tabletop/floor SVG backdrop data URI ($0).
 */
export function buildStudioBackdropSvgDataUri(preset: StudioBackdropPreset, width = 1080, height = 1350): string {
  const hy = Math.round(height * preset.horizonRatio);
  const floorH = height - hy;
  const neonGlow =
    preset.material === 'neon-concrete'
      ? `<ellipse cx="${Math.round(width * 0.25)}" cy="${hy}" rx="${Math.round(width * 0.45)}" ry="140" fill="${preset.accentHex}" fill-opacity="0.22" />
         <ellipse cx="${Math.round(width * 0.8)}" cy="${Math.round(hy * 0.6)}" rx="${Math.round(width * 0.35)}" ry="180" fill="#EC4899" fill-opacity="0.16" />`
      : '';
  const woodPlanks =
    preset.material === 'wood'
      ? Array.from({ length: 6 }, (_, i) => {
          const py = hy + Math.round((floorH / 6) * i);
          return `<line x1="0" y1="${py}" x2="${width}" y2="${py}" stroke="#24140B" stroke-opacity="0.35" stroke-width="2" />`;
        }).join('')
      : '';
  const marbleVeins =
    preset.material === 'marble'
      ? `<path d="M 0 ${hy + 40} Q ${Math.round(width * 0.35)} ${hy + 120}, ${Math.round(width * 0.7)} ${hy + 60} T ${width} ${hy + 170}" fill="none" stroke="#94A3B8" stroke-opacity="0.28" stroke-width="4" />
         <path d="M ${Math.round(width * 0.12)} ${hy + 180} Q ${Math.round(width * 0.52)} ${hy + 90}, ${width} ${hy + 220}" fill="none" stroke="#64748B" stroke-opacity="0.18" stroke-width="2.5" />`
      : '';

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" preserveAspectRatio="none">`,
    '  <defs>',
    '    <linearGradient id="wall" x1="0%" y1="0%" x2="100%" y2="100%">',
    `      <stop offset="0%" stop-color="${preset.baseHex}" />`,
    `      <stop offset="100%" stop-color="${preset.secondaryHex}" />`,
    '    </linearGradient>',
    '    <linearGradient id="floor" x1="0%" y1="0%" x2="0%" y2="100%">',
    `      <stop offset="0%" stop-color="${preset.secondaryHex}" />`,
    `      <stop offset="100%" stop-color="${preset.baseHex}" />`,
    '    </linearGradient>',
    '    <radialGradient id="spot" cx="50%" cy="35%" r="58%">',
    `      <stop offset="0%" stop-color="${preset.accentHex}" stop-opacity="0.24" />`,
    `      <stop offset="100%" stop-color="${preset.accentHex}" stop-opacity="0" />`,
    '    </radialGradient>',
    '  </defs>',
    `  <rect x="0" y="0" width="${width}" height="${hy}" fill="url(#wall)" />`,
    `  <rect x="0" y="0" width="${width}" height="${hy}" fill="url(#spot)" />`,
    neonGlow,
    `  <rect x="0" y="${hy}" width="${width}" height="${floorH}" fill="url(#floor)" />`,
    `  <line x1="0" y1="${hy}" x2="${width}" y2="${hy}" stroke="#000000" stroke-opacity="0.18" stroke-width="3" />`,
    woodPlanks,
    marbleVeins,
    '</svg>',
  ].join('');

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const BACKDROP_SWAP_META_PREFIX = 'kreathief-studio-backdrop:';

/**
 * Applies a 1-click studio backdrop swap behind the selected product cutout, automatically:
 *   1) Inserting/replacing the full-bleed architectural backdrop at index 0
 *   2) Grounding the product cutout with a matching perspective floor contact shadow
 *   3) Harmonizing the product cutout's exposure & temperature to the new studio surface
 */
export function applyStudioBackdropSwapToArtboard(
  artboard: Pick<Artboard, 'width' | 'height' | 'layers'>,
  targetProductLayerId: string,
  presetId: string
): { layers: Layer[]; preset: StudioBackdropPreset; summary: string } | null {
  const preset = STUDIO_BACKDROP_PRESETS.find((p) => p.id === presetId) || STUDIO_BACKDROP_PRESETS[0];
  const target = artboard.layers.find((l) => l.id === targetProductLayerId) as ImageLayer | undefined;
  if (!target || target.type !== 'image') {
    return null;
  }

  const W = artboard.width || 1080;
  const H = artboard.height || 1350;
  const backdropSrc = buildStudioBackdropSvgDataUri(preset, W, H);

  const existingBackdropIdx = artboard.layers.findIndex(
    (l) => l.type === 'image' && String((l as ImageLayer).altText || '').startsWith(BACKDROP_SWAP_META_PREFIX)
  );
  const backdropId = existingBackdropIdx !== -1 ? artboard.layers[existingBackdropIdx].id : generateLayerId('img');

  const backdropLayer: ImageLayer = {
    id: backdropId,
    type: 'image',
    name: `${preset.label} Backdrop`,
    src: backdropSrc,
    altText: `${BACKDROP_SWAP_META_PREFIX}${preset.id}`,
    x: 0,
    y: 0,
    width: W,
    height: H,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    blendMode: 'normal',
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

  // Match product lighting & temperature to new backdrop
  const colorMatch = computeCutoutColorMatchPatch(target, { backdropHex: preset.baseHex });

  let nextLayers = artboard.layers
    .filter((_, idx) => idx !== existingBackdropIdx)
    .map((l) => (l.id === targetProductLayerId ? ({ ...l, ...colorMatch.patch } as ImageLayer) : l));

  // Place backdrop at bottom (index 0)
  nextLayers = [backdropLayer, ...nextLayers];

  // Add/update directional perspective contact shadow directly behind product cutout
  const grounded = applyContactShadowToLayers(nextLayers, targetProductLayerId, preset.shadowPreset);
  if (grounded) {
    nextLayers = grounded.layers;
  }

  return {
    layers: nextLayers,
    preset,
    summary: `Swapped backdrop to ${preset.label} with perspective floor shadow & matched lighting ($0).`,
  };
}
