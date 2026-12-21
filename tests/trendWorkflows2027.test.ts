import { describe, it, expect, beforeAll } from 'vitest';
import { loadNb3Catalog } from '../services/nb3PackCatalogLoader';
import {
  applyAtkinsonDither,
  applyDitherByAlgorithm,
  applyFloydSteinbergDither,
  DITHER_DUOTONE_PRESETS,
  resolvePrintParams,
  type ImageDataLike,
} from '../utils/collageFx';
import {
  build2027TrendWorkflowPlan,
  format2027TrendDirective,
  match2027TrendWorkflow,
  recommend2027TrendForBrief,
  TREND_WORKFLOWS_2027,
} from '../services/trendWorkflows2027';
import { STUDIO_SLASH_COMMANDS } from '../utils/promptEnhancer';
import type { Artboard, ImageLayer, TextLayer } from '../types';

function makeGradientBitmap(width: number, height: number): ImageDataLike {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const v = Math.round(((x + y) / Math.max(1, width + height - 2)) * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      // Leave top-left corner transparent to verify cutout alpha preservation
      data[i + 3] = x === 0 && y === 0 ? 0 : 255;
    }
  }
  return { width, height, data };
}

function makeSampleArtboard(): Artboard {
  const headline: TextLayer = {
    id: 'txt-headline',
    type: 'text',
    name: 'Headline',
    text: 'SUMMER DROP 2027',
    x: 80,
    y: 90,
    width: 680,
    height: 110,
    fontSize: 76,
    fontFamily: 'Inter',
    fontWeight: '800',
    fontStyle: 'normal',
    textAlign: 'left',
    color: '#ffffff',
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    letterSpacing: 0,
    lineHeight: 1.1,
    textDecoration: 'none',
    textTransform: 'uppercase',
  };

  const subtitle: TextLayer = {
    ...headline,
    id: 'txt-sub',
    name: 'Subtitle',
    text: 'Limited edition capsule collection',
    y: 215,
    height: 44,
    fontSize: 24,
    fontWeight: '500',
    textTransform: 'none',
  };

  const heroImage: ImageLayer = {
    id: 'img-hero',
    type: 'image',
    name: 'Hero Product',
    src: '/images/studio-2026/nb3-27-cui-airdrop-modal.webp',
    x: 180,
    y: 310,
    width: 520,
    height: 520,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
  };

  return {
    id: 'board-1',
    name: 'IG Post',
    x: 0,
    y: 0,
    width: 1080,
    height: 1080,
    backgroundColor: '#111111',
    layers: [headline, subtitle, heroImage],
  };
}

describe('1-Bit Bitmap Dithering (Atkinson, Floyd-Steinberg, Bayer)', () => {
  it('quantizes gradients cleanly into 2-tone ink/paper while preserving transparent pixels', () => {
    const src = makeGradientBitmap(16, 16);
    const params = resolvePrintParams({
      enabled: true,
      mode: 'dither',
      ditherAlgorithm: 'atkinson',
      inkColor: '#111318',
      paperColor: '#f4f1ea',
      levels: 2,
      contrast: 1.1,
    });

    const atkinson = applyAtkinsonDither(src, params);
    const floyd = applyFloydSteinbergDither(src, { ...params, ditherAlgorithm: 'floyd-steinberg' });
    const bayer = applyDitherByAlgorithm(src, { ...params, ditherAlgorithm: 'bayer' });

    // Top-left transparent cutout pixel remains alpha 0 across all algorithms
    expect(atkinson.data[3]).toBe(0);
    expect(floyd.data[3]).toBe(0);
    expect(bayer.data[3]).toBe(0);

    // Every opaque pixel in 2-level Atkinson must match exact ink or paper RGB
    let inkCount = 0;
    let paperCount = 0;
    for (let i = 4; i < atkinson.data.length; i += 4) {
      expect(atkinson.data[i + 3]).toBe(255);
      const isInk = atkinson.data[i] === 17 && atkinson.data[i + 1] === 19 && atkinson.data[i + 2] === 24;
      const isPaper = atkinson.data[i] === 244 && atkinson.data[i + 1] === 241 && atkinson.data[i + 2] === 234;
      expect(isInk || isPaper).toBe(true);
      if (isInk) {
        inkCount++;
      } else {
        paperCount++;
      }
    }
    expect(inkCount).toBeGreaterThan(20);
    expect(paperCount).toBeGreaterThan(20);

    // Error-diffusion algorithms produce distinct spatial patterns from ordered Bayer
    let diffAtkinsonVsBayer = 0;
    let diffFloydVsAtkinson = 0;
    for (let i = 0; i < atkinson.data.length; i += 4) {
      if (atkinson.data[i] !== bayer.data[i]) {
        diffAtkinsonVsBayer++;
      }
      if (floyd.data[i] !== atkinson.data[i]) {
        diffFloydVsAtkinson++;
      }
    }
    expect(diffAtkinsonVsBayer).toBeGreaterThan(10);
    expect(diffFloydVsAtkinson).toBeGreaterThan(0);
  });

  it('supports transparent ink-only mode for transparent overlay stamps', () => {
    const src = makeGradientBitmap(12, 12);
    const params = resolvePrintParams({
      enabled: true,
      mode: 'dither',
      ditherAlgorithm: 'floyd-steinberg',
      inkColor: '#e11d48',
      paperColor: 'transparent',
      levels: 2,
    });
    const out = applyDitherByAlgorithm(src, params);
    let opaqueInkPixels = 0;
    let transparentPaperPixels = 0;
    for (let i = 4; i < out.data.length; i += 4) {
      if (out.data[i + 3] === 255) {
        expect(out.data[i]).toBe(225);
        opaqueInkPixels++;
      } else if (out.data[i + 3] === 0) {
        transparentPaperPixels++;
      }
    }
    expect(opaqueInkPixels).toBeGreaterThan(10);
    expect(transparentPaperPixels).toBeGreaterThan(10);
  });

  it('ships 6 curated 2027 duotone presets', () => {
    expect(DITHER_DUOTONE_PRESETS.length).toBe(6);
    expect(DITHER_DUOTONE_PRESETS.some((p) => p.algorithm === 'atkinson')).toBe(true);
    expect(DITHER_DUOTONE_PRESETS.some((p) => p.algorithm === 'floyd-steinberg')).toBe(true);
    expect(DITHER_DUOTONE_PRESETS.some((p) => p.algorithm === 'bayer')).toBe(true);
  });
});

describe('2027 Trend Workflows Engine', () => {
  beforeAll(async () => {
    await loadNb3Catalog();
  });

  it('matches all 5 slash commands and natural language prompts', () => {
    expect(match2027TrendWorkflow('/bedazzled coat headline in crystals')?.id).toBe('bedazzled');
    expect(match2027TrendWorkflow('/collage-drop make this a phone UI collage')?.id).toBe('collage-drop');
    expect(match2027TrendWorkflow('/lofi-dither apply Atkinson riso bitmap')?.id).toBe('lofi-dither');
    expect(match2027TrendWorkflow('/whimsical playful mascot sticker poster')?.id).toBe('whimsical');
    expect(match2027TrendWorkflow('/ai-ugc candid daylight skincare shot')?.id).toBe('ai-ugc');

    for (const wf of TREND_WORKFLOWS_2027) {
      expect(STUDIO_SLASH_COMMANDS.some((c) => c.command === wf.slashCommand)).toBe(true);
      expect(format2027TrendDirective(wf)).toContain('apply_2027_trend_workflow');
    }
  });

  it('recommends industry-aligned 2027 trends for product briefs', () => {
    expect(recommend2027TrendForBrief('lip gloss skincare holiday teaser').primary.id).toBe('bedazzled');
    expect(recommend2027TrendForBrief('artisan coffee bakery sticker packaging').primary.id).toBe('whimsical');
    expect(recommend2027TrendForBrief('streetwear album vinyl zine poster').primary.id).toBe('lofi-dither');
    expect(recommend2027TrendForBrief('fashion lookbook reel launch campaign').primary.id).toBe('collage-drop');
  });

  it('builds executable canvas plans for all 5 2027 Trend Workflows', () => {
    const board = makeSampleArtboard();

    // 1. Bedazzled -> coats headline + hero product in crystal surface FX and drops optical sparkle flare
    const bedazzled = build2027TrendWorkflowPlan(board, 'bedazzled', { rhinestoneVariant: 'crystal-pave' });
    const headlinePatch = bedazzled.layerUpdates.find((u) => u.id === 'txt-headline')?.patch as any;
    const heroBedazPatch = bedazzled.layerUpdates.find((u) => u.id === 'img-hero')?.patch as any;
    expect(headlinePatch?.surfaceEffect?.enabled).toBe(true);
    expect(headlinePatch?.surfaceEffect?.preset).toBe('crystal-pave');
    expect(heroBedazPatch?.surfaceEffect?.enabled).toBe(true);
    expect(heroBedazPatch?.surfaceEffect?.preset).toBe('crystal-pave');
    expect(
      bedazzled.addedLayers.some((l) => l.type === 'image' && l.src.includes('nb3-27-bedaz-sparkle-star-cluster.webp'))
    ).toBe(true);
    expect(bedazzled.suggestedAssets.length).toBeGreaterThanOrEqual(2);

    // 2. Collage Drop -> adds torn edge + tape/pin overlays + Phone-Native UI cutout
    const collage = build2027TrendWorkflowPlan(board, 'collage-drop');
    const heroCollagePatch = collage.layerUpdates.find((u) => u.id === 'img-hero')?.patch as any;
    expect(heroCollagePatch?.tornEdge?.enabled).toBe(true);
    expect(collage.addedLayers.length).toBeGreaterThanOrEqual(2);
    expect(collage.addedLayers.some((l) => l.type === 'image' && l.src.includes('nb3-27-cui-'))).toBe(true);

    // 3. Lo-Fi Dither -> enables Atkinson 1-bit bitmap dither in curated duotone palette
    const dither = build2027TrendWorkflowPlan(board, 'lofi-dither', { ditherPresetId: 'riso-red' });
    const heroDitherPatch = dither.layerUpdates.find((u) => u.id === 'img-hero')?.patch as any;
    expect(heroDitherPatch?.printEffect?.enabled).toBe(true);
    expect(heroDitherPatch?.printEffect?.mode).toBe('dither');
    expect(heroDitherPatch?.printEffect?.ditherAlgorithm).toBe('floyd-steinberg');
    expect(heroDitherPatch?.printEffect?.inkColor).toBe('#e11d48');

    // 4. Whimsical -> warm cream background + offset sticker shadow + retro mascot cutout
    const whimsical = build2027TrendWorkflowPlan(board, 'whimsical');
    expect(whimsical.backgroundColor).toBe('#fff8ec');
    expect(
      whimsical.addedLayers.some(
        (l) => l.type === 'image' && l.src.includes('rubberhose-coffee') && l.name.toLowerCase().includes('mascot')
      )
    ).toBe(true);

    // 5. AI UGC -> clears synthetic printEffect and sets natural daylight contrast
    const ugc = build2027TrendWorkflowPlan(board, 'ai-ugc');
    const heroUgcPatch = ugc.layerUpdates.find((u) => u.id === 'img-hero')?.patch as any;
    expect(heroUgcPatch?.printEffect).toBeUndefined();
    expect(heroUgcPatch?.filters?.brightness).toBe(103);
  });
});
