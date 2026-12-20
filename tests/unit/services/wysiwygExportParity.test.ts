import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  computeImageDrawRect,
  preloadDesignFonts,
  stableSortNodesByZIndex,
} from '../../../services/export/wysiwygHelpers';
import { computeImageRenderGeometry } from '../../../utils/imageEdgeResize';
import { exportToCanvas, exportToSVG, hasHtml2CanvasUnsupportedFx } from '../../../services/exportService';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('WYSIWYG Export Parity (Core Overhaul)', () => {
  it('computes exact cover, contain, fill, and crop rects without aspect ratio distortion', () => {
    // Wide 2000x1000 image into 500x500 square with cover -> center-crops 1000x1000 from x=500
    const coverWide = computeImageDrawRect(2000, 1000, 0, 0, 500, 500, 'cover');
    expect(coverWide).toEqual({
      sx: 500,
      sy: 0,
      sw: 1000,
      sh: 1000,
      dx: 0,
      dy: 0,
      dw: 500,
      dh: 500,
    });

    // Tall 1000x2000 image into 500x500 square with cover -> center-crops 1000x1000 from y=500
    const coverTall = computeImageDrawRect(1000, 2000, 10, 20, 500, 500, 'cover');
    expect(coverTall).toEqual({
      sx: 0,
      sy: 500,
      sw: 1000,
      sh: 1000,
      dx: 10,
      dy: 20,
      dw: 500,
      dh: 500,
    });

    // Contain letterboxes wide image vertically inside square
    const containWide = computeImageDrawRect(2000, 1000, 0, 0, 500, 500, 'contain');
    expect(containWide.dw).toBe(500);
    expect(containWide.dh).toBe(250);
    expect(containWide.dy).toBe(125);

    // Explicit crop clamps safely inside natural bounds
    const cropped = computeImageDrawRect(1000, 800, 40, 60, 300, 200, 'cover', {
      x: 100,
      y: 50,
      width: 400,
      height: 300,
    });
    expect(cropped).toEqual({
      sx: 100,
      sy: 50,
      sw: 400,
      sh: 300,
      dx: 40,
      dy: 60,
      dw: 300,
      dh: 200,
    });
  });

  it('stably sorts nodes by zIndex preserving array order when zIndex is omitted or equal', () => {
    const unsorted = [
      { id: 'bg', zIndex: undefined },
      { id: 'mid-a' },
      { id: 'top', zIndex: 10 },
      { id: 'mid-b', zIndex: 0 },
      { id: 'under', zIndex: -5 },
    ];
    const sorted = stableSortNodesByZIndex(unsorted).map((n) => n.id);
    expect(sorted).toEqual(['under', 'bg', 'mid-a', 'mid-b', 'top']);
  });

  it('flags all html2canvas-incompatible CSS/canvas features while ignoring plain layers', () => {
    expect(hasHtml2CanvasUnsupportedFx([{ id: 'plain', type: 'rect', visible: true, blendMode: 'normal' }])).toBe(
      false
    );
    expect(hasHtml2CanvasUnsupportedFx([{ id: 'blend', type: 'image', visible: true, blendMode: 'multiply' }])).toBe(
      true
    );
    expect(hasHtml2CanvasUnsupportedFx([{ id: 'masked', type: 'image', visible: true, maskLayerId: 'mask-1' }])).toBe(
      true
    );
    expect(hasHtml2CanvasUnsupportedFx([{ id: 'adj', type: 'adjustment', visible: true }])).toBe(true);
    expect(
      hasHtml2CanvasUnsupportedFx([{ id: 'glass', type: 'rect', visible: true, filters: { backdropBlur: 12 } }])
    ).toBe(true);
    expect(
      hasHtml2CanvasUnsupportedFx([
        { id: 'motionblur', type: 'image', visible: true, filters: { blur: 8, blurType: 'motion' } },
      ])
    ).toBe(true);
    expect(
      hasHtml2CanvasUnsupportedFx([
        { id: 'stroked', type: 'text', visible: true, textStroke: { width: 3, color: '#000' } },
      ])
    ).toBe(true);
  });

  it('preloads Google Fonts and custom fonts at exact fontStyle and fontWeight', async () => {
    const loadSpy = vi.fn().mockResolvedValue([]);
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        load: loadSpy,
        ready: Promise.resolve(),
      },
    });

    await preloadDesignFonts([
      { id: 't1', type: 'text', fontFamily: 'Montserrat', fontWeight: 800, fontStyle: 'italic', visible: true },
      { id: 't2', type: 'text', fontFamily: 'KreathiefDisplay', fontWeight: 700, visible: true },
      { id: 't3', type: 'text', fontFamily: 'Arial', fontWeight: 400, visible: true },
    ]);

    const calls = loadSpy.mock.calls.map((c) => c[0]);
    expect(calls).toContain('italic 800 16px "Montserrat"');
    expect(calls).toContain('normal 700 16px "KreathiefDisplay"');
    expect(calls.some((c: string) => c.includes('Arial'))).toBe(false);
  });

  it('renders gradient background, sibling mask, adjustment layer, and textureOverlay in exportToCanvas without error', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;

    const layers = [
      {
        id: 'mask-shape',
        type: 'ellipse',
        isMasking: true,
        x: 50,
        y: 50,
        width: 200,
        height: 200,
        color: '#ffffff',
      },
      {
        id: 'masked-rect',
        type: 'rectangle',
        maskLayerId: 'mask-shape',
        x: 20,
        y: 20,
        width: 260,
        height: 260,
        color: '#7c3aed',
        blendMode: 'screen',
      },
      {
        id: 'grade-1',
        type: 'adjustment',
        x: 0,
        y: 0,
        width: 400,
        height: 400,
        filters: {
          brightness: 110,
          contrast: 115,
          saturation: 105,
          grayscale: 0,
          blur: 0,
          sepia: 0,
          hueRotate: 0,
          vignette: 0,
          opacity: 1,
        },
      },
      {
        id: 'headline',
        type: 'text',
        text: 'WYSIWYG PASS',
        fontFamily: 'Syne',
        fontWeight: '800',
        fontSize: 42,
        x: 40,
        y: 280,
        width: 320,
        height: 80,
        color: '#ffffff',
      },
    ];

    const blob = await exportToCanvas(canvas, layers, {
      format: 'png',
      scale: 1,
      selectionOnly: false,
      quality: 0.95,
      background: true,
      backgroundColor: 'linear-gradient(135deg, #0f172a 0%, #4c1d95 100%)',
      textureOverlay: {
        id: 'grain',
        name: 'Grain',
        svgDataUri: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"></svg>',
        opacity: 0.25,
        blendMode: 'overlay',
        scale: 1,
      },
    } as any);

    expect(blob).not.toBeNull();
  });

  it('inlines textureOverlay and shape/text image assets in standalone SVG export', async () => {
    const svg = await exportToSVG(
      600,
      400,
      'linear-gradient(90deg, #111827 0%, #312e81 100%)',
      [
        {
          id: 't1',
          type: 'text',
          text: 'STANDALONE',
          fontFamily: 'Montserrat',
          fontSize: 48,
          x: 40,
          y: 40,
          width: 400,
          height: 80,
          fill: '#ffffff',
        },
      ],
      {
        textureOverlay: {
          svgDataUri: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>',
          opacity: 0.3,
          blendMode: 'overlay',
          scale: 1,
        },
      }
    );

    expect(svg).toContain('<linearGradient id="grad-artboard-bg"');
    expect(svg).toContain('artboard-texture-overlay');
    expect(svg).toContain('family=Montserrat');
  });

  it('keeps live LayerItems computeImageRenderGeometry 1:1 with exportService computeImageDrawRect', () => {
    const layer = {
      width: 300,
      height: 200,
      naturalWidth: 1200,
      naturalHeight: 800,
      crop: { x: 150, y: 100, width: 600, height: 400 },
    };

    const liveGeom = computeImageRenderGeometry(layer);
    const exportRect = computeImageDrawRect(
      layer.naturalWidth,
      layer.naturalHeight,
      0,
      0,
      layer.width,
      layer.height,
      'fill',
      layer.crop
    );

    expect(liveGeom.crop).toEqual({
      x: exportRect.sx,
      y: exportRect.sy,
      width: exportRect.sw,
      height: exportRect.sh,
    });
    expect(liveGeom.scaleX).toBeCloseTo(exportRect.dw / exportRect.sw, 5);
    expect(liveGeom.scaleY).toBeCloseTo(exportRect.dh / exportRect.sh, 5);
    expect(liveGeom.offsetX).toBeCloseTo(-exportRect.sx * liveGeom.scaleX, 5);
    expect(liveGeom.offsetY).toBeCloseTo(-exportRect.sy * liveGeom.scaleY, 5);
  });
});
