/**
 * Phase 5: Vision Self-Critique, Learning & Agent UX Engine
 *
 * Pure, deterministic studio engine covering 10 Phase 5 capabilities:
 *  1. Closed-Loop Render -> Look -> Fix Before Reveal (paired with visualCriticService.ts)
 *  2. Automated 5-Dimension Aesthetic Scoring Rubric (Hierarchy, Contrast, Alignment, Balance, Visual Impact; < 7 triggers targeted pass)
 *  3. Real-Time Thinking & Art Direction Narration (human Creative Director status stream)
 *  4. Progressive Canvas Assembly (instant ground + typography + shimmer placeholder before hi-res assets land)
 *  5. Turn-Scoped Checkpoints & Hold-to-Compare (atomic before/after snapshots for every turn)
 *  6. Explain Why (Creative Rationale — grounded 2-sentence craft explanation)
 *  7. Proactive Next-Step Studio Actions (3 context-aware 1-click chips tailored to live canvas)
 *  8. Explicit Credit & Cost Transparency Before Heavy Actions (confirm exact cost or pick faster/cheaper option)
 *  9. Interruptible Mid-Flight Steering (clean abort + partial-work preservation + steering pivot)
 * 10. Design Critique & Coaching Mode (top 3 visual weaknesses with coordinates + 1-click "Fix All 3")
 */

import { v4 as uuidv4 } from '../utils/uuid';
import type { Artboard, ChatQuickReply, Layer, ShapeLayer, TextLayer, TurnCheckpoint } from '../types';
import { lintArtboardDesign } from './canvasDesignLinter';
import { measureBreathingRoomRatio, type PaletteRoles603010 } from './artDirectionEngine';
import { distillPromptToAgencyCopy } from './copyBrandIntelligenceEngine';
import { selectContrastTypographyPairing } from './typographyPairingEngine';

// ─── #2 Automated 5-Dimension Aesthetic Scoring Rubric ────────────────────────

export interface FiveDimensionRubric {
  hierarchy: number; // 0..10
  contrast: number; // 0..10
  alignment: number; // 0..10
  balance: number; // 0..10
  visualImpact: number; // 0..10
}

export interface RubricTargetedPatch {
  layerId: string;
  dimension: keyof FiveDimensionRubric;
  reason: string;
  updates: Partial<Layer> & Record<string, any>;
}

export interface AestheticRubricEvaluation {
  dimensions: FiveDimensionRubric;
  overallScore: number; // 0..100
  weakestDimension: keyof FiveDimensionRubric;
  belowThresholdDimensions: Array<keyof FiveDimensionRubric>;
  needsTargetedRefinement: boolean;
  targetedPatches: RubricTargetedPatch[];
  summary: string;
}

export function scoreDesignAestheticRubric(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  backgroundColor: string = '#0E1015'
): AestheticRubricEvaluation {
  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1080;
  const lint = lintArtboardDesign({
    id: 'rubric_eval',
    name: 'Rubric',
    x: 0,
    y: 0,
    width: cw,
    height: ch,
    backgroundColor,
    layers,
  });

  const textLayers = layers
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));
  const imageLayers = layers.filter((l) => l.type === 'image' && l.visible !== false);

  const targetedPatches: RubricTargetedPatch[] = [];

  // 1. Hierarchy (0..10): clear scale ratio between display headline and supporting copy
  let hierarchy = 8.5;
  if (textLayers.length === 0) {
    hierarchy = 5.0;
  } else if (textLayers.length >= 2) {
    const largest = textLayers[0];
    const smallest = textLayers[textLayers.length - 1];
    const ratio = (largest.fontSize || 32) / Math.max(10, smallest.fontSize || 16);
    if (ratio < 1.6) {
      hierarchy = 5.4;
      targetedPatches.push({
        layerId: largest.id,
        dimension: 'hierarchy',
        reason: `Headline-to-body ratio is flat (${ratio.toFixed(1)}x); amplify display scale for clear 1st-read dominance.`,
        updates: {
          fontSize: Math.min(132, Math.max(64, Math.round((largest.fontSize || 36) * 1.65))),
          fontWeight: '800',
          letterSpacing: -2,
        },
      });
    } else if (ratio < 2.2) {
      hierarchy = 6.6;
      targetedPatches.push({
        layerId: largest.id,
        dimension: 'hierarchy',
        reason: `Headline contrast (${ratio.toFixed(1)}x) is modest; boost display prominence.`,
        updates: {
          fontSize: Math.min(128, Math.round((largest.fontSize || 48) * 1.25)),
          fontWeight: '800',
        },
      });
    } else if (ratio >= 3.2) {
      hierarchy = 9.2;
    }
  }

  // 2. Contrast (0..10): derived from WCAG contrast lint issues
  const contrastIssues = lint.issues.filter((i) => i.category === 'contrast');
  const contrast = Math.max(3.5, Math.min(9.8, 9.5 - contrastIssues.length * 2.4));
  for (const ci of contrastIssues.slice(0, 2)) {
    if (ci.autoFix?.patch) {
      targetedPatches.push({
        layerId: ci.layerId,
        dimension: 'contrast',
        reason: ci.message,
        updates: ci.autoFix.patch,
      });
    }
  }

  // 3. Alignment (0..10): off-canvas clipping + margin/geometry discipline
  const alignIssues = lint.issues.filter((i) => i.category === 'alignment' || i.category === 'geometry');
  const alignment = Math.max(4.0, Math.min(9.6, 9.2 - alignIssues.length * 1.8));
  for (const ai of alignIssues.slice(0, 2)) {
    if (ai.autoFix?.patch) {
      targetedPatches.push({
        layerId: ai.layerId,
        dimension: 'alignment',
        reason: ai.message,
        updates: ai.autoFix.patch,
      });
    }
  }

  // 4. Balance (0..10): negative space breathing room (ideal 28%..55%)
  const breathingRoom = measureBreathingRoomRatio(layers, { width: cw, height: ch });
  let balance = 8.6;
  if (breathingRoom < 0.2) {
    balance = 5.2;
    const largestShape = layers
      .filter((l) => (l.type === 'rectangle' || l.type === 'circle') && (l.width || 0) < cw * 0.88)
      .sort((a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0))[0];
    if (largestShape) {
      const nw = Math.round((largestShape.width || 400) * 0.82);
      const nh = Math.round((largestShape.height || 300) * 0.82);
      targetedPatches.push({
        layerId: largestShape.id,
        dimension: 'balance',
        reason: `Canvas is overcrowded (${Math.round(breathingRoom * 100)}% breathing room); tighten secondary card to restore editorial negative space.`,
        updates: {
          x: Math.round((largestShape.x || 0) + ((largestShape.width || 0) - nw) / 2),
          y: Math.round((largestShape.y || 0) + ((largestShape.height || 0) - nh) / 2),
          width: nw,
          height: nh,
        },
      });
    }
  } else if (breathingRoom < 0.28) {
    balance = 6.7;
  } else if (breathingRoom > 0.82 && layers.length <= 2) {
    balance = 6.4;
  } else if (breathingRoom >= 0.3 && breathingRoom <= 0.6) {
    balance = 9.2;
  }

  // 5. Visual Impact (0..10): focal visual presence + typographic & CTA polish
  let visualImpact = 7.6;
  if (imageLayers.length > 0) {
    visualImpact += 1.0;
  }
  if (textLayers.length >= 2 && textLayers[0].fontFamily !== textLayers[textLayers.length - 1].fontFamily) {
    visualImpact += 0.6;
  }
  const hasCta = layers.some((l) => l.aiProvenance?.role === 'cta' || /cta|button/i.test(l.name || ''));
  if (hasCta) {
    visualImpact += 0.4;
  }
  if (layers.length <= 1) {
    visualImpact = 4.8;
  }
  visualImpact = Math.max(4.0, Math.min(9.8, Math.round(visualImpact * 10) / 10));

  const dimensions: FiveDimensionRubric = {
    hierarchy: Math.round(hierarchy * 10) / 10,
    contrast: Math.round(contrast * 10) / 10,
    alignment: Math.round(alignment * 10) / 10,
    balance: Math.round(balance * 10) / 10,
    visualImpact,
  };

  const entries = Object.entries(dimensions) as Array<[keyof FiveDimensionRubric, number]>;
  const sortedAsc = entries.slice().sort((a, b) => a[1] - b[1]);
  const weakestDimension = sortedAsc[0][0];
  const belowThresholdDimensions = entries.filter(([, score]) => score < 7).map(([k]) => k);
  const avg = entries.reduce((sum, [, s]) => sum + s, 0) / entries.length;
  const overallScore = Math.round(avg * 10);

  return {
    dimensions,
    overallScore,
    weakestDimension,
    belowThresholdDimensions,
    needsTargetedRefinement: belowThresholdDimensions.length > 0,
    targetedPatches,
    summary: `Aesthetic rubric ${overallScore}/100 (Hierarchy ${dimensions.hierarchy}/10, Contrast ${dimensions.contrast}/10, Alignment ${dimensions.alignment}/10, Balance ${dimensions.balance}/10, Visual Impact ${dimensions.visualImpact}/10)${
      belowThresholdDimensions.length > 0
        ? ` — refining ${belowThresholdDimensions.join(', ')} (< 7/10)`
        : ' — all 5 dimensions >= 7/10'
    }`,
  };
}

export function applyRubricTargetedRefinement(
  layers: Layer[],
  evaluation: AestheticRubricEvaluation
): { layers: Layer[]; appliedCount: number } {
  if (!evaluation.needsTargetedRefinement || evaluation.targetedPatches.length === 0) {
    return { layers, appliedCount: 0 };
  }
  const byId = new Map<string, Record<string, any>>();
  for (const patch of evaluation.targetedPatches) {
    byId.set(patch.layerId, { ...(byId.get(patch.layerId) || {}), ...patch.updates });
  }
  let appliedCount = 0;
  const next = layers.map((layer) => {
    const patch = byId.get(layer.id);
    if (!patch) {
      return layer;
    }
    appliedCount++;
    return { ...layer, ...patch } as Layer;
  });
  return { layers: next, appliedCount };
}

// ─── #3 Real-Time Thinking & Art Direction Narration ──────────────────────────

export type NarrationStage =
  | 'brief_triage'
  | 'layout_architecture'
  | 'asset_generation'
  | 'color_grading'
  | 'vision_critique'
  | 'rubric_refinement'
  | 'delivery';

export function formatCreativeDirectorNarration(
  stage: NarrationStage,
  context: {
    directionName?: string;
    subject?: string;
    weakDimension?: string;
    score?: number;
  } = {}
): string {
  const dir = context.directionName || 'high-contrast editorial grid';
  const subj = context.subject ? `"${context.subject.slice(0, 36)}"` : 'the hero visual';

  switch (stage) {
    case 'brief_triage':
      return 'Reading the brief, audience goal, and format proportions before laying down pixels...';
    case 'layout_architecture':
      return `Choosing a ${dir} layout with optical typography contrast and negative-space breathing room...`;
    case 'asset_generation':
      return `Generating studio hero artwork for ${subj} and staging live typography placeholders...`;
    case 'color_grading':
      return 'Sampling dominant and accent pigments from the hero visual to harmonize the 60-30-10 palette...';
    case 'vision_critique':
      return 'Inspecting rendered pixels for headline contrast, focal clearance, and alignment balance...';
    case 'rubric_refinement':
      return `Tightening ${context.weakDimension || 'visual balance'}${
        context.score !== undefined ? ` (${context.score}/10)` : ''
      } with a surgical pre-reveal refinement pass...`;
    case 'delivery':
      return 'Finalizing studio polish, grouping draggable lockups, and staging your artboards...';
  }
}

// ─── #4 Progressive Canvas Assembly (Zero Blank Waiting) ──────────────────────

export function buildProgressiveCanvasSkeleton(
  prompt: string,
  canvasSize: { width: number; height: number } = { width: 1080, height: 1080 },
  backgroundColor: string = '#0E1015'
): { backgroundColor: string; layers: Layer[]; hasShimmerPlaceholder: true } {
  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1080;
  const distilled = distillPromptToAgencyCopy(prompt);
  const pairing = selectContrastTypographyPairing(prompt);
  const padX = Math.round(cw * 0.07);
  const padY = Math.round(ch * 0.08);
  const isLight = /^#[def]/i.test(backgroundColor);
  const ink = isLight ? '#0D0E12' : '#F6F5F0';
  const shimmerFill = isLight ? '#E6E2D8' : '#181B23';
  const accent = isLight ? '#1E3A5F' : '#E07A5F';
  const ctaGroupId = 'group_primary_cta';

  const layers: Layer[] = [
    {
      id: `prog_bg_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'Background Stage',
      x: 0,
      y: 0,
      width: cw,
      height: ch,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: backgroundColor,
      cornerRadius: 0,
      aiProvenance: { source: 'procedural', role: 'background' },
    } as ShapeLayer,
    {
      id: `prog_shimmer_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'Hero Asset Shimmer Placeholder',
      x: Math.round(cw * 0.48),
      y: Math.round(ch * 0.16),
      width: Math.round(cw * 0.45),
      height: Math.round(ch * 0.68),
      rotation: 0,
      opacity: 0.72,
      visible: true,
      locked: false,
      color: shimmerFill,
      cornerRadius: 18,
      stroke: { color: ink, width: 1, opacity: 0.14 },
      aiProvenance: { source: 'procedural', role: 'shimmer-placeholder' },
    } as ShapeLayer,
    {
      id: `prog_eyebrow_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Eyebrow Label',
      text: distilled.eyebrow,
      x: padX,
      y: padY + 40,
      width: Math.round(cw * 0.42),
      height: 24,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontSize: 15,
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: accent,
      fontFamily: pairing.accent || 'JetBrains Mono',
      textAlign: 'left',
      letterSpacing: 3,
      lineHeight: 1.2,
      textTransform: 'uppercase',
    } as TextLayer,
    {
      id: `prog_headline_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Display Headline',
      text: distilled.headline,
      x: padX,
      y: padY + 86,
      width: Math.round(cw * 0.44),
      height: Math.round(ch * 0.28),
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontSize: Math.round(Math.min(cw, ch) * 0.082),
      fontWeight: '800',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: ink,
      fontFamily: pairing.heading,
      textAlign: 'left',
      letterSpacing: -2.5,
      lineHeight: 0.96,
      textTransform: 'none',
    } as TextLayer,
    {
      id: `prog_subhead_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Subheadline',
      text: distilled.subhead,
      x: padX,
      y: Math.round(ch * 0.52),
      width: Math.round(cw * 0.4),
      height: 60,
      rotation: 0,
      opacity: 0.84,
      visible: true,
      locked: false,
      fontSize: 22,
      fontWeight: '400',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: ink,
      fontFamily: pairing.body,
      textAlign: 'left',
      letterSpacing: 0,
      lineHeight: 1.35,
      textTransform: 'none',
    } as TextLayer,
    {
      id: `prog_cta_bg_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'Primary CTA Background',
      x: padX,
      y: Math.round(ch * 0.72),
      width: 280,
      height: 56,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: accent,
      cornerRadius: 28,
      groupId: ctaGroupId,
      aiProvenance: { source: 'procedural', role: 'cta' },
    } as ShapeLayer,
    {
      id: `prog_cta_lbl_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Primary CTA Label',
      text: distilled.cta,
      x: padX,
      y: Math.round(ch * 0.72) + 17,
      width: 280,
      height: 24,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontSize: 15,
      fontWeight: '700',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: '#0D0E12',
      fontFamily: pairing.accent || 'JetBrains Mono',
      textAlign: 'center',
      letterSpacing: 2.2,
      lineHeight: 1.2,
      textTransform: 'uppercase',
      groupId: ctaGroupId,
      aiProvenance: { source: 'procedural', role: 'cta' },
    } as TextLayer,
  ];

  return {
    backgroundColor,
    layers,
    hasShimmerPlaceholder: true,
  };
}

// ─── #5 Turn-Scoped Checkpoint Builder ────────────────────────────────────────

export interface AtomicTurnCheckpoint extends TurnCheckpoint {
  artboardId: string;
  beforeLayers: Layer[];
  beforeBackground: string;
  afterLayers: Layer[];
  afterBackground: string;
  timestamp: number;
}

export function createAtomicTurnCheckpoint(params: {
  artboardId: string;
  beforeLayers: Layer[];
  beforeBackground: string;
  afterLayers: Layer[];
  afterBackground: string;
  beforeArtboards?: Artboard[];
  selectedLayerIds?: string[];
}): AtomicTurnCheckpoint {
  const clonedBeforeLayers = structuredClone(params.beforeLayers);
  const clonedAfterLayers = structuredClone(params.afterLayers);
  const artboards: Artboard[] = params.beforeArtboards
    ? structuredClone(params.beforeArtboards)
    : [
        {
          id: params.artboardId,
          name: 'Checkpoint',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: params.beforeBackground,
          layers: clonedBeforeLayers,
        },
      ];
  return {
    artboards,
    activeArtboardId: params.artboardId,
    canvasBackgroundColor: params.beforeBackground,
    selectedLayerIds: params.selectedLayerIds ? [...params.selectedLayerIds] : [],
    artboardId: params.artboardId,
    beforeLayers: clonedBeforeLayers,
    beforeBackground: params.beforeBackground,
    afterLayers: clonedAfterLayers,
    afterBackground: params.afterBackground,
    timestamp: Date.now(),
  };
}

// ─── #6 Explain Why (Creative Rationale — 2 Grounded Sentences) ───────────────

export function buildCreativeRationale(params: {
  layers: Layer[];
  canvasSize: { width: number; height: number };
  paletteRoles?: Partial<PaletteRoles603010>;
  artDirectionMode?: string;
  rubricScore?: number;
}): string {
  const { layers, canvasSize, paletteRoles, artDirectionMode, rubricScore } = params;
  const cw = canvasSize.width || 1080;

  const heroImg = layers.find(
    (l) => l.type === 'image' && l.aiProvenance?.role !== 'background' && (l.width || 0) < cw * 0.9
  );
  const headline = layers
    .filter((l): l is TextLayer => l.type === 'text')
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0))[0];

  const breathingPct = Math.round(measureBreathingRoomRatio(layers, canvasSize) * 100);
  const fontName = headline?.fontFamily || 'display typography';

  let placementClause: string;
  if (heroImg) {
    const heroCenterX = (heroImg.x || 0) + (heroImg.width || 0) / 2;
    const zone = heroCenterX > cw * 0.56 ? 'right third' : heroCenterX < cw * 0.44 ? 'left third' : 'center stage';
    placementClause = `I anchored the hero visual on the ${zone} to preserve ${breathingPct}% clean negative space for the ${fontName} headline.`;
  } else {
    const styleLabel =
      artDirectionMode === 'swiss-grid'
        ? 'Swiss typographic grid'
        : artDirectionMode === 'kinetic-poster'
          ? 'kinetic poster layout'
          : 'editorial composition';
    placementClause = `I structured a ${styleLabel} with ${breathingPct}% open breathing room so the ${fontName} headline commands immediate first-read focus.`;
  }

  const accentHex = paletteRoles?.accent10;
  const colorClause =
    paletteRoles?.gradedFromHeroPhoto && accentHex
      ? `The ${accentHex} CTA accent was sampled directly from the hero imagery under a 60-30-10 color balance${
          rubricScore ? ` (rubric score ${rubricScore}/100).` : '.'
        }`
      : accentHex
        ? `A strict 60-30-10 palette anchors the canvas with ${accentHex} reserved strictly for the primary focal action${
            rubricScore ? ` (rubric score ${rubricScore}/100).` : '.'
          }`
        : `Typography hierarchy, contrast ratios, and draggable CTA lockups were verified before staging${
            rubricScore ? ` (rubric score ${rubricScore}/100).` : '.'
          }`;

  return `${placementClause} ${colorClause}`;
}

// ─── #7 Proactive Next-Step Studio Actions ────────────────────────────────────

export function buildProactiveNextStepChips(
  artboard: Artboard | null,
  totalArtboardCount: number = 1,
  completedToolNames: string[] = []
): ChatQuickReply[] {
  const w = artboard?.width || 1080;
  const h = artboard?.height || 1080;
  const layers = artboard?.layers || [];
  const aspect = w / Math.max(1, h);
  const done = new Set(completedToolNames);

  const imageLayers = layers.filter((l) => l.type === 'image');
  const hasHeroImage = imageLayers.some((l) => l.aiProvenance?.role !== 'background');
  const hasAnyImage = imageLayers.length > 0;
  const hasText = layers.some((l) => l.type === 'text');
  const hasMotion = layers.some((l) => l.animation && l.animation.type !== 'none');

  const chips: ChatQuickReply[] = [];

  // Single flat raster image -> offer NB3 layer explosion first
  if (hasAnyImage && !hasText && layers.length <= 2 && !done.has('decompose_image_with_nb3')) {
    chips.push({
      label: 'Explode Image to Layers',
      prompt: 'Decompose this flat image into separate editable layers using Nano Banana 3.',
    });
  }

  // Hero photo + text/UI -> offer hero palette harmonization if not just run
  if (hasHeroImage && hasText && !done.has('harmonize_palette_from_hero')) {
    chips.push({
      label: 'Harmonize Palette from Hero',
      prompt: 'Sample the hero photo pigments and harmonize the CTA and accent colors with WCAG AA contrast.',
    });
  }

  if (
    hasAnyImage &&
    !done.has('upsample_image_4k_nb3') &&
    (done.has('edit_image_with_nb3') || done.has('generate_image_asset'))
  ) {
    chips.push({
      label: '4K Print Upsample',
      prompt: 'Upsample the hero image to 4K print resolution with Nano Banana 3.',
    });
  }

  if (!hasMotion && !done.has('apply_motion_preset')) {
    chips.push({
      label: 'Animate into 5s Reel',
      prompt: 'Choreograph staggered editorial motion across all layers to turn this into a 5s animated Reel.',
    });
  }

  if (!done.has('resize_artboard_smart')) {
    if (aspect >= 0.85 && aspect <= 1.15) {
      chips.push({
        label: 'Resize for IG Story (9:16)',
        prompt: 'Re-compose this artboard into a 1080x1920 9:16 Instagram Story with platform safe zones.',
      });
    } else if (aspect < 0.7) {
      chips.push({
        label: 'Adapt to 16:9 Banner',
        prompt: 'Re-compose this vertical design into a 1920x1080 16:9 horizontal web banner.',
      });
    } else {
      chips.push({
        label: 'Resize for Square Feed (1:1)',
        prompt: 'Re-compose this layout into a balanced 1080x1080 square social feed post.',
      });
    }
  }

  if (hasHeroImage && !done.has('compose_3d_mockup')) {
    chips.push({
      label: 'Stage on 3D Product Mockup',
      prompt: 'Expand this design onto a studio 3D Product Mockup stage with grounded lighting and shadow.',
    });
  } else if (totalArtboardCount <= 1 && !done.has('expand_campaign_pack')) {
    chips.push({
      label: 'Expand Full Campaign Pack',
      prompt:
        'Expand this approved hero artboard into a full campaign pack (9:16 Story, 16:9 Banner, 4:5 Portrait, and 3D Mockup).',
    });
  } else {
    chips.push({
      label: 'Run Senior Critique Pass',
      prompt: 'Critique my current design across hierarchy, contrast, alignment, balance, and visual impact.',
    });
  }

  return chips.slice(0, 3);
}

// ─── #8 Explicit Credit & Cost Transparency Before Heavy Actions ──────────────

export interface HeavyWorkflowCostEstimate {
  requiresConfirmation: boolean;
  workflowLabel: string;
  estimatedCredits: number;
  breakdown: string;
  confirmChip: ChatQuickReply;
  fasterCheaperChip: ChatQuickReply;
}

export function estimateHeavyWorkflowCreditCost(prompt: string): HeavyWorkflowCostEstimate {
  const lower = (prompt || '').toLowerCase();
  // Bypass if the user already explicitly confirmed spend or chose the lighter option
  if (/\b(confirm\s+credits?|proceed\s*\(|confirmed\s+cost|fast\s+1-concept|single\s+concept\s+draft)\b/i.test(lower)) {
    return {
      requiresConfirmation: false,
      workflowLabel: 'Confirmed workflow',
      estimatedCredits: 0,
      breakdown: '',
      confirmChip: { label: 'Proceed', prompt },
      fasterCheaperChip: { label: 'Faster draft', prompt },
    };
  }

  if (
    /\b(video\s+reel|ai\s+video|render\s+video|5s\s+video\s+clip|animate\s+video\s+model|veo|kling|runway)\b/.test(
      lower
    )
  ) {
    return {
      requiresConfirmation: true,
      workflowLabel: 'AI Video Reel Render',
      estimatedCredits: 8,
      breakdown: '8 credits (1x generative video sequence + studio audio/motion sync)',
      confirmChip: {
        label: 'Proceed (8 credits)',
        prompt: `${prompt} [confirm credits: 8]`,
      },
      fasterCheaperChip: {
        label: 'Faster Kinetic Motion (1 credit)',
        prompt:
          'Choreograph native layered kinetic motion on the canvas instead of a heavy AI video render [fast 1-concept].',
      },
    };
  }

  if (
    /\b(full\s+omnichannel\s+campaign\s+with\s+new\s+images|generate\s+\d+\s+posters|batch\s+generate|multi-image\s+campaign|10\s+variations|5\s+different\s+campaigns)\b/.test(
      lower
    )
  ) {
    return {
      requiresConfirmation: true,
      workflowLabel: 'Multi-Image Campaign Batch',
      estimatedCredits: 6,
      breakdown: '6 credits (3 art-directed concepts x high-res hero photography + cutouts)',
      confirmChip: {
        label: 'Proceed (6 credits)',
        prompt: `${prompt} [confirm credits: 6]`,
      },
      fasterCheaperChip: {
        label: 'Faster 1-Concept Draft (2 credits)',
        prompt: `${prompt} [fast 1-concept draft]`,
      },
    };
  }

  return {
    requiresConfirmation: false,
    workflowLabel: 'Standard studio turn',
    estimatedCredits: 1,
    breakdown: '1 credit',
    confirmChip: { label: 'Proceed', prompt },
    fasterCheaperChip: { label: 'Faster draft', prompt },
  };
}

// ─── #9 Interruptible Mid-Flight Steering ─────────────────────────────────────

export interface MidFlightSteeringDecision {
  isMidFlightSteer: boolean;
  preservedLayerCount: number;
  correctedPrompt: string;
  narration: string;
}

export function evaluateMidFlightSteering(params: {
  isCurrentlyBusy: boolean;
  newPrompt: string;
  activeLayers: Layer[];
}): MidFlightSteeringDecision {
  const trimmed = (params.newPrompt || '').trim();
  if (!params.isCurrentlyBusy || !trimmed) {
    return {
      isMidFlightSteer: false,
      preservedLayerCount: params.activeLayers.length,
      correctedPrompt: trimmed,
      narration: '',
    };
  }

  // Strip conversational steering prefixes ("actually ", "wait, ", "hold on, ")
  const cleanedCorrection =
    trimmed.replace(/^(?:actually|wait|hold on|stop and|instead)[,:\s]+/i, '').trim() || trimmed;
  return {
    isMidFlightSteer: true,
    preservedLayerCount: params.activeLayers.length,
    correctedPrompt: cleanedCorrection,
    narration: `Mid-flight steering: paused previous run cleanly (preserved ${params.activeLayers.length} canvas layer(s) and undo history) and pivoting to "${cleanedCorrection}".`,
  };
}

// ─── #10 Design Critique & Coaching Mode ──────────────────────────────────────

export interface PinpointedWeakness {
  rank: 1 | 2 | 3;
  dimension: keyof FiveDimensionRubric;
  layerId: string;
  layerName: string;
  coordinates: { x: number; y: number; width: number; height: number };
  diagnosis: string;
  fixAction: string;
  patch: Partial<Layer> & Record<string, any>;
}

export interface DesignCritiqueCoachingReport {
  rubric: AestheticRubricEvaluation;
  weaknesses: PinpointedWeakness[];
  coachingMessage: string;
  fixAllChip: ChatQuickReply;
  quickReplies: ChatQuickReply[];
}

export function isDesignCritiqueCoachingRequest(prompt: string): boolean {
  return /\b(how\s+do\s+i\s+make\s+this\s+better|critique\s+(?:my|this)\s+(?:design|layout|poster|flyer|canvas)|roast\s+(?:my|this)|review\s+(?:my|this)\s+design|what(?:'s|\s+is)\s+wrong\s+with\s+(?:this|my)\s+(?:design|layout)|coach\s+me|give\s+me\s+(?:art\s+direction\s+)?feedback)\b/i.test(
    prompt || ''
  );
}

export function runSeniorArtDirectorCritique(artboard: Artboard): DesignCritiqueCoachingReport {
  const cw = artboard.width || 1080;
  const ch = artboard.height || 1080;
  const layers = artboard.layers || [];
  const bg = artboard.backgroundColor || '#0E1015';
  const rubric = scoreDesignAestheticRubric(layers, { width: cw, height: ch }, bg);
  const byId = new Map(layers.map((l) => [l.id, l]));

  const weaknesses: PinpointedWeakness[] = [];
  const usedLayerDims = new Set<string>();

  // First pull concrete targeted patches from the 5-dimension rubric
  for (const tp of rubric.targetedPatches) {
    if (weaknesses.length >= 3) {
      break;
    }
    const key = `${tp.layerId}:${tp.dimension}`;
    if (usedLayerDims.has(key)) {
      continue;
    }
    usedLayerDims.add(key);
    const layer = byId.get(tp.layerId);
    if (!layer) {
      continue;
    }
    weaknesses.push({
      rank: (weaknesses.length + 1) as 1 | 2 | 3,
      dimension: tp.dimension,
      layerId: layer.id,
      layerName: layer.name || layer.type,
      coordinates: {
        x: Math.round(layer.x || 0),
        y: Math.round(layer.y || 0),
        width: Math.round(layer.width || 100),
        height: Math.round(layer.height || 40),
      },
      diagnosis: tp.reason,
      fixAction: `Refine ${tp.dimension} on "${layer.name || layer.id}"`,
      patch: tp.updates,
    });
  }

  // Pad up to top 3 actionable senior art-director upgrades when fewer than 3 hard defects exist
  const textLayers = layers
    .filter((l): l is TextLayer => l.type === 'text')
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));

  if (weaknesses.length < 3 && textLayers[0]) {
    const head = textLayers[0];
    if (!weaknesses.some((w) => w.layerId === head.id && w.dimension === 'hierarchy')) {
      weaknesses.push({
        rank: (weaknesses.length + 1) as 1 | 2 | 3,
        dimension: 'hierarchy',
        layerId: head.id,
        layerName: head.name || 'Display Headline',
        coordinates: {
          x: Math.round(head.x || 0),
          y: Math.round(head.y || 0),
          width: Math.round(head.width || 300),
          height: Math.round(head.height || 80),
        },
        diagnosis: 'Tighten optical display tracking and strengthen headline weight for sharper editorial authority.',
        fixAction: 'Tighten headline tracking (-2.5) and boost weight to 800',
        patch: { letterSpacing: -2.5, fontWeight: '800', lineHeight: 0.96 },
      });
    }
  }

  if (weaknesses.length < 3 && textLayers[1]) {
    const sub = textLayers[1];
    weaknesses.push({
      rank: (weaknesses.length + 1) as 1 | 2 | 3,
      dimension: 'alignment',
      layerId: sub.id,
      layerName: sub.name || 'Subheadline',
      coordinates: {
        x: Math.round(sub.x || 0),
        y: Math.round(sub.y || 0),
        width: Math.round(sub.width || 300),
        height: Math.round(sub.height || 40),
      },
      diagnosis: 'Align supporting copy left edge cleanly to the primary headline column for crisp visual rhythm.',
      fixAction: `Snap "${sub.name || 'Subheadline'}" x-origin to match headline column`,
      patch: { x: Math.round(textLayers[0]?.x || Math.round(cw * 0.07)) },
    });
  }

  if (weaknesses.length < 3 && layers[0]) {
    const fallbackTarget = layers.find((l) => l.aiProvenance?.role !== 'background') || layers[0];
    weaknesses.push({
      rank: (weaknesses.length + 1) as 1 | 2 | 3,
      dimension: 'visualImpact',
      layerId: fallbackTarget.id,
      layerName: fallbackTarget.name || fallbackTarget.type,
      coordinates: {
        x: Math.round(fallbackTarget.x || 0),
        y: Math.round(fallbackTarget.y || 0),
        width: Math.round(fallbackTarget.width || 100),
        height: Math.round(fallbackTarget.height || 40),
      },
      diagnosis: 'Increase focal separation and micro-detail polish around the primary focal element.',
      fixAction: `Boost visual presence on "${fallbackTarget.name || fallbackTarget.id}"`,
      patch: { opacity: 1 },
    });
  }

  const lines = [
    `Senior Art Director Critique (${rubric.overallScore}/100 — Hierarchy ${rubric.dimensions.hierarchy}/10, Contrast ${rubric.dimensions.contrast}/10, Alignment ${rubric.dimensions.alignment}/10, Balance ${rubric.dimensions.balance}/10, Impact ${rubric.dimensions.visualImpact}/10):`,
    ...weaknesses.map(
      (w) =>
        `${w.rank}. [${w.dimension.toUpperCase()}] "${w.layerName}" at (${w.coordinates.x}, ${w.coordinates.y}): ${w.diagnosis}`
    ),
  ];

  const fixAllChip: ChatQuickReply = {
    label: `Fix All ${weaknesses.length}`,
    prompt: 'Apply all 3 Senior Art Director critique fixes now.',
  };

  return {
    rubric,
    weaknesses,
    coachingMessage: lines.join('\n'),
    fixAllChip,
    quickReplies: [
      fixAllChip,
      ...weaknesses.slice(0, 2).map((w) => ({
        label: `Fix #${w.rank}: ${w.dimension}`,
        prompt: `Apply critique fix #${w.rank} on "${w.layerName}" (${w.fixAction}).`,
      })),
    ],
  };
}

export function applyCritiqueFixAll(
  layers: Layer[],
  weaknesses: PinpointedWeakness[]
): { layers: Layer[]; fixedIds: string[] } {
  const patchMap = new Map<string, Record<string, any>>();
  for (const w of weaknesses) {
    patchMap.set(w.layerId, { ...(patchMap.get(w.layerId) || {}), ...w.patch });
  }
  const fixedIds: string[] = [];
  const nextLayers = layers.map((layer) => {
    const patch = patchMap.get(layer.id);
    if (!patch) {
      return layer;
    }
    fixedIds.push(layer.id);
    return { ...layer, ...patch } as Layer;
  });
  return { layers: nextLayers, fixedIds };
}
