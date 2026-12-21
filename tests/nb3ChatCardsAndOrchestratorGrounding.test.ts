import { describe, it, expect, beforeAll } from 'vitest';
import { groundBlueprintLayersWithNb3Cutouts } from '../services/designAgentOrchestrator';
import { searchLocalNb3CutoutsScored } from '../services/cloudAssetsService';
import { loadNb3Catalog } from '../services/nb3PackCatalogLoader';
import type { DesignBlueprint } from '../services/aiDesignDirector';

function makeBlueprint(
  layerPrompt: string,
  role: 'hero-cutout' | 'background' = 'hero-cutout',
  removeBackground = true
): DesignBlueprint {
  return {
    theme: 'Test Blueprint',
    canvasSize: { width: 1080, height: 1080 },
    backgroundColor: '#09090b',
    layers: [
      {
        id: 'hero-slot-1',
        type: 'generated-image',
        name: 'Hero Cutout',
        role,
        zIndex: 5,
        properties: {
          x: 240,
          y: 240,
          width: 600,
          height: 600,
          prompt: layerPrompt,
          removeBackground,
        },
      },
    ],
  } as unknown as DesignBlueprint;
}

describe('Design Agent Orchestrator — NB3 3D Cutout Grounding', () => {
  beforeAll(async () => {
    await loadNb3Catalog();
  });

  it('grounds high-confidence 3D cutout slots with distinct NB3 WebP assets across 3 directions', () => {
    const usedIds = new Set<string>();
    const bp1 = makeBlueprint('luxury christmas velvet gift box with gold bow');
    const bp2 = makeBlueprint('luxury christmas velvet gift box with gold bow');
    const bp3 = makeBlueprint('luxury christmas velvet gift box with gold bow');

    const map1 = groundBlueprintLayersWithNb3Cutouts(bp1, 'Christmas holiday gift sale flyer', usedIds);
    const map2 = groundBlueprintLayersWithNb3Cutouts(bp2, 'Christmas holiday gift sale flyer', usedIds);
    const map3 = groundBlueprintLayersWithNb3Cutouts(bp3, 'Christmas holiday gift sale flyer', usedIds);

    const src1 = map1.get('hero-slot-1');
    const src2 = map2.get('hero-slot-1');
    const src3 = map3.get('hero-slot-1');

    expect(src1).toBeTruthy();
    expect(src2).toBeTruthy();
    expect(src3).toBeTruthy();
    expect(src1?.endsWith('.webp')).toBe(true);
    expect(src2?.endsWith('.webp')).toBe(true);
    expect(src3?.endsWith('.webp')).toBe(true);
    // All 3 parallel directions must receive distinct cutouts
    expect(new Set([src1, src2, src3]).size).toBe(3);
  });

  it('skips background layers and human portraits so FAL handles scenes and people', () => {
    const bgBp = makeBlueprint('christmas winter snow cabin background scene', 'background', false);
    expect(groundBlueprintLayersWithNb3Cutouts(bgBp, 'Christmas winter poster').size).toBe(0);

    const portraitBp = makeBlueprint('confident smiling fashion model portrait holding handbag', 'hero-cutout', true);
    expect(groundBlueprintLayersWithNb3Cutouts(portraitBp, 'Luxury fashion editorial portrait').size).toBe(0);
  });

  it('scores domain tokens accurately across the 440-cutout local NB3 catalog', () => {
    const hits = searchLocalNb3CutoutsScored('streetwear heavyweight hoodie drop', 6);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].score).toBeGreaterThanOrEqual(42);
    expect(hits[0].matchedTokens).toBeGreaterThanOrEqual(2);
    expect(hits[0].hit.src.endsWith('.webp')).toBe(true);
  });
});
