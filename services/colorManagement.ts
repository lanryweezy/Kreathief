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

const STANDARD_ICC_PROFILE_BY_LOWER: Record<string, { name: string; url: string; tacLimit: number }> = {
  fogra39: STANDARD_ICC_PROFILES.FOGRA39,
  swop: STANDARD_ICC_PROFILES.SWOP,
  gracol: STANDARD_ICC_PROFILES.GRACoL,
};

/**
 * Resolves a standard ICC profile definition case-insensitively (e.g., 'GRACoL', 'GRACOL', 'gracol').
 */
export function resolveStandardIccProfile(
  profileName?: string | null
): { name: string; url: string; tacLimit: number } | undefined {
  if (!profileName) {
    return undefined;
  }
  const direct = STANDARD_ICC_PROFILES[profileName as StandardCmykProfileId];
  if (direct) {
    return direct;
  }
  return STANDARD_ICC_PROFILE_BY_LOWER[profileName.trim().toLowerCase()];
}

export const DEFAULT_SOFT_PROOF_COLOR_MATRIX =
  '0.88 0.08 0.02 0 0.02 0.04 0.89 0.05 0 0.015 0.02 0.09 0.78 0 0.01 0 0 0 1 0';

const ICC_CACHE_STORAGE_NAME = 'kreathief-icc-v1';
const MAX_GAMUT_CACHE_SIZE = 4096;
export const WASM_BATCH_MAX_PIXELS = 65_536;
export const GAMUT_DELTA_E_WARNING = 3.5;
export const GAMUT_DELTA_E_CRITICAL = 8.0;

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

export interface ImageInkCoverageReport {
  maxTac: number;
  avgInk: CMYK;
  overLimitPct: number;
  tacLimit: number;
  profileName: string;
  engine: 'lcms2-wasm' | 'math-fallback';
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

const CIEDE2000_POW25_7 = 6_103_515_625;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * ISO/CIE 11664-6 (Sharma, Wu & Dalal 2005) CIEDE2000 perceptual color difference (kL=kC=kH=1).
 */
export function computeCiede2000(lab1: [number, number, number], lab2: [number, number, number]): number {
  const [L1, a1, b1] = lab1;
  const [L2, a2, b2] = lab2;

  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Cbar ** 7;
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + CIEDE2000_POW25_7)));

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);

  const h1p = C1p === 0 ? 0 : (Math.atan2(b1, a1p) * RAD_TO_DEG + 360) % 360;
  const h2p = C2p === 0 ? 0 : (Math.atan2(b2, a2p) * RAD_TO_DEG + 360) % 360;

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  const cProd = C1p * C2p;
  let dhp = 0;
  if (cProd !== 0) {
    const diff = h2p - h1p;
    if (Math.abs(diff) <= 180) {
      dhp = diff;
    } else if (diff > 180) {
      dhp = diff - 360;
    } else {
      dhp = diff + 360;
    }
  }
  const dHp = 2 * Math.sqrt(cProd) * Math.sin((dhp / 2) * DEG_TO_RAD);

  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let Hbarp = h1p + h2p;
  if (cProd !== 0) {
    if (Math.abs(h1p - h2p) <= 180) {
      Hbarp = (h1p + h2p) / 2;
    } else if (h1p + h2p < 360) {
      Hbarp = (h1p + h2p + 360) / 2;
    } else {
      Hbarp = (h1p + h2p - 360) / 2;
    }
  }

  const T =
    1 -
    0.17 * Math.cos((Hbarp - 30) * DEG_TO_RAD) +
    0.24 * Math.cos(2 * Hbarp * DEG_TO_RAD) +
    0.32 * Math.cos((3 * Hbarp + 6) * DEG_TO_RAD) -
    0.2 * Math.cos((4 * Hbarp - 63) * DEG_TO_RAD);

  const dTheta = 30 * Math.exp(-(((Hbarp - 275) / 25) ** 2));
  const Cbarp7 = Cbarp ** 7;
  const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + CIEDE2000_POW25_7));
  const Lbarp50 = Lbarp - 50;
  const SL = 1 + (0.015 * Lbarp50 * Lbarp50) / Math.sqrt(20 + Lbarp50 * Lbarp50);
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(2 * dTheta * DEG_TO_RAD) * RC;

  const lTerm = dLp / SL;
  const cTerm = dCp / SC;
  const hTerm = dHp / SH;

  return Math.sqrt(lTerm * lTerm + cTerm * cTerm + hTerm * hTerm + RT * cTerm * hTerm);
}

function computeRedmeanDeltaE(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const rMean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const dist = Math.sqrt((2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db);
  return Math.round((dist / 7.65) * 10) / 10;
}

/**
 * Fits a neutral-constrained SVG 4x5 feColorMatrix over 125 uniformly sampled sRGB cube points
 * transformed through the active LittleCMS2 proofing transform.
 * Fixes offset to the press black point p0 and constrains row sums to (p1 - p0) so paper white
 * and neutral grays remain color-neutral while chromatic primaries match per-profile gamut shifts.
 */
function fitSoftProofColorMatrix(lcms: LcmsModule, proofTransform: number): string {
  const steps = [0, 64, 128, 192, 255];
  const sampleCount = 125;
  const rgbIn = new Uint8Array(sampleCount * 3);
  let idx = 0;
  for (const r of steps) {
    for (const g of steps) {
      for (const b of steps) {
        rgbIn[idx++] = r;
        rgbIn[idx++] = g;
        rgbIn[idx++] = b;
      }
    }
  }

  const rgbOut = lcms.cmsDoTransform(proofTransform, rgbIn, sampleCount);
  const p0 = [rgbOut[0] / 255, rgbOut[1] / 255, rgbOut[2] / 255];
  const whiteOffset = (sampleCount - 1) * 3;
  const p1 = [rgbOut[whiteOffset] / 255, rgbOut[whiteOffset + 1] / 255, rgbOut[whiteOffset + 2] / 255];

  let a00 = 0;
  let a01 = 0;
  let a11 = 0;
  const b0 = [0, 0, 0];
  const b1 = [0, 0, 0];

  for (let i = 0; i < sampleCount; i++) {
    const r = rgbIn[i * 3] / 255;
    const g = rgbIn[i * 3 + 1] / 255;
    const b = rgbIn[i * 3 + 2] / 255;
    const u0 = r - b;
    const u1 = g - b;
    a00 += u0 * u0;
    a01 += u0 * u1;
    a11 += u1 * u1;

    for (let ch = 0; ch < 3; ch++) {
      const span = p1[ch] - p0[ch];
      const target = rgbOut[i * 3 + ch] / 255 - p0[ch] - span * b;
      b0[ch] += u0 * target;
      b1[ch] += u1 * target;
    }
  }

  const det = a00 * a11 - a01 * a01;
  if (Math.abs(det) < 1e-10) {
    return DEFAULT_SOFT_PROOF_COLOR_MATRIX;
  }

  const fmt = (n: number) => Number(n.toFixed(4)).toString();
  const rows = [0, 1, 2].map((ch) => {
    const span = p1[ch] - p0[ch];
    const w0 = (a11 * b0[ch] - a01 * b1[ch]) / det;
    const w1 = (a00 * b1[ch] - a01 * b0[ch]) / det;
    const w2 = span - w0 - w1;
    return `${fmt(w0)} ${fmt(w1)} ${fmt(w2)} 0 ${fmt(p0[ch])}`;
  });
  return `${rows[0]} ${rows[1]} ${rows[2]} 0 0 0 1 0`;
}

async function readProfileFromPersistentCache(url: string): Promise<Uint8Array | null> {
  if (typeof caches === 'undefined') {
    return null;
  }
  try {
    const cache = await caches.open(ICC_CACHE_STORAGE_NAME);
    const match = await cache.match(url);
    if (!match) {
      return null;
    }
    const buf = await match.arrayBuffer();
    if (!buf || buf.byteLength < 128) {
      return null;
    }
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function writeProfileToPersistentCache(url: string, bytes: Uint8Array): Promise<void> {
  if (typeof caches === 'undefined') {
    return;
  }
  try {
    const cache = await caches.open(ICC_CACHE_STORAGE_NAME);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    await cache.put(
      url,
      new Response(copy.buffer, {
        status: 200,
        headers: { 'Content-Type': 'application/vnd.iccprofile' },
      })
    );
  } catch {
    // Non-fatal in private browsing or restricted contexts
  }
}

export class ColorManagementService {
  private activeCmykProfile: ICCProfile | null = null;
  private isWasmLoaded = false;
  private lcmsMod: typeof import('lcms-wasm') | null = null;
  private lcms: LcmsModule | null = null;
  private initPromise: Promise<boolean> | null = null;

  private sRgbHandle = 0;
  private labHandle = 0;
  private rgbToLabTransform = 0;
  private cmykHandle = 0;
  private rgbToCmykTransform = 0;
  private cmykToRgbTransform = 0;
  private proofingTransform = 0;

  private profileDescription: string | null = null;
  private softProofMatrix: string = DEFAULT_SOFT_PROOF_COLOR_MATRIX;
  private isLoading = false;
  private lastError: string | null = null;
  private profileBufferCache = new Map<string, Uint8Array>();
  private gamutCache = new Map<number, GamutCheckResult>();
  private listeners = new Set<() => void>();
  private loadSequence = 0;
  private activeFetchController: AbortController | null = null;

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

  public getSoftProofColorMatrix(): string {
    return this.softProofMatrix;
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

        const lab = lcmsInstance.cmsCreateLab4Profile(null);
        const toLab = lab
          ? lcmsInstance.cmsCreateTransform(
              srgb,
              mod.TYPE_RGB_8,
              lab,
              mod.TYPE_Lab_16,
              mod.INTENT_RELATIVE_COLORIMETRIC,
              0
            )
          : 0;

        this.lcmsMod = mod;
        this.lcms = lcmsInstance;
        this.sRgbHandle = srgb;
        this.labHandle = lab;
        this.rgbToLabTransform = toLab;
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
    this.gamutCache.clear();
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
    this.loadSequence++;
    this.activeFetchController?.abort();
    this.activeFetchController = null;

    this.releaseActiveCmykHandles();
    if (this.lcms) {
      if (this.rgbToLabTransform) {
        this.lcms.cmsDeleteTransform(this.rgbToLabTransform);
        this.rgbToLabTransform = 0;
      }
      if (this.labHandle) {
        this.lcms.cmsCloseProfile(this.labHandle);
        this.labHandle = 0;
      }
      if (this.sRgbHandle) {
        this.lcms.cmsCloseProfile(this.sRgbHandle);
        this.sRgbHandle = 0;
      }
    }
    this.activeCmykProfile = null;
    this.profileDescription = null;
    this.softProofMatrix = DEFAULT_SOFT_PROOF_COLOR_MATRIX;
    this.isWasmLoaded = false;
    this.lcms = null;
    this.lcmsMod = null;
    this.lastError = null;
    this.isLoading = false;
    this.gamutCache.clear();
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
   * Activate a standard ICC profile ONLY if it is already present in memory or persistent CacheStorage.
   * Never issues a network request; intended for fast offline fallback paths.
   */
  public async loadCachedProfileOnly(id: StandardCmykProfileId): Promise<boolean> {
    const spec = STANDARD_ICC_PROFILES[id];
    if (this.activeCmykProfile?.name === spec.name && this.isIccActive()) {
      return true;
    }

    let bytes = this.profileBufferCache.get(spec.url) || null;
    if (!bytes) {
      bytes = await readProfileFromPersistentCache(spec.url);
      if (bytes) {
        this.profileBufferCache.set(spec.url, bytes);
      }
    }
    if (!bytes) {
      return false;
    }
    return this.setCmykProfileFromBytes(spec.name, bytes);
  }

  /**
   * Load an ICC profile (e.g., FOGRA39, SWOP, or GRACoL) from memory, CacheStorage, or URL.
   * Aborts stale in-flight fetches so rapid profile toggles never settle on an older profile.
   */
  public async setCmykProfile(profileName: string, profileUrl: string): Promise<boolean> {
    if (this.activeCmykProfile?.name === profileName && this.isIccActive()) {
      this.loadSequence++;
      this.activeFetchController?.abort();
      this.activeFetchController = null;
      if (this.isLoading) {
        this.isLoading = false;
        this.notify();
      }
      return true;
    }

    this.activeFetchController?.abort();
    const controller = new AbortController();
    this.activeFetchController = controller;
    const seq = ++this.loadSequence;

    this.isLoading = true;
    this.lastError = null;
    this.notify();

    try {
      let bytes = this.profileBufferCache.get(profileUrl) || null;
      if (!bytes) {
        bytes = await readProfileFromPersistentCache(profileUrl);
        if (bytes) {
          this.profileBufferCache.set(profileUrl, bytes);
        }
      }

      if (!bytes) {
        log.info(`[ColorManagement] Loading ICC profile: ${profileName}`);
        const res = await fetch(profileUrl, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} fetching ICC profile ${profileName}`);
        }
        const buffer = await res.arrayBuffer();
        if (!buffer || buffer.byteLength < 128) {
          throw new Error(`Invalid ICC profile payload for ${profileName}`);
        }
        bytes = new Uint8Array(buffer);
        this.profileBufferCache.set(profileUrl, bytes);
        await writeProfileToPersistentCache(profileUrl, bytes);
      }

      if (seq !== this.loadSequence) {
        return false;
      }

      return await this.activateProfileBytes(profileName, bytes, seq);
    } catch (e: any) {
      if (e?.name === 'AbortError' || seq !== this.loadSequence) {
        return false;
      }
      this.lastError = e?.message || `Failed to load profile ${profileName}`;
      log.error(`[ColorManagement] Failed to load profile ${profileName}:`, e);
      return false;
    } finally {
      if (seq === this.loadSequence) {
        this.isLoading = false;
        if (this.activeFetchController === controller) {
          this.activeFetchController = null;
        }
        this.notify();
      }
    }
  }

  /**
   * Load an ICC CMYK profile directly from raw bytes into LittleCMS2 WASM.
   */
  public async setCmykProfileFromBytes(profileName: string, bytes: Uint8Array | ArrayBuffer): Promise<boolean> {
    this.activeFetchController?.abort();
    this.activeFetchController = null;
    const seq = ++this.loadSequence;
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    return this.activateProfileBytes(profileName, u8, seq);
  }

  private async activateProfileBytes(profileName: string, u8: Uint8Array, expectedSeq: number): Promise<boolean> {
    const initialized = await this.ensureInitialized();
    if (!initialized || !this.lcms || !this.lcmsMod || !this.sRgbHandle) {
      return false;
    }

    if (expectedSeq !== this.loadSequence) {
      return false;
    }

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
        mod.INTENT_PERCEPTUAL,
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

      if (expectedSeq !== this.loadSequence) {
        lcms.cmsDeleteTransform(fwdTransform);
        lcms.cmsDeleteTransform(revTransform);
        lcms.cmsDeleteTransform(proofTransform);
        lcms.cmsCloseProfile(newCmykHandle);
        return false;
      }

      this.releaseActiveCmykHandles();

      this.cmykHandle = newCmykHandle;
      this.rgbToCmykTransform = fwdTransform;
      this.cmykToRgbTransform = revTransform;
      this.proofingTransform = proofTransform;
      this.softProofMatrix = fitSoftProofColorMatrix(lcms, proofTransform);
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
      if (expectedSeq !== this.loadSequence) {
        return false;
      }
      this.lastError = e?.message || `Failed to load ICC profile ${profileName}`;
      log.error(`[ColorManagement] Failed to activate ICC profile ${profileName}:`, e);
      this.notify();
      return false;
    }
  }

  private rgbToLab(r: number, g: number, b: number): [number, number, number] | null {
    if (!this.lcms || !this.rgbToLabTransform) {
      return null;
    }
    const out = this.lcms.cmsDoTransform(this.rgbToLabTransform, new Uint8Array([r, g, b]), 1);
    return [out[0] / 655.35, out[1] / 257 - 128, out[2] / 257 - 128];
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
   * Checks CMYK gamut shift using CIEDE2000 Delta E (L*a*b*) and Total Ink Coverage against the active ICC profile.
   */
  public checkGamutRgb(r: number, g: number, b: number): GamutCheckResult {
    const rb = clampByte(r);
    const gb = clampByte(g);
    const bb = clampByte(b);
    const cacheKey = (rb << 16) | (gb << 8) | bb;

    const iccActive = this.isIccActive();
    if (iccActive) {
      const cached = this.gamutCache.get(cacheKey);
      if (cached) {
        return cached;
      }
    }

    const cmyk = this.transformRgbToCmyk(rb, gb, bb);
    const proofedRgb = this.softProofRgb(rb, gb, bb);
    const tac = cmyk.c + cmyk.m + cmyk.y + cmyk.k;
    const profileName = this.activeCmykProfile?.name || 'CMYK';
    const tacLimit = resolveStandardIccProfile(profileName)?.tacLimit ?? 300;

    let deltaE: number;
    const labOrig = this.rgbToLab(rb, gb, bb);
    const labProof = this.rgbToLab(proofedRgb.r, proofedRgb.g, proofedRgb.b);
    if (labOrig && labProof) {
      deltaE = Math.round(computeCiede2000(labOrig, labProof) * 10) / 10;
    } else {
      deltaE = computeRedmeanDeltaE(rb, gb, bb, proofedRgb.r, proofedRgb.g, proofedRgb.b);
    }

    let severity: 'warning' | 'critical' | null = null;
    if (deltaE >= GAMUT_DELTA_E_CRITICAL || tac > tacLimit + 20) {
      severity = 'critical';
    } else if (deltaE >= GAMUT_DELTA_E_WARNING || tac > tacLimit) {
      severity = 'warning';
    }

    const res: GamutCheckResult = {
      inGamut: severity === null,
      severity,
      deltaE,
      cmyk,
      proofedRgb,
      tac,
      tacLimit,
      profileName,
    };

    if (iccActive) {
      if (this.gamutCache.size >= MAX_GAMUT_CACHE_SIZE) {
        const firstKey = this.gamutCache.keys().next().value;
        if (firstKey !== undefined) {
          this.gamutCache.delete(firstKey);
        }
      }
      this.gamutCache.set(cacheKey, res);
    }

    return res;
  }

  /**
   * Batch soft-proofs an RGBA ImageData buffer through LittleCMS2 while preserving alpha bytes verbatim.
   * Processes in fixed-size WASM strips to bound Emscripten heap usage on high-resolution print canvases.
   */
  public softProofImageData(rgbaData: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
    const pixelCount = Math.min(Math.max(0, Math.floor(width * height)), Math.floor(rgbaData.length / 4));
    const result = new Uint8ClampedArray(rgbaData.length);
    if (!this.lcms || !this.proofingTransform || !this.activeCmykProfile || pixelCount === 0) {
      result.set(rgbaData);
      return result;
    }

    const chunkCap = Math.min(pixelCount, WASM_BATCH_MAX_PIXELS);
    const rgbChunk = new Uint8Array(chunkCap * 3);

    for (let offset = 0; offset < pixelCount; offset += chunkCap) {
      const chunkLen = Math.min(chunkCap, pixelCount - offset);
      const baseRgba = offset * 4;
      for (let p = 0; p < chunkLen; p++) {
        const srcIdx = baseRgba + p * 4;
        const dstIdx = p * 3;
        rgbChunk[dstIdx] = rgbaData[srcIdx];
        rgbChunk[dstIdx + 1] = rgbaData[srcIdx + 1];
        rgbChunk[dstIdx + 2] = rgbaData[srcIdx + 2];
      }

      const inSlice = chunkLen === chunkCap ? rgbChunk : rgbChunk.subarray(0, chunkLen * 3);
      const rgbOut = this.lcms.cmsDoTransform(this.proofingTransform, inSlice, chunkLen);

      for (let p = 0; p < chunkLen; p++) {
        const rgbaIdx = baseRgba + p * 4;
        const rgbIdx = p * 3;
        result[rgbaIdx] = rgbOut[rgbIdx];
        result[rgbaIdx + 1] = rgbOut[rgbIdx + 1];
        result[rgbaIdx + 2] = rgbOut[rgbIdx + 2];
        result[rgbaIdx + 3] = rgbaData[rgbaIdx + 3];
      }
    }

    return result;
  }

  /**
   * Batch transforms packed RGB triplets (0..255) to packed CMYK bytes (0..255) in chunked WASM calls.
   */
  public transformRgbBatchToCmyk(rgbBytes: Uint8Array, pixelCount: number): Uint8Array {
    const count = Math.min(Math.max(0, Math.floor(pixelCount)), Math.floor(rgbBytes.length / 3));
    if (count === 0) {
      return new Uint8Array(0);
    }

    if (this.lcms && this.rgbToCmykTransform && this.activeCmykProfile) {
      if (count <= WASM_BATCH_MAX_PIXELS) {
        const out = this.lcms.cmsDoTransform(this.rgbToCmykTransform, rgbBytes.subarray(0, count * 3), count);
        return out instanceof Uint8Array ? out : new Uint8Array(out);
      }

      const outAll = new Uint8Array(count * 4);
      for (let offset = 0; offset < count; offset += WASM_BATCH_MAX_PIXELS) {
        const chunkLen = Math.min(WASM_BATCH_MAX_PIXELS, count - offset);
        const chunkIn = rgbBytes.subarray(offset * 3, (offset + chunkLen) * 3);
        const chunkOut = this.lcms.cmsDoTransform(this.rgbToCmykTransform, chunkIn, chunkLen);
        outAll.set(chunkOut, offset * 4);
      }
      return outAll;
    }

    const fallback = new Uint8Array(count * 4);
    for (let p = 0; p < count; p++) {
      const i = p * 3;
      const o = p * 4;
      const cmyk = this.fallbackRgbToCmyk(rgbBytes[i], rgbBytes[i + 1], rgbBytes[i + 2]);
      fallback[o] = Math.round((cmyk.c / 100) * 255);
      fallback[o + 1] = Math.round((cmyk.m / 100) * 255);
      fallback[o + 2] = Math.round((cmyk.y / 100) * 255);
      fallback[o + 3] = Math.round((cmyk.k / 100) * 255);
    }
    return fallback;
  }

  /**
   * Computes max TAC%, average per-channel ink%, and % of non-transparent pixels exceeding the press ink limit.
   * Semi-transparent pixels are composited onto paper white before separation and streamed in fixed-size chunks.
   */
  public estimateImageInkCoverage(rgbaData: Uint8ClampedArray, width: number, height: number): ImageInkCoverageReport {
    const pixelCount = Math.min(Math.max(0, Math.floor(width * height)), Math.floor(rgbaData.length / 4));
    const profileName = this.activeCmykProfile?.name || 'CMYK';
    const tacLimit = resolveStandardIccProfile(profileName)?.tacLimit ?? 300;
    const engine: 'lcms2-wasm' | 'math-fallback' = this.isIccActive() ? 'lcms2-wasm' : 'math-fallback';

    if (pixelCount === 0) {
      return { maxTac: 0, avgInk: { c: 0, m: 0, y: 0, k: 0 }, overLimitPct: 0, tacLimit, profileName, engine };
    }

    const chunkCap = Math.min(pixelCount, WASM_BATCH_MAX_PIXELS);
    const rgbChunk = new Uint8Array(chunkCap * 3);
    const tacByteThreshold = (tacLimit / 100) * 255;
    let opaqueCount = 0;
    let chunkOpaque = 0;
    let maxSum = 0;
    let sumC = 0;
    let sumM = 0;
    let sumY = 0;
    let sumK = 0;
    let overLimitCount = 0;

    const flushChunk = () => {
      if (chunkOpaque === 0) {
        return;
      }
      const inSlice = chunkOpaque === chunkCap ? rgbChunk : rgbChunk.subarray(0, chunkOpaque * 3);
      const cmykBytes = this.transformRgbBatchToCmyk(inSlice, chunkOpaque);
      for (let q = 0; q < chunkOpaque; q++) {
        const o = q * 4;
        const c = cmykBytes[o];
        const m = cmykBytes[o + 1];
        const y = cmykBytes[o + 2];
        const k = cmykBytes[o + 3];
        sumC += c;
        sumM += m;
        sumY += y;
        sumK += k;
        const sum = c + m + y + k;
        if (sum > maxSum) {
          maxSum = sum;
        }
        if (sum > tacByteThreshold) {
          overLimitCount++;
        }
      }
      chunkOpaque = 0;
    };

    for (let p = 0; p < pixelCount; p++) {
      const s = p * 4;
      const alpha = rgbaData[s + 3];
      if (alpha === 0) {
        continue;
      }
      const d = chunkOpaque * 3;
      if (alpha === 255) {
        rgbChunk[d] = rgbaData[s];
        rgbChunk[d + 1] = rgbaData[s + 1];
        rgbChunk[d + 2] = rgbaData[s + 2];
      } else {
        const invA = 1 - alpha / 255;
        const aNorm = alpha / 255;
        rgbChunk[d] = Math.round(rgbaData[s] * aNorm + 255 * invA);
        rgbChunk[d + 1] = Math.round(rgbaData[s + 1] * aNorm + 255 * invA);
        rgbChunk[d + 2] = Math.round(rgbaData[s + 2] * aNorm + 255 * invA);
      }
      opaqueCount++;
      chunkOpaque++;
      if (chunkOpaque === chunkCap) {
        flushChunk();
      }
    }

    flushChunk();

    if (opaqueCount === 0) {
      return { maxTac: 0, avgInk: { c: 0, m: 0, y: 0, k: 0 }, overLimitPct: 0, tacLimit, profileName, engine };
    }

    const denom = opaqueCount * 255;
    return {
      maxTac: Math.round((maxSum / 255) * 100),
      avgInk: {
        c: Math.round((sumC / denom) * 100),
        m: Math.round((sumM / denom) * 100),
        y: Math.round((sumY / denom) * 100),
        k: Math.round((sumK / denom) * 100),
      },
      overLimitPct: Math.round((overLimitCount / opaqueCount) * 1000) / 10,
      tacLimit,
      profileName,
      engine,
    };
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
