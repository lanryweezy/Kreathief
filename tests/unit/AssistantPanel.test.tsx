import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { AssistantPanel } from '../../components/panels/AssistantPanel';

const mockSubmitUnifiedPrompt = vi.fn().mockResolvedValue(null);

let mockStoreState: Record<string, any> = {};

vi.mock('../../store/useStore', () => ({
  useStore: (selector: any) => selector(mockStoreState),
}));

describe('AssistantPanel (System One Unified Routing UI)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();

    mockStoreState = {
      agentStatus: 'idle',
      agentVariants: [],
      agentError: null,
      agentIntent: '',
      thinkingLog: [],
      runAgenticWorkflow: vi.fn(),
      runAgenticRefine: vi.fn(),
      runMotionDirector: vi.fn(),
      applyAgentVariant: vi.fn(),
      branchAgentVariantDirection: vi.fn(),
      resetAgentState: vi.fn(),
      selectedLayerIds: [],
      styleReference: null,
      setStyleReference: vi.fn(),
      clearStyleReference: vi.fn(),
      submitUnifiedPrompt: mockSubmitUnifiedPrompt,
      canvasSize: { width: 1080, height: 1080 },
      conversationHistory: [],
      isAnalyzing: false,
      currentCritique: undefined,
      enhancedCritique: null,
      sendMessage: vi.fn(),
      analyzeCurrentDesign: vi.fn(),
      analyzeDesignEnhanced: vi.fn(),
      clearConversation: vi.fn(),
      applySuggestion: vi.fn(),
      dismissSuggestion: vi.fn(),
      artboards: [
        {
          id: 'ab-1',
          name: 'Main',
          width: 1080,
          height: 1080,
          layers: [
            { id: 'l1', type: 'text', text: 'SUMMER SALE', x: 80, y: 80, width: 400, height: 80 },
            { id: 'l2', type: 'rectangle', color: '#111111', x: 0, y: 0, width: 1080, height: 1080 },
          ],
        },
      ],
      activeArtboardId: 'ab-1',
      spatialPin: null,
      clearSpatialPin: vi.fn(),
    };
  });

  it('routes prompt submissions through submitUnifiedPrompt', () => {
    render(<AssistantPanel />);

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Create a poster for a jazz festival' } });

    const submitBtn = screen.getByRole('button', { name: /Start AI Design Workflow/i });
    fireEvent.click(submitBtn);

    expect(mockSubmitUnifiedPrompt).toHaveBeenCalledTimes(1);
    expect(mockSubmitUnifiedPrompt).toHaveBeenCalledWith('Create a poster for a jazz festival', {
      selectedStyleId: null,
    });
  });

  it('switches button label to Apply for System One in-place canvas edits', () => {
    render(<AssistantPanel />);

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Change palette to dark mode' } });

    const applyBtn = screen.getByRole('button', { name: /Apply AI Canvas Edit/i });
    expect(applyBtn).toBeInTheDocument();
    expect(applyBtn).toHaveTextContent('Apply');

    fireEvent.click(applyBtn);
    expect(mockSubmitUnifiedPrompt).toHaveBeenCalledWith('Change palette to dark mode', {
      selectedStyleId: null,
    });
  });

  it('switches button label to Reply when agentStatus is clarifying', () => {
    mockStoreState.agentStatus = 'clarifying';
    render(<AssistantPanel />);

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'It is for a tech summit' } });

    const replyBtn = screen.getByRole('button', { name: /Answer the agent/i });
    expect(replyBtn).toBeInTheDocument();
    expect(replyBtn).toHaveTextContent('Reply');

    fireEvent.click(replyBtn);
    expect(mockSubmitUnifiedPrompt).toHaveBeenCalledWith('It is for a tech summit', {
      selectedStyleId: null,
    });
  });
});
