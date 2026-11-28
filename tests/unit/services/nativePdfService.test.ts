import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { exportArtboardToNativePdf } from '../../../services/nativePdfService';
import { Artboard, TextLayer, ShapeLayer } from '../../../types';

describe('nativePdfService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('falls back to Helvetica regular if embedding bold standard font throws', async () => {
    const originalEmbed = PDFDocument.prototype.embedFont;
    const embedSpy = vi.spyOn(PDFDocument.prototype, 'embedFont');
    embedSpy.mockImplementation(async function (this: PDFDocument, ...args: Parameters<PDFDocument['embedFont']>) {
      if (args[0] === StandardFonts.HelveticaBold) {
        throw new Error('Font style bold not available');
      }
      return originalEmbed.apply(this, args);
    });

    const textLayer: TextLayer = {
      id: 'text-1',
      type: 'text',
      x: 10,
      y: 10,
      width: 100,
      height: 50,
      text: 'Hello World',
      fontSize: 16,
      color: '#000000',
      fontWeight: '700',
      fontStyle: 'normal',
      fontFamily: 'Arial',
      textAlign: 'left',
    };

    const artboard: Artboard = {
      id: 'ab-1',
      type: 'artboard',
      x: 0,
      y: 0,
      width: 800,
      height: 600,
      layers: [textLayer],
    };

    const blob = await exportArtboardToNativePdf(artboard, 'transparent');
    expect(blob.type).toBe('application/pdf');
    expect(blob.size).toBeGreaterThan(100);
    expect(embedSpy).toHaveBeenCalledWith(StandardFonts.HelveticaBold);
    expect(embedSpy).toHaveBeenCalledWith(StandardFonts.Helvetica);

    const header = await blob.slice(0, 5).text();
    expect(header).toBe('%PDF-');
  });

  it('renders native vector shapes, bleed, and crop marks into a valid multi-object PDF', async () => {
    const rectLayer: ShapeLayer = {
      id: 'rect-1',
      type: 'rectangle',
      x: 24,
      y: 24,
      width: 200,
      height: 120,
      color: '#7c3aed',
      cornerRadius: 12,
    };

    const artboard: Artboard = {
      id: 'ab-2',
      type: 'artboard',
      x: 0,
      y: 0,
      width: 400,
      height: 300,
      layers: [rectLayer],
    };

    const blob = await exportArtboardToNativePdf(artboard, '#ffffff', { bleed: 9, cropMarks: true });
    expect(blob.size).toBeGreaterThan(200);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
  });
});
