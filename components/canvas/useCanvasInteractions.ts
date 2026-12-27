import { useRef, useCallback, useEffect, useState } from 'react';
import { Layer, Artboard } from '../../types';
import { useCanvasPanning } from '../../hooks/canvas/useCanvasPanning';
import { useCanvasSelection } from '../../hooks/canvas/useCanvasSelection';
import { useLayerDragging } from '../../hooks/canvas/useLayerDragging';
import { useLayerTransformation } from '../../hooks/canvas/useLayerTransformation';
import { useDrawingMode } from '../../hooks/canvas/useDrawingMode';
import { useStore } from '../../store/useStore';
import { computeZoomAroundPoint } from '../../utils/viewportZoom';

interface UseCanvasInteractionsProps {
  zoom: number;
  onZoomChangeValue: (z: number) => void;
  activeArtboard: Artboard | undefined;
  artboards: Artboard[];
  layers: Layer[];
  selectedLayerIds: string[];
  onUpdateLayers: (updates: Record<string, Partial<Layer>>) => void;
  onSelectLayer: (id: string | null) => void;
  onMultiSelectLayer: (id: string, shift: boolean) => void;
  setSelectedLayerIds: (ids: string[]) => void;
  onBeginBatch?: () => void;
  onEndBatch?: () => void;
  onInteractionStart?: () => void;
  onContextMenu?: (e: { clientX: number; clientY: number }, layerId: string) => void;
  isDrawing: boolean;
  viewportRef: React.RefObject<HTMLDivElement>;
  isInteracting?: boolean;
  setIsInteracting?: (val: boolean) => void;
}

export const MIN_CANVAS_ZOOM = 0.08;
export const MAX_CANVAS_ZOOM = 10;

/**
 * Computes proportional exponential wheel/trackpad pinch zoom so fine trackpad gestures
 * feel silky smooth while notched mouse wheels step cleanly (~25% per click).
 */
export function computeWheelZoom(
  currentZoom: number,
  deltaY: number,
  deltaMode: number = 0,
  minZoom: number = MIN_CANVAS_ZOOM,
  maxZoom: number = MAX_CANVAS_ZOOM
): number {
  const modeScale = deltaMode === 1 ? 16 : deltaMode === 2 ? 100 : 1;
  const clampedDelta = Math.max(-120, Math.min(120, deltaY * modeScale));
  if (clampedDelta === 0) {
    return currentZoom;
  }
  const factor = Math.exp(-clampedDelta * 0.0022);
  return Math.max(minZoom, Math.min(maxZoom, currentZoom * factor));
}

function isLockedLayerElement(target: HTMLElement | null, artboards: Artboard[]): boolean {
  const layerEl = target?.closest?.('[data-layer-id]') as HTMLElement | null;
  if (!layerEl) {
    return false;
  }
  const layerId = layerEl.getAttribute('data-layer-id');
  if (!layerId) {
    return false;
  }
  for (const ab of artboards) {
    const abLayers = ab.layers || [];
    let current = abLayers.find((l) => l.id === layerId);
    while (current) {
      if (current.locked) {
        return true;
      }
      if (!current.groupId) {
        break;
      }
      current = abLayers.find((l) => l.id === current?.groupId);
    }
  }
  return false;
}

export const useCanvasInteractions = ({
  zoom,
  onZoomChangeValue,
  activeArtboard,
  artboards,
  layers,
  selectedLayerIds,
  onUpdateLayers,
  onSelectLayer,
  onMultiSelectLayer,
  setSelectedLayerIds,
  onBeginBatch: _onBeginBatch,
  onEndBatch: _onEndBatch,
  onInteractionStart,
  onContextMenu,
  isDrawing,
  viewportRef,
  isInteracting: isInteractingProp,
  setIsInteracting: _setIsInteracting,
}: UseCanvasInteractionsProps) => {
  const layerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const selectedLayerIdsRef = useRef(selectedLayerIds);
  selectedLayerIdsRef.current = selectedLayerIds;
  const layersRef = useRef(layers);
  layersRef.current = layers;

  const triggerHaptic = useCallback((pattern: number | number[] = 10) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch (e) {
        // Haptics might fail on some platforms, ignore
      }
    }
  }, []);

  const [interactionPreviewUpdates, setInteractionPreviewUpdates] = useState<Record<string, Partial<Layer>>>({});

  // 1. Panning Hook
  const {
    panOffset,
    setPanOffset: _setPanOffset,
    isPanning,
    setIsPanning: _setIsPanning,
    isSpacePressed,
    setIsSpacePressed,
    isPanningRef,
    isSpacePressedRef,
    startPanning,
    updatePanning,
    stopPanning,
    panOffsetRef,
  } = useCanvasPanning(viewportRef);

  const { selectionBox, startSelection, updateSelection, finalizeSelection, cancelSelection, selectionBoxRef } =
    useCanvasSelection({
      artboards,
      selectedLayerIds,
      onSelectLayer,
      setSelectedLayerIds,
      zoom,
      panOffset,
      viewportRef,
    });

  // Stabilize commit handler so dragging and transformation hooks do not re-bind on every render
  const handleCommitLayers = useCallback(
    (updates: Record<string, Partial<Layer>>) => {
      setInteractionPreviewUpdates({});
      onUpdateLayers(updates);
    },
    [onUpdateLayers]
  );

  // 3. Dragging Hook
  const {
    dragState: _dragState,
    snapLines,
    isAltCloneActive,
    altCloneMeta,
    startDragging,
    updateDragging,
    finalizeDragging,
    cancelDragging,
    dragStateRef,
  } = useLayerDragging({
    layers,
    selectedLayerIds,
    activeArtboard,
    zoom,
    onUpdateLayers: handleCommitLayers,
    onPreviewLayers: setInteractionPreviewUpdates,
    onSelectLayer,
    onMultiSelectLayer,
    onInteractionStart,
    onContextMenu,
    triggerHaptic,
  });

  // 4. Transformation Hook
  const {
    transformState,
    transformHud,
    handleResizeStart,
    handleRotateStart,
    updateTransformation,
    finalizeTransformation,
    cancelTransformation,
  } = useLayerTransformation({
    layers,
    selectedLayerIds,
    zoom,
    onUpdateLayers: handleCommitLayers,
    onPreviewLayers: setInteractionPreviewUpdates,
    panOffset,
    viewportRef,
    activeArtboard,
  });

  // 5. Drawing Hook
  const { handleDrawingMouseDown, handleDrawingMouseMove, handleDrawingMouseUp, cancelDrawing, isDrawingInternalRef } =
    useDrawingMode({ zoom, isDrawing, panOffset });

  // 6. Smart Mask Mode
  const isSmartMaskMode = useStore((state) => state.isSmartMaskMode);
  const isSmartMaskModeRef = useRef(isSmartMaskMode);
  isSmartMaskModeRef.current = isSmartMaskMode;

  // Use refs for values that change frequently but shouldn't re-register listeners
  const isDrawingRef = useRef(isDrawing);
  isDrawingRef.current = isDrawing;
  const transformStateRef = useRef(transformState);
  transformStateRef.current = transformState;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  // ORCHESTRATION LOGIC
  const handleMouseDownContainer = useCallback(
    (e: React.MouseEvent) => {
      if (isSpacePressedRef.current) {
        e.preventDefault();
        startPanning(e);
      } else if (isDrawing) {
        handleDrawingMouseDown(e);
      } else {
        startSelection(e);
      }
    },
    [isSpacePressedRef, isDrawing, startPanning, startSelection, handleDrawingMouseDown]
  );

  const handleMouseDownLayer = useCallback(
    (e: React.MouseEvent | React.TouchEvent | React.PointerEvent, layer: Layer) => {
      if (isSmartMaskModeRef.current) {
        const store = useStore.getState();
        const mask = store.hoveredMaskBoundary;
        if (mask && layer.type === 'image') {
          store.setIsSmartMaskMode?.(false);
          store.updateLayer(layer.id, { maskPath: mask.path, maskType: 'lasso' });
          store.addToast?.('Smart mask applied!', 'success');
        }
        return;
      }

      if (isSpacePressedRef.current || isDrawing || layer.locked) {
        return;
      }
      startDragging(e, layer);
    },
    [isSpacePressedRef, isDrawing, startDragging]
  );

  const handleMouseMoveInternal = useCallback(
    (e: MouseEvent) => {
      if (isPanningRef.current) {
        updatePanning(e);
        return;
      }

      if (isSmartMaskModeRef.current) {
        if (viewportRef.current) {
          const rect = viewportRef.current.getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;

          const worldX = (mouseX - panOffsetRef.current.x) / zoomRef.current;
          const worldY = (mouseY - panOffsetRef.current.y) / zoomRef.current;

          // Smart mask inference placeholder
          const currentLayers = layersRef.current || [];
          const hoveredImage = [...currentLayers]
            .reverse()
            .find(
              (l) =>
                l.type === 'image' &&
                worldX >= l.x &&
                worldX <= l.x + l.width &&
                worldY >= l.y &&
                worldY <= l.y + l.height
            );

          if (hoveredImage) {
            const path = `M ${hoveredImage.x} ${hoveredImage.y} h ${hoveredImage.width} v ${hoveredImage.height} h ${-hoveredImage.width} Z`;
            useStore.getState().setHoveredMaskBoundary?.({ path });
          } else {
            useStore.getState().setHoveredMaskBoundary?.(null);
          }
        }
        return;
      }

      if (selectionBoxRef.current) {
        updateSelection(e);
        return;
      }

      if (dragStateRef.current?.isDragging) {
        updateDragging(e);
        return;
      }

      if (isDrawingRef.current) {
        handleDrawingMouseMove(e as any);
        return;
      }

      if (transformStateRef.current) {
        updateTransformation(e);
      }
    },
    [
      updatePanning,
      updateSelection,
      updateDragging,
      updateTransformation,
      selectionBoxRef,
      dragStateRef,
      handleDrawingMouseMove,
    ]
  );

  const handleMouseUpInternal = useCallback(() => {
    if (selectionBoxRef.current) {
      finalizeSelection(selectedLayerIdsRef.current);
    }

    if (dragStateRef.current?.isDragging) {
      finalizeDragging();
    }

    if (transformStateRef.current) {
      finalizeTransformation();
    }

    if (isDrawingRef.current) {
      handleDrawingMouseUp();
    }

    stopPanning();
  }, [
    finalizeSelection,
    finalizeDragging,
    finalizeTransformation,
    stopPanning,
    selectionBoxRef,
    dragStateRef,
    handleDrawingMouseUp,
  ]);

  const cancelActiveInteraction = useCallback((): boolean => {
    let cancelled = false;
    if (selectionBoxRef.current) {
      cancelSelection();
      cancelled = true;
    }
    if (dragStateRef.current?.isDragging) {
      cancelDragging();
      cancelled = true;
    }
    if (transformStateRef.current) {
      cancelTransformation();
      cancelled = true;
    }
    if (isDrawingInternalRef.current) {
      cancelDrawing();
      cancelled = true;
    }
    if (isPanningRef.current) {
      stopPanning();
      cancelled = true;
    }
    return cancelled;
  }, [
    cancelSelection,
    cancelDragging,
    cancelTransformation,
    cancelDrawing,
    stopPanning,
    selectionBoxRef,
    dragStateRef,
    isDrawingInternalRef,
  ]);

  // Global Event Listeners — always process the newest pointer event in rAF and flush
  // any pending move right before pointerup so fast flicks/marquees never drop final coordinates.
  useEffect(() => {
    let rafId: number | null = null;
    let latestMoveEvent: PointerEvent | null = null;

    const flushPendingMove = () => {
      if (latestMoveEvent) {
        const ev = latestMoveEvent;
        latestMoveEvent = null;
        handleMouseMoveInternal(ev as any);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      latestMoveEvent = e;
      if (rafId !== null) {
        return;
      }
      rafId = requestAnimationFrame(() => {
        rafId = null;
        flushPendingMove();
      });
    };

    const onPointerUp = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      flushPendingMove();
      handleMouseUpInternal();
    };

    const onWindowBlur = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      latestMoveEvent = null;
      cancelActiveInteraction();
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', onWindowBlur);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      latestMoveEvent = null;
    };
  }, [handleMouseMoveInternal, handleMouseUpInternal, cancelActiveInteraction]);

  // Mobile Pinch/Zoom — the listener is registered once, so it must read live
  // zoom/pan values instead of closure captures (locals here went stale after
  // the first zoom/pan change, making ctrl+wheel zoom jump back to mount state)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) {
      return;
    }

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        e.preventDefault();

        const currentZoom = zoomRef.current || (useStore.getState() as any).zoom || 1;
        const currentPan = panOffsetRef.current;
        const newZoom = computeWheelZoom(currentZoom, e.deltaY, e.deltaMode);

        if (newZoom !== currentZoom && viewportRef.current) {
          const rect = viewportRef.current.getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;
          const nextPan = computeZoomAroundPoint(currentZoom, newZoom, currentPan, mouseX, mouseY);

          // Sync both refs immediately so rapid trackpad/wheel events before the
          // next React render chain smoothly from the freshest zoom and pan values.
          zoomRef.current = newZoom;
          panOffsetRef.current = nextPan;
          onZoomChangeValue(newZoom);
          useStore.getState().setPanOffset(nextPan);
        }
      } else {
        e.preventDefault();
        const modeScale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1;
        const scrollSpeed = 0.8 * modeScale;
        const dx = e.shiftKey ? -e.deltaY * scrollSpeed : -e.deltaX * scrollSpeed;
        const dy = e.shiftKey ? -e.deltaX * scrollSpeed : -e.deltaY * scrollSpeed;
        const nextPan = {
          x: panOffsetRef.current.x + dx,
          y: panOffsetRef.current.y + dy,
        };
        panOffsetRef.current = nextPan;
        useStore.getState().setPanOffset(nextPan);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [viewportRef, onZoomChangeValue, panOffsetRef]);

  const handleMouseDownCombined = useCallback(
    (e: React.MouseEvent) => {
      // Middle mouse button (button 1) or Spacebar Hand-Pan tool always pans anywhere on the canvas
      if (e.button === 1 || (isSpacePressedRef.current && e.button === 0)) {
        e.preventDefault();
        startPanning(e);
        return;
      }

      // Right-click opens context menu without starting marquee or clearing selection
      if (e.button === 2) {
        return;
      }

      const target = e.target as HTMLElement | null;
      if (!target) {
        return;
      }

      // Never hijack clicks on interactive canvas chrome or overlays
      if (
        target.closest?.(
          'button, input, textarea, select, [data-context-menu], [data-testid="floating-layer-toolbar"], [data-testid="cmyk-soft-proof-banner"]'
        )
      ) {
        return;
      }

      // Recognize empty viewport workspace, stage wrapper, artboard shell, artboard content background,
      // and locked background layers so users can deselect and marquee right over locked backdrops.
      const isCanvasBg = target === viewportRef.current || target.getAttribute?.('data-testid') === 'canvas-stage';
      const isArtboardBg =
        target.classList.contains('design-artboard') || target.hasAttribute?.('data-artboard-content');
      const isLockedBackgroundLayer = isLockedLayerElement(target, artboards);

      if (isArtboardBg) {
        const clickedArtboardId =
          target.getAttribute?.('data-artboard-content') || target.getAttribute?.('data-artboard-id');
        if (clickedArtboardId && clickedArtboardId !== activeArtboard?.id) {
          useStore.getState().setActiveArtboardId?.(clickedArtboardId);
        }
      }

      if (isCanvasBg || isArtboardBg || isLockedBackgroundLayer || isDrawingRef.current || isSpacePressedRef.current) {
        handleMouseDownContainer(e);
      }
    },
    [handleMouseDownContainer, startPanning, viewportRef, isSpacePressedRef, artboards, activeArtboard?.id]
  );

  const isInteracting = Boolean(
    isInteractingProp ||
    (_dragState?.isDragging && _dragState?.hasMoved) ||
    transformState ||
    isPanning ||
    selectionBox ||
    Object.keys(interactionPreviewUpdates).length > 0
  );

  return {
    panOffset,
    isPanning,
    isSpacePressed,
    setIsSpacePressed,
    isInteracting,
    isAltCloneActive,
    altCloneMeta,
    handleMouseDownCombined,
    handleMouseDownLayer,
    handleResizeStart,
    handleRotateStart,
    transformHud,
    handleDrawingMouseDown,
    handleDrawingMouseMove,
    handleDrawingMouseUp,
    interactionPreviewUpdates,
    layerRefs,
    snapLines,
    selectionBox,
    cancelActiveInteraction,
  };
};
