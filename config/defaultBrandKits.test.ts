import { describe, it, expect } from 'vitest';
import { DEFAULT_BRAND_KITS, buildCompanyBrandAssets, mergeDefaultBrandKits } from './defaultBrandKits';

describe('defaultBrandKits', () => {
  it('provides 4 distinct non-SVG logo URLs for every built-in company', () => {
    expect(DEFAULT_BRAND_KITS.length).toBeGreaterThan(0);
    for (const kit of DEFAULT_BRAND_KITS) {
      expect(new Set(kit.logos).size).toBe(4);
      expect(kit.logos?.every((u) => !u.startsWith('data:image/svg+xml'))).toBe(true);
      expect([kit.primaryLogo, kit.secondaryLogo]).toEqual([kit.logos?.[0], kit.logos?.[1]]);
    }
  });

  it('builds 4 variants for SimpleIcons, domain-only, and domainless inputs', () => {
    const base = { name: 'Co', colors: ['#1D1D1F'] };
    const icon = buildCompanyBrandAssets({ ...base, domain: 'https://Apple.com/x', simpleIconSlug: 'apple' });
    expect(new Set(icon).size).toBe(4);
    expect(icon[2]).toBe('https://cdn.simpleicons.org/apple/1D1D1F');
    expect(icon[3]).toBe('https://cdn.simpleicons.org/apple/FFFFFF');

    const dom = buildCompanyBrandAssets({ ...base, domain: 'konga.com' });
    expect(new Set(dom).size).toBe(4);
    expect(dom[2]).toContain('greyscale=true');
    expect(dom[3]).toBe('https://www.google.com/s2/favicons?domain=konga.com&sz=256');

    expect(buildCompanyBrandAssets({ ...base, primaryLogo: 'https://a.test/1.png' })).toEqual(['https://a.test/1.png']);
    expect(buildCompanyBrandAssets(base)).toEqual([]);
  });

  it('upgrades legacy persisted built-in kits while preserving customizations and user kits', () => {
    const legacy = { ...DEFAULT_BRAND_KITS[0], logos: ['data:image/svg+xml;utf8,<svg/>'], brandVoice: 'Bold' };
    const fonts: [string, string] = ['Inter', 'Inter'];
    const custom = { id: 'custom-1', name: 'Studio', colors: ['#123'], fonts, logos: ['https://a.test/u.png'] };
    const merged = mergeDefaultBrandKits([{ ...legacy, forbiddenWords: ['spam'] }, custom]);
    const upgraded = merged.find((k) => k.id === legacy.id);

    expect(upgraded?.logos).toHaveLength(4);
    expect(upgraded?.logos?.some((u) => u.startsWith('data:image/svg+xml'))).toBe(false);
    expect([upgraded?.brandVoice, upgraded?.forbiddenWords]).toEqual(['Bold', ['spam']]);
    expect(merged.find((k) => k.id === 'custom-1')).toEqual(custom);
    expect(new Set(merged.map((k) => k.id)).size).toBe(DEFAULT_BRAND_KITS.length + 1);
  });
});
