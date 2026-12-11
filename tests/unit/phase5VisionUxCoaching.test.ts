import { describe, it, expect, beforeEach } from 'vitest';
import type { Artboard, ImageLayer, Layer, ShapeLayer, TextLayer } from '../../types';
import {
  applyCritiqueFixAll,
  applyRubricTargetedRefinement,
  buildCreativeRationale,
  buildProactiveNextStepChips,
  buildProgressiveCanvasSkeleton,
  createAtomicTurnCheckpoint,
  estimateHeavyWorkflowCreditCost,
  evaluateMidFlightSteering,
  formatCreativeDirectorNarration,
  isDesignCritiqueCoachingRequest,
  runSeniorArtDirectorCritique,
  scoreDesignAestheticRubric,
} from '../../services/visionUxCoachingEngine';
import { runVisualCritiqueLoop } from '../../services/visualCriticService';
import { useStore } from '../../store/useStore';

function makeText(overrides: Partial<TextLayer> & { id: string; text: string }): TextLayer {
  return {
    type: 'text',
    name: overrides.name || overrides.id,
    x: 80,
    y: 120,
    width: 480,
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
    x: 0,
    y: 0,
    width: 300,
    height: 80,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    color: '#0E1015',
    cornerRadius: 0,
    ...overrides,
  };
}

function makeImage(overrides: Partial<ImageLayer> & { id: string }): ImageLayer {
  return {
    type: 'image',
    name: overrides.name || overrides.id,
    src: 'data:image/png;base64,hero',
    x: 620,
    y: 200,
    width: 380,
    height: 540,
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

describe('Phase 5: Vision Self-Critique, Learning & Agent UX', () => {
  beforeEach(() => {
    const manualBoard: Artboard = {
      id: 'ab_manual_1',
      name: 'Manual Draft',
      x: 0,
      y: 0,
      width: 1080,
      height: 1080,
      backgroundColor: '#0E1015',
      layers: [
        makeShape({
          id: 'bg',
          name: 'Background',
          width: 1080,
          height: 1080,
          color: '#0E1015',
          aiProvenance: { source: 'user', role: 'background' },
        }),
        // Intentionally weak hierarchy (28px vs 24px) & poor dark-on-dark contrast (#1a1d24 on #0E1015)
        makeText({
          id: 'head_weak',
          name: 'Headline',
          text: 'SUMMER LAUNCH',
          x: 80,
          y: 120,
          fontSize: 28,
          color: '#1a1d24',
        }),
        makeText({
          id: 'body_weak',
          name: 'Body Copy',
          text: 'Limited artisanal collection available now.',
          x: 135,
          y: 220,
          fontSize: 24,
          color: '#cbd5e1',
        }),
        makeImage({
          id: 'hero_bottle',
          name: 'Perfume Bottle',
          x: 640,
          y: 180,
          width: 360,
          height: 520,
        }),
      ],
    };

    useStore.setState({
      artboards: [manualBoard],
      activeArtboardId: 'ab_manual_1',
      conversationHistory: [],
      agentStatus: 'idle',
      isAssistantLoading: false,
    } as any);
  });

  it('1 & 2. Closed-Loop Pre-Reveal Critique & 5-Dimension Aesthetic Rubric detects < 7/10 dimensions and auto-refines', async () => {
    const board = useStore.getState().artboards[0];
    const evalBefore = scoreDesignAestheticRubric(board.layers, { width: 1080, height: 1080 }, '#0E1015');

    expect(evalBefore.dimensions.hierarchy).toBeLessThan(7);
    expect(evalBefore.needsTargetedRefinement).toBe(true);
    expect(evalBefore.belowThresholdDimensions).toContain('hierarchy');
    expect(evalBefore.targetedPatches.length).toBeGreaterThan(0);

    const refined = applyRubricTargetedRefinement(board.layers, evalBefore);
    expect(refined.appliedCount).toBeGreaterThan(0);

    const evalAfter = scoreDesignAestheticRubric(refined.layers, { width: 1080, height: 1080 }, '#0E1015');
    expect(evalAfter.overallScore).toBeGreaterThan(evalBefore.overallScore);
    expect(evalAfter.dimensions.hierarchy).toBeGreaterThan(evalBefore.dimensions.hierarchy);

    // Closed-loop visual critic returns rubric & executes automatic pre-reveal refinement even when headless
    const critique = await runVisualCritiqueLoop(board.layers, {
      brief: 'Luxury perfume poster',
      canvasWidth: 1080,
      canvasHeight: 1080,
      background: '#0E1015',
      passes: 1,
    });
    expect(critique.rubric).toBeDefined();
    expect(critique.triggeredRubricRefinement).toBe(true);
  });

  it('3. Real-Time Thinking & Art Direction Narration produces concise Creative Director updates', () => {
    const layoutLine = formatCreativeDirectorNarration('layout_architecture', {
      directionName: 'high-contrast Swiss grid',
    });
    const assetLine = formatCreativeDirectorNarration('asset_generation', {
      subject: 'moody studio oud bottle',
    });
    const critiqueLine = formatCreativeDirectorNarration('vision_critique');
    const refineLine = formatCreativeDirectorNarration('rubric_refinement', {
      weakDimension: 'contrast',
      score: 5.8,
    });

    expect(layoutLine).toContain('high-contrast Swiss grid');
    expect(assetLine).toContain('moody studio oud bottle');
    expect(critiqueLine).toContain('contrast');
    expect(refineLine).toContain('contrast (5.8/10)');
  });

  it('4. Progressive Canvas Assembly stages ground, live typography hierarchy, and shimmer placeholder immediately', () => {
    const skeleton = buildProgressiveCanvasSkeleton('Weekend sneaker drop in Lagos 40% off', {
      width: 1080,
      height: 1080,
    });
    expect(skeleton.hasShimmerPlaceholder).toBe(true);
    expect(skeleton.layers.some((l) => l.aiProvenance?.role === 'background')).toBe(true);
    expect(skeleton.layers.some((l) => l.aiProvenance?.role === 'shimmer-placeholder')).toBe(true);
    expect(skeleton.layers.some((l) => l.type === 'text' && l.name === 'Display Headline')).toBe(true);
    expect(skeleton.layers.some((l) => l.name === 'Primary CTA Background')).toBe(true);
  });

  it('5. Turn-Scoped Checkpoints preserve immutable before/after snapshots for Hold-to-Compare and 1-click Revert', () => {
    const board = useStore.getState().artboards[0];
    const beforeLayers = board.layers;
    const afterLayers = beforeLayers.map((l) => (l.id === 'head_weak' ? { ...l, color: '#FFFFFF' } : l));

    const checkpoint = createAtomicTurnCheckpoint({
      artboardId: board.id,
      beforeLayers,
      beforeBackground: '#0E1015',
      afterLayers,
      afterBackground: '#0E1015',
    });

    // Mutating original arrays must NOT mutate the checkpoint snapshots
    (beforeLayers[1] as TextLayer).color = '#ff0000';
    expect((checkpoint.beforeLayers[1] as TextLayer).color).toBe('#1a1d24');
    expect((checkpoint.afterLayers[1] as TextLayer).color).toBe('#FFFFFF');
  });

  it('6. Explain Why (Creative Rationale) generates a grounded 2-sentence rationale referencing layout and palette', () => {
    const board = useStore.getState().artboards[0];
    const rationale = buildCreativeRationale({
      layers: board.layers,
      canvasSize: { width: 1080, height: 1080 },
      paletteRoles: {
        ground60: '#0E1015',
        surface30: '#1B1F29',
        accent10: '#D4AF37',
        gradedFromHeroPhoto: true,
      },
      rubricScore: 91,
    });

    expect(rationale).toContain('right third');
    expect(rationale).toContain('Fraunces');
    expect(rationale).toContain('#D4AF37');
    expect(rationale).toContain('60-30-10');
    expect(rationale).toContain('91/100');
  });

  it('7. Proactive Next-Step Studio Actions tailor 3 context-aware 1-click chips to canvas contents', () => {
    const board = useStore.getState().artboards[0];
    const chips = buildProactiveNextStepChips(board, 1);

    expect(chips).toHaveLength(3);
    expect(chips.map((c) => c.label)).toEqual([
      'Harmonize Palette from Hero',
      'Animate into 5s Reel',
      'Resize for IG Story (9:16)',
    ]);

    // When hero palette harmonization already ran, rotates cleanly to 3D Mockup without duplicating
    const afterHarmonize = buildProactiveNextStepChips(board, 1, ['harmonize_palette_from_hero']);
    expect(afterHarmonize.map((c) => c.label)).toEqual([
      'Animate into 5s Reel',
      'Resize for IG Story (9:16)',
      'Stage on 3D Product Mockup',
    ]);
  });

  it('8. Explicit Credit & Cost Transparency pauses heavy video/batch workflows with confirm + faster/cheaper options', async () => {
    const videoCost = estimateHeavyWorkflowCreditCost('Render a 5s AI video reel for this sneaker launch');
    expect(videoCost.requiresConfirmation).toBe(true);
    expect(videoCost.estimatedCredits).toBe(8);
    expect(videoCost.confirmChip.label).toContain('8 credits');
    expect(videoCost.fasterCheaperChip.label).toContain('1 credit');

    // Confirmed prompt bypasses the gate
    const confirmed = estimateHeavyWorkflowCreditCost(videoCost.confirmChip.prompt);
    expect(confirmed.requiresConfirmation).toBe(false);

    // Live unified prompt submits transparent credit confirmation card
    await (useStore.getState() as any).submitUnifiedPrompt('Render a 5s AI video reel for this launch');
    const history = useStore.getState().conversationHistory;
    const reply = history[history.length - 1];
    expect(reply.role).toBe('assistant');
    expect(reply.content).toContain('8 credits');
    expect(reply.quickReplies?.length).toBe(2);
  });

  it('9. Interruptible Mid-Flight Steering cleans correction prefixes and preserves partial layers cleanly', () => {
    const board = useStore.getState().artboards[0];
    const steer = evaluateMidFlightSteering({
      isCurrentlyBusy: true,
      newPrompt: 'actually make it dark mode with gold accents',
      activeLayers: board.layers,
    });

    expect(steer.isMidFlightSteer).toBe(true);
    expect(steer.correctedPrompt).toBe('make it dark mode with gold accents');
    expect(steer.preservedLayerCount).toBe(4);
    expect(steer.narration).toContain('preserved 4 canvas layer(s)');
  });

  it('10. Design Critique & Coaching Mode pinpoints top 3 weaknesses with coordinates and executes 1-click Fix All 3', async () => {
    expect(isDesignCritiqueCoachingRequest('How do I make this better?')).toBe(true);
    expect(isDesignCritiqueCoachingRequest('Critique my design')).toBe(true);

    const board = useStore.getState().artboards[0];
    const report = runSeniorArtDirectorCritique(board);

    expect(report.weaknesses).toHaveLength(3);
    expect(report.weaknesses[0].coordinates).toMatchObject({ x: expect.any(Number), y: expect.any(Number) });
    expect(report.fixAllChip.label).toBe('Fix All 3');
    expect(report.coachingMessage).toContain('Senior Art Director Critique');

    // Pure fix-all check
    const fixed = applyCritiqueFixAll(board.layers, report.weaknesses);
    expect(fixed.fixedIds.length).toBeGreaterThanOrEqual(2);

    // Live store round-trip: ask "how do I make this better?" -> click "Fix All 3" -> atomic turnCheckpoint created
    await (useStore.getState() as any).submitUnifiedPrompt('how do I make this better?');
    const critiqueReply = useStore.getState().conversationHistory.slice(-1)[0];
    expect(critiqueReply.content).toContain('Senior Art Director Critique');
    expect(critiqueReply.quickReplies?.[0]?.label).toBe('Fix All 3');

    await (useStore.getState() as any).submitUnifiedPrompt(critiqueReply.quickReplies![0].prompt);
    const fixReply = useStore.getState().conversationHistory.slice(-1)[0];
    expect(fixReply.didMutate).toBe(true);
    expect(fixReply.turnCheckpoint).toBeDefined();
    const updatedHead = useStore.getState().artboards[0].layers.find((l) => l.id === 'head_weak') as TextLayer;
    expect(updatedHead.fontSize).toBeGreaterThan(28);
  });
});
