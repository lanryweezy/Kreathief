import { v4 as uuidv4 } from '../utils/uuid';
import { useStore } from '../store/useStore';
import { callOpenRouterWithTools, type OpenRouterToolCall } from './geminiService';
import {
  executeStudioTool,
  getStudioToolLabel,
  selectOpenRouterToolsForIntent,
  type StudioToolExecutionOutcome,
} from './studioToolRegistry';
import { formatBrandKitPromptDigest } from './brandGuardrailsEngine';
import { runVisualCritiqueLoop } from './visualCriticService';
import {
  detectEditAmbiguity,
  extractNegativeConstraints,
  inferChannelFraming,
  inferDesignGoal,
} from './preFlightBriefEngine';
import {
  enforceFactPreservationGuardrail,
  formatPhase3CopyBrandDirective,
  generateCopyAbAlternatives,
  loadPersistentTasteMemory,
  recordTasteSignalFromPrompt,
  resolveOptInBrandKit,
} from './copyBrandIntelligenceEngine';
import { buildProactiveNextStepChips } from './visionUxCoachingEngine';
import {
  autoReflowSiblingsAfterTextEdit,
  bindMentionTargetsToToolArgs,
  buildSpatialLayerTreeSnapshot,
  classifyToolFailureAndPlanRecovery,
  enforceSpatialPinScope,
  planAutonomousToolChain,
} from './canvasSurgeryEngine';
import { safeParseJSON } from '../utils/errorHandling';
import { buildToolFailureRecoveryHint } from './agentSuperpowers';
import { formatMasterSkillDirective, matchMasterDesignSkill } from './masterDesignSkills';
import { format2027TrendDirective, match2027TrendWorkflow } from './trendWorkflows2027';
import { log } from '../utils/log';
import { buildDesignIntentGraph } from './designIntentGraph';
import { extractProtectedRoles } from './semanticTransformation';
import { getSelectedAiModel } from './aiModelRegistry';
import { getStyleById } from './designStyleDatabase';
import { renderLayersToDataUrl } from '../utils/designSnapshot';
import type { AgentToolStep, Artboard, BrandKit, Layer, SpatialPin } from '../types';
import type { CopilotAgentRunOptions, CopilotStreamCallbacks, CopilotTurnResult } from './copilot/copilotTypes';
import {
  collectAgentDesignViolations,
  countHardViolations,
  formatDesignLintFeedback,
  type DesignLintViolation,
} from './aiDirector/agentDesignLint';
import {
  PROPOSE_PLAN_TOOL,
  buildDeterministicAgentPlan,
  formatApprovedPlanDirective,
  normalizeAgentPlanArgs,
  shouldProposeAgentPlan,
  type AgentPlan,
} from './aiDirector/agentPlanMode';
import { computeAgentChangeSet } from '../utils/agentChangeSet';
import { formatStudioRulesForPrompt, mergeStudioRules } from './aiDirector/studioRulesEngine';
import { runBestOfNExploration, shouldRunBestOfN } from './aiDirector/bestOfNDirector';
import { buildCacheableSystemPrompt, selectModelForAgentTask } from './aiDirector/modelRouter';

const MAX_REACT_STEPS = 10;
const MAX_PLAN_REACT_STEPS = 16;
const MAX_LINT_GATE_RETRIES = 2;
const PARALLEL_READ_TOOLS = new Set([
  'inspect_canvas',
  'search_stock_photos',
  'search_vector_icons',
  'search_studio_3d_assets',
]);

export interface ParsedLayerMention {
  token: string;
  layerId: string;
  layerName: string;
  layerType: string;
}

export interface ParsedCanvasMentions {
  cleanPrompt: string;
  matchedLayers: ParsedLayerMention[];
  matchedArtboards: Array<{ token: string; artboardId: string; artboardName: string }>;
  matchedBrandKits: Array<{ token: string; brandKitId: string; brandKitName: string }>;
}

/**
 * Extracts @Layer, @Artboard, and @BrandKit mentions from a user prompt and resolves
 * them against the live workspace state.
 */
export function parseCanvasMentions(
  prompt: string,
  artboard: Artboard | null,
  allArtboards: Artboard[] = [],
  brandKits: BrandKit[] = []
): ParsedCanvasMentions {
  if (!prompt) {
    return { cleanPrompt: prompt, matchedLayers: [], matchedArtboards: [], matchedBrandKits: [] };
  }

  const mentionRegex = /@"([^"]{1,60})"|@([A-Za-z0-9_-]{2,40})/g;
  const matchedLayers: ParsedLayerMention[] = [];
  const matchedArtboards: Array<{ token: string; artboardId: string; artboardName: string }> = [];
  const matchedBrandKits: Array<{ token: string; brandKitId: string; brandKitName: string }> = [];
  const seenLayerIds = new Set<string>();
  const seenBoardIds = new Set<string>();
  const seenKitIds = new Set<string>();

  let match: RegExpExecArray | null;
  while ((match = mentionRegex.exec(prompt)) !== null) {
    const rawName = (match[1] || match[2] || '').trim();
    if (!rawName) {
      continue;
    }
    const lower = rawName.toLowerCase();
    const normalized = lower.replace(/[_-]+/g, ' ');

    if (artboard && Array.isArray(artboard.layers)) {
      const hit: Layer | undefined =
        artboard.layers.find((l) => l.id.toLowerCase() === lower) ||
        artboard.layers.find(
          (l) => (l.name || '').toLowerCase() === lower || (l.name || '').toLowerCase() === normalized
        ) ||
        artboard.layers.find(
          (l) =>
            (l.name || '').toLowerCase().startsWith(normalized) ||
            (l.name || '').toLowerCase().replace(/\s+/g, '') === lower.replace(/\s+/g, '')
        ) ||
        artboard.layers.find((l) => (l.name || '').toLowerCase().includes(normalized)) ||
        artboard.layers.find(
          (l) =>
            l.type === 'text' &&
            String((l as any).text || '')
              .toLowerCase()
              .includes(normalized)
        );

      if (hit && !seenLayerIds.has(hit.id)) {
        seenLayerIds.add(hit.id);
        matchedLayers.push({
          token: match[0],
          layerId: hit.id,
          layerName: hit.name || hit.type,
          layerType: hit.type,
        });
        continue;
      }
    }

    const kitHit = brandKits.find(
      (bk) =>
        bk.id.toLowerCase() === lower ||
        bk.name.toLowerCase() === normalized ||
        bk.name.toLowerCase().includes(normalized)
    );
    if (kitHit && !seenKitIds.has(kitHit.id)) {
      seenKitIds.add(kitHit.id);
      matchedBrandKits.push({ token: match[0], brandKitId: kitHit.id, brandKitName: kitHit.name });
      continue;
    }

    const boardHit = allArtboards.find(
      (ab) =>
        ab.id.toLowerCase() === lower ||
        (ab.name || '').toLowerCase() === normalized ||
        (ab.name || '').toLowerCase().includes(normalized)
    );
    if (boardHit && !seenBoardIds.has(boardHit.id)) {
      seenBoardIds.add(boardHit.id);
      matchedArtboards.push({ token: match[0], artboardId: boardHit.id, artboardName: boardHit.name || boardHit.id });
    }
  }

  return { cleanPrompt: prompt, matchedLayers, matchedArtboards, matchedBrandKits };
}

export function parseLayerMentions(
  prompt: string,
  artboard: Artboard | null
): { cleanPrompt: string; matchedLayers: ParsedLayerMention[] } {
  const res = parseCanvasMentions(prompt, artboard);
  return { cleanPrompt: res.cleanPrompt, matchedLayers: res.matchedLayers };
}

const RUNTIME_STATIC_SYSTEM_PREFIX = `You are Kreathief Creative Director -- an expert graphic designer executing surgical edits directly on a live multi-layer vector and raster canvas.

CORE OPERATING RULES:
1. INSPECT BEFORE MUTATING: If a live canvas snapshot is attached, examine it first for subject/face placement, visual clutter, spacing, and real contrast. Identify exact target layer IDs before calling any mutating tool.
2. SURGICAL PRECISION OVER CHURN: Change ONLY what the user asked for (plus dependent contrast/alignment fixes). Never restyle untouched layers, never break protected roles, and never invent business facts (prices, dates, phone numbers, addresses, URLs). Never violate anything under NEVER USE / REJECTED.
3. ANTI-SLOP CRAFT:
   - Hierarchy: Display headline 2.5x-4.5x larger than body; max 2 font families per artboard.
   - Restraint: Prefer removing clutter over adding decorative shapes, glow orbs, or chunky rounded boxes behind text.
   - Legibility: >= 4.5:1 body contrast, >= 3:1 headline contrast. Over busy photos, move text to a quiet quadrant or use a subtle directional gradient scrim rather than an opaque rounded box.
   - Copy: Crisp, human, brief-specific copy. Never use AI cliches ("Elevate", "Unleash", "Unlock", "Seamless", "Experience the future", "Crafted with passion", "Discover more").
4. ASSET COST & QUALITY DISCIPLINE:
   - For 3D objects, characters, props, food, streetwear, cultural icons, or product podiums, call \`search_studio_3d_assets\` + \`add_studio_3d_asset\` FIRST (instant, transparent, 0 credits) before spending credits on \`generate_image_asset\`.
   - Never ask an image generator to render text; always use live editable text layers.
   - Rely on your attached tool schemas to pick the exact specialist tool (2027 trend workflows, master art direction, relighting/3D angle turns, typography fitting, safe zones, multi-artboard sync, undo/redo).
5. TOOL DISCIPLINE & VERIFICATION:
   - Execute immediately when intent is clear; call \`ask_clarifying_questions\` only when target or critical copy is genuinely ambiguous.
   - Treat every HARD \`designLint\` violation returned by a tool as a failing build: repair overlaps, clipping, contrast, and Studio Rules before concluding.
   - After major color, layout, or typography edits, verify legibility (\`audit_and_fix_contrast\` or \`fix_layout_and_safe_zones\`).
6. CLOSING RESPONSE: Summarize exact canvas changes in 1 to 3 crisp sentences. Plain professional text only (no emojis, no raw JSON, no fluff).`;

export function buildRuntimeSystemPromptParts(
  userPrompt: string,
  spatialPin?: SpatialPin | null,
  mentions?: ParsedCanvasMentions
): { staticPrefix: string; dynamicContext: string } {
  const state = useStore.getState();
  const activeArtboard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
  const selectedIds = new Set(state.selectedLayerIds || []);

  const artboardLines: string[] = [];
  if (activeArtboard) {
    artboardLines.push(
      `ACTIVE ARTBOARD: "${activeArtboard.name || 'Main Artboard'}" (${activeArtboard.width}x${activeArtboard.height}px, background: ${(activeArtboard as any).backgroundColor || state.canvasBackgroundColor || '#ffffff'})`
    );
    artboardLines.push(`TOTAL ARTBOARDS IN PROJECT: ${state.artboards.length}`);
    if (state.artboards.length > 1) {
      artboardLines.push(
        `ALL ARTBOARDS: ${state.artboards
          .map(
            (ab) =>
              `[${ab.id}] "${ab.name || 'Artboard'}" (${ab.width}x${ab.height}, ${(ab.layers || []).length} layers)${ab.id === activeArtboard.id ? ' [ACTIVE]' : ''}`
          )
          .join(' | ')}`
      );
    }
    artboardLines.push(`LAYERS (${activeArtboard.layers.length}):`);
    activeArtboard.layers.forEach((layer: any, idx: number) => {
      const sel = selectedIds.has(layer.id) ? ' [SELECTED]' : '';
      const base = `  ${idx}. [${layer.id}]${sel} ${layer.type} "${layer.name || layer.type}" (x:${Math.round(layer.x ?? 0)}, y:${Math.round(layer.y ?? 0)}, w:${Math.round(layer.width ?? 0)}, h:${Math.round(layer.height ?? 0)}, opacity:${layer.opacity ?? 1})`;
      if (layer.type === 'text') {
        artboardLines.push(
          `${base} | text="${String(layer.text || '').slice(0, 120)}" | font=${layer.fontFamily} ${layer.fontSize}px w${layer.fontWeight || '400'} | color=${layer.color}`
        );
      } else if (layer.color || layer.fill) {
        artboardLines.push(`${base} | color=${layer.color || layer.fill}`);
      } else {
        artboardLines.push(base);
      }
    });
  } else {
    artboardLines.push('NO ACTIVE ARTBOARD.');
  }

  let mentionsBlock = '';
  if (mentions?.matchedLayers?.length) {
    mentionsBlock +=
      '\nEXPLICIT @LAYER MENTIONS FROM USER (prioritize these exact IDs):\n' +
      mentions.matchedLayers.map((m) => `- ${m.token} -> [${m.layerId}] "${m.layerName}" (${m.layerType})`).join('\n') +
      '\n';
  }
  if (mentions?.matchedArtboards?.length) {
    mentionsBlock +=
      '\nEXPLICIT @ARTBOARD MENTIONS FROM USER:\n' +
      mentions.matchedArtboards
        .map((m) => `- ${m.token} -> artboard [${m.artboardId}] "${m.artboardName}"`)
        .join('\n') +
      '\n';
  }
  if (mentions?.matchedBrandKits?.length) {
    mentionsBlock +=
      '\nEXPLICIT @BRANDKIT MENTIONS FROM USER (use apply_brand_kit with this brandKitId if requested):\n' +
      mentions.matchedBrandKits
        .map((m) => `- ${m.token} -> brandKit [${m.brandKitId}] "${m.brandKitName}"`)
        .join('\n') +
      '\n';
  }

  const lassoPoints = (state as any).lassoPoints;
  let lassoBlock = '';
  if (Array.isArray(lassoPoints) && lassoPoints.length >= 3) {
    const xs = lassoPoints.map((p: any) => Number(p.x) || 0);
    const ys = lassoPoints.map((p: any) => Number(p.y) || 0);
    const minX = Math.round(Math.min(...xs));
    const minY = Math.round(Math.min(...ys));
    const maxX = Math.round(Math.max(...xs));
    const maxY = Math.round(Math.max(...ys));
    lassoBlock = `\nACTIVE LASSO / REGION SELECTION ON CANVAS:\n- Bounding Region: x:${minX}..${maxX}, y:${minY}..${maxY} (${maxX - minX}x${maxY - minY}px)\n- Apply localized edits or inpainting strictly inside or anchored to this region.\n`;
  }

  let pinBlock = '';
  if (spatialPin) {
    pinBlock = `\nACTIVE SPATIAL PIN ON CANVAS:\n- Coordinates: (x: ${spatialPin.x}px, y: ${spatialPin.y}px)\n- Zone: ${spatialPin.zoneSummary}\n${
      spatialPin.targetLayerId
        ? `- Layer directly under pin: [${spatialPin.targetLayerId}]\n`
        : '- Target: Empty canvas area at those coordinates.\n'
    }- Anchor newly created or modified elements at or near (${spatialPin.x}, ${spatialPin.y}).\n`;
  }

  const briefMem = (state as any).creativeBriefMemory;
  let briefBlock = '';
  if (briefMem) {
    const rejected = Array.from(
      new Set([
        ...(Array.isArray(briefMem.rejected_decisions) ? briefMem.rejected_decisions : []),
        ...(Array.isArray(briefMem.negative_constraints) ? briefMem.negative_constraints : []),
      ])
    );
    briefBlock = `\nCREATIVE BRIEF MEMORY:\n- Objective: ${briefMem.objective || 'Unset'}\n- Audience: ${briefMem.audience || 'General'}\n- Direction: ${briefMem.creative_direction || 'Unset'}\n- Palette: ${Array.isArray(briefMem.palette) && briefMem.palette.length ? briefMem.palette.join(', ') : 'Unset'}\n- NEVER USE / REJECTED: ${rejected.length ? rejected.join(' | ') : 'None'}\n`;
  }

  const activeKit = resolveOptInBrandKit({
    brandKits: state.brandKits,
    activeBrandKitId: state.activeBrandKitId,
    useBrandInPrompts: state.useBrandInPrompts,
    explicitMentionedBrandKitId: mentions?.matchedBrandKits?.[0]?.brandKitId,
  });
  const brandBlock = activeKit ? `\n${formatBrandKitPromptDigest(activeKit)}\n` : '';

  const activeStyleId = (state as any).selectedStyleId as string | null | undefined;
  const activeStyle = activeStyleId ? getStyleById(activeStyleId) : undefined;
  const styleBlock = activeStyle
    ? `\nACTIVE 2027 ART DIRECTION STYLE LOCK ("${activeStyle.name}"):
- Tagline: ${activeStyle.tagline}
- Palette: bg=${activeStyle.palette.background}, surface=${activeStyle.palette.surface}, primary=${activeStyle.palette.primary}, accent=${activeStyle.palette.accent}, text=${activeStyle.palette.text}
- Typography: Headline="${activeStyle.typography.headlineFont}" (${activeStyle.typography.headlineWeight}, transform=${activeStyle.typography.textTransform}), Body="${activeStyle.typography.bodyFont}", Accent="${activeStyle.typography.accentFont}"
${activeStyle.artDirection?.recipe?.length ? `- Visual Recipe: ${activeStyle.artDirection.recipe.join(' | ')}\n` : ''}${activeStyle.artDirection?.imagePrompt ? `- Image Prompt DNA: ${activeStyle.artDirection.imagePrompt}\n` : ''}- Honor this style's palette, typography, and visual craft unless the user explicitly overrides it.\n`
    : '';

  const lockedProduct = (state as any).lockedProductReference;
  const productBlock = lockedProduct
    ? `\nLOCKED PRODUCT REFERENCE: "${lockedProduct.name}" -- NEVER stretch, alter packaging labels, or substitute this product.\n`
    : '';

  const spatialSnapshot = buildSpatialLayerTreeSnapshot(activeArtboard || null);
  const spatialTreeBlock = spatialSnapshot ? `\n${spatialSnapshot.digest}\n` : '';
  const chainPlan = planAutonomousToolChain(userPrompt);
  const chainBlock = chainPlan.directive ? `\n${chainPlan.directive}\n` : '';

  const goalProfile = inferDesignGoal(userPrompt);
  const channelProfile = inferChannelFraming(
    userPrompt,
    activeArtboard ? { width: activeArtboard.width, height: activeArtboard.height } : undefined
  );
  const phase3Directive = formatPhase3CopyBrandDirective(userPrompt, {
    activeBrandKit: activeKit,
    tasteMemory: loadPersistentTasteMemory(),
  });
  const matchedMasterSkill = matchMasterDesignSkill(userPrompt);
  const masterSkillBlock = matchedMasterSkill ? `\n${formatMasterSkillDirective(matchedMasterSkill)}\n` : '';
  const matchedTrend2027 = match2027TrendWorkflow(userPrompt);
  const trend2027Block = matchedTrend2027 ? `\n${format2027TrendDirective(matchedTrend2027)}\n` : '';

  const dynamicContext = [
    artboardLines.join('\n'),
    mentionsBlock,
    lassoBlock,
    pinBlock,
    briefBlock,
    brandBlock,
    styleBlock,
    productBlock,
    `GOAL & CHANNEL CONTEXT:\n- Design Goal: ${goalProfile.label} (${goalProfile.readingOrder}, negative space ${goalProfile.negativeSpaceTarget}) -- ${goalProfile.directive}\n- Channel Framing: ${channelProfile.label} -- ${channelProfile.directive}`,
    masterSkillBlock,
    trend2027Block,
    spatialTreeBlock,
    chainBlock,
    phase3Directive,
  ]
    .filter((section) => Boolean(section && section.trim()))
    .join('\n');

  return {
    staticPrefix: RUNTIME_STATIC_SYSTEM_PREFIX,
    dynamicContext,
  };
}

export function buildRuntimeSystemPrompt(
  userPrompt: string,
  spatialPin?: SpatialPin | null,
  mentions?: ParsedCanvasMentions
): string {
  const { staticPrefix, dynamicContext } = buildRuntimeSystemPromptParts(userPrompt, spatialPin, mentions);
  return `${staticPrefix}\n\n${dynamicContext}`;
}

export interface StudioAgentRuntimeOptions extends CopilotAgentRunOptions {
  spatialPin?: SpatialPin | null;
  callbacks?: CopilotStreamCallbacks;
  signal?: AbortSignal;
  model?: string;
  /** Force a plan proposal even for small requests (used by tests and explicit "plan first" UI). */
  forcePlanMode?: boolean;
}

/**
 * Plan Mode: asks the planning model for a structured, read-only plan via a forced
 * `propose_plan` function call, falling back to a deterministic clause-based plan.
 */
async function proposeAgentPlan(
  userPrompt: string,
  board: Artboard | null,
  model: string,
  signal?: AbortSignal
): Promise<AgentPlan> {
  const spatial = buildSpatialLayerTreeSnapshot(board || null);
  const plannerSystem = `You are the Kreathief Art Director in PLAN MODE. Do NOT edit anything yet.
Read the user's request and the current canvas layer tree, then call propose_plan with 2-7 short, ordered, concrete design steps (reference real layer names). Keep it practical for African church, club, food, fashion, real estate, and fintech flyers. Never invent phone numbers, prices, or dates.
${spatial ? spatial.digest : 'Canvas is empty.'}`;
  try {
    const res = await callOpenRouterWithTools({
      messages: [
        { role: 'system', content: plannerSystem },
        { role: 'user', content: userPrompt },
      ],
      tools: [PROPOSE_PLAN_TOOL],
      toolChoice: { type: 'function', function: { name: 'propose_plan' } },
      model,
      temperature: 0.3,
      maxTokens: 900,
      signal,
    });
    const call = (res.tool_calls || []).find((tc) => tc.function?.name === 'propose_plan');
    if (call) {
      const parsed = normalizeAgentPlanArgs(safeParseJSON(call.function.arguments || '{}', {}), userPrompt);
      if (parsed) {
        return parsed;
      }
    }
  } catch (err: any) {
    if (err?.name === 'UserAbortError') {
      throw err;
    }
    log.debug('[StudioAgentRuntime] Plan model unavailable, using deterministic plan', err);
  }
  return buildDeterministicAgentPlan(userPrompt);
}

/**
 * Executes an autonomous multi-step ReAct turn using native OpenRouter function calling
 * backed by the live StudioToolRegistry.
 */
async function captureArtboardVisionSnapshot(board: Artboard | undefined, fallbackBg: string): Promise<string | null> {
  const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  if (isTestEnv || typeof document === 'undefined' || !board || !board.layers || board.layers.length === 0) {
    return null;
  }
  try {
    const snapPromise = renderLayersToDataUrl(board.layers, board.width || 1080, board.height || 1080, {
      maxSide: 512,
      background: (board as any).backgroundColor || fallbackBg || '#0E1015',
    });
    const snap = await Promise.race([
      snapPromise,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ]);
    return typeof snap === 'string' && snap.startsWith('data:image/') ? snap : null;
  } catch {
    return null;
  }
}

export async function runStudioAgentTurn(
  userPrompt: string,
  options: StudioAgentRuntimeOptions = {}
): Promise<CopilotTurnResult> {
  const { spatialPin, callbacks, signal } = options;
  const state = useStore.getState();
  const activeArtboard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0] || null;
  const parsedMentions = parseCanvasMentions(userPrompt, activeArtboard, state.artboards || [], state.brandKits || []);
  const hasExplicitMention =
    parsedMentions.matchedLayers.length > 0 ||
    parsedMentions.matchedArtboards.length > 0 ||
    parsedMentions.matchedBrandKits.length > 0;

  // Constraint & Negative-Preference Extraction (#10) + Phase 3 Persistent Taste Memory (#4)
  const extractedNegatives = extractNegativeConstraints(userPrompt);
  if (extractedNegatives.length > 0) {
    (state as any).updateCreativeBriefMemory?.({ negative_constraints: extractedNegatives });
  }
  recordTasteSignalFromPrompt(userPrompt);
  const turnProtectedRoles = activeArtboard
    ? extractProtectedRoles(
        userPrompt,
        buildDesignIntentGraph(activeArtboard.layers || [], {
          width: activeArtboard.width || 1080,
          height: activeArtboard.height || 1080,
        })
      )
    : [];

  // Ambiguity Detection on Edits (#5): pause and ask WHICH element + HOW on vague multi-layer edits with no selection/pin/@mention
  const editAmbiguity = detectEditAmbiguity(
    userPrompt,
    activeArtboard,
    state.selectedLayerIds || [],
    spatialPin,
    hasExplicitMention
  );
  if (editAmbiguity.isAmbiguous && editAmbiguity.question) {
    callbacks?.onStatus?.('Clarifying target element before editing...');
    return {
      response: editAmbiguity.question,
      didMutate: false,
      needsClarification: true,
      quickReplies: editAmbiguity.quickReplies || [],
    };
  }

  const { staticPrefix, dynamicContext } = buildRuntimeSystemPromptParts(userPrompt, spatialPin, parsedMentions);
  const targetModel = selectModelForAgentTask('execution', options.model || getSelectedAiModel()).model;
  const planningModel = selectModelForAgentTask('planning', targetModel).model;
  const effectiveStudioRules = mergeStudioRules((state as any).workspaceStudioRules, (state as any).projectStudioRules);

  // Best-of-N with Independent Judge (Phase 2, G7): produce 3 parallel candidates, judge cross-model, apply winner + return runner-ups
  const isTestEnvRuntime = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  if (
    activeArtboard &&
    (options.forceBestOfN ||
      (!isTestEnvRuntime && !options.approvedPlan && shouldRunBestOfN(userPrompt, activeArtboard)))
  ) {
    callbacks?.onStatus?.('Generating 3 parallel directions and judging with independent critic...');
    const beforeArtboards = state.artboards || [];
    const bon = await runBestOfNExploration(userPrompt, activeArtboard, {
      studioRules: effectiveStudioRules,
      generatorModel: targetModel,
    });
    const nextArtboards = beforeArtboards.map((ab) =>
      ab.id === activeArtboard.id ? structuredClone(bon.winner.artboard) : ab
    );
    useStore.setState({ artboards: nextArtboards, hasUnsavedChanges: true } as any);
    const changeSet = computeAgentChangeSet(beforeArtboards, nextArtboards);
    return {
      response: bon.summary,
      didMutate: true,
      needsClarification: false,
      changeSet,
      bestOfNCandidates: bon.candidates,
      activeCandidateId: bon.winner.id,
      touchedLayerIds: bon.winner.artboard.layers.map((l) => l.id),
    };
  }

  // Plan Mode (#1): big / multi-part requests get a reviewable plan before ANY canvas edit
  const planModeEnabled = (state as any).agentPlanModeEnabled !== false;
  if (
    !options.approvedPlan &&
    !options.skipPlanMode &&
    planModeEnabled &&
    (options.forcePlanMode || (!isTestEnvRuntime && shouldProposeAgentPlan(userPrompt, activeArtboard)))
  ) {
    callbacks?.onStatus?.('Drafting a plan for your approval...');
    const plan = await proposeAgentPlan(userPrompt, activeArtboard, planningModel, signal);
    return {
      response: `${plan.summary}\n\nReview the ${plan.steps.length} steps below. Nothing has changed on your canvas yet — tap Run all, run one step at a time, or cancel.`,
      didMutate: false,
      needsClarification: false,
      agentPlan: plan,
      awaitingPlanApproval: true,
    };
  }

  const studioRulesBlock = formatStudioRulesForPrompt(effectiveStudioRules);
  const isMotionRequest =
    /\b(animate|animation|motion|storyboard|kinetic|reel|reels|video|bpm|beat\s*sync|camera|ken\s*burns|dolly|crash\s*zoom|360\s*orbit|fpv|gold\s*dust|confetti|laser|typewriter|glitch|voiceover|voiced|narrat(?:e|ion)|caption|captions|subtitle|subtitles|karaoke|whisper|cinema|kling|veo|seedance)\b/i.test(
      userPrompt
    );
  const motionDirectorBlock = isMotionRequest
    ? `\n\nMOTION GRAPHICS DIRECTOR MODE: You have full motion, audio, caption & cinema video tools:
- Use create_motion_storyboard to build complete 2-5 scene animated reels/promos (9:16, 1:1, 16:9, 4:5) with kinetic text, 3-stage Enter/Loop/Exit, camera moves, and overlays.
- Use animate_layers_motion for precise per-layer Entrance, physics Easing (spring/expo-out/back-out/glitch), Idle Loop (float/pulse/bounce/rotate), Exit, and Kinetic Typography (mask-rise, word-pop, char-wave, typewriter, glitch-decode).
- Use direct_camera_and_fx to set Virtual Camera (ken-burns, dolly-push, beat-punch, handheld), Animated FX Overlays (gold-dust, confetti, laser-sweep, light-leak), BPM, and duration.
- Use sync_motion_to_bpm to quantize layer timings to a musical beat grid (e.g., 96 BPM Worship, 112 BPM Afrobeats, 126 BPM Amapiano/Club).
- Use turn_flyer_into_voiced_reel as the PREFERRED 1-shot tool when the user asks to turn a flyer/poster into a voiced Reel with captions (auto-detects vertical, reflows to 9:16 with 3-stage choreography, synthesizes voiceover, and syncs karaoke captions in one atomic step).
- Use generate_voiceover (MiniMax Turbo / ElevenLabs / Kokoro) to add or replace narration on the active artboard.
- Use generate_auto_captions (Whisper word-level) after attaching voiceover/audio to render CapCut-style karaoke word-highlight captions on canvas & MP4 export.
- Use animate_artboard_to_cinema_video (Kling v3 Pro / Seedance Pro / Veo 3 Fast / Veo 3.1 I2V) with Cinema Camera Rigs (crash-zoom, dolly-push-in, orbit-360, fpv-flythrough, crane-reveal, handheld-docu) to generate an AI cinema video backdrop while keeping typography & 3D cutouts editable on top.`
    : '';
  const lintContract = `\n\nAUTOMATIC DESIGN LINT: After every canvas edit, the tool result may include a "designLint" report listing text overlaps, clipping, safe-zone, contrast, or Studio Rules violations on the layers you touched. Treat it like a failing build: fix every HARD issue with your tools before you finish.`;
  const approvedPlanBlock = options.approvedPlan
    ? `\n\n${formatApprovedPlanDirective(options.approvedPlan, options.planStepIndex ?? null)}`
    : '';
  const staticCachePrefix = `${staticPrefix}${studioRulesBlock ? `\n\n${studioRulesBlock}` : ''}${motionDirectorBlock}${lintContract}`;
  const dynamicTurnSuffix = `${dynamicContext}${approvedPlanBlock}`;
  const usePrefixCaching = !isTestEnvRuntime && typeof targetModel === 'string' && targetModel.startsWith('anthropic/');
  const systemMessageContent = usePrefixCaching
    ? buildCacheableSystemPrompt(staticCachePrefix, dynamicTurnSuffix)
    : `${staticCachePrefix}\n\n${dynamicTurnSuffix}`;
  const maxSteps =
    options.approvedPlan && (options.planStepIndex === null || options.planStepIndex === undefined)
      ? MAX_PLAN_REACT_STEPS
      : MAX_REACT_STEPS;
  const selectedIds = new Set(state.selectedLayerIds || []);
  const selectedLayers = (activeArtboard?.layers || []).filter((l) => selectedIds.has(l.id));
  const tools = selectOpenRouterToolsForIntent(userPrompt, {
    hasLayers: Boolean(activeArtboard && activeArtboard.layers.length > 0),
    hasSelectedImage: selectedLayers.some((l) => l.type === 'image'),
    hasSelectedText: selectedLayers.some((l) => l.type === 'text'),
    hasBrandKit: Boolean(state.useBrandInPrompts && state.activeBrandKitId),
  });

  const history = (state.conversationHistory || [])
    .slice(-8)
    .filter((m: any) => m?.content && String(m.content).trim() !== userPrompt.trim())
    .map((m: any) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content).slice(0, 1200),
    }));

  // Capture a compact 512px live canvas snapshot so the Creative Director can visually see
  // faces, products, overlaps, and real color harmony on turn 1 (skipped in unit tests).
  let liveCanvasSnapshotUrl: string | null = null;
  if (activeArtboard && activeArtboard.layers.length > 0 && typeof document !== 'undefined') {
    callbacks?.onStatus?.('Looking at your live canvas...');
    liveCanvasSnapshotUrl = await captureArtboardVisionSnapshot(
      activeArtboard,
      state.canvasBackgroundColor || '#0E1015'
    );
  }

  const userMessageContent: string | Array<Record<string, any>> = liveCanvasSnapshotUrl
    ? [
        { type: 'text', text: userPrompt },
        { type: 'image_url', image_url: { url: liveCanvasSnapshotUrl } },
      ]
    : userPrompt;

  const messages: Array<Record<string, any>> = [
    { role: 'system', content: systemMessageContent },
    ...history,
    { role: 'user', content: userMessageContent },
  ];

  const initialBoard = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
  const initialLayersSnapshot: Layer[] = initialBoard ? structuredClone(initialBoard.layers || []) : [];
  // Immutable store references captured before the turn for per-change Accept/Reject diffs
  const initialArtboardsRef: Artboard[] = state.artboards || [];

  const toolSteps: AgentToolStep[] = [];
  const touchedLayerIds = new Set<string>();
  let didMutate = false;
  let ranContrastAudit = false;
  let touchedVisualOrText = false;
  let touchedMajorVisual = false;
  let mutatingStepsCount = 0;
  let visionRepairExecuted = false;
  let lintGateRetries = 0;
  let lastLintViolations: DesignLintViolation[] = [];
  let finalResponse = '';

  const streamTokenHandler = callbacks?.onPartialResponse
    ? (_delta: string, accumulated: string) => callbacks.onPartialResponse?.(accumulated)
    : undefined;

  const getLiveBoard = (): Artboard | null => {
    const s = useStore.getState();
    return s.artboards.find((a) => a.id === s.activeArtboardId) || s.artboards[0] || null;
  };

  for (let stepIndex = 0; stepIndex < maxSteps; stepIndex++) {
    if (signal?.aborted) {
      const err = new Error('Request cancelled');
      err.name = 'UserAbortError';
      throw err;
    }

    callbacks?.onStatus?.(
      stepIndex === 0 ? 'Art director planning canvas actions...' : `Evaluating step ${stepIndex + 1}...`
    );

    let turnRes;
    try {
      turnRes = await callOpenRouterWithTools({
        messages,
        tools,
        toolChoice: 'auto',
        model: targetModel,
        temperature: 0.35,
        signal,
        onToken: streamTokenHandler,
      });
    } catch (err: any) {
      if (err?.name === 'UserAbortError') {
        throw err;
      }
      // 1-hop fallback to fast Haiku 5.5 if Sonnet is unavailable/rate-limited
      const status = err?.status;
      if (
        targetModel !== 'anthropic/claude-haiku-5.5' &&
        (status === 400 || status === 403 || status === 404 || status === 429)
      ) {
        callbacks?.onStatus?.('Switching to fast studio model...');
        turnRes = await callOpenRouterWithTools({
          messages,
          tools,
          toolChoice: 'auto',
          model: 'anthropic/claude-haiku-5.5',
          temperature: 0.35,
          signal,
          onToken: streamTokenHandler,
        });
      } else {
        throw err;
      }
    }

    const toolCalls: OpenRouterToolCall[] = turnRes.tool_calls || [];

    if (toolCalls.length === 0) {
      // Design-Lint Finish Gate (#3): the agent cannot finish while HARD violations remain on its edits
      if (
        didMutate &&
        touchedLayerIds.size > 0 &&
        lintGateRetries < MAX_LINT_GATE_RETRIES &&
        stepIndex < maxSteps - 1 &&
        !signal?.aborted
      ) {
        const gateViolations = collectAgentDesignViolations(getLiveBoard(), {
          focusLayerIds: touchedLayerIds,
          studioRules: effectiveStudioRules,
        });
        lastLintViolations = gateViolations;
        const hardOnly = gateViolations.filter((v) => v.severity === 'hard');
        if (hardOnly.length > 0) {
          lintGateRetries++;
          const gateStep: AgentToolStep = {
            id: uuidv4().slice(0, 8),
            toolName: 'design_lint_gate',
            label: 'Design check before finishing',
            status: 'error',
            summary: `Found ${hardOnly.length} issue(s) on edited layers — repairing (${hardOnly
              .slice(0, 2)
              .map((v) => v.code.replace(/_/g, ' '))
              .join(', ')}).`,
            durationMs: 1,
            timestamp: Date.now(),
            touchedLayerIds: Array.from(new Set(hardOnly.flatMap((v) => v.layerIds))),
          };
          toolSteps.push(gateStep);
          callbacks?.onToolStep?.(gateStep);
          callbacks?.onStatus?.('Fixing design-lint issues before finishing...');
          callbacks?.onPartialResponse?.('');
          messages.push({ role: 'assistant', content: turnRes.content || 'Edits applied.' });
          messages.push({
            role: 'user',
            content: `${formatDesignLintFeedback(hardOnly)}\nYou are not done yet. Use your tools now to fix these issues (move, resize, recolor, or add a scrim), then summarize.`,
          });
          continue;
        }
      }

      const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
      if (
        !isTestEnv &&
        !visionRepairExecuted &&
        didMutate &&
        touchedVisualOrText &&
        (mutatingStepsCount >= 2 || touchedMajorVisual) &&
        stepIndex < maxSteps - 1 &&
        typeof document !== 'undefined' &&
        !signal?.aborted
      ) {
        visionRepairExecuted = true;
        const latestState = useStore.getState();
        const latestBoard =
          latestState.artboards.find((a) => a.id === latestState.activeArtboardId) || latestState.artboards[0];
        if (latestBoard && latestBoard.layers.length > 0) {
          const critiqueId = uuidv4().slice(0, 8);
          const critiqueStart = Date.now();
          const runningCritiqueStep: AgentToolStep = {
            id: critiqueId,
            toolName: 'vision_art_director_critique',
            label: 'Inspecting rendered pixels (Vision Critic)',
            status: 'running',
            timestamp: critiqueStart,
          };
          toolSteps.push(runningCritiqueStep);
          callbacks?.onStatus?.('Inspecting rendered design with Vision Art Director...');
          callbacks?.onToolStep?.(runningCritiqueStep);

          try {
            const bg = (latestBoard as any).backgroundColor || latestState.canvasBackgroundColor || '#09090b';
            const critiqueRes = await runVisualCritiqueLoop(latestBoard.layers, {
              brief: userPrompt,
              canvasWidth: latestBoard.width || 1080,
              canvasHeight: latestBoard.height || 1080,
              background: bg,
              passes: 1,
              targetScore: 85,
              generatorModel: targetModel,
              signal,
            });
            const score = critiqueRes.score || 0;
            const defects = critiqueRes.defects || [];
            const finishedCritiqueStep: AgentToolStep = {
              ...runningCritiqueStep,
              status: 'success',
              summary:
                score >= 85
                  ? `Vision Art Director passed (${score}/100).`
                  : score > 0
                    ? `Vision score ${score}/100 — triggering 1 targeted repair pass (${defects.slice(0, 2).join('; ')}).`
                    : 'Visual check completed.',
              durationMs: Date.now() - critiqueStart,
            };
            const cIdx = toolSteps.findIndex((s) => s.id === critiqueId);
            if (cIdx >= 0) {
              toolSteps[cIdx] = finishedCritiqueStep;
            }
            callbacks?.onToolStep?.(finishedCritiqueStep);

            if (score > 0 && score < 85 && defects.length > 0) {
              const postEditSnapshotUrl = await captureArtboardVisionSnapshot(latestBoard, bg);
              const localizedLines = (critiqueRes.issues || [])
                .slice(0, 4)
                .map(
                  (iss) =>
                    `- ${iss.targetId ? `[${iss.targetId}] ` : ''}${iss.issue}: ${iss.reason} -> Action: ${iss.suggestedAction}`
                );
              const detailBlock = localizedLines.length > 0 ? localizedLines.join('\n') : `- ${defects.join('\n- ')}`;
              const repairInstruction = `VISION ART DIRECTOR FEEDBACK (Score ${score}/100 -- below 85 bar):\nDefects spotted on the rendered image:\n${detailBlock}\nInspect the attached post-edit canvas snapshot and use your studio tools now to fix these specific visual defects in 1 crisp repair pass (remove decorative clutter if flagged), then summarize your improvements.`;
              callbacks?.onPartialResponse?.('');
              messages.push({ role: 'assistant', content: turnRes.content || 'Initial layout pass complete.' });
              messages.push({
                role: 'user',
                content: postEditSnapshotUrl
                  ? [
                      { type: 'text', text: repairInstruction },
                      { type: 'image_url', image_url: { url: postEditSnapshotUrl } },
                    ]
                  : repairInstruction,
              });
              continue;
            }
          } catch (vcErr) {
            log.debug('[StudioAgentRuntime] Vision critic skipped cleanly', vcErr);
            const cIdx = toolSteps.findIndex((s) => s.id === critiqueId);
            if (cIdx >= 0) {
              toolSteps.splice(cIdx, 1);
            }
          }
        }
      }

      finalResponse = (turnRes.content || '').trim();
      break;
    }

    // Clear any streamed pre-tool text before executing tool calls so only the final summary streams cleanly
    if (turnRes.content && callbacks?.onPartialResponse) {
      callbacks.onPartialResponse('');
    }

    // Record assistant tool_calls turn in message transcript
    messages.push({
      role: 'assistant',
      content: turnRes.content || '',
      tool_calls: toolCalls,
    });

    // Determine whether this batch is pure parallel read/search or sequential mutation
    const allParallelSafe = toolCalls.every((tc) => PARALLEL_READ_TOOLS.has(tc.function.name));

    const executeOne = async (
      tc: OpenRouterToolCall
    ): Promise<{ tc: OpenRouterToolCall; outcome: StudioToolExecutionOutcome }> => {
      const toolName = tc.function.name;
      const stepId = uuidv4().slice(0, 8);
      const label = getStudioToolLabel(toolName);
      const startedAt = Date.now();

      const runningStep: AgentToolStep = {
        id: stepId,
        toolName,
        label,
        status: 'running',
        timestamp: startedAt,
      };
      toolSteps.push(runningStep);
      callbacks?.onStatus?.(`${label}...`);
      callbacks?.onToolStep?.(runningStep);

      const parsedArgs = safeParseJSON<Record<string, any>>(tc.function.arguments || '{}', {});
      const latestStateNow = useStore.getState();
      const latestBoardNow =
        latestStateNow.artboards.find((a) => a.id === latestStateNow.activeArtboardId) ||
        latestStateNow.artboards[0] ||
        null;

      // Phase 4 #4: Deterministic @Layer / @Artboard / @BrandKit ID binding
      const { args: groundedArgs } = bindMentionTargetsToToolArgs(toolName, parsedArgs, parsedMentions, latestBoardNow);

      // Phase 4 #3: Spatial Pin Precision ("Edit Right Here") scope guard
      const pinCheck = enforceSpatialPinScope(
        toolName,
        groundedArgs,
        spatialPin,
        latestBoardNow,
        parsedMentions.matchedLayers.map((m) => m.layerId)
      );
      let outcome: StudioToolExecutionOutcome;
      if (!pinCheck.allowed) {
        outcome = {
          success: false,
          summary: pinCheck.reason || 'Edit blocked by Spatial Pin precision scope.',
          didMutate: false,
          touchedLayerIds: [],
          error: pinCheck.reason,
        };
      } else {
        outcome = await executeStudioTool(toolName, groundedArgs, spatialPin, {
          protectedRoles: turnProtectedRoles,
        });

        // Phase 4 #10: Failure-Aware Self-Recovery (graceful fallback instead of crashing or leaving broken placeholders)
        if (!outcome.success) {
          const recovery = classifyToolFailureAndPlanRecovery(
            toolName,
            groundedArgs,
            outcome.error || outcome.summary || 'Tool execution error',
            latestBoardNow
          );
          if (recovery.recoverable && recovery.suggestedTool && recovery.suggestedArgs) {
            const recStepId = uuidv4().slice(0, 8);
            const recStart = Date.now();
            callbacks?.onStatus?.(`Self-recovering (${recovery.category})...`);
            const fallbackOutcome = await executeStudioTool(
              recovery.suggestedTool,
              recovery.suggestedArgs,
              spatialPin,
              {
                protectedRoles: turnProtectedRoles,
              }
            );
            let recoveredFinal = fallbackOutcome;

            // If generate_image_asset fell back to search_stock_photos, automatically place the top stock photo
            if (
              recovery.strategy === 'fallback_stock_photo' &&
              fallbackOutcome.success &&
              Array.isArray(fallbackOutcome.data?.photos) &&
              fallbackOutcome.data.photos[0]?.url
            ) {
              recoveredFinal = await executeStudioTool(
                'add_image_layer',
                {
                  src: fallbackOutcome.data.photos[0].url,
                  name: groundedArgs.name || 'Recovered Stock Visual',
                  x: groundedArgs.x ?? 80,
                  y: groundedArgs.y ?? 120,
                  width: groundedArgs.width ?? 640,
                  height: groundedArgs.height ?? 640,
                },
                spatialPin
              );
            }

            if (recoveredFinal.success) {
              const recoveryStep: AgentToolStep = {
                id: recStepId,
                toolName: recovery.suggestedTool,
                label: `Self-recovery (${recovery.strategy.replace(/_/g, ' ')})`,
                status: 'success',
                summary: `${recovery.reason} ${recoveredFinal.summary}`,
                durationMs: Date.now() - recStart,
                touchedLayerIds: recoveredFinal.touchedLayerIds,
                timestamp: recStart,
              };
              toolSteps.push(recoveryStep);
              callbacks?.onToolStep?.(recoveryStep);
              outcome = {
                ...recoveredFinal,
                summary: `${recovery.reason} ${recoveredFinal.summary}`,
              };
            }
          }
        }
      }
      const durationMs = Date.now() - startedAt;

      const matchedAssets =
        toolName === 'search_studio_3d_assets' && outcome.success && Array.isArray(outcome.data?.assets)
          ? outcome.data.assets
              .filter((a: any) => a && typeof a.src === 'string' && a.src)
              .slice(0, 8)
              .map((a: any) => ({
                id: String(a.id || a.src),
                name: String(a.name || 'NB3 3D Cutout'),
                src: String(a.src),
                packTitle: typeof a.packTitle === 'string' ? a.packTitle : undefined,
              }))
          : undefined;

      const finishedStep: AgentToolStep = {
        ...runningStep,
        status: outcome.success ? 'success' : 'error',
        summary: outcome.summary,
        durationMs,
        touchedLayerIds: outcome.touchedLayerIds,
        ...(matchedAssets && matchedAssets.length > 0 ? { matchedAssets } : {}),
      };
      const existingIdx = toolSteps.findIndex((s) => s.id === stepId);
      if (existingIdx >= 0) {
        toolSteps[existingIdx] = finishedStep;
      }
      callbacks?.onToolStep?.(finishedStep);

      return { tc, outcome };
    };

    const batchResults = allParallelSafe
      ? await Promise.all(toolCalls.map((tc) => executeOne(tc)))
      : await (async () => {
          const ordered: Array<{ tc: OpenRouterToolCall; outcome: StudioToolExecutionOutcome }> = [];
          for (const tc of toolCalls) {
            ordered.push(await executeOne(tc));
          }
          return ordered;
        })();

    // Design-Lint PostToolUse Hook (#3): lint the edited layers once per mutating batch and feed
    // the raw structured violations back as part of the tool observation.
    const batchMutated = batchResults.some((r) => r.outcome.didMutate);
    let batchLintFeedback: string | null = null;
    let lastMutatingBatchIdx = -1;
    batchResults.forEach((r, i) => {
      if (r.outcome.didMutate) {
        lastMutatingBatchIdx = i;
      }
    });
    if (batchMutated) {
      const focusIds = new Set<string>([
        ...touchedLayerIds,
        ...batchResults.flatMap((r) => r.outcome.touchedLayerIds || []),
      ]);
      if (focusIds.size > 0) {
        const violations = collectAgentDesignViolations(getLiveBoard(), {
          focusLayerIds: focusIds,
          studioRules: effectiveStudioRules,
        });
        lastLintViolations = violations;
        if (violations.length > 0) {
          batchLintFeedback = formatDesignLintFeedback(violations);
          const lintStep: AgentToolStep = {
            id: uuidv4().slice(0, 8),
            toolName: 'design_lint',
            label: 'Automatic design check',
            status: countHardViolations(violations) > 0 ? 'error' : 'success',
            summary: `${violations.length} issue(s): ${violations
              .slice(0, 2)
              .map((v) => v.code.replace(/_/g, ' '))
              .join(', ')}`,
            durationMs: 1,
            timestamp: Date.now(),
            touchedLayerIds: Array.from(new Set(violations.flatMap((v) => v.layerIds))),
          };
          toolSteps.push(lintStep);
          callbacks?.onToolStep?.(lintStep);
        }
      }
    }

    for (const [batchIdx, { tc, outcome }] of batchResults.entries()) {
      const toolName = tc.function.name;
      if (outcome.didMutate) {
        didMutate = true;
        mutatingStepsCount++;
      }
      for (const id of outcome.touchedLayerIds || []) {
        touchedLayerIds.add(id);
      }
      if (toolName === 'audit_and_fix_contrast') {
        ranContrastAudit = true;
      }
      if (
        toolName === 'add_text_layer' ||
        toolName === 'add_image_layer' ||
        toolName === 'generate_image_asset' ||
        toolName === 'set_artboard_background' ||
        toolName === 'update_layers_batch' ||
        toolName === 'apply_brand_kit' ||
        toolName === 'edit_by_semantic_role' ||
        toolName === 'edit_image_with_nb3' ||
        toolName === 'decompose_image_with_nb3' ||
        toolName === 'upsample_image_4k_nb3' ||
        toolName === 'harmonize_palette_from_hero' ||
        toolName === 'harmonize_layer_with_scene' ||
        toolName === 'relight_image_with_nb3' ||
        toolName === 'rotate_object_with_nb3' ||
        toolName === 'generative_recolor_artboard' ||
        toolName === 'generate_seamless_pattern' ||
        toolName === 'retype_image_to_editable_text' ||
        toolName === 'fix_layout_and_safe_zones' ||
        toolName === 'sync_style_across_all_artboards'
      ) {
        touchedVisualOrText = true;
      }
      if (
        toolName === 'add_image_layer' ||
        toolName === 'generate_image_asset' ||
        toolName === 'set_artboard_background' ||
        toolName === 'edit_image_with_nb3' ||
        toolName === 'decompose_image_with_nb3' ||
        toolName === 'harmonize_palette_from_hero' ||
        toolName === 'harmonize_layer_with_scene' ||
        toolName === 'relight_image_with_nb3' ||
        toolName === 'rotate_object_with_nb3' ||
        toolName === 'generative_recolor_artboard' ||
        toolName === 'generate_seamless_pattern' ||
        toolName === 'retype_image_to_editable_text'
      ) {
        touchedMajorVisual = true;
      }

      // Immediate clarification exit
      if (outcome.clarification) {
        return {
          response: outcome.clarification.question,
          didMutate,
          needsClarification: true,
          quickReplies: outcome.clarification.quickReplies,
          toolSteps,
          touchedLayerIds: Array.from(touchedLayerIds),
        };
      }

      let recoveryHint: string | undefined;
      if (!outcome.success) {
        const currentState = useStore.getState();
        const currentBoard =
          currentState.artboards.find((a) => a.id === currentState.activeArtboardId) ||
          currentState.artboards[0] ||
          null;
        recoveryHint = buildToolFailureRecoveryHint(
          toolName,
          outcome.error || outcome.summary || 'Tool execution failed',
          currentBoard
        );
      }

      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        name: toolName,
        content: JSON.stringify({
          success: outcome.success,
          summary: outcome.summary,
          ...(outcome.data ? { data: outcome.data } : {}),
          ...(outcome.error ? { error: outcome.error } : {}),
          ...(recoveryHint ? { recoveryHint } : {}),
          ...(batchIdx === lastMutatingBatchIdx && batchLintFeedback ? { designLint: batchLintFeedback } : {}),
        }),
      });
    }
  }

  // Automatic post-edit sibling reflow when text content or font size expanded during the turn
  if (didMutate && touchedLayerIds.size > 0 && initialLayersSnapshot.length > 0 && !signal?.aborted) {
    try {
      const latestState = useStore.getState();
      const latestBoard =
        latestState.artboards.find((a) => a.id === latestState.activeArtboardId) || latestState.artboards[0];
      if (latestBoard && latestBoard.layers.length > 0) {
        const reflowStart = Date.now();
        const reflowResult = autoReflowSiblingsAfterTextEdit(
          initialLayersSnapshot,
          latestBoard.layers,
          Array.from(touchedLayerIds),
          { width: latestBoard.width || 1080, height: latestBoard.height || 1080 }
        );
        if (reflowResult.reflowedLayerIds.length > 0) {
          latestState.setLayers?.(reflowResult.layers);
          const reflowStep: AgentToolStep = {
            id: uuidv4().slice(0, 8),
            toolName: 'auto_reflow_siblings',
            label: 'Auto-reflowing sibling spacing',
            status: 'success',
            summary: `Reflowed ${reflowResult.reflowedLayerIds.length} sibling layer(s) to prevent text overlap.`,
            durationMs: Date.now() - reflowStart,
            touchedLayerIds: reflowResult.reflowedLayerIds,
            timestamp: reflowStart,
          };
          toolSteps.push(reflowStep);
          callbacks?.onToolStep?.(reflowStep);
          for (const id of reflowResult.reflowedLayerIds) {
            touchedLayerIds.add(id);
          }
        }
      }
    } catch (err) {
      log.debug('[StudioAgentRuntime] Post-turn sibling reflow skipped', err);
    }
  }

  // Automatic silent contrast hygiene guard after visual/text edits
  if (didMutate && touchedVisualOrText && !ranContrastAudit && !signal?.aborted) {
    try {
      const auditStart = Date.now();
      const checkOutcome = await executeStudioTool('audit_and_fix_contrast', { autoFix: false }, spatialPin);
      const pixelAlerts = Array.isArray(checkOutcome.data?.pixelContrastAlerts)
        ? checkOutcome.data.pixelContrastAlerts
        : [];
      if (pixelAlerts.length > 0) {
        const healStepId = uuidv4().slice(0, 8);
        const healOutcome = await executeStudioTool('audit_and_fix_contrast', { autoFix: true }, spatialPin);
        const healStep: AgentToolStep = {
          id: healStepId,
          toolName: 'audit_and_fix_contrast',
          label: 'Auto-healing text contrast',
          status: healOutcome.success ? 'success' : 'error',
          summary: healOutcome.summary,
          durationMs: Date.now() - auditStart,
          touchedLayerIds: healOutcome.touchedLayerIds,
          timestamp: auditStart,
        };
        toolSteps.push(healStep);
        callbacks?.onToolStep?.(healStep);
        for (const id of healOutcome.touchedLayerIds || []) {
          touchedLayerIds.add(id);
        }
      }
    } catch (err) {
      log.debug('[StudioAgentRuntime] Post-turn contrast guard skipped', err);
    }
  }

  // Automatic silent fact-preservation hygiene: scrub hallucinated phones/URLs introduced on this turn
  if (didMutate && touchedVisualOrText && touchedLayerIds.size > 0 && !signal?.aborted) {
    try {
      const latestState = useStore.getState();
      const latestBoard =
        latestState.artboards.find((a) => a.id === latestState.activeArtboardId) || latestState.artboards[0];
      if (latestBoard && latestBoard.layers.length > 0) {
        const preExistingTextCorpus = initialLayersSnapshot
          .filter((l: any) => l.type === 'text' && l.text)
          .map((l: any) => String(l.text))
          .join(' ');
        const allowedFactCorpus = `${userPrompt} ${preExistingTextCorpus}`;
        const touchedOnlyLayers = latestBoard.layers.filter((l) => touchedLayerIds.has(l.id));
        const guardResult = enforceFactPreservationGuardrail(touchedOnlyLayers, allowedFactCorpus);
        if (guardResult.hallucinationsRemoved.length > 0) {
          const cleanedById = new Map(guardResult.layers.map((l) => [l.id, l]));
          const mergedLayers = latestBoard.layers.map((l) => cleanedById.get(l.id) || l);
          latestState.setLayers?.(mergedLayers);
          const guardStep: AgentToolStep = {
            id: uuidv4().slice(0, 8),
            toolName: 'fact_preservation_guard',
            label: 'Verifying factual accuracy',
            status: 'success',
            summary: guardResult.hallucinationsRemoved.join('; '),
            durationMs: 2,
            touchedLayerIds: Array.from(cleanedById.keys()),
            timestamp: Date.now(),
          };
          toolSteps.push(guardStep);
          callbacks?.onToolStep?.(guardStep);
        }
      }
    } catch (err) {
      log.debug('[StudioAgentRuntime] Post-turn fact preservation guard skipped', err);
    }
  }

  if (!finalResponse) {
    const succeeded = toolSteps.filter((s) => s.status === 'success' && s.summary).map((s) => s.summary);
    finalResponse =
      succeeded.length > 0
        ? `Completed ${succeeded.length} canvas update(s): ${succeeded.slice(-3).join(' ')}`
        : 'Done.';
  }

  // Phase 3 #10 + Phase 5 #7: Blend copy A/B suggestions with context-aware studio next-step chips
  let nextQuickReplies: Array<{ label: string; prompt: string }> | undefined;
  if (didMutate) {
    const latestState = useStore.getState();
    const latestBoard =
      latestState.artboards.find((a) => a.id === latestState.activeArtboardId) || latestState.artboards[0] || null;
    const completedToolNames = toolSteps.filter((s) => s.status === 'success').map((s) => s.toolName);
    const studioNextChips = buildProactiveNextStepChips(
      latestBoard,
      (latestState.artboards || []).length,
      completedToolNames
    );

    const touchedTextHeadlines = touchedVisualOrText
      ? (latestBoard?.layers || [])
          .filter((l: any) => l.type === 'text' && touchedLayerIds.has(l.id) && (l.fontSize || 0) >= 32 && l.text)
          .sort((a: any, b: any) => (b.fontSize || 0) - (a.fontSize || 0))
      : [];

    if (touchedTextHeadlines.length > 0) {
      const headlineText = String((touchedTextHeadlines[0] as any).text || '');
      const copyAlts = generateCopyAbAlternatives(headlineText, userPrompt)
        .slice(0, 2)
        .map((alt) => ({ label: alt.label, prompt: alt.prompt }));
      nextQuickReplies = [...copyAlts, ...studioNextChips.slice(0, 1)];
    } else if (studioNextChips.length > 0) {
      nextQuickReplies = studioNextChips;
    }
  }

  // Transparently report any remaining HARD lint issues the agent could not repair
  if (didMutate && !signal?.aborted && touchedLayerIds.size > 0) {
    const remaining = collectAgentDesignViolations(getLiveBoard(), { focusLayerIds: touchedLayerIds }).filter(
      (v) => v.severity === 'hard'
    );
    if (remaining.length > 0 && lastLintViolations.length > 0) {
      const remainStep: AgentToolStep = {
        id: uuidv4().slice(0, 8),
        toolName: 'design_lint_report',
        label: 'Design check: needs your review',
        status: 'error',
        summary: remaining
          .slice(0, 2)
          .map((v) => v.message)
          .join(' '),
        durationMs: 1,
        timestamp: Date.now(),
        touchedLayerIds: Array.from(new Set(remaining.flatMap((v) => v.layerIds))),
      };
      toolSteps.push(remainStep);
      callbacks?.onToolStep?.(remainStep);
    }
  }

  // Per-change Accept / Reject diff (#2)
  const changeSet = didMutate ? computeAgentChangeSet(initialArtboardsRef, useStore.getState().artboards || []) : [];

  return {
    response: finalResponse,
    didMutate,
    needsClarification: false,
    ...(nextQuickReplies?.length ? { quickReplies: nextQuickReplies } : {}),
    toolSteps,
    touchedLayerIds: Array.from(touchedLayerIds),
    ...(changeSet.length > 0 ? { changeSet } : {}),
  };
}
