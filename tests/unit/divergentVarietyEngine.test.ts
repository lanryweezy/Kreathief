import { describe, it, expect } from 'vitest';
import {
  ROTATED_BLUEPRINT_EXEMPLARS,
  selectRotatedExemplars,
  formatRotatedExemplarsForPrompt,
} from '../../services/aiDirector/rotatedExemplarLibrary';
import {
  buildFallbackEightConcepts,
  computeConceptSimilarity,
  selectMostDifferentConcepts,
  generateDivergentConcepts,
  conceptToDirectionBrief,
  type DivergentConcept,
} from '../../services/aiDirector/divergentConceptEngine';
import { isDivergentVarietyEnabled } from '../../services/aiDesignDirector';

describe('Variety Changes #1 & #2 (Divergent 8->3 Concepts + Rotated Exemplar Library)', () => {
  it('Feature switch defaults to false so the current baseline generator remains completely untouched', () => {
    expect(isDivergentVarietyEnabled()).toBe(false);
    expect(isDivergentVarietyEnabled(false)).toBe(false);
    expect(isDivergentVarietyEnabled(true)).toBe(true);
  });

  it('Change #2: Rotated library has 10 diverse exemplars and ZERO static #F4EFE6 + Cormorant Garamond monotony', () => {
    expect(ROTATED_BLUEPRINT_EXEMPLARS.length).toBe(10);
    const creamCormorant = ROTATED_BLUEPRINT_EXEMPLARS.filter(
      (ex) => ex.paletteHex[0].toUpperCase() === '#F4EFE6' && /cormorant/i.test(ex.displayFont)
    );
    expect(creamCormorant).toEqual([]);

    const fiveBriefs = [
      'Night of Dominion — Sunday Harvest & Worship Encounter at Covenant Hall, Abuja',
      'Suya Fire Lagos — Smoky Charcoal Beef Suya Platter combo ₦8,500',
      'KoraZero — Send USD, GBP & EUR with 0% FX markup and virtual dollar cards',
      'NOIR DISTRICT Drop 05 — 450GSM Heavyweight Acid-Wash Boxy Hoodie',
      'The Union of Amara & Chinedu — Wedding Celebration, Enugu Botanical Gardens, Sage & Champagne',
    ];

    const primaryIds = new Set<string>();
    const primaryBgs = new Set<string>();
    for (const brief of fiveBriefs) {
      const picked = selectRotatedExemplars(brief, 2);
      expect(picked).toHaveLength(2);
      // The 2 retrieved examples for every single brief must differ structurally
      expect(picked[0].id).not.toBe(picked[1].id);
      expect(picked[0].layoutMechanic).not.toBe(picked[1].layoutMechanic);
      expect(
        picked[0].palettePolarity !== picked[1].palettePolarity || picked[0].displayFont !== picked[1].displayFont
      ).toBe(true);
      primaryIds.add(picked[0].id);
      primaryBgs.add(picked[0].paletteHex[0]);
    }

    // All 5 varied briefs must map to 5 distinct primary exemplars & 5 distinct ground colors
    expect(primaryIds.size).toBe(5);
    expect(primaryBgs.size).toBe(5);

    const promptBlock = formatRotatedExemplarsForPrompt(selectRotatedExemplars(fiveBriefs[1], 2));
    expect(promptBlock).toContain('ROTATED REFERENCE EXAMPLE 1');
    expect(promptBlock).toContain('ROTATED REFERENCE EXAMPLE 2');
  });

  it('Change #1: 8-to-3 diversity selector rejects near-duplicate concepts and maximizes pairwise distance', () => {
    const baseConcept: DivergentConcept = {
      id: 'c_base',
      title: 'Swiss Editorial Grid',
      visualMetaphor: 'Minimalist cream paper gallery with hairline rule and studio bottle',
      compositionArchetype: 'asymmetric-atelier-column',
      palettePolarity: 'light',
      paletteHex: ['#F4EFE6', '#1A1512', '#B84A27'],
      displayFont: 'Playfair Display',
      bodyFont: 'DM Sans',
      emotionalRegister: 'calm minimalist quiet editorial',
      focalSubjectPrompt: 'minimalist perfume bottle on stone',
      layoutRule: 'Asymmetric left column',
      copyAngle: 'Understated editorial',
      onBriefRelevance: 0.95,
    };

    // Near-duplicate that only changes hue/decoration
    const nearDup: DivergentConcept = {
      ...baseConcept,
      id: 'c_near_dup',
      title: 'Swiss Editorial Grid (Blue Tint)',
      paletteHex: ['#EEF1F5', '#1A1512', '#2563EB'],
      onBriefRelevance: 0.94,
    };

    const distinctDark: DivergentConcept = {
      id: 'c_brutalist',
      title: 'Brutalist Kinetic Drop',
      visualMetaphor: 'Cropped industrial stencil typography over raw concrete fabric flat-lay',
      compositionArchetype: 'edge-cropped-brutalist',
      palettePolarity: 'dark',
      paletteHex: ['#111214', '#F4F4F5', '#D6FF3E'],
      displayFont: 'Syne',
      bodyFont: 'JetBrains Mono',
      emotionalRegister: 'raw rebellious kinetic industrial',
      focalSubjectPrompt: 'heavyweight acid wash garment flatlay',
      layoutRule: 'Full-width cropped masthead',
      copyAngle: 'Utilitarian spec strip',
      onBriefRelevance: 0.89,
    };

    const distinctSaturated: DivergentConcept = {
      id: 'c_saturated',
      title: 'Tactile Vermilion Burst',
      visualMetaphor: 'High-appetite overhead crimson feast with bold gold price seal',
      compositionArchetype: 'diagonal-price-burst',
      palettePolarity: 'saturated',
      paletteHex: ['#C82616', '#FFF7E8', '#FFC83D'],
      displayFont: 'Bebas Neue',
      bodyFont: 'DM Sans',
      emotionalRegister: 'joyful bold sensory vibrant',
      focalSubjectPrompt: 'overhead spiced grill platter',
      layoutRule: 'Diagonal burst with price badge',
      copyAngle: 'Immediate sensory offer',
      onBriefRelevance: 0.88,
    };

    expect(computeConceptSimilarity(baseConcept, nearDup)).toBeGreaterThan(0.8);
    expect(computeConceptSimilarity(baseConcept, distinctDark)).toBeLessThan(0.2);

    const { selected, rejectedNearDuplicates, averagePairwiseDistance } = selectMostDifferentConcepts(
      [baseConcept, nearDup, distinctDark, distinctSaturated],
      3
    );

    expect(selected.map((s) => s.id)).toContain('c_base');
    expect(selected.map((s) => s.id)).toContain('c_brutalist');
    expect(selected.map((s) => s.id)).toContain('c_saturated');
    expect(selected.map((s) => s.id)).not.toContain('c_near_dup');
    expect(rejectedNearDuplicates).toBeGreaterThanOrEqual(1);
    expect(averagePairwiseDistance).toBeGreaterThan(0.85);
  });

  it('Change #1 end-to-end dry-run produces 8 candidates -> 3 structurally distinct briefs with high diversity', async () => {
    const res = await generateDivergentConcepts('Suya Fire Lagos — Smoky Charcoal Beef Suya Platter ₦8,500', {
      dryRun: true,
      selectCount: 3,
    });
    expect(res.allCandidates).toHaveLength(8);
    expect(res.selectedTop3).toHaveLength(3);
    expect(res.averagePairwiseDistance).toBeGreaterThan(0.75);
    const polarities = new Set(res.selectedTop3.map((c) => c.palettePolarity));
    expect(polarities.size).toBe(3); // light + dark + saturated represented!

    const briefStr = conceptToDirectionBrief(res.selectedTop3[0], 0);
    expect(briefStr).toContain('Visual Metaphor');
    expect(briefStr).toContain('Composition Archetype');
  });
});
