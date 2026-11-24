import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createUnifiedAISlice, resolveUnifiedExecutionRoute, UnifiedAISlice } from '../../store/slices/unifiedAiSlice';

describe('UnifiedAISlice (System One Central Router & Synchronized Memory)', () => {
  let state: any;
  let set: any;
  let get: any;

  const initSlice = (overrides: Record<string, any> = {}) => {
    state = {
      artboards: [
        {
          id: 'ab-1',
          name: 'Main',
          width: 1080,
          height: 1080,
          layers: [
            { id: 'l1', type: 'text', text: 'SUMMER SALE', x: 100, y: 100, width: 400, height: 80 },
            { id: 'l2', type: 'rectangle', color: '#111111', x: 0, y: 0, width: 1080, height: 1080 },
          ],
        },
      ],
      activeArtboardId: 'ab-1',
      selectedLayerIds: [],
      styleReferenceImage: null,
      canvasSize: { width: 1080, height: 1080 },
      projectId: 'proj-test-1',
      ...overrides,
    };

    set = (partial: any) => {
      const next = typeof partial === 'function' ? partial(state) : partial;
      state = { ...state, ...next };
    };
    get = () => state;

    const baseAgent: any = {
      agentStatus: 'idle',
      agentVariants: [],
      agentError: null,
      agentIntent: '',
      thinkingLog: [],
      agentBrief: null,
      agentClarification: null,
      agentAnswers: {},
      runAgenticWorkflow: vi.fn().mockResolvedValue(undefined),
      runAgenticRefine: vi.fn().mockResolvedValue(undefined),
      runMotionDirector: vi.fn().mockResolvedValue(undefined),
      buildClarificationContext: vi.fn(),
      answerClarification: vi.fn().mockResolvedValue(undefined),
      proceedWithAssumptions: vi.fn().mockResolvedValue(undefined),
      dismissClarification: vi.fn(),
      applyAgentVariant: vi.fn(),
      branchAgentVariantDirection: vi.fn().mockResolvedValue(undefined),
      resetAgentState: vi.fn(() => {
        set({ agentStatus: 'idle', thinkingLog: [], agentClarification: null });
      }),
      addThinkingEvent: vi.fn(),
    };

    const baseAssistant: any = {
      isActive: false,
      isAnalyzing: false,
      currentCritique: undefined,
      enhancedCritique: null,
      conversationHistory: [],
      lastAnalysis: 0,
      autoSuggest: true,
      position: { x: 0, y: 0 },
      isMinimized: false,
      isSpatialPinMode: false,
      spatialPin: null,
      toggleAssistant: vi.fn(),
      minimizeAssistant: vi.fn(),
      moveAssistant: vi.fn(),
      setAutoSuggest: vi.fn(),
      setSpatialPinMode: vi.fn(),
      setSpatialPin: vi.fn(),
      clearSpatialPin: vi.fn(),
      analyzeCurrentDesign: vi.fn().mockResolvedValue(undefined),
      analyzeDesignEnhanced: vi.fn().mockResolvedValue(null),
      sendMessage: vi.fn().mockResolvedValue(undefined),
      clearConversation: vi.fn(() => {
        set({ conversationHistory: [] });
      }),
      dismissSuggestion: vi.fn(),
      applySuggestion: vi.fn(),
      triggerRealtimeAnalysis: vi.fn().mockResolvedValue(undefined),
      setAnalyzing: vi.fn(),
      setCritique: vi.fn(),
      addMessage: vi.fn((msg: any) => {
        set((s: any) => ({ conversationHistory: [...s.conversationHistory, msg] }));
      }),
    };

    const slice: UnifiedAISlice = createUnifiedAISlice(set, get, baseAgent, baseAssistant);
    state = { ...state, ...slice };
  };

  beforeEach(() => {
    vi.clearAllMocks();
    initSlice();
  });

  it('maps UserIntentCategory values deterministically via resolveUnifiedExecutionRoute', () => {
    expect(resolveUnifiedExecutionRoute('accessibility_audit')).toBe('critique_audit');
    expect(resolveUnifiedExecutionRoute('in_place_transform')).toBe('copilot_mutation');
    expect(resolveUnifiedExecutionRoute('color_retheme')).toBe('copilot_mutation');
    expect(resolveUnifiedExecutionRoute('copy_refinement')).toBe('copilot_mutation');
    expect(resolveUnifiedExecutionRoute('fresh_composition')).toBe('orchestrator_generate');
    expect(resolveUnifiedExecutionRoute('steal_and_remix')).toBe('orchestrator_generate');
    expect(resolveUnifiedExecutionRoute('video_generation')).toBe('specialized_panel');
    expect(resolveUnifiedExecutionRoute('omnichannel_campaign')).toBe('specialized_panel');
  });

  it('routes in-place color retheme prompts to Copilot sendMessage via System One', async () => {
    const sendMessageSpy = vi.fn().mockResolvedValue(undefined);
    const runWorkflowSpy = vi.fn().mockResolvedValue(undefined);
    state.sendMessage = sendMessageSpy;
    state.runAgenticWorkflow = runWorkflowSpy;

    const decision = await state.submitUnifiedPrompt('Change palette to dark mode with neon accents');

    expect(decision).not.toBeNull();
    expect(decision?.intent.decision).toBe('color_retheme');
    expect(decision?.route).toBe('copilot_mutation');
    expect(sendMessageSpy).toHaveBeenCalledWith('Change palette to dark mode with neon accents', undefined);
    expect(runWorkflowSpy).not.toHaveBeenCalled();
    expect(state.lastRoutingDecision?.route).toBe('copilot_mutation');
    expect(state.unifiedTimeline.some((e: any) => e.kind === 'routing')).toBe(true);
  });

  it('routes fresh creation prompts to Orchestrator runAgenticWorkflow with style suffix', async () => {
    initSlice({
      artboards: [{ id: 'ab-1', name: 'Empty', width: 1080, height: 1080, layers: [] }],
    });
    const sendMessageSpy = vi.fn().mockResolvedValue(undefined);
    const runWorkflowSpy = vi.fn().mockResolvedValue(undefined);
    state.sendMessage = sendMessageSpy;
    state.runAgenticWorkflow = runWorkflowSpy;

    const decision = await state.submitUnifiedPrompt('Create a poster for my coffee shop launch', {
      selectedStyleId: 'swiss-international',
    });

    expect(decision?.intent.decision).toBe('fresh_composition');
    expect(decision?.route).toBe('orchestrator_generate');
    expect(runWorkflowSpy).toHaveBeenCalledWith(
      'Create a poster for my coffee shop launch style: swiss-international movement'
    );
    expect(sendMessageSpy).not.toHaveBeenCalled();
  });

  it('routes accessibility and critique prompts to analyzeDesignEnhanced', async () => {
    const critiqueSpy = vi.fn().mockResolvedValue(null);
    state.analyzeDesignEnhanced = critiqueSpy;

    const decision = await state.submitUnifiedPrompt('Critique contrast and WCAG compliance');

    expect(decision?.intent.decision).toBe('accessibility_audit');
    expect(decision?.route).toBe('critique_audit');
    expect(critiqueSpy).toHaveBeenCalledTimes(1);
  });

  it('routes active clarifying status directly to answerClarification', async () => {
    const answerSpy = vi.fn().mockResolvedValue(undefined);
    const sendMessageSpy = vi.fn().mockResolvedValue(undefined);
    state.agentStatus = 'clarifying';
    state.answerClarification = answerSpy;
    state.sendMessage = sendMessageSpy;

    const decision = await state.submitUnifiedPrompt('It is for a luxury streetwear pop-up event');

    expect(decision?.route).toBe('clarification_turn');
    expect(answerSpy).toHaveBeenCalledWith(null, 'It is for a luxury streetwear pop-up event');
    expect(sendMessageSpy).not.toHaveBeenCalled();
  });

  it('synchronizes addThinkingEvent and addMessage into unifiedTimeline', () => {
    state.addThinkingEvent('System One', 'Classified intent as fresh_composition');
    state.addMessage({
      id: 'msg-1',
      role: 'user',
      content: 'Make the headline bolder',
      timestamp: Date.now(),
    });

    expect(state.thinkingLog).toHaveLength(1);
    expect(state.conversationHistory).toHaveLength(1);
    expect(state.unifiedTimeline).toHaveLength(2);
    expect(state.unifiedTimeline[0].kind).toBe('thinking');
    expect(state.unifiedTimeline[1].kind).toBe('chat');
  });

  it('persists CreativeBriefMemory across resetUnifiedSession(true) and clears on resetUnifiedSession(false)', () => {
    state.updateCreativeBriefMemory({
      objective: 'Launch autumn streetwear capsule',
      palette: ['#09090b', '#e6ff00'],
      creative_direction: 'Brutalist editorial',
    });

    expect(state.creativeBriefMemory?.objective).toBe('Launch autumn streetwear capsule');
    expect(state.creativeBriefMemory?.palette).toEqual(['#09090b', '#e6ff00']);

    state.resetUnifiedSession(true);
    expect(state.unifiedTimeline).toHaveLength(0);
    expect(state.creativeBriefMemory?.objective).toBe('Launch autumn streetwear capsule');

    state.resetUnifiedSession(false);
    expect(state.creativeBriefMemory).toBeNull();
  });
});
