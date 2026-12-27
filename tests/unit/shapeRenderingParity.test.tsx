import React from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ShapeLayerItem } from '../../components/canvas/LayerItems';
import { layerToDesignNode } from '../../services/exportService';
import type { ShapeLayer } from '../../types';

describe('Shape Gradient Scrim & Stroke Rendering Parity (Live Canvas + Export)', () => {
  it('renders offset-based gradient scrims with transparent backgroundColor so photos remain visible', () => {
    const scrimLayer: ShapeLayer = {
      id: 'scrim-1',
      type: 'rectangle',
      name: 'Top Editorial Scrim',
      x: 0,
      y: 0,
      width: 1080,
      height: 360,
      color: '#06070A',
      cornerRadius: 0,
      rotation: 0,
      opacity: 0.72,
      locked: false,
      visible: true,
      gradient: {
        enabled: true,
        type: 'linear',
        angle: 180,
        stops: [
          { offset: 0, color: '#06070A' },
          { offset: 1, color: 'rgba(6,7,10,0)' },
        ],
      } as any,
    };

    const { getByTestId } = render(
      <ShapeLayerItem
        layer={scrimLayer}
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

    const outer = getByTestId('shape-layer-scrim-1');
    const inner = outer.querySelector('.w-full.h-full') as HTMLElement;
    expect(inner).toBeTruthy();
    expect(inner.style.backgroundColor).toBe('transparent');
    expect(inner.style.backgroundImage).toContain('linear-gradient(180deg');
    expect(inner.style.backgroundImage).toContain('0%');
    expect(inner.style.backgroundImage).toContain('100%');
  });

  it('renders object and string strokes cleanly on rectangle shapes and honors enabled=false in canvas and export', () => {
    const goldFrame: ShapeLayer = {
      id: 'frame-gold',
      type: 'rectangle',
      name: 'Gold Border',
      x: 48,
      y: 48,
      width: 984,
      height: 984,
      color: 'transparent',
      cornerRadius: 8,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      stroke: { enabled: true, color: '#D4AF37', width: 2 } as any,
    };

    const { getByTestId, rerender } = render(
      <ShapeLayerItem
        layer={goldFrame}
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

    const inner = getByTestId('shape-layer-frame-gold').querySelector('.w-full.h-full') as HTMLElement;
    expect(inner.style.borderWidth).toBe('2px');
    expect(inner.style.borderStyle).toBe('solid');

    const exportedActive = layerToDesignNode(goldFrame);
    expect(exportedActive.stroke).toBe('#D4AF37');
    expect(exportedActive.strokeWidth).toBe(2);

    const disabledStrokeLayer = {
      ...goldFrame,
      stroke: { enabled: false, color: '#D4AF37', width: 2 } as any,
    };
    rerender(
      <ShapeLayerItem
        layer={disabledStrokeLayer}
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
    const disabledInner = getByTestId('shape-layer-frame-gold').querySelector('.w-full.h-full') as HTMLElement;
    expect(disabledInner.style.borderWidth).toBe('');

    const exportedDisabled = layerToDesignNode(disabledStrokeLayer);
    expect(exportedDisabled.stroke).toBeUndefined();
  });
});
