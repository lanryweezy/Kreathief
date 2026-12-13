import { getClosestCMYKSafeColor, hexToRGB, isWithinCMYKGamut, rgbToHex } from './colorUtils';

export type SafeZonePlatform = 'tiktok' | 'instagram-reels' | 'youtube-shorts';

export interface SafeZoneSpec {
  id: SafeZonePlatform;
  label: string;
  aspectLabel: string;
  /** Safe-zone insets measured on a canonical 1080x1920 vertical frame. */
  topPx: number;
  bottomPx: number;
  leftPx: number;
  rightPx: number;
  notes: string;
}

export const SAFE_ZONE_SPECS: Record<SafeZonePlatform, SafeZoneSpec> = {
  tiktok: {
    id: 'tiktok',
    label: 'TikTok',
    aspectLabel: '9:16 (1080 x 1920)',
    topPx: 150,
    bottomPx: 420,
    leftPx: 60,
    rightPx: 170,
    notes: 'Avoid bottom 420px (caption, audio ticker, nav bar) and right 170px (profile, like, comment, share stack).',
  },
  'instagram-reels': {
    id: 'instagram-reels',
    label: 'Instagram Reels',
    aspectLabel: '9:16 (1080 x 1920)',
    topPx: 220,
    bottomPx: 410,
    leftPx: 60,
    rightPx: 160,
    notes: 'Keep titles clear of the top 220px header, bottom 410px caption/CTA area, and right 160px action buttons.',
  },
  'youtube-shorts': {
    id: 'youtube-shorts',
    label: 'YouTube Shorts',
    aspectLabel: '9:16 (1080 x 1920)',
    topPx: 140,
    bottomPx: 380,
    leftPx: 60,
    rightPx: 165,
    notes:
      'Keep key hooks clear of the top 140px bar, bottom 380px title/subscribe bar, and right 165px engagement column.',
  },
};

export interface SafeZoneRect {
  x: number;
  y: number;
  width: number;
  height: number;
  topDanger: number;
  bottomDanger: number;
  leftDanger: number;
  rightDanger: number;
}

export function computeSafeZoneRect(platform: SafeZonePlatform, frameWidth: number, frameHeight: number): SafeZoneRect {
  const spec = SAFE_ZONE_SPECS[platform];
  const scaleX = frameWidth / 1080;
  const scaleY = frameHeight / 1920;

  const topDanger = Math.round(spec.topPx * scaleY);
  const bottomDanger = Math.round(spec.bottomPx * scaleY);
  const leftDanger = Math.round(spec.leftPx * scaleX);
  const rightDanger = Math.round(spec.rightPx * scaleX);

  return {
    x: leftDanger,
    y: topDanger,
    width: Math.max(1, frameWidth - leftDanger - rightDanger),
    height: Math.max(1, frameHeight - topDanger - bottomDanger),
    topDanger,
    bottomDanger,
    leftDanger,
    rightDanger,
  };
}

export interface CmykGamutScanResult {
  sampledPixels: number;
  outOfGamutPixels: number;
  outOfGamutPercent: number;
  grade: 'Print Ready' | 'Minor Color Shift' | 'High Neon Shift';
  warningRgba: Uint8ClampedArray;
  softProofRgba: Uint8ClampedArray;
}

/**
 * Scans an RGBA image buffer pixel-by-pixel for out-of-gamut RGB colors that will shift
 * dull on commercial CMYK presses, returning a magenta gamut-warning heatmap buffer and
 * a simulated CMYK soft-proof buffer.
 */
export function scanRgbaCmykGamut(rgba: Uint8ClampedArray, width: number, height: number): CmykGamutScanResult {
  const totalPixels = Math.max(0, Math.min(width * height, Math.floor(rgba.length / 4)));
  const warningRgba = new Uint8ClampedArray(rgba);
  const softProofRgba = new Uint8ClampedArray(rgba);

  // Cache 5-bit quantized RGB lookups so a 320x320 scan runs in <5ms
  const cache = new Map<number, { inGamut: boolean; safeR: number; safeG: number; safeB: number }>();

  let sampledPixels = 0;
  let outOfGamutPixels = 0;

  for (let i = 0; i < totalPixels; i += 1) {
    const idx = i * 4;
    const a = rgba[idx + 3];
    if (a < 24) {
      continue;
    }
    sampledPixels += 1;

    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];

    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let entry = cache.get(key);
    if (!entry) {
      const hex = rgbToHex(r, g, b);
      const inGamut = isWithinCMYKGamut(hex);
      if (inGamut) {
        entry = { inGamut: true, safeR: r, safeG: g, safeB: b };
      } else {
        const safeRgb = hexToRGB(getClosestCMYKSafeColor(hex));
        entry = { inGamut: false, safeR: safeRgb.r, safeG: safeRgb.g, safeB: safeRgb.b };
      }
      cache.set(key, entry);
    }

    if (!entry.inGamut) {
      outOfGamutPixels += 1;
      // Vivid magenta warning highlight blended 75% over original pixel
      warningRgba[idx] = Math.round(r * 0.25 + 255 * 0.75);
      warningRgba[idx + 1] = Math.round(g * 0.25);
      warningRgba[idx + 2] = Math.round(b * 0.25 + 204 * 0.75);

      softProofRgba[idx] = entry.safeR;
      softProofRgba[idx + 1] = entry.safeG;
      softProofRgba[idx + 2] = entry.safeB;
    }
  }

  const outOfGamutPercent = sampledPixels > 0 ? Math.round((outOfGamutPixels / sampledPixels) * 1000) / 10 : 0;

  const grade: CmykGamutScanResult['grade'] =
    outOfGamutPercent <= 3 ? 'Print Ready' : outOfGamutPercent <= 15 ? 'Minor Color Shift' : 'High Neon Shift';

  return {
    sampledPixels,
    outOfGamutPixels,
    outOfGamutPercent,
    grade,
    warningRgba,
    softProofRgba,
  };
}
