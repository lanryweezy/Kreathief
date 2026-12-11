import { describe, it, expect } from 'vitest';
import { TEMPLATE_COLOR_THEMES, COLOR_THEME_VIBES } from '../../data/templateColorThemes';

describe('Template Color Themes Catalog', () => {
  it('provides at least 32 curated themes with valid 6-digit hex codes and unique IDs', () => {
    expect(TEMPLATE_COLOR_THEMES.length).toBeGreaterThanOrEqual(32);

    const ids = new Set<string>();
    const names = new Set<string>();
    const validVibes = new Set(COLOR_THEME_VIBES.map((v) => v.id));

    for (const theme of TEMPLATE_COLOR_THEMES) {
      expect(ids.has(theme.id), `Duplicate id: ${theme.id}`).toBe(false);
      expect(names.has(theme.name), `Duplicate name: ${theme.name}`).toBe(false);
      ids.add(theme.id);
      names.add(theme.name);

      expect(validVibes.has(theme.vibe)).toBe(true);
      expect(theme.colors).toHaveLength(4);
      for (const color of theme.colors) {
        expect(color, `${theme.name} invalid hex ${color}`).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });
});
