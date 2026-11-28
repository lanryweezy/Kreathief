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

import { v4 as uuidv4 } from 'uuid';
import type { Artboard, BrandKit, Layer, LockedProductReference, TextLayer } from '../types';
import { classifyLayerRole } from './smartResizeEngine';
import { enforceBrandKitGuardrails } from './brandGuardrailsEngine';
import { enforceLockedProductReferenceOnLayers } from './productReferenceLock';

export interface CampaignMultiplierResult {
  artboards: Artboard[];
  formatsGenerated: string[];
  latencyMs: number;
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
  const baseLayers = cloneLayersWithNewIds(hero.layers || []).map((l) => scaleLayerToCanvas(l, srcW, srcH, W, H));

  if (slideNum === 2) {
    // Editorial Spotlight slide: emphasize hero imagery + concise subhead
    baseLayers.forEach((l: any) => {
      if (l.type === 'text' && (l.fontSize || 24) >= 48) {
        l.text = 'CRAFTED FOR DETAIL';
        l.fontSize = Math.round((l.fontSize || 64) * 0.85);
      }
    });
  } else if (slideNum === 3) {
    // Conversion CTA slide: bold action statement
    baseLayers.forEach((l: any) => {
      if (l.type === 'text' && (l.fontSize || 24) >= 48) {
        l.text = 'SHOP THE COLLECTION';
      }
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
    layers: baseLayers,
  };
}

/**
 * Multiplies one approved hero artboard into a 6-artboard omnichannel campaign pack.
 */
export function multiplyHeroToOmnichannelCampaign(
  hero: Artboard,
  brandKit?: BrandKit | null,
  lockedProduct?: LockedProductReference | null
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
    formatsGenerated: [
      'IG Carousel (3 Slides 1080x1350)',
      '9:16 Animated Reel Cover (1080x1920)',
      'YouTube Thumbnail (1280x720)',
      'Print Flyer A4 (1240x1754)',
    ],
    latencyMs: Math.round(performance.now() - t0),
  };
}
