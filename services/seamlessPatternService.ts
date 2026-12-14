/**
 * Text-to-Seamless-Pattern Engine & Local Swatch Library.
 *
 * Generates seamlessly tileable repeating artwork via Nano Banana 3 / Recraft
 * and persists generated pattern swatches so users can apply, scale, and rotate
 * them on any shape or full-bleed background layer in 1 click.
 */

import { aiModelsService } from './aiModelsService';
import { persistTemporaryMediaUrl } from './assetPersistenceService';
import type { PatternFillConfig } from '../types';

export type PatternStyleId =
  | 'afrofuturist-gold'
  | 'botanical-toile'
  | 'swiss-geometric'
  | 'streetwear-camo'
  | 'terrazzo-luxury'
  | 'y2k-chrome-grid';

export interface PatternStyleOption {
  id: PatternStyleId;
  label: string;
  directive: string;
}

export interface SavedPatternSwatch {
  id: string;
  prompt: string;
  style: PatternStyleId;
  src: string;
  createdAt: number;
}

const SWATCH_STORAGE_KEY = 'kreathief_pattern_swatches_v1';
const MAX_SAVED_SWATCHES = 24;

export const PATTERN_STYLE_OPTIONS: PatternStyleOption[] = [
  {
    id: 'afrofuturist-gold',
    label: 'Afrofuturist Gold',
    directive: 'luxury metallic gold and deep obsidian geometric Adinkra-inspired rhythmic motif',
  },
  {
    id: 'botanical-toile',
    label: 'Botanical Toile',
    directive: 'fine editorial ink botanical florals and foliage engraving repeat',
  },
  {
    id: 'swiss-geometric',
    label: 'Swiss Grid',
    directive: 'bold mid-century Swiss modernist geometric bauhaus blocks and halftone circles',
  },
  {
    id: 'streetwear-camo',
    label: 'Streetwear Archive',
    directive: 'high-fashion tonal jacquard monogram and technical streetwear texture repeat',
  },
  {
    id: 'terrazzo-luxury',
    label: 'Terrazzo Stone',
    directive: 'tactile architectural Italian terrazzo mineral chips and matte clay speckle',
  },
  {
    id: 'y2k-chrome-grid',
    label: 'Y2K Chrome',
    directive: 'futuristic iridescent liquid chrome stars, tribal curves, and cyber wireframe repeat',
  },
];

export function buildSeamlessPatternPrompt(prompt: string, styleId?: PatternStyleId): string {
  const cleanPrompt = String(prompt || '').trim() || 'modern geometric abstract texture';
  const style = PATTERN_STYLE_OPTIONS.find((s) => s.id === styleId);
  const styleClause = style ? ` Style direction: ${style.directive}.` : '';

  return `Seamless tileable repeating surface pattern design of: ${cleanPrompt}.${styleClause} Perfectly edge-to-edge tileable on all four sides with zero visible seams, flat 2D orthographic top-down wallpaper view, balanced visual density, crisp commercial print-ready vector-clean edges, no perspective distortion, no frames, no borders, no text watermark.`;
}

export function loadSavedPatternSwatches(): SavedPatternSwatch[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(SWATCH_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is SavedPatternSwatch =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as SavedPatternSwatch).id === 'string' &&
        typeof (item as SavedPatternSwatch).src === 'string'
    );
  } catch {
    return [];
  }
}

export function savePatternSwatch(swatch: Omit<SavedPatternSwatch, 'id' | 'createdAt'>): SavedPatternSwatch {
  const entry: SavedPatternSwatch = {
    ...swatch,
    id: `pat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const existing = loadSavedPatternSwatches().filter((s) => s.src !== entry.src);
      const next = [entry, ...existing].slice(0, MAX_SAVED_SWATCHES);
      window.localStorage.setItem(SWATCH_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  return entry;
}

export function createPatternFillConfig(
  src: string,
  options?: Partial<Omit<PatternFillConfig, 'src'>>
): PatternFillConfig {
  return {
    enabled: options?.enabled ?? true,
    src,
    scale: Math.max(25, Math.min(300, Math.round(options?.scale ?? 100))),
    rotation: Math.max(-180, Math.min(180, Math.round(options?.rotation ?? 0))),
    opacity: Math.max(0.05, Math.min(1, Number(options?.opacity ?? 1))),
    prompt: options?.prompt,
  };
}

/**
 * Generates a tileable 1:1 pattern via Nano Banana 3 and persists it permanently.
 */
export async function generateSeamlessPattern(
  prompt: string,
  styleId: PatternStyleId = 'afrofuturist-gold'
): Promise<SavedPatternSwatch> {
  const fullPrompt = buildSeamlessPatternPrompt(prompt, styleId);
  let rawUrl: string | undefined;
  try {
    rawUrl = await aiModelsService.generateImageFromEndpoint('https://fal.run/google/nano-banana-3', fullPrompt, {
      aspect_ratio: '1:1',
    });
  } catch {
    rawUrl = await aiModelsService.generateFluxImage(fullPrompt, '1:1');
  }
  if (!rawUrl) {
    throw new Error('Seamless pattern generation returned no image.');
  }

  const persisted = await persistTemporaryMediaUrl(rawUrl, { folder: 'nb3-patterns' }).catch(() => rawUrl);
  return savePatternSwatch({
    prompt: prompt.trim() || 'Seamless Pattern',
    style: styleId,
    src: persisted,
  });
}
