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

  submitUnifiedPrompt: (prompt: string, options?: SubmitUnifiedPromptOptions) => Promise<LastRoutingDecision | null>;
  updateCreativeBriefMemory: (patch: Partial<CreativeBriefMemory>) => void;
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
    objective: brief.rawIntent || base.objective,
    audience: brief.audience || base.audience,
    creative_direction: brief.visualDirection || brief.tone || base.creative_direction,
    palette: brief.palette && brief.palette.length > 0 ? brief.palette : base.palette,
    deliverables: brief.designType ? Array.from(new Set([...base.deliverables, brief.designType])) : base.deliverables,
    dimensions,
    assumptions: brief.assumptions && brief.assumptions.length > 0 ? brief.assumptions : base.assumptions,
    unresolved_questions: brief.missing || base.unresolved_questions,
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
      const canvasSize = state.canvasSize || { width: 1080, height: 1080 };
      const now = Date.now();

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
          if (activeLayerCount > 0 && intentResult.decision !== 'video_generation') {
            await get().sendMessage(trimmed, options?.overridePin);
          } else {
            await get().runAgenticWorkflow(finalPrompt);
          }
          break;
        }
        case 'orchestrator_generate':
        default: {
          const isCreationRequest = /\b(create|design|generate|build|make)\s+(a|an|me\s+a|some|new)\b/i.test(trimmed);
          const isExplicitLayerRefine =
            selectedLayerIds.length > 0 &&
            !isCreationRequest &&
            /\b(this|selected|layer|it|change|edit|make\s+it|replace|remove|recolor|resize|rewrite)\b/i.test(trimmed);

          if (isExplicitLayerRefine) {
            await get().runAgenticRefine(finalPrompt, selectedLayerIds);
          } else {
            await get().runAgenticWorkflow(finalPrompt);
          }
          break;
        }
      }

      return decision;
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
