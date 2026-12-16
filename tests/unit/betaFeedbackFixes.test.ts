import { describe, it, expect } from 'vitest';
import {
  normalizeImageFilters,
  isDefaultImageFilters,
  getImageFilterCacheKey,
  buildColorOnlyFilterString,
} from '../../utils/blurEngine';
import { clampCropRect, computeImageEdgeResizeCrop, computeImageRenderGeometry } from '../../utils/imageEdgeResize';
import { exportToSvg } from '../../services/exportService';
import { useStore } from '../../store/useStore';

describe('Beta feedback regression tests', () => {
  describe('Blur engine & persistence fixes', () => {
    it('normalizes partial filter objects without undefined or NaN values', () => {
      const normalized = normalizeImageFilters({ blur: 14 } as any);
      expect(normalized.brightness).toBe(100);
      expect(normalized.contrast).toBe(100);
      expect(normalized.saturation).toBe(100);
      expect(normalized.sepia).toBe(0);
      expect(normalized.grayscale).toBe(0);
      expect(normalized.blur).toBe(14);
      expect(normalized.blurType).toBe('gaussian');
      expect(normalized.blurAngle).toBe(0);
      expect(normalized.blurCenterX).toBe(50);
      expect(normalized.blurCenterY).toBe(50);
      expect(buildColorOnlyFilterString(normalized)).toBe('none');
      expect(isDefaultImageFilters({ blur: 14 } as any)).toBe(false);
    });

    it('supports all 5 blur modes and busts cache keys on mode, angle, or focal center changes', () => {
      const kGaussian = getImageFilterCacheKey({ blur: 12, blurType: 'gaussian' });
      const kMotion0 = getImageFilterCacheKey({ blur: 12, blurType: 'motion', blurAngle: 0 });
      const kMotion90 = getImageFilterCacheKey({ blur: 12, blurType: 'motion', blurAngle: 90 });
      const kSpin = getImageFilterCacheKey({ blur: 12, blurType: 'spin', blurCenterX: 30, blurCenterY: 70 });
      const kZoom = getImageFilterCacheKey({ blur: 12, blurType: 'zoom', blurCenterX: 50, blurCenterY: 50 });
      const kTilt = getImageFilterCacheKey({ blur: 12, blurType: 'tilt-shift', blurAngle: 15, blurCenterY: 40 });

      const unique = new Set([kGaussian, kMotion0, kMotion90, kSpin, kZoom, kTilt]);
      expect(unique.size).toBe(6);
    });
  });

  describe('Image edge expand/resize handles (no empty gap or content push)', () => {
    it('expanding bottom edge (s) past natural bounds never exceeds naturalHeight or opens dead space', () => {
      const crop = computeImageEdgeResizeCrop({
        handle: 's',
        initialWidth: 400,
        initialHeight: 400,
        newWidth: 400,
        newHeight: 600,
        naturalWidth: 1000,
        naturalHeight: 1000,
        oldCrop: { x: 0, y: 0, width: 1000, height: 1000 },
      });

      expect(crop.y).toBeGreaterThanOrEqual(0);
      expect(crop.y + crop.height).toBeLessThanOrEqual(1000);
      expect(crop.x).toBeGreaterThanOrEqual(0);
      expect(crop.x + crop.width).toBeLessThanOrEqual(1000);
      // Cover-fit keeps frame aspect ratio (400/600 = 2/3)
      expect(crop.width / crop.height).toBeCloseTo(400 / 600, 3);
    });

    it('expanding top edge (n) past natural bounds keeps crop within [0, naturalH] without pushing content', () => {
      const crop = computeImageEdgeResizeCrop({
        handle: 'n',
        initialWidth: 400,
        initialHeight: 400,
        newWidth: 400,
        newHeight: 550,
        naturalWidth: 1000,
        naturalHeight: 1000,
        oldCrop: { x: 0, y: 0, width: 1000, height: 1000 },
      });

      expect(crop.y).toBe(0);
      expect(crop.height).toBe(1000);
      expect(crop.width / crop.height).toBeCloseTo(400 / 550, 3);
    });

    it('shrinking top edge (n) inward crops cleanly from the top while keeping bottom edge locked', () => {
      const crop = computeImageEdgeResizeCrop({
        handle: 'n',
        initialWidth: 400,
        initialHeight: 400,
        newWidth: 400,
        newHeight: 300,
        naturalWidth: 1000,
        naturalHeight: 1000,
        oldCrop: { x: 0, y: 0, width: 1000, height: 1000 },
      });

      expect(crop.y).toBeCloseTo(250, 1);
      expect(crop.height).toBeCloseTo(750, 1);
      expect(crop.y + crop.height).toBeCloseTo(1000, 1);
    });

    it('expanding an already-cropped top edge reveals hidden pixels first before cover-scaling', () => {
      const crop = computeImageEdgeResizeCrop({
        handle: 'n',
        initialWidth: 400,
        initialHeight: 200,
        newWidth: 400,
        newHeight: 250,
        naturalWidth: 1000,
        naturalHeight: 1000,
        oldCrop: { x: 0, y: 300, width: 1000, height: 500 },
      });

      // scaleY = 200 / 500 = 0.4; desiredH = 250 / 0.4 = 625; bottomEdge = 800 => nextY = 175
      expect(crop.y).toBeCloseTo(175, 1);
      expect(crop.height).toBeCloseTo(625, 1);
      expect(crop.width).toBe(1000);
    });

    it('clamps corrupted legacy crop rectangles safely in render geometry', () => {
      const clamped = clampCropRect({ x: -50, y: 100, width: 1500, height: 1400 }, 1000, 800);
      expect(clamped.x).toBe(0);
      expect(clamped.width).toBe(1000);
      expect(clamped.height).toBe(800);
      expect(clamped.y).toBe(0);

      const geom = computeImageRenderGeometry({
        width: 500,
        height: 400,
        naturalWidth: 1000,
        naturalHeight: 800,
        crop: { x: 0, y: 0, width: 1500, height: 1400 },
      });
      expect(geom.renderWidth).toBe(500);
      expect(geom.renderHeight).toBe(400);
      expect(geom.offsetX).toBe(0);
      expect(geom.offsetY).toBe(0);
    });
  });

  describe('Export SVG image framing (no unexpected picture clipping)', () => {
    it('does not force slice cropping on uncropped image layers', () => {
      const svg = exportToSvg(
        [
          {
            id: 'img-1',
            type: 'image',
            src: 'data:image/png;base64,iVBORw0KGgo=',
            x: 100,
            y: 50,
            width: 800,
            height: 450,
            rotation: 0,
            opacity: 1,
          },
        ],
        true,
        1080,
        1080,
        '#ffffff'
      );

      expect(svg).toContain('preserveAspectRatio="none"');
      expect(svg).not.toContain('preserveAspectRatio="xMidYMid slice"');
    });

    it('renders explicit crop rectangles with a clipPath matching the layer frame', () => {
      const svg = exportToSvg(
        [
          {
            id: 'img-cropped',
            type: 'image',
            src: 'data:image/png;base64,iVBORw0KGgo=',
            x: 50,
            y: 60,
            width: 400,
            height: 300,
            naturalWidth: 800,
            naturalHeight: 600,
            crop: { x: 200, y: 150, width: 400, height: 300 },
            rotation: 0,
            opacity: 1,
          },
        ],
        true,
        1080,
        1080,
        '#ffffff'
      );

      expect(svg).toContain('id="clip-img-cropped"');
      expect(svg).toContain('clip-path="url(#clip-img-cropped)"');
      expect(svg).toContain('x="-150"');
      expect(svg).toContain('y="-90"');
      expect(svg).toContain('width="800"');
      expect(svg).toContain('height="600"');
    });
  });

  describe('Per-artboard independent background colors', () => {
    it('changes only the selected artboard background without affecting sibling artboards', () => {
      const store = useStore.getState();
      store.setArtboards([
        { id: 'ab-1', name: 'Artboard 1', x: 0, y: 0, width: 1080, height: 1080, layers: [] },
        { id: 'ab-2', name: 'Artboard 2', x: 1180, y: 0, width: 1080, height: 1080, layers: [] },
      ]);
      useStore.setState({ activeArtboardId: 'ab-1', canvasBackgroundColor: '#ffffff' });

      // Select artboard 2 and change its background to navy
      useStore.getState().setActiveArtboardId('ab-2');
      useStore.getState().setCanvasBackgroundColor('#0f172a');

      const afterFirstChange = useStore.getState();
      expect(afterFirstChange.artboards.find((a) => a.id === 'ab-1')?.backgroundColor).toBe('#ffffff');
      expect(afterFirstChange.artboards.find((a) => a.id === 'ab-2')?.backgroundColor).toBe('#0f172a');
      expect(afterFirstChange.canvasBackgroundColor).toBe('#0f172a');

      // Switch back to artboard 1 -> toolbar color syncs to #ffffff; change it to warm gold
      useStore.getState().setActiveArtboardId('ab-1');
      expect(useStore.getState().canvasBackgroundColor).toBe('#ffffff');

      useStore.getState().setCanvasBackgroundColor('#fef3c7');
      const afterSecondChange = useStore.getState();
      expect(afterSecondChange.artboards.find((a) => a.id === 'ab-1')?.backgroundColor).toBe('#fef3c7');
      expect(afterSecondChange.artboards.find((a) => a.id === 'ab-2')?.backgroundColor).toBe('#0f172a');
    });
  });
});
