import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  estimateTieredRoutingSavingsPct,
  selectTieredOpenRouterModel,
  TIERED_OPENROUTER_MODELS,
} from '../../services/aiDirector/tieredModelRouter';
import { buildLayerAssemblyStages, streamLayersLayerByLayer } from '../../services/aiDirector/liveLayerAssembler';
import { generateThreeCreativeDirections } from '../../services/aiDirector/creativeDirectionsEngine';
import { buildStrictBrandDnaPromptClause, enforceStrictBrandDna } from '../../services/aiDirector/strictBrandDnaLock';
import {
  applyCanvasMarkupAnnotation,
  parseSpatialPropSwapIntent,
} from '../../services/aiDirector/canvasMarkupRefinement';
import { generateOnePromptCarouselDeck } from '../../services/aiDirector/carouselDeckDirector';
import {
  BENCHMARK_20_REGRESSION_BRIEFS,
  runAutomatedDesignRegressionHarness,
} from '../../services/aiDirector/designRegressionHarness';
import { BenchmarksPage } from '../../components/pages/BenchmarksPage';
import {
  createDefaultMcpProject,
  handleKreathiefMcpRequest,
  KREATHIEF_MCP_TOOLS,
  type McpProjectState,
  type McpRuntimeAdapter,
} from '../../mcp/kreathiefMcpCore';
import { applyStudioBackdropSwapToArtboard, STUDIO_BACKDROP_PRESETS } from '../../utils/aiBackdropSwapEngine';
import { convertTextLayerToVectorPath } from '../../utils/textToVectorPath';
import {
  deleteCustomFont,
  isSupportedFontFileName,
  loadPersistedCustomFonts,
  parseFontFamilyFromFileName,
} from '../../utils/customFontUpload';
import type { BrandKit, ImageLayer, TextLayer } from '../../types';

const SAMPLE_BRAND_KIT: BrandKit = {
  id: 'bk-street-heart',
  name: 'Street Heart Studio',
  colors: ['#0B0D14', '#D4AF37', '#F5F1E8'],
  fonts: ['Syne', 'Space Grotesk'],
  primaryLogo: 'data:image/png;base64,LOGO_DATA',
} as BrandKit;

describe('Pillar 4 — AI Creative Director 2.0 (Items 25-33)', () => {
  it('Item 25: routes rewrites & free tier to NVIDIA Nemotron / Mistral 5 Flash and Pro layouts to Claude/GPT frontier (~70%+ savings)', () => {
    const rewrite = selectTieredOpenRouterModel({ task: 'rewrite', plan: 'pro' });
    expect(rewrite.model).toBe(TIERED_OPENROUTER_MODELS.MISTRAL_5_FLASH);
    expect(rewrite.tier).toBe('economy-free');

    const polish = selectTieredOpenRouterModel({ task: 'prompt_polish', plan: 'agency' });
    expect(polish.model).toBe(TIERED_OPENROUTER_MODELS.NEMOTRON_FREE);

    const freeLayout = selectTieredOpenRouterModel({ task: 'full_canvas_layout', plan: 'free' });
    expect(freeLayout.model).toBe(TIERED_OPENROUTER_MODELS.NEMOTRON_FREE);

    const proOpus = selectTieredOpenRouterModel({
      task: 'full_canvas_layout',
      plan: 'pro',
      preferredProModel: TIERED_OPENROUTER_MODELS.CLAUDE_OPUS_56,
    });
    expect(proOpus.model).toBe(TIERED_OPENROUTER_MODELS.CLAUDE_OPUS_56);
    expect(proOpus.tier).toBe('frontier-pro');

    const savings = estimateTieredRoutingSavingsPct({
      rewriteCalls: 450,
      freeLayoutCalls: 350,
      proLayoutCalls: 200,
    });
    expect(savings.savingsPct).toBeGreaterThanOrEqual(70);
  });

  it('Item 26 & 27 & 28: generates 3 Creative Directions, enforces Strict Brand Kit DNA Lock, and streams live layer-by-layer', async () => {
    const concepts = generateThreeCreativeDirections('MAISON NOIR Luxury Cedar Fragrance Launch 2027', {
      brandKit: SAMPLE_BRAND_KIT,
      strictBrandLock: true,
    });
    expect(concepts.length).toBe(3);
    expect(concepts.map((c) => c.id)).toEqual(['swiss-editorial', 'bold-streetwear', 'luxury-minimal']);
    expect(concepts.every((c) => c.thumbnailSvgDataUri.startsWith('data:image/svg+xml'))).toBe(true);

    // Strict Brand DNA Lock verified: heading/body fonts & logo locked
    const swiss = concepts[0];
    const locked = enforceStrictBrandDna(swiss.layers, SAMPLE_BRAND_KIT, { width: 1080, height: 1350 });
    expect(locked.complianceScore).toBe(100);
    expect(locked.resolvedFonts).toEqual({ heading: 'Syne', body: 'Space Grotesk' });
    expect(
      locked.layers.some((l) => l.type === 'image' && (l as ImageLayer).src === SAMPLE_BRAND_KIT.primaryLogo)
    ).toBe(true);
    expect(buildStrictBrandDnaPromptClause(SAMPLE_BRAND_KIT)).toContain('STRICT BRAND KIT DNA LOCK');

    // Live Layer-by-Layer Assembly streams progressively in stages and preserves final layer count
    const stages = buildLayerAssemblyStages(locked.layers, { width: 1080, height: 1350 });
    expect(stages.length).toBeGreaterThanOrEqual(3);
    const emittedCounts: number[] = [];
    await streamLayersLayerByLayer(locked.layers, {
      stepDelayMs: 0,
      onEmitLayers: (vis) => emittedCounts.push(vis.length),
    });
    expect(emittedCounts[0]).toBeLessThan(locked.layers.length);
    expect(emittedCounts[emittedCounts.length - 1]).toBe(locked.layers.length);
  });

  it('Item 29: executes Surgical Spatial Pin edits ("make this badge gold" & "swap bottle for matte tin") cleanly', () => {
    const swap = parseSpatialPropSwapIntent('swap bottle for matte tin');
    expect(swap).toEqual({ originalSubject: 'bottle', replacementQuery: 'matte tin' });
    // Pure color changes should NOT trigger prop swap
    expect(parseSpatialPropSwapIntent('turn badge to gold')).toBeNull();

    const concepts = generateThreeCreativeDirections('Streetwear Drop', { width: 1080, height: 1350 });
    const street = concepts[1];
    const badgeLayer = street.layers.find((l) => l.name.toLowerCase().includes('badge'))!;
    const res = applyCanvasMarkupAnnotation(
      { width: 1080, height: 1350, layers: street.layers },
      {
        id: 'pin-gold',
        kind: 'pin',
        x: badgeLayer.x + 20,
        y: badgeLayer.y + 15,
        note: 'make this badge gold',
      }
    );
    expect(res.mode).toBe('deterministic');
    expect(res.applied).toBe(true);
    const updatedBadge = res.layers.find((l) => l.id === badgeLayer.id) as any;
    expect(updatedBadge.color).toBe('#D4AF37');
  });

  it('Item 30: generates 5-10 slide cohesive Carousel Decks with locked 72px margins and automatic numbering', () => {
    const deck = generateOnePromptCarouselDeck({
      topic: '7 Visual Habits Of Iconic Design Studios',
      slideCount: 7,
      format: 'linkedin-4-5',
      brandKit: SAMPLE_BRAND_KIT,
    });
    expect(deck.slideCount).toBe(7);
    expect(deck.safeMarginPx).toBe(72);
    expect(deck.artboards.length).toBe(7);
    const firstNum = deck.artboards[0].layers.find((l) => l.name === 'Automatic Slide Number') as TextLayer;
    const lastNum = deck.artboards[6].layers.find((l) => l.name === 'Automatic Slide Number') as TextLayer;
    expect(firstNum.text).toBe('01 / 07');
    expect(lastNum.text).toBe('07 / 07');
  });

  it('Item 31 & 32: renders /benchmarks page and passes the 20-brief AutoFA Automated Design Regression Harness at 100%', () => {
    expect(BENCHMARK_20_REGRESSION_BRIEFS.length).toBe(20);
    const report = runAutomatedDesignRegressionHarness({ brandKit: SAMPLE_BRAND_KIT });
    expect(report.totalBriefs).toBe(20);
    expect(report.totalOverlaps).toBe(0);
    expect(report.passRatePct).toBe(100);
    expect(report.failureClusters.length).toBe(0);

    render(
      <MemoryRouter initialEntries={['/benchmarks']}>
        <Routes>
          <Route path="/benchmarks" element={<BenchmarksPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByTestId('benchmarks-page')).toBeInTheDocument();
    expect(screen.getByText(/Claude Opus 5\.6 vs GPT-6\.3 Astra/i)).toBeInTheDocument();
    expect(screen.getByTestId('benchmark-row-1')).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Live Verified/i));
    expect(screen.queryByTestId('benchmark-row-10')).not.toBeInTheDocument();
  });

  it('Item 33: exposes Bot #4 Media Designer headless MCP tools (poster, carousel, 10-piece brand kit)', async () => {
    const toolNames = KREATHIEF_MCP_TOOLS.map((t) => t.name);
    expect(toolNames).toContain('media_designer_generate_poster');
    expect(toolNames).toContain('media_designer_generate_carousel');
    expect(toolNames).toContain('media_designer_brand_kit_mockups');

    let project: McpProjectState = createDefaultMcpProject('Bot4 Test');
    const adapter: McpRuntimeAdapter = {
      getProject: async () => project,
      saveProject: async (p) => {
        project = p;
      },
      searchCutouts: async () => [],
    };

    const posterRes = await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'media_designer_generate_poster',
          arguments: { brief: 'Lagos Design Summit 2027', direction: 'swiss-editorial' },
        },
      },
      adapter
    );
    const posterPayload = JSON.parse((posterRes.result as any).content[0].text);
    expect(posterPayload.botRole).toBe('Bot #4: Media Designer');
    expect(posterPayload.svg).toContain('<svg');

    const carouselRes = await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'media_designer_generate_carousel',
          arguments: { topic: 'AI Social Playbook', slideCount: 6 },
        },
      },
      adapter
    );
    const carouselPayload = JSON.parse((carouselRes.result as any).content[0].text);
    expect(carouselPayload.slideCount).toBe(6);

    const mockupsRes = await handleKreathiefMcpRequest(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'media_designer_brand_kit_mockups',
          arguments: { brandName: 'Street Heart', logoWidthPx: 4000 },
        },
      },
      adapter
    );
    const mockupsPayload = JSON.parse((mockupsRes.result as any).content[0].text);
    expect(mockupsPayload.pieceCount).toBe(10);
    expect(mockupsPayload.printPreflight.status).toBe('pass');
  });
});

describe('Pillar 5 — Pro Photo, Eraser & Typography Craft (Items 34-40)', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('Item 37: executes 1-click AI Backdrop Swap with perspective floor contact shadow & color harmonization', () => {
    expect(STUDIO_BACKDROP_PRESETS.length).toBeGreaterThanOrEqual(6);
    const product: ImageLayer = {
      id: 'prod-1',
      type: 'image',
      name: 'Studio Perfume Cutout',
      src: 'https://cdn.kreathief.test/bottle.webp',
      x: 340,
      y: 260,
      width: 400,
      height: 520,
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
    const swapped = applyStudioBackdropSwapToArtboard(
      { width: 1080, height: 1350, layers: [product] },
      product.id,
      'neon-concrete'
    );
    expect(swapped).not.toBeNull();
    // Backdrop at index 0, floor contact shadow at index 1, harmonized product at index 2
    expect(swapped!.layers.length).toBe(3);
    expect(swapped!.layers[0].name).toContain('Neon Concrete');
    expect(swapped!.layers[1].name).toContain('Contact Shadow');
    expect(swapped!.layers[2].id).toBe(product.id);
    expect((swapped!.layers[2] as ImageLayer).colorTint?.enabled).toBe(true);
  });

  it('Item 39: converts live TextLayer into editable SVG Vector Path ShapeLayer', () => {
    const textLayer: TextLayer = {
      id: 'txt-logo',
      type: 'text',
      name: 'Brand Wordmark',
      text: 'KREATHIEF',
      x: 120,
      y: 220,
      width: 600,
      height: 90,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      blendMode: 'normal',
      fontSize: 72,
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: '#D4AF37',
      fontFamily: 'Syne',
      textAlign: 'left',
      letterSpacing: 2,
      lineHeight: 1.1,
      textTransform: 'uppercase',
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
    const pathLayer = convertTextLayerToVectorPath(textLayer);
    expect(pathLayer.type).toBe('path');
    expect(pathLayer.color).toBe('#D4AF37');
    expect(pathLayer.pathData).toContain('M ');
    expect(pathLayer.viewBox).toMatch(/^0 0 \d+ \d+$/);
  });

  it('Item 40: validates custom .ttf/.otf/.woff2 font extensions, cleans family names, and manages persistence', () => {
    expect(isSupportedFontFileName('MaisonNoir-Bold.woff2')).toBe(true);
    expect(isSupportedFontFileName('StreetHeart_Regular.ttf')).toBe(true);
    expect(isSupportedFontFileName('AgencyDisplay.otf')).toBe(true);
    expect(isSupportedFontFileName('not-a-font.png')).toBe(false);
    expect(parseFontFamilyFromFileName('Maison_Noir-Bold.woff2')).toBe('Maison Noir');
    expect(loadPersistedCustomFonts()).toEqual([]);
    expect(deleteCustomFont('nonexistent')).toEqual([]);
  });
});
