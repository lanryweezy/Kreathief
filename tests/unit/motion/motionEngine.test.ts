import { describe, it, expect, vi } from 'vitest';
import type { ArtboardMotionSettings, Layer, TextLayer } from '../../../types';
import {
  applyMotionToLayerForCanvas,
  easingToCssTimingFunction,
  evaluateCameraAtTime,
  evaluateEasing,
  evaluateKineticTextAtTime,
  evaluateLayerMotionAtTime,
  getArtboardMotionDuration,
  hasAnyMotion,
  hasArtboardMotion,
  mergeLayerMotionStyle,
  motionStateToCssStyle,
} from '../../../utils/motion/motionEngine';
import { renderMotionOverlayToCanvas } from '../../../utils/motion/motionOverlays';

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

function makeTextLayer(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    id: 'text-1',
    type: 'text',
    name: 'Headline',
    text: 'NIGHT OF FIRE\nLAGOS LIVE',
    x: 80,
    y: 120,
    width: 600,
    height: 160,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 64,
    fontFamily: 'Inter',
    fontWeight: '800',
    fontStyle: 'normal',
    color: '#ffffff',
    textAlign: 'center',
    ...overrides,
  } as TextLayer;
}

describe('Phase 2 Motion Engine (Kinetic Text, Virtual Camera & FX Overlays)', () => {
  it('evaluates all 5 kinetic text animations deterministically and applies export parity', () => {
    // typewriter
    const twMid = evaluateKineticTextAtTime(
      'KREATHIEF STUDIO',
      { type: 'none', duration: 1, delay: 0, easing: 'linear', iterationCount: 1, textKinetic: 'typewriter' },
      0.5
    );
    expect(twMid.plainText.length).toBe(8);
    expect(twMid.plainText).toBe('KREATHIE');
    expect(twMid.showCaret).toBe(true);

    const twEnd = evaluateKineticTextAtTime(
      'KREATHIEF STUDIO',
      { type: 'none', duration: 1, delay: 0, easing: 'linear', iterationCount: 1, textKinetic: 'typewriter' },
      1.2
    );
    expect(twEnd.plainText).toBe('KREATHIEF STUDIO');

    // glitch-decode: deterministic scramble mid-way, exact text at completion
    const gdMid1 = evaluateKineticTextAtTime(
      'DETTY DECEMBER',
      { type: 'none', duration: 1, delay: 0, easing: 'linear', iterationCount: 1, textKinetic: 'glitch-decode' },
      0.4
    );
    const gdMid2 = evaluateKineticTextAtTime(
      'DETTY DECEMBER',
      { type: 'none', duration: 1, delay: 0, easing: 'linear', iterationCount: 1, textKinetic: 'glitch-decode' },
      0.4
    );
    expect(gdMid1.plainText).toBe(gdMid2.plainText);
    expect(gdMid1.plainText.length).toBe('DETTY DECEMBER'.length);
    expect(gdMid1.plainText).not.toBe('DETTY DECEMBER');

    const gdDone = evaluateKineticTextAtTime(
      'DETTY DECEMBER',
      { type: 'none', duration: 1, delay: 0, easing: 'linear', iterationCount: 1, textKinetic: 'glitch-decode' },
      1.0
    );
    expect(gdDone.plainText).toBe('DETTY DECEMBER');

    // mask-rise splits lines with staggered vertical rise
    const mrMid = evaluateKineticTextAtTime(
      'LINE ONE\nLINE TWO',
      { type: 'none', duration: 1, delay: 0, easing: 'expo-out', iterationCount: 1, textKinetic: 'mask-rise' },
      0.3
    );
    expect(mrMid.tokens).toHaveLength(2);
    expect(mrMid.tokens[0].dy).toBeLessThan(mrMid.tokens[1].dy);

    // word-pop staggers words
    const wpMid = evaluateKineticTextAtTime(
      'SHILOH PRAISE NIGHT',
      { type: 'none', duration: 1, delay: 0, easing: 'back-out', iterationCount: 1, textKinetic: 'word-pop' },
      0.45
    );
    const visibleWords = wpMid.tokens.filter((t) => t.text.trim().length > 0);
    expect(visibleWords).toHaveLength(3);
    expect(visibleWords[0].opacity).toBeGreaterThanOrEqual(visibleWords[2].opacity);

    // char-wave emits per-character tokens including line breaks
    const cwMid = evaluateKineticTextAtTime(
      'VIBE\nON',
      { type: 'none', duration: 1, delay: 0, easing: 'spring', iterationCount: 1, textKinetic: 'char-wave' },
      0.5
    );
    expect(cwMid.tokens).toHaveLength(7);
    expect(cwMid.tokens[4].isLineBreak).toBe(true);

    // hasAnyMotion recognizes kinetic text alone and applyMotionToLayerForCanvas mutates text for MP4 export
    const textLayer = makeTextLayer({
      text: 'SUNDAY SERVICE',
      animation: {
        type: 'none',
        duration: 1,
        delay: 0,
        easing: 'linear',
        iterationCount: 1,
        textKinetic: 'typewriter',
      },
    });
    expect(hasAnyMotion(textLayer.animation)).toBe(true);
    const exportedText = applyMotionToLayerForCanvas(textLayer, 0.5) as TextLayer;
    expect(exportedText.text).toBe('SUNDAY ');

    const wordPopLayer = makeTextLayer({
      text: 'PRAISE NIGHT',
      animation: {
        type: 'none',
        duration: 1,
        delay: 0,
        easing: 'back-out',
        iterationCount: 1,
        textKinetic: 'word-pop',
      },
    });
    const exportedPop = applyMotionToLayerForCanvas(wordPopLayer, 0.2) as TextLayer & {
      _kineticTextState?: { mode: string; tokens: Array<{ opacity: number; offsetY: number }> };
    };
    expect(exportedPop._kineticTextState?.mode).toBe('word-pop');
    expect(exportedPop._kineticTextState?.tokens.length).toBeGreaterThan(0);
    expect(exportedPop._kineticTextState?.tokens.some((t) => t.opacity < 1 || t.offsetY !== 0)).toBe(true);
  });

  it('evaluates artboard virtual camera presets and detects active artboard motion', () => {
    expect(hasArtboardMotion(undefined)).toBe(false);
    expect(hasArtboardMotion({ camera: 'static', overlay: 'none' })).toBe(false);
    expect(hasArtboardMotion({ camera: 'ken-burns', overlay: 'none' })).toBe(true);
    expect(hasArtboardMotion({ camera: 'static', overlay: 'gold-dust' })).toBe(true);

    const staticCam = evaluateCameraAtTime({ camera: 'static' }, 2.5, 5);
    expect(staticCam).toEqual({ scale: 1, tx: 0, ty: 0, rotateDeg: 0 });

    const kbStart = evaluateCameraAtTime({ camera: 'ken-burns', cameraIntensity: 1 }, 0, 5);
    const kbEnd = evaluateCameraAtTime({ camera: 'ken-burns', cameraIntensity: 1 }, 5, 5);
    expect(kbEnd.scale).toBeGreaterThan(kbStart.scale);
    expect(kbEnd.tx).toBeGreaterThan(kbStart.tx);

    const dolly = evaluateCameraAtTime({ camera: 'dolly-push', cameraIntensity: 1.2 }, 2.5, 5);
    expect(dolly.scale).toBeGreaterThan(1.08);
    expect(dolly.ty).toBeLessThan(0);

    const beatOnDownbeat = evaluateCameraAtTime({ camera: 'beat-punch', bpm: 120, cameraIntensity: 1 }, 0.5, 5);
    const beatOffbeat = evaluateCameraAtTime({ camera: 'beat-punch', bpm: 120, cameraIntensity: 1 }, 0.75, 5);
    expect(beatOnDownbeat.scale).toBeGreaterThan(beatOffbeat.scale);

    const handheld = evaluateCameraAtTime({ camera: 'handheld', cameraIntensity: 1 }, 1.3, 5);
    expect(handheld.scale).toBeGreaterThan(1);
    expect(Math.abs(handheld.tx) + Math.abs(handheld.ty)).toBeGreaterThan(0);
  });

  it('renders all 4 deterministic animated FX overlays cleanly onto a 2D canvas context', () => {
    const createMockCtx = () => {
      const grad = { addColorStop: vi.fn() };
      return {
        save: vi.fn(),
        restore: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        scale: vi.fn(),
        beginPath: vi.fn(),
        arc: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        fill: vi.fn(),
        fillRect: vi.fn(),
        createRadialGradient: vi.fn(() => grad),
        createLinearGradient: vi.fn(() => grad),
        globalCompositeOperation: 'source-over',
        globalAlpha: 1,
        fillStyle: '',
      };
    };

    const noneCtx = createMockCtx();
    renderMotionOverlayToCanvas(noneCtx as unknown as CanvasRenderingContext2D, 1080, 1080, 'none', 1.0);
    expect(noneCtx.save).not.toHaveBeenCalled();

    const overlays: NonNullable<ArtboardMotionSettings['overlay']>[] = [
      'gold-dust',
      'confetti',
      'laser-sweep',
      'light-leak',
    ];

    for (const overlay of overlays) {
      const ctx = createMockCtx();
      renderMotionOverlayToCanvas(ctx as unknown as CanvasRenderingContext2D, 1080, 1080, overlay, 1.25, 1, 124);
      expect(ctx.save.mock.calls.length).toBeGreaterThan(0);
      expect(ctx.save.mock.calls.length).toBe(ctx.restore.mock.calls.length);
      expect(ctx.fill.mock.calls.length + ctx.fillRect.mock.calls.length).toBeGreaterThan(0);
    }
  });
});
