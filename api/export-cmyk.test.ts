// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import sharp from 'sharp';
import fs from 'fs';

vi.mock('./_auth.js', () => ({
  requireAuth: vi.fn().mockResolvedValue({ userId: 'test-user' }),
}));

vi.mock('./_rateLimit.js', () => ({
  checkRateLimitAsync: vi.fn().mockResolvedValue(true),
}));

import handler, { resolveCmykIccProfile } from './export-cmyk';

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: any = null;
  const res = {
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

  it('separates PNG input into 4-channel CMYK JPEG under FOGRA39', async () => {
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
    expect(res.getHeaders()['content-type']).toBe('image/jpeg');
    expect(res.getHeaders()['x-cmyk-profile']).toBe('FOGRA39');
    expect(res.getHeaders()['x-cmyk-engine']).toBe('sharp-lcms2');
    expect(res.getHeaders()['cache-control']).toBe('no-store');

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

  it('outputs DeviceCMYK print PDF when output is pdf under GRACoL', async () => {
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
});
