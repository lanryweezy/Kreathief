import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { Artboard, Layer } from '../../types';
import { useCanvasSelection } from '../../hooks/canvas/useCanvasSelection';
import { useLayerDragging, DRAG_DEAD_ZONE_PX } from '../../hooks/canvas/useLayerDragging';
import { useCanvasInteractions } from '../../components/canvas/useCanvasInteractions';
import { useStore } from '../../store/useStore';

vi.mock('../../utils/geometry-wasm', () => ({
  initEngine: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../services/collaborationService', () => ({
  collaborationService: {
    broadcastLayerLock: vi.fn(() => null),
    broadcastLayerUnlock: vi.fn(),
    broadcastLayerChange: vi.fn(),
  },
}));

function makeRect(id: string, x: number, y: number, width: number, height: number, extra: Partial<Layer> = {}): Layer {
  return {
    id,
    type: 'rectangle',
    name: id,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#7d2ae8',
    cornerRadius: 0,
    ...extra,
  } as Layer;
}

function makeViewportRef(): React.RefObject<HTMLDivElement> {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: 1200,
      height: 800,
      right: 1200,
      bottom: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  return { current: el };
}

describe('Improvement #1: background click-to-deselect, live marquee, drag dead-zone & click-to-narrow', () => {
  const sampleLayers: Layer[] = [
    makeRect('l1', 50, 50, 100, 80),
    makeRect('l2', 200, 60, 100, 80),
    makeRect('l3', 380, 60, 100, 80),
    makeRect('locked-bg', 0, 0, 800, 600, { locked: true }),
    makeRect('hidden-1', 60, 60, 80, 80, { visible: false }),
    makeRect('grp-1', 520, 50, 140, 120, { type: 'group' as any, isGroup: true }),
    makeRect('grp-child', 530, 60, 60, 40, { groupId: 'grp-1' }),
  ];

  const artboard: Artboard = {
    id: 'ab-1',
    name: 'Page 1',
    x: 0,
    y: 0,
    width: 800,
    height: 600,
    backgroundColor: '#ffffff',
    layers: sampleLayers,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useStore.setState({
      artboards: [artboard],
      activeArtboardId: 'ab-1',
      selectedLayerIds: ['l1'],
      guides: [],
      snapToGrid: false,
      gridSize: 20,
      layerLocks: {},
    } as any);
  });

  describe('useCanvasSelection', () => {
    it('deselects immediately on primary pointer-down on background and ignores right-click', () => {
      const viewportRef = makeViewportRef();
      const onSelectLayer = vi.fn();
      const setSelectedLayerIds = vi.fn();

      const { result } = renderHook(() =>
        useCanvasSelection({
          artboards: [artboard],
          selectedLayerIds: ['l1'],
          onSelectLayer,
          setSelectedLayerIds,
          zoom: 1,
          panOffset: { x: 0, y: 0 },
          viewportRef,
        })
      );

      // Right-click must not clear selection or start a marquee box
      act(() => {
        result.current.startSelection({ clientX: 10, clientY: 10, button: 2, shiftKey: false } as any);
      });
      expect(onSelectLayer).not.toHaveBeenCalled();
      expect(result.current.selectionBox).toBeNull();

      // Primary click clears selection immediately on pointer-down (before pointer-up)
      act(() => {
        result.current.startSelection({ clientX: 10, clientY: 10, button: 0, shiftKey: false } as any);
      });
      expect(onSelectLayer).toHaveBeenCalledTimes(1);
      expect(onSelectLayer).toHaveBeenCalledWith(null);
      expect(result.current.selectionBox).not.toBeNull();

      act(() => {
        result.current.finalizeSelection([]);
      });
      expect(result.current.selectionBox).toBeNull();
    });

    it('live-selects intersecting unlocked visible layers, resolves groups, and un-selects on shrink', () => {
      const viewportRef = makeViewportRef();
      const onSelectLayer = vi.fn();
      const setSelectedLayerIds = vi.fn();

      const { result } = renderHook(() =>
        useCanvasSelection({
          artboards: [artboard],
          selectedLayerIds: [],
          onSelectLayer,
          setSelectedLayerIds,
          zoom: 1,
          panOffset: { x: 0, y: 0 },
          viewportRef,
        })
      );

      act(() => {
        result.current.startSelection({ clientX: 40, clientY: 40, button: 0, shiftKey: false } as any);
      });

      // Drag over l1 and l2 (must skip locked-bg and hidden-1)
      act(() => {
        result.current.updateSelection({ clientX: 250, clientY: 160 } as any);
      });
      expect(setSelectedLayerIds).toHaveBeenLastCalledWith(['l1', 'l2']);

      // Expand to cover grp-child -> resolves up to grp-1
      act(() => {
        result.current.updateSelection({ clientX: 560, clientY: 160 } as any);
      });
      expect(setSelectedLayerIds).toHaveBeenLastCalledWith(['l1', 'l2', 'l3', 'grp-1']);

      // Shrink marquee back to only cover l1 before pointer-up -> live selection updates immediately
      act(() => {
        result.current.updateSelection({ clientX: 120, clientY: 120 } as any);
      });
      expect(setSelectedLayerIds).toHaveBeenLastCalledWith(['l1']);

      act(() => {
        result.current.finalizeSelection(['l1']);
      });
      expect(result.current.selectionBox).toBeNull();
    });

    it('preserves prior selection on Shift+marquee additive drag', () => {
      const viewportRef = makeViewportRef();
      const onSelectLayer = vi.fn();
      const setSelectedLayerIds = vi.fn();

      const { result } = renderHook(() =>
        useCanvasSelection({
          artboards: [artboard],
          selectedLayerIds: ['l3'],
          onSelectLayer,
          setSelectedLayerIds,
          zoom: 1,
          panOffset: { x: 0, y: 0 },
          viewportRef,
        })
      );

      act(() => {
        result.current.startSelection({ clientX: 40, clientY: 40, button: 0, shiftKey: true } as any);
      });
      // Shift+pointer-down must NOT clear existing selection
      expect(onSelectLayer).not.toHaveBeenCalled();

      act(() => {
        result.current.updateSelection({ clientX: 160, clientY: 150 } as any);
      });
      expect(setSelectedLayerIds).toHaveBeenLastCalledWith(['l3', 'l1']);
    });
  });

  describe('useCanvasInteractions background & locked-layer pass-through', () => {
    function setupInteractions() {
      const viewportRef = makeViewportRef();
      const onSelectLayer = vi.fn();
      const setSelectedLayerIds = vi.fn();
      const onUpdateLayers = vi.fn();
      const onMultiSelectLayer = vi.fn();
      const hook = renderHook(() =>
        useCanvasInteractions({
          zoom: 1,
          onZoomChangeValue: vi.fn(),
          activeArtboard: artboard,
          artboards: [artboard],
          layers: sampleLayers,
          selectedLayerIds: ['l1'],
          onUpdateLayers,
          onSelectLayer,
          onMultiSelectLayer,
          setSelectedLayerIds,
          isDrawing: false,
          viewportRef,
        })
      );
      return { ...hook, viewportRef, onSelectLayer, setSelectedLayerIds };
    }

    it('deselects and starts marquee when clicking [data-artboard-content] white background', () => {
      const { result, onSelectLayer } = setupInteractions();
      const artboardContent = document.createElement('div');
      artboardContent.setAttribute('data-artboard-content', 'ab-1');

      act(() => {
        result.current.handleMouseDownCombined({
          button: 0,
          clientX: 30,
          clientY: 30,
          shiftKey: false,
          target: artboardContent,
          preventDefault: vi.fn(),
        } as any);
      });

      expect(onSelectLayer).toHaveBeenCalledWith(null);
      expect(result.current.selectionBox).not.toBeNull();
    });

    it('deselects when clicking viewport workspace or [data-testid="canvas-stage"]', () => {
      const { result, viewportRef, onSelectLayer } = setupInteractions();
      const stageEl = document.createElement('div');
      stageEl.setAttribute('data-testid', 'canvas-stage');

      act(() => {
        result.current.handleMouseDownCombined({
          button: 0,
          clientX: 15,
          clientY: 15,
          shiftKey: false,
          target: viewportRef.current,
          preventDefault: vi.fn(),
        } as any);
      });
      expect(onSelectLayer).toHaveBeenCalledWith(null);

      onSelectLayer.mockClear();
      act(() => {
        result.current.handleMouseDownCombined({
          button: 0,
          clientX: 25,
          clientY: 25,
          shiftKey: false,
          target: stageEl,
          preventDefault: vi.fn(),
        } as any);
      });
      expect(onSelectLayer).toHaveBeenCalledWith(null);
    });

    it('passes through clicks on a locked background layer to deselect and start marquee', () => {
      const { result, onSelectLayer } = setupInteractions();
      const lockedDiv = document.createElement('div');
      lockedDiv.setAttribute('data-layer-id', 'locked-bg');
      const innerImg = document.createElement('img');
      lockedDiv.appendChild(innerImg);

      act(() => {
        result.current.handleMouseDownCombined({
          button: 0,
          clientX: 30,
          clientY: 30,
          shiftKey: false,
          target: innerImg,
          preventDefault: vi.fn(),
        } as any);
      });

      expect(onSelectLayer).toHaveBeenCalledWith(null);
      expect(result.current.selectionBox).not.toBeNull();
    });

    it('does NOT deselect or start marquee when clicking interactive buttons inside artboard chrome', () => {
      const { result, onSelectLayer } = setupInteractions();
      const btn = document.createElement('button');

      act(() => {
        result.current.handleMouseDownCombined({
          button: 0,
          clientX: 30,
          clientY: 30,
          shiftKey: false,
          target: btn,
          preventDefault: vi.fn(),
        } as any);
      });

      expect(onSelectLayer).not.toHaveBeenCalled();
      expect(result.current.selectionBox).toBeNull();
    });
  });

  describe('useLayerDragging dead-zone and click-to-narrow', () => {
    it('ignores <3px click tremors so layers do not shift or trigger onUpdateLayers', () => {
      const onUpdateLayers = vi.fn();
      const onPreviewLayers = vi.fn();
      const onSelectLayer = vi.fn();
      const onMultiSelectLayer = vi.fn();

      const { result } = renderHook(() =>
        useLayerDragging({
          layers: sampleLayers,
          selectedLayerIds: ['l1'],
          activeArtboard: artboard,
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers,
          onSelectLayer,
          onMultiSelectLayer,
          triggerHaptic: vi.fn(),
        })
      );

      act(() => {
        result.current.startDragging(
          { clientX: 100, clientY: 100, button: 0, shiftKey: false, altKey: false, stopPropagation: vi.fn() } as any,
          sampleLayers[0]
        );
      });

      // 2.23px tremor (< DRAG_DEAD_ZONE_PX = 3)
      expect(Math.hypot(2, 1)).toBeLessThan(DRAG_DEAD_ZONE_PX);
      act(() => {
        result.current.updateDragging({ clientX: 102, clientY: 101, shiftKey: false } as any);
      });
      expect(onPreviewLayers).not.toHaveBeenCalled();

      act(() => {
        result.current.finalizeDragging();
      });
      expect(onUpdateLayers).not.toHaveBeenCalled();
      expect(onSelectLayer).not.toHaveBeenCalled();
    });

    it('moves and commits when drag exceeds the 3px dead-zone', () => {
      const onUpdateLayers = vi.fn();
      const onPreviewLayers = vi.fn();
      const onSelectLayer = vi.fn();

      const { result } = renderHook(() =>
        useLayerDragging({
          layers: sampleLayers,
          selectedLayerIds: ['l1'],
          activeArtboard: artboard,
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers,
          onSelectLayer,
          onMultiSelectLayer: vi.fn(),
          triggerHaptic: vi.fn(),
        })
      );

      act(() => {
        result.current.startDragging(
          { clientX: 100, clientY: 100, button: 0, shiftKey: false, altKey: false, stopPropagation: vi.fn() } as any,
          sampleLayers[0]
        );
      });

      act(() => {
        result.current.updateDragging({ clientX: 120, clientY: 110, shiftKey: false } as any);
      });
      expect(onPreviewLayers).toHaveBeenCalled();

      act(() => {
        result.current.finalizeDragging();
      });
      expect(onUpdateLayers).toHaveBeenCalledTimes(1);
      const committed = onUpdateLayers.mock.calls[0][0];
      expect(committed.l1).toBeDefined();
      expect(committed.l1.x).toBeGreaterThan(50);
    });

    it('narrows multi-selection on click without drag, but moves all selected layers when dragged >=3px', () => {
      const onUpdateLayers = vi.fn();
      const onPreviewLayers = vi.fn();
      const onSelectLayer = vi.fn();

      const { result } = renderHook(() =>
        useLayerDragging({
          layers: sampleLayers,
          selectedLayerIds: ['l1', 'l2', 'l3'],
          activeArtboard: artboard,
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers,
          onSelectLayer,
          onMultiSelectLayer: vi.fn(),
          triggerHaptic: vi.fn(),
        })
      );

      // 1) Click l2 inside ['l1','l2','l3'] without dragging -> narrows to ONLY 'l2' on release
      act(() => {
        result.current.startDragging(
          { clientX: 220, clientY: 90, button: 0, shiftKey: false, altKey: false, stopPropagation: vi.fn() } as any,
          sampleLayers[1]
        );
      });
      expect(onSelectLayer).not.toHaveBeenCalled();

      act(() => {
        result.current.updateDragging({ clientX: 221, clientY: 91, shiftKey: false } as any);
      });
      act(() => {
        result.current.finalizeDragging();
      });
      expect(onSelectLayer).toHaveBeenCalledTimes(1);
      expect(onSelectLayer).toHaveBeenCalledWith('l2');
      expect(onUpdateLayers).not.toHaveBeenCalled();

      // 2) Drag l2 inside ['l1','l2','l3'] >= 3px -> moves ALL 3 layers without narrowing
      onSelectLayer.mockClear();
      act(() => {
        result.current.startDragging(
          { clientX: 220, clientY: 90, button: 0, shiftKey: false, altKey: false, stopPropagation: vi.fn() } as any,
          sampleLayers[1]
        );
      });
      act(() => {
        result.current.updateDragging({ clientX: 250, clientY: 110, shiftKey: false } as any);
      });
      act(() => {
        result.current.finalizeDragging();
      });
      expect(onSelectLayer).not.toHaveBeenCalled();
      expect(onUpdateLayers).toHaveBeenCalledTimes(1);
      const updates = onUpdateLayers.mock.calls[0][0];
      expect(Object.keys(updates).sort()).toEqual(['l1', 'l2', 'l3']);
    });
  });
});
