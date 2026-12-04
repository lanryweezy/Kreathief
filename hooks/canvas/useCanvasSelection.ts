import { useState, useCallback, useRef } from 'react';
import { Artboard } from '../../types';

interface UseCanvasSelectionProps {
  artboards: Artboard[];
  selectedLayerIds?: string[];
  onSelectLayer: (id: string | null) => void;
  setSelectedLayerIds: (ids: string[]) => void;
  zoom: number;
  panOffset: { x: number; y: number };
  viewportRef: React.RefObject<HTMLDivElement>;
}

export interface SelectionBoxState {
  start: { x: number; y: number };
  end: { x: number; y: number };
  isShift: boolean;
}

const MARQUEE_MIN_DRAG_PX = 3;

function areIdListsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

export function computeLayersInSelectionBox(
  artboards: Artboard[],
  x1: number,
  y1: number,
  x2: number,
  y2: number
): string[] {
  const layersInBox: string[] = [];

  for (const artboard of artboards) {
    const abLayers = artboard.layers || [];
    for (const l of abLayers) {
      if (l.locked || l.visible === false || l.isMasking) {
        continue;
      }

      const lw = l.width || 0;
      const lh = l.height || 0;
      const gx = l.x + artboard.x;
      const gy = l.y + artboard.y;

      if (gx < x2 && gx + lw > x1 && gy < y2 && gy + lh > y1) {
        let targetId = l.id;
        let currentLayer = l;
        let ancestorBlocked = false;

        while (currentLayer.groupId) {
          const parent = abLayers.find((p) => p.id === currentLayer.groupId);
          if (!parent) {
            break;
          }
          if (parent.locked || parent.visible === false) {
            ancestorBlocked = true;
            break;
          }
          targetId = parent.id;
          currentLayer = parent;
        }

        if (!ancestorBlocked && !layersInBox.includes(targetId)) {
          layersInBox.push(targetId);
        }
      }
    }
  }

  return layersInBox;
}

export const useCanvasSelection = ({
  artboards,
  selectedLayerIds = [],
  onSelectLayer,
  setSelectedLayerIds,
  zoom,
  panOffset,
  viewportRef,
}: UseCanvasSelectionProps) => {
  const [selectionBox, setSelectionBox] = useState<SelectionBoxState | null>(null);
  const selectionBoxRef = useRef<SelectionBoxState | null>(null);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panOffsetRef = useRef(panOffset);
  panOffsetRef.current = panOffset;
  const artboardsRef = useRef(artboards);
  artboardsRef.current = artboards;
  const selectedLayerIdsRef = useRef(selectedLayerIds);
  selectedLayerIdsRef.current = selectedLayerIds;

  const startScreenRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const initialSelectedIdsRef = useRef<string[]>([]);
  const lastLiveSelectedIdsRef = useRef<string[]>([]);

  const startSelection = useCallback(
    (e: React.MouseEvent | React.PointerEvent) => {
      if ('button' in e && e.button !== 0) {
        return;
      }
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) {
        return;
      }

      const safeZoom = Math.max(zoomRef.current || 1, 0.01);
      const x = (e.clientX - rect.left - panOffsetRef.current.x) / safeZoom;
      const y = (e.clientY - rect.top - panOffsetRef.current.y) / safeZoom;

      startScreenRef.current = { x: e.clientX, y: e.clientY };

      if (e.shiftKey) {
        const snapshot = [...selectedLayerIdsRef.current];
        initialSelectedIdsRef.current = snapshot;
        lastLiveSelectedIdsRef.current = snapshot;
      } else {
        initialSelectedIdsRef.current = [];
        lastLiveSelectedIdsRef.current = [];
        onSelectLayer(null);
      }

      const nextBox: SelectionBoxState = {
        start: { x, y },
        end: { x, y },
        isShift: e.shiftKey,
      };
      selectionBoxRef.current = nextBox;
      setSelectionBox(nextBox);
    },
    [viewportRef, onSelectLayer]
  );

  const updateSelection = useCallback(
    (e: MouseEvent | PointerEvent) => {
      const current = selectionBoxRef.current;
      if (!current) {
        return;
      }
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) {
        return;
      }

      const safeZoom = Math.max(zoomRef.current || 1, 0.01);
      const x = (e.clientX - rect.left - panOffsetRef.current.x) / safeZoom;
      const y = (e.clientY - rect.top - panOffsetRef.current.y) / safeZoom;

      const nextBox: SelectionBoxState = { ...current, end: { x, y } };
      selectionBoxRef.current = nextBox;
      setSelectionBox(nextBox);

      const screenDist = Math.hypot(e.clientX - startScreenRef.current.x, e.clientY - startScreenRef.current.y);
      if (screenDist < MARQUEE_MIN_DRAG_PX) {
        return;
      }

      const x1 = Math.min(nextBox.start.x, x);
      const y1 = Math.min(nextBox.start.y, y);
      const x2 = Math.max(nextBox.start.x, x);
      const y2 = Math.max(nextBox.start.y, y);

      const hits = computeLayersInSelectionBox(artboardsRef.current, x1, y1, x2, y2);
      const nextIds = nextBox.isShift ? Array.from(new Set([...initialSelectedIdsRef.current, ...hits])) : hits;

      if (!areIdListsEqual(nextIds, lastLiveSelectedIdsRef.current)) {
        lastLiveSelectedIdsRef.current = nextIds;
        setSelectedLayerIds(nextIds);
      }
    },
    [viewportRef, setSelectedLayerIds]
  );

  const finalizeSelection = useCallback(
    (currentSelectedIds: string[]) => {
      const currentSelectionBox = selectionBoxRef.current;
      if (!currentSelectionBox) {
        return;
      }

      selectionBoxRef.current = null;
      setSelectionBox(null);

      const x1 = Math.min(currentSelectionBox.start.x, currentSelectionBox.end.x);
      const y1 = Math.min(currentSelectionBox.start.y, currentSelectionBox.end.y);
      const x2 = Math.max(currentSelectionBox.start.x, currentSelectionBox.end.x);
      const y2 = Math.max(currentSelectionBox.start.y, currentSelectionBox.end.y);

      const safeZoom = Math.max(zoomRef.current || 1, 0.01);
      const isDrag =
        Math.abs(currentSelectionBox.start.x - currentSelectionBox.end.x) * safeZoom >= MARQUEE_MIN_DRAG_PX ||
        Math.abs(currentSelectionBox.start.y - currentSelectionBox.end.y) * safeZoom >= MARQUEE_MIN_DRAG_PX;

      if (!isDrag) {
        if (!currentSelectionBox.isShift && currentSelectedIds.length > 0) {
          onSelectLayer(null);
        }
        return;
      }

      const layersInBox = computeLayersInSelectionBox(artboardsRef.current, x1, y1, x2, y2);
      const finalIds = currentSelectionBox.isShift
        ? Array.from(new Set([...initialSelectedIdsRef.current, ...layersInBox]))
        : layersInBox;

      if (finalIds.length > 0) {
        if (!areIdListsEqual(finalIds, lastLiveSelectedIdsRef.current)) {
          lastLiveSelectedIdsRef.current = finalIds;
          setSelectedLayerIds(finalIds);
        }
      } else if (
        !currentSelectionBox.isShift &&
        (lastLiveSelectedIdsRef.current.length > 0 || currentSelectedIds.length > 0)
      ) {
        lastLiveSelectedIdsRef.current = [];
        onSelectLayer(null);
      }
    },
    [onSelectLayer, setSelectedLayerIds]
  );

  return {
    selectionBox,
    setSelectionBox,
    startSelection,
    updateSelection,
    finalizeSelection,
    selectionBoxRef,
  };
};
