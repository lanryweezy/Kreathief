import { describe, it, expect } from 'vitest';
import { safeEvaluate } from '../../components/toolbar/ToolbarShared';
import { cleanSvgMarkup } from '../../utils/svgSanitize';
import {
  ENHANCED_MOCKUPS,
  MOCKUP_CATEGORIES,
  getMockupsByCategory,
  searchMockups,
} from '../../services/enhancedMockupsLibrary';
import { AI_SCENE_PRESETS, scaleNormalizedCorners } from '../../services/mockupSceneDirector';

describe('ToolbarShared safeEvaluate (mathjs replacement)', () => {
  it('evaluates basic arithmetic with standard operator precedence', () => {
    expect(safeEvaluate('2 + 3 * 4')).toBe(14);
    expect(safeEvaluate('(2 + 3) * 4')).toBe(20);
    expect(safeEvaluate('100 / 4 - 5')).toBe(20);
  });

  it('handles unary signs and decimals', () => {
    expect(safeEvaluate('-12 + 4.5')).toBe(-7.5);
    expect(safeEvaluate('+(10 * 2.5)')).toBe(25);
  });

  it('strips unit suffixes like px and evaluates arithmetic', () => {
    expect(safeEvaluate('100px + 20px')).toBe(120);
  });

  it('returns NaN for empty, malformed, or non-arithmetic expressions', () => {
    expect(safeEvaluate('')).toBeNaN();
    expect(safeEvaluate('10 / 0')).toBeNaN();
    expect(safeEvaluate('(2 + 3')).toBeNaN();
    expect(safeEvaluate('abc')).toBeNaN();
  });
});

describe('cleanSvgMarkup', () => {
  it('strips data-* attributes and empty <g>/<defs> wrappers', () => {
    const raw =
      '<svg data-layer-id="123"><defs></defs><g data-group="a"><g></g></g><rect width="10" height="10" data-test="x"/></svg>';
    const cleaned = cleanSvgMarkup(raw);
    expect(cleaned).not.toContain('data-layer-id');
    expect(cleaned).not.toContain('data-test');
    expect(cleaned).not.toContain('<defs>');
    expect(cleaned).not.toContain('<g>');
    expect(cleaned).toContain('<rect width="10" height="10"/>');
  });
});

describe('Studio & Streetwear Mockup Catalog (ENHANCED_MOCKUPS)', () => {
  it('contains 60+ verified unique templates with zero duplicate IDs or duplicate image URLs', () => {
    expect(ENHANCED_MOCKUPS.length).toBeGreaterThanOrEqual(65);

    const ids = new Set<string>();
    const urls = new Set<string>();

    for (const m of ENHANCED_MOCKUPS) {
      expect(ids.has(m.id)).toBe(false);
      ids.add(m.id);

      expect(urls.has(m.bg)).toBe(false);
      urls.add(m.bg);

      expect(m.bg.startsWith('/mockups/') || m.bg.includes('w=1200&q=88')).toBe(true);
      expect(m.substrateType).toBeDefined();
      expect(m.surfaceTone).toMatch(/^(light|dark)$/);
      expect(m.studioBadge).toBeTruthy();
      expect(m.defaultPlacement.top).toBeGreaterThanOrEqual(10);
      expect(m.defaultPlacement.left).toBeGreaterThanOrEqual(10);
      expect(m.defaultPlacement.width).toBeGreaterThanOrEqual(14);
    }
  });

  it('populates every declared MOCKUP_CATEGORIES category and supports fuzzy studioBadge search', () => {
    for (const cat of MOCKUP_CATEGORIES) {
      expect(getMockupsByCategory(cat).length).toBeGreaterThan(0);
    }
    expect(searchMockups('300GSM').length).toBeGreaterThan(0);
    expect(searchMockups('Loopback').length).toBeGreaterThan(0);
  });

  it('exposes studio AI Scene Director presets and scales normalized perspective corners accurately', () => {
    expect(AI_SCENE_PRESETS.length).toBeGreaterThanOrEqual(4);
    expect(AI_SCENE_PRESETS.map((p) => p.label)).toContain('Lagos Golden Hour');

    const scaled = scaleNormalizedCorners(
      {
        topLeft: { x: 0.25, y: 0.2 },
        topRight: { x: 0.75, y: 0.2 },
        bottomLeft: { x: 0.2, y: 0.8 },
        bottomRight: { x: 0.8, y: 0.8 },
      },
      800,
      600
    );
    expect(scaled.topLeft).toEqual({ x: 200, y: 120 });
    expect(scaled.bottomRight).toEqual({ x: 640, y: 480 });
  });
});
