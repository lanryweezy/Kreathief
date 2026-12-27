/**
 * 1-Click Omnichannel Campaign Multiplier
 * Deterministically reflows a single approved hero artboard into a complete
 * multi-format campaign pack while preserving brand tokens, surfaceEffect,
 * Smart Photo Clipping Frames, and editable typography:
 * - Instagram 3-Slide Carousel (1080x1350 x 3)
 * - 9:16 Animated Reel Cover (1080x1920)
 * - YouTube Thumbnail (1280x720)
 * - Print Flyer A4 Ratio (1240x1754)
 */

import { v4 as uuidv4 } from '../utils/uuid';
import type { Artboard, BrandKit, Layer, LockedProductReference, TextLayer } from '../types';
import { classifyLayerRole } from './smartResizeEngine';
import { enforceBrandKitGuardrails } from './brandGuardrailsEngine';
import { enforceLockedProductReferenceOnLayers } from './productReferenceLock';

export interface CampaignMultiplierOptions {
  includeAbThumbnails?: boolean;
  includeFiveHooks?: boolean;
}

export interface CampaignMultiplierResult {
  artboards: Artboard[];
  formatsGenerated: string[];
  latencyMs: number;
}

const YT_AB_HOOKS: ReadonlyArray<{ key: string; angle: string; defaultCopy: string }> = [
  { key: 'curiosity', angle: 'Curiosity Gap', defaultCopy: 'STOP DOING THIS' },
  { key: 'contrast', angle: 'Before / After', defaultCopy: 'THE REAL DIFFERENCE' },
  { key: 'proof', angle: 'Direct Proof', defaultCopy: '10X FASTER WORKFLOW' },
];

const AD_BATCH_HOOKS: ReadonlyArray<{ key: string; angle: string; headline: string; easing: string }> = [
  { key: 'interrupt', angle: 'Pattern Interrupt', headline: 'WAIT — WATCH THIS', easing: 'expo-out' },
  { key: 'claim', angle: 'Bold Outcome', headline: 'SHIP IN 60 SECONDS', easing: 'spring' },
  { key: 'question', angle: 'Open Loop', headline: 'STILL DOING THIS MANUALLY?', easing: 'ease-out' },
  { key: 'proof', angle: 'Social Proof', headline: 'HOW PRO STUDIOS DO IT', easing: 'back-out' },
  { key: 'cta', angle: 'Direct Offer', headline: 'TRY IT FREE TODAY', easing: 'expo-out' },
];

/**
 * Truncates any thumbnail title cleanly to 4-5 high-impact words max.
 */
export function clampThumbnailWords(text: string, maxWords = 5): string {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, Math.max(1, maxWords)).join(' ');
}

/**
 * Generates a 3-option YouTube A/B Thumbnail Pack (1280x720, 4-5 words max per headline).
 */
export function buildYoutubeAbThumbnailPack(hero: Artboard, startX?: number): Artboard[] {
  const srcW = hero.width || 1080;
  const srcH = hero.height || 1350;
  const baseX = startX ?? (hero.x || 0) + srcW + 160;
  const gap = 120;

  return YT_AB_HOOKS.map((variant, idx) => {
    const layers = reflowHorizontalSplit(cloneLayersWithNewIds(hero.layers || []), srcW, srcH, 1280, 720);
    const headlineLayer = layers.find((l) => l.type === 'text') as TextLayer | undefined;
    if (headlineLayer) {
      headlineLayer.text = clampThumbnailWords(variant.defaultCopy, 5);
      headlineLayer.fontSize = Math.max(62, Math.min(92, headlineLayer.fontSize || 76));
      headlineLayer.fontWeight = '900';
      headlineLayer.letterSpacing = -2;
    }
    return {
      id: `ab_yt_${variant.key}_${uuidv4().slice(0, 6)}`,
      name: `${hero.name || 'Campaign'} — YT A/B ${String.fromCharCode(65 + idx)} (${variant.angle})`,
      x: baseX + idx * (1280 + gap),
      y: (hero.y || 0) + srcH + 180,
      width: 1280,
      height: 720,
      backgroundColor: hero.backgroundColor || '#0B0B0D',
      layers,
    };
  });
}

/**
 * Generates a 5-Hook Batch Ad Multiplier Pack (1080x1920 9:16 openers) for weekly client retainers.
 */
export function buildFiveHookBatchPack(hero: Artboard, startX?: number): Artboard[] {
  const srcW = hero.width || 1080;
  const srcH = hero.height || 1350;
  const baseX = startX ?? (hero.x || 0);
  const gap = 120;

  return AD_BATCH_HOOKS.map((hook, idx) => {
    const layers = cloneLayersWithNewIds(hero.layers || []).map((l, lIdx) => {
      const scaled = scaleLayerToCanvas(l, srcW, srcH, 1080, 1920);
      return {
        ...scaled,
        animation: {
          type: l.type === 'text' ? 'slide' : 'fade',
          direction: 'up',
          duration: 0.55,
          delay: Number((lIdx * 0.06).toFixed(2)),
          easing: hook.easing,
        },
      } as Layer;
    });

    const primaryText = layers.find((l) => l.type === 'text') as TextLayer | undefined;
    if (primaryText) {
      primaryText.text = clampThumbnailWords(hook.headline, 5);
    }

    return {
      id: `ab_hook_${hook.key}_${uuidv4().slice(0, 6)}`,
      name: `${hero.name || 'Campaign'} — Hook 0${idx + 1} (${hook.angle})`,
      x: baseX + idx * (1080 + gap),
      y: (hero.y || 0) + srcH + 1080,
      width: 1080,
      height: 1920,
      backgroundColor: hero.backgroundColor || '#0B0B0D',
      layers,
      motionSettings: {
        ...(hero.motionSettings || {}),
        camera: idx % 2 === 0 ? 'dolly-push' : 'beat-punch',
        duration: 5,
      },
    };
  });
}

function cloneLayersWithNewIds(layers: Layer[]): Layer[] {
  return layers.map((l) => ({
    ...structuredClone(l),
    id: `${l.id.slice(0, 8)}_${uuidv4().slice(0, 6)}`,
  }));
}

function scaleLayerToCanvas(layer: Layer, srcW: number, srcH: number, dstW: number, dstH: number): Layer {
  const sx = dstW / Math.max(1, srcW);
  const sy = dstH / Math.max(1, srcH);
  const uniform = Math.min(sx, sy);

  const next: any = {
    ...layer,
    x: Math.round((layer.x || 0) * sx),
    y: Math.round((layer.y || 0) * sy),
    width: Math.max(24, Math.round(((layer as any).width || 120) * sx)),
    height: Math.max(20, Math.round(((layer as any).height || 48) * sy)),
  };

  if (layer.type === 'text') {
    const t = layer as TextLayer;
    next.fontSize = Math.max(14, Math.min(180, Math.round((t.fontSize || 32) * uniform)));
  }

  return next as Layer;
}

function reflowHorizontalSplit(layers: Layer[], srcW: number, srcH: number, dstW: number, dstH: number): Layer[] {
  const SAFE_X = Math.round(dstW * 0.05);
  const SAFE_Y = Math.round(dstH * 0.08);
  let textCursorY = SAFE_Y + 40;

  return layers.map((l) => {
    const role = classifyLayerRole(l, layers, srcW, srcH);
    const scaled = scaleLayerToCanvas(l, srcW, srcH, dstW, dstH);

    if (role === 'background') {
      return { ...scaled, x: 0, y: 0, width: dstW, height: dstH };
    }
    if (l.type === 'image' || Boolean((l as any).isFrame)) {
      const heroW = Math.round(dstW * 0.44);
      const heroH = Math.round(dstH * 0.82);
      return {
        ...scaled,
        x: dstW - heroW - SAFE_X,
        y: Math.round((dstH - heroH) / 2),
        width: heroW,
        height: heroH,
      };
    }
    if (l.type === 'text') {
      const t = scaled as TextLayer;
      const clampedW = Math.round(dstW * 0.46);
      const yPos = Math.min(dstH - SAFE_Y - 60, textCursorY);
      textCursorY += Math.max(54, Math.round((t.fontSize || 32) * 1.45));
      return {
        ...t,
        x: SAFE_X,
        y: yPos,
        width: clampedW,
        textAlign: 'left',
      };
    }
    return scaled;
  });
}

function buildCarouselSlide(hero: Artboard, slideNum: 1 | 2 | 3, offsetX: number): Artboard {
  const W = 1080;
  const H = 1350;
  const srcW = hero.width || 1080;
  const srcH = hero.height || 1350;
  const padX = Math.round(W * 0.075);
  const padY = Math.round(H * 0.055);
  const baseLayers = cloneLayersWithNewIds(hero.layers || []).map((l) => scaleLayerToCanvas(l, srcW, srcH, W, H));
  const primaryText = baseLayers.find((l) => l.type === 'text') as TextLayer | undefined;
  const fontFamily = primaryText?.fontFamily || 'Plus Jakarta Sans';
  const accentColor = primaryText?.color || '#F59E0B';

  if (slideNum === 2) {
    // Editorial Spotlight slide: emphasize hero imagery + varied rhythm
    baseLayers.forEach((l: any) => {
      if (l.type === 'text' && (l.fontSize || 24) >= 48) {
        l.text = 'WHY THIS STANDS OUT';
        l.fontSize = Math.round((l.fontSize || 64) * 0.85);
      }
    });
  } else if (slideNum === 3) {
    // Conversion CTA slide: bold action statement
    baseLayers.forEach((l: any) => {
      if (l.type === 'text' && (l.fontSize || 24) >= 48) {
        l.text = 'SAVE & EXPLORE NOW';
      }
    });
  }

  // Consistent editorial slide counter & swipe cue (never cluttered on final slide)
  const continuityLayers: Layer[] = [
    {
      id: `txt_counter_${slideNum}_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Slide Counter',
      text: `0${slideNum} / 03`,
      x: padX,
      y: padY,
      width: 140,
      height: 34,
      fontSize: 20,
      fontFamily,
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      letterSpacing: 2,
      lineHeight: 1.1,
      textTransform: 'uppercase',
      color: accentColor,
      rotation: 0,
      opacity: 0.85,
      locked: false,
      visible: true,
    },
  ];

  if (slideNum < 3) {
    continuityLayers.push({
      id: `txt_swipe_${slideNum}_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Swipe Indicator',
      text: 'SWIPE ->',
      x: W - padX - 160,
      y: H - padY - 34,
      width: 160,
      height: 34,
      fontSize: 18,
      fontFamily,
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'right',
      letterSpacing: 2.5,
      lineHeight: 1.1,
      textTransform: 'uppercase',
      color: accentColor,
      rotation: 0,
      opacity: 0.9,
      locked: false,
      visible: true,
    });
  }

  return {
    id: `ab_carousel_${slideNum}_${uuidv4().slice(0, 6)}`,
    name: `${hero.name || 'Campaign'} — IG Slide ${slideNum}/3`,
    x: offsetX,
    y: hero.y || 0,
    width: W,
    height: H,
    backgroundColor: hero.backgroundColor || '#0B0B0D',
    textureOverlay: hero.textureOverlay,
    layers: [...baseLayers, ...continuityLayers],
  };
}

/**
 * Multiplies one approved hero artboard into a 6-artboard omnichannel campaign pack.
 */
export function multiplyHeroToOmnichannelCampaign(
  hero: Artboard,
  brandKit?: BrandKit | null,
  lockedProduct?: LockedProductReference | null,
  options?: CampaignMultiplierOptions
): CampaignMultiplierResult {
  const t0 = performance.now();
  const srcW = hero.width || 1080;
  const srcH = hero.height || 1350;
  const baseX = (hero.x || 0) + srcW + 160;
  const gap = 140;

  // 1-3: Instagram 3-Slide Carousel
  const slide1 = buildCarouselSlide(hero, 1, baseX);
  const slide2 = buildCarouselSlide(hero, 2, baseX + (1080 + gap));
  const slide3 = buildCarouselSlide(hero, 3, baseX + (1080 + gap) * 2);

  // 4: 9:16 Animated Reel Cover (1080x1920) with staggered motion animations
  const reelLayers = cloneLayersWithNewIds(hero.layers || []).map((l, idx) => {
    const scaled = scaleLayerToCanvas(l, srcW, srcH, 1080, 1920);
    return {
      ...scaled,
      animation: {
        type: l.type === 'text' ? 'slide-up' : 'fade',
        duration: 0.65,
        delay: Number((idx * 0.08).toFixed(2)),
        easing: 'ease-out',
      },
    } as Layer;
  });
  const reelBoard: Artboard = {
    id: `ab_reel_${uuidv4().slice(0, 6)}`,
    name: `${hero.name || 'Campaign'} — 9:16 Animated Reel`,
    x: baseX + (1080 + gap) * 3,
    y: hero.y || 0,
    width: 1080,
    height: 1920,
    backgroundColor: hero.backgroundColor || '#0B0B0D',
    layers: reelLayers,
  };

  // 5: YouTube Thumbnail (1280x720) — horizontal editorial split
  const ytLayers = reflowHorizontalSplit(cloneLayersWithNewIds(hero.layers || []), srcW, srcH, 1280, 720);
  const ytBoard: Artboard = {
    id: `ab_yt_${uuidv4().slice(0, 6)}`,
    name: `${hero.name || 'Campaign'} — YouTube Thumbnail`,
    x: baseX + (1080 + gap) * 4,
    y: hero.y || 0,
    width: 1280,
    height: 720,
    backgroundColor: hero.backgroundColor || '#0B0B0D',
    layers: ytLayers,
  };

  // 6: Print Flyer A4 Ratio (1240x1754)
  const printLayers = cloneLayersWithNewIds(hero.layers || []).map((l) =>
    scaleLayerToCanvas(l, srcW, srcH, 1240, 1754)
  );
  const printBoard: Artboard = {
    id: `ab_print_${uuidv4().slice(0, 6)}`,
    name: `${hero.name || 'Campaign'} — Print Flyer A4`,
    x: baseX + (1080 + gap) * 4 + 1280 + gap,
    y: hero.y || 0,
    width: 1240,
    height: 1754,
    backgroundColor: hero.backgroundColor || '#0B0B0D',
    layers: printLayers,
  };

  const rawArtboards = [slide1, slide2, slide3, reelBoard, ytBoard, printBoard];
  const formatsGenerated = [
    'IG Carousel (3 Slides 1080x1350)',
    '9:16 Animated Reel Cover (1080x1920)',
    'YouTube Thumbnail (1280x720)',
    'Print Flyer A4 (1240x1754)',
  ];
  if (options?.includeAbThumbnails) {
    rawArtboards.push(...buildYoutubeAbThumbnailPack(hero, baseX));
    formatsGenerated.push('YouTube A/B Thumbnail Pack (3x 1280x720)');
  }
  if (options?.includeFiveHooks) {
    rawArtboards.push(...buildFiveHookBatchPack(hero, baseX));
    formatsGenerated.push('5-Hook Batch Ad Pack (5x 1080x1920)');
  }
  const brandedArtboards = brandKit
    ? rawArtboards.map((ab) => enforceBrandKitGuardrails(ab, brandKit).artboard)
    : rawArtboards;
  const artboards = lockedProduct
    ? brandedArtboards.map((ab) => ({
        ...ab,
        layers: enforceLockedProductReferenceOnLayers(ab.layers || [], ab.width, ab.height, lockedProduct),
      }))
    : brandedArtboards;

  return {
    artboards,
    formatsGenerated,
    latencyMs: Math.round(performance.now() - t0),
  };
}
