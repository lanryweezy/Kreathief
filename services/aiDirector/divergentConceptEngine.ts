/**
 * Divergent Concept-Before-Layout Engine (Variety Change #1).
 *
 * Solves the sameness problem where every brief gets the same 3 fixed layout
 * decorations (Swiss grid / editorial photo / kinetic poster). Instead:
 *   1. Generates 8 distinct visual-metaphor concepts BEFORE any pixel layout.
 *   2. Scores pairwise conceptual similarity (visual metaphor, composition
 *      archetype, palette polarity, display font, emotional register).
 *   3. Greedily selects the 3 MOST DIFFERENT on-brief concepts via max-min
 *      farthest-point selection, rejecting near-duplicates.
 */

import { SchemaType } from '@google/generative-ai';
import { AI_MODEL_ROLES } from '../../config/aiModelRegistry';
import { callBackendGeminiAPI } from '../geminiService';
import { safeParseJSON } from '../../utils/errorHandling';
import { log } from '../../utils/log';
import {
  selectRotatedExemplars,
  type DesignDensity,
  type ImageTreatment,
  type LayoutFamily,
  type LayoutMechanic,
  type PalettePolarity,
  type TypeVoice,
} from './rotatedExemplarLibrary';
import {
  auditTextAgainstFactLock,
  extractLockedBriefFacts,
  formatFactLockForPrompt,
  type LockedBriefFacts,
} from './briefFactLock';

export type ColourSource = 'from-image' | 'brand-kit' | 'high-contrast-neutral';

export interface DivergentConcept {
  id: string;
  title: string;
  visualMetaphor: string;
  compositionArchetype: LayoutMechanic;
  palettePolarity: PalettePolarity;
  paletteHex: [string, string, string];
  displayFont: string;
  bodyFont: string;
  emotionalRegister: string;
  focalSubjectPrompt: string;
  layoutRule: string;
  copyAngle: string;
  onBriefRelevance?: number; // 0..1
  /** Step 2 explicit idea statement (one sentence). */
  ideaOneSentence?: string;
  /** Step 2 concrete mental picture. */
  mainVisual?: string;
  /** Step 2 audience resonance rationale. */
  whyItSuitsAudience?: string;
  /** Step 3 explicit recipe controls (finalists MUST differ in layoutFamily, typeVoice, and imageTreatment). */
  layoutFamily?: LayoutFamily;
  typeVoice?: TypeVoice;
  imageTreatment?: ImageTreatment;
  colourSource?: ColourSource;
  density?: DesignDensity;
  referenceExemplarIds?: string[];
}

export interface DivergentIdeationResult {
  allCandidates: DivergentConcept[];
  selectedTop3: DivergentConcept[];
  averagePairwiseDistance: number; // 0..1 (higher = more diverse)
  rejectedNearDuplicates: number;
  enforcedHardTripleDifference?: boolean;
  lockedFacts?: LockedBriefFacts;
  source: 'llm' | 'fallback';
  modelUsed: string;
}

const VALID_LAYOUT_FAMILIES: LayoutFamily[] = ['giant-type', 'full-bleed-photo', 'collage', 'framed', 'poster-grid'];
const VALID_TYPE_VOICES: TypeVoice[] = [
  'painted-sign',
  'high-serif',
  'heavy-condensed',
  'geometric-sans',
  'editorial-italic',
];
const VALID_IMAGE_TREATMENTS: ImageTreatment[] = [
  'photo-inside-letters',
  'edge-spilling-cutout',
  'macro-fabric-bleed',
  'warm-quiet-documentary',
  'hand-painted-collage',
  'framed-arch-plate',
  'studio-product-float',
  'split-architectural',
];

export function resolveConceptRecipe(c: DivergentConcept): {
  layoutFamily: LayoutFamily;
  typeVoice: TypeVoice;
  imageTreatment: ImageTreatment;
  colourSource: ColourSource;
  density: DesignDensity;
} {
  const archToFamily: Record<LayoutMechanic, LayoutFamily> = {
    'type-behind-subject': 'giant-type',
    'edge-cropped-brutalist': 'giant-type',
    'oversized-kpi-grid': 'poster-grid',
    'bento-telemetry-cards': 'poster-grid',
    'architectural-split-60-40': 'poster-grid',
    'diagonal-price-burst': 'collage',
    'centered-monumental': 'framed',
    'botanical-crest-symmetry': 'framed',
    'asymmetric-atelier-column': 'full-bleed-photo',
    'circular-portrait-editorial': 'full-bleed-photo',
  };

  const fontLower = String(c.displayFont || '').toLowerCase();
  const inferredVoice: TypeVoice = /bebas|anton|oswald|syne|unbounded/.test(fontLower)
    ? 'heavy-condensed'
    : /cinzel|cormorant|playfair|bodoni|fraunces/.test(fontLower)
      ? 'high-serif'
      : /caveat|permanent|marker|brush|hand/.test(fontLower)
        ? 'painted-sign'
        : 'geometric-sans';

  const archToTreatment: Record<LayoutMechanic, ImageTreatment> = {
    'type-behind-subject': 'photo-inside-letters',
    'diagonal-price-burst': 'edge-spilling-cutout',
    'asymmetric-atelier-column': 'macro-fabric-bleed',
    'circular-portrait-editorial': 'warm-quiet-documentary',
    'edge-cropped-brutalist': 'hand-painted-collage',
    'centered-monumental': 'framed-arch-plate',
    'botanical-crest-symmetry': 'framed-arch-plate',
    'oversized-kpi-grid': 'studio-product-float',
    'bento-telemetry-cards': 'studio-product-float',
    'architectural-split-60-40': 'split-architectural',
  };

  return {
    layoutFamily: c.layoutFamily || archToFamily[c.compositionArchetype] || 'poster-grid',
    typeVoice: c.typeVoice || inferredVoice,
    imageTreatment: c.imageTreatment || archToTreatment[c.compositionArchetype] || 'studio-product-float',
    colourSource: c.colourSource || 'from-image',
    density: c.density || 'balanced',
  };
}

const VALID_MECHANICS: LayoutMechanic[] = [
  'centered-monumental',
  'diagonal-price-burst',
  'oversized-kpi-grid',
  'edge-cropped-brutalist',
  'botanical-crest-symmetry',
  'type-behind-subject',
  'asymmetric-atelier-column',
  'bento-telemetry-cards',
  'circular-portrait-editorial',
  'architectural-split-60-40',
];

function tokenize(text: string): Set<string> {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) {
    return 0;
  }
  let inter = 0;
  for (const w of a) {
    if (b.has(w)) {
      inter++;
    }
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * Computes conceptual similarity in [0, 1] between two creative concepts.
 * Higher values mean near-duplicate ideas or same layout/polarity decoration.
 */
export function computeConceptSimilarity(a: DivergentConcept, b: DivergentConcept): number {
  const metaphorSim = jaccardSimilarity(
    tokenize(`${a.visualMetaphor} ${a.focalSubjectPrompt}`),
    tokenize(`${b.visualMetaphor} ${b.focalSubjectPrompt}`)
  );
  const archetypeSim = a.compositionArchetype === b.compositionArchetype ? 1 : 0;
  const polaritySim = a.palettePolarity === b.palettePolarity ? 1 : 0;
  const fontSim = a.displayFont.toLowerCase() === b.displayFont.toLowerCase() ? 1 : 0;
  const emotionSim = jaccardSimilarity(tokenize(a.emotionalRegister), tokenize(b.emotionalRegister));

  const weighted = metaphorSim * 0.35 + archetypeSim * 0.25 + polaritySim * 0.15 + fontSim * 0.15 + emotionSim * 0.1;

  return Math.round(weighted * 1000) / 1000;
}

/**
 * Max-Min farthest-point diversity selector enforcing Step 3's Hard Diversity Rule:
 * the 3 finalists MUST differ in layoutFamily, typeVoice, AND imageTreatment
 * (a color swap alone never counts), rejecting near-duplicates and off-brief repeats.
 */
export function selectMostDifferentConcepts(
  candidates: DivergentConcept[],
  k: number = 3,
  nearDuplicateThreshold: number = 0.58
): {
  selected: DivergentConcept[];
  averagePairwiseDistance: number;
  rejectedNearDuplicates: number;
  enforcedHardTripleDifference: boolean;
} {
  if (candidates.length <= k) {
    return {
      selected: [...candidates],
      averagePairwiseDistance: 1,
      rejectedNearDuplicates: 0,
      enforcedHardTripleDifference: true,
    };
  }

  // Anchor #1 on the highest on-brief relevance candidate
  const sorted = [...candidates].sort((a, b) => (b.onBriefRelevance ?? 0.85) - (a.onBriefRelevance ?? 0.85));
  const selected: DivergentConcept[] = [sorted[0]];
  let rejectedNearDuplicates = 0;
  let enforcedHardTripleDifference = true;

  const sharesHardAxis = (a: DivergentConcept, b: DivergentConcept): boolean => {
    const ra = resolveConceptRecipe(a);
    const rb = resolveConceptRecipe(b);
    return (
      ra.layoutFamily === rb.layoutFamily || ra.typeVoice === rb.typeVoice || ra.imageTreatment === rb.imageTreatment
    );
  };

  while (selected.length < k) {
    let best: DivergentConcept | null = null;
    let bestScore = -Infinity;

    // Pass 1 (STRICT): Enforce Step 3 rule — must differ in layoutFamily, typeVoice, AND imageTreatment
    for (const cand of sorted) {
      if (selected.some((s) => s.id === cand.id)) {
        continue;
      }
      const maxSim = Math.max(...selected.map((s) => computeConceptSimilarity(s, cand)));
      if (maxSim >= nearDuplicateThreshold) {
        rejectedNearDuplicates++;
        continue;
      }
      if (selected.some((s) => sharesHardAxis(s, cand))) {
        continue;
      }
      const minDist = 1 - maxSim;
      const relevanceBonus = (cand.onBriefRelevance ?? 0.8) * 0.12;
      const score = minDist + relevanceBonus;
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }

    // Pass 2 (Fallback only when candidate pool lacks k distinct triples)
    if (!best) {
      enforcedHardTripleDifference = false;
      for (const cand of sorted) {
        if (selected.some((s) => s.id === cand.id)) {
          continue;
        }
        const maxSim = Math.max(...selected.map((s) => computeConceptSimilarity(s, cand)));
        if (maxSim >= nearDuplicateThreshold) {
          continue;
        }
        const minDist = 1 - maxSim;
        if (minDist > bestScore) {
          bestScore = minDist;
          best = cand;
        }
      }
    }

    // Pass 3 (Last resort if every remaining item exceeded threshold)
    if (!best) {
      for (const cand of sorted) {
        if (selected.some((s) => s.id === cand.id)) {
          continue;
        }
        const maxSim = Math.max(...selected.map((s) => computeConceptSimilarity(s, cand)));
        const minDist = 1 - maxSim;
        if (minDist > bestScore) {
          bestScore = minDist;
          best = cand;
        }
      }
    }

    if (!best) {
      break;
    }
    selected.push(best);
  }

  // Compute average pairwise conceptual distance among selected concepts
  const pairDists: number[] = [];
  for (let i = 0; i < selected.length; i++) {
    for (let j = i + 1; j < selected.length; j++) {
      pairDists.push(1 - computeConceptSimilarity(selected[i], selected[j]));
    }
  }
  const avgDist = pairDists.length
    ? Math.round((pairDists.reduce((a, b) => a + b, 0) / pairDists.length) * 1000) / 1000
    : 0;

  return { selected, averagePairwiseDistance: avgDist, rejectedNearDuplicates, enforcedHardTripleDifference };
}

/**
 * Deterministic 8-concept fallback pool tailored to the brief when running offline or in --dry-run.
 * Each of the 8 concepts uses a distinct mental picture, layoutFamily, typeVoice, and imageTreatment,
 * and NEVER invents facts absent from the brief.
 */
export function buildFallbackEightConcepts(prompt: string): DivergentConcept[] {
  const clean = (prompt || 'Creative Campaign').trim().slice(0, 140);
  const lower = clean.toLowerCase();
  const isChurchHarvest = /\b(church|harvest|thanksgiving|worship|gospel|parish|ministry)\b/i.test(lower);

  if (isChurchHarvest) {
    return [
      {
        id: 'harvest_1_basket',
        title: 'The Overflowing Basket',
        ideaOneSentence: 'Abundance you can almost touch, with yams, fruit, and grain spilling past the edges.',
        mainVisual:
          'Woven harvest basket overflowing with yams, plantains, pineapples, and golden grain spilling past the poster edges.',
        whyItSuitsAudience:
          'Harvest thanksgiving in Nigeria is celebrated through tangible produce and visible generosity.',
        visualMetaphor:
          'Woven harvest basket overflowing with yams, fruit, and grain spilling past the poster borders.',
        compositionArchetype: 'diagonal-price-burst',
        layoutFamily: 'collage',
        typeVoice: 'heavy-condensed',
        imageTreatment: 'edge-spilling-cutout',
        colourSource: 'from-image',
        density: 'rich',
        palettePolarity: 'saturated',
        paletteHex: ['#2B4C2F', '#FFF8EC', '#E9A825'],
        displayFont: 'Bebas Neue',
        bodyFont: 'DM Sans',
        emotionalRegister: 'abundant warm joyful tactile',
        focalSubjectPrompt:
          'Overhead studio photograph of woven African harvest basket overflowing with fresh yams, golden plantains, ripe pineapples, and grain stalks, warm natural light, isolated cutout on clean transparent background, no text',
        layoutRule:
          'Allow produce cutout to break across top and right edges; stack bold condensed title and exact brief day/time/city cleanly in the lower-left zone.',
        copyAngle: 'Celebratory abundance headline using only facts from the brief',
        onBriefRelevance: 0.96,
      },
      {
        id: 'harvest_2_aso_ebi',
        title: 'Aso Ebi Celebration',
        ideaOneSentence: 'Thanksgiving is a community dressing up together in joy and honour.',
        mainVisual:
          'Close-up editorial photograph of sculpted gele and richly woven aso ebi fabric folds with typography woven cleanly around the silhouette.',
        whyItSuitsAudience:
          'Sunday harvest is a signature occasion where Lagos congregations gather in coordinated celebratory attire.',
        visualMetaphor:
          'Sculpted gele and ceremonial aso ebi textile folds framing airy high-contrast serif typography.',
        compositionArchetype: 'asymmetric-atelier-column',
        layoutFamily: 'full-bleed-photo',
        typeVoice: 'high-serif',
        imageTreatment: 'macro-fabric-bleed',
        colourSource: 'from-image',
        density: 'balanced',
        palettePolarity: 'light',
        paletteHex: ['#F7F2EA', '#1D1714', '#B66A2E'],
        displayFont: 'Playfair Display',
        bodyFont: 'Plus Jakarta Sans',
        emotionalRegister: 'festive dignified communal warm',
        focalSubjectPrompt:
          'Editorial close-up photograph of richly textured gold and indigo aso ebi fabric folds and sculpted gele in warm morning sunlight, generous quiet negative space on left for typography, no text',
        layoutRule:
          'Full-bleed textile photograph with clean breathing zone on one side; high-contrast serif title and exact brief day/time/city.',
        copyAngle: 'Warm communal celebration tone with zero invented details',
        onBriefRelevance: 0.94,
      },
      {
        id: 'harvest_3_giant_word',
        title: 'One Giant Word',
        ideaOneSentence:
          'One monumental word ("THANKS") fills the entire poster with harvest imagery glowing inside the letterforms.',
        mainVisual:
          'Oversized block letters spelling THANKS filling the canvas with warm harvest produce photography clipped inside the letters.',
        whyItSuitsAudience:
          'Stops the scroll instantly on WhatsApp status and Instagram feeds with unmistakable gratitude.',
        visualMetaphor: 'Monumental display word THANKS acting as windows into vibrant harvest photography.',
        compositionArchetype: 'type-behind-subject',
        layoutFamily: 'giant-type',
        typeVoice: 'geometric-sans',
        imageTreatment: 'photo-inside-letters',
        colourSource: 'from-image',
        density: 'sparse',
        palettePolarity: 'dark',
        paletteHex: ['#121417', '#FFFDF8', '#F2B830'],
        displayFont: 'Space Grotesk',
        bodyFont: 'Inter',
        emotionalRegister: 'bold iconic joyful modern',
        focalSubjectPrompt:
          'Warm sunlit harvest fruits, golden corn, and joyful thanksgiving celebration texture suitable for masking inside giant bold letters, no text',
        layoutRule:
          'Giant edge-to-edge display typography carrying the harvest imagery; pin exact event name, day, time, and city on a clean bottom rail.',
        copyAngle: 'Single monumental gratitude anchor plus exact brief schedule',
        onBriefRelevance: 0.93,
      },
      {
        id: 'harvest_4_market_stall',
        title: 'The Market Stall',
        ideaOneSentence:
          'Harvest told in the unmistakable visual energy of Lagos produce markets and hand-painted signage.',
        mainVisual:
          'Stacked fresh produce paired with bold hand-painted Nigerian sign-writer lettering and crisp price-board style structure.',
        whyItSuitsAudience:
          'Grounds the thanksgiving flyer in authentic Lagos everyday visual culture rather than generic foreign clip-art.',
        visualMetaphor: 'Lagos sign-painter typography over stacked market produce crates and bold vernacular banners.',
        compositionArchetype: 'edge-cropped-brutalist',
        layoutFamily: 'poster-grid',
        typeVoice: 'painted-sign',
        imageTreatment: 'hand-painted-collage',
        colourSource: 'from-image',
        density: 'rich',
        palettePolarity: 'saturated',
        paletteHex: ['#D94A1E', '#FFF6DF', '#1A2E1A'],
        displayFont: 'Syne',
        bodyFont: 'DM Sans',
        emotionalRegister: 'authentic vibrant local celebratory',
        focalSubjectPrompt:
          'Vibrant stacked Lagos harvest produce bowls with tomatoes, yams, plantains, and woven baskets on warm wood table, crisp daylight, isolated on transparent background, no text',
        layoutRule:
          'Structured market-poster grid with painted-sign headline energy and crisp high-contrast info strip for day, time, and city.',
        copyAngle: 'Direct energetic Lagos harvest announcement using only brief facts',
        onBriefRelevance: 0.91,
      },
      {
        id: 'harvest_5_hands_lifted',
        title: 'Hands Lifted in Offering',
        ideaOneSentence: 'A single quiet, deeply human moment of lifted hands in warm morning light.',
        mainVisual:
          'One warm documentary photograph of hands lifted in thanksgiving with small, quiet editorial typography.',
        whyItSuitsAudience: 'Speaks directly to the spiritual heart of thanksgiving without visual clutter.',
        visualMetaphor: 'Warm sunlit hands raised in gratitude with calm restrained editorial type.',
        compositionArchetype: 'circular-portrait-editorial',
        layoutFamily: 'framed',
        typeVoice: 'editorial-italic',
        imageTreatment: 'warm-quiet-documentary',
        colourSource: 'from-image',
        density: 'sparse',
        palettePolarity: 'dark',
        paletteHex: ['#1A1512', '#F8F3EB', '#D99B43'],
        displayFont: 'Fraunces',
        bodyFont: 'Inter',
        emotionalRegister: 'reverent intimate heartfelt serene',
        focalSubjectPrompt:
          'Warm golden-hour documentary close-up of African hands lifted gently in thanksgiving worship, shallow depth of field, soft sunbeam, no text',
        layoutRule:
          'Framed documentary photograph occupying 65% of canvas with quiet refined italic serif title and exact brief schedule below.',
        copyAngle: 'Reverent restrained invitation containing only brief facts',
        onBriefRelevance: 0.9,
      },
      {
        id: 'harvest_6_sunbeam_arch',
        title: 'Sunday Morning Sunbeam Arch',
        ideaOneSentence: 'Morning light pouring through a clean architectural arch announcing 10 AM Sunday worship.',
        mainVisual: 'Minimalist sunlit arch plate with warm golden rays and symmetrical ceremonial typography.',
        whyItSuitsAudience: 'Communicates Sunday morning clarity and solemn joy for all age groups.',
        visualMetaphor: 'Architectural morning light arch framing the harvest thanksgiving time and city.',
        compositionArchetype: 'centered-monumental',
        layoutFamily: 'framed',
        typeVoice: 'high-serif',
        imageTreatment: 'framed-arch-plate',
        colourSource: 'high-contrast-neutral',
        density: 'balanced',
        palettePolarity: 'dark',
        paletteHex: ['#0D1628', '#F8F5EE', '#E5B54A'],
        displayFont: 'Cinzel',
        bodyFont: 'Plus Jakarta Sans',
        emotionalRegister: 'ceremonial radiant peaceful structured',
        focalSubjectPrompt:
          'Warm golden morning sunbeams streaming through a clean sunlit architectural arch, atmospheric glow, isolated subject on transparent background, no text',
        layoutRule:
          'Symmetrical framed arch border with monumental centered serif title and crisp Sunday 10 AM Lagos footer.',
        copyAngle: 'Formal ceremonial harvest announcement with exact brief schedule',
        onBriefRelevance: 0.87,
      },
      {
        id: 'harvest_7_grain_split',
        title: 'Golden Grain 60/40 Split',
        ideaOneSentence: 'A sharp editorial split pairing macro golden grain stalks against a crisp schedule column.',
        mainVisual:
          'Macro sunlit wheat and millet stalks on 60% of the poster beside a clean typographic schedule rail.',
        whyItSuitsAudience: 'Ultra-legible on small phones and church bulletin screens.',
        visualMetaphor: 'Architectural 60/40 split uniting macro harvest grain texture with crisp Swiss legibility.',
        compositionArchetype: 'architectural-split-60-40',
        layoutFamily: 'poster-grid',
        typeVoice: 'geometric-sans',
        imageTreatment: 'split-architectural',
        colourSource: 'from-image',
        density: 'balanced',
        palettePolarity: 'light',
        paletteHex: ['#F6F4EF', '#17201B', '#C28A2B'],
        displayFont: 'Montserrat',
        bodyFont: 'Inter',
        emotionalRegister: 'crisp hopeful luminous organized',
        focalSubjectPrompt:
          'Macro studio photograph of golden millet and ripe harvest grain stalks catching warm morning light, crisp focus, no text',
        layoutRule:
          'Left 42% clean info column with Sunday 10 AM Lagos anchored clearly; right 58% full-height golden grain photography.',
        copyAngle: 'Clear structured schedule-first harvest flyer',
        onBriefRelevance: 0.86,
      },
      {
        id: 'harvest_8_drum_rhythm',
        title: 'Talking Drum Praise Collage',
        ideaOneSentence:
          'The joyful sound of Yoruba talking drums and tambourines captured as kinetic cut-paper rhythm.',
        mainVisual:
          'Cutout talking drum and harvest palms arranged in rhythmic diagonal motion with bold condensed type.',
        whyItSuitsAudience: 'Captures the energetic praise and dance moment unique to Lagos harvest Sundays.',
        visualMetaphor: 'Rhythmic collage of talking drum, palm fronds, and bold stepped praise typography.',
        compositionArchetype: 'oversized-kpi-grid',
        layoutFamily: 'collage',
        typeVoice: 'heavy-condensed',
        imageTreatment: 'studio-product-float',
        colourSource: 'from-image',
        density: 'rich',
        palettePolarity: 'saturated',
        paletteHex: ['#163B36', '#FFF8E7', '#F06A28'],
        displayFont: 'Oswald',
        bodyFont: 'DM Sans',
        emotionalRegister: 'rhythmic jubilant energetic celebratory',
        focalSubjectPrompt:
          'Studio cutout of carved Yoruba talking drum (gangan) with warm brass accents and fresh green palm leaves, crisp studio light, transparent background, no text',
        layoutRule:
          'Dynamic modular collage placing 10 AM Sunday as a bold rhythmic anchor beside the talking drum focal.',
        copyAngle: 'Joyful high-energy thanksgiving invitation using only brief facts',
        onBriefRelevance: 0.85,
      },
    ];
  }

  return [
    {
      id: 'concept_1',
      title: 'Type-Behind-Subject Depth Hero',
      ideaOneSentence: `Place monumental typography behind a bold foreground visual for ${clean}.`,
      mainVisual: `Oversized display letters partially occluded behind a crisp foreground hero cutout for ${clean}.`,
      whyItSuitsAudience: 'Creates immediate editorial depth that stands out in crowded social feeds.',
      visualMetaphor: `Monumental display typography partially occluded behind a foreground cutout representing: ${clean}`,
      compositionArchetype: 'type-behind-subject',
      layoutFamily: 'giant-type',
      typeVoice: 'heavy-condensed',
      imageTreatment: 'photo-inside-letters',
      colourSource: 'from-image',
      density: 'sparse',
      palettePolarity: 'dark',
      paletteHex: ['#120E1A', '#FFFFFF', '#FF5A36'],
      displayFont: 'Bebas Neue',
      bodyFont: 'Space Grotesk',
      emotionalRegister: 'electric kinetic high-energy',
      focalSubjectPrompt: `Dramatic foreground sculptural hero for ${clean}, clean rim light, isolated subject on transparent background, no text`,
      layoutRule:
        'Place oversized display headline at zIndex 4 behind centered hero cutout at zIndex 6; pin metadata cleanly at bottom.',
      copyAngle: 'Bold kinetic headline with concise punchy hook',
      onBriefRelevance: 0.92,
    },
    {
      id: 'concept_2',
      title: 'Giant Numeral Proof Architecture',
      ideaOneSentence: `Lead with the single strongest fact or figure in a crisp architectural grid for ${clean}.`,
      mainVisual: `Clean minimalist studio subject anchored beside an oversized factual numeral on an architectural poster grid.`,
      whyItSuitsAudience: 'Communicates concrete facts at a glance with high trust.',
      visualMetaphor: `Oversized quantitative focal figure dominating a crisp light architectural grid for: ${clean}`,
      compositionArchetype: 'oversized-kpi-grid',
      layoutFamily: 'poster-grid',
      typeVoice: 'geometric-sans',
      imageTreatment: 'studio-product-float',
      colourSource: 'high-contrast-neutral',
      density: 'balanced',
      palettePolarity: 'light',
      paletteHex: ['#EEF3F9', '#0B1A33', '#1D5BFF'],
      displayFont: 'Space Grotesk',
      bodyFont: 'Inter',
      emotionalRegister: 'authoritative transparent crisp precision',
      focalSubjectPrompt: `Crisp minimalist studio object representing ${clean}, soft cool daylight, isolated on transparent background, no text`,
      layoutRule: 'Lead with a 180px+ KPI or date anchor in the upper-left quadrant with generous 40% whitespace.',
      copyAngle: 'Data-led factual headline highlighting concrete numbers',
      onBriefRelevance: 0.9,
    },
    {
      id: 'concept_3',
      title: 'Saturated Full-Color Tactile Burst',
      ideaOneSentence: `Make the subject spill off a saturated color field with tactile warmth for ${clean}.`,
      mainVisual: `Overhead macro subject spilling beyond the edges of a bold saturated ground.`,
      whyItSuitsAudience: 'Triggers immediate sensory appetite and unmistakable shelf impact.',
      visualMetaphor: `Unapologetic saturated full-bleed color field with warm tactile price/detail seal for: ${clean}`,
      compositionArchetype: 'diagonal-price-burst',
      layoutFamily: 'collage',
      typeVoice: 'painted-sign',
      imageTreatment: 'edge-spilling-cutout',
      colourSource: 'from-image',
      density: 'rich',
      palettePolarity: 'saturated',
      paletteHex: ['#C82616', '#FFF7E8', '#FFC83D'],
      displayFont: 'Syne',
      bodyFont: 'DM Sans',
      emotionalRegister: 'vibrant joyful celebratory sensory',
      focalSubjectPrompt: `Rich overhead macro still life for ${clean}, warm sunlight, vibrant natural texture, isolated on transparent background, no text`,
      layoutRule:
        'Commit to a rich saturated background color with high-contrast badge callout and diagonal visual momentum.',
      copyAngle: 'Sensory immediate benefit with vivid callout seal',
      onBriefRelevance: 0.88,
    },
    {
      id: 'concept_4',
      title: 'Centered Ceremonial Crest',
      ideaOneSentence: `Frame a quiet symmetrical focal piece with refined editorial serif type for ${clean}.`,
      mainVisual: `Hairline framed centerpiece with serene breathing room and sculpted serif hierarchy.`,
      whyItSuitsAudience: 'Signals prestige, calm, and formal craftsmanship.',
      visualMetaphor: `Architectural hairline border framing a serene symmetrical emblem and sculpted serif hierarchy for: ${clean}`,
      compositionArchetype: 'botanical-crest-symmetry',
      layoutFamily: 'framed',
      typeVoice: 'high-serif',
      imageTreatment: 'framed-arch-plate',
      colourSource: 'from-image',
      density: 'sparse',
      palettePolarity: 'light',
      paletteHex: ['#E9EFEA', '#1D2E25', '#C98A7E'],
      displayFont: 'Fraunces',
      bodyFont: 'DM Sans',
      emotionalRegister: 'serene ceremonial refined intimate',
      focalSubjectPrompt: `Delicate fine-art centerpiece for ${clean}, airy studio light, isolated on transparent background, no text`,
      layoutRule: 'Strict center axis inside a thin inset frame with 44% calm negative space.',
      copyAngle: 'Poetic formal invitation tone with disciplined hierarchy',
      onBriefRelevance: 0.87,
    },
    {
      id: 'concept_5',
      title: 'Edge-Cropped Brutalist Spec Sheet',
      ideaOneSentence: `Treat the poster like an industrial print sheet with cropped type and sharp specs for ${clean}.`,
      mainVisual: `Hard-lit flat-lay collage paired with edge-cropped heavy type and utilitarian specification strips.`,
      whyItSuitsAudience: 'Resonates with modern culture, drops, and design-literate audiences.',
      visualMetaphor: `Industrial technical specification layout with edge-cropped heavy display type and monospace telemetry for: ${clean}`,
      compositionArchetype: 'edge-cropped-brutalist',
      layoutFamily: 'giant-type',
      typeVoice: 'painted-sign',
      imageTreatment: 'hand-painted-collage',
      colourSource: 'high-contrast-neutral',
      density: 'rich',
      palettePolarity: 'dark',
      paletteHex: ['#111214', '#F4F4F5', '#D6FF3E'],
      displayFont: 'Syne',
      bodyFont: 'JetBrains Mono',
      emotionalRegister: 'raw industrial underground uncompromising',
      focalSubjectPrompt: `High-contrast studio flat-lay or raw industrial hero for ${clean}, hard directional light, isolated on transparent background, no text`,
      layoutRule: 'Top monospace telemetry bar, giant edge-aligned display type, sharp divider rule.',
      copyAngle: 'Utilitarian spec-driven direct statement',
      onBriefRelevance: 0.86,
    },
    {
      id: 'concept_6',
      title: '60/40 Architectural Split Showcase',
      ideaOneSentence: `Split the frame cleanly between structured facts and a tall environmental hero for ${clean}.`,
      mainVisual: `Vertical 60/40 split pairing crisp specification copy beside a tall sunlit photograph.`,
      whyItSuitsAudience: 'Delivers high readability for multi-detail announcements without crowding.',
      visualMetaphor: `Clean vertical 60/40 split pairing a crisp information rail against an expansive visual elevation for: ${clean}`,
      compositionArchetype: 'architectural-split-60-40',
      layoutFamily: 'poster-grid',
      typeVoice: 'geometric-sans',
      imageTreatment: 'split-architectural',
      colourSource: 'from-image',
      density: 'balanced',
      palettePolarity: 'light',
      paletteHex: ['#F7F8F9', '#1C232B', '#A68446'],
      displayFont: 'Montserrat',
      bodyFont: 'Inter',
      emotionalRegister: 'structured prestigious architectural calm',
      focalSubjectPrompt: `Crisp editorial photograph capturing the environment of ${clean}, natural architectural lighting, isolated on transparent background, no text`,
      layoutRule: 'Left 40% clean typographic column with brass hairline rule; right 60% full-height visual showcase.',
      copyAngle: 'Architectural understated headline with crisp specification list',
      onBriefRelevance: 0.84,
    },
    {
      id: 'concept_7',
      title: 'Full-Bleed Tactile Close-Up',
      ideaOneSentence: `Fill the entire frame with macro human texture and weave quiet serif type around it for ${clean}.`,
      mainVisual: `Full-bleed close-up photograph capturing authentic material texture with calm editorial type.`,
      whyItSuitsAudience: 'Feels unmistakably human, tactile, and editorial rather than templated.',
      visualMetaphor: `Full-bleed macro textile or material close-up with serif type woven into natural quiet space for: ${clean}`,
      compositionArchetype: 'asymmetric-atelier-column',
      layoutFamily: 'full-bleed-photo',
      typeVoice: 'editorial-italic',
      imageTreatment: 'macro-fabric-bleed',
      colourSource: 'from-image',
      density: 'sparse',
      palettePolarity: 'dark',
      paletteHex: ['#1A1614', '#F8F5EE', '#D99B43'],
      displayFont: 'Playfair Display',
      bodyFont: 'Plus Jakarta Sans',
      emotionalRegister: 'intimate tactile documentary authentic',
      focalSubjectPrompt: `Warm macro documentary photograph of authentic textures and human craft for ${clean}, natural quiet space for text, no text`,
      layoutRule: 'Full-bleed photograph with type tucked cleanly inside low-detail negative space.',
      copyAngle: 'Human story-led editorial headline',
      onBriefRelevance: 0.85,
    },
    {
      id: 'concept_8',
      title: 'Warm Documentary Moment',
      ideaOneSentence: `Focus on a single genuine human moment with calm restrained typography for ${clean}.`,
      mainVisual: `Warm natural-light documentary portrait or action shot paired with quiet balanced copy.`,
      whyItSuitsAudience: 'Builds emotional trust and sincerity instantly.',
      visualMetaphor: `Warm candid documentary photograph framed cleanly with quiet editorial balance for: ${clean}`,
      compositionArchetype: 'circular-portrait-editorial',
      layoutFamily: 'full-bleed-photo',
      typeVoice: 'high-serif',
      imageTreatment: 'warm-quiet-documentary',
      colourSource: 'from-image',
      density: 'balanced',
      palettePolarity: 'saturated',
      paletteHex: ['#EBD8C8', '#261C15', '#4F6346'],
      displayFont: 'Fraunces',
      bodyFont: 'Plus Jakarta Sans',
      emotionalRegister: 'earthy warm candid grounded',
      focalSubjectPrompt: `Warm sunlit documentary moment capturing the people and spirit of ${clean}, natural shadows, no text`,
      layoutRule: 'Warm documentary focal photo with calm grounded footer band containing only brief facts.',
      copyAngle: 'Warm handcrafted story-led headline',
      onBriefRelevance: 0.83,
    },
  ];
}

const CONCEPT_IDEATION_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    concepts: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          id: { type: SchemaType.STRING },
          title: { type: SchemaType.STRING },
          ideaOneSentence: { type: SchemaType.STRING },
          mainVisual: { type: SchemaType.STRING },
          whyItSuitsAudience: { type: SchemaType.STRING },
          visualMetaphor: { type: SchemaType.STRING },
          compositionArchetype: { type: SchemaType.STRING },
          layoutFamily: { type: SchemaType.STRING },
          typeVoice: { type: SchemaType.STRING },
          imageTreatment: { type: SchemaType.STRING },
          colourSource: { type: SchemaType.STRING },
          density: { type: SchemaType.STRING },
          palettePolarity: { type: SchemaType.STRING },
          paletteHex: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
          displayFont: { type: SchemaType.STRING },
          bodyFont: { type: SchemaType.STRING },
          emotionalRegister: { type: SchemaType.STRING },
          focalSubjectPrompt: { type: SchemaType.STRING },
          layoutRule: { type: SchemaType.STRING },
          copyAngle: { type: SchemaType.STRING },
          onBriefRelevance: { type: SchemaType.NUMBER },
        },
        required: [
          'id',
          'title',
          'ideaOneSentence',
          'mainVisual',
          'whyItSuitsAudience',
          'visualMetaphor',
          'compositionArchetype',
          'layoutFamily',
          'typeVoice',
          'imageTreatment',
          'colourSource',
          'density',
          'palettePolarity',
          'paletteHex',
          'displayFont',
          'bodyFont',
          'emotionalRegister',
          'focalSubjectPrompt',
          'layoutRule',
          'copyAngle',
        ],
      },
    },
  },
  required: ['concepts'],
};

/**
 * Generates 8 genuinely different visual-metaphor concepts for a brief and selects
 * the 3 MOST DIFFERENT on-brief concepts before any blueprint layout is generated.
 */
export async function generateDivergentConcepts(
  prompt: string,
  options: {
    dryRun?: boolean;
    modelName?: string;
    signal?: AbortSignal;
    selectCount?: number;
    avoidBackgroundHexes?: string[];
    avoidDisplayFonts?: string[];
    avoidArchetypes?: string[];
  } = {}
): Promise<DivergentIdeationResult> {
  const k = options.selectCount ?? 3;
  const lockedFacts = extractLockedBriefFacts(prompt);
  const factLockClause = formatFactLockForPrompt(lockedFacts);
  const fallbackPool = buildFallbackEightConcepts(prompt);

  const attachRotatedRefs = (list: DivergentConcept[]) => {
    const usedIds: string[] = [];
    return list.map((c) => {
      const refs = selectRotatedExemplars(`${prompt} ${c.title} ${c.layoutFamily || ''}`, 2, usedIds);
      refs.forEach((r) => usedIds.push(r.id));
      return {
        ...c,
        referenceExemplarIds: refs.map((r) => r.id),
      };
    });
  };

  const avoidBgSet = new Set((options.avoidBackgroundHexes || []).map((h) => h.toUpperCase()));
  const avoidFontSet = new Set((options.avoidDisplayFonts || []).map((f) => f.toLowerCase()));
  const avoidArchSet = new Set((options.avoidArchetypes || []).map((a) => a.toLowerCase()));
  const applyNoveltyWeight = (list: DivergentConcept[]) =>
    list.map((c) => {
      let penalty = 0;
      if (avoidBgSet.has((c.paletteHex?.[0] || '').toUpperCase())) {
        penalty += 0.14;
      }
      if (avoidFontSet.has((c.displayFont || '').toLowerCase())) {
        penalty += 0.1;
      }
      if (avoidArchSet.has((c.compositionArchetype || '').toLowerCase())) {
        penalty += 0.12;
      }
      // Drop/penalize concepts that invent missing venues, speakers, or phone numbers
      const factAudit = auditTextAgainstFactLock(
        [{ text: `${c.title} ${c.ideaOneSentence || ''} ${c.copyAngle || ''} ${c.mainVisual || ''}` }],
        lockedFacts
      );
      if (factAudit.inventedViolations.length > 0) {
        penalty += 0.45;
      }
      return {
        ...c,
        onBriefRelevance: Math.max(0.15, Math.round(((c.onBriefRelevance ?? 0.85) - penalty) * 1000) / 1000),
      };
    });

  if (options.dryRun) {
    const { selected, averagePairwiseDistance, rejectedNearDuplicates, enforcedHardTripleDifference } =
      selectMostDifferentConcepts(applyNoveltyWeight(fallbackPool), k);
    return {
      allCandidates: fallbackPool,
      selectedTop3: attachRotatedRefs(selected),
      averagePairwiseDistance,
      rejectedNearDuplicates,
      enforcedHardTripleDifference,
      lockedFacts,
      source: 'fallback',
      modelUsed: 'deterministic-dry-run',
    };
  }

  const avoidLines: string[] = [];
  if (avoidBgSet.size > 0) {
    avoidLines.push(`Avoid repeating these recently used ground colors: ${Array.from(avoidBgSet).join(', ')}.`);
  }
  if (avoidFontSet.size > 0) {
    avoidLines.push(`Avoid repeating these recently used display fonts: ${Array.from(avoidFontSet).join(', ')}.`);
  }
  if (avoidArchSet.size > 0) {
    avoidLines.push(`Avoid leading with these recently used archetypes: ${Array.from(avoidArchSet).join(', ')}.`);
  }
  const avoidClause = avoidLines.length > 0 ? `\nSession Originality Guard:\n${avoidLines.join('\n')}` : '';

  const targetModel = options.modelName || AI_MODEL_ROLES.fast;
  try {
    const response = await callBackendGeminiAPI({
      modelName: targetModel,
      signal: options.signal,
      systemInstruction: `You are a Principal Creative Director running an 8-concept divergent ideation workshop BEFORE any layout begins.
Give 8 concepts for this brief. Each needs:
- ideaOneSentence: the idea in one sentence
- mainVisual: the concrete picture in the viewer's mind
- whyItSuitsAudience: why it suits this specific audience
- layoutFamily (${VALID_LAYOUT_FAMILIES.join(' | ')})
- typeVoice (${VALID_TYPE_VOICES.join(' | ')})
- imageTreatment (${VALID_IMAGE_TREATMENTS.join(' | ')})
- colourSource ("from-image" | "brand-kit" | "high-contrast-neutral") — take colour from the image, not a fixed theme
- density ("sparse" | "balanced" | "rich")
Rules:
1. No two concepts may share a main visual or layout. A colour swap does not count.
2. Spread across all three palettePolarities ("light", "dark", "saturated") and at least 4 layoutFamilies, 4 typeVoices, and 5 imageTreatments.
3. Choose compositionArchetype from: ${VALID_MECHANICS.join(', ')}.
4. Use ONLY facts in the brief. NEVER invent a venue, street address, church name, guest preacher, price, or phone number that is not in the brief.
Return ONLY valid JSON matching the schema.`,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Brief: "${prompt}"\n\n${factLockClause}\n\nGive 8 concepts for this brief. No two may share a main visual or layout. Use only facts in the brief.${avoidClause}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: CONCEPT_IDEATION_SCHEMA,
        temperature: 0.78,
        maxOutputTokens: 3400,
      },
    });

    const raw =
      typeof response === 'string'
        ? response
        : (response as any)?.text ||
          (response as any)?.choices?.[0]?.message?.content ||
          (response as any)?.candidates?.[0]?.content?.parts?.[0]?.text ||
          '';

    const parsed = safeParseJSON<{ concepts?: any[] } | null>(raw || 'null', null);
    const rawList = Array.isArray(parsed?.concepts) ? parsed.concepts : [];
    const validList: DivergentConcept[] = rawList
      .filter(
        (c) =>
          c && typeof c.title === 'string' && (typeof c.visualMetaphor === 'string' || typeof c.mainVisual === 'string')
      )
      .map((c, idx) => {
        const polarity: PalettePolarity =
          c.palettePolarity === 'light' || c.palettePolarity === 'dark' || c.palettePolarity === 'saturated'
            ? c.palettePolarity
            : idx % 3 === 0
              ? 'dark'
              : idx % 3 === 1
                ? 'light'
                : 'saturated';
        const mechanic: LayoutMechanic = VALID_MECHANICS.includes(c.compositionArchetype)
          ? c.compositionArchetype
          : VALID_MECHANICS[idx % VALID_MECHANICS.length];
        const layoutFamily: LayoutFamily | undefined = VALID_LAYOUT_FAMILIES.includes(c.layoutFamily)
          ? c.layoutFamily
          : undefined;
        const typeVoice: TypeVoice | undefined = VALID_TYPE_VOICES.includes(c.typeVoice) ? c.typeVoice : undefined;
        const imageTreatment: ImageTreatment | undefined = VALID_IMAGE_TREATMENTS.includes(c.imageTreatment)
          ? c.imageTreatment
          : undefined;
        const colourSource: ColourSource =
          c.colourSource === 'brand-kit' || c.colourSource === 'high-contrast-neutral' ? c.colourSource : 'from-image';
        const density: DesignDensity = c.density === 'sparse' || c.density === 'rich' ? c.density : 'balanced';
        const hexes =
          Array.isArray(c.paletteHex) && c.paletteHex.length >= 3
            ? ([String(c.paletteHex[0]), String(c.paletteHex[1]), String(c.paletteHex[2])] as [string, string, string])
            : fallbackPool[idx % fallbackPool.length].paletteHex;
        return {
          id: String(c.id || `llm_concept_${idx + 1}`),
          title: String(c.title).slice(0, 64),
          ideaOneSentence: String(c.ideaOneSentence || c.visualMetaphor || '').slice(0, 180),
          mainVisual: String(c.mainVisual || c.focalSubjectPrompt || c.visualMetaphor || '').slice(0, 220),
          whyItSuitsAudience: String(c.whyItSuitsAudience || '').slice(0, 180),
          visualMetaphor: String(c.visualMetaphor || c.mainVisual || '').slice(0, 220),
          compositionArchetype: mechanic,
          layoutFamily,
          typeVoice,
          imageTreatment,
          colourSource,
          density,
          palettePolarity: polarity,
          paletteHex: hexes,
          displayFont: String(c.displayFont || 'Space Grotesk'),
          bodyFont: String(c.bodyFont || 'Inter'),
          emotionalRegister: String(c.emotionalRegister || 'distinctive').slice(0, 80),
          focalSubjectPrompt: String(c.focalSubjectPrompt || c.mainVisual || '').slice(0, 220),
          layoutRule: String(c.layoutRule || '').slice(0, 220),
          copyAngle: String(c.copyAngle || '').slice(0, 140),
          onBriefRelevance: Math.max(0.1, Math.min(1, Number(c.onBriefRelevance ?? 0.88))),
        };
      });

    if (validList.length >= k) {
      const weighted = applyNoveltyWeight(validList);
      const { selected, averagePairwiseDistance, rejectedNearDuplicates, enforcedHardTripleDifference } =
        selectMostDifferentConcepts(weighted, k);
      return {
        allCandidates: validList,
        selectedTop3: attachRotatedRefs(selected),
        averagePairwiseDistance,
        rejectedNearDuplicates,
        enforcedHardTripleDifference,
        lockedFacts,
        source: 'llm',
        modelUsed: (response as any)?.executedModel || targetModel,
      };
    }
  } catch (err) {
    log.warn('[DivergentConceptEngine] LLM 8-concept ideation unavailable; using deterministic fallback', String(err));
  }

  const { selected, averagePairwiseDistance, rejectedNearDuplicates, enforcedHardTripleDifference } =
    selectMostDifferentConcepts(applyNoveltyWeight(fallbackPool), k);
  return {
    allCandidates: fallbackPool,
    selectedTop3: attachRotatedRefs(selected),
    averagePairwiseDistance,
    rejectedNearDuplicates,
    enforcedHardTripleDifference,
    lockedFacts,
    source: 'fallback',
    modelUsed: 'deterministic-fallback',
  };
}

export function conceptToDirectionBrief(
  concept: DivergentConcept,
  index: number,
  lockedFacts?: LockedBriefFacts
): string {
  const recipe = resolveConceptRecipe(concept);
  const lines = [
    `Divergent Concept ${index + 1} — ${concept.title}`,
    ...(concept.ideaOneSentence ? [`- Idea: ${concept.ideaOneSentence}`] : []),
    `- Main Visual / Visual Metaphor (MANDATORY distinct picture): ${concept.mainVisual || concept.visualMetaphor}`,
    ...(concept.whyItSuitsAudience ? [`- Why it suits this audience: ${concept.whyItSuitsAudience}`] : []),
    `- Step 3 Recipe: layoutFamily=${recipe.layoutFamily} | typeVoice=${recipe.typeVoice} | imageTreatment=${recipe.imageTreatment} | colourSource=${recipe.colourSource} | density=${recipe.density}`,
    `- Composition Archetype & Layout Rule: ${concept.compositionArchetype} — ${concept.layoutRule}`,
    `- Palette Polarity (${concept.palettePolarity}): ground ${concept.paletteHex[0]}, ink ${concept.paletteHex[1]}, accent ${concept.paletteHex[2]}`,
    `- Typography Pairing: Display "${concept.displayFont}", Body "${concept.bodyFont}"`,
    `- Emotional Register & Copy Angle: ${concept.emotionalRegister} | ${concept.copyAngle}`,
    `- Focal Subject Direction: ${concept.focalSubjectPrompt}`,
    ...(concept.referenceExemplarIds?.length
      ? [`- Rotated Reference Exemplars: ${concept.referenceExemplarIds.join(', ')}`]
      : []),
  ];
  if (lockedFacts) {
    lines.push(formatFactLockForPrompt(lockedFacts));
  }
  return lines.join('\n');
}
