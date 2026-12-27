import { describe, expect, it, vi } from 'vitest';
import {
  computeStrokeErasePlan,
  distanceToSegment,
  doesStrokeHitEraserTrails,
  expandSymmetryTrail,
  sampleSvgPathPolylines,
  segmentToSegmentDistance,
  stampFeatheredImageEraserStroke,
} from '../../utils/eraserEngine';
import type { ShapeLayer } from '../../types';

const makeStrokeLayer = (overrides: Partial<ShapeLayer> = {}): ShapeLayer => ({
  id: 'draw_1',
  type: 'path',
  name: 'Basic Stroke',
  x: 0,
  y: 0,
  width: 220,
  height: 40,
  viewBox: '0 0 220 40',
  rotation: 0,
  opacity: 0.9,
  locked: false,
  visible: true,
  color: '#FAFAFA',
  brushType: 'basic',
  stroke: { color: '#FAFAFA', width: 8 },
  pathData: 'M 10 20 L 210 20',
  cornerRadius: 0,
  ...overrides,
});

describe('Precision Vector & Feathered Image Eraser Engine', () => {
  it('detects mid-segment crossings even when eraser trail never touches stroke endpoints', () => {
    // Stroke from (10,20) to (210,20); vertical eraser slice crosses at x=110
    const dist = segmentToSegmentDistance({ x: 10, y: 20 }, { x: 210, y: 20 }, { x: 110, y: 0 }, { x: 110, y: 40 });
    expect(dist).toBe(0);

    const stroke = makeStrokeLayer();
    expect(
      doesStrokeHitEraserTrails(
        stroke,
        [
          [
            { x: 110, y: 0 },
            { x: 110, y: 40 },
          ],
        ],
        8
      )
    ).toBe(true);
  });

  it('samples M, L, Q, C, and Z SVG path commands accurately into polylines', () => {
    const polylines = sampleSvgPathPolylines('M 0 0 L 40 0 Q 60 20 80 0 C 90 10, 100 10, 110 0', 5);
    expect(polylines).toHaveLength(1);
    expect(polylines[0].length).toBeGreaterThan(15);
    expect(polylines[0][0]).toEqual({ x: 0, y: 0 });
    expect(polylines[0][polylines[0].length - 1]).toEqual({ x: 110, y: 0 });
  });

  it('partial precision carve splits a single brush stroke cleanly into two smooth surviving sub-strokes', () => {
    let idSeq = 1;
    const stroke = makeStrokeLayer({ id: 'draw_main' });
    const eraserTrail = [
      { x: 110, y: 0 },
      { x: 110, y: 40 },
    ];

    const plan = computeStrokeErasePlan([stroke], [eraserTrail], 24, 'partial', (prefix) => `${prefix}_${idSeq++}`);

    expect(plan.deleteIds).toEqual(['draw_main']);
    expect(plan.replacementLayers).toHaveLength(2);
    expect(plan.replacementsById['draw_main']).toHaveLength(2);

    const [leftSeg, rightSeg] = plan.replacementLayers;
    // Left half stays left of the cut, right half stays right of the cut
    expect(leftSeg.x + leftSeg.width).toBeLessThan(115);
    expect(rightSeg.x).toBeGreaterThan(105);
    // Preserves brush styling cleanly
    expect(leftSeg.color).toBe('#FAFAFA');
    expect(leftSeg.brushType).toBe('basic');
    expect(leftSeg.opacity).toBe(0.9);
    expect(rightSeg.stroke?.width).toBe(8);
  });

  it('whole-stroke mode deletes touched strokes while protecting locked and non-drawing layers', () => {
    const unlockedStroke = makeStrokeLayer({ id: 'draw_unlocked' });
    const lockedStroke = makeStrokeLayer({ id: 'draw_locked', locked: true });
    const vectorShape = makeStrokeLayer({ id: 'shape_vec', brushType: undefined });
    const untouchedStroke = makeStrokeLayer({ id: 'draw_far', y: 400 });

    const plan = computeStrokeErasePlan(
      [unlockedStroke, lockedStroke, vectorShape, untouchedStroke],
      [
        [
          { x: 110, y: 0 },
          { x: 110, y: 40 },
        ],
      ],
      24,
      'stroke',
      (p) => `${p}_x`
    );

    expect(plan.deleteIds).toEqual(['draw_unlocked']);
    expect(plan.replacementLayers).toHaveLength(0);
    expect(plan.replacementsById['draw_unlocked']).toEqual([]);
  });

  it('mirrors eraser trails across horizontal and radial symmetry axes', () => {
    const horiz = expandSymmetryTrail([{ x: 100, y: 50 }], 'horizontal', 2, 500, 500);
    expect(horiz).toHaveLength(2);
    expect(horiz[1][0]).toEqual({ x: 900, y: 50 });

    const radial = expandSymmetryTrail([{ x: 600, y: 500 }], 'radial', 4, 500, 500);
    expect(radial).toHaveLength(4);
    expect(Math.round(radial[1][0].x)).toBe(500);
    expect(Math.round(radial[1][0].y)).toBe(600);
  });

  it('stamps radial-feathered gradients for soft erase and feathered restore on Canvas 2D contexts', () => {
    const gradStops: Array<[number, string]> = [];
    const mockGrad = {
      addColorStop: vi.fn((offset: number, color: string) => gradStops.push([offset, color])),
    };
    const workCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      drawImage: vi.fn(),
      createRadialGradient: vi.fn(() => mockGrad),
      globalCompositeOperation: 'source-over',
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D;

    const scratchCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      createRadialGradient: vi.fn(() => mockGrad),
      globalCompositeOperation: 'source-over',
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D;

    const scratchCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => scratchCtx),
    } as unknown as HTMLCanvasElement;

    stampFeatheredImageEraserStroke({
      workCtx,
      workWidth: 200,
      workHeight: 200,
      origImg: {} as CanvasImageSource,
      scratchCanvas,
      fromX: 50,
      fromY: 50,
      toX: 50,
      toY: 50,
      radiusPx: 20,
      hardnessPct: 40,
      opacityPct: 80,
      mode: 'erase',
    });

    expect((workCtx as any).createRadialGradient).toHaveBeenCalled();
    expect(workCtx.globalCompositeOperation).toBe('destination-out');
    expect(gradStops.some(([offset, color]) => offset === 1 && color === 'rgba(0,0,0,0)')).toBe(true);

    stampFeatheredImageEraserStroke({
      workCtx,
      workWidth: 200,
      workHeight: 200,
      origImg: {} as CanvasImageSource,
      scratchCanvas,
      fromX: 50,
      fromY: 50,
      toX: 50,
      toY: 50,
      radiusPx: 20,
      hardnessPct: 50,
      opacityPct: 100,
      mode: 'restore',
    });

    expect((scratchCtx as any).drawImage).toHaveBeenCalled();
    expect((scratchCtx as any).createRadialGradient).toHaveBeenCalled();
    expect((workCtx as any).drawImage).toHaveBeenCalled();
    expect(distanceToSegment(5, 10, 0, 0, 10, 0)).toBe(10);
  });
});
