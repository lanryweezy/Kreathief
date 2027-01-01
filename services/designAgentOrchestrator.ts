/**
 * ============================================
 * DESIGN AGENT ORCHESTRATOR — unified draft stage
 * ============================================
 * Merges the three AI→layer pathways into one pipeline:
 *  - Pathway B (two-stage blueprint planner) is the PRIMARY art director:
 *    unique LLM-authored layouts with real per-layer asset generation
 *    (image model + background removal) for paid plans.
 *  - Pathway A (procedural composition drafts) runs in parallel as the
 *    deterministic fallback and variant-diversity engine.
 *  - Every blueprint is sanitized (coordinate clamps, id dedup, role checks)
 *    before it can reach the canvas, and layers carry `aiProvenance` so a
 *    single layer can be re-rolled without rebuilding the design.
 *
 * Output is `AgentVariant[]`, consumed unchanged by the agentSlice
 * critic / performance / applyAgentVariant stages.
 */
import { Layer, type BrandKit } from '../types';
import { log } from '../utils/log';
import { v4 as uuidv4 } from '../utils/uuid';
import {
  DesignBlueprint,
  DesignBlueprintLayer,
  classifyDesignIntent,
  convertBlueprintLayerToCanvasLayer,
  generateDesignBlueprint,
  isDivergentVarietyEnabled,
  processDesignBlueprint,
} from './aiDesignDirector';
import { generateDivergentConcepts, conceptToDirectionBrief } from './aiDirector/divergentConceptEngine';
import { selectRotatedExemplars } from './aiDirector/rotatedExemplarLibrary';
import {
  computeSessionOriginalityScore,
  getSessionExclusionHints,
  recordSessionDesignOutcome,
} from './aiDirector/sessionOriginalityTracker';
import { selectDiverseLayoutRecipes, compileParametricLayout } from './parametricLayoutEngine';
import { recommendPairingForStyle } from './typographyPairingEngine';
import { solveDesignLayers } from '../utils/designSolver';
import { getSelectedAiModel } from './aiModelRegistry';
import { buildLayerAssemblyStages } from './aiDirector/liveLayerAssembler';
import { buildStrictBrandDnaPromptClause, enforceStrictBrandDna } from './aiDirector/strictBrandDnaLock';
import { runVisualCritiqueLoop } from './visualCriticService';
import {
  buildDesignIntentGraph,
  describeIntentGraphForPrompt,
  deriveDesignConstraints,
  validateDesignConstraints,
  DesignIntentGraph,
} from './designIntentGraph';
import { runRepair } from './repairEngine';
import { auditGeometry, GeometryAudit } from '../utils/geometryJudge';
import { applyDesignCommand, extractProtectedRoles, planDesignCommand } from './semanticTransformation';
import { AgentVariant } from './aiService';
import { evaluateVariantOnKDAB } from './kdabBenchmarkService';
import { rankStylesForPrompt, getSignatureStyleForPrompt } from './designStyleDatabase';
import { searchLocalNb3CutoutsScored } from './cloudAssetsService';
import { groundBlueprintWithLiveSupabase3DCutouts } from './aiDirector/live3DCutoutIngredientResolver';
import { runPostGenerationDesignCritic } from './aiDirector/postGenerationCritic';
import { applySignatureStyleFinishing } from './collageFinishingEngine';
import { inspectVisualAsset, VisualAssetInspection } from './visualAssetInspector';
import {
  fitAndMeasureTypographyLayers,
  recomposeLayersAroundAsset,
  rectifyLayoutGrid,
} from './typographyFittingEngine';
import { generateStudioMasterpieceVariant, shouldUseStudioMasterpieceMode } from './aiDirector/studioMasterpieceEngine';
import { buildRequirementLedger, enforceLedgerOnLayers } from './aiDirector/requirementLedger';
import { analyzeArtboardAttention } from './aiDirector/attentionHeatmapEngine';
import { evaluateEngineeringQualityIndex, evaluateCreativeQualityIndex } from './designEvaluationIndices';
import {
  applyPhase2ArtDirection,
  buildThreeDivergentDirections,
  type ArtDirectionArchetypeId,
} from './artDirectionEngine';
import { applyPhase3CopyAndBrandIntelligence } from './copyBrandIntelligenceEngine';
import { applySemanticNamingAndGrouping, autoReflowSiblingsAfterTextEdit } from './canvasSurgeryEngine';
import {
  applyRubricTargetedRefinement,
  buildCreativeRationale,
  buildProgressiveCanvasSkeleton,
  formatCreativeDirectorNarration,
  scoreDesignAestheticRubric,
} from './visionUxCoachingEngine';

export type DraftProgressStage = 'planning' | 'assets' | 'critique' | 'fallback';

export interface DraftStageOptions {
  /** User plan — 'free' users never trigger paid image generation. */
  plan: string;
  /** Live progress sink wired to the agent thinking log UI. */
  onProgress?: (stage: DraftProgressStage, message: string, current?: number, total?: number) => void;
  /** Optional streaming callback invoked as soon as each blueprint is planned and each asset hydrates. */
  onStreamingVariant?: (variant: AgentVariant) => void;
  /** Optional strategy brief from the Strategy Agent (forward-looking hook). */
  strategy?: any;
  /** Explicit opt-in Brand Kit (null/undefined when unselected — never auto-hijacked). */
  activeBrandKit?: BrandKit | null;
  /** Creative variation seed for procedural variation engine. */
  variationSeed?: number;
  /** Optional abort signal so clicking Cancel immediately halts LLM & visual critique work. */
  signal?: AbortSignal;
  /** Synthesis mode: 'auto' (triggers Masterpiece on poster/hero prompts), 'masterpiece' (Accordion top-down), or 'parametric'. */
  mode?: 'auto' | 'masterpiece' | 'parametric';
  /** Feature switch for Variety Changes #1 (8->3 divergent concepts) & #2 (rotated examples). Defaults false (baseline). */
  enableDivergentVariety?: boolean;
}

const VALID_BLUEPRINT_TYPES = new Set([
  'shape',
  'text',
  'generated-image',
  'background',
  'gradient',
  'svg-icon',
  'group',
  'circle',
  'ellipse',
  'rect',
  'rectangle',
  'star',
  'image',
]);

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Hardens raw LLM blueprint JSON into a render-safe DesignBlueprint.
 * Returns null when the blueprint is too broken/poor to trust — the caller
 * then falls back to the procedural composition drafts.
 */
export function sanitizeBlueprint(raw: unknown, canvasSize: { width: number; height: number }): DesignBlueprint | null {
  const bp = raw as Partial<DesignBlueprint> | null;
  if (!bp || !Array.isArray(bp.layers) || bp.layers.length === 0) {
    return null;
  }

  const W = canvasSize.width;
  const H = canvasSize.height;
  const seenIds = new Set<string>();

  const HERO_IMAGE_ALIASES = new Set(['hero-cutout', 'cutout', 'photo', 'product', 'illustration']);

  const layers: DesignBlueprintLayer[] = bp.layers
    .map((l: any) => {
      if (l && typeof l === 'object' && typeof l.type === 'string' && HERO_IMAGE_ALIASES.has(l.type)) {
        return {
          ...l,
          type: 'generated-image',
          role: l.role || 'hero-cutout',
          properties: {
            ...(l.properties || {}),
            prompt: l.properties?.prompt || l.properties?.imagePrompt || l.prompt,
          },
        };
      }
      return l;
    })
    .filter((l): l is DesignBlueprintLayer =>
      Boolean(
        l && typeof l === 'object' && typeof l.type === 'string' && VALID_BLUEPRINT_TYPES.has(l.type) && l.properties
      )
    )
    .map((layer, i) => {
      const p = layer.properties;

      // Clamp geometry so nothing can land off-canvas or collapse to zero.
      p.width = clamp(num(p.width, 200), 8, W);
      p.height = clamp(num(p.height, 200), 8, H);
      p.x = clamp(num(p.x, 0), 0, Math.max(0, W - 8));
      p.y = clamp(num(p.y, 0), 0, Math.max(0, H - 8));
      p.rotation = num(p.rotation, 0);
      p.opacity = clamp(num(p.opacity, 1), 0, 1);
      if (p.fontSize !== undefined) {
        p.fontSize = clamp(num(p.fontSize, 24), 6, Math.round(H / 3));
      }

      // Guarantee unique, present ids (processDesignBlueprint keys assets by id).
      let id = typeof layer.id === 'string' && layer.id.trim() ? layer.id.trim() : `bp_${i}_${uuidv4().slice(0, 6)}`;
      while (seenIds.has(id)) {
        id = `${id}_x`;
      }
      seenIds.add(id);

      const rawType = layer.type as string;
      const normalizedType: DesignBlueprintLayer['type'] =
        rawType === 'circle' ||
        rawType === 'ellipse' ||
        rawType === 'star' ||
        rawType === 'rect' ||
        rawType === 'rectangle'
          ? 'shape'
          : rawType === 'image'
            ? 'generated-image'
            : layer.type;
      if (rawType === 'circle' || rawType === 'ellipse' || rawType === 'star') {
        (p as any).shapeType = rawType === 'star' ? 'star' : 'circle';
      }

      return {
        ...layer,
        type: normalizedType,
        id,
        name: typeof layer.name === 'string' && layer.name.trim() ? layer.name : `${layer.type} ${i + 1}`,
        zIndex: num(layer.zIndex, i + 1),
      };
    })
    // Image layers are useless without a prompt (nothing to generate/search for).
    .filter(
      (l) =>
        l.type !== 'generated-image' ||
        (typeof l.properties.prompt === 'string' && l.properties.prompt.trim().length > 0)
    );

  // Quality bar: a real design needs depth and at least one editable text layer.
  if (layers.length < 3 || !layers.some((l) => l.type === 'text')) {
    log.warn(`[AgentOrchestrator] Blueprint rejected (layers=${layers.length})`);
    return null;
  }

  return {
    canvas: {
      width: W,
      height: H,
      background:
        bp.canvas && typeof bp.canvas.background === 'string' && bp.canvas.background
          ? bp.canvas.background
          : '#0f172a',
      backgroundGradient: bp.canvas?.backgroundGradient,
    },
    layers,
    metadata: bp.metadata,
  };
}

/** Convert a processed blueprint into an AgentVariant with provenance stamped. */
function blueprintToVariant(
  blueprint: DesignBlueprint,
  layers: Layer[],
  generatedAssets: Map<string, string>,
  intent: string,
  canvasSize: { width: number; height: number }
): AgentVariant {
  const sourceById = new Map(blueprint.layers.map((l) => [l.id, l]));

  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const origin = sourceById.get(layer.id);
    if (origin?.zIndex !== undefined) {
      (layer as any).zIndex = origin.zIndex;
    }
    layer.aiProvenance = {
      source: generatedAssets.has(layer.id) ? 'generated' : origin?.type === 'generated-image' ? 'stock' : 'blueprint',
      prompt: origin?.properties.prompt || undefined,
      role: origin?.role || origin?.name,
    };
  }

  const title = blueprint.metadata?.title || 'Art-Directed Design';
  const description = blueprint.metadata?.description || intent.slice(0, 80);

  return {
    id: uuidv4(),
    themeIdea: `${title} — ${description}`,
    layers,
    width: canvasSize.width,
    height: canvasSize.height,
    backgroundColor: blueprint.canvas?.background || '#09090b',
    source: 'blueprint',
    criticFeedback: [
      'Blueprint validated: coordinates clamped to canvas bounds',
      'Layer ids deduplicated and z-order normalized',
      `${generatedAssets.size} layer(s) rendered with AI-generated assets`,
    ],
  } as AgentVariant;
}

/** Compress the Strategy Agent brief + curated typography pairing into planner constraints. */
function buildStrategyContext(strategy: any, intent: string): string {
  const archetype = classifyDesignIntent(intent);
  const pairing = recommendPairingForStyle(strategy?.typographyPairing?.heading || archetype);
  const lines: string[] = [];
  if (strategy?.whatIsCommunicated) {
    lines.push(`- What is being communicated: ${strategy.whatIsCommunicated}`);
  }
  if (strategy?.userVisionHypothesis) {
    lines.push(`- What the user wants to see (vision hypothesis): ${strategy.userVisionHypothesis}`);
  }
  if (strategy?.coreMetaphor) {
    lines.push(`- Core visual metaphor: ${strategy.coreMetaphor}`);
  }
  if (strategy?.designObjective) {
    lines.push(`- Communication objective: ${strategy.designObjective}`);
  }
  if (strategy?.audience) {
    lines.push(`- Audience: ${strategy.audience}`);
  }
  if (strategy?.whatAudienceShouldFeel) {
    lines.push(`- What the audience should feel: ${strategy.whatAudienceShouldFeel}`);
  }
  if (strategy?.whatAudienceShouldUnderstand) {
    lines.push(`- What the audience should understand: ${strategy.whatAudienceShouldUnderstand}`);
  }
  if (strategy?.desiredAudienceAction) {
    lines.push(`- Desired audience action: ${strategy.desiredAudienceAction}`);
  }
  if (strategy?.effectiveVisualLanguage) {
    lines.push(`- Visual language: ${strategy.effectiveVisualLanguage}`);
  }
  lines.push(
    `- Typography: heading “${pairing.heading}”, body “${pairing.body}”${pairing.accent ? `, accent “${pairing.accent}”` : ''} (mood: ${pairing.mood})`
  );
  if (strategy?.colorPsychology) {
    lines.push(`- Color direction: ${strategy.colorPsychology}`);
  }
  if (Array.isArray(strategy?.palettes) && strategy.palettes[0]?.length) {
    lines.push(`- Preferred palette: ${strategy.palettes[0].join(', ')}`);
  }
  if (strategy?.spacingSystem) {
    lines.push(`- Spacing philosophy: ${strategy.spacingSystem}`);
  }
  if (Array.isArray(strategy?.antiCliches) && strategy.antiCliches.length) {
    lines.push(`- BAN list (these make it look amateur): ${strategy.antiCliches.join(', ')}`);
  }
  return lines.join('\n');
}

export interface LayerDepthDecision {
  needsDepth: boolean;
  mode: 'cutout-over-masthead' | 'qwen-decompose' | 'flat-stage';
  reason: string;
}

/**
 * Sprint 5: Decides whether multi-layer depth (subject cutout overlapping
 * masthead or multi-layer RGBA decomposition) serves the creative brief,
 * or whether a clean flat editorial/typographic stage is superior.
 */
export function decideLayerDepthStrategy(intent: string, directionBrief?: string): LayerDepthDecision {
  const combined = `${intent} ${directionBrief || ''}`.toLowerCase();

  // Explicit flat / Swiss / minimal / typographic / grid-led briefs should NOT force cutout depth
  if (
    /\b(flat|minimalist|swiss|bauhaus|typographic|monochrome grid|clean grid|no image|text only|document|invoice|menu)\b/.test(
      combined
    )
  ) {
    return {
      needsDepth: false,
      mode: 'flat-stage',
      reason:
        'Clean typographic/editorial stage selected so geometric hierarchy remains crisp without forced cutout overlap.',
    };
  }

  // Complex multi-element scenes benefit from Qwen-Image-Layered RGBA decomposition
  if (
    /\b(decompose|multi-layer scene|collage|surreal assemblage|exploded view|layered diorama|multiple objects)\b/.test(
      combined
    )
  ) {
    return {
      needsDepth: true,
      mode: 'qwen-decompose',
      reason: 'Multi-plane scene benefits from RGBA layer decomposition (background, mid-ground, foreground props).',
    };
  }

  // Hero subject / portrait / product / fashion / music / sports benefit from 3-plane depth (background -> masthead -> cutout)
  if (
    /\b(portrait|sneaker|watch|bottle|perfume|car|athlete|singer|artist|model|product|shoe|headphone|guitar|character|statue|sculpture|burger|drink|can)\b/.test(
      combined
    )
  ) {
    return {
      needsDepth: true,
      mode: 'cutout-over-masthead',
      reason:
        'Tactile foreground subject benefits from 3-plane depth (background stage zIndex 0 -> display masthead zIndex 4 -> isolated subject cutout zIndex 6).',
    };
  }

  return {
    needsDepth: false,
    mode: 'flat-stage',
    reason: 'Balanced editorial composition with clear negative-space framing between imagery and typography.',
  };
}

interface ResolvedCreativeDirection {
  summary: string;
  brief: string;
  imagePrompt: string;
  artDirectionMode?: ArtDirectionArchetypeId;
  depthDecision?: LayerDepthDecision;
}

/**
 * Resolves 3 genuinely divergent creative directions (Swiss Typographic Grid,
 * Full-Bleed Editorial Photo, Bold Kinetic Poster) — never mere color swaps —
 * merging AI Strategy Agent insights with structural Phase 2 art-direction modes.
 * When the brief explicitly names a 2027 signature style (e.g. Bedazzled, Photo Collage,
 * Lo-Fi Xerox), its executable recipe and image direction are layered onto every direction.
 */
export function resolveDynamicCreativeDirections(
  intent: string,
  strategy?: any,
  canvasSize: { width: number; height: number } = { width: 1080, height: 1080 }
): ResolvedCreativeDirection[] {
  const directions = resolveBaseCreativeDirections(intent, strategy, canvasSize);
  const signature = getSignatureStyleForPrompt(intent);
  if (!signature?.artDirection) {
    return directions;
  }
  const recipeLines = [
    `- Signature style (explicitly requested, MANDATORY): ${signature.name} — ${signature.tagline}`,
    ...signature.artDirection.recipe.map((line) => `  - ${line}`),
    `- ${signature.name} typography: Headline "${signature.typography.headlineFont}", Body "${signature.typography.bodyFont}", Accent "${signature.typography.accentFont}"`,
  ].join('\n');
  return directions.map((direction) => ({
    ...direction,
    summary: direction.summary.includes(signature.name)
      ? direction.summary
      : `${direction.summary} / ${signature.name}`,
    brief: `${direction.brief}\n${recipeLines}`,
    imagePrompt: `${direction.imagePrompt} ${signature.artDirection!.imagePrompt}.`,
  }));
}

function resolveBaseCreativeDirections(
  intent: string,
  strategy?: any,
  canvasSize: { width: number; height: number } = { width: 1080, height: 1080 }
): ResolvedCreativeDirection[] {
  const divergentPillars = buildThreeDivergentDirections(intent, canvasSize);

  if (Array.isArray(strategy?.creativeDirections) && strategy.creativeDirections.length > 0) {
    return divergentPillars.map((pillar, idx) => {
      const dir = strategy.creativeDirections[idx];
      if (!dir) {
        return {
          summary: pillar.summary,
          brief: pillar.brief,
          imagePrompt: pillar.imagePrompt,
          artDirectionMode: pillar.id,
          depthDecision: {
            needsDepth: pillar.needsDepthSandwich,
            mode: pillar.needsDepthSandwich ? 'cutout-over-masthead' : 'flat-stage',
            reason: `Divergent pillar (${pillar.archetypeLabel}) depth posture.`,
          },
        };
      }
      if (typeof dir === 'string') {
        const depthDecision = decideLayerDepthStrategy(intent, `${dir} ${pillar.archetypeLabel}`);
        return {
          summary: `${pillar.archetypeLabel} — Direction ${idx + 1}`,
          brief: `${pillar.brief}\n- Strategy nuance: ${dir}\n- Depth strategy (${depthDecision.mode}): ${depthDecision.reason}`,
          imagePrompt: `${intent}. ${dir}. ${pillar.archetypeLabel} art direction, studio quality, no text or watermarks.`,
          artDirectionMode: pillar.id,
          depthDecision,
        };
      }
      const name = dir.name ? `${dir.name} (${pillar.archetypeLabel})` : pillar.summary;
      const styleInspiration = dir.styleInspiration ? ` (${dir.styleInspiration})` : '';
      const paletteStr = Array.isArray(dir.palette) && dir.palette.length > 0 ? dir.palette.join(', ') : '';
      const depthDecision: LayerDepthDecision = {
        needsDepth: pillar.needsDepthSandwich,
        mode: pillar.needsDepthSandwich ? 'cutout-over-masthead' : 'flat-stage',
        reason: pillar.needsDepthSandwich
          ? '4-plane editorial depth sandwich (background -> display type -> cutout -> micro-copy/CTA).'
          : 'Clean Swiss typographic flat grid without cutout overlap.',
      };
      const briefLines = [
        `Creative Direction ${idx + 1} — ${name}${styleInspiration}`,
        `- Structural Pillar (MANDATORY divergence): ${pillar.archetypeLabel} (${pillar.macroGrid}, reading order: ${pillar.readingOrder})`,
        dir.whatUserWantsToSee ? `- What the user wants to see: ${dir.whatUserWantsToSee}` : '',
        dir.spatialComposition ? `- Spatial composition & layout: ${dir.spatialComposition}` : '',
        dir.aiImageDirection ? `- AI image art direction: ${dir.aiImageDirection}` : '',
        `- Typography pairing (${pillar.typographyPairing.era || 'Contrast'}): Headline "${dir.headlineFont || pillar.typographyPairing.heading}", Body "${dir.bodyFont || pillar.typographyPairing.body}", Micro "${pillar.typographyPairing.accent || 'JetBrains Mono'}"`,
        paletteStr
          ? `- Direction palette (hex): ${paletteStr}`
          : `- 60-30-10 Palette Roles: ground ${pillar.paletteRoles.ground60}, surface ${pillar.paletteRoles.surface30}, accent ${pillar.paletteRoles.accent10}`,
        `- Layer depth strategy (${depthDecision.mode}): ${depthDecision.reason}`,
      ].filter(Boolean);

      return {
        summary: name,
        brief: briefLines.join('\n'),
        imagePrompt: dir.aiImageDirection
          ? `${intent}. ${dir.aiImageDirection}. ${pillar.archetypeLabel} framing, studio quality, no text or watermarks.`
          : pillar.imagePrompt,
        artDirectionMode: pillar.id,
        depthDecision,
      };
    });
  }

  const archetypeForRecipes = classifyDesignIntent(intent);
  const diverseRecipes = selectDiverseLayoutRecipes(
    intent,
    archetypeForRecipes,
    canvasSize.width,
    canvasSize.height,
    3
  );
  const matchedStyles = rankStylesForPrompt(intent, 6).slice(0, 3);
  return divergentPillars.map((pillar, idx) => {
    const style = matchedStyles[idx];
    const recipe = diverseRecipes[idx] || diverseRecipes[0];
    const depthDecision: LayerDepthDecision = {
      needsDepth: pillar.needsDepthSandwich,
      mode: pillar.needsDepthSandwich ? 'cutout-over-masthead' : 'flat-stage',
      reason: pillar.needsDepthSandwich
        ? '4-plane editorial depth sandwich (background -> display type -> cutout -> micro-copy/CTA).'
        : 'Clean Swiss typographic flat grid without forced cutout overlap.',
    };
    return {
      summary: style ? `${pillar.archetypeLabel} / ${style.name}` : pillar.summary,
      brief: [
        pillar.brief,
        recipe
          ? `- Parametric Layout Recipe: Macro-Grid "${recipe.macroGrid}", Surface "${recipe.surface}", Accent "${recipe.accent}"`
          : '',
        style ? `- Aesthetic reference nuance: ${style.name} (${style.tagline}) — ${style.mood.join(', ')}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      imagePrompt: style
        ? `${pillar.imagePrompt} Subtle ${style.name} tonal atmosphere (${style.mood.slice(0, 2).join(', ')}).`
        : pillar.imagePrompt,
      artDirectionMode: pillar.id,
      depthDecision,
    };
  });
}

/**
 * Text-fidelity guard (KDAB S-04): if the brief contains explicitly quoted
 * copy, the design MUST contain it character-for-character. If the model
 * paraphrased or dropped it, overwrite the most prominent text layer.
 */
function enforceTextFidelity(variant: AgentVariant, intent: string): string[] {
  const required = (intent.match(/["“']([^"”']{3,80})["”']/g) || [])
    .map((s) => s.replace(/["“']/g, '').trim())
    .filter((s) => s.length > 2)
    .slice(0, 3);
  if (required.length === 0) {
    return [];
  }

  const existingText = variant.layers
    .filter((l) => l.type === 'text')
    .map((l) => String((l as any).text || ''))
    .join(' \u2022 ')
    .toLowerCase();

  const repaired: string[] = [];
  for (const phrase of required) {
    if (existingText.includes(phrase.toLowerCase())) {
      continue;
    }
    // Promote the largest text layer (the headline slot) to carry the exact copy.
    const headline = variant.layers
      .filter((l) => l.type === 'text')
      .sort((a, b) => ((b as any).fontSize || 0) - ((a as any).fontSize || 0))[0] as any;
    if (headline) {
      headline.text = phrase;
      repaired.push(`Restored exact briefed copy “${phrase}” onto layer "${headline.name || headline.id}"`);
    }
  }
  if (repaired.length) {
    variant.criticFeedback = [...(variant.criticFeedback || []), ...repaired];
  }
  return repaired;
}

/**
 * Build the Design Intent Graph for a layer stack and digest it for VLM use.
 * Protected roles come from the user's own "keep/preserve X" language.
 */
function intentContextFor(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  intent: string,
  strategy?: any
): { context: string; protectedRoles: import('../types').SemanticLayerRole[] } {
  const baseGraph = buildDesignIntentGraph(layers, canvasSize, { strategy });
  const protectedRoles = extractProtectedRoles(intent, baseGraph);
  const graph = protectedRoles.length
    ? buildDesignIntentGraph(layers, canvasSize, { strategy, protectedRoles })
    : baseGraph;
  return { context: describeIntentGraphForPrompt(graph), protectedRoles };
}

/**
 * Cross-judge disagreement signal (research §22-23): Geometry is pure math,
 * the VLM critic is human-like perception. When they agree the verdict is
 * trustworthy; when they disagree that DELTA routes the next intervention —
 * math-clean but vision-weak needs artistic work; vision-OK but math-broken
 * needs structural repair. Surfaced in criticFeedback, logged for the
 * future auto-KDAB HIR metric.
 */
function judgesSummary(geometry: GeometryAudit | null, visionScore: number): string[] {
  if (!geometry) {
    return [];
  }
  const g = geometry.score;
  let verdict: string;
  if (g >= 85 && visionScore >= 75) {
    verdict = 'judges AGREE — structurally and aesthetically sound';
  } else if (g >= 85 && visionScore > 0 && visionScore < 60) {
    verdict = 'DISAGREEMENT: geometry clean, vision weak → needs artistic intervention, not repair';
  } else if (g < 70 && visionScore >= 70) {
    verdict = 'DISAGREEMENT: critics like it but geometry is broken → needs structural repair';
  } else if (g < 70 && visionScore > 0 && visionScore < 70) {
    verdict = 'judges AGREE — the design needs work on both axes';
  } else {
    verdict = 'mixed signals — keeping both reports for the next pass';
  }
  return [`Judges: geometry ${g}/100 (post-repair), vision ${visionScore}/100 — ${verdict}`];
}

/** Solver + visual-critique post-flight shared by every draft variant. */
async function polishVariantLayers(
  variant: AgentVariant,
  intent: string,
  canvasSize: { width: number; height: number },
  critiquePasses: number,
  strategy?: any,
  skipTransformation = false,
  signal?: AbortSignal,
  activeBrandKit?: BrandKit | null
): Promise<void> {
  const graphOf = (layers: Layer[]): DesignIntentGraph => {
    const { protectedRoles } = intentContextFor(layers, canvasSize, intent, strategy);
    return buildDesignIntentGraph(layers, canvasSize, { strategy, protectedRoles });
  };

  // Mood language in a GENERATION brief ("a premium poster for…") executes the
  // same multi-variable transformation the edit-in-place path uses — but the
  // recomposition half is stripped: the draft already targets this canvas.
  const plan = planDesignCommand(intent, canvasSize);
  plan.relayoutTo = null;
  if (!skipTransformation && (plan.transformation || plan.localTargetRoles)) {
    const { protectedRoles } = intentContextFor(variant.layers, canvasSize, intent, strategy);
    plan.protectedRoles = protectedRoles;
    try {
      const applied = applyDesignCommand(variant.layers, intent, canvasSize, plan, strategy);
      variant.layers = applied.layers;
      variant.criticFeedback = [...(variant.criticFeedback || []), ...applied.changes];
    } catch (err) {
      log.warn('[AgentOrchestrator] Semantic transformation skipped', String(err));
    }
  }

  // Normalize 16:9 letterboxed background images to full-bleed BEFORE inspection/QA
  // and ensure variant.backgroundColor is always explicitly set so dark designs never inherit white.
  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1080;
  variant.layers = (variant.layers || []).map((l: any, idx: number) => {
    if (
      l.type === 'image' &&
      (idx === 0 || /background|backdrop|hero bg/i.test(l.name || '')) &&
      (l.width || 0) >= cw * 0.85 &&
      (l.height || 0) < ch * 0.95
    ) {
      return { ...l, x: 0, y: 0, width: cw, height: ch };
    }
    return l;
  });
  if (!(variant as any).backgroundColor) {
    const bgShape = (variant.layers || []).find(
      (l: any) =>
        l.type !== 'text' &&
        l.type !== 'image' &&
        (l.width || 0) >= cw * 0.9 &&
        (l.height || 0) >= ch * 0.9 &&
        typeof (l.color || l.fill) === 'string' &&
        (l.color || l.fill).startsWith('#')
    ) as any;
    (variant as any).backgroundColor = bgShape?.color || bgShape?.fill || '#0B0B0D';
  }

  // ── STAGE 0.5 — Visual Understanding & Phase 2 Art Direction Engine
  // Inspect the primary visual asset for focal bounds + sampled photo pigments,
  // then execute the 10-pillar Phase 2 Art Direction pass (depth sandwiching,
  // 60-30-10 palette grading, subject alignment, optical typography hierarchy,
  // negative space budget, micro-detail finishing, and 9:16 safe zones).
  let assetInspection: VisualAssetInspection | undefined;
  try {
    const primaryImage = (variant.layers.find(
      (l) => l.type === 'image' && l.aiProvenance?.role === 'hero-cutout' && (l as any).src
    ) ||
      variant.layers.find((l) => l.type === 'image' && l.aiProvenance?.role !== 'background' && (l as any).src) ||
      variant.layers.find((l) => l.type === 'image' && (l as any).src)) as (Layer & { src?: string }) | undefined;

    if (primaryImage?.src) {
      assetInspection = await inspectVisualAsset(primaryImage.src, canvasSize.width, canvasSize.height, {
        hintPrompt: primaryImage.aiProvenance?.prompt || primaryImage.name || intent,
        isCutout: primaryImage.aiProvenance?.role === 'hero-cutout',
        layerFrame: {
          x: primaryImage.x || 0,
          y: primaryImage.y || 0,
          width: primaryImage.width || canvasSize.width,
          height: primaryImage.height || canvasSize.height,
        },
      });
      if (variant.source !== 'blueprint') {
        const recomposed = recomposeLayersAroundAsset(variant.layers, canvasSize, assetInspection);
        variant.layers = recomposed.layers;
        if (recomposed.adjustments.length > 0) {
          variant.criticFeedback = [...(variant.criticFeedback || []), ...recomposed.adjustments.slice(0, 4)];
        }
      }
    } else {
      const fitted = fitAndMeasureTypographyLayers(variant.layers, canvasSize);
      const rectified = rectifyLayoutGrid(fitted.layers, canvasSize);
      variant.layers = rectified.layers;
      const combinedNotes = [...fitted.adjustments, ...rectified.adjustments];
      if (combinedNotes.length > 0) {
        variant.criticFeedback = [...(variant.criticFeedback || []), ...combinedNotes.slice(0, 4)];
      }
    }

    // Ordered Phase 3 -> Phase 2 -> Phase 4 Geometry Lock (eliminates headline-size & 9:16 safe-zone collisions):
    // 1. Phase 3 runs copy distillation, fact preservation, smart headline length, and script safety first.
    const preCopyLayers = variant.layers.map((l) => ({ ...l }));
    const phase3 = applyPhase3CopyAndBrandIntelligence({
      layers: variant.layers,
      canvasSize,
      prompt: intent,
      activeBrandKit,
    });
    variant.layers = phase3.layers;
    variant.copyAbSuggestions = phase3.copyAbSuggestions;
    if (phase3.brandKitExplanation) {
      variant.brandKitExplanation = phase3.brandKitExplanation;
    }
    if (phase3.feedback.length > 0) {
      variant.criticFeedback = [...(variant.criticFeedback || []), ...phase3.feedback.slice(0, 5)];
    }

    // 2. Phase 2 applies depth sandwiching, subject gaze alignment, opt-in Brand Kit / photo 60-30-10 palette,
    // negative space budget, micro-details, and FINAL 9:16 platform safe-zone enforcement.
    const phase2 = applyPhase2ArtDirection({
      layers: variant.layers,
      canvasSize,
      prompt: intent,
      backgroundColor: variant.backgroundColor,
      mode: variant.artDirectionMode,
      assetInspection,
      activeBrandKit,
      preserveBlueprintTokens: variant.source === 'blueprint' && !activeBrandKit,
    });
    variant.layers = phase2.layers;
    variant.backgroundColor = phase2.backgroundColor;
    if (phase2.microDetails.textureOverlay) {
      variant.textureOverlay = phase2.microDetails.textureOverlay;
    }
    variant.artDirectionSummary = {
      mode: variant.artDirectionMode || 'editorial-photo',
      paletteRoles: {
        ground60: phase2.paletteRoles.ground60,
        surface30: phase2.paletteRoles.surface30,
        accent10: phase2.paletteRoles.accent10,
        gradedFromHeroPhoto: phase2.paletteRoles.gradedFromHeroPhoto,
      },
      breathingRoomRatio: phase2.negativeSpace.breathingRoomRatioAfter,
      depthPlanesUsed: phase2.depthSandwich.planesUsed.length,
      safeZoneApplied: phase2.safeZone.isVerticalSocialFormat,
    };
    if (phase2.feedback.length > 0) {
      variant.criticFeedback = [...(variant.criticFeedback || []), ...phase2.feedback.slice(0, 6)];
    }

    // 3. Phase 4 auto-reflows siblings if any headline expanded + applies semantic naming & draggable CTA groups.
    const editedTextIds = variant.layers.filter((l) => l.type === 'text').map((l) => l.id);
    const reflowed = autoReflowSiblingsAfterTextEdit(preCopyLayers, variant.layers, editedTextIds, canvasSize);
    variant.layers = reflowed.layers;
    const grouped = applySemanticNamingAndGrouping(variant.layers, canvasSize);
    variant.layers = grouped.layers;
    if (grouped.adjustments.length > 0) {
      variant.criticFeedback = [...(variant.criticFeedback || []), ...grouped.adjustments];
    }

    // Strict Brand Kit DNA Lock (Item 28): guarantee fonts, WCAG-safe palette hexes, and brand logo on active Brand Kit
    if (activeBrandKit) {
      const dna = enforceStrictBrandDna(variant.layers, activeBrandKit, {
        width: canvasSize.width,
        height: canvasSize.height,
        injectLogo: true,
      });
      variant.layers = dna.layers;
      variant.backgroundColor = dna.resolvedPalette.background;
      variant.brandKitExplanation =
        variant.brandKitExplanation ||
        `Brand DNA Lock (${activeBrandKit.name}): ${dna.fontsLockedCount} font locks, ${dna.colorsLockedCount} palette locks.`;
    }

    // 4. Signature style finishing: execute the requested 2027 style (rhinestones, print FX,
    // torn photo, tape / staples) rather than only describing it in the brief.
    const signature = getSignatureStyleForPrompt(intent);
    if (signature?.artDirection?.finishing) {
      const finished = applySignatureStyleFinishing(variant.layers, signature, canvasSize);
      variant.layers = finished.layers;
      if (finished.notes.length > 0) {
        variant.criticFeedback = [...(variant.criticFeedback || []), ...finished.notes];
      }
    }
  } catch (err) {
    log.warn('[AgentOrchestrator] Visual-first & Phase 2/3 art direction pass skipped', String(err));
  }

  const intentContext = describeIntentGraphForPrompt(graphOf(variant.layers));

  // ── JUDGE 1 — Geometry (pure math, zero tokens). Runs BEFORE the vision
  // passes so the expensive critic only judges what determinism couldn't fix.
  // Findings carry RepairOperations; the Repair Engine executes each one only
  // if the constraint graph stays satisfied. "LLM proposes, compiler decides."
  let geometry: GeometryAudit | null = null;
  try {
    geometry = auditGeometry(variant.layers, canvasSize);
    if (geometry.findings.length > 0) {
      const ops = geometry.findings.map((f) => f.repair).filter(Boolean) as import('./repairEngine').RepairOperation[];
      const repair = runRepair(
        variant.layers,
        ops,
        canvasSize,
        deriveDesignConstraints(graphOf(variant.layers), variant.layers)
      );
      variant.layers = repair.layers;
      geometry = auditGeometry(variant.layers, canvasSize); // re-audit post-repair
      // Self-healing Parametric Compiler Rescue: only trigger when geometry is severely broken (< 45/100)
      // and ALWAYS prioritize the hero-cutout subject over the empty background layer.
      if (geometry.score < 45) {
        const textLayersSorted = variant.layers
          .filter((l) => l.type === 'text' && (l as any).text)
          .sort((a: any, b: any) => (b.fontSize || 0) - (a.fontSize || 0)) as any[];
        const heroImg = (variant.layers.find(
          (l) => l.type === 'image' && l.aiProvenance?.role === 'hero-cutout' && (l as any).src
        ) ||
          variant.layers.find((l) => l.type === 'image' && l.aiProvenance?.role !== 'background' && (l as any).src) ||
          variant.layers.find((l) => l.type === 'image' && (l as any).src)) as any;
        const rescued = compileParametricLayout({
          prompt: intent,
          archetype: classifyDesignIntent(intent),
          width: canvasSize.width,
          height: canvasSize.height,
          heroImageUrl: heroImg?.src,
          copy: {
            headline: textLayersSorted[0]?.text,
            subhead: textLayersSorted[1]?.text,
          },
        });
        variant.layers = rescued.layers;
        (variant as any).backgroundColor = rescued.backgroundColor;
        geometry = auditGeometry(variant.layers, canvasSize);
        variant.criticFeedback = [
          ...(variant.criticFeedback || []),
          `Parametric layout rescue applied (${rescued.title}) — geometry upgraded to ${geometry.score}/100`,
        ];
      }
      variant.criticFeedback = [
        ...(variant.criticFeedback || []),
        `Geometry judge: ${geometry.score}/100 after repair (${repair.acceptedCount} op(s) accepted${repair.rejectedCount ? `, ${repair.rejectedCount} rejected by constraints` : ''})`,
        ...geometry.findings.slice(0, 3).map((f) => `Geometry: ${f.issue} — ${f.evidence[0]}`),
      ];
    } else {
      variant.criticFeedback = [
        ...(variant.criticFeedback || []),
        `Geometry judge: ${geometry.score}/100, no structural findings`,
      ];
    }
  } catch (err) {
    log.warn('[AgentOrchestrator] Geometry judge skipped', String(err));
  }

  // Artistic pass second (VLM sees the render), deterministic solver last:
  // whatever the critic proposes is still clamped, snapped and contrast-checked.
  let visionCritiqueRubric: import('./visionUxCoachingEngine').FiveDimensionRubric | undefined;
  let visionCritiqueScore = 0;
  if (critiquePasses > 0) {
    try {
      const critique = await runVisualCritiqueLoop(variant.layers, {
        brief: intent,
        canvasWidth: canvasSize.width,
        canvasHeight: canvasSize.height,
        background: (variant as any).backgroundColor,
        passes: critiquePasses,
        intentContext,
        generatorModel: getSelectedAiModel(),
        signal,
      });
      variant.layers = critique.layers;
      visionCritiqueRubric = critique.rubric;
      visionCritiqueScore = critique.score;
      if (critique.score > 0) {
        variant.criticFeedback = [
          ...(variant.criticFeedback || []),
          `Visual critic score: ${critique.score}/100${
            critique.history.length > 1
              ? ` (ΔQ: ${critique.history
                  .slice(1)
                  .map((h) => ((h.delta ?? 0) > 0 ? `+${h.delta}` : h.delta))
                  .join(' → ')})`
              : ''
          }`,
          ...critique.defects.slice(0, 3).map((d) => `Critic: ${d}`),
          ...judgesSummary(geometry, critique.score),
        ];
      }
    } catch (err) {
      log.warn('[AgentOrchestrator] Visual critique skipped', String(err));
    }
  }

  // ── JUDGE 3 — the deterministic solver, now under the compiler rule: its
  // clamps/snaps are only kept if the constraint graph is no worse than the
  // pre-solve state (the constraint graph outranks the grid).
  const constraints = deriveDesignConstraints(graphOf(variant.layers), variant.layers);
  const preViolations = validateDesignConstraints(variant.layers, constraints, canvasSize).length;
  try {
    const solved = solveDesignLayers(variant.layers, {
      width: canvasSize.width,
      height: canvasSize.height,
      background: (variant as any).backgroundColor,
    });
    const postViolations = validateDesignConstraints(solved.layers, constraints, canvasSize).length;
    if (postViolations <= preViolations) {
      variant.layers = solved.layers;
      if (solved.fixes.length > 0) {
        variant.criticFeedback = [...(variant.criticFeedback || []), ...solved.fixes.slice(0, 4).map((f) => f.message)];
      }
    } else {
      log.warn('[AgentOrchestrator] Solver output rejected (breaks constraints); keeping repaired state');
      variant.criticFeedback = [
        ...(variant.criticFeedback || []),
        'Solver clamp rejected: would break a bound constraint (constraint graph outranks the grid)',
      ];
    }
  } catch (err) {
    log.warn('[AgentOrchestrator] Solver gate failed', String(err));
  }

  enforceTextFidelity(variant, intent);
  try {
    const finalFit = fitAndMeasureTypographyLayers(variant.layers, canvasSize);
    const finalRectified = rectifyLayoutGrid(finalFit.layers, canvasSize);
    variant.layers = finalRectified.layers;
  } catch (err) {
    log.warn('[AgentOrchestrator] Final typography fit & LayoutRectifier pass skipped', String(err));
  }

  // Final KDAB 20-dimension rubric audit (Judge 4): records a deterministic
  // 200-point agency benchmark score and "Would a Senior Designer Ship This?" verdict.
  try {
    const requiredPhrases = (intent.match(/["']([^"']{3,80})["']/g) || [])
      .map((s) => s.replace(/["']/g, '').trim())
      .filter((s) => s.length > 2)
      .slice(0, 3);
    const kdab = evaluateVariantOnKDAB(variant, {
      id: 'LIVE',
      category: 'Live Brief',
      title: variant.themeIdea || 'Live Design',
      prompt: intent,
      canvasSize,
      requiredPhrases,
    });
    variant.kdabScore = kdab.totalScore;
    variant.kdabClassification = kdab.classification;
    variant.kdabShip = kdab.shipVerdict;
    variant.performanceScore = Math.max(variant.performanceScore ?? 0, Math.round(kdab.totalScore / 2));
    variant.criticFeedback = [
      ...(variant.criticFeedback || []),
      `KDAB rubric: ${kdab.totalScore}/200 (${kdab.classification}) — Ship: ${kdab.shipVerdict}`,
    ];
  } catch (err) {
    log.warn('[AgentOrchestrator] KDAB rubric evaluation skipped', String(err));
  }

  // Judge 5 — Independent Engineering Quality Index (EQI), CQI & Creative Rationale
  // Deduplicated: reuse 5-dimension rubric when Judge 2 Vision Critic already evaluated & refined it.
  try {
    let finalRubricDimensions = visionCritiqueRubric;
    let finalRubricOverall = visionCritiqueScore;
    if (!finalRubricDimensions) {
      const rubricEval = scoreDesignAestheticRubric(variant.layers, canvasSize, variant.backgroundColor || '#0E1015');
      if (rubricEval.needsTargetedRefinement) {
        const refined = applyRubricTargetedRefinement(variant.layers, rubricEval);
        if (refined.appliedCount > 0) {
          variant.layers = refined.layers;
          variant.criticFeedback = [
            ...(variant.criticFeedback || []),
            formatCreativeDirectorNarration('rubric_refinement', {
              weakDimension: rubricEval.weakestDimension,
              score: rubricEval.dimensions[rubricEval.weakestDimension],
            }),
          ];
        }
      }
      const postEval = scoreDesignAestheticRubric(variant.layers, canvasSize, variant.backgroundColor || '#0E1015');
      finalRubricDimensions = postEval.dimensions;
      finalRubricOverall = postEval.overallScore;
      variant.criticFeedback = [...(variant.criticFeedback || []), postEval.summary];
    }
    variant.aestheticRubric = finalRubricDimensions;
    variant.creativeRationale = buildCreativeRationale({
      layers: variant.layers,
      canvasSize,
      paletteRoles: variant.artDirectionSummary?.paletteRoles,
      artDirectionMode: variant.artDirectionMode,
      rubricScore: finalRubricOverall || undefined,
    });

    const eqi = evaluateEngineeringQualityIndex(variant.layers, canvasSize, assetInspection);
    const cqi = evaluateCreativeQualityIndex(intent, variant.layers, canvasSize);
    variant.eqiScore = eqi.overallScore;
    variant.eqiPassed = eqi.passed;
    variant.cqiScore = cqi.averageScore;
    variant.cqiPassed = cqi.passed;
    variant.criticFeedback = [
      ...(variant.criticFeedback || []),
      `EQI: ${eqi.overallScore}/100 (${eqi.passed ? 'PASS' : 'NEEDS REVIEW'}) | CQI: ${cqi.averageScore}/5.0 (${cqi.passed ? 'PASS' : 'NEEDS REVIEW'})`,
    ];
  } catch (err) {
    log.warn('[AgentOrchestrator] EQI/CQI/Rubric evaluation skipped', String(err));
  }
}

/**
 * Unified draft stage. Always returns at least the procedural variants
 * (Pathway A); prepends an art-directed blueprint variant (Pathway B)
 * when the planner succeeds. Every variant leaves through the same
 * polish gate: VLM visual critique + deterministic solver + text fidelity.
 */
const HUMAN_OR_CUSTOM_SUBJECT_RE =
  /\b(person|people|portrait|woman|man|girl|boy|model|host|speaker|singer|artist|dj\s+photo|ceo|founder|team|crowd|audience|face|selfie|hand\s+holding|my\s+product|uploaded|photo\s+of\s+a\s+person)\b/i;

/**
 * Grounds eligible `generated-image` cutout/prop blueprint slots with high-confidence,
 * pre-rendered Nano Banana 3 transparent WebP 3D cutouts from Kreathief's 440-asset library.
 * Skips backgrounds, human portraits, and low-confidence matches, and deduplicates across
 * parallel directions via `usedAssetIds` so each direction gets a distinct cutout.
 */
export function groundBlueprintLayersWithNb3Cutouts(
  blueprint: DesignBlueprint,
  intent: string,
  usedAssetIds: Set<string> = new Set()
): Map<string, string> {
  const preHydrated = new Map<string, string>();
  if (!blueprint || !Array.isArray(blueprint.layers)) {
    return preHydrated;
  }

  for (const layer of blueprint.layers) {
    if (layer.type !== 'generated-image') {
      continue;
    }
    if (layer.role === 'background') {
      continue;
    }
    const rawPrompt = String(layer.properties?.prompt || '').trim();
    const combinedQuery = `${layer.name || ''} ${rawPrompt}`.trim();
    if (!combinedQuery) {
      continue;
    }
    // Never substitute human portraits, faces, or explicit custom user photos with 3D props
    if (HUMAN_OR_CUSTOM_SUBJECT_RE.test(combinedQuery) || HUMAN_OR_CUSTOM_SUBJECT_RE.test(intent)) {
      continue;
    }

    const candidates = searchLocalNb3CutoutsScored(`${combinedQuery} ${intent}`, 12);
    const best = candidates.find((c) => !usedAssetIds.has(c.hit.id) && c.score >= 42 && c.matchedTokens >= 2);
    if (best) {
      usedAssetIds.add(best.hit.id);
      preHydrated.set(layer.id, best.hit.src);
      log.info('[AgentOrchestrator] Grounded blueprint slot with pre-rendered NB3 3D cutout', {
        layerId: layer.id,
        layerName: layer.name,
        assetId: best.hit.id,
        score: best.score,
      });
    }
  }

  return preHydrated;
}

export async function draftAgentVariants(
  intent: string,
  canvasSize: { width: number; height: number },
  strategy?: any,
  options: DraftStageOptions = { plan: 'free' }
): Promise<AgentVariant[]> {
  const baseStrategyContext = strategy ? buildStrategyContext(strategy, intent) : undefined;
  const brandDnaClause = options.activeBrandKit ? buildStrictBrandDnaPromptClause(options.activeBrandKit) : '';
  const strategyContext = [baseStrategyContext, brandDnaClause].filter(Boolean).join('\n\n') || undefined;

  // Generate 3 genuinely divergent art directions on Pro/paid plans (2 on free plan to keep latency & credits lean).
  const singleDirBenchmark =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.localStorage?.getItem('kreathief_benchmark_single_direction') === '1';
      } catch {
        return false;
      }
    })();
  const directionBudget = singleDirBenchmark ? 1 : options.plan === 'free' ? 2 : 3;
  const useDivergentVariety = isDivergentVarietyEnabled(options.enableDivergentVariety);
  let dynamicDirections: ResolvedCreativeDirection[];

  const sessionHints = useDivergentVariety ? getSessionExclusionHints(6) : null;

  if (useDivergentVariety) {
    // Change #1 (Idea before layout) + Change #7 (Session originality guard):
    // Brainstorm 8 distinct visual metaphors, penalize repeats from this session, keep the 3 most different.
    const ideation = await generateDivergentConcepts(intent, {
      selectCount: directionBudget,
      signal: options.signal,
      avoidBackgroundHexes: sessionHints?.recentBackgroundHexes,
      avoidDisplayFonts: sessionHints?.recentDisplayFonts,
      avoidArchetypes: sessionHints?.recentArchetypes,
    });
    log.info('[AgentOrchestrator] Divergent 8->3 ideation complete', {
      source: ideation.source,
      candidates: ideation.allCandidates.length,
      selected: ideation.selectedTop3.length,
      avgPairwiseDistance: ideation.averagePairwiseDistance,
      rejectedNearDuplicates: ideation.rejectedNearDuplicates,
      sessionOriginalityScores: ideation.selectedTop3.map(
        (c) =>
          computeSessionOriginalityScore({
            backgroundHex: c.paletteHex?.[0] || '',
            displayFont: c.displayFont,
            archetype: c.compositionArchetype,
            visualMetaphor: c.visualMetaphor,
          }).score
      ),
    });
    ideation.selectedTop3.forEach((c) => {
      recordSessionDesignOutcome({
        id: c.id,
        backgroundHex: c.paletteHex?.[0] || '',
        displayFont: c.displayFont,
        archetype: c.compositionArchetype,
        visualMetaphor: c.visualMetaphor,
        exemplarIds: c.referenceExemplarIds || [],
      });
    });
    dynamicDirections = ideation.selectedTop3.map((concept, idx) => {
      const mappedMode: ArtDirectionArchetypeId =
        concept.compositionArchetype === 'type-behind-subject' ||
        concept.compositionArchetype === 'edge-cropped-brutalist' ||
        concept.compositionArchetype === 'diagonal-price-burst'
          ? 'kinetic-poster'
          : concept.compositionArchetype === 'oversized-kpi-grid' ||
              concept.compositionArchetype === 'bento-telemetry-cards' ||
              concept.compositionArchetype === 'architectural-split-60-40'
            ? 'swiss-grid'
            : 'editorial-photo';
      return {
        summary: concept.title,
        brief: conceptToDirectionBrief(concept, idx, ideation.lockedFacts),
        imagePrompt: concept.focalSubjectPrompt || `${intent}. ${concept.visualMetaphor}. Studio quality, no text.`,
        artDirectionMode: mappedMode,
        depthDecision: {
          needsDepth: concept.compositionArchetype === 'type-behind-subject',
          mode: concept.compositionArchetype === 'type-behind-subject' ? 'cutout-over-masthead' : 'flat-stage',
          reason: `Divergent concept (${concept.compositionArchetype}) layout rule.`,
        },
      };
    });
  } else {
    dynamicDirections = resolveDynamicCreativeDirections(intent, strategy, canvasSize).slice(0, directionBudget);
  }

  options.onProgress?.(
    'planning',
    formatCreativeDirectorNarration('layout_architecture', {
      directionName: dynamicDirections.map((d) => d.summary).join(' / '),
    })
  );

  // Phase 5 #4: Progressive Canvas Assembly — immediately stage ground, typography hierarchy,
  // and shimmer placeholder within milliseconds so the user sees zero blank waiting.
  if (options.onStreamingVariant) {
    const progressive = buildProgressiveCanvasSkeleton(intent, canvasSize);
    options.onStreamingVariant({
      id: `prog_${uuidv4().slice(0, 6)}`,
      themeIdea: dynamicDirections[0]?.summary || 'Progressive Artboard',
      layers: progressive.layers,
      width: canvasSize.width,
      height: canvasSize.height,
      backgroundColor: progressive.backgroundColor,
      source: 'procedural',
    });
  }

  const usedNb3AssetIds = new Set<string>();

  // Sprint 4: Adobe Accordion Top-Down Studio Masterpiece Mode (runs in parallel when triggered on paid plans)
  const masterpiecePromise: Promise<AgentVariant | null> = shouldUseStudioMasterpieceMode(
    intent,
    options.plan,
    options.mode
  )
    ? generateStudioMasterpieceVariant({
        prompt: intent,
        canvasSize,
        plan: options.plan,
        activeBrandKit: options.activeBrandKit,
        onProgress: (stage, msg) => options.onProgress?.(stage, msg),
      }).catch((err) => {
        log.warn('[AgentOrchestrator] Studio Masterpiece parallel branch skipped', err);
        return null;
      })
    : Promise.resolve(null);

  // Pre-assign non-overlapping rotated exemplar exclusions across parallel directions + recent session history
  const rotatedExcludeSets: string[][] = [];
  if (useDivergentVariety) {
    const usedIds: string[] = [...(sessionHints?.recentExemplarIds || [])];
    for (let i = 0; i < dynamicDirections.length; i++) {
      rotatedExcludeSets.push([...usedIds]);
      const picked = selectRotatedExemplars(intent, 2, usedIds);
      picked.forEach((p) => usedIds.push(p.id));
    }
  }

  const blueprintResults = await Promise.allSettled(
    dynamicDirections.map(async (direction, dirIdx) => {
      const rawBlueprint = await generateDesignBlueprint(
        intent,
        canvasSize.width,
        canvasSize.height,
        strategyContext,
        direction.brief,
        useDivergentVariety
          ? {
              enableDivergentVariety: true,
              rotatedExemplarExcludeIds: rotatedExcludeSets[dirIdx] || [],
            }
          : undefined
      );
      const sanitized = sanitizeBlueprint(rawBlueprint, canvasSize);
      if (!sanitized) {
        throw new Error(`Blueprint direction ${dirIdx + 1} failed sanitization`);
      }

      // Ground 3D cutout/prop slots directly from all 1,307+ live Supabase + NB3 3D cutouts
      const preHydratedAssets = await groundBlueprintWithLiveSupabase3DCutouts(sanitized, intent, usedNb3AssetIds);

      // Stream initial skeleton (background, shapes, and live typography) immediately
      const streamAssets = new Map<string, string>(preHydratedAssets);
      const buildStreamingLayers = () =>
        sanitized.layers
          .slice()
          .sort((a, b) => a.zIndex - b.zIndex)
          .map((bl) => convertBlueprintLayerToCanvasLayer(bl, streamAssets.get(bl.id)));

      const streamVariantId = `stream_${dirIdx}_${uuidv4().slice(0, 6)}`;
      if (options.onStreamingVariant) {
        // Stream Live Layer-by-Layer Canvas Assembly (Item 26): backdrop -> grid rules -> typography -> cutouts
        const fullOrderedLayers = buildStreamingLayers();
        const stages = buildLayerAssemblyStages(fullOrderedLayers, canvasSize);
        const revealedIds = new Set<string>();
        for (let stageIdx = 0; stageIdx < stages.length; stageIdx += 1) {
          const stage = stages[stageIdx]!;
          options.onProgress?.('planning', stage.stageLabel, stageIdx + 1, stages.length);
          for (const layer of stage.layers) {
            revealedIds.add(layer.id);
          }
          const stageSnapshot = fullOrderedLayers.filter((l) => revealedIds.has(l.id));
          const stageVariant = blueprintToVariant(sanitized, stageSnapshot, streamAssets, intent, canvasSize);
          stageVariant.id = streamVariantId;
          options.onStreamingVariant(stageVariant);
        }
      }

      const processed = await processDesignBlueprint(sanitized, {
        preHydratedAssets,
        onAssetGenerated: (layerId, imageUrl) => {
          streamAssets.set(layerId, imageUrl);
          if (options.onStreamingVariant) {
            const hydratedVariant = blueprintToVariant(
              sanitized,
              buildStreamingLayers(),
              streamAssets,
              intent,
              canvasSize
            );
            hydratedVariant.id = streamVariantId;
            options.onStreamingVariant(hydratedVariant);
          }
        },
        onProgress: (current, total, layerName) =>
          options.onProgress?.(
            'assets',
            `${direction.summary}: Rendering AI asset "${layerName}" (${current}/${total})...`,
            current,
            total
          ),
      });

      const finalVariant = blueprintToVariant(
        sanitized,
        processed.layers,
        processed.generatedAssets,
        intent,
        canvasSize
      );
      finalVariant.id = streamVariantId;
      finalVariant.artDirectionMode = direction.artDirectionMode;
      return finalVariant;
    })
  );

  const blueprintVariants = blueprintResults
    .filter((r): r is PromiseFulfilledResult<AgentVariant> => r.status === 'fulfilled')
    .map((r) => r.value);

  if (blueprintVariants.length > 0) {
    log.info(`[AgentOrchestrator] Generated ${blueprintVariants.length} bespoke AI blueprint variants`);
  }

  let variants: AgentVariant[] = [...blueprintVariants];

  if (variants.length === 0) {
    // Retry once on the primary direction instead of silently substituting canned offline templates.
    options.onProgress?.('planning', 'Retrying AI blueprint generation...');
    try {
      const retryDirection = dynamicDirections[0];
      const retryRaw = await generateDesignBlueprint(
        intent,
        canvasSize.width,
        canvasSize.height,
        strategyContext,
        retryDirection?.brief
      );
      const retrySanitized = sanitizeBlueprint(retryRaw, canvasSize);
      if (retrySanitized) {
        const retryPreHydrated = await groundBlueprintWithLiveSupabase3DCutouts(
          retrySanitized,
          intent,
          usedNb3AssetIds
        );
        const retryProcessed = await processDesignBlueprint(retrySanitized, {
          preHydratedAssets: retryPreHydrated,
          onProgress: (current, total, layerName) =>
            options.onProgress?.(
              'assets',
              `${retryDirection?.summary || 'AI Direction'}: Rendering AI asset "${layerName}" (${current}/${total})...`,
              current,
              total
            ),
        });
        variants = [
          blueprintToVariant(retrySanitized, retryProcessed.layers, retryProcessed.generatedAssets, intent, canvasSize),
        ];
      }
    } catch (retryErr) {
      log.error('[AgentOrchestrator] AI blueprint retry failed', retryErr);
    }
  }

  const masterpieceVariant = await masterpiecePromise;
  if (masterpieceVariant) {
    variants = [masterpieceVariant, ...variants];
  }

  if (variants.length === 0) {
    const firstRejection = blueprintResults.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    const reasonMsg = String(firstRejection?.reason?.message || firstRejection?.reason || '');
    if (/401|API_KEY_INVALID|valid API key|\.env\.local|OPENROUTER_API_KEY/i.test(reasonMsg)) {
      throw new Error(
        'Local AI API key is missing or invalid in .env.local. Add a valid OPENROUTER_API_KEY (or GEMINI_API_KEY) to .env.local and restart pnpm run dev, or test live on https://kreathief.com.'
      );
    }
    throw new Error('AI design generation is temporarily unavailable. Please retry in a moment.');
  }

  await polishAll(variants, intent, canvasSize, options);

  // Automatic Post-Generation Overlap, Safe-Zone, WCAG Contrast Critic + Requirement Ledger L1 Lock
  const turnLedger = buildRequirementLedger(intent, [], options.activeBrandKit);
  for (const variant of variants) {
    const ledgerChecked = enforceLedgerOnLayers(variant.layers, turnLedger, {
      width: variant.width || canvasSize.width,
      height: variant.height || canvasSize.height,
    });
    const critiqued = runPostGenerationDesignCritic({
      id: variant.id,
      name: variant.themeIdea,
      x: 0,
      y: 0,
      width: variant.width || canvasSize.width,
      height: variant.height || canvasSize.height,
      backgroundColor: variant.backgroundColor || '#0B0D14',
      layers: ledgerChecked.layers,
    });
    variant.layers = critiqued.artboard.layers;
    // Re-score Engineering Quality Index AFTER final post-generation critic repairs so the displayed QA badge is 100% honest
    const finalEqi = evaluateEngineeringQualityIndex(variant.layers, {
      width: variant.width || canvasSize.width,
      height: variant.height || canvasSize.height,
    });
    variant.eqiScore = finalEqi.overallScore;
    const attn = analyzeArtboardAttention({
      width: variant.width || canvasSize.width,
      height: variant.height || canvasSize.height,
      backgroundColor: variant.backgroundColor || '#0B0D14',
      layers: variant.layers,
    });
    const attentionNote = `Attention Clarity: ${attn.clarityScore}/100 (${attn.clarityGrade}) | Headline ${attn.headlineAttentionPct}%`;
    variant.criticFeedback = [
      ...(variant.criticFeedback || []),
      ...ledgerChecked.notes,
      ...critiqued.report.notes,
      attentionNote,
    ];
  }

  // Rank variants so the highest-quality, best-critic-scored direction appears first
  variants.sort((a, b) => {
    const scoreA = (a.performanceScore ?? 0) + (a.eqiScore ?? 0) + (a.source === 'blueprint' ? 10 : 0);
    const scoreB = (b.performanceScore ?? 0) + (b.eqiScore ?? 0) + (b.source === 'blueprint' ? 10 : 0);
    return scoreB - scoreA;
  });

  return variants;
}

async function polishAll(
  variants: AgentVariant[],
  intent: string,
  canvasSize: { width: number; height: number },
  options: DraftStageOptions
): Promise<void> {
  const paid = options.plan !== 'free';
  options.onProgress?.('critique', formatCreativeDirectorNarration('vision_critique'));
  // Parallel execution across variants bounded by 2.5s plateau timeout per pass
  const polishJobs = variants.map(async (variant) => {
    if (options.signal?.aborted) {
      return;
    }
    const passes = variant.source === 'blueprint' ? (paid ? 2 : 1) : 1;
    await polishVariantLayers(
      variant,
      intent,
      canvasSize,
      passes,
      options.strategy,
      false,
      options.signal,
      options.activeBrandKit
    );
  });
  await Promise.allSettled(polishJobs);
}

/**
 * Edit-in-place design intelligence (KDAB KT-051..KT-056): instead of
 * generating a NEW design, transform the one the user already has.
 * Command → multi-variable transformation over the Design Intent Graph,
 * optional intent-preserving recomposition, then the same critic + solver
 * + text-fidelity gate as generation. Layer ids are preserved so applying
 * the result merges into the existing artboard as an edit (undo-able).
 * Returns null when the command is not an in-place edit command.
 */
export async function transformExistingDesign(
  intent: string,
  existingLayers: Layer[],
  canvasSize: { width: number; height: number },
  options: { plan: string; strategy?: any; onProgress?: (stage: DraftProgressStage, message: string) => void } = {
    plan: 'free',
  }
): Promise<AgentVariant | null> {
  const plan = planDesignCommand(intent, canvasSize);
  if (!plan.transformation && !plan.relayoutTo) {
    return null; // not an executable in-place edit on its own
  }
  if (existingLayers.length < 2) {
    return null; // nothing to edit
  }

  const { protectedRoles } = intentContextFor(existingLayers, canvasSize, intent, options.strategy);
  plan.protectedRoles = [...new Set([...(plan.protectedRoles || []), ...protectedRoles])];

  options.onProgress?.(
    'critique',
    plan.transformation
      ? `Applying the “${plan.transformation}” treatment to your design (protecting: ${plan.protectedRoles.length ? plan.protectedRoles.join(', ') : 'locked layers only'})...`
      : 'Recomposing your design for the new format...'
  );

  const applied = applyDesignCommand(existingLayers, intent, canvasSize, plan, options.strategy);
  const size = plan.relayoutTo || canvasSize;

  const variant: AgentVariant = {
    id: uuidv4(),
    themeIdea: `Edit: ${plan.transformation ? `${plan.transformation} treatment` : 'recomposition'}${plan.relayoutTo ? ` → ${plan.relayoutTo.width}×${plan.relayoutTo.height}` : ''}`,
    layers: applied.layers,
    width: size.width,
    height: size.height,
    source: 'transformed',
    criticFeedback: [...applied.changes],
  };

  // Full quality loop: critic sees the edited render, solver guarantees craft.
  // Transformation already executed above — never apply it twice.
  const paid = options.plan !== 'free';
  await polishVariantLayers(variant, intent, size, paid ? 2 : 1, options.strategy, true);
  return variant;
}
