import { describe, it, expect, beforeEach } from 'vitest';
import type {
  Artboard,
  ImageLayer,
  Layer,
  LockedProductReference,
  ShapeLayer,
  SpatialPin,
  TextLayer,
} from '../../types';
import {
  applySemanticNamingAndGrouping,
  autoReflowSiblingsAfterTextEdit,
  bindMentionTargetsToToolArgs,
  buildSpatialLayerTreeSnapshot,
  classifyToolFailureAndPlanRecovery,
  deconstructReferenceImageDna,
  enforceSpatialPinScope,
  expandHeroToCampaignPack,
  guardLockedProductMutations,
  planAutonomousToolChain,
} from '../../services/canvasSurgeryEngine';
import { analyzeRgbaPixelBuffer } from '../../services/visualAssetInspector';
import { executeStudioTool } from '../../services/studioToolRegistry';
import { useStore } from '../../store/useStore';

function makeText(overrides: Partial<TextLayer> & { id: string; text: string }): TextLayer {
  return {
    type: 'text',
    name: overrides.name || overrides.id,
    x: 80,
    y: 120,
    width: 520,
    height: 80,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fontSize: 48,
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#ffffff',
    fontFamily: 'Fraunces',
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
    x: 80,
    y: 420,
    width: 300,
    height: 60,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    color: '#e07a5f',
    cornerRadius: 12,
    ...overrides,
  };
}

function makeImage(overrides: Partial<ImageLayer> & { id: string }): ImageLayer {
  return {
    type: 'image',
    name: overrides.name || overrides.id,
    src: 'data:image/png;base64,real-product-bottle',
    x: 560,
    y: 220,
    width: 400,
    height: 600,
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

describe('Phase 4: Autonomous Multi-Step Execution & Canvas Surgery', () => {
  beforeEach(() => {
    const heroBoard: Artboard = {
      id: 'ab_hero_1',
      name: 'Hero Launch',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#0E1015',
      layers: [
        makeShape({
          id: 'bg_1',
          name: 'Background Stage',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          color: '#0E1015',
          aiProvenance: { source: 'blueprint', role: 'background' },
        }),
        makeText({
          id: 'txt_head',
          name: 'Display Headline',
          text: 'PURE OUD',
          x: 80,
          y: 120,
          width: 440,
          height: 80,
          fontSize: 64,
        }),
        makeText({
          id: 'txt_sub',
          name: 'Subheadline',
          text: 'Crafted in small batches',
          x: 80,
          y: 220,
          width: 440,
          height: 44,
          fontSize: 22,
        }),
        makeShape({
          id: 'cta_bg',
          name: 'Primary CTA Background',
          x: 80,
          y: 300,
          width: 280,
          height: 56,
          aiProvenance: { source: 'blueprint', role: 'cta' },
        }),
        makeText({
          id: 'cta_txt',
          name: 'Primary CTA Label',
          text: 'SHOP NOW',
          x: 100,
          y: 316,
          width: 240,
          height: 26,
          fontSize: 16,
          aiProvenance: { source: 'blueprint', role: 'cta' },
        }),
        makeImage({
          id: 'img_hero',
          name: 'Bottle Cutout',
          x: 580,
          y: 180,
          width: 360,
          height: 540,
        }),
      ],
    };
    useStore.setState({
      artboards: [heroBoard],
      activeArtboardId: 'ab_hero_1',
      selectedLayerIds: [],
      lockedProductReference: null,
    } as any);
  });

  it('1. Inspect-Before-Edit Discipline builds a live spatial layer tree with exact bounds and neighbor gaps', () => {
    const board = useStore.getState().artboards[0];
    const snapshot = buildSpatialLayerTreeSnapshot(board);

    expect(snapshot).not.toBeNull();
    expect(snapshot!.layerCount).toBe(6);
    const headNode = snapshot!.nodes.find((n) => n.id === 'txt_head');
    expect(headNode?.nearestBelowId).toBe('txt_sub');
    expect(headNode?.gapBelowPx).toBe(20);
    expect(snapshot!.digest).toContain('PRE-EDIT SPATIAL LAYER TREE');
    expect(snapshot!.digest).toContain('below:[txt_sub] gap=20px');
  });

  it('2. True Multi-Step Tool Chaining plans complete autonomous end-to-end tool sequences', () => {
    const plan = planAutonomousToolChain(
      'Generate a sneaker cutout, remove background, add display headline behind the cutout, and check contrast'
    );

    expect(plan.isMultiStep).toBe(true);
    expect(plan.steps).toEqual([
      'generate_image_asset',
      'remove_layer_background',
      'add_image_layer',
      'add_text_layer',
      'reorder_layer_z',
      'audit_and_fix_contrast',
    ]);
    expect(plan.directive).toContain('AUTONOMOUS MULTI-STEP CHAIN');
  });

  it('3. Spatial Pin Precision constrains edits strictly to the pinned target and blocks distant mutations', () => {
    const board = useStore.getState().artboards[0];
    const pin: SpatialPin = {
      id: 'pin_1',
      x: 160,
      y: 150,
      targetLayerId: 'txt_head',
      zoneSummary: 'upper-left headline',
      artboardId: 'ab_hero_1',
    };

    // Editing the pinned layer is allowed
    const allowed = enforceSpatialPinScope(
      'update_layers_batch',
      { patches: [{ id: 'txt_head', updates: { color: '#D4AF37' } }] },
      pin,
      board
    );
    expect(allowed.allowed).toBe(true);

    // Editing a distant unrelated layer (img_hero at x:580) is strictly blocked
    const blocked = enforceSpatialPinScope(
      'update_layers_batch',
      { patches: [{ id: 'img_hero', updates: { opacity: 0.2 } }] },
      pin,
      board
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.blockedLayerIds).toContain('img_hero');
    expect(blocked.reason).toContain('Spatial Pin Precision');
  });

  it('4. @Layer, @Artboard, and @BrandKit Grounding deterministically binds exact IDs onto tool arguments', () => {
    const board = useStore.getState().artboards[0];
    const mentions = {
      matchedLayers: [
        { token: '@Display Headline', layerId: 'txt_head', layerName: 'Display Headline', layerType: 'text' },
      ],
      matchedArtboards: [{ token: '@Hero Launch', artboardId: 'ab_hero_1', artboardName: 'Hero Launch' }],
      matchedBrandKits: [{ token: '@Aurelia', brandKitId: 'kit_aurelia', brandKitName: 'Aurelia' }],
    };

    const layerBind = bindMentionTargetsToToolArgs(
      'update_layers_batch',
      { patches: [{ id: 'Display Headline', updates: { fontSize: 80 } }] },
      mentions,
      board
    );
    expect(layerBind.args.patches[0].id).toBe('txt_head');

    const kitBind = bindMentionTargetsToToolArgs('apply_brand_kit', {}, mentions, board);
    expect(kitBind.args.brandKitId).toBe('kit_aurelia');

    const boardBind = bindMentionTargetsToToolArgs('switch_artboard', {}, mentions, board);
    expect(boardBind.args.artboardId).toBe('ab_hero_1');
  });

  it('5. Product Packaging & Identity Lock preserves real uploaded product src, exact aspect ratio, and adds studio contact shadow', () => {
    const lockedRef: LockedProductReference = {
      id: 'prod_1',
      name: 'Velvet Oud 100ml',
      src: 'data:image/png;base64,real-uploaded-bottle-exact',
      aspectRatio: 0.5, // tall 1:2 bottle
      sourceLayerId: 'img_hero',
    };

    const distortedLayers: Layer[] = [
      makeImage({
        id: 'img_hero',
        name: 'Stretched AI Bottle',
        src: 'https://ai-hallucinated.example/fake.png', // attempted overwrite!
        x: 300,
        y: 200,
        width: 500,
        height: 300, // distorted wide ratio 1.67 instead of 0.5!
      }),
    ];

    const guarded = guardLockedProductMutations(distortedLayers, { width: 1080, height: 1080 }, lockedRef);
    expect(guarded.protected).toBe(true);
    expect(guarded.addedContactShadow).toBe(true);

    const bottle = guarded.layers.find((l) => l.id === 'img_hero') as ImageLayer;
    expect(bottle.src).toBe(lockedRef.src);
    expect(bottle.width / bottle.height).toBeCloseTo(0.5, 2);
    expect(guarded.layers.some((l) => l.name === 'Contact Shadow')).toBe(true);
  });

  it('6. Reference-Image DNA Deconstruction extracts layout/lighting/palette DNA without copying reference text or logos', async () => {
    const buf = new Uint8ClampedArray(64 * 64 * 4);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const idx = (y * 64 + x) * 4;
        const isSubject = x >= 34 && x < 60 && y >= 10 && y < 56;
        buf[idx] = isSubject ? 225 : 15;
        buf[idx + 1] = isSubject ? 140 : 18;
        buf[idx + 2] = isSubject ? 65 : 24;
        buf[idx + 3] = 255;
      }
    }
    const inspection = analyzeRgbaPixelBuffer(buf, 64, 64, 1080, 1080, 'reference://poster');
    const dna = deconstructReferenceImageDna(inspection, {
      eyebrow: 'LAGOS EDITION',
      headline: 'NOCTURNE ROAST',
      subhead: 'Single-origin espresso crafted daily.',
      ctaText: 'ORDER NOW',
    });

    expect(dna.copiedReferenceTextOrLogos).toBe(false);
    expect(dna.layoutGeometry.asymmetric).toBe(true);
    expect(dna.paletteRoles.ground60).toBeTruthy();
    expect(dna.paletteRoles.accent10).toBeTruthy();
    expect(dna.originalLayers.some((l) => l.type === 'text' && (l as TextLayer).text === 'NOCTURNE ROAST')).toBe(true);

    const toolRes = await executeStudioTool('deconstruct_reference_dna', {
      headline: 'SOLSTICE AUDIO',
      eyebrow: 'NEW RELEASE',
      ctaText: 'PRE-ORDER',
    });
    expect(toolRes.success).toBe(true);
    expect(toolRes.data?.copiedReferenceTextOrLogos).toBe(false);
  });

  it('7. Intelligent Auto-Reflow pushes down subheadline and CTA when headline expands to 2x length', async () => {
    const before = useStore.getState().artboards[0].layers;
    const prevSubY = before.find((l) => l.id === 'txt_sub')!.y;
    const prevCtaY = before.find((l) => l.id === 'cta_bg')!.y;

    // Live update_layers_batch makes the headline much longer (wraps to 4+ lines)
    const outcome = await executeStudioTool('update_layers_batch', {
      patches: [
        {
          id: 'txt_head',
          updates: {
            text: 'EXPERIENCE THE PURE SCULPTURAL ESSENCE OF ROYAL VELVET OUD CRAFTED IN LAGOS',
          },
        },
      ],
    });
    expect(outcome.success).toBe(true);

    const after = useStore.getState().artboards[0].layers;
    const expandedHead = after.find((l) => l.id === 'txt_head') as TextLayer;
    const movedSub = after.find((l) => l.id === 'txt_sub') as TextLayer;
    const movedCta = after.find((l) => l.id === 'cta_bg') as ShapeLayer;

    expect(expandedHead.height).toBeGreaterThan(160);
    expect(movedSub.y).toBeGreaterThan(prevSubY + 80);
    expect(movedCta.y).toBeGreaterThan(prevCtaY + 80);
    expect(movedSub.y).toBeGreaterThanOrEqual(expandedHead.y + expandedHead.height);

    // Pure function check as well
    const direct = autoReflowSiblingsAfterTextEdit(before, after, ['txt_head'], { width: 1080, height: 1080 });
    expect(direct.layers.length).toBe(after.length);
  });

  it('8. Smart Layer Grouping & Semantic Naming renames messy layers and groups CTA background + text as one unit', () => {
    const messy: Layer[] = [
      makeShape({
        id: 'rect_0',
        name: 'rect_0',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        color: '#0e1015',
      }),
      makeImage({ id: 'img_1', name: 'img_1', x: 520, y: 200, width: 420, height: 540 }),
      makeText({
        id: 'text_1',
        name: 'text_1',
        text: 'VELVET OUD',
        fontSize: 96,
        x: 80,
        y: 120,
        width: 460,
        height: 110,
      }),
      makeShape({
        id: 'rect_2',
        name: 'rect_2',
        x: 80,
        y: 800,
        width: 300,
        height: 60,
        aiProvenance: { source: 'blueprint', role: 'cta' },
      }),
      makeText({
        id: 'text_3',
        name: 'text_3',
        text: 'SHOP NOW',
        x: 100,
        y: 816,
        width: 260,
        height: 28,
        fontSize: 16,
        aiProvenance: { source: 'blueprint', role: 'cta' },
      }),
    ];

    const res = applySemanticNamingAndGrouping(messy, { width: 1080, height: 1080 });
    expect(res.renamedCount).toBeGreaterThanOrEqual(4);
    expect(res.layers.find((l) => l.id === 'rect_0')?.name).toBe('Background Stage');
    expect(res.layers.find((l) => l.id === 'img_1')?.name).toBe('Hero Cutout');
    expect(res.layers.find((l) => l.id === 'text_1')?.name).toBe('Display Headline');

    const ctaBg = res.layers.find((l) => l.id === 'rect_2')!;
    const ctaTxt = res.layers.find((l) => l.id === 'text_3')!;
    expect(ctaBg.name).toBe('Primary CTA Background');
    expect(ctaTxt.name).toBe('Primary CTA Label');
    expect(ctaBg.groupId).toBeTruthy();
    expect(ctaBg.groupId).toBe(ctaTxt.groupId);
  });

  it('9. One-Command Campaign Pack Expansion re-composes 9:16 Story, 16:9 Banner, 4:5 Portrait, and 3D Product Mockup', async () => {
    const hero = useStore.getState().artboards[0];
    const expanded = expandHeroToCampaignPack(hero);

    expect(expanded.artboards).toHaveLength(4);
    expect(expanded.formatsGenerated).toEqual(['9:16 Story', '16:9 Banner', '4:5 Portrait', '3D Product Mockup']);

    const story = expanded.artboards[0];
    const banner = expanded.artboards[1];
    const portrait = expanded.artboards[2];
    const mockup = expanded.artboards[3];

    expect([story.width, story.height]).toEqual([1080, 1920]);
    expect([banner.width, banner.height]).toEqual([1920, 1080]);
    expect([portrait.width, portrait.height]).toEqual([1080, 1350]);
    expect([mockup.width, mockup.height]).toEqual([1200, 1200]);

    // 9:16 Story keeps CTA safely above the bottom 20% platform danger zone
    const storyCta = story.layers.find((l) => /cta/i.test(l.name || ''))!;
    expect(storyCta.y + (storyCta.height || 0)).toBeLessThanOrEqual(Math.round(1920 * 0.8));

    // 16:9 Banner places hero visual on the right half and headline on the left half (not blindly stretched)
    const bannerHead = banner.layers.find((l) => l.type === 'text' && (l as TextLayer).text === 'PURE OUD')!;
    const bannerHero = banner.layers.find((l) => l.type === 'image')!;
    expect(bannerHead.x).toBeLessThan(banner.width * 0.2);
    expect(bannerHero.x).toBeGreaterThan(banner.width * 0.5);

    // 3D Product Mockup includes angled frame and contact shadow
    expect(mockup.layers.some((l) => l.name === '3D Poster Mockup Frame' && l.rotation !== 0)).toBe(true);
    expect(mockup.layers.some((l) => l.name === 'Contact Shadow')).toBe(true);

    // Live ReAct tool appends all 4 artboards to workspace
    const toolRes = await executeStudioTool('generate_campaign_pack', {});
    expect(toolRes.success).toBe(true);
    expect(useStore.getState().artboards.length).toBe(5);
  });

  it('10. Failure-Aware Self-Recovery classifies provider timeouts, invalid cutouts, and missing IDs into graceful fallbacks', () => {
    const board = useStore.getState().artboards[0];

    const imgTimeout = classifyToolFailureAndPlanRecovery(
      'generate_image_asset',
      { prompt: 'Luxury perfume bottle studio lighting' },
      '504 Gateway Timeout from Fal provider',
      board
    );
    expect(imgTimeout.recoverable).toBe(true);
    expect(imgTimeout.category).toBe('provider_timeout');
    expect(imgTimeout.strategy).toBe('fallback_stock_photo');
    expect(imgTimeout.suggestedTool).toBe('search_stock_photos');

    const cutoutFail = classifyToolFailureAndPlanRecovery(
      'remove_layer_background',
      { layerId: 'img_hero' },
      'Bria RMBG returned invalid empty alpha mask',
      board
    );
    expect(cutoutFail.recoverable).toBe(true);
    expect(cutoutFail.category).toBe('invalid_cutout');
    expect(cutoutFail.strategy).toBe('preserve_framed_image');
    expect(cutoutFail.suggestedTool).toBe('update_layers_batch');

    const missingId = classifyToolFailureAndPlanRecovery(
      'update_layers_batch',
      { patches: [{ id: 'headline', updates: { color: '#fff' } }] },
      'Unknown layer IDs: headline',
      board
    );
    expect(missingId.recoverable).toBe(true);
    expect(missingId.category).toBe('missing_layer_id');
    expect(missingId.strategy).toBe('resolve_closest_layer_id');
    expect(missingId.suggestedArgs?.patches?.[0]?.id).toBe('txt_head');
  });
});
