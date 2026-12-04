import { describe, it, expect } from 'vitest';
import {
  FLUENT_3D_CATALOG,
  searchFluent3D,
  ICONIFY_CURATED_PACKS,
  buildIconifySvgUrl,
  PROMO_BADGE_SHAPES,
  PROMO_BADGE_PALETTES,
  buildEditablePromoBadgeSvg,
} from '../../services/scalableAssetsService';

describe('Scalable Assets Service (Fluent 3D Vault, Iconify Packs & Editable Promo Badges)', () => {
  it('exposes 115+ official Fluent 3D CDN renders and supports category + keyword search', () => {
    expect(FLUENT_3D_CATALOG.length).toBeGreaterThanOrEqual(115);
    for (const item of FLUENT_3D_CATALOG) {
      expect(item.url).toMatch(
        /^https:\/\/cdn\.jsdelivr\.net\/gh\/microsoft\/fluentui-emoji@main\/assets\/.+\/3D\/.+_3d\.png$/
      );
    }

    const rockets = searchFluent3D('rocket');
    expect(rockets.some((i) => i.id === 'f3d-rocket')).toBe(true);

    const food = searchFluent3D('', 'food');
    expect(food.length).toBeGreaterThanOrEqual(15);
    expect(food.every((i) => i.category === 'food')).toBe(true);

    const fashion = searchFluent3D('', 'fashion');
    expect(fashion.length).toBeGreaterThanOrEqual(10);
    expect(fashion.every((i) => i.category === 'fashion')).toBe(true);

    const music = searchFluent3D('', 'music');
    expect(music.length).toBeGreaterThanOrEqual(10);
    expect(music.every((i) => i.category === 'music')).toBe(true);

    const business = searchFluent3D('', 'business');
    expect(business.length).toBeGreaterThanOrEqual(10);
    expect(business.every((i) => i.category === 'business')).toBe(true);
  });

  it('provides curated Iconify open-source packs and valid SVG URLs', () => {
    expect(ICONIFY_CURATED_PACKS).toHaveLength(12);
    const multiColorPrefixes = new Set([
      'fluent-color',
      'flat-color-icons',
      'circle-flags',
      'flag',
      'logos',
      'noto',
      'twemoji',
      'openmoji',
    ]);
    for (const pack of ICONIFY_CURATED_PACKS) {
      expect(pack.sampleIcons.length).toBeGreaterThanOrEqual(8);
      for (const icon of pack.sampleIcons) {
        const url = buildIconifySvgUrl(pack.prefix, icon, '#ffffff');
        expect(url).toContain(`https://api.iconify.design/${pack.prefix}/`);
        if (multiColorPrefixes.has(pack.prefix.toLowerCase())) {
          expect(url.endsWith('.svg')).toBe(true);
        } else {
          expect(url).toContain('.svg?color=%23ffffff');
        }
      }
    }
  });

  it('generates XSS-safe parametric promo badges across all 10 shapes and 10 palettes', () => {
    expect(PROMO_BADGE_SHAPES).toHaveLength(10);
    expect(PROMO_BADGE_PALETTES).toHaveLength(10);
    for (const shape of PROMO_BADGE_SHAPES) {
      for (const palette of PROMO_BADGE_PALETTES) {
        const svg = buildEditablePromoBadgeSvg('50% <OFF>', shape.id, palette);
        expect(svg).toContain('<svg');
        expect(svg).toContain('50% &lt;OFF&gt;');
        expect(svg).toContain(palette.bg);
      }
    }
  });
});
