/**
 * Adaptive Skill-Level Creative Intelligence Detector
 * Classifies incoming prompts into 'beginner' (outcome-oriented, casual) vs 'pro'
 * (art-direction vocabulary, explicit typography/palette/composition constraints)
 * in < 1ms so Kreathief adapts both clarification friction and UI exposure.
 */

export type UserSkillLevel = 'beginner' | 'pro';

export interface SkillProfileResult {
  level: UserSkillLevel;
  confidence: number;
  proSignals: string[];
  beginnerSignals: string[];
  recommendedUiMode: 'art_director_cards' | 'studio_inspector';
}

const PRO_LEXICON: Array<{ label: string; pattern: RegExp; weight: number }> = [
  { label: 'editorial', pattern: /\b(editorial|art direction|lookbook|monograph|campaign)\b/i, weight: 2 },
  {
    label: 'typography_craft',
    pattern:
      /\b(restrained typography|serif|sans-serif|kerning|tracking|leading|grotesk|didone|type hierarchy|display type)\b/i,
    weight: 2.5,
  },
  {
    label: 'lighting_photo',
    pattern:
      /\b(sculptural|chiaroscuro|rim light|studio lighting|negative space|grid system|swiss grid|bauhaus|brutalist)\b/i,
    weight: 2.5,
  },
  {
    label: 'palette_specificity',
    pattern:
      /\b(taupe|obsidian|champagne|terracotta|monochrome|duotone|muted palette|sophisticated colou?r|#[0-9a-f]{3,6})\b/i,
    weight: 2,
  },
  {
    label: 'audience_spec',
    pattern: /\b(targeting|demographic|urban professionals|high-net-worth|b2b|dtc|positioning)\b/i,
    weight: 1.5,
  },
  {
    label: 'print_specs',
    pattern: /\b(cmyk|bleed|safe zone|300\s*dpi|aspect ratio|4:5|9:16|16:9|1080x\d+)\b/i,
    weight: 2,
  },
];

const BEGINNER_LEXICON: Array<{ label: string; pattern: RegExp; weight: number }> = [
  {
    label: 'vague_desire',
    pattern: /\b(make it look|look expensive|look nice|look cool|look good|something nice|just make)\b/i,
    weight: 2.5,
  },
  {
    label: 'first_person_launch',
    pattern: /\b(i want to launch|i need a flyer|help me make|can you make me)\b/i,
    weight: 2,
  },
  { label: 'short_unstructured', pattern: /^.{1,55}$/, weight: 1.5 },
];

export function detectUserSkillProfile(prompt: string): SkillProfileResult {
  const clean = (prompt || '').trim();
  const proSignals: string[] = [];
  const beginnerSignals: string[] = [];

  let proScore = 0;
  let beginnerScore = 0;

  for (const item of PRO_LEXICON) {
    if (item.pattern.test(clean)) {
      proScore += item.weight;
      proSignals.push(item.label);
    }
  }

  for (const item of BEGINNER_LEXICON) {
    if (item.pattern.test(clean)) {
      beginnerScore += item.weight;
      beginnerSignals.push(item.label);
    }
  }

  const isPro = proScore >= 3.5 && proScore > beginnerScore;
  const total = Math.max(1, proScore + beginnerScore);
  const confidence = Number(
    Math.min(0.98, Math.max(0.55, (isPro ? proScore : Math.max(beginnerScore, 1)) / total)).toFixed(2)
  );

  return {
    level: isPro ? 'pro' : 'beginner',
    confidence,
    proSignals,
    beginnerSignals,
    recommendedUiMode: isPro ? 'studio_inspector' : 'art_director_cards',
  };
}
