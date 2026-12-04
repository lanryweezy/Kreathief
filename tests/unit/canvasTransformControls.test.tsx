import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, renderHook, act, fireEvent } from '@testing-library/react';
import type { Artboard, Layer } from '../../types';
import {
  shouldLockAspectRatio,
  snapRotationAngle,
  getRotatedResizeCursor,
  getHandleInverseScale,
} from '../../utils/transformGeometry';
import { useLayerTransformation } from '../../hooks/canvas/useLayerTransformation';
import { SelectionHandles } from '../../components/canvas/SelectionHandles';
import { MultiSelectionHandles } from '../../components/canvas/MultiSelectionHandles';
import { useStore } from '../../store/useStore';

vi.mock('../../services/collaborationService', () => ({
  collaborationService: {
    broadcastLayerLock: vi.fn(() => null),
    broadcastLayerUnlock: vi.fn(),
    broadcastLayerChange: vi.fn(),
  },
}));

function makeViewportRef(): React.RefObject<HTMLDivElement> {
  const el = document.createElement('div');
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

function makeLayer(
  id: string,
  type: Layer['type'],
  x: number,
  y: number,
  width: number,
  height: number,
  extra: any = {}
): Layer {
  return {
    id,
    type,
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

describe('Improvement #4: Pro Transform Feel (Aspect Lock, 15-deg/Cardinal Rotate Snap, Rotated Cursors, Constant-Size Handles & Live HUD)', () => {
  const imgLayer = makeLayer('img-1', 'image', 100, 100, 200, 100, { src: 'data:image/png;base64,abc' });
  const rectLayer = makeLayer('rect-1', 'rectangle', 400, 100, 120, 80);
  const rectLayer2 = makeLayer('rect-2', 'rectangle', 560, 100, 120, 80);
  const grpLayer = makeLayer('grp-1', 'shape', 100, 300, 200, 100, { isGroup: true });
  const grpChild = makeLayer('grp-c1', 'rectangle', 110, 310, 80, 40, { groupId: 'grp-1' });

  const artboard: Artboard = {
    id: 'ab-1',
    name: 'Page 1',
    x: 0,
    y: 0,
    width: 1000,
    height: 800,
    backgroundColor: '#ffffff',
    layers: [imgLayer, rectLayer, rectLayer2, grpLayer, grpChild],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useStore.setState({
      artboards: [artboard],
      activeArtboardId: 'ab-1',
      selectedLayerIds: ['img-1'],
      past: [],
      future: [],
      layerLocks: {},
    } as any);
  });

  describe('transformGeometry pure helpers', () => {
    it('aspect-locks images, groups, multi-selections, and text on corners by default and toggles with Shift', () => {
      expect(shouldLockAspectRatio({ type: 'image' }, false, 'se', false)).toBe(true);
      expect(shouldLockAspectRatio({ type: 'image' }, false, 'se', true)).toBe(false);

      expect(shouldLockAspectRatio({ type: 'shape', isGroup: true }, false, 'nw', false)).toBe(true);
      expect(shouldLockAspectRatio({ type: 'shape', isGroup: true }, false, 'nw', true)).toBe(false);

      expect(shouldLockAspectRatio(undefined, true, 'ne', false)).toBe(true);
      expect(shouldLockAspectRatio(undefined, true, 'ne', true)).toBe(false);

      expect(shouldLockAspectRatio({ type: 'rectangle' }, false, 'se', false)).toBe(false);
      expect(shouldLockAspectRatio({ type: 'rectangle' }, false, 'se', true)).toBe(true);

      // Edge handles never lock aspect ratio
      expect(shouldLockAspectRatio({ type: 'image' }, false, 'e', false)).toBe(false);
      expect(shouldLockAspectRatio({ type: 'image' }, false, 'e', true)).toBe(false);
    });

    it('snaps rotation to exact 15-degree steps with Shift and subtle +/-3-degree cardinal detents without Shift', () => {
      expect(snapRotationAngle(41, true)).toEqual({ angle: 45, snapped: true, snapKind: 'shift-15' });
      expect(snapRotationAngle(7, true)).toEqual({ angle: 0, snapped: true, snapKind: 'shift-15' });
      expect(snapRotationAngle(354, true)).toEqual({ angle: 0, snapped: true, snapKind: 'shift-15' });
      expect(snapRotationAngle(-14, true)).toEqual({ angle: 345, snapped: true, snapKind: 'shift-15' });

      // Cardinal magnetic detents (0, 90, 180, 270)
      expect(snapRotationAngle(358, false)).toEqual({ angle: 0, snapped: true, snapKind: 'cardinal' });
      expect(snapRotationAngle(2.5, false)).toEqual({ angle: 0, snapped: true, snapKind: 'cardinal' });
      expect(snapRotationAngle(88.2, false)).toEqual({ angle: 90, snapped: true, snapKind: 'cardinal' });
      expect(snapRotationAngle(182.9, false)).toEqual({ angle: 180, snapped: true, snapKind: 'cardinal' });
      expect(snapRotationAngle(267.5, false)).toEqual({ angle: 270, snapped: true, snapKind: 'cardinal' });

      // Free angles outside +/-3 deg do not snap
      const free = snapRotationAngle(42, false);
      expect(free.angle).toBe(42);
      expect(free.snapped).toBe(false);
      expect(free.snapKind).toBeNull();
    });

    it('computes accurate screen-space resize cursors across layer rotations and inverse handle scale', () => {
      expect(getRotatedResizeCursor('n', 0)).toBe('ns-resize');
      expect(getRotatedResizeCursor('e', 0)).toBe('ew-resize');
      expect(getRotatedResizeCursor('se', 0)).toBe('nwse-resize');
      expect(getRotatedResizeCursor('ne', 0)).toBe('nesw-resize');

      // Rotated 45 degrees clockwise
      expect(getRotatedResizeCursor('n', 45)).toBe('nesw-resize');
      expect(getRotatedResizeCursor('e', 45)).toBe('nwse-resize');
      expect(getRotatedResizeCursor('se', 45)).toBe('ns-resize');
      expect(getRotatedResizeCursor('ne', 45)).toBe('ew-resize');

      // Rotated 90 degrees clockwise
      expect(getRotatedResizeCursor('n', 90)).toBe('ew-resize');
      expect(getRotatedResizeCursor('e', 90)).toBe('ns-resize');
      expect(getRotatedResizeCursor('se', 90)).toBe('nesw-resize');
      expect(getRotatedResizeCursor('ne', 90)).toBe('nwse-resize');

      expect(getHandleInverseScale(0.25)).toBe(4);
      expect(getHandleInverseScale(2)).toBe(0.5);
    });
  });

  describe('useLayerTransformation hook', () => {
    it('aspect-locks image corner resize by default, frees with Shift, updates live HUD, and records Undo on commit', () => {
      const viewportRef = makeViewportRef();
      const onUpdateLayers = vi.fn();
      const onPreviewLayers = vi.fn();

      const { result } = renderHook(() =>
        useLayerTransformation({
          layers: artboard.layers,
          selectedLayerIds: ['img-1'],
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers,
          panOffset: { x: 0, y: 0 },
          viewportRef,
          activeArtboard: artboard,
        })
      );

      // 1) Drag SE corner of 200x100 photo by (+100, +10) WITHOUT Shift -> must keep exact 2:1 aspect (300x150)
      act(() => {
        result.current.handleResizeStart(
          { clientX: 300, clientY: 200, shiftKey: false, altKey: false, stopPropagation: vi.fn() } as any,
          imgLayer,
          'se'
        );
        result.current.updateTransformation({ clientX: 400, clientY: 210, shiftKey: false, altKey: false } as any);
      });

      expect(result.current.transformHud).toMatchObject({
        type: 'resize',
        width: 300,
        height: 150,
        aspectLocked: true,
        handle: 'se',
      });

      // 2) Hold Shift mid-resize -> unlocks free stretch (300x110)
      act(() => {
        result.current.updateTransformation({ clientX: 400, clientY: 210, shiftKey: true, altKey: false } as any);
      });
      expect(result.current.transformHud).toMatchObject({
        type: 'resize',
        width: 300,
        height: 110,
        aspectLocked: false,
      });

      // 3) Commit -> saves Undo snapshot and clears HUD
      act(() => {
        result.current.finalizeTransformation();
      });
      expect(result.current.transformHud).toBeNull();
      expect(onUpdateLayers).toHaveBeenCalledTimes(1);
      expect(onUpdateLayers.mock.calls[0][0]['img-1']).toMatchObject({ width: 300, height: 110 });
      expect(useStore.getState().past).toHaveLength(1);
    });

    it('snaps rotation to 15 degrees with Shift, detents to 90 degrees without Shift, rotates multi-selections cleanly, and supports Escape cancel', () => {
      const viewportRef = makeViewportRef();
      const onUpdateLayers = vi.fn();
      const onPreviewLayers = vi.fn();

      // Test single layer rotation around center (460, 140)
      const { result } = renderHook(() =>
        useLayerTransformation({
          layers: artboard.layers,
          selectedLayerIds: ['rect-1'],
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers,
          panOffset: { x: 0, y: 0 },
          viewportRef,
          activeArtboard: artboard,
        })
      );

      // Start at bottom handle directly below center: (460, 220) -> angle = +90 deg
      act(() => {
        result.current.handleRotateStart(
          { clientX: 460, clientY: 220, shiftKey: false, altKey: false, stopPropagation: vi.fn() } as any,
          rectLayer
        );
      });

      // Move to ~42 deg clockwise from bottom (460 - 80*sin(42°), 140 + 80*cos(42°)) with Shift -> snaps to 45°
      const rad42 = (42 * Math.PI) / 180;
      act(() => {
        result.current.updateTransformation({
          clientX: 460 - 80 * Math.sin(rad42),
          clientY: 140 + 80 * Math.cos(rad42),
          shiftKey: true,
          altKey: false,
        } as any);
      });
      expect(result.current.transformHud).toMatchObject({
        type: 'rotate',
        rotation: 45,
        snapped: true,
      });

      // Move to 88.5 deg clockwise WITHOUT Shift -> magnetic cardinal detent snaps to exact 90°
      const rad885 = (88.5 * Math.PI) / 180;
      act(() => {
        result.current.updateTransformation({
          clientX: 460 - 80 * Math.sin(rad885),
          clientY: 140 + 80 * Math.cos(rad885),
          shiftKey: false,
          altKey: false,
        } as any);
      });
      expect(result.current.transformHud).toMatchObject({
        type: 'rotate',
        rotation: 90,
        snapped: true,
      });

      // Cancel mid-rotate -> zero commit, preview reset, HUD cleared
      act(() => {
        result.current.cancelTransformation();
      });
      expect(result.current.transformHud).toBeNull();
      expect(onPreviewLayers).toHaveBeenLastCalledWith({});
      expect(onUpdateLayers).not.toHaveBeenCalled();

      // Test multi-selection ('group_proxy') rotation!
      const multiHook = renderHook(() =>
        useLayerTransformation({
          layers: artboard.layers,
          selectedLayerIds: ['rect-1', 'rect-2'],
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers,
          panOffset: { x: 0, y: 0 },
          viewportRef,
          activeArtboard: artboard,
        })
      );

      const proxyLayer = makeLayer('group_proxy', 'rectangle', 400, 100, 280, 80, { isGroup: true });
      // Center of group_proxy is (540, 140); start directly below at (540, 220)
      act(() => {
        multiHook.result.current.handleRotateStart(
          { clientX: 540, clientY: 220, shiftKey: true, altKey: false, stopPropagation: vi.fn() } as any,
          proxyLayer
        );
        // Move to exact left of center (460, 140) -> +90 deg clockwise
        multiHook.result.current.updateTransformation({
          clientX: 460,
          clientY: 140,
          shiftKey: true,
          altKey: false,
        } as any);
        multiHook.result.current.finalizeTransformation();
      });

      expect(onUpdateLayers).toHaveBeenCalledTimes(1);
      const committed = onUpdateLayers.mock.calls[0][0];
      expect(committed.group_proxy).toBeUndefined();
      expect(committed['rect-1']?.rotation).toBe(90);
      expect(committed['rect-2']?.rotation).toBe(90);
    });
  });

  describe('SelectionHandles & MultiSelectionHandles components', () => {
    it('counter-scales handles by 1/zoom and rotates resize cursors on SelectionHandles', () => {
      const onResize = vi.fn();
      const onRotate = vi.fn();
      const rotatedLayer = makeLayer('rot-1', 'rectangle', 50, 50, 200, 120, { rotation: 90 });

      const { container } = render(
        <SelectionHandles layer={rotatedLayer} zoom={0.25} onResize={onResize} onRotate={onRotate} />
      );

      const nHandle = container.querySelector('[data-handle="n"]') as HTMLElement;
      const seHandle = container.querySelector('[data-handle="se"]') as HTMLElement;
      expect(nHandle).toBeTruthy();
      expect(seHandle).toBeTruthy();

      // At 90 deg rotation, N edge cursor rotates to ew-resize and SE corner rotates to nesw-resize
      expect(nHandle.style.cursor).toBe('ew-resize');
      expect(seHandle.style.cursor).toBe('nesw-resize');
      // At zoom 0.25, inverse scale is 4
      expect(seHandle.style.transform).toContain('scale(4)');

      fireEvent.pointerDown(seHandle);
      expect(onResize).toHaveBeenCalledWith(expect.anything(), rotatedLayer, 'se');
    });

    it('renders e/w edge handles with pointerDown, inverse zoom scale, artboard offset, and working rotate double-click reset on MultiSelectionHandles', () => {
      const onResize = vi.fn();
      const onRotate = vi.fn();
      const rotatedA = makeLayer('rect-1', 'rectangle', 400, 100, 120, 80, { rotation: 30 });
      const rotatedB = makeLayer('rect-2', 'rectangle', 560, 100, 120, 80, { rotation: 45 });
      useStore.setState({
        artboards: [{ ...artboard, layers: [rotatedA, rotatedB] }],
        activeArtboardId: 'ab-1',
        selectedLayerIds: ['rect-1', 'rect-2'],
      } as any);

      const { container } = render(
        <MultiSelectionHandles
          layers={[rotatedA, rotatedB]}
          zoom={0.5}
          artboardOffset={{ x: 1000, y: 0 }}
          onResize={onResize}
          onRotate={onRotate}
        />
      );

      const eHandle = container.querySelector('[data-handle="e"]') as HTMLElement;
      const wHandle = container.querySelector('[data-handle="w"]') as HTMLElement;
      const rotateHandle = container.querySelector('[data-handle="rotate"]') as HTMLElement;

      expect(eHandle).toBeTruthy();
      expect(wHandle).toBeTruthy();
      expect(eHandle.style.transform).toContain('scale(2)');

      fireEvent.pointerDown(eHandle);
      expect(onResize).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: 'group_proxy' }), 'e');
      // group_proxy keeps artboard-local x (~388 for rotated 30-deg rect), NOT +1000 artboard offset
      expect(onResize.mock.calls[0][1].x).toBeLessThan(400);

      fireEvent.pointerDown(wHandle);
      expect(onResize).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: 'group_proxy' }), 'w');

      // Visual multi-selection box is offset into world space by artboardOffset.x = 1000
      const visualBox = container.querySelector('#multi-selection-box > div') as HTMLElement;
      expect(parseFloat(visualBox.style.left)).toBeGreaterThan(1300);

      // Double-click rotate handle resets rotation of both selected layers atomically
      fireEvent.doubleClick(rotateHandle);
      const layersAfter = useStore.getState().artboards[0].layers;
      expect(layersAfter.find((l) => l.id === 'rect-1')?.rotation).toBe(0);
      expect(layersAfter.find((l) => l.id === 'rect-2')?.rotation).toBe(0);
      expect(useStore.getState().past).toHaveLength(1);
    });
  });
});
