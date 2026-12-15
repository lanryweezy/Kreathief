import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { PREMIUM_GRAPHIC_PACKS } from '../../constants/premiumGraphicPacks';
import { FRAME_LIBRARY } from '../../constants/frameLibrary';
import {
  STUDIO_3D_PROPS,
  STUDIO_3D_TYPOGRAPHY_PRESETS,
  ATMOSPHERIC_GRADIENTS,
  build3DTypographySvg,
  Typography3DMaterial,
} from '../../constants/studioAssetsLibrary';
import {
  ALL_TEXTURE_DEFINITIONS,
  TEXTURE_STUDIO_CATEGORIES,
  normalizeTextureCategory,
} from '../../services/textureOverlayEngine';
import { TEXT_EFFECT_STUDIO_CATEGORIES, getPresetsByCategory } from '../../services/textEffectPresets';

describe('Kreathief Studio Asset Ecosystem (Premium Packs, Frames & 3D Vault)', () => {
  it('provides 62+ cohesive studio graphic packs (12+ items each) with valid SVGs/WebPs and zero duplicate defs IDs', () => {
    expect(PREMIUM_GRAPHIC_PACKS.length).toBeGreaterThanOrEqual(62);

    const seenPackIds = new Set<string>();
    const seenAssetIds = new Set<string>();
    const seenSvgDefIds = new Set<string>();
    let totalAssets = 0;

    for (const pack of PREMIUM_GRAPHIC_PACKS) {
      expect(seenPackIds.has(pack.id)).toBe(false);
      seenPackIds.add(pack.id);
      expect(pack.items.length, `Pack "${pack.id}" must have at least 12 items`).toBeGreaterThanOrEqual(12);

      for (const item of pack.items) {
        totalAssets += 1;
        expect(seenAssetIds.has(item.id), `Duplicate asset id "${item.id}"`).toBe(false);
        seenAssetIds.add(item.id);
        expect(item.keywords.length).toBeGreaterThan(0);

        if (item.src) {
          const diskPath = path.join(process.cwd(), 'public', item.src.replace(/^\//, ''));
          expect(fs.existsSync(diskPath), `Missing static asset on disk: ${diskPath}`).toBe(true);
        } else {
          expect(item.svgData).toContain('<svg');
          expect(item.svgData).toMatch(/viewBox="0 0 \d+ \d+"/);
          const idMatches = item.svgData.matchAll(/\bid="([^"]+)"/g);
          for (const match of idMatches) {
            const defId = match[1];
            expect(seenSvgDefIds.has(defId), `Duplicate SVG def id "${defId}" in ${item.id}`).toBe(false);
            seenSvgDefIds.add(defId);
          }
        }
      }
    }

    expect(totalAssets).toBeGreaterThanOrEqual(300);
    const starPack = PREMIUM_GRAPHIC_PACKS.find((p) => p.id === 'starburst-vault');
    expect(starPack?.items).toHaveLength(25);
  });

  it('provides Retro, Letters, Numbers (0-9), and Trending photo clipping frames', () => {
    const subcats = new Set(FRAME_LIBRARY.map((f) => f.subcategory));
    expect(subcats.has('retro')).toBe(true);
    expect(subcats.has('letters')).toBe(true);
    expect(subcats.has('numbers')).toBe(true);
    expect(subcats.has('trending')).toBe(true);

    const numbers = FRAME_LIBRARY.filter((f) => f.subcategory === 'numbers');
    expect(numbers).toHaveLength(10);

    for (const frame of FRAME_LIBRARY) {
      expect(frame.pathData.trim().length).toBeGreaterThan(10);
      expect(frame.viewBox).toBe('0 0 100 100');
    }
  });

  it('generates valid 3D typography SVGs across all 24 physical materials and 8 lettering classes', () => {
    const materials: Typography3DMaterial[] = [
      'liquid-chrome',
      'chrome-drip',
      'chrome-razor',
      'inflatable-chrome',
      'balloon-gold',
      'frosted-glass',
      'prism-glass',
      'foil-gold',
      'molten-gold',
      'obsidian-gold',
      'diamond-iced',
      'graffiti-neon',
      'graffiti-wildstyle',
      'neon-tube',
      'liquid-metal',
      'acid-slime',
      'holographic-foil',
      'extruded-block',
      'foil-ruby',
      'gummy-blue',
      'gummy-pink',
      'concrete',
      'faceted-mint',
      'cartoon-clay',
    ];
    for (const mat of materials) {
      const svg = build3DTypographySvg('K', mat);
      expect(svg).toContain('<svg');
      expect(svg).toContain('>K</text>');
    }
    const ampSvg = build3DTypographySvg('&', 'frosted-glass');
    expect(ampSvg).toContain('&amp;</text>');
    const yearSvg = build3DTypographySvg('2027', 'extruded-block');
    expect(yearSvg).toContain('viewBox="0 0 290 120"');
    expect(yearSvg).toContain('>2027</text>');
    const longWordSvg = build3DTypographySvg('SOLD OUT', 'diamond-iced');
    expect(longWordSvg).toContain('viewBox="0 0 450 120"');
    expect(longWordSvg).toContain('>SOLD OUT</text>');

    expect(STUDIO_3D_TYPOGRAPHY_PRESETS.length).toBeGreaterThanOrEqual(106);
    expect(STUDIO_3D_PROPS.length).toBeGreaterThanOrEqual(13);
    expect(ATMOSPHERIC_GRADIENTS.length).toBeGreaterThanOrEqual(6);
  });

  it('populates all 9 studio texture categories with valid SVG data URIs', () => {
    const requiredCategories = TEXTURE_STUDIO_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id);
    expect(requiredCategories).toEqual([
      'paper',
      'backgrounds',
      'gradient',
      'abstract',
      'grain',
      'light-leak',
      'halftone',
      'smudge',
      'liquid',
    ]);

    for (const cat of requiredCategories) {
      const items = ALL_TEXTURE_DEFINITIONS.filter((t) => normalizeTextureCategory(t.category) === cat);
      expect(items.length, `Texture category "${cat}" must have at least 2 textures`).toBeGreaterThanOrEqual(2);
      for (const item of items) {
        const uri = item.generateSvgUri();
        expect(uri.startsWith('data:image/svg+xml')).toBe(true);
      }
    }
  });

  it('populates all 16 studio text effect categories (including Bubble and Bedazzled) with valid presets', () => {
    const requiredCategories = TEXT_EFFECT_STUDIO_CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id);
    expect(requiredCategories).toEqual([
      'featured',
      'cool',
      'chrome',
      'bubble',
      'retro',
      'water',
      '3d',
      'glow',
      'glitch',
      'gold',
      'metal',
      'fading',
      'melting',
      'liquid',
      'broken',
      'bedazzled',
    ]);

    for (const cat of requiredCategories) {
      const presets = getPresetsByCategory(cat);
      expect(presets.length, `Text effect category "${cat}" must have at least 1 preset`).toBeGreaterThanOrEqual(1);
    }

    const bubblePresets = getPresetsByCategory('bubble');
    expect(bubblePresets.length).toBeGreaterThanOrEqual(5);
    expect(bubblePresets.every((p) => p.changes.surfaceEffect?.enabled === true)).toBe(true);
  });
});
