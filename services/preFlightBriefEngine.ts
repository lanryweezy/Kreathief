/**
 * ============================================
 * PRE-FLIGHT BRIEF INTELLIGENCE ENGINE (Phase 1)
 * ============================================
 * Forces the Kreathief AI Agent to THINK before rushing to design:
 *  1. 5-Axis Brief Completeness Score (Subject, Audience, Goal/CTA, Mood/Tone, Format)
 *  2. Goal-First Layout Selection (Awareness vs. Conversion/Promo vs. Informational)
 *  3. Format-Aware Rethinking (proactively catches canvas vs. channel mismatches)
 *  4. Asset Availability Check (spots user uploads/logos before generating synthetic photos)
 *  5. Audience & Channel Framing (IG Feed, WhatsApp Status, Story/Reel, Print/Billboard, YouTube)
 *  6. Negative-Preference & Constraint Extraction ("no neon", "don't cover the face", etc.)
 *  7. Interactive 4-Line Art Direction Plan + Hidden "Do Not Rush" Reasoning Scratchpad
 *  8. Edit Ambiguity Detection on multi-layer canvases with no selection/pin/@mention
 */

import type { Artboard, ChatQuickReply, SpatialPin } from '../types';
import { rankStylesForPrompt } from './designStyleDatabase';

export type BriefAxisKey = 'subject' | 'audience' | 'goal_cta' | 'mood_tone' | 'format';

export interface BriefAxisEvaluation {
  present: boolean;
  value?: string;
}

export interface BriefCompletenessScore {
  total: number; // 0..5
  missingCount: number; // 0..5
  missingAxes: BriefAxisKey[];
  axes: Record<BriefAxisKey, BriefAxisEvaluation>;
  shouldPauseAndThink: boolean;
  thinkingAloudSummary: string;
}

export type DesignGoalType = 'awareness' | 'conversion_promo' | 'informational';

export interface DesignGoalProfile {
  goal: DesignGoalType;
  label: string;
  layoutArchetype: string;
  textDensity: 'minimal' | 'balanced' | 'structured';
  ctaEmphasis: 'subtle' | 'high_contrast_anchor' | 'scannable_action';
  readingOrder: 'Z-pattern' | 'F-pattern' | 'Central Focal';
  negativeSpaceTarget: string;
  directive: string;
}

export interface FormatMismatchProposal {
  requestedLabel: string;
  recommendedSize: { width: number; height: number; aspectLabel: string };
  currentSize: { width: number; height: number };
  question: string;
  switchOption: string;
  keepOption: string;
}

export interface UploadedAssetSummary {
  id?: string;
  name: string;
  src: string;
  kind?: 'upload' | 'logo' | 'canvas_image';
}

export interface AssetOpportunityProposal {
  asset: UploadedAssetSummary;
  question: string;
  useUploadedOption: string;
  generateFreshOption: string;
}

export type ChannelFramingId =
  | 'instagram_feed'
  | 'whatsapp_status'
  | 'story_reel'
  | 'youtube_thumbnail'
  | 'print_billboard'
  | 'web_banner'
  | 'general_social';

export interface ChannelFramingProfile {
  channel: ChannelFramingId;
  label: string;
  minHeadlinePx: number;
  minBodyPx: number;
  maxHeadlineWords: number;
  safeMarginPx: number;
  dpiRecommendation: number;
  bleedNote?: string;
  directive: string;
}

export interface ArtDirectionScratchpad {
  focalPoint: string;
  readingOrder: 'Z-pattern' | 'F-pattern' | 'Central Focal';
  negativeSpaceRatio: string;
  goalRationale: string;
  channelAdaptation: string;
  constraintsEnforced: string[];
}

export interface CreativePlanProposal {
  concept: string;
  palette: Array<{ role: string; hex: string; name?: string }>;
  typographyPairing: {
    displayFont: string;
    bodyFont: string;
    note: string;
  };
  heroVisual: string;
  formatLabel: string;
  goalLabel: string;
  channelLabel: string;
  scratchpad: ArtDirectionScratchpad;
  estimatedCredits?: number;
}

export interface EditAmbiguityAssessment {
  isAmbiguous: boolean;
  reason?: string;
  question?: string;
  quickReplies?: ChatQuickReply[];
  candidateLayerIds?: string[];
}

// ---------------------------------------------------------------------------
// 1. Constraint & Negative-Preference Extraction (#10)
// ---------------------------------------------------------------------------

const NEGATIVE_CONSTRAINT_PATTERNS: RegExp[] = [
  /\b(?:no|without|avoid|never\s+use|don'?t\s+use|do\s+not\s+use|zero|skip|ban|exclude)\s+([a-z0-9][a-z0-9\s/-]{1,36}?)(?=[.,;!\n]|(?:\s+(?:and|but|or|with|for|on|in|to|please|instead)\b)|$)/gi,
  /\b(?:nothing|not\s+too)\s+([a-z0-9][a-z0-9\s/-]{1,28}?)(?=[.,;!\n]|(?:\s+(?:and|but|or|with|for|please)\b)|$)/gi,
  /\b(?:don'?t|do\s+not|never)\s+(cover\s+[^.,;!\n]{2,32}|hide\s+[^.,;!\n]{2,32}|crop\s+[^.,;!\n]{2,32}|stretch\s+[^.,;!\n]{2,32}|blur\s+[^.,;!\n]{2,32}|change\s+[^.,;!\n]{2,32}|touch\s+[^.,;!\n]{2,32}|move\s+[^.,;!\n]{2,32}|truncate\s+[^.,;!\n]{2,32}|overlap\s+[^.,;!\n]{2,32}|flatten\s+[^.,;!\n]{2,32}|distort\s+[^.,;!\n]{2,32}|replace\s+[^.,;!\n]{2,32}|remove\s+[^.,;!\n]{2,32}|recolor\s+[^.,;!\n]{2,32})/gi,
];

const NOISE_NEGATIVES = new Set([
  'problem',
  'worries',
  'idea',
  'preference',
  'rush',
  'questions',
  'need to ask',
  'matter',
  'thanks',
  'doubt',
  'limits',
  'excuses',
  'permission',
  'permission required',
  'detours',
  'brakes',
  'compromise',
  'compromises',
]);

export function extractNegativeConstraints(prompt: string): string[] {
  const raw = (prompt || '').trim();
  if (!raw) {
    return [];
  }

  const found = new Map<string, string>();

  for (const pattern of NEGATIVE_CONSTRAINT_PATTERNS) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(raw)) !== null) {
      const fullPhrase = (match[0] || '').trim().replace(/\s+/g, ' ');
      const target = (match[1] || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (!target || target.length < 2 || NOISE_NEGATIVES.has(target)) {
        continue;
      }
      // Normalize to clean human-readable constraint ("No neon", "Don't cover the face")
      const normalized = fullPhrase.charAt(0).toUpperCase() + fullPhrase.slice(1);
      const dedupeKey = target.replace(/^(?:any|the|a|an)\s+/, '');
      if (!found.has(dedupeKey)) {
        found.set(dedupeKey, normalized);
      }
    }
  }

  return Array.from(found.values()).slice(0, 8);
}

// ---------------------------------------------------------------------------
// 2. Goal-First Layout Selection (#6)
// ---------------------------------------------------------------------------

export function inferDesignGoal(prompt: string): DesignGoalProfile {
  const lower = (prompt || '').toLowerCase();

  const isConversion =
    /\b(sale|discount|\d+%\s*off|promo|promotion|flash\s+sale|buy\s+now|shop\s+now|order\s+now|book\s+now|book\s+a\s+demo|register|tickets?|rsvp|limited\s+offer|deal|coupon|free\s+shipping|price|pricing|black\s+friday|cyber\s+monday|pre-?order|sign\s+up|try\s+free|start\s+free|get\s+started|waitlist|early\s+access|download|enroll|cta|call\s+to\s+action)\b/i.test(
      lower
    );

  const isInformational =
    /\b(schedule|agenda|itinerary|menu|price\s*list|infographic|comparison|guide|checklist|how\s+to|steps|tips|curriculum|timetable|speaker\s+lineup|program|report|pitch\s+deck|slide\s+deck|brochure|fact\s+sheet|breakdown|case\s+study|carousel|thread|framework|playbook|benchmark|stats|kpi)\b/i.test(
      lower
    );

  if (isConversion) {
    return {
      goal: 'conversion_promo',
      label: 'Conversion / Promo',
      layoutArchetype: 'High-Contrast Offer Anchor + Action Hierarchy',
      textDensity: 'balanced',
      ctaEmphasis: 'high_contrast_anchor',
      readingOrder: 'Z-pattern',
      negativeSpaceTarget: '28-35%',
      directive:
        'Goal is CONVERSION / PROMO: anchor the core offer or price clearly, pair with an unmissable high-contrast CTA button, and guide the eye in a decisive Z-pattern from hero hook to action.',
    };
  }

  if (isInformational) {
    return {
      goal: 'informational',
      label: 'Informational / Structured',
      layoutArchetype: 'Modular Swiss Grid + Scannable Sections',
      textDensity: 'structured',
      ctaEmphasis: 'scannable_action',
      readingOrder: 'F-pattern',
      negativeSpaceTarget: '30-35%',
      directive:
        'Goal is INFORMATIONAL: use a disciplined modular grid, clear F-pattern left alignment, clean hairline dividers, and scannable typographic levels with zero decorative clutter.',
    };
  }

  return {
    goal: 'awareness',
    label: 'Brand Awareness / Editorial',
    layoutArchetype: 'Editorial Hero Photography + Sculptural Display Type',
    textDensity: 'minimal',
    ctaEmphasis: 'subtle',
    readingOrder: 'Central Focal',
    negativeSpaceTarget: '35-45%',
    directive:
      'Goal is BRAND AWARENESS / EDITORIAL: prioritize bold hero imagery, sculptural display typography, generous negative space (35-45%), and restrained minimal copy.',
  };
}

// ---------------------------------------------------------------------------
// 3. Format-Aware Rethinking (#7)
// ---------------------------------------------------------------------------

interface FormatSpec {
  id: string;
  label: string;
  aspectLabel: string;
  width: number;
  height: number;
  pattern: RegExp;
}

const KNOWN_CHANNEL_FORMATS: FormatSpec[] = [
  {
    id: 'youtube_thumbnail',
    label: 'YouTube Thumbnail',
    aspectLabel: '16:9',
    width: 1280,
    height: 720,
    pattern: /\b(youtube\s+thumbnail|yt\s+thumbnail|video\s+thumbnail)\b/i,
  },
  {
    id: 'story_reel',
    label: 'Story / Reel / TikTok',
    aspectLabel: '9:16',
    width: 1080,
    height: 1920,
    pattern: /\b(instagram\s+story|ig\s+story|whatsapp\s+status|tiktok\s+(?:cover|post|flyer)|reel\s+cover|9:16)\b/i,
  },
  {
    id: 'instagram_portrait',
    label: 'Portrait Feed / Carousel (4:5)',
    aspectLabel: '4:5',
    width: 1080,
    height: 1350,
    pattern: /\b(4:5|4x5|instagram\s+portrait|ig\s+portrait|linkedin\s+post|linkedin\s+carousel|ig\s+carousel)\b/i,
  },
  {
    id: 'linkedin_ad',
    label: 'LinkedIn Landscape Ad',
    aspectLabel: '1.91:1',
    width: 1200,
    height: 628,
    pattern: /\b(linkedin\s+ad|facebook\s+ad\s+landscape|link\s+preview|open\s+graph|og\s+image)\b/i,
  },
  {
    id: 'product_hunt_launch',
    label: 'Product Hunt Gallery',
    aspectLabel: '5:3',
    width: 1270,
    height: 760,
    pattern: /\b(product\s+hunt\s+(?:gallery|thumbnail|launch|image)|ph\s+gallery)\b/i,
  },
  {
    id: 'presentation_widescreen',
    label: 'Widescreen Slide / Banner',
    aspectLabel: '16:9',
    width: 1920,
    height: 1080,
    pattern:
      /\b(pitch\s+deck|presentation\s+slide|keynote\s+slide|billboard|16:9|desktop\s+wallpaper|web\s+hero\s+banner)\b/i,
  },
  {
    id: 'social_banner',
    label: 'LinkedIn / X Header Banner',
    aspectLabel: '3:1',
    width: 1500,
    height: 500,
    pattern: /\b(twitter\s+header|x\s+header|twitter\s+banner|linkedin\s+banner|linkedin\s+cover)\b/i,
  },
  {
    id: 'print_a4',
    label: 'A4 Print Poster / Flyer',
    aspectLabel: 'A4 Portrait',
    width: 1240,
    height: 1754,
    pattern: /\b(a4\s+(?:poster|flyer|brochure|menu|sheet)|print\s+flyer|print\s+poster)\b/i,
  },
  {
    id: 'square_post',
    label: 'Square Social Post',
    aspectLabel: '1:1',
    width: 1080,
    height: 1080,
    pattern: /\b(square\s+post|1:1\s+post|album\s+cover)\b/i,
  },
];

export function detectFormatMismatch(
  prompt: string,
  currentCanvasSize?: { width: number; height: number }
): FormatMismatchProposal | null {
  if (!currentCanvasSize || !currentCanvasSize.width || !currentCanvasSize.height) {
    return null;
  }
  const raw = (prompt || '').trim();
  if (!raw) {
    return null;
  }

  // Respect explicit WxH in the prompt first
  const explicitDim = raw.match(/\b(\d{3,4})\s*[x×]\s*(\d{3,4})\b/i);
  let targetSpec: { label: string; aspectLabel: string; width: number; height: number } | null = null;

  if (explicitDim) {
    const w = parseInt(explicitDim[1], 10);
    const h = parseInt(explicitDim[2], 10);
    if (w >= 200 && w <= 8000 && h >= 200 && h <= 8000) {
      targetSpec = {
        label: `${w}x${h}`,
        aspectLabel: w > h ? 'Landscape' : h > w ? 'Portrait' : 'Square',
        width: w,
        height: h,
      };
    }
  } else {
    const matched = KNOWN_CHANNEL_FORMATS.find((spec) => spec.pattern.test(raw));
    if (matched) {
      targetSpec = matched;
    }
  }

  if (!targetSpec) {
    return null;
  }

  const curRatio = currentCanvasSize.width / currentCanvasSize.height;
  const targetRatio = targetSpec.width / targetSpec.height;
  const ratioDiff = Math.abs(curRatio - targetRatio) / Math.max(curRatio, targetRatio);

  if (ratioDiff < 0.18) {
    return null;
  }

  const switchOption = `Switch to ${targetSpec.width}x${targetSpec.height} (${targetSpec.aspectLabel})`;
  const keepOption = `Keep current ${currentCanvasSize.width}x${currentCanvasSize.height} canvas`;

  return {
    requestedLabel: targetSpec.label,
    recommendedSize: {
      width: targetSpec.width,
      height: targetSpec.height,
      aspectLabel: targetSpec.aspectLabel,
    },
    currentSize: {
      width: currentCanvasSize.width,
      height: currentCanvasSize.height,
    },
    question: `Your canvas is currently ${currentCanvasSize.width}x${currentCanvasSize.height}, but a ${targetSpec.label} works best at ${targetSpec.width}x${targetSpec.height} (${targetSpec.aspectLabel}). Switch before designing?`,
    switchOption,
    keepOption,
  };
}

// ---------------------------------------------------------------------------
// 4. Audience & Channel Framing (#9)
// ---------------------------------------------------------------------------

export function inferChannelFraming(
  prompt: string,
  canvasSize?: { width: number; height: number }
): ChannelFramingProfile {
  const lower = (prompt || '').toLowerCase();
  const w = canvasSize?.width || 1080;
  const h = canvasSize?.height || 1080;
  const ratio = w / h;

  if (/\b(billboard|print|a4|a3|flyer\s+for\s+print|poster\s+for\s+print|cmyk|brochure|magazine)\b/i.test(lower)) {
    return {
      channel: 'print_billboard',
      label: 'Print / Billboard',
      minHeadlinePx: 84,
      minBodyPx: 22,
      maxHeadlineWords: 5,
      safeMarginPx: 72,
      dpiRecommendation: 300,
      bleedNote: 'Keep all critical text >= 72px inside trim edges and prepare for 300 DPI CMYK export.',
      directive:
        'Channel is PRINT / BILLBOARD: enforce 72px+ print-safe margins, high distance legibility (84px+ headline, max 5 words), crisp contrast, and zero fragile hairline text.',
    };
  }

  if (/\b(whatsapp\s+status|whatsapp\s+flyer|whatsapp)\b/i.test(lower)) {
    return {
      channel: 'whatsapp_status',
      label: 'WhatsApp Status / Mobile',
      minHeadlinePx: 72,
      minBodyPx: 28,
      maxHeadlineWords: 5,
      safeMarginPx: 64,
      dpiRecommendation: 150,
      directive:
        'Channel is WHATSAPP STATUS (small mobile screen): keep body text >= 28px so it reads effortlessly without pinch-zooming, use high-contrast headline blocks, and keep top/bottom 14% clear of status UI chrome.',
    };
  }

  if (/\b(youtube\s+thumbnail|yt\s+thumbnail|video\s+thumbnail)\b/i.test(lower)) {
    return {
      channel: 'youtube_thumbnail',
      label: 'YouTube Thumbnail',
      minHeadlinePx: 96,
      minBodyPx: 32,
      maxHeadlineWords: 4,
      safeMarginPx: 56,
      dpiRecommendation: 150,
      directive:
        'Channel is YOUTUBE THUMBNAIL (viewed at tiny feed sizes): maximum 3-4 punchy headline words at 96px+, dramatic subject-background contrast, and keep bottom-right corner clear of the video timestamp badge.',
    };
  }

  if (/\b(story|reel|tiktok|9:16)\b/i.test(lower) || ratio <= 0.65) {
    return {
      channel: 'story_reel',
      label: 'Story / Reel (9:16)',
      minHeadlinePx: 74,
      minBodyPx: 26,
      maxHeadlineWords: 5,
      safeMarginPx: 68,
      dpiRecommendation: 150,
      directive:
        'Channel is 9:16 STORY / REEL: keep critical headlines and CTAs out of the top 12% (handle/progress bar) and bottom 20% (reply/like UI chrome), with vertical focal stacking.',
    };
  }

  if (/\b(instagram|ig\s+post|carousel|feed\s+post)\b/i.test(lower)) {
    return {
      channel: 'instagram_feed',
      label: 'Instagram Feed',
      minHeadlinePx: 68,
      minBodyPx: 24,
      maxHeadlineWords: 6,
      safeMarginPx: 64,
      dpiRecommendation: 150,
      directive:
        'Channel is INSTAGRAM FEED (0.5s scroll-stop window): lead with one dominant focal visual, crisp display headline (>= 68px), tight scannable subcopy, and clean 64px outer margins.',
    };
  }

  if (/\b(banner|header|linkedin|twitter|hero\s+section|website|web\s+ad)\b/i.test(lower) || ratio >= 1.5) {
    return {
      channel: 'web_banner',
      label: 'Web / Social Banner',
      minHeadlinePx: 60,
      minBodyPx: 22,
      maxHeadlineWords: 6,
      safeMarginPx: 56,
      dpiRecommendation: 150,
      directive:
        'Channel is WIDESCREEN WEB BANNER: use an asymmetric horizontal split (typography/CTA left, hero subject right) with disciplined horizontal breathing room.',
    };
  }

  return {
    channel: 'general_social',
    label: 'Digital Graphic',
    minHeadlinePx: 68,
    minBodyPx: 24,
    maxHeadlineWords: 6,
    safeMarginPx: 64,
    dpiRecommendation: 150,
    directive:
      'Channel is DIGITAL SOCIAL GRAPHIC: prioritize immediate mobile legibility (>= 68px headline, >= 24px body) and disciplined 64px outer safe margins.',
  };
}

// ---------------------------------------------------------------------------
// 5. Asset Availability Check Before Generation (#8)
// ---------------------------------------------------------------------------

export function detectUploadedHeroAssetOpportunity(
  prompt: string,
  uploadedAssets?: UploadedAssetSummary[],
  alreadyLocked?: boolean
): AssetOpportunityProposal | null {
  if (alreadyLocked || !uploadedAssets || uploadedAssets.length === 0) {
    return null;
  }
  const lower = (prompt || '').toLowerCase();
  // Skip if user explicitly asked for purely typographic / abstract / generated AI imagery
  if (/\b(generate\s+(?:a\s+)?new\s+(?:photo|image)|text\s+only|typographic\s+only|no\s+photo)\b/i.test(lower)) {
    return null;
  }

  const wantsHeroVisual =
    /\b(product|bottle|shoe|sneaker|bag|watch|perfume|drink|food|burger|cake|logo|brand|flyer|poster|ad|launch|promo|campaign|post|packaging|apparel|hoodie|shirt|merch)\b/i.test(
      lower
    );

  if (!wantsHeroVisual) {
    return null;
  }

  const preferred = uploadedAssets.find((a) => a.kind === 'upload') || uploadedAssets[0];
  if (!preferred || !preferred.src) {
    return null;
  }

  const label = preferred.name || 'your uploaded image';
  return {
    asset: preferred,
    question: `I found "${label}" in your session uploads. Should I use it as the hero visual instead of generating a synthetic photo?`,
    useUploadedOption: `Yes, use "${label}" as the hero`,
    generateFreshOption: 'Generate a fresh AI hero visual instead',
  };
}

// ---------------------------------------------------------------------------
// 6. Mandatory Pre-Flight Brief Completeness Score (5 Axes) (#1)
// ---------------------------------------------------------------------------

export function scoreBriefCompleteness(
  prompt: string,
  context: {
    canvasSize?: { width: number; height: number };
    hasBrandKit?: boolean;
    brandName?: string;
    hasExistingDesign?: boolean;
    sessionAnswers?: Record<string, string>;
  } = {}
): BriefCompletenessScore {
  const raw = (prompt || '').trim();
  const lower = raw.toLowerCase();
  const answers = context.sessionAnswers || {};

  // Axis 1: Subject / Product (not bare generic "my business" / "a flyer")
  const hasVagueOwnership =
    /\b(for\s+my\s+business|for\s+our\s+app|for\s+my\s+new\s+product|for\s+my\s+company|for\s+an\s+event|for\s+my\s+brand)\b/i.test(
      lower
    );
  const bareDeliverableOnly =
    /^(?:create|make|design|build|generate)\s+(?:me\s+)?(?:a|an)?\s*(?:flyer|poster|banner|logo|instagram\s+post|social\s+post|invitation|card|ad|thumbnail|graphic)\.?$/i.test(
      lower
    );
  const subjectPresent = Boolean(
    answers.subject ||
    answers.brandName ||
    context.brandName ||
    (!hasVagueOwnership && !bareDeliverableOnly && raw.split(/\s+/).filter(Boolean).length >= 3)
  );

  // Axis 2: Audience
  const audienceMatch =
    answers.audience ||
    raw.match(
      /\b(young\s+adults?|young\s+professionals?|gen\s*z|millennials?|founders?|developers?|designers?|marketers?|agencies?|freelancers?|creators?|entrepreneurs?|students?|parents?|women|men|luxury\s+buyers?|collectors?|shoppers?|executives?|corporate|professionals?|b2b|businesses?|small\s+business(?:es)?|startups?|teams?|investors?|gamers?|athletes?|foodies?)\b/i
    )?.[0] ||
    raw.match(/\b(?:targeting|aimed\s+at|for|built\s+for)\s+([a-z0-9\s]{4,32}?)(?=[.,;\n]|$)/i)?.[1];
  const audiencePresent = Boolean(audienceMatch || context.hasBrandKit);

  // Axis 3: Goal / CTA
  const goalMatch =
    answers.callToAction ||
    answers.goal ||
    raw.match(
      /\b(promote|promoting|launch|launching|launched|drop|dropping|announce|announcing|announcement|sale|discount|\d+%\s*off|rsvp|tickets?|shop\s+\w+|buy\s+\w+|order\s+\w+|book\s+\w+|open\s+\w+|register|sign\s+up|try\s+free|start\s+free|get\s+started|waitlist|early\s+access|download|demo|showcase|compare|campaign|headline:|cta\b|call\s+to\s+action|event|summit|concert|festival|opening|hiring|recruitment|awareness|rebrand)\b/i
    )?.[0];
  const goalPresent = Boolean(goalMatch);

  // Axis 4: Mood / Tone / Aesthetic
  const moodMatch =
    answers.designDirection ||
    answers.tone ||
    raw.match(
      /\b(luxury|minimal|minimalist|bold|editorial|swiss|brutalist|cyberpunk|futuristic|retro|vintage|playful|colorful|vibrant|dark|obsidian|clean|modern|elegant|streetwear|kinetic|warm|organic|pastel|corporate|premium|moody|monochrome|high-?contrast|neon|y2k|bauhaus)\b/i
    )?.[0];
  const moodPresent = Boolean(moodMatch || context.hasBrandKit);

  // Axis 5: Format / Channel
  const formatMatch =
    answers.format ||
    raw.match(
      /\b(\d{3,4}\s*[x×]\s*\d{3,4}|1:1|4:5|9:16|16:9|instagram|ig\s+post|story|reel|tiktok|youtube\s+thumbnail|poster|flyer|banner|billboard|a4|whatsapp|linkedin|pitch\s+deck|slide|logo|card|invitation|menu)\b/i
    )?.[0] ||
    (context.canvasSize ? `${context.canvasSize.width}x${context.canvasSize.height}` : undefined);
  const formatPresent = Boolean(formatMatch);

  const axes: Record<BriefAxisKey, BriefAxisEvaluation> = {
    subject: {
      present: subjectPresent,
      value: answers.subject || context.brandName || (subjectPresent ? raw.slice(0, 48) : undefined),
    },
    audience: {
      present: audiencePresent,
      value: audienceMatch ? String(audienceMatch).trim() : context.hasBrandKit ? 'Brand Kit Audience' : undefined,
    },
    goal_cta: { present: goalPresent, value: goalMatch ? String(goalMatch).trim() : undefined },
    mood_tone: {
      present: moodPresent,
      value: moodMatch ? String(moodMatch).trim() : context.hasBrandKit ? 'Brand Kit Aesthetic' : undefined,
    },
    format: { present: formatPresent, value: formatMatch ? String(formatMatch).trim() : undefined },
  };

  const missingAxes = (Object.keys(axes) as BriefAxisKey[]).filter((k) => !axes[k].present);
  const total = 5 - missingAxes.length;
  const missingCount = missingAxes.length;

  const isJudgmentEscape = /\b(use your judgment|surprise me|you decide|first draft|just build|go ahead)\b/i.test(
    lower
  );
  const shouldPauseAndThink = !context.hasExistingDesign && !isJudgmentEscape && missingCount >= 2;

  const axisLabels: Record<BriefAxisKey, string> = {
    subject: 'Subject',
    audience: 'Audience',
    goal_cta: 'Goal/CTA',
    mood_tone: 'Mood/Tone',
    format: 'Format',
  };

  const presentList = (Object.keys(axes) as BriefAxisKey[]).filter((k) => axes[k].present).map((k) => axisLabels[k]);
  const missingList = missingAxes.map((k) => axisLabels[k]);

  const thinkingAloudSummary =
    missingCount === 0
      ? `Brief score 5/5 (${presentList.join(', ')} all locked). Proceeding straight to art direction.`
      : `Brief score ${total}/5 — clear on ${presentList.length > 0 ? presentList.join(', ') : 'initial intent'}; missing ${missingList.join(', ')}.`;

  return {
    total,
    missingCount,
    missingAxes,
    axes,
    shouldPauseAndThink,
    thinkingAloudSummary,
  };
}

// ---------------------------------------------------------------------------
// 7. Interactive 4-Line Art Direction Plan + Reasoning Scratchpad (#3 & #4)
// ---------------------------------------------------------------------------

export function isComplexBriefForPlanApproval(prompt: string): boolean {
  const lower = (prompt || '').toLowerCase();
  if (/\b(use your judgment|skip plan|just build|build it now|surprise me|first draft)\b/i.test(lower)) {
    return false;
  }
  return /\b(campaign|brand\s+launch|product\s+launch|pitch\s+deck|slide\s+deck|lookbook|multi-?format|rebrand|brand\s+identity|full\s+pack|launch\s+kit|event\s+series|collection\s+drop|marketing\s+suite)\b/i.test(
    lower
  );
}

export function buildCreativePlanProposal(
  prompt: string,
  context: {
    canvasSize?: { width: number; height: number };
    brandName?: string;
    brandPalette?: string[];
    negativeConstraints?: string[];
    uploadedHeroName?: string;
  } = {}
): CreativePlanProposal {
  const goal = inferDesignGoal(prompt);
  const framing = inferChannelFraming(prompt, context.canvasSize);
  const matchedStyles = rankStylesForPrompt(prompt, 3);
  const leadStyle = matchedStyles[0];
  const constraints = Array.from(
    new Set([...(context.negativeConstraints || []), ...extractNegativeConstraints(prompt)])
  );

  const w = context.canvasSize?.width || 1080;
  const h = context.canvasSize?.height || 1080;

  const palette =
    context.brandPalette && context.brandPalette.length >= 2
      ? [
          { role: 'Ground (60%)', hex: context.brandPalette[0], name: 'Brand Primary' },
          { role: 'Surface (30%)', hex: context.brandPalette[1], name: 'Brand Secondary' },
          { role: 'Accent (10%)', hex: context.brandPalette[2] || '#FAFAFA', name: 'Brand Accent' },
        ]
      : leadStyle
        ? [
            { role: 'Ground (60%)', hex: leadStyle.palette.background, name: leadStyle.name },
            { role: 'Surface (30%)', hex: leadStyle.palette.surface, name: 'Surface' },
            { role: 'Accent (10%)', hex: leadStyle.palette.accent, name: 'Accent' },
          ]
        : [
            { role: 'Ground (60%)', hex: '#09090B', name: 'Obsidian' },
            { role: 'Surface (30%)', hex: '#18181B', name: 'Graphite' },
            { role: 'Accent (10%)', hex: '#FAFAFA', name: 'Chalk' },
          ];

  const displayFont = leadStyle?.typography.headlineFont || 'Space Grotesk';
  const bodyFont = leadStyle?.typography.bodyFont || 'Inter';

  const heroVisual = context.uploadedHeroName
    ? `Locked user asset "${context.uploadedHeroName}" staged as the focal cutout with directional studio contact shadow and depth-layered typography.`
    : `Bespoke studio hero visual tailored to ${leadStyle?.name || 'Modern Editorial'} lighting, composited with clean foreground/background separation so typography never collides with the subject.`;

  const focalPoint =
    goal.readingOrder === 'Z-pattern'
      ? 'Top-left display hook anchoring the eye diagonally across the hero subject down to the bottom-right CTA.'
      : goal.readingOrder === 'F-pattern'
        ? 'Left-aligned typographic spine with scannable horizontal bands and clean hairline dividers.'
        : 'Central hero subject framed by sculptural display typography and generous outer negative space.';

  return {
    concept: `${leadStyle?.name || 'Editorial Studio'} direction — ${goal.layoutArchetype.toLowerCase()} built for ${framing.label}.`,
    palette,
    typographyPairing: {
      displayFont,
      bodyFont,
      note: `${displayFont} display (${framing.minHeadlinePx}px+ headline) paired with crisp ${bodyFont} body (${framing.minBodyPx}px+).`,
    },
    heroVisual,
    formatLabel: `${w}x${h} (${framing.label})`,
    goalLabel: goal.label,
    channelLabel: framing.label,
    scratchpad: {
      focalPoint,
      readingOrder: goal.readingOrder,
      negativeSpaceRatio: goal.negativeSpaceTarget,
      goalRationale: goal.directive,
      channelAdaptation: framing.directive,
      constraintsEnforced: constraints,
    },
  };
}

/**
 * Formats the hidden "Do Not Rush" Reasoning Scratchpad into a strict art-direction block
 * injected into Strategy & Blueprint prompts before any layer coordinates are emitted.
 */
export function formatReasoningScratchpadDirective(plan: CreativePlanProposal): string {
  const s = plan.scratchpad;
  const lines = [
    'PRE-FLIGHT ART DIRECTION SCRATCHPAD (FOLLOW STRICTLY BEFORE PLACING ANY COORDINATES):',
    `- Design Goal: ${plan.goalLabel} -> ${s.goalRationale}`,
    `- Channel Framing: ${plan.channelLabel} (${plan.formatLabel}) -> ${s.channelAdaptation}`,
    `- Focal Point & Reading Order: ${s.readingOrder} — ${s.focalPoint}`,
    `- Negative Space Target: Reserve ${s.negativeSpaceRatio} open breathing room.`,
    `- Locked Typography Pairing: Display "${plan.typographyPairing.displayFont}" + Body "${plan.typographyPairing.bodyFont}".`,
    `- Palette Roles: ${plan.palette.map((p) => `${p.role}: ${p.hex}`).join(' | ')}.`,
  ];
  if (s.constraintsEnforced.length > 0) {
    lines.push(`- STRICT NEGATIVE CONSTRAINTS (NEVER VIOLATE): ${s.constraintsEnforced.join(' | ')}`);
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// 8. Ambiguity Detection on Edits (#5)
// ---------------------------------------------------------------------------

const VAGUE_EDIT_PATTERN =
  /^(?:please\s+)?(?:make\s+(?:it|this)\s+(?:pop|stand\s+out|better|cleaner|nicer|bolder|modern|premium)|fix\s+(?:the\s+)?(?:text|layout|colors?|design|it|this)|improve\s+(?:it|this|the\s+design)|polish\s+(?:it|this)|tweak\s+(?:it|this)|enhance\s+(?:it|this)|jazz\s+it\s+up)\.?$/i;

export function detectEditAmbiguity(
  prompt: string,
  artboard: Artboard | null,
  selectedLayerIds: string[] = [],
  spatialPin?: SpatialPin | null,
  hasExplicitMention = false
): EditAmbiguityAssessment {
  const trimmed = (prompt || '').trim();
  if (!trimmed || !artboard) {
    return { isAmbiguous: false };
  }

  // Already grounded by selection, spatial pin, or @mention -> execute immediately
  if (selectedLayerIds.length > 0 || Boolean(spatialPin) || hasExplicitMention) {
    return { isAmbiguous: false };
  }

  const layers = artboard.layers || [];
  if (layers.length < 3) {
    return { isAmbiguous: false };
  }

  if (!VAGUE_EDIT_PATTERN.test(trimmed)) {
    return { isAmbiguous: false };
  }

  const lower = trimmed.toLowerCase();
  const isTextFocused = /\btext\b/i.test(lower);
  const candidates = (isTextFocused ? layers.filter((l) => l.type === 'text') : layers)
    .filter((l) => !/background|backdrop/i.test(l.name || ''))
    .slice(-3)
    .reverse();

  const topCandidate = candidates[0];
  const topName = topCandidate ? topCandidate.name || topCandidate.type : 'headline';

  const quickReplies: ChatQuickReply[] = isTextFocused
    ? [
        {
          label: `Boost "${topName.slice(0, 18)}" contrast & scale`,
          prompt: topCandidate
            ? `on layer:${topCandidate.id} increase font size and boost WCAG contrast`
            : 'increase headline contrast and size',
        },
        {
          label: 'Tighten typography & alignment across all text',
          prompt: 'audit and align all text layers with stronger typographic hierarchy and contrast',
        },
        {
          label: 'Add subtle shadow / glow behind headlines',
          prompt: topCandidate
            ? `on layer:${topCandidate.id} add drop shadow for sharper contrast`
            : 'add crisp drop shadow to the main headline',
        },
      ]
    : [
        {
          label: `Make "${topName.slice(0, 18)}" pop (scale + contrast)`,
          prompt: topCandidate
            ? `on layer:${topCandidate.id} make it bolder with higher contrast and subtle drop shadow`
            : 'boost contrast and scale on the primary headline',
        },
        {
          label: 'Upgrade overall contrast & depth',
          prompt: 'audit_and_fix_contrast across the canvas and add depth shadows to focal layers',
        },
        {
          label: 'Refine layout balance & breathing room',
          prompt: 'align and rebalance layer spacing across the artboard for cleaner editorial hierarchy',
        },
      ];

  const layerSummary = candidates.map((l) => `"${(l.name || l.type).slice(0, 20)}"`).join(', ');

  return {
    isAmbiguous: true,
    reason: `Vague edit ("${trimmed}") on a ${layers.length}-layer canvas with no layer selected.`,
    question: `You have ${layers.length} layers on canvas (${layerSummary || 'multiple elements'}) and nothing selected. Which element should I focus on and what should I change on it?`,
    quickReplies,
    candidateLayerIds: candidates.map((c) => c.id),
  };
}
