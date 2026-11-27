import { v4 as uuidv4 } from 'uuid';
import type { StoreState } from '../useStore';
import type { AgentSlice, ThinkingEvent } from './agentSlice';
import type { AIAssistantSlice } from './aiAssistantSlice';
import {
  classifyUserIntentFast,
  routeGenerativePathwayFast,
  UserIntentCategory,
  GenerativeModelPathway,
  DecisionResult,
} from '../../services/systemOneDecisionEngine';
import type { CreativeBriefMemory, ClarificationResult, DesignBrief } from '../../services/clarificationEngine';
import type { ChatMessage, SpatialPin } from '../../types';
import { NavTab } from '../../types';
import {
  DEFAULT_REMIX_FACET_CONTROLS,
  decompileArtboardToHierarchicalAST,
  generateReverseEngineeredPrompt,
  extractEditableASTFromFlatImage,
  extractReferenceFacets,
  buildSpeculativeLayoutSkeleton,
  synthesizeBrandRemixedVariantsFromAST,
  type BrandRemixedVariantDraft,
  type KreathiefSceneGraphAST,
  type ReferenceFacets,
  type RemixFacetControls,
  type ReverseEngineeringPromptSpec,
} from '../../services/designReverseEngine';
import { multiplyHeroToOmnichannelCampaign, type CampaignMultiplierResult } from '../../services/omnichannelMultiplier';
import { detectUserSkillProfile } from '../../services/skillLevelDetector';
import {
  explodeImageToEditableLayers,
  type HybridExplodeResult,
  type LayerExplodeMode,
} from '../../services/hybridLayerExploder';
import { log } from '../../utils/log';

export type UnifiedExecutionRoute =
  | 'copilot_mutation'
  | 'orchestrator_generate'
  | 'clarification_turn'
  | 'critique_audit'
  | 'specialized_panel';

export interface LastRoutingDecision {
  prompt: string;
  intent: DecisionResult<UserIntentCategory>;
  pathway?: DecisionResult<GenerativeModelPathway>;
  route: UnifiedExecutionRoute;
  timestamp: number;
}

export type UnifiedTimelineEntry =
  | {
      id: string;
      kind: 'chat';
      timestamp: number;
      message: ChatMessage;
    }
  | {
      id: string;
      kind: 'thinking';
      timestamp: number;
      event: ThinkingEvent;
    }
  | {
      id: string;
      kind: 'clarification';
      timestamp: number;
      clarification: ClarificationResult;
      resolved?: boolean;
    }
  | {
      id: string;
      kind: 'routing';
      timestamp: number;
      decision: LastRoutingDecision;
    };

export interface SubmitUnifiedPromptOptions {
  selectedStyleId?: string | null;
  overridePin?: SpatialPin | null;
  forceRoute?: UnifiedExecutionRoute;
}

export interface UnifiedAISlice extends AgentSlice, AIAssistantSlice {
  unifiedTimeline: UnifiedTimelineEntry[];
  creativeBriefMemory: CreativeBriefMemory | null;
  lastRoutingDecision: LastRoutingDecision | null;
  remixFacetControls: RemixFacetControls;
  smartGrammarLock: boolean;
  detectedSkillMode: 'beginner' | 'pro';
  lastReferenceFacets: ReferenceFacets | null;
  lastReverseEngineeredAST: KreathiefSceneGraphAST | null;
  lastReverseEngineeredPromptSpec: ReverseEngineeringPromptSpec | null;

  submitUnifiedPrompt: (prompt: string, options?: SubmitUnifiedPromptOptions) => Promise<LastRoutingDecision | null>;
  updateCreativeBriefMemory: (patch: Partial<CreativeBriefMemory>) => void;
  setRemixFacetControls: (patch: Partial<RemixFacetControls>) => void;
  setSmartGrammarLock: (locked: boolean) => void;
  triggerSpeculativeSkeleton: (prompt: string) => BrandRemixedVariantDraft | null;
  stealAndRemixFromImageLayer: (layerId: string) => Promise<BrandRemixedVariantDraft[]>;
  explodeImageLayer: (
    layerId?: string,
    mode?: LayerExplodeMode,
    numLayers?: number,
    autoAnimate?: boolean,
    useBrandKit?: boolean,
    targetLanguage?: string
  ) => Promise<HybridExplodeResult | null>;
  resolveCommentWithAI: (
    commentId: string,
    commentText: string,
    position?: { x: number; y: number; layerId?: string }
  ) => Promise<LastRoutingDecision | null>;
  reverseEngineerActiveArtboard: () => {
    ast: KreathiefSceneGraphAST;
    promptSpec: ReverseEngineeringPromptSpec;
  } | null;
  remixActiveCanvasWithBrandKit: () => BrandRemixedVariantDraft[];
  multiplyActiveArtboardCampaign: () => CampaignMultiplierResult | null;
  resetUnifiedSession: (preserveBrief?: boolean) => void;
}

/**
 * Pure helper mapping System One UserIntentCategory to a deterministic execution route.
 */
export function resolveUnifiedExecutionRoute(intent: UserIntentCategory): UnifiedExecutionRoute {
  switch (intent) {
    case 'accessibility_audit':
      return 'critique_audit';
    case 'in_place_transform':
    case 'color_retheme':
    case 'copy_refinement':
      return 'copilot_mutation';
    case 'video_generation':
    case 'omnichannel_campaign':
    case 'text_effects_agent':
    case 'product_mockup':
      return 'specialized_panel';
    case 'fresh_composition':
    case 'steal_and_remix':
    case 'raster_background':
    case 'vector_icon_search':
    default:
      return 'orchestrator_generate';
  }
}

/**
 * Mirrors an active DesignBrief into persistent CreativeBriefMemory so
 * downstream Copilot turns retain full context of what the Orchestrator built.
 */
function mergeBriefIntoMemory(
  existing: CreativeBriefMemory | null,
  brief: DesignBrief | null,
  dimensions: { width: number; height: number },
  projectId: string
): CreativeBriefMemory | null {
  if (!brief && !existing) {
    return null;
  }
  const base: CreativeBriefMemory = existing || {
    project_id: projectId,
    objective: brief?.rawIntent || '',
    palette: [],
    deliverables: [],
    dimensions,
    references: [],
    assumptions: [],
    unresolved_questions: [],
    user_approved: [],
    revision_history: [],
  };

  if (!brief) {
    return { ...base, dimensions };
  }

  return {
    ...base,
    project_id: projectId || base.project_id,
    brand: brief.brandName || base.brand,
    objective: brief.rawIntent || base.objective,
    audience: brief.audience || base.audience,
    creative_direction: brief.visualDirection || brief.tone || base.creative_direction,
    palette: brief.palette && brief.palette.length > 0 ? brief.palette : base.palette,
    deliverables: brief.designType ? Array.from(new Set([...base.deliverables, brief.designType])) : base.deliverables,
    dimensions,
    references:
      brief.references && brief.references.length > 0
        ? Array.from(new Set([...(base.references || []), ...brief.references]))
        : base.references,
    assumptions: brief.assumptions && brief.assumptions.length > 0 ? brief.assumptions : base.assumptions,
    unresolved_questions: brief.missing || base.unresolved_questions,
    rejected_decisions:
      brief.rejectedDecisions && brief.rejectedDecisions.length > 0
        ? Array.from(new Set([...(base.rejected_decisions || []), ...brief.rejectedDecisions]))
        : base.rejected_decisions,
    negative_constraints:
      brief.negativeConstraints && brief.negativeConstraints.length > 0
        ? Array.from(new Set([...(base.negative_constraints || []), ...brief.negativeConstraints]))
        : base.negative_constraints,
  };
}

type StoreSet = (partial: Partial<StoreState> | ((state: StoreState) => Partial<StoreState>)) => void;
type StoreGet = () => StoreState;

/**
 * Composes AgentSlice and AIAssistantSlice into a single synchronized AI state layer
 * routed centrally through System One (zero circular imports).
 */
export function createUnifiedAISlice(
  set: StoreSet,
  get: StoreGet,
  baseAgent: AgentSlice,
  baseAssistant: AIAssistantSlice
): UnifiedAISlice {
  const appendTimelineEntry = (entry: UnifiedTimelineEntry) => {
    set((state) => ({
      unifiedTimeline: [...state.unifiedTimeline.slice(-149), entry],
    }));
  };

  return {
    ...baseAgent,
    ...baseAssistant,

    unifiedTimeline: [],
    creativeBriefMemory: null,
    lastRoutingDecision: null,
    remixFacetControls: { ...DEFAULT_REMIX_FACET_CONTROLS },
    smartGrammarLock: true,
    detectedSkillMode: 'beginner',
    lastReferenceFacets: null,
    lastReverseEngineeredAST: null,
    lastReverseEngineeredPromptSpec: null,

    setRemixFacetControls: (patch: Partial<RemixFacetControls>) => {
      set((state) => ({
        remixFacetControls: {
          ...state.remixFacetControls,
          ...patch,
        },
      }));
    },

    setSmartGrammarLock: (locked: boolean) => {
      set({ smartGrammarLock: locked });
    },

    triggerSpeculativeSkeleton: (prompt: string) => {
      const state = get();
      const activeArtboard =
        (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
      const canvasSize = activeArtboard
        ? { width: activeArtboard.width || 1080, height: activeArtboard.height || 1350 }
        : { width: state.canvasSize?.width || 1080, height: state.canvasSize?.height || 1350 };
      const brandKit =
        (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || state.brandKits?.[0];
      const skeleton = buildSpeculativeLayoutSkeleton(
        prompt,
        canvasSize,
        brandKit,
        state.lastReferenceFacets,
        state.remixFacetControls
      );

      set((cur) => ({
        agentVariants:
          cur.agentVariants && cur.agentVariants.length > 0
            ? cur.agentVariants
            : [
                {
                  id: skeleton.id,
                  themeIdea: skeleton.themeIdea,
                  layers: skeleton.layers,
                  width: skeleton.width,
                  height: skeleton.height,
                  source: 'procedural' as const,
                },
              ],
      }));
      return skeleton;
    },

    stealAndRemixFromImageLayer: async (layerId: string) => {
      const state = get();
      const activeArtboard =
        (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
      if (!activeArtboard) {
        state.addToast?.('No active artboard found.', 'warning');
        return [];
      }

      const targetLayer = activeArtboard.layers.find((l: any) => l.id === layerId);
      if (!targetLayer) {
        state.addToast?.('Selected image layer not found.', 'warning');
        return [];
      }

      const ast = extractEditableASTFromFlatImage(targetLayer as any, {
        width: activeArtboard.width || 1080,
        height: activeArtboard.height || 1350,
      });
      const facets = extractReferenceFacets(ast);
      const brandKit =
        (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || state.brandKits?.[0];
      const drafts = synthesizeBrandRemixedVariantsFromAST(ast, brandKit, state.remixFacetControls);
      const variants = drafts.map((v) => ({
        id: v.id,
        themeIdea: v.themeIdea,
        layers: v.layers,
        width: v.width,
        height: v.height,
        source: 'transformed' as const,
      }));

      set({
        lastReverseEngineeredAST: ast,
        lastReferenceFacets: facets,
        agentVariants: variants,
        agentStatus: 'done',
      });

      get().updateCreativeBriefMemory({
        references: [targetLayer.name || activeArtboard.name || 'Reference Layer'],
      });
      get().addThinkingEvent(
        'Steal & Remix',
        `Extracted editable ${ast.sceneGraph.layers.length}-node AST from "${targetLayer.name || 'Image'}" and synthesized ${drafts.length} Brand Kit variants.`
      );
      return drafts;
    },

    explodeImageLayer: async (
      layerId?: string,
      mode: LayerExplodeMode = 'full',
      numLayers: number = 4,
      autoAnimate: boolean = false,
      useBrandKit: boolean = false,
      targetLanguage?: string
    ) => {
      const state = get();
      const activeArtboard =
        (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
      if (!activeArtboard) {
        state.addToast?.('No active artboard found.', 'warning');
        return null;
      }

      const targetId = layerId || state.selectedLayerIds?.[0];
      const targetLayer =
        (targetId ? activeArtboard.layers.find((l: any) => l.id === targetId && l.type === 'image') : null) ||
        activeArtboard.layers.find((l: any) => l.type === 'image');

      if (!targetLayer || targetLayer.type !== 'image' || !(targetLayer as any).src) {
        state.addToast?.('Select an image layer first to explode it into editable layers.', 'warning');
        return null;
      }

      get().addThinkingEvent(
        'Hybrid Layer Exploder',
        `Exploding "${targetLayer.name || 'Image'}" into ${numLayers} RGBA layers + live editable typography...`
      );

      const activeBrandKit = useBrandKit
        ? (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || state.brandKits?.[0]
        : null;

      const result = await explodeImageToEditableLayers(targetLayer as any, {
        mode,
        numLayers,
        trimTransparentBounds: true,
        deduplicateRasterText: true,
        cleanBackgroundText: true,
        extractVectorShapes: true,
        autoAnimate,
        applyBrandKit: activeBrandKit,
        targetLanguage,
      });

      const addedLayers = [...result.objectLayers, ...result.shapeLayers, ...result.textLayers];
      if (
        result.stats.usedQwen ||
        result.stats.backgroundTextCleaned ||
        result.stats.animated ||
        addedLayers.length > 0
      ) {
        state.beginBatch?.();
        const activeBoardId = activeArtboard.id;
        const firstInteractiveId = result.textLayers[0]?.id || result.objectLayers[0]?.id;
        set((cur) => ({
          artboards: cur.artboards.map((board: any) => {
            if (board.id !== activeBoardId) {
              return board;
            }
            const origIdx = board.layers.findIndex((l: any) => l.id === targetLayer.id);
            if (origIdx === -1) {
              return { ...board, layers: [...board.layers, ...addedLayers] };
            }
            const nextLayers = [...board.layers];
            if (result.stats.usedQwen || result.stats.backgroundTextCleaned || result.stats.animated) {
              nextLayers[origIdx] = {
                ...nextLayers[origIdx],
                name: result.backgroundLayer.name,
                src: result.backgroundLayer.src,
                aiProvenance: result.backgroundLayer.aiProvenance,
                ...(result.backgroundLayer.animation ? { animation: result.backgroundLayer.animation } : {}),
              };
            }
            nextLayers.splice(origIdx + 1, 0, ...addedLayers);
            return { ...board, layers: nextLayers };
          }),
          ...(firstInteractiveId ? { selectedLayerIds: [firstInteractiveId] } : {}),
        }));
        state.endBatch?.();

        get().addThinkingEvent(
          'Hybrid Layer Exploder',
          `Exploded "${targetLayer.name || 'Image'}" into ${result.stats.rgbaCount} RGBA layers, ${result.stats.shapeCount} vector shapes, and ${result.stats.textCount} live text layers.`
        );
        state.addToast?.(
          `Exploded into ${result.stats.rgbaCount} RGBA + ${result.stats.shapeCount} shapes + ${result.stats.textCount} live text layers.`,
          'success'
        );
      }

      return result;
    },

    resolveCommentWithAI: async (
      commentId: string,
      commentText: string,
      position?: { x: number; y: number; layerId?: string }
    ) => {
      const trimmed = (commentText || '').trim();
      if (!trimmed) {
        return null;
      }

      const state = get();
      const activeBoardId = state.activeArtboardId || state.artboards?.[0]?.id || 'active-artboard';
      const overridePin: SpatialPin | null = position
        ? {
            id: `pin_cmt_${commentId}`,
            artboardId: activeBoardId,
            x: position.x,
            y: position.y,
            nearbyLayerIds: position.layerId ? [position.layerId] : [],
            zoneSummary: `Comment pin at (${Math.round(position.x)}, ${Math.round(position.y)})`,
            createdAt: Date.now(),
          }
        : null;

      get().addThinkingEvent('Comment AI Resolver', `Applying review comment "${trimmed.slice(0, 72)}" to canvas...`);

      const decision = await get().submitUnifiedPrompt(trimmed, { overridePin });

      try {
        const { commentService } = await import('../../services/commentService');
        await Promise.race([
          commentService.resolveCanvasComment(commentId),
          new Promise<void>((r) => setTimeout(r, 1500)),
        ]);
      } catch {
        // Non-fatal if offline or comment is local-only
      }

      get().addToast?.('Applied review comment with AI and marked resolved.', 'success');
      return decision;
    },

    reverseEngineerActiveArtboard: () => {
      const state = get();
      const activeArtboard =
        (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
      if (!activeArtboard) {
        state.addToast?.('No active artboard to reverse-engineer.', 'warning');
        return null;
      }

      const ast = decompileArtboardToHierarchicalAST(activeArtboard);
      const facets = extractReferenceFacets(ast);
      const promptSpec = generateReverseEngineeredPrompt(activeArtboard);
      set({
        lastReverseEngineeredAST: ast,
        lastReferenceFacets: facets,
        lastReverseEngineeredPromptSpec: promptSpec,
      });

      get().updateCreativeBriefMemory({
        references: [activeArtboard.name || 'Active Artboard AST'],
      });
      get().addThinkingEvent(
        'AST Reverse-Engineer',
        `Decompiled "${activeArtboard.name}" (${ast.sceneGraph.layers.length} structural nodes) into editable SceneGraph AST.`
      );
      state.addToast?.(
        `Reverse-engineered "${activeArtboard.name}" (${ast.sceneGraph.layers.length} nodes).`,
        'success'
      );
      return { ast, promptSpec };
    },

    remixActiveCanvasWithBrandKit: () => {
      const state = get();
      const activeArtboard =
        (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
      if (!activeArtboard || activeArtboard.layers.length === 0) {
        state.addToast?.('Add layers to the active artboard before running Brand Remix.', 'warning');
        return [];
      }

      const ast = decompileArtboardToHierarchicalAST(activeArtboard);
      const facets = extractReferenceFacets(ast);
      const promptSpec = generateReverseEngineeredPrompt(activeArtboard);
      const brandKit =
        (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || state.brandKits?.[0];
      const drafts = synthesizeBrandRemixedVariantsFromAST(ast, brandKit, state.remixFacetControls);
      const variants = drafts.map((v) => ({
        id: v.id,
        themeIdea: v.themeIdea,
        layers: v.layers,
        width: v.width,
        height: v.height,
        source: 'transformed' as const,
      }));

      set({
        lastReverseEngineeredAST: ast,
        lastReferenceFacets: facets,
        lastReverseEngineeredPromptSpec: promptSpec,
        agentVariants: variants,
        agentStatus: 'done',
      });

      get().addThinkingEvent(
        'Brand Remix Engine',
        `Synthesized ${variants.length} editable Brand Kit remix variants (${brandKit?.name || 'Studio Default'}).`
      );
      state.addToast?.(`Generated ${variants.length} Brand Kit remix variants.`, 'success');
      return drafts;
    },

    multiplyActiveArtboardCampaign: () => {
      const state = get();
      const activeArtboard =
        (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
      if (!activeArtboard) {
        state.addToast?.('No active artboard to multiply.', 'warning');
        return null;
      }

      state.saveToHistory?.();
      const activeBrandKit =
        (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || state.brandKits?.[0] || null;
      const result = multiplyHeroToOmnichannelCampaign(activeArtboard, activeBrandKit);
      const existingIds = new Set((state.artboards || []).map((a: any) => a.id));
      const newArtboards = result.artboards.filter((a) => !existingIds.has(a.id));

      set((cur) => ({
        artboards: [...cur.artboards, ...newArtboards],
      }));

      get().addThinkingEvent(
        'Omnichannel Multiplier',
        `Multiplied "${activeArtboard.name}" into ${newArtboards.length} campaign formats (IG Carousel, 9:16 Reel, YouTube Thumb, A4 Flyer).`
      );
      state.addToast?.(
        `Multiplied "${activeArtboard.name}" into ${newArtboards.length} campaign artboards.`,
        'success'
      );
      return result;
    },

    addThinkingEvent: (agent: string, message: string) => {
      const event: ThinkingEvent = {
        id: uuidv4(),
        agent,
        message,
        timestamp: Date.now(),
      };
      set((state) => ({
        thinkingLog: [...state.thinkingLog, event],
        unifiedTimeline: [
          ...state.unifiedTimeline.slice(-149),
          {
            id: event.id,
            kind: 'thinking',
            timestamp: event.timestamp,
            event,
          },
        ],
      }));
    },

    addMessage: (message: ChatMessage) => {
      baseAssistant.addMessage(message);
      appendTimelineEntry({
        id: `tl-chat-${message.id}`,
        kind: 'chat',
        timestamp: message.timestamp || Date.now(),
        message,
      });
    },

    updateCreativeBriefMemory: (patch: Partial<CreativeBriefMemory>) => {
      const state = get();
      const dimensions = state.canvasSize || { width: 1080, height: 1080 };
      const projectId = (state as any).projectId || 'active-project';
      const current = state.creativeBriefMemory;
      const merged: CreativeBriefMemory = {
        project_id: current?.project_id || projectId,
        objective: current?.objective || '',
        palette: current?.palette || [],
        deliverables: current?.deliverables || [],
        dimensions: current?.dimensions || dimensions,
        references: current?.references || [],
        assumptions: current?.assumptions || [],
        unresolved_questions: current?.unresolved_questions || [],
        user_approved: current?.user_approved || [],
        revision_history: current?.revision_history || [],
        ...patch,
      };
      set({ creativeBriefMemory: merged });
    },

    runAgenticWorkflow: async (intent: string) => {
      await baseAgent.runAgenticWorkflow(intent);
      const after = get();
      const projectId = (after as any).projectId || 'active-project';
      const syncedBrief = mergeBriefIntoMemory(
        after.creativeBriefMemory,
        after.agentBrief,
        after.canvasSize || { width: 1080, height: 1080 },
        projectId
      );
      if (syncedBrief) {
        set({ creativeBriefMemory: syncedBrief });
      }
      if (after.agentStatus === 'clarifying' && after.agentClarification) {
        appendTimelineEntry({
          id: `tl-clarify-${Date.now()}`,
          kind: 'clarification',
          timestamp: Date.now(),
          clarification: after.agentClarification,
          resolved: false,
        });
      }
    },

    answerClarification: async (requirementKey, answer) => {
      await baseAgent.answerClarification(requirementKey, answer);
      const after = get();
      const projectId = (after as any).projectId || 'active-project';
      const syncedBrief = mergeBriefIntoMemory(
        after.creativeBriefMemory,
        after.agentBrief,
        after.canvasSize || { width: 1080, height: 1080 },
        projectId
      );
      if (syncedBrief) {
        set({ creativeBriefMemory: syncedBrief });
      }
    },

    submitUnifiedPrompt: async (prompt: string, options?: SubmitUnifiedPromptOptions) => {
      const trimmed = prompt.trim();
      if (!trimmed) {
        return null;
      }

      const state = get();
      const activeArtboard = (state.artboards || []).find((a: any) => a.id === state.activeArtboardId);
      const activeLayerCount = activeArtboard ? activeArtboard.layers.length : 0;
      const selectedLayerIds = state.selectedLayerIds || [];
      const hasStyleReference = Boolean(state.styleReference);
      const canvasSize = activeArtboard
        ? { name: activeArtboard.name || 'Custom', width: activeArtboard.width, height: activeArtboard.height }
        : state.canvasSize || { name: 'Square', width: 1080, height: 1080 };
      const now = Date.now();

      if (state.styleReference?.name) {
        get().updateCreativeBriefMemory({
          references: [state.styleReference.name],
        });
      }

      const skillProfile = detectUserSkillProfile(trimmed);
      set({ detectedSkillMode: skillProfile.level });

      // 1b. Direct Hybrid Layer Explosion command when an image layer is present on the active artboard
      const hasImageLayer = Boolean(activeArtboard?.layers?.some((l: any) => l.type === 'image'));
      const isLayerExplodeCommand =
        hasImageLayer &&
        /\b(explode|decompose|split|separate|unpack|layerize|grab\s+text|extract\s+editable\s+text|picture\s+to\s+layers?|image\s+to\s+layers?)\b.*\b(layer|layers|text|objects?|image|picture|photo|poster|graphic)\b|\b(grab\s+text|layerize\s+text|explode\s+layers)\b/i.test(
          trimmed
        );
      if (isLayerExplodeCommand && !options?.forceRoute) {
        const mode: LayerExplodeMode = /\b(grab\s+text|text\s+only|extract\s+editable\s+text|layerize\s+text)\b/i.test(
          trimmed
        )
          ? 'text_only'
          : /\b(rgba\s+only|objects?\s+only|no\s+text)\b/i.test(trimmed)
            ? 'rgba_only'
            : 'full';
        const countMatch = trimmed.match(/\b([3-8])\s*(?:[a-z-]+\s+){0,2}layers?\b/i);
        const numLayers = countMatch ? Number(countMatch[1]) : 4;
        const autoAnimate = /\b(animate|animated|kinetic|motion|reel)\b/i.test(trimmed);
        const useBrandKit = /\b(brand\s*kit|my\s+brand|brand\s+colors?|brand\s+fonts?|rebrand)\b/i.test(trimmed);
        const langMatch = trimmed.match(
          /\b(?:translate|localize|convert)\b(?:\s+\w+){0,3}\s+(?:to|into)\s+([a-zA-Z]{3,20})\b/i
        );
        const targetLanguage = langMatch ? langMatch[1] : undefined;

        const decision: LastRoutingDecision = {
          prompt: trimmed,
          intent: {
            decision: 'in_place_transform',
            confidence: 0.96,
            latencyMs: 1,
            reasoningBrief: `Hybrid Layer Exploder (${mode}, ${numLayers}L${autoAnimate ? ', kinetic' : ''}${useBrandKit ? ', brand-kit' : ''}${targetLanguage ? `, lang:${targetLanguage}` : ''}) triggered on active image layer`,
            source: 'local_fast_kernel',
          },
          route: 'copilot_mutation',
          timestamp: now,
        };
        set({ lastRoutingDecision: decision });
        appendTimelineEntry({
          id: `tl-route-${now}`,
          kind: 'routing',
          timestamp: now,
          decision,
        });
        await get().explodeImageLayer(selectedLayerIds[0], mode, numLayers, autoAnimate, useBrandKit, targetLanguage);
        return decision;
      }

      // 1. Active clarification turn takes priority over starting a fresh classification
      if (state.agentStatus === 'clarifying' && !options?.forceRoute) {
        const decision: LastRoutingDecision = {
          prompt: trimmed,
          intent: {
            decision: 'fresh_composition',
            confidence: 1.0,
            latencyMs: 0,
            reasoningBrief: 'Active clarification session: routing natural-language answer to clarification engine',
            source: 'local_fast_kernel',
          },
          route: 'clarification_turn',
          timestamp: now,
        };
        set({ lastRoutingDecision: decision });
        appendTimelineEntry({
          id: `tl-route-${now}`,
          kind: 'routing',
          timestamp: now,
          decision,
        });
        await get().answerClarification(null, trimmed);
        return decision;
      }

      // 2. Central System One classification (single source of truth)
      const intentResult = classifyUserIntentFast({
        prompt: trimmed,
        hasStyleReference,
        activeLayerCount,
        canvasSize,
      });

      const pathwayResult = routeGenerativePathwayFast(intentResult.decision);
      const route: UnifiedExecutionRoute = options?.forceRoute || resolveUnifiedExecutionRoute(intentResult.decision);

      const decision: LastRoutingDecision = {
        prompt: trimmed,
        intent: intentResult,
        pathway: pathwayResult,
        route,
        timestamp: now,
      };

      set({ lastRoutingDecision: decision });
      appendTimelineEntry({
        id: `tl-route-${now}`,
        kind: 'routing',
        timestamp: now,
        decision,
      });

      log.info('[UnifiedAISlice] System One routed prompt', {
        intent: intentResult.decision,
        route,
        confidence: intentResult.confidence,
        latencyMs: intentResult.latencyMs,
      });

      const finalPrompt = options?.selectedStyleId ? `${trimmed} style: ${options.selectedStyleId} movement` : trimmed;

      // 3. Deterministic pipeline dispatch
      switch (route) {
        case 'critique_audit': {
          await get().analyzeDesignEnhanced();
          break;
        }
        case 'copilot_mutation': {
          await get().sendMessage(trimmed, options?.overridePin);
          break;
        }
        case 'specialized_panel': {
          const curState = get();
          if (intentResult.decision === 'product_mockup') {
            curState.setActiveTab?.(NavTab.MOCKUP);
          } else if (intentResult.decision === 'text_effects_agent') {
            curState.setActiveTab?.(NavTab.TEXT_AGENT);
          } else if (intentResult.decision === 'video_generation') {
            curState.setActiveTab?.(NavTab.MOTION);
          } else if (intentResult.decision === 'omnichannel_campaign' && activeLayerCount > 0) {
            curState.multiplyActiveArtboardCampaign();
            break;
          }

          if (activeLayerCount > 0 && intentResult.decision !== 'video_generation') {
            await curState.sendMessage(trimmed, options?.overridePin);
          } else {
            await curState.runAgenticWorkflow(finalPrompt);
          }
          break;
        }
        case 'orchestrator_generate':
        default: {
          const isMultiformatAdaptation =
            activeLayerCount > 0 &&
            /\b(matching|adapt|repurpose|resize)\b.*\b(story|square|1080x1920|1080x1080|instagram|social|format|post|reel)\b/i.test(
              trimmed
            );
          if (isMultiformatAdaptation) {
            await get().sendMessage(trimmed, options?.overridePin);
            break;
          }

          const isCreationRequest = /\b(create|design|generate|build|make)\s+(a|an|me\s+a|some|new)\b/i.test(trimmed);
          const isExplicitLayerRefine =
            selectedLayerIds.length > 0 &&
            !isCreationRequest &&
            /\b(this|selected|layer|it|change|edit|make\s+it|replace|remove|recolor|resize|rewrite)\b/i.test(trimmed);

          if (isExplicitLayerRefine) {
            await get().runAgenticRefine(finalPrompt, selectedLayerIds);
          } else {
            const skeleton =
              (get().agentVariants || []).length === 0 ? get().triggerSpeculativeSkeleton(trimmed) : null;
            await get().runAgenticWorkflow(finalPrompt);
            if (get().agentStatus === 'clarifying' && (get().agentVariants || []).length === 0 && skeleton) {
              set({
                agentVariants: [
                  {
                    id: skeleton.id,
                    themeIdea: skeleton.themeIdea,
                    layers: skeleton.layers,
                    width: skeleton.width,
                    height: skeleton.height,
                    source: 'procedural' as const,
                  },
                ],
              });
            }
          }
          break;
        }
      }

      return decision;
    },

    applyAgentVariant: (variantId: string) => {
      const state = get();
      const chosen = (state.agentVariants || []).find((v) => v.id === variantId);
      baseAgent.applyAgentVariant(variantId);
      if (chosen) {
        get().updateCreativeBriefMemory({
          user_approved: [`Applied variant "${chosen.themeIdea}" (${chosen.source || 'procedural'})`],
          creative_direction: chosen.performanceReasoning || state.creativeBriefMemory?.creative_direction,
        });
      }
    },

    clearConversation: () => {
      baseAssistant.clearConversation();
      set((state) => ({
        unifiedTimeline: state.unifiedTimeline.filter((e) => e.kind !== 'chat'),
      }));
    },

    resetAgentState: () => {
      baseAgent.resetAgentState();
      set((state) => ({
        unifiedTimeline: state.unifiedTimeline.filter((e) => e.kind !== 'thinking' && e.kind !== 'clarification'),
      }));
    },

    resetUnifiedSession: (preserveBrief = false) => {
      baseAgent.resetAgentState();
      baseAssistant.clearConversation();
      set((state) => ({
        unifiedTimeline: [],
        lastRoutingDecision: null,
        creativeBriefMemory: preserveBrief ? state.creativeBriefMemory : null,
      }));
    },
  };
}
