import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, act } from '@testing-library/react';
import AssistantPanel from '../components/panels/AssistantPanel';
import { ColorPicker } from '../components/ColorPicker';
import { CmykSoftProofBanner } from '../components/canvas/CmykSoftProofBanner';
import { useStore } from '../store/useStore';
import { activeArtboardSelector, selectedLayerSelector, selectedLayersSelector } from '../store/selectors';

describe('React #185 regression guard — Zustand selectors & update-depth safety', () => {
  it('keeps AssistantPanel stable under StrictMode even when optional store arrays are undefined', () => {
    const prevState = useStore.getState();
    act(() => {
      useStore.setState({
        streamingToolSteps: undefined,
        brandKits: undefined,
        lassoPoints: undefined,
        snapshots: undefined,
        conversationHistory: undefined,
        artboards: undefined,
        selectedLayerIds: undefined,
      } as any);
    });

    const { unmount } = render(
      <React.StrictMode>
        <AssistantPanel getCanvasSnapshot={async () => ''} onStartDesign={() => {}} onClose={() => {}} />
      </React.StrictMode>
    );

    act(() => {
      useStore.setState({ zoom: 1.25 });
    });
    act(() => {
      useStore.setState({ zoom: 1.5 });
    });

    expect(useStore.getState().zoom).toBe(1.5);
    unmount();

    act(() => {
      useStore.setState({
        streamingToolSteps: prevState.streamingToolSteps,
        brandKits: prevState.brandKits,
        lassoPoints: prevState.lassoPoints,
        snapshots: prevState.snapshots,
        conversationHistory: prevState.conversationHistory,
        artboards: prevState.artboards,
        selectedLayerIds: prevState.selectedLayerIds,
        zoom: prevState.zoom,
      } as any);
    });
  });

  it('returns referentially stable values from Reselect selectors even when store arrays are undefined', () => {
    const brokenState = {
      ...useStore.getState(),
      artboards: undefined,
      selectedLayerIds: undefined,
    } as any;

    const ab1 = activeArtboardSelector(brokenState);
    const ab2 = activeArtboardSelector(brokenState);
    expect(ab1).toBe(ab2);

    const layer1 = selectedLayerSelector(brokenState);
    const layer2 = selectedLayerSelector(brokenState);
    expect(layer1).toBe(layer2);

    const layers1 = selectedLayersSelector(brokenState);
    const layers2 = selectedLayersSelector(brokenState);
    expect(layers1).toBe(layers2);
  });

  it('mounts ColorPicker and CmykSoftProofBanner under StrictMode without infinite update loops', () => {
    const { rerender, unmount } = render(
      <React.StrictMode>
        <ColorPicker value="#ff3366" onChange={() => {}} />
        <CmykSoftProofBanner artboard={undefined} canvasBackgroundColor="#ffffff" />
      </React.StrictMode>
    );

    rerender(
      <React.StrictMode>
        <ColorPicker value="#00ff88" onChange={() => {}} />
        <CmykSoftProofBanner artboard={undefined} canvasBackgroundColor="#111111" />
      </React.StrictMode>
    );

    unmount();
  });
});
