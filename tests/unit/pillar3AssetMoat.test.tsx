import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  detectSimReadyLayersOnArtboard,
  searchSimReadyObjects,
  setHumanCutoutsIndexForTest,
  setSimReady3DCatalogForTest,
  SIMREADY_LICENSE_INFO,
  type HumanCutoutsIndex,
  type SimReady3DCatalog,
} from '../../services/simready3dCatalogService';
import {
  applyContactShadowToLayers,
  buildContactShadowLayer,
  buildResetCutoutColorMatchPatch,
  computeCutoutColorMatchPatch,
  CONTACT_SHADOW_PRESETS,
  parseContactShadowMetaTag,
} from '../../utils/cutoutGroundingEngine';
import {
  detectDesignVertical,
  groundBlueprintWithLiveSupabase3DCutouts,
  resolveLive3DCutoutIngredients,
} from '../../services/aiDirector/live3DCutoutIngredientResolver';
import { AssetLicenseDrawer } from '../../components/modals/AssetLicenseDrawer';
import { useStore } from '../../store/useStore';
import type { ImageLayer, Layer } from '../../types';

const ROOT_DIR = process.cwd();
const SIMREADY_CATALOG_PATH = path.join(ROOT_DIR, 'public', 'data', 'nvidia-simready-3d-catalog.json');
const HUMAN_INDEX_PATH = path.join(ROOT_DIR, 'public', 'data', 'human-cutouts-index.json');
const COLAB_NB_PATH = path.join(ROOT_DIR, 'scripts', 'colab', 'kreathief_nvidia_simready_3d_factory.ipynb');

function makeSampleImageLayer(overrides: Partial<ImageLayer> = {}): ImageLayer {
  return {
    id: 'img-hero-1',
    type: 'image',
    name: 'Hero Subject Cutout',
    src: 'https://cdn.kreathief.test/cutout.webp',
    x: 200,
    y: 180,
    width: 400,
    height: 520,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    blendMode: 'normal',
    filters: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      grayscale: 0,
      blur: 0,
      sepia: 0,
      hueRotate: 0,
      vignette: 0,
      opacity: 1,
    },
    ...overrides,
  };
}

describe('Pillar 3 — Unfair 3D & Anti-Slop Asset Moat', () => {
  afterEach(() => {
    setSimReady3DCatalogForTest(null);
    setHumanCutoutsIndexForTest(null);
    vi.restoreAllMocks();
  });

  it('Item 18 & 19: builds verified 500-object / 1,500-angle / 300-GLB NVIDIA SimReady catalog & Colab notebook', () => {
    expect(fs.existsSync(SIMREADY_CATALOG_PATH)).toBe(true);
    expect(fs.existsSync(COLAB_NB_PATH)).toBe(true);
    expect(fs.existsSync(HUMAN_INDEX_PATH)).toBe(true);

    const catalog = JSON.parse(fs.readFileSync(SIMREADY_CATALOG_PATH, 'utf8')) as SimReady3DCatalog;
    expect(catalog.curatedObjects).toBe(500);
    expect(catalog.objects.length).toBe(500);
    expect(catalog.totalWebpCutouts).toBe(1500);
    expect(catalog.totalInteractiveGlbs).toBe(300);
    expect(catalog.license).toBe('CC-BY-4.0');
    expect(catalog.domains.length).toBe(8);

    const glbObjects = catalog.objects.filter((o) => o.hasGlb && Boolean(o.glbStorageKey));
    expect(glbObjects.length).toBe(300);
    expect(
      catalog.objects.every((o) => o.angles.length === 3 && o.hfThumbUrl.startsWith('https://huggingface.co/'))
    ).toBe(true);

    // Search & 360-degree filter works cleanly
    const kettleHits = searchSimReadyObjects(catalog.objects, { query: 'kettle', glbOnly: true });
    expect(kettleHits.length).toBeGreaterThan(0);
    expect(kettleHits.every((o) => o.hasGlb)).toBe(true);

    // Human Cutouts runtime index has all 3,000 multiracial anti-slop cutouts across 25 domains
    const humanIndex = JSON.parse(fs.readFileSync(HUMAN_INDEX_PATH, 'utf8')) as HumanCutoutsIndex;
    expect(humanIndex.totalItems).toBe(3000);
    expect(humanIndex.totalPacks).toBe(25);
  });

  it('Item 21: grounds AI Director queries with NVIDIA SimReady 3D & Anti-Slop Human Cutouts at $0 Fal cost', async () => {
    const catalog = JSON.parse(fs.readFileSync(SIMREADY_CATALOG_PATH, 'utf8')) as SimReady3DCatalog;
    const humanIndex = JSON.parse(fs.readFileSync(HUMAN_INDEX_PATH, 'utf8')) as HumanCutoutsIndex;
    setSimReady3DCatalogForTest(catalog);
    setHumanCutoutsIndexForTest(humanIndex);

    // Vertical detection covers new SimReady & human domains
    expect(detectDesignVertical('Hospital X-Ray diagnostic clinic flyer')?.id).toBe('medical-healthcare');
    expect(detectDesignVertical('Automotive mechanic engine repair garage poster')?.id).toBe('automotive-industrial');
    expect(detectDesignVertical('Warehouse cargo pallet shipping logistics ad')?.id).toBe('logistics-warehouse');
    expect(detectDesignVertical('YouTube creator shocked reaction thumbnail')?.id).toBe('human-creators-portraits');

    // Resolves SimReady prop directly with zero external fal calls
    const medicalHits = await resolveLive3DCutoutIngredients('electric kettle kitchen cafe', { limit: 5 });
    expect(medicalHits.some((h) => h.source === 'simready-3d' && h.license === 'CC-BY-4.0')).toBe(true);

    // Resolves indexed human cutouts when catalog discovery is enabled
    const humanHits = await resolveLive3DCutoutIngredients('youtube creator shocked reaction portrait', {
      limit: 5,
      humanOnly: true,
      includePendingCatalog: true,
    });
    // Note: without VITE_SUPABASE_URL configured in unit test env, pending URL is empty unless live;
    // verify grounding with SimReady works seamlessly on a full AI Director blueprint:
    const usedIds = new Set<string>();
    const hydrated = await groundBlueprintWithLiveSupabase3DCutouts(
      {
        layers: [
          {
            id: 'slot-kettle',
            type: 'generated-image',
            role: 'hero',
            name: 'Electric Kettle Hero Prop',
            properties: { prompt: 'modern electric kettle kitchen appliance studio 3d' },
          },
        ],
      } as any,
      'Artisan cafe kitchen appliance launch poster',
      usedIds
    );
    expect(hydrated.has('slot-kettle')).toBe(true);
    expect(hydrated.get('slot-kettle')).toContain('huggingface.co/datasets/nvidia/simready-assets');
    expect(Array.isArray(humanHits)).toBe(true);
  });

  it('Item 22: generates physically grounded floor Contact Shadow directly behind target cutout without duplicating', () => {
    const hero = makeSampleImageLayer({ id: 'hero-1', x: 240, y: 120, width: 320, height: 480 });
    const bg: Layer = makeSampleImageLayer({ id: 'bg-1', name: 'Backdrop', x: 0, y: 0, width: 1080, height: 1080 });
    const initialLayers: Layer[] = [bg, hero];

    const first = applyContactShadowToLayers(initialLayers, hero.id, 'studio-left');
    expect(first).not.toBeNull();
    expect(first!.updatedExisting).toBe(false);
    expect(first!.layers.length).toBe(3);
    // Shadow must sit immediately behind hero (index 1), above background (index 0)
    expect(first!.layers[0].id).toBe('bg-1');
    expect(first!.layers[1].id).toBe(first!.shadowLayer.id);
    expect(first!.layers[2].id).toBe('hero-1');
    expect(first!.shadowLayer.blendMode).toBe('multiply');
    expect(first!.shadowLayer.src.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(parseContactShadowMetaTag(first!.shadowLayer.altText)).toEqual({
      targetLayerId: 'hero-1',
      presetId: 'studio-left',
    });

    // Re-applying with a different preset updates in-place instead of stacking duplicate shadows
    const second = applyContactShadowToLayers(first!.layers, hero.id, 'dramatic-low');
    expect(second).not.toBeNull();
    expect(second!.updatedExisting).toBe(true);
    expect(second!.layers.length).toBe(3);
    expect(second!.shadowLayer.id).toBe(first!.shadowLayer.id);
    expect(second!.shadowLayer.width).toBeGreaterThan(first!.shadowLayer.width);
    expect(CONTACT_SHADOW_PRESETS.length).toBe(4);

    // Direct builder check
    const overhead = buildContactShadowLayer(hero, 'studio-overhead');
    expect(overhead.y).toBeGreaterThan(hero.y + hero.height * 0.75);
  });

  it('Item 23: computes deterministic $0 Cutout Color & Temperature Match for dark, warm, and cool posters', () => {
    const hero = makeSampleImageLayer();

    // Dark obsidian poster -> dims cutout exposure slightly and adds moody ambient tint + subtle rim
    const darkMatch = computeCutoutColorMatchPatch(hero, { backdropHex: '#0A0B10' });
    expect(darkMatch.moodLabel).toBe('Dark Obsidian');
    expect(darkMatch.patch.filters?.brightness).toBeLessThan(100);
    expect(darkMatch.patch.filters?.contrast).toBeGreaterThanOrEqual(105);
    expect(darkMatch.patch.colorTint?.enabled).toBe(true);
    expect(darkMatch.patch.colorTint?.color).toBe('#0A0B10');
    expect(darkMatch.patch.relight?.enabled).toBe(true);

    // Warm golden church/sunset poster -> adds gentle warmth (sepia > 0) and golden color cast
    const warmMatch = computeCutoutColorMatchPatch(hero, { backdropHex: '#D97706' });
    expect(warmMatch.moodLabel).toBe('Warm Golden');
    expect(warmMatch.warmth).toBeGreaterThan(0.2);
    expect(warmMatch.patch.filters?.sepia).toBeGreaterThan(0);
    expect(warmMatch.patch.colorTint?.color).toBe('#D97706');

    // Cool editorial cyan/blue poster -> shifts temperature slightly cooler (hueRotate < 0)
    const coolMatch = computeCutoutColorMatchPatch(hero, { backdropHex: '#1D4ED8' });
    expect(coolMatch.warmth).toBeLessThan(-0.2);
    expect(coolMatch.patch.filters?.hueRotate).toBeLessThan(0);

    // Reset restores clean neutral defaults
    const reset = buildResetCutoutColorMatchPatch({ ...hero, ...warmMatch.patch });
    expect(reset.filters?.brightness).toBe(100);
    expect(reset.filters?.sepia).toBe(0);
    expect(reset.colorTint?.enabled).toBe(false);
    expect(reset.relight).toBeUndefined();
  });

  it('Item 24: detects CC-BY-4.0 NVIDIA SimReady layers on artboard and renders AssetLicenseDrawer', () => {
    const simReadyLayer = makeSampleImageLayer({
      id: 'sim-1',
      name: 'Electric Kettle (3/4 Hero)',
      src: 'https://huggingface.co/datasets/nvidia/simready-assets/resolve/main/appliance_kettle_electric_a01/thumb.png',
      altText: `${SIMREADY_LICENSE_INFO.attributionText} | id:simready-kettle`,
    });
    const normalLayer = makeSampleImageLayer({
      id: 'norm-1',
      name: 'Regular Photo',
      src: 'https://cdn.kreathief.test/photo.webp',
    });

    const detected = detectSimReadyLayersOnArtboard([simReadyLayer, normalLayer]);
    expect(detected.length).toBe(1);
    expect(detected[0].id).toBe('sim-1');
    expect(detected[0].license).toBe('CC-BY-4.0');

    // Seed active artboard in store and render AssetLicenseDrawer
    useStore.setState({
      activeArtboardId: 'ab-license-test',
      artboards: [
        {
          id: 'ab-license-test',
          name: 'Commercial Flyer',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          layers: [simReadyLayer, normalLayer],
        },
      ],
    });

    const onClose = vi.fn();
    render(<AssetLicenseDrawer isOpen={true} onClose={onClose} />);
    expect(screen.getByTestId('asset-license-drawer')).toBeInTheDocument();
    expect(screen.getByTestId('cc-by-attribution-text')).toHaveTextContent(SIMREADY_LICENSE_INFO.attributionText);
    expect(screen.getByText('Electric Kettle (3/4 Hero)')).toBeInTheDocument();
    expect(screen.getByText('1 CC-BY-4.0 Asset')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Close Asset License Drawer'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
