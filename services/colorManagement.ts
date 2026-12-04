import { RGB, CMYK } from '../utils/colorUtils';
import { log } from '../utils/log';
import type { LcmsModule } from 'lcms-wasm';

export interface ICCProfile {
  name: string;
  type: 'RGB' | 'CMYK';
  buffer?: ArrayBuffer;
}

export type StandardCmykProfileId = 'FOGRA39' | 'SWOP' | 'GRACoL';

export const STANDARD_ICC_PROFILES: Record<StandardCmykProfileId, { name: string; url: string; tacLimit: number }> = {
  FOGRA39: {
    name: 'FOGRA39',
    url: '/icc/Coated_Fogra39L_VIGC_300.icc',
    tacLimit: 300,
  },
  SWOP: {
    name: 'SWOP',
    url: '/icc/SWOP2006_Coated3v2.icc',
    tacLimit: 300,
  },
  GRACoL: {
    name: 'GRACoL',
    url: '/icc/CGATS21_CRPC6.icc',
    tacLimit: 340,
  },
};

export interface ColorEngineStatus {
  engine: 'lcms2-wasm' | 'math-fallback';
  profileName: string | null;
  profileDescription: string | null;
  isLoading: boolean;
  version: number | null;
  error: string | null;
}

export interface GamutCheckResult {
  inGamut: boolean;
  severity: 'warning' | 'critical' | null;
  deltaE: number;
  cmyk: CMYK;
  proofedRgb: RGB;
  tac: number;
  tacLimit: number;
  profileName: string;
}

function clampByte(v: number): number {
  if (!Number.isFinite(v)) {
    return 0;
  }
  return Math.max(0, Math.min(255, Math.round(v)));
}

function clampPct(v: number): number {
  if (!Number.isFinite(v)) {
    return 0;
  }
  return Math.max(0, Math.min(100, v));
}

function computeRedmeanDeltaE(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const rMean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const dist = Math.sqrt((2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db);
  // Normalize 0..765 distance to perceptual 0..100 scale
  return Math.round((dist / 7.65) * 10) / 10;
}

export class ColorManagementService {
  private activeCmykProfile: ICCProfile | null = null;
  private isWasmLoaded = false;
  private lcmsMod: typeof import('lcms-wasm') | null = null;
  private lcms: LcmsModule | null = null;
  private initPromise: Promise<boolean> | null = null;

  private sRgbHandle = 0;
  private cmykHandle = 0;
  private rgbToCmykTransform = 0;
  private cmykToRgbTransform = 0;
  private proofingTransform = 0;

  private profileDescription: string | null = null;
  private isLoading = false;
  private lastError: string | null = null;
  private profileBufferCache = new Map<string, Uint8Array>();
  private listeners = new Set<() => void>();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  public isIccActive(): boolean {
    return Boolean(
      this.isWasmLoaded &&
      this.lcms &&
      this.activeCmykProfile &&
      this.rgbToCmykTransform &&
      this.cmykToRgbTransform &&
      this.proofingTransform
    );
  }

  public getActiveProfileName(): string | null {
    return this.activeCmykProfile?.name || null;
  }

  public getStatus(): ColorEngineStatus {
    return {
      engine: this.isIccActive() ? 'lcms2-wasm' : 'math-fallback',
      profileName: this.activeCmykProfile?.name || null,
      profileDescription: this.profileDescription,
      isLoading: this.isLoading,
      version: this.lcmsMod ? this.lcmsMod.LCMS_VERSION : null,
      error: this.lastError,
    };
  }

  private async ensureInitialized(): Promise<boolean> {
    if (this.isWasmLoaded && this.lcms && this.lcmsMod && this.sRgbHandle) {
      return true;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      try {
        const mod = await import('lcms-wasm');
        const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node);
        let lcmsInstance: LcmsModule;

        if (!isNode) {
          const { default: wasmUrl } = await import('lcms-wasm/dist/lcms.wasm?url');
          lcmsInstance = await mod.instantiate({
            locateFile: () => wasmUrl,
          });
        } else {
          lcmsInstance = await mod.instantiate();
        }

        const srgb = lcmsInstance.cmsCreate_sRGBProfile();
        if (!srgb) {
          throw new Error('Failed to create built-in sRGB profile in LittleCMS2');
        }

        this.lcmsMod = mod;
        this.lcms = lcmsInstance;
        this.sRgbHandle = srgb;
        this.isWasmLoaded = true;
        this.lastError = null;
        log.info('[ColorManagement] LittleCMS2 WASM engine initialized', { version: mod.LCMS_VERSION });
        return true;
      } catch (e: any) {
        this.lastError = e?.message || 'Failed to initialize LittleCMS2 WASM';
        this.isWasmLoaded = false;
        log.error('[ColorManagement] Failed to initialize LittleCMS2 WASM:', e);
        return false;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  private releaseActiveCmykHandles(): void {
    if (!this.lcms) {
      this.rgbToCmykTransform = 0;
      this.cmykToRgbTransform = 0;
      this.proofingTransform = 0;
      this.cmykHandle = 0;
      return;
    }
    if (this.rgbToCmykTransform) {
      this.lcms.cmsDeleteTransform(this.rgbToCmykTransform);
      this.rgbToCmykTransform = 0;
    }
    if (this.cmykToRgbTransform) {
      this.lcms.cmsDeleteTransform(this.cmykToRgbTransform);
      this.cmykToRgbTransform = 0;
    }
    if (this.proofingTransform) {
      this.lcms.cmsDeleteTransform(this.proofingTransform);
      this.proofingTransform = 0;
    }
    if (this.cmykHandle) {
      this.lcms.cmsCloseProfile(this.cmykHandle);
      this.cmykHandle = 0;
    }
  }

  public dispose(): void {
    this.releaseActiveCmykHandles();
    if (this.lcms && this.sRgbHandle) {
      this.lcms.cmsCloseProfile(this.sRgbHandle);
      this.sRgbHandle = 0;
    }
    this.activeCmykProfile = null;
    this.profileDescription = null;
    this.isWasmLoaded = false;
    this.lcms = null;
    this.lcmsMod = null;
    this.lastError = null;
    this.isLoading = false;
    this.notify();
  }

  /**
   * Load one of the bundled official ISO/CGATS CMYK ICC profiles.
   */
  public async loadStandardProfile(id: StandardCmykProfileId): Promise<boolean> {
    const spec = STANDARD_ICC_PROFILES[id];
    return this.setCmykProfile(spec.name, spec.url);
  }

  /**
   * Load an ICC profile (e.g., FOGRA39, SWOP, or GRACoL) from a URL or cached buffer.
   */
  public async setCmykProfile(profileName: string, profileUrl: string): Promise<boolean> {
    if (this.activeCmykProfile?.name === profileName && this.isIccActive()) {
      return true;
    }

    this.isLoading = true;
    this.lastError = null;
    this.notify();

    try {
      const cached = this.profileBufferCache.get(profileUrl);
      if (cached) {
        return await this.setCmykProfileFromBytes(profileName, cached);
      }

      log.info(`[ColorManagement] Loading ICC profile: ${profileName}`);
      const res = await fetch(profileUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ICC profile ${profileName}`);
      }
      const buffer = await res.arrayBuffer();
      if (!buffer || buffer.byteLength < 128) {
        throw new Error(`Invalid ICC profile payload for ${profileName}`);
      }
      const bytes = new Uint8Array(buffer);
      this.profileBufferCache.set(profileUrl, bytes);
      return await this.setCmykProfileFromBytes(profileName, bytes);
    } catch (e: any) {
      this.lastError = e?.message || `Failed to load profile ${profileName}`;
      log.error(`[ColorManagement] Failed to load profile ${profileName}:`, e);
      return false;
    } finally {
      this.isLoading = false;
      this.notify();
    }
  }

  /**
   * Load an ICC CMYK profile directly from raw bytes into LittleCMS2 WASM.
   */
  public async setCmykProfileFromBytes(profileName: string, bytes: Uint8Array | ArrayBuffer): Promise<boolean> {
    const initialized = await this.ensureInitialized();
    if (!initialized || !this.lcms || !this.lcmsMod || !this.sRgbHandle) {
      return false;
    }

    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (u8.byteLength < 128) {
      this.lastError = `Invalid ICC byte length for ${profileName}`;
      this.notify();
      return false;
    }

    try {
      const mod = this.lcmsMod;
      const lcms = this.lcms;
      const newCmykHandle = lcms.cmsOpenProfileFromMem(u8, u8.byteLength);
      if (!newCmykHandle) {
        throw new Error(`LittleCMS2 rejected ICC profile ${profileName}`);
      }

      // Use Perceptual intent to match server-side sharp/libvips ICC separation bit-for-bit.
      const fwdTransform = lcms.cmsCreateTransform(
        this.sRgbHandle,
        mod.TYPE_RGB_8,
        newCmykHandle,
        mod.TYPE_CMYK_8,
        mod.INTENT_PERCEPTUAL,
        0
      );
      const revTransform = lcms.cmsCreateTransform(
        newCmykHandle,
        mod.TYPE_CMYK_8,
        this.sRgbHandle,
        mod.TYPE_RGB_8,
        mod.INTENT_RELATIVE_COLORIMETRIC,
        mod.cmsFLAGS_BLACKPOINTCOMPENSATION
      );
      const proofTransform = lcms.cmsCreateProofingTransform(
        this.sRgbHandle,
        mod.TYPE_RGB_8,
        this.sRgbHandle,
        mod.TYPE_RGB_8,
        newCmykHandle,
        mod.INTENT_RELATIVE_COLORIMETRIC,
        mod.INTENT_RELATIVE_COLORIMETRIC,
        mod.cmsFLAGS_SOFTPROOFING | mod.cmsFLAGS_BLACKPOINTCOMPENSATION
      );

      if (!fwdTransform || !revTransform || !proofTransform) {
        if (fwdTransform) {
          lcms.cmsDeleteTransform(fwdTransform);
        }
        if (revTransform) {
          lcms.cmsDeleteTransform(revTransform);
        }
        if (proofTransform) {
          lcms.cmsDeleteTransform(proofTransform);
        }
        lcms.cmsCloseProfile(newCmykHandle);
        throw new Error(`Failed to build LittleCMS2 transforms for ${profileName}`);
      }

      this.releaseActiveCmykHandles();

      this.cmykHandle = newCmykHandle;
      this.rgbToCmykTransform = fwdTransform;
      this.cmykToRgbTransform = revTransform;
      this.proofingTransform = proofTransform;
      this.profileDescription =
        lcms.cmsGetProfileInfoASCII(newCmykHandle, mod.cmsInfoDescription, 'en', 'US') || profileName;
      const rawBuf = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
      this.activeCmykProfile = {
        name: profileName,
        type: 'CMYK',
        buffer: rawBuf,
      };
      this.lastError = null;
      log.info(`[ColorManagement] Active CMYK ICC profile set to ${profileName}`, {
        description: this.profileDescription,
      });
      this.notify();
      return true;
    } catch (e: any) {
      this.lastError = e?.message || `Failed to load ICC profile ${profileName}`;
      log.error(`[ColorManagement] Failed to activate ICC profile ${profileName}:`, e);
      this.notify();
      return false;
    }
  }

  /**
   * Converts sRGB (0-255) to CMYK (0-100%) using the active LittleCMS2 ICC transform.
   * Falls back to mathematical conversion if no ICC profile is loaded.
   */
  public transformRgbToCmyk(r: number, g: number, b: number): CMYK {
    const rb = clampByte(r);
    const gb = clampByte(g);
    const bb = clampByte(b);

    if (this.lcms && this.rgbToCmykTransform && this.activeCmykProfile) {
      const out = this.lcms.cmsDoTransform(this.rgbToCmykTransform, new Uint8Array([rb, gb, bb]), 1);
      return {
        c: Math.round((out[0] / 255) * 100),
        m: Math.round((out[1] / 255) * 100),
        y: Math.round((out[2] / 255) * 100),
        k: Math.round((out[3] / 255) * 100),
      };
    }

    return this.fallbackRgbToCmyk(rb, gb, bb);
  }

  /**
   * Converts CMYK (0-100%) to sRGB (0-255) using the active LittleCMS2 ICC transform.
   */
  public transformCmykToRgb(c: number, m: number, y: number, k: number): RGB {
    const cp = clampPct(c);
    const mp = clampPct(m);
    const yp = clampPct(y);
    const kp = clampPct(k);

    if (this.lcms && this.cmykToRgbTransform && this.activeCmykProfile) {
      const input = new Uint8Array([
        Math.round((cp / 100) * 255),
        Math.round((mp / 100) * 255),
        Math.round((yp / 100) * 255),
        Math.round((kp / 100) * 255),
      ]);
      const out = this.lcms.cmsDoTransform(this.cmykToRgbTransform, input, 1);
      return { r: out[0], g: out[1], b: out[2] };
    }

    const r = Math.round(255 * (1 - cp / 100) * (1 - kp / 100));
    const g = Math.round(255 * (1 - mp / 100) * (1 - kp / 100));
    const b = Math.round(255 * (1 - yp / 100) * (1 - kp / 100));
    return { r, g, b };
  }

  /**
   * Soft-proofs a single sRGB color through the active CMYK press profile back to display sRGB.
   */
  public softProofRgb(r: number, g: number, b: number): RGB {
    const rb = clampByte(r);
    const gb = clampByte(g);
    const bb = clampByte(b);

    if (this.lcms && this.proofingTransform && this.activeCmykProfile) {
      const out = this.lcms.cmsDoTransform(this.proofingTransform, new Uint8Array([rb, gb, bb]), 1);
      return { r: out[0], g: out[1], b: out[2] };
    }

    return { r: rb, g: gb, b: bb };
  }

  /**
   * Checks CMYK gamut shift (Delta E) and Total Ink Coverage against the active ICC profile.
   */
  public checkGamutRgb(r: number, g: number, b: number): GamutCheckResult {
    const rb = clampByte(r);
    const gb = clampByte(g);
    const bb = clampByte(b);

    const cmyk = this.transformRgbToCmyk(rb, gb, bb);
    const proofedRgb = this.softProofRgb(rb, gb, bb);
    const tac = cmyk.c + cmyk.m + cmyk.y + cmyk.k;
    const profileName = this.activeCmykProfile?.name || 'CMYK';
    const profileKey = profileName.toUpperCase() as StandardCmykProfileId;
    const tacLimit = STANDARD_ICC_PROFILES[profileKey]?.tacLimit ?? 300;
    const deltaE = computeRedmeanDeltaE(rb, gb, bb, proofedRgb.r, proofedRgb.g, proofedRgb.b);

    let severity: 'warning' | 'critical' | null = null;
    if (deltaE >= 18 || tac > tacLimit + 20) {
      severity = 'critical';
    } else if (deltaE >= 8 || tac > tacLimit) {
      severity = 'warning';
    }

    return {
      inGamut: severity === null,
      severity,
      deltaE,
      cmyk,
      proofedRgb,
      tac,
      tacLimit,
      profileName,
    };
  }

  /**
   * Batch soft-proofs an RGBA ImageData buffer through LittleCMS2 while preserving alpha bytes verbatim.
   */
  public softProofImageData(rgbaData: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
    const pixelCount = Math.min(Math.max(0, Math.floor(width * height)), Math.floor(rgbaData.length / 4));
    const result = new Uint8ClampedArray(rgbaData.length);
    if (!this.lcms || !this.proofingTransform || !this.activeCmykProfile || pixelCount === 0) {
      result.set(rgbaData);
      return result;
    }

    const rgbIn = new Uint8Array(pixelCount * 3);
    for (let p = 0; p < pixelCount; p++) {
      const srcIdx = p * 4;
      const dstIdx = p * 3;
      rgbIn[dstIdx] = rgbaData[srcIdx];
      rgbIn[dstIdx + 1] = rgbaData[srcIdx + 1];
      rgbIn[dstIdx + 2] = rgbaData[srcIdx + 2];
    }

    const rgbOut = this.lcms.cmsDoTransform(this.proofingTransform, rgbIn, pixelCount);
    for (let p = 0; p < pixelCount; p++) {
      const rgbaIdx = p * 4;
      const rgbIdx = p * 3;
      result[rgbaIdx] = rgbOut[rgbIdx];
      result[rgbaIdx + 1] = rgbOut[rgbIdx + 1];
      result[rgbaIdx + 2] = rgbOut[rgbIdx + 2];
      result[rgbaIdx + 3] = rgbaData[rgbaIdx + 3];
    }

    return result;
  }

  private fallbackRgbToCmyk(r: number, g: number, b: number): CMYK {
    const normR = r / 255;
    const normG = g / 255;
    const normB = b / 255;
    const k = 1 - Math.max(normR, normG, normB);
    if (k === 1) {
      return { c: 0, m: 0, y: 0, k: 100 };
    }
    const c = (1 - normR - k) / (1 - k);
    const m = (1 - normG - k) / (1 - k);
    const y = (1 - normB - k) / (1 - k);
    return {
      c: Math.round(c * 100),
      m: Math.round(m * 100),
      y: Math.round(y * 100),
      k: Math.round(k * 100),
    };
  }
}

export const colorManagement = new ColorManagementService();
