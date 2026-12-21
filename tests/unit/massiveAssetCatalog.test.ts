import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { PREMIUM_GRAPHIC_PACKS } from '../../constants/premiumGraphicPacks';
import { NB3_CHRISTMAS_3D_ASSETS, NB3_2026_TREND_PACKS } from '../../constants/nb3Studio2026Packs';
import { getPackCategory } from '../../constants/massiveAssetCatalog';

describe('Curated Studio Asset Catalog & 3D Industry Packs', () => {
  it('delivers 60+ authentic packs with at least 12 unique assets per pack and zero duplicate IDs', () => {
    const packIds = new Set<string>();
    const assetIds = new Set<string>();
    let totalAssets = 0;

    for (const pack of PREMIUM_GRAPHIC_PACKS) {
      expect(packIds.has(pack.id)).toBe(false);
      packIds.add(pack.id);
      expect(pack.items.length).toBeGreaterThanOrEqual(12);
      expect(getPackCategory(pack.id)).toBeTruthy();

      for (const item of pack.items) {
        expect(assetIds.has(item.id)).toBe(false);
        expect(item.id).not.toContain('-ext-');
        assetIds.add(item.id);
        expect(item.name.trim().length).toBeGreaterThan(0);
        expect(item.keywords.length).toBeGreaterThan(0);
        totalAssets++;
      }
    }

    expect(PREMIUM_GRAPHIC_PACKS.length).toBeGreaterThanOrEqual(62);
    expect(totalAssets).toBeGreaterThanOrEqual(1000);
  });

  it('includes all authentic transparent WebP 3D cutouts on disk across all Studio 3D packs', () => {
    const rootDir = process.cwd();
    const nb3Items = NB3_2026_TREND_PACKS.flatMap((p) => p.items);
    expect(NB3_2026_TREND_PACKS.length).toBeGreaterThanOrEqual(42);
    expect(nb3Items.length).toBeGreaterThanOrEqual(800);
    expect(NB3_CHRISTMAS_3D_ASSETS.length).toBeGreaterThanOrEqual(200);

    for (const item of nb3Items) {
      expect(item.src).toMatch(/^\/images\/.+\.webp$/);
      const fullPath = path.join(rootDir, 'public', item.src!.replace(/^\//, ''));
      expect(fs.existsSync(fullPath)).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(4000);
    }
  });

  it('keeps Studio 3D packs 100% WebP cutouts and curated vector packs valid SVG markup', () => {
    const cryptoPack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === 'nb3-crypto-web3-2026');
    const fintechPack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === 'nb3-fintech-banking-2026');
    const hiphopPack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === 'nb3-hiphop-culture-2027');
    const lagosPack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === 'nb3-lagos-eko-culture-2027');
    const starburstPack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === 'starburst-vault');

    expect(cryptoPack?.items.length).toBeGreaterThanOrEqual(12);
    expect(fintechPack?.items.length).toBeGreaterThanOrEqual(12);
    expect(hiphopPack?.items.length).toBeGreaterThanOrEqual(12);
    expect(lagosPack?.items.length).toBeGreaterThanOrEqual(12);
    expect(starburstPack?.items.length).toBeGreaterThanOrEqual(12);

    expect(cryptoPack!.items.every((i) => i.src?.endsWith('.webp') && i.svgData === '')).toBe(true);
    expect(fintechPack!.items.every((i) => i.src?.endsWith('.webp') && i.svgData === '')).toBe(true);
    expect(hiphopPack!.items.every((i) => i.src?.endsWith('.webp') && i.svgData === '')).toBe(true);
    expect(lagosPack!.items.every((i) => i.src?.endsWith('.webp') && i.svgData === '')).toBe(true);
    expect(starburstPack!.items[0].svgData).toMatch(/^<svg[^>]*>.*<\/svg>$/s);
  });
});
