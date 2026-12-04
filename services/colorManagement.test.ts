// @vitest-environment node
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { ColorManagementService, STANDARD_ICC_PROFILES, type StandardCmykProfileId } from './colorManagement';
import { auditArtboardCmykGamut } from '../utils/cmykSoftProof';
import { rgbToHex } from '../utils/colorUtils';
import { colorManagement } from './colorManagement';

function readIccBytes(profileId: StandardCmykProfileId): Uint8Array {
  const filename = path.basename(STANDARD_ICC_PROFILES[profileId].url);
  return new Uint8Array(fs.readFileSync(path.resolve(process.cwd(), 'public', 'icc', filename)));
}

describe('ColorManagementService LittleCMS2 WASM engine', () => {
  afterEach(() => {
    colorManagement.dispose();
  });

  it('loads FOGRA39, SWOP, and GRACoL ICC profiles via LittleCMS2 WASM and reports active status', async () => {
    const svc = new ColorManagementService();
    try {
      for (const id of ['FOGRA39', 'SWOP', 'GRACoL'] as const) {
        const loaded = await svc.setCmykProfileFromBytes(id, readIccBytes(id));
        expect(loaded).toBe(true);
        const status = svc.getStatus();
        expect(status.engine).toBe('lcms2-wasm');
        expect(status.profileName).toBe(id);
        expect(status.version).toBe(2160);
        expect(status.profileDescription).toBeTruthy();
        expect(svc.isIccActive()).toBe(true);
      }
    } finally {
      svc.dispose();
    }
  });

  it('produces distinct CMYK separations across FOGRA39, SWOP, and GRACoL for the same sRGB input', async () => {
    const svc = new ColorManagementService();
    try {
      await svc.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));
      const fogra = svc.transformRgbToCmyk(220, 40, 60);

      await svc.setCmykProfileFromBytes('SWOP', readIccBytes('SWOP'));
      const swop = svc.transformRgbToCmyk(220, 40, 60);

      await svc.setCmykProfileFromBytes('GRACoL', readIccBytes('GRACoL'));
      const gracol = svc.transformRgbToCmyk(220, 40, 60);

      expect(fogra).not.toEqual(swop);
      expect(fogra).not.toEqual(gracol);
      expect(swop).not.toEqual(gracol);
    } finally {
      svc.dispose();
    }
  });

  it('matches server-side sharp LittleCMS2 CMYK separation within +-2 percentage points', async () => {
    const svc = new ColorManagementService();
    try {
      await svc.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));
      const browserCmyk = svc.transformRgbToCmyk(220, 40, 60);

      const png = await sharp({
        create: { width: 1, height: 1, channels: 3, background: { r: 220, g: 40, b: 60 } },
      })
        .png()
        .toBuffer();
      const iccPath = path.resolve(process.cwd(), 'public', 'icc', 'Coated_Fogra39L_VIGC_300.icc');
      const sharpRaw = await sharp(png)
        .toColorspace('srgb')
        .withIccProfile(iccPath, { attach: false })
        .raw()
        .toBuffer();

      const serverCmyk = {
        c: Math.round((sharpRaw[0] / 255) * 100),
        m: Math.round((sharpRaw[1] / 255) * 100),
        y: Math.round((sharpRaw[2] / 255) * 100),
        k: Math.round((sharpRaw[3] / 255) * 100),
      };

      expect(Math.abs(browserCmyk.c - serverCmyk.c)).toBeLessThanOrEqual(2);
      expect(Math.abs(browserCmyk.m - serverCmyk.m)).toBeLessThanOrEqual(2);
      expect(Math.abs(browserCmyk.y - serverCmyk.y)).toBeLessThanOrEqual(2);
      expect(Math.abs(browserCmyk.k - serverCmyk.k)).toBeLessThanOrEqual(2);
    } finally {
      svc.dispose();
    }
  });

  it('detects out-of-gamut neon colors vs in-gamut neutrals using real ICC proofing transforms', async () => {
    const svc = new ColorManagementService();
    try {
      await svc.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));

      const neonGreen = svc.checkGamutRgb(0, 255, 0);
      expect(neonGreen.inGamut).toBe(false);
      expect(neonGreen.severity).toBe('critical');
      expect(neonGreen.deltaE).toBeGreaterThan(15);
      expect(neonGreen.proofedRgb).not.toEqual({ r: 0, g: 255, b: 0 });

      const neutralGray = svc.checkGamutRgb(128, 128, 128);
      expect(neutralGray.inGamut).toBe(true);
      expect(neutralGray.severity).toBeNull();
      expect(neutralGray.deltaE).toBeLessThan(5);
    } finally {
      svc.dispose();
    }
  });

  it('round-trips CMYK->RGB and batch soft-proofs RGBA pixels while preserving alpha verbatim', async () => {
    const svc = new ColorManagementService();
    try {
      await svc.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));

      const roundTripped = svc.transformCmykToRgb(0, 96, 72, 7);
      expect(roundTripped.r).toBeGreaterThan(180);
      expect(roundTripped.g).toBeLessThan(80);
      expect(roundTripped.b).toBeLessThan(90);

      // 3 pixels: neon green (alpha 255), pure cyan-ish (alpha 128), transparent (alpha 0)
      const rgbaIn = new Uint8ClampedArray([0, 255, 0, 255, 0, 200, 255, 128, 120, 60, 30, 0]);
      const rgbaOut = svc.softProofImageData(rgbaIn, 3, 1);

      expect(rgbaOut.length).toBe(12);
      expect(rgbaOut[3]).toBe(255);
      expect(rgbaOut[7]).toBe(128);
      expect(rgbaOut[11]).toBe(0);
      // Neon green shifts noticeably after FOGRA39 proofing
      expect(rgbaOut[0]).toBeGreaterThan(0);
      expect(rgbaOut[1]).toBeLessThan(255);
    } finally {
      svc.dispose();
    }
  });

  it('wires real LittleCMS2 ICC gamut auditing into auditArtboardCmykGamut when active', async () => {
    await colorManagement.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));
    const expectedProof = colorManagement.softProofRgb(0, 255, 0);
    const expectedHex = rgbToHex(expectedProof.r, expectedProof.g, expectedProof.b);

    const report = auditArtboardCmykGamut(
      {
        id: 'ab-1',
        name: 'Print Flyer',
        x: 0,
        y: 0,
        width: 800,
        height: 600,
        backgroundColor: '#ffffff',
        layers: [
          {
            id: 'neon-shape',
            name: 'Neon CTA',
            type: 'rectangle',
            x: 10,
            y: 10,
            width: 100,
            height: 40,
            rotation: 0,
            opacity: 1,
            color: '#00ff00',
            cornerRadius: 0,
          },
        ],
      },
      '#ffffff'
    );

    expect(report.findings.length).toBe(1);
    expect(report.findings[0].reason).toContain('FOGRA39 ICC gamut');
    expect(report.findings[0].safeHex).toBe(expectedHex);
  });

  it('dispose releases WASM handles and reverts status to math-fallback', async () => {
    const svc = new ColorManagementService();
    await svc.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));
    expect(svc.isIccActive()).toBe(true);

    svc.dispose();
    expect(svc.isIccActive()).toBe(false);
    expect(svc.getStatus()).toEqual({
      engine: 'math-fallback',
      profileName: null,
      profileDescription: null,
      isLoading: false,
      version: null,
      error: null,
    });
  });
});
