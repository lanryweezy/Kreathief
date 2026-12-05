import React from 'react';
import { Layer, TextLayer, ShapeLayer, ImageLayer, AdjustmentLayer } from '../types';
import { ImageLayerItem, ShapeLayerItem, TextLayerItem, AdjustmentLayerItem } from './canvas/LayerItems';

interface StaticLayerRendererProps {
  layers: Layer[];
  scale: number;
  width?: number | string;
  height?: number | string;
}

/**
 * A lightweight, non-interactive version of CanvasLayerRenderer.
 * Used for displaying agent-generated variants in smaller cards and for DOM export.
 */
export const StaticLayerRenderer: React.FC<StaticLayerRendererProps> = ({
  layers,
  scale,
  width = '100%',
  height = '100%',
}) => {
  const layerMap = React.useMemo(() => {
    const map = new Map<string, Layer>();
    for (const l of layers) {
      map.set(l.id, l);
    }
    return map;
  }, [layers]);

  const referencedMaskIds = React.useMemo(() => {
    const ids = new Set<string>();
    for (const l of layers) {
      if ((l as any).maskLayerId) {
        ids.add((l as any).maskLayerId);
      }
    }
    return ids;
  }, [layers]);

  const isHiddenByAncestor = (layer: Layer): boolean => {
    const visited = new Set<string>([layer.id]);
    let parentId = layer.groupId;
    while (parentId && !visited.has(parentId)) {
      visited.add(parentId);
      const parent = layerMap.get(parentId);
      if (!parent) {
        break;
      }
      if (parent.visible === false) {
        return true;
      }
      parentId = parent.groupId;
    }
    return false;
  };

  const getEffectiveOpacity = (layer: Layer): number => {
    let opacity = layer.opacity ?? 1;
    const visited = new Set<string>([layer.id]);
    let parentId = layer.groupId;
    while (parentId && !visited.has(parentId)) {
      visited.add(parentId);
      const parent = layerMap.get(parentId);
      if (!parent) {
        break;
      }
      opacity *= parent.opacity ?? 1;
      parentId = parent.groupId;
    }
    return opacity;
  };

  return (
    <div
      className="relative pointer-events-none overflow-hidden"
      style={{
        transform: `scale(${scale})`,
        transformOrigin: 'top left',
        width,
        height,
      }}
    >
      {layers.map((l, idx) => {
        if (
          l.visible === false ||
          isHiddenByAncestor(l) ||
          l.isMasking ||
          referencedMaskIds.has(l.id) ||
          l.type === 'group' ||
          (l as any).isGroup
        ) {
          return null;
        }

        const zIndex = typeof (l as any).zIndex === 'number' ? (l as any).zIndex : idx + 1;
        const effectiveOpacity = getEffectiveOpacity(l);
        const layerWithZIndex = { ...l, zIndex, opacity: effectiveOpacity };

        if (l.type === 'adjustment') {
          return (
            <AdjustmentLayerItem
              key={l.id}
              layer={layerWithZIndex as AdjustmentLayer}
              isSelected={false}
              isHovered={false}
              onPointerDown={() => {}}
              onResize={() => {}}
              onRotate={() => {}}
              onContextMenu={() => {}}
            />
          );
        }

        if (l.type === 'image') {
          return (
            <ImageLayerItem
              key={l.id}
              layer={layerWithZIndex as ImageLayer}
              isSelected={false}
              isHovered={false}
              onPointerDown={() => {}}
              onResize={() => {}}
              onRotate={() => {}}
              onContextMenu={() => {}}
            />
          );
        }

        if (l.type === 'text') {
          return (
            <TextLayerItem
              key={l.id}
              layer={layerWithZIndex as TextLayer}
              isSelected={false}
              isHovered={false}
              onPointerDown={() => {}}
              onResize={() => {}}
              onRotate={() => {}}
              onContextMenu={() => {}}
              onDoubleClick={() => {}}
            />
          );
        }

        return (
          <ShapeLayerItem
            key={l.id}
            layer={layerWithZIndex as ShapeLayer}
            isSelected={false}
            isHovered={false}
            onPointerDown={() => {}}
            onResize={() => {}}
            onRotate={() => {}}
            onContextMenu={() => {}}
            onDoubleClick={() => {}}
            zoom={1}
          />
        );
      })}
    </div>
  );
};
