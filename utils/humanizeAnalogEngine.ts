import { CanvasFilters, Layer, TextLayer, TextureOverlayConfig } from '../types';
import { TEXTURE_DEFINITIONS } from '../services/textureOverlayEngine';

export type HumanizePresetId = 'full-anti-slop' | 'micro-jitter' | 'riso-misregistration' | 'xerox-grain';

export type HumanizeIntensity = 'subtle' | 'balanced' | 'raw';

export interface HumanizePassOptions {
  preset: HumanizePresetId;
  intensity?: HumanizeIntensity;
  seed?: number;
  inkPlateColor?: string;
}

export interface HumanizePassResult {
  layers: Layer[];
  textureOverlay?: TextureOverlayConfig;
  canvasFiltersPatch?: Partial<CanvasFilters>;
  summary: string;
  affectedLayerCount: number;
}

interface PreHumanizeLayerSnapshot {
  x: number;
  y: number;
  rotation: number;
  shadow: any;
}

const INTENSITY_SCALE: Record<HumanizeIntensity, number> = {
  subtle: 0.6,
  balanced: 1.0,
  raw: 1.5,
};

function hashStringToUnit(input: string, seed = 2027): number {
  let h = (seed ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h % 10000) / 10000; // [0, 1)
}

function isFullBleedOrAtmosphereLayer(layer: Layer, canvasWidth: number, canvasHeight: number): boolean {
  const name = (layer.name || '').toLowerCase();
  if (
    name.includes('grain') ||
    name.includes('glow') ||
    name.includes('halo') ||
    name.includes('texture') ||
    name.includes('backdrop') ||
    name.includes('background') ||
    name.includes('frame')
  ) {
    return true;
  }
  const coversCanvas = layer.width >= canvasWidth * 0.88 && layer.height >= canvasHeight * 0.88;
  return coversCanvas;
}

function buildTextureOverlay(
  textureKey: 'paperGrain' | 'risoHalftone' | 'filmGrain',
  opacity: number,
  blendMode?: TextureOverlayConfig['blendMode']
): TextureOverlayConfig | undefined {
  const def = TEXTURE_DEFINITIONS[textureKey] || TEXTURE_DEFINITIONS.paperGrain;
  if (!def) {
    return undefined;
  }
  return {
    id: `humanize-${def.id}`,
    name: `${def.name} (Humanize)`,
    category: def.category,
    svgDataUri: def.generateSvgUri(),
    opacity: Math.max(0.05, Math.min(0.65, +opacity.toFixed(2))),
    blendMode: blendMode || def.defaultBlendMode,
    scale: 1,
  };
}

/**
 * Deterministic, reversible local rule-based "Humanize / Anti-Slop 2027" pass.
 * Adds tactile analog micro-jitter, Japanese risograph spot-ink misregistration,
 * and uncoated paper/Xerox grain without rasterizing or flattening any layers.
 */
export function applyHumanizeAnalogPass(
  layers: Layer[],
  canvasWidth: number,
  canvasHeight: number,
  options: HumanizePassOptions
): HumanizePassResult {
  const intensity = options.intensity || 'balanced';
  const mult = INTENSITY_SCALE[intensity];
  const seed = options.seed ?? 2027;
  const preset = options.preset;

  const doJitter = preset === 'full-anti-slop' || preset === 'micro-jitter';
  const doRiso = preset === 'full-anti-slop' || preset === 'riso-misregistration';
  const doGrain = preset === 'full-anti-slop' || preset === 'xerox-grain';

  // Pick largest text layers for riso ink-plate misregistration
  const textLayers = layers.filter((l): l is TextLayer => l.type === 'text' && l.visible !== false);
  const maxFontSize = textLayers.reduce((m, t) => Math.max(m, t.fontSize || 0), 0);

  let affectedLayerCount = 0;

  const nextLayers = layers.map((rawLayer, idx) => {
    const layer: any = { ...rawLayer };
    if (layer.visible === false || layer.locked) {
      return rawLayer;
    }

    const fullBleed = isFullBleedOrAtmosphereLayer(rawLayer, canvasWidth, canvasHeight);
    if (fullBleed) {
      return rawLayer;
    }

    // Preserve original transform snapshot once so Reset always restores exact pre-humanize state
    const existingSnap: PreHumanizeLayerSnapshot | undefined = layer._preHumanizeSnapshot;
    const base: PreHumanizeLayerSnapshot = existingSnap || {
      x: layer.x,
      y: layer.y,
      rotation: layer.rotation || 0,
      shadow: layer.shadow ? { ...layer.shadow } : undefined,
    };

    let modified = false;

    if (doJitter) {
      const r1 = hashStringToUnit(`${layer.id}:rot:${idx}`, seed) * 2 - 1; // [-1, 1]
      const r2 = hashStringToUnit(`${layer.id}:dx:${idx}`, seed) * 2 - 1;
      const r3 = hashStringToUnit(`${layer.id}:dy:${idx}`, seed) * 2 - 1;

      const isPrimaryDisplay = layer.type === 'text' && (layer.fontSize || 0) >= Math.max(54, maxFontSize * 0.7);
      // Keep display headlines subtly tilted (~0.6-1.2 deg), stickers/cutouts & badges livelier (~1.2-2.6 deg)
      const maxDeg = isPrimaryDisplay ? 1.15 * mult : layer.type === 'image' ? 2.2 * mult : 1.7 * mult;
      const maxShift = isPrimaryDisplay ? 1.5 * mult : 3.0 * mult;

      layer.rotation = +(base.rotation + r1 * maxDeg).toFixed(2);
      layer.x = Math.round(base.x + r2 * maxShift);
      layer.y = Math.round(base.y + r3 * maxShift);
      modified = true;
    } else if (existingSnap) {
      layer.rotation = base.rotation;
      layer.x = base.x;
      layer.y = base.y;
    }

    if (doRiso) {
      const isDisplayHeading = layer.type === 'text' && (layer.fontSize || 0) >= Math.max(48, maxFontSize * 0.55);
      const isAccentShape =
        (layer.type === 'rectangle' || layer.type === 'circle') &&
        layer.width < canvasWidth * 0.75 &&
        layer.height < canvasHeight * 0.4;

      if (isDisplayHeading || isAccentShape) {
        const inkColor =
          options.inkPlateColor || (idx % 2 === 0 ? 'rgba(239, 68, 68, 0.78)' : 'rgba(37, 99, 235, 0.76)');
        const offsetPx = Math.max(2, Math.round(3.5 * mult));
        layer.shadow = {
          enabled: true,
          color: inkColor,
          blur: 0,
          offsetX: offsetPx,
          offsetY: Math.max(1, Math.round(offsetPx * 0.7)),
        };
        modified = true;
      }
    } else if (existingSnap) {
      layer.shadow = base.shadow;
    }

    if (modified) {
      layer._preHumanizeSnapshot = base;
      affectedLayerCount += 1;
    }

    return layer as Layer;
  });

  let textureOverlay: TextureOverlayConfig | undefined;
  let canvasFiltersPatch: Partial<CanvasFilters> | undefined;

  if (preset === 'xerox-grain') {
    textureOverlay = buildTextureOverlay('paperGrain', 0.34 * mult, 'multiply');
    canvasFiltersPatch = {
      contrast: Math.round(100 + 10 * mult),
      saturation: Math.max(78, Math.round(100 - 8 * mult)),
      noise: Math.round(14 * mult),
    };
  } else if (preset === 'riso-misregistration') {
    textureOverlay = buildTextureOverlay('risoHalftone', 0.24 * mult, 'multiply');
    canvasFiltersPatch = {
      contrast: Math.round(100 + 5 * mult),
      noise: Math.round(8 * mult),
    };
  } else if (preset === 'full-anti-slop') {
    textureOverlay = buildTextureOverlay('paperGrain', 0.28 * mult, 'multiply');
    canvasFiltersPatch = {
      contrast: Math.round(100 + 7 * mult),
      saturation: Math.max(84, Math.round(100 - 4 * mult)),
      noise: Math.round(10 * mult),
    };
  }

  const labelMap: Record<HumanizePresetId, string> = {
    'full-anti-slop': 'Applied Full Anti-Slop 2027 pass (micro-jitter + riso ink offset + analog paper grain)',
    'micro-jitter': 'Applied Analog Micro-Jitter across movable layers',
    'riso-misregistration': 'Applied Risograph spot-ink misregistration & halftone grain',
    'xerox-grain': 'Applied Xerox print contrast & uncoated paper grain',
  };

  return {
    layers: nextLayers,
    textureOverlay,
    canvasFiltersPatch,
    summary: labelMap[preset],
    affectedLayerCount,
  };
}

/**
 * Cleanly restores original layer coordinates, rotations, and shadows saved prior to Humanize,
 * and signals removal of any Humanize texture overlay and grain filter patch.
 */
export function resetHumanizeAnalogPass(layers: Layer[]): {
  layers: Layer[];
  restoredCount: number;
} {
  let restoredCount = 0;
  const restored = layers.map((rawLayer) => {
    const layer: any = { ...rawLayer };
    const snap: PreHumanizeLayerSnapshot | undefined = layer._preHumanizeSnapshot;
    if (!snap) {
      return rawLayer;
    }
    layer.x = snap.x;
    layer.y = snap.y;
    layer.rotation = snap.rotation;
    layer.shadow = snap.shadow;
    delete layer._preHumanizeSnapshot;
    restoredCount += 1;
    return layer as Layer;
  });
  return { layers: restored, restoredCount };
}

export function hasHumanizeSnapshot(layers: Layer[]): boolean {
  return layers.some((l) => Boolean((l as any)?._preHumanizeSnapshot));
}
