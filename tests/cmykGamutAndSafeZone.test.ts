import { describe, it, expect } from 'vitest';
import { computeSafeZoneRect, SAFE_ZONE_SPECS, scanRgbaCmykGamut } from '../utils/cmykGamutScan';
import { resolveFeaturePage } from '../data/featuresData';

describe('TikTok/Reels/Shorts Safe-Zone Checker & CMYK Image Gamut Scanner', () => {
  it('registers /tools/safe-zone-checker in featuresData with full SEO metadata', () => {
    const page = resolveFeaturePage('safe-zone-checker');
    expect(page).toBeDefined();
    expect(page?.slug).toBe('safe-zone-checker');
    expect(page?.faqs.length).toBeGreaterThanOrEqual(2);
  });

  it('scales platform safe-zone rects accurately from 1080x1920 reference frames', () => {
    const tiktokFull = computeSafeZoneRect('tiktok', 1080, 1920);
    expect(tiktokFull.topDanger).toBe(SAFE_ZONE_SPECS.tiktok.topPx);
    expect(tiktokFull.bottomDanger).toBe(SAFE_ZONE_SPECS.tiktok.bottomPx);
    expect(tiktokFull.rightDanger).toBe(SAFE_ZONE_SPECS.tiktok.rightPx);
    expect(tiktokFull.width).toBe(1080 - 60 - 170);
    expect(tiktokFull.height).toBe(1920 - 150 - 420);

    const reelsSmall = computeSafeZoneRect('instagram-reels', 360, 640);
    expect(reelsSmall.width).toBeGreaterThan(200);
    expect(reelsSmall.height).toBeGreaterThan(350);
  });

  it('detects out-of-gamut neon RGB pixels vs CMYK-safe muted colors', () => {
    // 2x2 image: 2 vivid electric green pixels (out of CMYK gamut) + 2 dark charcoal pixels (in gamut)
    const rgba = new Uint8ClampedArray([
      0,
      255,
      64,
      255, // electric neon green (out of gamut)
      0,
      255,
      128,
      255, // electric mint (out of gamut)
      32,
      32,
      36,
      255, // charcoal (in gamut)
      48,
      44,
      42,
      255, // warm dark gray (in gamut)
    ]);

    const res = scanRgbaCmykGamut(rgba, 2, 2);
    expect(res.sampledPixels).toBe(4);
    expect(res.outOfGamutPixels).toBe(2);
    expect(res.outOfGamutPercent).toBe(50);
    expect(res.grade).toBe('High Neon Shift');
    // Out-of-gamut pixel highlighted toward vivid magenta in warning buffer
    expect(res.warningRgba[0]).toBeGreaterThan(180);
    expect(res.warningRgba[2]).toBeGreaterThan(150);
    // In-gamut charcoal pixel untouched
    expect(res.warningRgba[8]).toBe(32);
    expect(res.warningRgba[9]).toBe(32);
  });

  it('ignores fully transparent pixels during CMYK gamut percentage calculation', () => {
    const rgba = new Uint8ClampedArray([
      40,
      40,
      40,
      255, // in gamut
      0,
      255,
      0,
      0, // transparent neon pixel -> ignored
    ]);
    const res = scanRgbaCmykGamut(rgba, 2, 1);
    expect(res.sampledPixels).toBe(1);
    expect(res.outOfGamutPixels).toBe(0);
    expect(res.grade).toBe('Print Ready');
  });
});
