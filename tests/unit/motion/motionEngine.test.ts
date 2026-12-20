import { describe, it, expect } from 'vitest';
import type { Layer } from '../../../types';
import {
  applyMotionToLayerForCanvas,
  easingToCssTimingFunction,
  evaluateEasing,
  evaluateLayerMotionAtTime,
  getArtboardMotionDuration,
  hasAnyMotion,
  mergeLayerMotionStyle,
  motionStateToCssStyle,
} from '../../../utils/motion/motionEngine';

function makeLayer(overrides: Partial<Layer> = {}): Layer {
  return {
    id: 'layer-1',
    type: 'image',
    name: 'Hero Cutout',
    x: 100,
    y: 200,
    width: 300,
    height: 300,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    src: '/images/test.webp',
    ...overrides,
  } as Layer;
}

describe('Unified Motion Engine (Phase 1)', () => {
  it('evaluates physics easing curves cleanly and maps invalid CSS easings to cubic-bezier', () => {
    expect(evaluateEasing(0, 'spring')).toBe(0);
    expect(evaluateEasing(1, 'spring')).toBe(1);
    expect(evaluateEasing(0.35, 'spring')).toBeGreaterThan(0.95);

    expect(evaluateEasing(0.7, 'back-out')).toBeGreaterThan(1);
    expect(evaluateEasing(1, 'elastic')).toBe(1);
    expect(evaluateEasing(0.5, 'expo-out')).toBeGreaterThan(0.95);
    expect(evaluateEasing(0.5, 'bounce')).toBeGreaterThan(0.5);
    expect(evaluateEasing(0.1, 'glitch')).toBe(0);
    expect(evaluateEasing(1, 'glitch')).toBe(1);

    expect(easingToCssTimingFunction('bounce')).toContain('cubic-bezier(');
    expect(easingToCssTimingFunction('spring')).toContain('cubic-bezier(');
    expect(easingToCssTimingFunction('glitch')).toBe('steps(4, end)');
  });

  it('respects all 4 slide directions and intensity identically for canvas & export', () => {
    const up = makeLayer({
      animation: {
        type: 'slide',
        direction: 'up',
        duration: 1,
        delay: 0,
        easing: 'linear',
        iterationCount: 1,
        intensity: 1.5,
      },
    });
    const down = makeLayer({
      animation: { type: 'slide', direction: 'down', duration: 1, delay: 0, easing: 'linear', iterationCount: 1 },
    });
    const left = makeLayer({
      animation: { type: 'slide', direction: 'left', duration: 1, delay: 0, easing: 'linear', iterationCount: 1 },
    });
    const right = makeLayer({
      animation: { type: 'slide', direction: 'right', duration: 1, delay: 0, easing: 'linear', iterationCount: 1 },
    });

    expect(evaluateLayerMotionAtTime(up, 0.5).dy).toBeGreaterThan(0);
    expect(evaluateLayerMotionAtTime(down, 0.5).dy).toBeLessThan(0);
    expect(evaluateLayerMotionAtTime(left, 0.5).dx).toBeGreaterThan(0);
    expect(evaluateLayerMotionAtTime(right, 0.5).dx).toBeLessThan(0);

    const exported = applyMotionToLayerForCanvas(up, 0.5);
    expect(exported.y).toBeCloseTo(200 + 120 * 1.5 * 0.5, 2);
  });

  it('evaluates 3D flip and SVG motion path with tangent auto-rotation', () => {
    const flipLayer = makeLayer({
      animation: { type: 'flip', duration: 1, delay: 0, easing: 'linear', iterationCount: 1 },
    });
    const midFlip = evaluateLayerMotionAtTime(flipLayer, 0.5);
    expect(midFlip.flipRotateYDeg).toBeCloseTo(45, 1);
    expect(midFlip.scaleX).toBeLessThan(0.8);

    const pathLayer = makeLayer({
      animation: {
        type: 'path',
        pathData: 'M 0 0 L 200 100',
        duration: 1,
        delay: 0,
        easing: 'linear',
        iterationCount: 1,
        autoRotate: true,
      },
    });
    const midPath = evaluateLayerMotionAtTime(pathLayer, 0.5);
    expect(midPath.dx).toBeCloseTo(100, 1);
    expect(midPath.dy).toBeCloseTo(50, 1);
    expect(midPath.rotationDeg).toBeGreaterThan(20);
  });

  it('composes 3-Stage Layer Motion (Enter -> Idle Loop -> Exit) seamlessly', () => {
    const staged = makeLayer({
      animation: {
        type: 'zoom',
        duration: 0.6,
        delay: 0.4,
        easing: 'spring',
        iterationCount: 1,
        loop: { type: 'float', duration: 2.0, intensity: 1 },
        exit: { type: 'fade', duration: 0.5, easing: 'ease-in' },
      },
    });

    expect(hasAnyMotion(staged.animation)).toBe(true);
    expect(getArtboardMotionDuration([staged], 5)).toBeGreaterThanOrEqual(5);

    // Before entrance delay: hidden
    const before = evaluateLayerMotionAtTime(staged, 0.1, 5);
    expect(before.opacity).toBe(0);
    expect(before.isHidden).toBe(true);

    // Mid-loop after entrance: visible and floating vertically (at 0.25 of 2s cycle = +0.5s after 1.0s end)
    const duringLoop = evaluateLayerMotionAtTime(staged, 1.5, 5);
    expect(duringLoop.opacity).toBeCloseTo(1, 2);
    expect(Math.abs(duringLoop.dy)).toBeGreaterThan(5);

    // Mid-exit (4.75s of 5.0s total -> 50% through 0.5s exit fade)
    const duringExit = evaluateLayerMotionAtTime(staged, 4.75, 5);
    expect(duringExit.opacity).toBeLessThan(0.95);
    expect(duringExit.opacity).toBeGreaterThan(0);

    // After exit completes (5.0s)
    const afterExit = evaluateLayerMotionAtTime(staged, 5.0, 5);
    expect(afterExit.opacity).toBe(0);
    expect(afterExit.isHidden).toBe(true);
  });

  it('merges motion CSS transforms without clobbering base layer rotation or opacity', () => {
    const baseStyle = { transform: 'rotate(15deg)', opacity: 0.8 };
    const motionStyle = motionStateToCssStyle({
      dx: 24,
      dy: -10,
      scaleX: 1.1,
      scaleY: 1.1,
      rotationDeg: 0,
      flipRotateYDeg: 0,
      opacity: 0.5,
      isHidden: false,
    });
    const merged = mergeLayerMotionStyle(baseStyle, motionStyle);
    expect(merged.transform).toContain('translate3d(24.00px, -10.00px, 0)');
    expect(merged.transform).toContain('rotate(15deg)');
    expect(merged.opacity).toBeCloseTo(0.4, 3);
  });
});
