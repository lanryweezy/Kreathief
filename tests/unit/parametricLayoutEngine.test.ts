import { describe, it, expect } from 'vitest';
import {
  MACRO_GRID_IDS,
  TOTAL_PARAMETRIC_LAYOUT_COUNT,
  selectDiverseLayoutRecipes,
  compileParametricLayout,
} from '../../services/parametricLayoutEngine';

describe('Parametric Layout Grammar Engine (1,382,400+ Layout Space)', () => {
  it('supports more than 1.2 million unique combinatorial layout configurations', () => {
    expect(MACRO_GRID_IDS.length).toBe(48);
    expect(TOTAL_PARAMETRIC_LAYOUT_COUNT).toBeGreaterThanOrEqual(1200000);
    expect(TOTAL_PARAMETRIC_LAYOUT_COUNT).toBe(1382400);
  });

  it('selects 3 structurally diverse layout recipes with distinct macro-grids', () => {
    const recipes = selectDiverseLayoutRecipes(
      'Corporate Season Greetings card for Meridian Bank thanking customers',
      'luxury',
      1080,
      1080,
      3
    );
    expect(recipes).toHaveLength(3);
    const uniqueGrids = new Set(recipes.map((r) => r.macroGrid));
    expect(uniqueGrids.size).toBe(3);
    const uniqueIds = new Set(recipes.map((r) => r.recipeId));
    expect(uniqueIds.size).toBe(3);
  });

  it('compiles all 48 macro-grids across 4 aspect ratios cleanly without degenerate layers', () => {
    const sizes = [
      { width: 1080, height: 1080 },
      { width: 1080, height: 1350 },
      { width: 1080, height: 1920 },
      { width: 1920, height: 1080 },
    ];

    for (const macroGrid of MACRO_GRID_IDS) {
      for (const size of sizes) {
        const result = compileParametricLayout({
          prompt: 'Design a Lagos Afrobeats festival flyer for Detty Dec Fest VIP 50k',
          archetype: 'event',
          width: size.width,
          height: size.height,
          recipe: { macroGrid },
        });

        expect(result.backgroundColor).toMatch(/^#[0-9a-f]{3,6}$/i);
        expect(result.layers.length).toBeGreaterThanOrEqual(5);

        const textLayers = result.layers.filter((l) => l.type === 'text');
        const imageLayers = result.layers.filter((l) => l.type === 'image');
        expect(textLayers.length).toBeGreaterThanOrEqual(2);
        expect(imageLayers.length).toBeGreaterThanOrEqual(1);

        for (const layer of result.layers) {
          expect(layer.width).toBeGreaterThan(0);
          expect(layer.height).toBeGreaterThan(0);
          if (layer.type === 'image') {
            expect((layer as any).src).toBeTruthy();
          }
        }
      }
    }
  });
});
