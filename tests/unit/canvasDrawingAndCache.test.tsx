import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { Artboard, Layer } from '../../types';
import {
  clientToArtboardCanvasPoint,
  stepBrushSize,
  getLiveBrushStrokeStyle,
  computeContiguousBitmapSegments,
} from '../../utils/drawingGeometry';
import { useDrawingMode } from '../../hooks/canvas/useDrawingMode';
import { useBitmapCache } from '../../hooks/canvas/useBitmapCache';
import { useStore } from '../../store/useStore';

function createMockCanvas(
  width: number,
  height: number,
  rect: { left: number; top: number; width: number; height: number }
) {
  const ctx: any = {
    setTransform: vi.fn(),
    resetTransform: vi.fn(),
    clearRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    setLineDash: vi.fn(),
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowBlur: 0,
    shadowColor: 'transparent',
  };

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getBoundingClientRect = () =>
    ({
      ...rect,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
      x: rect.left,
      y: rect.top,
      toJSON: () => ({}),
    }) as DOMRect;
  canvas.getContext = vi.fn(() => ctx) as any;
  canvas.setPointerCapture = vi.fn();

  return { canvas, ctx };
}

function makeStroke(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  brushType: string = 'basic',
  strokeWidth: number = 10
): Layer {
  return {
    id,
    type: 'path',
    name: `${brushType} Stroke`,
    x,
    y,
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#7d2ae8',
    brushType,
    pathData: `M 0 0 L ${width} ${height}`,
    stroke: { color: '#7d2ae8', width: strokeWidth },
  } as any;
}

describe('Improvement #6: Brush/Draw Coordinate Alignment, Live Brush Fidelity, [ ] Sizing & Bitmap Cache Z-Order', () => {
  const artboard2: Artboard = {
    id: 'ab-2',
    name: 'Slide 2',
    x: 1200,
    y: 0,
    width: 800,
    height: 600,
    backgroundColor: '#ffffff',
    layers: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useStore.setState({
      artboards: [artboard2],
      activeArtboardId: 'ab-2',
      selectedLayerIds: [],
      brushType: 'basic',
      brushColor: '#e11d48',
      brushSize: 12,
      brushOpacity: 0.8,
      brushSmoothing: 0,
      brushJitter: 0,
      symmetryMode: 'none',
      symmetryCount: 4,
      past: [],
      future: [],
    } as any);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('drawingGeometry pure helpers', () => {
    it('maps client coordinates to exact artboard-local canvas pixels without double-applying panOffset or zoom', () => {
      // Artboard 800x600 rendered at zoom 0.5 -> screen rect 400x300 at (450, 80) due to panOffset + artboard.x
      const pt = clientToArtboardCanvasPoint(550, 180, { left: 450, top: 80, width: 400, height: 300 }, 800, 600, 0.5);
      expect(pt).toEqual({ x: 200, y: 200 });

      // At zoom 2.0 -> screen rect 1600x1200 at (-200, 100)
      const ptZoomedIn = clientToArtboardCanvasPoint(
        200,
        500,
        { left: -200, top: 100, width: 1600, height: 1200 },
        800,
        600,
        2
      );
      expect(ptZoomedIn).toEqual({ x: 200, y: 200 });
    });

    it('matches live Canvas 2D brush styles to BrushRegistry (round caps, calligraphy butt caps, opacity, glow, eraser dash)', () => {
      const basic = getLiveBrushStrokeStyle({
        brushType: 'basic',
        brushColor: '#ff0000',
        brushSize: 12,
        brushOpacity: 0.6,
      });
      expect(basic.lineCap).toBe('round');
      expect(basic.lineJoin).toBe('round');
      expect(basic.lineWidth).toBe(12);
      expect(basic.globalAlpha).toBeCloseTo(0.6, 5);

      const calligraphy = getLiveBrushStrokeStyle({
        brushType: 'calligraphy',
        brushColor: '#111111',
        brushSize: 10,
        brushOpacity: 1,
      });
      expect(calligraphy.lineCap).toBe('butt');
      expect(calligraphy.lineWidth).toBeCloseTo(16, 5);

      const neon = getLiveBrushStrokeStyle({
        brushType: 'neon',
        brushColor: '#00ffcc',
        brushSize: 8,
        brushOpacity: 1,
      });
      expect(neon.shadowBlur).toBeGreaterThanOrEqual(8);
      expect(neon.shadowColor).toBe('#00ffcc');

      const eraser = getLiveBrushStrokeStyle({
        brushType: 'eraser',
        brushColor: '#000',
        brushSize: 20,
        brushOpacity: 1,
      });
      expect(eraser.lineDash).toEqual([4, 4]);
      expect(eraser.lineWidth).toBe(20);
    });

    it('steps brush size intuitively for [ and ] across size tiers and clamps cleanly', () => {
      expect(stepBrushSize(5, 'increase')).toBe(6);
      expect(stepBrushSize(10, 'increase')).toBe(15);
      expect(stepBrushSize(50, 'increase')).toBe(60);
      expect(stepBrushSize(150, 'increase')).toBe(175);
      expect(stepBrushSize(300, 'increase')).toBe(300);

      expect(stepBrushSize(1, 'decrease')).toBe(1);
      expect(stepBrushSize(10, 'decrease')).toBe(9);
      expect(stepBrushSize(15, 'decrease')).toBe(10);
      expect(stepBrushSize(60, 'decrease')).toBe(50);
      expect(stepBrushSize(175, 'decrease')).toBe(150);
    });
  });

  describe('useDrawingMode alignment, fidelity, artboard-local symmetry & cancel', () => {
    it('draws ink directly under the cursor at non-zero pan & zoom on Artboard 2 with identity canvas transform and round caps', () => {
      // Artboard 800x600 at zoom=0.5, panOffset=(350, -120) -> screen rect is 400x300 at left=450, top=80
      const { canvas, ctx } = createMockCanvas(800, 600, { left: 450, top: 80, width: 400, height: 300 });

      const { result } = renderHook(() =>
        useDrawingMode({
          zoom: 0.5,
          isDrawing: true,
          panOffset: { x: 350, y: -120 },
        })
      );

      // Start at screen (550, 180) -> exact artboard-local (200, 200)
      act(() => {
        result.current.handleDrawingMouseDown({
          target: canvas,
          clientX: 550,
          clientY: 180,
          button: 0,
          altKey: false,
          pointerId: 1,
          stopPropagation: vi.fn(),
        } as any);
      });

      // Every ctx.setTransform call MUST be identity (1, 0, 0, 1, 0, 0), NEVER double-applying pan/zoom
      expect(ctx.setTransform).toHaveBeenCalledWith(1, 0, 0, 1, 0, 0);
      expect(ctx.setTransform).not.toHaveBeenCalledWith(0.5, 0, 0, 0.5, 350, -120);
      expect(ctx.lineCap).toBe('round');
      expect(ctx.lineWidth).toBe(12);
      expect(ctx.globalAlpha).toBeCloseTo(0.8, 5);

      // Move to screen (600, 205) -> artboard (300, 250), then (650, 230) -> artboard (400, 300)
      act(() => {
        result.current.handleDrawingMouseMove({
          target: canvas,
          clientX: 600,
          clientY: 205,
          stopPropagation: vi.fn(),
        } as any);
        result.current.handleDrawingMouseMove({
          target: canvas,
          clientX: 650,
          clientY: 230,
          stopPropagation: vi.fn(),
        } as any);
        result.current.handleDrawingMouseUp({ stopPropagation: vi.fn() } as any);
      });

      const addedLayers = useStore.getState().artboards[0].layers;
      expect(addedLayers).toHaveLength(1);
      const stroke = addedLayers[0];
      // Bounds include intentional brushWidthPad = Math.max(8, Math.ceil(brushSize * 0.9)) = 11px for brushSize=12
      // so horizontal/vertical strokes never collapse to 0px and clip SVG objectBoundingBox filters.
      const expectedPad = Math.max(8, Math.ceil(12 * 0.9));
      expect(stroke.x).toBeCloseTo(200 - expectedPad, 1);
      expect(stroke.y).toBeCloseTo(200 - expectedPad, 1);
      expect(stroke.width).toBeCloseTo(200 + expectedPad * 2, 1);
      expect(stroke.height).toBeCloseTo(100 + expectedPad * 2, 1);
    });

    it('mirrors horizontal symmetry around artboard-local width/2 (not artboard.x + width/2) and supports cancelDrawing', () => {
      useStore.setState({ symmetryMode: 'horizontal' } as any);
      const { canvas } = createMockCanvas(800, 600, { left: 100, top: 50, width: 800, height: 600 });

      const { result } = renderHook(() =>
        useDrawingMode({
          zoom: 1,
          isDrawing: true,
          panOffset: { x: 0, y: 0 },
        })
      );

      // Draw on left side of 800px artboard: x=100..200 -> horizontal mirror must land at x=600..700 (combined span 100..700 => width 600)
      act(() => {
        result.current.handleDrawingMouseDown({
          target: canvas,
          clientX: 200, // local x=100
          clientY: 150, // local y=100
          button: 0,
          stopPropagation: vi.fn(),
        } as any);
        result.current.handleDrawingMouseMove({
          target: canvas,
          clientX: 300, // local x=200
          clientY: 250, // local y=200
          stopPropagation: vi.fn(),
        } as any);
        result.current.handleDrawingMouseUp({ stopPropagation: vi.fn() } as any);
      });

      const stroke = useStore.getState().artboards[0].layers[0];
      const expectedPad = Math.max(8, Math.ceil(12 * 0.9));
      expect(stroke.x).toBeCloseTo(100 - expectedPad, 1);
      expect(stroke.width).toBeCloseTo(600 + expectedPad * 2, 1);

      // Test cancelDrawing aborts cleanly with zero added layers
      act(() => {
        result.current.handleDrawingMouseDown({
          target: canvas,
          clientX: 200,
          clientY: 150,
          button: 0,
          stopPropagation: vi.fn(),
        } as any);
        result.current.handleDrawingMouseMove({
          target: canvas,
          clientX: 320,
          clientY: 240,
          stopPropagation: vi.fn(),
        } as any);
        result.current.cancelDrawing();
        result.current.handleDrawingMouseUp({ stopPropagation: vi.fn() } as any);
      });
      expect(useStore.getState().artboards[0].layers).toHaveLength(1);
    });
  });

  describe('useBitmapCache contiguous z-order & padded bounds (no full-artboard stretch)', () => {
    it('splits interleaved brush strokes into z-order-preserving padded bands and leaves filtered brushes as crisp SVG', () => {
      const bgImg: Layer = {
        id: 'bg-img',
        type: 'image',
        name: 'Photo',
        x: 0,
        y: 0,
        width: 800,
        height: 600,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        src: 'data:image/png;base64,abc',
      } as any;
      const stroke1 = makeStroke('s1', 200, 150, 100, 60, 'basic', 10);
      const stroke2 = makeStroke('s2', 240, 180, 80, 40, 'basic', 10);
      const titleText: Layer = {
        id: 'title',
        type: 'text',
        name: 'Title',
        x: 100,
        y: 100,
        width: 400,
        height: 80,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        text: 'Hello',
        fontSize: 48,
      } as any;
      const stroke3 = makeStroke('s3', 500, 400, 60, 30, 'pencil', 8);
      const neonStroke = makeStroke('s-neon', 520, 420, 80, 40, 'neon', 12);

      const layers = [bgImg, stroke1, stroke2, titleText, stroke3, neonStroke];
      const segments = computeContiguousBitmapSegments(layers, []);

      // Must produce 2 distinct bands: [s1, s2] at z=2 (above bgImg z=1, below title z=4) and [s3] at z=5 (above title z=4)
      expect(segments).toHaveLength(2);

      // Band 1: s1 (200..300, 150..210) + s2 (240..320, 180..220) -> union (200..320, 150..220), strokeW=10 -> pad=9
      expect(segments[0].layerIds).toEqual(['s1', 's2']);
      expect(segments[0].zIndex).toBe(2);
      expect(segments[0].x).toBe(200 - 9);
      expect(segments[0].y).toBe(150 - 9);
      expect(segments[0].width).toBe(120 + 18);
      expect(segments[0].height).toBe(70 + 18);

      // Band 2: s3 (500..560, 400..430), strokeW=8 -> pad=8, z=5
      expect(segments[1].layerIds).toEqual(['s3']);
      expect(segments[1].zIndex).toBe(5);
      expect(segments[1].x).toBe(500 - 8);
      expect(segments[1].y).toBe(400 - 8);
      expect(segments[1].width).toBe(60 + 16);
      expect(segments[1].height).toBe(30 + 16);

      // Neon stroke (has SVG filter + screen blendMode) must NOT be flattened into a plain bitmap
      expect(segments.flatMap((s) => s.layerIds)).not.toContain('s-neon');
    });

    it('emits positioned cachedSegments from useBitmapCache after debounce without stretching to artboard size', async () => {
      vi.useFakeTimers();
      const origCreateObjectURL = URL.createObjectURL;
      const origRevokeObjectURL = URL.revokeObjectURL;
      let counter = 0;
      URL.createObjectURL = vi.fn(() => `blob:mock-segment-${++counter}`);
      URL.revokeObjectURL = vi.fn();

      try {
        const stroke = makeStroke('s-solo', 300, 200, 90, 50, 'basic', 10);
        const bgShape: Layer = {
          id: 'bg-rect',
          type: 'rectangle',
          name: 'Backdrop',
          x: 0,
          y: 0,
          width: 800,
          height: 600,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          color: '#111827',
          cornerRadius: 0,
        } as any;

        const { result } = renderHook(() => useBitmapCache([bgShape, stroke], [], 1, false));
        expect(result.current.cachedSegments).toHaveLength(0);

        await act(async () => {
          vi.advanceTimersByTime(550);
          await Promise.resolve();
        });

        expect(result.current.cachedSegments).toHaveLength(1);
        const seg = result.current.cachedSegments[0];
        expect(seg.x).toBe(291);
        expect(seg.y).toBe(191);
        expect(seg.width).toBe(108);
        expect(seg.height).toBe(68);
        // Must sit at zIndex 2 (ABOVE bgShape at zIndex 1!)
        expect(seg.zIndex).toBe(2);
        expect(result.current.cachedLayerIds.has('s-solo')).toBe(true);
      } finally {
        URL.createObjectURL = origCreateObjectURL;
        URL.revokeObjectURL = origRevokeObjectURL;
      }
    });
  });
});
