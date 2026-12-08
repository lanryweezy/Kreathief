import { describe, it, expect } from 'vitest';
import type { ImageLayer, Layer, ShapeLayer, TextLayer } from '../../types';
import {
  alignHeadlinesAwayFromSubject,
  applyDepthSandwiching,
  applyMicroDetailFinishingPass,
  applyPhase2ArtDirection,
  assignPaletteRoles603010,
  buildThreeDivergentDirections,
  enforceNegativeSpaceBudget,
  enforceOpticalTypographyHierarchy,
  enforcePaletteRoles603010,
  enforcePlatformSafeZones,
  formatPhase2ArtDirectionDirective,
  gradePaletteFromHeroPhoto,
  measureBreathingRoomRatio,
} from '../../services/artDirectionEngine';
import { analyzeRgbaPixelBuffer, extractSampledPaletteFromPixels } from '../../services/visualAssetInspector';
import { recommendPairingForStyle, selectContrastTypographyPairing } from '../../services/typographyPairingEngine';
import { resolveDynamicCreativeDirections } from '../../services/designAgentOrchestrator';

function makeText(overrides: Partial<TextLayer> & { id: string; text: string }): TextLayer {
  return {
    type: 'text',
    name: overrides.name || overrides.id,
    x: 80,
    y: 100,
    width: 600,
    height: 120,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fontSize: 48,
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#ffffff',
    fontFamily: 'Inter',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.2,
    textTransform: 'none',
    ...overrides,
  };
}

function makeShape(overrides: Partial<ShapeLayer> & { id: string }): ShapeLayer {
  return {
    type: 'rectangle',
    name: overrides.name || overrides.id,
    x: 0,
    y: 0,
    width: 300,
    height: 120,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    color: '#1e1e24',
    cornerRadius: 0,
    ...overrides,
  };
}

function makeImage(overrides: Partial<ImageLayer> & { id: string }): ImageLayer {
  return {
    type: 'image',
    name: overrides.name || overrides.id,
    src: 'data:image/png;base64,stub',
    x: 220,
    y: 200,
    width: 640,
    height: 700,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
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
    ...overrides,
  };
}

function buildSyntheticRgbaBuffer(
  width: number,
  height: number,
  bgRgb: [number, number, number],
  subjectRect: { x0: number; y0: number; x1: number; y1: number },
  subjectRgb: [number, number, number],
  transparentBg: boolean = false
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const inSubject = x >= subjectRect.x0 && x < subjectRect.x1 && y >= subjectRect.y0 && y < subjectRect.y1;
      if (inSubject) {
        buf[idx] = subjectRgb[0];
        buf[idx + 1] = subjectRgb[1];
        buf[idx + 2] = subjectRgb[2];
        buf[idx + 3] = 255;
      } else {
        buf[idx] = bgRgb[0];
        buf[idx + 1] = bgRgb[1];
        buf[idx + 2] = bgRgb[2];
        buf[idx + 3] = transparentBg ? 0 : 255;
      }
    }
  }
  return buf;
}

describe('Phase 2: Art Direction & Visual Taste Engine', () => {
  it('1. Intentional Depth Sandwiching orders layers across 4 explicit Z-depth planes', () => {
    const layers: Layer[] = [
      makeShape({
        id: 'cta_btn',
        name: 'CTA Button',
        x: 340,
        y: 880,
        width: 400,
        height: 64,
        color: '#e07a5f',
        aiProvenance: { source: 'blueprint', role: 'cta' },
      }),
      makeImage({
        id: 'hero_cutout',
        name: 'Luxury Perfume Bottle Cutout',
        aiProvenance: { source: 'generated', role: 'hero-cutout' },
      }),
      makeText({
        id: 'display_headline',
        name: 'Headline',
        text: 'VELVET OUD',
        fontSize: 120,
      }),
      makeShape({
        id: 'bg_stage',
        name: 'Background Stage',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        color: '#0d0f14',
        aiProvenance: { source: 'blueprint', role: 'background' },
      }),
      makeText({
        id: 'eyebrow_label',
        name: 'Eyebrow',
        text: 'LIMITED EDITION',
        fontSize: 16,
      }),
    ];

    const res = applyDepthSandwiching(layers, { width: 1080, height: 1080 });
    expect(res.depthSandwichApplied).toBe(true);
    expect(res.planesUsed).toHaveLength(4);
    expect(res.planeAssignments.bg_stage.plane).toBe('background-atmosphere');
    expect(res.planeAssignments.display_headline.plane).toBe('oversized-display-type');
    expect(res.planeAssignments.hero_cutout.plane).toBe('hero-cutout');
    expect(res.planeAssignments.cta_btn.plane).toBe('foreground-micro-cta');

    // Verify exact Z-order progression: background < display type < hero cutout < foreground CTA
    expect(res.planeAssignments.bg_stage.zIndex).toBeLessThan(res.planeAssignments.display_headline.zIndex);
    expect(res.planeAssignments.display_headline.zIndex).toBeLessThan(res.planeAssignments.hero_cutout.zIndex);
    expect(res.planeAssignments.hero_cutout.zIndex).toBeLessThan(res.planeAssignments.cta_btn.zIndex);

    // Array order matches zIndex ascending
    const ids = res.layers.map((l) => l.id);
    expect(ids.indexOf('bg_stage')).toBeLessThan(ids.indexOf('display_headline'));
    expect(ids.indexOf('display_headline')).toBeLessThan(ids.indexOf('hero_cutout'));
    expect(ids.indexOf('hero_cutout')).toBeLessThan(ids.indexOf('cta_btn'));
  });

  it('2. Negative Space Budget Enforcement reclaims breathing room on overcrowded editorial layouts', () => {
    const overcrowded: Layer[] = [
      makeShape({
        id: 'bg',
        name: 'Background',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        aiProvenance: { source: 'blueprint', role: 'background' },
      }),
      makeShape({
        id: 'card_1',
        name: 'Oversized Editorial Card',
        x: 20,
        y: 20,
        width: 1040,
        height: 500,
      }),
      makeShape({
        id: 'card_2',
        name: 'Oversized Bottom Card',
        x: 20,
        y: 540,
        width: 1040,
        height: 500,
      }),
    ];

    const initialRatio = measureBreathingRoomRatio(overcrowded, { width: 1080, height: 1080 });
    expect(initialRatio).toBeLessThan(0.15);

    const budgeted = enforceNegativeSpaceBudget(
      overcrowded,
      { width: 1080, height: 1080 },
      {
        prompt: 'Luxury minimalist editorial watch poster',
        mode: 'editorial-photo',
      }
    );
    expect(budgeted.adjusted).toBe(true);
    expect(budgeted.targetMinBreathingRoom).toBeGreaterThanOrEqual(0.34);
    expect(budgeted.breathingRoomRatioAfter).toBeGreaterThan(budgeted.breathingRoomRatioBefore);
    expect(budgeted.breathingRoomRatioAfter).toBeGreaterThanOrEqual(0.34);
  });

  it('3. Subject Gaze & Focal-Point Alignment shifts colliding headlines to the opposite clean quadrant', () => {
    // Subject occupies upper-left quadrant (bright gold focal subject on deep charcoal background)
    const rgba = buildSyntheticRgbaBuffer(
      64,
      64,
      [16, 18, 24],
      { x0: 2, y0: 2, x1: 30, y1: 30 },
      [235, 195, 90],
      false
    );
    const inspection = analyzeRgbaPixelBuffer(rgba, 64, 64, 1080, 1080, 'buffer://portrait');

    const collidingHeadline = makeText({
      id: 'subhead_colliding',
      name: 'Subhead',
      text: 'Crafted in Geneva since 1894',
      x: 40,
      y: 60,
      width: 440,
      height: 120,
      fontSize: 32,
    });

    const result = alignHeadlinesAwayFromSubject([collidingHeadline], { width: 1080, height: 1080 }, inspection, {
      allowDepthSandwichOverlap: false,
    });

    expect(result.subjectQuadrant).toBe('upper-left');
    expect(result.movedLayerIds).toContain('subhead_colliding');
    const moved = result.layers[0] as TextLayer;
    // Headline should now sit away from upper-left focal subject (in lower/right clean quadrant)
    expect(moved.x + moved.y).toBeGreaterThan(collidingHeadline.x + collidingHeadline.y + 200);
  });

  it('4. True Optical Typography Hierarchy enforces strict ratios (1x / 1.2x / 1.8x / 4.5x-6x) and optical tracking', () => {
    const layers: Layer[] = [
      makeText({ id: 'h1', name: 'Headline', text: 'NOIR ATELIER', fontSize: 42 }),
      makeText({ id: 'sub', name: 'Subhead', text: 'Autumn architectural collection', fontSize: 36 }),
      makeText({
        id: 'body',
        name: 'Body Copy',
        text: 'Handcrafted Italian merino wool tailored in Milan for everyday ease.',
        fontSize: 30,
      }),
      makeText({ id: 'eye', name: 'Eyebrow', text: 'NEW SEASON', fontSize: 28 }),
    ];

    const pairing = selectContrastTypographyPairing('Luxury fashion editorial poster');
    const res = enforceOpticalTypographyHierarchy(layers, { width: 1080, height: 1080 }, pairing);

    const h1 = res.layers.find((l) => l.id === 'h1') as TextLayer;
    const sub = res.layers.find((l) => l.id === 'sub') as TextLayer;
    const body = res.layers.find((l) => l.id === 'body') as TextLayer;
    const eye = res.layers.find((l) => l.id === 'eye') as TextLayer;

    expect(h1.fontSize / eye.fontSize).toBeGreaterThanOrEqual(4.5);
    expect(h1.fontSize / eye.fontSize).toBeLessThanOrEqual(6.0);
    expect(sub.fontSize / eye.fontSize).toBeCloseTo(1.8, 1);
    expect(body.fontSize / eye.fontSize).toBeCloseTo(1.2, 1);

    // Tight negative tracking on oversized display headline; wide uppercase tracking on micro eyebrow
    expect(h1.letterSpacing).toBeLessThan(0);
    expect(eye.letterSpacing).toBeGreaterThanOrEqual(2.5);
    expect(eye.textTransform).toBe('uppercase');
    expect(h1.fontFamily).not.toBe(body.fontFamily);
  });

  it('5. Palette Role Assignment (60-30-10 Rule) eliminates rainbow clutter and guarantees AA contrast', () => {
    const roles = assignPaletteRoles603010('#101218', '#E07A5F', '#1B1F29');
    expect(roles.ground60).toBe('#101218');
    expect(roles.surface30).toBe('#1B1F29');
    expect(roles.accent10).toBe('#E07A5F');

    const clutteredLayers: Layer[] = [
      makeShape({
        id: 'bg',
        name: 'Background',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        color: '#101218',
        aiProvenance: { source: 'blueprint', role: 'background' },
      }),
      makeShape({ id: 'card_a', name: 'Feature Card A', x: 60, y: 120, width: 260, height: 160, color: '#ff00cc' }),
      makeShape({ id: 'card_b', name: 'Feature Card B', x: 360, y: 120, width: 260, height: 160, color: '#00ffaa' }),
      makeShape({ id: 'card_c', name: 'Feature Card C', x: 660, y: 120, width: 260, height: 160, color: '#2266ff' }),
      makeShape({
        id: 'cta_pill',
        name: 'CTA Button',
        x: 340,
        y: 860,
        width: 360,
        height: 64,
        color: '#9900ff',
        aiProvenance: { source: 'blueprint', role: 'cta' },
      }),
      makeText({
        id: 'cta_label',
        name: 'CTA Text',
        text: 'BOOK NOW',
        x: 360,
        y: 878,
        width: 320,
        height: 28,
        color: '#e07a5f', // unreadable same-color text on CTA before harmonization
      }),
    ];

    const enforced = enforcePaletteRoles603010(clutteredLayers, { width: 1080, height: 1080 }, roles);
    expect(enforced.harmonizedCount).toBeGreaterThanOrEqual(4);
    expect((enforced.layers.find((l) => l.id === 'card_a') as ShapeLayer).color).toBe(roles.surface30);
    expect((enforced.layers.find((l) => l.id === 'card_b') as ShapeLayer).color).toBe(roles.surface30);
    expect((enforced.layers.find((l) => l.id === 'cta_pill') as ShapeLayer).color).toBe(roles.accent10);
    expect((enforced.layers.find((l) => l.id === 'cta_label') as TextLayer).color).toBe(roles.inkOnAccent);
  });

  it('6. Dynamic Color Grading samples dominant and accent pigments directly from hero photo pixels', () => {
    // Deep forest emerald backdrop with warm terracotta/amber product pixels
    const rgba = buildSyntheticRgbaBuffer(
      64,
      64,
      [18, 42, 34],
      { x0: 20, y0: 16, x1: 44, y1: 48 },
      [230, 125, 45],
      false
    );
    const sampled = extractSampledPaletteFromPixels(rgba, 64, 64);
    expect(sampled.isDark).toBe(true);
    expect(sampled.dominantHex.toLowerCase()).toMatch(/^#[0-3][0-9a-f][1-4][0-9a-f][1-4][0-9a-f]$/);
    // Accent should capture the warm amber/terracotta subject pigment (high R, medium G, low B)
    const accentR = parseInt(sampled.accentHex.slice(1, 3), 16);
    const accentB = parseInt(sampled.accentHex.slice(5, 7), 16);
    expect(accentR).toBeGreaterThan(180);
    expect(accentB).toBeLessThan(90);

    const graded = gradePaletteFromHeroPhoto(sampled);
    expect(graded.gradedFromHeroPhoto).toBe(true);
    expect(graded.accent10.toLowerCase()).toBe(sampled.accentHex.toLowerCase());
  });

  it('7. 3 Genuinely Divergent Concepts produce distinct art directions (Swiss Grid, Editorial Photo, Kinetic Poster)', () => {
    const directions = buildThreeDivergentDirections('Specialty espresso bar grand opening in Lagos', {
      width: 1080,
      height: 1080,
    });
    expect(directions).toHaveLength(3);
    expect(directions.map((d) => d.id)).toEqual(['swiss-grid', 'editorial-photo', 'kinetic-poster']);

    // Distinct macro-grids, distinct heading fonts, distinct reading orders, and distinct depth postures
    expect(new Set(directions.map((d) => d.macroGrid)).size).toBe(3);
    expect(new Set(directions.map((d) => d.typographyPairing.heading)).size).toBe(3);
    expect(new Set(directions.map((d) => d.readingOrder)).size).toBe(3);
    expect(directions[0].needsDepthSandwich).toBe(false);
    expect(directions[1].needsDepthSandwich).toBe(true);

    // Verify orchestrator resolves all 3 divergent directions
    const resolved = resolveDynamicCreativeDirections('Specialty espresso bar grand opening in Lagos');
    expect(resolved).toHaveLength(3);
    expect(resolved.map((d) => d.artDirectionMode)).toEqual(['swiss-grid', 'editorial-photo', 'kinetic-poster']);
  });

  it('8. Micro-Detail Finishing Pass adds contact shadow, 1px hairline divider, corner metadata stamp, and film grain', () => {
    const layers: Layer[] = [
      makeShape({
        id: 'bg',
        name: 'Background',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        aiProvenance: { source: 'blueprint', role: 'background' },
      }),
      makeText({ id: 'h1', name: 'Headline', text: 'SOLSTICE', y: 140, fontSize: 110 }),
      makeImage({
        id: 'cutout_1',
        name: 'Hero Cutout',
        x: 240,
        y: 260,
        width: 600,
        height: 620,
        aiProvenance: { source: 'generated', role: 'hero-cutout' },
      }),
    ];

    const roles = assignPaletteRoles603010('#0D0F14', '#D4A373');
    const pairing = selectContrastTypographyPairing('Luxury editorial perfume poster', 'editorial-photo');
    const finished = applyMicroDetailFinishingPass(
      layers,
      { width: 1080, height: 1080 },
      {
        prompt: 'Luxury editorial perfume poster',
        mode: 'editorial-photo',
        roles,
        pairing,
      }
    );

    expect(finished.layers.some((l) => l.name === 'Contact Shadow')).toBe(true);
    expect(finished.layers.some((l) => l.name === 'Editorial Hairline Divider' && l.height === 1)).toBe(true);
    expect(finished.layers.some((l) => l.name === 'Micro Metadata Stamp')).toBe(true);
    expect(finished.textureOverlay?.type).toBe('film-grain');
    expect(finished.textureOverlay?.opacity).toBeGreaterThan(0);
  });

  it('9. Typography Pairing Intelligence pairs fonts by contrast & era instead of defaulting to Inter/Montserrat', () => {
    const luxury = selectContrastTypographyPairing('Luxury Swiss timepiece exhibition');
    const kinetic = selectContrastTypographyPairing('Afrobeats concert tour poster');
    const swiss = selectContrastTypographyPairing('Bauhaus gallery poster', 'swiss-grid');
    const fallback = recommendPairingForStyle('unknown_random_style_xyz');

    for (const pair of [luxury, kinetic, swiss, fallback]) {
      expect(pair.heading).not.toBe(pair.body);
      expect(pair.heading.toLowerCase()).not.toBe('inter');
      expect(pair.heading.toLowerCase()).not.toBe('montserrat');
      expect(pair.body.toLowerCase()).not.toBe('inter');
      expect(pair.body.toLowerCase()).not.toBe('montserrat');
      expect(pair.era).toBeTruthy();
      expect(pair.contrastRationale).toBeTruthy();
    }
  });

  it('10. Safe-Zone & Platform Overlay Awareness protects 9:16 Reels/Stories/TikTok bottom 20% and right-edge UI rail', () => {
    const canvas = { width: 1080, height: 1920 };
    const layers: Layer[] = [
      makeShape({
        id: 'bg',
        name: 'Background',
        x: 0,
        y: 0,
        width: 1080,
        height: 1920,
        aiProvenance: { source: 'blueprint', role: 'background' },
      }),
      makeText({
        id: 'top_header',
        name: 'Eyebrow',
        text: 'NEW DROP',
        x: 80,
        y: 40, // collides with top 12% profile/story progress bar
        width: 320,
        height: 40,
      }),
      makeText({
        id: 'right_rail_copy',
        name: 'Subhead',
        text: 'Swipe up for exclusive access',
        x: 720, // collides with right 16% TikTok/Reels action buttons (x + w = 1040 > 907)
        y: 1120,
        width: 320,
        height: 80,
      }),
      makeShape({
        id: 'bottom_cta',
        name: 'CTA Button',
        x: 300,
        y: 1720, // collides with bottom 20% caption/reply overlay (y + h = 1790 > 1536)
        width: 480,
        height: 70,
        aiProvenance: { source: 'blueprint', role: 'cta' },
      }),
    ];

    const result = enforcePlatformSafeZones(layers, canvas, 'Instagram Reel cover for sneaker launch');
    expect(result.isVerticalSocialFormat).toBe(true);
    expect(result.adjustedLayerIds).toEqual(expect.arrayContaining(['top_header', 'right_rail_copy', 'bottom_cta']));

    const topHeader = result.layers.find((l) => l.id === 'top_header') as TextLayer;
    const rightCopy = result.layers.find((l) => l.id === 'right_rail_copy') as TextLayer;
    const bottomCta = result.layers.find((l) => l.id === 'bottom_cta') as ShapeLayer;

    expect(topHeader.y).toBeGreaterThanOrEqual(Math.round(canvas.height * 0.12));
    expect(bottomCta.y + bottomCta.height).toBeLessThanOrEqual(Math.round(canvas.height * 0.8));
    expect(rightCopy.x + rightCopy.width).toBeLessThanOrEqual(Math.round(canvas.width * 0.84));
  });

  it('Unified Phase 2 pipeline composes all 10 passes and formats LLM directive cleanly', () => {
    const rgba = buildSyntheticRgbaBuffer(
      64,
      64,
      [14, 16, 22],
      { x0: 4, y0: 4, x1: 30, y1: 36 },
      [220, 160, 75],
      false
    );
    const inspection = analyzeRgbaPixelBuffer(rgba, 64, 64, 1080, 1920, 'buffer://reel');
    const layers: Layer[] = [
      makeShape({
        id: 'bg',
        name: 'Background',
        x: 0,
        y: 0,
        width: 1080,
        height: 1920,
        aiProvenance: { source: 'blueprint', role: 'background' },
      }),
      makeText({
        id: 'headline',
        name: 'Headline',
        text: 'ROYAL OUD',
        x: 80,
        y: 180,
        width: 700,
        height: 140,
        fontSize: 92,
      }),
      makeImage({
        id: 'hero',
        name: 'Oud Bottle Cutout',
        x: 180,
        y: 420,
        width: 720,
        height: 820,
        aiProvenance: { source: 'generated', role: 'hero-cutout' },
      }),
      makeShape({
        id: 'cta',
        name: 'CTA Button',
        x: 300,
        y: 1750,
        width: 480,
        height: 70,
        color: '#7c3aed',
        aiProvenance: { source: 'blueprint', role: 'cta' },
      }),
    ];

    const out = applyPhase2ArtDirection({
      layers,
      canvasSize: { width: 1080, height: 1920 },
      prompt: 'Luxury Oud perfume Instagram Reel',
      mode: 'editorial-photo',
      assetInspection: inspection,
    });

    expect(out.paletteRoles.gradedFromHeroPhoto).toBe(true);
    expect(out.depthSandwich.depthSandwichApplied).toBe(true);
    expect(out.safeZone.isVerticalSocialFormat).toBe(true);
    expect(out.microDetails.textureOverlay?.type).toBe('film-grain');
    expect(out.feedback.length).toBeGreaterThanOrEqual(4);

    const directive = formatPhase2ArtDirectionDirective('Luxury Oud perfume Instagram Reel', {
      width: 1080,
      height: 1920,
    });
    expect(directive).toContain('4-PLANE DEPTH SANDWICHING');
    expect(directive).toContain('60-30-10 PALETTE DISCIPLINE');
    expect(directive).toContain('9:16 PLATFORM SAFE ZONES');
  });
});
