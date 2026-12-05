// @vitest-environment node
import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import {
  ColorManagementService,
  DEFAULT_SOFT_PROOF_COLOR_MATRIX,
  GAMUT_DELTA_E_WARNING,
  STANDARD_ICC_PROFILES,
  WASM_BATCH_MAX_PIXELS,
  computeCiede2000,
  resolveStandardIccProfile,
  type StandardCmykProfileId,
} from './colorManagement';
import { auditArtboardCmykGamut, buildCmykSafeLayerPatches } from '../utils/cmykSoftProof';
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
      expect(neutralGray.deltaE).toBeLessThan(GAMUT_DELTA_E_WARNING);
    } finally {
      svc.dispose();
    }
  });

  it('resolves GRACoL 340% TAC limit case-insensitively and aligns perceptual soft-proofing with fwdTransform', async () => {
    expect(resolveStandardIccProfile('GRACoL')?.tacLimit).toBe(340);
    expect(resolveStandardIccProfile('GRACOL')?.tacLimit).toBe(340);
    expect(resolveStandardIccProfile('gracol')?.tacLimit).toBe(340);

    const svc = new ColorManagementService();
    try {
      await svc.setCmykProfileFromBytes('GRACoL', readIccBytes('GRACoL'));

      const gamut = svc.checkGamutRgb(12, 18, 22);
      expect(gamut.profileName).toBe('GRACoL');
      expect(gamut.tacLimit).toBe(340);

      const rgba = new Uint8ClampedArray([12, 18, 22, 255, 200, 40, 80, 255]);
      const report = svc.estimateImageInkCoverage(rgba, 2, 1);
      expect(report.profileName).toBe('GRACoL');
      expect(report.tacLimit).toBe(340);

      // Soft-proof transform uses INTENT_PERCEPTUAL matching fwdTransform so round-trip agrees closely
      // (allowing small delta from 0-100% integer CMYK quantization in transformRgbToCmyk)
      const proofed = svc.softProofRgb(220, 40, 60);
      const separated = svc.transformRgbToCmyk(220, 40, 60);
      const roundTripped = svc.transformCmykToRgb(separated.c, separated.m, separated.y, separated.k);
      expect(Math.abs(proofed.r - roundTripped.r)).toBeLessThanOrEqual(15);
      expect(Math.abs(proofed.g - roundTripped.g)).toBeLessThanOrEqual(15);
      expect(Math.abs(proofed.b - roundTripped.b)).toBeLessThanOrEqual(15);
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

  it('fits distinct 20-number SVG feColorMatrix values across FOGRA39, SWOP, and GRACoL and resets on dispose', async () => {
    const svc = new ColorManagementService();
    try {
      expect(svc.getSoftProofColorMatrix()).toBe(DEFAULT_SOFT_PROOF_COLOR_MATRIX);

      const matrices: Record<string, string> = {};
      for (const id of ['FOGRA39', 'SWOP', 'GRACoL'] as const) {
        await svc.setCmykProfileFromBytes(id, readIccBytes(id));
        const mat = svc.getSoftProofColorMatrix();
        const nums = mat.trim().split(/\s+/).map(Number);
        expect(nums).toHaveLength(20);
        expect(nums.every((n) => Number.isFinite(n))).toBe(true);
        matrices[id] = mat;
      }

      expect(matrices.FOGRA39).not.toBe(matrices.SWOP);
      expect(matrices.FOGRA39).not.toBe(matrices.GRACoL);
      expect(matrices.SWOP).not.toBe(matrices.GRACoL);

      svc.dispose();
      expect(svc.getSoftProofColorMatrix()).toBe(DEFAULT_SOFT_PROOF_COLOR_MATRIX);
    } finally {
      svc.dispose();
    }
  });

  it('prevents stale slower ICC fetches from overwriting a newer profile switch', async () => {
    const swopBytes = readIccBytes('SWOP');
    const gracolBytes = readIccBytes('GRACoL');

    let resolveSwop!: (res: Response) => void;
    const swopPromise = new Promise<Response>((res) => {
      resolveSwop = res;
    });

    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('SWOP')) {
        return swopPromise;
      }
      const copy = new Uint8Array(gracolBytes.byteLength);
      copy.set(gracolBytes);
      return Promise.resolve(new Response(copy.buffer, { status: 200 }));
    }) as typeof fetch;

    const svc = new ColorManagementService();
    try {
      const slowCall = svc.loadStandardProfile('SWOP');
      const fastCall = svc.loadStandardProfile('GRACoL');
      expect(await fastCall).toBe(true);

      const swopCopy = new Uint8Array(swopBytes.byteLength);
      swopCopy.set(swopBytes);
      resolveSwop(new Response(swopCopy.buffer, { status: 200 }));
      expect(await slowCall).toBe(false);

      const status = svc.getStatus();
      expect(status.profileName).toBe('GRACoL');
      expect(status.isLoading).toBe(false);
    } finally {
      globalThis.fetch = origFetch;
      svc.dispose();
    }
  });

  it('persists downloaded ICC profiles in CacheStorage for offline reuse across service instances', async () => {
    const swopBytes = readIccBytes('SWOP');
    const store = new Map<string, Uint8Array>();
    const putSpy = vi.fn(async (key: RequestInfo | URL, response: Response) => {
      const buf = new Uint8Array(await response.arrayBuffer());
      store.set(String(key), buf);
    });
    const matchSpy = vi.fn(async (key: RequestInfo | URL) => {
      const hit = store.get(String(key));
      if (!hit) {
        return undefined;
      }
      const copy = new Uint8Array(hit.byteLength);
      copy.set(hit);
      return new Response(copy.buffer, { status: 200 });
    });

    const origCaches = (globalThis as any).caches;
    const origFetch = globalThis.fetch;
    (globalThis as any).caches = {
      open: vi.fn().mockResolvedValue({ put: putSpy, match: matchSpy }),
    };

    try {
      globalThis.fetch = vi.fn(() => {
        const copy = new Uint8Array(swopBytes.byteLength);
        copy.set(swopBytes);
        return Promise.resolve(new Response(copy.buffer, { status: 200 }));
      }) as typeof fetch;

      const svc1 = new ColorManagementService();
      expect(await svc1.loadStandardProfile('SWOP')).toBe(true);
      expect(putSpy).toHaveBeenCalledTimes(1);
      svc1.dispose();

      // Offline second instance with failing network must hit persistent CacheStorage
      const failingFetch = vi.fn(() => Promise.reject(new Error('Network offline')));
      globalThis.fetch = failingFetch as typeof fetch;

      const svc2 = new ColorManagementService();
      expect(await svc2.loadStandardProfile('SWOP')).toBe(true);
      expect(failingFetch).not.toHaveBeenCalled();
      expect(svc2.getStatus().engine).toBe('lcms2-wasm');
      expect(svc2.getStatus().profileName).toBe('SWOP');
      svc2.dispose();
    } finally {
      (globalThis as any).caches = origCaches;
      globalThis.fetch = origFetch;
    }
  });

  it('caches repeated gamut lookups per profile and invalidates cache on profile switch', async () => {
    const svc = new ColorManagementService();
    try {
      await svc.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));
      const first = svc.checkGamutRgb(220, 40, 60);
      const cached = svc.checkGamutRgb(220, 40, 60);
      expect(cached).toBe(first);

      await svc.setCmykProfileFromBytes('SWOP', readIccBytes('SWOP'));
      const afterSwitch = svc.checkGamutRgb(220, 40, 60);
      expect(afterSwitch).not.toBe(first);
      expect(afterSwitch.profileName).toBe('SWOP');
      expect(afterSwitch.cmyk).not.toEqual(first.cmyk);
    } finally {
      svc.dispose();
    }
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

  it('preserves neutral white, mid-gray, and realistic press black in fitted feColorMatrix across all profiles', async () => {
    const svc = new ColorManagementService();
    const applyMatrix = (nums: number[], r: number, g: number, b: number) =>
      [0, 1, 2].map((ch) => {
        const offset = ch * 5;
        return Math.round(
          Math.max(0, Math.min(1, nums[offset] * r + nums[offset + 1] * g + nums[offset + 2] * b + nums[offset + 4])) *
            255
        );
      });

    try {
      for (const id of ['FOGRA39', 'SWOP', 'GRACoL'] as const) {
        await svc.setCmykProfileFromBytes(id, readIccBytes(id));
        const nums = svc.getSoftProofColorMatrix().trim().split(/\s+/).map(Number);

        const white = applyMatrix(nums, 1, 1, 1);
        expect(white[0]).toBeGreaterThanOrEqual(254);
        expect(white[1]).toBeGreaterThanOrEqual(254);
        expect(white[2]).toBeGreaterThanOrEqual(254);

        const gray = applyMatrix(nums, 0.5, 0.5, 0.5);
        expect(Math.max(...gray) - Math.min(...gray)).toBeLessThanOrEqual(2);

        const black = applyMatrix(nums, 0, 0, 0);
        for (const ch of black) {
          expect(ch).toBeGreaterThanOrEqual(20);
          expect(ch).toBeLessThanOrEqual(40);
        }
        expect(Math.max(...black) - Math.min(...black)).toBeLessThanOrEqual(2);
      }
    } finally {
      svc.dispose();
    }
  });

  it('audits and patches ShapeLayer gradient stops, TextLayer gradients, and TextLayer strokes under LittleCMS2', async () => {
    await colorManagement.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));

    const shapeLayer = {
      id: 'shape-grad-1',
      name: 'Gradient Shape',
      type: 'rectangle' as const,
      x: 0,
      y: 0,
      width: 120,
      height: 80,
      rotation: 0,
      opacity: 1,
      color: '#445566',
      cornerRadius: 0,
      gradient: {
        enabled: true,
        type: 'linear' as const,
        colors: [
          { color: '#00ff00', position: 0 },
          { color: '#0000ff', position: 1 },
        ],
      },
    };

    const textLayer = {
      id: 'text-grad-1',
      name: 'Neon Headline',
      type: 'text' as const,
      text: 'SALE',
      fontSize: 32,
      fontWeight: '700',
      fontStyle: 'normal' as const,
      textDecoration: 'none',
      color: '#334455',
      fontFamily: 'Inter',
      textAlign: 'left' as const,
      letterSpacing: 0,
      lineHeight: 1.2,
      textTransform: 'none' as const,
      x: 10,
      y: 10,
      width: 100,
      height: 40,
      rotation: 0,
      opacity: 1,
      gradient: {
        enabled: true,
        startColor: '#00ffff',
        endColor: '#445566',
        angle: 90,
      },
      stroke: {
        enabled: true,
        width: 2,
        color: '#00ff00',
      },
    };

    const artboard = {
      id: 'ab-grad',
      name: 'Print',
      x: 0,
      y: 0,
      width: 800,
      height: 600,
      backgroundColor: '#ffffff',
      layers: [shapeLayer, textLayer],
    };

    const report = auditArtboardCmykGamut(artboard, '#ffffff');
    const props = report.findings.map((f) => f.property);
    expect(props).toContain('gradient-stop');
    expect(props).toContain('gradient-start');
    expect(props).toContain('stroke');

    const patches = buildCmykSafeLayerPatches(report, [shapeLayer, textLayer]);
    const shapePatch = patches.find((p) => p.id === 'shape-grad-1')?.changes as any;
    expect(shapePatch.gradient.colors[0].color).not.toBe('#00ff00');
    expect(shapePatch.gradient.colors[1].color).not.toBe('#0000ff');

    const textPatch = patches.find((p) => p.id === 'text-grad-1')?.changes as any;
    expect(textPatch.gradient.startColor).not.toBe('#00ffff');
    expect(textPatch.stroke.color).not.toBe('#00ff00');
  });

  it('loadCachedProfileOnly activates from CacheStorage without network fetch and returns false if uncached', async () => {
    const fograBytes = readIccBytes('FOGRA39');
    const store = new Map<string, Uint8Array>();
    const origCaches = (globalThis as any).caches;
    const origFetch = globalThis.fetch;

    (globalThis as any).caches = {
      open: vi.fn().mockResolvedValue({
        match: vi.fn(async (key: RequestInfo | URL) => {
          const hit = store.get(String(key));
          if (!hit) {
            return undefined;
          }
          const copy = new Uint8Array(hit.byteLength);
          copy.set(hit);
          return new Response(copy.buffer, { status: 200 });
        }),
        put: vi.fn(),
      }),
    };
    const fetchSpy = vi.fn(() => Promise.reject(new Error('Should never fetch')));
    globalThis.fetch = fetchSpy as typeof fetch;

    const svc = new ColorManagementService();
    try {
      expect(await svc.loadCachedProfileOnly('FOGRA39')).toBe(false);
      expect(fetchSpy).not.toHaveBeenCalled();

      store.set(STANDARD_ICC_PROFILES.FOGRA39.url, fograBytes);
      expect(await svc.loadCachedProfileOnly('FOGRA39')).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(svc.getStatus().engine).toBe('lcms2-wasm');
      expect(svc.getStatus().profileName).toBe('FOGRA39');
    } finally {
      (globalThis as any).caches = origCaches;
      globalThis.fetch = origFetch;
      svc.dispose();
    }
  });

  it('transformRgbBatchToCmyk matches single-pixel transformRgbToCmyk identically across multi-pixel input', async () => {
    const svc = new ColorManagementService();
    try {
      await svc.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));
      const pixels: Array<[number, number, number]> = [
        [220, 40, 60],
        [0, 255, 0],
        [30, 120, 200],
      ];
      const packed = new Uint8Array(pixels.flat());
      const batchOut = svc.transformRgbBatchToCmyk(packed, pixels.length);
      expect(batchOut.length).toBe(pixels.length * 4);

      pixels.forEach(([r, g, b], idx) => {
        const single = svc.transformRgbToCmyk(r, g, b);
        const batchPct = {
          c: Math.round((batchOut[idx * 4] / 255) * 100),
          m: Math.round((batchOut[idx * 4 + 1] / 255) * 100),
          y: Math.round((batchOut[idx * 4 + 2] / 255) * 100),
          k: Math.round((batchOut[idx * 4 + 3] / 255) * 100),
        };
        expect(batchPct).toEqual(single);
      });
    } finally {
      svc.dispose();
    }
  });

  it('estimateImageInkCoverage ignores transparent pixels and matches FOGRA39 ink coverage metrics', async () => {
    const svc = new ColorManagementService();
    try {
      await svc.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));
      const single = svc.transformRgbToCmyk(220, 40, 60);

      // 2 pixels: saturated red opaque + black fully transparent (ignored)
      const rgba = new Uint8ClampedArray([220, 40, 60, 255, 0, 0, 0, 0]);
      const report = svc.estimateImageInkCoverage(rgba, 2, 1);

      expect(report.engine).toBe('lcms2-wasm');
      expect(report.profileName).toBe('FOGRA39');
      expect(report.tacLimit).toBe(300);
      expect(Math.abs(report.avgInk.c - single.c)).toBeLessThanOrEqual(2);
      expect(Math.abs(report.avgInk.m - single.m)).toBeLessThanOrEqual(2);
      expect(Math.abs(report.avgInk.y - single.y)).toBeLessThanOrEqual(2);
      expect(Math.abs(report.avgInk.k - single.k)).toBeLessThanOrEqual(2);
      expect(report.maxTac).toBeLessThanOrEqual(305);
    } finally {
      svc.dispose();
    }
  });

  it('chunks buffers larger than WASM_BATCH_MAX_PIXELS across strip boundaries consistently', async () => {
    const svc = new ColorManagementService();
    try {
      await svc.setCmykProfileFromBytes('FOGRA39', readIccBytes('FOGRA39'));

      const width = 700;
      const height = 100;
      const totalPixels = width * height;
      expect(totalPixels).toBeGreaterThan(WASM_BATCH_MAX_PIXELS);

      const rgba = new Uint8ClampedArray(totalPixels * 4);
      const rgb = new Uint8Array(totalPixels * 3);
      const boundarySamples: Array<{ idx: number; r: number; g: number; b: number; a: number }> = [
        { idx: 0, r: 220, g: 40, b: 60, a: 255 },
        { idx: WASM_BATCH_MAX_PIXELS - 1, r: 15, g: 185, b: 95, a: 200 },
        { idx: WASM_BATCH_MAX_PIXELS, r: 30, g: 120, b: 225, a: 128 },
        { idx: totalPixels - 1, r: 245, g: 210, b: 35, a: 250 },
      ];

      for (let p = 0; p < totalPixels; p++) {
        rgba[p * 4] = 40;
        rgba[p * 4 + 1] = 80;
        rgba[p * 4 + 2] = 160;
        rgba[p * 4 + 3] = 255;
        rgb[p * 3] = 40;
        rgb[p * 3 + 1] = 80;
        rgb[p * 3 + 2] = 160;
      }

      // Mark one fully transparent pixel across the boundary to confirm it is ignored in coverage
      rgba[10 * 4 + 3] = 0;

      for (const s of boundarySamples) {
        rgba[s.idx * 4] = s.r;
        rgba[s.idx * 4 + 1] = s.g;
        rgba[s.idx * 4 + 2] = s.b;
        rgba[s.idx * 4 + 3] = s.a;
        rgb[s.idx * 3] = s.r;
        rgb[s.idx * 3 + 1] = s.g;
        rgb[s.idx * 3 + 2] = s.b;
      }

      const proofed = svc.softProofImageData(rgba, width, height);
      expect(proofed.length).toBe(rgba.length);
      expect(proofed[10 * 4 + 3]).toBe(0);

      const batchCmyk = svc.transformRgbBatchToCmyk(rgb, totalPixels);
      expect(batchCmyk.length).toBe(totalPixels * 4);

      for (const s of boundarySamples) {
        const expectedProof = svc.softProofRgb(s.r, s.g, s.b);
        expect(proofed[s.idx * 4]).toBe(expectedProof.r);
        expect(proofed[s.idx * 4 + 1]).toBe(expectedProof.g);
        expect(proofed[s.idx * 4 + 2]).toBe(expectedProof.b);
        expect(proofed[s.idx * 4 + 3]).toBe(s.a);

        const expectedCmyk = svc.transformRgbToCmyk(s.r, s.g, s.b);
        const gotCmyk = {
          c: Math.round((batchCmyk[s.idx * 4] / 255) * 100),
          m: Math.round((batchCmyk[s.idx * 4 + 1] / 255) * 100),
          y: Math.round((batchCmyk[s.idx * 4 + 2] / 255) * 100),
          k: Math.round((batchCmyk[s.idx * 4 + 3] / 255) * 100),
        };
        expect(Math.abs(gotCmyk.c - expectedCmyk.c)).toBeLessThanOrEqual(1);
        expect(Math.abs(gotCmyk.m - expectedCmyk.m)).toBeLessThanOrEqual(1);
        expect(Math.abs(gotCmyk.y - expectedCmyk.y)).toBeLessThanOrEqual(1);
        expect(Math.abs(gotCmyk.k - expectedCmyk.k)).toBeLessThanOrEqual(1);
      }

      const coverage = svc.estimateImageInkCoverage(rgba, width, height);
      expect(coverage.engine).toBe('lcms2-wasm');
      expect(coverage.maxTac).toBeGreaterThan(0);
      expect(coverage.maxTac).toBeLessThanOrEqual(305);
      expect(coverage.avgInk.c).toBeGreaterThanOrEqual(0);
      expect(coverage.avgInk.c).toBeLessThanOrEqual(100);
    } finally {
      svc.dispose();
    }
  });

  it('computes ISO/CIE CIEDE2000 matching Sharma, Wu & Dalal (2005) reference test pairs', () => {
    expect(computeCiede2000([50, 0, 0], [50, 0, 0])).toBe(0);
    expect(computeCiede2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(computeCiede2000([50, 3.1571, -77.2803], [50, 0, -82.7485])).toBeCloseTo(2.8615, 3);
  });
});
