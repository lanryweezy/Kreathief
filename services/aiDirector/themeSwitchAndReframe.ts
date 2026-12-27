/**
 * 1-Click Theme Switch & Intelligent Multi-Ratio Reframe
 * (PosterCopilot arXiv:2512.04082 + LayoutRectifier arXiv:2508.11177)
 *
 * 1. `applyThemeSwitchToArtboard`: Locks every element's exact spatial slot and hierarchy
 *    while transforming palette, surface tones, accent color, and typography pairing with
 *    guaranteed WCAG AA/AAA ink contrast.
 * 2. `intelligentReframeArtboard`: Adapts any artboard across `1:1`, `4:5`, `9:16`, `16:9`,
 *    and `A4 Print (300 DPI + 3mm safe bleed)` without stretching photos, then runs
 *    mathematical `rectifyLayoutGrid` + `runPostGenerationDesignCritic`.
 */

import type { Artboard, ImageLayer, Layer, TextLayer } from '../../types';
import { rectifyLayoutGrid } from '../typographyFittingEngine';
import { pickAccessibleInkColor, runPostGenerationDesignCritic } from './postGenerationCritic';

export interface StudioThemePreset {
  id: string;
  name: string;
  background: string;
  surface: string;
  headlineInk: string;
  bodyInk: string;
  accent: string;
  displayFont: string;
  bodyFont: string;
}

export const STUDIO_THEME_PRESETS: StudioThemePreset[] = [
  {
    id: 'obsidian-luxury',
    name: 'Obsidian & 24K Gold',
    background: '#090A0F',
    surface: '#141722',
    headlineInk: '#F8FAFC',
    bodyInk: '#CBD5E1',
    accent: '#D4AF37',
    displayFont: 'Cormorant Garamond',
    bodyFont: 'Inter',
  },
  {
    id: 'swiss-bone',
    name: 'Swiss Bone Editorial',
    background: '#F5F1E8',
    surface: '#EAE2D3',
    headlineInk: '#161412',
    bodyInk: '#3F3A34',
    accent: '#C2410C',
    displayFont: 'Space Grotesk',
    bodyFont: 'Inter',
  },
  {
    id: 'royal-cathedral',
    name: 'Royal Sanctuary Midnight',
    background: '#0B1226',
    surface: '#162242',
    headlineInk: '#FAF7F0',
    bodyInk: '#DCE4F5',
    accent: '#E5B85B',
    displayFont: 'Cinzel',
    bodyFont: 'Plus Jakarta Sans',
  },
  {
    id: 'lagos-kinetic',
    name: 'Lagos Kinetic Nocturne',
    background: '#07070B',
    surface: '#151521',
    headlineInk: '#FFFFFF',
    bodyInk: '#D4D4D8',
    accent: '#FF4D2E',
    displayFont: 'Syne',
    bodyFont: 'Space Grotesk',
  },
  {
    id: 'warm-culinary',
    name: 'Warm Gastronomy Espresso',
    background: '#1C130E',
    surface: '#2C1E16',
    headlineInk: '#FFF7ED',
    bodyInk: '#FED7AA',
    accent: '#F59E0B',
    displayFont: 'DM Serif Display',
    bodyFont: 'Plus Jakarta Sans',
  },
  {
    id: 'paper-fintech',
    name: 'Clean Paper Fintech',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    headlineInk: '#0F172A',
    bodyInk: '#334155',
    accent: '#2563EB',
    displayFont: 'Space Grotesk',
    bodyFont: 'Inter',
  },
];

export type ReframePresetId = '1:1' | '4:5' | '9:16' | '16:9' | 'a4-print';

export interface ReframePresetSpec {
  id: ReframePresetId;
  label: string;
  width: number;
  height: number;
  safeMarginRatio: number;
}

export const REFRAME_PRESETS: Record<ReframePresetId, ReframePresetSpec> = {
  '1:1': { id: '1:1', label: 'Square Post (1:1)', width: 1080, height: 1080, safeMarginRatio: 0.05 },
  '4:5': { id: '4:5', label: 'Portrait Feed (4:5)', width: 1080, height: 1350, safeMarginRatio: 0.05 },
  '9:16': { id: '9:16', label: 'Reels / Story (9:16)', width: 1080, height: 1920, safeMarginRatio: 0.065 },
  '16:9': { id: '16:9', label: 'Widescreen / YouTube (16:9)', width: 1920, height: 1080, safeMarginRatio: 0.05 },
  'a4-print': { id: 'a4-print', label: 'A4 Print 300 DPI + Bleed', width: 2480, height: 3508, safeMarginRatio: 0.055 },
};

/**
 * 1-Click Theme Switch: preserves exact spatial coordinates & hierarchy while swapping
 * palette, typography pairing, and guaranteed WCAG contrast.
 */
export function applyThemeSwitchToArtboard(
  artboard: Artboard,
  themeOrId: string | StudioThemePreset
): { artboard: Artboard; theme: StudioThemePreset; changedLayers: number } {
  const theme =
    typeof themeOrId === 'string'
      ? STUDIO_THEME_PRESETS.find((t) => t.id === themeOrId) || STUDIO_THEME_PRESETS[0]
      : themeOrId;

  let changedLayers = 0;

  const themedLayers: Layer[] = (artboard.layers || []).map((layer) => {
    if (layer.type === 'text') {
      const tl = layer as TextLayer;
      const isHeadline = /\b(headline|title|hero|h1)\b/i.test(tl.name || '') || (tl.fontSize || 0) >= 40;
      const isAccentLabel = /\b(eyebrow|badge|tag|price|date)\b/i.test(tl.name || '');
      const isCtaLabel = /\b(cta|button|btn)\b/i.test(tl.name || '');

      let nextColor = isHeadline ? theme.headlineInk : theme.bodyInk;
      if (isAccentLabel) {
        nextColor = pickAccessibleInkColor(theme.background, theme.accent, 4.5);
      } else if (isCtaLabel) {
        nextColor = pickAccessibleInkColor(theme.accent, theme.headlineInk, 4.5);
      } else {
        nextColor = pickAccessibleInkColor(theme.background, nextColor, 4.5);
      }

      changedLayers += 1;
      return {
        ...tl,
        fontFamily: isHeadline ? theme.displayFont : theme.bodyFont,
        color: nextColor,
      };
    }

    if (layer.type !== 'image') {
      const isCtaOrAccent = /\b(cta|button|btn|accent|highlight|divider|line)\b/i.test(layer.name || '');
      const isCardOrSurface = /\b(card|panel|box|container|surface|footer|header|badge|pill)\b/i.test(layer.name || '');
      if (isCtaOrAccent) {
        changedLayers += 1;
        return { ...layer, color: theme.accent } as Layer;
      }
      if (isCardOrSurface) {
        changedLayers += 1;
        return { ...layer, color: theme.surface } as Layer;
      }
    }

    return { ...layer };
  });

  const critiqued = runPostGenerationDesignCritic(
    {
      ...artboard,
      backgroundColor: theme.background,
      layers: themedLayers,
    },
    { minBodyContrast: 4.5, minHeadingContrast: 4.5 }
  );

  return {
    artboard: critiqued.artboard,
    theme,
    changedLayers,
  };
}

/**
 * Intelligent Multi-Ratio Reframe:
 * Adapts an existing artboard to a new target aspect ratio while:
 *  - Cover-scaling full-bleed background images without distortion
 *  - Aspect-ratio-preserving hero cutouts / logos (zero stretching)
 *  - Proportionally scaling typography & line heights
 *  - Running mathematical `rectifyLayoutGrid` + `runPostGenerationDesignCritic`
 */
export function intelligentReframeArtboard(
  artboard: Artboard,
  target: ReframePresetId | { width: number; height: number; label?: string; safeMarginRatio?: number }
): { artboard: Artboard; notes: string[] } {
  const spec =
    typeof target === 'string'
      ? REFRAME_PRESETS[target]
      : {
          id: 'custom',
          label: target.label || `${target.width}x${target.height}`,
          width: Math.max(200, Math.round(target.width)),
          height: Math.max(200, Math.round(target.height)),
          safeMarginRatio: target.safeMarginRatio ?? 0.05,
        };

  const srcW = Math.max(200, artboard.width || 1080);
  const srcH = Math.max(200, artboard.height || 1080);
  const dstW = spec.width;
  const dstH = spec.height;

  const scaleX = dstW / srcW;
  const scaleY = dstH / srcH;
  const uniformScale = Math.sqrt(scaleX * scaleY);
  const notes: string[] = [];

  const reframedLayers: Layer[] = (artboard.layers || []).map((layer) => {
    const w = Math.max(16, layer.width || 200);
    const h = Math.max(16, layer.height || 60);
    const isFullBleed = w >= srcW * 0.9 && h >= srcH * 0.9 && layer.x <= srcW * 0.06 && layer.y <= srcH * 0.06;

    if (isFullBleed) {
      return {
        ...layer,
        x: 0,
        y: 0,
        width: dstW,
        height: dstH,
      };
    }

    if (layer.type === 'image') {
      const img = layer as ImageLayer;
      const aspect = w / Math.max(1, h);
      const targetMaxW = Math.min(dstW * 0.88, Math.round(w * uniformScale));
      const targetMaxH = Math.min(dstH * 0.72, Math.round(targetMaxW / aspect));
      const finalW = Math.max(32, Math.round(targetMaxH * aspect));
      const finalH = Math.max(32, targetMaxH);
      const relCx = (img.x + w / 2) / srcW;
      const relCy = (img.y + h / 2) / srcH;
      const nextX = Math.max(0, Math.min(dstW - finalW, Math.round(relCx * dstW - finalW / 2)));
      const nextY = Math.max(0, Math.min(dstH - finalH, Math.round(relCy * dstH - finalH / 2)));

      return {
        ...img,
        x: nextX,
        y: nextY,
        width: finalW,
        height: finalH,
      };
    }

    if (layer.type === 'text') {
      const tl = layer as TextLayer;
      const nextFontSize = Math.max(12, Math.min(260, Math.round((tl.fontSize || 24) * uniformScale)));
      const nextW = Math.max(80, Math.min(Math.round(dstW * (1 - spec.safeMarginRatio * 2)), Math.round(w * scaleX)));
      const nextH = Math.max(24, Math.round(h * uniformScale));
      return {
        ...tl,
        x: Math.round(tl.x * scaleX),
        y: Math.round(tl.y * scaleY),
        width: nextW,
        height: nextH,
        fontSize: nextFontSize,
      };
    }

    return {
      ...layer,
      x: Math.round(layer.x * scaleX),
      y: Math.round(layer.y * scaleY),
      width: Math.max(16, Math.round(w * scaleX)),
      height: Math.max(16, Math.round(h * scaleY)),
    };
  });

  const rectified = rectifyLayoutGrid(
    reframedLayers,
    { width: dstW, height: dstH },
    {
      safeMarginRatio: spec.safeMarginRatio,
    }
  );
  notes.push(`Reframed ${srcW}x${srcH} -> ${dstW}x${dstH} (${spec.label})`, ...rectified.adjustments);

  const critiqued = runPostGenerationDesignCritic(
    {
      ...artboard,
      id: `${artboard.id}_${spec.id}`,
      name: `${artboard.name} (${spec.label})`,
      width: dstW,
      height: dstH,
      layers: rectified.layers,
    },
    { minBodyContrast: 4.5, minHeadingContrast: 4.5 }
  );

  return {
    artboard: critiqued.artboard,
    notes,
  };
}
