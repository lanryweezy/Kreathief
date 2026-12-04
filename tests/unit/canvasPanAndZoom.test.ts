import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { Artboard, Layer } from '../../types';
import { useCanvasPanning } from '../../hooks/canvas/useCanvasPanning';
import {
  useCanvasInteractions,
  computeWheelZoom,
  MIN_CANVAS_ZOOM,
  MAX_CANVAS_ZOOM,
} from '../../components/canvas/useCanvasInteractions';
import { computeZoomAroundPoint, computeStepZoom, computeFitRectViewport } from '../../utils/viewportZoom';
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

function makeViewportRef(): React.RefObject<HTMLDivElement> {
  const el = document.createElement('div');
  el.className = 'canvas-container';
  el.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: 1000,
      height: 800,
      right: 1000,
      bottom: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  return { current: el };
}

describe('Improvement #2: Spacebar Hand-Pan tool & smooth proportional cursor-anchored wheel zoom', () => {
  const sampleLayer: Layer = {
    id: 'l1',
    type: 'rectangle',
    name: 'Box',
    x: 100,
    y: 100,
    width: 200,
    height: 120,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#7d2ae8',
    cornerRadius: 0,
  } as Layer;

  const artboard: Artboard = {
    id: 'ab-1',
    name: 'Page 1',
    x: 0,
    y: 0,
    width: 800,
    height: 600,
    backgroundColor: '#ffffff',
    layers: [sampleLayer],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
    useStore.setState({
      artboards: [artboard],
      activeArtboardId: 'ab-1',
      selectedLayerIds: ['l1'],
      panOffset: { x: 0, y: 0 },
      zoom: 1,
      guides: [],
      snapToGrid: false,
      gridSize: 20,
      layerLocks: {},
    } as any);
  });

  describe('useCanvasPanning Spacebar Hand-Pan', () => {
    it('activates Hand-Pan on Space keydown, deactivates on keyup, and resets cleanly on window blur', () => {
      const { result } = renderHook(() => useCanvasPanning());
      expect(result.current.isSpacePressed).toBe(false);

      const downEv = new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true });
      act(() => {
        window.dispatchEvent(downEv);
      });
      expect(downEv.defaultPrevented).toBe(true);
      expect(result.current.isSpacePressed).toBe(true);

      act(() => {
        window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space' }));
      });
      expect(result.current.isSpacePressed).toBe(false);

      // Re-press Space then blur window -> must clear cleanly without getting stuck
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true }));
      });
      expect(result.current.isSpacePressed).toBe(true);

      act(() => {
        window.dispatchEvent(new Event('blur'));
      });
      expect(result.current.isSpacePressed).toBe(false);
    });

    it('prevents default on Space keyup when Hand-Pan was active so focused buttons never accidentally click', () => {
      const { result } = renderHook(() => useCanvasPanning());

      // Pressing and releasing Space while active -> keyup must call preventDefault()
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true }));
      });
      expect(result.current.isSpacePressed).toBe(true);

      const upWhileActive = new KeyboardEvent('keyup', { key: ' ', code: 'Space', cancelable: true });
      act(() => {
        window.dispatchEvent(upWhileActive);
      });
      expect(upWhileActive.defaultPrevented).toBe(true);
      expect(result.current.isSpacePressed).toBe(false);

      // Releasing Space when Hand-Pan was NOT active must not hijack normal keyup
      const upWhileInactive = new KeyboardEvent('keyup', { key: ' ', code: 'Space', cancelable: true });
      act(() => {
        window.dispatchEvent(upWhileInactive);
      });
      expect(upWhileInactive.defaultPrevented).toBe(false);
    });

    it('does not snap panOffsetRef back to stale store state when a React re-render happens mid-pan', () => {
      const viewportRef = makeViewportRef();
      const { result } = renderHook(() => useCanvasPanning(viewportRef));

      // Press Space, start panning, move +80/+40 BEFORE releasing Space
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true }));
        result.current.startPanning({ clientX: 100, clientY: 100 } as any);
        result.current.updatePanning({ clientX: 180, clientY: 140 } as any);
      });

      // Release Space mid-drag -> triggers React re-render while store panOffset is still (0, 0)
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', cancelable: true }));
      });
      expect(result.current.isSpacePressed).toBe(false);
      expect(result.current.isPanning).toBe(true);
      expect(result.current.panOffsetRef.current).toEqual({ x: 80, y: 40 });

      // Continue panning another +30/+15 and release mouse -> must commit full (110, 55), not (30, 15)
      act(() => {
        result.current.updatePanning({ clientX: 210, clientY: 155 } as any);
        result.current.stopPanning();
      });
      expect((useStore.getState() as any).panOffset).toEqual({ x: 110, y: 55 });
    });

    it('ignores Spacebar when typing inside input, textarea, contentEditable, or an open dialog', () => {
      const { result } = renderHook(() => useCanvasPanning());

      const input = document.createElement('input');
      document.body.appendChild(input);
      act(() => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
      });
      expect(result.current.isSpacePressed).toBe(false);

      const editable = document.createElement('div');
      editable.setAttribute('contenteditable', 'true');
      document.body.appendChild(editable);
      act(() => {
        editable.dispatchEvent(
          new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true })
        );
      });
      expect(result.current.isSpacePressed).toBe(false);

      const dialog = document.createElement('div');
      dialog.setAttribute('role', 'dialog');
      document.body.appendChild(dialog);
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true }));
      });
      expect(result.current.isSpacePressed).toBe(false);
    });

    it('does not commit panOffset in stopPanning when not panning, and commits exact delta when panning', () => {
      const origSetPanOffset = (useStore.getState() as any).setPanOffset;
      const setPanSpy = vi.fn();
      useStore.setState({ setPanOffset: setPanSpy, panOffset: { x: 10, y: 20 } } as any);

      try {
        const { result } = renderHook(() => useCanvasPanning());

        // No-op when not panning
        act(() => {
          result.current.stopPanning();
        });
        expect(setPanSpy).not.toHaveBeenCalled();

        // Active pan commits exact delta
        act(() => {
          result.current.startPanning({ clientX: 100, clientY: 100 } as any);
          result.current.updatePanning({ clientX: 145, clientY: 70 } as any);
          result.current.stopPanning();
        });
        expect(setPanSpy).toHaveBeenCalledTimes(1);
        expect(setPanSpy).toHaveBeenCalledWith({ x: 55, y: -10 });
      } finally {
        useStore.setState({ setPanOffset: origSetPanOffset } as any);
      }
    });
  });

  describe('computeWheelZoom proportional math', () => {
    it('scales finely for small trackpad pinch deltas and steps cleanly for notched mouse wheels', () => {
      const fineZoom = computeWheelZoom(1, -6, 0);
      expect(fineZoom).toBeGreaterThan(1.01);
      expect(fineZoom).toBeLessThan(1.02);

      const mouseNotchIn = computeWheelZoom(1, -100, 0);
      expect(mouseNotchIn).toBeGreaterThan(1.2);
      expect(mouseNotchIn).toBeLessThan(1.3);

      const mouseNotchOut = computeWheelZoom(1, 100, 0);
      expect(mouseNotchOut).toBeLessThan(0.85);
      expect(mouseNotchOut).toBeGreaterThan(0.75);

      // Line deltaMode (Firefox) scales by 16x
      const lineZoom = computeWheelZoom(1, -3, 1);
      expect(lineZoom).toBeCloseTo(computeWheelZoom(1, -48, 0), 6);

      // Clamps extreme flicks and min/max zoom bounds
      expect(computeWheelZoom(1, -5000, 0)).toBeCloseTo(Math.exp(120 * 0.0022), 5);
      expect(computeWheelZoom(MAX_CANVAS_ZOOM, -100, 0)).toBe(MAX_CANVAS_ZOOM);
      expect(computeWheelZoom(MIN_CANVAS_ZOOM, 100, 0)).toBe(MIN_CANVAS_ZOOM);
    });
  });

  describe('useCanvasInteractions Hand-Pan over layers & cursor-anchored wheel zoom', () => {
    it('pans cleanly when Space is held even when clicking over a layer, and finishes pan if Space is released mid-drag', () => {
      const viewportRef = makeViewportRef();
      const onSelectLayer = vi.fn();
      const onUpdateLayers = vi.fn();

      const { result } = renderHook(() =>
        useCanvasInteractions({
          zoom: 1,
          onZoomChangeValue: vi.fn(),
          activeArtboard: artboard,
          artboards: [artboard],
          layers: [sampleLayer],
          selectedLayerIds: ['l1'],
          onUpdateLayers,
          onSelectLayer,
          onMultiSelectLayer: vi.fn(),
          setSelectedLayerIds: vi.fn(),
          isDrawing: false,
          viewportRef,
        })
      );

      // Hold Space
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', cancelable: true }));
      });
      expect(result.current.isSpacePressed).toBe(true);

      // Clicking a layer while Space is held must NOT start layer dragging, and handleMouseDownCombined pans
      const layerEl = document.createElement('div');
      layerEl.setAttribute('data-layer-id', 'l1');
      act(() => {
        result.current.handleMouseDownLayer(
          { clientX: 200, clientY: 200, button: 0, stopPropagation: vi.fn() } as any,
          sampleLayer
        );
        result.current.handleMouseDownCombined({
          clientX: 200,
          clientY: 200,
          button: 0,
          target: layerEl,
          preventDefault: vi.fn(),
        } as any);
      });
      expect(result.current.isPanning).toBe(true);
      expect(onSelectLayer).not.toHaveBeenCalled();

      // Release Space mid-drag -> pan continues smoothly until pointerup
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space' }));
        window.dispatchEvent(new MouseEvent('pointermove', { clientX: 260, clientY: 230 }));
        window.dispatchEvent(new MouseEvent('pointerup', { clientX: 260, clientY: 230 }));
      });
      expect(result.current.isPanning).toBe(false);
      expect(onUpdateLayers).not.toHaveBeenCalled();
      expect((useStore.getState() as any).panOffset).toEqual({ x: 60, y: 30 });
    });

    it('keeps the exact world point under the cursor anchored across rapid consecutive Ctrl+wheel zoom ticks', () => {
      const viewportRef = makeViewportRef();
      const onZoomChangeValue = vi.fn((z: number) => {
        useStore.setState({ zoom: z } as any);
      });

      renderHook(() =>
        useCanvasInteractions({
          zoom: 1,
          onZoomChangeValue,
          activeArtboard: artboard,
          artboards: [artboard],
          layers: [sampleLayer],
          selectedLayerIds: [],
          onUpdateLayers: vi.fn(),
          onSelectLayer: vi.fn(),
          onMultiSelectLayer: vi.fn(),
          setSelectedLayerIds: vi.fn(),
          isDrawing: false,
          viewportRef,
        })
      );

      // Cursor at screen (300, 200), initial pan (0, 0), zoom 1 -> world point is (300, 200)
      act(() => {
        viewportRef.current!.dispatchEvent(
          new WheelEvent('wheel', { deltaY: -80, ctrlKey: true, clientX: 300, clientY: 200, cancelable: true })
        );
        viewportRef.current!.dispatchEvent(
          new WheelEvent('wheel', { deltaY: -40, ctrlKey: true, clientX: 300, clientY: 200, cancelable: true })
        );
      });

      expect(onZoomChangeValue).toHaveBeenCalledTimes(2);
      const finalZoom = onZoomChangeValue.mock.calls[1][0];
      const finalPan = (useStore.getState() as any).panOffset;
      expect(finalZoom).toBeGreaterThan(1.25);

      // The world point under cursor (300, 200) must still map to (300, 200) within sub-pixel accuracy
      const worldXAfter = (300 - finalPan.x) / finalZoom;
      const worldYAfter = (200 - finalPan.y) / finalZoom;
      expect(worldXAfter).toBeCloseTo(300, 4);
      expect(worldYAfter).toBeCloseTo(200, 4);
    });

    it('supports Alt+wheel zoom anchored tightly under the cursor', () => {
      const viewportRef = makeViewportRef();
      const onZoomChangeValue = vi.fn((z: number) => {
        useStore.setState({ zoom: z } as any);
      });

      renderHook(() =>
        useCanvasInteractions({
          zoom: 1,
          onZoomChangeValue,
          activeArtboard: artboard,
          artboards: [artboard],
          layers: [sampleLayer],
          selectedLayerIds: [],
          onUpdateLayers: vi.fn(),
          onSelectLayer: vi.fn(),
          onMultiSelectLayer: vi.fn(),
          setSelectedLayerIds: vi.fn(),
          isDrawing: false,
          viewportRef,
        })
      );

      act(() => {
        viewportRef.current!.dispatchEvent(
          new WheelEvent('wheel', { deltaY: -100, altKey: true, clientX: 420, clientY: 260, cancelable: true })
        );
      });

      expect(onZoomChangeValue).toHaveBeenCalledTimes(1);
      const nextZoom = onZoomChangeValue.mock.calls[0][0];
      const nextPan = (useStore.getState() as any).panOffset;
      expect(nextZoom).toBeGreaterThan(1.2);
      expect((420 - nextPan.x) / nextZoom).toBeCloseTo(420, 4);
      expect((260 - nextPan.y) / nextZoom).toBeCloseTo(260, 4);
    });
  });

  describe('viewportZoom pure helpers', () => {
    it('steps cleanly across preset zoom stops and clamps at min/max', () => {
      expect(computeStepZoom(1, 'in')).toBe(1.25);
      expect(computeStepZoom(1, 'out')).toBe(0.75);
      expect(computeStepZoom(0.99, 'in')).toBe(1.25);
      expect(computeStepZoom(0.76, 'out')).toBe(0.67);
      expect(computeStepZoom(0.82, 'in')).toBe(1);
      expect(computeStepZoom(10, 'in')).toBe(10);
      expect(computeStepZoom(0.1, 'out', 0.08, 10)).toBe(0.08);
    });

    it('keeps anchor world coordinate invariant in computeZoomAroundPoint', () => {
      const pan0 = { x: 120, y: -40 };
      const z0 = 1.5;
      const anchorX = 500;
      const anchorY = 350;
      const worldX0 = (anchorX - pan0.x) / z0;
      const worldY0 = (anchorY - pan0.y) / z0;

      const pan1 = computeZoomAroundPoint(z0, 2.5, pan0, anchorX, anchorY);
      expect((anchorX - pan1.x) / 2.5).toBeCloseTo(worldX0, 6);
      expect((anchorY - pan1.y) / 2.5).toBeCloseTo(worldY0, 6);
    });

    it('fits and centers a world-space rect cleanly inside the viewport with padding', () => {
      const { zoom, pan } = computeFitRectViewport(
        { x: 200, y: 100, width: 800, height: 600 },
        1000,
        800,
        100,
        100,
        0.08,
        4
      );
      // Available space: 900x700 -> min(900/800, 700/600) = 1.125
      expect(zoom).toBeCloseTo(1.125, 6);
      // Center of rect is (600, 400); mapped to viewport center (500, 400)
      expect(600 * zoom + pan.x).toBeCloseTo(500, 6);
      expect(400 * zoom + pan.y).toBeCloseTo(400, 6);
    });
  });
});
