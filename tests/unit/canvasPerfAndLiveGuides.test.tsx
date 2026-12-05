import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import type { Artboard, HistoryState, Layer } from '../../types';
import { useStore } from '../../store/useStore';
import { areArtboardsEqual, areHistoryStatesEqual, areLayersEqual } from '../../utils/historyDiff';
import { areCanvasLayerWrapperPropsEqual, CanvasLayerItemWrapperProps } from '../../components/CanvasLayerItemWrapper';
import { CanvasLayerRenderer } from '../../components/CanvasLayerRenderer';
import { SmartSnap } from '../../components/canvas/SmartSnap';

function makeRect(id: string, x: number, y: number, extra: Partial<Layer> = {}): Layer {
  return {
    id,
    type: 'rectangle',
    name: id,
    x,
    y,
    width: 120,
    height: 80,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#7d2ae8',
    cornerRadius: 0,
    ...extra,
  } as Layer;
}

function makeWrapperProps(overrides: Partial<CanvasLayerItemWrapperProps> = {}): CanvasLayerItemWrapperProps {
  const layer = overrides.layer || makeRect('layer-1', 100, 100);
  return {
    layer,
    zIndex: 1,
    parentOffsetX: 0,
    parentOffsetY: 0,
    previewUpdate: undefined,
    allLayers: [layer],
    selectedLayerId: null,
    selectedLayerIds: [],
    hoveredLayerId: null,
    setHoveredLayerId: vi.fn(),
    setLayerRef: vi.fn(),
    handleMouseDownLayer: vi.fn(),
    handleResizeStart: vi.fn(),
    handleRotateStart: vi.fn(),
    handleContextMenu: vi.fn(),
    handleTextDoubleClick: vi.fn(),
    handleDropShape: vi.fn(),
    editingTextId: null,
    textEditRef: { current: null },
    finishEditingText: vi.fn(),
    editingPathId: null,
    onUpdatePath: vi.fn(),
    zoom: 1,
    isInteracting: false,
    ...overrides,
  };
}

describe('Improvement #10: Crisp 60fps Canvas Responsiveness, Live SmartSnap, Working Hover Guides & Zero-JSON.stringify History Diff', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const layers = [makeRect('layer-1', 100, 100), makeRect('layer-2', 300, 220), makeRect('layer-3', 500, 340)];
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
      projectId: 'proj-perf-1',
      artboards: [artboard],
      activeArtboardId: 'ab-1',
      selectedLayerIds: ['layer-1'],
      hoveredLayerId: null,
      snapToObjects: true,
      snapToGrid: false,
      past: [],
      future: [],
      __batchDepth: 0,
      __hasPendingBatchChange: false,
      __batchPreSnapshot: null,
    } as any);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('Zero-allocation historyDiff (eliminates JSON.stringify main-thread stalls)', () => {
    it('compares artboards and history states structurally without calling JSON.stringify', () => {
      const stringifySpy = vi.spyOn(JSON, 'stringify');

      const hugeSrc = 'data:image/png;base64,' + 'A'.repeat(200_000);
      const imgA = makeRect('img-1', 50, 60, { type: 'image', src: hugeSrc } as any);
      const imgB = { ...imgA, dirty: true };
      const imgMoved = { ...imgA, x: 55 };

      expect(areLayersEqual(imgA, imgB)).toBe(true); // ignores transient dirty flag
      expect(areLayersEqual(imgA, imgMoved)).toBe(false);

      const ab1: Artboard[] = [
        { id: 'ab-1', name: 'P1', x: 0, y: 0, width: 1000, height: 800, backgroundColor: '#fff', layers: [imgA] },
      ];
      const ab2: Artboard[] = [
        { id: 'ab-1', name: 'P1', x: 0, y: 0, width: 1000, height: 800, backgroundColor: '#fff', layers: [imgB] },
      ];
      const ab3: Artboard[] = [
        { id: 'ab-1', name: 'P1', x: 0, y: 0, width: 1000, height: 800, backgroundColor: '#fff', layers: [imgMoved] },
      ];

      expect(areArtboardsEqual(ab1, ab2)).toBe(true);
      expect(areArtboardsEqual(ab1, ab3)).toBe(false);

      const h1: HistoryState = {
        artboards: ab1,
        activeArtboardId: 'ab-1',
        canvasBackgroundColor: '#ffffff',
        canvasFilters: { brightness: 100 } as any,
        canvasSize: { width: 1000, height: 800 },
      };
      const h2: HistoryState = { ...h1, artboards: ab2 };
      const h3: HistoryState = { ...h1, artboards: ab3 };
      const h4: HistoryState = { ...h1, canvasFilters: { brightness: 120 } as any };

      expect(areHistoryStatesEqual(h1, h2)).toBe(true);
      expect(areHistoryStatesEqual(h1, h3)).toBe(false);
      expect(areHistoryStatesEqual(h1, h4)).toBe(false);

      // Run store saveToHistory, beginBatch/endBatch, and undo -> ZERO JSON.stringify calls!
      useStore.getState().saveToHistory();
      useStore.getState().beginBatch();
      useStore.getState().updateLayer('layer-1', { x: 240 });
      useStore.getState().endBatch();
      useStore.getState().undo();

      expect(stringifySpy).not.toHaveBeenCalled();
    });
  });

  describe('O(1) CanvasLayerItemWrapper memoization & live canvas hover outlines', () => {
    it('keeps unaffected layers memoized when hovering, selecting, or preview-dragging other layers', () => {
      const layer1 = makeRect('layer-1', 100, 100);
      const base = makeWrapperProps({ layer: layer1, zIndex: 1 });

      // Hovering layer-2 or layer-3 must NOT re-render layer-1
      expect(areCanvasLayerWrapperPropsEqual(base, { ...base, hoveredLayerId: 'layer-2' })).toBe(true);
      expect(
        areCanvasLayerWrapperPropsEqual({ ...base, hoveredLayerId: 'layer-2' }, { ...base, hoveredLayerId: 'layer-3' })
      ).toBe(true);

      // Hovering layer-1 itself MUST re-render layer-1
      expect(areCanvasLayerWrapperPropsEqual(base, { ...base, hoveredLayerId: 'layer-1' })).toBe(false);

      // Selecting layer-2 must NOT re-render layer-1
      expect(areCanvasLayerWrapperPropsEqual(base, { ...base, selectedLayerIds: ['layer-2'] })).toBe(true);

      // Toggling isInteracting while layer-1 is NOT hovered must NOT re-render layer-1
      expect(areCanvasLayerWrapperPropsEqual(base, { ...base, isInteracting: true })).toBe(true);

      // Updating previewUpdate, zIndex, or parentOffset on layer-1 MUST re-render layer-1
      expect(areCanvasLayerWrapperPropsEqual(base, { ...base, previewUpdate: { x: 150, y: 120 } })).toBe(false);
      expect(areCanvasLayerWrapperPropsEqual(base, { ...base, zIndex: 4 })).toBe(false);
      expect(areCanvasLayerWrapperPropsEqual(base, { ...base, parentOffsetX: 25 })).toBe(false);
    });

    it('wires pointerEnter/pointerLeave on canvas layers to setHoveredLayerId and renders hover outlines cleanly', () => {
      const layers = useStore.getState().artboards[0]!.layers;
      const setHovered = vi.fn((id: string | null) => {
        useStore.setState({ hoveredLayerId: id });
      });

      const { getByTestId, rerender, queryByTestId } = render(
        <CanvasLayerRenderer
          layers={layers}
          effectiveLayers={layers}
          selectedLayerId="layer-1"
          selectedLayerIds={['layer-1']}
          hoveredLayerId={null}
          setHoveredLayerId={setHovered}
          setLayerRef={vi.fn()}
          handleMouseDownLayer={vi.fn()}
          handleResizeStart={vi.fn()}
          handleRotateStart={vi.fn()}
          handleContextMenu={vi.fn()}
          handleTextDoubleClick={vi.fn()}
          handleDropShape={vi.fn()}
          editingTextId={null}
          textEditRef={{ current: null }}
          finishEditingText={vi.fn()}
          editingPathId={null}
          onUpdatePath={vi.fn()}
          zoom={1}
          viewportBounds={null}
        />
      );

      const layer2El = getByTestId('shape-layer-layer-2');
      expect(queryByTestId('hover-outline-layer-2')).toBeNull();

      // Pointer enters layer-2 on the canvas -> triggers setHoveredLayerId('layer-2')
      fireEvent.pointerEnter(layer2El);
      expect(setHovered).toHaveBeenCalledWith('layer-2');

      rerender(
        <CanvasLayerRenderer
          layers={layers}
          effectiveLayers={layers}
          selectedLayerId="layer-1"
          selectedLayerIds={['layer-1']}
          hoveredLayerId="layer-2"
          setHoveredLayerId={setHovered}
          setLayerRef={vi.fn()}
          handleMouseDownLayer={vi.fn()}
          handleResizeStart={vi.fn()}
          handleRotateStart={vi.fn()}
          handleContextMenu={vi.fn()}
          handleTextDoubleClick={vi.fn()}
          handleDropShape={vi.fn()}
          editingTextId={null}
          textEditRef={{ current: null }}
          finishEditingText={vi.fn()}
          editingPathId={null}
          onUpdatePath={vi.fn()}
          zoom={1}
          viewportBounds={null}
        />
      );
      expect(getByTestId('hover-outline-layer-2')).toBeTruthy();

      // Pointer leaves layer-2 -> clears hoveredLayerId cleanly
      fireEvent.pointerLeave(layer2El);
      expect(setHovered).toHaveBeenCalledWith(null);
    });

    it('applies live drag preview and grouped child parent offsets accurately without mutating source layer references', () => {
      const group = makeRect('grp-1', 100, 100, { type: 'group' as any, isGroup: true, width: 200, height: 150 });
      const child = makeRect('child-1', 130, 140, { groupId: 'grp-1', width: 80, height: 50 });
      const layers = [group, child];

      const { getByTestId } = render(
        <CanvasLayerRenderer
          layers={layers}
          effectiveLayers={layers}
          selectedLayerId="grp-1"
          selectedLayerIds={['grp-1']}
          hoveredLayerId={null}
          setHoveredLayerId={vi.fn()}
          setLayerRef={vi.fn()}
          handleMouseDownLayer={vi.fn()}
          handleResizeStart={vi.fn()}
          handleRotateStart={vi.fn()}
          handleContextMenu={vi.fn()}
          handleTextDoubleClick={vi.fn()}
          handleDropShape={vi.fn()}
          editingTextId={null}
          textEditRef={{ current: null }}
          finishEditingText={vi.fn()}
          editingPathId={null}
          onUpdatePath={vi.fn()}
          zoom={1}
          viewportBounds={null}
          interactionPreviewUpdates={{
            'grp-1': { x: 160, y: 180 },
            'child-1': { x: 190, y: 220 },
          }}
        />
      );

      // Child relative offset inside moved group MUST stay (190 - 160 = 30, 220 - 180 = 40) with zero double-offset
      const childEl = getByTestId('shape-layer-child-1');
      expect(childEl.style.left).toBe('30px');
      expect(childEl.style.top).toBe('40px');
      // Original store object remains untouched
      expect(child.x).toBe(130);
      expect(child.y).toBe(140);
    });
  });

  describe('Live SmartSnap alignment guides with preview updates and artboard offset', () => {
    it('renders live alignment guides during drag preview and respects multi-artboard offsets', () => {
      const layerA = makeRect('layer-1', 100, 100);
      const layerB = makeRect('layer-2', 300, 260);
      const layers = [layerA, layerB];

      // Initially misaligned -> no snap overlay
      const { queryByTestId, rerender, getByTestId } = render(
        <SmartSnap layers={layers} selectedIds={['layer-1']} zoom={1} artboardOffset={{ x: 1200, y: 400 }} />
      );
      expect(queryByTestId('smart-snap-overlay')).toBeNull();

      // Drag preview moves layer-1 to x = 300 (aligns left/center/right with layer-2!)
      rerender(
        <SmartSnap
          layers={layers}
          selectedIds={['layer-1']}
          zoom={1}
          interactionPreviewUpdates={{ 'layer-1': { x: 300, y: 100 } }}
          artboardOffset={{ x: 1200, y: 400 }}
        />
      );

      const overlay = getByTestId('smart-snap-overlay');
      const alignLeftLine = overlay.querySelector('line[data-snap-label="Align left"]');
      expect(alignLeftLine).toBeTruthy();
      // Artboard offset 1200 + layerB.x 300 = 1500
      expect(alignLeftLine?.getAttribute('x1')).toBe('1500');
      expect(alignLeftLine?.getAttribute('y1')).toBe('500'); // 400 + 100

      // Committed new layer reference (no preview) still shows live snap guide at updated coordinates
      const movedLayerA = { ...layerA, x: 300 };
      rerender(
        <SmartSnap
          layers={[movedLayerA, layerB]}
          selectedIds={['layer-1']}
          zoom={1}
          artboardOffset={{ x: 1200, y: 400 }}
        />
      );
      expect(getByTestId('smart-snap-overlay').querySelector('line[data-snap-label="Align left"]')).toBeTruthy();
    });
  });
});
