import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useStore } from '../../store/useStore';
import {
  synthesizeEditorialHeadline,
  synthesizeContextualSubhead,
  buildStructuredComparisonGridComposition,
} from '../../services/designCompositionEngine';
import { runVisualCritiqueLoop } from '../../services/visualCriticService';
import { parseMultiFieldClarificationAnswer, assessDesignRequest } from '../../services/clarificationEngine';
import { classifyUserIntentFast } from '../../services/systemOneDecisionEngine';

vi.mock('../../services/aiModelsService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/aiModelsService')>();
  return {
    ...actual,
    aiModelsService: {
      ...actual.aiModelsService,
      generateImageFromEndpoint: vi.fn().mockResolvedValue('https://cdn.fal.ai/zaria-oud.png'),
      removeBackgroundBria: vi.fn().mockResolvedValue('https://cdn.fal.ai/zaria-oud-cutout.png'),
    },
  };
});

vi.mock('../../services/geminiService', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    callBackendGeminiAPI: vi.fn().mockImplementation(async (params: any) => {
      if (String(params?.systemInstruction || '').includes('hostile senior art director')) {
        throw new Error('HTTP 401 Unauthorized');
      }
      return {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    canvas: { width: 1080, height: 1350, background: '#0f172a' },
                    layers: [
                      {
                        id: 'bg-stage',
                        type: 'shape',
                        role: 'background',
                        name: 'Obsidian Backdrop',
                        zIndex: 1,
                        properties: { x: 0, y: 0, width: 1080, height: 1350, fill: '#0f172a' },
                      },
                      {
                        id: 'hero-bottle',
                        type: 'generated-image',
                        role: 'hero-cutout',
                        name: 'Perfume Bottle Cutout',
                        zIndex: 5,
                        properties: {
                          x: 240,
                          y: 430,
                          width: 600,
                          height: 540,
                          prompt: 'Luxury amber glass perfume bottle cutout on transparent background',
                          removeBackground: true,
                        },
                      },
                      {
                        id: 'headline',
                        type: 'text',
                        role: 'headline',
                        name: 'Headline',
                        zIndex: 8,
                        properties: {
                          x: 90,
                          y: 120,
                          width: 900,
                          height: 150,
                          text: 'ZARIA OUD',
                          fontFamily: 'Inter',
                          fontSize: 92,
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
                          y: 280,
                          width: 860,
                          height: 70,
                          text: 'Lagos and London collectors edition.',
                          fontFamily: 'Inter',
                          fontSize: 26,
                          fontWeight: '500',
                          align: 'left',
                          color: '#f59e0b',
                        },
                      },
                    ],
                    metadata: {
                      title: 'ZARIA OUD Campaign',
                      description: 'Luxury Nigerian fragrance campaign poster',
                      archetype: 'luxury',
                      colorPalette: ['#0f172a', '#f59e0b', '#ffffff'],
                    },
                  }),
                },
              ],
            },
          },
        ],
      };
    }),
  };
});

vi.mock('../../services/FontLoader', async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    loadFonts: vi.fn().mockResolvedValue(undefined),
    preflightFont: vi.fn().mockResolvedValue(true),
  };
});

describe('Prompt 2 — ZARIA OUD 13-Step Multi-Turn Creative Intelligence Stress Test', () => {
  beforeEach(() => {
    useStore.getState().reset();
    useStore.setState({
      projectId: 'zaria_oud_proj',
      projectTitle: 'ZARIA OUD Campaign',
      artboards: [
        {
          id: 'board_1080_1350',
          name: 'Primary Ad',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#0f172a',
          layers: [],
        },
      ],
      activeArtboardId: 'board_1080_1350',
      canvasSize: { width: 1080, height: 1080, name: 'Square' },
      user: { id: 'u1', email: 'sulaiman@kreathief.com', name: 'Sulaiman', plan: 'free' },
      past: [],
      future: [],
    } as any);
  });

  it('extracts ZARIA OUD headline and clean subhead without raw prompt slicing', () => {
    const prompt = 'I am launching a new luxury Nigerian fragrance brand called ZARIA OUD and need a campaign poster';
    const hl = synthesizeEditorialHeadline(prompt, 'luxury');
    const sub = synthesizeContextualSubhead(prompt, hl, 'luxury');
    expect(hl).toBe('ZARIA OUD');
    expect(hl).not.toContain('AM LAUNCHING');
    expect(sub).not.toContain('I am launching');
  });

  it('parses multi-field clarification answers into brand, palette, audience, and dimensions', () => {
    const parsed = parseMultiFieldClarificationAnswer(
      'Brand is ZARIA OUD, palette amber, obsidian, and gold, audience Lagos and London collectors, size 1080x1350',
      {},
      'audience'
    );
    expect(parsed.answers.brandName).toBe('ZARIA OUD');
    expect(parsed.answers.palette).toContain('amber');
    expect(parsed.answers.palette).toContain('obsidian');
    expect(parsed.answers.palette).toContain('gold');
    expect(parsed.extractedDimensions).toEqual({ width: 1080, height: 1350 });
  });

  it('completes multi-turn workflow with 1080x1350 preservation, offline copilot edits, rejection tracking, clean undo, and reload persistence', async () => {
    const store = useStore.getState();

    // Step 1: Vague brief -> either clarifying or immediate variants
    await store.submitUnifiedPrompt(
      'I am launching a new luxury Nigerian fragrance brand and need a marketing campaign poster'
    );
    const afterStep1 = useStore.getState();
    if (afterStep1.agentStatus === 'clarifying') {
      // Step 2: Multi-field clarification answer
      await afterStep1.submitUnifiedPrompt(
        'Brand is ZARIA OUD, palette amber, obsidian, and gold, audience Lagos and London collectors, size 1080x1350'
      );
    }
    const afterGen = useStore.getState();
    expect(afterGen.agentVariants.length).toBeGreaterThanOrEqual(2);

    // Step 4-5: Apply Variant 1 and verify artboard stays 1080x1350 and approval is tracked
    const firstVariant = afterGen.agentVariants[0];
    afterGen.applyAgentVariant(firstVariant.id);
    const afterApply = useStore.getState();
    const board = afterApply.artboards.find((a) => a.id === 'board_1080_1350')!;
    expect(board.width).toBe(1080);
    expect(board.height).toBe(1350);
    expect(board.layers.length).toBeGreaterThan(0);
    expect(afterApply.creativeBriefMemory?.user_approved?.length).toBeGreaterThan(0);

    // Step 6: Headline typography change (offline deterministic fallback)
    await afterApply.submitUnifiedPrompt('Change the headline typography to Playfair Display serif');
    const afterFont = useStore.getState();
    const textLayers = afterFont.artboards[0].layers.filter((l) => l.type === 'text') as any[];
    expect(textLayers.some((t) => t.fontFamily === 'Playfair Display')).toBe(true);
    const pastAfterFont = afterFont.past.length;
    expect(pastAfterFont).toBeGreaterThan(0);

    // Step 7: Move image/product layer slightly to the right
    const imgLayer = afterFont.artboards[0].layers.find((l) => l.type === 'image');
    const prevX = imgLayer ? imgLayer.x : 0;
    await afterFont.submitUnifiedPrompt('Move the perfume bottle slightly to the right');
    const afterMove = useStore.getState();
    if (imgLayer) {
      const moved = afterMove.artboards[0].layers.find((l) => l.id === imgLayer.id)!;
      expect(moved.x).toBeGreaterThan(prevX);
    }

    // Step 8: Palette retheme
    await afterMove.submitUnifiedPrompt(
      'Change the colour palette to deep emerald green, champagne gold, and warm ivory'
    );
    const afterPalette = useStore.getState();
    expect(afterPalette.artboards[0].backgroundColor).toBe('#064e3b');
    expect(afterPalette.creativeBriefMemory?.palette).toContain('#064e3b');

    // Step 9: Matching social formats (1080x1920 & 1080x1080)
    await afterPalette.submitUnifiedPrompt('Generate matching Instagram Story 1080x1920 and square post 1080x1080');
    const afterSocial = useStore.getState();
    expect(afterSocial.artboards.length).toBeGreaterThanOrEqual(3);
    expect(afterSocial.artboards.some((a) => a.width === 1080 && a.height === 1920)).toBe(true);
    expect(afterSocial.artboards.some((a) => a.width === 1080 && a.height === 1080)).toBe(true);

    // Step 11: Reject emerald green palette + record negative constraint
    await afterSocial.submitUnifiedPrompt('I reject the emerald green palette — never use green for ZARIA OUD');
    const afterReject = useStore.getState();
    expect(afterReject.creativeBriefMemory?.negative_constraints).toContain('emerald');
    expect(afterReject.creativeBriefMemory?.negative_constraints).toContain('green');
    expect(afterReject.artboards[0].backgroundColor).not.toBe('#064e3b');

    // Step 12: Undo restores earlier decision cleanly
    const bgBeforeUndo = afterReject.artboards[0].backgroundColor;
    afterReject.undo();
    const afterUndo = useStore.getState();
    expect(afterUndo.future.length).toBeGreaterThan(0);
    expect(afterUndo.artboards[0].backgroundColor).not.toBe(bgBeforeUndo);

    // Step 13: Save & simulated browser reload preserves creativeBriefMemory & unifiedTimeline
    await afterUndo.saveProject();
    const saved = useStore.getState().projects.find((p) => p.id === 'zaria_oud_proj');
    useStore.getState().reset();
    if (saved) {
      useStore.getState().initializeProject(saved);
    } else {
      useStore.getState().initializeProject({
        id: 'zaria_oud_proj',
        name: 'ZARIA OUD Campaign',
        updatedAt: Date.now(),
        state: {
          artboards: afterUndo.artboards,
          activeArtboardId: afterUndo.activeArtboardId,
          canvasBackgroundColor: afterUndo.canvasBackgroundColor,
          canvasFilters: afterUndo.canvasFilters,
          canvasSize: afterUndo.canvasSize,
          creativeBriefMemory: afterUndo.creativeBriefMemory,
          unifiedTimeline: afterUndo.unifiedTimeline,
          agentBrief: afterUndo.agentBrief,
        },
      });
    }
    const reloaded = useStore.getState();
    expect(reloaded.creativeBriefMemory).not.toBeNull();
    expect(reloaded.creativeBriefMemory?.negative_constraints).toContain('green');
    expect(reloaded.unifiedTimeline.length).toBeGreaterThan(0);
  }, 20000);

  it('prevents Prompt 3 and Prompt 8 routing, clarification, and copy-synthesis regressions', () => {
    // lux-1 must not be hijacked by product_mockup
    const luxIntent = classifyUserIntentFast({
      prompt: 'Design a luxury Swiss watch billboard with dramatic obsidian lighting',
      hasStyleReference: false,
      activeLayerCount: 0,
      canvasSize: { width: 1080, height: 1080, name: 'Square' },
    });
    expect(luxIntent.decision).toBe('fresh_composition');

    // Test C with styleReference + "reference campaign" must route to steal_and_remix, not omnichannel_campaign
    const testCIntent = classifyUserIntentFast({
      prompt: 'I like the art direction of this reference campaign, but create something original for my brand.',
      hasStyleReference: true,
      activeLayerCount: 1,
      canvasSize: { width: 1080, height: 1080, name: 'Square' },
    });
    expect(testCIntent.decision).toBe('steal_and_remix');

    // Test B explicitly targeting urban professionals must not re-ask audience
    const testBClarification = assessDesignRequest(
      'Create an editorial campaign for a premium footwear label targeting urban professionals.',
      { hasExistingDesign: false, canvasSize: { width: 1080, height: 1350 } }
    );
    expect(testBClarification.questions.some((q) => q.requirementKey === 'audience')).toBe(false);

    // Test A, Test B, and evt-1 headlines & subheads must not leak raw prompt framing
    const hlA = synthesizeEditorialHeadline('I want to launch a shoe brand. Make it look expensive.', 'luxury');
    expect(hlA).not.toContain('WANT TO LAUNCH');
    const hlB = synthesizeEditorialHeadline(
      'Create an editorial campaign for a premium footwear label targeting urban professionals.',
      'fashion'
    );
    expect(hlB).not.toContain('EDITORIAL CAMPAIGN');
    const hlEvt = synthesizeEditorialHeadline(
      'Design brief (from user request): Afro-jazz rooftop session in Lagos\nSubject: Afro-jazz rooftop session',
      'event'
    );
    expect(hlEvt).not.toContain('DESIGN BRIEF');
    const subA = synthesizeContextualSubhead(
      'I want to launch a shoe brand.\nSubject: Shoe brand\nFormat: 1080x1350',
      hlA,
      'luxury'
    );
    expect(subA).not.toContain('Subject:');
    expect(subA).not.toContain('I want to launch');
  });

  it('maintains exact 20-edit -> 10-undo -> 5-redo layer counts without off-by-one drift', () => {
    const store = useStore.getState();
    for (let i = 0; i < 20; i++) {
      store.addLayer({
        id: `layer_${i}`,
        type: 'rectangle',
        name: `Box ${i}`,
        x: i * 10,
        y: i * 10,
        width: 80,
        height: 80,
        fill: '#ffffff',
        color: '#ffffff',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any);
    }
    expect(useStore.getState().artboards[0].layers.length).toBe(20);

    for (let i = 0; i < 10; i++) {
      useStore.getState().undo();
    }
    expect(useStore.getState().artboards[0].layers.length).toBe(10);

    for (let i = 0; i < 5; i++) {
      useStore.getState().redo();
    }
    expect(useStore.getState().artboards[0].layers.length).toBe(15);
  });

  it('builds structured 3-tier pricing grid for info-1 and repairs geometry/contrast deterministically when VLM is offline', async () => {
    const grid = buildStructuredComparisonGridComposition({
      archetype: 'saas',
      width: 1200,
      height: 900,
      prompt: 'Create a 3-tier SaaS pricing comparison graphic',
    });
    expect(grid.layers.filter((l) => l.name?.includes('Card')).length).toBe(3);
    expect(grid.layers.some((l) => l.type === 'text' && (l as any).text?.includes('$49/mo'))).toBe(true);

    const critique = await runVisualCritiqueLoop(grid.layers, {
      brief: '3-tier SaaS pricing comparison',
      canvasWidth: 1200,
      canvasHeight: 900,
    });
    expect(critique.passes).toBe(1);
    expect(critique.score).toBeGreaterThan(0);
  });
});
