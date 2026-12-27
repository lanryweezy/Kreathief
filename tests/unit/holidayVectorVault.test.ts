import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { packMatchesCategory } from '../../constants/massiveAssetCatalog';
import type { HolidayVectorVaultPayload } from '../../services/holidayVectorVaultLoader';

describe('Holiday 2027 Vector Vault', () => {
  it('ships 800 unique, safe, valid SVG assets across 10 packs and 8 styles', () => {
    const vaultPath = path.resolve(process.cwd(), 'public/data/holiday-2027-vector-library.json');
    expect(fs.existsSync(vaultPath)).toBe(true);

    const payload = JSON.parse(fs.readFileSync(vaultPath, 'utf8')) as HolidayVectorVaultPayload;
    expect(payload.packs).toHaveLength(10);
    expect(payload.styles).toHaveLength(8);
    expect(payload.totalItems).toBe(800);

    const seenIds = new Set<string>();
    let count = 0;

    for (const pack of payload.packs) {
      expect(pack.id.startsWith('holvec-')).toBe(true);
      expect(packMatchesCategory(pack.id, 'seasonal')).toBe(true);
      expect(pack.items).toHaveLength(80);

      for (const item of pack.items) {
        count++;
        expect(seenIds.has(item.id), `Duplicate ID: ${item.id}`).toBe(false);
        seenIds.add(item.id);
        expect(item.svgData.startsWith('<svg ')).toBe(true);
        expect(item.svgData.endsWith('</svg>')).toBe(true);
        expect(item.svgData.toLowerCase()).not.toContain('<script');
        expect(item.keywords.length).toBeGreaterThanOrEqual(5);
      }
    }

    expect(count).toBe(800);
  });
});
