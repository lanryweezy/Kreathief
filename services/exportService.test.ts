import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PDFDocument, PDFName, decodePDFRawStream } from 'pdf-lib';

vi.mock('../utils/authFetch', () => ({
  authFetch: vi.fn(),
}));

import {
  exportDesignToImage,
  exportToCanvas,
  exportToSVG,
  exportToPrintPDF,
  downloadBlob,
  cleanSvgMarkup,
  type PrintPDFExportResult,
} from './exportService';
import { authFetch } from '../utils/authFetch';
import { buildFilterString } from '../utils/layers/styleUtils';

describe('exportDesignToImage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return a Blob', async () => {
    const result = await exportDesignToImage([], { width: 100, height: 100 });
    expect(result).toBeInstanceOf(Blob);
  });

  it('should handle different formats', async () => {
    const result = await exportDesignToImage([], { width: 100, height: 100, format: 'jpeg' });
    expect(result).toBeInstanceOf(Blob);
  });
});

describe('exportToSVG', () => {
  it('should generate valid SVG with correct dimensions', async () => {
    const svg = await exportToSVG(200, 100, '#ffffff', []);
    expect(svg).toContain('<svg');
    expect(svg).toContain('200');
    expect(svg).toContain('100');
  });

  it('should include background rect', async () => {
    const svg = await exportToSVG(100, 100, '#ff0000', []);
    expect(svg).toContain('#ff0000');
  });

  it('should handle empty layers', async () => {
    const svg = await exportToSVG(100, 100, '#ffffff', []);
    expect(svg).toContain('<svg');
  });

  it('should include gradient definitions when layers have gradients', async () => {
    const layers = [
      {
        id: 'test',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 50,
        height: 50,
        rotation: 0,
        opacity: 1,
        gradient: {
          enabled: true,
          type: 'linear',
          colors: [
            { color: '#ff0000', position: 0 },
            { color: '#00ff00', position: 1 },
          ],
        },
      },
    ] as any[];
    const svg = await exportToSVG(100, 100, '#ffffff', layers);
    expect(svg).toContain('linearGradient');
    expect(svg).toContain('#ff0000');
  });

  it('should preserve solid color fills on rectangles and ellipses', async () => {
    const layers = [
      {
        id: 'rect-1',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 50,
        height: 50,
        color: '#ff0055',
      },
      {
        id: 'circle-1',
        type: 'circle',
        x: 10,
        y: 10,
        width: 30,
        height: 30,
        color: '#00ff77',
      },
    ] as any[];
    const svg = await exportToSVG(100, 100, '#ffffff', layers);
    expect(svg).toContain('fill="#ff0055"');
    expect(svg).toContain('fill="#00ff77"');
    expect(svg).toContain('ellipse');
  });

  it('should preserve text layers properties correctly', async () => {
    const layers = [
      {
        id: 'text-1',
        type: 'text',
        x: 5,
        y: 5,
        width: 80,
        height: 20,
        text: 'hello world',
        color: '#aabbcc',
        fontSize: 24,
      },
    ] as any[];
    const svg = await exportToSVG(100, 100, '#ffffff', layers);
    expect(svg).toContain('hello world');
    expect(svg).toContain('fill="#aabbcc"');
    expect(svg).toContain('font-size="24"');
  });

  it('should support text layers with linear gradient and gradient defs in SVG', async () => {
    const layers = [
      {
        id: 'grad-text',
        type: 'text',
        x: 10,
        y: 10,
        width: 200,
        height: 50,
        text: 'Gradient Heading',
        color: 'linear-gradient(90deg, #ff007a 0%, #7928ca 100%)',
      },
    ] as any[];
    const svg = await exportToSVG(300, 100, '#ffffff', layers);
    expect(svg).toContain('linearGradient id="grad-grad-text"');
    expect(svg).toContain('fill="url(#grad-grad-text)"');
    expect(svg).toContain('#ff007a');
    expect(svg).toContain('#7928ca');
  });

  it('should support directional CSS gradients and radial gradients on shapes', async () => {
    const layers = [
      {
        id: 'dir-shape',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        color: 'linear-gradient(to right, #00f2fe, #4facfe)',
      },
      {
        id: 'radial-shape',
        type: 'circle',
        x: 20,
        y: 20,
        width: 60,
        height: 60,
        color: 'radial-gradient(circle, #f857a6 0%, #ff5858 100%)',
      },
    ] as any[];
    const svg = await exportToSVG(200, 200, '#ffffff', layers);
    expect(svg).toContain('linearGradient id="grad-dir-shape"');
    expect(svg).toContain('radialGradient id="grad-radial-shape"');
    expect(svg).toContain('#00f2fe');
    expect(svg).toContain('#ff5858');
  });

  it('should export background gradient when artboard has a gradient background', async () => {
    const layers = [
      {
        id: 'simple-box',
        type: 'rectangle',
        x: 10,
        y: 10,
        width: 50,
        height: 50,
        color: '#ffffff',
      },
    ] as any[];
    const svg = await exportToSVG(500, 500, 'linear-gradient(135deg, #111827 0%, #1f2937 100%)', layers);
    expect(svg).toContain('linearGradient id="grad-artboard-bg"');
    expect(svg).toContain('fill="url(#grad-artboard-bg)"');
    expect(svg).toContain('#111827');
    expect(svg).toContain('#1f2937');
  });

  it('should export sticker effect with dilated outline and drop shadow filters in SVG', async () => {
    const layers = [
      {
        id: 'sticker-layer',
        type: 'rectangle',
        x: 20,
        y: 20,
        width: 100,
        height: 100,
        color: '#ff0055',
        stickerEffect: {
          enabled: true,
          width: 6,
          color: '#ffffff',
          shadowBlur: 8,
          shadowColor: 'rgba(0,0,0,0.5)',
        },
      },
    ] as any[];
    const svg = await exportToSVG(200, 200, '#ffffff', layers);
    expect(svg).toContain('filter id="filter-sticker-layer"');
    expect(svg).toContain('feMorphology in="SourceAlpha" operator="dilate" radius="6"');
    expect(svg).toContain('flood-color="#ffffff"');
    expect(svg).toContain('filter="url(#filter-sticker-layer)"');
  });

  it('should export liquid-chrome and bubble-gloss surface effects in SVG defs', async () => {
    const layers = [
      {
        id: 'chrome-logo',
        type: 'rectangle',
        x: 10,
        y: 10,
        width: 100,
        height: 100,
        color: '#a1a1aa',
        surfaceEffect: { enabled: true, preset: 'liquid-chrome', intensity: 1.2 },
      },
      {
        id: 'bubble-headline',
        type: 'text',
        x: 20,
        y: 130,
        width: 240,
        height: 60,
        text: 'BUBBLE',
        fontSize: 48,
        fontFamily: 'Fredoka',
        color: '#ff6ec7',
        surfaceEffect: { enabled: true, preset: 'bubble-gloss', intensity: 1.1 },
      },
    ] as any[];
    const svg = await exportToSVG(300, 220, '#09090b', layers);
    expect(svg).toContain('filter id="filter-chrome-logo"');
    expect(svg).toContain('feComponentTransfer in="sMono" result="sCurve"');
    expect(svg).toContain('filter="url(#filter-chrome-logo)"');
    expect(svg).toContain('filter id="filter-bubble-headline"');
    expect(svg).toContain('feSpecularLighting in="sBlur"');
    expect(svg).toContain('filter="url(#filter-bubble-headline)"');
  });

  it('should export thermal-heatmap gradient map surface effect in SVG defs', async () => {
    const layers = [
      {
        id: 'heatmap-photo',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 120,
        height: 120,
        color: '#888888',
        surfaceEffect: { enabled: true, preset: 'thermal-heatmap', intensity: 1 },
      },
    ] as any[];
    const svg = await exportToSVG(140, 140, '#000000', layers);
    expect(svg).toContain('filter id="filter-heatmap-photo"');
    expect(svg).toContain('feComponentTransfer in="gmMono" result="gmMapped"');
    expect(svg).toContain('filter="url(#filter-heatmap-photo)"');
  });

  it('should export image layer maskPath as SVG clipPath cutout', async () => {
    const layers = [
      {
        id: 'masked-img',
        type: 'image',
        x: 10,
        y: 10,
        width: 150,
        height: 150,
        src: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=400',
        maskPath: 'M 10 10 L 140 10 L 75 140 Z',
      },
    ] as any[];
    const svg = await exportToSVG(200, 200, '#ffffff', layers);
    expect(svg).toContain('<clipPath id="clip-mask-masked-img">');
    expect(svg).toContain('d="M 10 10 L 140 10 L 75 140 Z"');
    expect(svg).toContain('clip-path="url(#clip-mask-masked-img)"');
  });

  it('should export warped text along textPath in SVG', async () => {
    const layers = [
      {
        id: 'arc-text',
        type: 'text',
        x: 20,
        y: 20,
        width: 200,
        height: 80,
        text: 'Curved Banner Text',
        fontSize: 32,
        warpStyle: 'arc',
        curve: 50,
      },
    ] as any[];
    const svg = await exportToSVG(300, 200, '#ffffff', layers);
    expect(svg).toContain('<textPath href="#path-arc-text" startOffset="50%">Curved Banner Text</textPath>');
  });

  it('should export shape with imageFill as clipped image in SVG', async () => {
    const layers = [
      {
        id: 'img-rect',
        type: 'rectangle',
        x: 10,
        y: 10,
        width: 120,
        height: 120,
        cornerRadius: 16,
        imageFill: {
          src: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=400',
          fit: 'cover',
        },
      },
    ] as any[];
    const svg = await exportToSVG(200, 200, '#ffffff', layers);
    expect(svg).toContain('clipPath id="clip-rect-img-rect"');
    expect(svg).toContain(
      'href="https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&amp;fit=crop&amp;w=400"'
    );
  });

  it('should export dashed stroke and skew transforms in SVG', async () => {
    const layers = [
      {
        id: 'dashed-box',
        type: 'rectangle',
        x: 15,
        y: 15,
        width: 80,
        height: 80,
        stroke: '#3b82f6',
        strokeWidth: 3,
        strokeDasharray: '6 4',
        skewX: 10,
      },
    ] as any[];
    const svg = await exportToSVG(200, 200, '#ffffff', layers);
    expect(svg).toContain('stroke-dasharray="6 4"');
    expect(svg).toContain('skewX(10)');
  });

  it('should clean SVG markup by removing empty groups and editor data attributes', () => {
    const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" data-editor-id="test-123" data-kreathief="true">
  <defs></defs>
  <g id="empty-group">
  </g>
  <rect x="0" y="0" width="100" height="100" fill="white" data-layer-id="layer-1" />
</svg>`;
    const cleaned = cleanSvgMarkup(rawSvg);
    expect(cleaned).not.toContain('data-editor-id');
    expect(cleaned).not.toContain('data-kreathief');
    expect(cleaned).not.toContain('data-layer-id');
    expect(cleaned).not.toContain('<defs></defs>');
    expect(cleaned).not.toContain('<g id="empty-group">');
    expect(cleaned).toContain('<rect x="0" y="0" width="100" height="100" fill="white" />');
  });
});

describe('exportToCanvas filter consistency', () => {
  it('applies identical filter string as Canvas Editor without dropping invert or clobbering on blur', async () => {
    const filters = {
      brightness: 120,
      contrast: 85,
      saturation: 100,
      grayscale: 0,
      sepia: 0,
      blur: 5,
      hueRotate: 45,
      opacity: 1,
      vignette: 0,
      invert: 100,
    };
    let drawnFilter = '';
    const fakeCtx: Record<string, unknown> = {
      filter: 'none',
      save: vi.fn(),
      restore: vi.fn(),
      scale: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      transform: vi.fn(),
      setTransform: vi.fn(),
      setLineDash: vi.fn(),
      clearRect: vi.fn(),
      drawImage: vi.fn(),
      fillRect: vi.fn(() => {
        if (drawnFilter === '' || String(fakeCtx.filter) !== 'none') {
          drawnFilter = String(fakeCtx.filter);
        }
      }),
    };
    const fakeCanvas = {
      width: 100,
      height: 100,
      getContext: () => fakeCtx,
      toBlob: (cb: (b: Blob) => void) => cb(new Blob(['ok'], { type: 'image/png' })),
    } as unknown as HTMLCanvasElement;

    const origCreateElement = document.createElement.bind(document);
    const spy = vi
      .spyOn(document, 'createElement')
      .mockImplementation(((tag: string) =>
        tag === 'canvas' ? fakeCanvas : origCreateElement(tag)) as typeof document.createElement);

    try {
      const layer = {
        id: 'rect-filter',
        type: 'rectangle',
        x: 0,
        y: 0,
        width: 50,
        height: 50,
        color: '#ff0000',
        filters,
      };
      const blob = await exportToCanvas(fakeCanvas, [layer], { width: 100, height: 100 });
      expect(blob).toBeInstanceOf(Blob);
      expect(drawnFilter).toBe(buildFilterString(filters));
    } finally {
      spy.mockRestore();
    }
  });
});

// Minimal valid 1x1 PNG and LittleCMS2 FOGRA39 1x1 4-channel CMYK JPEG fixtures
const PNG_1X1_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVR4nGO4o2HzHwAFZAJAxVYroAAAAABJRU5ErkJggg==';
const CMYK_JPG_1X1_B64 =
  '/9j/7gAOQWRvYmUAZAAAAAAA/9sAQwABAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEB/8AAFAgAAQABBEMRAE0RAFkRAEsRAP/EABUAAQEAAAAAAAAAAAAAAAAAAAoJ/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAA4EQwBNAFkASwAAPwB/AK6H5sD/2Q==';

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function runPrintPdfWithCapturedBlob<T>(
  fn: () => Promise<T>,
  onToBlob?: (cb: (b: Blob) => void, mimeType?: string) => void
): Promise<{ blob: Blob; result: T }> {
  const pngBytes = base64ToUint8Array(PNG_1X1_B64);
  const fakeCtx: Record<string, unknown> = {
    filter: 'none',
    fillStyle: '#000000',
    strokeStyle: '#000000',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    lineWidth: 1,
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    transform: vi.fn(),
    setTransform: vi.fn(),
    setLineDash: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    rect: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    bezierCurveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    clip: vi.fn(),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    getImageData: vi.fn((_x: number, _y: number, w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4).fill(180),
    })),
    createImageData: vi.fn((w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    })),
    putImageData: vi.fn(),
  };
  const fakeCanvas = {
    width: 100,
    height: 100,
    getContext: () => fakeCtx,
    toBlob: (cb: (b: Blob) => void, mimeType?: string) => {
      if (onToBlob) {
        onToBlob(cb, mimeType);
        return;
      }
      cb(new Blob([pngBytes as unknown as BlobPart], { type: 'image/png' }));
    },
  } as unknown as HTMLCanvasElement;

  const origCreateElement = document.createElement.bind(document);
  const createElSpy = vi
    .spyOn(document, 'createElement')
    .mockImplementation(((tag: string) =>
      tag === 'canvas' ? fakeCanvas : origCreateElement(tag)) as typeof document.createElement);

  let capturedBlob: Blob | null = null;
  const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
    if (obj instanceof Blob) {
      capturedBlob = obj;
    }
    return 'blob:mock-print-pdf';
  });

  try {
    const result = await fn();
    if (!capturedBlob) {
      throw new Error('Expected exportToPrintPDF to pass a PDF Blob to URL.createObjectURL');
    }
    return { blob: capturedBlob, result };
  } finally {
    createUrlSpy.mockRestore();
    createElSpy.mockRestore();
  }
}

const TEST_PRINT_LAYERS = [
  {
    id: 'rect-print-1',
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 50,
    height: 50,
    color: '#dc283c',
    opacity: 1,
    rotation: 0,
  },
];

describe('exportToPrintPDF server CMYK separation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls /api/export-cmyk for FOGRA39 and embeds DeviceCMYK JPEG, PDF/X boxes, OutputIntents, and CMYK marks', async () => {
    const cmykBytes = base64ToUint8Array(CMYK_JPG_1X1_B64);
    vi.mocked(authFetch).mockResolvedValueOnce(
      new Response(cmykBytes as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'image/jpeg',
          'X-CMYK-Profile': 'FOGRA39',
          'X-CMYK-Engine': 'sharp-lcms2',
          'X-CMYK-Max-TAC': '292',
          'X-CMYK-Avg-Ink': '0,96,72,7',
        },
      })
    );

    const onResult = vi.fn<(res: PrintPDFExportResult) => void>();
    const { blob: pdfBlob, result } = await runPrintPdfWithCapturedBlob(() =>
      exportToPrintPDF(100, 100, TEST_PRINT_LAYERS, 'flyer-cmyk', {
        colorProfile: 'FOGRA39',
        bleed: 9,
        cropMarks: true,
        onResult,
      })
    );

    expect(result).toEqual({
      colorSpace: 'DeviceCMYK',
      profile: 'FOGRA39',
      engine: 'sharp-lcms2',
      maxTac: 292,
      avgInk: { c: 0, m: 96, y: 72, k: 7 },
      dpi: 72,
      trimSizePt: { width: 100, height: 100 },
    });
    expect(onResult).toHaveBeenCalledWith(result);

    expect(authFetch).toHaveBeenCalledTimes(1);
    const [url, init] = vi.mocked(authFetch).mock.calls[0];
    expect(url).toBe('/api/export-cmyk');
    const parsedBody = JSON.parse(String(init?.body));
    expect(parsedBody.profile).toBe('FOGRA39');
    expect(parsedBody.output).toBe('jpeg');
    expect(parsedBody.imageDataUrl).toMatch(/^data:image\/png;base64,/);

    expect(pdfBlob.type).toBe('application/pdf');
    const pdfBytes = await pdfBlob.arrayBuffer();
    const pdfText = Buffer.from(pdfBytes).toString('latin1');
    expect(pdfText.startsWith('%PDF-')).toBe(true);
    expect(pdfText).toContain('/DeviceCMYK');

    const loadedDoc = await PDFDocument.load(pdfBytes);
    expect(loadedDoc.getSubject()).toBe('ColorProfile:FOGRA39;Quality:print;Colorspace:DeviceCMYK;Engine:LittleCMS2');

    const page = loadedDoc.getPage(0);
    expect(page.getCropBox()).toEqual({ x: 0, y: 0, width: 154, height: 154 });
    expect(page.getTrimBox()).toEqual({ x: 27, y: 27, width: 100, height: 100 });
    expect(page.getBleedBox()).toEqual({ x: 18, y: 18, width: 118, height: 118 });

    const infoRef = loadedDoc.context.trailerInfo.Info;
    const infoDict = infoRef ? loadedDoc.context.lookup(infoRef) : null;
    expect(String((infoDict as any)?.get(PDFName.of('Trapped')))).toBe('/False');
    expect(String((infoDict as any)?.get(PDFName.of('GTS_PDFXVersion')))).toBe('(PDF/X-1a:2001)');
    expect(String((infoDict as any)?.get(PDFName.of('GTS_PDFXConformance')))).toBe('(PDF/X-1a:2001)');

    const intents = loadedDoc.catalog.lookup(PDFName.of('OutputIntents'));
    const intentsStr = intents ? intents.toString() : '';
    expect(intentsStr).toContain('GTS_PDFX');
    expect(intentsStr).toContain('FOGRA39L');

    const contents = page.node.Contents();
    const rawStream =
      contents && typeof (contents as any).get === 'function'
        ? loadedDoc.context.lookup((contents as any).get(0))
        : contents;
    const decodedOps = Buffer.from(decodePDFRawStream(rawStream as any).decode()).toString('latin1');
    expect(decodedOps).toContain('1 1 1 1 K');
    expect(decodedOps).toContain('0 0 0 0.85 k');
    expect(decodedOps).not.toMatch(/\brg\b|\bRG\b/);
  });

  it('falls back gracefully to RGB PNG embedding when /api/export-cmyk fails offline', async () => {
    vi.mocked(authFetch).mockRejectedValueOnce(new Error('Network offline'));

    const { blob: pdfBlob, result } = await runPrintPdfWithCapturedBlob(() =>
      exportToPrintPDF(100, 100, TEST_PRINT_LAYERS, 'flyer-offline', {
        colorProfile: 'SWOP',
      })
    );

    expect(result).toEqual({
      colorSpace: 'DeviceRGB',
      profile: 'SWOP',
      engine: 'client-rgb',
      dpi: 72,
      trimSizePt: { width: 100, height: 100 },
      fallbackReason: 'server CMYK service unavailable',
    });

    expect(authFetch).toHaveBeenCalledTimes(1);
    expect(pdfBlob.type).toBe('application/pdf');
    const pdfBytes = await pdfBlob.arrayBuffer();
    const pdfText = Buffer.from(pdfBytes).toString('latin1');
    expect(pdfText.startsWith('%PDF-')).toBe(true);
    expect(pdfText).not.toContain('/DeviceCMYK');

    const loadedDoc = await PDFDocument.load(pdfBytes);
    expect(loadedDoc.getSubject()).toBe('ColorProfile:SWOP;Quality:print');
  });

  it('reports auth requirement fallbackReason when /api/export-cmyk returns 401', async () => {
    vi.mocked(authFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const { blob: pdfBlob, result } = await runPrintPdfWithCapturedBlob(() =>
      exportToPrintPDF(100, 100, TEST_PRINT_LAYERS, 'flyer-unauth', {
        colorProfile: 'GRACoL',
      })
    );

    expect(result).toEqual({
      colorSpace: 'DeviceRGB',
      profile: 'GRACoL',
      engine: 'client-rgb',
      dpi: 72,
      trimSizePt: { width: 100, height: 100 },
      fallbackReason: 'sign in required for server CMYK',
    });
    expect(pdfBlob.type).toBe('application/pdf');
  });

  it('skips server CMYK separation when colorProfile is sRGB', async () => {
    const { blob: pdfBlob, result } = await runPrintPdfWithCapturedBlob(() =>
      exportToPrintPDF(100, 100, TEST_PRINT_LAYERS, 'digital-srgb', {
        colorProfile: 'sRGB',
      })
    );

    expect(result).toEqual({
      colorSpace: 'DeviceRGB',
      profile: 'sRGB',
      engine: 'client-rgb',
      dpi: 72,
      trimSizePt: { width: 100, height: 100 },
    });
    expect(authFetch).not.toHaveBeenCalled();
    expect(pdfBlob.type).toBe('application/pdf');
    const pdfBytes = await pdfBlob.arrayBuffer();
    const pdfText = Buffer.from(pdfBytes).toString('latin1');
    expect(pdfText.startsWith('%PDF-')).toBe(true);

    const loadedDoc = await PDFDocument.load(pdfBytes);
    expect(loadedDoc.getSubject()).toBe('ColorProfile:sRGB;Quality:print');
  });

  it('scales 300 DPI A4 pixel dimensions back to physical TrimBox and BleedBox PDF points', async () => {
    const cmykBytes = base64ToUint8Array(CMYK_JPG_1X1_B64);
    vi.mocked(authFetch).mockResolvedValueOnce(
      new Response(cmykBytes as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'image/jpeg',
          'X-CMYK-Profile': 'FOGRA39',
          'X-CMYK-Engine': 'sharp-lcms2',
          'X-CMYK-Max-TAC': '288',
        },
      })
    );

    const { blob: pdfBlob, result } = await runPrintPdfWithCapturedBlob(() =>
      exportToPrintPDF(2479, 3508, TEST_PRINT_LAYERS, 'a4-300dpi', {
        colorProfile: 'FOGRA39',
        targetDPI: 300,
        bleed: 9,
        cropMarks: true,
      })
    );

    expect(result.dpi).toBe(300);
    expect(result.trimSizePt).toEqual({ width: 594.96, height: 841.92 });

    const loadedDoc = await PDFDocument.load(await pdfBlob.arrayBuffer());
    const page = loadedDoc.getPage(0);
    expect(page.getTrimBox()).toEqual({ x: 27, y: 27, width: 594.96, height: 841.92 });
    expect(page.getBleedBox()).toEqual({ x: 18, y: 18, width: 612.96, height: 859.92 });
  });

  it('auto-transcodes >3 MB PNG rasters to JPEG so high-res designs still get server CMYK separation', async () => {
    const cmykBytes = base64ToUint8Array(CMYK_JPG_1X1_B64);
    const validPngHead = base64ToUint8Array(PNG_1X1_B64);
    const oversizedPngBytes = new Uint8Array(3_100_000);
    oversizedPngBytes.set(validPngHead, 0);

    vi.mocked(authFetch).mockResolvedValueOnce(
      new Response(cmykBytes as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'image/jpeg',
          'X-CMYK-Profile': 'FOGRA39',
          'X-CMYK-Engine': 'sharp-lcms2',
          'X-CMYK-Max-TAC': '285',
        },
      })
    );

    const { result } = await runPrintPdfWithCapturedBlob(
      () =>
        exportToPrintPDF(2479, 3508, TEST_PRINT_LAYERS, 'a4-heavy-png', {
          colorProfile: 'FOGRA39',
          targetDPI: 300,
        }),
      (cb, mimeType) => {
        if (mimeType === 'image/jpeg') {
          cb(new Blob([cmykBytes as unknown as BlobPart], { type: 'image/jpeg' }));
        } else {
          cb(new Blob([oversizedPngBytes as unknown as BlobPart], { type: 'image/png' }));
        }
      }
    );

    expect(result.colorSpace).toBe('DeviceCMYK');
    expect(authFetch).toHaveBeenCalledTimes(1);
    const [, init] = vi.mocked(authFetch).mock.calls[0];
    const parsedBody = JSON.parse(String(init?.body));
    expect(parsedBody.imageDataUrl).toMatch(/^data:image\/jpeg;base64,/);
  });

  it('uses local LittleCMS2 WASM gamut proofing fallback when server CMYK fails offline and cached ICC exists', async () => {
    vi.mocked(authFetch).mockRejectedValueOnce(new Error('Network offline'));

    const { colorManagement } = await import('./colorManagement');
    const loadSpy = vi.spyOn(colorManagement, 'loadCachedProfileOnly').mockResolvedValueOnce(true);
    const inkSpy = vi.spyOn(colorManagement, 'estimateImageInkCoverage').mockReturnValueOnce({
      maxTac: 242,
      avgInk: { c: 15, m: 40, y: 55, k: 12 },
      overLimitPct: 0,
      tacLimit: 300,
      profileName: 'FOGRA39',
      engine: 'lcms2-wasm',
    });
    const proofSpy = vi
      .spyOn(colorManagement, 'softProofImageData')
      .mockImplementationOnce((rgba) => new Uint8ClampedArray(rgba));

    const origImage = globalThis.Image;
    class MockImage {
      public naturalWidth = 2;
      public naturalHeight = 2;
      public width = 2;
      public height = 2;
      public onload: (() => void) | null = null;
      public onerror: (() => void) | null = null;
      private _src = '';
      public get src() {
        return this._src;
      }
      public set src(value: string) {
        this._src = value;
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    }
    (globalThis as any).Image = MockImage;

    try {
      const { blob: pdfBlob, result } = await runPrintPdfWithCapturedBlob(() =>
        exportToPrintPDF(100, 100, TEST_PRINT_LAYERS, 'flyer-offline-softproof', {
          colorProfile: 'FOGRA39',
        })
      );

      expect(result).toEqual({
        colorSpace: 'DeviceRGB',
        profile: 'FOGRA39',
        engine: 'lcms2-wasm-softproof',
        maxTac: 242,
        avgInk: { c: 15, m: 40, y: 55, k: 12 },
        dpi: 72,
        trimSizePt: { width: 100, height: 100 },
        fallbackReason: 'server CMYK service unavailable',
      });
      expect(loadSpy).toHaveBeenCalledWith('FOGRA39');
      expect(inkSpy).toHaveBeenCalledTimes(1);
      expect(proofSpy).toHaveBeenCalledTimes(1);

      const loadedDoc = await PDFDocument.load(await pdfBlob.arrayBuffer());
      expect(loadedDoc.getSubject()).toContain('Engine:LittleCMS2-SoftProof');
      expect(loadedDoc.getSubject()).toContain('ColorProfile:FOGRA39');
    } finally {
      (globalThis as any).Image = origImage;
      loadSpy.mockRestore();
      inkSpy.mockRestore();
      proofSpy.mockRestore();
    }
  });

  it('retries transient 503 cold-start responses once and records X-CMYK-Quality telemetry', async () => {
    const cmykBytes = base64ToUint8Array(CMYK_JPG_1X1_B64);
    vi.mocked(authFetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Warming up' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(cmykBytes as unknown as BodyInit, {
          status: 200,
          headers: {
            'Content-Type': 'image/jpeg',
            'X-CMYK-Profile': 'FOGRA39',
            'X-CMYK-Engine': 'sharp-lcms2',
            'X-CMYK-Max-TAC': '276',
            'X-CMYK-Quality': '90',
          },
        })
      );

    const { result } = await runPrintPdfWithCapturedBlob(() =>
      exportToPrintPDF(100, 100, TEST_PRINT_LAYERS, 'flyer-retry-503', {
        colorProfile: 'FOGRA39',
      })
    );

    expect(authFetch).toHaveBeenCalledTimes(2);
    expect(result.colorSpace).toBe('DeviceCMYK');
    expect(result.engine).toBe('sharp-lcms2');
    expect(result.maxTac).toBe(276);
    expect(result.jpegQuality).toBe(90);
  });

  it('steps down JPEG transcode quality when 0.96 still exceeds server upload ceiling', async () => {
    const cmykBytes = base64ToUint8Array(CMYK_JPG_1X1_B64);
    const oversizedPng = new Uint8Array(3_300_000);
    oversizedPng.set(base64ToUint8Array(PNG_1X1_B64), 0);
    const oversizedJpg = new Uint8Array(3_400_000);
    oversizedJpg.set(cmykBytes, 0);

    vi.mocked(authFetch).mockResolvedValueOnce(
      new Response(cmykBytes as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'image/jpeg',
          'X-CMYK-Profile': 'FOGRA39',
          'X-CMYK-Engine': 'sharp-lcms2',
          'X-CMYK-Max-TAC': '280',
          'X-CMYK-Quality': '96',
        },
      })
    );

    let jpegAttempt = 0;
    const { result } = await runPrintPdfWithCapturedBlob(
      () =>
        exportToPrintPDF(2479, 3508, TEST_PRINT_LAYERS, 'a4-jpeg-ladder', {
          colorProfile: 'FOGRA39',
          targetDPI: 300,
        }),
      (cb, mimeType) => {
        if (mimeType === 'image/jpeg') {
          jpegAttempt++;
          if (jpegAttempt === 1) {
            cb(new Blob([oversizedJpg as unknown as BlobPart], { type: 'image/jpeg' }));
          } else {
            cb(new Blob([cmykBytes as unknown as BlobPart], { type: 'image/jpeg' }));
          }
        } else {
          cb(new Blob([oversizedPng as unknown as BlobPart], { type: 'image/png' }));
        }
      }
    );

    expect(jpegAttempt).toBe(2);
    expect(result.colorSpace).toBe('DeviceCMYK');
    expect(authFetch).toHaveBeenCalledTimes(1);
    const [, init] = vi.mocked(authFetch).mock.calls[0];
    const parsedBody = JSON.parse(String(init?.body));
    expect(parsedBody.imageDataUrl).toMatch(/^data:image\/jpeg;base64,/);
  });
});

describe('downloadBlob', () => {
  it('should create and click a download link', () => {
    const mockClick = vi.fn();
    const mockAppendChild = vi.fn();
    const mockRemoveChild = vi.fn();
    const mockCreateElement = vi.fn(() => ({
      href: '',
      download: '',
      click: mockClick,
    }));

    Object.defineProperty(document, 'createElement', { value: mockCreateElement });
    Object.defineProperty(document.body, 'appendChild', { value: mockAppendChild });
    Object.defineProperty(document.body, 'removeChild', { value: mockRemoveChild });

    const blob = new Blob(['test'], { type: 'text/plain' });
    downloadBlob(blob, 'test.txt');

    expect(mockCreateElement).toHaveBeenCalledWith('a');
    expect(mockClick).toHaveBeenCalled();
  });
});
