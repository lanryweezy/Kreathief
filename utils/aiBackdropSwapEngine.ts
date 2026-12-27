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
  parseHexToRgb,
  rgbToHex,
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

// ---------------------------------------------------------------------------
// MoGe-Style Monocular Perspective, Surface Horizon & Custom Photo Grounding
// ---------------------------------------------------------------------------

export type SceneLightAzimuth = 'left' | 'right' | 'overhead' | 'front';

export interface ScenePerspectiveEstimate {
  /** Estimated horizon / floor-plane transition ratio from top of image (0.28..0.82) */
  horizonRatio: number;
  /** Pinhole camera pitch estimate in degrees (-24 low-angle hero .. +28 high-angle tabletop) */
  cameraPitchDeg: number;
  /** Dominant directional key light azimuth inferred from upper-frame luminance */
  lightAzimuth: SceneLightAzimuth;
  /** Matched floor contact shadow preset */
  shadowPreset: ContactShadowPresetId;
  /** Average color of the ground/tabletop plane below the horizon */
  dominantFloorHex: string;
  /** Average color of the background/wall zone above the horizon */
  dominantWallHex: string;
  /** Suggested subtle perspective scale factor for midground grounding (0.84..1.06) */
  depthScaleFactor: number;
  /** Suggested floor contact Y ratio inside the artboard (0.64..0.90) */
  floorContactRatio: number;
  /** Origin of calibration data (instant client-side monocular geometry or external MoGe map) */
  source: 'monocular-pixel' | 'moge-override';
}

export const DEFAULT_SCENE_PERSPECTIVE: ScenePerspectiveEstimate = {
  horizonRatio: 0.68,
  cameraPitchDeg: -12,
  lightAzimuth: 'overhead',
  shadowPreset: 'studio-overhead',
  dominantFloorHex: '#2A2D34',
  dominantWallHex: '#181A20',
  depthScaleFactor: 0.99,
  floorContactRatio: 0.859,
  source: 'monocular-pixel',
};

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function blendHexColors(hexA: string, hexB: string, weightA = 0.6): string {
  const a = parseHexToRgb(hexA) || { r: 42, g: 45, b: 52 };
  const b = parseHexToRgb(hexB) || { r: 24, g: 26, b: 32 };
  const wA = clampNumber(weightA, 0, 1);
  const wB = 1 - wA;
  return rgbToHex({
    r: a.r * wA + b.r * wB,
    g: a.g * wA + b.g * wB,
    b: a.b * wA + b.b * wB,
  });
}

function deriveShadowTintHex(floorHex: string): string {
  const rgb = parseHexToRgb(floorHex);
  if (!rgb) {
    return '#06080D';
  }
  return rgbToHex({
    r: Math.max(4, Math.round(rgb.r * 0.2)),
    g: Math.max(5, Math.round(rgb.g * 0.2)),
    b: Math.max(8, Math.round(rgb.b * 0.22)),
  });
}

/**
 * Pure, deterministic monocular perspective & directional lighting estimator inspired by
 * Microsoft MoGe's focal/horizon/surface-plane geometry. Operates on any downsampled RGBA
 * pixel buffer in < 2ms at $0 API cost.
 */
export function estimateScenePerspectiveFromPixels(
  rgba: Uint8ClampedArray | Uint8Array | number[],
  width: number,
  height: number
): ScenePerspectiveEstimate {
  if (!rgba || width < 4 || height < 4 || rgba.length < width * height * 4) {
    return { ...DEFAULT_SCENE_PERSPECTIVE };
  }

  const rowR = new Float64Array(height);
  const rowG = new Float64Array(height);
  const rowB = new Float64Array(height);
  const prefixR = new Float64Array(height + 1);
  const prefixG = new Float64Array(height + 1);
  const prefixB = new Float64Array(height + 1);

  const upperEnd = Math.max(2, Math.floor(height * 0.7));
  const topBandEnd = Math.max(1, Math.floor(height * 0.26));
  const leftBound = width / 3;
  const rightBound = (2 * width) / 3;

  let leftLumaSum = 0;
  let leftCount = 0;
  let centerLumaSum = 0;
  let centerCount = 0;
  let rightLumaSum = 0;
  let rightCount = 0;
  let topLumaSum = 0;
  let topCount = 0;
  let midLumaSum = 0;
  let midCount = 0;
  let totalLumaSum = 0;
  let totalCount = 0;

  for (let y = 0; y < height; y++) {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = Number(rgba[idx] ?? 0);
      const g = Number(rgba[idx + 1] ?? 0);
      const b = Number(rgba[idx + 2] ?? 0);
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      sumR += r;
      sumG += g;
      sumB += b;
      totalLumaSum += luma;
      totalCount += 1;

      if (y < upperEnd) {
        if (x < leftBound) {
          leftLumaSum += luma;
          leftCount += 1;
        } else if (x < rightBound) {
          centerLumaSum += luma;
          centerCount += 1;
        } else {
          rightLumaSum += luma;
          rightCount += 1;
        }

        if (y < topBandEnd) {
          topLumaSum += luma;
          topCount += 1;
        } else {
          midLumaSum += luma;
          midCount += 1;
        }
      }
    }

    rowR[y] = sumR / width;
    rowG[y] = sumG / width;
    rowB[y] = sumB / width;
    prefixR[y + 1] = prefixR[y] + rowR[y];
    prefixG[y + 1] = prefixG[y] + rowG[y];
    prefixB[y + 1] = prefixB[y] + rowB[y];
  }

  // Locate strongest horizontal floor/tabletop horizon boundary
  const minY = Math.max(2, Math.floor(height * 0.28));
  const maxY = Math.min(height - 2, Math.ceil(height * 0.8));
  const bandHalf = Math.max(1, Math.min(3, Math.floor(height * 0.04)));

  let bestY = Math.round(height * DEFAULT_SCENE_PERSPECTIVE.horizonRatio);
  let bestScore = -1;
  let bestRawEnergy = 0;

  for (let y = minY; y <= maxY; y++) {
    const aStart = Math.max(0, y - bandHalf);
    const aCount = Math.max(1, y - aStart);
    const bEnd = Math.min(height, y + bandHalf);
    const bCount = Math.max(1, bEnd - y);

    const aboveR = (prefixR[y] - prefixR[aStart]) / aCount;
    const aboveG = (prefixG[y] - prefixG[aStart]) / aCount;
    const aboveB = (prefixB[y] - prefixB[aStart]) / aCount;

    const belowR = (prefixR[bEnd] - prefixR[y]) / bCount;
    const belowG = (prefixG[bEnd] - prefixG[y]) / bCount;
    const belowB = (prefixB[bEnd] - prefixB[y]) / bCount;

    const stepEnergy = Math.hypot(aboveR - belowR, aboveG - belowG, aboveB - belowB);

    const wallR = prefixR[y] / y;
    const wallG = prefixG[y] / y;
    const wallB = prefixB[y] / y;

    const floorRows = Math.max(1, height - y);
    const floorR = (prefixR[height] - prefixR[y]) / floorRows;
    const floorG = (prefixG[height] - prefixG[y]) / floorRows;
    const floorB = (prefixB[height] - prefixB[y]) / floorRows;

    const regionContrast = Math.hypot(wallR - floorR, wallG - floorG, wallB - floorB);
    const rawEnergy = stepEnergy * 0.68 + regionContrast * 0.32;
    const prior = 1 - Math.abs(y / height - 0.6) * 0.22;
    const score = rawEnergy * prior;

    if (score > bestScore) {
      bestScore = score;
      bestRawEnergy = rawEnergy;
      bestY = y;
    }
  }

  const horizonRow = bestRawEnergy < 4 ? Math.round(height * DEFAULT_SCENE_PERSPECTIVE.horizonRatio) : bestY;
  const horizonRatio = Number(clampNumber(horizonRow / height, 0.28, 0.82).toFixed(3));

  // Pinhole camera vertical pitch angle assuming 60 deg vertical FOV (tan(30 deg) = 0.57735)
  const pitchRad = Math.atan((0.5 - horizonRatio) * 2 * 0.57735);
  const cameraPitchDeg = Math.round(clampNumber((pitchRad * 180) / Math.PI, -24, 28));

  const safeHorizonRow = clampNumber(horizonRow, 1, height - 1);
  const dominantWallHex = rgbToHex({
    r: prefixR[safeHorizonRow] / safeHorizonRow,
    g: prefixG[safeHorizonRow] / safeHorizonRow,
    b: prefixB[safeHorizonRow] / safeHorizonRow,
  });
  const floorRowCount = Math.max(1, height - safeHorizonRow);
  const dominantFloorHex = rgbToHex({
    r: (prefixR[height] - prefixR[safeHorizonRow]) / floorRowCount,
    g: (prefixG[height] - prefixG[safeHorizonRow]) / floorRowCount,
    b: (prefixB[height] - prefixB[safeHorizonRow]) / floorRowCount,
  });

  const leftLuma = leftCount > 0 ? leftLumaSum / leftCount : 128;
  const centerLuma = centerCount > 0 ? centerLumaSum / centerCount : 128;
  const rightLuma = rightCount > 0 ? rightLumaSum / rightCount : 128;
  const topLuma = topCount > 0 ? topLumaSum / topCount : 128;
  const midLuma = midCount > 0 ? midLumaSum / midCount : 128;
  const meanLuma = totalCount > 0 ? totalLumaSum / totalCount : 128;
  const lrDiff = leftLuma - rightLuma;

  let lightAzimuth: SceneLightAzimuth = 'overhead';
  let shadowPreset: ContactShadowPresetId = 'studio-overhead';

  if (lrDiff >= 14) {
    lightAzimuth = 'left';
    shadowPreset = 'studio-left';
  } else if (lrDiff <= -14) {
    lightAzimuth = 'right';
    shadowPreset = 'studio-right';
  } else if (meanLuma < 65) {
    lightAzimuth = 'front';
    shadowPreset = 'dramatic-low';
  } else if (topLuma - midLuma >= 12 || centerLuma >= Math.max(leftLuma, rightLuma) - 6) {
    lightAzimuth = 'overhead';
    shadowPreset = 'studio-overhead';
  } else {
    lightAzimuth = 'front';
    shadowPreset = 'studio-overhead';
  }

  const floorContactRatio = Number(clampNumber(horizonRatio + (1 - horizonRatio) * 0.56, 0.64, 0.9).toFixed(3));
  const depthScaleFactor = Number(clampNumber(0.86 + (floorContactRatio - 0.65) * 0.65, 0.84, 1.06).toFixed(2));

  return {
    horizonRatio,
    cameraPitchDeg,
    lightAzimuth,
    shadowPreset,
    dominantFloorHex,
    dominantWallHex,
    depthScaleFactor,
    floorContactRatio,
    source: 'monocular-pixel',
  };
}

/**
 * Downsamples a scene photo URL or data URI to 64x64 on an offscreen canvas and runs
 * `estimateScenePerspectiveFromPixels`. Gracefully falls back when canvas/DOM is unavailable.
 */
export async function estimateScenePerspectiveFromImageUrl(imageSrc: string): Promise<ScenePerspectiveEstimate> {
  if (!imageSrc || typeof document === 'undefined' || typeof Image === 'undefined') {
    return { ...DEFAULT_SCENE_PERSPECTIVE };
  }

  return new Promise((resolve) => {
    const img = new Image();
    if (!imageSrc.startsWith('data:') && !imageSrc.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      try {
        const sampleSize = 64;
        const canvas = document.createElement('canvas');
        canvas.width = sampleSize;
        canvas.height = sampleSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ ...DEFAULT_SCENE_PERSPECTIVE });
          return;
        }
        ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
        const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize);
        resolve(estimateScenePerspectiveFromPixels(imageData.data, sampleSize, sampleSize));
      } catch {
        resolve({ ...DEFAULT_SCENE_PERSPECTIVE });
      }
    };

    img.onerror = () => {
      resolve({ ...DEFAULT_SCENE_PERSPECTIVE });
    };

    img.src = imageSrc;
  });
}

function describeAzimuthAndShadow(azimuth: SceneLightAzimuth, shadowPreset: ContactShadowPresetId): string {
  if (azimuth === 'left') {
    return 'Key Left -> Cast Right Shadow';
  }
  if (azimuth === 'right') {
    return 'Key Right -> Cast Left Shadow';
  }
  if (shadowPreset === 'dramatic-low') {
    return 'Low-Key Moody -> Dramatic Shadow';
  }
  return 'Overhead Key -> Soft Ground Shadow';
}

/**
 * Places a user-uploaded scene photo as a full-bleed perspective backdrop, grounds the
 * selected product cutout onto the detected floor/tabletop plane, harmonizes cutout color
 * and exposure to the scene's wall+floor ambient light, and casts a directionally matched
 * floor contact shadow tinted to the floor surface ($0 instant client-side workflow).
 */
export function applyPerspectivePhotoBackdropToArtboard(
  artboard: Pick<Artboard, 'width' | 'height' | 'layers'>,
  targetProductLayerId: string,
  customPhotoSrc: string,
  estimate: ScenePerspectiveEstimate,
  options: {
    label?: string;
    repositionToFloorPlane?: boolean;
  } = {}
): { layers: Layer[]; estimate: ScenePerspectiveEstimate; summary: string } | null {
  const target = artboard.layers.find((l) => l.id === targetProductLayerId) as ImageLayer | undefined;
  if (!target || target.type !== 'image' || !customPhotoSrc) {
    return null;
  }

  const W = artboard.width || 1080;
  const H = artboard.height || 1350;

  const existingBackdropIdx = artboard.layers.findIndex(
    (l) => l.type === 'image' && String((l as ImageLayer).altText || '').startsWith(BACKDROP_SWAP_META_PREFIX)
  );
  const backdropId = existingBackdropIdx !== -1 ? artboard.layers[existingBackdropIdx].id : generateLayerId('img');
  const cleanLabel = (options.label || '').trim() || 'Scene Photo';

  const backdropLayer: ImageLayer = {
    id: backdropId,
    type: 'image',
    name: `${cleanLabel} Backdrop`,
    src: customPhotoSrc,
    altText: `${BACKDROP_SWAP_META_PREFIX}custom-photo:${estimate.source}`,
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

  // Ground target onto the detected floor plane while keeping it comfortably inside canvas bounds
  const targetH = Math.max(40, target.height || 300);
  const desiredFootY = Math.round(H * clampNumber(estimate.floorContactRatio, 0.64, 0.9));
  const groundedY =
    options.repositionToFloorPlane === false
      ? target.y
      : Math.round(clampNumber(desiredFootY - targetH, 24, Math.max(24, H - targetH - 16)));

  const ambientHex = blendHexColors(estimate.dominantFloorHex, estimate.dominantWallHex, 0.6);
  const colorMatch = computeCutoutColorMatchPatch(target, { backdropHex: ambientHex });
  const shadowTintHex = deriveShadowTintHex(estimate.dominantFloorHex);

  let nextLayers = artboard.layers
    .filter((_, idx) => idx !== existingBackdropIdx)
    .map((l) =>
      l.id === targetProductLayerId
        ? ({
            ...l,
            ...colorMatch.patch,
            y: groundedY,
          } as ImageLayer)
        : l
    );

  nextLayers = [backdropLayer, ...nextLayers];

  const grounded = applyContactShadowToLayers(nextLayers, targetProductLayerId, estimate.shadowPreset, shadowTintHex);
  if (grounded) {
    nextLayers = grounded.layers;
  }

  const horizonPct = Math.round(estimate.horizonRatio * 100);
  const pitchStr = `${estimate.cameraPitchDeg >= 0 ? '+' : ''}${estimate.cameraPitchDeg} deg`;
  const lightLabel = describeAzimuthAndShadow(estimate.lightAzimuth, estimate.shadowPreset);

  return {
    layers: nextLayers,
    estimate,
    summary: `Grounded cutout on ${cleanLabel} (Horizon ${horizonPct}%, Pitch ${pitchStr}, ${lightLabel}).`,
  };
}
