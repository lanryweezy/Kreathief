// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import sharp from 'sharp';
import fs from 'fs';
import { PDFDocument, PDFName, decodePDFRawStream } from 'pdf-lib';

vi.mock('./_auth.js', () => ({
  requireAuth: vi.fn().mockResolvedValue({ id: 'test-user' }),
}));

vi.mock('./_rateLimit.js', () => ({
  checkRateLimitAsync: vi.fn().mockResolvedValue(true),
  getTrustedClientIp: vi.fn().mockReturnValue('127.0.0.1'),
}));

import handler, { resolveCmykIccProfile } from './export-cmyk';
import { checkRateLimitAsync } from './_rateLimit.js';

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: any = null;
  const res: any = {
    setHeader: vi.fn((k: string, v: string | number) => {
      headers[k.toLowerCase()] = String(v);
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((payload: any) => {
      body = payload;
      return res;
    }),
    send: vi.fn((payload: any) => {
      body = payload;
      return res;
    }),
    end: vi.fn(() => res),
    getStatus: () => statusCode,
    getHeaders: () => headers,
    getBody: () => body,
  };
  return res;
}

describe('api/export-cmyk LittleCMS2 ICC separation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resolves official ICC profiles in public/icc for FOGRA39, SWOP, and GRACoL', () => {
    for (const id of ['FOGRA39', 'SWOP', 'GRACoL'] as const) {
      const resolved = resolveCmykIccProfile(id);
      expect(resolved.id).toBe(id);
      expect(resolved.usedIccFile).toBe(true);
      expect(fs.existsSync(resolved.iccPath)).toBe(true);
    }
  });

  it('separates PNG input into 4-channel CMYK JPEG under FOGRA39 with TAC telemetry and user rate limit key', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 4,
        background: { r: 220, g: 40, b: 60, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const req = {
      method: 'POST',
      headers: { origin: 'https://kreathief.app' },
      body: {
        imageDataUrl: `data:image/png;base64,${pngBuffer.toString('base64')}`,
        profile: 'FOGRA39',
        output: 'jpeg',
      },
    };
    const res = createMockRes();

    await handler(req, res);

    expect(res.getStatus()).toBe(200);
    expect(checkRateLimitAsync).toHaveBeenCalledWith('export-cmyk:user:test-user', 10, 60000);
    expect(res.getHeaders()['content-type']).toBe('image/jpeg');
    expect(res.getHeaders()['x-cmyk-profile']).toBe('FOGRA39');
    expect(res.getHeaders()['x-cmyk-engine']).toBe('sharp-lcms2');
    expect(res.getHeaders()['x-cmyk-profile-source']).toBe('icc-file');
    expect(['96', '90', '84', '76']).toContain(res.getHeaders()['x-cmyk-quality']);
    expect(res.getHeaders()['cache-control']).toBe('no-store');
    expect(res.getHeaders()['access-control-expose-headers']).toContain('X-CMYK-Max-TAC');
    expect(res.getHeaders()['access-control-expose-headers']).toContain('X-CMYK-Avg-Ink');
    expect(res.getHeaders()['access-control-expose-headers']).toContain('X-CMYK-Dimensions');
    expect(res.getHeaders()['x-cmyk-avg-ink']).toMatch(/^\d+,\d+,\d+,\d+$/);
    expect(res.getHeaders()['x-cmyk-dimensions']).toBe('16x16');

    const maxTac = Number(res.getHeaders()['x-cmyk-max-tac']);
    expect(Number.isFinite(maxTac)).toBe(true);
    expect(maxTac).toBeGreaterThan(0);
    expect(maxTac).toBeLessThanOrEqual(305);

    const jpegBuffer = res.getBody() as Buffer;
    expect(Buffer.isBuffer(jpegBuffer)).toBe(true);
    const meta = await sharp(jpegBuffer).metadata();
    expect(meta.space).toBe('cmyk');
    expect(meta.channels).toBe(4);
  });

  it('produces distinct CMYK ink separations across FOGRA39, SWOP, and GRACoL ICC LUTs', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 4,
        background: { r: 220, g: 40, b: 60, alpha: 1 },
      },
    })
      .png()
      .toBuffer();
    const imageDataUrl = `data:image/png;base64,${pngBuffer.toString('base64')}`;

    const pixelByProfile: Record<string, number[]> = {};
    for (const profile of ['FOGRA39', 'SWOP', 'GRACoL'] as const) {
      const req = {
        method: 'POST',
        headers: {},
        body: { imageDataUrl, profile, output: 'jpeg' },
      };
      const res = createMockRes();
      await handler(req, res);
      expect(res.getStatus()).toBe(200);

      const raw = await sharp(res.getBody() as Buffer)
        .toColorspace('cmyk')
        .raw()
        .toBuffer({ resolveWithObject: true });
      expect(raw.info.channels).toBe(4);
      pixelByProfile[profile] = Array.from(raw.data.subarray(0, 4));
    }

    expect(pixelByProfile.FOGRA39).not.toEqual(pixelByProfile.SWOP);
    expect(pixelByProfile.FOGRA39).not.toEqual(pixelByProfile.GRACoL);
    expect(pixelByProfile.SWOP).not.toEqual(pixelByProfile.GRACoL);
  });

  it('outputs PDF/X print PDF with TrimBox, BleedBox, and OutputIntents under GRACoL', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 24,
        height: 24,
        channels: 4,
        background: { r: 30, g: 120, b: 200, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const req = {
      method: 'POST',
      headers: {},
      body: {
        imageDataUrl: `data:image/png;base64,${pngBuffer.toString('base64')}`,
        profile: 'GRACoL',
        output: 'pdf',
        bleed: 9,
      },
    };
    const res = createMockRes();

    await handler(req, res);

    expect(res.getStatus()).toBe(200);
    expect(res.getHeaders()['content-type']).toBe('application/pdf');
    expect(res.getHeaders()['x-cmyk-profile']).toBe('GRACoL');

    const pdfBuffer = res.getBody() as Buffer;
    expect(pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdfBuffer.includes('/DeviceCMYK')).toBe(true);

    const loadedDoc = await PDFDocument.load(pdfBuffer);
    const page = loadedDoc.getPage(0);
    expect(page.getCropBox()).toEqual({ x: 0, y: 0, width: 42, height: 42 });
    expect(page.getTrimBox()).toEqual({ x: 9, y: 9, width: 24, height: 24 });
    expect(page.getBleedBox()).toEqual({ x: 0, y: 0, width: 42, height: 42 });

    const infoRef = loadedDoc.context.trailerInfo.Info;
    const infoDict = infoRef ? loadedDoc.context.lookup(infoRef) : null;
    expect(String((infoDict as any)?.get(PDFName.of('Trapped')))).toBe('/False');
    expect(String((infoDict as any)?.get(PDFName.of('GTS_PDFXVersion')))).toBe('(PDF/X-1a:2001)');
    expect(String((infoDict as any)?.get(PDFName.of('GTS_PDFXConformance')))).toBe('(PDF/X-1a:2001)');

    const intents = loadedDoc.catalog.lookup(PDFName.of('OutputIntents'));
    const intentsStr = intents ? intents.toString() : '';
    expect(intentsStr).toContain('GTS_PDFX');
    expect(intentsStr).toContain('CGATS TR 006');
  });

  it('scales PDF TrimBox and BleedBox physically at 72 pt/in when dpi is 300', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 300,
        height: 300,
        channels: 4,
        background: { r: 30, g: 120, b: 200, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const req = {
      method: 'POST',
      headers: {},
      body: {
        imageDataUrl: `data:image/png;base64,${pngBuffer.toString('base64')}`,
        profile: 'FOGRA39',
        output: 'pdf',
        bleed: 9,
        dpi: 300,
      },
    };
    const res = createMockRes();

    await handler(req, res);

    expect(res.getStatus()).toBe(200);
    const loadedDoc = await PDFDocument.load(res.getBody() as Buffer);
    const page = loadedDoc.getPage(0);
    expect(page.getTrimBox()).toEqual({ x: 9, y: 9, width: 72, height: 72 });
    expect(page.getBleedBox()).toEqual({ x: 0, y: 0, width: 90, height: 90 });
  });

  it('flattens transparent PNG regions onto paper white instead of black', async () => {
    const transparentPng = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer();

    const req = {
      method: 'POST',
      headers: {},
      body: {
        imageDataUrl: `data:image/png;base64,${transparentPng.toString('base64')}`,
        profile: 'FOGRA39',
        output: 'jpeg',
      },
    };
    const res = createMockRes();

    await handler(req, res);
    expect(res.getStatus()).toBe(200);

    const raw = await sharp(res.getBody() as Buffer)
      .toColorspace('cmyk')
      .raw()
      .toBuffer({ resolveWithObject: true });
    const [c, m, y, k] = Array.from(raw.data.subarray(0, 4));
    expect(c).toBeLessThanOrEqual(5);
    expect(m).toBeLessThanOrEqual(5);
    expect(y).toBeLessThanOrEqual(5);
    expect(k).toBeLessThanOrEqual(5);
  });

  it('rejects corrupted image payloads as 400 without logging raw base64', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const secretPayload = 'dGhpcy1pcy1ub3QtYS12YWxpZC1wbmctcGF5bG9hZC1mb3Itc2hhcnA=';
    const req = {
      method: 'POST',
      headers: {},
      body: {
        imageDataUrl: `data:image/png;base64,${secretPayload}`,
        profile: 'FOGRA39',
        output: 'jpeg',
      },
    };
    const res = createMockRes();

    try {
      await handler(req, res);
      expect(res.getStatus()).toBe(400);
      expect(res.getBody()).toEqual({ error: 'Unsupported or corrupted image data' });
      const serializedLogs = errorSpy.mock.calls.map((args) => JSON.stringify(args)).join('\n');
      expect(serializedLogs).not.toContain(secretPayload);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('rejects requests missing both imageUrl and imageDataUrl or using malformed data URLs', async () => {
    const missingReq = { method: 'POST', headers: {}, body: { profile: 'FOGRA39' } };
    const missingRes = createMockRes();
    await handler(missingReq, missingRes);
    expect(missingRes.getStatus()).toBe(400);

    const badDataReq = {
      method: 'POST',
      headers: {},
      body: { imageDataUrl: 'data:text/plain;base64,SGVsbG8gd29ybGQgZnJvbSB0ZXN0', profile: 'FOGRA39' },
    };
    const badDataRes = createMockRes();
    await handler(badDataReq, badDataRes);
    expect(badDataRes.getStatus()).toBe(400);
  });

  it('renders CMYK registration crop marks and K-only slug text in server PDF when cropMarks is enabled', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 300,
        height: 300,
        channels: 4,
        background: { r: 220, g: 40, b: 60, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const req = {
      method: 'POST',
      headers: {},
      body: {
        imageDataUrl: `data:image/png;base64,${pngBuffer.toString('base64')}`,
        profile: 'FOGRA39',
        output: 'pdf',
        bleed: 9,
        dpi: 300,
        cropMarks: true,
        title: 'Press Poster',
      },
    };
    const res = createMockRes();

    await handler(req, res);
    expect(res.getStatus()).toBe(200);
    expect(res.getHeaders()['content-type']).toBe('application/pdf');

    const loadedDoc = await PDFDocument.load(res.getBody() as Buffer);
    expect(loadedDoc.getTitle()).toBe('Press Poster');
    const intents = loadedDoc.catalog.lookup(PDFName.of('OutputIntents'));
    expect(intents ? intents.toString() : '').toContain('FOGRA39L');

    const page = loadedDoc.getPage(0);
    expect(page.getTrimBox()).toEqual({ x: 27, y: 27, width: 72, height: 72 });
    expect(page.getBleedBox()).toEqual({ x: 18, y: 18, width: 90, height: 90 });
    expect(page.getCropBox()).toEqual({ x: 0, y: 0, width: 126, height: 126 });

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
});
