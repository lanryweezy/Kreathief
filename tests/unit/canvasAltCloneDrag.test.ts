import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { Artboard, Layer } from '../../types';
import { cloneLayerSubtrees } from '../../utils/layerClone';
import { useLayerDragging } from '../../hooks/canvas/useLayerDragging';
import { getCanvasCursor } from '../../utils/cursors';
import { useStore } from '../../store/useStore';
import { collaborationService } from '../../services/collaborationService';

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

describe('Improvement #3: Alt + Drag Duplicate & Mid-Drag Cloning', () => {
  const buildSampleLayers = (): Layer[] => [
    makeRect('l1', 50, 50, 100, 80, { name: 'Card' }),
    makeRect('l2', 240, 220, 100, 80, { name: 'Badge' }),
    makeRect('grp-1', 420, 60, 180, 160, { type: 'shape' as any, name: 'Hero Group', isGroup: true } as any),
    makeRect('c1', 430, 70, 60, 40, { name: 'Icon', groupId: 'grp-1' }),
    makeRect('sub-grp', 500, 120, 80, 80, {
      type: 'shape' as any,
      name: 'Nested Group',
      groupId: 'grp-1',
      isGroup: true,
    } as any),
    makeRect('gc1', 510, 130, 50, 50, { name: 'Inner Shape', groupId: 'sub-grp', maskLayerId: 'c1' }),
  ];

  let artboard: Artboard;

  beforeEach(() => {
    vi.clearAllMocks();
    const layers = buildSampleLayers();
    artboard = {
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
      artboards: [artboard],
      activeArtboardId: 'ab-1',
      selectedLayerIds: ['l1'],
      past: [],
      future: [],
      guides: [],
      snapToGrid: false,
      gridSize: 20,
      layerLocks: {},
    } as any);
  });

  describe('cloneLayerSubtrees pure helper', () => {
    it('deep-clones nested groups with remapped child groupId and maskLayerId and exact delta offset', () => {
      const layers = buildSampleLayers();
      // Pass both grp-1 AND its descendant gc1 to verify deduplication prevents double-cloning
      const { clonedLayers, clonedRootIds, idMap } = cloneLayerSubtrees(layers, ['grp-1', 'gc1'], {
        dx: 120,
        dy: 40,
      });

      expect(clonedRootIds).toHaveLength(1);
      expect(clonedLayers).toHaveLength(4);

      const newGroupId = idMap.get('grp-1')!;
      const newC1Id = idMap.get('c1')!;
      const newSubGrpId = idMap.get('sub-grp')!;
      const newGc1Id = idMap.get('gc1')!;

      expect(clonedRootIds[0]).toBe(newGroupId);
      expect(newGroupId).not.toBe('grp-1');
      expect(newC1Id).not.toBe('c1');
      expect(newSubGrpId).not.toBe('sub-grp');
      expect(newGc1Id).not.toBe('gc1');

      const clonedGroup = clonedLayers.find((l) => l.id === newGroupId)!;
      const clonedC1 = clonedLayers.find((l) => l.id === newC1Id)!;
      const clonedSubGrp = clonedLayers.find((l) => l.id === newSubGrpId)!;
      const clonedGc1 = clonedLayers.find((l) => l.id === newGc1Id)!;

      expect(clonedGroup.name).toBe('Hero Group Copy');
      expect(clonedGroup.x).toBe(540);
      expect(clonedGroup.y).toBe(100);
      expect(clonedGroup.groupId).toBeUndefined();

      expect(clonedC1.groupId).toBe(newGroupId);
      expect(clonedC1.x).toBe(550);
      expect(clonedC1.y).toBe(110);

      expect(clonedSubGrp.groupId).toBe(newGroupId);
      expect(clonedSubGrp.x).toBe(620);
      expect(clonedSubGrp.y).toBe(160);

      expect(clonedGc1.groupId).toBe(newSubGrpId);
      expect(clonedGc1.maskLayerId).toBe(newC1Id);
      expect(clonedGc1.x).toBe(630);
      expect(clonedGc1.y).toBe(170);
    });

    it('preserves external parent groupId when cloning an individual child inside a group', () => {
      const layers = buildSampleLayers();
      const { clonedLayers, clonedRootIds } = cloneLayerSubtrees(layers, ['c1'], { dx: 30, dy: 20 });

      expect(clonedLayers).toHaveLength(1);
      expect(clonedRootIds).toEqual([clonedLayers[0].id]);
      expect(clonedLayers[0].groupId).toBe('grp-1');
      expect(clonedLayers[0].x).toBe(460);
      expect(clonedLayers[0].y).toBe(90);
    });
  });

  describe('useLayerDragging Alt + Drag and mid-drag cloning', () => {
    it('clones on Alt + Drag, leaves original untouched, selects clone, and reverts atomically in 1 Undo', () => {
      const onUpdateLayers = vi.fn();
      const onPreviewLayers = vi.fn();
      const onSelectLayer = vi.fn();

      const { result } = renderHook(() =>
        useLayerDragging({
          layers: artboard.layers,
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
          { clientX: 80, clientY: 80, button: 0, shiftKey: false, altKey: true, stopPropagation: vi.fn() } as any,
          artboard.layers[0]
        );
      });
      // Not active until passing the 3px dead-zone
      expect(result.current.isAltCloneActive).toBe(false);

      act(() => {
        result.current.updateDragging({ clientX: 230, clientY: 160, shiftKey: false, altKey: true } as any);
      });
      expect(result.current.isAltCloneActive).toBe(true);

      act(() => {
        result.current.finalizeDragging();
      });

      expect(result.current.isAltCloneActive).toBe(false);
      // Original must NOT be moved via onUpdateLayers
      expect(onUpdateLayers).not.toHaveBeenCalled();

      const stAfter = useStore.getState();
      const boardAfter = stAfter.artboards.find((a) => a.id === 'ab-1')!;
      expect(boardAfter.layers).toHaveLength(7);

      const original = boardAfter.layers.find((l) => l.id === 'l1')!;
      expect(original.x).toBe(50);
      expect(original.y).toBe(50);

      expect(stAfter.selectedLayerIds).toHaveLength(1);
      const cloneId = stAfter.selectedLayerIds[0];
      expect(cloneId).not.toBe('l1');

      const clone = boardAfter.layers.find((l) => l.id === cloneId)!;
      expect(clone.name).toBe('Card Copy');
      expect(clone.x).toBe(200);
      expect(clone.y).toBe(130);

      expect(collaborationService.broadcastLayerChange).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'create', layerId: cloneId })
      );

      // Single atomic Undo removes the clone and restores original selection
      expect(stAfter.past).toHaveLength(1);
      act(() => {
        useStore.getState().undo();
      });
      const stUndone = useStore.getState();
      const boardUndone = stUndone.artboards.find((a) => a.id === 'ab-1')!;
      expect(boardUndone.layers).toHaveLength(6);
      expect(boardUndone.layers.find((l) => l.id === cloneId)).toBeUndefined();
      expect(boardUndone.layers.find((l) => l.id === 'l1')?.x).toBe(50);
      expect(stUndone.selectedLayerIds).toEqual(['l1']);
    });

    it('activates cloning mid-drag on Alt keydown even without further mouse movement', () => {
      const onUpdateLayers = vi.fn();
      const onPreviewLayers = vi.fn();

      const { result } = renderHook(() =>
        useLayerDragging({
          layers: artboard.layers,
          selectedLayerIds: ['l1'],
          activeArtboard: artboard,
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers,
          onSelectLayer: vi.fn(),
          onMultiSelectLayer: vi.fn(),
          triggerHaptic: vi.fn(),
        })
      );

      // Begin normal drag (no Alt) and move +140, +50
      act(() => {
        result.current.startDragging(
          { clientX: 80, clientY: 80, button: 0, shiftKey: false, altKey: false, stopPropagation: vi.fn() } as any,
          artboard.layers[0]
        );
        result.current.updateDragging({ clientX: 220, clientY: 130, shiftKey: false, altKey: false } as any);
      });
      expect(result.current.isAltCloneActive).toBe(false);

      // Press Alt mid-drag WITHOUT moving the mouse again
      const altDown = new KeyboardEvent('keydown', { key: 'Alt', code: 'AltLeft', cancelable: true });
      act(() => {
        window.dispatchEvent(altDown);
      });
      expect(altDown.defaultPrevented).toBe(true);
      expect(result.current.isAltCloneActive).toBe(true);

      // Release pointer while Alt is still held -> commits clone at (190, 100)
      act(() => {
        result.current.finalizeDragging();
      });

      expect(onUpdateLayers).not.toHaveBeenCalled();
      const st = useStore.getState();
      const board = st.artboards.find((a) => a.id === 'ab-1')!;
      expect(board.layers).toHaveLength(7);
      const clone = board.layers.find((l) => l.id === st.selectedLayerIds[0])!;
      expect(clone.x).toBe(190);
      expect(clone.y).toBe(100);
      expect(board.layers.find((l) => l.id === 'l1')?.x).toBe(50);

      // Release Alt cleanly afterward
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt', code: 'AltLeft', cancelable: true }));
      });
    });

    it('reverts cleanly to a normal move with zero leaked clones if Alt is released mid-drag before mouseup', () => {
      const onUpdateLayers = vi.fn();
      const onPreviewLayers = vi.fn();

      const { result } = renderHook(() =>
        useLayerDragging({
          layers: artboard.layers,
          selectedLayerIds: ['l1'],
          activeArtboard: artboard,
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers,
          onSelectLayer: vi.fn(),
          onMultiSelectLayer: vi.fn(),
          triggerHaptic: vi.fn(),
        })
      );

      act(() => {
        result.current.startDragging(
          { clientX: 80, clientY: 80, button: 0, shiftKey: false, altKey: true, stopPropagation: vi.fn() } as any,
          artboard.layers[0]
        );
        result.current.updateDragging({ clientX: 200, clientY: 130, shiftKey: false, altKey: true } as any);
      });
      expect(result.current.isAltCloneActive).toBe(true);

      // User changes mind and releases Alt before mouseup
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt', code: 'AltLeft', cancelable: true }));
      });
      expect(result.current.isAltCloneActive).toBe(false);

      act(() => {
        result.current.finalizeDragging();
      });

      // Must perform normal move, ZERO extra layers created
      expect(onUpdateLayers).toHaveBeenCalledTimes(1);
      const board = useStore.getState().artboards.find((a) => a.id === 'ab-1')!;
      expect(board.layers).toHaveLength(6);
    });

    it('clones full nested groups with remapped child IDs on Alt + Drag and undoes atomically', () => {
      useStore.setState({ selectedLayerIds: ['grp-1'] } as any);
      const groupLayer = artboard.layers.find((l) => l.id === 'grp-1')!;

      const { result } = renderHook(() =>
        useLayerDragging({
          layers: artboard.layers,
          selectedLayerIds: ['grp-1'],
          activeArtboard: artboard,
          zoom: 1,
          onUpdateLayers: vi.fn(),
          onPreviewLayers: vi.fn(),
          onSelectLayer: vi.fn(),
          onMultiSelectLayer: vi.fn(),
          triggerHaptic: vi.fn(),
        })
      );

      act(() => {
        result.current.startDragging(
          { clientX: 450, clientY: 100, button: 0, shiftKey: false, altKey: true, stopPropagation: vi.fn() } as any,
          groupLayer
        );
        result.current.updateDragging({ clientX: 550, clientY: 220, shiftKey: false, altKey: true } as any);
        result.current.finalizeDragging();
      });

      const st = useStore.getState();
      const board = st.artboards.find((a) => a.id === 'ab-1')!;
      // Original 6 + cloned 4 (grp-1, c1, sub-grp, gc1) = 10
      expect(board.layers).toHaveLength(10);
      expect(st.selectedLayerIds).toHaveLength(1);
      const clonedGroupId = st.selectedLayerIds[0];
      expect(clonedGroupId).not.toBe('grp-1');

      const clonedChildren = board.layers.filter((l) => l.groupId === clonedGroupId);
      expect(clonedChildren).toHaveLength(2);
      const clonedSubGroup = clonedChildren.find((l) => (l as any).isGroup)!;
      const clonedGrandChildren = board.layers.filter((l) => l.groupId === clonedSubGroup.id);
      expect(clonedGrandChildren).toHaveLength(1);
      expect(clonedGrandChildren[0].x).toBe(610);
      expect(clonedGrandChildren[0].y).toBe(250);

      // Originals remain untouched at starting coordinates
      expect(board.layers.find((l) => l.id === 'grp-1')?.x).toBe(420);
      expect(board.layers.find((l) => l.id === 'gc1')?.x).toBe(510);

      // Single Undo reverts all 4 cloned nodes atomically
      act(() => {
        useStore.getState().undo();
      });
      expect(useStore.getState().artboards.find((a) => a.id === 'ab-1')!.layers).toHaveLength(6);
      expect(useStore.getState().selectedLayerIds).toEqual(['grp-1']);
    });

    it('creates zero clones and zero Undo entries on Alt+Click (<3px) or Escape/cancel mid Alt-drag', () => {
      const onUpdateLayers = vi.fn();
      const onPreviewLayers = vi.fn();

      const { result } = renderHook(() =>
        useLayerDragging({
          layers: artboard.layers,
          selectedLayerIds: ['l1'],
          activeArtboard: artboard,
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers,
          onSelectLayer: vi.fn(),
          onMultiSelectLayer: vi.fn(),
          triggerHaptic: vi.fn(),
        })
      );

      // 1) Alt + Click (<3px dead-zone)
      act(() => {
        result.current.startDragging(
          { clientX: 80, clientY: 80, button: 0, shiftKey: false, altKey: true, stopPropagation: vi.fn() } as any,
          artboard.layers[0]
        );
        result.current.updateDragging({ clientX: 81, clientY: 81, shiftKey: false, altKey: true } as any);
        result.current.finalizeDragging();
      });
      expect(useStore.getState().artboards[0].layers).toHaveLength(6);
      expect(useStore.getState().past).toHaveLength(0);

      // 2) Cancel mid Alt-drag
      act(() => {
        result.current.startDragging(
          { clientX: 80, clientY: 80, button: 0, shiftKey: false, altKey: true, stopPropagation: vi.fn() } as any,
          artboard.layers[0]
        );
        result.current.updateDragging({ clientX: 220, clientY: 160, shiftKey: false, altKey: true } as any);
      });
      expect(result.current.isAltCloneActive).toBe(true);

      act(() => {
        result.current.cancelDragging();
      });
      expect(result.current.isAltCloneActive).toBe(false);
      expect(onPreviewLayers).toHaveBeenLastCalledWith({});
      expect(useStore.getState().artboards[0].layers).toHaveLength(6);
      expect(useStore.getState().past).toHaveLength(0);
    });

    it('snaps the dragged Alt-clone cleanly to the stationary original top edge', () => {
      const onPreviewLayers = vi.fn();

      const { result } = renderHook(() =>
        useLayerDragging({
          layers: artboard.layers,
          selectedLayerIds: ['l1'],
          activeArtboard: artboard,
          zoom: 1,
          onUpdateLayers: vi.fn(),
          onPreviewLayers,
          onSelectLayer: vi.fn(),
          onMultiSelectLayer: vi.fn(),
          triggerHaptic: vi.fn(),
        })
      );

      // Drag horizontally +140px with a tiny +2px vertical wobble (within snap threshold)
      act(() => {
        result.current.startDragging(
          { clientX: 80, clientY: 80, button: 0, shiftKey: false, altKey: true, stopPropagation: vi.fn() } as any,
          artboard.layers[0]
        );
        result.current.updateDragging({ clientX: 220, clientY: 82, shiftKey: false, altKey: true } as any);
      });

      const lastPreview = onPreviewLayers.mock.calls[onPreviewLayers.mock.calls.length - 1][0];
      expect(lastPreview.l1.y).toBe(50);
      expect(result.current.snapLines.some((line) => line.type === 'horizontal' && line.value === 50)).toBe(true);
    });

    it('returns the copy cursor from getCanvasCursor when Alt-cloning is active', () => {
      expect(
        getCanvasCursor({
          isPanning: false,
          isSpacePressed: false,
          isAltCloning: true,
          isDrawing: false,
        })
      ).toBe('copy');
    });
  });
});
