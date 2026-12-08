import { describe, it, expect } from 'vitest';
import {
  applyOrderedDither,
  applyXerox,
  computeHalftoneDots,
  computeTornOutlines,
  outlineToSvgPath,
  parseHexColor,
  resolvePrintParams,
  type ImageDataLike,
  type Point,
} from '../../utils/collageFx';

const gradientImage = (width: number, height: number, alpha = 255): ImageDataLike => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const v = Math.round((x / (width - 1)) * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = alpha;
    }
  }
  return { data, width, height };
};

const pixelsOf = (img: ImageDataLike) => {
  const out: Array<[number, number, number, number]> = [];
  for (let i = 0; i < img.data.length; i += 4) {
    out.push([img.data[i]!, img.data[i + 1]!, img.data[i + 2]!, img.data[i + 3]!]);
  }
  return out;
};

describe('collageFx: ordered dither', () => {
  const params = resolvePrintParams({ enabled: true, mode: 'dither', inkColor: '#000000', paperColor: '#ffffff' });

  it('produces a strict 1-bit image (only ink or paper) that tracks tone density', () => {
    const out = applyOrderedDither(gradientImage(64, 16), params);
    const px = pixelsOf(out);
    expect(px.every(([r, g, b]) => (r === 0 && g === 0 && b === 0) || (r === 255 && g === 255 && b === 255))).toBe(
      true
    );

    const whiteShare = (x0: number, x1: number) => {
      let white = 0;
      let total = 0;
      for (let y = 0; y < 16; y++) {
        for (let x = x0; x < x1; x++) {
          total += 1;
          white += out.data[(y * 64 + x) * 4] === 255 ? 1 : 0;
        }
      }
      return white / total;
    };
    expect(whiteShare(0, 16)).toBeLessThan(0.3);
    expect(whiteShare(48, 64)).toBeGreaterThan(0.7);
  });

  it('keeps transparent pixels transparent and is deterministic', () => {
    const img = gradientImage(8, 8, 0);
    expect(pixelsOf(applyOrderedDither(img, params)).every((p) => p[3] === 0)).toBe(true);
    const a = applyOrderedDither(gradientImage(32, 8), params);
    const b = applyOrderedDither(gradientImage(32, 8), params);
    expect(Array.from(a.data)).toEqual(Array.from(b.data));
  });

  it('supports multi-tone dither and ink-only (transparent paper) output', () => {
    const fourTone = applyOrderedDither(gradientImage(64, 8), { ...params, levels: 4 });
    const tones = new Set(pixelsOf(fourTone).map((p) => p[0]));
    expect(tones.size).toBeGreaterThanOrEqual(3);
    expect(tones.size).toBeLessThanOrEqual(4);

    const inkOnly = applyOrderedDither(gradientImage(16, 4), { ...params, paper: null });
    expect(pixelsOf(inkOnly).every(([r, , , a]) => r === 0 && (a === 0 || a === 255))).toBe(true);
  });
});

describe('collageFx: xerox photocopy', () => {
  it('crushes tones toward ink/paper and is seed-deterministic', () => {
    const params = resolvePrintParams({ enabled: true, mode: 'xerox', seed: 42 });
    const a = applyXerox(gradientImage(64, 16), params);
    const b = applyXerox(gradientImage(64, 16), params);
    expect(Array.from(a.data)).toEqual(Array.from(b.data));

    const c = applyXerox(gradientImage(64, 16), { ...params, seed: 43 });
    expect(Array.from(c.data)).not.toEqual(Array.from(a.data));

    const reds = pixelsOf(a).map((p) => p[0]);
    const nearExtremes = reds.filter((r) => r <= params.ink[0] + 12 || r >= params.paper![0] - 12).length;
    expect(nearExtremes / reds.length).toBeGreaterThan(0.85);
  });
});

describe('collageFx: halftone screen', () => {
  it('grows dots with darkness and leaves white areas empty', () => {
    const dots = computeHalftoneDots(100, 40, 8, 0, (x) => (x < 50 ? 0.9 : 0));
    expect(dots.length).toBeGreaterThan(0);
    expect(dots.every((d) => d.x < 58)).toBe(true);
    const mid = computeHalftoneDots(100, 40, 8, 0, () => 0.25);
    expect(mid[0]!.r).toBeLessThan(dots[0]!.r);
  });

  it('rotates the screen without losing coverage', () => {
    const straight = computeHalftoneDots(80, 80, 8, 0, () => 0.5);
    const rotated = computeHalftoneDots(80, 80, 8, 45, () => 0.5);
    expect(Math.abs(rotated.length - straight.length) / straight.length).toBeLessThan(0.35);
  });
});

describe('collageFx: torn paper geometry', () => {
  const inBounds = (pts: Point[], w: number, h: number) =>
    pts.every((p) => p.x >= -0.001 && p.y >= -0.001 && p.x <= w + 0.001 && p.y <= h + 0.001);

  it('builds deterministic outlines inside the frame with the rim inside the paper', () => {
    const opts = {
      width: 400,
      height: 300,
      pixelsPerLayerPx: 1,
      config: { enabled: true, roughness: 0.7, paperBorder: 8, seed: 5 },
      shadowMargin: 6,
    };
    const a = computeTornOutlines(opts);
    const b = computeTornOutlines(opts);
    expect(a.outer).toEqual(b.outer);
    expect(inBounds(a.outer, 400, 300)).toBe(true);
    expect(inBounds(a.inner, 400, 300)).toBe(true);
    expect(a.inner).not.toBe(a.outer);

    const minY = (pts: Point[]) => Math.min(...pts.map((p) => p.y));
    expect(minY(a.inner)).toBeGreaterThan(minY(a.outer));

    const reseeded = computeTornOutlines({ ...opts, config: { ...opts.config, seed: 6 } });
    expect(reseeded.outer).not.toEqual(a.outer);
  });

  it('keeps untorn edges perfectly straight and emits a closed SVG path', () => {
    const { outer } = computeTornOutlines({
      width: 200,
      height: 100,
      pixelsPerLayerPx: 1,
      config: { enabled: true, edges: { top: true, right: false, bottom: false, left: false } },
    });
    const rightEdge = outer.filter((p) => p.x > 150 && p.y > 30 && p.y < 99.9);
    expect(rightEdge.length).toBeGreaterThan(0);
    expect(rightEdge.every((p) => p.x === 200)).toBe(true);
    const path = outlineToSvgPath(outer);
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
  });
});

describe('collageFx: helpers', () => {
  it('parses hex colors with a safe fallback', () => {
    expect(parseHexColor('#ff0000', [0, 0, 0])).toEqual([255, 0, 0]);
    expect(parseHexColor('#0f0', [0, 0, 0])).toEqual([0, 255, 0]);
    expect(parseHexColor('nope', [1, 2, 3])).toEqual([1, 2, 3]);
  });
});
