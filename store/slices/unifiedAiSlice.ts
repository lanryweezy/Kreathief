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
import {
  rebuildArtboardsFromMotionBlueprint,
  selectMotionBlueprintForPrompt,
} from '../../services/motionBlueprintEngine';
import { generateStaticAdBatch, AD_BATCH_PRODUCT_PRESETS } from '../../services/adBatchEngine';
import { generateLaunchDropKit } from '../../services/launchDropEngine';
import { computeDefaultChromePadding, computeFitRectViewport } from '../../utils/viewportZoom';
import { tidyUpLayers } from '../../utils/layoutUtils';
import { registerAiArtboardBaseline } from '../../services/aiDirector/evoDesignBrandBrain';
import { detectUserSkillProfile } from '../../services/skillLevelDetector';
import type { HybridExplodeResult, LayerExplodeMode } from '../../services/hybridLayerExploder';

const DEFAULT_REMIX_FACET_CONTROLS_LITERAL: RemixFacetControls = {
  layoutFidelity: 85,
  colorMatch: 'brand',
  typographyMood: 'brand',
  surfaceFX: 'flat',
};
import {
  ART_DIRECTION_RATIO_OPTIONS,
  buildArtDirectionA2UISurface,
  buildBillingUpgradeA2UISurface,
  buildBrandGuardrailA2UISurface,
  buildLivePropertyA2UISurface,
  buildPostExplodeA2UISurface,
  refreshLiveContrastInSurface,
  type A2UISurface,
  type A2UIUserAction,
} from '../../services/a2uiProtocol';
import { geoService } from '../../services/geoService';
import {
  auditArtboardAgainstBrandKit,
  enforceBrandKitGuardrails,
  type BrandGuardrailAuditResult,
} from '../../services/brandGuardrailsEngine';
import { computeWcagContrastRatio } from '../../services/canvasDesignLinter';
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

type StoreSet = (partial: Partial<StoreState> | ((state: StoreState) => Partial<StoreState>)) => void;
type StoreGet = () => StoreState;

function getActiveBrandKit(state: StoreState) {
  if (!state.activeBrandKitId || state.useBrandInPrompts === false) {
    return null;
  }
  return (state.brandKits || []).find((b: any) => b.id === state.activeBrandKitId) || null;
}

function getActiveArtboard(state: StoreState) {
  return (state.artboards || []).find((a: any) => a.id === state.activeArtboardId) || state.artboards?.[0] || null;
}

function resolveSurfaceFxPatch(fxId: string): Record<string, any> {
  switch (fxId) {
    case 'liquid-chrome':
      return {
        metallicFinish: { enabled: true, style: 'silver', shine: 0.9 },
        gradient: { enabled: true, type: 'linear', angle: 135, colors: ['#F8FAFC', '#94A3B8', '#E2E8F0', '#475569'] },
        shadow: { color: 'rgba(0,0,0,0.55)', blur: 18, offsetX: 0, offsetY: 6 },
      };
    case 'gold-chrome':
      return {
        color: '#FDE047',
        metallicFinish: { enabled: true, style: 'gold', shine: 0.92 },
        gradient: { enabled: true, type: 'linear', angle: 135, colors: ['#FEF08A', '#D4AF37', '#FDE68A', '#854D0E'] },
        shadow: { color: 'rgba(133,77,14,0.5)', blur: 16, offsetX: 0, offsetY: 5 },
      };
    case 'neon-glow':
      return {
        color: '#38BDF8',
        metallicFinish: undefined,
        gradient: undefined,
        shadow: { color: 'rgba(56,189,248,0.85)', blur: 24, offsetX: 0, offsetY: 0 },
        stroke: { enabled: true, color: '#E0F2FE', width: 1 },
      };
    case 'hard-shadow':
      return {
        metallicFinish: undefined,
        shadow: { color: 'rgba(0,0,0,0.85)', blur: 0, offsetX: 6, offsetY: 6 },
      };
    case 'flat':
    default:
      return {
        metallicFinish: undefined,
        gradient: undefined,
        shadow: undefined,
      };
  }
}

function triggerBrowserBlobDownload(blob: Blob, filename: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const dlUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = dlUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
}

function repairPrintPreflightBoard(artboard: any) {
  const w = artboard.width || 1080;
  const h = artboard.height || 1080;
  let repairedCount = 0;

  const layers = (artboard.layers || []).map((layer: any) => {
    let next = layer;
    if (layer.type === 'text' && (layer.fontSize || 16) < 12) {
      next = { ...next, fontSize: 14 };
      repairedCount++;
    }
    const lw = next.width || 0;
    const lh = next.height || 0;
    if (lw > 0 && lh > 0) {
      const ix = Math.max(0, Math.min((next.x || 0) + lw, w) - Math.max(next.x || 0, 0));
      const iy = Math.max(0, Math.min((next.y || 0) + lh, h) - Math.max(next.y || 0, 0));
      if ((ix * iy) / (lw * lh) < 0.5) {
        const clampedX = Math.max(24, Math.min(Math.max(24, w - lw - 24), next.x || 0));
        const clampedY = Math.max(24, Math.min(Math.max(24, h - lh - 24), next.y || 0));
        next = { ...next, x: clampedX, y: clampedY };
        repairedCount++;
      }
    }
    return next;
  });

  return { artboard: { ...artboard, layers }, repairedCount };
}

function resolveTargetLayerForCopilot(state: StoreState, prompt: string) {
  const board = getActiveArtboard(state);
  if (!board || !Array.isArray(board.layers) || board.layers.length === 0) {
    return null;
  }
  const selectedId = state.selectedLayerIds?.[0];
  if (selectedId) {
    const found = board.layers.find((l: any) => l.id === selectedId);
    if (found) {
      return found;
    }
  }
  const textLayers = board.layers.filter((l: any) => l.type === 'text');
  if (
    textLayers.length > 0 &&
    /\b(headline|title|heading|subhead|text|font|copy|pop|contrast|spacing|word|tagline)\b/i.test(prompt)
  ) {
    return textLayers.reduce((best: any, cur: any) => ((cur.fontSize || 0) > (best.fontSize || 0) ? cur : best));
  }
  return textLayers[0] || board.layers[board.layers.length - 1] || null;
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
      const state = get();
      const { surfaceId, action, payload = {}, dataModel } = userAction;

      const MUTATING_A2UI_ACTIONS = new Set([
        'post_explode.edit_copy',
        'post_explode.translate_copy',
        'post_explode.apply_brand_kit',
        'post_explode.multiply_campaign',
        'layer.update_prop',
        'layer.apply_surface_fx',
        'layer.fix_contrast',
        'guardrail.fix_all',
      ]);
      const tracksGroupedUndo = MUTATING_A2UI_ACTIONS.has(action);
      if (tracksGroupedUndo) {
        get().captureGroupedSnapshot?.(`a2ui:${surfaceId}`);
        state.beginBatch?.();
      }

      let mutatedCanvas = false;
      const runA2UIActionBody = async () => {
        if (
          action === 'art_direction.select_palette' ||
          action === 'art_direction.select_ratio' ||
          action === 'art_direction.select_mood' ||
          action === 'art_direction.answer_field'
        ) {
          if (action === 'art_direction.answer_field') {
            const fieldKey = String(payload.fieldKey || '');
            const fieldVal = String(payload.value ?? '');
            if (fieldKey) {
              replaceSurfaceInState(surfaceId, (surf) => ({
                ...surf,
                dataModel: {
                  ...surf.dataModel,
                  answers: { ...((surf.dataModel.answers as Record<string, unknown>) || {}), [fieldKey]: fieldVal },
                },
              }));
            }
            return;
          }
          const patch: Record<string, unknown> = {};
          if (payload.paletteId) {
            patch.paletteId = payload.paletteId;
          }
          if (payload.value && action === 'art_direction.select_ratio') {
            patch.aspectRatio = payload.value;
          }
          if (payload.value && action === 'art_direction.select_mood') {
            patch.mood = payload.value;
          }
          get().updateA2UISurfaceData(surfaceId, patch);
          return;
        }

        if (action === 'art_direction.dismiss') {
          get().dismissA2UISurface(surfaceId);
          get().dismissClarification?.();
          return;
        }

        if (action === 'art_direction.apply_and_generate') {
          const paletteList = (Array.isArray(dataModel.palettes) ? dataModel.palettes : []) as Array<{
            id: string;
            label: string;
            colors: string[];
          }>;
          const selectedPalette = paletteList.find((p) => p.id === dataModel.paletteId) || paletteList[0];
          const selectedRatio =
            ART_DIRECTION_RATIO_OPTIONS.find((r) => r.id === dataModel.aspectRatio) || ART_DIRECTION_RATIO_OPTIONS[0];
          const mood = String(dataModel.mood || 'Editorial Luxury');
          const originalPrompt = String(dataModel.prompt || state.agentIntent || 'Design poster');
          const fieldAnswers = (
            dataModel.answers && typeof dataModel.answers === 'object' ? dataModel.answers : {}
          ) as Record<string, string>;
          const nonEmptyAnswers: Record<string, string> = {};
          const answerClauses: string[] = [];
          for (const [k, v] of Object.entries(fieldAnswers)) {
            const clean = String(v || '').trim();
            if (clean) {
              nonEmptyAnswers[k] = clean;
              answerClauses.push(`${k}: ${clean}`);
            }
          }

          state.setCanvasSize?.({
            name: selectedRatio.label,
            width: selectedRatio.width,
            height: selectedRatio.height,
          });

          const activeBoard = getActiveArtboard(get());
          if (activeBoard && (!activeBoard.layers || activeBoard.layers.length === 0)) {
            set((cur: any) => ({
              artboards: (cur.artboards || []).map((ab: any) =>
                ab.id === activeBoard.id ? { ...ab, width: selectedRatio.width, height: selectedRatio.height } : ab
              ),
            }));
          }

          get().updateCreativeBriefMemory({
            palette: selectedPalette?.colors || [],
            creative_direction: mood,
            dimensions: { width: selectedRatio.width, height: selectedRatio.height },
          });
          get().dismissA2UISurface(surfaceId);

          set((cur: any) => ({
            agentAnswers: { ...(cur.agentAnswers || {}), ...nonEmptyAnswers, judgment: 'true' },
            agentClarification: null,
          }));

          const extraInfo = answerClauses.length > 0 ? ` ${answerClauses.join('. ')}.` : '';
          const directionPrompt = `Design brief: ${originalPrompt}.${extraInfo} Palette: ${selectedPalette ? `${selectedPalette.label} (${selectedPalette.colors.join(', ')})` : 'curated luxury'}. Size: ${selectedRatio.width}x${selectedRatio.height} (${selectedRatio.label}). Mood: ${mood}.`;

          await get().runAgenticWorkflow(directionPrompt);
          return;
        }

        if (action === 'art_direction.proceed_assumptions') {
          get().dismissA2UISurface(surfaceId);
          await get().proceedWithAssumptions?.();
          return;
        }

        if (action === 'post_explode.edit_copy') {
          const layerId = String(payload.layerId || '');
          const text = String(payload.text ?? '');
          if (layerId) {
            mutatedCanvas = true;
            state.updateLayer?.(layerId, { text } as any);
            replaceSurfaceInState(surfaceId, (surf) => ({
              ...surf,
              dataModel: {
                ...surf.dataModel,
                copy: { ...((surf.dataModel.copy as Record<string, unknown>) || {}), [layerId]: text },
              },
            }));
          }
          return;
        }

        if (action === 'post_explode.translate_copy') {
          const targetLanguage = String(payload.language || '').trim();
          const activeBoard = getActiveArtboard(state);
          if (!targetLanguage || !activeBoard) {
            return;
          }
          const idSet = new Set<string>(
            Array.isArray(dataModel.explodedTextLayerIds) ? (dataModel.explodedTextLayerIds as string[]) : []
          );
          const targetTexts = (activeBoard.layers || []).filter(
            (l: any) => l.type === 'text' && (idSet.size === 0 || idSet.has(l.id))
          ) as any[];
          const shapeIdSet = new Set<string>(
            Array.isArray(dataModel.explodedShapeLayerIds) ? (dataModel.explodedShapeLayerIds as string[]) : []
          );
          const targetShapes = (activeBoard.layers || []).filter(
            (l: any) => shapeIdSet.has(l.id) && (l.type === 'rectangle' || l.type === 'circle' || l.type === 'pill')
          ) as any[];

          const { localizeExtractedTextLayers } = await import('../../services/hybridLayerExploder');
          const localized = await localizeExtractedTextLayers(targetTexts, targetShapes, targetLanguage);
          const byId = new Map(localized.map((tl) => [tl.id, tl]));
          const nextCopyMap: Record<string, string> = {
            ...((dataModel.copy as Record<string, string>) || {}),
          };
          localized.forEach((tl) => {
            nextCopyMap[tl.id] = tl.text;
          });

          mutatedCanvas = true;
          set((cur: any) => ({
            artboards: (cur.artboards || []).map((ab: any) =>
              ab.id === activeBoard.id
                ? {
                    ...ab,
                    layers: (ab.layers || []).map((l: any) => byId.get(l.id) || l),
                  }
                : ab
            ),
          }));
          replaceSurfaceInState(surfaceId, (surf) => ({
            ...surf,
            dataModel: { ...surf.dataModel, copy: nextCopyMap },
          }));
          state.addToast?.(`Translated ${localized.length} text layer(s) to ${targetLanguage}.`, 'success');
          return;
        }

        if (action === 'post_explode.apply_brand_kit') {
          const activeBoard = getActiveArtboard(state);
          const brandKit = getActiveBrandKit(state);
          if (!activeBoard || !brandKit) {
            return;
          }
          const textIdSet = new Set<string>(
            Array.isArray(dataModel.explodedTextLayerIds) ? (dataModel.explodedTextLayerIds as string[]) : []
          );
          const shapeIdSet = new Set<string>(
            Array.isArray(dataModel.explodedShapeLayerIds) ? (dataModel.explodedShapeLayerIds as string[]) : []
          );
          const clonedTexts = (activeBoard.layers || [])
            .filter((l: any) => l.type === 'text' && (textIdSet.size === 0 || textIdSet.has(l.id)))
            .map((l: any) => ({ ...l }));
          const clonedShapes = (activeBoard.layers || [])
            .filter(
              (l: any) => shapeIdSet.has(l.id) && (l.type === 'rectangle' || l.type === 'circle' || l.type === 'pill')
            )
            .map((l: any) => ({ ...l }));

          const { applyBrandKitToExplodedLayers } = await import('../../services/hybridLayerExploder');
          applyBrandKitToExplodedLayers(clonedShapes, clonedTexts, brandKit);
          const byId = new Map<string, any>([
            ...clonedTexts.map((t: any) => [t.id, t] as const),
            ...clonedShapes.map((s: any) => [s.id, s] as const),
          ]);

          mutatedCanvas = true;
          state.saveToHistory?.();
          set((cur: any) => ({
            artboards: (cur.artboards || []).map((ab: any) =>
              ab.id === activeBoard.id ? { ...ab, layers: (ab.layers || []).map((l: any) => byId.get(l.id) || l) } : ab
            ),
          }));
          state.addToast?.(`Applied "${brandKit.name}" Brand Kit to exploded layers.`, 'success');
          return;
        }

        if (action === 'post_explode.export_psd') {
          const activeBoard = getActiveArtboard(state);
          if (!activeBoard) {
            return;
          }
          const { exportLayersToPsd } = await import('../../services/psdService');
          const blob = await exportLayersToPsd(
            activeBoard.width || 1080,
            activeBoard.height || 1080,
            activeBoard.layers || []
          );
          const safeName = String(dataModel.sourceLayerName || activeBoard.name || 'kreathief-layers').replace(
            /[^a-z0-9-_]/gi,
            '_'
          );
          triggerBrowserBlobDownload(blob, `${safeName}.psd`);
          state.addToast?.('Exported multi-layer .PSD file.', 'success');
          return;
        }

        if (action === 'post_explode.export_video') {
          const activeBoard = getActiveArtboard(state);
          if (!activeBoard) {
            return;
          }
          const clonedLayers = (activeBoard.layers || []).map((l: any) => ({ ...l }));
          const imageLayers = clonedLayers.filter((l: any) => l.type === 'image');
          const bgLayer = imageLayers[0] || ({} as any);
          const objLayers = imageLayers.slice(1);
          const shapeLayers = clonedLayers.filter(
            (l: any) => l.type === 'rectangle' || l.type === 'circle' || l.type === 'pill'
          );
          const textLayers = clonedLayers.filter((l: any) => l.type === 'text');
          const { applyKineticPosterChoreography } = await import('../../services/hybridLayerExploder');
          applyKineticPosterChoreography(bgLayer, objLayers, shapeLayers, textLayers);
          const animatedBoard = { ...activeBoard, layers: clonedLayers };
          set((cur: any) => ({
            artboards: (cur.artboards || []).map((ab: any) => (ab.id === activeBoard.id ? animatedBoard : ab)),
          }));
          const { exportArtboardToVideo, getSupportedVideoMimeType } =
            await import('../../services/videoExportService');
          const blob = await exportArtboardToVideo(animatedBoard, { fps: 30, durationSeconds: 4, scale: 1 });
          const ext = getSupportedVideoMimeType().includes('mp4') ? 'mp4' : 'webm';
          const safeName = String(dataModel.sourceLayerName || activeBoard.name || 'kreathief-kinetic').replace(
            /[^a-z0-9-_]/gi,
            '_'
          );
          triggerBrowserBlobDownload(blob, `${safeName}.${ext}`);
          state.addToast?.(`Exported animated kinetic video (.${ext}).`, 'success');
          return;
        }

        if (action === 'post_explode.multiply_campaign') {
          const campRes = get().multiplyActiveArtboardCampaign();
          if (campRes) {
            mutatedCanvas = true;
          }
          return;
        }

        if (action === 'layer.update_prop') {
          const layerId = String(dataModel.layerId || '');
          const propKey = String(payload.propKey || '');
          const value = payload.value;
          if (!layerId || !propKey) {
            return;
          }
          const patch: Record<string, any> =
            propKey === 'opacityPct'
              ? { opacity: Math.max(0.05, Math.min(1, Number(value) / 100)) }
              : { [propKey]: value };
          mutatedCanvas = true;
          state.updateLayer?.(layerId, patch);

          if (propKey === 'color') {
            const bg = String(
              dataModel.artboardBackgroundColor || getActiveArtboard(state)?.backgroundColor || '#0B0B0D'
            );
            replaceSurfaceInState(surfaceId, (surf) => refreshLiveContrastInSurface(surf, String(value), bg));
          } else {
            get().updateA2UISurfaceData(surfaceId, { [propKey]: value });
          }
          return;
        }

        if (action === 'layer.apply_surface_fx') {
          const layerId = String(dataModel.layerId || '');
          const fxId = String(payload.value || 'flat');
          if (!layerId) {
            return;
          }
          mutatedCanvas = true;
          const fxPatch = resolveSurfaceFxPatch(fxId);
          state.updateLayer?.(layerId, fxPatch);
          const bg = String(
            dataModel.artboardBackgroundColor || getActiveArtboard(state)?.backgroundColor || '#0B0B0D'
          );
          if (typeof fxPatch.color === 'string') {
            replaceSurfaceInState(surfaceId, (surf) =>
              refreshLiveContrastInSurface(
                { ...surf, dataModel: { ...surf.dataModel, surfaceFX: fxId } },
                fxPatch.color,
                bg
              )
            );
          } else {
            get().updateA2UISurfaceData(surfaceId, { surfaceFX: fxId });
          }
          return;
        }

        if (action === 'layer.fix_contrast') {
          const layerId = String(dataModel.layerId || '');
          if (!layerId) {
            return;
          }
          mutatedCanvas = true;
          const bg = String(
            dataModel.artboardBackgroundColor || getActiveArtboard(state)?.backgroundColor || '#0B0B0D'
          );
          const whiteRatio = computeWcagContrastRatio('#FFFFFF', bg) ?? 1;
          const darkRatio = computeWcagContrastRatio('#0B0B0D', bg) ?? 1;
          const bestColor = whiteRatio >= darkRatio ? '#FFFFFF' : '#0B0B0D';
          state.updateLayer?.(layerId, { color: bestColor } as any);
          replaceSurfaceInState(surfaceId, (surf) => refreshLiveContrastInSurface(surf, bestColor, bg));
          state.addToast?.(`Updated fill to ${bestColor} for WCAG AA/AAA contrast.`, 'success');
          return;
        }

        if (action === 'layer.trigger_explode') {
          const layerId = String(dataModel.layerId || '');
          await get().explodeImageLayer(layerId || undefined);
          return;
        }

        if (action === 'guardrail.select_layer') {
          const layerId = String(payload.layerId || '');
          if (layerId) {
            state.selectLayer?.(layerId);
          }
          return;
        }

        if (action === 'guardrail.fix_all') {
          const activeBoard = getActiveArtboard(state);
          if (!activeBoard) {
            return;
          }
          mutatedCanvas = true;
          const brandKit = getActiveBrandKit(state);
          state.saveToHistory?.();

          const { artboard: brandRepaired } = enforceBrandKitGuardrails(activeBoard, brandKit);
          const { artboard: fullyRepaired } = repairPrintPreflightBoard(brandRepaired);

          set((cur: any) => ({
            artboards: (cur.artboards || []).map((ab: any) => (ab.id === activeBoard.id ? fullyRepaired : ab)),
          }));

          const nextSurface = buildBrandGuardrailA2UISurface({
            artboard: fullyRepaired,
            brandKit,
          });
          const rebuilt: A2UISurface = { ...nextSurface, surfaceId, hasMutations: true };
          replaceSurfaceInState(surfaceId, () => rebuilt);
          state.addToast?.(`Repaired board (${rebuilt.dataModel.score}/100 on Brand & Print Preflight).`, 'success');
          return;
        }

        if (action === 'guardrail.export_print_pdf') {
          const activeBoard = getActiveArtboard(state);
          if (!activeBoard) {
            return;
          }
          const { exportToPrintPDF } = await import('../../services/exportService');
          await exportToPrintPDF(
            activeBoard.width || 1080,
            activeBoard.height || 1080,
            activeBoard.layers || [],
            activeBoard.name || 'kreathief-print',
            { bleed: true, cropMarks: true, cmyk: true } as any
          );
          state.addToast?.('Exported 300 DPI Print PDF with 3mm bleed & crop marks.', 'success');
          return;
        }

        if (action === 'billing.select_tier') {
          const planTier = String(payload.value || 'pro_monthly');
          get().updateA2UISurfaceData(surfaceId, { planTier });
          return;
        }

        if (action === 'billing.checkout_paystack') {
          const planTier = String(dataModel.planTier || 'pro_monthly') as any;
          try {
            const { billingService } = await import('../../services/billingService');
            const checkoutUrl = await billingService.createPaystackCheckout(undefined, planTier);
            billingService.redirectToCheckout(checkoutUrl);
          } catch (err: any) {
            state.addToast?.(err?.message || 'Could not start Paystack checkout.', 'error');
          }
          return;
        }

        if (action === 'billing.checkout_stripe') {
          const planTier = String(dataModel.planTier || 'pro_monthly');
          const priceId =
            planTier === 'pro_annual'
              ? 'price_pro_annual'
              : planTier === 'credit_pack'
                ? 'price_credit_pack'
                : 'price_pro_monthly';
          try {
            const { billingService } = await import('../../services/billingService');
            const checkoutUrl = await billingService.createStripeCheckout(priceId);
            billingService.redirectToCheckout(checkoutUrl);
          } catch (err: any) {
            state.addToast?.(err?.message || 'Could not start Stripe checkout.', 'error');
          }
          return;
        }

        if (action === 'billing.open_pricing_modal') {
          (state as any).setShowPricingModal?.(true);
        }
      };

      try {
        await runA2UIActionBody();
      } finally {
        if (tracksGroupedUndo) {
          // captureGroupedSnapshot already recorded the single pre-surface snapshot;
          // release the batch suppression without pushing a duplicate per-action entry.
          set((cur: any) => {
            const nextDepth = Math.max(0, (cur.__batchDepth || 1) - 1);
            return {
              __batchDepth: nextDepth,
              __hasPendingBatchChange: false,
              __batchPreSnapshot: nextDepth === 0 ? null : cur.__batchPreSnapshot,
            };
          });
          if (mutatedCanvas) {
            replaceSurfaceInState(surfaceId, (surf) => (surf.hasMutations ? surf : { ...surf, hasMutations: true }));
          }
        }
      }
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
      const isFixAllCritiqueReply = /^apply\s+all\s+3\s+senior\s+art\s+director\s+critique\s+fixes/i.test(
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
          content: `Applied all ${report.weaknesses.length} Senior Art Director fixes across ${applied.fixedIds.length} layer(s). Hold Compare to flash Before vs. After or click Revert anytime.`,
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
            reasoningBrief: 'Executed 1-click Fix All 3 Senior Art Director critique repairs',
            source: 'local_fast_kernel',
          },
          route: 'critique_audit',
          timestamp: now,
        };
      }

      if (
        isDesignCritiqueCoachingRequest(effectivePrompt) &&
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
            reasoningBrief: `Senior Art Director Critique Mode (${report.rubric.overallScore}/100, ${report.weaknesses.length} weaknesses pinpointed)`,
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

      // 2. Central System One classification (single source of truth)
      const intentResult = classifyUserIntentFast({
        prompt: trimmed,
        hasStyleReference,
        activeLayerCount,
        canvasSize,
      });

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

      // 3. Deterministic pipeline dispatch
      switch (route) {
        case 'critique_audit': {
          await get().analyzeDesignEnhanced();
          const curState = get();
          const curBoard = getActiveArtboard(curState);
          const bk = getActiveBrandKit(curState);
          if (curBoard && bk && auditArtboardAgainstBrandKit(curBoard, bk).violations.length > 0) {
            curState.runBrandGuardrailA2UIAudit();
          }
          break;
        }
        case 'copilot_mutation': {
          const wantsTidyUp =
            /\b(tidy\s*up|clean\s*up\s*(?:the\s*)?spacing|align\s+and\s+distribute|auto-align\s+layers|fix\s+layer\s+spacing)\b/i.test(
              trimmed
            );
          if (wantsTidyUp) {
            const curState = get();
            curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
            const board = getActiveArtboard(curState);
            const boardLayers = Array.isArray(board?.layers) ? board.layers : [];
            const selectedIds = new Set(curState.selectedLayerIds || []);
            const selectedTargets = boardLayers.filter((l: any) => selectedIds.has(l.id) && !l.locked);
            const fallbackTargets = boardLayers.filter(
              (l: any) => l.visible !== false && !l.locked && !/\b(bg|background|backdrop|canvas)\b/i.test(l.name || '')
            );
            const targets = selectedTargets.length >= 3 ? selectedTargets : fallbackTargets;

            if (targets.length >= 3) {
              const updatesArr = tidyUpLayers(targets);
              const patchMap: Record<string, any> = {};
              updatesArr.forEach((u) => {
                patchMap[u.id] = u.changes;
              });
              curState.saveToHistory?.();
              curState.updateLayers?.(patchMap);
              curState.addMessage({
                id: uuidv4(),
                role: 'assistant',
                content: `Tidied up spacing and alignment across ${targets.length} layers on the active artboard (0 credits). Press Ctrl+Z or click Undo if you want to revert.`,
                timestamp: Date.now(),
                didMutate: true,
              });
            } else {
              curState.addMessage({
                id: uuidv4(),
                role: 'assistant',
                content:
                  'Select or add at least 3 unlocked layers on the active artboard to run 1-click Tidy Up spacing.',
                timestamp: Date.now(),
                didMutate: false,
              });
            }
            break;
          }

          await get().sendMessage(trimmed, options?.overridePin);
          const afterState = get();
          const hist = afterState.conversationHistory || [];
          const latestMsg = hist[hist.length - 1];
          if (latestMsg && latestMsg.role === 'assistant' && latestMsg.didMutate && !latestMsg.a2uiSurface) {
            const targetLayer = resolveTargetLayerForCopilot(afterState, trimmed);
            if (targetLayer) {
              const curBoard = getActiveArtboard(afterState);
              const propSurface = buildLivePropertyA2UISurface({
                layer: targetLayer,
                artboardBackgroundColor: curBoard?.backgroundColor,
                brandKit: getActiveBrandKit(afterState),
              });
              upsertActiveSurface(propSurface, 'live_properties');
              set((s: any) => ({
                conversationHistory: (s.conversationHistory || []).map((m: ChatMessage) =>
                  m.id === latestMsg.id ? { ...m, a2uiSurface: propSurface } : m
                ),
              }));
            }
          }
          break;
        }
        case 'specialized_panel': {
          const curState = get();
          if (intentResult.decision === 'product_mockup') {
            curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
            curState.setActiveTab?.(NavTab.MOCKUP);
            curState.addMessage({
              id: uuidv4(),
              role: 'assistant',
              content:
                'Opened the 3D Mockup Studio for your active design. Pick a product surface to preview lighting, perspective warp, and print finishes.',
              timestamp: Date.now(),
              didMutate: false,
            });
            break;
          } else if (intentResult.decision === 'text_effects_agent') {
            curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
            const targetLayer = resolveTargetLayerForCopilot(curState, trimmed);
            curState.setActiveTab?.(NavTab.TEXT_AGENT);
            if (targetLayer && targetLayer.type === 'text') {
              const lowerFx = trimmed.toLowerCase();
              const fxId = lowerFx.includes('gold')
                ? 'gold-chrome'
                : lowerFx.includes('neon')
                  ? 'neon-glow'
                  : lowerFx.includes('shadow') || lowerFx.includes('3d')
                    ? 'hard-shadow'
                    : 'liquid-chrome';
              const fxPatch = resolveSurfaceFxPatch(fxId);
              curState.saveToHistory?.();
              curState.updateLayer?.(targetLayer.id, fxPatch as any);
              curState.addMessage({
                id: uuidv4(),
                role: 'assistant',
                content: `Applied ${fxId.replace('-', ' ')} surface FX directly to "${targetLayer.name || 'Headline'}" (0 credits) and opened the Text Effects studio for further curve, warp, and metallic fine-tuning.`,
                timestamp: Date.now(),
                didMutate: true,
              });
            } else {
              curState.addMessage({
                id: uuidv4(),
                role: 'assistant',
                content:
                  'Opened the Text Effects studio so you can apply curved warps, metallic/rhinestone finishes, and custom lettering.',
                timestamp: Date.now(),
                didMutate: false,
              });
            }
            break;
          } else if (intentResult.decision === 'video_generation') {
            curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
            const wantsAutonomousFilm =
              /\b(launch|create|build|make|generate|film|tour|reel|promo|teaser|video|motion\.md|blueprint|screenshot|showcase|intro)\b/i.test(
                trimmed
              );

            if (wantsAutonomousFilm) {
              const selection = selectMotionBlueprintForPrompt(trimmed);
              const activeKit = getActiveBrandKit(curState);
              const canvasScreenshots: string[] = [];
              for (const b of curState.artboards || []) {
                for (const l of b.layers || []) {
                  if (l.type === 'image' && (l as any).src && !canvasScreenshots.includes((l as any).src)) {
                    canvasScreenshots.push((l as any).src);
                  }
                }
              }
              if (activeKit?.productCutouts?.[0]?.src && !canvasScreenshots.includes(activeKit.productCutouts[0].src)) {
                canvasScreenshots.push(activeKit.productCutouts[0].src);
              }

              const resolvedBrand = selection.brandName || activeKit?.name || 'Kreathief';
              const rebuilt = rebuildArtboardsFromMotionBlueprint(selection.blueprint, {
                brandName: resolvedBrand,
                tagline:
                  trimmed.length <= 90 && !/^(create|build|make|generate)\b/i.test(trimmed)
                    ? trimmed
                    : `${resolvedBrand} - Design, animate, and launch from one editable studio.`,
                productUrl: activeKit?.domain || 'kreathief.com',
                ctaText: 'START FREE',
                heroImageUrl: canvasScreenshots[0],
                screenshotUrls: canvasScreenshots,
                autoAttachSfx: true,
                sfxKitId: selection.sfxKitId,
                brandKit: activeKit,
                useBrandKitColors: Boolean(activeKit),
                useBrandKitFonts: Boolean(activeKit),
                includeLogo: Boolean(activeKit),
                aspectOverride: selection.aspectOverride,
              });

              curState.saveToHistory?.();
              curState.setArtboards?.(rebuilt.artboards);
              curState.setActiveArtboardId?.(rebuilt.artboards[0].id);
              curState.setActiveTab?.(NavTab.MOTION);
              curState.setShowMotionTimeline?.(true);
              curState.setMotionDuration?.(rebuilt.artboards[0].motionSettings?.duration || 2.4);
              curState.setMotionCurrentTime?.(0.6);

              if (typeof requestAnimationFrame === 'function' && typeof document !== 'undefined') {
                requestAnimationFrame(() => {
                  requestAnimationFrame(() => {
                    const stageParent = document.querySelector('[data-testid="canvas-stage"]')?.parentElement;
                    if (!stageParent) {
                      return;
                    }
                    const vw = stageParent.clientWidth || window.innerWidth;
                    const vh = stageParent.clientHeight || window.innerHeight;
                    const first = rebuilt.artboards[0];
                    const { padX, padY } = computeDefaultChromePadding(vw, vh, true);
                    const { zoom: fitZoom, pan } = computeFitRectViewport(
                      { x: first.x, y: first.y, width: first.width, height: first.height },
                      vw,
                      vh,
                      padX,
                      padY,
                      0.1,
                      1
                    );
                    const liveState = get();
                    liveState.setZoom?.(fitZoom);
                    liveState.setPanOffset?.(pan);
                  });
                });
              }

              const shotSummary =
                canvasScreenshots.length > 0
                  ? ` Grounded ${canvasScreenshots.length} real visual${canvasScreenshots.length === 1 ? '' : 's'} from your canvas.`
                  : '';

              curState.addMessage({
                id: uuidv4(),
                role: 'assistant',
                content: `Built a ${rebuilt.sceneCount}-scene (${rebuilt.totalDurationSec}s, ${rebuilt.blueprint.aspectRatio}) editable launch film using "${rebuilt.blueprint.name}" with ${selection.sfxKitId} procedural SFX (0 credits, WCAG ${rebuilt.minContrastRatio}:1).${shotSummary} Every layer, text block, and browser frame stays 100% editable on the timeline—click Export MP4 or Lottie JSON in the Motion Studio when ready.`,
                timestamp: Date.now(),
                didMutate: true,
              });
            } else {
              curState.setActiveTab?.(NavTab.MOTION);
              curState.addMessage({
                id: uuidv4(),
                role: 'assistant',
                content:
                  'Opened the Motion Studio so you can choreograph layer entrances or export a short video reel.',
                timestamp: Date.now(),
                didMutate: false,
              });
            }
            break;
          } else if (intentResult.decision === 'omnichannel_campaign') {
            const fitArtboard = (firstBoard: any) => {
              if (!firstBoard || typeof requestAnimationFrame !== 'function' || typeof document === 'undefined') {
                return;
              }
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  const stageParent = document.querySelector('[data-testid="canvas-stage"]')?.parentElement;
                  if (!stageParent) {
                    return;
                  }
                  const vw = stageParent.clientWidth || window.innerWidth;
                  const vh = stageParent.clientHeight || window.innerHeight;
                  const { padX, padY } = computeDefaultChromePadding(vw, vh, true);
                  const { zoom: fitZoom, pan } = computeFitRectViewport(
                    { x: firstBoard.x, y: firstBoard.y, width: firstBoard.width, height: firstBoard.height },
                    vw,
                    vh,
                    padX,
                    padY,
                    0.1,
                    1
                  );
                  const liveState = get();
                  liveState.setZoom?.(fitZoom);
                  liveState.setPanOffset?.(pan);
                });
              });
            };

            const wantsAdBatch =
              /\b(ad\s*batch|12\s*(?:static\s*)?ads?|static\s*ad\s*batch|meta\s*ads?\s*batch)\b/i.test(trimmed);
            const wantsLaunchDrop = /\b(launch\s*drop|6-piece|six-piece|launch\s*kit|product\s*launch\s*pack)\b/i.test(
              trimmed
            );

            if (wantsAdBatch) {
              curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
              const activeKit = getActiveBrandKit(curState);
              const forMatch = trimmed.match(/\bfor\s+([A-Z][A-Za-z0-9&-]+(?:\s+[A-Z][A-Za-z0-9&-]+){0,2})/);
              const brandName = forMatch ? forMatch[1].trim() : activeKit?.name || 'Street Heart';
              const isStreetwear = /\b(streetwear|hoodie|crewneck|450gsm|merch|apparel|fashion)\b/i.test(trimmed);
              const isSkincare = /\b(skincare|serum|beauty|glow|cosmetic)\b/i.test(trimmed);
              const styleId = isStreetwear ? 'streetwear-drop' : isSkincare ? 'luxury-sand' : 'obsidian-dtc';
              const productImg =
                activeKit?.productCutouts?.[0]?.src ||
                (isStreetwear
                  ? AD_BATCH_PRODUCT_PRESETS[0].src
                  : isSkincare
                    ? AD_BATCH_PRODUCT_PRESETS[6].src
                    : AD_BATCH_PRODUCT_PRESETS[4].src);

              const batch = generateStaticAdBatch({
                brandName,
                productName: isStreetwear ? '450GSM Acid-Wash Boxy Hoodie' : `${brandName} Studio Offer`,
                headline:
                  trimmed.length <= 100 && !/^(create|build|make|generate)\b/i.test(trimmed)
                    ? trimmed
                    : `${brandName} engineered to outperform generic alternatives.`,
                offerPrice: isStreetwear ? '$88' : '$15/mo',
                compareAtPrice: isStreetwear ? '$130' : '$49/mo',
                ctaText: isStreetwear ? 'Shop Drop' : 'Start Free',
                productUrl: activeKit?.domain || 'kreathief.com',
                productImageUrl: productImg,
                styleId,
                brandKit: activeKit,
                lockBrandKit: Boolean(activeKit),
              });

              const stagedBoards = batch.ads.map((v, idx) => ({
                ...v.artboard,
                x: (idx % 4) * 1240,
                y: Math.floor(idx / 4) * 2040,
              }));

              curState.saveToHistory?.();
              curState.setArtboards?.(stagedBoards);
              curState.setActiveArtboardId?.(stagedBoards[0].id);
              fitArtboard(stagedBoards[0]);

              curState.addMessage({
                id: uuidv4(),
                role: 'assistant',
                content: `Generated a 12-Angle Static Ad Batch for "${brandName}" (${styleId}, 4:5 Feed + 1:1 Square + 9:16 Story, 0 credits, WCAG ${batch.minContrastRatio}:1). All 12 editable Meta/TikTok ad artboards are staged on your canvas—select any headline, price badge, or cutout to customize or export.`,
                timestamp: Date.now(),
                didMutate: true,
              });
              break;
            }

            if (wantsLaunchDrop) {
              curState.addMessage({ id: uuidv4(), role: 'user', content: trimmed, timestamp: now });
              const activeKit = getActiveBrandKit(curState);
              const forMatch = trimmed.match(/\bfor\s+([A-Z][A-Za-z0-9&-]+(?:\s+[A-Z][A-Za-z0-9&-]+){0,2})/);
              const brandName = forMatch ? forMatch[1].trim() : activeKit?.name || 'Kreathief';
              const kit = generateLaunchDropKit({
                rawInput: trimmed,
                brandName,
                productUrl: activeKit?.domain || 'kreathief.com',
                brandKit: activeKit,
                lockBrandKit: Boolean(activeKit),
              });

              const stagedBoards = kit.pieces.map((p, idx) => ({
                ...p.artboards[0],
                name: `${String(idx + 1).padStart(2, '0')} - ${p.title}`,
                x: (idx % 3) * 2060,
                y: Math.floor(idx / 3) * 2060,
              }));

              curState.saveToHistory?.();
              curState.setArtboards?.(stagedBoards);
              curState.setActiveArtboardId?.(stagedBoards[0].id);
              fitArtboard(stagedBoards[0]);

              curState.addMessage({
                id: uuidv4(),
                role: 'assistant',
                content: `Generated a coordinated 6-Piece Launch Drop for "${brandName}" (16:9 Launch Film, 9:16 Reel, 4:5 Feed Post, X Header, Product Hunt Card, and 450GSM Mockup — 0 credits). All 6 editable pieces are staged on your workspace.`,
                timestamp: Date.now(),
                didMutate: true,
              });
              break;
            }

            if (activeLayerCount > 0) {
              curState.multiplyActiveArtboardCampaign();
              break;
            }
          }

          if (activeLayerCount > 0) {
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
            get().addMessage({
              id: uuidv4(),
              role: 'user',
              content: trimmed,
              timestamp: Date.now(),
            });
            await get().runAgenticRefine(finalPrompt, selectedLayerIds);
          } else {
            const beforeGenArtboards = structuredClone(get().artboards || []);
            const beforeGenBoard = (get().artboards || []).find((a: any) => a.id === get().activeArtboardId);
            const beforeGenLayers = beforeGenBoard ? structuredClone(beforeGenBoard.layers) : [];
            const beforeGenBg = beforeGenBoard?.backgroundColor || get().canvasBackgroundColor || '#0E1015';

            get().addMessage({
              id: uuidv4(),
              role: 'user',
              content: effectivePrompt,
              timestamp: Date.now(),
            });
            await get().runAgenticWorkflow(finalPrompt);
            if (get().agentStatus === 'done') {
              const variants = get().agentVariants || [];
              const count = variants.length;
              if (count > 0) {
                const primaryVariant = variants[0];
                const rationaleNote = primaryVariant?.creativeRationale
                  ? `\n\n${primaryVariant.creativeRationale}`
                  : '';
                const brandNote = primaryVariant?.brandKitExplanation ? ` ${primaryVariant.brandKitExplanation}` : '';
                const afterBoard = (get().artboards || []).find((a: any) => a.id === get().activeArtboardId);
                if (afterBoard && (afterBoard.layers || []).length > 0) {
                  registerAiArtboardBaseline(afterBoard.id, afterBoard.layers, {
                    brandKey: get().activeBrandKitId || undefined,
                  });
                }
                const turnCheckpoint = afterBoard
                  ? createAtomicTurnCheckpoint({
                      artboardId: afterBoard.id,
                      beforeArtboards: beforeGenArtboards,
                      selectedLayerIds: get().selectedLayerIds || [],
                      beforeLayers: beforeGenLayers,
                      beforeBackground: beforeGenBg,
                      afterLayers: afterBoard.layers || [],
                      afterBackground: afterBoard.backgroundColor || '#0E1015',
                    })
                  : undefined;

                const nextStepChips = buildProactiveNextStepChips(afterBoard || null, (get().artboards || []).length);
                const copyChips = (primaryVariant?.copyAbSuggestions || []).slice(0, 2).map((alt) => ({
                  label: alt.label,
                  prompt: alt.prompt,
                }));
                const combinedChips = [...nextStepChips, ...copyChips].slice(0, 5);

                get().addMessage({
                  id: uuidv4(),
                  role: 'assistant',
                  content:
                    (count > 1
                      ? `Staged ${count} distinct editable directions side by side on the canvas. Use the comparison bar above the canvas to focus, refine, or keep your favorite direction.`
                      : `Placed the generated design directly onto the canvas. Every layer is live and editable.`) +
                    brandNote +
                    rationaleNote,
                  timestamp: Date.now(),
                  didMutate: true,
                  ...(turnCheckpoint ? { turnCheckpoint } : {}),
                  ...(combinedChips.length > 0 ? { quickReplies: combinedChips } : {}),
                });
              }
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
