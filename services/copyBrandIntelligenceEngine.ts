/**
 * Phase 3: Copywriting, Cultural Intelligence & Brand Memory Engine
 *
 * Pure, deterministic studio intelligence covering 10 capabilities:
 *  1. Copy Distillation (never paste the raw conversational prompt as hero copy)
 *  2. Tone-of-Voice Calibration (luxury poetic, QSR urgent, SaaS benefit-led, cultural, editorial)
 *  3. Strict Opt-In Brand Kit Reasoning (never hijack with unselected kit; explain applied tokens)
 *  4. Persistent Taste Memory Across Sessions (cross-session style/color/font preferences)
 *  5. Cultural & Regional Visual Fluency (Lagos, Japanese minimal, European luxury, US SaaS, MENA)
 *  6. Multi-Language & Script-Safe Typography (French, Spanish, Arabic RTL, Yoruba diacritics, Pidgin + auto-refit)
 *  7. Auto-Extract Brand DNA from Logo or URL (temporary BrandKit from logo pixels, URL, or brief)
 *  8. Fact-Preservation Guardrail (100% prompt facts preserved; zero hallucinated phones/URLs)
 *  9. Smart Headline Length Adaptation (120px+ giant poster for 2-4 words; structured lockup for 8+ words)
 * 10. Copy A/B Alternative Suggestions (1-click Bolder / More Luxury / Shorter quick-reply chips)
 */

import type { BrandKit, Layer, TextLayer } from '../types';
import { extractSampledPaletteFromPixels } from './visualAssetInspector';
import { selectContrastTypographyPairing } from './typographyPairingEngine';

// ─── Types ────────────────────────────────────────────────────────────────────

export type ToneCategory = 'luxury' | 'qsr_promo' | 'saas_fintech' | 'cultural_event' | 'editorial_craft';

export interface ToneOfVoiceProfile {
  category: ToneCategory;
  label: string;
  cadence: string;
  allowExclamation: boolean;
  headlineStyle: string;
  defaultCta: string;
  directive: string;
}

export interface DistilledAgencyCopy {
  eyebrow: string;
  headline: string;
  subhead: string;
  cta: string;
  tone: ToneOfVoiceProfile;
  wasConversationalPrompt: boolean;
}

export interface CulturalVisualContext {
  regionId:
    | 'lagos-west-africa'
    | 'japanese-minimal'
    | 'european-luxury'
    | 'us-saas-launch'
    | 'mena-modern'
    | 'global-studio';
  label: string;
  visualCues: string[];
  antiCliches: string[];
  directive: string;
}

export type SupportedLanguageCode = 'en' | 'fr' | 'es' | 'ar' | 'yo' | 'pcm';

export interface LanguageScriptProfile {
  language: SupportedLanguageCode;
  label: string;
  direction: 'ltr' | 'rtl';
  requiresDiacritics: boolean;
  safeHeadingFont: string;
  safeBodyFont: string;
  safeAccentFont: string;
  expansionFactor: number;
}

export interface PromptFactItem {
  kind: 'price' | 'discount' | 'date' | 'time' | 'phone' | 'url' | 'handle' | 'quote' | 'venue';
  value: string;
  normalized: string;
}

export interface FactGuardrailResult {
  layers: Layer[];
  checklist: PromptFactItem[];
  verifiedCount: number;
  missingRepaired: string[];
  hallucinationsRemoved: string[];
  passed: boolean;
}

export interface HeadlineLengthAdaptationResult {
  layers: Layer[];
  mode: 'giant-poster' | 'editorial-display' | 'structured-lockup';
  wordCount: number;
  appliedFontSize: number;
  adjusted: boolean;
  adjustments: string[];
}

export interface CopyQuickReply {
  label: string;
  prompt: string;
  variantText: string;
  angle: 'bolder' | 'more-luxury' | 'shorter';
}

export interface PersistentTasteMemory {
  version: 1;
  updatedAt: number;
  backgroundPreference?: 'dark' | 'light';
  preferredLayouts: string[];
  preferredFonts: string[];
  dislikedStyles: string[];
  approvedDirections: string[];
  notes: string[];
}

export interface ExtractedBrandDna {
  brandKit: BrandKit;
  source: 'logo' | 'url' | 'description';
  tone: ToneOfVoiceProfile;
  rationale: string;
  temporary: true;
}

export interface Phase3CopyBrandResult {
  layers: Layer[];
  distilledCopy: DistilledAgencyCopy;
  tone: ToneOfVoiceProfile;
  culturalContext: CulturalVisualContext;
  languageProfile: LanguageScriptProfile;
  factGuardrail: FactGuardrailResult;
  headlineAdaptation: HeadlineLengthAdaptationResult;
  copyAbSuggestions: CopyQuickReply[];
  brandKitExplanation?: string;
  feedback: string[];
}

// ─── #2 Tone-of-Voice Calibration ─────────────────────────────────────────────

export function calibrateToneOfVoice(prompt: string, explicitBrandVoice?: string): ToneOfVoiceProfile {
  const combined = `${prompt} ${explicitBrandVoice || ''}`.toLowerCase();

  if (
    /\b(luxury|perfume|oud|fragrance|watch|timepiece|couture|jewelry|diamond|maison|atelier|champagne|villa|penthouse|fine dining|haute|editorial fashion|bespoke)\b/.test(
      combined
    )
  ) {
    return {
      category: 'luxury',
      label: 'Restrained & Poetic Luxury',
      cadence: 'understated, sculptural, poetic, zero exclamation marks',
      allowExclamation: false,
      headlineStyle: '2-3 evocative words with quiet authority',
      defaultCta: 'EXPLORE THE EDITION',
      directive:
        'Use restrained, poetic luxury copywriting: sparse evocative phrases, zero exclamation marks, zero cheap discount hype.',
    };
  }

  if (
    /\b(burger|pizza|chicken|qsr|fast food|flash sale|discount|%\s*off|clearance|black friday|cyber monday|weekend sale|deal|promo|buy one|bogo|sneaker sale|shoe sale|combo|limited offer|hot deal)\b/.test(
      combined
    )
  ) {
    return {
      category: 'qsr_promo',
      label: 'Urgent & Punchy Promo',
      cadence: 'high-energy, rhythmic, conversion-focused, offer-forward',
      allowExclamation: true,
      headlineStyle: '2-4 punchy action words anchored to the offer',
      defaultCta: 'ORDER NOW',
      directive:
        'Use urgent, punchy commercial copywriting: crisp action verbs, clear price/discount anchor, unmistakable CTA.',
    };
  }

  if (
    /\b(saas|fintech|startup|software|ai\s+platform|dashboard|api|cloud|analytics|b2b|enterprise|payment|banking|wallet|developer|workflow|productivity|app launch|pitch deck)\b/.test(
      combined
    )
  ) {
    return {
      category: 'saas_fintech',
      label: 'Crisp & Benefit-Led SaaS',
      cadence: 'clear, outcome-driven, zero jargon fluff, high trust',
      allowExclamation: false,
      headlineStyle: '3-4 sharp benefit-first words',
      defaultCta: 'START FREE TRIAL',
      directive:
        'Use crisp, benefit-led SaaS/fintech copywriting: lead with the measurable customer outcome, clean product credibility, concise CTA.',
    };
  }

  if (
    /\b(concert|afrobeat|afrobeats|detty december|nightlife|party|rave|club|festival|tour|live show|dj|music|gig|carnival|afterparty|ticket|rsvp)\b/.test(
      combined
    )
  ) {
    return {
      category: 'cultural_event',
      label: 'Magnetic Cultural Energy',
      cadence: 'kinetic, culturally fluent, atmospheric, headline-driven',
      allowExclamation: false,
      headlineStyle: '2-3 electric cultural headline words',
      defaultCta: 'RESERVE ACCESS',
      directive:
        'Use magnetic, culturally grounded event copy: spotlight atmosphere, date, and venue without cheesy club clichés.',
    };
  }

  return {
    category: 'editorial_craft',
    label: 'Warm Studio Editorial',
    cadence: 'confident, tactile, modern editorial clarity',
    allowExclamation: false,
    headlineStyle: '2-4 sharp editorial words',
    defaultCta: 'VIEW EDITION',
    directive:
      'Use confident studio editorial copywriting: concise, human, specific to the subject with zero generic filler.',
  };
}

// ─── #8 Fact-Preservation Guardrail ───────────────────────────────────────────

const PHONE_REGEX = /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{3,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}/g;
const URL_REGEX =
  /\b(?:https?:\/\/[^\s,]+|www\.[a-z0-9.-]+\.[a-z]{2,}(?:\/[^\s,]*)?|[a-z0-9-]+\.(?:com|ng|co|io|ai|org|net|africa|uk|store|shop|tech)\b(?:\/[^\s,]*)?)/gi;
const HANDLE_REGEX = /(?:^|\s)(@[a-z0-9_.]{2,30})\b/gi;
const PRICE_REGEX = /(?:[₦$£€]|NGN|USD|EUR|GBP)\s?\d[\d,]*(?:\.\d{1,2})?(?:[kKmM])?|\b\d+(?:\.\d+)?[kK]\b/g;
// Require promo context or standalone non-decimal integer percentage so financial rates like "0.4% FX Fee" are never misread as "4% OFF"
const DISCOUNT_REGEX =
  /(?<![.\d])\b\d{1,2}(?:\.\d+)?%\s*(?:off|discount|sale)\b|(?<![.\d])\b(?:10|15|20|25|30|35|40|45|50|60|70|75|80)%(?!\s*(?:fee|fx|apr|rate|interest|margin|return|negative|space|cotton|gsm))\b/gi;
const DATE_REGEX =
  /\b(?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*[-–—]\s*\d{1,2}(?:st|nd|rd|th)?)?(?:,?\s*\d{4})?|\d{1,2}(?:st|nd|rd|th)?(?:\s*[-–—]\s*\d{1,2}(?:st|nd|rd|th)?)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s*\d{4})?|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s+\d{1,2}(?:st|nd|rd|th)?)?)\b/gi;
const TIME_REGEX = /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)(?:\s*[-–to]+\s*\d{1,2}(?::\d{2})?\s*(?:am|pm))?\b/gi;
const QUOTE_REGEX = /["“]([^"”]{2,64})["”]/g;
const VENUE_REGEX = /\b(?:at|@|venue:|in)\s+([A-Z][A-Za-z0-9&'.-]*(?:\s+[A-Z][A-Za-z0-9&'.-]*){0,3})\b/g;
const NON_VENUE_WORDS_RE =
  /^(?:The|My|Our|Your|This|That|A|An|Seconds|Minutes|Hours|Days|Gold|Black|White|Style|Stock|Motion|Detail|Midnight|Noon|Print|Digital|HD|4K|Africa|Nigeria)$/i;

export function stripInternalPromptDirectives(prompt: string): string {
  const rawPrompt = String(prompt || '');
  const internalCutIdx = rawPrompt.search(
    /\n\s*(?:===|PRE-FLIGHT|CREATIVE DIRECTION|ART DIRECTION BRIEF|STYLE REFERENCE|CAL-RAG|REQUIREMENT LEDGER|BRAND BRAIN|Visual direction:|Canvas:|Palette:|Typography:|Negative space:)/i
  );
  return (internalCutIdx > 0 ? rawPrompt.slice(0, internalCutIdx) : rawPrompt).trim();
}

export function extractPromptFactChecklist(prompt: string): PromptFactItem[] {
  const seen = new Set<string>();
  const items: PromptFactItem[] = [];

  // Strip appended internal system directives (PRE-FLIGHT scratchpad, font pairings, negative space targets)
  // so internal tokens like "Outfit", "Inter", or "45%" NEVER leak into rendered user posters.
  const cleanPrompt = stripInternalPromptDirectives(prompt);

  const push = (kind: PromptFactItem['kind'], raw: string) => {
    const value = raw.trim().replace(/[.,;!?]+$/, '');
    const normalized = value.toLowerCase().replace(/\s+/g, ' ');
    if (value.length < 2 || seen.has(`${kind}:${normalized}`)) {
      return;
    }
    seen.add(`${kind}:${normalized}`);
    items.push({ kind, value, normalized });
  };

  for (const m of cleanPrompt.matchAll(QUOTE_REGEX)) {
    if (m[1]) {
      push('quote', m[1]);
    }
  }
  for (const m of cleanPrompt.matchAll(URL_REGEX)) {
    push('url', m[0]);
  }
  for (const m of cleanPrompt.matchAll(HANDLE_REGEX)) {
    if (m[1]) {
      push('handle', m[1]);
    }
  }
  for (const m of cleanPrompt.matchAll(PHONE_REGEX)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 7) {
      push('phone', m[0]);
    }
  }
  for (const m of cleanPrompt.matchAll(PRICE_REGEX)) {
    push('price', m[0]);
  }
  for (const m of cleanPrompt.matchAll(DISCOUNT_REGEX)) {
    push('discount', m[0]);
  }
  for (const m of cleanPrompt.matchAll(DATE_REGEX)) {
    push('date', m[0]);
  }
  for (const m of cleanPrompt.matchAll(TIME_REGEX)) {
    push('time', m[0]);
  }
  for (const m of cleanPrompt.matchAll(VENUE_REGEX)) {
    if (m[1] && !NON_VENUE_WORDS_RE.test(m[1].trim())) {
      push('venue', m[1]);
    }
  }

  return items;
}

export function enforceFactPreservationGuardrail(layers: Layer[], prompt: string): FactGuardrailResult {
  const checklist = extractPromptFactChecklist(prompt);
  const promptPhones = new Set(checklist.filter((f) => f.kind === 'phone').map((f) => f.value.replace(/\D/g, '')));
  const promptUrls = new Set(
    checklist.filter((f) => f.kind === 'url').map((f) => f.normalized.replace(/^https?:\/\//, '').replace(/^www\./, ''))
  );

  const hallucinationsRemoved: string[] = [];

  // 1. Scrub hallucinated phone numbers or fake websites not provided by the user
  let workingLayers: Layer[] = layers.map((layer) => {
    if (layer.type !== 'text') {
      return layer;
    }
    const txt = layer as TextLayer;
    let nextText = txt.text || '';
    let changed = false;

    nextText = nextText.replace(PHONE_REGEX, (match) => {
      const digits = match.replace(/\D/g, '');
      if (digits.length < 7) {
        return match;
      }
      if (!promptPhones.has(digits)) {
        hallucinationsRemoved.push(`Stripped hallucinated phone "${match.trim()}" from "${txt.name || txt.id}"`);
        changed = true;
        return '';
      }
      return match;
    });

    nextText = nextText.replace(URL_REGEX, (match) => {
      const norm = match
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/^www\./, '')
        .replace(/[.,;!?]+$/, '');
      if (!promptUrls.has(norm)) {
        hallucinationsRemoved.push(`Stripped hallucinated URL "${match.trim()}" from "${txt.name || txt.id}"`);
        changed = true;
        return '';
      }
      return match;
    });

    if (changed) {
      nextText = nextText
        .replace(/\s*[|•·]\s*(?=[|•·]|$)/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      return { ...txt, text: nextText || txt.text };
    }
    return txt;
  });

  // 2. Verify every prompt fact exists in at least one text layer; repair any missing facts cleanly
  const corpus = () =>
    workingLayers
      .filter((l): l is TextLayer => l.type === 'text')
      .map((l) => l.text || '')
      .join(' ')
      .toLowerCase();

  const missing: PromptFactItem[] = [];
  const currentCorpus = corpus();
  for (const fact of checklist) {
    const cleanDigits = fact.value.replace(/\D/g, '');
    const present =
      currentCorpus.includes(fact.normalized) ||
      (fact.kind === 'phone' && cleanDigits.length >= 7 && currentCorpus.replace(/\D/g, '').includes(cleanDigits));
    if (!present) {
      missing.push(fact);
    }
  }

  const missingRepaired: string[] = [];
  if (missing.length > 0) {
    const textLayers = workingLayers
      .filter((l): l is TextLayer => l.type === 'text')
      .sort((a, b) => (a.fontSize || 0) - (b.fontSize || 0));

    const maxFont = textLayers.reduce((m, l) => Math.max(m, l.fontSize || 0), 0);
    // Prefer appending missing metadata facts onto a non-headline, non-CTA supporting text layer
    const nonHeadlineSupport = textLayers.filter(
      (l) =>
        !/\b(headline|title|hero|masthead|cta|button|btn)\b/i.test(l.name || '') &&
        (l.fontSize || 0) < Math.max(44, maxFont * 0.72)
    );
    const targetSupport =
      nonHeadlineSupport.find((l) =>
        /(subhead|subtitle|body|footer|details|info|date|venue|caption)/i.test(l.name || '')
      ) || nonHeadlineSupport[0];

    if (targetSupport) {
      const existingLower = (targetSupport.text || '').toLowerCase();
      const additions = missing.map((m) => m.value).filter((val) => !existingLower.includes(val.toLowerCase()));
      if (additions.length > 0) {
        workingLayers = workingLayers.map((l) => {
          if (l.id !== targetSupport.id || l.type !== 'text') {
            return l;
          }
          const existing = (l as TextLayer).text.trim();
          const joined = existing ? `${existing}  |  ${additions.join('  |  ')}` : additions.join('  |  ');
          return { ...l, text: joined };
        });
        missingRepaired.push(...additions);
      }
    }
  }

  const verifiedCorpus = corpus();
  let verifiedCount = 0;
  for (const fact of checklist) {
    const cleanDigits = fact.value.replace(/\D/g, '');
    if (
      verifiedCorpus.includes(fact.normalized) ||
      (fact.kind === 'phone' && cleanDigits.length >= 7 && verifiedCorpus.replace(/\D/g, '').includes(cleanDigits))
    ) {
      verifiedCount++;
    }
  }

  return {
    layers: workingLayers,
    checklist,
    verifiedCount,
    missingRepaired,
    hallucinationsRemoved,
    passed: verifiedCount === checklist.length && hallucinationsRemoved.length === 0,
  };
}

// ─── #1 Copy Distillation (Never Paste the User's Prompt) ─────────────────────

const CONVERSATIONAL_PREFIX_RE =
  /^(?:please\s+|can you\s+|could you\s+|i want you to\s+|i need\s+|help me\s+)?(?:make|create|design|generate|build|craft|do|produce)\s+(?:a|an|me\s+a|me\s+an|some)?\s*(?:poster|flyer|banner|ad|instagram\s+post|reel|story|thumbnail|cover|card|graphic|campaign|deck|design|visual)\s+(?:for|about|promoting|advertising)?\s*/i;

export function looksLikeRawConversationalPrompt(text: string, userPrompt: string): boolean {
  const cleanText = (text || '').trim().toLowerCase();
  const cleanPrompt = (userPrompt || '').trim().toLowerCase();
  if (!cleanText) {
    return false;
  }
  if (CONVERSATIONAL_PREFIX_RE.test(cleanText)) {
    return true;
  }
  if (/\b(make a poster|design a flyer|create a banner|for my|make me a)\b/i.test(cleanText)) {
    return true;
  }
  const promptWords = cleanPrompt.split(/\s+/).filter((w) => w.length > 2);
  const textWords = cleanText.split(/\s+/).filter((w) => w.length > 2);
  if (promptWords.length >= 6 && textWords.length >= 6) {
    const overlap = textWords.filter((w) => promptWords.includes(w)).length / textWords.length;
    if (overlap >= 0.8 && CONVERSATIONAL_PREFIX_RE.test(cleanPrompt)) {
      return true;
    }
  }
  return false;
}

export function distillPromptToAgencyCopy(prompt: string, explicitTone?: ToneOfVoiceProfile): DistilledAgencyCopy {
  const cleanPrompt = stripInternalPromptDirectives(prompt);
  const tone = explicitTone || calibrateToneOfVoice(cleanPrompt);
  const facts = extractPromptFactChecklist(cleanPrompt);
  const wasConversationalPrompt = CONVERSATIONAL_PREFIX_RE.test(cleanPrompt.trim());

  const stripped = cleanPrompt
    .trim()
    .replace(CONVERSATIONAL_PREFIX_RE, '')
    .replace(/^my\s+/i, '')
    .trim();
  const lower = stripped.toLowerCase();

  const discountFact = facts.find((f) => f.kind === 'discount')?.value;
  const priceFact = facts.find((f) => f.kind === 'price')?.value;
  const dateFact = facts.find((f) => f.kind === 'date')?.value;
  const venueFact = facts.find((f) => f.kind === 'venue')?.value;
  // Never promote a short numeric stat/fee (e.g. "0.4% FX Fee", "140+ Currencies") or CTA ("OPEN BUSINESS ACCOUNT") to primary headline
  const isMetricOrCtaQuote = (q: string): boolean =>
    /^\d/.test(q.trim()) ||
    /\b(fee|fx|apr|off|discount|currencies|countries|users|ms|sec|hours?|min)\b/i.test(q) ||
    /^(?:shop|buy|open|get|order|start|sign|book|learn|join|reserve|claim|discover|explore|visit)\b/i.test(q.trim());
  const quoteFact = facts.find((f) => f.kind === 'quote' && !isMetricOrCtaQuote(f.value))?.value;

  const cityMatch = cleanPrompt.match(
    /\b(Lagos|Abuja|London|Paris|Milan|Tokyo|Kyoto|Dubai|New York|Accra|Nairobi)(?:,\s*(Nigeria|Ghana|Kenya|South Africa|UK|United Kingdom|USA|United States|UAE|France|Italy|Japan|Canada))?\b/i
  );
  const cityRaw = cityMatch ? (cityMatch[2] ? `${cityMatch[1]}, ${cityMatch[2]}` : cityMatch[1]) : venueFact || '';
  const city = cityRaw ? cityRaw.toUpperCase() : '';

  // Build agency-grade eyebrow (2-4 words)
  let eyebrow = 'STUDIO EDITION';
  if (city && /\b(summit|conference|symposium|expo|forum|exhibition|congress)\b/i.test(lower)) {
    eyebrow = dateFact ? `${city} · ${dateFact.toUpperCase()}` : city;
  } else if (city && /\b(weekend|drop|sale|launch|festival|night|pop-?up)\b/i.test(lower)) {
    const eventWord = (
      lower.match(/\b(weekend|drop|sale|launch|festival|night|pop-?up)\b/i)?.[1] || 'DROP'
    ).toUpperCase();
    eyebrow = `${city} ${eventWord} DROP`.replace(/DROP DROP/, 'DROP');
  } else if (city) {
    eyebrow = dateFact ? `${city} · ${dateFact.toUpperCase()}` : `${city} EDITION`;
  } else if (dateFact) {
    eyebrow = dateFact.toUpperCase();
  } else if (tone.category === 'luxury') {
    eyebrow = 'PRIVATE COLLECTION';
  } else if (tone.category === 'qsr_promo') {
    eyebrow = discountFact ? `LIMITED OFFER · ${discountFact.toUpperCase()}` : 'LIMITED TIME DROP';
  } else if (tone.category === 'saas_fintech') {
    eyebrow = 'BUILT FOR MODERN TEAMS';
  } else if (tone.category === 'cultural_event') {
    eyebrow = 'LIVE CULTURAL EXPERIENCE';
  }

  // Build punchy 2-4 word display headline (never pasting raw conversational instructions)
  let headline = quoteFact ? quoteFact.toUpperCase() : '';
  if (!headline) {
    if (/\b(sneaker|shoe|footwear|kicks)\b/i.test(lower)) {
      headline = tone.category === 'qsr_promo' ? 'STEP INTO THE ARCHIVE' : 'FORM IN MOTION';
    } else if (/\b(perfume|oud|fragrance|scent)\b/i.test(lower)) {
      headline = 'SCENT OF STILLNESS';
    } else if (/\b(coffee|espresso|roast|cafe|matcha)\b/i.test(lower)) {
      headline = 'CRAFTED BY RITUAL';
    } else if (/\b(burger|pizza|grill|food|restaurant|suya)\b/i.test(lower)) {
      headline = 'FIRE ON THE GRILL';
    } else if (/\b(watch|timepiece|horology)\b/i.test(lower)) {
      headline = 'PRECISION IN GOLD';
    } else if (/\b(concert|afrobeat|detty|party|nightlife|festival)\b/i.test(lower)) {
      headline = city ? `${city} AFTER DARK` : 'SOUND AFTER DARK';
    } else if (/\b(saas|fintech|wallet|payment|ai|app|software)\b/i.test(lower)) {
      headline = 'MOVE FASTER TOGETHER';
    } else if (/\b(real estate|villa|apartment|penthouse|property)\b/i.test(lower)) {
      headline = 'ARCHITECTURE OF CALM';
    } else {
      // Distill top 3 meaningful subject nouns from stripped prompt
      const stopWords = new Set([
        'make',
        'create',
        'design',
        'poster',
        'flyer',
        'banner',
        'for',
        'my',
        'our',
        'the',
        'and',
        'with',
        'that',
        'this',
        'from',
        'into',
        'about',
        'in',
        'on',
        'at',
        'of',
        'to',
        'a',
        'an',
        'sale',
        'event',
      ]);
      const tokens = stripped
        .replace(/[^a-zA-Z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2 && !stopWords.has(w.toLowerCase()))
        .slice(0, 3);
      headline = tokens.length >= 2 ? tokens.join(' ').toUpperCase() : 'THE NEW STANDARD';
    }
  }

  // Build subhead preserving explicit user facts (prefer full "City, Country" over bare city venueFact)
  const resolvedLocation =
    cityRaw && cityRaw.includes(',')
      ? venueFact && !cityRaw.toLowerCase().startsWith(venueFact.toLowerCase())
        ? `${venueFact} · ${cityRaw}`
        : cityRaw
      : venueFact || cityRaw || undefined;
  const factParts = [discountFact, priceFact, dateFact, resolvedLocation].filter(Boolean);
  const subhead =
    factParts.length > 0
      ? factParts.join(' · ')
      : tone.category === 'luxury'
        ? 'Curated in small quantities with unmistakable craft.'
        : tone.category === 'qsr_promo'
          ? 'Limited release available this weekend only.'
          : tone.category === 'saas_fintech'
            ? 'Streamline operations and ship with zero friction.'
            : 'Designed for people who notice every detail.';

  // Build calibrated CTA
  let cta = tone.defaultCta;
  if (discountFact) {
    cta = `SHOP ${discountFact.toUpperCase()}${/off/i.test(discountFact) ? '' : ' OFF'}`;
  } else if (priceFact && tone.category === 'qsr_promo') {
    cta = `ORDER FROM ${priceFact.toUpperCase()}`;
  }

  return {
    eyebrow,
    headline,
    subhead,
    cta,
    tone,
    wasConversationalPrompt,
  };
}

export function sanitizeRawPromptHeadlines(
  layers: Layer[],
  prompt: string,
  distilled?: DistilledAgencyCopy
): { layers: Layer[]; replacedRawPrompt: boolean; adjustments: string[] } {
  const cleanPrompt = stripInternalPromptDirectives(prompt);
  const copy = distilled || distillPromptToAgencyCopy(cleanPrompt);
  const textLayers = layers
    .filter((l): l is TextLayer => l.type === 'text')
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));

  const primaryHeadline = textLayers[0];
  if (!primaryHeadline || !looksLikeRawConversationalPrompt(primaryHeadline.text, cleanPrompt)) {
    return { layers, replacedRawPrompt: false, adjustments: [] };
  }

  // Never replace an already clean, short editorial headline with a numeric fee/metric token
  if (/^\d/.test(copy.headline.trim()) || /\b(fee|fx|apr)\b/i.test(copy.headline)) {
    return { layers, replacedRawPrompt: false, adjustments: [] };
  }

  const nextLayers = layers.map((layer) => {
    if (layer.id === primaryHeadline.id && layer.type === 'text') {
      return { ...layer, text: copy.headline };
    }
    return layer;
  });

  return {
    layers: nextLayers,
    replacedRawPrompt: true,
    adjustments: [
      `Copy distillation replaced raw prompt headline with agency copy "${copy.headline}" (tone: ${copy.tone.label})`,
    ],
  };
}

// ─── #3 Strict Opt-In Brand Kit Reasoning ─────────────────────────────────────

export function resolveOptInBrandKit(options: {
  brandKits?: BrandKit[] | null;
  activeBrandKitId?: string | null;
  useBrandInPrompts?: boolean;
  explicitMentionedBrandKitId?: string | null;
}): BrandKit | null {
  const kits = options.brandKits || [];
  if (options.explicitMentionedBrandKitId) {
    return kits.find((k) => k.id === options.explicitMentionedBrandKitId) || null;
  }
  if (!options.activeBrandKitId || options.useBrandInPrompts === false) {
    return null;
  }
  return kits.find((k) => k.id === options.activeBrandKitId) || null;
}

export function formatBrandKitApplicationExplanation(
  brandKit: BrandKit | null | undefined,
  details?: { ctaColor?: string; headlineFont?: string; bodyFont?: string; surfaceColor?: string }
): string {
  if (!brandKit) {
    return '';
  }
  const primary = details?.ctaColor || brandKit.colors?.[0];
  const heading = details?.headlineFont || brandKit.fonts?.[0];
  const body = details?.bodyFont || brandKit.fonts?.[1];

  const parts: string[] = [];
  if (primary) {
    parts.push(`used your primary ${primary} for the CTA/accent`);
  }
  if (heading) {
    parts.push(`${heading} for the headline`);
  }
  if (body && body !== heading) {
    parts.push(`${body} for supporting copy`);
  }

  if (parts.length === 0) {
    return `Applied active "${brandKit.name}" Brand Kit guardrails.`;
  }
  return `Applied "${brandKit.name}" Brand Kit: ${parts.join(' and ')}.`;
}

// #4 Persistent Taste Memory Across Sessions (Local + Account Cloud Sync)

const TASTE_MEMORY_STORAGE_KEY = 'kreathief_taste_memory_v1';
const CLOUD_TASTE_MEMORY_META_KEY = 'kreathief_taste_memory';
let inMemoryTasteCache: PersistentTasteMemory | null = null;
let hasLoadedFromStorage = false;
let lastCloudSyncedSignature: string | null = null;
let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null;

function computeTasteSignature(memory: PersistentTasteMemory | null): string {
  if (!memory) {
    return 'null';
  }
  return JSON.stringify({
    bg: memory.backgroundPreference || null,
    l: memory.preferredLayouts,
    f: memory.preferredFonts,
    d: memory.dislikedStyles,
    a: memory.approvedDirections,
    n: memory.notes,
  });
}

function createEmptyTasteMemory(): PersistentTasteMemory {
  return {
    version: 1,
    updatedAt: Date.now(),
    preferredLayouts: [],
    preferredFonts: [],
    dislikedStyles: [],
    approvedDirections: [],
    notes: [],
  };
}

function dedupeCap(items: string[], max: number = 8): string[] {
  return Array.from(new Set(items.map((s) => s.trim()).filter(Boolean))).slice(-max);
}

function estimateHexLuminance(hex?: string | null): number | null {
  if (!hex || typeof hex !== 'string') {
    return null;
  }
  const cleaned = hex.trim().replace(/^#/, '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-f]{6}$/i.test(full)) {
    return null;
  }
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function normalizeTasteMemory(raw: Partial<PersistentTasteMemory> | null | undefined): PersistentTasteMemory {
  const base = createEmptyTasteMemory();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  return {
    version: 1,
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
    backgroundPreference:
      raw.backgroundPreference === 'dark' || raw.backgroundPreference === 'light'
        ? raw.backgroundPreference
        : undefined,
    preferredLayouts: dedupeCap(Array.isArray(raw.preferredLayouts) ? raw.preferredLayouts : []),
    preferredFonts: dedupeCap(Array.isArray(raw.preferredFonts) ? raw.preferredFonts : []),
    dislikedStyles: dedupeCap(Array.isArray(raw.dislikedStyles) ? raw.dislikedStyles : [], 12),
    approvedDirections: dedupeCap(Array.isArray(raw.approvedDirections) ? raw.approvedDirections : []),
    notes: dedupeCap(Array.isArray(raw.notes) ? raw.notes : [], 10),
  };
}

function scheduleCloudTasteSync(memory: PersistentTasteMemory | null): void {
  const isTest = typeof process !== 'undefined' && (process.env?.NODE_ENV === 'test' || Boolean(process.env?.VITEST));
  if (isTest || typeof window === 'undefined') {
    return;
  }
  if (cloudSyncTimer) {
    clearTimeout(cloudSyncTimer);
  }
  cloudSyncTimer = setTimeout(() => {
    cloudSyncTimer = null;
    void syncTasteMemoryToCloud(memory);
  }, 1500);
}

export function mergePersistentTasteMemory(
  local: PersistentTasteMemory,
  remote: Partial<PersistentTasteMemory> | null | undefined
): PersistentTasteMemory {
  if (!remote || typeof remote !== 'object') {
    return normalizeTasteMemory(local);
  }
  const normLocal = normalizeTasteMemory(local);
  const normRemote = normalizeTasteMemory(remote);
  const remoteIsNewer = normRemote.updatedAt > normLocal.updatedAt;
  return {
    version: 1,
    updatedAt: Math.max(normLocal.updatedAt, normRemote.updatedAt),
    backgroundPreference: remoteIsNewer
      ? (normRemote.backgroundPreference ?? normLocal.backgroundPreference)
      : (normLocal.backgroundPreference ?? normRemote.backgroundPreference),
    preferredLayouts: dedupeCap([...normRemote.preferredLayouts, ...normLocal.preferredLayouts]),
    preferredFonts: dedupeCap([...normRemote.preferredFonts, ...normLocal.preferredFonts]),
    dislikedStyles: dedupeCap([...normRemote.dislikedStyles, ...normLocal.dislikedStyles], 12),
    approvedDirections: dedupeCap([...normRemote.approvedDirections, ...normLocal.approvedDirections]),
    notes: dedupeCap([...normRemote.notes, ...normLocal.notes], 10),
  };
}

export function loadPersistentTasteMemory(): PersistentTasteMemory {
  if (hasLoadedFromStorage && inMemoryTasteCache) {
    return {
      ...inMemoryTasteCache,
      preferredLayouts: [...inMemoryTasteCache.preferredLayouts],
      preferredFonts: [...inMemoryTasteCache.preferredFonts],
      dislikedStyles: [...inMemoryTasteCache.dislikedStyles],
      approvedDirections: [...inMemoryTasteCache.approvedDirections],
      notes: [...inMemoryTasteCache.notes],
    };
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(TASTE_MEMORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1) {
          inMemoryTasteCache = normalizeTasteMemory(parsed);
          hasLoadedFromStorage = true;
          return {
            ...inMemoryTasteCache,
            preferredLayouts: [...inMemoryTasteCache.preferredLayouts],
            preferredFonts: [...inMemoryTasteCache.preferredFonts],
            dislikedStyles: [...inMemoryTasteCache.dislikedStyles],
            approvedDirections: [...inMemoryTasteCache.approvedDirections],
            notes: [...inMemoryTasteCache.notes],
          };
        }
      }
      hasLoadedFromStorage = true;
    }
  } catch {
    // Ignore storage quota or SSR access issues
  }
  inMemoryTasteCache = inMemoryTasteCache ? { ...inMemoryTasteCache } : createEmptyTasteMemory();
  return {
    ...inMemoryTasteCache,
    preferredLayouts: [...inMemoryTasteCache.preferredLayouts],
    preferredFonts: [...inMemoryTasteCache.preferredFonts],
    dislikedStyles: [...inMemoryTasteCache.dislikedStyles],
    approvedDirections: [...inMemoryTasteCache.approvedDirections],
    notes: [...inMemoryTasteCache.notes],
  };
}

export function savePersistentTasteMemory(
  memory: PersistentTasteMemory,
  options?: { skipCloudSync?: boolean }
): PersistentTasteMemory {
  const clean = normalizeTasteMemory({ ...memory, updatedAt: Date.now() });
  inMemoryTasteCache = clean;
  hasLoadedFromStorage = true;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TASTE_MEMORY_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage write errors
  }
  if (!options?.skipCloudSync) {
    scheduleCloudTasteSync(clean);
  }
  return clean;
}

export function clearPersistentTasteMemory(options?: { skipCloudSync?: boolean }): void {
  inMemoryTasteCache = null;
  hasLoadedFromStorage = false;
  lastCloudSyncedSignature = null;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(TASTE_MEMORY_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
  if (!options?.skipCloudSync) {
    scheduleCloudTasteSync(null);
  }
}

export async function syncTasteMemoryToCloud(memory?: PersistentTasteMemory | null): Promise<boolean> {
  try {
    const payload = memory === undefined ? loadPersistentTasteMemory() : memory;
    const signature = computeTasteSignature(payload);
    if (signature === lastCloudSyncedSignature) {
      return true;
    }
    const { db: supabase } = await import('../lib/supabase/client');
    const auth = (supabase as any)?.auth;
    if (!auth || typeof auth.getUser !== 'function' || typeof auth.updateUser !== 'function') {
      return false;
    }
    const { data: userData } = await auth.getUser();
    if (!userData?.user?.id) {
      return false;
    }
    const { error } = await auth.updateUser({
      data: {
        [CLOUD_TASTE_MEMORY_META_KEY]: payload,
      },
    });
    if (!error) {
      lastCloudSyncedSignature = signature;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function hydrateTasteMemoryFromCloud(): Promise<PersistentTasteMemory> {
  const local = loadPersistentTasteMemory();
  try {
    const { db: supabase } = await import('../lib/supabase/client');
    const auth = (supabase as any)?.auth;
    if (!auth || typeof auth.getUser !== 'function') {
      return local;
    }
    if (typeof auth.getSession === 'function') {
      const { data: sessData } = await auth.getSession();
      if (!sessData?.session?.access_token) {
        return local;
      }
    }
    const { data: userData } = await auth.getUser();
    const remote = userData?.user?.user_metadata?.[CLOUD_TASTE_MEMORY_META_KEY];
    if (!remote || typeof remote !== 'object') {
      return local;
    }
    const merged = mergePersistentTasteMemory(local, remote as Partial<PersistentTasteMemory>);
    const saved = savePersistentTasteMemory(merged, { skipCloudSync: true });
    lastCloudSyncedSignature = computeTasteSignature(saved);
    return saved;
  } catch {
    return local;
  }
}

export interface TasteOutcomeInput {
  approvedDirection?: string;
  rejectedDirections?: string[];
  backgroundHex?: string;
  revertedSummary?: string;
}

export function recordTasteOutcome(outcome: TasteOutcomeInput): PersistentTasteMemory {
  const mem = loadPersistentTasteMemory();
  if (outcome.approvedDirection && outcome.approvedDirection.trim()) {
    mem.approvedDirections = dedupeCap([...mem.approvedDirections, outcome.approvedDirection.trim()]);
  }
  if (outcome.backgroundHex) {
    const lum = estimateHexLuminance(outcome.backgroundHex);
    if (lum !== null && lum < 0.25) {
      mem.backgroundPreference = 'dark';
    } else if (lum !== null && lum > 0.78) {
      mem.backgroundPreference = 'light';
    }
  }
  if (Array.isArray(outcome.rejectedDirections) && outcome.rejectedDirections.length > 0) {
    const rejectedNote = outcome.rejectedDirections
      .map((d) => d.trim())
      .filter(Boolean)
      .slice(0, 2);
    if (rejectedNote.length > 0 && outcome.approvedDirection) {
      mem.notes = dedupeCap(
        [...mem.notes, `Chose "${outcome.approvedDirection.trim()}" over ${rejectedNote.join(' / ')}`],
        10
      );
    }
  }
  if (outcome.revertedSummary && outcome.revertedSummary.trim()) {
    const snippet = outcome.revertedSummary.replace(/\s+/g, ' ').trim().slice(0, 90);
    mem.notes = dedupeCap([...mem.notes, `Recently reverted AI edit: "${snippet}"`], 10);
  }
  return savePersistentTasteMemory(mem);
}

export function addCustomTasteRule(rule: string, kind: 'prefer' | 'avoid'): PersistentTasteMemory {
  const clean = (rule || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const mem = loadPersistentTasteMemory();
  if (!clean) {
    return mem;
  }
  if (kind === 'avoid') {
    mem.dislikedStyles = dedupeCap([...mem.dislikedStyles, clean], 12);
  } else {
    mem.notes = dedupeCap([...mem.notes, clean], 10);
  }
  return savePersistentTasteMemory(mem);
}

export function removeTasteMemoryItem(
  field:
    | 'preferredLayouts'
    | 'preferredFonts'
    | 'dislikedStyles'
    | 'approvedDirections'
    | 'notes'
    | 'backgroundPreference',
  value?: string
): PersistentTasteMemory {
  const mem = loadPersistentTasteMemory();
  if (field === 'backgroundPreference') {
    mem.backgroundPreference = undefined;
  } else if (value) {
    mem[field] = (mem[field] || []).filter((item) => item !== value);
  }
  return savePersistentTasteMemory(mem);
}

export function recordTasteSignalFromPrompt(prompt: string, approvedDirection?: string): PersistentTasteMemory {
  const mem = loadPersistentTasteMemory();
  const lower = (prompt || '').toLowerCase();

  // Background polarity signals
  if (/\b(dark obsidian|dark mode|dark background|noir|black background|moody dark|prefers? dark)\b/.test(lower)) {
    mem.backgroundPreference = 'dark';
    mem.notes = dedupeCap([...mem.notes, 'Prefers dark obsidian backgrounds']);
  } else if (/\b(bright white|light editorial|cream paper|off-white background|prefers? light)\b/.test(lower)) {
    mem.backgroundPreference = 'light';
    mem.notes = dedupeCap([...mem.notes, 'Prefers light editorial backgrounds']);
  }

  // Layout affinity signals
  if (/\b(swiss|minimalist grid|clean grid|bauhaus)\b/.test(lower)) {
    mem.preferredLayouts = dedupeCap([...mem.preferredLayouts, 'Swiss minimal grid']);
  }
  if (/\b(editorial photo|magazine cover|full-bleed)\b/.test(lower)) {
    mem.preferredLayouts = dedupeCap([...mem.preferredLayouts, 'Full-bleed editorial photo']);
  }
  if (/\b(kinetic poster|brutalist poster|bold poster)\b/.test(lower)) {
    mem.preferredLayouts = dedupeCap([...mem.preferredLayouts, 'Bold kinetic poster']);
  }

  // Typography & style dislikes ("no script fonts", "dislike neon", "avoid cursive", "hate pink")
  const dislikePatterns: Array<[RegExp, string]> = [
    [
      /\b(?:no|avoid|hate|dislike|don't\s+use|never\s+use)\s+(?:script|cursive|handwritten)\s*(?:fonts?)?\b/,
      'Dislikes script/cursive fonts',
    ],
    [/\b(?:no|avoid|hate|dislike|don't\s+use|never\s+use)\s+neon\b/, 'Dislikes neon accents'],
    [
      /\b(?:no|avoid|hate|dislike|don't\s+use|never\s+use)\s+(?:cheesy|stock|cliche|cliché)\b/,
      'Dislikes stock cliches',
    ],
    [
      /\b(?:no|avoid|hate|dislike|don't\s+use|never\s+use)\s+(?:purple|pink|magenta|rainbow)\b/,
      'Avoids purple/pink/rainbow palettes',
    ],
    [
      /\b(?:no|avoid|hate|dislike|don't\s+use|never\s+use)\s+(?:clutter|busy|crowded)\b/,
      'Prefers uncluttered negative space',
    ],
  ];
  for (const [rx, label] of dislikePatterns) {
    if (rx.test(lower)) {
      mem.dislikedStyles = dedupeCap([...mem.dislikedStyles, label], 12);
    }
  }

  // Font preferences
  if (/\b(serif headline|editorial serif|playfair|cormorant|fraunces)\b/.test(lower)) {
    mem.preferredFonts = dedupeCap([...mem.preferredFonts, 'High-contrast editorial serif']);
  }
  if (/\b(monospace|mono font|jetbrains|ibm plex mono)\b/.test(lower)) {
    mem.preferredFonts = dedupeCap([...mem.preferredFonts, 'Clean monospace accents']);
  }

  if (approvedDirection) {
    mem.approvedDirections = dedupeCap([...mem.approvedDirections, approvedDirection]);
  }

  return savePersistentTasteMemory(mem);
}

export function formatTasteMemoryDirective(memory?: PersistentTasteMemory): string {
  const mem = memory || loadPersistentTasteMemory();
  const lines: string[] = [];
  if (mem.backgroundPreference) {
    lines.push(
      `- Background bias: user historically favors ${mem.backgroundPreference === 'dark' ? 'dark obsidian / moody' : 'light ivory / paper'} grounds unless this brief asks otherwise.`
    );
  }
  if (mem.preferredLayouts.length > 0) {
    lines.push(`- Favored layout languages: ${mem.preferredLayouts.join(', ')}.`);
  }
  if (mem.preferredFonts.length > 0) {
    lines.push(`- Typography affinity: ${mem.preferredFonts.join(', ')}.`);
  }
  if (mem.dislikedStyles.length > 0) {
    lines.push(`- PERSISTENT DISLIKES (DO NOT VIOLATE): ${mem.dislikedStyles.join(' | ')}.`);
  }
  if (mem.approvedDirections.length > 0) {
    lines.push(`- Previously approved directions: ${mem.approvedDirections.slice(-3).join(', ')}.`);
  }
  if (mem.notes.length > 0) {
    lines.push(`- Learned rules & recent feedback: ${mem.notes.slice(-4).join(' | ')}.`);
  }
  if (lines.length === 0) {
    return '';
  }
  return `PERSISTENT USER TASTE MEMORY (silently bias art direction toward these learned preferences):\n${lines.join('\n')}`;
}

// ─── #5 Cultural & Regional Visual Fluency ────────────────────────────────────

export function detectCulturalVisualContext(prompt: string): CulturalVisualContext {
  const lower = (prompt || '').toLowerCase();

  if (
    /\b(lagos|detty december|afrobeat|afrobeats|abuja|lekki|victoria island|vi\b|naija|nigeria|nigerian|africa|african|pan-african|yoruba|pidgin|accra|ghana|kenya|nairobi|johannesburg|cape town|kigali|rwanda|suya|amapiano|jollof|₦|naira|mtn|airtel|flutterwave|paystack|jumia|interswitch|moniepoint|m-pesa|mpesa|dangote|dstv)\b/.test(
      lower
    )
  ) {
    return {
      regionId: 'lagos-west-africa',
      label: 'Lagos & West African Contemporary Culture',
      visualCues: [
        'Kinetic direct-flash editorial photography and warm golden-hour rim light',
        'Confident contemporary urban luxury (deep obsidian, warm amber, terracotta, emerald, chalk)',
        'High-craft cultural typography with rhythmic scale contrast',
      ],
      antiCliches: [
        'No generic safari wildlife silhouettes or crude stock tribal borders',
        'No cluttered 2000s flyer rainbow gradients',
      ],
      directive:
        'Channel contemporary Lagos / West African visual fluency: magnetic urban energy, editorial direct-flash photography, rich warm-gold/obsidian or architectural color discipline, zero stock cliches.',
    };
  }

  if (
    /\b(tokyo|kyoto|japan|japanese|matcha|omakase|ramen|izakaya|wabi-sabi|sake|zen|minimalist packaging|shibuya|osaka)\b/.test(
      lower
    )
  ) {
    return {
      regionId: 'japanese-minimal',
      label: 'Japanese Minimalist & Tactile Packaging',
      visualCues: [
        'Intentional Ma negative space (40%+ open paper/stone breathing room)',
        'Tactile washi paper grain, ceramic/wood tones, single restrained vermilion seal accent',
        'Crisp grid alignment with subtle vertical or tabular micro-labels',
      ],
      antiCliches: ['No cartoonish rising sun bursts or stereotypical chopstick/dragon clipart'],
      directive:
        'Channel Japanese minimalist packaging craft: generous Ma negative space, tactile warm paper/stone neutrality, crisp hairline grid, single restrained vermilion or indigo accent, zero tourist cliches.',
    };
  }

  if (
    /\b(paris|milan|geneva|london|atelier|maison|haute couture|champagne|bordeaux|riviera|european luxury|italian leather|swiss watch)\b/.test(
      lower
    )
  ) {
    return {
      regionId: 'european-luxury',
      label: 'European Luxury & Atelier Editorial',
      visualCues: [
        'High-contrast editorial serif paired with calm geometric sans',
        'Gallery-grade monochrome or warm alabaster/espresso palette with museum whitespace',
        'Sculptural chiaroscuro product lighting and restrained edition numbering',
      ],
      antiCliches: ['No garish fake 3D chrome gold bevels or Eiffel Tower clipart'],
      directive:
        'Channel European luxury editorial poise: high-contrast serif headlines, 38%+ breathing room, chiaroscuro lighting, understated metallic or ivory tonal restraint.',
    };
  }

  if (
    /\b(silicon valley|us saas|yc|series a|product hunt|keynote|launch deck|developer tool|cloud platform|fintech app|ai startup)\b/.test(
      lower
    )
  ) {
    return {
      regionId: 'us-saas-launch',
      label: 'US SaaS & Modern Product Launch',
      visualCues: [
        'Obsidian & chalk architectural surface system with hairline 1px borders',
        'Precision grotesk display paired with monospace technical metrics',
        'Clean bento grid structure and crisp single-accent CTA',
      ],
      antiCliches: ['No generic glowing blue brain illustrations or messy purple-cyan rainbow meshes'],
      directive:
        'Channel modern US SaaS launch craft: obsidian-and-chalk precision, hairline grid discipline, sharp benefit-led copy, and zero cliché glowing AI brain art.',
    };
  }

  if (/\b(dubai|riyadh|doha|arabic|ramadan|eid|souk|arabian|mena|uae|saudi)\b/.test(lower)) {
    return {
      regionId: 'mena-modern',
      label: 'Modern MENA Architectural Luxury',
      visualCues: [
        'Sculptural sandstone, deep obsidian, and restrained brushed brass accents',
        'Contemporary geometric rhythm with clean architectural shadows',
        'Native RTL-aware typography when Arabic script is present',
      ],
      antiCliches: ['No generic Aladdin lamp clipart or overly ornate low-contrast filigree'],
      directive:
        'Channel modern MENA architectural elegance: sculptural desert-stone and obsidian contrast, contemporary geometric restraint, and native Arabic script care when applicable.',
    };
  }

  return {
    regionId: 'global-studio',
    label: 'Global Contemporary Studio',
    visualCues: [
      'Disciplined Swiss/editorial hierarchy with strong focal clarity',
      'Cohesive 60-30-10 color architecture',
    ],
    antiCliches: ['No generic template clipart or stock filler'],
    directive:
      'Channel contemporary international studio standards: authentic subject-driven art direction, crisp typographic hierarchy, and zero stock cliches.',
  };
}

// ─── #6 Multi-Language & Script-Safe Typography ───────────────────────────────

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F]/;
const YORUBA_CHAR_RE = /(?:[ẹọṣẸỌṢ]|\u0323|\u0300|\u0301)/;
const FRENCH_SPANISH_CHAR_RE = /[àâæçéèêëîïôœùûüÿñáíóú¿¡]/i;

const ASCII_ONLY_DISPLAY_FONTS = new Set([
  'bebas neue',
  'anton',
  'orbitron',
  'bungee',
  'poiret one',
  'cinzel',
  'kreathief023',
]);

export function detectLanguageAndScript(promptOrText: string): LanguageScriptProfile {
  const lower = (promptOrText || '').toLowerCase();

  if (ARABIC_CHAR_RE.test(promptOrText) || /\b(arabic|in arabic|translate to arabic|عربي)\b/i.test(lower)) {
    return {
      language: 'ar',
      label: 'Arabic (RTL)',
      direction: 'rtl',
      requiresDiacritics: true,
      safeHeadingFont: 'Cairo',
      safeBodyFont: 'IBM Plex Sans Arabic',
      safeAccentFont: 'Cairo',
      expansionFactor: 1.15,
    };
  }

  if (
    YORUBA_CHAR_RE.test(promptOrText) ||
    /\b(yoruba|yorùbá|in yoruba|translate to yoruba|ẹ káàbọ̀|ọjà)\b/i.test(lower)
  ) {
    return {
      language: 'yo',
      label: 'Yoruba (Diacritic & Subdot Safe)',
      direction: 'ltr',
      requiresDiacritics: true,
      safeHeadingFont: 'Plus Jakarta Sans',
      safeBodyFont: 'Noto Sans',
      safeAccentFont: 'Noto Sans',
      expansionFactor: 1.22,
    };
  }

  if (
    /\b(french|français|francais|en français|in french|translate to french)\b/i.test(lower) ||
    (/\b(bonjour|édition|nouvelle|collection|livraison|gratuit|chez|aujourd'hui)\b/i.test(lower) &&
      FRENCH_SPANISH_CHAR_RE.test(promptOrText))
  ) {
    return {
      language: 'fr',
      label: 'French (Latin-Extended Diacritic Safe)',
      direction: 'ltr',
      requiresDiacritics: true,
      safeHeadingFont: 'Fraunces',
      safeBodyFont: 'Plus Jakarta Sans',
      safeAccentFont: 'IBM Plex Mono',
      expansionFactor: 1.24,
    };
  }

  if (
    /\b(spanish|español|espanol|en español|in spanish|translate to spanish)\b/i.test(lower) ||
    /[ñ¿¡]/.test(promptOrText) ||
    /\b(oferta|edición|nuevo|compra|gratis|descuento)\b/i.test(lower)
  ) {
    return {
      language: 'es',
      label: 'Spanish (Latin-Extended Diacritic Safe)',
      direction: 'ltr',
      requiresDiacritics: true,
      safeHeadingFont: 'Fraunces',
      safeBodyFont: 'Plus Jakarta Sans',
      safeAccentFont: 'IBM Plex Mono',
      expansionFactor: 1.24,
    };
  }

  if (/\b(pidgin|naija pidgin|in pidgin|wahala|abeg|no dull|chop life|sharp sharp|beta)\b/i.test(lower)) {
    return {
      language: 'pcm',
      label: 'Nigerian Pidgin',
      direction: 'ltr',
      requiresDiacritics: false,
      safeHeadingFont: 'Syne',
      safeBodyFont: 'Plus Jakarta Sans',
      safeAccentFont: 'JetBrains Mono',
      expansionFactor: 1.12,
    };
  }

  return {
    language: 'en',
    label: 'English (Latin)',
    direction: 'ltr',
    requiresDiacritics: false,
    safeHeadingFont: 'Fraunces',
    safeBodyFont: 'Plus Jakarta Sans',
    safeAccentFont: 'JetBrains Mono',
    expansionFactor: 1.0,
  };
}

export function enforceScriptSafeTypography(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  prompt: string
): { layers: Layer[]; profile: LanguageScriptProfile; adjustedCount: number; adjustments: string[] } {
  const allText = layers
    .filter((l): l is TextLayer => l.type === 'text')
    .map((l) => l.text || '')
    .join(' ');
  const profile = detectLanguageAndScript(`${prompt} ${allText}`);

  if (profile.language === 'en') {
    return { layers, profile, adjustedCount: 0, adjustments: [] };
  }

  const cw = canvasSize.width || 1080;
  const marginX = Math.round(cw * 0.06);
  let adjustedCount = 0;
  const adjustments: string[] = [];

  const nextLayers = layers.map((layer) => {
    if (layer.type !== 'text') {
      return layer;
    }
    const txt = layer as TextLayer;
    const isDisplay = (txt.fontSize || 24) >= 44;
    const currentFontLower = (txt.fontFamily || '').toLowerCase();
    let nextFont = txt.fontFamily;
    let nextAlign = txt.textAlign;
    let nextWidth = txt.width || Math.round(cw * 0.6);
    let nextHeight = txt.height || Math.round((txt.fontSize || 24) * 1.4);
    let nextFontSize = txt.fontSize || 24;
    let changed = false;

    // 1. Arabic RTL script enforcement
    if (profile.language === 'ar') {
      if (!/cairo|arabic|noto sans arabic|tajawal|amiri/i.test(currentFontLower)) {
        nextFont = isDisplay ? profile.safeHeadingFont : profile.safeBodyFont;
        changed = true;
      }
      if (nextAlign === 'left') {
        nextAlign = 'right';
        changed = true;
      }
    }

    // 2. Yoruba subdot + tonal diacritic font safety
    if (profile.language === 'yo') {
      if (!/noto sans|plus jakarta sans|inter|ibm plex sans/i.test(currentFontLower)) {
        nextFont = isDisplay ? profile.safeHeadingFont : profile.safeBodyFont;
        changed = true;
      }
    }

    // 3. French / Spanish diacritic safety (swap out ASCII-only display fonts)
    if ((profile.language === 'fr' || profile.language === 'es') && ASCII_ONLY_DISPLAY_FONTS.has(currentFontLower)) {
      nextFont = isDisplay ? profile.safeHeadingFont : profile.safeBodyFont;
      changed = true;
    }

    // 4. Re-fit text box for longer translated strings so copy never overflows
    const charCount = (txt.text || '').length;
    const avgCharWidth = nextFontSize * 0.56;
    const estimatedSingleLineWidth = charCount * avgCharWidth;
    const estimatedLines = Math.max(1, Math.ceil(estimatedSingleLineWidth / Math.max(60, nextWidth)));
    const neededHeight = Math.ceil(estimatedLines * nextFontSize * (txt.lineHeight || 1.25) * 1.12);

    if (neededHeight > nextHeight) {
      // First try widening the box within canvas margins
      const maxWidth = cw - marginX * 2;
      if (nextWidth < maxWidth && profile.expansionFactor > 1) {
        nextWidth = Math.min(maxWidth, Math.round(nextWidth * profile.expansionFactor));
      }
      const recomputedLines = Math.max(1, Math.ceil(estimatedSingleLineWidth / Math.max(60, nextWidth)));
      const recomputedHeight = Math.ceil(recomputedLines * nextFontSize * (txt.lineHeight || 1.25) * 1.12);
      if (recomputedHeight > nextHeight * 1.35 && nextFontSize > 18) {
        nextFontSize = Math.max(16, Math.round(nextFontSize * 0.88));
      }
      nextHeight = Math.max(
        nextHeight,
        Math.ceil(
          Math.max(1, Math.ceil((charCount * nextFontSize * 0.56) / Math.max(60, nextWidth))) *
            nextFontSize *
            (txt.lineHeight || 1.25) *
            1.12
        )
      );
      changed = true;
    }

    if (changed) {
      adjustedCount++;
      const clampedX = Math.max(marginX, Math.min(cw - marginX - nextWidth, txt.x || marginX));
      return {
        ...txt,
        fontFamily: nextFont,
        textAlign: nextAlign,
        x: Math.round(clampedX),
        width: Math.round(nextWidth),
        height: Math.round(nextHeight),
        fontSize: nextFontSize,
        ...(profile.direction === 'rtl' ? { direction: 'rtl' as const } : {}),
      } as TextLayer;
    }
    return txt;
  });

  if (adjustedCount > 0) {
    adjustments.push(
      `Script-safe typography (${profile.label}) verified and re-fitted ${adjustedCount} text layer(s) to prevent diacritic loss or translation overflow`
    );
  }

  return { layers: nextLayers, profile, adjustedCount, adjustments };
}

// ─── #7 Auto-Extract Brand DNA from Logo or URL ───────────────────────────────

export function extractBrandDnaFromInput(input: {
  brandName?: string;
  url?: string;
  brandDescription?: string;
  logoPixels?: Uint8ClampedArray;
  logoWidth?: number;
  logoHeight?: number;
}): ExtractedBrandDna {
  const description = input.brandDescription || '';
  const url = (input.url || '').trim();

  // Derive clean brand name from explicit input, URL hostname, or description
  let derivedName = (input.brandName || '').trim();
  if (!derivedName && url) {
    const host =
      url
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .split(/[/?#]/)[0] || '';
    const root = host.split('.')[0] || 'Studio Brand';
    derivedName = root.charAt(0).toUpperCase() + root.slice(1);
  }
  if (!derivedName) {
    derivedName = 'Inferred Brand DNA';
  }

  const combinedText = `${derivedName} ${url} ${description}`;
  const tone = calibrateToneOfVoice(combinedText);
  const pairing = selectContrastTypographyPairing(combinedText);

  let source: 'logo' | 'url' | 'description' = url ? 'url' : 'description';
  let primaryHex = '#E07A5F';
  let secondaryHex = '#1C1F29';
  let backgroundHex = '#0E1015';
  let inkHex = '#F6F5F0';

  if (input.logoPixels && input.logoWidth && input.logoHeight) {
    source = 'logo';
    const sampled = extractSampledPaletteFromPixels(input.logoPixels, input.logoWidth, input.logoHeight);
    primaryHex = sampled.accentHex;
    secondaryHex = sampled.surfaceHex;
    backgroundHex = sampled.dominantHex;
    inkHex = sampled.isDark ? '#F6F5F0' : '#0E1015';
  } else if (tone.category === 'luxury') {
    primaryHex = '#D4AF37';
    secondaryHex = '#1C1A17';
    backgroundHex = '#0D0C0A';
    inkHex = '#F7F4EC';
  } else if (tone.category === 'saas_fintech') {
    primaryHex = '#2563EB';
    secondaryHex = '#161B26';
    backgroundHex = '#0B0E14';
    inkHex = '#F8FAFC';
  } else if (tone.category === 'qsr_promo') {
    primaryHex = '#E63946';
    secondaryHex = '#1F1715';
    backgroundHex = '#110C0B';
    inkHex = '#FFFDF7';
  } else if (tone.category === 'cultural_event') {
    primaryHex = '#F59E0B';
    secondaryHex = '#1C1917';
    backgroundHex = '#0C0A09';
    inkHex = '#FAFAF9';
  } else {
    primaryHex = '#B45309';
    secondaryHex = '#E7E3D8';
    backgroundHex = '#F5F2EB';
    inkHex = '#121316';
  }

  const brandKit: BrandKit = {
    id: `temp_brand_dna_${derivedName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    name: derivedName,
    colors: [primaryHex, secondaryHex, backgroundHex, inkHex],
    fonts: [pairing.heading, pairing.body, pairing.accent || 'JetBrains Mono'],
    brandVoice: `${tone.label}: ${tone.cadence}`,
  };

  const rationale =
    source === 'logo'
      ? `Extracted Brand DNA for "${derivedName}" directly from uploaded logo pigments (${primaryHex} primary / ${backgroundHex} ground) paired with ${pairing.heading} + ${pairing.body} (${tone.label}).`
      : `Inferred temporary Brand DNA for "${derivedName}" from ${source === 'url' ? url : 'brand description'}: palette ${primaryHex} / ${backgroundHex}, fonts ${pairing.heading} + ${pairing.body}, tone ${tone.label}.`;

  return {
    brandKit,
    source,
    tone,
    rationale,
    temporary: true,
  };
}

// ─── #9 Smart Headline Length Adaptation ──────────────────────────────────────

export function adaptHeadlineLayoutForLength(
  layers: Layer[],
  canvasSize: { width: number; height: number }
): HeadlineLengthAdaptationResult {
  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1080;
  const minDim = Math.min(cw, ch);
  const textLayers = layers
    .filter((l): l is TextLayer => l.type === 'text')
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));

  const headline = textLayers[0];
  if (!headline) {
    return {
      layers,
      mode: 'editorial-display',
      wordCount: 0,
      appliedFontSize: 0,
      adjusted: false,
      adjustments: [],
    };
  }

  const cleanText = (headline.text || '').trim();
  const words = cleanText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const charCount = cleanText.length;

  let mode: 'giant-poster' | 'editorial-display' | 'structured-lockup';
  let targetFontSize: number;
  let targetLineHeight: number;
  let targetLetterSpacing: number;
  let targetWidth: number;

  if (wordCount <= 4 && charCount <= 26) {
    // Short 2-4 word display headline -> giant 120px+ poster scale on 1080px canvas
    mode = 'giant-poster';
    targetFontSize = Math.max(96, Math.min(148, Math.round(minDim * 0.118)));
    targetLineHeight = 0.94;
    targetLetterSpacing = -Math.max(2, Math.round(targetFontSize * 0.035));
    targetWidth = Math.min(
      Math.round(cw * 0.88),
      Math.max(headline.width || Math.round(cw * 0.78), Math.round(cw * 0.72))
    );
  } else if (wordCount <= 7 && charCount <= 48) {
    // Medium 5-7 word headline -> balanced editorial display
    mode = 'editorial-display';
    targetFontSize = Math.max(60, Math.min(88, Math.round(minDim * 0.072)));
    targetLineHeight = 1.04;
    targetLetterSpacing = -1.5;
    targetWidth = Math.min(
      Math.round(cw * 0.86),
      Math.max(headline.width || Math.round(cw * 0.78), Math.round(cw * 0.74))
    );
  } else {
    // Long 8+ word headline -> structured multi-line lockup so it never overflows
    mode = 'structured-lockup';
    targetFontSize = Math.max(38, Math.min(58, Math.round(minDim * 0.048)));
    targetLineHeight = 1.14;
    targetLetterSpacing = -0.5;
    targetWidth = Math.round(cw * 0.84);
  }

  const estLines = Math.max(1, Math.ceil((charCount * targetFontSize * 0.54) / Math.max(120, targetWidth)));
  const targetHeight = Math.min(
    Math.round(ch * 0.44),
    Math.max(Math.round(targetFontSize * 1.15), Math.ceil(estLines * targetFontSize * targetLineHeight * 1.08))
  );

  const marginX = Math.round(cw * 0.06);
  const clampedX = Math.max(marginX, Math.min(cw - marginX - targetWidth, headline.x || marginX));

  const nextLayers = layers.map((layer) => {
    if (layer.id !== headline.id || layer.type !== 'text') {
      return layer;
    }
    return {
      ...layer,
      fontSize: targetFontSize,
      lineHeight: targetLineHeight,
      letterSpacing: targetLetterSpacing,
      width: targetWidth,
      height: targetHeight,
      x: clampedX,
    };
  });

  const adjustments = [
    `Smart headline adaptation (${mode}): ${wordCount} word(s) sized to ${targetFontSize}px (${estLines} line lockup)`,
  ];

  return {
    layers: nextLayers,
    mode,
    wordCount,
    appliedFontSize: targetFontSize,
    adjusted: headline.fontSize !== targetFontSize || headline.width !== targetWidth,
    adjustments,
  };
}

// ─── #10 Copy A/B Alternative Suggestions ─────────────────────────────────────

export function generateCopyAbAlternatives(
  currentHeadline: string,
  prompt: string,
  explicitTone?: ToneOfVoiceProfile
): CopyQuickReply[] {
  const tone = explicitTone || calibrateToneOfVoice(prompt);
  const cleanCurrent = (currentHeadline || '').trim();
  const words = cleanCurrent.split(/\s+/).filter(Boolean);
  const coreSubject = (
    prompt.match(
      /\b(sneakers?|shoes?|perfume|oud|coffee|espresso|matcha|watches?|burgers?|afrobeats?|concert|app|platform|villa|studio|collection|drop|sale)\b/i
    )?.[1] ||
    words[words.length - 1] ||
    'EDITION'
  ).toUpperCase();

  const bolderText =
    tone.category === 'qsr_promo'
      ? `OWN THE ${coreSubject} NOW`
      : tone.category === 'saas_fintech'
        ? `BUILT TO OUTPACE`
        : `UNAPOLOGETICALLY ${coreSubject}`;

  const luxuryText = tone.category === 'luxury' ? `THE ART OF ${coreSubject}` : `ATELIER ${coreSubject}`;

  const shorterText = words.length > 2 ? words.slice(0, 2).join(' ').toUpperCase() : `${coreSubject} 01`;

  return [
    {
      label: `Bolder: "${bolderText}"`,
      prompt: `Replace the main headline text with "${bolderText}" and keep the current layout intact.`,
      variantText: bolderText,
      angle: 'bolder',
    },
    {
      label: `More Luxury: "${luxuryText}"`,
      prompt: `Replace the main headline text with "${luxuryText}" using refined editorial typography.`,
      variantText: luxuryText,
      angle: 'more-luxury',
    },
    {
      label: `Shorter: "${shorterText}"`,
      prompt: `Shorten the main headline text to "${shorterText}" and scale it up for poster impact.`,
      variantText: shorterText,
      angle: 'shorter',
    },
  ];
}

// ─── Unified Phase 3 Pipeline & LLM Directive ─────────────────────────────────

export function applyPhase3CopyAndBrandIntelligence(params: {
  layers: Layer[];
  canvasSize: { width: number; height: number };
  prompt: string;
  activeBrandKit?: BrandKit | null;
}): Phase3CopyBrandResult {
  const { canvasSize, activeBrandKit } = params;
  const prompt = stripInternalPromptDirectives(params.prompt);
  const feedback: string[] = [];

  // 1. #2 Tone-of-Voice Calibration + #5 Cultural & Regional Fluency
  const tone = calibrateToneOfVoice(prompt, activeBrandKit?.brandVoice);
  const culturalContext = detectCulturalVisualContext(prompt);

  // 2. #1 Copy Distillation (never paste the raw conversational user prompt)
  const distilledCopy = distillPromptToAgencyCopy(prompt, tone);
  let layers = params.layers.map((l) => ({ ...l }));
  const distilledPass = sanitizeRawPromptHeadlines(layers, prompt, distilledCopy);
  layers = distilledPass.layers;
  feedback.push(...distilledPass.adjustments);

  // 3. #8 Fact-Preservation Guardrail (100% user facts preserved, zero hallucinated phones/URLs)
  const factGuardrail = enforceFactPreservationGuardrail(layers, prompt);
  layers = factGuardrail.layers;
  if (factGuardrail.missingRepaired.length > 0) {
    feedback.push(
      `Fact guardrail restored ${factGuardrail.missingRepaired.length} user fact(s): ${factGuardrail.missingRepaired.join(', ')}`
    );
  }
  if (factGuardrail.hallucinationsRemoved.length > 0) {
    feedback.push(...factGuardrail.hallucinationsRemoved);
  }

  // 4. #9 Smart Headline Length Adaptation
  const headlineAdaptation = adaptHeadlineLayoutForLength(layers, canvasSize);
  layers = headlineAdaptation.layers;
  feedback.push(...headlineAdaptation.adjustments);

  // 5. #6 Multi-Language & Script-Safe Typography (Arabic RTL, Yoruba subdots, French/Spanish diacritics, Pidgin + auto-refit)
  const scriptPass = enforceScriptSafeTypography(layers, canvasSize, prompt);
  layers = scriptPass.layers;
  feedback.push(...scriptPass.adjustments);

  // 6. #3 Strict Opt-In Brand Kit Reasoning explanation (only when explicitly active)
  const brandKitExplanation = activeBrandKit ? formatBrandKitApplicationExplanation(activeBrandKit) : undefined;
  if (brandKitExplanation) {
    feedback.push(brandKitExplanation);
  }

  // 7. #10 Copy A/B Alternative Suggestions for 1-click quick-reply chips
  const placedHeadline =
    layers.filter((l): l is TextLayer => l.type === 'text').sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0))[0]
      ?.text || distilledCopy.headline;
  const copyAbSuggestions = generateCopyAbAlternatives(placedHeadline, prompt, tone);

  return {
    layers,
    distilledCopy,
    tone,
    culturalContext,
    languageProfile: scriptPass.profile,
    factGuardrail,
    headlineAdaptation,
    copyAbSuggestions,
    brandKitExplanation,
    feedback,
  };
}

/**
 * Formats Phase 3 Copywriting, Cultural Fluency, Fact Checklist, Script Safety,
 * and Persistent Taste Memory directives for injection into LLM blueprint & agent prompts.
 */
export function formatPhase3CopyBrandDirective(
  prompt: string,
  options?: {
    activeBrandKit?: BrandKit | null;
    tasteMemory?: PersistentTasteMemory;
  }
): string {
  const tone = calibrateToneOfVoice(prompt, options?.activeBrandKit?.brandVoice);
  const distilled = distillPromptToAgencyCopy(prompt, tone);
  const cultural = detectCulturalVisualContext(prompt);
  const lang = detectLanguageAndScript(prompt);
  const facts = extractPromptFactChecklist(prompt);
  const tasteBlock = formatTasteMemoryDirective(options?.tasteMemory);

  const lines: string[] = [
    'PHASE 3 COPYWRITING, CULTURAL INTELLIGENCE & BRAND MEMORY (MANDATORY):',
    `1. COPY DISTILLATION (NEVER PASTE USER PROMPT): Distill raw requests into agency-grade copy (reference example — Eyebrow: "${distilled.eyebrow}", Headline: "${distilled.headline}", CTA: "${distilled.cta}"). NEVER echo conversational instructions ("make a poster for my...") on the canvas.`,
    `2. TONE-OF-VOICE CALIBRATION (${tone.label}): ${tone.directive}`,
    `3. CULTURAL & REGIONAL FLUENCY (${cultural.label}): ${cultural.directive} Avoid: ${cultural.antiCliches.join('; ')}.`,
    `4. SMART HEADLINE LENGTH: Use punchy 2-4 word display headlines for giant 120px+ poster typography; if the user specifies a long 8+ word headline, switch to a structured multi-line 42-56px lockup.`,
  ];

  if (lang.language !== 'en') {
    lines.push(
      `5. SCRIPT-SAFE TYPOGRAPHY (${lang.label}, dir=${lang.direction.toUpperCase()}): Use diacritic/script-verified fonts (Heading: "${lang.safeHeadingFont}", Body: "${lang.safeBodyFont}") and size boxes generously so translated copy never clips.`
    );
  }

  if (facts.length > 0) {
    lines.push(
      `6. FACT-PRESERVATION CHECKLIST (100% MUST APPEAR VERBATIM; ZERO HALLUCINATED PHONES OR URLS): ${facts.map((f) => `[${f.kind}] ${f.value}`).join(' | ')}`
    );
  } else {
    lines.push(
      '6. ZERO HALLUCINATED FACTS: Never invent fake phone numbers, street addresses, or placeholder websites.'
    );
  }

  if (options?.activeBrandKit) {
    lines.push(
      `7. ACTIVE OPT-IN BRAND KIT ("${options.activeBrandKit.name}"): ${formatBrandKitApplicationExplanation(options.activeBrandKit)}`
    );
  } else {
    lines.push(
      '7. STRICT OPT-IN BRAND KIT: No Brand Kit is active. Do NOT inject colors, logos, or fonts from any unselected saved Brand Kit.'
    );
  }

  if (tasteBlock) {
    lines.push(tasteBlock);
  }

  return lines.join('\n');
}
