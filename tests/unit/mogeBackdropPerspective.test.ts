import { describe, expect, it } from 'vitest';
import {
  applyPerspectivePhotoBackdropToArtboard,
  BACKDROP_SWAP_META_PREFIX,
  DEFAULT_SCENE_PERSPECTIVE,
  estimateScenePerspectiveFromPixels,
} from '../../utils/aiBackdropSwapEngine';
import { CONTACT_SHADOW_META_PREFIX } from '../../utils/cutoutGroundingEngine';
import type { ImageLayer } from '../../types';

function createSyntheticSceneRgba(
  width: number,
  height: number,
  pixelFn: (x: number, y: number) => [number, number, number]
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixelFn(x, y);
      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  return data;
}

const SAMPLE_CUTOUT: ImageLayer = {
  id: 'img-bottle-1',
  type: 'image',
  name: 'Perfume Cutout',
  src: 'data:image/png;base64,CUTOUT',
  x: 340,
  y: 120,
  width: 360,
  height: 480,
  rotation: 0,
  opacity: 1,
  locked: false,
  visible: true,
  flipX: false,
  flipY: false,
  blendMode: 'normal',
};

describe('MoGe-Style Monocular Perspective & Custom Photo Backdrop Grounding', () => {
  it('returns safe default studio calibration for empty or tiny pixel buffers', () => {
    const fallback = estimateScenePerspectiveFromPixels(new Uint8ClampedArray(0), 0, 0);
    expect(fallback).toEqual(DEFAULT_SCENE_PERSPECTIVE);
  });

  it('detects a high-angle tabletop horizon and left key light -> casts shadow right', () => {
    const W = 64;
    const H = 64;
    // Horizon at 38% (row ~24): bright warm light on left wall, darker wall on right, dark walnut tabletop below
    const rgba = createSyntheticSceneRgba(W, H, (x, y) => {
      if (y < 24) {
        const leftBoost = x < 22 ? 235 : x < 42 ? 175 : 110;
        return [leftBoost, Math.round(leftBoost * 0.92), Math.round(leftBoost * 0.84)];
      }
      return [78, 52, 34];
    });

    const est = estimateScenePerspectiveFromPixels(rgba, W, H);
    expect(est.horizonRatio).toBeGreaterThanOrEqual(0.32);
    expect(est.horizonRatio).toBeLessThanOrEqual(0.44);
    expect(est.cameraPitchDeg).toBeGreaterThan(0); // high-angle looking downward
    expect(est.lightAzimuth).toBe('left');
    expect(est.shadowPreset).toBe('studio-left');
    expect(est.dominantFloorHex).toBe('#4E3422');
    expect(est.source).toBe('monocular-pixel');
  });

  it('detects a low-angle hero horizon and right key light -> casts shadow left', () => {
    const W = 64;
    const H = 64;
    // Horizon at 72% (row ~46): bright sunlight entering from right wall, slate floor below
    const rgba = createSyntheticSceneRgba(W, H, (x, y) => {
      if (y < 46) {
        const rightBoost = x >= 42 ? 238 : x >= 22 ? 170 : 105;
        return [Math.round(rightBoost * 0.9), Math.round(rightBoost * 0.95), rightBoost];
      }
      return [42, 46, 56];
    });

    const est = estimateScenePerspectiveFromPixels(rgba, W, H);
    expect(est.horizonRatio).toBeGreaterThanOrEqual(0.66);
    expect(est.horizonRatio).toBeLessThanOrEqual(0.78);
    expect(est.cameraPitchDeg).toBeLessThan(0); // low-angle upward hero view
    expect(est.lightAzimuth).toBe('right');
    expect(est.shadowPreset).toBe('studio-right');
    expect(est.dominantFloorHex).toBe('#2A2E38');
  });

  it('detects moody low-key night scenes and selects dramatic floor shadows', () => {
    const W = 64;
    const H = 64;
    const rgba = createSyntheticSceneRgba(W, H, (_x, y) => (y < 42 ? [24, 26, 36] : [12, 14, 18]));

    const est = estimateScenePerspectiveFromPixels(rgba, W, H);
    expect(est.shadowPreset).toBe('dramatic-low');
    expect(est.dominantFloorHex).toBe('#0C0E12');
  });

  it('places custom scene photo at index 0, anchors cutout to floor plane, matches tone, and adds tinted contact shadow', () => {
    const W = 64;
    const H = 64;
    const rgba = createSyntheticSceneRgba(W, H, (x, y) => {
      if (y < 44) {
        const leftLit = x < 24 ? 228 : 130;
        return [leftLit, Math.round(leftLit * 0.9), Math.round(leftLit * 0.78)];
      }
      return [110, 74, 48];
    });
    const est = estimateScenePerspectiveFromPixels(rgba, W, H);

    const artboard = {
      width: 1080,
      height: 1350,
      layers: [SAMPLE_CUTOUT],
    };

    const res = applyPerspectivePhotoBackdropToArtboard(
      artboard,
      SAMPLE_CUTOUT.id,
      'data:image/jpeg;base64,CAFE_TABLE_PHOTO',
      est,
      { label: 'Sunlit Cafe Table' }
    );

    expect(res).not.toBeNull();
    expect(res!.layers.length).toBe(3); // Backdrop + Contact Shadow + Grounded Cutout

    const backdrop = res!.layers[0] as ImageLayer;
    expect(backdrop.src).toBe('data:image/jpeg;base64,CAFE_TABLE_PHOTO');
    expect(backdrop.altText).toBe(`${BACKDROP_SWAP_META_PREFIX}custom-photo:monocular-pixel`);
    expect(backdrop.width).toBe(1080);
    expect(backdrop.height).toBe(1350);

    const shadow = res!.layers[1] as ImageLayer;
    expect(shadow.altText?.startsWith(CONTACT_SHADOW_META_PREFIX)).toBe(true);
    expect(shadow.altText).toContain('studio-left');

    const updatedCutout = res!.layers[2] as ImageLayer;
    expect(updatedCutout.id).toBe(SAMPLE_CUTOUT.id);
    // Grounded near floorContactRatio * 1350 - cutoutHeight (1160 - 480 = 680), moved down from y=120
    expect(updatedCutout.y).toBeGreaterThan(450);
    expect(updatedCutout.y + updatedCutout.height).toBeLessThanOrEqual(1350 - 16);
    expect(updatedCutout.colorTint?.enabled).toBe(true);
    expect(res!.summary).toContain('Sunlit Cafe Table');
    expect(res!.summary).toContain('Key Left -> Cast Right Shadow');
  });

  it('replaces any prior studio backdrop in-place when switching to a custom photo backdrop', () => {
    const est = { ...DEFAULT_SCENE_PERSPECTIVE, source: 'moge-override' as const };
    const priorBackdrop: ImageLayer = {
      id: 'old-backdrop-id',
      type: 'image',
      name: 'Studio Stone Backdrop',
      src: 'data:image/svg+xml,OLD',
      altText: `${BACKDROP_SWAP_META_PREFIX}studio-stone`,
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
      blendMode: 'normal',
    };

    const res = applyPerspectivePhotoBackdropToArtboard(
      { width: 1080, height: 1350, layers: [priorBackdrop, SAMPLE_CUTOUT] },
      SAMPLE_CUTOUT.id,
      'data:image/png;base64,NEW_SCENE',
      est,
      { label: 'Lagos Rooftop' }
    );

    expect(res).not.toBeNull();
    const backdrops = res!.layers.filter(
      (l) => l.type === 'image' && String((l as ImageLayer).altText || '').startsWith(BACKDROP_SWAP_META_PREFIX)
    );
    expect(backdrops).toHaveLength(1);
    expect(backdrops[0].id).toBe('old-backdrop-id');
    expect((backdrops[0] as ImageLayer).altText).toBe(`${BACKDROP_SWAP_META_PREFIX}custom-photo:moge-override`);
  });
});
