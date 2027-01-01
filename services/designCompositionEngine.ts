/**
 * Design Composition Engine
 * Synthesizes production-grade graphic design compositions by combining
 * high-resolution hero photography, contrast scrims, typography lockups,
 * and decorative graphic elements.
 */

import { Layer, Gradient } from '../types';
import type { ArtboardDesignResult } from './aiDesignDirector';
import { resolveHeroPhoto } from './visualAssetDirector';
import { estimateTextDimensions } from '../utils/designPolish';
import { rankStylesForPrompt } from './designStyleDatabase';
import { extractLockedBriefFacts } from './aiDirector/briefFactLock';
import { measureAndFitTextBlock } from './typographyFittingEngine';
import { compileParametricLayout } from './parametricLayoutEngine';
import { v4 as uuidv4 } from '../utils/uuid';

export interface CompositionOptions {
  archetype: string;
  width: number;
  height: number;
  prompt: string;
  brandKit?: import('../types').BrandKit | null;
}

// Context-aware specs for card templates (replaces generic hardcoded text)
export const ARCHETYPE_SPECS: Record<string, string> = {
  food: '4.9 RATING // AUTHENTIC HERITAGE RECIPE // SERVED FRESH DAILY',
  event: 'LIVE PRODUCTION // VIP ACCESS AVAILABLE // DOORS OPEN 6PM',
  fitness: 'ELITE CONDITIONING // CERTIFIED PERFORMANCE COACHES // 24/7 ACCESS',
  saas: '99.99% UPTIME SLA // ENTERPRISE SECURITY // SUB-SECOND ANALYTICS',
  fashion: 'LIMITED ARCHIVE DROP // HEAVYWEIGHT ATELIER FABRIC // GLOBAL DISPATCH',
  cyberpunk: 'TOKYO NEO-NOIR EDITION // NUMBERED ARCHIVE // HEAVYWEIGHT COTTON',
  luxury: 'HANDCRAFTED MASTERPIECE // RARE PROVENANCE // ARTISANAL EDITION',
  africanMarket: 'AUTHENTIC LAGOS HERITAGE // SIGNATURE CRAFT // SERVED FRESH',
  education: 'ACCREDITED FELLOWSHIP // HANDS-ON STUDIO LABS // 1-ON-1 MENTORSHIP',
  realEstate: 'ARCHITECTURAL SANCTUARY // PANORAMIC VISTAS // PRIVATE VIEWING',
  ecommerce: 'VERIFIED TOP RATED // EXPRESS GLOBAL DISPATCH // 30-DAY GUARANTEE',
  editorial: 'CURATED MONOGRAPH // LIMITED ARCHIVE // EXCLUSIVE EXHIBITION',
};

// Context-aware subheads
export const ARCHETYPE_SUBHEADS: Record<string, string> = {
  food: 'Indulge in authentic signature dishes, smoky firewood aromas, and unforgettable culinary heritage.',
  event: 'Experience high-energy live sound, world-class stage production, and an electric night crowd.',
  fitness: 'Transform your physical power with science-backed conditioning and relentless coaching.',
  saas: 'Automate complex mission-critical workflows with sub-second intelligence and unified observability.',
  fashion: 'Structured tailoring meets contemporary streetwear silhouettes for the modern style vanguard.',
  cyberpunk: 'Engineered for neon dystopia. Heavyweight dropped-shoulder construction with technical resilience.',
  luxury: 'A transcendent sensory journey crafted with obsessive precision for the most discerning connoisseurs.',
  africanMarket: 'Celebrate vibrant African creativity, rich cultural rhythm, and authentic entrepreneurship.',
  education: 'Master in-demand creative and technical skills through immersive cohort-driven curriculum.',
  realEstate: 'Discover world-class architectural sanctuaries framed by panoramic natural vistas.',
  ecommerce: 'Engineered for exceptional everyday performance with durable, aerospace-grade materials.',
  editorial: 'An unfiltered visual dialogue exploring the tension between minimalist form and cultural identity.',
};

// Color palettes for composition styling
const ARCHETYPE_PALETTES: Record<
  string,
  { primary: string; accent: string; bgDark: string; bgLight: string; textMuted: string }
> = {
  fitness: { primary: '#ff3344', accent: '#a3ff12', bgDark: '#0b0b14', bgLight: '#181829', textMuted: '#94a3b8' },
  realEstate: { primary: '#c8a87c', accent: '#3b82f6', bgDark: '#1a3c34', bgLight: '#f5f0eb', textMuted: '#a3b899' },
  fashion: { primary: '#ffffff', accent: '#ff2d55', bgDark: '#09090b', bgLight: '#18181b', textMuted: '#71717a' },
  event: { primary: '#00f0ff', accent: '#ff007f', bgDark: '#090214', bgLight: '#16042a', textMuted: '#a78bfa' },
  education: { primary: '#4f46e5', accent: '#d97706', bgDark: '#0f172a', bgLight: '#f8fafc', textMuted: '#64748b' },
  ecommerce: { primary: '#dc2626', accent: '#fbbf24', bgDark: '#0b0f19', bgLight: '#1e293b', textMuted: '#94a3b8' },
  saas: { primary: '#38bdf8', accent: '#6366f1', bgDark: '#0f172a', bgLight: '#1e293b', textMuted: '#94a3b8' },
  cyberpunk: { primary: '#00f0ff', accent: '#ff007f', bgDark: '#090a0f', bgLight: '#180829', textMuted: '#94a3b8' },
  food: { primary: '#ff6b00', accent: '#e85d04', bgDark: '#1a0a00', bgLight: '#2d1200', textMuted: '#d4956a' },
  luxury: { primary: '#d4af37', accent: '#e6ca65', bgDark: '#0a0703', bgLight: '#1c1508', textMuted: '#a89878' },
  africanMarket: { primary: '#f59e0b', accent: '#10b981', bgDark: '#0d1b2a', bgLight: '#1b2838', textMuted: '#fcd34d' },
  editorial: { primary: '#ffffff', accent: '#000000', bgDark: '#111111', bgLight: '#f4f4f5', textMuted: '#71717a' },
};

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = String(hex || '')
    .trim()
    .replace(/^#/, '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

export function getHexRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb || Number.isNaN(rgb.r)) {
    return 0.05;
  }
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export function getHexContrastRatio(hexA: string, hexB: string): number {
  const lumA = getHexRelativeLuminance(hexA);
  const lumB = getHexRelativeLuminance(hexB);
  const brightest = Math.max(lumA, lumB);
  const darkest = Math.min(lumA, lumB);
  return (brightest + 0.05) / (darkest + 0.05);
}

export function pickHighContrastText(bgHex: string): string {
  return getHexRelativeLuminance(bgHex) > 0.34 ? '#090a0f' : '#ffffff';
}

export function ensureReadableColorOnBg(
  candidateHex: string,
  bgHex: string,
  fallbackOnDark = '#e2e8f0',
  fallbackOnLight = '#1e293b',
  minRatio = 4.5
): string {
  if (getHexContrastRatio(candidateHex, bgHex) >= minRatio) {
    return candidateHex;
  }
  return getHexRelativeLuminance(bgHex) > 0.34 ? fallbackOnLight : fallbackOnDark;
}

export interface ContextualPalette {
  primary: string;
  accent: string;
  bgDark: string;
  bgLight: string;
  textPrimary: string;
  textMuted: string;
  eyebrowColor: string;
  ctaBg: string;
  ctaText: string;
}

/** Derives dynamic, prompt-tailored harmonious palettes with guaranteed WCAG contrast. */
function deriveContextualPalette(
  prompt: string,
  archetype: string,
  brandKit?: import('../types').BrandKit | null
): ContextualPalette {
  const pal = ARCHETYPE_PALETTES[archetype] || ARCHETYPE_PALETTES.editorial;
  let rawPrimary = pal.primary;
  let rawAccent = pal.accent;
  let rawBg = pal.bgDark;
  let rawBgLight = pal.bgLight;
  let rawMuted = pal.textMuted;

  if (brandKit && brandKit.colors?.length) {
    rawPrimary = brandKit.colors[2] || brandKit.colors[0] || pal.primary;
    rawAccent = brandKit.colors[1] || pal.accent;
    rawBg = brandKit.colors[0] || pal.bgDark;
    rawBgLight = brandKit.colors[3] || pal.bgLight;
    rawMuted = brandKit.colors[1] || pal.textMuted;
  } else {
    const topStyle = rankStylesForPrompt(prompt, 1)[0];
    if (topStyle) {
      rawPrimary = topStyle.palette.primary;
      rawAccent = topStyle.palette.accent;
      rawBg = topStyle.palette.background;
      rawBgLight = topStyle.palette.surface;
      rawMuted = topStyle.palette.secondary || pal.textMuted;
    }
  }

  const textPrimary = pickHighContrastText(rawBg);
  const textMuted = ensureReadableColorOnBg(rawMuted, rawBg, '#cbd5e1', '#334155', 4.8);
  const eyebrowColor = ensureReadableColorOnBg(rawAccent, rawBg, '#38bdf8', '#0f172a', 4.5);

  // Ensure CTA button background stands out against the canvas background
  let ctaBg = rawPrimary;
  if (getHexContrastRatio(ctaBg, rawBg) < 2.6) {
    ctaBg = getHexContrastRatio(rawAccent, rawBg) >= 2.6 ? rawAccent : textPrimary;
  }
  const ctaText = pickHighContrastText(ctaBg);

  return {
    primary: rawPrimary,
    accent: rawAccent,
    bgDark: rawBg,
    bgLight: rawBgLight,
    textPrimary,
    textMuted,
    eyebrowColor,
    ctaBg,
    ctaText,
  };
}

/**
 * Synthesizes a sharp, context-specific eyebrow tag from the brief (location, time,
 * edition, or craft domain) so generic labels like "// SAAS ARCHIVE" or "REALESTATE" never appear.
 */
export function synthesizeContextualEyebrow(prompt: string, archetype: string): string {
  const raw = String(prompt || '').trim();
  const segments: string[] = [];
  const facts = extractLockedBriefFacts(raw);

  const limitedMatch = raw.match(/\b(\d+\s+(?:numbered\s+)?(?:pieces|jars|units|bottles|editions|seats|tickets))\b/i);
  if (limitedMatch) {
    segments.push(limitedMatch[1].toUpperCase());
  }

  if (facts.date) {
    segments.push(facts.date.toUpperCase());
  } else {
    const timeMatch = raw.match(
      /\b(doors\s+\d{1,2}:\d{2}|(?:this\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm))?)\b/i
    );
    if (timeMatch) {
      segments.push(timeMatch[1].toUpperCase());
    } else if (facts.day || facts.time) {
      segments.push([facts.day, facts.time].filter(Boolean).join(' · ').toUpperCase());
    }
  }

  if (facts.city) {
    segments.push(facts.city.toUpperCase());
  } else {
    const locationMatch = raw.match(/\b(?:in|at)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})\b/);
    if (locationMatch) {
      segments.push(locationMatch[1].toUpperCase());
    }
  }

  if (segments.length >= 2) {
    return `// ${segments.slice(0, 2).join(' · ')}`;
  }
  if (segments.length === 1) {
    const topStyle = rankStylesForPrompt(prompt, 1)[0];
    const moodTag = topStyle?.mood?.[0]?.toUpperCase() || 'CURATED EDITION';
    return `// ${segments[0]} · ${moodTag}`;
  }

  const topStyle = rankStylesForPrompt(prompt, 1)[0];
  if (topStyle) {
    return `// ${topStyle.name.toUpperCase()} · ${topStyle.era.toUpperCase()}`;
  }
  return `// ${archetype.toUpperCase()} EDITION`;
}

/**
 * Synthesizes a brief-specific call-to-action button label.
 */
export function synthesizeContextualCta(prompt: string, archetype: string): string {
  const lower = String(prompt || '').toLowerCase();
  if (/\b(engineer|hiring|recruitment|role|apply|career|architect|fellowship)\b/.test(lower)) {
    return 'APPLY FOR ROLE →';
  }
  if (/\b(doors|tickets|night|concert|festival|club|techno|live|show|premiere|symphony)\b/.test(lower)) {
    return 'SECURE TICKETS →';
  }
  if (/\b(jars|drop|batch|hoodie|capsule|pre-order|group buy|bottles)\b/.test(lower)) {
    return 'CLAIM ALLOCATION →';
  }
  if (/\b(watch|chronometer|numbered|pieces|luxury|atelier|parfum|extrait|bespoke)\b/.test(lower)) {
    return 'RESERVE PIECE →';
  }
  if (archetype === 'event') {
    return 'SECURE ACCESS →';
  }
  if (archetype === 'food') {
    return 'ORDER BATCH →';
  }
  return 'EXPLORE EDITION →';
}

/**
 * Synthesizes a context-specific supporting subheadline directly from the user's brief
 * rather than defaulting to a static archetype sentence whenever the prompt contains
 * real context, objectives, or audience details.
 */
export function synthesizeContextualSubhead(prompt: string, headline: string, archetype: string): string {
  const raw = (prompt || '')
    .replace(/^Design brief[^:]*:\s*/i, '')
    .split(/\n(?:Subject|Format|Audience|Design Direction|Headline|Tone|Brand|Palette|Rejected|Call to Action):/i)[0]
    .split(
      /\.\s*(?:Deliverable|Visual Direction|Headline|Target Audience|Tone|CTA|Palette|Brand|Rejected|Composed for|Explore 3)/i
    )[0]
    .trim();

  const words = raw.split(/\s+/).filter(Boolean);
  if (words.length >= 6) {
    // Strip first-person conversational framing ("I am launching a new...", "I want to launch...", "Create a poster for...")
    const cleaned = raw
      .replace(
        /^(?:i\s+am|i'm|we\s+are|we're|i\s+want\s+to|we\s+want\s+to|looking\s+to)?\s*(?:launching|launch|starting|start|building|creating|rebranding|promoting)\s+(?:a|an|the|new|my|our)?\s*/i,
        ''
      )
      .replace(/^(?:please\s+)?(?:create|make|design|generate|build|draft)\s+(?:a|an|the)?\s*/i, '')
      .replace(
        /^[a-z0-9\s&-]{0,42}?\b(?:poster|flyer|banner|post|ad|campaign|cover|card|graphic)\s+(?:for|about|of|featuring)\s+/i,
        ''
      )
      .replace(/["'][^"']{2,50}["']\s*/g, '')
      .replace(/^[—–\-:,.\s]+/, '')
      .trim();

    if (cleaned.length < 18 || /^(?:i\s+am|i\s+want|we\s+are|launching)\b/i.test(raw)) {
      // Synthesize crisp editorial subhead instead of echoing conversational prompt prose
      return ARCHETYPE_SUBHEADS[archetype] || ARCHETYPE_SUBHEADS.editorial;
    }

    if (cleaned.length >= 18 && cleaned.toUpperCase() !== headline.toUpperCase()) {
      const sentence = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
      return sentence.length <= 125
        ? sentence.endsWith('.')
          ? sentence
          : `${sentence}.`
        : `${sentence.slice(0, 122).trim()}...`;
    }
  }

  return ARCHETYPE_SUBHEADS[archetype] || ARCHETYPE_SUBHEADS.editorial;
}

/**
 * Synthesizes a contextual specification / metadata strip rooted in the prompt's own
 * salient terms rather than a static canned string.
 */
export function synthesizeContextualSpecStrip(prompt: string, archetype: string): string {
  const facts = extractLockedBriefFacts(prompt || '');
  const factualParts = [facts.date, facts.time, facts.city, facts.venue, facts.price]
    .filter((v): v is string => Boolean(v))
    .map((v) => v.toUpperCase());
  if (factualParts.length >= 2) {
    return factualParts.slice(0, 3).join(' // ');
  }

  const stopWords = new Set([
    'design',
    'brief',
    'from',
    'user',
    'request',
    'create',
    'make',
    'generate',
    'poster',
    'flyer',
    'banner',
    'post',
    'with',
    'that',
    'this',
    'have',
    'will',
    'your',
    'their',
    'wants',
    'need',
    'needs',
    'should',
    'into',
    'about',
    'for',
    'and',
    'the',
  ]);
  const tokens = (prompt || '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stopWords.has(w.toLowerCase()));

  const unique = Array.from(new Set(tokens.map((t) => t.toUpperCase()))).slice(0, 3);
  if (unique.length >= 2) {
    return `${unique.join(' // ')} // VERIFIED EDITION`;
  }
  return ARCHETYPE_SPECS[archetype] || ARCHETYPE_SPECS.editorial;
}

const ARCHETYPE_DEFAULT_HEADLINES: Record<string, string> = {
  food: 'SIGNATURE HERITAGE KITCHEN',
  event: 'LIVE SOUND EXPERIENCE',
  fitness: 'BUILT WITHOUT COMPROMISE',
  saas: 'INTELLIGENCE AT SCALE',
  fashion: 'NEW SEASON ARCHIVE',
  cyberpunk: 'NEO-NOIR PROTOCOL',
  luxury: 'OBSESSION IN EVERY DETAIL',
  africanMarket: 'LAGOS CREATIVE VANGUARD',
  education: 'MASTER THE FUTURE CRAFT',
  realEstate: 'ARCHITECTURAL SANCTUARY',
  ecommerce: 'ENGINEERED FOR THE ELITE',
  editorial: 'THE NEW VISUAL STANDARD',
};

/**
 * Distills a user prompt into a clean, agency-grade 2-5 word headline so raw prompt
 * meta-instructions ("Design brief...", "Create a poster for...") never appear on canvas.
 */
export function synthesizeEditorialHeadline(prompt: string, archetype: string): string {
  const raw = (prompt || '').trim();
  if (!raw) {
    return ARCHETYPE_DEFAULT_HEADLINES[archetype] || 'THE NEW VISUAL STANDARD';
  }

  // 1. Honor explicit Brand: ... or ALL-CAPS brand / quoted copy if present
  const brandLine = raw.match(/\bBrand:\s*([^\n.]{2,36})/i);
  if (brandLine && brandLine[1]) {
    return brandLine[1].trim().toUpperCase();
  }
  const capsBrand = raw.match(/\b([A-Z]{2,}(?:\s+[A-Z]{2,}){1,3})\b/);
  if (capsBrand && capsBrand[1] && !/^(?:DESIGN BRIEF|CYBER MONDAY|LIMITED 24H)$/i.test(capsBrand[1])) {
    return capsBrand[1].trim();
  }
  const quoted = raw.match(/["']([^"']{3,48})["']/);
  if (quoted && quoted[1]) {
    return quoted[1].trim().toUpperCase();
  }

  // 2. Honor explicit "Headline: ..." from structured brief
  const hlMatch = raw.match(/Headline:\s*([^.\n]{3,48})/i);
  if (hlMatch && hlMatch[1] && !/write a creative headline|minimal text/i.test(hlMatch[1])) {
    return hlMatch[1].trim().toUpperCase();
  }

  // 3. Strip prompt engineering boilerplate, first-person openers & meta verbs
  const cleaned = raw
    .replace(/^Design brief[^:]*:\s*/i, '')
    .split(/\n(?:Subject|Format|Audience|Design Direction|Headline|Tone|Brand|Palette|Rejected|Call to Action):/i)[0]
    .split(/\.\s*(?:Deliverable|Visual Direction|Headline|Target Audience|Tone|CTA|Composed for|Explore 3)/i)[0]
    .replace(/\bstyle:\s*[a-z0-9_-]+\s*(?:movement)?/gi, '')
    .replace(
      /^(?:i\s+am|i'm|we\s+are|we're|i\s+want\s+to|we\s+want\s+to|looking\s+to|want\s+to)?\s*(?:launching|launch|starting|start|building|please\s+|create|make|design|generate|build|draft|give\s+me)\s+(?:an|a|the|my|our)?\s*(?:new|minimalist|cinematic|modern|bold|luxury|vibrant|clean|professional|high-end|editorial|stunning|premium)?\s*(?:instagram|social media|facebook|linkedin|tiktok|youtube|event|promotional|marketing|advertising|editorial|brand|job|hiring|recruitment)?\s*(?:advertisement|ad|campaign|poster|flyer|banner|post|cover|card|thumbnail|story|header|graphic|design|template|slide|pitch deck)?\s*(?:for|about|of|featuring|promoting|to promote|called)?\s*(?:an|a|the|my|our)?\s*/i,
      ''
    )
    .replace(
      /^(?:an|a|the)\s+(?:minimalist|cinematic|modern|bold|luxury|vibrant|clean|premium)?\s*(?:instagram|social media|event|promotional|marketing|editorial)?\s*(?:advertisement|ad|campaign|poster|flyer|banner|post|pitch deck)\s+(?:for|about|of)\s+(?:an|a|the|my|our)?\s*/i,
      ''
    )
    .trim();

  const words = cleaned
    .replace(/[^a-zA-Z0-9\s&-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !/^(?:am|is|are|want|launching|launch|starting|make|look)$/i.test(w));

  if (words.length >= 1 && words.length <= 5) {
    return words.join(' ').toUpperCase();
  }
  if (words.length > 5) {
    return words.slice(0, 4).join(' ').toUpperCase();
  }

  return ARCHETYPE_DEFAULT_HEADLINES[archetype] || 'THE NEW VISUAL STANDARD';
}

/**
 * Composition Style 1: 50/50 Hero Split
 * Left or Top: Framed high-res hero photography with soft elevation
 * Right or Bottom: Typography lockup, pill tag, proof badge, and CTA
 */
export function buildHeroSplitComposition(opts: CompositionOptions): ArtboardDesignResult {
  const { width, height, prompt, archetype, brandKit } = opts;

  const pal = deriveContextualPalette(prompt, archetype, brandKit);
  let fontHeading = 'Kreathief023';
  let fontBody = 'Inter';

  if (brandKit) {
    if (brandKit.fonts.length > 0) {
      fontHeading = brandKit.fonts[0];
    }
    if (brandKit.fonts.length > 1) {
      fontBody = brandKit.fonts[1];
    }
  }

  const photo = resolveHeroPhoto(archetype, prompt);
  const isLandscape = width >= height;

  const layers: Layer[] = [
    // 1. Background base card
    {
      id: `bg_${uuidv4().slice(0, 8)}`,
      type: 'rectangle',
      name: 'Background Canvas',
      x: 0,
      y: 0,
      width,
      height,
      color: pal.bgDark,
      fill: pal.bgDark,
      opacity: 1,
      locked: true,
      visible: true,
      rotation: 0,
    } as any,

    // 2. Ambient background glow (kept inside canvas bounds for clean geometry)
    {
      id: `glow_${uuidv4().slice(0, 8)}`,
      type: 'circle',
      name: 'Background Ambient Glow',
      x: isLandscape ? width * 0.45 : width * 0.25,
      y: isLandscape ? height * 0.2 : height * 0.35,
      width: Math.min(width, height) * 0.5,
      height: Math.min(width, height) * 0.5,
      color: pal.accent,
      fill: pal.accent,
      opacity: 0.15,
      locked: false,
      visible: true,
      rotation: 0,
      blendMode: 'screen',
    } as any,

    // 3. Hero Photographic Image
    {
      id: `hero_img_${uuidv4().slice(0, 8)}`,
      type: 'image',
      name: `Hero Photo — ${photo.alt}`,
      src: photo.url,
      x: isLandscape ? width * 0.52 : width * 0.06,
      y: isLandscape ? height * 0.08 : height * 0.06,
      width: isLandscape ? width * 0.42 : width * 0.88,
      height: isLandscape ? height * 0.84 : height * 0.44,
      rotation: 0,
      opacity: 1,
      cornerRadius: 16,
      shadow: { color: 'rgba(0, 0, 0, 0.4)', blur: 24, offsetX: 0, offsetY: 8 },
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
    } as any,

    // 4. Subtle photo border frame
    {
      id: `frame_${uuidv4().slice(0, 8)}`,
      type: 'rectangle',
      name: 'Photo Frame Border',
      x: isLandscape ? width * 0.52 : width * 0.06,
      y: isLandscape ? height * 0.08 : height * 0.06,
      width: isLandscape ? width * 0.42 : width * 0.88,
      height: isLandscape ? height * 0.84 : height * 0.44,
      rotation: 0,
      opacity: 0.3,
      color: 'transparent',
      fill: 'transparent',
      stroke: { color: pal.accent, width: 1.5 },
      cornerRadius: 16,
      locked: false,
      visible: true,
    } as any,

    // 5. Hero Content Stack (Auto Layout Group with explicit baseline coordinates)
    ...(() => {
      const hlText = synthesizeEditorialHeadline(prompt, archetype);
      const hlWidth = isLandscape ? width * 0.4 : width * 0.8;
      const hlMeasured = measureAndFitTextBlock({
        text: hlText,
        fontFamily: fontHeading,
        fontSize: Math.max(28, Math.round(width * 0.062)),
        fontWeight: '900',
        letterSpacing: -1,
        lineHeight: 1.1,
        textTransform: 'uppercase',
        containerWidth: hlWidth,
        maxAvailableWidth: hlWidth,
        maxAvailableHeight: Math.round(height * 0.24),
        role: 'headline',
      });
      const hlFontSize = hlMeasured.fontSize;
      const hlHeight = hlMeasured.height;

      const subText = synthesizeContextualSubhead(prompt, hlText, archetype);
      const subMeasured = measureAndFitTextBlock({
        text: subText,
        fontFamily: fontBody,
        fontSize: Math.max(13, Math.round(width * 0.024)),
        fontWeight: '400',
        lineHeight: 1.4,
        containerWidth: hlWidth,
        maxAvailableWidth: hlWidth,
        maxAvailableHeight: Math.round(height * 0.16),
        role: 'subheadline',
      });
      const subFontSize = subMeasured.fontSize;
      const subHeight = subMeasured.height;

      const eyebrowText = synthesizeContextualEyebrow(prompt, archetype);
      const eyebrowFontSize = Math.max(11, Math.round(width * 0.017));
      const eyebrowMeasured = measureAndFitTextBlock({
        text: eyebrowText,
        fontFamily: fontBody,
        fontSize: eyebrowFontSize,
        fontWeight: '800',
        letterSpacing: 2,
        textTransform: 'uppercase',
        containerWidth: hlWidth,
        maxAvailableWidth: hlWidth,
        maxAvailableHeight: 36,
        role: 'eyebrow',
      });
      const pillWidth = Math.max(240, Math.min(Math.round(hlWidth), Math.round(eyebrowMeasured.maxLineWidth + 68)));
      const pillHeight = 34;

      const ctaLabel = synthesizeContextualCta(prompt, archetype);
      const ctaFontSize = Math.max(13, Math.round(width * 0.02));
      const ctaMeasured = measureAndFitTextBlock({
        text: ctaLabel,
        fontFamily: fontHeading,
        fontSize: ctaFontSize,
        fontWeight: '800',
        letterSpacing: 1.5,
        textTransform: 'uppercase',
        containerWidth: Math.max(240, Math.round(hlWidth * 0.65)),
        maxAvailableWidth: Math.round(hlWidth),
        maxAvailableHeight: 48,
        role: 'cta',
      });
      const btnWidth = Math.max(230, Math.round(ctaMeasured.maxLineWidth + 56));
      const btnHeight = 52;

      const stackGroupId = `group_stack_${uuidv4().slice(0, 8)}`;
      const btnGroupId = `group_btn_${uuidv4().slice(0, 8)}`;
      const pillGroupId = `pill_${uuidv4().slice(0, 8)}`;

      const pillY = isLandscape ? height * 0.14 : height * 0.54;
      const hlY = pillY + pillHeight + 18;
      const subY = hlY + hlHeight + 16;
      const btnY = subY + subHeight + 24;

      return [
        {
          id: stackGroupId,
          type: 'group',
          name: 'Hero Text Stack',
          x: width * 0.08,
          y: pillY,
          width: hlWidth,
          height: btnY + btnHeight - pillY,
          rotation: 0,
          opacity: 1,
          color: 'transparent',
          fill: 'transparent',
          locked: false,
          visible: true,
          autoLayout: {
            direction: 'col',
            padding: 0,
            spacing: 16,
            alignment: 'start',
            sizing: { width: 'fixed', height: 'hug' },
          },
        } as any,
        {
          id: pillGroupId,
          type: 'group',
          name: 'Category Pill',
          groupId: stackGroupId,
          x: width * 0.08,
          y: pillY,
          width: pillWidth,
          height: pillHeight,
          rotation: 0,
          opacity: 1,
          color: 'rgba(255, 255, 255, 0.08)',
          fill: 'rgba(255, 255, 255, 0.08)',
          stroke: { color: pal.eyebrowColor, width: 1 },
          cornerRadius: 999,
          locked: false,
          visible: true,
          autoLayout: {
            direction: 'row',
            padding: { top: 6, right: 16, bottom: 6, left: 16 },
            spacing: 0,
            alignment: 'center',
            sizing: { width: 'hug', height: 'hug' },
          },
        } as any,
        {
          id: `pill_text_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'Category Pill Text',
          groupId: pillGroupId,
          text: eyebrowText,
          x: width * 0.08,
          y: pillY + Math.round((pillHeight - eyebrowMeasured.fontSize * 1.15) / 2),
          width: pillWidth,
          height: Math.round(eyebrowMeasured.fontSize * 1.25),
          fontSize: eyebrowMeasured.fontSize,
          fontWeight: '800',
          fontFamily: fontBody,
          color: pal.eyebrowColor,
          letterSpacing: 2,
          textAlign: 'center',
          textTransform: 'uppercase',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
        {
          id: `headline_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'Primary Headline',
          groupId: stackGroupId,
          text: hlText,
          x: width * 0.08,
          y: hlY,
          width: hlWidth,
          height: hlHeight,
          fontSize: hlFontSize,
          fontWeight: '900',
          fontFamily: fontHeading,
          color: pal.textPrimary,
          letterSpacing: -1,
          lineHeight: 1.1,
          textAlign: 'left',
          textTransform: 'uppercase',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          autoLayout: {
            sizing: { width: 'fill', height: 'hug' },
          },
        } as any,
        {
          id: `sub_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'Subtitle Copy',
          groupId: stackGroupId,
          text: subText,
          x: width * 0.08,
          y: subY,
          width: hlWidth,
          height: subHeight,
          fontSize: subFontSize,
          fontWeight: '400',
          fontFamily: fontBody,
          color: pal.textMuted,
          lineHeight: 1.4,
          textAlign: 'left',
          rotation: 0,
          opacity: 0.95,
          locked: false,
          visible: true,
          autoLayout: {
            sizing: { width: 'fill', height: 'hug' },
          },
        } as any,
        {
          id: btnGroupId,
          type: 'group',
          name: 'CTA Button',
          groupId: stackGroupId,
          x: width * 0.08,
          y: btnY,
          width: btnWidth,
          height: btnHeight,
          rotation: 0,
          opacity: 1,
          color: pal.ctaBg,
          fill: pal.ctaBg,
          cornerRadius: 12,
          shadow: { color: 'rgba(0, 0, 0, 0.35)', blur: 16, offsetX: 0, offsetY: 6 },
          locked: false,
          visible: true,
          autoLayout: {
            direction: 'row',
            padding: { top: 14, right: 32, bottom: 14, left: 32 },
            spacing: 0,
            alignment: 'center',
            sizing: { width: 'hug', height: 'hug' },
          },
        } as any,
        {
          id: `cta_text_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'CTA Text',
          groupId: btnGroupId,
          text: ctaLabel,
          x: width * 0.08,
          y: btnY + Math.round((btnHeight - ctaMeasured.fontSize * 1.15) / 2),
          width: btnWidth,
          height: Math.round(ctaMeasured.fontSize * 1.25),
          fontSize: ctaMeasured.fontSize,
          fontWeight: '800',
          fontFamily: fontHeading,
          color: pal.ctaText,
          letterSpacing: 1.5,
          textAlign: 'center',
          textTransform: 'uppercase',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
      ];
    })(),
  ];

  // Fix pill text reference
  const pillIdx = layers.findIndex((l) => l.name === 'Category Pill');
  if (pillIdx > -1) {
    const pillId = layers[pillIdx].id;
    const pillTextIdx = layers.findIndex((l) => l.name === 'Category Pill Text');
    if (pillTextIdx > -1) {
      layers[pillTextIdx].groupId = pillId;
    }
  }

  return {
    title: `${photo.alt} (Hero Split)`,
    description: `50/50 dual-zone composition with high-definition photography and balanced typography.`,
    width,
    height,
    backgroundColor: pal.bgDark,
    backgroundGradient: {
      type: 'linear',
      angle: 145,
      colors: [
        { color: pal.bgDark, position: 0 },
        { color: pal.bgLight, position: 1 },
      ],
    },
    layers,
  };
}

/**
 * Composition Style 2: Full-Bleed Atmospheric Scrim
 * High-resolution full canvas photo + multi-stop contrast gradient overlay
 * + bold focal typography + floating dynamic discount/status badge
 */
export function buildFullBleedAtmosphericComposition(opts: CompositionOptions): ArtboardDesignResult {
  const { width, height, prompt, archetype, brandKit } = opts;

  const pal = deriveContextualPalette(prompt, archetype, brandKit);
  let fontHeading = 'Kreathief021';
  let fontBody = 'Inter';

  if (brandKit) {
    if (brandKit.fonts.length > 0) {
      fontHeading = brandKit.fonts[0];
    }
    if (brandKit.fonts.length > 1) {
      fontBody = brandKit.fonts[1];
    }
  }

  const photo = resolveHeroPhoto(archetype, prompt);
  const isLandscape = width >= height;

  const layers: Layer[] = [
    // 1. Full-Bleed Background Photo
    {
      id: `hero_bleed_${uuidv4().slice(0, 8)}`,
      type: 'image',
      name: `Full-Bleed Photo — ${photo.alt}`,
      src: photo.url,
      x: 0,
      y: 0,
      width,
      height,
      rotation: 0,
      opacity: 1,
      locked: true,
      visible: true,
      flipX: false,
      flipY: false,
    } as any,

    // 2. Multi-Stop Legibility Contrast Scrim (Darkens lower half for text)
    {
      id: `scrim_${uuidv4().slice(0, 8)}`,
      type: 'rectangle',
      name: 'Contrast Gradient Scrim',
      x: 0,
      y: 0,
      width,
      height,
      rotation: 0,
      opacity: 0.9,
      color: 'transparent',
      fill: 'transparent',
      gradient: {
        type: 'linear',
        angle: 180,
        colors: [
          { color: 'rgba(5, 5, 12, 0.2)', position: 0 },
          { color: 'rgba(5, 5, 12, 0.65)', position: 0.45 },
          { color: 'rgba(5, 5, 12, 0.96)', position: 0.9 },
        ],
      },
      locked: false,
      visible: true,
    } as any,

    // 3. Floating Tilted Badge
    {
      id: `badge_bg_${uuidv4().slice(0, 8)}`,
      type: 'rectangle',
      name: 'Floating Status Badge',
      x: width * 0.7,
      y: height * 0.08,
      width: width * 0.24,
      height: 44,
      rotation: -3,
      opacity: 1,
      color: pal.ctaBg,
      fill: pal.ctaBg,
      cornerRadius: 10,
      shadow: { color: 'rgba(0, 0, 0, 0.5)', blur: 20, offsetX: 0, offsetY: 6 },
      locked: false,
      visible: true,
    } as any,
    {
      id: `badge_txt_${uuidv4().slice(0, 8)}`,
      type: 'text',
      name: 'Badge Text',
      text: 'LIMITED DROP',
      x: width * 0.7,
      y: Math.round(height * 0.08 + 11),
      width: width * 0.24,
      height: 22,
      fontSize: Math.max(11, Math.round(width * 0.019)),
      fontWeight: '900',
      fontFamily: typeof fontHeading !== 'undefined' ? fontHeading : 'Outfit',
      color: pal.ctaText,
      letterSpacing: 2,
      textAlign: 'center',
      textTransform: 'uppercase',
      rotation: -3,
      opacity: 1,
      locked: false,
      visible: true,
    } as any,

    // 4. Accent category tag
    {
      id: `cat_tag_${uuidv4().slice(0, 8)}`,
      type: 'text',
      name: 'Eyebrow Tag',
      text: synthesizeContextualEyebrow(prompt, archetype),
      x: width * 0.08,
      y: height * 0.46,
      width: width * 0.84,
      height: 24,
      fontSize: Math.max(12, Math.round(width * 0.02)),
      fontWeight: '800',
      fontFamily: typeof fontBody !== 'undefined' ? fontBody : 'Inter',
      color: ensureReadableColorOnBg(pal.accent, '#05050c', '#38bdf8', '#0f172a', 4.8),
      letterSpacing: 3,
      textAlign: 'left',
      textTransform: 'uppercase',
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    } as any,

    // 5. Dynamic Hero Headline
    ...(() => {
      const hlText = synthesizeEditorialHeadline(prompt, archetype);
      const hlWidth = isLandscape ? width * 0.44 : width * 0.84;
      const hlMeasured = measureAndFitTextBlock({
        text: hlText,
        fontFamily: fontHeading,
        fontSize: Math.max(30, Math.round(width * 0.072)),
        fontWeight: '900',
        lineHeight: 1.08,
        textTransform: 'uppercase',
        containerWidth: hlWidth,
        maxAvailableWidth: hlWidth,
        maxAvailableHeight: Math.round(height * 0.24),
        role: 'headline',
      });
      const hlFontSize = hlMeasured.fontSize;
      const hlY = isLandscape ? height * 0.22 : height * 0.51;
      const hlHeight = hlMeasured.height;

      const subText = synthesizeContextualSubhead(prompt, hlText, archetype);
      const subWidth = isLandscape ? width * 0.4 : width * 0.7;
      const subMeasured = measureAndFitTextBlock({
        text: subText,
        fontFamily: fontBody,
        fontSize: Math.max(13, Math.round(width * 0.025)),
        fontWeight: '400',
        lineHeight: 1.35,
        containerWidth: subWidth,
        maxAvailableWidth: subWidth,
        maxAvailableHeight: Math.round(height * 0.16),
        role: 'subheadline',
      });
      const subFontSize = subMeasured.fontSize;
      const subEst = { height: subMeasured.height };
      const subY = hlY + hlHeight + 14;
      const subHeight = subEst.height;

      const ctaLabel = synthesizeContextualCta(prompt, archetype);
      const ctaFontSize = Math.max(12, Math.round(width * 0.02));
      const ctaMeasured = measureAndFitTextBlock({
        text: ctaLabel,
        fontFamily: typeof fontHeading !== 'undefined' ? fontHeading : 'Outfit',
        fontSize: ctaFontSize,
        fontWeight: '800',
        letterSpacing: 1.5,
        textTransform: 'uppercase',
        containerWidth: Math.round(width * 0.44),
        maxAvailableWidth: Math.round(width * 0.6),
        maxAvailableHeight: 48,
        role: 'cta',
      });
      const btnW = Math.max(240, Math.round(ctaMeasured.maxLineWidth + 56));
      const btnY = subY + subHeight + 22;
      const btnH = 52;
      const btnTextY = btnY + Math.round((btnH - ctaMeasured.fontSize * 1.15) / 2);

      return [
        {
          id: `headline_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'Main Headline',
          text: hlText,
          x: width * 0.08,
          y: hlY,
          width: hlWidth,
          height: hlHeight,
          fontSize: hlFontSize,
          fontWeight: '900',
          fontFamily: typeof fontHeading !== 'undefined' ? fontHeading : 'Outfit',
          color: '#ffffff',
          letterSpacing: -1,
          lineHeight: 1.05,
          textAlign: 'left',
          textTransform: 'uppercase',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          textShadow: { color: 'rgba(0, 0, 0, 0.8)', blur: 20, offsetX: 0, offsetY: 6 },
        } as any,
        {
          id: `sub_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'Supporting Subhead',
          text: subText,
          x: width * 0.08,
          y: subY,
          width: subWidth,
          height: subHeight,
          fontSize: subFontSize,
          fontWeight: '500',
          fontFamily: typeof fontBody !== 'undefined' ? fontBody : 'Inter',
          color: '#e2e8f0',
          lineHeight: 1.35,
          textAlign: 'left',
          rotation: 0,
          opacity: 0.95,
          locked: false,
          visible: true,
        } as any,
        {
          id: `cta_btn_${uuidv4().slice(0, 8)}`,
          type: 'rectangle',
          name: 'CTA Button',
          x: width * 0.08,
          y: btnY,
          width: btnW,
          height: btnH,
          rotation: 0,
          opacity: 1,
          color: ensureReadableColorOnBg(pal.ctaBg, '#05050c', '#38bdf8', '#0f172a', 3.0),
          fill: ensureReadableColorOnBg(pal.ctaBg, '#05050c', '#38bdf8', '#0f172a', 3.0),
          cornerRadius: 10,
          shadow: { color: 'rgba(0, 0, 0, 0.4)', blur: 20, offsetX: 0, offsetY: 6 },
          locked: false,
          visible: true,
        } as any,
        {
          id: `cta_text_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'CTA Text',
          text: ctaLabel,
          x: width * 0.08,
          y: btnTextY,
          width: btnW,
          height: Math.round(ctaMeasured.fontSize * 1.25),
          fontSize: ctaMeasured.fontSize,
          fontWeight: '800',
          fontFamily: typeof fontHeading !== 'undefined' ? fontHeading : 'Outfit',
          color: pickHighContrastText(ensureReadableColorOnBg(pal.ctaBg, '#05050c', '#38bdf8', '#0f172a', 3.0)),
          letterSpacing: 1.5,
          textAlign: 'center',
          textTransform: 'uppercase',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
      ];
    })(),
  ];

  return {
    title: `${photo.alt} (Full-Bleed Scrim)`,
    description: `Cinematic full-canvas photographic poster with multi-stop contrast scrim.`,
    width,
    height,
    backgroundColor: '#05050c',
    layers,
  };
}

/**
 * Composition Style 3: Floating Glassmorphism Card
 * Mood backdrop photo + frosted glass card container + inset hero visual + refined serif/sans copy
 */
export function buildGlassCardComposition(opts: CompositionOptions): ArtboardDesignResult {
  const { width, height, prompt, archetype, brandKit } = opts;

  const pal = deriveContextualPalette(prompt, archetype, brandKit);
  let fontHeading = 'Outfit';
  let fontBody = 'Inter';

  if (brandKit) {
    if (brandKit.fonts.length > 0) {
      fontHeading = brandKit.fonts[0];
    }
    if (brandKit.fonts.length > 1) {
      fontBody = brandKit.fonts[1];
    }
  }

  const photo = resolveHeroPhoto(archetype, prompt);

  const cardW = width * 0.86;
  const cardH = height * 0.86;
  const cardX = width * 0.07;
  const cardY = height * 0.07;

  const layers: Layer[] = [
    // 1. Atmosphere base background
    {
      id: `bg_base_${uuidv4().slice(0, 8)}`,
      type: 'rectangle',
      name: 'Dark Studio Base',
      x: 0,
      y: 0,
      width,
      height,
      color: pal.bgDark,
      fill: pal.bgDark,
      opacity: 1,
      locked: true,
      visible: true,
      rotation: 0,
    } as any,

    // 2. Radial atmospheric orb
    {
      id: `orb_${uuidv4().slice(0, 8)}`,
      type: 'circle',
      name: 'Ambient Orb',
      x: width * 0.5,
      y: height * 0.5,
      width: width * 0.8,
      height: width * 0.8,
      color: pal.primary,
      fill: pal.primary,
      opacity: 0.18,
      locked: false,
      visible: true,
      rotation: 0,
      blendMode: 'screen',
    } as any,

    // 3. Frosted Glass Container Card
    {
      id: `card_${uuidv4().slice(0, 8)}`,
      type: 'rectangle',
      name: 'Frosted Glass Card',
      x: cardX,
      y: cardY,
      width: cardW,
      height: cardH,
      rotation: 0,
      opacity: 1,
      color: 'rgba(18, 16, 32, 0.85)',
      fill: 'rgba(18, 16, 32, 0.85)',
      stroke: { color: 'rgba(255, 255, 255, 0.15)', width: 1.5 },
      cornerRadius: 24,
      shadow: { color: 'rgba(0, 0, 0, 0.6)', blur: 36, offsetX: 0, offsetY: 16 },
      locked: false,
      visible: true,
    } as any,

    // 4. Inset Hero Photography Frame
    {
      id: `card_photo_${uuidv4().slice(0, 8)}`,
      type: 'image',
      name: `Inset Photo — ${photo.alt}`,
      src: photo.url,
      x: cardX + cardW * 0.06,
      y: cardY + cardH * 0.06,
      width: cardW * 0.88,
      height: cardH * 0.46,
      rotation: 0,
      opacity: 1,
      cornerRadius: 16,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
    } as any,

    // 5. Eyebrow Tag
    {
      id: `tag_${uuidv4().slice(0, 8)}`,
      type: 'text',
      name: 'Brand Eyebrow',
      text: synthesizeContextualEyebrow(prompt, archetype),
      x: cardX + cardW * 0.06,
      y: cardY + cardH * 0.55,
      width: cardW * 0.88,
      height: 22,
      fontSize: Math.max(11, Math.round(width * 0.019)),
      fontWeight: '700',
      fontFamily: typeof fontBody !== 'undefined' ? fontBody : 'Inter',
      color: ensureReadableColorOnBg(pal.accent, '#121020', '#38bdf8', '#0f172a', 4.8),
      letterSpacing: 3,
      textAlign: 'left',
      textTransform: 'uppercase',
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    } as any,

    // 6. Dynamically stacked headline, specs, and CTA
    ...(() => {
      const titleText = synthesizeEditorialHeadline(prompt, archetype);
      const titleWidth = cardW * 0.88;
      const titleMeasured = measureAndFitTextBlock({
        text: titleText,
        fontFamily: fontHeading,
        fontSize: Math.max(26, Math.round(width * 0.056)),
        fontWeight: '900',
        lineHeight: 1.15,
        textTransform: 'uppercase',
        containerWidth: titleWidth,
        maxAvailableWidth: titleWidth,
        maxAvailableHeight: Math.round(cardH * 0.2),
        role: 'headline',
      });
      const titleFontSize = titleMeasured.fontSize;
      const titleY = cardY + cardH * 0.58;
      const titleHeight = titleMeasured.height;

      const specsText = synthesizeContextualSpecStrip(prompt, archetype);
      const specsMeasured = measureAndFitTextBlock({
        text: specsText,
        fontFamily: fontBody,
        fontSize: Math.max(11, Math.round(width * 0.022)),
        fontWeight: '700',
        lineHeight: 1.3,
        containerWidth: cardW * 0.88,
        maxAvailableWidth: cardW * 0.88,
        maxAvailableHeight: Math.round(cardH * 0.1),
        role: 'eyebrow',
      });
      const specsFontSize = specsMeasured.fontSize;
      const specsY = titleY + titleHeight + 14;
      const specsHeight = specsMeasured.height;

      const ctaLabel = synthesizeContextualCta(prompt, archetype);
      const ctaFontSize = Math.max(11, Math.round(width * 0.019));
      const ctaMeasured = measureAndFitTextBlock({
        text: ctaLabel,
        fontFamily: typeof fontHeading !== 'undefined' ? fontHeading : 'Outfit',
        fontSize: ctaFontSize,
        fontWeight: '800',
        letterSpacing: 1.5,
        textTransform: 'uppercase',
        containerWidth: Math.round(cardW * 0.55),
        maxAvailableWidth: Math.round(cardW * 0.85),
        maxAvailableHeight: 46,
        role: 'cta',
      });
      const btnW = Math.max(Math.round(cardW * 0.48), Math.round(ctaMeasured.maxLineWidth + 52));
      const btnY = specsY + specsHeight + 18;
      const btnH = 48;
      const btnTextY = btnY + Math.round((btnH - ctaMeasured.fontSize * 1.15) / 2);
      const resolvedCtaBg = ensureReadableColorOnBg(pal.ctaBg, '#121020', '#38bdf8', '#0f172a', 3.0);

      return [
        {
          id: `title_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'Curated Title',
          text: titleText,
          x: cardX + cardW * 0.06,
          y: titleY,
          width: titleWidth,
          height: titleHeight,
          fontSize: titleFontSize,
          fontWeight: '700',
          fontFamily: fontHeading !== 'Outfit' ? fontHeading : 'Kreathief018',
          color: '#ffffff',
          letterSpacing: -0.5,
          lineHeight: 1.15,
          textAlign: 'left',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
        {
          id: `stats_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'Key Specs',
          text: specsText,
          x: cardX + cardW * 0.06,
          y: specsY,
          width: cardW * 0.88,
          height: specsHeight,
          fontSize: specsFontSize,
          fontWeight: '500',
          fontFamily: typeof fontBody !== 'undefined' ? fontBody : 'Inter',
          color: ensureReadableColorOnBg(pal.textMuted, '#121020', '#cbd5e1', '#334155', 4.8),
          textAlign: 'left',
          rotation: 0,
          opacity: 0.95,
          locked: false,
          visible: true,
        } as any,
        {
          id: `cta_btn_${uuidv4().slice(0, 8)}`,
          type: 'rectangle',
          name: 'Action Button',
          x: cardX + cardW * 0.06,
          y: btnY,
          width: btnW,
          height: btnH,
          rotation: 0,
          opacity: 1,
          color: resolvedCtaBg,
          fill: resolvedCtaBg,
          cornerRadius: 10,
          shadow: { color: 'rgba(0, 0, 0, 0.4)', blur: 16, offsetX: 0, offsetY: 6 },
          locked: false,
          visible: true,
        } as any,
        {
          id: `cta_text_${uuidv4().slice(0, 8)}`,
          type: 'text',
          name: 'Action Button Text',
          text: ctaLabel,
          x: cardX + cardW * 0.06,
          y: btnTextY,
          width: btnW,
          height: Math.round(ctaMeasured.fontSize * 1.25),
          fontSize: ctaMeasured.fontSize,
          fontWeight: '800',
          fontFamily: typeof fontHeading !== 'undefined' ? fontHeading : 'Outfit',
          color: pickHighContrastText(resolvedCtaBg),
          letterSpacing: 1.5,
          textAlign: 'center',
          textTransform: 'uppercase',
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
        } as any,
      ];
    })(),
  ];

  return {
    title: `${photo.alt} (Glassmorphism Frame)`,
    description: `Elevated glassmorphism card showcase with inset hero photograph.`,
    width,
    height,
    backgroundColor: pal.bgDark,
    layers,
  };
}

/**
 * Composition Style 4: Structured Comparison / Pricing / Schedule Grid
 * Builds a clean multi-column information graphic for pricing tiers, feature matrices, and schedules.
 */
export function buildStructuredComparisonGridComposition(opts: CompositionOptions): ArtboardDesignResult {
  const { width, height, prompt, archetype, brandKit } = opts;
  const pal = deriveContextualPalette(prompt, archetype, brandKit);
  const headingFont = brandKit?.fonts?.[0] || 'Space Grotesk';
  const bodyFont = brandKit?.fonts?.[1] || 'Inter';
  const cardSurface = '#161b26';
  const cardSurfaceElevated = '#1e2536';
  const cardBorder = 'rgba(255,255,255,0.12)';
  const cardInk = '#f8fafc';
  const cardInkMuted = '#cbd5e1';
  const hlText = synthesizeEditorialHeadline(prompt, archetype);
  const subText = synthesizeContextualSubhead(prompt, hlText, archetype);
  const isSchedule = /\b(schedule|agenda|timetable|lineup|itinerary)\b/i.test(prompt);

  const columns = isSchedule
    ? [
        {
          tag: '09:00 AM',
          title: 'OPENING KEYNOTE',
          metric: 'MAIN STAGE',
          items: 'Product Vision\nArchitecture Deep Dive\nLive Studio Demo',
          highlighted: false,
        },
        {
          tag: '11:30 AM',
          title: 'DESIGN LABS',
          metric: 'FEATURED',
          items: 'Brand Systems\nTypography Critique\nWorkflow Automation',
          highlighted: true,
        },
        {
          tag: '03:00 PM',
          title: 'CLOSING PANEL',
          metric: 'VIP LOUNGE',
          items: 'Founder Q&A\nShowcase Review\nEvening Networking',
          highlighted: false,
        },
      ]
    : [
        {
          tag: 'STARTER',
          title: 'ESSENTIAL',
          metric: '$19/mo',
          items: '50 AI Generations\nVector & Text Tools\nStandard PNG Exports',
          highlighted: false,
        },
        {
          tag: 'RECOMMENDED',
          title: 'PRO STUDIO',
          metric: '$49/mo',
          items: 'Unlimited Generations\nBrand Kits & Mockups\n4K SVG & CMYK PDF',
          highlighted: true,
        },
        {
          tag: 'TEAM',
          title: 'ENTERPRISE',
          metric: '$149/mo',
          items: 'Shared Team Workspaces\nCustom Model Routing\nPriority SLA Support',
          highlighted: false,
        },
      ];

  const padX = Math.round(width * 0.06);
  const gap = Math.round(width * 0.025);
  const colW = Math.round((width - padX * 2 - gap * 2) / 3);
  const headerY = Math.round(height * 0.08);
  const gridY = Math.round(height * 0.28);
  const colH = Math.round(height * 0.62);

  const layers: Layer[] = [
    {
      id: `bg_${uuidv4().slice(0, 6)}`,
      type: 'rectangle',
      name: 'Canvas Background',
      x: 0,
      y: 0,
      width,
      height,
      fill: pal.bgDark,
      color: pal.bgDark,
      rotation: 0,
      opacity: 1,
      locked: true,
      visible: true,
    } as any,
    {
      id: `headline_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Primary Headline',
      text: hlText,
      x: padX,
      y: headerY,
      width: width - padX * 2,
      height: Math.round(height * 0.08),
      fontSize: Math.max(28, Math.round(width * 0.044)),
      fontWeight: '800',
      fontFamily: headingFont,
      color: pal.textPrimary,
      textAlign: 'center',
      lineHeight: 1.1,
      letterSpacing: -0.5,
      textDecoration: 'none',
      fontStyle: 'normal',
      textTransform: 'uppercase',
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    } as any,
    {
      id: `sub_${uuidv4().slice(0, 6)}`,
      type: 'text',
      name: 'Subheadline',
      text: subText,
      x: Math.round(width * 0.14),
      y: Math.round(headerY + height * 0.085),
      width: Math.round(width * 0.72),
      height: Math.round(height * 0.06),
      fontSize: Math.max(15, Math.round(width * 0.019)),
      fontWeight: '500',
      fontFamily: bodyFont,
      color: pal.textMuted,
      textAlign: 'center',
      lineHeight: 1.35,
      letterSpacing: 0,
      textDecoration: 'none',
      fontStyle: 'normal',
      textTransform: 'none',
      rotation: 0,
      opacity: 0.9,
      locked: false,
      visible: true,
    } as any,
  ];

  columns.forEach((col, idx) => {
    const cx = padX + idx * (colW + gap);
    const cardBg = col.highlighted ? cardSurfaceElevated : cardSurface;
    const borderHex = col.highlighted ? pal.accent : cardBorder;
    layers.push(
      {
        id: `col_card_${idx}_${uuidv4().slice(0, 5)}`,
        type: 'rectangle',
        name: `${col.title} Card`,
        x: cx,
        y: gridY,
        width: colW,
        height: colH,
        fill: cardBg,
        color: cardBg,
        cornerRadius: 18,
        stroke: { color: borderHex, width: col.highlighted ? 3 : 1 },
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any,
      {
        id: `col_tag_${idx}_${uuidv4().slice(0, 5)}`,
        type: 'text',
        name: `${col.title} Tag`,
        text: col.tag,
        x: cx + 20,
        y: gridY + Math.round(colH * 0.07),
        width: colW - 40,
        height: 24,
        fontSize: Math.max(11, Math.round(width * 0.013)),
        fontWeight: '800',
        fontFamily: bodyFont,
        color: col.highlighted ? pal.accent : cardInkMuted,
        textAlign: 'left',
        letterSpacing: 1.5,
        lineHeight: 1.2,
        textDecoration: 'none',
        fontStyle: 'normal',
        textTransform: 'uppercase',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any,
      {
        id: `col_title_${idx}_${uuidv4().slice(0, 5)}`,
        type: 'text',
        name: `${col.title} Title`,
        text: col.title,
        x: cx + 20,
        y: gridY + Math.round(colH * 0.14),
        width: colW - 40,
        height: 36,
        fontSize: Math.max(18, Math.round(width * 0.022)),
        fontWeight: '800',
        fontFamily: headingFont,
        color: cardInk,
        textAlign: 'left',
        letterSpacing: 0,
        lineHeight: 1.15,
        textDecoration: 'none',
        fontStyle: 'normal',
        textTransform: 'none',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any,
      {
        id: `col_metric_${idx}_${uuidv4().slice(0, 5)}`,
        type: 'text',
        name: `${col.title} Metric`,
        text: col.metric,
        x: cx + 20,
        y: gridY + Math.round(colH * 0.25),
        width: colW - 40,
        height: 52,
        fontSize: Math.max(24, Math.round(width * 0.036)),
        fontWeight: '900',
        fontFamily: headingFont,
        color: col.highlighted ? pal.accent : cardInk,
        textAlign: 'left',
        letterSpacing: -0.5,
        lineHeight: 1.1,
        textDecoration: 'none',
        fontStyle: 'normal',
        textTransform: 'none',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any,
      {
        id: `col_items_${idx}_${uuidv4().slice(0, 5)}`,
        type: 'text',
        name: `${col.title} Features`,
        text: col.items,
        x: cx + 20,
        y: gridY + Math.round(colH * 0.44),
        width: colW - 40,
        height: Math.round(colH * 0.38),
        fontSize: Math.max(13, Math.round(width * 0.016)),
        fontWeight: '500',
        fontFamily: bodyFont,
        color: cardInkMuted,
        textAlign: 'left',
        letterSpacing: 0,
        lineHeight: 1.65,
        textDecoration: 'none',
        fontStyle: 'normal',
        textTransform: 'none',
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any
    );
  });

  return {
    title: hlText,
    width,
    height,
    backgroundColor: pal.bgDark,
    layers,
    description: isSchedule ? '3-column structured event schedule grid' : '3-tier SaaS pricing & comparison matrix',
  };
}

/**
 * Intelligent Composition Selector
 * Routes semantic archetypes to their optimal visual layout framework
 */
export function buildCompositionForArchetype(
  archetype: string,
  width: number,
  height: number,
  prompt: string,
  stylePreference?: 'heroSplit' | 'fullBleed' | 'glassCard'
): ArtboardDesignResult {
  if (/\b(pricing|tier|tiers|comparison|matrix|schedule|agenda|timetable)\b/i.test(prompt)) {
    return buildStructuredComparisonGridComposition({ archetype, width, height, prompt });
  }
  if (stylePreference === 'heroSplit') {
    return buildHeroSplitComposition({ archetype, width, height, prompt });
  }
  if (stylePreference === 'fullBleed') {
    return buildFullBleedAtmosphericComposition({ archetype, width, height, prompt });
  }
  if (stylePreference === 'glassCard') {
    return buildGlassCardComposition({ archetype, width, height, prompt });
  }

  // Route default compositions through the 23,040-layout Combinatorial Parametric Layout Grammar
  // so every brief receives a structurally distinct, collision-free, WCAG-verified layout.
  return compileParametricLayout({ prompt, archetype, width, height });
}
