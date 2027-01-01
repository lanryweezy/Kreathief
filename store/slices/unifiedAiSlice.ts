import { v4 as uuidv4 } from '../../utils/uuid';
import { analyticsService } from '../../services/analyticsService';
import type { StoreState } from '../useStore';
import type { AgentSlice, ThinkingEvent } from './agentSlice';
import { createAssistantCore, type AIAssistantSlice } from './ai/assistantCore';
import {
  classifyUserIntentFast,
  routeGenerativePathwayFast,
  UserIntentCategory,
  GenerativeModelPathway,
  DecisionResult,
} from '../../services/systemOneDecisionEngine';
import type { CreativeBriefMemory, ClarificationResult, DesignBrief } from '../../services/clarificationEngine';
import type { ChatMessage, LockedProductReference, SpatialPin } from '../../types';
import { NavTab } from '../../types';
import { enforceLockedProductReferenceOnLayers } from '../../services/productReferenceLock';
import type {
  BrandRemixedVariantDraft,
  KreathiefSceneGraphAST,
  ReferenceFacets,
  RemixFacetControls,
  ReverseEngineeringPromptSpec,
} from '../../services/designReverseEngine';
import {
  decompileArtboardToHierarchicalAST,
  generateReverseEngineeredPrompt,
  extractEditableASTFromFlatImage,
  extractReferenceFacets,
  buildSpeculativeLayoutSkeleton,
  synthesizeBrandRemixedVariantsFromAST,
} from '../../services/designReverseEngine';
import { multiplyHeroToOmnichannelCampaign, type CampaignMultiplierResult } from '../../services/omnichannelMultiplier';
import { registerAiArtboardBaseline } from '../../services/aiDirector/evoDesignBrandBrain';
import { detectUserSkillProfile } from '../../services/skillLevelDetector';
import type { HybridExplodeResult, LayerExplodeMode } from '../../services/hybridLayerExploder';
import { handleA2UIUserAction } from './aiRoutes/a2uiActionRoute';
import { handleCritiqueAuditRoute } from './aiRoutes/critiqueAuditRoute';
import { handleCopilotMutationRoute } from './aiRoutes/copilotMutationRoute';
import { handleSpecializedPanelRoute } from './aiRoutes/specializedPanelRoute';
import { handleOrchestratorGenerateRoute } from './aiRoutes/orchestratorGenerateRoute';
import { classifyDesignIntentWithModel } from '../../services/aiDirector/intentClassifier';
import {
  getActiveArtboard,
  getActiveBrandKit,
  type UnifiedStoreGet as StoreGet,
  type UnifiedStoreSet as StoreSet,
} from './aiRoutes/sharedHelpers';

const DEFAULT_REMIX_FACET_CONTROLS_LITERAL: RemixFacetControls = {
  layoutFidelity: 85,
  colorMatch: 'brand',
  typographyMood: 'brand',
  surfaceFX: 'flat',
};
import {
  buildArtDirectionA2UISurface,
  buildBillingUpgradeA2UISurface,
  buildBrandGuardrailA2UISurface,
  buildPostExplodeA2UISurface,
  type A2UISurface,
  type A2UIUserAction,
} from '../../services/a2uiProtocol';
import { geoService } from '../../services/geoService';
import { auditArtboardAgainstBrandKit, type BrandGuardrailAuditResult } from '../../services/brandGuardrailsEngine';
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
  activeA2UISurfaces: A2UISurface[];
  creativeBriefMemory: CreativeBriefMemory | null;
  lastRoutingDecision: LastRoutingDecision | null;
  remixFacetControls: RemixFacetControls;
  smartGrammarLock: boolean;
  detectedSkillMode: 'beginner' | 'pro';
  lastReferenceFacets: ReferenceFacets | null;
  lastReverseEngineeredAST: KreathiefSceneGraphAST | null;
  lastReverseEngineeredPromptSpec: ReverseEngineeringPromptSpec | null;
  lockedProductReference: LockedProductReference | null;
  selectedStyleId: string | null;

  setSelectedStyleId: (styleId: string | null) => void;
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
  pushA2UISurface: (surface: A2UISurface, chatSummary?: string) => void;
  updateA2UISurfaceData: (surfaceId: string, patch: Record<string, unknown>) => void;
  dismissA2UISurface: (surfaceId: string) => void;
  revertA2UISurface: (surfaceId: string) => boolean;
  pinProductReference: (
    ref: Omit<LockedProductReference, 'lockedAt'> & { lockedAt?: number }
  ) => LockedProductReference;
  pinSelectedLayerAsProduct: () => LockedProductReference | null;
  clearLockedProductReference: () => void;
  emitPostExplodeA2UISurface: (result: HybridExplodeResult, sourceLayerName: string, openPanel?: boolean) => void;
  emitBillingUpgradeA2UISurface: (detail?: { remaining?: number; required?: number; reason?: string }) => void;
  runBrandGuardrailA2UIAudit: () => BrandGuardrailAuditResult | null;
  handleA2UIAction: (userAction: A2UIUserAction) => Promise<void>;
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

/**
 * Composes AgentSlice and internal assistant core into a single synchronized AI state layer
 * routed centrally through System One (zero circular imports).
 */
export function createUnifiedAISlice(
  set: StoreSet,
  get: StoreGet,
  baseAgent: AgentSlice,
  baseAssistantOverride?: AIAssistantSlice
): UnifiedAISlice {
  const baseAssistant: AIAssistantSlice =
    baseAssistantOverride ?? createAssistantCore(set as any, get as any, {} as any);
  const appendTimelineEntry = (entry: UnifiedTimelineEntry) => {
    set((state) => ({
      unifiedTimeline: [...state.unifiedTimeline.slice(-149), entry],
    }));
  };

  const replaceSurfaceInState = (targetId: string, updater: (surf: A2UISurface) => A2UISurface) => {
    set((state: any) => ({
      activeA2UISurfaces: (state.activeA2UISurfaces || []).map((s: A2UISurface) =>
        s.surfaceId === targetId ? updater(s) : s
      ),
      conversationHistory: (state.conversationHistory || []).map((msg: ChatMessage) =>
        msg.a2uiSurface?.surfaceId === targetId ? { ...msg, a2uiSurface: updater(msg.a2uiSurface) } : msg
      ),
    }));
  };

  const upsertActiveSurface = (surface: A2UISurface, replaceKind?: A2UISurface['kind']) => {
    set((state: any) => {
      const existing: A2UISurface[] = (state.activeA2UISurfaces || []).filter(
        (s: A2UISurface) => s.surfaceId !== surface.surfaceId && (!replaceKind || s.kind !== replaceKind)
      );
      return {
        activeA2UISurfaces: [...existing.slice(-5), surface],
      };
    });
  };

  return {
    ...baseAgent,
    ...baseAssistant,

    unifiedTimeline: [],
    activeA2UISurfaces: [],
    creativeBriefMemory: null,
    lastRoutingDecision: null,
    remixFacetControls: { ...DEFAULT_REMIX_FACET_CONTROLS_LITERAL },
    smartGrammarLock: true,
    detectedSkillMode: 'beginner',
    lastReferenceFacets: null,
    lastReverseEngineeredAST: null,
    lastReverseEngineeredPromptSpec: null,
    lockedProductReference: null,
    selectedStyleId: null,

    setSelectedStyleId: (styleId: string | null) => set({ selectedStyleId: styleId }),

    pushA2UISurface: (surface: A2UISurface, chatSummary?: string) => {
      upsertActiveSurface(surface, surface.kind === 'art_direction' ? 'art_direction' : undefined);
      if (chatSummary) {
        const msg: ChatMessage = {
          id: uuidv4(),
          role: 'assistant',
          content: chatSummary,
          timestamp: Date.now(),
          didMutate: false,
          a2uiSurface: surface,
        };
        get().addMessage(msg);
      }
    },

    updateA2UISurfaceData: (surfaceId: string, patch: Record<string, unknown>) => {
      replaceSurfaceInState(surfaceId, (surf) => ({
        ...surf,
        dataModel: { ...surf.dataModel, ...patch },
      }));
    },

    dismissA2UISurface: (surfaceId: string) => {
      set((state: any) => ({
        activeA2UISurfaces: (state.activeA2UISurfaces || []).filter((s: A2UISurface) => s.surfaceId !== surfaceId),
        conversationHistory: (state.conversationHistory || []).map((msg: ChatMessage) =>
          msg.a2uiSurface?.surfaceId === surfaceId
            ? { ...msg, a2uiSurface: { ...msg.a2uiSurface, dismissed: true } }
            : msg
        ),
      }));
    },

    revertA2UISurface: (surfaceId: string) => {
      const ok = get().revertGroupedSnapshot?.(`a2ui:${surfaceId}`);
      if (!ok) {
        return false;
      }
      const restoredBoard = getActiveArtboard(get());
      replaceSurfaceInState(surfaceId, (surf) => {
        let nextModel: Record<string, unknown> = surf.dataModel || {};
        if (surf.kind === 'live_properties' && restoredBoard && typeof nextModel.layerId === 'string') {
          const restoredLayer: any = (restoredBoard.layers || []).find((l: any) => l.id === nextModel.layerId);
          if (restoredLayer) {
            nextModel = {
              ...nextModel,
              opacityPct: Math.round((restoredLayer.opacity ?? 1) * 100),
              ...(restoredLayer.type === 'text'
                ? {
                    fontSize: Math.round(restoredLayer.fontSize || 48),
                    letterSpacing: Math.round(restoredLayer.letterSpacing || 0),
                    fontFamily: restoredLayer.fontFamily || 'Inter',
                    color: restoredLayer.color || '#FFFFFF',
                  }
                : {
                    cornerRadius: Math.round(restoredLayer.cornerRadius || 0),
                    color: restoredLayer.color || '#D4AF37',
                  }),
            };
          }
        }
        return {
          ...surf,
          hasMutations: false,
          dataModel: nextModel,
        };
      });
      return true;
    },

    pinProductReference: (ref) => {
      const locked: LockedProductReference = {
        ...ref,
        preservePackagingLabels: ref.preservePackagingLabels !== false,
        lockedAt: ref.lockedAt ?? Date.now(),
      };
      set({ lockedProductReference: locked });
      get().updateCreativeBriefMemory({
        references: [`Locked Product: ${locked.name}`],
      });
      get().addToast?.(`Locked product reference "${locked.name}" across formats.`, 'success');
      return locked;
    },

    pinSelectedLayerAsProduct: () => {
      const state = get();
      const board = getActiveArtboard(state);
      const selectedId = state.selectedLayerIds?.[0];
      if (!board || !selectedId) {
        state.addToast?.('Select a product or cutout image layer on canvas first.', 'warning');
        return null;
      }
      const target = (board.layers || []).find((l: any) => l.id === selectedId) as any;
      if (!target || target.type !== 'image' || !target.src) {
        state.addToast?.('Selected layer must be an image cutout.', 'warning');
        return null;
      }
      const ratio =
        target.width && target.height && target.height > 0 ? Number((target.width / target.height).toFixed(4)) : 1;
      return get().pinProductReference({
        id: `lock_${target.id}`,
        name: target.name || 'Locked Product',
        src: target.src,
        aspectRatio: ratio,
        preservePackagingLabels: true,
        sourceLayerId: target.id,
      });
    },

    clearLockedProductReference: () => {
      set({ lockedProductReference: null });
      get().addToast?.('Product reference lock cleared.', 'info');
    },

    emitPostExplodeA2UISurface: (result: HybridExplodeResult, sourceLayerName: string, openPanel = false) => {
      const state = get();
      const brandKit = getActiveBrandKit(state);
      const surface = buildPostExplodeA2UISurface({
        result,
        sourceLayerName,
        brandKit,
      });
      const summary = `Exploded "${sourceLayerName}" into ${result.stats.rgbaCount} RGBA object(s), ${result.stats.shapeCount} vector shape(s), and ${result.stats.textCount} live text layer(s). Use the controls below to edit, translate, or export.`;
      get().pushA2UISurface(surface, summary);
      if (openPanel) {
        state.setShowAIOverlay?.(true);
      }
    },

    emitBillingUpgradeA2UISurface: (detail?: { remaining?: number; required?: number; reason?: string }) => {
      const state = get();
      const remaining = typeof detail?.remaining === 'number' ? detail.remaining : Number((state as any).credits ?? 0);
      const isAfrica = geoService.detectSync().isAfrica;
      const surface = buildBillingUpgradeA2UISurface({
        remainingCredits: remaining,
        requiredCredits: detail?.required,
        reason: detail?.reason,
        isAfrica,
      });
      const summary = `You have ${Math.max(0, Math.round(remaining))} AI credits left. Select a plan or top-up below to continue.`;
      get().pushA2UISurface(surface, summary);
      state.setShowAIOverlay?.(true);
    },

    runBrandGuardrailA2UIAudit: () => {
      const state = get();
      const board = getActiveArtboard(state);
      if (!board) {
        return null;
      }
      const brandKit = getActiveBrandKit(state);
      const audit = auditArtboardAgainstBrandKit(board, brandKit);
      const surface = buildBrandGuardrailA2UISurface({
        artboard: board,
        brandKit,
        auditResult: audit,
      });
      const score = surface.dataModel.score ?? audit.score;
      const violationCount = Number(surface.dataModel.violationCount ?? audit.violations.length);
      const summary =
        violationCount > 0
          ? `Brand & Print Preflight scored ${score}/100 (${violationCount} issue(s) found). Review or Fix All below.`
          : `Brand & Print Preflight passed (${score}/100). Ready for 300 DPI CMYK PDF export.`;
      get().pushA2UISurface(surface, summary);
      return audit;
    },

    handleA2UIAction: async (userAction: A2UIUserAction) => {
      await handleA2UIUserAction({ userAction, get, set, replaceSurfaceInState });
    },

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
      analyticsService.trackFunnelStep('first_ai_or_explode');
      const activeArtboard =
        (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
      const canvasSize = activeArtboard
        ? { width: activeArtboard.width || 1080, height: activeArtboard.height || 1350 }
        : { width: state.canvasSize?.width || 1080, height: state.canvasSize?.height || 1350 };
      const brandKit = getActiveBrandKit(state) || undefined;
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
      analyticsService.trackFunnelStep('first_ai_or_explode');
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
      const brandKit = getActiveBrandKit(state) || undefined;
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
      analyticsService.trackFunnelStep('first_ai_or_explode');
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

      const activeBrandKit = useBrandKit ? getActiveBrandKit(state) : null;

      const { explodeImageToEditableLayers } = await import('../../services/hybridLayerExploder');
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
        get().emitPostExplodeA2UISurface(result, targetLayer.name || 'Image', false);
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
      const postState = get();
      const latestAssistant = [...(postState.conversationHistory || [])].reverse().find((m) => m.role === 'assistant');
      const hadError =
        postState.agentStatus === 'error' || Boolean(postState.agentError) || Boolean((latestAssistant as any)?.error);
      const needsClarification = postState.agentStatus === 'clarifying' || Boolean(latestAssistant?.needsClarification);

      if (hadError || needsClarification) {
        postState.setShowAIOverlay?.(true, 'assistant');
        get().addToast?.(
          needsClarification
            ? 'Agent needs a quick clarification before resolving this comment.'
            : 'Could not apply review comment automatically — check the Agent panel.',
          'warning'
        );
        return decision;
      }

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
      analyticsService.trackFunnelStep('first_ai_or_explode');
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
      analyticsService.trackFunnelStep('first_ai_or_explode');
      const activeArtboard =
        (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
      if (!activeArtboard || activeArtboard.layers.length === 0) {
        state.addToast?.('Add layers to the active artboard before running Brand Remix.', 'warning');
        return [];
      }

      const ast = decompileArtboardToHierarchicalAST(activeArtboard);
      const facets = extractReferenceFacets(ast);
      const promptSpec = generateReverseEngineeredPrompt(activeArtboard);
      const brandKit = getActiveBrandKit(state) || undefined;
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
      analyticsService.trackFunnelStep('first_ai_or_explode');
      const activeArtboard =
        (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0];
      if (!activeArtboard) {
        state.addToast?.('No active artboard to multiply.', 'warning');
        return null;
      }

      state.saveToHistory?.();
      const activeBrandKit = getActiveBrandKit(state);
      const result = multiplyHeroToOmnichannelCampaign(activeArtboard, activeBrandKit, state.lockedProductReference);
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
      if (activeBrandKit && auditArtboardAgainstBrandKit(activeArtboard, activeBrandKit).violations.length > 0) {
        get().runBrandGuardrailA2UIAudit();
      }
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
      set((s: any) => ({
        activeA2UISurfaces: (s.activeA2UISurfaces || []).filter((surf: A2UISurface) => surf.kind !== 'art_direction'),
      }));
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
      if (after.agentStatus !== 'clarifying') {
        set((s: any) => ({
          activeA2UISurfaces: (s.activeA2UISurfaces || []).filter((surf: A2UISurface) => surf.kind !== 'art_direction'),
        }));
      }
    },

    proceedWithAssumptions: async () => {
      set((s: any) => ({
        activeA2UISurfaces: (s.activeA2UISurfaces || []).filter((surf: A2UISurface) => surf.kind !== 'art_direction'),
      }));
      await baseAgent.proceedWithAssumptions?.();
    },

    dismissClarification: () => {
      baseAgent.dismissClarification?.();
      set((s: any) => ({
        activeA2UISurfaces: (s.activeA2UISurfaces || []).filter((surf: A2UISurface) => surf.kind !== 'art_direction'),
      }));
    },

    submitUnifiedPrompt: async (prompt: string, options?: SubmitUnifiedPromptOptions) => {
      let trimmed = prompt.trim();
      if (!trimmed) {
        return null;
      }

      const state = get();
      analyticsService.trackFunnelStep('first_ai_or_explode');

      // Phase 5 #9: Interruptible Mid-Flight Steering — abort in-flight work cleanly without losing partial layers
      const isBusyNow =
        state.agentStatus === 'strategy' ||
        state.agentStatus === 'creative' ||
        state.agentStatus === 'searching' ||
        state.agentStatus === 'rendering' ||
        state.agentStatus === 'critic' ||
        state.agentStatus === 'performance' ||
        Boolean((state as any).isTyping);
      const liveBoardForSteer = (state.artboards || []).find((a: any) => a.id === state.activeArtboardId);
      if (isBusyNow) {
        const { evaluateMidFlightSteering } = await import('../../services/visionUxCoachingEngine');
        const steer = evaluateMidFlightSteering({
          isCurrentlyBusy: true,
          newPrompt: trimmed,
          activeLayers: liveBoardForSteer?.layers || [],
        });
        if (steer.isMidFlightSteer) {
          get().cancelAgenticWorkflow?.();
          get().saveToHistory?.();
          trimmed = steer.correctedPrompt;
          get().addThinkingEvent?.('Steering', steer.narration);
        }
      }
      const effectivePrompt = trimmed;

      const activeArtboard = (get().artboards || []).find((a: any) => a.id === get().activeArtboardId);
      const activeLayerCount = activeArtboard ? activeArtboard.layers.length : 0;
      const selectedLayerIds = state.selectedLayerIds || [];
      const hasStyleReference = Boolean(state.styleReference);
      const canvasSize = activeArtboard
        ? { name: activeArtboard.name || 'Custom', width: activeArtboard.width, height: activeArtboard.height }
        : state.canvasSize || { name: 'Square', width: 1080, height: 1080 };
      const now = Date.now();

      // Phase 5 #8: Explicit Credit & Cost Transparency Before Heavy Actions
      const {
        estimateHeavyWorkflowCreditCost,
        isDesignCritiqueCoachingRequest,
        runSeniorArtDirectorCritique,
        applyCritiqueFixAll,
        createAtomicTurnCheckpoint,
        buildProactiveNextStepChips,
      } = await import('../../services/visionUxCoachingEngine');

      const costEstimate = estimateHeavyWorkflowCreditCost(effectivePrompt);
      if (costEstimate.requiresConfirmation && !options?.forceRoute) {
        get().addMessage({ id: uuidv4(), role: 'user', content: effectivePrompt, timestamp: now });
        get().addMessage({
          id: uuidv4(),
          role: 'assistant',
          content: `${costEstimate.workflowLabel} will use ${costEstimate.breakdown}. Confirm to proceed or choose a faster, lighter option below.`,
          timestamp: Date.now(),
          didMutate: false,
          needsClarification: true,
          quickReplies: [costEstimate.confirmChip, costEstimate.fasterCheaperChip],
        });
        return {
          prompt: effectivePrompt,
          intent: {
            decision: 'fresh_composition',
            confidence: 0.95,
            latencyMs: 1,
            reasoningBrief: `Explicit credit transparency gate (${costEstimate.estimatedCredits} credits)`,
            source: 'local_fast_kernel',
          },
          route: 'clarification_turn',
          timestamp: now,
        };
      }

      // Phase 5 #10: Design Critique & Coaching Mode (Pinpoint top 3 visual weaknesses + 1-click "Fix All 3")
      const isFixAllCritiqueReply =
        /^apply\s+all\s+\d+\s+(?:automatic\s+(?:layout|design\s+check)|senior\s+art\s+director\s+critique)\s+fixes/i.test(
          effectivePrompt
        );
      if (isFixAllCritiqueReply && activeArtboard && activeLayerCount > 0) {
        const beforeArtboards = structuredClone(get().artboards || []);
        const beforeLayers = structuredClone(activeArtboard.layers);
        const beforeBg = activeArtboard.backgroundColor || '#0E1015';
        const report = runSeniorArtDirectorCritique(activeArtboard);
        const applied = applyCritiqueFixAll(activeArtboard.layers, report.weaknesses);
        get().saveToHistory?.();
        get().setLayers?.(applied.layers);
        registerAiArtboardBaseline(activeArtboard.id, applied.layers, {
          brandKey: get().activeBrandKitId || undefined,
        });
        const checkpoint = createAtomicTurnCheckpoint({
          artboardId: activeArtboard.id,
          beforeArtboards,
          selectedLayerIds: get().selectedLayerIds || [],
          beforeLayers,
          beforeBackground: beforeBg,
          afterLayers: applied.layers,
          afterBackground: beforeBg,
        });
        get().addMessage({ id: uuidv4(), role: 'user', content: effectivePrompt, timestamp: now });
        get().addMessage({
          id: uuidv4(),
          role: 'assistant',
          content: `Applied all ${report.weaknesses.length} automatic layout fixes across ${applied.fixedIds.length} layer(s). Hold Compare to flash Before vs. After or click Revert anytime.`,
          timestamp: Date.now(),
          didMutate: true,
          turnCheckpoint: checkpoint,
          quickReplies: buildProactiveNextStepChips(
            { ...activeArtboard, layers: applied.layers },
            (get().artboards || []).length
          ),
        });
        return {
          prompt: effectivePrompt,
          intent: {
            decision: 'in_place_transform',
            confidence: 1.0,
            latencyMs: 1,
            reasoningBrief: 'Executed 1-click Fix All 3 Automatic Design Check repairs',
            source: 'local_fast_kernel',
          },
          route: 'critique_audit',
          timestamp: now,
        };
      }

      if (
        isDesignCritiqueCoachingRequest(effectivePrompt) &&
        !/\b(wcag|accessibility|a11y|color\s*blind)\b/i.test(effectivePrompt) &&
        activeArtboard &&
        activeLayerCount > 0 &&
        !options?.forceRoute
      ) {
        const report = runSeniorArtDirectorCritique(activeArtboard);
        get().addMessage({ id: uuidv4(), role: 'user', content: effectivePrompt, timestamp: now });
        get().addMessage({
          id: uuidv4(),
          role: 'assistant',
          content: report.coachingMessage,
          timestamp: Date.now(),
          didMutate: false,
          quickReplies: report.quickReplies,
        });
        return {
          prompt: effectivePrompt,
          intent: {
            decision: 'accessibility_audit',
            confidence: 0.98,
            latencyMs: 1,
            reasoningBrief: `Automatic Design Check (${report.rubric.overallScore}/100, ${report.weaknesses.length} weaknesses pinpointed)`,
            source: 'local_fast_kernel',
          },
          route: 'critique_audit',
          timestamp: now,
        };
      }

      if (state.styleReference?.name) {
        get().updateCreativeBriefMemory({
          references: [state.styleReference.name],
        });
      }

      // Always extract & lock negative constraints ("no neon", "don't cover the face") into persistent session memory (#10)
      const { extractNegativeConstraints } = await import('../../services/preFlightBriefEngine');
      const negativeConstraints = extractNegativeConstraints(trimmed);
      if (negativeConstraints.length > 0) {
        get().updateCreativeBriefMemory({
          negative_constraints: negativeConstraints,
        });
      }

      const skillProfile = detectUserSkillProfile(trimmed);
      set({ detectedSkillMode: skillProfile.level });

      // 1a. Fast-path Brand Guardrails & Print Preflight A2UI card
      const isGuardrailPreflightCommand =
        /\b(brand\s+guardrails?|brand\s+check|brand\s+audit|print\s+preflight|preflight\s+check|check\s+bleed)\b/i.test(
          trimmed
        );
      if (isGuardrailPreflightCommand && !options?.forceRoute && activeArtboard) {
        const decision: LastRoutingDecision = {
          prompt: trimmed,
          intent: {
            decision: 'accessibility_audit',
            confidence: 0.97,
            latencyMs: 1,
            reasoningBrief: 'A2UI Brand Guardrail & Print Preflight audit launched on active artboard',
            source: 'local_fast_kernel',
          },
          route: 'critique_audit',
          timestamp: now,
        };
        set({ lastRoutingDecision: decision });
        appendTimelineEntry({
          id: `tl-route-${now}`,
          kind: 'routing',
          timestamp: now,
          decision,
        });
        get().runBrandGuardrailA2UIAudit();
        return decision;
      }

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

      // 1. Active clarification or plan-approval turn takes priority over starting a fresh classification
      if ((state.agentStatus === 'clarifying' || state.agentStatus === 'planning') && !options?.forceRoute) {
        const isPlanning = state.agentStatus === 'planning';
        const isApprovalReply =
          isPlanning &&
          /^(?:looks?\s+good|build\s+it|approve|approved|go\s+ahead|yes|ship\s+it|proceed|confirm)\b/i.test(trimmed);
        const decision: LastRoutingDecision = {
          prompt: trimmed,
          intent: {
            decision: 'fresh_composition',
            confidence: 1.0,
            latencyMs: 0,
            reasoningBrief: isPlanning
              ? isApprovalReply
                ? 'Art direction plan approved: launching build'
                : 'Art direction plan adjustment requested'
              : 'Active clarification session: routing natural-language answer to clarification engine',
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
        if (isPlanning) {
          if (isApprovalReply) {
            await get().approveCreativePlan();
          } else {
            await get().adjustCreativePlan(trimmed);
          }
        } else {
          await get().answerClarification(null, trimmed);
        }
        return decision;
      }

      // 2. Central System One + Small Schema-Enforced Model Intent Classifier (#16)
      let intentResult = classifyUserIntentFast({
        prompt: trimmed,
        hasStyleReference,
        activeLayerCount,
        canvasSize,
      });

      if (!options?.forceRoute && intentResult.confidence < 0.85) {
        const llmStart = performance.now();
        const llmIntent = await classifyDesignIntentWithModel(trimmed, {
          hasCanvasLayers: activeLayerCount > 0,
          hasSelectedLayer: Boolean((state.selectedLayerIds || []).length > 0),
          hasStyleReference,
          activeLayerCount,
          canvasSize,
          activeTab: String(state.activeTab || ''),
        });
        if (llmIntent.classifierSource === 'llm' && llmIntent.confidence >= intentResult.confidence) {
          intentResult = {
            decision: llmIntent.mappedLegacyCategory,
            confidence: llmIntent.confidence,
            latencyMs: Math.round(performance.now() - llmStart),
            reasoningBrief: `${llmIntent.reason} (${llmIntent.modelUsed}, ${llmIntent.promptVersion})`,
            source: 'cloud_decision_model',
          };
        }
      }

      const pathwayResult = routeGenerativePathwayFast(intentResult.decision);
      const hasLayerMention = /(?:^|\s)@(?:"[^"]{1,60}"|[A-Za-z0-9_-]{2,40})/.test(trimmed);
      const isSingleElementCanvasEdit =
        activeLayerCount > 0 &&
        /\b(add|insert|place|put|drop|create|make)\s+(a|an|the)?\s*(badge|pill|button|cta|qr|divider|line|icon|logo|label|tag|price|date|watermark|caption|subhead|headline|border|frame|shape|circle|box|sticker)\b/i.test(
          trimmed
        ) &&
        !/\b(poster|flyer|banner|thumbnail|story|reel|carousel|deck|brochure|campaign|invitation|card|cover|billboard)\b/i.test(
          trimmed
        );
      const route: UnifiedExecutionRoute =
        options?.forceRoute ||
        (options?.overridePin || (hasLayerMention && activeLayerCount > 0) || isSingleElementCanvasEdit
          ? 'copilot_mutation'
          : resolveUnifiedExecutionRoute(intentResult.decision));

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

      if (options && 'selectedStyleId' in options) {
        const nextStyleId = options.selectedStyleId ?? null;
        if (nextStyleId !== get().selectedStyleId) {
          set({ selectedStyleId: nextStyleId });
        }
      }
      const activeStyleId = get().selectedStyleId;
      let finalPrompt = trimmed;
      if (activeStyleId) {
        try {
          const { getStyleById } = await import('../../services/designStyleDatabase');
          const styleEntry = getStyleById(activeStyleId);
          finalPrompt = styleEntry
            ? `${trimmed} [Style: ${styleEntry.name} — palette ${styleEntry.palette.background}/${styleEntry.palette.primary}/${styleEntry.palette.accent}, fonts ${styleEntry.typography.headlineFont} + ${styleEntry.typography.bodyFont}]`
            : `${trimmed} style: ${activeStyleId} movement`;
        } catch {
          finalPrompt = `${trimmed} style: ${activeStyleId} movement`;
        }
      }

      // 3. Per-route modular dispatch (#19)
      switch (route) {
        case 'critique_audit': {
          await handleCritiqueAuditRoute({ trimmed, now, get });
          break;
        }
        case 'copilot_mutation': {
          await handleCopilotMutationRoute({
            trimmed,
            now,
            overridePin: options?.overridePin,
            get,
            set,
            upsertActiveSurface,
          });
          break;
        }
        case 'specialized_panel': {
          await handleSpecializedPanelRoute({
            trimmed,
            finalPrompt,
            now,
            decision: intentResult.decision,
            activeLayerCount,
            overridePin: options?.overridePin,
            get,
          });
          break;
        }
        case 'orchestrator_generate':
        default: {
          await handleOrchestratorGenerateRoute({
            trimmed,
            effectivePrompt,
            finalPrompt,
            activeLayerCount,
            selectedLayerIds,
            overridePin: options?.overridePin,
            get,
          });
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
        void import('../../services/copyBrandIntelligenceEngine').then(({ recordTasteSignalFromPrompt }) => {
          recordTasteSignalFromPrompt(chosen.themeIdea || '', chosen.artDirectionMode || chosen.themeIdea);
        });
        get().updateCreativeBriefMemory({
          user_approved: [`Applied variant "${chosen.themeIdea}" (${chosen.source || 'procedural'})`],
          creative_direction: chosen.performanceReasoning || state.creativeBriefMemory?.creative_direction,
        });
        const afterApply = get();
        const curBoard = getActiveArtboard(afterApply);
        const bk = getActiveBrandKit(afterApply);
        if (curBoard && bk && auditArtboardAgainstBrandKit(curBoard, bk).violations.length > 0) {
          get().runBrandGuardrailA2UIAudit();
        }
      }
    },

    clearConversation: () => {
      baseAssistant.clearConversation();
      set((state) => ({
        unifiedTimeline: state.unifiedTimeline.filter((e) => e.kind !== 'chat'),
        activeA2UISurfaces: [],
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
        activeA2UISurfaces: [],
        lastRoutingDecision: null,
        creativeBriefMemory: preserveBrief ? state.creativeBriefMemory : null,
        lockedProductReference: preserveBrief ? state.lockedProductReference : null,
      }));
    },
  };
}
