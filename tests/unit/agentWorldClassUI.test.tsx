import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useStore } from '../../store/useStore';
import { AssistantPanel } from '../../components/panels/AssistantPanel';
import { ConceptCompareBar } from '../../components/canvas/ConceptCompareBar';
import { SpatialPinOverlay } from '../../components/canvas/SpatialPinOverlay';
import { MobileNavBar } from '../../components/MobileNavBar';
import { NavTab } from '../../types';

describe('World-Class Agent UI & Canvas Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Element.prototype.scrollIntoView = vi.fn();

    useStore.setState({
      activeArtboardId: 'ab_ui_1',
      selectedLayerIds: [],
      showAIOverlay: false,
      agentStatus: 'idle',
      agentVariants: [],
      agentError: null,
      agentIntent: '',
      thinkingLog: [],
      isAnalyzing: false,
      streamingToolSteps: [],
      previewingCheckpointMessageId: null,
      conceptArtboardMap: {},
      activeConceptCompareIds: [],
      spatialPin: null,
      conversationHistory: [],
      artboards: [
        {
          id: 'ab_ui_1',
          name: 'Direction 1: Obsidian Editorial',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#09090b',
          layers: [
            {
              id: 'l_head',
              type: 'text',
              name: 'Headline',
              text: 'STUDIO DROP',
              x: 80,
              y: 120,
              width: 500,
              height: 80,
              fontSize: 64,
              fontFamily: 'Syne',
              color: '#fafafa',
            } as any,
          ],
        } as any,
        {
          id: 'ab_ui_2',
          name: 'Direction 2: Kinetic Swiss',
          x: 1180,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#101013',
          layers: [
            {
              id: 'l_head_2',
              type: 'text',
              name: 'Headline',
              text: 'STUDIO DROP',
              x: 80,
              y: 140,
              width: 500,
              height: 80,
              fontSize: 64,
              fontFamily: 'Space Grotesk',
              color: '#fafafa',
            } as any,
          ],
        } as any,
      ],
    } as any);
  });

  it('opens inline @Layer mention autocomplete in AssistantPanel and inserts the layer token', () => {
    render(<AssistantPanel />);

    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: 'Make @Head' } });

    const menu = screen.getByTestId('layer-mention-menu');
    expect(menu).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByText('Headline'));
    expect(textarea.value).toBe('Make @Headline ');
  });

  it('shows active lasso region pill and @BrandKit mentions in AssistantPanel', () => {
    useStore.setState({
      brandKits: [{ id: 'bk_1', name: 'Street Heart', colors: ['#09090b', '#fafafa'], fonts: ['Syne'] }] as any,
      lassoPoints: [
        { x: 100, y: 100 },
        { x: 300, y: 100 },
        { x: 200, y: 280 },
      ],
    } as any);

    render(<AssistantPanel />);
    expect(screen.getByTestId('active-lasso-region-pill')).toBeInTheDocument();

    const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: 'Apply @Street' } });
    expect(screen.getByText('Street Heart')).toBeInTheDocument();
  });

  it('renders persistent ToolStepsFeed and Compare / Revert turn controls on mutated assistant turns', () => {
    const checkpoint = {
      artboards: JSON.parse(JSON.stringify(useStore.getState().artboards)),
      activeArtboardId: 'ab_ui_1',
      canvasBackgroundColor: '#09090b',
      selectedLayerIds: [],
    };
    useStore.getState().updateLayer('l_head', { text: 'UPDATED HEADLINE' } as any);

    useStore.setState({
      conversationHistory: [
        {
          id: 'msg_a1',
          role: 'assistant',
          content: 'Updated the headline typography and contrast.',
          timestamp: Date.now(),
          didMutate: true,
          turnCheckpoint: checkpoint,
          toolSteps: [
            {
              id: 's1',
              toolName: 'update_layers_batch',
              label: 'Updating canvas layers',
              status: 'success',
              summary: 'Updated 1 layer(s).',
              durationMs: 140,
              timestamp: Date.now(),
            },
          ],
        },
      ],
    });

    render(<AssistantPanel />);

    expect(screen.getByTestId('agent-tool-steps')).toBeInTheDocument();
    expect(screen.getByText('1 studio action')).toBeInTheDocument();

    const compareBtn = screen.getByText('Compare');
    fireEvent.pointerDown(compareBtn);
    expect((useStore.getState().artboards[0].layers[0] as any).text).toBe('STUDIO DROP');
    fireEvent.pointerUp(compareBtn);
    expect((useStore.getState().artboards[0].layers[0] as any).text).toBe('UPDATED HEADLINE');

    fireEvent.click(screen.getByText('Revert'));
    expect((useStore.getState().artboards[0].layers[0] as any).text).toBe('STUDIO DROP');
  });

  it('renders ConceptCompareBar when multiple concept artboards are staged side by side', () => {
    useStore.setState({
      activeConceptCompareIds: ['ab_ui_1', 'ab_ui_2'],
      conceptArtboardMap: { v1: 'ab_ui_1', v2: 'ab_ui_2' },
    });

    render(<ConceptCompareBar />);
    expect(screen.getByText('2 Directions')).toBeInTheDocument();
    expect(screen.getByText('Keep Selected')).toBeInTheDocument();
    expect(screen.getByText('Keep All')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Keep Selected'));
    expect(useStore.getState().activeConceptCompareIds).toHaveLength(0);
    expect(useStore.getState().artboards).toHaveLength(1);
  });

  it('scales SpatialPinOverlay inversely with canvas zoom', () => {
    const board = useStore.getState().artboards[0];
    useStore.setState({
      spatialPin: {
        artboardId: board.id,
        x: 320,
        y: 260,
        targetLayerId: 'l_head',
        targetLayerName: 'Headline',
        targetLayerType: 'text',
        nearbyLayerIds: [],
        zoneSummary: 'top-left',
        createdAt: Date.now(),
      },
    });

    render(<SpatialPinOverlay artboard={board} zoom={0.5} />);
    const overlay = screen.getByTestId('spatial-pin-overlay');
    expect(overlay.style.transform).toContain('scale(2)');
  });

  it('exposes MobileNavBar Agent button to open the Agent drawer on mobile', () => {
    render(<MobileNavBar activeTab={NavTab.TEMPLATES} onSelectTab={vi.fn()} />);
    const agentBtn = screen.getByTestId('mobile-agent-btn');
    expect(agentBtn).toBeInTheDocument();
    fireEvent.click(agentBtn);
    expect(useStore.getState().showAIOverlay).toBe(true);
  });
});
