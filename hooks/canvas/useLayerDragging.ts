import { useState, useRef, useCallback, useEffect } from 'react';
import { Layer, Artboard } from '../../types';
import { SnapLine, SnappingOracle } from '../../utils/snappingOracle';
import { initEngine } from '../../utils/geometry-wasm';
import { SNAP_THRESHOLD } from '../../components/canvas/CanvasConstants';
import { haptics } from '../../utils/haptics';
import { useStore } from '../../store/useStore';
import { isLayerSoftLockedByOther } from '../../store/slices/collaborationSlice';
import { collaborationService } from '../../services/collaborationService';
import {
  cloneLayerSubtrees,
  insertClonedLayers,
  recordDuplicateStep,
  accumulateDuplicateStepMove,
  clearDuplicateStep,
} from '../../utils/layerClone';
import { applyAutoLayout } from '../../store/slices/layer/utils';
import { resolveClickTargetLayer } from '../../utils/groupSelection';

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
    isAltClone: boolean;
    selectedRootIds: string[];
    initialPositions: Record<string, { x: number; y: number }>;
  } | null>(null);
  const [snapLines, setSnapLines] = useState<SnapLine[]>([]);
  const [isAltCloneActive, setIsAltCloneActive] = useState(false);
  const [altCloneMeta, setAltCloneMeta] = useState<{ dx: number; dy: number; count: number } | null>(null);

  const dragStateRef = useRef(dragState);
  const isAltHeldRef = useRef(false);
  const keyboardAltOverrideRef = useRef(false);
  const lastPointerRef = useRef<{ clientX: number; clientY: number; shiftKey: boolean } | null>(null);
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const activeArtboardRef = useRef(activeArtboard);
  activeArtboardRef.current = activeArtboard;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const staticLayersRef = useRef<Layer[]>([]);
  const dragUpdateBuffer = useRef<Record<string, Partial<Layer>>>({});
  const bulkDragPreviewRef = useRef<Record<string, Partial<Layer>>>({});
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const wasSnappedToCenterRef = useRef(false);
  const lastSnapKeyRef = useRef('');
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
      const isAlt = ('altKey' in e ? Boolean(e.altKey) : false) || isAltHeldRef.current;
      const isMiddleClick = !('touches' in e) && e.button === 1;
      const isRightClick = !('touches' in e) && e.button === 2;
      isAltHeldRef.current = isAlt;
      keyboardAltOverrideRef.current = false;
      lastPointerRef.current = null;
      setIsAltCloneActive(false);
      setAltCloneMeta(null);

      // Allow middle-mouse drag to bubble up to viewport pan even when cursor is over a layer
      if (isMiddleClick) {
        return;
      }

      if (!('touches' in e)) {
        e.stopPropagation();
      }

      if (isRightClick) {
        // Desktop right-click opens cleanly via the native onContextMenu handler on the layer element
        // so selection and coordinates align without fighting mousedown.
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

      // Figma-style group selection:
      // - Normal click selects top-most group (or stays at current entered group depth when
      //   clicking a sibling inside an already-entered group) without ripping children out on drag.
      // - Cmd/Ctrl + Click deep-selects the exact nested leaf layer immediately.
      const isCmdOrCtrl = 'metaKey' in e ? e.metaKey || e.ctrlKey : false;
      const targetToSelect = resolveClickTargetLayer(layer, layersRef.current, selectedLayerIds, {
        deepSelect: isCmdOrCtrl,
      });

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
        isAltClone: isAlt,
        selectedRootIds: selectedIds,
        initialPositions,
      };
      SnappingOracle.invalidateCache();
      lastSnapKeyRef.current = '';
      dragStateRef.current = nextDragState;
      setDragState(nextDragState);
    },
    [selectedLayerIds, onMultiSelectLayer, onSelectLayer, onInteractionStart, onContextMenu, triggerHaptic]
  );

  const computeAndApplyPreview = useCallback(
    (clientX: number, clientY: number, shiftKey: boolean, isAltClone: boolean) => {
      const currentDragState = dragStateRef.current;
      const currentActiveArtboard = activeArtboardRef.current;
      if (!currentDragState?.isDragging || !currentDragState.hasMoved || !currentActiveArtboard) {
        return;
      }

      let dx = (clientX - currentDragState.startX) / zoomRef.current;
      let dy = (clientY - currentDragState.startY) / zoomRef.current;

      // Shift + Drag: lock movement to pure horizontal or pure vertical axis
      if (shiftKey) {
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

      // When Alt-cloning, include stationary original anchors in the snap target pool so
      // copies snap cleanly to the original layer's edges and centers (Figma/Illustrator feel).
      let snapCandidates = layersRef.current;
      if (isAltClone) {
        const stationaryAnchors: Layer[] = [];
        for (const rootId of currentDragState.selectedRootIds) {
          const orig = layersRef.current.find((l) => l.id === rootId);
          const origPos = currentDragState.initialPositions[rootId];
          if (orig && origPos && orig.visible !== false && !orig.locked) {
            stationaryAnchors.push({
              ...orig,
              id: `__alt_orig_${orig.id}`,
              x: origPos.x,
              y: origPos.y,
              groupId: undefined,
            });
          }
        }
        if (stationaryAnchors.length > 0) {
          snapCandidates = [...layersRef.current, ...stationaryAnchors];
        }
      }

      const state = useStore.getState();
      const guides = state.guides || [];
      const snapToGrid = state.snapToGrid;
      const gridSize = state.gridSize || 20;

      const snap = SnappingOracle.calculateSnaps(
        currentMovingLayers,
        snapCandidates,
        currentActiveArtboard,
        SNAP_THRESHOLD,
        zoomRef.current,
        guides
      );

      const snapKey =
        snap.lines.length === 0
          ? ''
          : snap.lines
              .map((l) => `${l.type[0]}:${Math.round(l.value)}:${Math.round(l.origin)}:${Math.round(l.extent)}`)
              .join('|');
      if (snapKey !== lastSnapKeyRef.current) {
        lastSnapKeyRef.current = snapKey;
        setSnapLines(snap.lines);
      }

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
      if (isAltClone) {
        setAltCloneMeta({
          dx: Math.round(finalDx),
          dy: Math.round(finalDy),
          count: currentDragState.selectedRootIds.length,
        });
      } else {
        setAltCloneMeta(null);
      }
    },
    [onPreviewLayers]
  );

  // Live mid-drag Alt (and Shift) key tracking so users can press or release Alt at any
  // moment during a drag — even without moving the mouse another pixel.
  useEffect(() => {
    const isAltKey = (e: KeyboardEvent) => e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight';
    const isShiftKey = (e: KeyboardEvent) => e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight';

    const onKeyDown = (e: KeyboardEvent) => {
      if (isAltKey(e)) {
        isAltHeldRef.current = true;
        const currentDragState = dragStateRef.current;
        if (currentDragState?.isDragging) {
          // Prevent Windows/Linux browser menu-bar focus hijack when holding Alt mid-drag
          e.preventDefault();
          keyboardAltOverrideRef.current = true;
          if (!currentDragState.isAltClone) {
            currentDragState.isAltClone = true;
            if (currentDragState.hasMoved) {
              setIsAltCloneActive(true);
              const lp = lastPointerRef.current;
              if (lp) {
                computeAndApplyPreview(lp.clientX, lp.clientY, lp.shiftKey, true);
              }
            }
          }
        }
      } else if (isShiftKey(e)) {
        const currentDragState = dragStateRef.current;
        const lp = lastPointerRef.current;
        if (currentDragState?.isDragging && currentDragState.hasMoved && lp && !lp.shiftKey) {
          lp.shiftKey = true;
          computeAndApplyPreview(lp.clientX, lp.clientY, true, currentDragState.isAltClone);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (isAltKey(e)) {
        isAltHeldRef.current = false;
        const currentDragState = dragStateRef.current;
        if (currentDragState?.isDragging) {
          e.preventDefault();
          keyboardAltOverrideRef.current = true;
          if (currentDragState.isAltClone) {
            currentDragState.isAltClone = false;
            setIsAltCloneActive(false);
            setAltCloneMeta(null);
            const lp = lastPointerRef.current;
            if (currentDragState.hasMoved && lp) {
              computeAndApplyPreview(lp.clientX, lp.clientY, lp.shiftKey, false);
            }
          }
        }
      } else if (isShiftKey(e)) {
        const currentDragState = dragStateRef.current;
        const lp = lastPointerRef.current;
        if (currentDragState?.isDragging && currentDragState.hasMoved && lp && lp.shiftKey) {
          lp.shiftKey = false;
          computeAndApplyPreview(lp.clientX, lp.clientY, false, currentDragState.isAltClone);
        }
      }
    };

    const onBlur = () => {
      isAltHeldRef.current = false;
      keyboardAltOverrideRef.current = false;
      if (dragStateRef.current) {
        dragStateRef.current.isAltClone = false;
      }
      setIsAltCloneActive(false);
      setAltCloneMeta(null);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [computeAndApplyPreview]);

  const updateDragging = useCallback(
    (e: MouseEvent) => {
      const currentDragState = dragStateRef.current;
      const currentActiveArtboard = activeArtboardRef.current;
      if (currentDragState?.isDragging && currentActiveArtboard) {
        // Sync Alt modifier from pointer events when not explicitly driven by mid-drag keydown/keyup
        if (typeof e.altKey === 'boolean') {
          if (e.altKey) {
            currentDragState.isAltClone = true;
            isAltHeldRef.current = true;
          } else if (!keyboardAltOverrideRef.current) {
            currentDragState.isAltClone = false;
            isAltHeldRef.current = false;
          }
        }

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
          const acquiredIds: string[] = [];
          for (const lockId of lockIds) {
            const localLock = collaborationService.broadcastLayerLock(lockId, 'dragging');
            if (localLock) {
              storeState.acquireLayerLock?.(localLock);
              acquiredIds.push(lockId);
            }
          }
          activeLockIdsRef.current = acquiredIds;
        }

        setIsAltCloneActive(currentDragState.isAltClone);
        lastPointerRef.current = {
          clientX: e.clientX,
          clientY: e.clientY,
          shiftKey: Boolean(e.shiftKey),
        };
        computeAndApplyPreview(e.clientX, e.clientY, Boolean(e.shiftKey), currentDragState.isAltClone);
      }
    },
    [computeAndApplyPreview]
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
    } else if (currentDragState?.isAltClone && movedIds.length > 0) {
      // Atomic Alt + Drag Duplicate: clone full subtrees (including nested groups with remapped
      // child IDs) at the final snapped offset, support cross-artboard drop onto another artboard,
      // preserve exact z-order, leave originals untouched, record step-and-repeat vector for
      // subsequent Ctrl/Cmd+D power-duplication, and wrap everything in a single Undo snapshot.
      const refId = movedIds[0];
      const origPos = currentDragState.initialPositions[refId];
      const finalPos = finalUpdates[refId];
      const finalDx = (finalPos.x ?? origPos.x) - origPos.x;
      const finalDy = (finalPos.y ?? origPos.y) - origPos.y;

      const st = useStore.getState();
      const sourceBoard = st.artboards.find((a) => a.id === st.activeArtboardId);
      if (sourceBoard) {
        // Detect cross-artboard Alt+Drag by testing the moved selection's world-space center
        let minMovedX = Infinity;
        let minMovedY = Infinity;
        let maxMovedX = -Infinity;
        let maxMovedY = -Infinity;
        for (const rootId of currentDragState.selectedRootIds) {
          const origLayer = sourceBoard.layers.find((l) => l.id === rootId);
          if (!origLayer) {
            continue;
          }
          const lx = (origLayer.x ?? 0) + finalDx;
          const ly = (origLayer.y ?? 0) + finalDy;
          minMovedX = Math.min(minMovedX, lx);
          minMovedY = Math.min(minMovedY, ly);
          maxMovedX = Math.max(maxMovedX, lx + (origLayer.width || 0));
          maxMovedY = Math.max(maxMovedY, ly + (origLayer.height || 0));
        }

        let targetBoard = sourceBoard;
        if (Number.isFinite(minMovedX) && st.artboards.length > 1) {
          const worldCenterX = sourceBoard.x + (minMovedX + maxMovedX) / 2;
          const worldCenterY = sourceBoard.y + (minMovedY + maxMovedY) / 2;
          const hitBoard = st.artboards.find(
            (ab) =>
              worldCenterX >= ab.x &&
              worldCenterX <= ab.x + ab.width &&
              worldCenterY >= ab.y &&
              worldCenterY <= ab.y + ab.height
          );
          if (hitBoard) {
            targetBoard = hitBoard;
          }
        }

        const isCrossArtboard = targetBoard.id !== sourceBoard.id;
        const cloneDelta = isCrossArtboard
          ? {
              dx: finalDx + (sourceBoard.x - targetBoard.x),
              dy: finalDy + (sourceBoard.y - targetBoard.y),
            }
          : { dx: finalDx, dy: finalDy };

        const { clonedLayers, clonedRootIds, sourceSubtreeIds } = cloneLayerSubtrees(
          sourceBoard.layers,
          currentDragState.selectedRootIds,
          cloneDelta,
          isCrossArtboard
            ? {
                targetExistingNames: targetBoard.layers.map((l) => l.name || '').filter(Boolean),
                detachExternalGroup: true,
              }
            : undefined
        );

        if (clonedLayers.length > 0) {
          st.saveToHistory?.();
          useStore.setState((state) => ({
            artboards: state.artboards.map((a) => {
              if (a.id !== targetBoard.id) {
                return a;
              }
              const nextLayers = isCrossArtboard
                ? [...a.layers, ...clonedLayers]
                : insertClonedLayers(a.layers, clonedLayers, sourceSubtreeIds);
              return { ...a, layers: applyAutoLayout(nextLayers) };
            }),
            activeArtboardId: targetBoard.id,
            selectedLayerIds: clonedRootIds,
          }));
          if (isCrossArtboard) {
            clearDuplicateStep();
          } else {
            recordDuplicateStep(sourceBoard.id, clonedRootIds, finalDx, finalDy);
          }
          // Clone creation is broadcast by the store-level collaboration middleware
          haptics.medium();
        }
      }
      bulkDragPreviewRef.current = {};
      onPreviewLayers({});
    } else if (movedIds.length > 0) {
      const refId = movedIds[0];
      const origPos = currentDragState?.initialPositions[refId];
      const finalPos = finalUpdates[refId];
      const st = useStore.getState();
      st.saveToHistory?.();
      onUpdateLayers(finalUpdates);
      if (origPos && finalPos) {
        const movedDx = (finalPos.x ?? origPos.x) - origPos.x;
        const movedDy = (finalPos.y ?? origPos.y) - origPos.y;
        accumulateDuplicateStepMove(st.activeArtboardId, movedIds, movedDx, movedDy);
      } else {
        clearDuplicateStep();
      }
      bulkDragPreviewRef.current = {};
      // Final positions are broadcast by the store-level collaboration middleware
      const curState: any = useStore.getState();
      if (curState.smartGrammarLock && typeof curState.rebalanceLayoutAfterMove === 'function') {
        curState.rebalanceLayoutAfterMove(movedIds[0]);
      }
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
    lastPointerRef.current = null;
    keyboardAltOverrideRef.current = false;
    setIsAltCloneActive(false);
    setAltCloneMeta(null);
    dragStateRef.current = null;
    setDragState(null);
    setSnapLines([]);
  }, [onUpdateLayers, onPreviewLayers, onSelectLayer]);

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
    lastPointerRef.current = null;
    keyboardAltOverrideRef.current = false;
    setIsAltCloneActive(false);
    setAltCloneMeta(null);
    dragStateRef.current = null;
    setDragState(null);
    setSnapLines([]);
  }, [onPreviewLayers]);

  return {
    dragState,
    snapLines,
    isAltCloneActive,
    altCloneMeta,
    startDragging,
    updateDragging,
    finalizeDragging,
    cancelDragging,
    dragStateRef,
  };
};
