import { describe, it, expect, beforeEach } from 'vitest';
import { measureAndFitTextBlock, measureStringWidthPx } from '../../services/typographyFittingEngine';
import {
  clearSessionOriginalityHistory,
  computeSessionOriginalityScore,
  getSessionExclusionHints,
  recordSessionDesignOutcome,
} from '../../services/aiDirector/sessionOriginalityTracker';
import { generateDivergentConcepts } from '../../services/aiDirector/divergentConceptEngine';

describe('Typography Anti-Mid-Word-Break & Session Originality Tracker', () => {
  beforeEach(() => {
    clearSessionOriginalityHistory();
  });

  it('shrinks uppercase editorial display headlines so long words never split mid-word (ARCHITECTU/RAL, ILLUSTRA/TIVE)', () => {
    const orin = measureAndFitTextBlock({
      text: 'ORIN ARCHITECTURAL IDENTITY',
      fontFamily: 'Cormorant Garamond',
      fontSize: 72,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 2,
      containerWidth: 360,
      maxAvailableWidth: 380,
      role: 'headline',
    });

    const archWordWidth = measureStringWidthPx('ARCHITECTURAL', 'Cormorant Garamond', orin.fontSize, '700', 2);
    expect(orin.fontSize).toBeLessThan(72);
    expect(archWordWidth * 1.15).toBeLessThanOrEqual(orin.width + 2);
    expect(orin.lines.join(' ')).toContain('ARCHITECTURAL');

    const illus = measureAndFitTextBlock({
      text: 'ILLUSTRATIVE DATA',
      fontFamily: 'Playfair Display',
      fontSize: 68,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 1.5,
      containerWidth: 340,
      maxAvailableWidth: 360,
      role: 'headline',
    });
    const illusWordWidth = measureStringWidthPx('ILLUSTRATIVE', 'Playfair Display', illus.fontSize, '700', 1.5);
    expect(illus.fontSize).toBeLessThan(68);
    expect(illusWordWidth * 1.15).toBeLessThanOrEqual(illus.width + 2);
  });

  it('scores novel designs high and penalizes repeated palettes, fonts, archetypes, and metaphors in session', () => {
    const freshScore = computeSessionOriginalityScore({
      backgroundHex: '#0D1224',
      displayFont: 'Cinzel',
      archetype: 'centered-monumental',
      visualMetaphor: 'Golden cathedral light beam over choir',
    });
    expect(freshScore.score).toBe(1);
    expect(freshScore.comparedCount).toBe(0);

    recordSessionDesignOutcome({
      id: 'run_1',
      backgroundHex: '#F4EFE6',
      displayFont: 'Cormorant Garamond',
      archetype: 'asymmetric-atelier-column',
      visualMetaphor: 'Warm limestone atelier fragrance bottle on cream paper',
      exemplarIds: ['perfume_atelier_editorial'],
    });

    const repeatScore = computeSessionOriginalityScore({
      backgroundHex: '#F5F0E7',
      displayFont: 'Cormorant Garamond',
      archetype: 'asymmetric-atelier-column',
      visualMetaphor: 'Warm limestone fragrance bottle on cream editorial paper',
    });
    expect(repeatScore.score).toBeLessThan(0.35);

    const distinctScore = computeSessionOriginalityScore({
      backgroundHex: '#C82616',
      displayFont: 'Bebas Neue',
      archetype: 'diagonal-price-burst',
      visualMetaphor: 'Overhead charred street grill platter with price burst',
    });
    expect(distinctScore.score).toBeGreaterThanOrEqual(0.85);

    const hints = getSessionExclusionHints();
    expect(hints.recentExemplarIds).toContain('perfume_atelier_editorial');
    expect(hints.recentBackgroundHexes).toContain('#F4EFE6');
    expect(hints.recentDisplayFonts).toContain('Cormorant Garamond');
  });

  it('steers divergent concept selection away from recently used background colors and fonts on consecutive runs', async () => {
    const first = await generateDivergentConcepts('Luxury botanical skincare launch', { dryRun: true });
    const usedBgs = first.selectedTop3.map((c) => c.paletteHex[0]);
    const usedFonts = first.selectedTop3.map((c) => c.displayFont);
    const usedArchetypes = first.selectedTop3.map((c) => c.compositionArchetype);

    const second = await generateDivergentConcepts('Luxury botanical skincare launch', {
      dryRun: true,
      avoidBackgroundHexes: usedBgs,
      avoidDisplayFonts: usedFonts,
      avoidArchetypes: usedArchetypes,
    });

    expect(second.selectedTop3.length).toBe(3);
    // At least the lead concept should shift away from the previously anchored first concept
    expect(second.selectedTop3[0].id).not.toBe(first.selectedTop3[0].id);
  });
});
