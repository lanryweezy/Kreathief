import { Icons } from '../../constants';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { VectorPath, VectorPoint, ShapeLayer } from '../../types';
import { PenToolbar } from '../toolbar/PenToolbar';
import { GRID_SIZE } from '../canvas/CanvasConstants';
import { useStore } from '../../store/useStore';
import {
  PenStyleOptions,
  isPenShortcutBlockedTarget,
  constrainPointTo45Deg,
  constrainHandleTo45Deg,
  isWithinCloseRadius,
  buildRubberBandPathD,
  updatePointHandle,
  findClosestPointOnSegment,
  insertPointIntoPathSegment,
  cloneVectorPath,
} from '../../utils/penGeometry';

interface PathEditorOverlayProps {
  path: VectorPath;
  zoom: number;
  panOffset?: { x: number; y: number };
  isSpacePanning?: boolean;
  initialStrokeColor?: string;
  onStyleChange?: (style: PenStyleOptions) => void;
  onUpdate: (newPath: VectorPath, id?: string) => void;
  onSelectPoint: (indices: number[]) => void;
  selectedPointIndices: number[];
  layerX?: number;
  layerY?: number;
  onClose?: () => void;
  layerId?: string;
}

type PointMode = 'corner' | 'smooth' | 'symmetric';
type EditorTool = 'select' | 'pen' | 'add' | 'remove';

interface PenToolOptions extends PenStyleOptions {
  isClosed: boolean;
  snapToGrid: boolean;
  showPreview: boolean;
  convertAnchorMode: boolean;
}

const MAX_PEN_HISTORY = 100;

export const PathEditorOverlay: React.FC<PathEditorOverlayProps> = React.memo(
  ({
    path,
    zoom,
    panOffset = { x: 0, y: 0 },
    isSpacePanning = false,
    initialStrokeColor = '#7d2ae8',
    onStyleChange,
    onUpdate,
    onSelectPoint,
    selectedPointIndices,
    layerX: _layerX = 0,
    layerY: _layerY = 0,
    onClose,
    layerId,
  }) => {
    const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);
    const [hoveredSegment, setHoveredSegment] = useState<{ index: number; point: { x: number; y: number } } | null>(
      null
    );
    const [isDragging, setIsDragging] = useState(false);
    const [activeTool, setActiveTool] = useState<EditorTool>('select');
    const [penPreviewPoint, setPenPreviewPoint] = useState<{ x: number; y: number } | null>(null);
    const [isHoveringCloseTarget, setIsHoveringCloseTarget] = useState(false);
    const [previewAngleDeg, setPreviewAngleDeg] = useState<number | null>(null);
    const [isDrawingCurve, setIsDrawingCurve] = useState(false);
    const [isLocalSpaceDown, setIsLocalSpaceDown] = useState(false);
    const [showPenToolbar, setShowPenToolbar] = useState(true);
    const [historyCounts, setHistoryCounts] = useState({ past: 0, future: 0 });
    const [penOptions, setPenOptions] = useState<PenToolOptions>({
      isClosed: path.isClosed,
      hasFill: false,
      hasStroke: true,
      strokeWidth: 2,
      strokeColor: initialStrokeColor || '#7d2ae8',
      fillColor: initialStrokeColor || '#7d2ae8',
      snapToGrid: false,
      showPreview: true,
      convertAnchorMode: false,
    });
    const [snapTarget, setSnapTarget] = useState<{ x: number; y: number } | null>(null);

    const surfaceRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const lastRawPreviewRef = useRef<{ x: number; y: number } | null>(null);
    const isSpaceDownRef = useRef(false);
    const isDrawingCurveRef = useRef(false);
    const isDraggingRef = useRef(false);
    const undoStackRef = useRef<VectorPath[]>([]);
    const redoStackRef = useRef<VectorPath[]>([]);

    const onStyleChangeRef = useRef(onStyleChange);
    onStyleChangeRef.current = onStyleChange;

    // Notify parent of initial style options cleanly without depending on callback identity
    useEffect(() => {
      onStyleChangeRef.current?.({
        hasFill: penOptions.hasFill,
        hasStroke: penOptions.hasStroke,
        strokeWidth: penOptions.strokeWidth,
        strokeColor: penOptions.strokeColor,
        fillColor: penOptions.fillColor,
      });
    }, [
      penOptions.hasFill,
      penOptions.hasStroke,
      penOptions.strokeWidth,
      penOptions.strokeColor,
      penOptions.fillColor,
    ]);

    const pushHistorySnapshot = useCallback((snapshot: VectorPath) => {
      const nextPast = [...undoStackRef.current, cloneVectorPath(snapshot)];
      if (nextPast.length > MAX_PEN_HISTORY) {
        nextPast.shift();
      }
      undoStackRef.current = nextPast;
      redoStackRef.current = [];
      setHistoryCounts({ past: nextPast.length, future: 0 });
    }, []);

    const discardLastSnapshot = useCallback(() => {
      if (undoStackRef.current.length > 0) {
        undoStackRef.current = undoStackRef.current.slice(0, -1);
        setHistoryCounts({ past: undoStackRef.current.length, future: redoStackRef.current.length });
      }
    }, []);

    const handleUndo = useCallback(() => {
      const past = undoStackRef.current;
      if (past.length === 0) {
        return;
      }
      const previous = past[past.length - 1]!;
      undoStackRef.current = past.slice(0, -1);
      redoStackRef.current = [...redoStackRef.current, cloneVectorPath(path)];
      setHistoryCounts({ past: undoStackRef.current.length, future: redoStackRef.current.length });
      onUpdate(cloneVectorPath(previous));
      onSelectPoint([]);
    }, [path, onUpdate, onSelectPoint]);

    const handleRedo = useCallback(() => {
      const future = redoStackRef.current;
      if (future.length === 0) {
        return;
      }
      const next = future[future.length - 1]!;
      redoStackRef.current = future.slice(0, -1);
      undoStackRef.current = [...undoStackRef.current, cloneVectorPath(path)];
      setHistoryCounts({ past: undoStackRef.current.length, future: redoStackRef.current.length });
      onUpdate(cloneVectorPath(next));
      onSelectPoint([]);
    }, [path, onUpdate, onSelectPoint]);

    // Convert viewport client coordinates into workspace world coordinates consistently
    // across both real browsers and jsdom at any pan/zoom level
    const clientToWorld = useCallback(
      (clientX: number, clientY: number): { x: number; y: number } => {
        const surface = surfaceRef.current;
        const rect = surface
          ? surface.getBoundingClientRect()
          : (svgRef.current?.getBoundingClientRect() ?? { left: 0, top: 0 });
        const safeZoom = Math.max(0.05, zoom || 1);
        return {
          x: (clientX - rect.left - panOffset.x) / safeZoom,
          y: (clientY - rect.top - panOffset.y) / safeZoom,
        };
      },
      [panOffset.x, panOffset.y, zoom]
    );

    // Get all path endpoints from other layers for snapping
    const getAllPathEndpoints = useCallback(() => {
      const { artboards, activeArtboardId } = useStore.getState();
      const artboard = artboards.find((a) => a.id === activeArtboardId);
      if (!artboard) {
        return [];
      }

      const endpoints: { x: number; y: number; layerId: string; isStart: boolean }[] = [];

      for (const layer of artboard.layers) {
        if (layer.id === layerId) {
          continue;
        }
        if (layer.type === 'path' || (layer as ShapeLayer).vectorPath || (layer as ShapeLayer).pathData) {
          const shapeLayer = layer as ShapeLayer;
          if (shapeLayer.vectorPath && shapeLayer.vectorPath.points.length > 0) {
            const firstPt = shapeLayer.vectorPath.points[0];
            const lastPt = shapeLayer.vectorPath.points[shapeLayer.vectorPath.points.length - 1];
            if (firstPt) {
              endpoints.push({
                x: firstPt.x + layer.x + (artboard.x || 0),
                y: firstPt.y + layer.y + (artboard.y || 0),
                layerId: layer.id,
                isStart: true,
              });
            }
            if (lastPt && !shapeLayer.vectorPath.isClosed) {
              endpoints.push({
                x: lastPt.x + layer.x + (artboard.x || 0),
                y: lastPt.y + layer.y + (artboard.y || 0),
                layerId: layer.id,
                isStart: false,
              });
            }
          }
        }
      }

      return endpoints;
    }, [layerId]);

    // Default to pen tool if path is empty
    useEffect(() => {
      if (path.points.length === 0) {
        setActiveTool('pen');
      }
    }, []);

    // Scale factor for crisp visuals at any zoom
    const s = 1 / Math.max(0.08, zoom || 1);
    const pointRadius = 5 * s;
    const handleRadius = 3.5 * s;
    const strokeW = 1.5 * s;
    const hitAreaSize = 12 * s;

    // Utility to round coordinates for "pixel perfect" feel
    const snapCoord = useCallback(
      (val: number) => {
        const rounded = penOptions.snapToGrid ? Math.round(val / GRID_SIZE) * GRID_SIZE : Math.round(val * 2) / 2;
        return rounded === 0 ? 0 : rounded;
      },
      [penOptions.snapToGrid]
    );

    // Input-safe keyboard shortcuts (strictly ignored when typing inside inputs/contentEditable or dialogs)
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.defaultPrevented || isPenShortcutBlockedTarget(e.target)) {
          return;
        }

        // Spacebar: reposition anchor mid-drag when sculpting a curve, or pass-through for canvas Hand-Pan when idle
        if (e.code === 'Space' || e.key === ' ') {
          isSpaceDownRef.current = true;
          if (isDrawingCurveRef.current || isDraggingRef.current) {
            e.preventDefault();
          } else {
            setIsLocalSpaceDown(true);
          }
          return;
        }

        // In-session Pen Undo / Redo (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y)
        const isMod = e.ctrlKey || e.metaKey;
        if (isMod && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
          e.preventDefault();
          e.stopPropagation();
          if (e.shiftKey) {
            handleRedo();
          } else {
            handleUndo();
          }
          return;
        }
        if (isMod && !e.altKey && (e.key === 'y' || e.key === 'Y')) {
          e.preventDefault();
          e.stopPropagation();
          handleRedo();
          return;
        }

        // Ctrl/Cmd + A: Select all anchors in the active vector path
        if (isMod && !e.altKey && (e.key === 'a' || e.key === 'A')) {
          if (path.points.length > 0) {
            e.preventDefault();
            e.stopPropagation();
            onSelectPoint(path.points.map((_, idx) => idx));
          }
          return;
        }

        // Live Shift preview update without requiring mouse movement
        if ((e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && activeTool === 'pen') {
          const raw = lastRawPreviewRef.current;
          const lastPt = path.points[path.points.length - 1];
          if (raw && lastPt && !isHoveringCloseTarget) {
            const constrained = constrainPointTo45Deg(lastPt, raw);
            setPenPreviewPoint({ x: snapCoord(constrained.x), y: snapCoord(constrained.y) });
            setPreviewAngleDeg(constrained.angleDeg);
          }
          return;
        }

        if (e.key === 'Escape') {
          e.preventDefault();
          if (activeTool !== 'select') {
            setActiveTool('select');
            setPenPreviewPoint(null);
            setIsHoveringCloseTarget(false);
            setPreviewAngleDeg(null);
            return;
          }
          onClose?.();
          return;
        }

        if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          onClose?.();
          return;
        }

        // Arrow-key micro-nudging of selected anchors (1px, or 10px with Shift)
        if (
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          selectedPointIndices.length > 0 &&
          (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
        ) {
          e.preventDefault();
          e.stopPropagation();
          const step = e.shiftKey ? 10 : 1;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          pushHistorySnapshot(path);
          const nudged = path.points.map((pt, idx) =>
            selectedPointIndices.includes(idx) ? { ...pt, x: pt.x + dx, y: pt.y + dy } : pt
          );
          onUpdate({ ...path, points: nudged });
          return;
        }

        if (
          e.key === 'Backspace' &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          activeTool === 'pen' &&
          path.points.length > 0 &&
          selectedPointIndices.length === 0
        ) {
          e.preventDefault();
          pushHistorySnapshot(path);
          onUpdate({ ...path, points: path.points.slice(0, -1) });
          return;
        }

        if (
          (e.key === 'Delete' || e.key === 'Backspace') &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          selectedPointIndices.length > 0
        ) {
          e.preventDefault();
          const newPoints = path.points.filter((_, i) => !selectedPointIndices.includes(i));
          if (newPoints.length >= 2) {
            pushHistorySnapshot(path);
            onUpdate({ ...path, points: newPoints });
            onSelectPoint([]);
          }
          return;
        }

        // Ignore single-letter tool shortcuts whenever Ctrl/Cmd/Alt modifiers are held
        if (e.ctrlKey || e.metaKey || e.altKey) {
          return;
        }

        // V to switch to Select mode
        if (e.key === 'v' || e.key === 'V') {
          e.preventDefault();
          setActiveTool('select');
          setPenPreviewPoint(null);
          setIsHoveringCloseTarget(false);
          setPreviewAngleDeg(null);
          return;
        }

        // T to toggle smooth/corner on selected anchors
        if (e.key === 't' || e.key === 'T') {
          if (selectedPointIndices.length > 0) {
            e.preventDefault();
            pushHistorySnapshot(path);
            const newPoints = [...path.points];
            selectedPointIndices.forEach((idx) => {
              const pt = newPoints[idx];
              if (!pt) {
                return;
              }
              const newType: PointMode = pt.type === 'smooth' ? 'corner' : 'smooth';
              newPoints[idx] = {
                ...pt,
                type: newType,
                ...(newType === 'corner' ? { handleIn: undefined, handleOut: undefined } : {}),
              };
            });
            onUpdate({ ...path, points: newPoints });
          }
          return;
        }

        // P to toggle pen tool
        if (e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          setActiveTool((prev) => (prev === 'pen' ? 'select' : 'pen'));
          setPenPreviewPoint(null);
          setIsHoveringCloseTarget(false);
          setPreviewAngleDeg(null);
          return;
        }

        // A to toggle add point mode
        if (e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          setActiveTool((prev) => (prev === 'add' ? 'select' : 'add'));
          return;
        }

        // C to close/open path while pen is active
        if ((e.key === 'c' || e.key === 'C') && activeTool === 'pen' && path.points.length >= 2) {
          e.preventDefault();
          pushHistorySnapshot(path);
          onUpdate({ ...path, isClosed: !path.isClosed });
          return;
        }

        // G to toggle grid snap
        if (e.key === 'g' || e.key === 'G') {
          e.preventDefault();
          setPenOptions((prev) => ({ ...prev, snapToGrid: !prev.snapToGrid }));
        }
      };

      const handleKeyUp = (e: KeyboardEvent) => {
        if (e.code === 'Space' || e.key === ' ') {
          isSpaceDownRef.current = false;
          setIsLocalSpaceDown(false);
          return;
        }
        if ((e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && activeTool === 'pen') {
          const raw = lastRawPreviewRef.current;
          if (raw && !isHoveringCloseTarget) {
            setPenPreviewPoint({ x: snapCoord(raw.x), y: snapCoord(raw.y) });
            setPreviewAngleDeg(null);
          }
        }
      };

      const handleBlur = () => {
        isSpaceDownRef.current = false;
        setIsLocalSpaceDown(false);
      };

      window.addEventListener('keydown', handleKeyDown, true);
      window.addEventListener('keyup', handleKeyUp);
      window.addEventListener('blur', handleBlur);
      return () => {
        window.removeEventListener('keydown', handleKeyDown, true);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('blur', handleBlur);
      };
    }, [
      path,
      selectedPointIndices,
      onSelectPoint,
      onUpdate,
      onClose,
      activeTool,
      isHoveringCloseTarget,
      snapCoord,
      pushHistorySnapshot,
      handleUndo,
      handleRedo,
    ]);

    // PEN TOOL: Close path cleanly on start anchor (zero duplicate point, optional drag to curve closing tangent)
    const closePathOnFirstAnchor = useCallback(
      (e: React.MouseEvent) => {
        if (activeTool !== 'pen' || path.points.length < 2 || path.isClosed) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();

        pushHistorySnapshot(path);
        const startX = e.clientX;
        const startY = e.clientY;
        const origFirst = path.points[0]!;
        const closedPoints = [...path.points];
        onUpdate({ ...path, points: closedPoints, isClosed: true });
        onSelectPoint([0]);
        setPenPreviewPoint(null);
        setIsHoveringCloseTarget(false);
        setPreviewAngleDeg(null);
        isDrawingCurveRef.current = true;
        setIsDrawingCurve(true);

        const handleMouseMove = (moveEvent: MouseEvent) => {
          const dxRaw = (moveEvent.clientX - startX) / zoom;
          const dyRaw = (moveEvent.clientY - startY) / zoom;
          const vec = moveEvent.shiftKey ? constrainHandleTo45Deg(dxRaw, dyRaw) : { x: dxRaw, y: dyRaw };
          const dx = snapCoord(vec.x);
          const dy = snapCoord(vec.y);

          if (Math.abs(dx) > 1 * s || Math.abs(dy) > 1 * s) {
            const nextPoints = [...closedPoints];
            if (moveEvent.altKey) {
              // Alt while closing breaks handleIn independently into a cusp without disturbing handleOut
              nextPoints[0] = {
                ...origFirst,
                type: 'corner',
                handleIn: { x: -dx || 0, y: -dy || 0 },
                handleOut: origFirst.handleOut ? { ...origFirst.handleOut } : undefined,
              };
            } else {
              nextPoints[0] = {
                ...origFirst,
                type: 'smooth',
                handleOut: { x: dx || 0, y: dy || 0 },
                handleIn: { x: -dx || 0, y: -dy || 0 },
              };
            }
            onUpdate({ ...path, points: nextPoints, isClosed: true });
          }
        };

        const handleMouseUp = () => {
          isDrawingCurveRef.current = false;
          setIsDrawingCurve(false);
          setActiveTool('select');
          document.removeEventListener('mousemove', handleMouseMove);
          document.removeEventListener('mouseup', handleMouseUp);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
      },
      [activeTool, path, zoom, s, snapCoord, onUpdate, onSelectPoint, pushHistorySnapshot]
    );

    // PEN TOOL: Click + drag to place anchor / pull Bezier handles
    // (Shift = 45-deg lock, Alt = break handle cusp, Space mid-drag = reposition anchor live)
    const handlePenMouseDown = useCallback(
      (e: React.MouseEvent) => {
        if (activeTool !== 'pen' || isSpacePanning || isSpaceDownRef.current) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();

        const { x: rawX, y: rawY } = clientToWorld(e.clientX, e.clientY);

        // 1) Clicking near the start anchor closes the path cleanly — NEVER append a duplicate point
        if (
          !path.isClosed &&
          path.points.length >= 2 &&
          isWithinCloseRadius({ x: rawX, y: rawY }, path.points[0]!, zoom)
        ) {
          closePathOnFirstAnchor(e);
          return;
        }

        // 2) Clicking directly on the last placed anchor retracts its outgoing handle to start a sharp straight segment
        if (path.points.length >= 1) {
          const lastIdx = path.points.length - 1;
          const lastPt = path.points[lastIdx]!;
          if (isWithinCloseRadius({ x: rawX, y: rawY }, lastPt, zoom, 8) && lastPt.handleOut) {
            pushHistorySnapshot(path);
            const updated = [...path.points];
            updated[lastIdx] = {
              ...lastPt,
              type: 'corner',
              handleOut: undefined,
            };
            onUpdate({ ...path, points: updated });
            onSelectPoint([lastIdx]);
            return;
          }
        }

        // 3) Shift constrains the newly placed segment to exact 45-degree increments from the previous anchor
        let targetX = rawX;
        let targetY = rawY;
        if (e.shiftKey && path.points.length > 0) {
          const prevPt = path.points[path.points.length - 1]!;
          const constrained = constrainPointTo45Deg(prevPt, { x: rawX, y: rawY });
          targetX = constrained.x;
          targetY = constrained.y;
        }

        let clickX = snapCoord(targetX);
        let clickY = snapCoord(targetY);

        const SNAP_DIST = 5 / zoom;
        let snappedToExternal = false;

        // Snap to endpoints of other vector paths when not Shift-constrained
        if (!e.shiftKey) {
          const endpoints = getAllPathEndpoints();
          for (const ep of endpoints) {
            const dx = rawX - ep.x;
            const dy = rawY - ep.y;
            if (Math.hypot(dx, dy) < SNAP_DIST) {
              clickX = ep.x;
              clickY = ep.y;
              snappedToExternal = true;
              setSnapTarget({ x: ep.x, y: ep.y });
              break;
            }
          }
        }
        if (!snappedToExternal) {
          setSnapTarget(null);
        }

        pushHistorySnapshot(path);

        let anchorX = clickX;
        let anchorY = clickY;
        let handleOriginX = e.clientX;
        let handleOriginY = e.clientY;
        let lastClientX = e.clientX;
        let lastClientY = e.clientY;

        const newPoint: VectorPoint = {
          id: `pt_${Date.now()}_${crypto.randomUUID().substring(0, 4)}`,
          x: anchorX,
          y: anchorY,
          type: 'corner',
        };

        const newPoints = [...path.points, newPoint];
        const newIdx = newPoints.length - 1;
        onUpdate({ ...path, points: newPoints });
        onSelectPoint([newIdx]);
        isDrawingCurveRef.current = true;
        setIsDrawingCurve(true);

        let frozenHandleIn: { x: number; y: number } | undefined;
        let currentPoint: VectorPoint = { ...newPoint };

        const handleMouseMove = (moveEvent: MouseEvent) => {
          const stepClientX = moveEvent.clientX - lastClientX;
          const stepClientY = moveEvent.clientY - lastClientY;
          lastClientX = moveEvent.clientX;
          lastClientY = moveEvent.clientY;

          // Spacebar mid-drag: reposition the anchor cleanly while keeping pulled handles intact
          if (isSpaceDownRef.current) {
            anchorX += stepClientX / zoom;
            anchorY += stepClientY / zoom;
            handleOriginX += stepClientX;
            handleOriginY += stepClientY;
            currentPoint = {
              ...currentPoint,
              x: snapCoord(anchorX),
              y: snapCoord(anchorY),
            };
            const updatedPoints = [...newPoints];
            updatedPoints[newIdx] = currentPoint;
            onUpdate({ ...path, points: updatedPoints });
            return;
          }

          const dxRaw = (moveEvent.clientX - handleOriginX) / zoom;
          const dyRaw = (moveEvent.clientY - handleOriginY) / zoom;
          const vec = moveEvent.shiftKey ? constrainHandleTo45Deg(dxRaw, dyRaw) : { x: dxRaw, y: dyRaw };
          const dx = snapCoord(vec.x);
          const dy = snapCoord(vec.y);

          if (Math.abs(dx) > 1 * s || Math.abs(dy) > 1 * s) {
            const updatedPoints = [...newPoints];
            if (moveEvent.altKey) {
              // Alt mid-pull breaks the outgoing handle independently into a sharp cusp while keeping handleIn intact
              currentPoint = {
                ...currentPoint,
                x: snapCoord(anchorX),
                y: snapCoord(anchorY),
                type: 'corner',
                handleIn: frozenHandleIn,
                handleOut: { x: dx || 0, y: dy || 0 },
              };
            } else {
              frozenHandleIn = { x: -dx || 0, y: -dy || 0 };
              currentPoint = {
                ...currentPoint,
                x: snapCoord(anchorX),
                y: snapCoord(anchorY),
                type: 'smooth',
                handleOut: { x: dx || 0, y: dy || 0 },
                handleIn: frozenHandleIn,
              };
            }
            updatedPoints[newIdx] = currentPoint;
            onUpdate({ ...path, points: updatedPoints });
          }
        };

        const handleMouseUp = () => {
          isDrawingCurveRef.current = false;
          setIsDrawingCurve(false);
          document.removeEventListener('mousemove', handleMouseMove);
          document.removeEventListener('mouseup', handleMouseUp);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
      },
      [
        activeTool,
        isSpacePanning,
        path,
        zoom,
        onUpdate,
        onSelectPoint,
        s,
        snapCoord,
        getAllPathEndpoints,
        closePathOnFirstAnchor,
        clientToWorld,
        pushHistorySnapshot,
      ]
    );

    // PEN TOOL: Live rubber-band preview on mouse move (Shift = 45-deg lock, hover start anchor = close ring)
    const handlePenPreviewMove = useCallback(
      (e: React.MouseEvent) => {
        if (activeTool !== 'pen' || path.points.length === 0 || path.isClosed) {
          setPenPreviewPoint(null);
          setIsHoveringCloseTarget(false);
          setPreviewAngleDeg(null);
          setSnapTarget(null);
          lastRawPreviewRef.current = null;
          return;
        }
        const { x: rawX, y: rawY } = clientToWorld(e.clientX, e.clientY);
        lastRawPreviewRef.current = { x: rawX, y: rawY };

        // 1) Check close-path snap ring on first anchor
        if (path.points.length >= 2 && isWithinCloseRadius({ x: rawX, y: rawY }, path.points[0]!, zoom)) {
          const first = path.points[0]!;
          setIsHoveringCloseTarget(true);
          setPreviewAngleDeg(null);
          setSnapTarget(null);
          setPenPreviewPoint({ x: first.x, y: first.y });
          return;
        }
        setIsHoveringCloseTarget(false);

        // 2) Shift constrains rubber-band preview cleanly to 45-degree increments
        if (e.shiftKey) {
          const lastPt = path.points[path.points.length - 1]!;
          const constrained = constrainPointTo45Deg(lastPt, { x: rawX, y: rawY });
          setSnapTarget(null);
          setPreviewAngleDeg(constrained.angleDeg);
          setPenPreviewPoint({ x: snapCoord(constrained.x), y: snapCoord(constrained.y) });
          return;
        }

        setPreviewAngleDeg(null);
        let px = snapCoord(rawX);
        let py = snapCoord(rawY);
        let foundSnap = false;
        const SNAP_DIST = 5 / zoom;

        // Check other path endpoints for snapping
        const endpoints = getAllPathEndpoints();
        for (const ep of endpoints) {
          if (Math.hypot(rawX - ep.x, rawY - ep.y) < SNAP_DIST) {
            px = ep.x;
            py = ep.y;
            setSnapTarget({ x: ep.x, y: ep.y });
            foundSnap = true;
            break;
          }
        }

        if (!foundSnap) {
          setSnapTarget(null);
        }

        setPenPreviewPoint({ x: px, y: py });
      },
      [activeTool, path.points, path.isClosed, zoom, snapCoord, getAllPathEndpoints, clientToWorld]
    );

    // REMOVE POINT TOOL: click to delete
    const handleRemovePointClick = useCallback(
      (e: React.MouseEvent, index: number) => {
        if (activeTool !== 'remove') {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const newPoints = path.points.filter((_, i) => i !== index);
        if (newPoints.length >= 1) {
          pushHistorySnapshot(path);
          onUpdate({ ...path, points: newPoints });
          onSelectPoint([]);
        }
      },
      [activeTool, path, onUpdate, onSelectPoint, pushHistorySnapshot]
    );

    // ==================================
    // POINT DRAGGING
    // ==================================
    const handlePointMouseDown = useCallback(
      (e: React.MouseEvent, index: number) => {
        // In pen mode, clicking (or Alt+dragging) the first anchor closes the path cleanly (no duplicate point)
        if (
          activeTool === 'pen' &&
          !penOptions.convertAnchorMode &&
          index === 0 &&
          path.points.length >= 2 &&
          !path.isClosed
        ) {
          closePathOnFirstAnchor(e);
          return;
        }

        // Convert anchor mode (or Alt+Click in select/pen mode): toggle smooth <-> corner cleanly
        if (penOptions.convertAnchorMode || (e.altKey && (activeTool === 'select' || activeTool === 'pen'))) {
          e.preventDefault();
          e.stopPropagation();
          const pt = path.points[index];
          if (!pt) {
            return;
          }

          pushHistorySnapshot(path);
          const newType: PointMode = pt.type === 'corner' ? 'smooth' : pt.type === 'smooth' ? 'symmetric' : 'corner';
          const newPoints = [...path.points];
          const newPt = { ...pt, type: newType };

          if (newType === 'corner') {
            newPt.handleIn = undefined;
            newPt.handleOut = undefined;
          } else if ((newType === 'smooth' || newType === 'symmetric') && !pt.handleIn && !pt.handleOut) {
            const prev = path.points[(index - 1 + path.points.length) % path.points.length]!;
            const next = path.points[(index + 1) % path.points.length]!;
            const dx = (next.x - prev.x) * 0.25;
            const dy = (next.y - prev.y) * 0.25;
            newPt.handleIn = { x: -dx || 0, y: -dy || 0 };
            newPt.handleOut = { x: dx || 0, y: dy || 0 };
          }

          newPoints[index] = newPt;
          onUpdate({ ...path, points: newPoints });
          return;
        }

        if (activeTool === 'remove') {
          handleRemovePointClick(e, index);
          return;
        }

        // In pen mode, clicking the last anchor retracts its outgoing handle to turn a sharp corner
        if (activeTool === 'pen' && index === path.points.length - 1 && path.points[index]?.handleOut) {
          e.preventDefault();
          e.stopPropagation();
          pushHistorySnapshot(path);
          const updated = [...path.points];
          updated[index] = {
            ...updated[index]!,
            type: 'corner',
            handleOut: undefined,
          };
          onUpdate({ ...path, points: updated });
          return;
        }

        if (activeTool !== 'select') {
          return;
        }

        e.preventDefault();
        e.stopPropagation();
        isDraggingRef.current = true;
        setIsDragging(true);

        if (e.shiftKey) {
          const newSel = selectedPointIndices.includes(index)
            ? selectedPointIndices.filter((i) => i !== index)
            : [...selectedPointIndices, index];
          onSelectPoint(newSel);
        } else if (!selectedPointIndices.includes(index)) {
          onSelectPoint([index]);
        }

        pushHistorySnapshot(path);
        const pointsBefore = path.points.map((p) => ({ ...p }));
        const startX = e.clientX;
        const startY = e.clientY;
        const indicesToMove = selectedPointIndices.includes(index) ? selectedPointIndices : [index];
        let didMove = false;

        const handleMouseMove = (moveEvent: MouseEvent) => {
          const dxRaw = (moveEvent.clientX - startX) / zoom;
          const dyRaw = (moveEvent.clientY - startY) / zoom;
          if (!didMove && Math.hypot(dxRaw, dyRaw) < 0.25) {
            return;
          }
          didMove = true;
          const delta = moveEvent.shiftKey ? constrainHandleTo45Deg(dxRaw, dyRaw) : { x: dxRaw, y: dyRaw };

          const newPoints = path.points.map((p, i) => {
            if (indicesToMove.includes(i)) {
              const orig = pointsBefore[i]!;
              return {
                ...p,
                x: snapCoord(orig.x + delta.x),
                y: snapCoord(orig.y + delta.y),
              };
            }
            return p;
          });
          onUpdate({ ...path, points: newPoints });
        };

        const handleMouseUp = () => {
          isDraggingRef.current = false;
          setIsDragging(false);
          if (!didMove) {
            discardLastSnapshot();
          }
          document.removeEventListener('mousemove', handleMouseMove);
          document.removeEventListener('mouseup', handleMouseUp);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
      },
      [
        path,
        zoom,
        selectedPointIndices,
        onSelectPoint,
        onUpdate,
        activeTool,
        penOptions.convertAnchorMode,
        handleRemovePointClick,
        closePathOnFirstAnchor,
        snapCoord,
        pushHistorySnapshot,
        discardLastSnapshot,
      ]
    );

    // ==================================
    // HANDLE DRAGGING (Bezier curves — Alt breaks into sharp cusp, Shift locks 45 deg)
    // ==================================
    const handleHandleMouseDown = useCallback(
      (e: React.MouseEvent, pointIndex: number, handleType: 'in' | 'out') => {
        e.preventDefault();
        e.stopPropagation();
        isDraggingRef.current = true;
        setIsDragging(true);

        pushHistorySnapshot(path);
        const startX = e.clientX;
        const startY = e.clientY;
        const origPoint = path.points[pointIndex]!;
        const origHandle = handleType === 'in' ? origPoint.handleIn : origPoint.handleOut;
        const origX = origHandle?.x ?? 0;
        const origY = origHandle?.y ?? 0;
        const startedWithAlt = e.altKey;
        let didMove = false;

        const handleMouseMove = (moveEvent: MouseEvent) => {
          const dxRaw = (moveEvent.clientX - startX) / zoom;
          const dyRaw = (moveEvent.clientY - startY) / zoom;
          if (!didMove && Math.hypot(dxRaw, dyRaw) < 0.25) {
            return;
          }
          didMove = true;
          const breakTangent = Boolean(moveEvent.altKey || startedWithAlt);

          const updatedPoint = updatePointHandle(
            origPoint,
            handleType,
            { x: origX + dxRaw, y: origY + dyRaw },
            {
              breakTangent,
              constrain45: moveEvent.shiftKey,
              snapFn: snapCoord,
            }
          );

          const newPoints = [...path.points];
          newPoints[pointIndex] = updatedPoint;
          onUpdate({ ...path, points: newPoints });
        };

        const handleMouseUp = () => {
          isDraggingRef.current = false;
          setIsDragging(false);
          if (!didMove) {
            discardLastSnapshot();
          }
          document.removeEventListener('mousemove', handleMouseMove);
          document.removeEventListener('mouseup', handleMouseUp);
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
      },
      [path, zoom, onUpdate, snapCoord, pushHistorySnapshot, discardLastSnapshot]
    );

    // ==================================
    // DOUBLE-CLICK to toggle point type
    // ==================================
    const handlePointDoubleClick = useCallback(
      (e: React.MouseEvent, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        const pt = path.points[index]!;
        pushHistorySnapshot(path);
        const newType: PointMode = pt.type === 'corner' ? 'smooth' : pt.type === 'smooth' ? 'symmetric' : 'corner';

        const newPoints = [...path.points];
        const newPt = { ...pt, type: newType };

        if (newType === 'corner') {
          newPt.handleIn = undefined;
          newPt.handleOut = undefined;
        } else if ((newType === 'smooth' || newType === 'symmetric') && !pt.handleIn && !pt.handleOut) {
          const prev = path.points[(index - 1 + path.points.length) % path.points.length]!;
          const next = path.points[(index + 1) % path.points.length]!;
          const dx = (next.x - prev.x) * 0.25;
          const dy = (next.y - prev.y) * 0.25;
          newPt.handleIn = { x: -dx || 0, y: -dy || 0 };
          newPt.handleOut = { x: dx || 0, y: dy || 0 };
        }

        newPoints[index] = newPt;
        onUpdate({ ...path, points: newPoints });
      },
      [path, onUpdate, pushHistorySnapshot]
    );

    // ==================================
    // CLICK ON PATH SEGMENT to insert point with exact De Casteljau Bezier subdivision
    // ==================================
    const handlePathClick = useCallback(
      (e: React.MouseEvent, segIndex: number) => {
        if (isDragging || activeTool === 'pen') {
          return;
        }
        e.preventDefault();
        e.stopPropagation();

        const target = clientToWorld(e.clientX, e.clientY);
        const result = insertPointIntoPathSegment(
          path,
          segIndex,
          target,
          `pt_${Date.now()}_${crypto.randomUUID().substring(0, 4)}`
        );
        if (result.insertedIndex >= 0) {
          pushHistorySnapshot(path);
          onUpdate(result.path);
          onSelectPoint([result.insertedIndex]);
        }
      },
      [path, onUpdate, onSelectPoint, isDragging, activeTool, clientToWorld, pushHistorySnapshot]
    );

    const handleSegmentHoverMove = useCallback(
      (e: React.MouseEvent, segIndex: number) => {
        const n = path.points.length;
        if (n < 2) {
          return;
        }
        const prev = path.points[segIndex];
        const next = path.points[(segIndex + 1) % n];
        if (!prev || !next) {
          return;
        }
        const target = clientToWorld(e.clientX, e.clientY);
        const closest = findClosestPointOnSegment(prev, next, target);
        setHoveredSegment({ index: segIndex, point: closest.point });
      },
      [path.points, clientToWorld]
    );

    // ==================================
    // TOOLBAR ACTIONS
    // ==================================
    const setPointType = useCallback(
      (type: PointMode) => {
        if (selectedPointIndices.length === 0) {
          return;
        }
        pushHistorySnapshot(path);
        const newPoints = [...path.points];
        selectedPointIndices.forEach((idx) => {
          const pt = newPoints[idx];
          if (!pt) {
            return;
          }
          const newPt: VectorPoint = { ...pt, type };

          if (type === 'corner') {
            newPt.handleIn = undefined;
            newPt.handleOut = undefined;
          } else if (!pt.handleIn && !pt.handleOut) {
            const prev = path.points[(idx - 1 + path.points.length) % path.points.length]!;
            const next = path.points[(idx + 1) % path.points.length]!;
            const dx = (next.x - prev.x) * 0.25;
            const dy = (next.y - prev.y) * 0.25;
            newPt.handleIn = { x: -dx || 0, y: -dy || 0 };
            newPt.handleOut = { x: dx || 0, y: dy || 0 };
          }

          newPoints[idx] = newPt;
        });
        onUpdate({ ...path, points: newPoints });
      },
      [path, selectedPointIndices, onUpdate, pushHistorySnapshot]
    );

    const deleteSelectedPoints = useCallback(() => {
      if (selectedPointIndices.length === 0) {
        return;
      }
      const newPoints = path.points.filter((_, i) => !selectedPointIndices.includes(i));
      if (newPoints.length >= 2) {
        pushHistorySnapshot(path);
        onUpdate({ ...path, points: newPoints });
        onSelectPoint([]);
      }
    }, [path, selectedPointIndices, onUpdate, onSelectPoint, pushHistorySnapshot]);

    const toggleClosed = useCallback(() => {
      if (path.points.length < 2) {
        return;
      }
      pushHistorySnapshot(path);
      onUpdate({ ...path, isClosed: !path.isClosed });
    }, [path, onUpdate, pushHistorySnapshot]);

    // Reverse path direction
    const reversePath = useCallback(() => {
      if (path.points.length < 2) {
        return;
      }
      pushHistorySnapshot(path);
      const reversed = [...path.points].reverse().map((pt) => ({
        ...pt,
        handleIn: pt.handleOut ? { x: pt.handleOut.x, y: pt.handleOut.y } : undefined,
        handleOut: pt.handleIn ? { x: pt.handleIn.x, y: pt.handleIn.y } : undefined,
      }));
      onUpdate({ ...path, points: reversed });
      onSelectPoint([]);
    }, [path, onUpdate, onSelectPoint, pushHistorySnapshot]);

    const handlePenToolbarUpdate = useCallback(
      (opts: Partial<PenToolOptions>) => {
        setPenOptions((prev) => ({ ...prev, ...opts }));
        if (typeof opts.isClosed === 'boolean' && opts.isClosed !== path.isClosed && path.points.length >= 2) {
          pushHistorySnapshot(path);
          onUpdate({ ...path, isClosed: opts.isClosed });
        }
      },
      [path, onUpdate, pushHistorySnapshot]
    );

    // ==================================
    // BUILD SVG PATH STRING
    // ==================================
    const buildPathD = () => {
      if (path.points.length < 2) {
        return '';
      }
      let d = '';
      const pts = path.points;

      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i]!;
        if (i === 0) {
          d += `M ${pt.x} ${pt.y}`;
        } else {
          const prev = pts[i - 1]!;
          const cp1x = prev.x + (prev.handleOut?.x ?? 0);
          const cp1y = prev.y + (prev.handleOut?.y ?? 0);
          const cp2x = pt.x + (pt.handleIn?.x ?? 0);
          const cp2y = pt.y + (pt.handleIn?.y ?? 0);

          if (prev.handleOut || pt.handleIn) {
            d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${pt.x} ${pt.y}`;
          } else {
            d += ` L ${pt.x} ${pt.y}`;
          }
        }
      }

      if (path.isClosed && pts.length >= 2) {
        const last = pts[pts.length - 1]!;
        const first = pts[0]!;
        const cp1x = last.x + (last.handleOut?.x ?? 0);
        const cp1y = last.y + (last.handleOut?.y ?? 0);
        const cp2x = first.x + (first.handleIn?.x ?? 0);
        const cp2y = first.y + (first.handleIn?.y ?? 0);

        if (last.handleOut || first.handleIn) {
          d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${first.x} ${first.y}`;
        }
        d += ' Z';
      }
      return d;
    };

    const pathD = buildPathD();
    const segmentCount =
      path.isClosed && path.points.length >= 2 ? path.points.length : Math.max(0, path.points.length - 1);
    const passThroughForPan = (isSpacePanning || isLocalSpaceDown) && !isDrawingCurve && !isDragging;

    const getCursorStyle = (): string => {
      if (passThroughForPan) {
        return 'grab';
      }
      if (penOptions.convertAnchorMode) {
        return 'pointer';
      }
      if (activeTool === 'pen' && isHoveringCloseTarget) {
        return 'pointer';
      }
      switch (activeTool) {
        case 'pen':
          return 'crosshair';
        case 'add':
          return 'copy';
        case 'remove':
          return 'not-allowed';
        default:
          return 'default';
      }
    };

    return (
      <>
        {/* Full-viewport click-away / pen placement layer (passes through cleanly during Spacebar Hand-Pan) */}
        <div
          ref={surfaceRef}
          data-testid="pen-click-surface"
          className={`absolute inset-0 z-[90] ${passThroughForPan ? 'pointer-events-none' : 'pointer-events-auto'}`}
          style={{ cursor: getCursorStyle() }}
          onMouseDown={(e) => {
            if (passThroughForPan) {
              return;
            }
            if ((e.target as Element).closest('.path-editor-overlay')) {
              return;
            }
            if (activeTool === 'pen') {
              handlePenMouseDown(e);
              return;
            }
            onClose?.();
          }}
          onMouseMove={activeTool === 'pen' && !passThroughForPan ? handlePenPreviewMove : undefined}
        />

        {/* World-space SVG stage (tracks canvas pan & zoom 1:1 while keeping toolbars crisp in viewport space) */}
        <div
          data-testid="pen-world-stage"
          className="absolute inset-0 z-[95] pointer-events-none"
          style={{
            transform: `translate(var(--pan-x, ${panOffset.x}px), var(--pan-y, ${panOffset.y}px)) scale(var(--zoom, ${zoom}))`,
            transformOrigin: '0 0',
          }}
        >
          <svg
            ref={svgRef}
            className="w-full h-full pointer-events-none path-editor-overlay"
            style={{ width: '100%', height: '100%', overflow: 'visible', cursor: getCursorStyle() }}
          >
            <defs>
              <linearGradient id="handleGrad" x1="0%" y1="0%" x2="100%">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#3b82f6" />
              </linearGradient>
              <linearGradient id="penPreviewGrad" x1="0%" y1="0%" x2="100%">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#a855f7" stopOpacity="0.45" />
              </linearGradient>
              <filter id="pointGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur in="SourceAlpha" stdDeviation={2 * s} result="blur" />
                <feFlood floodColor="#a855f7" floodOpacity="0.6" result="color" />
                <feComposite in="color" in2="blur" operator="in" result="glow" />
                <feMerge>
                  <feMergeNode in="glow" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="penGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur in="SourceAlpha" stdDeviation={3 * s} result="blur" />
                <feFlood floodColor="#22d3ee" floodOpacity="0.7" result="color" />
                <feComposite in="color" in2="blur" operator="in" result="glow" />
                <feMerge>
                  <feMergeNode in="glow" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Live styled path fill/stroke preview matching PenToolbar options */}
            {pathD && (penOptions.hasFill || penOptions.hasStroke) && (
              <path
                data-testid="pen-styled-preview"
                d={pathD}
                fill={penOptions.hasFill ? penOptions.fillColor : 'none'}
                fillOpacity={penOptions.hasFill ? 0.35 : 0}
                stroke={penOptions.hasStroke ? penOptions.strokeColor : 'none'}
                strokeWidth={penOptions.hasStroke ? penOptions.strokeWidth : 0}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ pointerEvents: 'none' }}
              />
            )}

            {/* The actual path outline guide */}
            <path
              d={pathD}
              fill="none"
              stroke="#a855f7"
              strokeWidth={strokeW}
              strokeDasharray={`${4 * s} ${3 * s}`}
              opacity={0.75}
              style={{ pointerEvents: 'none' }}
            />

            {/* Pen tool: Live curved rubber-band preview from last anchor to cursor (or start close anchor) */}
            {activeTool === 'pen' &&
              (penOptions.showPreview || isHoveringCloseTarget) &&
              penPreviewPoint &&
              path.points.length > 0 &&
              !path.isClosed &&
              !isDrawingCurve && (
                <>
                  {(() => {
                    const lastPt = path.points[path.points.length - 1]!;
                    const closingPt = isHoveringCloseTarget ? path.points[0]! : null;
                    const previewD = buildRubberBandPathD(lastPt, penPreviewPoint, closingPt);
                    return (
                      <path
                        data-testid="pen-rubber-band"
                        d={previewD}
                        fill="none"
                        stroke={isHoveringCloseTarget || previewAngleDeg !== null ? '#22d3ee' : 'url(#penPreviewGrad)'}
                        strokeWidth={isHoveringCloseTarget ? strokeW * 1.4 : strokeW}
                        strokeDasharray={isHoveringCloseTarget ? undefined : `${3 * s} ${3 * s}`}
                        opacity={isHoveringCloseTarget ? 0.95 : 0.75}
                        style={{ pointerEvents: 'none' }}
                      />
                    );
                  })()}

                  {/* Preview cursor dot */}
                  {!isHoveringCloseTarget && (
                    <circle
                      cx={penPreviewPoint.x}
                      cy={penPreviewPoint.y}
                      r={pointRadius * 0.7}
                      fill="#22d3ee"
                      opacity={0.65}
                      filter="url(#penGlow)"
                      style={{ pointerEvents: 'none' }}
                    />
                  )}

                  {/* Subtle 45-degree Shift angle readout next to preview cursor */}
                  {previewAngleDeg !== null && !isHoveringCloseTarget && (
                    <text
                      data-testid="pen-angle-badge"
                      x={penPreviewPoint.x + 12 * s}
                      y={penPreviewPoint.y - 8 * s}
                      fontSize={10 * s}
                      fill="#22d3ee"
                      fontFamily="monospace"
                      fontWeight={700}
                      style={{ pointerEvents: 'none' }}
                    >
                      {previewAngleDeg}°
                    </text>
                  )}

                  {/* Prominent closed-ring indicator when hovering the start anchor */}
                  {isHoveringCloseTarget && path.points.length >= 2 && (
                    <g data-testid="pen-close-ring" style={{ pointerEvents: 'none' }}>
                      <circle
                        cx={path.points[0]!.x}
                        cy={path.points[0]!.y}
                        r={pointRadius * 2.4}
                        fill="rgba(34, 211, 238, 0.16)"
                        stroke="#22d3ee"
                        strokeWidth={strokeW * 1.8}
                      />
                      <circle
                        cx={path.points[0]!.x + pointRadius * 2.2}
                        cy={path.points[0]!.y - pointRadius * 2.2}
                        r={pointRadius * 0.75}
                        fill="#0f172a"
                        stroke="#22d3ee"
                        strokeWidth={strokeW * 1.2}
                      />
                    </g>
                  )}

                  {/* Snap indicator for other path endpoints */}
                  {snapTarget && (
                    <g style={{ pointerEvents: 'none' }}>
                      <circle
                        cx={snapTarget.x}
                        cy={snapTarget.y}
                        r={pointRadius * 2.5}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth={strokeW * 1.5}
                        opacity={0.9}
                      />
                      <circle cx={snapTarget.x} cy={snapTarget.y} r={pointRadius * 0.5} fill="#fbbf24" opacity={0.8} />
                    </g>
                  )}
                </>
              )}

            {/* Invisible hit targets for ALL path segments (including closing segment when path.isClosed) */}
            {Array.from({ length: segmentCount }, (_, segIndex) => {
              const prev = path.points[segIndex]!;
              const pt = path.points[(segIndex + 1) % path.points.length]!;
              const cp1x = prev.x + (prev.handleOut?.x ?? 0);
              const cp1y = prev.y + (prev.handleOut?.y ?? 0);
              const cp2x = pt.x + (pt.handleIn?.x ?? 0);
              const cp2y = pt.y + (pt.handleIn?.y ?? 0);

              const segD =
                prev.handleOut || pt.handleIn
                  ? `M ${prev.x} ${prev.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${pt.x} ${pt.y}`
                  : `M ${prev.x} ${prev.y} L ${pt.x} ${pt.y}`;

              const isHoveredSeg = hoveredSegment?.index === segIndex;

              return (
                <g key={`seg-${segIndex}`}>
                  {isHoveredSeg && (
                    <path
                      d={segD}
                      fill="none"
                      stroke="#a855f7"
                      strokeWidth={3 * s}
                      opacity={0.4}
                      style={{ pointerEvents: 'none' }}
                    />
                  )}
                  <path
                    data-segment-index={segIndex}
                    d={segD}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={hitAreaSize}
                    style={{
                      pointerEvents:
                        !passThroughForPan && (activeTool === 'select' || activeTool === 'add') ? 'stroke' : 'none',
                      cursor: 'copy',
                    }}
                    onMouseEnter={(e) => handleSegmentHoverMove(e, segIndex)}
                    onMouseMove={(e) => handleSegmentHoverMove(e, segIndex)}
                    onMouseLeave={() => setHoveredSegment(null)}
                    onClick={(e) => handlePathClick(e, segIndex)}
                  />
                  {isHoveredSeg && hoveredSegment && (
                    <circle
                      data-testid="pen-segment-insert-dot"
                      cx={hoveredSegment.point.x}
                      cy={hoveredSegment.point.y}
                      r={handleRadius}
                      fill="#a855f7"
                      stroke="white"
                      strokeWidth={s}
                      opacity={0.9}
                      style={{ pointerEvents: 'none' }}
                    />
                  )}
                </g>
              );
            })}

            {/* Handle stems and handle dots */}
            {path.points.map((pt, i) => {
              const isSelected = selectedPointIndices.includes(i);
              const isHovered = hoveredPointIndex === i;
              if (!isSelected && !isHovered) {
                return null;
              }

              return (
                <g key={`handles-${i}`}>
                  {pt.handleIn && (
                    <>
                      <line
                        x1={pt.x}
                        y1={pt.y}
                        x2={pt.x + pt.handleIn.x}
                        y2={pt.y + pt.handleIn.y}
                        stroke="url(#handleGrad)"
                        strokeWidth={s}
                        opacity={0.75}
                        style={{ pointerEvents: 'none' }}
                      />
                      <circle
                        data-handle-type="in"
                        data-point-index={i}
                        cx={pt.x + pt.handleIn.x}
                        cy={pt.y + pt.handleIn.y}
                        r={handleRadius}
                        fill="#3b82f6"
                        stroke="white"
                        strokeWidth={s}
                        style={{ pointerEvents: passThroughForPan ? 'none' : 'all', cursor: 'grab' }}
                        onMouseDown={(e) => handleHandleMouseDown(e, i, 'in')}
                      />
                    </>
                  )}
                  {pt.handleOut && (
                    <>
                      <line
                        x1={pt.x}
                        y1={pt.y}
                        x2={pt.x + pt.handleOut.x}
                        y2={pt.y + pt.handleOut.y}
                        stroke="url(#handleGrad)"
                        strokeWidth={s}
                        opacity={0.75}
                        style={{ pointerEvents: 'none' }}
                      />
                      <circle
                        data-handle-type="out"
                        data-point-index={i}
                        cx={pt.x + pt.handleOut.x}
                        cy={pt.y + pt.handleOut.y}
                        r={handleRadius}
                        fill="#a855f7"
                        stroke="white"
                        strokeWidth={s}
                        style={{ pointerEvents: passThroughForPan ? 'none' : 'all', cursor: 'grab' }}
                        onMouseDown={(e) => handleHandleMouseDown(e, i, 'out')}
                      />
                    </>
                  )}
                </g>
              );
            })}

            {/* Anchor points */}
            {path.points.map((pt, i) => {
              const isSelected = selectedPointIndices.includes(i);
              const isHovered = hoveredPointIndex === i;
              const isCorner = pt.type === 'corner' || !pt.type;
              const isFirstInPen = activeTool === 'pen' && i === 0 && path.points.length >= 2 && !path.isClosed;

              return (
                <g key={`pt-${i}`}>
                  {isSelected && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={pointRadius * 1.8}
                      fill="none"
                      stroke="#a855f7"
                      strokeWidth={s * 0.5}
                      opacity={0.4}
                      style={{ pointerEvents: 'none' }}
                    />
                  )}

                  {isFirstInPen && !isHoveringCloseTarget && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={pointRadius * 2}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth={strokeW}
                      strokeDasharray={`${2 * s} ${2 * s}`}
                      opacity={0.55}
                      style={{ pointerEvents: 'none' }}
                    />
                  )}

                  {isCorner ? (
                    <rect
                      data-anchor-index={i}
                      x={pt.x - pointRadius * 0.8}
                      y={pt.y - pointRadius * 0.8}
                      width={pointRadius * 1.6}
                      height={pointRadius * 1.6}
                      rx={s}
                      fill={isSelected ? '#a855f7' : isHovered ? '#c084fc' : '#1e1e2e'}
                      stroke={isSelected ? 'white' : activeTool === 'remove' ? '#ef4444' : '#a855f7'}
                      strokeWidth={strokeW}
                      filter={isSelected ? 'url(#pointGlow)' : undefined}
                      style={{
                        pointerEvents: passThroughForPan ? 'none' : 'all',
                        cursor: activeTool === 'remove' ? 'not-allowed' : 'pointer',
                      }}
                      onMouseDown={(e) => handlePointMouseDown(e, i)}
                      onDoubleClick={(e) => handlePointDoubleClick(e, i)}
                      onMouseEnter={() => {
                        setHoveredPointIndex(i);
                        if (isFirstInPen) {
                          setIsHoveringCloseTarget(true);
                          setPenPreviewPoint({ x: pt.x, y: pt.y });
                        }
                      }}
                      onMouseLeave={() => {
                        setHoveredPointIndex(null);
                        if (i === 0) {
                          setIsHoveringCloseTarget(false);
                        }
                      }}
                    />
                  ) : (
                    <circle
                      data-anchor-index={i}
                      cx={pt.x}
                      cy={pt.y}
                      r={pointRadius}
                      fill={isSelected ? '#a855f7' : isHovered ? '#c084fc' : '#1e1e2e'}
                      stroke={isSelected ? 'white' : activeTool === 'remove' ? '#ef4444' : '#a855f7'}
                      strokeWidth={strokeW}
                      filter={isSelected ? 'url(#pointGlow)' : undefined}
                      style={{
                        pointerEvents: passThroughForPan ? 'none' : 'all',
                        cursor: activeTool === 'remove' ? 'not-allowed' : 'pointer',
                      }}
                      onMouseDown={(e) => handlePointMouseDown(e, i)}
                      onDoubleClick={(e) => handlePointDoubleClick(e, i)}
                      onMouseEnter={() => {
                        setHoveredPointIndex(i);
                        if (isFirstInPen) {
                          setIsHoveringCloseTarget(true);
                          setPenPreviewPoint({ x: pt.x, y: pt.y });
                        }
                      }}
                      onMouseLeave={() => {
                        setHoveredPointIndex(null);
                        if (i === 0) {
                          setIsHoveringCloseTarget(false);
                        }
                      }}
                    />
                  )}

                  {isSelected && (
                    <text
                      x={pt.x}
                      y={pt.y - pointRadius * 2.5}
                      textAnchor="middle"
                      fontSize={9 * s}
                      fill="#c084fc"
                      fontFamily="Inter, sans-serif"
                      fontWeight={600}
                      style={{ pointerEvents: 'none' }}
                    >
                      {i}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Viewport-Space Floating Mini Toolbar (never zooms or pans off-screen) */}
        {showPenToolbar && (
          <div
            data-testid="pen-mini-toolbar"
            className="absolute z-[100] path-editor-overlay left-1/2 -translate-x-1/2"
            style={{
              bottom: '24px',
              pointerEvents: 'auto',
            }}
          >
            <div
              className="flex items-center gap-1 px-3 py-2 rounded-xl"
              style={{
                background: 'rgba(14, 19, 24, 0.92)',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(168, 85, 247, 0.25)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(168,85,247,0.1) inset',
              }}
            >
              <ToolbarBtn
                icon={<Icons.MousePointer2 className="w-4 h-4" />}
                label="Select (V)"
                active={activeTool === 'select'}
                onClick={() => {
                  setActiveTool('select');
                  setPenPreviewPoint(null);
                  setIsHoveringCloseTarget(false);
                }}
              />
              <ToolbarBtn
                icon={<Icons.PenTool className="w-4 h-4" />}
                label="Pen Tool (P)"
                active={activeTool === 'pen'}
                onClick={() => {
                  setActiveTool(activeTool === 'pen' ? 'select' : 'pen');
                  setPenPreviewPoint(null);
                  setIsHoveringCloseTarget(false);
                }}
                accent={activeTool === 'pen'}
              />
              <ToolbarBtn
                icon={<Icons.Minus className="w-4 h-4" />}
                label="Remove Point"
                active={activeTool === 'remove'}
                onClick={() => setActiveTool(activeTool === 'remove' ? 'select' : 'remove')}
                danger={activeTool === 'remove'}
              />

              <div className="w-px h-5 bg-gray-700 mx-1" />

              <ToolbarBtn
                icon={<Icons.Undo className="w-4 h-4" />}
                label="Undo (Ctrl+Z)"
                onClick={handleUndo}
                disabled={historyCounts.past === 0}
              />
              <ToolbarBtn
                icon={<Icons.Redo className="w-4 h-4" />}
                label="Redo (Ctrl+Shift+Z)"
                onClick={handleRedo}
                disabled={historyCounts.future === 0}
              />

              <div className="w-px h-5 bg-gray-700 mx-1" />

              <ToolbarBtn
                icon={<Icons.Square className="w-4 h-4" />}
                label="Corner"
                active={
                  selectedPointIndices.length > 0 &&
                  selectedPointIndices.every((i) => path.points[i]?.type === 'corner' || !path.points[i]?.type)
                }
                onClick={() => setPointType('corner')}
              />
              <ToolbarBtn
                icon={<Icons.Circle className="w-4 h-4" />}
                label="Smooth"
                active={
                  selectedPointIndices.length > 0 &&
                  selectedPointIndices.every((i) => path.points[i]?.type === 'smooth')
                }
                onClick={() => setPointType('smooth')}
              />
              <ToolbarBtn
                icon={<Icons.CircleDot className="w-4 h-4" />}
                label="Symmetric"
                active={
                  selectedPointIndices.length > 0 &&
                  selectedPointIndices.every((i) => path.points[i]?.type === 'symmetric')
                }
                onClick={() => setPointType('symmetric')}
              />

              <div className="w-px h-5 bg-gray-700 mx-1" />

              <ToolbarBtn
                icon={path.isClosed ? <Icons.Unlock className="w-4 h-4" /> : <Icons.Lock className="w-4 h-4" />}
                label={path.isClosed ? 'Open Path' : 'Close Path'}
                active={path.isClosed}
                onClick={toggleClosed}
              />
              <ToolbarBtn icon={<Icons.RefreshCw className="w-4 h-4" />} label="Reverse" onClick={reversePath} />

              <div className="w-px h-5 bg-gray-700 mx-1" />

              <ToolbarBtn
                icon={<Icons.Trash className="w-4 h-4" />}
                label="Delete Points"
                onClick={deleteSelectedPoints}
                disabled={selectedPointIndices.length === 0}
                danger
              />

              <ToolbarBtn icon={<Icons.Check className="w-4 h-4" />} label="Done" onClick={() => onClose?.()} accent />

              <div
                className="ml-1 px-2 py-0.5 rounded-md text-[8px] font-bold"
                style={{
                  background: activeTool === 'pen' ? 'rgba(34,211,238,0.15)' : 'rgba(168,85,247,0.1)',
                  color: activeTool === 'pen' ? '#22d3ee' : '#9ca3af',
                }}
              >
                {path.points.length} pts
              </div>
            </div>
          </div>
        )}

        {/* Viewport-Space Enhanced Pen Tool Options Toolbar */}
        {activeTool === 'pen' && showPenToolbar && (
          <div className="path-editor-overlay pointer-events-auto">
            <PenToolbar
              options={{ ...penOptions, isClosed: path.isClosed }}
              onUpdateOptions={handlePenToolbarUpdate}
              onClose={() => setShowPenToolbar(false)}
            />
          </div>
        )}
      </>
    );
  }
);

interface ToolbarBtnProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  accent?: boolean;
}

const ToolbarBtn: React.FC<ToolbarBtnProps> = ({
  icon,
  label,
  onClick,
  active = false,
  disabled = false,
  danger = false,
  accent = false,
}) => (
  <button
    onClick={onClick}
    disabled={disabled}
    title={label}
    className="relative group"
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '32px',
      height: '32px',
      borderRadius: '8px',
      border: 'none',
      cursor: disabled ? 'not-allowed' : 'pointer',
      fontSize: '14px',
      fontWeight: 600,
      transition: 'all 0.15s ease',
      background: accent
        ? 'linear-gradient(135deg, #a855f7, #6366f1)'
        : active
          ? 'rgba(168, 85, 247, 0.25)'
          : danger && active
            ? 'rgba(239, 68, 68, 0.2)'
            : 'transparent',
      color: disabled ? '#555' : danger ? '#ef4444' : accent ? 'white' : active ? '#c084fc' : '#9ca3af',
      opacity: disabled ? 0.4 : 1,
    }}
    onMouseEnter={(e) => {
      if (!disabled) {
        (e.target as HTMLElement).style.background = accent
          ? 'linear-gradient(135deg, #b973f8, #818cf8)'
          : danger
            ? 'rgba(239, 68, 68, 0.15)'
            : 'rgba(168, 85, 247, 0.15)';
      }
    }}
    onMouseLeave={(e) => {
      (e.target as HTMLElement).style.background = accent
        ? 'linear-gradient(135deg, #a855f7, #6366f1)'
        : active
          ? 'rgba(168, 85, 247, 0.25)'
          : 'transparent';
    }}
  >
    {icon}
    <span
      className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs text-white px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
      style={{ background: '#1a1a2e', border: '1px solid #333', fontSize: '10px' }}
    >
      {label}
    </span>
  </button>
);

export default PathEditorOverlay;
PathEditorOverlay.displayName = 'PathEditorOverlay';
