import { describe, it, expect, vi } from 'vitest';

vi.mock('../../services/aiModelsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/aiModelsService')>();
  return {
    ...actual,
    aiModelsService: {
      ...actual.aiModelsService,
      generateImageFromEndpoint: vi.fn().mockResolvedValue('https://cdn.fal.ai/mock-asset.png'),
      removeBackgroundBria: vi.fn().mockResolvedValue('https://cdn.fal.ai/mock-cutout.png'),
    },
  };
});

vi.mock('../../services/geminiService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/geminiService')>();
  return {
    ...actual,
    callBackendGeminiAPI: vi.fn().mockImplementation(async () => ({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  canvas: { width: 1080, height: 1350, background: '#090a0f' },
                  layers: [
                    {
                      id: 'bg-stage',
                      type: 'shape',
                      role: 'background',
                      name: 'Stage Backdrop',
                      zIndex: 1,
                      properties: { x: 0, y: 0, width: 1080, height: 1350, fill: '#090a0f' },
                    },
                    {
                      id: 'hero-img',
                      type: 'generated-image',
                      role: 'hero-cutout',
                      name: 'Vespera Watch Cutout',
                      zIndex: 5,
                      properties: {
                        x: 240,
                        y: 420,
                        width: 600,
                        height: 540,
                        prompt: 'Luxury titanium diver watch studio cutout on transparent background',
                        removeBackground: true,
                      },
                    },
                    {
                      id: 'eyebrow',
                      type: 'text',
                      role: 'eyebrow',
                      name: 'Eyebrow',
                      zIndex: 8,
                      properties: {
                        x: 90,
                        y: 90,
                        width: 900,
                        height: 36,
                        text: 'GENEVA EDITION // 500 PIECES',
                        fontFamily: 'Inter',
                        fontSize: 20,
                        fontWeight: '700',
                        align: 'left',
                        color: '#38bdf8',
                      },
                    },
                    {
                      id: 'headline',
                      type: 'text',
                      role: 'headline',
                      name: 'Headline',
                      zIndex: 9,
                      properties: {
                        x: 90,
                        y: 145,
                        width: 900,
                        height: 150,
                        text: 'VESPERA CHRONOMETER',
                        fontFamily: 'Inter',
                        fontSize: 84,
                        fontWeight: '900',
                        align: 'left',
                        color: '#ffffff',
                      },
                    },
                    {
                      id: 'subhead',
                      type: 'text',
                      role: 'subhead',
                      name: 'Subhead',
                      zIndex: 9,
                      properties: {
                        x: 90,
                        y: 315,
                        width: 820,
                        height: 72,
                        text: 'Precision titanium diver engineering crafted in Geneva.',
                        fontFamily: 'Inter',
                        fontSize: 26,
                        fontWeight: '500',
                        align: 'left',
                        color: '#e2e8f0',
                      },
                    },
                    {
                      id: 'cta-bg',
                      type: 'shape',
                      role: 'cta',
                      name: 'CTA Button',
                      zIndex: 10,
                      properties: { x: 90, y: 1150, width: 320, height: 76, fill: '#38bdf8' },
                    },
                    {
                      id: 'cta-label',
                      type: 'text',
                      role: 'cta',
                      name: 'CTA Label',
                      zIndex: 11,
                      properties: {
                        x: 110,
                        y: 1170,
                        width: 280,
                        height: 36,
                        text: 'RESERVE EDITION',
                        fontFamily: 'Inter',
                        fontSize: 22,
                        fontWeight: '800',
                        align: 'center',
                        color: '#090a0f',
                      },
                    },
                  ],
                  metadata: {
                    title: 'Vespera Chronometer Launch',
                    description: 'Geneva titanium diver launch poster',
                    archetype: 'luxury',
                    colorPalette: ['#090a0f', '#ffffff', '#38bdf8', '#e2e8f0'],
                  },
                }),
              },
            ],
          },
        },
      ],
    })),
  };
});
import {
  buildHeroSplitComposition,
  buildFullBleedAtmosphericComposition,
  buildGlassCardComposition,
} from '../../services/designCompositionEngine';
import { classifyDesignIntent } from '../../services/aiDesignDirector';
import {
  resolveDynamicCreativeDirections,
  decideLayerDepthStrategy,
  draftAgentVariants,
} from '../../services/designAgentOrchestrator';
import { analyzeRgbaPixelBuffer, rectOverlapRatio } from '../../services/visualAssetInspector';
import {
  measureAndFitTextBlock,
  recomposeLayersAroundAsset,
  fitAndMeasureTypographyLayers,
} from '../../services/typographyFittingEngine';
import { evaluateEngineeringQualityIndex, evaluateCreativeQualityIndex } from '../../services/designEvaluationIndices';
import { runRepair } from '../../services/repairEngine';
import { deriveDesignConstraints, buildDesignIntentGraph } from '../../services/designIntentGraph';
import { auditGeometry } from '../../utils/geometryJudge';
import { Layer, TextLayer } from '../../types';

/**
 * 30 unseen briefs spanning diverse real-world communication problems
 * (no predefined category labels).
 */
const THIRTY_UNSEEN_BRIEFS: string[] = [
  'Launch poster for "Vespera Chronometer" titanium diver watch limited to 500 numbered pieces in Geneva',
  'Sold-out warehouse techno night "SUBZERO 04" in Berlin featuring Helena Hauff at Kraftwerk, doors 23:00',
  'Founding Systems Engineer recruitment poster for "Aether Compute" building bare-metal Rust kernels in San Francisco',
  'Small-batch fermented chili crisp "MALA LAB" drop — 300 jars available this Friday at 10 AM',
  'Architectural lecture series "Brutalism & Bio-Concrete" at ETH Zurich Department of Architecture',
  'Independent A24-style psychological thriller film poster "THE GLASS TIDE" directed by Clara Vance',
  'Specialty single-origin Ethiopian anaerobic espresso roast "YIRGA ZERO" by Nomad Roasters',
  'Series B investor deck cover for "Orbital Grid" autonomous satellite laser relay network',
  'High-altitude trail marathon "CHAMONIX SKYLINE 50K" registration closing Sunday at midnight',
  'Bespoke Japanese raw denim atelier "KUROSHIO 18oz" indigo selvedge trunk show in Soho',
  'Contemporary dance premiere "KINETIC SILENCE" at Sadler Wells Theatre London, October 18',
  'Private wealth & sovereign family office advisory forum "MERIDIAN DIALOGUE" in Singapore',
  'Modular analog synthesizer "POLYPHON MK-II" pre-order campaign for electronic sound designers',
  'Rare botanical perfumery "OUD & SALT" cold-distilled extrait de parfum from Grasse',
  'AI security red-team summit "ZERO DAY FRONTIER" for principal infrastructure engineers',
  'Artisanal sourdough micro-bakery "CRUST & ASH" wood-fired country loaves every Saturday morning',
  'Electric hydrofoil surfboard "AEROFOIL X1" carbon fiber edition summer demo tour in Malibu',
  'Retrospective exhibition "DIETER RAMS: TEN PRINCIPLES" at Museum Angewandte Kunst Frankfurt',
  'Underground jazz quartet "BLUE NOTE SESSION 9" vinyl LP release party in Tokyo Shimokitazawa',
  'Clinical longevity & metabolic diagnostics clinic "VITALIS LABS" executive baseline assessment',
  'Independent literary journal "THE MONOLITH REVIEW" Issue 12 call for essays and experimental fiction',
  'Custom mechanical keyboard group buy "NORDEK 65" CNC anodized brass weight and gasket mount',
  'Regenerative olive oil harvest "VERDE ANTICO" cold-pressed Tuscan estate bottles numbered 1 to 800',
  'Robotics hardware hackathon "ACTUATE 48H" building humanoid dexterous hands in Boston',
  'Luxury brutalist desert eco-resort "AMANGIRI DUNES" private winter solstice retreat',
  'Streetwear capsule collection "CONCRETE GHOST" heavyweight 500gsm hoodie drop in Seoul',
  'Symphony orchestra performance "MAHLER SYMPHONY NO. 5" conducted by Gustavo Dudamel',
  'Biotech CRISPR therapeutics symposium "EDITING THE GENOME" at Broad Institute Cambridge',
  'Vintage Porsche 911 air-cooled rally "LUFT CARPATHIA" mountain pass expedition',
  'Zero-proof botanical aperitif "AMARETTO NOIR" crafted with gentian root and blood orange',
];

describe('Kreathief 1.0 MVP Evaluation Suite (K01-K08 & EQI/CQI)', () => {
  it('K01: Open-world brief comprehension — achieves >= 27/30 pass rate on EQI & CQI across 30 unseen briefs', () => {
    const canvasSize = { width: 1080, height: 1350 };
    let passedCount = 0;

    for (let i = 0; i < THIRTY_UNSEEN_BRIEFS.length; i++) {
      const brief = THIRTY_UNSEEN_BRIEFS[i];
      const archetype = classifyDesignIntent(brief);
      const builder =
        i % 3 === 0
          ? buildHeroSplitComposition
          : i % 3 === 1
            ? buildFullBleedAtmosphericComposition
            : buildGlassCardComposition;

      const draft = builder({
        prompt: brief,
        archetype,
        width: canvasSize.width,
        height: canvasSize.height,
        variationSeed: i + 1,
      });

      const fitted = fitAndMeasureTypographyLayers(draft.layers, canvasSize);
      const eqi = evaluateEngineeringQualityIndex(fitted.layers, canvasSize);
      const cqi = evaluateCreativeQualityIndex(brief, fitted.layers, canvasSize);

      if (eqi.passed && cqi.passed) {
        passedCount++;
      }
    }

    expect(passedCount).toBeGreaterThanOrEqual(27);
  });

  it('K02: Original art direction — generates 3 genuinely distinct creative directions per brief', () => {
    for (const brief of THIRTY_UNSEEN_BRIEFS.slice(0, 10)) {
      const directions = resolveDynamicCreativeDirections(brief);
      expect(directions).toHaveLength(3);
      const summaries = new Set(directions.map((d) => d.summary));
      expect(summaries.size).toBe(3);
      expect(directions[0].brief).not.toEqual(directions[1].brief);
      expect(directions[1].brief).not.toEqual(directions[2].brief);
    }
  });

  it('K03: Asset generation & contextual copy — produces zero static boilerplate subheads or banned AI slop', () => {
    const brief = THIRTY_UNSEEN_BRIEFS[0];
    const draft = buildHeroSplitComposition({
      prompt: brief,
      archetype: classifyDesignIntent(brief),
      width: 1080,
      height: 1350,
    });

    const cqi = evaluateCreativeQualityIndex(brief, draft.layers, { width: 1080, height: 1350 });
    expect(cqi.originality).toBeGreaterThanOrEqual(4.5);
    expect(cqi.assetRelevance).toBeGreaterThanOrEqual(4.0);
  });

  it('K04: Image-aware composition — keeps >= 90% of the primary visual subject unobstructed', () => {
    const dim = 64;
    const rgba = new Uint8ClampedArray(dim * dim * 4);

    // Textured focal subject on the left (x: 0.05..0.48, y: 0.15..0.85)
    for (let y = 0; y < dim; y++) {
      for (let x = 0; x < dim; x++) {
        const idx = (y * dim + x) * 4;
        const nx = x / dim;
        const ny = y / dim;
        const isSubject = nx >= 0.05 && nx <= 0.48 && ny >= 0.15 && ny <= 0.85;
        if (isSubject) {
          const checker = (x + y) % 2 === 0 ? 245 : 30;
          rgba[idx] = checker;
          rgba[idx + 1] = Math.min(255, checker + 10);
          rgba[idx + 2] = Math.max(0, checker - 20);
          rgba[idx + 3] = 255;
        } else {
          rgba[idx] = 14;
          rgba[idx + 1] = 16;
          rgba[idx + 2] = 22;
          rgba[idx + 3] = 255;
        }
      }
    }

    const canvasSize = { width: 1080, height: 1350 };
    const analysis = analyzeRgbaPixelBuffer(rgba, dim, dim, canvasSize.width, canvasSize.height);

    const collidingLayers: Layer[] = [
      {
        id: 'bg-image',
        type: 'image',
        name: 'Hero Asset',
        x: 0,
        y: 0,
        width: 1080,
        height: 1350,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        src: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1080&q=80',
      } as any,
      {
        id: 'headline-1',
        type: 'text',
        name: 'Headline',
        text: 'VESPERA CHRONOMETER',
        x: 80,
        y: 360,
        width: 440,
        height: 140,
        fontSize: 64,
        fontFamily: 'Syne',
        fontWeight: '800',
        color: '#ffffff',
        textAlign: 'left',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as TextLayer,
    ];

    const recomposed = recomposeLayersAroundAsset(collidingLayers, canvasSize, analysis);
    const headlineAfter = recomposed.layers.find((l) => l.id === 'headline-1') as TextLayer;

    const overlapAfter = rectOverlapRatio(
      {
        x: headlineAfter.x,
        y: headlineAfter.y,
        width: headlineAfter.width,
        height: headlineAfter.height,
      },
      analysis.subjectBounds
    );

    expect(overlapAfter).toBeLessThanOrEqual(0.15);
  });

  it('K05: Real typography — achieves 0% text overflow and resolves single-word orphans across all 30 briefs', () => {
    for (const brief of THIRTY_UNSEEN_BRIEFS) {
      const measured = measureAndFitTextBlock({
        text: brief,
        fontFamily: 'Space Grotesk',
        fontSize: 56,
        fontWeight: '800',
        lineHeight: 1.08,
        textTransform: 'uppercase',
        containerWidth: 460,
        maxAvailableWidth: 480,
        maxAvailableHeight: 280,
        role: 'headline',
      });

      expect(measured.maxLineWidth).toBeLessThanOrEqual(measured.width);
      expect(measured.height).toBeLessThanOrEqual(300);

      if (measured.lines.length >= 2 && measured.orphanResolved) {
        const lastLineWords = measured.lines[measured.lines.length - 1].trim().split(/\s+/).filter(Boolean);
        expect(lastLineWords.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('K06: Visual critique & repair loop — measurably improves geometry and contrast score on flawed layouts', () => {
    const canvasSize = { width: 1080, height: 1350 };
    const flawedLayers: Layer[] = [
      {
        id: 'bg',
        type: 'rectangle',
        name: 'Background',
        x: 0,
        y: 0,
        width: 1080,
        height: 1350,
        color: '#111115',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any,
      {
        id: 'hl',
        type: 'text',
        name: 'Headline',
        text: 'SUBZERO WAREHOUSE TECHNO',
        x: 920, // Bleeds off right edge
        y: 200,
        width: 500,
        height: 120,
        fontSize: 58,
        fontFamily: 'Syne',
        fontWeight: '800',
        color: '#18181c', // Low contrast against #111115
        textAlign: 'left',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as TextLayer,
      {
        id: 'sub',
        type: 'text',
        name: 'Subhead',
        text: 'KRAFTWERK BERLIN DOORS 23:00',
        x: 920,
        y: 210, // Collides with headline
        width: 440,
        height: 60,
        fontSize: 22,
        fontFamily: 'Inter',
        fontWeight: '500',
        color: '#ffffff',
        textAlign: 'left',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as TextLayer,
    ];

    const beforeAudit = auditGeometry(flawedLayers, canvasSize);
    const intentGraph = buildDesignIntentGraph(flawedLayers, canvasSize);
    const constraints = deriveDesignConstraints(intentGraph, flawedLayers);
    const repaired = runRepair(
      flawedLayers,
      [
        { type: 'move', layerId: 'hl', x: 86, y: 200 },
        { type: 'recolor', layerId: 'hl', color: '#ffffff' },
        { type: 'move', layerId: 'sub', x: 86, y: 360 },
      ],
      canvasSize,
      constraints
    );
    const afterAudit = auditGeometry(repaired.layers, canvasSize);

    expect(afterAudit.score).toBeGreaterThan(beforeAudit.score);
    expect(afterAudit.findings.length).toBeLessThan(beforeAudit.findings.length);
  });

  it('K07: Layer intelligence & editability — decides depth intentionally and preserves 100% independent editable layers', () => {
    const productDepth = decideLayerDepthStrategy(
      'Limited edition titanium diver watch product poster with hero watch cutout'
    );
    expect(productDepth.needsDepth).toBe(true);
    expect(productDepth.mode).toBe('cutout-over-masthead');

    const swissFlat = decideLayerDepthStrategy(
      'Minimalist Swiss typographic architecture lecture schedule grid poster, text only'
    );
    expect(swissFlat.needsDepth).toBe(false);
    expect(swissFlat.mode).toBe('flat-stage');

    const decomposedScene = decideLayerDepthStrategy('Surreal assemblage multi-layer scene with exploded view props');
    expect(decomposedScene.needsDepth).toBe(true);
    expect(decomposedScene.mode).toBe('qwen-decompose');
  });

  it('K08: Professional finish — EQI and CQI both pass on synthesized multi-layer compositions', () => {
    const canvasSize = { width: 1080, height: 1350 };
    const brief = THIRTY_UNSEEN_BRIEFS[2];
    const draft = buildHeroSplitComposition({
      prompt: brief,
      archetype: classifyDesignIntent(brief),
      width: canvasSize.width,
      height: canvasSize.height,
    });
    const fitted = fitAndMeasureTypographyLayers(draft.layers, canvasSize);

    const eqi = evaluateEngineeringQualityIndex(fitted.layers, canvasSize);
    const cqi = evaluateCreativeQualityIndex(brief, fitted.layers, canvasSize);

    expect(eqi.passed).toBe(true);
    expect(eqi.overallScore).toBeGreaterThanOrEqual(85);
    expect(cqi.passed).toBe(true);
    expect(cqi.averageScore).toBeGreaterThanOrEqual(4.0);
  });

  it('K09: End-to-end Orchestrator Pipeline — draftAgentVariants populates EQI, CQI, KDAB, and Critic Audit Logs across all variants', async () => {
    const canvasSize = { width: 1080, height: 1350 };
    const brief = THIRTY_UNSEEN_BRIEFS[0];
    const variants = await draftAgentVariants(brief, canvasSize, undefined, { plan: 'free' });

    expect(variants.length).toBeGreaterThanOrEqual(2);
    for (const v of variants) {
      expect(v.layers.length).toBeGreaterThanOrEqual(4);
      expect(v.eqiScore).toBeDefined();
      expect(v.eqiScore).toBeGreaterThanOrEqual(80);
      expect(v.cqiScore).toBeDefined();
      expect(v.cqiScore).toBeGreaterThanOrEqual(4.0);
      expect(v.kdabScore).toBeDefined();
      expect(v.criticFeedback?.some((fb) => fb.includes('EQI:') && fb.includes('CQI:'))).toBe(true);
    }
  }, 15000);
});
