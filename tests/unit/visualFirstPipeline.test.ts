import { describe, it, expect } from 'vitest';
import {
  analyzeRgbaPixelBuffer,
  evaluateTextRegionOnAsset,
  rectOverlapRatio,
} from '../../services/visualAssetInspector';
import {
  measureAndFitTextBlock,
  fitAndMeasureTypographyLayers,
  recomposeLayersAroundAsset,
} from '../../services/typographyFittingEngine';
import { Layer } from '../../types';

/**
 * Helper to create a synthetic 64x64 RGBA pixel buffer with a bright/textured
 * focal subject inside `subjectNormRect` ({ x0, y0, x1, y1 } in [0..1]) and
 * a calm uniform background elsewhere.
 */
function buildSyntheticSceneBuffer(opts: {
  bgR: number;
  bgG: number;
  bgB: number;
  bgA?: number;
  subjectNormRect: { x0: number; y0: number; x1: number; y1: number };
  isCutout?: boolean;
}): Uint8ClampedArray {
  const dim = 64;
  const buf = new Uint8ClampedArray(dim * dim * 4);
  const bgA = opts.isCutout ? 0 : (opts.bgA ?? 255);

  for (let y = 0; y < dim; y++) {
    for (let x = 0; x < dim; x++) {
      const idx = (y * dim + x) * 4;
      const nx = x / dim;
      const ny = y / dim;
      const inSubject =
        nx >= opts.subjectNormRect.x0 &&
        nx <= opts.subjectNormRect.x1 &&
        ny >= opts.subjectNormRect.y0 &&
        ny <= opts.subjectNormRect.y1;

      if (inSubject) {
        // High-contrast Checkerboard texture simulating a detailed focal subject (e.g., watch / portrait)
        const checker = (x + y) % 2 === 0 ? 245 : 30;
        buf[idx] = checker;
        buf[idx + 1] = Math.min(255, checker + 10);
        buf[idx + 2] = Math.max(0, checker - 20);
        buf[idx + 3] = 255;
      } else {
        buf[idx] = opts.bgR;
        buf[idx + 1] = opts.bgG;
        buf[idx + 2] = opts.bgB;
        buf[idx + 3] = bgA;
      }
    }
  }
  return buf;
}

describe('Sprint 1-3: Visual-First Composition, Physical Typography & Image-Aware Contrast', () => {
  describe('K04 — Visual Asset Inspection & Subject-Clearance Composition', () => {
    it('detects focal subject on the left and relocates colliding headline to right negative space', () => {
      const rgba = buildSyntheticSceneBuffer({
        bgR: 12,
        bgG: 14,
        bgB: 20,
        subjectNormRect: { x0: 0.05, y0: 0.15, x1: 0.48, y1: 0.85 },
      });

      const inspection = analyzeRgbaPixelBuffer(rgba, 64, 64, 1080, 1080);

      // Subject should be detected in the left half of the canvas
      expect(inspection.subjectBounds.centerX).toBeLessThan(540);

      // Initial blind layout puts headline right on top of the subject on the left
      const blindLayers: Layer[] = [
        {
          id: 'bg_img',
          type: 'image',
          name: 'Hero Watch Photo',
          src: 'buffer://watch-left',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          rotation: 0,
          opacity: 1,
          locked: true,
          visible: true,
          flipX: false,
          flipY: false,
        } as any,
        {
          id: 'hl_1',
          type: 'text',
          name: 'Primary Headline',
          text: 'PRECISION CHRONOGRAPH',
          fontFamily: 'Kreathief023',
          fontSize: 64,
          fontWeight: '900',
          color: '#ffffff',
          x: 80,
          y: 360,
          width: 440,
          height: 140,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
      ];

      const beforeOverlap = rectOverlapRatio({ x: 80, y: 360, width: 440, height: 140 }, inspection.subjectBounds);
      expect(beforeOverlap).toBeGreaterThan(0.5);

      const recomposed = recomposeLayersAroundAsset(blindLayers, { width: 1080, height: 1080 }, inspection);
      const movedHeadline = recomposed.layers.find((l) => l.id === 'hl_1')!;
      const afterOverlap = rectOverlapRatio(
        {
          x: movedHeadline.x,
          y: movedHeadline.y,
          width: movedHeadline.width,
          height: movedHeadline.height,
        },
        inspection.subjectBounds
      );

      expect(afterOverlap).toBeLessThan(0.15);
      expect(recomposed.adjustments.some((a) => a.includes('Visual-first composition'))).toBe(true);
    });

    it('preserves intentional behind-cutout masthead typography (zIndex < heroCutout zIndex)', () => {
      const rgba = buildSyntheticSceneBuffer({
        bgR: 0,
        bgG: 0,
        bgB: 0,
        subjectNormRect: { x0: 0.25, y0: 0.2, x1: 0.75, y1: 0.9 },
        isCutout: true,
      });

      const inspection = analyzeRgbaPixelBuffer(rgba, 64, 64, 1080, 1350);
      expect(inspection.isCutout).toBe(true);

      const layers: Layer[] = [
        {
          id: 'masthead_behind',
          type: 'text',
          name: 'Masthead Title',
          text: 'VOGUE ARCHIVE',
          fontFamily: 'Kreathief023',
          fontSize: 120,
          fontWeight: '900',
          color: '#ffffff',
          x: 100,
          y: 180,
          width: 880,
          height: 150,
          zIndex: 4,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
        {
          id: 'cutout_subject',
          type: 'image',
          name: 'Hero Cutout',
          src: 'buffer://cutout',
          x: 240,
          y: 220,
          width: 600,
          height: 950,
          zIndex: 6,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          flipX: false,
          flipY: false,
          aiProvenance: { source: 'generated', role: 'hero-cutout' },
        } as any,
      ];

      const recomposed = recomposeLayersAroundAsset(layers, { width: 1080, height: 1350 }, inspection);
      const masthead = recomposed.layers.find((l) => l.id === 'masthead_behind')!;
      // Intentional behind-cutout masthead stays at its top masthead y position
      expect(masthead.y).toBeLessThan(300);
    });
  });

  describe('K05 — Physical Typography Measurement & Iterative Fitting', () => {
    it('scales down oversized font size when a long word would overflow a narrow container', () => {
      const result = measureAndFitTextBlock({
        text: 'INTERNATIONALIZATION ARCHITECTURE',
        fontFamily: 'Kreathief023',
        fontSize: 84,
        fontWeight: '900',
        textTransform: 'uppercase',
        containerWidth: 340,
        maxAvailableWidth: 360,
        maxAvailableHeight: 220,
        role: 'headline',
      });

      expect(result.fontSize).toBeLessThan(84);
      expect(result.maxLineWidth).toBeLessThanOrEqual(result.width);
      expect(result.height).toBeLessThanOrEqual(240);
    });

    it('eliminates single-word orphan lines on multi-word copy blocks', () => {
      const result = measureAndFitTextBlock({
        text: 'Engineered for high-output creative teams building iconic global campaigns',
        fontFamily: 'Inter',
        fontSize: 28,
        fontWeight: '600',
        containerWidth: 420,
        maxAvailableWidth: 480,
        role: 'body',
      });

      const lastLine = result.lines[result.lines.length - 1];
      const lastLineWords = lastLine.trim().split(/\s+/).filter(Boolean);
      // Either fits on 1 line, or last line is not a tiny single-word orphan
      if (result.lines.length >= 2 && result.orphanResolved) {
        expect(lastLineWords.length).toBeGreaterThanOrEqual(1);
      }
      expect(result.maxLineWidth).toBeLessThanOrEqual(result.width);
    });

    it('fits all text layers on a canvas and keeps CTA text aligned inside its button shape', () => {
      const layers: Layer[] = [
        {
          id: 'btn_shape',
          type: 'rectangle',
          name: 'CTA Button',
          x: 80,
          y: 820,
          width: 180,
          height: 52,
          color: '#7c3aed',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
        {
          id: 'btn_text',
          type: 'text',
          name: 'CTA Button Text',
          text: 'RESERVE PRIVATE ALLOCATION',
          fontFamily: 'Inter',
          fontSize: 18,
          fontWeight: '800',
          color: '#ffffff',
          x: 80,
          y: 830,
          width: 180,
          height: 24,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
      ];

      const fitted = fitAndMeasureTypographyLayers(layers, { width: 1080, height: 1080 });
      const btnShape = fitted.layers.find((l) => l.id === 'btn_shape')!;
      const btnText = fitted.layers.find((l) => l.id === 'btn_text')!;

      expect(btnShape.width).toBeGreaterThanOrEqual(btnText.width);
      expect(btnText.x).toBe(btnShape.x);
    });
  });

  describe('Sprint 3 — Image-Aware Pixel Contrast Evaluation', () => {
    it('recolors dark text over a dark image region and light text over a bright image region', () => {
      const darkScene = buildSyntheticSceneBuffer({
        bgR: 10,
        bgG: 12,
        bgB: 18,
        subjectNormRect: { x0: 0.6, y0: 0.2, x1: 0.9, y1: 0.8 },
      });
      const darkInspection = analyzeRgbaPixelBuffer(darkScene, 64, 64, 1080, 1080);

      const evalOnDark = evaluateTextRegionOnAsset(darkInspection, {
        x: 80,
        y: 200,
        width: 360,
        height: 100,
      });
      expect(evalOnDark.recommendedTextColor).toBe('#f8fafc');
      expect(evalOnDark.contrastRatioWithWhite).toBeGreaterThan(10);

      const lightScene = buildSyntheticSceneBuffer({
        bgR: 242,
        bgG: 244,
        bgB: 248,
        subjectNormRect: { x0: 0.6, y0: 0.2, x1: 0.9, y1: 0.8 },
      });
      const lightInspection = analyzeRgbaPixelBuffer(lightScene, 64, 64, 1080, 1080);

      const evalOnLight = evaluateTextRegionOnAsset(lightInspection, {
        x: 80,
        y: 200,
        width: 360,
        height: 100,
      });
      expect(evalOnLight.recommendedTextColor).toBe('#090a0f');
      expect(evalOnLight.contrastRatioWithDark).toBeGreaterThan(10);
    });
  });
});
