import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { Artboard, TextLayer, ShapeLayer, ImageLayer, Layer, AnimationSettings } from '../types';
import { ANIMATION_STYLES } from './canvas/CanvasConstants';
import { ErrorBoundary } from './ErrorBoundary';
import { applySmartQuotes } from '../utils/textRendering';
import { fontManager } from '../services/fontManager';

// Specialized Sub-components & Hooks
import { useCanvasInteractions } from './canvas/useCanvasInteractions';
import { CanvasRenderer } from './canvas/CanvasRenderer';
import { CanvasControls } from './canvas/CanvasControls';
import { CanvasGuides } from './canvas/CanvasGuides';
import { ArtboardWorkspaceBar } from './canvas/ArtboardWorkspaceBar';
const CmykSoftProofBanner = React.lazy(() =>
  import('./canvas/CmykSoftProofBanner').then((m) => ({ default: m.CmykSoftProofBanner }))
);
import { computeDistanceGuides, getUnionBoundingBox } from '../utils/distanceGuides';
import { SelectionMarquee } from './canvas/SelectionMarquee';
import { Rulers } from './Rulers';
import { GoldenRatioOverlay } from './GoldenRatioOverlay';
const SpatialPinOverlay = React.lazy(() =>
  import('./canvas/SpatialPinOverlay').then((m) => ({ default: m.SpatialPinOverlay }))
);
import { ReviewCommentPinsOverlay } from './canvas/ReviewCommentPinsOverlay';
import { CursorOverlay } from './collaboration/CursorOverlay';
import { CanvasInteractionHuds } from './canvas/CanvasInteractionHuds';
import {
  findHollowFrameAtPoint,
  getSmartFrameApertureSpec,
  isHollowSmartPhotoFrame,
  slotPhotoIntoHollowFrameLayers,
} from '../utils/smartPhotoFrameSlots';
import { resolveSpatialContext } from '../services/spatialContextEngine';
import { collaborationService } from '../services/collaborationService';
import { isLayerSoftLockedByOther } from '../store/slices/collaborationSlice';
import { CanvasProvider, CanvasContextValue } from './canvas/CanvasContext';
import { useTouchGestures } from '../hooks/useTouchGestures';
import { useSelectionEngine } from '../hooks/useSelectionEngine';
import { useSceneGraph } from '../hooks/useSceneGraph';
import { PathEditorOverlay } from './VectorEditor/PathEditorOverlay';
import { VectorPath } from '../types';
import { VectorUtils } from '../utils/vectorUtils';
import { generateLayerId } from '../utils/layers/layerUtils';
import { BrushFilters, getBrushConfig } from '../services/brushEngine';
import { useSmartInteraction } from '../hooks/useSmartInteraction';
import { boundingBox, pointInBox } from '../geometry/bounding';
import { getCanvasCursor } from '../utils/cursors';
import { haptics } from '../utils/haptics';
import { computeFitRectViewport, computeStepZoom, computeZoomAroundPoint } from '../utils/viewportZoom';
import { getRotatedResizeCursor } from '../utils/transformGeometry';
import { isGroupLayer, resolveDoubleClickTarget, getCommonParentGroup } from '../utils/groupSelection';
import { stepBrushSize } from '../utils/drawingGeometry';
import { stampFeatheredImageEraserStroke } from '../utils/eraserEngine';
import {
  buildCommittedVectorLayerPayload,
  extractWorldVectorPathFromShape,
  PenStyleOptions,
} from '../utils/penGeometry';

interface CanvasProps {
  zoom: number;
  onZoomChange: (z: number) => void;
  onFileUpload?: (files: File[]) => void;
  onAddLogoToCanvas: (url: string) => void;
  onDoubleClickLayer?: (layer: Layer) => void;
  uploadedImage?: string | null;
  onInteractionStart?: () => void;
  onUpdateTextLayerProp?: (id: string, changes: Partial<TextLayer>) => void;
  onUpdateShapeLayerProp?: (id: string, changes: Partial<ShapeLayer>) => void;
  onUpdateImageLayerProp?: (id: string, changes: Partial<ImageLayer>) => void;
  onOpenAIPanel?: () => void;
  onOpenTemplates?: () => void;
  booleanPreview?: { path: string; operation: string } | null;
  onUpdatePath?: (path: any) => void;
  onSelectLayer?: (id: string | null) => void;
  previewAnimation?: AnimationSettings;
}

// Extracted stable defaults outside the component so useShallow and React.memo
// never receive fresh object/array references on unrelated store updates.
const identityLayer = (l: Layer) => l;
const noop = () => {};
const emptyLassoPoints: { x: number; y: number }[] = [];
const EMPTY_ARTBOARDS: Artboard[] = [];
const EMPTY_LAYERS: Layer[] = [];
const EMPTY_CANVAS_FILTERS: Record<string, any> = {};
const EMPTY_SELECTED_IDS: string[] = [];
const EMPTY_GUIDES: any[] = [];
const DEFAULT_CANVAS_SIZE = { width: 1080, height: 1080 };

const CanvasComponent: React.FC<CanvasProps> = (props) => {
  const { zoom, onZoomChange, onDoubleClickLayer, onInteractionStart, booleanPreview = null } = props;

  // Local state for specialized modes
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; layerId: string } | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  // Store state for bidirectional hover highlighting
  const storeHoveredLayerId = useStore((s) => s.hoveredLayerId);
  const setStoreHoveredLayerId = useStore((s) => s.setHoveredLayerId);
  const hoveredLayerId = storeHoveredLayerId ?? null;
  const setHoveredLayerId = useCallback((id: string | null) => setStoreHoveredLayerId?.(id), [setStoreHoveredLayerId]);

  // Essential store state - split for granular re-renders
  const {
    artboards,
    activeArtboardId,
    canvasBackgroundColor,
    canvasFilters,
    selectedLayerIds,
    showGrid,
    showRulers,
    showGoldenRatio,
    isDrawing,
    setPenMode,
    brushType,
    brushColor,
    brushSize,
    canvasSize,
    gridSize,
    gridColor,
    gridStyle,
    guides,
    addGuide,
    removeGuide,
    updateGuide,
  } = useStore(
    useShallow((state) => ({
      artboards: state.artboards || EMPTY_ARTBOARDS,
      activeArtboardId: state.activeArtboardId,
      canvasBackgroundColor: state.canvasBackgroundColor || '#ffffff',
      canvasFilters: state.canvasFilters || EMPTY_CANVAS_FILTERS,
      selectedLayerIds: state.selectedLayerIds || EMPTY_SELECTED_IDS,
      showGrid: state.showGrid || false,
      showRulers: state.showRulers || false,
      showGoldenRatio: state.showGoldenRatio || false,
      gridSize: state.gridSize || 20,
      gridColor: state.gridColor || '#7c3aed',
      gridStyle: state.gridStyle || 'lines',
      guides: state.guides || EMPTY_GUIDES,
      addGuide: state.addGuide,
      removeGuide: state.removeGuide,
      updateGuide: state.updateGuide,
      isDrawing: state.isPenMode || false,
      setPenMode: state.setPenMode,
      brushType: state.brushType,
      brushColor: state.brushColor || '#000000',
      brushSize: state.brushSize || 2,
      canvasSize: state.canvasSize || DEFAULT_CANVAS_SIZE,
    }))
  );

  const isSpatialPinMode = useStore((state) => state.isSpatialPinMode);
  const spatialPin = useStore((state) => state.spatialPin);
  const cmykSoftProof = useStore((state) => state.cmykSoftProof);
  const setSpatialPinMode = useStore((state) => state.setSpatialPinMode);
  const setSpatialPin = useStore((state) => state.setSpatialPin);
  const clearSpatialPin = useStore((state) => state.clearSpatialPin);
  const isCommentPinMode = useStore((state) => state.isCommentPinMode);
  const setCommentPinMode = useStore((state) => state.setCommentPinMode);
  const setPendingCommentPin = useStore((state) => state.setPendingCommentPin);
  const setShowReviewPanel = useStore((state) => state.setShowReviewPanel);
  const onlineUsers = useStore((state) => state.onlineUsers);
  const activeTextLockIdRef = useRef<string | null>(null);

  // Phase 3: Selection engine — wire select/multiSelect/clearSelection into mouse handlers
  const { select, multiSelect, clearSelection, isSelected, marqueeSelect } = useSelectionEngine();

  // Phase 3: Scene graph — available for tree-aware operations
  const activeArtboardLayers = useMemo(
    () => artboards.find((a) => a.id === activeArtboardId)?.layers || EMPTY_LAYERS,
    [artboards, activeArtboardId]
  );
  const sceneGraph = useSceneGraph(activeArtboardLayers);

  const [activeVectorPath, setActiveVectorPath] = useState<VectorPath | null>(null);
  const [editingVectorLayerId, setEditingVectorLayerId] = useState<string | null>(null);
  const activeVectorPathRef = useRef<VectorPath | null>(null);
  activeVectorPathRef.current = activeVectorPath;
  const editingVectorLayerIdRef = useRef<string | null>(null);
  editingVectorLayerIdRef.current = editingVectorLayerId;
  const [selectedVectorPointIndices, setSelectedVectorPointIndices] = useState<number[]>([]);
  const penStyleRef = useRef<PenStyleOptions | null>(null);
  const handlePenStyleChange = useCallback((style: PenStyleOptions) => {
    penStyleRef.current = style;
  }, []);

  // Re-open live vector anchor & Bezier editing on any finished Pen Tool path or geometric shape
  useEffect(() => {
    const handleOpenVectorNodeEditor = (ev: Event) => {
      const layerId = (ev as CustomEvent<{ layerId?: string }>).detail?.layerId;
      if (!layerId) {
        return;
      }
      const st = useStore.getState();
      const targetBoard = st.artboards.find((a) => a.id === st.activeArtboardId) || st.artboards[0];
      const target = targetBoard?.layers.find((l) => l.id === layerId);
      if (
        !target ||
        target.type === 'text' ||
        target.type === 'image' ||
        target.type === 'adjustment' ||
        target.isGroup
      ) {
        return;
      }
      const shape = target as ShapeLayer;
      const worldPath = extractWorldVectorPathFromShape(shape, {
        x: targetBoard?.x ?? 0,
        y: targetBoard?.y ?? 0,
      });
      penStyleRef.current = {
        hasFill: Boolean(shape.color && shape.color !== 'transparent'),
        fillColor: shape.color && shape.color !== 'transparent' ? shape.color : brushColor || '#3b82f6',
        hasStroke: Boolean(shape.stroke && (shape.stroke.width || 0) > 0),
        strokeColor: shape.stroke?.color || brushColor || '#3b82f6',
        strokeWidth: shape.stroke?.width || 2,
      };
      setEditingVectorLayerId(shape.id);
      setActiveVectorPath(worldPath);
      setSelectedVectorPointIndices([]);
      st.setBrushType?.('vector_pencil' as any);
      st.setPenMode?.(true);
    };
    window.addEventListener('open-vector-node-editor', handleOpenVectorNodeEditor);
    return () => window.removeEventListener('open-vector-node-editor', handleOpenVectorNodeEditor);
  }, [brushColor]);

  useEffect(() => {
    const currentPath = activeVectorPathRef.current;
    const currentEditingId = editingVectorLayerIdRef.current;
    if (isDrawing && brushType === ('vector_pencil' as any)) {
      if (!currentPath) {
        // Always start a new path when activating Bezier Pen directly.
        // Editing an existing path's nodes enters explicitly via `open-vector-node-editor`.
        penStyleRef.current = null;
        setEditingVectorLayerId(null);
        setActiveVectorPath({
          points: [],
          isClosed: false,
        });
      }
    } else if (!isDrawing) {
      if (currentPath && currentPath.points.length > 1) {
        const {
          artboards: currentBoards,
          activeArtboardId: currentAbId,
          addLayer,
          updateLayer,
          saveToHistory,
        } = useStore.getState();
        const targetBoard = currentBoards.find((a) => a.id === currentAbId) || currentBoards[0];
        const payload = buildCommittedVectorLayerPayload(
          currentPath,
          { x: targetBoard?.x ?? 0, y: targetBoard?.y ?? 0 },
          penStyleRef.current ?? undefined,
          brushColor
        );

        if (currentEditingId) {
          saveToHistory?.();
          updateLayer(currentEditingId, {
            type: 'path',
            x: payload.x,
            y: payload.y,
            width: payload.width,
            height: payload.height,
            color: payload.color,
            stroke: payload.stroke,
            viewBox: payload.viewBox,
            vectorPath: payload.vectorPath,
            pathData: VectorUtils.serializePath(payload.vectorPath),
          } as Partial<ShapeLayer>);
        } else {
          const newLayer: ShapeLayer = {
            id: generateLayerId('path'),
            type: 'path',
            name: 'Vector Path',
            x: payload.x,
            y: payload.y,
            width: payload.width,
            height: payload.height,
            rotation: 0,
            opacity: 1,
            locked: false,
            visible: true,
            color: payload.color,
            stroke: payload.stroke,
            cornerRadius: 0,
            viewBox: payload.viewBox,
            vectorPath: payload.vectorPath,
            pathData: VectorUtils.serializePath(payload.vectorPath),
            filters: {
              brightness: 100,
              contrast: 100,
              saturation: 100,
              grayscale: 0,
              sepia: 0,
              blur: 0,
              hueRotate: 0,
              vignette: 0,
              opacity: 1,
            },
            blendMode: 'normal',
            skewX: 0,
            skewY: 0,
            perspective: 0,
            rotateX: 0,
            rotateY: 0,
          };
          addLayer(newLayer);
        }
      }
      setEditingVectorLayerId(null);
      setActiveVectorPath((prev) => (prev === null ? prev : null));
      setSelectedVectorPointIndices((prev) => (prev.length === 0 ? prev : []));
    }
  }, [isDrawing, brushType]);

  const activeArtboard = useMemo(
    () => artboards.find((a) => a.id === activeArtboardId) || artboards[0],
    [artboards, activeArtboardId]
  );

  const layers = useMemo(() => activeArtboard?.layers || EMPTY_LAYERS, [activeArtboard]);
  const allLayersRef = useRef<Layer[]>([]);
  const allLayers = useMemo(() => {
    // ⚡ Bolt Optimization: Replaced artboards.flatMap and .map().join(',')
    // with an imperative loop to prevent O(N) array/string allocations on every render
    const newLayers: Layer[] = [];
    let isDifferent = false;
    let prevIndex = 0;

    for (let i = 0; i < artboards.length; i++) {
      const layers = artboards[i].layers;
      if (!layers) {
        continue;
      }
      for (let j = 0; j < layers.length; j++) {
        const layer = layers[j];
        newLayers.push(layer);

        // Compare exact layer object references (not just IDs) so moves, resizes, rotations,
        // and style updates immediately flow to SmartSnap, SmartSuggestions, and distance guides.
        if (!isDifferent) {
          if (prevIndex >= allLayersRef.current.length || allLayersRef.current[prevIndex] !== layer) {
            isDifferent = true;
          }
        }
        prevIndex++;
      }
    }

    // Check if the old array was longer
    if (!isDifferent && prevIndex !== allLayersRef.current.length) {
      isDifferent = true;
    }

    if (!isDifferent) {
      return allLayersRef.current;
    }
    allLayersRef.current = newLayers;
    return newLayers;
  }, [artboards]);

  const onUpdateLayers = useStore((state) => state.updateLayers);
  const onToggleGrid = useStore((state) => state.setShowGrid);
  const onToggleRulers = useStore((state) => state.setShowRulers);

  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    let resizeRafId: number | null = null;
    const applySize = () => {
      if (viewportRef.current) {
        const nextWidth = viewportRef.current.clientWidth || 0;
        const nextHeight = viewportRef.current.clientHeight || 0;
        setViewportSize((prev) =>
          prev.width === nextWidth && prev.height === nextHeight ? prev : { width: nextWidth, height: nextHeight }
        );
      }
    };
    const scheduleSizeUpdate = () => {
      if (resizeRafId !== null) {
        return;
      }
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = null;
        applySize();
      });
    };
    applySize();

    // Use ResizeObserver on the viewport element (detects sidebar toggle, panel resize, timeline toggle)
    const observer = new ResizeObserver(scheduleSizeUpdate);
    if (viewportRef.current) {
      observer.observe(viewportRef.current);
    }
    // Fallback for window resize
    window.addEventListener('resize', scheduleSizeUpdate);
    return () => {
      if (resizeRafId !== null) {
        cancelAnimationFrame(resizeRafId);
      }
      observer.disconnect();
      window.removeEventListener('resize', scheduleSizeUpdate);
    };
  }, []);

  // Interaction Hook
  const handleUpdateLayers = useCallback(
    (updates: Record<string, Partial<Layer>>) => useStore.getState().updateLayers(updates),
    []
  );
  const handleSelectLayer = useCallback(
    (id: string | null) => {
      if (id) {
        select(id);
      } else {
        clearSelection();
      }
    },
    [select, clearSelection]
  );
  const handleMultiSelectLayer = useCallback(
    (id: string, shift: boolean) => {
      if (shift) {
        multiSelect(id);
      } else {
        select(id);
      }
    },
    [select, multiSelect]
  );
  const handleSetSelectedLayerIds = useCallback((ids: string[]) => useStore.getState().setSelectedLayerIds(ids), []);
  const handleContextMenuCanvas = useCallback(
    (pos: { clientX: number; clientY: number }, id: string) => {
      if (id && id !== '__canvas__') {
        const currentSelected = useStore.getState().selectedLayerIds || [];
        if (!currentSelected.includes(id)) {
          select(id);
        }
      }
      setContextMenu({ x: pos.clientX, y: pos.clientY, layerId: id });
    },
    [select, setContextMenu]
  );

  const {
    panOffset,
    isPanning,
    isSpacePressed,
    isInteracting,
    isAltCloneActive,
    altCloneMeta,
    handleMouseDownCombined,
    handleMouseDownLayer,
    handleDrawingMouseDown,
    handleDrawingMouseMove,
    handleDrawingMouseUp,
    layerRefs,
    snapLines,
    selectionBox,
    handleResizeStart,
    handleRotateStart,
    transformHud,
    interactionPreviewUpdates,
    cancelActiveInteraction,
  } = useCanvasInteractions({
    zoom: zoom || 1,
    onZoomChangeValue: onZoomChange || noop,
    activeArtboard,
    artboards,
    layers,
    selectedLayerIds,
    onUpdateLayers: handleUpdateLayers,
    onSelectLayer: handleSelectLayer,
    onMultiSelectLayer: handleMultiSelectLayer,
    setSelectedLayerIds: handleSetSelectedLayerIds,
    onInteractionStart,
    onContextMenu: handleContextMenuCanvas,
    isDrawing,
    viewportRef,
  });

  // Initial Centering
  useEffect(() => {
    if (activeArtboard && viewportRef.current) {
      const v = viewportRef.current;
      const nx = v.clientWidth / 2 - (activeArtboard.x + activeArtboard.width / 2) * zoom;
      const ny = v.clientHeight / 2 - (activeArtboard.y + activeArtboard.height / 2) * zoom;
      useStore.getState().setPanOffset({ x: nx, y: ny });
    }
  }, []); // Only once on mount

  const initialZoom = useRef(zoom);
  const isPinchingRef = useRef(false);

  // Only update pinch baseline when NOT actively pinching (fixes runaway exponential Android pinch-zoom)
  useEffect(() => {
    if (!isPinchingRef.current) {
      initialZoom.current = zoom;
    }
  }, [zoom]);

  const handlePinchStart = useCallback(() => {
    isPinchingRef.current = true;
    initialZoom.current = zoom;
  }, [zoom]);

  const handlePinchEnd = useCallback(() => {
    isPinchingRef.current = false;
    initialZoom.current = zoom;
  }, [zoom]);

  const handlePinchZoom = useCallback(
    (scale: number, center: { x: number; y: number }, panDelta?: { x: number; y: number }) => {
      const liveState = useStore.getState();
      const liveZoom = typeof liveState.zoom === 'number' && liveState.zoom > 0 ? liveState.zoom : 1;
      const livePan = liveState.panOffset || { x: 0, y: 0 };
      const newZoom = initialZoom.current * scale;
      const clampedZoom = Math.max(0.1, Math.min(10, newZoom));
      const dx = panDelta?.x ?? 0;
      const dy = panDelta?.y ?? 0;

      if (viewportRef.current) {
        const rect = viewportRef.current.getBoundingClientRect();
        const mouseX = center.x - rect.left;
        const mouseY = center.y - rect.top;

        const worldX = (mouseX - livePan.x) / Math.max(0.05, liveZoom);
        const worldY = (mouseY - livePan.y) / Math.max(0.05, liveZoom);

        const newPanX = mouseX - worldX * clampedZoom + dx;
        const newPanY = mouseY - worldY * clampedZoom + dy;

        if (clampedZoom !== liveZoom) {
          onZoomChange(clampedZoom);
        }
        liveState.setPanOffset({ x: newPanX, y: newPanY });
      }
    },
    [onZoomChange]
  );

  const handleRotate = useCallback(
    (angle: number) => {
      if (selectedLayerIds.length === 1) {
        const selectedLayer = layers.find((l) => l.id === selectedLayerIds[0]);
        if (selectedLayer && selectedLayer.type !== 'text') {
          onUpdateLayers({ [selectedLayer.id]: { rotation: angle % 360 } });
        }
      }
    },
    [selectedLayerIds, layers, onUpdateLayers]
  );

  const handleTouchPan = useCallback((deltaX: number, deltaY: number) => {
    useStore.getState().setPanOffset((prev: { x: number; y: number }) => ({
      x: prev.x + deltaX,
      y: prev.y + deltaY,
    }));
  }, []);

  const handleTwoFingerUndo = useCallback(() => {
    const st = useStore.getState();
    if ((st.past || []).length > 0) {
      st.undo?.();
      haptics.light();
      st.addToast?.('Undo (2-finger tap)', 'info');
    }
  }, []);

  const handleThreeFingerRedo = useCallback(() => {
    const st = useStore.getState();
    if ((st.future || []).length > 0) {
      st.redo?.();
      haptics.light();
      st.addToast?.('Redo (3-finger tap)', 'info');
    }
  }, []);

  useTouchGestures(viewportRef, {
    enabled: true, // Support touch on all platforms (tablets, laptops, Android phones)
    onPinchStart: handlePinchStart,
    onPinchEnd: handlePinchEnd,
    onPinchZoom: handlePinchZoom,
    onRotate: handleRotate,
    onPan: handleTouchPan,
    onTwoFingerTap: handleTwoFingerUndo,
    onThreeFingerTap: handleThreeFingerRedo,
    minZoom: 0.1,
    maxZoom: 10,
  });

  const selectedLayers = useMemo(() => {
    // ⚡ Bolt Optimization: Replace O(N*M) double-array traversal (.filter().includes())
    // with an O(N) single-pass loop utilizing an O(1) Set lookup.
    const set = new Set(selectedLayerIds);
    const result = [];
    for (const layer of allLayers) {
      if (set.has(layer.id)) {
        result.push(layer);
        if (result.length === set.size) {
          break;
        }
      }
    }
    return result;
  }, [allLayers, selectedLayerIds]);

  const { suggestions, snapPoints, applySuggestion, dismissSuggestion } = useSmartInteraction(
    allLayers,
    selectedLayerIds
  );

  const [isAltPressed, setIsAltPressed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        setIsAltPressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        setIsAltPressed(false);
      }
    };
    const onBlur = () => setIsAltPressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const distanceGuides = useMemo(() => {
    const isDraggingLayers = Object.keys(interactionPreviewUpdates || {}).length > 0;
    if ((!isDraggingLayers && !isAltPressed) || selectedLayerIds.length === 0 || !activeArtboard) {
      return [];
    }
    const activeIds = new Set(activeArtboardLayers.map((l) => l.id));
    const effectiveSelected = selectedLayers
      .filter((l) => activeIds.has(l.id))
      .map((l) => ({
        ...l,
        ...(interactionPreviewUpdates?.[l.id] || {}),
      }));
    const selectionRect = getUnionBoundingBox(effectiveSelected);
    if (!selectionRect) {
      return [];
    }

    let hoveredTarget: { x: number; y: number; width: number; height: number } | null = null;
    if (isAltPressed && !isDraggingLayers && hoveredLayerId && !selectedLayerIds.includes(hoveredLayerId)) {
      const hoveredLayer = activeArtboardLayers.find((l) => l.id === hoveredLayerId);
      if (hoveredLayer && hoveredLayer.visible !== false) {
        hoveredTarget = {
          x: hoveredLayer.x,
          y: hoveredLayer.y,
          width: hoveredLayer.width || 0,
          height: hoveredLayer.height || 0,
        };
      }
    }

    return computeDistanceGuides(
      selectionRect,
      hoveredTarget,
      { width: activeArtboard.width, height: activeArtboard.height },
      activeArtboardLayers,
      isAltCloneActive ? [] : selectedLayerIds
    );
  }, [
    interactionPreviewUpdates,
    isAltPressed,
    isAltCloneActive,
    selectedLayerIds,
    activeArtboard,
    activeArtboardLayers,
    selectedLayers,
    hoveredLayerId,
  ]);

  const handleFocusArtboard = useCallback(
    (board: Artboard) => {
      const vw = viewportRef.current?.clientWidth || viewportSize.width || window.innerWidth;
      const vh = viewportRef.current?.clientHeight || viewportSize.height || window.innerHeight;
      const z = zoom || 1;
      useStore.getState().setPanOffset({
        x: vw / 2 - (board.x + board.width / 2) * z,
        y: vh / 2 - (board.y + board.height / 2) * z,
      });
    },
    [viewportRef, viewportSize.width, viewportSize.height, zoom]
  );

  // Keep viewport centered on the newly active artboard after programmatic or pill-bar switches
  // (deferred by one rAF so simultaneous layout changes like opening MotionTimelineBar settle first).
  const prevActiveArtboardIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeArtboard?.id) {
      return undefined;
    }
    const prevId = prevActiveArtboardIdRef.current;
    prevActiveArtboardIdRef.current = activeArtboard.id;
    if (prevId !== null && prevId !== activeArtboard.id) {
      const rafId = requestAnimationFrame(() => {
        handleFocusArtboard(activeArtboard);
      });
      return () => cancelAnimationFrame(rafId);
    }
    return undefined;
  }, [activeArtboard, handleFocusArtboard]);

  const [zoomHudLabel, setZoomHudLabel] = useState<string | null>(null);
  const zoomHudTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashZoomHud = useCallback((label: string) => {
    setZoomHudLabel(label);
    if (zoomHudTimerRef.current) {
      clearTimeout(zoomHudTimerRef.current);
    }
    zoomHudTimerRef.current = setTimeout(() => {
      setZoomHudLabel(null);
      zoomHudTimerRef.current = null;
    }, 900);
  }, []);

  useEffect(() => {
    return () => {
      if (zoomHudTimerRef.current) {
        clearTimeout(zoomHudTimerRef.current);
      }
    };
  }, []);

  const handleFitAllArtboards = useCallback(() => {
    const currentBoards = useStore.getState().artboards || [];
    if (currentBoards.length === 0) {
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const ab of currentBoards) {
      minX = Math.min(minX, ab.x);
      minY = Math.min(minY, ab.y);
      maxX = Math.max(maxX, ab.x + ab.width);
      maxY = Math.max(maxY, ab.y + ab.height);
    }
    const vw = viewportRef.current?.clientWidth || viewportSize.width || window.innerWidth;
    const vh = viewportRef.current?.clientHeight || viewportSize.height || window.innerHeight;
    const { zoom: fitZoom, pan } = computeFitRectViewport(
      { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) },
      vw,
      vh,
      96,
      140,
      0.08,
      1
    );
    onZoomChange(fitZoom);
    useStore.getState().setPanOffset(pan);
    flashZoomHud(`Fit All · ${Math.round(fitZoom * 100)}%`);
  }, [viewportRef, viewportSize.width, viewportSize.height, onZoomChange, flashZoomHud]);

  const handleZoomTo100 = useCallback(() => {
    const st = useStore.getState();
    const currentBoards = st.artboards || [];
    const targetBoard = currentBoards.find((b) => b.id === st.activeArtboardId) || currentBoards[0];
    if (!targetBoard) {
      return;
    }
    const vw = viewportRef.current?.clientWidth || viewportSize.width || window.innerWidth;
    const vh = viewportRef.current?.clientHeight || viewportSize.height || window.innerHeight;
    let centerX = targetBoard.x + targetBoard.width / 2;
    let centerY = targetBoard.y + targetBoard.height / 2;

    const selIds = st.selectedLayerIds || [];
    if (selIds.length > 0) {
      const worldSelected: Layer[] = [];
      for (const ab of currentBoards) {
        for (const l of ab.layers || []) {
          if (selIds.includes(l.id)) {
            worldSelected.push({ ...l, x: l.x + ab.x, y: l.y + ab.y });
          }
        }
      }
      const box = getUnionBoundingBox(worldSelected);
      if (box) {
        centerX = box.x + box.width / 2;
        centerY = box.y + box.height / 2;
      }
    }

    onZoomChange(1);
    st.setPanOffset({
      x: vw / 2 - centerX,
      y: vh / 2 - centerY,
    });
    flashZoomHud('100%');
  }, [viewportRef, viewportSize.width, viewportSize.height, onZoomChange, flashZoomHud]);

  const handleZoomToSelection = useCallback(() => {
    const st = useStore.getState();
    const currentBoards = st.artboards || [];
    const selIds = st.selectedLayerIds || [];
    const worldSelected: Layer[] = [];
    if (selIds.length > 0) {
      for (const ab of currentBoards) {
        for (const l of ab.layers || []) {
          if (selIds.includes(l.id)) {
            worldSelected.push({ ...l, x: l.x + ab.x, y: l.y + ab.y });
          }
        }
      }
    }

    const box = getUnionBoundingBox(worldSelected);
    const fallbackBoard = currentBoards.find((b) => b.id === st.activeArtboardId) || currentBoards[0];
    const targetRect =
      box ||
      (fallbackBoard
        ? { x: fallbackBoard.x, y: fallbackBoard.y, width: fallbackBoard.width, height: fallbackBoard.height }
        : null);
    if (!targetRect) {
      return;
    }

    const vw = viewportRef.current?.clientWidth || viewportSize.width || window.innerWidth;
    const vh = viewportRef.current?.clientHeight || viewportSize.height || window.innerHeight;
    const padW = Math.max(80, Math.min(140, vw * 0.15));
    const padH = Math.max(80, Math.min(180, vh * 0.18));
    const { zoom: fitZoom, pan } = computeFitRectViewport(targetRect, vw, vh, padW, padH, 0.1, 4);

    onZoomChange(fitZoom);
    st.setPanOffset(pan);
    flashZoomHud(`${box ? 'Selection' : 'Artboard'} · ${Math.round(fitZoom * 100)}%`);
  }, [viewportRef, viewportSize.width, viewportSize.height, onZoomChange, flashZoomHud]);

  const handleStepZoom = useCallback(
    (direction: 'in' | 'out') => {
      const st = useStore.getState();
      const currentZoom = (st as any).zoom || zoom || 1;
      const nextZoom = computeStepZoom(currentZoom, direction);
      if (nextZoom === currentZoom) {
        return;
      }
      const vw = viewportRef.current?.clientWidth || viewportSize.width || window.innerWidth;
      const vh = viewportRef.current?.clientHeight || viewportSize.height || window.innerHeight;
      const currentPan = (st as any).panOffset || { x: 0, y: 0 };
      const nextPan = computeZoomAroundPoint(currentZoom, nextZoom, currentPan, vw / 2, vh / 2);
      onZoomChange(nextZoom);
      st.setPanOffset(nextPan);
      flashZoomHud(`${Math.round(nextZoom * 100)}%`);
    },
    [viewportRef, viewportSize.width, viewportSize.height, zoom, onZoomChange, flashZoomHud]
  );

  // Universal Figma-style viewport zoom shortcuts: Shift+0 (100%), Shift+1 (Fit All), Shift+2 (Zoom to Selection),
  // Ctrl/Cmd+0 (100%), and Ctrl/Cmd +/- (viewport-centered step zoom).
  useEffect(() => {
    const handleZoomKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey) {
        return;
      }
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          Boolean(target.closest?.('[contenteditable="true"]')))
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        if (!e.shiftKey && (e.code === 'Digit0' || e.key === '0')) {
          e.preventDefault();
          handleZoomTo100();
          return;
        }
        if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.key === '+' || e.key === '=') {
          e.preventDefault();
          handleStepZoom('in');
          return;
        }
        if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.key === '-' || e.key === '_') {
          e.preventDefault();
          handleStepZoom('out');
          return;
        }
        return;
      }

      if (!e.shiftKey) {
        return;
      }

      if (e.code === 'Digit0' || e.key === ')' || e.key === '0') {
        e.preventDefault();
        handleZoomTo100();
      } else if (e.code === 'Digit1' || e.key === '!' || e.key === '1') {
        e.preventDefault();
        handleFitAllArtboards();
      } else if (e.code === 'Digit2' || e.key === '@' || e.key === '2') {
        e.preventDefault();
        handleZoomToSelection();
      }
    };

    window.addEventListener('keydown', handleZoomKeyDown);
    return () => window.removeEventListener('keydown', handleZoomKeyDown);
  }, [handleZoomTo100, handleFitAllArtboards, handleZoomToSelection, handleStepZoom]);

  // NOTE: pointInBox from geometry/bounding could replace DOM-event-based hit-testing
  // in handleMouseDownLayer for coordinate-based selection (e.g. for canvas-rendered layers).
  // Currently hit-testing relies on DOM events on layer elements.

  const selectedLayerId = selectedLayerIds[selectedLayerIds.length - 1] || null;

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, layerId: string) => {
      e.preventDefault();
      e.stopPropagation();
      if (layerId && layerId !== '__canvas__' && !selectedLayerIds.includes(layerId)) {
        select(layerId);
      }
      setContextMenu({ x: e.clientX, y: e.clientY, layerId });
    },
    [selectedLayerIds, select]
  );

  const handleEmptyCanvasContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, layerId: '__canvas__' });
  }, []);

  // Close context menu on click outside
  useEffect(() => {
    if (!contextMenu) {
      return;
    }
    const handleClickOutside = (e: MouseEvent) => {
      if (e.button === 2) {
        return;
      }
      const target = e.target as HTMLElement;
      if (!target.closest('[data-context-menu]')) {
        setContextMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [contextMenu]);

  const handleTextDoubleClick = useCallback(
    (e: React.MouseEvent, layer: Layer): boolean => {
      // 1) Direct double-click on a Group shell drills into the child layer under the cursor
      if (isGroupLayer(layer) && viewportRef.current) {
        e.stopPropagation();
        const rect = viewportRef.current.getBoundingClientRect();
        const worldX = (e.clientX - rect.left - panOffset.x) / zoom - (activeArtboard?.x || 0);
        const worldY = (e.clientY - rect.top - panOffset.y) / zoom - (activeArtboard?.y || 0);
        const child = [...activeArtboardLayers]
          .reverse()
          .find(
            (c) =>
              c.groupId === layer.id &&
              c.visible !== false &&
              worldX >= c.x &&
              worldX <= c.x + (c.width || 0) &&
              worldY >= c.y &&
              worldY <= c.y + (c.height || 0)
          );
        if (child) {
          select(child.id);
          return true;
        }
        return false;
      }

      // 2) Figma-style progressive drill-down: double-clicking a layer inside a group
      //    steps 1 level deeper into the hierarchy before invoking native text/image edit
      const dblResolution = resolveDoubleClickTarget(layer, activeArtboardLayers, selectedLayerIds);
      if (dblResolution.action === 'drill') {
        e.stopPropagation();
        select(dblResolution.targetLayer.id);
        return true;
      }

      // 3) Native double-click actions once standalone or drilled all the way into target
      if (layer.type === 'text') {
        e.stopPropagation();
        const st = useStore.getState();
        const remoteLock = isLayerSoftLockedByOther(st.layerLocks, layer.id, st.user?.id);
        if (remoteLock) {
          st.addToast?.(`Locked by ${remoteLock.userName} (${remoteLock.action})`, 'warning');
          return true;
        }
        const localLock = collaborationService.broadcastLayerLock(layer.id, 'editing');
        if (localLock) {
          st.acquireLayerLock?.(localLock);
          activeTextLockIdRef.current = layer.id;
        }
        setEditingTextId(layer.id);
        setTimeout(() => textEditRef.current?.focus(), 0);
        return true;
      }

      // Double-clicking an unlocked image layer toggles Pro Crop Mode cleanly
      if (layer.type === 'image' && !layer.locked) {
        e.stopPropagation();
        const st = useStore.getState();
        const remoteLock = isLayerSoftLockedByOther(st.layerLocks, layer.id, st.user?.id);
        if (remoteLock) {
          st.addToast?.(`Locked by ${remoteLock.userName} (${remoteLock.action})`, 'warning');
          return true;
        }
        if (st.isCropMode && st.croppingLayerId === layer.id) {
          st.applyCrop();
        } else {
          st.onCrop(layer.id);
        }
        return true;
      }

      // Double-clicking a Smart Photo Clipping Frame opens quick file picker to fill the frame
      if ((layer as any).isFrame) {
        e.stopPropagation();
        const picker = document.createElement('input');
        picker.type = 'file';
        picker.accept = 'image/*';
        picker.onchange = () => {
          const file = picker.files?.[0];
          if (!file) {
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              useStore.getState().updateLayer(layer.id, { imageUrl: reader.result } as any);
              useStore.getState().addToast?.('Photo clipped into frame!', 'success');
            }
          };
          reader.readAsDataURL(file);
        };
        picker.click();
        return true;
      }

      return false;
    },
    [panOffset.x, panOffset.y, zoom, activeArtboard, activeArtboardLayers, selectedLayerIds, select]
  );

  const finishEditingText = useCallback(() => {
    if (editingTextId && textEditRef.current) {
      let newText = textEditRef.current.innerText || textEditRef.current.textContent || '';
      // Apply smart quotes on text edit finish
      newText = applySmartQuotes(newText);
      const currentLayer = allLayers.find((l: Layer) => l.id === editingTextId);
      if (currentLayer && currentLayer.type === 'text') {
        if (!newText.trim()) {
          // Empty text would leave an invisible, unselectable layer — remove it instead
          useStore.getState().saveToHistory();
          useStore.getState().deleteLayer(editingTextId);
        } else if (currentLayer.text !== newText) {
          useStore.getState().saveToHistory();
          const fontSize = (currentLayer as TextLayer).fontSize || 16;
          const estimatedWidth = Math.max(60, Math.round(newText.length * (fontSize * 0.6)));
          const updates: Partial<TextLayer> = {
            text: newText,
            width: currentLayer.groupId ? estimatedWidth : currentLayer.width || estimatedWidth,
            name: newText.length > 20 ? newText.slice(0, 20) + '…' : newText,
          };
          // Live sync is emitted by the store-level collaboration middleware
          onUpdateLayers?.({ [editingTextId]: updates });
        }
      }
    }
    if (activeTextLockIdRef.current) {
      const st = useStore.getState();
      collaborationService.broadcastLayerUnlock(activeTextLockIdRef.current);
      st.releaseLayerLock?.(activeTextLockIdRef.current, st.user?.id);
      activeTextLockIdRef.current = null;
    }
    setEditingTextId(null);
  }, [editingTextId, allLayers, onUpdateLayers]);

  // Listen for rotation resets
  useEffect(() => {
    const handleReset = (e: any) => {
      const { ids } = e.detail;
      if (!ids || !Array.isArray(ids)) {
        return;
      }
      const updates: Record<string, any> = {};
      ids.forEach((id: string) => {
        updates[id] = { rotation: 0 };
      });
      onUpdateLayers?.(updates);
    };
    window.addEventListener('canvas-reset-rotation', handleReset);
    return () => window.removeEventListener('canvas-reset-rotation', handleReset);
  }, [onUpdateLayers]);

  const viewportBoundsRef = useRef({ x: 0, y: 0, width: 0, height: 0 });
  const viewportBounds = useMemo(() => {
    const newX = -panOffset.x / zoom;
    const newY = -panOffset.y / zoom;
    const newW = viewportSize.width / zoom;
    const newH = viewportSize.height / zoom;
    // Only update if values actually changed (avoids new object reference every frame)
    if (
      viewportBoundsRef.current.x === newX &&
      viewportBoundsRef.current.y === newY &&
      viewportBoundsRef.current.width === newW &&
      viewportBoundsRef.current.height === newH
    ) {
      return viewportBoundsRef.current;
    }
    viewportBoundsRef.current = { x: newX, y: newY, width: newW, height: newH };
    return viewportBoundsRef.current;
  }, [panOffset.x, panOffset.y, zoom, viewportSize.width, viewportSize.height]);

  const textEditRef = useRef<HTMLDivElement>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement>(null);
  const refineCanvasRef = useRef<HTMLCanvasElement>(null);

  const refineBrushMode = useStore((state) => state.refineBrushMode);
  const refineBrushSize = useStore((state) => state.refineBrushSize);
  const refineBrushHardness = useStore((state) => state.refineBrushHardness ?? 80);
  const refineBrushOpacity = useStore((state) => state.refineBrushOpacity ?? 100);
  const selectedSingleLayer = useMemo(
    () => (selectedLayerIds.length === 1 ? allLayers.find((l) => l.id === selectedLayerIds[0]) : undefined),
    [selectedLayerIds, allLayers]
  );
  const isRefining = refineBrushMode !== 'none' && selectedSingleLayer?.type === 'image';
  const showBrushRingMode = (isDrawing && brushType !== 'vector_pencil') || isRefining;
  const [brushCursorPos, setBrushCursorPos] = useState<{ x: number; y: number } | null>(null);

  // Track live pointer coordinates for the zoom-accurate brush-size ring cursor
  useEffect(() => {
    if (!showBrushRingMode) {
      setBrushCursorPos(null);
      return;
    }
    const onPointerMove = (e: PointerEvent) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) {
        return;
      }
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        setBrushCursorPos({ x: e.clientX, y: e.clientY });
      } else {
        setBrushCursorPos(null);
      }
    };
    const onWindowBlur = () => setBrushCursorPos(null);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [showBrushRingMode]);

  // Live [ / ] size shortcuts + X (Erase/Restore flip) + Enter/Escape exit while erasing/drawing
  useEffect(() => {
    if (!showBrushRingMode) {
      return;
    }
    const onBrushBracketKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          Boolean(target.closest?.('[contenteditable="true"]')))
      ) {
        return;
      }
      const st = useStore.getState();

      if (isRefining && (e.key === 'x' || e.key === 'X')) {
        e.preventDefault();
        const nextMode = st.refineBrushMode === 'erase' ? 'restore' : 'erase';
        st.setRefineBrushMode?.(nextMode);
        flashZoomHud(nextMode === 'erase' ? 'Image Eraser · Erase' : 'Image Eraser · Restore');
        return;
      }
      if (isRefining && (e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        st.doneLasso?.();
        return;
      }
      if (!isRefining && isDrawing && e.key === 'Escape') {
        e.preventDefault();
        st.setPenMode?.(false);
        return;
      }

      const isDecrease = e.key === '[' || e.code === 'BracketLeft';
      const isIncrease = e.key === ']' || e.code === 'BracketRight';
      if (!isDecrease && !isIncrease) {
        return;
      }
      e.preventDefault();
      const direction = isIncrease ? 'increase' : 'decrease';
      if (isRefining) {
        const nextSize = stepBrushSize(st.refineBrushSize || 30, direction, 4, 200);
        st.setRefineBrushSize?.(nextSize);
        flashZoomHud(`${st.refineBrushMode === 'restore' ? 'Restore' : 'Erase'} · ${nextSize}px`);
      } else {
        const nextSize = stepBrushSize(st.brushSize || 5, direction, 1, 300);
        st.setBrushSize(nextSize);
        flashZoomHud(`${st.brushType === 'eraser' ? 'Eraser' : 'Brush'} · ${nextSize}px`);
      }
    };
    window.addEventListener('keydown', onBrushBracketKeyDown);
    return () => window.removeEventListener('keydown', onBrushBracketKeyDown);
  }, [showBrushRingMode, isRefining, isDrawing, flashZoomHud]);

  const refineSessionRef = useRef<{
    layerId: string;
    ready: boolean;
    active: boolean;
    workCanvas: HTMLCanvasElement;
    scratchCanvas: HTMLCanvasElement;
    origImg: HTMLImageElement;
    originalSrc: string;
    initialSrc: string;
    lastSyncedSrc: string;
    lastX: number;
    lastY: number;
    lastCommittedPoint: { x: number; y: number } | null;
    lastFlushTs: number;
    dirty: boolean;
  } | null>(null);

  // Preload image eraser session as soon as refine mode activates (0ms dab latency + seamless undo/reset/cancel)
  useEffect(() => {
    if (!isRefining || !selectedSingleLayer || selectedSingleLayer.type !== 'image') {
      refineSessionRef.current = null;
      return;
    }
    const imgLayer = selectedSingleLayer as any;
    const currentSrc = imgLayer.src as string;
    const originalSrc = imgLayer.originalSrc || currentSrc;
    const existing = refineSessionRef.current;

    // Skip reload when this src change came from our own live commit
    if (existing && existing.layerId === imgLayer.id && existing.lastSyncedSrc === currentSrc) {
      return;
    }

    let cancelled = false;
    const preservedInitialSrc = existing && existing.layerId === imgLayer.id ? existing.initialSrc : currentSrc;
    const workCanvas =
      existing && existing.layerId === imgLayer.id ? existing.workCanvas : document.createElement('canvas');
    const scratchCanvas =
      existing && existing.layerId === imgLayer.id ? existing.scratchCanvas : document.createElement('canvas');

    const curImg = new Image();
    curImg.crossOrigin = 'anonymous';
    curImg.onload = () => {
      if (cancelled) {
        return;
      }
      const maxDim = 2048;
      const rawW = curImg.naturalWidth || imgLayer.width || 512;
      const rawH = curImg.naturalHeight || imgLayer.height || 512;
      const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
      workCanvas.width = Math.max(1, Math.round(rawW * scale));
      workCanvas.height = Math.max(1, Math.round(rawH * scale));
      const wctx = workCanvas.getContext('2d');
      if (!wctx) {
        return;
      }
      wctx.clearRect(0, 0, workCanvas.width, workCanvas.height);
      wctx.drawImage(curImg, 0, 0, workCanvas.width, workCanvas.height);

      const finishSetup = (loadedOrig: HTMLImageElement) => {
        if (cancelled) {
          return;
        }
        refineSessionRef.current = {
          layerId: imgLayer.id,
          ready: true,
          active: false,
          workCanvas,
          scratchCanvas,
          origImg: loadedOrig,
          originalSrc,
          initialSrc: preservedInitialSrc,
          lastSyncedSrc: currentSrc,
          lastX: 0,
          lastY: 0,
          lastCommittedPoint: null,
          lastFlushTs: 0,
          dirty: false,
        };
      };

      if (originalSrc === currentSrc) {
        finishSetup(curImg);
      } else {
        const origImg = new Image();
        origImg.crossOrigin = 'anonymous';
        origImg.onload = () => finishSetup(origImg);
        origImg.onerror = () => finishSetup(curImg);
        origImg.src = originalSrc;
      }
    };
    curImg.src = currentSrc;

    return () => {
      cancelled = true;
    };
  }, [isRefining, selectedSingleLayer]);

  // Handle Reset Original & Cancel Session events from ImageTools eraser bar
  useEffect(() => {
    const handleResetRefine = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      const session = refineSessionRef.current;
      if (!session || (detail?.layerId && detail.layerId !== session.layerId)) {
        return;
      }
      const wctx = session.workCanvas.getContext('2d');
      if (wctx && session.origImg) {
        wctx.clearRect(0, 0, session.workCanvas.width, session.workCanvas.height);
        wctx.drawImage(session.origImg, 0, 0, session.workCanvas.width, session.workCanvas.height);
        session.lastSyncedSrc = session.originalSrc;
        session.lastCommittedPoint = null;
      }
    };
    const handleCancelRefine = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      const session = refineSessionRef.current;
      if (!session || (detail?.layerId && detail.layerId !== session.layerId)) {
        return;
      }
      if (session.initialSrc && session.lastSyncedSrc !== session.initialSrc) {
        onUpdateLayers?.({
          [session.layerId]: { src: session.initialSrc, originalSrc: session.originalSrc } as any,
        });
      }
      refineSessionRef.current = null;
    };
    window.addEventListener('reset-refine-eraser', handleResetRefine);
    window.addEventListener('cancel-refine-eraser', handleCancelRefine);
    return () => {
      window.removeEventListener('reset-refine-eraser', handleResetRefine);
      window.removeEventListener('cancel-refine-eraser', handleCancelRefine);
    };
  }, [onUpdateLayers]);

  const getRefineLayerCoords = useCallback(
    (e: React.PointerEvent | React.MouseEvent, layer: any) => {
      const canvasEl = refineCanvasRef.current;
      if (!canvasEl) {
        return null;
      }
      const rect = canvasEl.getBoundingClientRect();
      const artboardX = ((e.clientX - rect.left) / rect.width) * (activeArtboard?.width || canvasSize.width);
      const artboardY = ((e.clientY - rect.top) / rect.height) * (activeArtboard?.height || canvasSize.height);
      const cx = layer.x + (layer.width || 1) / 2;
      const cy = layer.y + (layer.height || 1) / 2;
      const rad = -((layer.rotation || 0) * Math.PI) / 180;
      const dx = artboardX - cx;
      const dy = artboardY - cy;
      let lx = dx * Math.cos(rad) - dy * Math.sin(rad) + (layer.width || 1) / 2;
      let ly = dx * Math.sin(rad) + dy * Math.cos(rad) + (layer.height || 1) / 2;
      if (layer.flipX) {
        lx = (layer.width || 1) - lx;
      }
      if (layer.flipY) {
        ly = (layer.height || 1) - ly;
      }
      return { artboardX, artboardY, lx, ly };
    },
    [activeArtboard, canvasSize]
  );

  const stampRefineBrush = useCallback(
    (lx: number, ly: number, fromX: number, fromY: number, layer: any) => {
      const session = refineSessionRef.current;
      if (!session || !session.ready) {
        return;
      }
      const workCtx = session.workCanvas.getContext('2d');
      if (!workCtx) {
        return;
      }
      const scaleX = session.workCanvas.width / Math.max(1, layer.width || 1);
      const scaleY = session.workCanvas.height / Math.max(1, layer.height || 1);
      const radiusPx = Math.max(1.5, (refineBrushSize / 2) * ((scaleX + scaleY) / 2));

      stampFeatheredImageEraserStroke({
        workCtx,
        workWidth: session.workCanvas.width,
        workHeight: session.workCanvas.height,
        origImg: session.origImg,
        scratchCanvas: session.scratchCanvas,
        fromX: fromX * scaleX,
        fromY: fromY * scaleY,
        toX: lx * scaleX,
        toY: ly * scaleY,
        radiusPx,
        hardnessPct: refineBrushHardness,
        opacityPct: refineBrushOpacity,
        mode: refineBrushMode === 'restore' ? 'restore' : 'erase',
      });
      session.dirty = true;
    },
    [refineBrushMode, refineBrushSize, refineBrushHardness, refineBrushOpacity]
  );

  const flushRefineCanvasToLayer = useCallback(
    (force: boolean = false) => {
      const session = refineSessionRef.current;
      if (!session || !session.dirty) {
        return;
      }
      const now = performance.now();
      if (!force && now - session.lastFlushTs < 45) {
        return;
      }
      session.lastFlushTs = now;
      session.dirty = false;
      const nextSrc = session.workCanvas.toDataURL('image/png');
      session.lastSyncedSrc = nextSrc;
      onUpdateLayers?.({
        [session.layerId]: { src: nextSrc, originalSrc: session.originalSrc } as any,
      });
    },
    [onUpdateLayers]
  );

  const handleRefineMouseDown = useCallback(
    (e: React.PointerEvent | React.MouseEvent) => {
      if (!isRefining || !selectedSingleLayer || selectedSingleLayer.type !== 'image') {
        return;
      }
      if ('button' in e && e.button !== 0) {
        return;
      }
      e.stopPropagation();
      const imgLayer = selectedSingleLayer as any;
      const coords = getRefineLayerCoords(e, imgLayer);
      if (!coords) {
        return;
      }

      const canvasEl = refineCanvasRef.current;
      if (canvasEl && (e as React.PointerEvent).pointerId !== undefined) {
        try {
          canvasEl.setPointerCapture((e as React.PointerEvent).pointerId);
        } catch {
          // Ignore pointer capture errors
        }
      }

      const session = refineSessionRef.current;
      if (!session || !session.ready || session.layerId !== imgLayer.id) {
        return;
      }

      // Save undo snapshot ONCE before modifying this stroke so Ctrl+Z undoes each stroke cleanly
      useStore.getState().saveToHistory?.();

      const fromX = e.shiftKey && session.lastCommittedPoint ? session.lastCommittedPoint.x : coords.lx;
      const fromY = e.shiftKey && session.lastCommittedPoint ? session.lastCommittedPoint.y : coords.ly;

      session.active = true;
      session.lastX = coords.lx;
      session.lastY = coords.ly;

      stampRefineBrush(coords.lx, coords.ly, fromX, fromY, imgLayer);
      flushRefineCanvasToLayer(true);
    },
    [isRefining, selectedSingleLayer, getRefineLayerCoords, stampRefineBrush, flushRefineCanvasToLayer]
  );

  const handleRefineMouseMove = useCallback(
    (e: React.PointerEvent | React.MouseEvent) => {
      if (!isRefining || !selectedSingleLayer || selectedSingleLayer.type !== 'image') {
        return;
      }
      const imgLayer = selectedSingleLayer as any;
      const session = refineSessionRef.current;
      if (!session?.active || session.layerId !== imgLayer.id) {
        return;
      }
      const coords = getRefineLayerCoords(e, imgLayer);
      if (!coords) {
        return;
      }
      stampRefineBrush(coords.lx, coords.ly, session.lastX, session.lastY, imgLayer);
      session.lastX = coords.lx;
      session.lastY = coords.ly;
      flushRefineCanvasToLayer(false);
    },
    [isRefining, selectedSingleLayer, getRefineLayerCoords, stampRefineBrush, flushRefineCanvasToLayer]
  );

  const handleRefineMouseUp = useCallback(() => {
    const session = refineSessionRef.current;
    if (session?.active) {
      session.active = false;
      session.lastCommittedPoint = { x: session.lastX, y: session.lastY };
      flushRefineCanvasToLayer(true);
    }
  }, [flushRefineCanvasToLayer]);

  // ⚡ Bolt Optimization: Memoized the layer ref callback instead of re-creating it
  // inline inside the JSX on every render, significantly reducing child re-renders.
  const handleLayerRef = useCallback(
    (id: string, el: HTMLDivElement | null) => {
      layerRefs.current[id] = el;
    },
    [layerRefs]
  );

  const setActiveArtboardId = useCallback((id: string) => useStore.getState().setActiveArtboardId(id), []);
  const onAddArtboard = useCallback(() => useStore.getState().addArtboard(), []);
  const onDeleteArtboard = useCallback((id: string) => useStore.getState().deleteArtboard(id), []);

  const handleUpdateVectorPath = useCallback(
    (newPath: any) => setActiveVectorPath(newPath as VectorPath),
    [setActiveVectorPath]
  );
  const handleClosePenMode = useCallback(() => setPenMode(false), [setPenMode]);

  // Magnetic drag-and-drop photo mask highlight state
  const [hoveredMaskTarget, setHoveredMaskTarget] = useState<{
    layerId: string;
    name: string;
    artboardX: number;
    artboardY: number;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    shape: 'circle' | 'arch' | 'shield' | 'rounded-rect' | 'shape';
  } | null>(null);

  const findMagneticMaskTargetAtClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) {
        return null;
      }
      const worldX = (clientX - rect.left - panOffset.x) / Math.max(zoom, 0.05);
      const worldY = (clientY - rect.top - panOffset.y) / Math.max(zoom, 0.05);
      const targetArtboard =
        artboards.find((a) => worldX >= a.x && worldX <= a.x + a.width && worldY >= a.y && worldY <= a.y + a.height) ||
        activeArtboard;
      if (!targetArtboard) {
        return null;
      }
      const localX = worldX - (targetArtboard.x || 0);
      const localY = worldY - (targetArtboard.y || 0);

      const hollowHit = findHollowFrameAtPoint(targetArtboard.layers || [], localX, localY);
      if (hollowHit) {
        const spec = getSmartFrameApertureSpec(hollowHit);
        return {
          layerId: hollowHit.id,
          name: hollowHit.name || '3D Frame',
          artboardX: targetArtboard.x || 0,
          artboardY: targetArtboard.y || 0,
          x: hollowHit.x,
          y: hollowHit.y,
          width: hollowHit.width,
          height: hollowHit.height,
          rotation: hollowHit.rotation || 0,
          shape: spec.shape,
        };
      }

      // Also support magnetic highlight on vector photo mask frames (circles, arches, polygons)
      const layersList = targetArtboard.layers || [];
      for (let i = layersList.length - 1; i >= 0; i--) {
        const l = layersList[i];
        if (!l || l.visible === false || l.locked) {
          continue;
        }
        if (
          l.type === 'circle' ||
          l.type === 'path' ||
          l.type === 'star' ||
          l.type === 'hexagon' ||
          l.type === 'shield' ||
          l.type === 'heart' ||
          l.type === 'diamond' ||
          l.type === 'pentagon' ||
          l.type === 'octagon' ||
          (l.type === 'rectangle' && /frame|mask|photo|portrait/i.test(l.name || ''))
        ) {
          if (localX >= l.x && localX <= l.x + l.width && localY >= l.y && localY <= l.y + l.height) {
            return {
              layerId: l.id,
              name: l.name || 'Mask Frame',
              artboardX: targetArtboard.x || 0,
              artboardY: targetArtboard.y || 0,
              x: l.x,
              y: l.y,
              width: l.width,
              height: l.height,
              rotation: l.rotation || 0,
              shape: l.type === 'circle' ? ('circle' as const) : ('shape' as const),
            };
          }
        }
      }
      return null;
    },
    [viewportRef, panOffset.x, panOffset.y, zoom, artboards, activeArtboard]
  );

  // Drag & drop onto the canvas: OS files and Media Library thumbnails (text/plain URLs)
  const handleCanvasDragOver = useCallback(
    (e: React.DragEvent) => {
      const types = Array.from(e.dataTransfer.types || []);
      if (types.includes('layerId') || types.includes('componentId')) {
        return;
      }
      if (types.includes('Files') || types.includes('text/plain') || types.includes('text/uri-list')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        const hit = findMagneticMaskTargetAtClientPoint(e.clientX, e.clientY);
        setHoveredMaskTarget((prev) => {
          if (!hit && !prev) {
            return prev;
          }
          if (hit && prev && hit.layerId === prev.layerId) {
            return prev;
          }
          return hit;
        });
      }
    },
    [findMagneticMaskTargetAtClientPoint]
  );

  const handleCanvasDragLeave = useCallback((e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setHoveredMaskTarget(null);
    }
  }, []);

  const applyClippedPhotoToLayer = useCallback((layerId: string, src: string) => {
    const st = useStore.getState();
    const ownerArtboard = st.artboards.find((ab) => (ab.layers || []).some((l) => l.id === layerId));
    const targetLayer = ownerArtboard?.layers.find((l) => l.id === layerId);
    st.saveToHistory?.();
    if (targetLayer && isHollowSmartPhotoFrame(targetLayer) && ownerArtboard) {
      const slotted = slotPhotoIntoHollowFrameLayers(ownerArtboard.layers, layerId, src);
      if (slotted) {
        useStore.setState((state) => ({
          artboards: state.artboards.map((ab) =>
            ab.id === ownerArtboard.id ? { ...ab, layers: slotted.nextLayers } : ab
          ),
          selectedLayerIds: [slotted.photoLayer.id],
        }));
        st.addToast?.('Photo clipped inside 3D frame! Double-click the photo to pan or zoom.', 'success');
        return;
      }
    }
    if (targetLayer?.type === 'text') {
      st.updateLayer(layerId, {
        textTextureUrl: src,
        imageFill: {
          src,
          fit: 'cover',
          offsetX: 0,
          offsetY: 0,
          scale: 1,
          opacity: 1,
        },
      } as any);
      st.addToast?.('Photo clipped to text letterforms! Alt+Double-Click or click Pan Mask to adjust.', 'success');
    } else {
      st.updateLayer(layerId, {
        imageFill: { src, fit: 'cover', offsetX: 0, offsetY: 0, scale: 1, opacity: 1 },
        backgroundImage: src,
        color: 'transparent',
      } as any);
      st.addToast?.('Photo clipped into shape! Double-click to pan or zoom.', 'success');
    }
  }, []);

  const handleCanvasDrop = useCallback(
    (e: React.DragEvent) => {
      // Internal panel drags (layer reorder, components) are handled elsewhere
      if (e.dataTransfer.getData('layerId') || e.dataTransfer.getData('componentId')) {
        setHoveredMaskTarget(null);
        return;
      }
      e.preventDefault();
      setHoveredMaskTarget(null);

      const rect = viewportRef.current?.getBoundingClientRect();
      const worldX = rect ? (e.clientX - rect.left - panOffset.x) / zoom : 0;
      const worldY = rect ? (e.clientY - rect.top - panOffset.y) / zoom : 0;
      const targetArtboard =
        (rect &&
          artboards.find(
            (a) => worldX >= a.x && worldX <= a.x + a.width && worldY >= a.y && worldY <= a.y + a.height
          )) ||
        activeArtboard;
      const localX = worldX - (targetArtboard?.x || 0);
      const localY = worldY - (targetArtboard?.y || 0);
      const hitSmartFrame =
        rect && targetArtboard ? findHollowFrameAtPoint(targetArtboard.layers || [], localX, localY) : null;
      const magneticHit = !hitSmartFrame ? findMagneticMaskTargetAtClientPoint(e.clientX, e.clientY) : null;
      const dropMaskTargetId = hitSmartFrame?.id || magneticHit?.layerId || null;

      const files = Array.from(e.dataTransfer.files || []).filter((f) => f.type.startsWith('image/'));
      if (files.length > 0) {
        if (dropMaskTargetId) {
          const file = files[0];
          const reader = new FileReader();
          reader.onload = (ev) => {
            const src = ev.target?.result as string;
            if (src) {
              applyClippedPhotoToLayer(dropMaskTargetId, src);
            }
          };
          reader.readAsDataURL(file);
          return;
        }
        props.onFileUpload?.(files);
        return;
      }

      const url = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text/uri-list');
      if (url && (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('http'))) {
        if (!rect) {
          return;
        }
        if (targetArtboard && targetArtboard.id !== activeArtboardId) {
          setActiveArtboardId(targetArtboard.id);
        }
        if (dropMaskTargetId) {
          applyClippedPhotoToLayer(dropMaskTargetId, url);
          return;
        }
        useStore.getState().addImageLayer(url, 'Image', localX - 150, localY - 150, 300, 300);
      }
    },
    [
      props.onFileUpload,
      panOffset,
      zoom,
      activeArtboard,
      artboards,
      activeArtboardId,
      setActiveArtboardId,
      applyClippedPhotoToLayer,
      findMagneticMaskTargetAtClientPoint,
    ]
  );

  const handleDropShape = useCallback(
    (e: React.DragEvent, layerId: string) => {
      e.preventDefault();
      e.stopPropagation();
      setHoveredMaskTarget(null);
      const files = Array.from(e.dataTransfer.files || []).filter((f) => f.type.startsWith('image/'));
      if (files.length > 0) {
        const file = files[0];
        const reader = new FileReader();
        reader.onload = (ev) => {
          const src = ev.target?.result as string;
          if (src) {
            applyClippedPhotoToLayer(layerId, src);
          }
        };
        reader.readAsDataURL(file);
        return;
      }

      const url = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text/uri-list');
      if (url && (url.startsWith('http') || url.startsWith('data:') || url.startsWith('blob:'))) {
        applyClippedPhotoToLayer(layerId, url);
      }
    },
    [applyClippedPhotoToLayer]
  );

  const isCropMode = useStore((s) => s.isCropMode);
  const canvasContextValue = useMemo<CanvasContextValue>(
    () => ({
      zoom,
      onZoomChange,
      getEffectiveLayer: identityLayer,
      onLayerRef: handleLayerRef,
      handleMouseDownLayer,
      handleResizeStart,
      handleRotateStart,
      handleContextMenu,
      handleTextDoubleClick,
      handleDropShape,
      onDoubleClickLayer,
      editingTextId,
      textEditRef,
      finishEditingText,
      editingPathId: null,
      onUpdatePath: props.onUpdatePath,
      previewAnimation: props.previewAnimation,
      isInteracting,
    }),
    [
      zoom,
      onZoomChange,
      handleLayerRef,
      handleMouseDownLayer,
      handleResizeStart,
      handleRotateStart,
      handleContextMenu,
      handleTextDoubleClick,
      handleDropShape,
      onDoubleClickLayer,
      editingTextId,
      finishEditingText,
      props.onUpdatePath,
      props.previewAnimation,
      isInteracting,
    ]
  );

  // Broadcast local selection bounds when multiple collaborators are online
  useEffect(() => {
    if ((onlineUsers || []).length <= 1) {
      return;
    }
    if (!selectedLayerIds || selectedLayerIds.length === 0 || !activeArtboard) {
      collaborationService.broadcastSelection(null);
      return;
    }
    const selRect = getUnionBoundingBox(
      selectedLayers.map((l) => ({
        x: (activeArtboard.x || 0) + (l.x || 0),
        y: (activeArtboard.y || 0) + (l.y || 0),
        width: l.width || 0,
        height: l.height || 0,
      }))
    );
    if (selRect) {
      collaborationService.broadcastSelection({
        x: selRect.x,
        y: selRect.y,
        width: selRect.width,
        height: selRect.height,
        layerId: selectedLayerIds[0] || null,
      });
    }
  }, [onlineUsers, selectedLayerIds, selectedLayers, activeArtboard]);

  // Progressive Escape hierarchy: text edit -> context menu -> pin modes -> parent group -> clear selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) {
        return;
      }
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      if (editingTextId) {
        e.preventDefault();
        finishEditingText();
        return;
      }
      if (cancelActiveInteraction()) {
        e.preventDefault();
        return;
      }
      if (contextMenu) {
        e.preventDefault();
        setContextMenu(null);
        return;
      }
      if (isCommentPinMode) {
        e.preventDefault();
        setCommentPinMode(false);
        return;
      }
      if (isSpatialPinMode) {
        e.preventDefault();
        setSpatialPinMode(false);
        return;
      }
      setPendingCommentPin(null);
      clearSpatialPin();

      const parentGroup = getCommonParentGroup(selectedLayerIds, activeArtboardLayers);
      if (parentGroup) {
        e.preventDefault();
        select(parentGroup.id);
        return;
      }
      if (selectedLayerIds.length > 0) {
        e.preventDefault();
        clearSelection();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    editingTextId,
    finishEditingText,
    cancelActiveInteraction,
    contextMenu,
    isCommentPinMode,
    setCommentPinMode,
    setPendingCommentPin,
    isSpatialPinMode,
    setSpatialPinMode,
    clearSpatialPin,
    selectedLayerIds,
    activeArtboardLayers,
    select,
    clearSelection,
  ]);

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if ((onlineUsers || []).length <= 1 || !viewportRef.current) {
        return;
      }
      const rect = viewportRef.current.getBoundingClientRect();
      const worldX = (e.clientX - rect.left - panOffset.x) / Math.max(zoom, 0.05);
      const worldY = (e.clientY - rect.top - panOffset.y) / Math.max(zoom, 0.05);
      collaborationService.broadcastCursor({ x: worldX, y: worldY });
    },
    [onlineUsers, panOffset.x, panOffset.y, zoom]
  );

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (isCommentPinMode && viewportRef.current && (activeArtboard || artboards[0])) {
        const rect = viewportRef.current.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const worldX = (mouseX - panOffset.x) / zoom;
        const worldY = (mouseY - panOffset.y) / zoom;
        const targetBoard =
          artboards.find(
            (ab) => worldX >= ab.x && worldX <= ab.x + ab.width && worldY >= ab.y && worldY <= ab.y + ab.height
          ) ||
          activeArtboard ||
          artboards[0];
        if (targetBoard) {
          const localX = Math.max(0, Math.min(targetBoard.width, worldX - (targetBoard.x ?? 0)));
          const localY = Math.max(0, Math.min(targetBoard.height, worldY - (targetBoard.y ?? 0)));
          const pin = resolveSpatialContext({ x: localX, y: localY }, targetBoard);
          setPendingCommentPin({
            x: Math.round(localX),
            y: Math.round(localY),
            artboardId: targetBoard.id,
            layerId: pin.targetLayerId,
            layerName: pin.targetLayerName,
          });
          setCommentPinMode(false);
          setShowReviewPanel(true);
          e.stopPropagation();
          return;
        }
      }

      if (isSpatialPinMode && activeArtboard && viewportRef.current) {
        const rect = viewportRef.current.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const canvasX = (mouseX - panOffset.x) / zoom;
        const canvasY = (mouseY - panOffset.y) / zoom;
        const artboardRelX = canvasX - (activeArtboard.x ?? 0);
        const artboardRelY = canvasY - (activeArtboard.y ?? 0);

        const pin = resolveSpatialContext({ x: artboardRelX, y: artboardRelY }, activeArtboard);
        setSpatialPin(pin);
        setSpatialPinMode(false);
        e.stopPropagation();
        return;
      }

      if (isDrawing && brushType === 'vector_pencil' && !isSpacePressed && e.button !== 1) {
        return;
      }
      (handleMouseDownCombined as any)(e);
    },
    [
      isCommentPinMode,
      isSpatialPinMode,
      activeArtboard,
      artboards,
      viewportRef,
      panOffset,
      zoom,
      setPendingCommentPin,
      setCommentPinMode,
      setShowReviewPanel,
      setSpatialPin,
      setSpatialPinMode,
      isDrawing,
      brushType,
      isSpacePressed,
      handleMouseDownCombined,
    ]
  );

  const isHoveredLayerUnlocked = useMemo(() => {
    if (!hoveredLayerId) {
      return false;
    }
    let current = activeArtboardLayers.find((l) => l.id === hoveredLayerId);
    if (!current) {
      return false;
    }
    const visited = new Set<string>();
    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      if (current.locked) {
        return false;
      }
      if (!current.groupId) {
        break;
      }
      current = activeArtboardLayers.find((l) => l.id === current?.groupId);
    }
    return true;
  }, [hoveredLayerId, activeArtboardLayers]);

  const showAltCopyCursor =
    isAltCloneActive || (isAltPressed && isHoveredLayerUnlocked && !isSpacePressed && !isPanning && !isDrawing);

  return (
    <ErrorBoundary componentName="Canvas" variant="widget">
      <div className="flex-1 relative bg-surface-dark-0 overflow-hidden flex flex-col">
        <style>{ANIMATION_STYLES}</style>

        <div
          ref={viewportRef}
          onScroll={(e) => {
            if (e.currentTarget.scrollTop !== 0 || e.currentTarget.scrollLeft !== 0) {
              e.currentTarget.scrollTop = 0;
              e.currentTarget.scrollLeft = 0;
            }
          }}
          className={`flex-1 overflow-hidden relative bg-surface-dark-0 touch-none select-none canvas-container ${
            showAltCopyCursor ? '[&_*]:!cursor-copy' : ''
          }`}
          style={{
            cursor:
              isSpatialPinMode || isCommentPinMode
                ? 'crosshair'
                : getCanvasCursor({
                    isPanning,
                    isSpacePressed,
                    isAltCloning: showAltCopyCursor,
                    isDrawing,
                    brushType,
                    brushSize,
                    zoom,
                  }),
          }}
          onPointerMove={handleCanvasPointerMove}
          onPointerDown={handleCanvasPointerDown}
          onContextMenu={handleEmptyCanvasContextMenu}
          onDragOver={handleCanvasDragOver}
          onDragLeave={handleCanvasDragLeave}
          onDrop={handleCanvasDrop}
        >
          {/* Global Workspace Grid - Responds to Zoom */}
          {showGrid && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: 0.2,
                backgroundImage:
                  gridStyle === 'dots'
                    ? `radial-gradient(${gridColor} 1.5px, transparent 1.5px)`
                    : `linear-gradient(${gridColor} 1px, transparent 1px), linear-gradient(90deg, ${gridColor} 1px, transparent 1px)`,
                backgroundSize: `${gridSize * zoom}px ${gridSize * zoom}px`,
                backgroundPosition: `${(activeArtboard?.x || 0) * zoom + panOffset.x}px ${(activeArtboard?.y || 0) * zoom + panOffset.y}px`,
              }}
            />
          )}
          <div
            data-testid="canvas-stage"
            className="absolute inset-0 pointer-events-none"
            style={{
              transform: `translate(var(--pan-x, ${panOffset.x}px), var(--pan-y, ${panOffset.y}px)) scale(var(--zoom, ${zoom}))`,
              transformOrigin: '0 0',
            }}
          >
            <CanvasProvider value={canvasContextValue}>
              <CanvasRenderer
                artboards={artboards}
                activeArtboardId={activeArtboardId}
                canvasBackgroundColor={canvasBackgroundColor}
                canvasFilters={canvasFilters}
                zoom={zoom}
                getEffectiveLayer={identityLayer}
                onLayerRef={handleLayerRef}
                handleMouseDownLayer={handleMouseDownLayer}
                handleResizeStart={handleResizeStart}
                handleRotateStart={handleRotateStart}
                handleContextMenu={handleContextMenu}
                handleTextDoubleClick={handleTextDoubleClick}
                handleDropShape={handleDropShape}
                onDoubleClickLayer={onDoubleClickLayer}
                editingTextId={editingTextId}
                textEditRef={textEditRef}
                finishEditingText={finishEditingText}
                editingPathId={null}
                previewAnimation={props.previewAnimation}
                isInteracting={isInteracting}
                selectedLayerId={selectedLayerId}
                selectedLayerIds={selectedLayerIds}
                hoveredLayerId={hoveredLayerId}
                setHoveredLayerId={setHoveredLayerId}
                setActiveArtboardId={setActiveArtboardId}
                showGrid={showGrid}
                gridSize={gridSize}
                gridColor={gridColor}
                gridStyle={gridStyle}
                isDrawing={isDrawing}
                isVectorPenMode={isDrawing && brushType === 'vector_pencil'}
                isRefining={isRefining}
                drawingCanvasRef={drawingCanvasRef}
                refineCanvasRef={refineCanvasRef}
                handleDrawingMouseDown={handleDrawingMouseDown}
                handleDrawingMouseMove={handleDrawingMouseMove}
                handleDrawingMouseUp={handleDrawingMouseUp}
                handleRefineMouseDown={handleRefineMouseDown}
                handleRefineMouseMove={handleRefineMouseMove}
                handleRefineMouseUp={handleRefineMouseUp}
                isLassoMode={false}
                localLassoPoints={emptyLassoPoints}
                booleanPreview={booleanPreview}
                viewportBounds={viewportBounds}
                suggestions={suggestions}
                onDismissSuggestion={dismissSuggestion}
                onApplySuggestion={applySuggestion}
                allLayers={allLayers}
                interactionPreviewUpdates={interactionPreviewUpdates}
                isAltCloneDragging={isAltCloneActive}
              />

              <CanvasControls
                selectedLayerIds={selectedLayerIds}
                selectedLayers={selectedLayers}
                activeArtboard={activeArtboard}
                interactionPreviewUpdates={interactionPreviewUpdates}
                isInteracting={isInteracting || isDrawing || isCropMode || Boolean(editingTextId)}
                zoom={zoom}
                handleResizeStart={handleResizeStart}
                handleRotateStart={handleRotateStart}
                contextMenu={contextMenu}
                setContextMenu={setContextMenu}
              />

              <CanvasGuides
                snapLines={snapLines}
                distanceGuides={distanceGuides}
                artboardOffset={{ x: activeArtboard?.x || 0, y: activeArtboard?.y || 0 }}
                zoom={zoom}
                guides={guides}
                artboardWidth={activeArtboard?.width || canvasSize.width}
                artboardHeight={activeArtboard?.height || canvasSize.height}
                onUpdateGuide={updateGuide}
                onRemoveGuide={removeGuide}
              />

              {showGoldenRatio && <GoldenRatioOverlay width={canvasSize.width} height={canvasSize.height} />}

              {selectionBox && (
                <SelectionMarquee box={selectionBox} zoom={zoom} selectedCount={selectedLayerIds.length} />
              )}

              {activeArtboard && spatialPin && (
                <React.Suspense fallback={null}>
                  <SpatialPinOverlay artboard={activeArtboard} zoom={zoom} />
                </React.Suspense>
              )}

              <ReviewCommentPinsOverlay artboards={artboards} activeArtboardId={activeArtboardId} zoom={zoom} />

              {hoveredMaskTarget && (
                <div
                  data-testid="magnetic-mask-drop-highlight"
                  data-target-layer-id={hoveredMaskTarget.layerId}
                  className="absolute pointer-events-none z-[110] flex items-center justify-center"
                  style={{
                    left: hoveredMaskTarget.artboardX + hoveredMaskTarget.x,
                    top: hoveredMaskTarget.artboardY + hoveredMaskTarget.y,
                    width: hoveredMaskTarget.width,
                    height: hoveredMaskTarget.height,
                    transform: hoveredMaskTarget.rotation ? `rotate(${hoveredMaskTarget.rotation}deg)` : undefined,
                  }}
                >
                  <div
                    className="absolute inset-0 border-amber-400 bg-amber-400/15 shadow-[0_0_28px_rgba(251,191,36,0.55)] animate-pulse"
                    style={{
                      borderWidth: `${Math.max(2, 3 / Math.max(zoom, 0.1))}px`,
                      borderRadius:
                        hoveredMaskTarget.shape === 'circle'
                          ? '9999px'
                          : hoveredMaskTarget.shape === 'arch'
                            ? '9999px 9999px 14px 14px'
                            : '16px',
                    }}
                  />
                  <div
                    className="relative px-3 py-1.5 rounded-full bg-[#0A0A0C]/95 border border-amber-400 text-amber-300 text-xs font-black uppercase tracking-wider shadow-xl whitespace-nowrap"
                    style={{
                      transform: `scale(${1 / Math.max(zoom, 0.1)}) rotate(${-(hoveredMaskTarget.rotation || 0)}deg)`,
                    }}
                  >
                    Drop to Mask Photo
                  </div>
                </div>
              )}
            </CanvasProvider>
          </div>

          {(isSpacePressed || isPanning) && (
            <div
              data-testid="hand-pan-overlay"
              className="absolute inset-0 z-[120]"
              style={{ cursor: isPanning ? 'grabbing' : 'grab' }}
            />
          )}

          <CanvasInteractionHuds
            isAltCloneActive={isAltCloneActive}
            altCloneMeta={altCloneMeta}
            selectedCount={selectedLayerIds.length}
            transformHud={transformHud}
            isSpacePressed={isSpacePressed}
            isPanning={isPanning}
            showBrushRingMode={showBrushRingMode}
            brushCursorPos={brushCursorPos}
            brushType={brushType || 'basic'}
            brushSize={brushSize || 5}
            isRefining={isRefining}
            refineBrushMode={refineBrushMode}
            refineBrushSize={refineBrushSize || 30}
            refineBrushHardness={refineBrushHardness}
            zoom={zoom}
            zoomHudLabel={zoomHudLabel}
          />

          <CursorOverlay />

          {/* Viewport Overlay Rulers (Fixed to screen edges with zero layout shift) */}
          {showRulers && (
            <Rulers
              viewportWidth={viewportSize.width}
              viewportHeight={viewportSize.height}
              zoom={zoom}
              panX={panOffset.x}
              panY={panOffset.y}
              artboardX={activeArtboard?.x || 0}
              artboardY={activeArtboard?.y || 0}
              visible={showRulers}
              unit={useStore.getState().unit || 'px'}
              onAddGuide={addGuide}
            />
          )}

          {/* PathEditorOverlay lives inside viewportRef in viewport space: toolbars stay 1:1 fixed while SVG tracks --pan-x/--pan-y/--zoom */}
          {isDrawing && brushType === 'vector_pencil' && activeVectorPath && (
            <div className="absolute inset-0 z-modal pointer-events-none">
              <PathEditorOverlay
                path={activeVectorPath}
                zoom={zoom}
                panOffset={panOffset}
                isSpacePanning={isSpacePressed || isPanning}
                initialStrokeColor={brushColor}
                onStyleChange={handlePenStyleChange}
                onUpdate={handleUpdateVectorPath}
                onSelectPoint={setSelectedVectorPointIndices}
                selectedPointIndices={selectedVectorPointIndices}
                onClose={handleClosePenMode}
              />
            </div>
          )}
        </div>
        {cmykSoftProof && (
          <React.Suspense fallback={null}>
            <CmykSoftProofBanner artboard={activeArtboard} canvasBackgroundColor={canvasBackgroundColor} />
          </React.Suspense>
        )}
        <ArtboardWorkspaceBar
          artboards={artboards}
          activeArtboardId={activeArtboardId}
          onFocusArtboard={handleFocusArtboard}
          onFitAllArtboards={handleFitAllArtboards}
        />

        {/* Centralized stable SVG filters */}
        <BrushFilters />
      </div>
    </ErrorBoundary>
  );
};

export const Canvas = React.memo(CanvasComponent);
