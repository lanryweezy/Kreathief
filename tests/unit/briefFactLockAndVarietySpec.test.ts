import { describe, it, expect } from 'vitest';
import {
  extractLockedBriefFacts,
  formatFactLockForPrompt,
  auditTextAgainstFactLock,
} from '../../services/aiDirector/briefFactLock';
import {
  generateDivergentConcepts,
  resolveConceptRecipe,
  conceptToDirectionBrief,
  selectMostDifferentConcepts,
  type DivergentConcept,
} from '../../services/aiDirector/divergentConceptEngine';
import {
  selectRotatedExemplars,
  formatRotatedExemplarsForPrompt,
  type ApprovedExemplarInput,
} from '../../services/aiDirector/rotatedExemplarLibrary';

const CHURCH_HARVEST_BRIEF = 'Flyer for a church harvest thanksgiving in Lagos, Sunday 10 AM.';

describe('Changes #1 & #2 Full Spec: Church Harvest Thanksgiving Brief (Steps 1–5)', () => {
  it('Step 1: locks exact brief facts (Sunday, 10 AM, Lagos, event name) and forbids inventing venue or guest preacher', () => {
    const lock = extractLockedBriefFacts(CHURCH_HARVEST_BRIEF);
    expect(lock.day).toBe('Sunday');
    expect(lock.time).toBe('10 AM');
    expect(lock.city).toBe('Lagos');
    expect(lock.eventName?.toLowerCase()).toContain('church harvest thanksgiving');
    expect(lock.venue).toBeNull();
    expect(lock.guestSpeaker).toBeNull();
    expect(lock.organizationName).toBeNull();
    expect(lock.forbiddenInventions.join(' ')).toMatch(/venue/i);
    expect(lock.forbiddenInventions.join(' ')).toMatch(/preacher|pastor|speaker/i);

    const promptBlock = formatFactLockForPrompt(lock);
    expect(promptBlock).toContain('Sunday');
    expect(promptBlock).toContain('10 AM');
    expect(promptBlock).toContain('Lagos');
    expect(promptBlock).toContain('DO NOT INVENT');
  });

  it('Step 5: automated fact audit rejects hallucinated guest preacher / venue or missing brief time', () => {
    const lock = extractLockedBriefFacts(CHURCH_HARVEST_BRIEF);

    const cleanFlyer = auditTextAgainstFactLock(
      [
        { id: 't1', text: 'HARVEST THANKSGIVING' },
        { id: 't2', text: 'Sunday · 10 AM · Lagos' },
      ],
      lock
    );
    expect(cleanFlyer.passed).toBe(true);
    expect(cleanFlyer.missingFacts).toEqual([]);
    expect(cleanFlyer.inventedViolations).toEqual([]);

    const hallucinatedFlyer = auditTextAgainstFactLock(
      [
        { id: 't1', text: 'HARVEST THANKSGIVING' },
        { id: 't2', text: 'Ministering: Pastor Samuel Ade' },
        { id: 't3', text: 'Covenant Hall, Lekki Phase 1, Lagos' },
        { id: 't4', text: 'Sunday' }, // missing 10 AM!
      ],
      lock
    );
    expect(hallucinatedFlyer.passed).toBe(false);
    expect(hallucinatedFlyer.missingFacts).toContain('10 AM');
    expect(hallucinatedFlyer.inventedViolations.some((v) => v.kind === 'invented_guest_speaker')).toBe(true);
    expect(hallucinatedFlyer.inventedViolations.some((v) => v.kind === 'invented_venue')).toBe(true);
  });

  it('Steps 2 & 3: generates 8 church harvest concepts and selects 3 finalists differing strictly in layout, type voice, AND image treatment', async () => {
    const result = await generateDivergentConcepts(CHURCH_HARVEST_BRIEF, { dryRun: true });
    expect(result.allCandidates).toHaveLength(8);
    expect(result.selectedTop3).toHaveLength(3);
    expect(result.enforcedHardTripleDifference).toBe(true);
    expect(result.lockedFacts?.city).toBe('Lagos');

    const families = new Set(result.selectedTop3.map((c) => resolveConceptRecipe(c).layoutFamily));
    const voices = new Set(result.selectedTop3.map((c) => resolveConceptRecipe(c).typeVoice));
    const treatments = new Set(result.selectedTop3.map((c) => resolveConceptRecipe(c).imageTreatment));

    expect(families.size).toBe(3);
    expect(voices.size).toBe(3);
    expect(treatments.size).toBe(3);

    for (const [idx, finalist] of result.selectedTop3.entries()) {
      expect(finalist.ideaOneSentence?.length).toBeGreaterThan(15);
      expect(finalist.mainVisual?.length).toBeGreaterThan(15);
      expect(finalist.whyItSuitsAudience?.length).toBeGreaterThan(15);
      expect(finalist.referenceExemplarIds).toHaveLength(2);
      const briefText = conceptToDirectionBrief(finalist, idx, result.lockedFacts);
      expect(briefText).toContain('Step 3 Recipe:');
      expect(briefText).toContain('DO NOT INVENT');
      expect(briefText).toContain('10 AM');
    }
  });

  it('Step 3 Hard Diversity Rule: refuses to pick a colour-swap variant sharing layoutFamily, typeVoice, or imageTreatment', () => {
    const a: DivergentConcept = {
      id: 'a',
      title: 'Overflowing Basket Green',
      visualMetaphor: 'Woven harvest basket overflowing with yams and grain',
      compositionArchetype: 'diagonal-price-burst',
      layoutFamily: 'collage',
      typeVoice: 'heavy-condensed',
      imageTreatment: 'edge-spilling-cutout',
      palettePolarity: 'saturated',
      paletteHex: ['#2B4C2F', '#FFF8EC', '#E9A825'],
      displayFont: 'Bebas Neue',
      bodyFont: 'DM Sans',
      emotionalRegister: 'abundant warm',
      focalSubjectPrompt: 'basket of yams',
      layoutRule: 'spill edges',
      copyAngle: 'abundance',
      onBriefRelevance: 0.96,
    };
    const colourSwap: DivergentConcept = {
      ...a,
      id: 'a_color_swap',
      title: 'Overflowing Basket Purple',
      palettePolarity: 'dark',
      paletteHex: ['#241236', '#FFFFFF', '#F59E0B'],
      onBriefRelevance: 0.95,
    };
    const b: DivergentConcept = {
      id: 'b',
      title: 'Aso Ebi Editorial',
      visualMetaphor: 'Close-up of gele and woven aso ebi folds with serif type',
      compositionArchetype: 'asymmetric-atelier-column',
      layoutFamily: 'full-bleed-photo',
      typeVoice: 'high-serif',
      imageTreatment: 'macro-fabric-bleed',
      palettePolarity: 'light',
      paletteHex: ['#F7F2EA', '#1D1714', '#B66A2E'],
      displayFont: 'Playfair Display',
      bodyFont: 'Plus Jakarta Sans',
      emotionalRegister: 'festive dignified',
      focalSubjectPrompt: 'gele textile macro',
      layoutRule: 'full bleed photo',
      copyAngle: 'communal celebration',
      onBriefRelevance: 0.9,
    };
    const c: DivergentConcept = {
      id: 'c',
      title: 'One Giant Word THANKS',
      visualMetaphor: 'Giant THANKS letterforms filled with harvest produce photography',
      compositionArchetype: 'type-behind-subject',
      layoutFamily: 'giant-type',
      typeVoice: 'geometric-sans',
      imageTreatment: 'photo-inside-letters',
      palettePolarity: 'dark',
      paletteHex: ['#121417', '#FFFDF8', '#F2B830'],
      displayFont: 'Space Grotesk',
      bodyFont: 'Inter',
      emotionalRegister: 'iconic bold',
      focalSubjectPrompt: 'harvest imagery inside letters',
      layoutRule: 'giant word mask',
      copyAngle: 'one word gratitude',
      onBriefRelevance: 0.88,
    };

    const picked = selectMostDifferentConcepts([a, colourSwap, b, c], 3);
    expect(picked.enforcedHardTripleDifference).toBe(true);
    expect(picked.selected.map((x) => x.id)).not.toContain('a_color_swap');
    expect(new Set(picked.selected.map((x) => x.id))).toEqual(new Set(['a', 'b', 'c']));
  });

  it('Approved Exemplar Library: prioritizes owner-approved permissioned examples with whyItWorks over synthetic references', () => {
    const ownerExamples: ApprovedExemplarInput[] = [
      {
        id: 'approved_church_lagos_01',
        category: 'church',
        title: 'Lagos Harvest Woven Basket Poster',
        whyItWorks: 'Real produce breaking the frame edge gives immediate tactile warmth without clutter.',
        layoutFamily: 'collage',
        typeVoice: 'heavy-condensed',
        imageTreatment: 'edge-spilling-cutout',
        density: 'rich',
        palettePolarity: 'saturated',
        paletteHex: ['#2B4C2F', '#FFF8EC', '#E9A825'],
        displayFont: 'Bebas Neue',
        bodyFont: 'DM Sans',
        sourceCredit: 'Owner permissioned archive #1',
      },
    ];
    const picked = selectRotatedExemplars(CHURCH_HARVEST_BRIEF, 2, [], ownerExamples);
    expect(picked[0].id).toBe('approved_church_lagos_01');
    expect(picked[0].licenseStatus).toBe('owner-approved');
    const formatted = formatRotatedExemplarsForPrompt(picked);
    expect(formatted).toContain('ROTATED APPROVED EXAMPLE 1');
    expect(formatted).toContain('why it works: Real produce breaking the frame edge');
  });
});
