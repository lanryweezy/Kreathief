import React, { useRef } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { useTouchGestures } from '../../hooks/useTouchGestures';
import { MobileToolbar } from '../../components/MobileToolbar';
import { useStore } from '../../store/useStore';
import { BrushType } from '../../types';

function createTouchEvent(type: string, coords: Array<{ x: number; y: number }>) {
  const evt = new Event(type, { bubbles: true, cancelable: true }) as any;
  evt.touches = coords.map((pt, idx) => ({
    identifier: idx,
    clientX: pt.x,
    clientY: pt.y,
  }));
  return evt;
}

const TouchHarness: React.FC<{
  onPinchZoom: (scale: number) => void;
  onTwoFingerTap: () => void;
  onThreeFingerTap: () => void;
  tick: number;
}> = ({ onPinchZoom, onTwoFingerTap, onThreeFingerTap, tick }) => {
  const ref = useRef<HTMLDivElement>(null);
  useTouchGestures(ref, {
    enabled: true,
    onPinchZoom: (scale) => onPinchZoom(scale),
    onTwoFingerTap,
    onThreeFingerTap,
  });
  return (
    <div ref={ref} data-testid="touch-stage" data-tick={tick}>
      Stage
    </div>
  );
};

describe('Pillar 7: Speed, Mobile Touch & Quality Infrastructure', () => {
  beforeEach(() => {
    const st = useStore.getState();
    st.setSelectedLayerIds?.([]);
    st.setRefineBrushMode?.('none');
    st.setPenMode?.(false);
    st.setBrushType?.(BrushType.BASIC);
  });

  it('useTouchGestures handles 2-finger tap Undo, 3-finger tap Redo, and smooth pinch-zoom without tearing down listeners on rerender', () => {
    const onPinchZoom = vi.fn();
    const onTwoFingerTap = vi.fn();
    const onThreeFingerTap = vi.fn();

    const { rerender } = render(
      <TouchHarness
        onPinchZoom={onPinchZoom}
        onTwoFingerTap={onTwoFingerTap}
        onThreeFingerTap={onThreeFingerTap}
        tick={0}
      />
    );

    const stage = screen.getByTestId('touch-stage');
    const addSpy = vi.spyOn(stage, 'addEventListener');
    const removeSpy = vi.spyOn(stage, 'removeEventListener');

    // Re-rendering with fresh inline callbacks must NOT detach/reattach touch listeners mid-pinch
    rerender(
      <TouchHarness
        onPinchZoom={onPinchZoom}
        onTwoFingerTap={onTwoFingerTap}
        onThreeFingerTap={onThreeFingerTap}
        tick={1}
      />
    );
    expect(addSpy).not.toHaveBeenCalled();
    expect(removeSpy).not.toHaveBeenCalled();

    // 2-finger tap -> Undo
    stage.dispatchEvent(
      createTouchEvent('touchstart', [
        { x: 100, y: 100 },
        { x: 200, y: 100 },
      ])
    );
    stage.dispatchEvent(createTouchEvent('touchend', []));
    expect(onTwoFingerTap).toHaveBeenCalledTimes(1);

    // 3-finger tap -> Redo
    stage.dispatchEvent(
      createTouchEvent('touchstart', [
        { x: 100, y: 100 },
        { x: 160, y: 100 },
        { x: 220, y: 100 },
      ])
    );
    stage.dispatchEvent(createTouchEvent('touchend', []));
    expect(onThreeFingerTap).toHaveBeenCalledTimes(1);

    // Pinch-zoom spread (distance 100 -> 200 => scale 2.0)
    stage.dispatchEvent(
      createTouchEvent('touchstart', [
        { x: 100, y: 100 },
        { x: 200, y: 100 },
      ])
    );
    stage.dispatchEvent(
      createTouchEvent('touchmove', [
        { x: 50, y: 100 },
        { x: 250, y: 100 },
      ])
    );
    expect(onPinchZoom).toHaveBeenCalledWith(2);
  });

  it('MobileToolbar opens thumb-first bottom-sheet Eraser sliders for both Canvas Stroke Eraser and Image Alpha Eraser', async () => {
    render(<MobileToolbar onAddText={vi.fn()} onAddShape={vi.fn()} onAddImage={vi.fn()} onDraw={vi.fn()} />);

    // 1. Canvas mode -> Stroke Eraser bottom sheet
    fireEvent.click(screen.getByTestId('mobile-eraser-btn'));
    expect(screen.getByTestId('mobile-eraser-sheet')).toBeInTheDocument();
    const strokeSlider = screen.getByTestId('mobile-stroke-eraser-size-slider') as HTMLInputElement;
    fireEvent.change(strokeSlider, { target: { value: '48' } });
    expect(useStore.getState().brushSize).toBe(48);

    fireEvent.click(screen.getByTestId('mobile-eraser-done-btn'));
    expect(useStore.getState().isPenMode).toBe(false);
    await waitFor(() => {
      expect(screen.queryByTestId('mobile-eraser-sheet')).not.toBeInTheDocument();
    });

    // 2. Image layer selected -> Image Alpha Eraser bottom sheet (size, softness, opacity)
    const st = useStore.getState();
    const imgId = 'img_mobile_eraser_test';
    st.setLayers?.([
      {
        id: imgId,
        type: 'image',
        name: 'Portrait',
        src: 'data:image/png;base64,AAAA',
        x: 0,
        y: 0,
        width: 400,
        height: 400,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
      } as any,
    ]);
    st.setSelectedLayerIds?.([imgId]);

    fireEvent.click(screen.getByTestId('mobile-eraser-btn'));
    expect(screen.getByTestId('mobile-eraser-sheet')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('mobile-eraser-size-slider'), { target: { value: '72' } });
    fireEvent.change(screen.getByTestId('mobile-eraser-softness-slider'), { target: { value: '40' } });
    fireEvent.change(screen.getByTestId('mobile-eraser-opacity-slider'), { target: { value: '85' } });

    expect(useStore.getState().refineBrushSize).toBe(72);
    expect(useStore.getState().refineBrushHardness).toBe(60);
    expect(useStore.getState().refineBrushOpacity).toBe(85);
  });

  it('enforces the 4G Fast-Load Bundle Diet Gate inside scripts/check-bundle-budget.mjs and CI workflow', () => {
    const budgetScript = fs.readFileSync(path.resolve(process.cwd(), 'scripts/check-bundle-budget.mjs'), 'utf8');
    expect(budgetScript).toContain('vendor-sentry');
    expect(budgetScript).toContain('vendor-pdf-lib');
    expect(budgetScript).toContain('vendor-pdfjs');
    expect(budgetScript).toContain('lcms-');
    expect(budgetScript).toContain('GlbMeshViewer');

    const ciYaml = fs.readFileSync(path.resolve(process.cwd(), '.github/workflows/ci.yml'), 'utf8');
    expect(ciYaml).toContain('tests/e2e/pillar7-regression-gate.spec.ts');
    expect(ciYaml).toContain('pnpm run check:bundle');
  });
});
