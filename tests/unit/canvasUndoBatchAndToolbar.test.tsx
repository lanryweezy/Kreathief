import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, act } from '@testing-library/react';
import type { Artboard, Layer } from '../../types';
import { useStore } from '../../store/useStore';
import { storageService } from '../../services/storageService';
import { FloatingLayerToolbar } from '../../components/canvas/FloatingLayerToolbar';
import { CanvasControls } from '../../components/canvas/CanvasControls';

function makeRect(id: string, x: number, y: number, extra: Partial<Layer> = {}): Layer {
  return {
    id,
    type: 'rectangle',
    name: id,
    x,
    y,
    width: 200,
    height: 100,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#7d2ae8',
    cornerRadius: 0,
    ...extra,
  } as Layer;
}

function getLayerIds(): string[] {
  const st = useStore.getState();
  return st.artboards[0]!.layers.map((l) => l.id);
}

function getLayerById(id: string): Layer | undefined {
  return useStore.getState().artboards[0]!.layers.find((l) => l.id === id);
}

describe('Improvement #9: Rock-Solid Undo/Redo Batching, Session Mirror Sync & Smart FloatingLayerToolbar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const layers = [makeRect('layer-a', 100, 100), makeRect('layer-b', 350, 100), makeRect('layer-c', 600, 100)];
    const artboard: Artboard = {
      id: 'ab-1',
      name: 'Page 1',
      x: 0,
      y: 0,
      width: 1000,
      height: 800,
      backgroundColor: '#ffffff',
      layers,
    };
    useStore.setState({
      projectId: 'proj-history-test',
      projectTitle: 'History Test Project',
      artboards: [artboard],
      activeArtboardId: 'ab-1',
      selectedLayerIds: ['layer-a'],
      past: [],
      future: [],
      __batchDepth: 0,
      __hasPendingBatchChange: false,
      __batchPreSnapshot: null,
      __lastStateSnapshot: null,
      layerLocks: {},
    } as any);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('historySlice batching (__batchPreSnapshot) & IndexedDB session mirror persistence', () => {
    it('captures pre-mutation state in beginBatch() so Undo steps back cleanly in 1 step and Redo restores post-batch state', () => {
      const store = useStore.getState();
      expect(getLayerById('layer-a')?.x).toBe(100);
      expect(store.past).toHaveLength(0);

      // Step 1: Unbatched edit (100 -> 150)
      store.saveToHistory();
      store.updateLayer('layer-a', { x: 150 });
      expect(useStore.getState().past).toHaveLength(1);
      expect(useStore.getState().past[0]!.state.artboards[0]!.layers[0]!.x).toBe(100);

      // Step 2: Batched multi-mutation edit (150 -> 200 -> 260 -> 320)
      useStore.getState().beginBatch();
      useStore.getState().saveToHistory();
      useStore.getState().updateLayer('layer-a', { x: 200 });
      useStore.getState().saveToHistory();
      useStore.getState().updateLayer('layer-a', { x: 260 });
      useStore.getState().updateLayer('layer-a', { x: 320 });
      expect(useStore.getState().past).toHaveLength(1); // still 1 during batch
      useStore.getState().endBatch();

      // Past now holds [100, 150] (exact pre-batch snapshot, NOT 320!)
      expect(useStore.getState().past).toHaveLength(2);
      expect(useStore.getState().past[1]!.state.artboards[0]!.layers[0]!.x).toBe(150);
      expect(getLayerById('layer-a')?.x).toBe(320);

      // First Undo steps back EXACTLY 1 step: 320 -> 150 (never no-op, never skips 150!)
      useStore.getState().undo();
      expect(getLayerById('layer-a')?.x).toBe(150);
      expect(useStore.getState().past).toHaveLength(1);
      expect(useStore.getState().future).toHaveLength(1);

      // Second Undo: 150 -> 100
      useStore.getState().undo();
      expect(getLayerById('layer-a')?.x).toBe(100);
      expect(useStore.getState().past).toHaveLength(0);

      // First Redo: 100 -> 150; Second Redo: 150 -> 320
      useStore.getState().redo();
      expect(getLayerById('layer-a')?.x).toBe(150);
      useStore.getState().redo();
      expect(getLayerById('layer-a')?.x).toBe(320);
    });

    it('handles nested batches cleanly and skips pushing no-op batches', () => {
      // No-op batch (mutated then restored before endBatch) must NOT pollute Undo
      useStore.getState().beginBatch();
      useStore.getState().updateLayer('layer-a', { x: 250 });
      useStore.getState().updateLayer('layer-a', { x: 100 });
      useStore.getState().endBatch();
      expect(useStore.getState().past).toHaveLength(0);

      // Nested batch preserves outermost pre-mutation snapshot (x = 100)
      useStore.getState().beginBatch();
      useStore.getState().updateLayer('layer-a', { x: 140 });
      useStore.getState().beginBatch();
      useStore.getState().updateLayer('layer-a', { x: 220 });
      useStore.getState().endBatch();
      expect(useStore.getState().past).toHaveLength(0); // outer batch still open
      useStore.getState().updateLayer('layer-a', { x: 300 });
      useStore.getState().endBatch();

      expect(useStore.getState().past).toHaveLength(1);
      useStore.getState().undo();
      expect(getLayerById('layer-a')?.x).toBe(100);
    });

    it('persists endBatch, undo, and redo state + stacks to IndexedDB session mirror so reload never reverts Undo', () => {
      const mirrorSpy = vi.spyOn(storageService, 'saveSessionMirror').mockResolvedValue(undefined);

      useStore.getState().beginBatch();
      useStore.getState().updateLayer('layer-a', { x: 420 });
      useStore.getState().endBatch();

      expect(mirrorSpy).toHaveBeenCalledTimes(1);
      const [projAfterBatch, stateAfterBatch, pastAfterBatch, futureAfterBatch] = mirrorSpy.mock.calls[0]!;
      expect(projAfterBatch).toBe('proj-history-test');
      expect(stateAfterBatch.artboards[0]!.layers[0]!.x).toBe(420);
      expect(pastAfterBatch).toHaveLength(1);
      expect(futureAfterBatch).toHaveLength(0);

      // Undo MUST immediately mirror the undone state (x: 100) and non-empty future stack
      mirrorSpy.mockClear();
      useStore.getState().undo();
      expect(mirrorSpy).toHaveBeenCalledTimes(1);
      const [projAfterUndo, stateAfterUndo, pastAfterUndo, futureAfterUndo] = mirrorSpy.mock.calls[0]!;
      expect(projAfterUndo).toBe('proj-history-test');
      expect(stateAfterUndo.artboards[0]!.layers[0]!.x).toBe(100);
      expect(pastAfterUndo).toHaveLength(0);
      expect(futureAfterUndo).toHaveLength(1);

      // Redo MUST immediately mirror the redone state (x: 420)
      mirrorSpy.mockClear();
      useStore.getState().redo();
      expect(mirrorSpy).toHaveBeenCalledTimes(1);
      const [, stateAfterRedo, pastAfterRedo, futureAfterRedo] = mirrorSpy.mock.calls[0]!;
      expect(stateAfterRedo.artboards[0]!.layers[0]!.x).toBe(420);
      expect(pastAfterRedo).toHaveLength(1);
      expect(futureAfterRedo).toHaveLength(0);
    });
  });

  describe('Multi-layer z-order (moveLayers)', () => {
    it('moves all selected layers forward/backward together in 1 Undo step while preserving relative stacking order', () => {
      // Initial bottom-to-top order: [layer-a, layer-b, layer-c]
      expect(getLayerIds()).toEqual(['layer-a', 'layer-b', 'layer-c']);

      // Bring [layer-a, layer-b] forward -> [layer-c, layer-a, layer-b]
      useStore.getState().moveLayers(['layer-a', 'layer-b'], 'forward');
      expect(getLayerIds()).toEqual(['layer-c', 'layer-a', 'layer-b']);
      expect(useStore.getState().past).toHaveLength(1);

      // Bringing forward again at top boundary is a no-op (no inversion, no extra Undo entry)
      useStore.getState().moveLayers(['layer-a', 'layer-b'], 'forward');
      expect(getLayerIds()).toEqual(['layer-c', 'layer-a', 'layer-b']);
      expect(useStore.getState().past).toHaveLength(1);

      // Send [layer-a, layer-b] backward -> [layer-a, layer-b, layer-c]
      useStore.getState().moveLayers(['layer-a', 'layer-b'], 'backward');
      expect(getLayerIds()).toEqual(['layer-a', 'layer-b', 'layer-c']);
      expect(useStore.getState().past).toHaveLength(2);

      // Single Undo restores [layer-c, layer-a, layer-b]
      useStore.getState().undo();
      expect(getLayerIds()).toEqual(['layer-c', 'layer-a', 'layer-b']);
    });
  });

  describe('FloatingLayerToolbar & CanvasControls smart behavior', () => {
    it('fades cleanly out while interacting and reappears at the new committed bounds afterward', () => {
      const layerA = getLayerById('layer-a')!;
      const { getByTestId, rerender, queryByTestId } = render(
        <CanvasControls
          selectedLayerIds={['layer-a']}
          selectedLayers={[layerA]}
          activeArtboard={useStore.getState().artboards[0]}
          interactionPreviewUpdates={{}}
          isInteracting={false}
          zoom={1}
          handleResizeStart={vi.fn()}
          handleRotateStart={vi.fn()}
          contextMenu={null}
          setContextMenu={vi.fn()}
        />
      );

      const toolbar = getByTestId('floating-layer-toolbar');
      expect(toolbar.getAttribute('data-interacting')).toBe('false');
      expect(toolbar.className).toContain('opacity-100');
      expect(toolbar.style.left).toBe('200px'); // x=100 + width/2=100

      // Open opacity popover before dragging
      fireEvent.click(getByTestId('flt-opacity'));
      expect(getByTestId('flt-opacity-popover')).toBeTruthy();

      // Enter drag/resize interaction -> fades out, disables pointer events, closes opacity popover
      rerender(
        <CanvasControls
          selectedLayerIds={['layer-a']}
          selectedLayers={[layerA]}
          activeArtboard={useStore.getState().artboards[0]}
          interactionPreviewUpdates={{ 'layer-a': { x: 250, y: 150 } }}
          isInteracting={true}
          zoom={1}
          handleResizeStart={vi.fn()}
          handleRotateStart={vi.fn()}
          contextMenu={null}
          setContextMenu={vi.fn()}
        />
      );

      expect(getByTestId('floating-layer-toolbar').getAttribute('data-interacting')).toBe('true');
      expect(getByTestId('floating-layer-toolbar').className).toContain('opacity-0');
      expect(getByTestId('floating-layer-toolbar').className).toContain('pointer-events-none');
      expect(queryByTestId('flt-opacity-popover')).toBeNull();

      // Interaction completes at new position x=400 -> reappears cleanly centered at left=500px
      const movedLayerA = { ...layerA, x: 400, y: 200 };
      rerender(
        <CanvasControls
          selectedLayerIds={['layer-a']}
          selectedLayers={[movedLayerA]}
          activeArtboard={useStore.getState().artboards[0]}
          interactionPreviewUpdates={{}}
          isInteracting={false}
          zoom={1}
          handleResizeStart={vi.fn()}
          handleRotateStart={vi.fn()}
          contextMenu={null}
          setContextMenu={vi.fn()}
        />
      );

      const restoredToolbar = getByTestId('floating-layer-toolbar');
      expect(restoredToolbar.getAttribute('data-interacting')).toBe('false');
      expect(restoredToolbar.className).toContain('opacity-100');
      expect(restoredToolbar.style.left).toBe('500px');
    });

    it('batches an entire opacity slider drag across multiple selected layers into exactly 1 Undo step', () => {
      const layerA = getLayerById('layer-a')!;
      const layerB = getLayerById('layer-b')!;

      const { getByTestId } = render(
        <FloatingLayerToolbar selectedLayerIds={['layer-a', 'layer-b']} selectedLayers={[layerA, layerB]} zoom={1} />
      );

      fireEvent.click(getByTestId('flt-opacity'));
      const slider = getByTestId('flt-opacity-slider');

      // Drag slider continuously across 5 intermediate values
      fireEvent.pointerDown(slider);
      fireEvent.change(slider, { target: { value: '90' } });
      fireEvent.change(slider, { target: { value: '75' } });
      fireEvent.change(slider, { target: { value: '60' } });
      fireEvent.change(slider, { target: { value: '45' } });
      fireEvent.change(slider, { target: { value: '30' } });
      fireEvent.pointerUp(slider);

      expect(getLayerById('layer-a')?.opacity).toBeCloseTo(0.3, 4);
      expect(getLayerById('layer-b')?.opacity).toBeCloseTo(0.3, 4);
      // MUST commit exactly 1 atomic Undo snapshot (NOT 5 or 10!)
      expect(useStore.getState().past).toHaveLength(1);

      // Single Undo restores BOTH layers back to full opacity 1.0!
      act(() => {
        useStore.getState().undo();
      });
      expect(getLayerById('layer-a')?.opacity).toBe(1);
      expect(getLayerById('layer-b')?.opacity).toBe(1);
    });

    it('applies Bring Forward and Send Backward buttons to ALL selected layers in multi-selection', () => {
      const layerA = getLayerById('layer-a')!;
      const layerB = getLayerById('layer-b')!;

      const { getByTestId } = render(
        <FloatingLayerToolbar selectedLayerIds={['layer-a', 'layer-b']} selectedLayers={[layerA, layerB]} zoom={1} />
      );

      fireEvent.click(getByTestId('flt-bring-forward'));
      expect(getLayerIds()).toEqual(['layer-c', 'layer-a', 'layer-b']);

      fireEvent.click(getByTestId('flt-send-backward'));
      expect(getLayerIds()).toEqual(['layer-a', 'layer-b', 'layer-c']);
    });
  });
});
