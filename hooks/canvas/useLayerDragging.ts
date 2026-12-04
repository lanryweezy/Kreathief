import { useState, useRef, useCallback, useEffect } from 'react';
import { Layer, Artboard } from '../../types';
import { SnapLine, SnappingOracle } from '../../utils/snappingOracle';
import { initEngine } from '../../utils/geometry-wasm';
import { SNAP_THRESHOLD } from '../../components/canvas/CanvasConstants';
import { haptics } from '../../utils/haptics';
import { useStore } from '../../store/useStore';
import { isLayerSoftLockedByOther } from '../../store/slices/collaborationSlice';
import { collaborationService } from '../../services/collaborationService';

interface UseLayerDraggingProps {
  layers: Layer[];
  selectedLayerIds: string[];
  activeArtboard: Artboard | undefined;
  zoom: number;
  onUpdateLayers: (updates: Record<string, Partial<Layer>>) => void;
  onPreviewLayers: (updates: Record<string, Partial<Layer>>) => void;
  onSelectLayer: (id: string | null) => void;
  onMultiSelectLayer: (id: string, shift: boolean) => void;
  onInteractionStart?: () => void;
  onContextMenu?: (e: { clientX: number; clientY: number }, layerId: string) => void;
  triggerHaptic: (pattern?: number | number[]) => void;
}

export const DRAG_DEAD_ZONE_PX = 3;

export const useLayerDragging = ({
  layers,
  selectedLayerIds,
  activeArtboard,
  zoom,
  onUpdateLayers,
  onPreviewLayers,
  onSelectLayer,
  onMultiSelectLayer,
  onInteractionStart,
  onContextMenu,
  triggerHaptic,
}: UseLayerDraggingProps) => {
  const [dragState, setDragState] = useState<{
    isDragging: boolean;
    hasMoved: boolean;
    startX: number;
    startY: number;
    clickedTargetId: string;
    wasAlreadySelected: boolean;
    wasShiftClick: boolean;
    wasMultiSelection: boolean;
    isAltClone?: boolean;
    initialPositions: Record<string, { x: number; y: number }>;
  } | null>(null);
  const [snapLines, setSnapLines] = useState<SnapLine[]>([]);
  const altDuplicatedRef = useRef(false);

  const dragStateRef = useRef(dragState);
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const activeArtboardRef = useRef(activeArtboard);
  activeArtboardRef.current = activeArtboard;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const staticLayersRef = useRef<Layer[]>([]);
  const dragUpdateBuffer = useRef<Record<string, Partial<Layer>>>({});
  const bulkDragPreviewRef = useRef<Record<string, Partial<Layer>>>({});
  const dragRafIdRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const wasSnappedToCenterRef = useRef(false);
  const activeLockIdsRef = useRef<string[]>([]);

  useEffect(() => {
    initEngine();
    return () => {
      if (activeLockIdsRef.current.length > 0) {
        const st = useStore.getState();
        for (const id of activeLockIdsRef.current) {
          collaborationService.broadcastLayerUnlock(id);
          st.releaseLayerLock?.(id, st.user?.id);
        }
        activeLockIdsRef.current = [];
      }
    };
  }, []);

  useEffect(() => {
    dragStateRef.current = dragState;
    layersRef.current = layers;
    activeArtboardRef.current = activeArtboard;
    zoomRef.current = zoom;
  }, [dragState, layers, activeArtboard, zoom]);

  const startDragging = useCallback(
    (e: React.MouseEvent | React.TouchEvent, layer: Layer) => {
      if ('touches' in e && e.touches.length === 0) {
        return;
      }
      wasSnappedToCenterRef.current = false;
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const isShift = 'shiftKey' in e ? e.shiftKey : false;
      const isAlt = 'altKey' in e ? e.altKey : false;
      const isMiddleClick = !('touches' in e) && e.button === 1;
      const isRightClick = !('touches' in e) && e.button === 2;
      altDuplicatedRef.current = false;

      // Allow middle-mouse drag to bubble up to viewport pan even when cursor is over a layer
      if (isMiddleClick) {
        return;
      }

      if (!('touches' in e)) {
        e.stopPropagation();
      }

      if (isRightClick) {
        onContextMenu?.({ clientX, clientY }, layer.id);
        return;
      }

      const isLockedRecursive = (l: Layer): boolean => {
        if (l.locked) {
          return true;
        }
        if (l.groupId) {
          const parent = layersRef.current.find((p) => p.id === l.groupId);
          if (parent) {
            return isLockedRecursive(parent);
          }
        }
        return false;
      };

      if (isLockedRecursive(layer) && !isShift) {
        return;
      }

      const storeState = useStore.getState();
      const remoteLock = isLayerSoftLockedByOther(storeState.layerLocks, layer.id, storeState.user?.id);
      if (remoteLock) {
        storeState.addToast?.(`Locked by ${remoteLock.userName} (${remoteLock.action})`, 'warning');
        return;
      }

      // Group-First Selection: If shift is NOT held and the target group isn't already selected,
      // select the top-most group. If the group IS already selected, allow selecting children.
      let targetToSelect = layer;
      const findTopMostGroup = (l: Layer): Layer => {
        if (!l.groupId) {
          return l;
        }
        const parent = layersRef.current.find((p) => p.id === l.groupId);
        if (parent) {
          // If the parent group is NOT selected, we should select it first
          const isParentSelected = selectedLayerIds.includes(parent.id);
          if (!isParentSelected) {
            return findTopMostGroup(parent);
          }
        }
        return l;
      };

      const isCmdOrCtrl = 'metaKey' in e ? e.metaKey || e.ctrlKey : false;

      if (!isShift && !isCmdOrCtrl) {
        targetToSelect = findTopMostGroup(layer);
      }

      if ('touches' in e) {
        longPressTimerRef.current = setTimeout(() => {
          triggerHaptic(20);
          onContextMenu?.({ clientX, clientY }, targetToSelect.id);
          longPressTimerRef.current = null;
        }, 600);
      }

      const isAlreadySelected = selectedLayerIds.includes(targetToSelect.id);
      if (isShift) {
        onMultiSelectLayer(targetToSelect.id, true);
      } else if (!isAlreadySelected) {
        onSelectLayer(targetToSelect.id);
      }

      onInteractionStart?.();

      // Clear long-press timer on any movement (prevents context menu during drag)
      const clearLongPress = () => {
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
      };
      const onMoveForTimer = () => {
        clearLongPress();
        window.removeEventListener('mousemove', onMoveForTimer);
        window.removeEventListener('touchmove', onMoveForTimer);
      };
      window.addEventListener('mousemove', onMoveForTimer, { once: true });
      window.addEventListener('touchmove', onMoveForTimer, { once: true });

      const selectedIds =
        isShift || isAlreadySelected
          ? Array.from(new Set([...selectedLayerIds, targetToSelect.id]))
          : [targetToSelect.id];

      // Recursively find all children for grouped layers
      const findChildrenRecursive = (parentId: string, allLayers: Layer[]): string[] => {
        // ⚡ Bolt: Replaced chained .filter().map() with a single loop to avoid intermediate array allocations
        const children: string[] = [];
        for (let i = 0; i < allLayers.length; i++) {
          if (allLayers[i].groupId === parentId) {
            children.push(allLayers[i].id);
          }
        }
        let allChildren = [...children];
        for (let i = 0; i < children.length; i++) {
          allChildren = [...allChildren, ...findChildrenRecursive(children[i], allLayers)];
        }
        return allChildren;
      };

      let idsToMove = [...selectedIds];
      selectedIds.forEach((id) => {
        idsToMove = [...idsToMove, ...findChildrenRecursive(id, layersRef.current)];
      });
      idsToMove = Array.from(new Set(idsToMove));

      const initialPositions: Record<string, { x: number; y: number }> = {};
      const staticLayers: Layer[] = [];

      layersRef.current.forEach((l) => {
        if (idsToMove.includes(l.id)) {
          initialPositions[l.id] = { x: l.x, y: l.y };
        } else if (l.visible !== false) {
          staticLayers.push(l);
        }
      });

      staticLayersRef.current = staticLayers;

      const nextDragState = {
        isDragging: true,
        hasMoved: false,
        startX: clientX,
        startY: clientY,
        clickedTargetId: targetToSelect.id,
        wasAlreadySelected: isAlreadySelected,
        wasShiftClick: isShift,
        wasMultiSelection: selectedLayerIds.length > 1,
        initialPositions,
      };
      dragStateRef.current = nextDragState;
      setDragState(nextDragState);
    },
    [selectedLayerIds, onMultiSelectLayer, onSelectLayer, onInteractionStart, onContextMenu, triggerHaptic]
  );

  const updateDragging = useCallback(
    (e: MouseEvent) => {
      const currentDragState = dragStateRef.current;
      const currentActiveArtboard = activeArtboardRef.current;
      if (currentDragState?.isDragging && currentActiveArtboard) {
        // Screen-space dead-zone: ignore minor <3px pointer jitter on click so layers
        // never drift or pollute Undo history when users simply click to select.
        if (!currentDragState.hasMoved) {
          const screenDist = Math.hypot(e.clientX - currentDragState.startX, e.clientY - currentDragState.startY);
          if (screenDist < DRAG_DEAD_ZONE_PX) {
            return;
          }
          currentDragState.hasMoved = true;
          const storeState = useStore.getState();
          const lockIds = Object.keys(currentDragState.initialPositions);
          activeLockIdsRef.current = lockIds;
          for (const lockId of lockIds) {
            const localLock = collaborationService.broadcastLayerLock(lockId, 'dragging');
            if (localLock) {
              storeState.acquireLayerLock?.(localLock);
            }
          }
        }

        let dx = (e.clientX - currentDragState.startX) / zoomRef.current;
        let dy = (e.clientY - currentDragState.startY) / zoomRef.current;

        // Alt + Drag: leave an exact clone behind at the starting coordinates once user drags > 3px
        if (currentDragState.isAltClone && !altDuplicatedRef.current && Math.hypot(dx, dy) > 3) {
          altDuplicatedRef.current = true;
          const st = useStore.getState();
          const board = st.artboards.find((a) => a.id === st.activeArtboardId);
          if (board) {
            const clones: Layer[] = [];
            Object.entries(currentDragState.initialPositions).forEach(([origId, origPos]) => {
              const orig = board.layers.find((l) => l.id === origId);
              if (orig && !orig.groupId) {
                clones.push({
                  ...structuredClone(orig),
                  id: `${orig.id.slice(0, 8)}_clone_${Date.now().toString(36)}`,
                  name: `${orig.name || 'Layer'} Copy`,
                  x: origPos.x,
                  y: origPos.y,
                });
              }
            });
            if (clones.length > 0) {
              useStore.setState({
                artboards: st.artboards.map((a) =>
                  a.id === board.id ? { ...a, layers: [...a.layers, ...clones] } : a
                ),
              });
            }
          }
        }

        // Shift + Drag: lock movement to pure horizontal or pure vertical axis
        if (e.shiftKey) {
          if (Math.abs(dx) >= Math.abs(dy)) {
            dy = 0;
          } else {
            dx = 0;
          }
        }

        const movingLayers = layersRef.current.filter((l) => currentDragState.initialPositions[l.id]);
        const currentMovingLayers = movingLayers.map((l) => ({
          ...l,
          x: currentDragState.initialPositions[l.id].x + dx,
          y: currentDragState.initialPositions[l.id].y + dy,
        }));

        const state = useStore.getState();
        const guides = state.guides || [];
        const snapToGrid = state.snapToGrid;
        const gridSize = state.gridSize || 20;

        const snap = SnappingOracle.calculateSnaps(
          currentMovingLayers,
          layersRef.current,
          currentActiveArtboard,
          SNAP_THRESHOLD,
          zoomRef.current,
          guides
        );

        setSnapLines(snap.lines);

        const isSnappedToCenter = snap.lines.some(
          (line) =>
            (line.type === 'vertical' && Math.abs(line.value - currentActiveArtboard.width / 2) < 0.5) ||
            (line.type === 'horizontal' && Math.abs(line.value - currentActiveArtboard.height / 2) < 0.5)
        );
        if (isSnappedToCenter && !wasSnappedToCenterRef.current) {
          haptics.snap();
        }
        wasSnappedToCenterRef.current = isSnappedToCenter;

        let minInitialX = Infinity;
        let minInitialY = Infinity;
        movingLayers.forEach((l) => {
          minInitialX = Math.min(minInitialX, currentDragState.initialPositions[l.id].x);
          minInitialY = Math.min(minInitialY, currentDragState.initialPositions[l.id].y);
        });

        let finalDx = dx + (snap.x !== null ? snap.x - (minInitialX + dx) : 0);
        let finalDy = dy + (snap.y !== null ? snap.y - (minInitialY + dy) : 0);

        // Snap to Grid when not snapped to an edge or guide
        if (snapToGrid && snap.x === null) {
          const rawX = minInitialX + dx;
          const gridX = Math.round(rawX / gridSize) * gridSize;
          if (Math.abs(rawX - gridX) <= SNAP_THRESHOLD / zoomRef.current) {
            finalDx = gridX - minInitialX;
          }
        }
        if (snapToGrid && snap.y === null) {
          const rawY = minInitialY + dy;
          const gridY = Math.round(rawY / gridSize) * gridSize;
          if (Math.abs(rawY - gridY) <= SNAP_THRESHOLD / zoomRef.current) {
            finalDy = gridY - minInitialY;
          }
        }

        const buffer = dragUpdateBuffer.current;
        for (const key in buffer) {
          delete buffer[key];
        }

        Object.entries(currentDragState.initialPositions).forEach(([id, pos]) => {
          buffer[id] = { x: pos.x + finalDx, y: pos.y + finalDy };
        });
        bulkDragPreviewRef.current = { ...buffer };
        onPreviewLayers(bulkDragPreviewRef.current);
      }
    },
    [onPreviewLayers]
  );

  const finalizeDragging = useCallback(() => {
    const currentDragState = dragStateRef.current;
    const finalUpdates = { ...bulkDragPreviewRef.current };
    const movedIds = Object.keys(finalUpdates);

    if (currentDragState && !currentDragState.hasMoved) {
      // Clicking one member of a multi-selection without dragging narrows selection to that layer.
      if (
        currentDragState.wasAlreadySelected &&
        !currentDragState.wasShiftClick &&
        currentDragState.wasMultiSelection
      ) {
        onSelectLayer(currentDragState.clickedTargetId);
      }
    } else if (movedIds.length > 0) {
      onUpdateLayers(finalUpdates);
      bulkDragPreviewRef.current = {};
      for (const [id, data] of Object.entries(finalUpdates)) {
        collaborationService.broadcastLayerChange({ type: 'update', layerId: id, data });
      }
      import('../../store/useStore')
        .then(({ useStore }) => {
          const st: any = useStore.getState();
          if (st.smartGrammarLock && typeof st.rebalanceLayoutAfterMove === 'function') {
            st.rebalanceLayoutAfterMove(movedIds[0]);
          }
        })
        .catch(() => {});
    }
    if (activeLockIdsRef.current.length > 0) {
      const st = useStore.getState();
      for (const lockId of activeLockIdsRef.current) {
        collaborationService.broadcastLayerUnlock(lockId);
        st.releaseLayerLock?.(lockId, st.user?.id);
      }
      activeLockIdsRef.current = [];
    }
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    dragStateRef.current = null;
    setDragState(null);
    setSnapLines([]);
  }, [onUpdateLayers, onSelectLayer]);

  const cancelDragging = useCallback(() => {
    if (!dragStateRef.current?.isDragging) {
      return;
    }
    bulkDragPreviewRef.current = {};
    onPreviewLayers({});
    if (activeLockIdsRef.current.length > 0) {
      const st = useStore.getState();
      for (const lockId of activeLockIdsRef.current) {
        collaborationService.broadcastLayerUnlock(lockId);
        st.releaseLayerLock?.(lockId, st.user?.id);
      }
      activeLockIdsRef.current = [];
    }
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    dragStateRef.current = null;
    setDragState(null);
    setSnapLines([]);
  }, [onPreviewLayers]);

  return {
    dragState,
    snapLines,
    startDragging,
    updateDragging,
    finalizeDragging,
    cancelDragging,
    dragStateRef,
  };
};
