import React from 'react';
import { TextLayer, Layer, AnimationSettings } from '../types';
import { CanvasLayerItemWrapper } from './CanvasLayerItemWrapper';

const MAX_DOM_LAYERS = 300;
const EMPTY_SELECTED_IDS: string[] = [];
const noopLayerAction = () => {};

interface CanvasLayerRendererProps {
  layers: Layer[];
  effectiveLayers: Layer[];
  selectedLayerId: string | null;
  selectedLayerIds: string[];
  hoveredLayerId: string | null;
  setHoveredLayerId: (id: string | null) => void;
  setLayerRef: (id: string, el: HTMLDivElement | null) => void;
  handleMouseDownLayer: (e: React.MouseEvent | React.PointerEvent, layer: Layer) => void;
  handleResizeStart: (e: React.MouseEvent, layer: Layer, handle: any) => void;
  handleRotateStart: (e: React.MouseEvent, layer: Layer) => void;
  handleContextMenu: (e: React.MouseEvent, layerId: string) => void;
  handleTextDoubleClick: (e: React.MouseEvent, layer: any) => boolean | void;
  handleDropShape: (e: React.DragEvent, layerId: string) => void;
  onDoubleClickLayer?: (layer: Layer) => void;
  editingTextId: string | null;
  textEditRef: React.RefObject<HTMLDivElement>;
  finishEditingText: () => void;
  editingPathId: string | null;
  onUpdatePath: (id: string, changes: Partial<Layer>) => void;
  zoom: number;
  isInteracting?: boolean;
  previewAnimation?: AnimationSettings;
  viewportBounds: { x: number; y: number; width: number; height: number } | null;
  interactionPreviewUpdates?: Record<string, Partial<Layer>>;
  isAltCloneDragging?: boolean;
}

const isLayerVisible = (
  layer: Layer,
  viewport: { x: number; y: number; width: number; height: number } | null,
  zoom: number,
  selectedSet: ReadonlySet<string>
) => {
  if (!viewport || viewport.width === 0 || viewport.height === 0) {
    return true;
  }

  if (selectedSet.has(layer.id) || layer.type === 'adjustment') {
    return true;
  }

  const buffer = Math.min(1000, 200 / Math.max(0.1, zoom));
  const lw = layer.width || 0;
  const lh = layer.height || 0;

  const isGroup = (layer as any).isGroup;
  const checkBuffer = isGroup ? buffer * 5 : buffer;

  return (
    layer.x + lw > viewport.x - checkBuffer &&
    layer.x < viewport.x + viewport.width + checkBuffer &&
    layer.y + lh > viewport.y - checkBuffer &&
    layer.y < viewport.y + viewport.height + checkBuffer
  );
};

const distanceToViewportCenter = (
  layer: Layer,
  viewport: { x: number; y: number; width: number; height: number }
): number => {
  const cx = viewport.x + viewport.width / 2;
  const cy = viewport.y + viewport.height / 2;
  const lw = layer.width || 0;
  const lh = layer.height || 0;
  const lx = layer.x + lw / 2;
  const ly = layer.y + lh / 2;
  const dx = lx - cx;
  const dy = ly - cy;
  return dx * dx + dy * dy;
};

export const CanvasLayerRenderer: React.FC<CanvasLayerRendererProps> = React.memo(
  ({
    layers,
    effectiveLayers,
    selectedLayerId,
    selectedLayerIds,
    hoveredLayerId,
    setHoveredLayerId,
    setLayerRef,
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
    editingPathId,
    onUpdatePath,
    zoom,
    previewAnimation,
    viewportBounds,
    isInteracting,
    interactionPreviewUpdates,
    isAltCloneDragging = false,
  }) => {
    const layerMasks = React.useMemo(() => {
      const masks = new Map<string, Layer>();
      if (!layers) {
        return masks;
      }
      for (let i = 1; i < layers.length; i++) {
        const potentialMask = layers[i - 1];
        if (potentialMask && potentialMask.isMasking) {
          masks.set(layers[i].id, potentialMask);
        }
      }
      return masks;
    }, [layers]);

    const groupChildrenMap = React.useMemo(() => {
      const map = new Map<string, Layer[]>();
      if (!layers) {
        return map;
      }
      for (const l of layers) {
        if (l.groupId && l.visible !== false) {
          const arr = map.get(l.groupId);
          if (arr) {
            arr.push(l);
          } else {
            map.set(l.groupId, [l]);
          }
        }
      }
      return map;
    }, [layers]);

    const { layerMap, layerIndexMap } = React.useMemo(() => {
      const map = new Map<string, Layer>();
      const indexMap = new Map<string, number>();
      if (!layers) {
        return { layerMap: map, layerIndexMap: indexMap };
      }
      for (let i = 0; i < layers.length; i++) {
        const l = layers[i]!;
        map.set(l.id, l);
        indexMap.set(l.id, i);
      }
      return { layerMap: map, layerIndexMap: indexMap };
    }, [layers]);

    const selectedSet = React.useMemo(() => {
      const set = new Set(selectedLayerIds);
      if (selectedLayerId) {
        set.add(selectedLayerId);
      }
      return set;
    }, [selectedLayerIds, selectedLayerId]);

    // Split viewport filtering (independent of hoveredLayerId) from MAX_DOM_LAYERS capping
    // so pointer hover never re-filters the layer list on standard (<300 layer) artboards.
    // Only defer rendering of a layer with groupId when its parent group container actually
    // exists in layerMap; otherwise orphan/logical groupIds (e.g. AI CTA groups) would vanish
    // from the live canvas while remaining visible in StaticLayerRenderer (QA-BUG-006).
    const filteredLayers = React.useMemo(() => {
      return effectiveLayers.filter((l) => {
        if (l.groupId && layerMap.has(l.groupId)) {
          return false;
        }
        if (l.visible === false) {
          return false;
        }
        if (!isLayerVisible(l, viewportBounds, zoom, selectedSet)) {
          return false;
        }
        return true;
      });
    }, [effectiveLayers, layerMap, viewportBounds, zoom, selectedSet]);

    const visibleLayers = React.useMemo(() => {
      if (filteredLayers.length <= MAX_DOM_LAYERS) {
        return filteredLayers;
      }

      const prioritized: Layer[] = [];
      const candidates: Layer[] = [];

      for (const l of filteredLayers) {
        if (selectedSet.has(l.id) || l.id === hoveredLayerId || l.type === 'adjustment') {
          prioritized.push(l);
        } else {
          candidates.push(l);
        }
      }

      if (viewportBounds) {
        candidates.sort(
          (a, b) => distanceToViewportCenter(a, viewportBounds) - distanceToViewportCenter(b, viewportBounds)
        );
      }

      const remaining = MAX_DOM_LAYERS - prioritized.length;
      return [...prioritized, ...candidates.slice(0, Math.max(0, remaining))];
    }, [filteredLayers, viewportBounds, selectedSet, hoveredLayerId]);

    const renderLayerNode = (
      l: Layer,
      idx: number,
      parentZIndex?: number,
      parentLayer?: Layer,
      options?: { ignorePreview?: boolean; keyPrefix?: string }
    ): React.ReactNode => {
      if (l.isMasking) {
        return null;
      }
      const ignorePreview = Boolean(options?.ignorePreview);
      const keyPrefix = options?.keyPrefix || '';
      const maskLayer = layerMasks.get(l.id);
      const children = groupChildrenMap.get(l.id);
      const layerIndex = layerIndexMap.get(l.id);
      const zIndex =
        typeof (l as any).zIndex === 'number'
          ? (l as any).zIndex
          : parentZIndex !== undefined
            ? parentZIndex
            : layerIndex !== undefined
              ? layerIndex + 1
              : idx + 1;

      // Preserve `l` referential identity! Pass preview & parent offset separately so React.memo
      // on unaffected layers short-circuits in O(1) on hover, selection, and drag frames.
      const previewUpdate = ignorePreview ? undefined : interactionPreviewUpdates?.[l.id];
      const parentPreview = !ignorePreview && parentLayer ? interactionPreviewUpdates?.[parentLayer.id] : undefined;
      const parentOffsetX = parentLayer ? (parentPreview?.x ?? parentLayer.x) : 0;
      const parentOffsetY = parentLayer ? (parentPreview?.y ?? parentLayer.y) : 0;

      const parentHasPreview = Boolean(parentLayer && interactionPreviewUpdates?.[parentLayer.id]);
      const showStationaryOrigin =
        isAltCloneDragging && !ignorePreview && Boolean(interactionPreviewUpdates?.[l.id]) && !parentHasPreview;

      const renderedNode = (
        <CanvasLayerItemWrapper
          key={`${keyPrefix}${l.id}`}
          layer={l}
          zIndex={zIndex}
          parentOffsetX={parentOffsetX}
          parentOffsetY={parentOffsetY}
          previewUpdate={previewUpdate}
          allLayers={layers}
          layerMap={layerMap}
          maskLayerOverride={maskLayer}
          selectedLayerId={ignorePreview ? null : selectedLayerId}
          selectedLayerIds={ignorePreview ? EMPTY_SELECTED_IDS : selectedLayerIds}
          hoveredLayerId={ignorePreview ? null : hoveredLayerId}
          setHoveredLayerId={ignorePreview ? noopLayerAction : setHoveredLayerId}
          setLayerRef={ignorePreview ? noopLayerAction : setLayerRef}
          handleMouseDownLayer={ignorePreview ? noopLayerAction : handleMouseDownLayer}
          handleResizeStart={ignorePreview ? noopLayerAction : handleResizeStart}
          handleRotateStart={ignorePreview ? noopLayerAction : handleRotateStart}
          handleContextMenu={ignorePreview ? noopLayerAction : handleContextMenu}
          handleTextDoubleClick={ignorePreview ? noopLayerAction : handleTextDoubleClick}
          handleDropShape={ignorePreview ? noopLayerAction : handleDropShape}
          onDoubleClickLayer={ignorePreview ? undefined : onDoubleClickLayer}
          editingTextId={ignorePreview ? null : editingTextId}
          textEditRef={textEditRef}
          finishEditingText={finishEditingText}
          editingPathId={ignorePreview ? null : editingPathId}
          onUpdatePath={ignorePreview ? noopLayerAction : onUpdatePath}
          zoom={zoom}
          isInteracting={isInteracting}
          previewAnimation={previewAnimation}
        >
          {children && children.length > 0
            ? children.map((child, cIdx) => renderLayerNode(child, cIdx, zIndex, l, options))
            : undefined}
        </CanvasLayerItemWrapper>
      );

      if (showStationaryOrigin) {
        return (
          <React.Fragment key={`alt-pair-${l.id}`}>
            <div data-alt-clone-origin={l.id} className="contents pointer-events-none">
              {renderLayerNode(l, idx, parentZIndex, parentLayer, {
                ignorePreview: true,
                keyPrefix: 'alt-origin-',
              })}
            </div>
            {renderedNode}
          </React.Fragment>
        );
      }

      return renderedNode;
    };

    return <>{visibleLayers.map((l, idx) => renderLayerNode(l, idx))}</>;
  }
);
CanvasLayerRenderer.displayName = 'CanvasLayerRenderer';
