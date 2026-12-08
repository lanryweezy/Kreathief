import React from 'react';
import { describe, it, expect } from 'vitest';
import { areCanvasLayerWrapperPropsEqual, type CanvasLayerItemWrapperProps } from './CanvasLayerItemWrapper';
import type { ShapeLayer } from '../types';

function makeShapeLayer(id: string): ShapeLayer {
  return {
    id,
    name: id,
    type: 'rectangle',
    x: 10,
    y: 10,
    width: 100,
    height: 100,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#ffffff',
    cornerRadius: 0,
  };
}

function makeProps(layerId: string, overrides: Partial<CanvasLayerItemWrapperProps> = {}): CanvasLayerItemWrapperProps {
  const layer = overrides.layer ?? makeShapeLayer(layerId);
  return {
    layer,
    allLayers: [layer],
    selectedLayerId: null,
    selectedLayerIds: [],
    hoveredLayerId: null,
    setHoveredLayerId: () => {},
    setLayerRef: () => {},
    handleMouseDownLayer: () => {},
    handleResizeStart: () => {},
    handleRotateStart: () => {},
    handleContextMenu: () => {},
    handleTextDoubleClick: () => {},
    handleDropShape: () => {},
    editingTextId: null,
    textEditRef: React.createRef<HTMLDivElement>(),
    finishEditingText: () => {},
    editingPathId: null,
    onUpdatePath: () => {},
    zoom: 1,
    ...overrides,
  };
}

describe('areCanvasLayerWrapperPropsEqual', () => {
  it('skips re-rendering unrelated layers when hover moves between other layers', () => {
    const layer = makeShapeLayer('layer-a');
    const prev = makeProps('layer-a', { layer, hoveredLayerId: 'layer-b' });
    const next = makeProps('layer-a', { layer, hoveredLayerId: 'layer-c' });
    expect(areCanvasLayerWrapperPropsEqual(prev, next)).toBe(true);

    const enterHover = makeProps('layer-a', { layer, hoveredLayerId: 'layer-a' });
    expect(areCanvasLayerWrapperPropsEqual(next, enterHover)).toBe(false);
    expect(areCanvasLayerWrapperPropsEqual(enterHover, next)).toBe(false);
  });

  it('skips re-rendering unrelated layers during text and path editing transitions', () => {
    const layer = makeShapeLayer('layer-a');
    const idle = makeProps('layer-a', { layer });
    const otherTextEdit = makeProps('layer-a', { layer, editingTextId: 'layer-b' });
    const otherPathEdit = makeProps('layer-a', { layer, editingPathId: 'layer-b' });

    expect(areCanvasLayerWrapperPropsEqual(idle, otherTextEdit)).toBe(true);
    expect(areCanvasLayerWrapperPropsEqual(idle, otherPathEdit)).toBe(true);

    expect(areCanvasLayerWrapperPropsEqual(idle, makeProps('layer-a', { layer, editingTextId: 'layer-a' }))).toBe(
      false
    );
    expect(areCanvasLayerWrapperPropsEqual(idle, makeProps('layer-a', { layer, editingPathId: 'layer-a' }))).toBe(
      false
    );
  });

  it('reduces 50-layer hover transition re-renders from 50 layers down to 2 layers (96% reduction)', () => {
    const layers = Array.from({ length: 50 }, (_, idx) => makeShapeLayer(`layer-${idx}`));
    const prevProps = layers.map((l) => makeProps(l.id, { layer: l, allLayers: layers, hoveredLayerId: 'layer-0' }));
    const nextProps = layers.map((l) => makeProps(l.id, { layer: l, allLayers: layers, hoveredLayerId: 'layer-1' }));

    let rerenderCount = 0;
    for (let i = 0; i < layers.length; i++) {
      if (!areCanvasLayerWrapperPropsEqual(prevProps[i], nextProps[i])) {
        rerenderCount++;
      }
    }
    expect(rerenderCount).toBe(2);
  });

  it('still re-renders when layer ref, zoom, interaction flag (on the hovered layer), or own selection changes', () => {
    const layer = makeShapeLayer('layer-a');
    const prev = makeProps('layer-a', { layer });

    expect(areCanvasLayerWrapperPropsEqual(prev, makeProps('layer-a', { layer: { ...layer, x: 20 } }))).toBe(false);
    expect(areCanvasLayerWrapperPropsEqual(prev, makeProps('layer-a', { layer, zoom: 1.5 }))).toBe(false);
    // isInteracting only changes the hover outline, so it only re-renders the hovered layer
    const hovered = makeProps('layer-a', { layer, hoveredLayerId: 'layer-a' });
    expect(
      areCanvasLayerWrapperPropsEqual(
        hovered,
        makeProps('layer-a', { layer, hoveredLayerId: 'layer-a', isInteracting: true })
      )
    ).toBe(false);
    expect(areCanvasLayerWrapperPropsEqual(prev, makeProps('layer-a', { layer, isInteracting: true }))).toBe(true);
    expect(areCanvasLayerWrapperPropsEqual(prev, makeProps('layer-a', { layer, selectedLayerIds: ['layer-a'] }))).toBe(
      false
    );
  });
});
