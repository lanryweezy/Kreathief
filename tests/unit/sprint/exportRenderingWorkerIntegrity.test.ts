import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { PDFDocument, PDFName, decodePDFRawStream } from 'pdf-lib';

import {
  normalizePsdImportOpacity,
  normalizePsdExportOpacity,
  exportLayersToPsd,
  parsePsdToLayers,
} from '../../../workers/psd.worker';
import { resolveExportNodeType } from '../../../services/export/exportTypes';
import {
  parseShapePolygonPoints,
  isRegistryPolygonShape,
  getShapeDefinition,
} from '../../../utils/layers/shapeRegistry';
import { exportToSVG, exportToCanvas } from '../../../services/exportService';
import { StaticLayerRenderer } from '../../../components/StaticLayerRenderer';
import { resolveTextLines, renderWarpedText } from '../../../utils/textRendering';
import {
  exportSlideshowToVideo,
  export3DMockupTurntableVideo,
  getSupportedVideoMimeType,
} from '../../../services/videoExportService';
import { sanitizeLayer } from '../../../store/slices/projectSlice';
import { cloneLayer } from '../../../store/slices/historySlice';
import { smartResizeArtboard } from '../../../services/smartResizeEngine';
import { useStore } from '../../../store/useStore';
import { useProcessedImage } from '../../../hooks/useLayerWorker';
import { heavyService } from '../../../services/heavyService';
import { quantizeRgbToHex, enhanceRgbaPixels } from '../../../workers/heavy.worker';
import { executeInpaintSession } from '../../../workers/lamaWorker';
import { handleExportWorkerJob } from '../../../workers/export.worker';
import { renderPdfWorkerJob } from '../../../workers/pdf.worker';
import { exportArtboardToNativePdf } from '../../../services/nativePdfService';

describe('Item 1: PSD opacity normalization and folder preservation', () => {
  it('preserves [0, 1] opacity on import/export without dividing or multiplying by 255', () => {
    expect(normalizePsdImportOpacity(0.5)).toBeCloseTo(0.5, 5);
    expect(normalizePsdImportOpacity(1)).toBe(1);
    expect(normalizePsdImportOpacity(undefined)).toBe(1);
    expect(normalizePsdImportOpacity(128)).toBeCloseTo(128 / 255, 4);

    expect(normalizePsdExportOpacity(0.5)).toBeCloseTo(0.5, 5);
    expect(normalizePsdExportOpacity(0)).toBe(0);
    expect(normalizePsdExportOpacity(1)).toBe(1);
    expect(normalizePsdExportOpacity(undefined)).toBe(1);
  });

  it('round-trips PSD layer opacity, visibility, and folder group containers', async () => {
    const layers = [
      {
        id: 'grp-1',
        type: 'group',
        name: 'Hero Group',
        x: 10,
        y: 20,
        width: 100,
        height: 80,
        rotation: 0,
        opacity: 0.75,
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: ['txt-1'],
      },
      {
        id: 'txt-1',
        type: 'text',
        name: 'Headline',
        groupId: 'grp-1',
        x: 15,
        y: 25,
        width: 90,
        height: 40,
        rotation: 0,
        opacity: 0.5,
        visible: true,
        locked: false,
        blendMode: 'normal',
        text: 'Hello PSD',
        fontSize: 24,
        fontFamily: 'Inter',
        color: '#ff0000',
      },
      {
        id: 'txt-hidden',
        type: 'text',
        name: 'Hidden Note',
        x: 0,
        y: 0,
        width: 50,
        height: 20,
        rotation: 0,
        opacity: 1,
        visible: false,
        locked: false,
        blendMode: 'normal',
        text: 'Secret',
        fontSize: 14,
        fontFamily: 'Inter',
        color: '#000000',
      },
    ];

    const psdBlob = await exportLayersToPsd(200, 200, layers);
    expect(psdBlob).toBeInstanceOf(Blob);
    expect(psdBlob.size).toBeGreaterThan(0);

    const parsed = await parsePsdToLayers(await psdBlob.arrayBuffer());
    const group = parsed.find((l) => l.name === 'Hero Group');
    const child = parsed.find((l) => l.name === 'Headline');
    const hidden = parsed.find((l) => l.name === 'Hidden Note');

    expect(group).toBeDefined();
    expect(group?.type).toBe('group');
    expect(group?.visible).toBe(true);
    expect(group?.opacity).toBeGreaterThan(0.7);
    expect(group?.opacity).toBeLessThan(0.8);
    expect(group?.children).toContain(child?.id);

    expect(child).toBeDefined();
    expect(child?.groupId).toBe(group?.id);
    expect(child?.visible).toBe(true);
    // Must stay ~0.5, never 0.5/255 (~0.002)
    expect(child?.opacity).toBeGreaterThan(0.45);
    expect(child?.opacity).toBeLessThan(0.55);

    expect(hidden).toBeDefined();
    expect(hidden?.visible).toBe(false);
  });
});

describe('Item 2: Polygon and symbol shapes export without falling back to rectangles', () => {
  it('resolves all ShapeRegistry polygon/symbol types to path and parses bare 0 coordinates', () => {
    const polygons = [
      'triangle',
      'star',
      'hexagon',
      'diamond',
      'arrow',
      'heart',
      'speech_bubble',
      'shield',
      'ribbon',
      'banner',
      'pentagon',
      'octagon',
      'plus',
      'star_4',
      'star_8',
    ];
    for (const shape of polygons) {
      expect(isRegistryPolygonShape(shape)).toBe(true);
      expect(resolveExportNodeType(shape, {})).toBe('path');
      const clip = getShapeDefinition(shape)!;
      const pts = parseShapePolygonPoints(clip, 100, 100, false);
      expect(pts.length).toBeGreaterThanOrEqual(3);
    }

    expect(resolveExportNodeType('adjustment', {})).toBe('adjustment');
    expect(resolveExportNodeType('rectangle', {})).toBe('rect');
  });

  it('exports triangle, star, and shield as vector paths in SVG and traces polygon paths in Canvas', async () => {
    const layers = [
      { id: 'tri-1', type: 'triangle', x: 10, y: 10, width: 80, height: 80, color: '#ef4444' },
      { id: 'star-1', type: 'star', x: 100, y: 10, width: 80, height: 80, color: '#eab308' },
      { id: 'shield-1', type: 'shield', x: 190, y: 10, width: 80, height: 80, color: '#3b82f6' },
    ] as any[];

    const svg = await exportToSVG(300, 120, '#ffffff', layers);
    expect(svg).toContain('id="tri-1"');
    expect(svg).toContain('id="star-1"');
    expect(svg).toContain('id="shield-1"');
    // Three polygon shapes should emit <path> elements, not <rect id="tri-1">
    expect(svg).not.toContain('<rect id="tri-1"');
    expect(svg).not.toContain('<rect id="star-1"');
    expect(svg).not.toContain('<rect id="shield-1"');
    const pathMatches = svg.match(/<path d="M /g) || [];
    expect(pathMatches.length).toBeGreaterThanOrEqual(3);

    const moveTo = vi.fn();
    const lineTo = vi.fn();
    const fillRect = vi.fn();
    const fakeCtx: Record<string, unknown> = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      setLineDash: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo,
      lineTo,
      fill: vi.fn(),
      stroke: vi.fn(),
      fillRect,
      fillStyle: '#000000',
      strokeStyle: '#000000',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      filter: 'none',
    };
    const fakeCanvas = {
      width: 300,
      height: 120,
      getContext: () => fakeCtx,
      toBlob: (cb: (b: Blob) => void) => cb(new Blob(['ok'], { type: 'image/png' })),
    } as unknown as HTMLCanvasElement;

    const origCreate = document.createElement.bind(document);
    const spy = vi
      .spyOn(document, 'createElement')
      .mockImplementation(((tag: string) =>
        tag === 'canvas' ? fakeCanvas : origCreate(tag)) as typeof document.createElement);
    try {
      await exportToCanvas(fakeCanvas, layers, {
        width: 300,
        height: 120,
        format: 'png',
        scale: 1,
        selectionOnly: false,
        quality: 1,
        background: false,
      } as any);
      expect(moveTo).toHaveBeenCalledTimes(3);
      expect(lineTo.mock.calls.length).toBeGreaterThanOrEqual(10);
      expect(fillRect).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

describe('Item 4: Hidden/masking layer filtering and group deduplication across exports', () => {
  afterEach(() => {
    cleanup();
  });

  it('skips hidden, masking, and adjustment layers and deduplicates grouped children in SVG and Canvas', async () => {
    const layers = [
      {
        id: 'grp-vis',
        type: 'group',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        opacity: 0.5,
        visible: true,
        children: ['child-1'],
      },
      {
        id: 'child-1',
        type: 'rectangle',
        groupId: 'grp-vis',
        x: 10,
        y: 10,
        width: 40,
        height: 40,
        color: '#22c55e',
        opacity: 0.8,
      },
      { id: 'grp-hid', type: 'group', x: 0, y: 0, width: 100, height: 100, visible: false, children: ['child-hid'] },
      { id: 'child-hid', type: 'rectangle', groupId: 'grp-hid', x: 20, y: 20, width: 30, height: 30, color: '#a855f7' },
      { id: 'hidden-rect', type: 'rectangle', x: 0, y: 0, width: 20, height: 20, color: '#ff0000', visible: false },
      { id: 'mask-src', type: 'circle', x: 0, y: 0, width: 50, height: 50, color: '#0000ff', isMasking: true },
      { id: 'adj-1', type: 'adjustment', x: 0, y: 0, width: 100, height: 100, color: '#f97316' },
    ] as any[];

    const svg = await exportToSVG(200, 200, '#ffffff', layers);
    // child-1 must appear ONCE (inside grp-vis), never duplicated at root
    const childOccurrences = svg.match(/id="child-1"/g) || [];
    expect(childOccurrences.length).toBe(1);
    expect(svg).toContain('id="grp-vis"');
    expect(svg).not.toContain('id="grp-hid"');
    expect(svg).not.toContain('id="child-hid"');
    expect(svg).not.toContain('id="hidden-rect"');
    expect(svg).not.toContain('id="mask-src"');
    expect(svg).not.toContain('id="adj-1"');

    const drawnAlphas: number[] = [];
    const fakeCtx: Record<string, unknown> = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      setLineDash: vi.fn(),
      fillRect: vi.fn(() => {
        drawnAlphas.push(Number(fakeCtx.globalAlpha));
      }),
      fillStyle: '#000000',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      filter: 'none',
    };
    const fakeCanvas = {
      width: 200,
      height: 200,
      getContext: () => fakeCtx,
      toBlob: (cb: (b: Blob) => void) => cb(new Blob(['ok'], { type: 'image/png' })),
    } as unknown as HTMLCanvasElement;

    const origCreate = document.createElement.bind(document);
    const spy = vi
      .spyOn(document, 'createElement')
      .mockImplementation(((tag: string) =>
        tag === 'canvas' ? fakeCanvas : origCreate(tag)) as typeof document.createElement);
    try {
      await exportToCanvas(fakeCanvas, layers, {
        format: 'png',
        scale: 1,
        selectionOnly: false,
        quality: 1,
        background: false,
      });
      // Only child-1 should be drawn (with inherited opacity 0.5 * 0.8 = 0.4); groups, hidden, mask, adjustment skipped!
      expect(drawnAlphas).toHaveLength(1);
      expect(drawnAlphas[0]).toBeCloseTo(0.4, 5);
    } finally {
      spy.mockRestore();
    }
  });

  it('skips isMasking, referenced maskLayerId, and hidden-group children in StaticLayerRenderer', () => {
    const layers = [
      {
        id: 'visible-text',
        type: 'text',
        text: 'VISIBLE_TEXT',
        x: 0,
        y: 0,
        width: 100,
        height: 30,
        fontSize: 16,
        fontFamily: 'Inter',
        fontWeight: '400',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'left',
        color: '#000',
        opacity: 1,
        rotation: 0,
      },
      {
        id: 'mask-text',
        type: 'text',
        text: 'MASKING_TEXT',
        isMasking: true,
        x: 0,
        y: 0,
        width: 100,
        height: 30,
        fontSize: 16,
        fontFamily: 'Inter',
        fontWeight: '400',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'left',
        color: '#000',
        opacity: 1,
        rotation: 0,
      },
      {
        id: 'hidden-group',
        type: 'group',
        visible: false,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        opacity: 1,
        rotation: 0,
      },
      {
        id: 'grouped-hidden-text',
        type: 'text',
        groupId: 'hidden-group',
        text: 'HIDDEN_GROUP_CHILD',
        x: 0,
        y: 0,
        width: 100,
        height: 30,
        fontSize: 16,
        fontFamily: 'Inter',
        fontWeight: '400',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'left',
        color: '#000',
        opacity: 1,
        rotation: 0,
      },
    ] as any[];

    const { container } = render(
      React.createElement(StaticLayerRenderer, { layers, scale: 1, width: 200, height: 200 })
    );
    expect(container.textContent).toContain('VISIBLE_TEXT');
    expect(container.textContent).not.toContain('MASKING_TEXT');
    expect(container.textContent).not.toContain('HIDDEN_GROUP_CHILD');
  });
});

describe('Item 5: Warped text alignment and tracked-out multiline wrapping', () => {
  it('accounts for letterSpacing when wrapping lines in resolveTextLines', () => {
    const baseLayer = {
      id: 't1',
      type: 'text',
      text: 'ALPHA BETA GAMMA',
      width: 150,
      fontSize: 16,
      fontFamily: 'Inter',
      fontWeight: '400',
      fontStyle: 'normal',
      letterSpacing: 0,
    } as any;

    const monoMeasure = (str: string) => str.length * 10; // 10px per char
    const untrackLines = resolveTextLines(baseLayer, monoMeasure);
    // "ALPHA BETA" = 100px <= 150px, "ALPHA BETA GAMMA" = 160px > 150px -> 2 lines
    expect(untrackLines).toEqual(['ALPHA BETA', 'GAMMA']);

    const trackedLines = resolveTextLines({ ...baseLayer, letterSpacing: 10 }, monoMeasure);
    // With 10px tracking, each char+gap is ~20px, so "ALPHA BETA" = 10*10 + 9*10 = 190px > 150px -> wraps to 3 lines!
    expect(trackedLines).toEqual(['ALPHA', 'BETA', 'GAMMA']);
  });

  it('keeps glyph textAlign left and computes per-line centered coordinates in renderWarpedText', () => {
    const translations: Array<{ x: number; y: number }> = [];
    let observedTextAlign = '';
    const tempCtx: Record<string, unknown> = {
      scale: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn((x: number, y: number) => translations.push({ x, y })),
      rotate: vi.fn(),
      transform: vi.fn(),
      measureText: vi.fn((t: string) => ({ width: t.length * 10 })),
      fillText: vi.fn(() => {
        observedTextAlign = String(tempCtx.textAlign);
      }),
      strokeText: vi.fn(),
      textAlign: 'left',
      textBaseline: 'top',
      font: '',
      fillStyle: '#000',
    };
    const fakeTempCanvas = {
      width: 0,
      height: 0,
      getContext: () => tempCtx,
    } as unknown as HTMLCanvasElement;
    const targetCtx = {
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    const targetCanvas = {
      width: 0,
      height: 0,
      getContext: () => targetCtx,
    } as unknown as HTMLCanvasElement;

    const origCreate = document.createElement.bind(document);
    const spy = vi
      .spyOn(document, 'createElement')
      .mockImplementation(((tag: string) =>
        tag === 'canvas' ? fakeTempCanvas : origCreate(tag)) as typeof document.createElement);
    try {
      renderWarpedText(targetCanvas, {
        id: 'warp-1',
        type: 'text',
        text: 'ABCDEF\nXY',
        color: '#ffffff',
        fontSize: 20,
        fontFamily: 'Inter',
        fontWeight: '700',
        fontStyle: 'normal',
        warpStyle: 'arc',
        curve: 30,
        width: 200,
        height: 100,
        lineHeight: 1.2,
        textAlign: 'center',
        letterSpacing: 0,
      } as any);

      expect(observedTextAlign).toBe('left');
      // Filter out warpRegistry's vertical (0, dy) translations to inspect per-glyph horizontal anchors
      const line1Anchors = translations.filter((t) => t.y === 20);
      const line2Anchors = translations.filter((t) => t.y === 44);
      expect(line1Anchors).toHaveLength(6);
      expect(line2Anchors).toHaveLength(2);
      // Line 1 ("ABCDEF", width 60) centered in 200 starts at x = 70 -> char 0 center at 75
      expect(line1Anchors[0].x).toBe(75);
      // Line 2 ("XY", width 20) centered in 200 starts at x = 90 -> char 0 center at 95
      expect(line2Anchors[0].x).toBe(95);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('Item 6: Video export background preservation, track cleanup, and Safari MIME safety', () => {
  const origMediaRecorder = globalThis.MediaRecorder;
  const origImage = globalThis.Image;

  afterEach(() => {
    (globalThis as any).MediaRecorder = origMediaRecorder;
    (globalThis as any).Image = origImage;
    vi.restoreAllMocks();
  });

  it('stops MediaStream tracks and preserves per-slide backgrounds during exportSlideshowToVideo', async () => {
    const trackStop = vi.fn();
    const fillStylesUsed: string[] = [];
    const fakeCtx: Record<string, unknown> = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      setLineDash: vi.fn(),
      drawImage: vi.fn(),
      fillRect: vi.fn(() => {
        fillStylesUsed.push(String(fakeCtx.fillStyle));
      }),
      fillStyle: '#000000',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      filter: 'none',
    };
    const fakeCanvas = {
      width: 100,
      height: 100,
      getContext: () => fakeCtx,
      captureStream: () => ({ getTracks: () => [{ stop: trackStop }] }),
      toBlob: (cb: (b: Blob) => void) => cb(new Blob(['frame'], { type: 'image/png' })),
    } as unknown as HTMLCanvasElement;

    class MockMediaRecorder {
      public state = 'inactive';
      public mimeType = 'video/mp4';
      public ondataavailable: ((e: any) => void) | null = null;
      public onstop: (() => void) | null = null;
      public onerror: ((e: any) => void) | null = null;
      static isTypeSupported = (m: string) => m.startsWith('video/mp4');
      public start() {
        this.state = 'recording';
      }
      public stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['vid'], { type: this.mimeType }) });
        this.onstop?.();
      }
    }
    (globalThis as any).MediaRecorder = MockMediaRecorder;

    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) =>
      tag === 'canvas' ? fakeCanvas : origCreate(tag)) as typeof document.createElement);

    const slides = [
      {
        id: 'ab-1',
        name: 'Slide 1',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        backgroundColor: '#123456',
        layers: [{ id: 'r1', type: 'rectangle', x: 0, y: 0, width: 10, height: 10, color: '#fff' }],
      },
      {
        id: 'ab-2',
        name: 'Slide 2',
        x: 200,
        y: 0,
        width: 100,
        height: 100,
        backgroundColor: '#654321',
        layers: [{ id: 'r2', type: 'rectangle', x: 0, y: 0, width: 10, height: 10, color: '#fff' }],
      },
    ] as any[];

    const blob = await exportSlideshowToVideo(slides, 0.2, 0.1, { fps: 10, format: 'mp4' });
    expect(blob).toBeInstanceOf(Blob);
    expect(fillStylesUsed).toContain('#123456');
    expect(fillStylesUsed).toContain('#654321');
    expect(trackStop).toHaveBeenCalledTimes(1);
  });

  it('avoids hardcoded vp9 crash on Safari in export3DMockupTurntableVideo and stops tracks', async () => {
    const trackStop = vi.fn();
    const receivedRecorderOpts: MediaRecorderOptions[] = [];

    class SafariMediaRecorder {
      public state = 'inactive';
      public mimeType = 'video/mp4';
      public ondataavailable: ((e: any) => void) | null = null;
      public onstop: (() => void) | null = null;
      public onerror: ((e: any) => void) | null = null;
      constructor(_stream: MediaStream, opts?: MediaRecorderOptions) {
        if (opts?.mimeType && opts.mimeType.includes('vp9')) {
          throw new Error('NotSupportedError: vp9 unsupported on Safari');
        }
        receivedRecorderOpts.push(opts || {});
      }
      // Simulate Safari where only avc1 MP4 is supported (never webm/vp9)
      static isTypeSupported = (m: string) => m === 'video/mp4;codecs=avc1';
      public start() {
        this.state = 'recording';
      }
      public stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['mp4'], { type: 'video/mp4' }) });
        this.onstop?.();
      }
    }
    (globalThis as any).MediaRecorder = SafariMediaRecorder;
    expect(getSupportedVideoMimeType('mp4')).toBe('video/mp4;codecs=avc1');

    class MockImg {
      public naturalWidth = 100;
      public naturalHeight = 100;
      public onload: (() => void) | null = null;
      public onerror: (() => void) | null = null;
      public set src(_v: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    (globalThis as any).Image = MockImg;

    const fakeGrad = { addColorStop: vi.fn() };
    const fakeCtx: Record<string, unknown> = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      createRadialGradient: () => fakeGrad,
      createLinearGradient: () => fakeGrad,
      fillStyle: '#000',
      globalCompositeOperation: 'source-over',
    };
    const fakeCanvas = {
      width: 200,
      height: 200,
      getContext: () => fakeCtx,
      captureStream: () => ({ getTracks: () => [{ stop: trackStop }] }),
    } as unknown as HTMLCanvasElement;

    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) =>
      tag === 'canvas' ? fakeCanvas : origCreate(tag)) as typeof document.createElement);

    const blob = await export3DMockupTurntableVideo('data:image/png;base64,AA==', {
      width: 200,
      height: 200,
      durationSeconds: 0.2,
      fps: 5,
    });
    expect(blob.type).toBe('video/mp4');
    expect(receivedRecorderOpts[0]?.mimeType).toBe('video/mp4;codecs=avc1');
    expect(trackStop).toHaveBeenCalledTimes(1);
  });
});

describe('Item 7 & Item 9: sanitizeLayer, magicResize ID remapping, and complete cloneLayer', () => {
  it('preserves structured GradientFill and null stroke/groupId/maskLayerId in sanitizeLayer', () => {
    const raw = {
      id: 'layer-1',
      type: 'rectangle',
      x: 10,
      y: 20,
      width: 100,
      height: 50,
      fill: {
        type: 'linear',
        angle: 90,
        stops: [
          { color: '#ff0000', offset: 0 },
          { color: '#0000ff', offset: 1 },
        ],
      },
      stroke: null,
      groupId: null,
      maskLayerId: null,
    };

    const sanitized = sanitizeLayer(raw);
    expect(sanitized.fill).toEqual({
      type: 'linear',
      angle: 90,
      stops: [
        { color: '#ff0000', offset: 0 },
        { color: '#0000ff', offset: 1 },
      ],
    });
    expect(sanitized.stroke).toBeNull();
    expect(sanitized.groupId).toBeNull();
    expect(sanitized.maskLayerId).toBeNull();
  });

  it('remaps groupId, maskLayerId, and group children without dangling IDs in magicResize and smartResizeArtboard', () => {
    const sourceArtboard = {
      id: 'ab-src',
      name: 'Source',
      x: 0,
      y: 0,
      width: 1000,
      height: 1000,
      layers: [
        {
          id: 'old-group',
          type: 'group',
          name: 'G',
          x: 10,
          y: 10,
          width: 200,
          height: 200,
          rotation: 0,
          opacity: 1,
          children: ['old-child'],
        },
        {
          id: 'old-mask',
          type: 'circle',
          name: 'M',
          x: 10,
          y: 10,
          width: 100,
          height: 100,
          rotation: 0,
          opacity: 1,
          isMasking: true,
        },
        {
          id: 'old-child',
          type: 'rectangle',
          name: 'C',
          x: 10,
          y: 10,
          width: 100,
          height: 100,
          rotation: 0,
          opacity: 1,
          groupId: 'old-group',
          maskLayerId: 'old-mask',
        },
      ],
    } as any;

    const smartResized = smartResizeArtboard(sourceArtboard, 1080, 1920);
    const smartIds = new Set(smartResized.layers.map((l) => l.id));
    const smartGroup = smartResized.layers.find((l) => l.name === 'G') as any;
    const smartMask = smartResized.layers.find((l) => l.name === 'M') as any;
    const smartChild = smartResized.layers.find((l) => l.name === 'C') as any;

    expect(smartGroup.id).not.toBe('old-group');
    expect(smartChild.groupId).toBe(smartGroup.id);
    expect(smartChild.maskLayerId).toBe(smartMask.id);
    expect(smartGroup.children).toEqual([smartChild.id]);
    expect(smartIds.has(smartChild.groupId)).toBe(true);
    expect(smartIds.has(smartChild.maskLayerId)).toBe(true);

    // Also verify store.magicResize
    useStore.setState({
      artboards: [sourceArtboard],
      activeArtboardId: sourceArtboard.id,
      selectedLayerIds: [],
    });
    useStore.getState().magicResize(500, 500, 'Half Size');
    const resizedAb = useStore.getState().artboards.find((a) => a.name === 'Half Size')!;
    const mgGroup = resizedAb.layers.find((l) => l.name === 'G') as any;
    const mgMask = resizedAb.layers.find((l) => l.name === 'M') as any;
    const mgChild = resizedAb.layers.find((l) => l.name === 'C') as any;
    expect(mgGroup.id).not.toBe('old-group');
    expect(mgChild.groupId).toBe(mgGroup.id);
    expect(mgChild.maskLayerId).toBe(mgMask.id);
    expect(mgGroup.children).toEqual([mgChild.id]);
  });

  it('deep-clones gradient, autoLayout, imageFill, cornerRadiusPerCorner, children, colorTint, and inpaintNodes in cloneLayer', () => {
    const original = {
      id: 'layer-deep',
      type: 'rectangle',
      gradient: { enabled: true, type: 'linear', colors: [{ color: '#111', position: 0 }] },
      fill: { type: 'linear', stops: [{ color: '#222', offset: 0 }] },
      autoLayout: { enabled: true, padding: { top: 8, right: 8, bottom: 8, left: 8 } },
      imageFill: { src: 'a.png', fit: 'cover' },
      cornerRadiusPerCorner: { tl: 4, tr: 4, br: 4, bl: 4 },
      children: ['c1', 'c2'],
      colorTint: { enabled: true, color: '#f00', opacity: 0.5 },
      inpaintNodes: [{ id: 'p1', patchSrc: 'p.png', enabled: true }],
      effects: [{ id: 'e1', type: 'shadow', enabled: true, params: { blur: 10 } }],
    };

    const cloned = cloneLayer(original);
    cloned.gradient.colors[0].color = '#fff';
    cloned.fill.stops[0].color = '#fff';
    cloned.autoLayout.padding.top = 99;
    cloned.imageFill.fit = 'contain';
    cloned.cornerRadiusPerCorner.tl = 40;
    cloned.children.push('c3');
    cloned.colorTint.opacity = 1;
    cloned.inpaintNodes[0].enabled = false;
    cloned.effects[0].params.blur = 99;

    expect(original.gradient.colors[0].color).toBe('#111');
    expect(original.fill.stops[0].color).toBe('#222');
    expect(original.autoLayout.padding.top).toBe(8);
    expect(original.imageFill.fit).toBe('cover');
    expect(original.cornerRadiusPerCorner.tl).toBe(4);
    expect(original.children).toEqual(['c1', 'c2']);
    expect(original.colorTint.opacity).toBe(0.5);
    expect(original.inpaintNodes[0].enabled).toBe(true);
    expect(original.effects[0].params.blur).toBe(10);
  });
});

describe('Item 8: useProcessedImage Blob URL revocation and compute worker bug fixes', () => {
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.restoreAllMocks();
  });

  it('revokes previous Blob URLs on filter update, reset to default, and unmount in useProcessedImage', async () => {
    vi.useFakeTimers();
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const applySpy = vi
      .spyOn(heavyService, 'applyFilters')
      .mockResolvedValueOnce('blob:filtered-1')
      .mockResolvedValueOnce('blob:filtered-2');

    const TestComp: React.FC<{ layer: any }> = ({ layer }) => {
      const { processedUrl } = useProcessedImage(layer);
      return React.createElement('div', { 'data-url': processedUrl || '' });
    };

    const baseFilters = {
      brightness: 120,
      contrast: 100,
      saturation: 100,
      sepia: 0,
      grayscale: 0,
      blur: 0,
      vignette: 0,
      hueRotate: 0,
    };

    const { rerender, unmount } = render(
      React.createElement(TestComp, {
        layer: { id: 'img-1', type: 'image', src: 'photo.png', filters: baseFilters },
      })
    );

    await act(async () => {
      vi.advanceTimersByTime(200);
      await Promise.resolve();
    });
    expect(applySpy).toHaveBeenCalledTimes(1);

    // Update filter -> must revoke blob:filtered-1 when blob:filtered-2 arrives
    rerender(
      React.createElement(TestComp, {
        layer: { id: 'img-1', type: 'image', src: 'photo.png', filters: { ...baseFilters, brightness: 150 } },
      })
    );
    await act(async () => {
      vi.advanceTimersByTime(200);
      await Promise.resolve();
    });
    expect(revokeSpy).toHaveBeenCalledWith('blob:filtered-1');

    // Unmount -> must revoke blob:filtered-2
    unmount();
    expect(revokeSpy).toHaveBeenCalledWith('blob:filtered-2');
  });

  it('clamps quantized hex channels <= 255 and avoids divide-by-zero in heavy.worker helpers', () => {
    expect(quantizeRgbToHex(255, 255, 255)).toBe('#ffffff');
    expect(quantizeRgbToHex(255, 255, 255)).toHaveLength(7);
    expect(quantizeRgbToHex(0, 0, 0)).toBe('#000000');

    // All-black and zero-channel buffers must never produce NaN
    const blackPixels = new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255]);
    enhanceRgbaPixels(blackPixels);
    expect(Array.from(blackPixels).every((v) => Number.isFinite(v))).toBe(true);

    const redOnlyPixels = new Uint8ClampedArray([200, 0, 0, 255, 100, 0, 0, 255]);
    enhanceRgbaPixels(redOnlyPixels);
    expect(Array.from(redOnlyPixels).every((v) => Number.isFinite(v))).toBe(true);
  });

  it('disposes all input and output ONNX tensors in lamaWorker executeInpaintSession even on error', async () => {
    const disposedTensors: string[] = [];
    class FakeTensor {
      public data: Float32Array;
      public tag: string;
      constructor(_type: string, data: Float32Array, _dims: number[]) {
        this.data = data;
        this.tag = data.length === 512 * 512 * 3 ? 'image' : 'mask';
      }
      dispose() {
        disposedTensors.push(this.tag);
      }
    }

    const fakeOrt = { Tensor: FakeTensor } as any;
    const outputDispose = vi.fn(() => disposedTensors.push('output'));
    const fakeSession = {
      inputNames: ['image', 'mask'],
      outputNames: ['output'],
      run: vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(512 * 512 * 3).fill(0.5),
          dispose: outputDispose,
        },
      }),
    } as any;

    const origImageData = globalThis.ImageData;
    if (typeof globalThis.ImageData === 'undefined') {
      (globalThis as any).ImageData = class {
        constructor(
          public data: Uint8ClampedArray,
          public width: number,
          public height: number
        ) {}
      };
    }
    try {
      const imgData = { data: new Uint8ClampedArray(512 * 512 * 4).fill(128), width: 512, height: 512 } as ImageData;
      const maskData = { data: new Uint8ClampedArray(512 * 512 * 4).fill(0), width: 512, height: 512 } as ImageData;

      await executeInpaintSession(fakeOrt, fakeSession, imgData, maskData);
      expect(disposedTensors).toEqual(['image', 'mask', 'output']);
      expect(outputDispose).toHaveBeenCalledTimes(1);

      // Verify input tensors still dispose if session.run throws
      disposedTensors.length = 0;
      fakeSession.run.mockRejectedValueOnce(new Error('WASM OOM'));
      await expect(executeInpaintSession(fakeOrt, fakeSession, imgData, maskData)).rejects.toThrow('WASM OOM');
      expect(disposedTensors).toEqual(['image', 'mask']);
    } finally {
      (globalThis as any).ImageData = origImageData;
    }
  });

  it('produces real PDF and ZIP blobs in export.worker instead of placeholder strings', async () => {
    const ab = {
      id: 'ab-w',
      name: 'Worker Poster',
      width: 300,
      height: 200,
      backgroundColor: '#ffffff',
      layers: [{ id: 's1', type: 'triangle', x: 20, y: 20, width: 80, height: 80, color: '#ef4444' }],
    };

    const pdfBlob = await handleExportWorkerJob({
      id: 'job-1',
      action: 'RENDER_PDF',
      artboards: [ab],
      options: { colorProfile: 'FOGRA39', bleed: 9, cropMarks: true },
    });
    expect(pdfBlob).toBeInstanceOf(Blob);
    expect(pdfBlob.type).toBe('application/pdf');
    const pdfHead = await pdfBlob.slice(0, 5).text();
    expect(pdfHead).toBe('%PDF-');

    const zipBlob = await handleExportWorkerJob({
      id: 'job-2',
      action: 'GENERATE_ZIP',
      artboards: [ab],
      options: { format: 'pdf' },
    });
    expect(zipBlob).toBeInstanceOf(Blob);
    expect(zipBlob.size).toBeGreaterThan(100);
  });
});

describe('Item 10: Consolidated vector/print PDF engine with fontkit, rotation, polygons, and CMYK', () => {
  it('embeds real custom TTF via @pdf-lib/fontkit, rotates layers, draws polygons, skips hidden/masking, and writes PDF/X CMYK metadata', async () => {
    const fontPath = path.resolve(process.cwd(), 'public/fonts/Kreathief001.ttf');
    const fontBytes = new Uint8Array(fs.readFileSync(fontPath));

    const artboard = {
      id: 'ab-print',
      name: 'Print Flyer',
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      backgroundColor: '#ffffff',
      layers: [
        {
          id: 'poly-shield',
          type: 'shield',
          x: 40,
          y: 40,
          width: 100,
          height: 100,
          rotation: 30,
          color: '#dc2626',
          opacity: 1,
        },
        {
          id: 'custom-font-heading',
          type: 'text',
          x: 160,
          y: 60,
          width: 200,
          height: 50,
          rotation: -15,
          text: 'PRINT READY',
          fontSize: 28,
          fontFamily: 'Kreathief001',
          fontWeight: '700',
          fontStyle: 'normal',
          textAlign: 'left',
          color: '#111827',
          opacity: 1,
        },
        {
          id: 'hidden-secret',
          type: 'text',
          x: 0,
          y: 0,
          width: 100,
          height: 20,
          text: 'DO_NOT_EXPORT',
          fontSize: 12,
          fontFamily: 'Inter',
          color: '#000000',
          visible: false,
        },
        {
          id: 'masking-helper',
          type: 'circle',
          x: 0,
          y: 0,
          width: 50,
          height: 50,
          color: '#00ff00',
          isMasking: true,
        },
      ],
    } as any;

    const nativeBlob = await exportArtboardToNativePdf(artboard, '#ffffff', {
      colorProfile: 'GRACoL',
      bleed: 12,
      cropMarks: true,
      fileName: 'gracol-flyer',
      customFontBytes: { Kreathief001: fontBytes },
      resolveLocalFonts: false,
    });

    const bytes = new Uint8Array(await nativeBlob.arrayBuffer());
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getSubject()).toContain('ColorProfile:GRACoL');
    expect(doc.getSubject()).toContain('Colorspace:DeviceCMYK');

    const page = doc.getPage(0);
    // Verify PDF/X-1a boxes and OutputIntents
    const trimBox = page.getTrimBox();
    const bleedBox = page.getBleedBox();
    expect(trimBox.width).toBeCloseTo(400 * 0.75, 1);
    expect(bleedBox.width).toBeCloseTo((400 + 24) * 0.75, 1);

    const intents = doc.catalog.lookup(PDFName.of('OutputIntents'));
    expect(intents?.toString()).toContain('GTS_PDFX');
    expect(intents?.toString()).toContain('CGATS TR 006');

    // Decode page operators to verify CMYK operators (k/K), rotation CTM (cm), and zero RGB operators (rg/RG)
    const contents = page.node.Contents();
    const rawStream =
      contents && typeof (contents as any).get === 'function' ? doc.context.lookup((contents as any).get(0)) : contents;
    const ops = Buffer.from(decodePDFRawStream(rawStream as any).decode()).toString('latin1');
    expect(ops).toContain('1 1 1 1 K'); // CMYK registration marks
    expect(ops).toContain('0 0 0 0.85 k'); // K-only slug
    expect(ops).toContain(' cm'); // Rotation CTM matrix
    expect(ops).not.toMatch(/\brg\b|\bRG\b/); // Pure CMYK, no RGB leakage

    // Also verify pdf.worker.ts produces an equally valid CMYK PDF using the same unified engine
    const workerBlob = await renderPdfWorkerJob({
      width: 400,
      height: 300,
      layers: artboard.layers,
      fileName: 'worker-gracol',
      options: {
        colorProfile: 'FOGRA39',
        bleed: 9,
        cropMarks: true,
        customFontBytes: { Kreathief001: fontBytes },
        resolveLocalFonts: false,
      },
    });
    const workerDoc = await PDFDocument.load(new Uint8Array(await workerBlob.arrayBuffer()));
    expect(workerDoc.getPageCount()).toBe(1);
    expect(workerDoc.getSubject()).toContain('ColorProfile:FOGRA39');
    expect(workerDoc.catalog.lookup(PDFName.of('OutputIntents'))?.toString()).toContain('FOGRA39L');
  });
});
