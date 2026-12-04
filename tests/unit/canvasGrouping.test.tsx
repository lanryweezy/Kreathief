import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, renderHook, act } from '@testing-library/react';
import type { Artboard, Layer } from '../../types';
import {
  resolveClickTargetLayer,
  resolveDoubleClickTarget,
  getCommonParentGroup,
  recalculateAncestorGroupBounds,
} from '../../utils/groupSelection';
import { CanvasLayerRenderer } from '../../components/CanvasLayerRenderer';
import { useLayerDragging } from '../../hooks/canvas/useLayerDragging';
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

function makeRect(id: string, x: number, y: number, width: number, height: number, extra: any = {}): Layer {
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

describe('Improvement #5: Real Grouping (Visible Children, Clean Drag Preview, Double-Click Drill-In & Cmd/Ctrl Deep Select)', () => {
  const buildNestedLayers = (): Layer[] => [
    makeRect('grp-1', 100, 100, 300, 200, { type: 'group', name: 'Card Group', isGroup: true }),
    makeRect('c1', 120, 120, 80, 60, { name: 'Icon', groupId: 'grp-1', color: '#ef4444' }),
    makeRect('c2', 220, 120, 80, 60, { name: 'Title Box', groupId: 'grp-1', color: '#3b82f6' }),
    makeRect('sub-grp', 220, 200, 160, 80, {
      type: 'group',
      name: 'Inner Group',
      groupId: 'grp-1',
      isGroup: true,
    }),
    makeRect('gc1', 230, 210, 60, 40, { name: 'Deep Pill', groupId: 'sub-grp', color: '#10b981' }),
    makeRect('gc2', 310, 210, 60, 40, { name: 'Deep Tag', groupId: 'sub-grp', color: '#f59e0b' }),
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    const artboard: Artboard = {
      id: 'ab-1',
      name: 'Page 1',
      x: 0,
      y: 0,
      width: 1000,
      height: 800,
      backgroundColor: '#ffffff',
      layers: [
        makeRect('r1', 50, 60, 100, 80, { name: 'Box 1' }),
        makeRect('r2', 200, 100, 120, 100, { name: 'Box 2' }),
        makeRect('r3', 400, 100, 80, 80, { name: 'Box 3' }),
      ],
    };
    useStore.setState({
      artboards: [artboard],
      activeArtboardId: 'ab-1',
      selectedLayerIds: ['r1', 'r2'],
      past: [],
      future: [],
      guides: [],
      snapToGrid: false,
      gridSize: 20,
      layerLocks: {},
    } as any);
  });

  describe('groupingSlice store actions & ancestor bounds sync', () => {
    it('creates groups with type: "group" and isGroup: true, increments group numbers, syncs bounds on child move, and selects children on ungroup', () => {
      act(() => {
        useStore.getState().groupSelected();
      });

      const st1 = useStore.getState();
      const layers1 = st1.artboards[0].layers;
      const group1 = layers1.find((l) => l.id === st1.selectedLayerIds[0])!;
      expect(group1).toBeDefined();
      expect(group1.type).toBe('group');
      expect(group1.isGroup).toBe(true);
      expect(group1.name).toBe('Group 1');
      expect(group1.x).toBe(50);
      expect(group1.y).toBe(60);
      expect(group1.width).toBe(270); // 320 - 50
      expect(group1.height).toBe(140); // 200 - 60

      const r1 = layers1.find((l) => l.id === 'r1')!;
      const r2 = layers1.find((l) => l.id === 'r2')!;
      expect(r1.groupId).toBe(group1.id);
      expect(r2.groupId).toBe(group1.id);

      // Moving drilled-in child r2 right to x = 400 automatically expands group1 bounds
      act(() => {
        useStore.getState().updateLayers({ r2: { x: 400, y: 100 } });
      });
      const updatedGroup = useStore.getState().artboards[0].layers.find((l) => l.id === group1.id)!;
      expect(updatedGroup.x).toBe(50);
      expect(updatedGroup.width).toBe(470); // (400 + 120) - 50

      // Ungroup restores children to top-level and leaves them selected
      act(() => {
        useStore.getState().ungroupSelected();
      });
      const stAfterUngroup = useStore.getState();
      expect(stAfterUngroup.artboards[0].layers.find((l) => l.id === group1.id)).toBeUndefined();
      expect(stAfterUngroup.artboards[0].layers.find((l) => l.id === 'r1')?.groupId).toBeUndefined();
      expect(stAfterUngroup.selectedLayerIds).toEqual(['r1', 'r2']);
    });
  });

  describe('CanvasLayerRenderer group rendering, handles gating, memo updates & clean drag preview', () => {
    const noop = () => {};
    const textEditRef = { current: null } as React.RefObject<HTMLDivElement>;

    it('renders visible children for both type: "group" and legacy isGroup groups, gates handles on isSelected, updates child re-renders, and avoids child double-offset during drag preview', () => {
      const layers = buildNestedLayers();
      const { container, rerender } = render(
        <CanvasLayerRenderer
          layers={layers}
          effectiveLayers={layers}
          selectedLayerId={null}
          selectedLayerIds={[]}
          hoveredLayerId={null}
          setHoveredLayerId={noop}
          setLayerRef={noop}
          handleMouseDownLayer={noop}
          handleResizeStart={noop}
          handleRotateStart={noop}
          handleContextMenu={noop}
          handleTextDoubleClick={noop}
          handleDropShape={noop}
          editingTextId={null}
          textEditRef={textEditRef}
          finishEditingText={noop}
          editingPathId={null}
          onUpdatePath={noop}
          zoom={1}
          viewportBounds={null}
          interactionPreviewUpdates={{}}
        />
      );

      // 1) Group AND all nested children are rendered visibly in the DOM
      const groupEl = container.querySelector('[data-layer-id="grp-1"][data-type="group"]') as HTMLElement;
      expect(groupEl).toBeTruthy();
      expect(container.querySelector('[data-layer-id="c1"]')).toBeTruthy();
      expect(container.querySelector('[data-layer-id="c2"]')).toBeTruthy();
      expect(container.querySelector('[data-layer-id="sub-grp"][data-type="group"]')).toBeTruthy();
      expect(container.querySelector('[data-layer-id="gc1"]')).toBeTruthy();

      // 2) Unselected group must render ZERO selection handles
      expect(container.querySelector('.selection-box')).toBeNull();

      // 3) Selecting the group shows its SelectionHandles
      rerender(
        <CanvasLayerRenderer
          layers={layers}
          effectiveLayers={layers}
          selectedLayerId="grp-1"
          selectedLayerIds={['grp-1']}
          hoveredLayerId={null}
          setHoveredLayerId={noop}
          setLayerRef={noop}
          handleMouseDownLayer={noop}
          handleResizeStart={noop}
          handleRotateStart={noop}
          handleContextMenu={noop}
          handleTextDoubleClick={noop}
          handleDropShape={noop}
          editingTextId={null}
          textEditRef={textEditRef}
          finishEditingText={noop}
          editingPathId={null}
          onUpdatePath={noop}
          zoom={1}
          viewportBounds={null}
          interactionPreviewUpdates={{}}
        />
      );
      expect(container.querySelector('[data-layer-id="grp-1"] .selection-box')).toBeTruthy();
      expect(container.querySelector('[data-handle="se"]')).toBeTruthy();

      // 4) Drag preview with BOTH group + child artboard coords shifts group by (+60, +40)
      //    while keeping child c1's parent-relative left/top locked at (20px, 20px) — ZERO double-offset!
      const c1Before = container.querySelector('[data-layer-id="c1"]') as HTMLElement;
      expect(c1Before.style.left).toBe('20px');
      expect(c1Before.style.top).toBe('20px');

      rerender(
        <CanvasLayerRenderer
          layers={layers}
          effectiveLayers={layers}
          selectedLayerId="grp-1"
          selectedLayerIds={['grp-1']}
          hoveredLayerId={null}
          setHoveredLayerId={noop}
          setLayerRef={noop}
          handleMouseDownLayer={noop}
          handleResizeStart={noop}
          handleRotateStart={noop}
          handleContextMenu={noop}
          handleTextDoubleClick={noop}
          handleDropShape={noop}
          editingTextId={null}
          textEditRef={textEditRef}
          finishEditingText={noop}
          editingPathId={null}
          onUpdatePath={noop}
          zoom={1}
          viewportBounds={null}
          interactionPreviewUpdates={{
            'grp-1': { x: 160, y: 140 },
            c1: { x: 180, y: 160 },
          }}
        />
      );
      const groupDragged = container.querySelector('[data-layer-id="grp-1"]') as HTMLElement;
      const c1Dragged = container.querySelector('[data-layer-id="c1"]') as HTMLElement;
      expect(groupDragged.style.left).toBe('160px');
      expect(groupDragged.style.top).toBe('140px');
      expect(c1Dragged.style.left).toBe('20px');
      expect(c1Dragged.style.top).toBe('20px');

      // 5) Drilled-in child selection shows faint context outline on parent group and re-renders child updates
      const mutatedLayers = layers.map((l) => (l.id === 'c1' ? { ...l, x: 145 } : l));
      rerender(
        <CanvasLayerRenderer
          layers={mutatedLayers}
          effectiveLayers={mutatedLayers}
          selectedLayerId="c1"
          selectedLayerIds={['c1']}
          hoveredLayerId={null}
          setHoveredLayerId={noop}
          setLayerRef={noop}
          handleMouseDownLayer={noop}
          handleResizeStart={noop}
          handleRotateStart={noop}
          handleContextMenu={noop}
          handleTextDoubleClick={noop}
          handleDropShape={noop}
          editingTextId={null}
          textEditRef={textEditRef}
          finishEditingText={noop}
          editingPathId={null}
          onUpdatePath={noop}
          zoom={1}
          viewportBounds={null}
          interactionPreviewUpdates={{}}
        />
      );
      expect(container.querySelector('[data-testid="group-context-outline-grp-1"]')).toBeTruthy();
      expect((container.querySelector('[data-layer-id="c1"]') as HTMLElement).style.left).toBe('45px');
    });

    it('renders children visibly even for legacy saved groups that still have type: "shape" + isGroup: true', () => {
      const legacyLayers: Layer[] = [
        makeRect('legacy-grp', 50, 50, 200, 120, { type: 'shape', isGroup: true }),
        makeRect('legacy-child', 70, 70, 60, 40, { groupId: 'legacy-grp' }),
      ];

      const { container } = render(
        <CanvasLayerRenderer
          layers={legacyLayers}
          effectiveLayers={legacyLayers}
          selectedLayerId={null}
          selectedLayerIds={[]}
          hoveredLayerId={null}
          setHoveredLayerId={noop}
          setLayerRef={noop}
          handleMouseDownLayer={noop}
          handleResizeStart={noop}
          handleRotateStart={noop}
          handleContextMenu={noop}
          handleTextDoubleClick={noop}
          handleDropShape={noop}
          editingTextId={null}
          textEditRef={textEditRef}
          finishEditingText={noop}
          editingPathId={null}
          onUpdatePath={noop}
          zoom={1}
          viewportBounds={null}
        />
      );

      expect(container.querySelector('[data-layer-id="legacy-grp"][data-type="group"]')).toBeTruthy();
      expect(container.querySelector('[data-layer-id="legacy-child"]')).toBeTruthy();
    });
  });

  describe('Figma group click, double-click drill-down, Cmd/Ctrl deep-select & Escape step-out', () => {
    it('follows exact Figma group selection hierarchy on single-click, double-click, Cmd/Ctrl-click, and Escape', () => {
      const layers = buildNestedLayers();
      const c1 = layers.find((l) => l.id === 'c1')!;
      const c2 = layers.find((l) => l.id === 'c2')!;
      const gc1 = layers.find((l) => l.id === 'gc1')!;
      const gc2 = layers.find((l) => l.id === 'gc2')!;

      // 1) Single-click nested child while nothing selected -> selects top-most group (grp-1)
      expect(resolveClickTargetLayer(gc1, layers, []).id).toBe('grp-1');

      // 2) Single-click child while grp-1 IS selected -> stays on grp-1 so dragging moves the whole group
      expect(resolveClickTargetLayer(gc1, layers, ['grp-1']).id).toBe('grp-1');

      // 3) Double-click from grp-1 over gc1 -> drills 1 level down to sub-grp
      expect(resolveDoubleClickTarget(gc1, layers, ['grp-1'])).toMatchObject({
        action: 'drill',
        targetLayer: expect.objectContaining({ id: 'sub-grp' }),
      });

      // 4) Double-click again from sub-grp over gc1 -> drills 1 level deeper to gc1
      expect(resolveDoubleClickTarget(gc1, layers, ['sub-grp'])).toMatchObject({
        action: 'drill',
        targetLayer: expect.objectContaining({ id: 'gc1' }),
      });

      // 5) Double-click again when gc1 IS already selected -> invokes native action (text edit / image crop)
      expect(resolveDoubleClickTarget(gc1, layers, ['gc1'])).toMatchObject({
        action: 'native',
        targetLayer: expect.objectContaining({ id: 'gc1' }),
      });

      // 6) Once drilled into c1 (inside grp-1), single-clicking sibling c2 switches directly to c2
      expect(resolveClickTargetLayer(c2, layers, ['c1']).id).toBe('c2');
      // And once drilled into gc1 (inside sub-grp), single-clicking sibling gc2 switches directly to gc2
      expect(resolveClickTargetLayer(gc2, layers, ['gc1']).id).toBe('gc2');

      // 7) Cmd/Ctrl + Click deep-selects gc1 immediately regardless of current selection
      expect(resolveClickTargetLayer(gc1, layers, [], { deepSelect: true }).id).toBe('gc1');
      expect(resolveClickTargetLayer(gc1, layers, ['grp-1'], { deepSelect: true }).id).toBe('gc1');

      // 8) Progressive Escape walks cleanly back out: gc1 -> sub-grp -> grp-1 -> null
      expect(getCommonParentGroup(['gc1'], layers)?.id).toBe('sub-grp');
      expect(getCommonParentGroup(['gc1', 'gc2'], layers)?.id).toBe('sub-grp');
      expect(getCommonParentGroup(['sub-grp'], layers)?.id).toBe('grp-1');
      expect(getCommonParentGroup(['c1', 'c2'], layers)?.id).toBe('grp-1');
      expect(getCommonParentGroup(['grp-1'], layers)).toBeNull();

      // 9) Recalculating ancestor group bounds propagates bottom-up through nested groups
      const movedDeep = layers.map((l) => (l.id === 'gc2' ? { ...l, x: 450 } : l));
      const recalced = recalculateAncestorGroupBounds(movedDeep, ['gc2']);
      const newSubGrp = recalced.find((l) => l.id === 'sub-grp')!;
      const newRootGrp = recalced.find((l) => l.id === 'grp-1')!;
      expect(newSubGrp.x + newSubGrp.width).toBe(510); // 450 + 60
      expect(newRootGrp.x + newRootGrp.width).toBe(510);
    });

    it('wires Cmd/Ctrl + Click deep-select and group-drag directly inside useLayerDragging', () => {
      const layers = buildNestedLayers();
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
      const gc1 = layers.find((l) => l.id === 'gc1')!;
      const onSelectLayer = vi.fn();
      const onUpdateLayers = vi.fn();

      // 1) Normal click + drag on gc1 while grp-1 is selected moves the ENTIRE group hierarchy, not just gc1
      const { result } = renderHook(() =>
        useLayerDragging({
          layers,
          selectedLayerIds: ['grp-1'],
          activeArtboard: artboard,
          zoom: 1,
          onUpdateLayers,
          onPreviewLayers: vi.fn(),
          onSelectLayer,
          onMultiSelectLayer: vi.fn(),
          triggerHaptic: vi.fn(),
        })
      );

      act(() => {
        result.current.startDragging(
          {
            clientX: 250,
            clientY: 220,
            button: 0,
            shiftKey: false,
            metaKey: false,
            ctrlKey: false,
            stopPropagation: vi.fn(),
          } as any,
          gc1
        );
        result.current.updateDragging({ clientX: 300, clientY: 250, shiftKey: false } as any);
        result.current.finalizeDragging();
      });
      expect(onSelectLayer).not.toHaveBeenCalled();
      expect(onUpdateLayers).toHaveBeenCalledTimes(1);
      expect(Object.keys(onUpdateLayers.mock.calls[0][0]).sort()).toEqual([
        'c1',
        'c2',
        'gc1',
        'gc2',
        'grp-1',
        'sub-grp',
      ]);

      // 2) Cmd/Ctrl + Click on gc1 deep-selects ONLY gc1 immediately
      onSelectLayer.mockClear();
      onUpdateLayers.mockClear();
      act(() => {
        result.current.startDragging(
          {
            clientX: 250,
            clientY: 220,
            button: 0,
            shiftKey: false,
            metaKey: true,
            ctrlKey: false,
            stopPropagation: vi.fn(),
          } as any,
          gc1
        );
        result.current.finalizeDragging();
      });
      expect(onSelectLayer).toHaveBeenCalledWith('gc1');
    });
  });
});
