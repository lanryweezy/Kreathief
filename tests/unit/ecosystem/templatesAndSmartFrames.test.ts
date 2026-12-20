import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { CHURCH_TEMPLATES } from '../../../data/churchTemplates';
import { HIGH_DEMAND_TEMPLATES } from '../../../data/highDemandTemplates';
import { STARTER_TEMPLATES, createProjectFromTemplate } from '../../../data/templates';
import { STAGE_ATMOSPHERE_OVERLAY_PACKS } from '../../../constants/stageAtmosphereOverlaysPack';
import { CORE_VECTOR_GRAPHIC_PACKS } from '../../../constants/coreVectorGraphicPacks';
import { loadNb3Catalog } from '../../../services/nb3PackCatalogLoader';
import {
  isAssetStarred,
  loadRecentAssets,
  loadStarredAssets,
  matchesAssetDiscoveryFilter,
  recordRecentAsset,
  toggleStarredAsset,
  type DiscoverableAsset,
} from '../../../utils/assetDiscoveryPrefs';
import {
  buildSlottedPhotoLayerForFrame,
  findHollowFrameAtPoint,
  getSmartFrameApertureSpec,
  isHollowSmartPhotoFrame,
  slotPhotoIntoHollowFrameLayers,
} from '../../../utils/smartPhotoFrameSlots';
import type { ImageLayer, Layer } from '../../../types';

describe('Section D — Templates, Asset Ecosystem & Local-Market Moat (Items 17–21)', () => {
  describe('Item 17: 30+ Ready-to-Edit High-Demand Templates powered by 3D packs', () => {
    it('ships 32+ high-demand templates across Church, Club/DJ, QSR/Food, Streetwear, Real Estate, and Fintech', () => {
      const combined = [...CHURCH_TEMPLATES, ...HIGH_DEMAND_TEMPLATES];
      expect(CHURCH_TEMPLATES.length).toBeGreaterThanOrEqual(8);
      expect(HIGH_DEMAND_TEMPLATES.length).toBeGreaterThanOrEqual(24);
      expect(combined.length).toBeGreaterThanOrEqual(32);

      const categories = new Set(combined.map((t) => t.category));
      expect(categories.has('Church & Gospel')).toBe(true);
      expect(categories.has('Club & Nightlife')).toBe(true);
      expect(categories.has('Food & QSR')).toBe(true);
      expect(categories.has('Streetwear')).toBe(true);
      expect(categories.has('Real Estate')).toBe(true);
      expect(categories.has('Fintech & Crypto')).toBe(true);
    });

    it('ensures every template has unique ID, editable text + 3D image layers, and verified local WebP paths', () => {
      const seenIds = new Set<string>();
      for (const tmpl of STARTER_TEMPLATES) {
        expect(seenIds.has(tmpl.id), `Duplicate template id: ${tmpl.id}`).toBe(false);
        seenIds.add(tmpl.id);
      }

      const publicDir = path.resolve(process.cwd(), 'public');
      for (const tmpl of HIGH_DEMAND_TEMPLATES) {
        const project = createProjectFromTemplate(tmpl);
        const layers = project.state.artboards?.[0]?.layers || [];
        expect(layers.length, `${tmpl.id} has too few layers`).toBeGreaterThanOrEqual(6);
        expect(
          layers.some((l: any) => l.type === 'text'),
          `${tmpl.id} missing editable text`
        ).toBe(true);
        expect(
          layers.some((l: any) => l.type === 'image'),
          `${tmpl.id} missing image layers`
        ).toBe(true);

        for (const layer of layers as any[]) {
          if (layer.type === 'image' && typeof layer.src === 'string' && layer.src.startsWith('/images/')) {
            const diskPath = path.join(publicDir, layer.src.replace(/^\//, ''));
            expect(fs.existsSync(diskPath), `Missing WebP cutout ${layer.src} in ${tmpl.id}`).toBe(true);
          }
        }
      }
    });
  });

  describe('Item 18: Lazy-loaded NB3 JSON catalog out of initial JS bundle', () => {
    it('excludes nb3-* arrays from CORE_VECTOR_GRAPHIC_PACKS while preserving full JSON catalog on disk', async () => {
      expect(CORE_VECTOR_GRAPHIC_PACKS.some((p) => p.id.startsWith('nb3-'))).toBe(false);

      const jsonPath = path.resolve(process.cwd(), 'public', 'data', 'nb3-studio-packs.json');
      expect(fs.existsSync(jsonPath)).toBe(true);
      const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      expect(Array.isArray(raw.packs)).toBe(true);
      expect(raw.packs.length).toBeGreaterThanOrEqual(42);
      expect(raw.christmasAssets.length).toBeGreaterThanOrEqual(200);

      const loaded = await loadNb3Catalog();
      expect(loaded.packs.length).toBeGreaterThanOrEqual(42);
      expect(loaded.studioProps.length).toBeGreaterThan(0);
    });
  });

  describe('Item 19: Favorites, Recently Used, and Style/Color/Angle discovery filters', () => {
    beforeEach(() => {
      window.localStorage.clear();
    });

    it('persists starred favorites and deduplicated recently used assets', () => {
      const sample: DiscoverableAsset = {
        id: 'nb3-gold-crown',
        name: 'Gold Luxury Crown 3D',
        src: '/images/studio-2026/nb3-27-swp-chrome-graffiti-crown.webp',
        keywords: ['gold', 'crown', '3d'],
        assetKind: '3d',
      };

      const afterStar = toggleStarredAsset(sample);
      expect(isAssetStarred(afterStar, sample.id)).toBe(true);
      expect(loadStarredAssets()).toHaveLength(1);

      const afterUnstar = toggleStarredAsset(sample);
      expect(isAssetStarred(afterUnstar, sample.id)).toBe(false);

      recordRecentAsset(sample);
      recordRecentAsset(sample);
      expect(loadRecentAssets()).toHaveLength(1);
    });

    it('accurately matches Style, Color, Angle, and Smart Frame filter chips', () => {
      const frameItem = {
        id: 'chu-pastor-frame-circle',
        name: 'Gold Circular Minister Portrait Frame 3D',
        src: 'https://example.com/chu-pastor-frame-circle.webp',
        keywords: ['gold', 'frame', 'portrait', 'circle', '3d'],
      };
      const vectorSmoke = {
        id: 'stg-fx-smoke-violet-plume',
        name: 'Violet Club Stage Smoke Floor Plume',
        svgData: '<svg viewBox="0 0 10 10"></svg>',
        keywords: ['smoke', 'neon', 'club', 'violet', 'overlay'],
      };

      expect(matchesAssetDiscoveryFilter(frameItem, '3d-cutout')).toBe(true);
      expect(matchesAssetDiscoveryFilter(frameItem, 'gold-warm')).toBe(true);
      expect(matchesAssetDiscoveryFilter(frameItem, 'hollow-frame')).toBe(true);
      expect(matchesAssetDiscoveryFilter(frameItem, '2d-vector')).toBe(false);

      expect(matchesAssetDiscoveryFilter(vectorSmoke, '2d-vector')).toBe(true);
      expect(matchesAssetDiscoveryFilter(vectorSmoke, 'neon-cyber')).toBe(true);
      expect(matchesAssetDiscoveryFilter(vectorSmoke, '3d-cutout')).toBe(false);
    });
  });

  describe('Item 20: Hollow 3D Frames as Drag-and-Drop Smart Photo Mask Slots', () => {
    const circleFrame: ImageLayer = {
      id: 'frame-pastor-ring',
      type: 'image',
      name: 'Gold Circular Minister Portrait Frame 3D',
      src: 'https://cdn.example.com/chu-pastor-frame-circle.webp',
      x: 330,
      y: 445,
      width: 420,
      height: 420,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
    };

    const archFrame: ImageLayer = {
      ...circleFrame,
      id: 'frame-pastor-arch',
      name: 'Gold Arched Minister Portrait Frame 3D',
      src: 'https://cdn.example.com/chu-pastor-frame-arch.webp',
    };

    const regularCutout: ImageLayer = {
      ...circleFrame,
      id: 'prop-burger',
      name: '3D Double Cheeseburger',
      src: '/images/studio-2026/nb3-27-food-double-cheese-beef-burger.webp',
    };

    it('identifies hollow 3D portrait/DJ frames and computes exact aperture shapes', () => {
      expect(isHollowSmartPhotoFrame(circleFrame)).toBe(true);
      expect(isHollowSmartPhotoFrame(archFrame)).toBe(true);
      expect(isHollowSmartPhotoFrame(regularCutout)).toBe(false);

      expect(getSmartFrameApertureSpec(circleFrame).shape).toBe('circle');
      expect(getSmartFrameApertureSpec(archFrame).shape).toBe('arch');
      expect(getSmartFrameApertureSpec(archFrame).pathData).toBeTruthy();
    });

    it('slots a dropped portrait directly behind the hollow 3D frame and replaces cleanly on re-drop', () => {
      const baseLayers: Layer[] = [regularCutout, circleFrame];
      expect(findHollowFrameAtPoint(baseLayers, 500, 600)?.id).toBe(circleFrame.id);

      const firstSlot = slotPhotoIntoHollowFrameLayers(
        baseLayers,
        circleFrame.id,
        'data:image/png;base64,AAA',
        'Pastor'
      );
      expect(firstSlot).not.toBeNull();
      expect(firstSlot!.nextLayers).toHaveLength(3);

      const photoIdx = firstSlot!.nextLayers.findIndex((l) => l.id === firstSlot!.photoLayer.id);
      const frameIdx = firstSlot!.nextLayers.findIndex((l) => l.id === circleFrame.id);
      expect(photoIdx).toBe(frameIdx - 1);
      expect(firstSlot!.photoLayer.type).toBe('circle');
      expect(firstSlot!.photoLayer.imageFill?.fit).toBe('cover');
      expect(firstSlot!.photoLayer.width).toBeLessThan(circleFrame.width);

      // Dropping a second portrait onto the same hollow frame replaces rather than duplicates
      const secondSlot = slotPhotoIntoHollowFrameLayers(
        firstSlot!.nextLayers,
        circleFrame.id,
        'data:image/png;base64,BBB',
        'DJ'
      );
      expect(secondSlot!.nextLayers).toHaveLength(3);
      expect(secondSlot!.photoLayer.imageFill?.src).toBe('data:image/png;base64,BBB');

      // Direct helper builds arched path layer for arched frames
      const archSlot = buildSlottedPhotoLayerForFrame(archFrame, 'data:image/png;base64,CCC');
      expect(archSlot.type).toBe('path');
      expect(archSlot.pathData).toBeTruthy();
    });
  });

  describe('Item 21: Stage Smoke, Club Lasers, Confetti & Backdrop Overlay Pack + 2D Vector Factory', () => {
    it('provides 20 valid scalable SVG stage overlays and poster backdrops plus the Colab 2D Vector Factory notebook', () => {
      const pack = STAGE_ATMOSPHERE_OVERLAY_PACKS[0];
      expect(pack.id).toBe('stage-atmosphere-overlays-2027');
      expect(pack.items.length).toBeGreaterThanOrEqual(20);
      for (const item of pack.items) {
        expect(item.svgData.trim().startsWith('<svg')).toBe(true);
        expect(item.svgData.trim().endsWith('</svg>')).toBe(true);
      }

      const notebookPath = path.resolve(process.cwd(), 'scripts', 'colab', 'kreathief_2d_vector_factory.ipynb');
      expect(fs.existsSync(notebookPath)).toBe(true);
    });
  });
});
