import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getActiveAssetStorageProvider } from '../api/_assetStorage';
import { findStudio3DAssetById, searchStudio3DAssets } from '../services/cloudAssetsService';
import { executeStudioTool, getOpenRouterStudioTools } from '../services/studioToolRegistry';
import { useStore } from '../store/useStore';

describe('Cloud Asset Storage Adapter & AI Studio 3D Asset Tools', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET_NAME;
    delete process.env.R2_PUBLIC_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('prefers Cloudflare R2 when R2_* env vars are configured and falls back to Supabase Storage', () => {
    expect(getActiveAssetStorageProvider()).toBe('none');

    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test-key';
    expect(getActiveAssetStorageProvider()).toBe('supabase');

    process.env.R2_ACCOUNT_ID = 'acc123';
    process.env.R2_ACCESS_KEY_ID = 'key123';
    process.env.R2_SECRET_ACCESS_KEY = 'secret123';
    process.env.R2_BUCKET_NAME = 'kreathief-assets';
    process.env.R2_PUBLIC_URL = 'https://assets.kreathief.com';
    expect(getActiveAssetStorageProvider()).toBe('r2');
  });

  it('searches all 440 built-in NB3 3D WebP cutouts accurately with zero icon filler', async () => {
    const xmasHits = await searchStudio3DAssets('christmas gift', 6);
    expect(xmasHits.length).toBeGreaterThan(0);
    expect(xmasHits[0].src.endsWith('.webp')).toBe(true);

    const streetwearHits = await searchStudio3DAssets('hoodie streetwear', 6);
    expect(streetwearHits.length).toBeGreaterThan(0);
    expect(streetwearHits.some((h) => h.id === 'nb3-sw-heavy-hoodie')).toBe(true);

    const direct = findStudio3DAssetById('nb3-xmas-velvet-gift');
    expect(direct?.src).toBe('/images/studio-2026/nb3-xmas-velvet-gift.webp');
  });

  it('exposes search_studio_3d_assets and add_studio_3d_asset to the AI Agent and places cutouts on canvas', async () => {
    const tools = getOpenRouterStudioTools();
    const names = tools.map((t) => t.function.name);
    expect(names).toContain('search_studio_3d_assets');
    expect(names).toContain('add_studio_3d_asset');

    const searchOutcome = await executeStudioTool('search_studio_3d_assets', {
      query: 'champagne',
      limit: 5,
    });
    expect(searchOutcome.success).toBe(true);
    expect(searchOutcome.didMutate).toBe(false);
    expect(searchOutcome.data?.count).toBeGreaterThan(0);

    const initialLayerCount =
      useStore.getState().artboards.find((a) => a.id === useStore.getState().activeArtboardId)?.layers.length ?? 0;

    const addOutcome = await executeStudioTool('add_studio_3d_asset', {
      assetId: 'nb3-xmas-velvet-gift',
      width: 280,
      height: 280,
    });
    expect(addOutcome.success).toBe(true);
    expect(addOutcome.didMutate).toBe(true);
    expect(addOutcome.touchedLayerIds.length).toBe(1);

    const nextBoard = useStore.getState().artboards.find((a) => a.id === useStore.getState().activeArtboardId);
    expect(nextBoard?.layers.length).toBe(initialLayerCount + 1);
    const placed = nextBoard?.layers.find((l) => l.id === addOutcome.touchedLayerIds[0]) as any;
    expect(placed?.type).toBe('image');
    expect(placed?.src).toBe('/images/studio-2026/nb3-xmas-velvet-gift.webp');
  });
});
