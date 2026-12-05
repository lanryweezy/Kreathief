import React from 'react';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { Layer } from '../../types';

interface SmartSnapProps {
  layers: Layer[];
  selectedIds: string[];
  zoom: number;
  interactionPreviewUpdates?: Record<string, Partial<Layer>>;
  artboardOffset?: { x: number; y: number };
}

interface SnapIndicator {
  type: 'vertical' | 'horizontal';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label?: string;
}

export const SmartSnap: React.FC<SmartSnapProps> = React.memo(
  ({ layers, selectedIds, zoom, interactionPreviewUpdates, artboardOffset = { x: 0, y: 0 } }) => {
    const { snapToGrid, snapToObjects } = useStore(
      useShallow((state) => ({ snapToGrid: state.snapToGrid, snapToObjects: state.snapToObjects }))
    );

    const hasPreview = Boolean(interactionPreviewUpdates && Object.keys(interactionPreviewUpdates).length > 0);
    const selectedSet = new Set(selectedIds);
    const selectedLayers: Layer[] = [];
    const otherLayers: Layer[] = [];

    for (const rawLayer of layers) {
      const preview = hasPreview ? interactionPreviewUpdates?.[rawLayer.id] : undefined;
      const layer = preview ? ({ ...rawLayer, ...preview } as Layer) : rawLayer;
      if (selectedSet.has(layer.id)) {
        selectedLayers.push(layer);
      } else if (!layer.locked && layer.visible !== false) {
        otherLayers.push(layer);
      }
    }

    if (selectedLayers.length === 0 || (!snapToGrid && !snapToObjects)) {
      return null;
    }

    const indicators: SnapIndicator[] = [];
    const safeZoom = Math.max(0.1, zoom || 1);
    const threshold = 5 / safeZoom;

    if (selectedLayers.length >= 1 && otherLayers.length >= 1) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let isValid = true;
      for (let i = 0; i < selectedLayers.length; i++) {
        const l = selectedLayers[i]!;
        const xw = l.x + (l.width || 0);
        const yh = l.y + (l.height || 0);
        if (!Number.isFinite(l.x) || !Number.isFinite(l.y) || !Number.isFinite(xw) || !Number.isFinite(yh)) {
          isValid = false;
          break;
        }
        if (l.x < minX) {
          minX = l.x;
        }
        if (l.y < minY) {
          minY = l.y;
        }
        if (xw > maxX) {
          maxX = xw;
        }
        if (yh > maxY) {
          maxY = yh;
        }
      }

      if (!isValid) {
        return null;
      }

      const bounds = {
        left: minX,
        right: maxX,
        top: minY,
        bottom: maxY,
        centerX: (minX + maxX) / 2,
        centerY: (minY + maxY) / 2,
      };

      otherLayers.forEach((layer) => {
        const lb = {
          left: layer.x,
          right: layer.x + (layer.width || 0),
          top: layer.y,
          bottom: layer.y + (layer.height || 0),
          centerX: layer.x + (layer.width || 0) / 2,
          centerY: layer.y + (layer.height || 0) / 2,
        };
        if (Math.abs(bounds.left - lb.left) < threshold) {
          indicators.push({
            type: 'vertical',
            x1: lb.left,
            y1: Math.min(bounds.top, lb.top),
            x2: lb.left,
            y2: Math.max(bounds.bottom, lb.bottom),
            label: 'Align left',
          });
        }
        if (Math.abs(bounds.centerX - lb.centerX) < threshold) {
          indicators.push({
            type: 'vertical',
            x1: lb.centerX,
            y1: Math.min(bounds.top, lb.top),
            x2: lb.centerX,
            y2: Math.max(bounds.bottom, lb.bottom),
            label: 'Align center',
          });
        }
        if (Math.abs(bounds.right - lb.right) < threshold) {
          indicators.push({
            type: 'vertical',
            x1: lb.right,
            y1: Math.min(bounds.top, lb.top),
            x2: lb.right,
            y2: Math.max(bounds.bottom, lb.bottom),
            label: 'Align right',
          });
        }
        if (Math.abs(bounds.top - lb.top) < threshold) {
          indicators.push({
            type: 'horizontal',
            x1: Math.min(bounds.left, lb.left),
            y1: lb.top,
            x2: Math.max(bounds.right, lb.right),
            y2: lb.top,
            label: 'Align top',
          });
        }
        if (Math.abs(bounds.centerY - lb.centerY) < threshold) {
          indicators.push({
            type: 'horizontal',
            x1: Math.min(bounds.left, lb.left),
            y1: lb.centerY,
            x2: Math.max(bounds.right, lb.right),
            y2: lb.centerY,
            label: 'Align middle',
          });
        }
        if (Math.abs(bounds.bottom - lb.bottom) < threshold) {
          indicators.push({
            type: 'horizontal',
            x1: Math.min(bounds.left, lb.left),
            y1: lb.bottom,
            x2: Math.max(bounds.right, lb.right),
            y2: lb.bottom,
            label: 'Align bottom',
          });
        }
      });
    }

    if (selectedLayers.length >= 3 && otherLayers.length === 0) {
      const sorted = [...selectedLayers].sort((a, b) => a.x - b.x);
      const spacing = sorted[1]!.x - (sorted[0]!.x + (sorted[0]!.width || 0));
      const isEqualSpacing = sorted.every(
        (l, i) => i === 0 || Math.abs(l.x - (sorted[i - 1]!.x + (sorted[i - 1]!.width || 0)) - spacing) < 2
      );
      if (isEqualSpacing) {
        const first = sorted[0]!;
        const last = sorted[sorted.length - 1]!;
        indicators.push({
          type: 'horizontal',
          x1: first.x,
          y1: first.y + (first.height || 0) + 10,
          x2: last.x + (last.width || 0),
          y2: last.y + (last.height || 0) + 10,
          label: 'Equal spacing',
        });
      }
    }

    if (indicators.length === 0) {
      return null;
    }

    const ox = artboardOffset.x || 0;
    const oy = artboardOffset.y || 0;

    return (
      <svg
        data-testid="smart-snap-overlay"
        className="absolute inset-0 pointer-events-none z-40"
        style={{ width: '100%', height: '100%', overflow: 'visible' }}
      >
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {indicators.map((ind, i) => (
          <line
            key={i}
            data-snap-type={ind.type}
            data-snap-label={ind.label}
            x1={ind.x1 + ox}
            y1={ind.y1 + oy}
            x2={ind.x2 + ox}
            y2={ind.y2 + oy}
            stroke="#3b82f6"
            strokeWidth={1 / safeZoom}
            filter="url(#glow)"
            opacity="0.85"
          />
        ))}
      </svg>
    );
  }
);

SmartSnap.displayName = 'SmartSnap';
