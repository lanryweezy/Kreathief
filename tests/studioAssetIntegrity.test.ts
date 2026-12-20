import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PREMIUM_GRAPHIC_PACKS } from '../constants/premiumGraphicPacks';
import { NB3_2026_TREND_PACKS } from '../constants/nb3Studio2026Packs';
import { packMatchesCategory, type PackCategory } from '../constants/massiveAssetCatalog';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Studio Asset Pack Integrity (No Procedural Icon/Logo Padding)', () => {
  it('contains only authentic Nano Banana 3 WebP cutouts inside every nb3-* pack', () => {
    const nb3Packs = PREMIUM_GRAPHIC_PACKS.filter((p) => p.id.startsWith('nb3-'));
    expect(nb3Packs.length).toBe(NB3_2026_TREND_PACKS.length);
    expect(nb3Packs.length).toBeGreaterThanOrEqual(26);

    let totalNb3Items = 0;
    for (const pack of nb3Packs) {
      expect(pack.items.length).toBeGreaterThanOrEqual(12);
      for (const item of pack.items) {
        totalNb3Items += 1;
        // Every NB3 asset must be a real raster cutout image, never a padded SVG icon/badge
        expect(item.src, `${pack.id}/${item.id} missing src`).toBeTruthy();
        expect(item.src?.startsWith('/images/'), `${pack.id}/${item.id} src must be under /images/`).toBe(true);
        expect(item.src?.endsWith('.webp'), `${pack.id}/${item.id} src must be a .webp cutout`).toBe(true);
        expect(item.svgData, `${pack.id}/${item.id} must not contain fallback SVG icon markup`).toBe('');

        const diskPath = path.join(PUBLIC_DIR, item.src!.replace(/^\//, ''));
        expect(fs.existsSync(diskPath), `Missing WebP file on disk: ${diskPath}`).toBe(true);
      }
    }

    expect(totalNb3Items).toBeGreaterThanOrEqual(965);
  });

  it('never pads any pack with procedural -ext- icon badges or fake motif tiles', () => {
    const seenIds = new Set<string>();
    for (const pack of PREMIUM_GRAPHIC_PACKS) {
      expect(pack.items.length).toBeGreaterThan(0);
      for (const item of pack.items) {
        expect(item.id).not.toContain('-ext-');
        expect(seenIds.has(item.id), `Duplicate asset id: ${item.id}`).toBe(false);
        seenIds.add(item.id);
      }
    }
  });

  it('maps every category tab to non-empty authentic studio packs', () => {
    const categories: PackCategory[] = [
      'nb3-3d',
      'vector-people',
      'seasonal',
      'commerce-lifestyle',
      'finance-crypto',
      'tech-creator',
      'trends-2027',
    ];
    for (const cat of categories) {
      const matching = PREMIUM_GRAPHIC_PACKS.filter((p) => packMatchesCategory(p.id, cat));
      expect(matching.length, `Category "${cat}" has too few packs`).toBeGreaterThanOrEqual(3);
    }
  });
});
