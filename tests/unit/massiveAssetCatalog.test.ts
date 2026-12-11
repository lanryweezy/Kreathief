import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { PREMIUM_GRAPHIC_PACKS } from '../../constants/premiumGraphicPacks';
import { NB3_CHRISTMAS_3D_ASSETS, NB3_2026_TREND_PACKS } from '../../constants/nb3Studio2026Packs';
import { getPackCategory } from '../../constants/massiveAssetCatalog';

describe('5,000+ Studio Asset Catalog & NB3 Industry Packs', () => {
  it('delivers 5,000+ unique assets with at least 60 assets in every pack and zero duplicate IDs', () => {
    const packIds = new Set<string>();
    const assetIds = new Set<string>();
    let totalAssets = 0;

    for (const pack of PREMIUM_GRAPHIC_PACKS) {
      expect(packIds.has(pack.id)).toBe(false);
      packIds.add(pack.id);
      expect(pack.items.length).toBeGreaterThanOrEqual(60);
      expect(getPackCategory(pack.id)).toBeTruthy();

      for (const item of pack.items) {
        expect(assetIds.has(item.id)).toBe(false);
        assetIds.add(item.id);
        expect(item.name.trim().length).toBeGreaterThan(0);
        expect(item.keywords.length).toBeGreaterThan(0);
        totalAssets++;
      }
    }

    expect(PREMIUM_GRAPHIC_PACKS.length).toBeGreaterThanOrEqual(85);
    expect(totalAssets).toBeGreaterThanOrEqual(5000);
  });

  it('includes all 84 Nano Banana 3 transparent WebP files on disk across Christmas, Crypto, Fintech, and 2026 trend packs', () => {
    const rootDir = process.cwd();
    const nb3Items = NB3_2026_TREND_PACKS.flatMap((p) => p.items);
    expect(nb3Items.length).toBe(84);
    expect(NB3_CHRISTMAS_3D_ASSETS.length).toBe(12);

    for (const item of nb3Items) {
      expect(item.src).toMatch(/^\/images\/studio-2026\/nb3-.*\.webp$/);
      const fullPath = path.join(rootDir, 'public', item.src!.replace(/^\//, ''));
      expect(fs.existsSync(fullPath)).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(4000);
    }
  });

  it('lazily materializes crisp SVG markup for expanded and industry vector assets', () => {
    const cryptoPack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === 'nb3-crypto-web3-2026');
    const fintechPack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === 'nb3-fintech-banking-2026');
    const bankingPack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === 'banking-wealth-pro');

    expect(cryptoPack?.items.length).toBe(60);
    expect(fintechPack?.items.length).toBe(60);
    expect(bankingPack?.items.length).toBe(60);

    // First 12 items of NB3 packs are WebP 3D props; remaining 48 are lazy vector assets
    expect(cryptoPack!.items[0].src).toContain('nb3-crypto-');
    expect(cryptoPack!.items[20].svgData).toMatch(/^<svg[^>]*>.*<\/svg>$/);
    expect(fintechPack!.items[0].src).toContain('nb3-fintech-');
    expect(fintechPack!.items[25].svgData).toMatch(/^<svg[^>]*>.*<\/svg>$/);
    expect(bankingPack!.items[0].svgData).toMatch(/^<svg[^>]*>.*<\/svg>$/);
  });
});
