import { StateCreator } from 'zustand';
import {
  AIAssistantState,
  AgentToolStep,
  DesignCritique,
  DesignSuggestion,
  ChatMessage,
  DesignContext,
  SpatialPin,
  TurnCheckpoint,
} from '../../../types';
import type { DesignCritiqueResult } from '../../../services/designCritiqueEngine';
import { analyticsService } from '../../../services/analyticsService';
import { getAIErrorMessage } from '../../../utils/errorMessages';
import { log } from '../../../utils/log';
import { v4 as uuidv4 } from '../../../utils/uuid';
import type { StoreState } from '../../useStore';
import { revertAgentChangeInArtboards } from '../../../utils/agentChangeSet';
import {
  loadWorkspaceStudioRules,
  normalizeStudioRules,
  saveWorkspaceStudioRules,
  type StudioRules,
} from '../../../services/aiDirector/studioRulesEngine';
import { recordAgentTurnTrace, recordUserChangeRejection } from '../../../services/aiDirector/onlineEvalTelemetry';

function fastCloneArtboards<T>(value: T): T {
  try {
    if (typeof structuredClone === 'function') {
      return structuredClone(value);
    }
  } catch {
    // Fall back to JSON cloning if non-cloneable fields exist
  }
  return JSON.parse(JSON.stringify(value));
}

export interface AIAssistantSlice extends AIAssistantState {
  // Actions
  toggleAssistant: () => void;
  minimizeAssistant: () => void;
  moveAssistant: (x: number, y: number) => void;
  setAutoSuggest: (enabled: boolean) => void;

  // Spatial Pinning
  setSpatialPinMode: (enabled: boolean) => void;
  setSpatialPin: (pin: SpatialPin | null) => void;
  clearSpatialPin: () => void;

  // Analysis
  analyzeCurrentDesign: () => Promise<void>;
  sendMessage: (
    message: string,
    overridePin?: SpatialPin | null,
    agentRunOptions?: import('../../../services/copilot/copilotTypes').CopilotAgentRunOptions & { displayText?: string }
  ) => Promise<void>;
  clearConversation: () => void;
  restoreTurnCheckpoint: (messageId: string) => boolean;
  previewTurnCheckpoint: (messageId: string | null) => void;

  // Plan Mode & per-change Accept / Reject (Agentic Roadmap Phase 1)
  agentPlanModeEnabled: boolean;
  setAgentPlanModeEnabled: (enabled: boolean) => void;
  runApprovedAgentPlan: (messageId: string, stepIndex?: number | null) => Promise<void>;
  cancelAgentPlan: (messageId: string) => void;
  rejectAgentChange: (messageId: string, changeId: string) => boolean;
  acceptAllAgentChanges: (messageId: string) => void;

  // Studio Rules (AGENTS.md) & Best-of-N candidate switching (Agentic Roadmap Phase 2)
  workspaceStudioRules: StudioRules;
  projectStudioRules: Partial<StudioRules> | null;
  setWorkspaceStudioRules: (rules: Partial<StudioRules>) => void;
  setProjectStudioRules: (rules: Partial<StudioRules> | null) => void;
  applyBestOfNCandidate: (messageId: string, candidateId: string) => boolean;

  // Enhanced critique
  enhancedCritique: DesignCritiqueResult | null;
  analyzeDesignEnhanced: () => Promise<DesignCritiqueResult | null>;

  // Suggestions
  dismissSuggestion: (suggestionId: string) => void;
  applySuggestion: (suggestionId: string) => void;

  // Real-time analysis
  triggerRealtimeAnalysis: (changeType?: string, layerId?: string) => Promise<void>;

  // Internal state management
  setAnalyzing: (analyzing: boolean) => void;
  setCritique: (critique: DesignCritique | undefined) => void;
  addMessage: (message: ChatMessage) => void;
}

const initialState: AIAssistantState = {
  isActive: false,
  isAnalyzing: false,
  streamingResponseText: '',
  streamingStepStatus: null,
  streamingToolSteps: [],
  previewingCheckpointMessageId: null,
  currentCritique: undefined,
  enhancedCritique: null,
  conversationHistory: [],
  lastAnalysis: 0,
  autoSuggest: true,
  position: { x: typeof window !== 'undefined' ? window.innerWidth - 420 : 800, y: 100 },
  isMinimized: false,
  isSpatialPinMode: false,
  spatialPin: null,
};

export const createAssistantCore: StateCreator<StoreState, [], [], AIAssistantSlice> = (set, get) => {
  let liveBeforePreviewSnapshot: TurnCheckpoint | null = null;

  return {
    ...initialState,

    // ===== Plan Mode & per-change Accept / Reject (Agentic Roadmap Phase 1) =====
    agentPlanModeEnabled: (() => {
      try {
        return typeof window === 'undefined' || window.localStorage?.getItem('kreathief_agent_plan_mode') !== 'off';
      } catch {
        return true;
      }
    })(),

    setAgentPlanModeEnabled: (enabled: boolean) => {
      try {
        window.localStorage?.setItem('kreathief_agent_plan_mode', enabled ? 'on' : 'off');
      } catch {
        // Ignore storage errors
      }
      set({ agentPlanModeEnabled: enabled } as any);
    },

    // ===== Studio Rules (AGENTS.md) & Best-of-N candidate switching (Phase 2) =====
    workspaceStudioRules: loadWorkspaceStudioRules(),
    projectStudioRules: null,

    setWorkspaceStudioRules: (rules) => {
      const normalized = normalizeStudioRules(rules);
      saveWorkspaceStudioRules(normalized);
      set({ workspaceStudioRules: normalized } as any);
    },

    setProjectStudioRules: (rules) => {
      set({ projectStudioRules: rules ? normalizeStudioRules(rules) : null } as any);
    },

    applyBestOfNCandidate: (messageId: string, candidateId: string) => {
      const state = get() as any;
      const msg: ChatMessage | undefined = (state.conversationHistory || []).find(
        (m: ChatMessage) => m.id === messageId
      );
      const candidate = msg?.bestOfNCandidates?.find((c) => c.id === candidateId);
      if (!candidate) {
        return false;
      }

      const currentSnapshot: TurnCheckpoint = {
        artboards: fastCloneArtboards(state.artboards || []),
        activeArtboardId: state.activeArtboardId,
        canvasBackgroundColor: state.canvasBackgroundColor,
        selectedLayerIds: [...(state.selectedLayerIds || [])],
      };

      const targetId = candidate.artboard.id || state.activeArtboardId;
      const nextArtboards = (state.artboards || []).map((ab: any) =>
        ab.id === targetId ? fastCloneArtboards(candidate.artboard) : ab
      );

      const markActive = (m: ChatMessage) => (m.id === messageId ? { ...m, activeCandidateId: candidateId } : m);

      set((s: any) => ({
        artboards: nextArtboards,
        conversation: (s.conversation || []).map(markActive),
        conversationHistory: (s.conversationHistory || []).map(markActive),
        past: [
          ...(s.past || []).slice(-49),
          { timestamp: Date.now(), type: 'snapshot' as const, state: currentSnapshot },
        ],
        future: [],
        hasUnsavedChanges: true,
      }));
      state.addToast?.(`Switched to "${candidate.label}" (${candidate.score}/100)`, 'info');
      return true;
    },

    runApprovedAgentPlan: async (messageId: string, stepIndex?: number | null) => {
      const msg: ChatMessage | undefined = (get().conversationHistory || []).find(
        (m: ChatMessage) => m.id === messageId
      );
      const plan = msg?.agentPlan;
      if (!plan || get().isAnalyzing) {
        return;
      }
      const isSingle = typeof stepIndex === 'number' && Boolean(plan.steps[stepIndex]);
      const updatedPlan = {
        ...plan,
        steps: plan.steps.map((s, i) => (!isSingle || i === stepIndex ? { ...s, status: 'done' as const } : s)),
      };
      const allDone = updatedPlan.steps.every((s) => s.status === 'done');
      set((s: any) => {
        const mapMsg = (m: ChatMessage) =>
          m.id === messageId
            ? {
                ...m,
                agentPlan: updatedPlan,
                awaitingPlanApproval: !allDone,
                planResolved: allDone ? ('approved' as const) : undefined,
              }
            : m;
        return {
          conversation: (s.conversation || []).map(mapMsg),
          conversationHistory: (s.conversationHistory || []).map(mapMsg),
        };
      });
      const displayText = isSingle
        ? `Run plan step ${(stepIndex as number) + 1}: ${plan.steps[stepIndex as number].title}`
        : `Run approved plan (${plan.steps.length} steps)`;
      await get().sendMessage(plan.originalPrompt, undefined, {
        approvedPlan: plan,
        planStepIndex: isSingle ? (stepIndex as number) : null,
        displayText,
      });
    },

    cancelAgentPlan: (messageId: string) => {
      set((s: any) => {
        const mapMsg = (m: ChatMessage) =>
          m.id === messageId ? { ...m, awaitingPlanApproval: false, planResolved: 'cancelled' as const } : m;
        return {
          conversation: (s.conversation || []).map(mapMsg),
          conversationHistory: (s.conversationHistory || []).map(mapMsg),
        };
      });
    },

    rejectAgentChange: (messageId: string, changeId: string) => {
      const state = get() as any;
      const msg: ChatMessage | undefined = (state.conversationHistory || []).find(
        (m: ChatMessage) => m.id === messageId
      );
      const change = msg?.changeSet?.find((c) => c.id === changeId);
      if (!msg || !change || (msg.rejectedChangeIds || []).includes(changeId)) {
        return false;
      }
      const currentSnapshot: TurnCheckpoint = {
        artboards: fastCloneArtboards(state.artboards || []),
        activeArtboardId: state.activeArtboardId,
        canvasBackgroundColor: state.canvasBackgroundColor,
        canvasFilters: state.canvasFilters ? { ...state.canvasFilters } : undefined,
        canvasSize: state.canvasSize ? { ...state.canvasSize } : undefined,
        selectedLayerIds: [...(state.selectedLayerIds || [])],
      };
      const nextArtboards = revertAgentChangeInArtboards(state.artboards || [], change);
      set((s: any) => {
        const mapMsg = (m: ChatMessage) =>
          m.id === messageId ? { ...m, rejectedChangeIds: [...(m.rejectedChangeIds || []), changeId] } : m;
        return {
          artboards: nextArtboards,
          selectedLayerIds: (s.selectedLayerIds || []).filter(
            (id: string) => id !== change.layerId || change.kind !== 'added'
          ),
          past: [
            ...(s.past || []).slice(-49),
            { timestamp: Date.now(), type: 'snapshot' as const, state: currentSnapshot },
          ],
          future: [],
          hasUnsavedChanges: true,
          conversation: (s.conversation || []).map(mapMsg),
          conversationHistory: (s.conversationHistory || []).map(mapMsg),
        };
      });
      if (typeof state.updateCreativeBriefMemory === 'function') {
        state.updateCreativeBriefMemory({
          rejected_decisions: [`User rejected AI change: ${change.label} (${change.details.join('; ')})`.slice(0, 160)],
        });
      }
      recordUserChangeRejection(messageId, false);
      return true;
    },

    acceptAllAgentChanges: (messageId: string) => {
      set((s: any) => {
        const mapMsg = (m: ChatMessage) => (m.id === messageId ? { ...m, changesAccepted: true } : m);
        return {
          conversation: (s.conversation || []).map(mapMsg),
          conversationHistory: (s.conversationHistory || []).map(mapMsg),
        };
      });
    },

    // Basic UI actions
    toggleAssistant: () => {
      const current = get().isActive;
      set({ isActive: !current });

      // If opening for the first time and there's a design, analyze it
      if (!current && get().artboards?.length > 0) {
        setTimeout(() => {
          get().analyzeCurrentDesign();
        }, 500);
      }
    },

    minimizeAssistant: () => {
      set({ isMinimized: !get().isMinimized });
    },

    moveAssistant: (x: number, y: number) => {
      set({ position: { x, y } });
    },

    setAutoSuggest: (enabled: boolean) => {
      set({ autoSuggest: enabled });
    },

    setSpatialPinMode: (enabled: boolean) => {
      set({ isSpatialPinMode: enabled });
    },

    setSpatialPin: (pin: SpatialPin | null) => {
      set({ spatialPin: pin });
    },

    clearSpatialPin: () => {
      set({ spatialPin: null, isSpatialPinMode: false });
    },

    // Analysis functions
    analyzeCurrentDesign: async () => {
      const state = get();
      const activeArtboard = state.artboards?.find((a: any) => a.id === state.activeArtboardId);

      if (!activeArtboard) {
        log.warn('[AI Assistant] No active artboard to analyze');
        return;
      }

      set({ isAnalyzing: true });

      try {
        const context: DesignContext = {
          canvasSize: state.canvasSize || { width: 1080, height: 1080, name: 'Square' },
          layerCount: activeArtboard.layers.length,
          hasText: activeArtboard.layers.some((l: any) => l.type === 'text'),
          hasImages: activeArtboard.layers.some((l: any) => l.type === 'image'),
          colorPalette: (state as any).documentColors || [],
          fontFamilies: [
            ...new Set(
              activeArtboard.layers
                .filter((l: any) => l.type === 'text')
                .map((l: any) => l.fontFamily as string)
                .filter(Boolean)
            ),
          ] as string[],
          brandKit: state.brandKits?.find((bk: any) => bk.id === state.activeBrandKitId),
          purpose: state.projectTitle?.toLowerCase().includes('social') ? 'social_post' : undefined,
        };

        const aiService = await import('../../../services/aiService');
        const critique = await aiService.analyzeDesign(activeArtboard, context, context.brandKit);

        set({
          currentCritique: critique,
          lastAnalysis: Date.now(),
          isAnalyzing: false,
        });

        // Add analysis result to conversation
        const analysisMessage: ChatMessage = {
          id: uuidv4(),
          role: 'assistant',
          content: `I've analyzed your design! Overall score: ${critique.overallScore}/100. ${
            critique.suggestions.length > 0
              ? `I found ${critique.suggestions.length} suggestions for improvement.`
              : 'Looking great!'
          }`,
          timestamp: Date.now(),
        };

        get().addMessage(analysisMessage);
      } catch (error) {
        log.error('[AI Assistant] Analysis failed', error);
        set({ isAnalyzing: false });

        const errorMessage: ChatMessage = {
          id: uuidv4(),
          role: 'assistant',
          content: 'Sorry, I had trouble analyzing your design. Please try again.',
          timestamp: Date.now(),
        };

        get().addMessage(errorMessage);
      }
    },

    enhancedCritique: null,

    analyzeDesignEnhanced: async () => {
      const state = get();
      const activeArtboard = state.artboards?.find((a: any) => a.id === state.activeArtboardId);

      if (!activeArtboard) {
        log.warn('[AI Assistant] No active artboard to analyze');
        return null;
      }

      set({ isAnalyzing: true });

      try {
        const context: DesignContext = {
          canvasSize: state.canvasSize || { width: 1080, height: 1080, name: 'Square' },
          layerCount: activeArtboard.layers.length,
          hasText: activeArtboard.layers.some((l: any) => l.type === 'text'),
          hasImages: activeArtboard.layers.some((l: any) => l.type === 'image'),
          colorPalette: (state as any).documentColors || [],
          fontFamilies: [
            ...new Set(
              activeArtboard.layers
                .filter((l: any) => l.type === 'text')
                .map((l: any) => l.fontFamily as string)
                .filter(Boolean)
            ),
          ] as string[],
          brandKit: state.brandKits?.find((bk: any) => bk.id === state.activeBrandKitId),
          purpose: state.projectTitle?.toLowerCase().includes('social') ? 'social_post' : undefined,
        };

        const { critiqueDesign } = await import('../../../services/designCritiqueEngine');
        const result = await critiqueDesign(activeArtboard, context, context.brandKit);

        set({
          enhancedCritique: result,
          isAnalyzing: false,
          lastAnalysis: Date.now(),
        });

        const analysisMessage: ChatMessage = {
          id: uuidv4(),
          role: 'assistant',
          content: `Design Critique: ${result.letterGrade} (${result.overallScore}/100)\n\n${result.summary}\n\nQuick wins:\n${result.quickWins.map((w) => `• ${w}`).join('\n')}`,
          timestamp: Date.now(),
        };

        get().addMessage(analysisMessage);
        return result;
      } catch (error) {
        log.error('[AI Assistant] Enhanced analysis failed', error);
        set({ isAnalyzing: false });
        get().addMessage({
          id: uuidv4(),
          role: 'assistant',
          content: 'AI critique is unavailable right now, so no score was given. Please try again.',
          timestamp: Date.now(),
        });
        return null;
      }
    },

    sendMessage: async (message: string, overridePin?: SpatialPin | null, agentRunOptions?) => {
      const state = get();

      analyticsService.track('agent_chat', { message_length: message.length });

      // Add user message
      const userMessage: ChatMessage = {
        id: uuidv4(),
        role: 'user',
        content: agentRunOptions?.displayText || message,
        timestamp: Date.now(),
      };

      set((state: any) => ({
        conversation: [...(state.conversation || []), userMessage],
        conversationHistory: [...(state.conversationHistory || []), userMessage],
        isAnalyzing: true,
        streamingResponseText: '',
        streamingStepStatus: 'Reading active canvas layers...',
        streamingToolSteps: [],
        lastAnalysisTimestamp: Date.now(),
      }));

      try {
        // Capture pre-turn canvas state cleanly; ONLY push to Undo history if Copilot actually mutates canvas layers
        const { agenticCopilot } = await import('../../../services/agenticCopilot');
        const targetPin = overridePin !== undefined ? overridePin : state.spatialPin;

        const preSnapshot: TurnCheckpoint = {
          artboards: fastCloneArtboards(get().artboards || []),
          activeArtboardId: get().activeArtboardId,
          canvasBackgroundColor: get().canvasBackgroundColor,
          canvasFilters: get().canvasFilters ? { ...get().canvasFilters } : (undefined as any),
          canvasSize: get().canvasSize ? { ...get().canvasSize } : undefined,
          selectedLayerIds: [...(get().selectedLayerIds || [])],
        };

        if (typeof state.beginBatch === 'function') {
          state.beginBatch();
        }

        const { displayText: _displayText, ...runOptions } = agentRunOptions || {};
        const aiResult = await agenticCopilot.processCommandDetailed(
          message,
          targetPin,
          {
            onStatus: (step) => set({ streamingStepStatus: step }),
            onPartialResponse: (partialText) => set({ streamingResponseText: partialText }),
            onToolStep: (step: AgentToolStep) =>
              set((s: any) => {
                const current: AgentToolStep[] = s.streamingToolSteps || [];
                const idx = current.findIndex((item) => item.id === step.id);
                const next = idx >= 0 ? current.map((item, i) => (i === idx ? step : item)) : [...current, step];
                return { streamingToolSteps: next };
              }),
          },
          runOptions
        );

        // Discard batch depth without polluting Undo stack when zero mutations occurred
        set({ __batchDepth: Math.max(0, (get().__batchDepth || 1) - 1), __hasPendingBatchChange: false });

        if (aiResult.didMutate) {
          set((s: any) => ({
            past: [
              ...(s.past || []).slice(-49),
              { timestamp: Date.now(), type: 'snapshot' as const, state: preSnapshot as any },
            ],
            future: [],
            __lastStateSnapshot: preSnapshot as any,
            hasUnsavedChanges: true,
          }));
        }

        if ((aiResult as any).error) {
          set({ agentError: (aiResult as any).error } as any);
        }

        const aiMessage: ChatMessage = {
          id: uuidv4(),
          role: 'assistant',
          content: aiResult.response,
          timestamp: Date.now(),
          didMutate: aiResult.didMutate,
          needsClarification: aiResult.needsClarification,
          selectionMode: aiResult.selectionMode,
          quickReplies: aiResult.quickReplies,
          toolSteps: aiResult.toolSteps,
          touchedLayerIds: aiResult.touchedLayerIds,
          turnCheckpoint: aiResult.didMutate ? preSnapshot : undefined,
          ...(aiResult.agentPlan ? { agentPlan: aiResult.agentPlan, awaitingPlanApproval: true } : {}),
          ...(aiResult.changeSet && aiResult.changeSet.length > 0 ? { changeSet: aiResult.changeSet } : {}),
          ...(aiResult.bestOfNCandidates && aiResult.bestOfNCandidates.length > 0
            ? {
                bestOfNCandidates: aiResult.bestOfNCandidates,
                activeCandidateId: aiResult.activeCandidateId || aiResult.bestOfNCandidates[0]?.id,
              }
            : {}),
        };

        recordAgentTurnTrace({
          messageId: aiMessage.id,
          promptSnippet: message,
          didMutate: Boolean(aiResult.didMutate),
          toolCount: Array.isArray(aiResult.toolSteps) ? aiResult.toolSteps.length : 0,
          hadLintFailure: Boolean(
            aiResult.toolSteps?.some(
              (s) => (s.toolName === 'design_lint' || s.toolName === 'design_lint_gate') && s.status === 'error'
            )
          ),
          changeCount: Array.isArray(aiResult.changeSet) ? aiResult.changeSet.length : 0,
        });

        set((state: any) => ({
          conversation: [...(state.conversation || []), aiMessage],
          conversationHistory: [...(state.conversationHistory || []), aiMessage],
          isAnalyzing: false,
          streamingResponseText: '',
          streamingStepStatus: null,
          streamingToolSteps: [],
        }));
      } catch (error: any) {
        log.error('[aiAssistantSlice] Error in Agentic Copilot:', error);
        set({ __batchDepth: Math.max(0, (get().__batchDepth || 1) - 1), __hasPendingBatchChange: false });
        const errMsg = getAIErrorMessage(error);
        const errMessage: ChatMessage = {
          id: uuidv4(),
          role: 'assistant',
          content: errMsg,
          timestamp: Date.now(),
          didMutate: false,
          needsClarification: false,
        };
        set((state: any) => ({
          conversation: [...(state.conversation || []), errMessage],
          conversationHistory: [...(state.conversationHistory || []), errMessage],
          isAnalyzing: false,
          streamingResponseText: '',
          streamingStepStatus: null,
          streamingToolSteps: [],
          agentError: errMsg,
        }));
      }
    },

    restoreTurnCheckpoint: (messageId: string) => {
      const state = get() as any;
      const msg: ChatMessage | undefined = (state.conversationHistory || []).find(
        (m: ChatMessage) => m.id === messageId
      );
      if (!msg?.turnCheckpoint) {
        return false;
      }

      const currentSnapshot: TurnCheckpoint = {
        artboards: fastCloneArtboards(state.artboards || []),
        activeArtboardId: state.activeArtboardId,
        canvasBackgroundColor: state.canvasBackgroundColor,
        canvasFilters: state.canvasFilters ? { ...state.canvasFilters } : undefined,
        canvasSize: state.canvasSize ? { ...state.canvasSize } : undefined,
        selectedLayerIds: [...(state.selectedLayerIds || [])],
      };

      const cp = msg.turnCheckpoint;
      liveBeforePreviewSnapshot = null;

      set((s: any) => ({
        artboards: fastCloneArtboards(cp.artboards || []),
        activeArtboardId: cp.activeArtboardId,
        canvasBackgroundColor: cp.canvasBackgroundColor,
        ...(cp.canvasFilters ? { canvasFilters: { ...cp.canvasFilters } } : {}),
        ...(cp.canvasSize ? { canvasSize: { ...cp.canvasSize } } : {}),
        selectedLayerIds: [...(cp.selectedLayerIds || [])],
        previewingCheckpointMessageId: null,
        past: [
          ...(s.past || []).slice(-49),
          { timestamp: Date.now(), type: 'snapshot' as const, state: currentSnapshot },
        ],
        future: [],
        hasUnsavedChanges: true,
      }));
      if (msg.content) {
        const revertedSnippet = String(msg.content).replace(/\s+/g, ' ').trim().slice(0, 90);
        if (revertedSnippet) {
          void import('../../../services/copyBrandIntelligenceEngine')
            .then(({ recordTasteOutcome }) => {
              recordTasteOutcome({ revertedSummary: revertedSnippet });
            })
            .catch(() => {});
          if (typeof state.updateCreativeBriefMemory === 'function') {
            state.updateCreativeBriefMemory({
              rejected_decisions: [`User reverted edit: "${revertedSnippet}"`],
            });
          }
        }
      }
      recordUserChangeRejection(messageId, true);
      state.addToast?.('Reverted canvas to before this turn.', 'info');
      return true;
    },

    previewTurnCheckpoint: (messageId: string | null) => {
      const state = get() as any;
      if (!messageId) {
        if (liveBeforePreviewSnapshot) {
          const restore = liveBeforePreviewSnapshot;
          liveBeforePreviewSnapshot = null;
          set({
            artboards: restore.artboards,
            activeArtboardId: restore.activeArtboardId,
            canvasBackgroundColor: restore.canvasBackgroundColor,
            ...(restore.canvasFilters ? { canvasFilters: restore.canvasFilters } : {}),
            ...(restore.canvasSize ? { canvasSize: restore.canvasSize } : {}),
            selectedLayerIds: restore.selectedLayerIds,
            previewingCheckpointMessageId: null,
          } as any);
        } else {
          set({ previewingCheckpointMessageId: null });
        }
        return;
      }

      const msg: ChatMessage | undefined = (state.conversationHistory || []).find(
        (m: ChatMessage) => m.id === messageId
      );
      if (!msg?.turnCheckpoint) {
        return;
      }

      if (!liveBeforePreviewSnapshot) {
        liveBeforePreviewSnapshot = {
          artboards: fastCloneArtboards(state.artboards || []),
          activeArtboardId: state.activeArtboardId,
          canvasBackgroundColor: state.canvasBackgroundColor,
          canvasFilters: state.canvasFilters ? { ...state.canvasFilters } : undefined,
          canvasSize: state.canvasSize ? { ...state.canvasSize } : undefined,
          selectedLayerIds: [...(state.selectedLayerIds || [])],
        };
      }

      const cp = msg.turnCheckpoint;
      set({
        artboards: fastCloneArtboards(cp.artboards || []),
        activeArtboardId: cp.activeArtboardId,
        canvasBackgroundColor: cp.canvasBackgroundColor,
        ...(cp.canvasFilters ? { canvasFilters: { ...cp.canvasFilters } } : {}),
        ...(cp.canvasSize ? { canvasSize: { ...cp.canvasSize } } : {}),
        selectedLayerIds: [],
        previewingCheckpointMessageId: messageId,
      } as any);
    },

    clearConversation: () => {
      liveBeforePreviewSnapshot = null;
      set({
        conversationHistory: [],
        currentCritique: undefined,
        streamingToolSteps: [],
        previewingCheckpointMessageId: null,
      });
    },

    // Suggestion management
    dismissSuggestion: (suggestionId: string) => {
      const critique = get().currentCritique;
      if (!critique) {
        return;
      }

      const updatedSuggestions = critique.suggestions.filter((s: any) => s.id !== suggestionId);

      set({
        currentCritique: {
          ...critique,
          suggestions: updatedSuggestions,
        },
      });
    },

    applySuggestion: async (suggestionId: string) => {
      const critique = get().currentCritique;
      if (!critique) {
        return;
      }

      const suggestion = critique.suggestions.find((s: any) => s.id === suggestionId);
      if (!suggestion?.autoFix) {
        return;
      }

      try {
        suggestion.autoFix();
        get().dismissSuggestion(suggestionId);
      } catch (error) {
        log.error('[AI Assistant] Auto-fix failed', error);
      }
    },

    // Real-time analysis
    triggerRealtimeAnalysis: async (changeType?: string, layerId?: string) => {
      const state = get();

      if (!state.autoSuggest || !state.isActive) {
        return;
      }

      // Throttle analysis - don't analyze more than once every 2 seconds
      if (Date.now() - state.lastAnalysis < 2000) {
        return;
      }

      const activeArtboard = state.artboards?.find((a: any) => a.id === state.activeArtboardId);
      if (!activeArtboard) {
        return;
      }

      try {
        const context: DesignContext = {
          canvasSize: state.canvasSize || { width: 1080, height: 1080, name: 'Square' },
          layerCount: activeArtboard.layers.length,
          hasText: activeArtboard.layers.some((l: any) => l.type === 'text'),
          hasImages: activeArtboard.layers.some((l: any) => l.type === 'image'),
          colorPalette: (state as any).documentColors || [],
          fontFamilies: [
            ...new Set(
              activeArtboard.layers
                .filter((l: any) => l.type === 'text')
                .map((l: any) => l.fontFamily as string)
                .filter(Boolean)
            ),
          ] as string[],
        };

        const aiService = await import('../../../services/aiService');
        const suggestions = await aiService.getRealtimeSuggestions(activeArtboard, context, {
          type: changeType || 'unknown',
          layerId,
        });

        if (suggestions.length > 0) {
          const currentCritique = state.currentCritique;
          set({
            currentCritique: {
              overallScore: currentCritique?.overallScore || 75,
              suggestions: suggestions,
              strengths: currentCritique?.strengths || [],
              areas_for_improvement: currentCritique?.areas_for_improvement || [],
              timestamp: Date.now(),
            },
            lastAnalysis: Date.now(),
          });
        }
      } catch (error) {
        log.error('[AI Assistant] Real-time analysis failed', error);
      }
    },

    // Internal state management
    setAnalyzing: (analyzing: boolean) => {
      set({ isAnalyzing: analyzing });
    },

    setCritique: (critique: DesignCritique | undefined) => {
      set({ currentCritique: critique });
    },

    addMessage: (message: ChatMessage) => {
      const history = get().conversationHistory;
      set({
        conversationHistory: [...history, message],
      });
    },
  };
};
