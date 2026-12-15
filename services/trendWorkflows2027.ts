/**
 * 2027 Trend Workflows Engine
 *
 * Productizes the highest-demand 2027 graphic design trends into 1-click executable
 * canvas transformations, AI Creative Director prompt directives, and industry-to-trend
 * recommendations:
 *  - bedazzled:    Rhinestone / crystal-pave surface FX + crystal 3D accents
 *  - collage-drop: Phone-native UI pop-ups, digicam viewfinder, torn paper edges & tape pins
 *  - lofi-dither:  1-bit Atkinson / Floyd-Steinberg / Bayer bitmap dithering + duotone ink palettes
 *  - whimsical:    Playful mascot & die-cut sticker framing with warm tactile editorial contrast
 *  - ai-ugc:       Candid photorealistic lighting normalization & clean lifestyle flat-lay direction
 */

import type { Artboard, DitherAlgorithm, ImageLayer, Layer, TextLayer } from '../types';
import { DITHER_DUOTONE_PRESETS, type DitherDuotonePreset } from '../utils/collageFx';
import { defaultGemPitchForFontSize, type RhinestoneVariant } from '../utils/rhinestoneFilter';
import { buildCollageOverlaysForImage } from './collageFinishingEngine';
import { findStudio3DAssetById, searchLocalNb3CutoutsScored, type Studio3DAssetHit } from './cloudAssetsService';
import { generateLayerId } from '../utils/layers/layerUtils';

export type TrendWorkflow2027Id = 'bedazzled' | 'collage-drop' | 'lofi-dither' | 'whimsical' | 'ai-ugc';

export interface TrendWorkflow2027Spec {
  id: TrendWorkflow2027Id;
  slashCommand: string;
  name: string;
  tagline: string;
  bestForIndustries: string[];
  triggers: RegExp;
  directive: string;
  antiPatterns: string[];
  palette: {
    background: string;
    primaryText: string;
    secondaryText: string;
    accent: string;
  };
  displayFont: string;
  bodyFont: string;
  recommendedAssetQueries: string[];
  featuredCutoutIds?: string[];
}

export const TREND_WORKFLOWS_2027: readonly TrendWorkflow2027Spec[] = [
  {
    id: 'bedazzled',
    slashCommand: '/bedazzled',
    name: 'Bedazzled & Crystal Drop',
    tagline: 'Rhinestone-encrusted display typography, specular diamond glints & luxury crystal accents',
    bestForIndustries: ['beauty', 'skincare', 'fragrance', 'jewelry', 'streetwear', 'merch', 'holiday'],
    triggers: /(?:^|\s)\/bedazzled\b|\b(bedazzled|rhinestone|crystal.?pave|gem.?text|sparkle.?drop|bling.?type)\b/i,
    directive:
      'Coat hero display text in faceted rhinestone or crystal-pave surface FX over a high-contrast obsidian or candy-rose gallery backdrop so specular diamond glints pop. Keep body copy clean and crisp so sparkle reads as intentional luxury art direction.',
    antiPatterns: [
      'Applying rhinestone surface FX to small body text (< 36px) where gems blur legibility.',
      'Placing light crystal text on low-contrast pale backgrounds without dark framing.',
    ],
    palette: {
      background: '#0d0a14',
      primaryText: '#ff85d0',
      secondaryText: '#f5e9f3',
      accent: '#7dd3fc',
    },
    displayFont: 'Syne',
    bodyFont: 'Space Grotesk',
    recommendedAssetQueries: ['crystal sparkle', 'rhinestone bow', 'bedazzled heart'],
    featuredCutoutIds: [
      'nb3-27-bedaz-sparkle-star-cluster',
      'nb3-27-bedaz-rhinestone-bow',
      'nb3-27-bedaz-crystal-heart',
      'nb3-27-bedaz-rhinestone-phone-case',
      'nb3-27-bedaz-crystal-lip-gloss',
      'nb3-27-bedaz-pearl-gem-frame',
    ],
  },
  {
    id: 'collage-drop',
    slashCommand: '/collage-drop',
    name: 'Phone-Native Collage & Editorial',
    tagline: 'Layered frosted phone UI widgets, digicam viewfinder, torn paper edges & masking tape pins',
    bestForIndustries: ['fashion', 'apparel', 'editorial', 'social', 'creator', 'music', 'launch'],
    triggers:
      /(?:^|\s)\/collage-drop\b|\b(collage.?drop|phone.?collage|airdrop.?collage|scrapbook.?drop|digicam.?collage|mixed.?media.?collage)\b/i,
    directive:
      'Combine tactile analog mixed media (torn paper edges, masking tape pins) with phone-native frosted glass UI cutouts (Share Modal, Mini Music Player, Notification Pill, Digicam Viewfinder). Maintain deliberate editorial hierarchy so headlines remain unobstructed.',
    antiPatterns: [
      'Covering headline text or the primary product focal point with floating UI pop-ups.',
      'Stacking more than 3 collage hardware overlays on one small frame.',
    ],
    palette: {
      background: '#f2ede4',
      primaryText: '#141417',
      secondaryText: '#4b4b55',
      accent: '#ff4d2e',
    },
    displayFont: 'Anton',
    bodyFont: 'Space Mono',
    recommendedAssetQueries: ['collage phone ui', 'digicam viewfinder', 'risograph torn paper'],
    featuredCutoutIds: [
      'nb3-27-cui-camera-viewfinder',
      'nb3-27-cui-music-player',
      'nb3-27-cui-taped-polaroid',
      'nb3-27-cui-voice-memo-wave',
      'nb3-27-cui-numbered-spec-tag',
      'nb3-27-cui-airdrop-modal',
    ],
  },
  {
    id: 'lofi-dither',
    slashCommand: '/lofi-dither',
    name: 'Lo-Fi 1-Bit Bitmap Dither',
    tagline: 'Atkinson & Floyd-Steinberg error-diffusion bitmap prints in curated 2027 duotone ink palettes',
    bestForIndustries: ['streetwear', 'music', 'album', 'zine', 'tech', 'gaming', 'poster'],
    triggers:
      /(?:^|\s)\/lofi-dither\b|\b(lofi.?dither|bitmap.?dither|atkinson.?dither|floyd.?steinberg|1.?bit.?print|lo.?fi.?pixel|riso.?dither)\b/i,
    directive:
      'Transform photographic layers into authentic export-safe 1-bit Atkinson or Floyd-Steinberg dithered prints using a disciplined 2-tone ink-and-paper palette. Pair with crisp monospace or grotesk editorial typography and generous margins.',
    antiPatterns: [
      'Mixing muddy full-color stock gradients behind a strict 2-tone 1-bit dither hero.',
      'Setting pixelSize so large (> 6px) that portrait features become unrecognizable.',
    ],
    palette: {
      background: '#f4f1ea',
      primaryText: '#111318',
      secondaryText: '#3f4350',
      accent: '#e11d48',
    },
    displayFont: 'Space Grotesk',
    bodyFont: 'Space Mono',
    recommendedAssetQueries: ['lowpoly 90s', 'pixel chrome cursor', 'retro crt monitor'],
    featuredCutoutIds: [
      'nb3-27-lofi-lowpoly-crt-pc',
      'nb3-27-lofi-lowpoly-skull',
      'nb3-27-lofi-lowpoly-sneaker',
      'nb3-27-lofi-lowpoly-controller',
      'nb3-27-lofi-lowpoly-dolphin',
      'nb3-27-lofi-lowpoly-hand-peace',
    ],
  },
  {
    id: 'whimsical',
    slashCommand: '/whimsical',
    name: 'Whimsical Mascot & Sticker Pack',
    tagline: 'Playful rubber-hose mascots, tactile vinyl sticker drop shadows & cheerful warm typography',
    bestForIndustries: ['food', 'coffee', 'bakery', 'cafe', 'candles', 'snacks', 'stickers', 'pod'],
    triggers:
      /(?:^|\s)\/whimsical\b|\b(whimsical|mascot.?pack|googly.?eye|sticker.?pack|playful.?mascot|quirky.?label)\b/i,
    directive:
      'Build warm, personality-rich layouts with friendly chunky display type, tactile die-cut sticker separation shadows on cutouts, and playful retro mascots. Keep product name and key metadata ultra-clean so the whimsical illustration feels intentional.',
    antiPatterns: [
      'Over-crowding the canvas with clashing neon colors instead of warm tactile stationery tones.',
      'Using sterile corporate sans-serif headlines that clash with playful mascot art.',
    ],
    palette: {
      background: '#fff8ec',
      primaryText: '#1f1a17',
      secondaryText: '#574c44',
      accent: '#f97316',
    },
    displayFont: 'Fredoka',
    bodyFont: 'Plus Jakarta Sans',
    recommendedAssetQueries: ['retro mascot', 'coffee mascot', 'earth mascot', 'vinyl badge'],
    featuredCutoutIds: [
      'nb3-27-whim-googly-croissant',
      'nb3-27-whim-smiling-matcha',
      'nb3-27-whim-skate-mushroom',
      'nb3-27-whim-disco-strawberry',
      'nb3-27-vint-retro-rubberhose-coffee',
    ],
  },
  {
    id: 'ai-ugc',
    slashCommand: '/ai-ugc',
    name: 'AI Hyperreal Lifestyle & UGC',
    tagline: 'Natural directional daylight, candid product-in-hand framing & zero synthetic clutter',
    bestForIndustries: ['ecommerce', 'skincare', 'beverage', 'dtc', 'product', 'wellness', 'real-estate'],
    triggers: /(?:^|\s)\/ai-ugc\b|\b(ai.?ugc|hyperreal|lifestyle.?ugc|candid.?product|natural.?flash|ugc.?ad)\b/i,
    directive:
      'Strip artificial neon glows and heavy drop shadows. Emphasize clean, warm natural-daylight contrast, authentic candid framing, editorial serif/sans caption typography, and scene-matched lighting (pair with Harmonize or Relight on dropped cutouts).',
    antiPatterns: [
      'Plastic over-saturated filters or heavy cyan/magenta cyber glows on lifestyle photography.',
      'Giant promotional starbursts that break the authentic UGC creator look.',
    ],
    palette: {
      background: '#f7f4ef',
      primaryText: '#18181b',
      secondaryText: '#52525b',
      accent: '#0f766e',
    },
    displayFont: 'Instrument Serif',
    bodyFont: 'Inter',
    recommendedAssetQueries: ['skincare bottle', 'editorial coffee', 'minimal lifestyle prop'],
  },
];

export function get2027TrendWorkflowById(id: string): TrendWorkflow2027Spec | null {
  return TREND_WORKFLOWS_2027.find((w) => w.id === id) || null;
}

export function match2027TrendWorkflow(prompt: string): TrendWorkflow2027Spec | null {
  if (!prompt || !prompt.trim()) {
    return null;
  }
  for (const wf of TREND_WORKFLOWS_2027) {
    if (wf.triggers.test(prompt)) {
      return wf;
    }
  }
  return null;
}

export interface TrendRecommendation {
  primary: TrendWorkflow2027Spec;
  secondary: TrendWorkflow2027Spec;
  reason: string;
}

/**
 * Recommends the highest-performing 2027 trend workflows for a user's industry or product brief.
 */
export function recommend2027TrendForBrief(brief: string): TrendRecommendation {
  const lower = (brief || '').toLowerCase();
  const byId = (id: TrendWorkflow2027Id) => TREND_WORKFLOWS_2027.find((w) => w.id === id)!;

  if (/\b(beauty|skincare|lip|gloss|fragrance|perfume|jewelry|nail|glam|crystal|holiday|party|drop)\b/.test(lower)) {
    return {
      primary: byId('bedazzled'),
      secondary: byId('ai-ugc'),
      reason:
        'Beauty, fragrance, and limited drops perform strongest with high-contrast bedazzled sparkle teasers paired with candid UGC product shots.',
    };
  }
  if (/\b(coffee|cafe|bakery|food|snack|burger|drink|matcha|candle|tea|restaurant|sticker|merch)\b/.test(lower)) {
    return {
      primary: byId('whimsical'),
      secondary: byId('collage-drop'),
      reason:
        'Food, cafe, and small-batch brands gain immediate shelf warmth from whimsical mascot stickers and tactile packaging contrast.',
    };
  }
  if (/\b(streetwear|hoodie|tee|t-?shirt|album|music|vinyl|zine|concert|punk|metal|gothic|skate|rave)\b/.test(lower)) {
    return {
      primary: byId('lofi-dither'),
      secondary: byId('collage-drop'),
      reason:
        'Streetwear, music, and zine releases stand out in polished feeds with 1-bit Atkinson/Riso bitmap dithering and raw mixed-media collage.',
    };
  }
  if (/\b(fashion|lookbook|editorial|magazine|launch|social|reel|tiktok|creator|podcast|campaign)\b/.test(lower)) {
    return {
      primary: byId('collage-drop'),
      secondary: byId('bedazzled'),
      reason:
        'Editorial campaigns and creator launches drive high saves using phone-native UI overlays, digicam viewfinders, and taped collage framing.',
    };
  }
  return {
    primary: byId('ai-ugc'),
    secondary: byId('collage-drop'),
    reason:
      'Product and DTC brands convert best with authentic natural-light UGC framing accented by subtle editorial collage callouts.',
  };
}

export function format2027TrendDirective(wf: TrendWorkflow2027Spec): string {
  const antiLines = wf.antiPatterns.map((a) => `  * Avoid: ${a}`).join('\n');
  return [
    `ACTIVE 2027 TREND WORKFLOW: ${wf.name} (${wf.slashCommand})`,
    `- Direction: ${wf.directive}`,
    `- Palette Target: bg ${wf.palette.background}, primary ${wf.palette.primaryText}, secondary ${wf.palette.secondaryText}, accent ${wf.palette.accent}`,
    `- Type Pairing: ${wf.displayFont} (display) + ${wf.bodyFont} (body)`,
    `- Recommended 3D Cutout Queries: ${wf.recommendedAssetQueries.join(', ')}`,
    `- Guardrails:\n${antiLines}`,
    `- Execution Tip: You can call \`apply_2027_trend_workflow\` with \`workflowId: "${wf.id}"\` to apply the deterministic visual foundation in one step, then fine-tune placement.`,
  ].join('\n');
}

export interface Apply2027TrendOptions {
  ditherPresetId?: string;
  ditherAlgorithm?: DitherAlgorithm;
  rhinestoneVariant?: RhinestoneVariant;
  addAccentCutout?: boolean;
  targetLayerId?: string;
}

export interface Apply2027TrendPlan {
  workflow: TrendWorkflow2027Spec;
  backgroundColor: string;
  layerUpdates: Array<{ id: string; patch: Partial<Layer> }>;
  addedLayers: Layer[];
  suggestedAssets: Studio3DAssetHit[];
  notes: string[];
}

function findDitherPreset(presetId?: string): DitherDuotonePreset {
  if (presetId) {
    const found = DITHER_DUOTONE_PRESETS.find((p) => p.id === presetId.toLowerCase());
    if (found) {
      return found;
    }
  }
  return DITHER_DUOTONE_PRESETS[0]!;
}

function isHeroImage(layer: Layer, artboard: Artboard): layer is ImageLayer {
  if (layer.type !== 'image' || layer.locked || !layer.visible) {
    return false;
  }
  const area = (layer.width || 0) * (layer.height || 0);
  const boardArea = Math.max(1, artboard.width * artboard.height);
  return area > boardArea * 0.02;
}

function isFullBleedBackdrop(layer: ImageLayer, artboard: Artboard): boolean {
  return (layer.width || 0) >= artboard.width * 0.92 && (layer.height || 0) >= artboard.height * 0.92;
}

/**
 * Computes a deterministic, undoable live-canvas transformation plan for a 2027 Trend Workflow.
 * Pure function (does not mutate Zustand state directly) so it can be unit-tested cleanly
 * and applied transactionally by `apply_2027_trend_workflow`.
 */
export function build2027TrendWorkflowPlan(
  artboard: Artboard,
  workflowId: TrendWorkflow2027Id,
  options: Apply2027TrendOptions = {}
): Apply2027TrendPlan {
  const workflow = get2027TrendWorkflowById(workflowId) || TREND_WORKFLOWS_2027[0]!;
  const layerUpdates: Array<{ id: string; patch: Partial<Layer> }> = [];
  const addedLayers: Layer[] = [];
  const notes: string[] = [];

  const unlockedTexts = artboard.layers.filter(
    (l): l is TextLayer => l.type === 'text' && !l.locked && l.visible !== false
  );
  const sortedTexts = [...unlockedTexts].sort((a, b) => (b.fontSize || 24) - (a.fontSize || 24));
  const headline = sortedTexts[0];

  const allImages = artboard.layers.filter((l): l is ImageLayer => isHeroImage(l, artboard));
  const targetImages = options.targetLayerId ? allImages.filter((img) => img.id === options.targetLayerId) : allImages;
  const nonBackdropImages = targetImages.filter((img) => !isFullBleedBackdrop(img, artboard));
  const primaryImages = nonBackdropImages.length > 0 ? nonBackdropImages : targetImages;

  let backgroundColor = workflow.palette.background;

  if (workflow.id === 'bedazzled') {
    const variant: RhinestoneVariant = options.rhinestoneVariant === 'crystal-pave' ? 'crystal-pave' : 'rhinestone';
    if (headline) {
      const pitch = defaultGemPitchForFontSize(headline.fontSize);
      layerUpdates.push({
        id: headline.id,
        patch: {
          fontFamily: workflow.displayFont,
          color: workflow.palette.primaryText,
          surfaceEffect: {
            enabled: true,
            preset: variant,
            scale: pitch,
            intensity: 1.15,
          },
        } as Partial<Layer>,
      });
      notes.push(`Coated headline "${headline.text.slice(0, 28)}" with ${variant} surface FX (gem pitch ${pitch}px).`);
    }
    for (const secondary of sortedTexts.slice(1)) {
      layerUpdates.push({
        id: secondary.id,
        patch: {
          fontFamily: workflow.bodyFont,
          color: workflow.palette.secondaryText,
        } as Partial<Layer>,
      });
    }
    const productTargets = options.targetLayerId ? primaryImages : nonBackdropImages;
    for (const img of productTargets) {
      const imgPitch = Math.max(8, Math.min(20, Math.round(Math.min(img.width || 320, img.height || 320) * 0.032)));
      layerUpdates.push({
        id: img.id,
        patch: {
          surfaceEffect: {
            enabled: true,
            preset: variant,
            scale: imgPitch,
            intensity: 1.2,
          },
          filters: {
            ...(img.filters || {}),
            contrast: Math.max(108, img.filters?.contrast ?? 100),
            saturation: Math.max(112, img.filters?.saturation ?? 100),
          },
        } as Partial<Layer>,
      });
    }
    if (productTargets.length > 0) {
      notes.push(`Coated ${productTargets.length} product/image layer(s) in ${variant} faceted crystals.`);
    }

    if (options.addAccentCutout !== false) {
      const sparkleAsset = findStudio3DAssetById('nb3-27-bedaz-sparkle-star-cluster');
      if (sparkleAsset) {
        const anchor = productTargets[0] || headline;
        const flareSize = Math.round(
          Math.max(88, Math.min(200, (anchor ? Math.min(anchor.width || 240, anchor.height || 240) : 260) * 0.36))
        );
        const rawX = anchor
          ? Math.round(anchor.x + (anchor.width || 240) - flareSize * 0.65)
          : Math.round(artboard.width - flareSize - 42);
        const rawY = anchor ? Math.round(anchor.y - flareSize * 0.28) : 48;
        const x = Math.max(12, Math.min(artboard.width - flareSize - 12, rawX));
        const y = Math.max(12, Math.min(artboard.height - flareSize - 12, rawY));
        addedLayers.push({
          id: generateLayerId('image'),
          type: 'image',
          name: 'Optical Sparkle Flare',
          src: sparkleAsset.src,
          x,
          y,
          width: flareSize,
          height: flareSize,
          rotation: 8,
          opacity: 1,
          locked: false,
          visible: true,
          flipX: false,
          flipY: false,
        });
        notes.push('Added optical chrome-diamond sparkle flare on the primary specular highlight corner.');
      }
    }
    notes.push('Set dark gallery backdrop (#0d0a14) so crystal facets and specular highlights pop.');
  } else if (workflow.id === 'collage-drop') {
    const heroImg = primaryImages[0];
    if (heroImg && !isFullBleedBackdrop(heroImg, artboard)) {
      layerUpdates.push({
        id: heroImg.id,
        patch: {
          tornEdge: {
            enabled: true,
            roughness: 0.55,
            paperBorder: 7,
            paperColor: '#f7f4ec',
            shadow: true,
            edges: { top: true, right: true, bottom: true, left: true },
            seed: 2027,
          },
        } as Partial<Layer>,
      });
      const overlays = buildCollageOverlaysForImage(heroImg, ['tape', 'pin']);
      addedLayers.push(...overlays);
      notes.push(`Added torn-paper edge and ${overlays.length} tactile tape/pin overlay(s) to "${heroImg.name}".`);
    }

    if (options.addAccentCutout !== false) {
      const preferredId = heroImg ? 'nb3-27-cui-music-player' : 'nb3-27-cui-airdrop-modal';
      const asset = findStudio3DAssetById(preferredId);
      if (asset) {
        const w = Math.round(Math.min(artboard.width * 0.34, 340));
        const h = w;
        const x = Math.max(24, Math.round(artboard.width - w - 36));
        const y = Math.max(24, Math.round(artboard.height - h - 40));
        const cutoutLayer: ImageLayer = {
          id: generateLayerId('image'),
          type: 'image',
          name: asset.name,
          src: asset.src,
          x,
          y,
          width: w,
          height: h,
          rotation: -3,
          opacity: 1,
          locked: false,
          visible: true,
          flipX: false,
          flipY: false,
        };
        addedLayers.push(cutoutLayer);
        notes.push(`Placed Phone-Native Collage UI cutout "${asset.name}" in bottom-right safe zone.`);
      }
    }

    if (headline) {
      layerUpdates.push({
        id: headline.id,
        patch: {
          fontFamily: workflow.displayFont,
          color: workflow.palette.primaryText,
        } as Partial<Layer>,
      });
    }
    for (const secondary of sortedTexts.slice(1)) {
      layerUpdates.push({
        id: secondary.id,
        patch: {
          fontFamily: workflow.bodyFont,
          color: workflow.palette.secondaryText,
        } as Partial<Layer>,
      });
    }
  } else if (workflow.id === 'lofi-dither') {
    const preset = findDitherPreset(options.ditherPresetId);
    const algorithm: DitherAlgorithm = options.ditherAlgorithm || preset.algorithm;
    backgroundColor = preset.paperColor;

    for (const img of primaryImages) {
      layerUpdates.push({
        id: img.id,
        patch: {
          printEffect: {
            enabled: true,
            mode: 'dither',
            ditherAlgorithm: algorithm,
            cellSize: preset.cellSize,
            contrast: preset.contrast,
            levels: preset.levels,
            inkColor: preset.inkColor,
            paperColor: preset.paperColor,
            seed: 1984,
          },
        } as Partial<Layer>,
      });
    }

    if (primaryImages.length > 0) {
      notes.push(
        `Applied 1-bit ${algorithm} bitmap dither ("${preset.label}", ink ${preset.inkColor} / paper ${preset.paperColor}) to ${primaryImages.length} image layer(s).`
      );
    } else {
      notes.push(
        `Applied "${preset.label}" 1-bit duotone paper/ink theme (${preset.inkColor} on ${preset.paperColor}).`
      );
    }

    if (headline) {
      layerUpdates.push({
        id: headline.id,
        patch: {
          fontFamily: workflow.displayFont,
          color: preset.inkColor,
        } as Partial<Layer>,
      });
    }
    for (const secondary of sortedTexts.slice(1)) {
      layerUpdates.push({
        id: secondary.id,
        patch: {
          fontFamily: workflow.bodyFont,
          color: preset.inkColor,
        } as Partial<Layer>,
      });
    }
  } else if (workflow.id === 'whimsical') {
    if (headline) {
      layerUpdates.push({
        id: headline.id,
        patch: {
          fontFamily: workflow.displayFont,
          color: workflow.palette.primaryText,
          shadow: {
            enabled: true,
            color: workflow.palette.accent,
            blur: 0,
            offsetX: 4,
            offsetY: 4,
          },
        } as Partial<Layer>,
      });
    }
    for (const secondary of sortedTexts.slice(1)) {
      layerUpdates.push({
        id: secondary.id,
        patch: {
          fontFamily: workflow.bodyFont,
          color: workflow.palette.secondaryText,
        } as Partial<Layer>,
      });
    }
    for (const img of primaryImages) {
      layerUpdates.push({
        id: img.id,
        patch: {
          shadow: {
            enabled: true,
            color: 'rgba(31, 26, 23, 0.22)',
            blur: 0,
            offsetX: 6,
            offsetY: 6,
          },
        } as Partial<Layer>,
      });
    }
    if (options.addAccentCutout !== false) {
      const mascot = findStudio3DAssetById('nb3-27-vint-retro-rubberhose-coffee');
      if (mascot) {
        const size = Math.round(Math.min(artboard.width * 0.24, 240));
        addedLayers.push({
          id: generateLayerId('image'),
          type: 'image',
          name: mascot.name,
          src: mascot.src,
          x: Math.max(24, artboard.width - size - 36),
          y: Math.max(24, artboard.height - size - 36),
          width: size,
          height: size,
          rotation: 6,
          opacity: 1,
          locked: false,
          visible: true,
          flipX: false,
          flipY: false,
        });
        notes.push(`Placed whimsical mascot cutout "${mascot.name}" with hard offset sticker framing.`);
      }
    }
    notes.push('Applied warm cream stationery backdrop (#fff8ec) and chunky playful offset sticker typography.');
  } else if (workflow.id === 'ai-ugc') {
    for (const img of primaryImages) {
      layerUpdates.push({
        id: img.id,
        patch: {
          printEffect: undefined,
          filters: {
            ...(img.filters || {}),
            brightness: 103,
            contrast: 105,
            saturation: 104,
            artisticFilter: undefined,
          },
          shadow: {
            enabled: true,
            color: 'rgba(24, 24, 27, 0.14)',
            blur: 28,
            offsetX: 0,
            offsetY: 14,
          },
        } as Partial<Layer>,
      });
    }
    if (headline) {
      layerUpdates.push({
        id: headline.id,
        patch: {
          fontFamily: workflow.displayFont,
          color: workflow.palette.primaryText,
          shadow: undefined,
        } as Partial<Layer>,
      });
    }
    for (const secondary of sortedTexts.slice(1)) {
      layerUpdates.push({
        id: secondary.id,
        patch: {
          fontFamily: workflow.bodyFont,
          color: workflow.palette.secondaryText,
        } as Partial<Layer>,
      });
    }
    notes.push(
      'Normalized image layers to warm natural daylight contrast, removed synthetic print/neon filters, and set clean editorial UGC typography.'
    );
  }

  // Surface top matching 3D cutouts for quick follow-up drops inside AI Chat
  const suggestedMap = new Map<string, Studio3DAssetHit>();
  for (const id of workflow.featuredCutoutIds || []) {
    const exact = findStudio3DAssetById(id);
    if (exact && !suggestedMap.has(exact.id)) {
      suggestedMap.set(exact.id, exact);
    }
  }
  for (const q of workflow.recommendedAssetQueries) {
    if (suggestedMap.size >= 6) {
      break;
    }
    for (const scored of searchLocalNb3CutoutsScored(q, 3)) {
      if (!suggestedMap.has(scored.hit.id) && suggestedMap.size < 6) {
        suggestedMap.set(scored.hit.id, scored.hit);
      }
    }
  }

  return {
    workflow,
    backgroundColor,
    layerUpdates,
    addedLayers,
    suggestedAssets: [...suggestedMap.values()],
    notes,
  };
}
