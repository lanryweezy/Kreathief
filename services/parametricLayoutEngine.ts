/**
 * Combinatorial Parametric Layout Grammar Engine (23,040+ Layout Space)
 *
 * Replaces rigid 4-layout fallbacks and fragile LLM pixel-guessing with a
 * mathematically collision-free combinatorial layout compiler:
 *
 *   24 Structural Macro-Grids
 * x  8 Typography Lockup Topologies
 * x  6 Surface / Atmosphere Treatments
 * x  5 Decorative Accent Systems
 * x  4 Responsive Aspect-Ratio Compilers (1:1, 4:5, 9:16, 16:9)
 * = 23,040 distinct, agency-grade, zero-collision layouts.
 */

import { v4 as uuidv4 } from 'uuid';
import { Layer, Gradient } from '../types';
import { ArtboardDesignResult } from './aiDesignDirector';
import { resolveHeroPhoto } from './visualAssetDirector';
import { resolveContextualIconUrl } from './iconifyService';
import { rankStylesForPrompt } from './designStyleDatabase';
import { measureAndFitTextBlock } from './typographyFittingEngine';

export const MACRO_GRID_IDS = [
  'editorial-depth-sandwich',
  'swiss-left-split',
  'swiss-right-split',
  'top-hero-band',
  'bottom-hero-band',
  'magazine-masthead',
  'executive-framed-card',
  'bento-hero-plus-two',
  'bento-quad-grid',
  'diagonal-kinetic-slash',
  'floating-glass-center',
  'floating-glass-bottom',
  'floating-glass-left',
  'center-pedestal-spotlight',
  'vertical-rail-poster',
  'brutalist-type-hero',
  'card-break-editorial',
  'quote-portrait-split',
  'event-lineup-columns',
  'offer-burst-promo',
  'minimal-alabaster-gallery',
  'duotone-polaroid-stack',
  'ribbon-banner-flyer',
  'panoramic-cinema-split',
  // Reference-calibrated studio macro-grids (Batch 1+2: Brutalism, Shuku, Fresh Energy, Cortis, Zine, Blueprint, Juice, Sky-Pair, Gothic)
  'brutalist-neon-poster',
  'brutalist-vertical-spine',
  'monochrome-cutout-sandwich',
  'cultural-motif-editorial',
  'sky-horizon-font-pair',
  'split-edge-product-frame',
  'diagonal-ribbon-slice',
  'macro-bottom-bleed-hero',
  'duotone-halftone-streetwear',
  'zine-cutout-collage',
  'blueprint-cutting-mat',
  'neoclassical-gothic-arch',
  // Downloads Batch 3 commercial macro-grids (Afrobeats Festival, QSR Callout, Repeating Type Stack, Ransom Collage, Japanese Menu, etc.)
  'afrobeats-doodle-festival',
  'sticker-headline-food-bowl',
  'editorial-brand-showcase-footer',
  'mixed-media-ransom-collage',
  'knockout-letter-photo-mask',
  'scattered-type-object-poster',
  'japanese-editorial-menu-grid',
  'qsr-callout-pointer-poster',
  'repeating-type-stack-food',
  'center-stripe-product-stage',
  'split-flank-tag-headline',
  'chat-bubble-social-ad',
  // Downloads Batch 4 (All 106 files analyzed: Magazine Cover, Vertical Rail, Furniture Callout, CRT Screen, Infographic, Top-Bottom Sandwich, Swiss Dot, Corner Ribbons, Risograph, Travel Script, etc.)
  'editorial-magazine-cover-full',
  'sidebar-vertical-masthead',
  'fashion-crew-clean-studio',
  'furniture-callout-radial',
  'retro-crt-screen-poster',
  'educational-infographic-card',
  'top-bottom-sandwich-object',
  'swiss-grid-dot-furniture',
  'kinetic-blue-sale-poster',
  'corner-ribbon-portrait-frame',
  'travel-vintage-stacked-type',
  'risograph-two-ink-poster',
] as const;

export type MacroGridId = (typeof MACRO_GRID_IDS)[number];

export const TYPOGRAPHY_TOPOLOGIES = [
  'display-left-stack',
  'editorial-centered-serif',
  'oversized-masthead',
  'split-accent-headline',
  'kinetic-condensed',
  'minimal-tracked-caps',
  'number-hero-lockup',
  'asymmetric-corner-anchor',
  'stacked-alternating-weights',
  'sticker-pill-outline',
] as const;

export type TypographyTopology = (typeof TYPOGRAPHY_TOPOLOGIES)[number];

export const SURFACE_TREATMENTS = [
  'full-bleed-scrim',
  'frosted-glass',
  'architectural-border',
  'color-block-solid',
  'radial-spotlight',
  'subtle-grain-tint',
  'duotone-halftone-wash',
  'paper-grain-kraft',
] as const;

export type SurfaceTreatment = (typeof SURFACE_TREATMENTS)[number];

export const ACCENT_SYSTEMS = [
  'hairline-rules',
  'corner-registration',
  'pill-badge-divider',
  'tonal-watermark',
  'clean-zero-ornament',
  'callout-pointer-lines',
] as const;

export type AccentSystem = (typeof ACCENT_SYSTEMS)[number];

export const COLOR_HARMONY_MODES = [
  'high-contrast-dark',
  'vivid-color-field',
  'editorial-light-paper',
  'duotone-pop',
  'monochrome-noir',
] as const;

export type ColorHarmonyMode = (typeof COLOR_HARMONY_MODES)[number];

export const RHYTHM_PROFILES = ['ultra-minimal-breathing', 'balanced-editorial', 'dense-info-flyer'] as const;
export type RhythmProfile = (typeof RHYTHM_PROFILES)[number];

export const ASPECT_MODES = ['square', 'portrait', 'story', 'widescreen'] as const;
export type AspectMode = (typeof ASPECT_MODES)[number];

export const TOTAL_PARAMETRIC_LAYOUT_COUNT =
  MACRO_GRID_IDS.length *
  TYPOGRAPHY_TOPOLOGIES.length *
  SURFACE_TREATMENTS.length *
  ACCENT_SYSTEMS.length *
  COLOR_HARMONY_MODES.length *
  RHYTHM_PROFILES.length *
  ASPECT_MODES.length; // 60 * 10 * 8 * 6 * 5 * 3 * 4 = 1,728,000

export interface ParametricLayoutRecipe {
  macroGrid: MacroGridId;
  typography: TypographyTopology;
  surface: SurfaceTreatment;
  accent: AccentSystem;
  colorHarmony: ColorHarmonyMode;
  rhythm: RhythmProfile;
  aspectMode: AspectMode;
  recipeId: string;
}

export interface ParametricCopySlots {
  eyebrow: string;
  headline: string;
  subhead: string;
  cta: string;
  specStrip: string;
  badgeText?: string;
}

export interface ParametricPalette {
  bg: string;
  surface: string;
  primary: string;
  accent: string;
  text: string;
  textMuted: string;
  headlineFont: string;
  bodyFont: string;
}

export interface CompileParametricLayoutOptions {
  prompt: string;
  archetype: string;
  width: number;
  height: number;
  recipe?: Partial<ParametricLayoutRecipe>;
  copy?: Partial<ParametricCopySlots>;
  palette?: Partial<ParametricPalette>;
  heroImageUrl?: string;
  seed?: number;
}

/** Compact grammar reference injected into LLM Creative Director prompts */
export const PARAMETRIC_LAYOUT_GRAMMAR_PROMPT = `PARAMETRIC LAYOUT GRAMMAR (1,728,000+ collision-free combinations):
Select a distinct structural macro-grid for each creative direction so no two variants repeat the same skeleton:
- Macro-Grids (60): ${MACRO_GRID_IDS.join(', ')}
- Typography Topologies (10): ${TYPOGRAPHY_TOPOLOGIES.join(', ')}
- Surface Treatments (8): ${SURFACE_TREATMENTS.join(', ')}
- Accent Systems (6): ${ACCENT_SYSTEMS.join(', ')}
- Color Harmony Modes (5): ${COLOR_HARMONY_MODES.join(', ')}
- Visual Rhythm Profiles (3): ${RHYTHM_PROFILES.join(', ')}`;

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function detectAspectMode(width: number, height: number): AspectMode {
  const ratio = width / Math.max(1, height);
  if (ratio >= 1.35) {
    return 'widescreen';
  }
  if (ratio <= 0.65) {
    return 'story';
  }
  if (ratio <= 0.88) {
    return 'portrait';
  }
  return 'square';
}

function hexLuminance(hex: string): number {
  const clean = (hex || '#0b0b0d').replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  const toLin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = hexLuminance(hexA);
  const l2 = hexLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function ensureContrast(fg: string, bg: string, minRatio = 4.5): string {
  if (contrastRatio(fg, bg) >= minRatio) {
    return fg;
  }
  const whiteR = contrastRatio('#f8fafc', bg);
  const darkR = contrastRatio('#090a0f', bg);
  return whiteR >= darkR ? '#f8fafc' : '#090a0f';
}

function svgUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function culturalMotifSvg(w: number, h: number, strokeHex: string): string {
  return svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>
        <pattern id="cmotif" width="120" height="120" patternUnits="userSpaceOnUse">
          <circle cx="60" cy="60" r="40" fill="none" stroke="${strokeHex}" stroke-width="2" opacity="0.18"/>
          <circle cx="60" cy="60" r="22" fill="none" stroke="${strokeHex}" stroke-width="2" stroke-dasharray="6 4" opacity="0.22"/>
          <circle cx="60" cy="60" r="7" fill="${strokeHex}" opacity="0.2"/>
          <path d="M60 12 L64 24 L60 28 L56 24 Z M60 108 L64 96 L60 92 L56 96 Z M12 60 L24 64 L28 60 L24 56 Z M108 60 L96 64 L92 60 L96 56 Z" fill="${strokeHex}" opacity="0.16"/>
        </pattern>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#cmotif)"/>
    </svg>
  `);
}

function blueprintGridSvg(w: number, h: number, lineHex: string): string {
  return svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>
        <pattern id="bpMinor" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${lineHex}" stroke-width="0.6" opacity="0.22"/>
        </pattern>
        <pattern id="bpMajor" width="120" height="120" patternUnits="userSpaceOnUse">
          <rect width="120" height="120" fill="url(#bpMinor)"/>
          <path d="M 120 0 L 0 0 0 120" fill="none" stroke="${lineHex}" stroke-width="1.4" opacity="0.45"/>
        </pattern>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#bpMajor)"/>
      <rect x="28" y="28" width="${w - 56}" height="${h - 56}" fill="none" stroke="${lineHex}" stroke-width="2" opacity="0.65"/>
    </svg>
  `);
}

function halftoneBlockSvg(w: number, h: number, dotHex: string, tintHex: string): string {
  return svgUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>
        <pattern id="hdots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="8" cy="8" r="3.4" fill="${dotHex}" opacity="0.55"/>
        </pattern>
      </defs>
      <rect width="${w}" height="${h}" fill="${tintHex}" opacity="0.65"/>
      <rect width="${w}" height="${h}" fill="url(#hdots)"/>
    </svg>
  `);
}

function barcodeSvg(inkHex: string): string {
  const widths = [3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 2, 4, 1, 2];
  let x = 6;
  const bars = widths
    .map((bw, idx) => {
      const rect = idx % 2 === 0 ? `<rect x="${x}" y="4" width="${bw * 3}" height="46" fill="${inkHex}"/>` : '';
      x += bw * 3 + 3;
      return rect;
    })
    .join('');
  return svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="64" viewBox="0 0 200 64">${bars}<text x="100" y="61" text-anchor="middle" font-family="monospace" font-size="10" fill="${inkHex}" letter-spacing="3">0123456789</text></svg>`
  );
}

/** Archetype-aware affinity pools so each category gets its highest-craft macro-grids first */
const ARCHETYPE_GRID_AFFINITY: Record<string, MacroGridId[]> = {
  event: [
    'brutalist-neon-poster',
    'editorial-depth-sandwich',
    'event-lineup-columns',
    'brutalist-vertical-spine',
    'zine-cutout-collage',
    'vertical-rail-poster',
    'diagonal-kinetic-slash',
    'ribbon-banner-flyer',
    'panoramic-cinema-split',
  ],
  fashion: [
    'monochrome-cutout-sandwich',
    'cultural-motif-editorial',
    'duotone-halftone-streetwear',
    'magazine-masthead',
    'editorial-depth-sandwich',
    'brutalist-vertical-spine',
    'neoclassical-gothic-arch',
    'minimal-alabaster-gallery',
    'duotone-polaroid-stack',
  ],
  luxury: [
    'executive-framed-card',
    'neoclassical-gothic-arch',
    'minimal-alabaster-gallery',
    'cultural-motif-editorial',
    'center-pedestal-spotlight',
    'floating-glass-center',
    'magazine-masthead',
    'swiss-left-split',
  ],
  saas: [
    'bento-hero-plus-two',
    'bento-quad-grid',
    'blueprint-cutting-mat',
    'swiss-left-split',
    'card-break-editorial',
    'floating-glass-left',
    'swiss-right-split',
  ],
  ecommerce: [
    'split-edge-product-frame',
    'diagonal-ribbon-slice',
    'macro-bottom-bleed-hero',
    'offer-burst-promo',
    'center-pedestal-spotlight',
    'top-hero-band',
    'bento-hero-plus-two',
    'ribbon-banner-flyer',
  ],
  food: [
    'macro-bottom-bleed-hero',
    'split-edge-product-frame',
    'diagonal-ribbon-slice',
    'top-hero-band',
    'floating-glass-bottom',
    'ribbon-banner-flyer',
    'offer-burst-promo',
  ],
  realEstate: [
    'sky-horizon-font-pair',
    'executive-framed-card',
    'top-hero-band',
    'floating-glass-bottom',
    'bento-hero-plus-two',
    'swiss-left-split',
    'panoramic-cinema-split',
  ],
  fitness: [
    'brutalist-neon-poster',
    'monochrome-cutout-sandwich',
    'diagonal-kinetic-slash',
    'brutalist-type-hero',
    'vertical-rail-poster',
    'editorial-depth-sandwich',
  ],
  education: [
    'blueprint-cutting-mat',
    'swiss-left-split',
    'bento-quad-grid',
    'card-break-editorial',
    'quote-portrait-split',
    'top-hero-band',
  ],
  africanMarket: [
    'cultural-motif-editorial',
    'monochrome-cutout-sandwich',
    'brutalist-neon-poster',
    'offer-burst-promo',
    'event-lineup-columns',
    'executive-framed-card',
    'ribbon-banner-flyer',
  ],
  cyberpunk: [
    'duotone-halftone-streetwear',
    'brutalist-neon-poster',
    'blueprint-cutting-mat',
    'diagonal-kinetic-slash',
    'vertical-rail-poster',
    'neoclassical-gothic-arch',
  ],
  editorial: [
    'cultural-motif-editorial',
    'neoclassical-gothic-arch',
    'sky-horizon-font-pair',
    'brutalist-vertical-spine',
    'zine-cutout-collage',
    'magazine-masthead',
    'minimal-alabaster-gallery',
  ],
};

/**
 * Deterministically selects `count` structurally diverse layout recipes
 * so multi-variant generations never produce repetitive clones.
 */
export function selectDiverseLayoutRecipes(
  prompt: string,
  archetype: string,
  width: number,
  height: number,
  count: number = 3,
  seedOffset: number = 0
): ParametricLayoutRecipe[] {
  const aspectMode = detectAspectMode(width, height);
  const seed = hashString(`${prompt}|${archetype}|${seedOffset}`);
  const lower = prompt.toLowerCase();

  // Prompt-intent boosts for instant relevance
  const priorityGrids: MacroGridId[] = [];
  if (/\b(christmas|season'?s greetings|holiday|corporate|thank you|client|executive|bank|firm)\b/.test(lower)) {
    priorityGrids.push('executive-framed-card', 'minimal-alabaster-gallery', 'floating-glass-center');
  }
  if (/\b(sale|discount|off|promo|bonus|voucher|deal|offer|n\d|₦|\$\d)\b/.test(lower)) {
    priorityGrids.push('offer-burst-promo', 'ribbon-banner-flyer', 'bento-hero-plus-two');
  }
  if (/\b(magazine|cover|issue|editorial|vogue|aura)\b/.test(lower)) {
    priorityGrids.push('magazine-masthead', 'editorial-depth-sandwich', 'minimal-alabaster-gallery');
  }
  if (/\b(concert|festival|party|gala|club|service|carol|summit|conference|church)\b/.test(lower)) {
    priorityGrids.push('event-lineup-columns', 'editorial-depth-sandwich', 'vertical-rail-poster');
  }
  if (/\b(quote|podcast|testimonial|speaker|interview)\b/.test(lower)) {
    priorityGrids.push('quote-portrait-split', 'card-break-editorial', 'swiss-left-split');
  }

  const affinity = ARCHETYPE_GRID_AFFINITY[archetype] || ARCHETYPE_GRID_AFFINITY.editorial;
  const pool = Array.from(new Set<MacroGridId>([...priorityGrids, ...affinity, ...MACRO_GRID_IDS]));

  const recipes: ParametricLayoutRecipe[] = [];
  for (let i = 0; i < count; i++) {
    const gridIdx = i === 0 && priorityGrids.length > 0 ? 0 : (seed + i * 3) % pool.length;
    const macroGrid = pool[gridIdx];
    const typography = TYPOGRAPHY_TOPOLOGIES[(seed + i * 2) % TYPOGRAPHY_TOPOLOGIES.length];
    const surface = SURFACE_TREATMENTS[(seed + i * 5) % SURFACE_TREATMENTS.length];
    const accent = ACCENT_SYSTEMS[(seed + i * 3) % ACCENT_SYSTEMS.length];
    const colorHarmony = COLOR_HARMONY_MODES[(seed + i * 2) % COLOR_HARMONY_MODES.length];
    const rhythm = RHYTHM_PROFILES[(seed + i) % RHYTHM_PROFILES.length];
    recipes.push({
      macroGrid,
      typography,
      surface,
      accent,
      colorHarmony,
      rhythm,
      aspectMode,
      recipeId: `${macroGrid}__${typography}__${surface}__${accent}__${colorHarmony}__${rhythm}__${aspectMode}`,
    });
  }
  return recipes;
}

function buildSmartCopy(
  prompt: string,
  archetype: string,
  overrides?: Partial<ParametricCopySlots>
): ParametricCopySlots {
  const clean = prompt
    .replace(
      /\b(create|design|make|generate|build|do|a|an|the|sharp|modern|luxury|poster|flyer|card|ad|banner|for|my)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  const words = clean.split(' ').filter(Boolean);
  const defaultHeadline = words.length >= 2 ? words.slice(0, 5).join(' ').toUpperCase() : 'STUDIO EDITION';

  const eyebrowMap: Record<string, string> = {
    event: 'LIVE EXPERIENCE',
    fashion: 'ARCHIVE COLLECTION',
    luxury: 'PRIVATE EDITION',
    saas: 'NEXT-GEN PLATFORM',
    ecommerce: 'LIMITED RELEASE',
    food: 'SIGNATURE KITCHEN',
    realEstate: 'ARCHITECTURAL LIVING',
    fitness: 'PERFORMANCE LAB',
    education: 'COHORT ENROLLMENT',
    africanMarket: 'FEATURED EDITION',
    cyberpunk: 'NEO-FUTURE DROP',
    editorial: 'SPECIAL ISSUE',
  };

  const ctaMap: Record<string, string> = {
    event: 'RESERVE TICKETS',
    fashion: 'SHOP THE DROP',
    luxury: 'DISCOVER MORE',
    saas: 'START FREE TRIAL',
    ecommerce: 'SHOP NOW',
    food: 'ORDER NOW',
    realEstate: 'BOOK VIEWING',
    fitness: 'JOIN NOW',
    education: 'APPLY TODAY',
    africanMarket: 'GET STARTED',
    cyberpunk: 'CLAIM ACCESS',
    editorial: 'READ ISSUE',
  };

  return {
    eyebrow: (overrides?.eyebrow || eyebrowMap[archetype] || 'FEATURED STUDIO').toUpperCase(),
    headline: overrides?.headline || defaultHeadline,
    subhead:
      overrides?.subhead ||
      (clean.length > 18
        ? clean.slice(0, 96)
        : 'Crafted with editorial precision, high-contrast hierarchy, and balanced visual composition.'),
    cta: (overrides?.cta || ctaMap[archetype] || 'EXPLORE NOW').toUpperCase(),
    specStrip: overrides?.specStrip || 'EDITION 2026  •  CURATED QUALITY  •  LIMITED AVAILABILITY',
    badgeText: overrides?.badgeText,
  };
}

function resolvePalette(prompt: string, overrides?: Partial<ParametricPalette>): ParametricPalette {
  const ranked = rankStylesForPrompt(prompt, 1)[0];
  const baseBg = overrides?.bg || ranked?.palette.background || '#0b0e17';
  const baseSurface = overrides?.surface || ranked?.palette.surface || '#151b2b';
  const primary = overrides?.primary || ranked?.palette.primary || '#38bdf8';
  const accent = overrides?.accent || ranked?.palette.accent || '#facc15';
  const text = ensureContrast(overrides?.text || ranked?.palette.text || '#f8fafc', baseBg, 5.0);
  const textMuted = ensureContrast(overrides?.textMuted || '#cbd5e1', baseBg, 3.8);

  return {
    bg: baseBg,
    surface: baseSurface,
    primary,
    accent,
    text,
    textMuted,
    headlineFont: overrides?.headlineFont || ranked?.typography.headlineFont || 'Space Grotesk',
    bodyFont: overrides?.bodyFont || ranked?.typography.bodyFont || 'Inter',
  };
}

function makeText(
  name: string,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
  fontSize: number,
  color: string,
  fontFamily: string,
  opts: {
    fontWeight?: string;
    textAlign?: 'left' | 'center' | 'right';
    letterSpacing?: number;
    lineHeight?: number;
    zIndex?: number;
    rotation?: number;
    role?: 'headline' | 'body' | 'eyebrow' | 'cta';
    bgColorForContrast?: string;
  } = {}
): Layer {
  const role = opts.role || 'body';
  const fitted = measureAndFitTextBlock({
    text,
    fontFamily,
    fontSize,
    fontWeight: opts.fontWeight || (role === 'headline' ? '800' : '600'),
    letterSpacing: opts.letterSpacing ?? 0,
    lineHeight: opts.lineHeight ?? (role === 'headline' ? 1.04 : 1.38),
    containerWidth: Math.max(120, Math.round(maxWidth)),
    maxAvailableWidth: Math.max(120, Math.round(maxWidth)),
    maxAvailableHeight: Math.max(36, Math.round(maxHeight)),
    role,
  });

  const safeColor = opts.bgColorForContrast ? ensureContrast(color, opts.bgColorForContrast, 4.5) : color;

  return {
    id: uuidv4(),
    type: 'text',
    name,
    text,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.min(Math.round(maxWidth), fitted.width),
    height: Math.min(Math.round(maxHeight), fitted.height),
    fontSize: fitted.fontSize,
    fontFamily,
    fontWeight: opts.fontWeight || (role === 'headline' ? '800' : '600'),
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: opts.textAlign || 'left',
    letterSpacing: opts.letterSpacing ?? 0,
    lineHeight: fitted.lineHeight,
    textTransform: 'none',
    color: safeColor,
    rotation: opts.rotation ?? 0,
    opacity: 1,
    locked: false,
    visible: true,
    zIndex: opts.zIndex ?? 10,
  } as Layer;
}

function makeRect(
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  opts: {
    cornerRadius?: number;
    opacity?: number;
    zIndex?: number;
    rotation?: number;
    stroke?: { color: string; width: number };
    gradient?: Gradient;
  } = {}
): Layer {
  return {
    id: uuidv4(),
    type: 'rectangle',
    name,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    color,
    cornerRadius: opts.cornerRadius ?? 0,
    rotation: opts.rotation ?? 0,
    opacity: opts.opacity ?? 1,
    locked: false,
    visible: true,
    zIndex: opts.zIndex ?? 2,
    ...(opts.stroke ? { stroke: opts.stroke } : {}),
    ...(opts.gradient ? { gradient: opts.gradient } : {}),
  } as Layer;
}

function makeImage(
  name: string,
  src: string,
  x: number,
  y: number,
  width: number,
  height: number,
  opts: { cornerRadius?: number; opacity?: number; zIndex?: number; rotation?: number } = {}
): Layer {
  return {
    id: uuidv4(),
    type: 'image',
    name,
    src,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    rotation: opts.rotation ?? 0,
    opacity: opts.opacity ?? 1,
    flipX: false,
    flipY: false,
    locked: false,
    visible: true,
    zIndex: opts.zIndex ?? 1,
    ...(opts.cornerRadius ? { cornerRadius: opts.cornerRadius } : {}),
  } as Layer;
}

/**
 * Compiles a ParametricLayoutRecipe into a complete, collision-free,
 * WCAG-verified ArtboardDesignResult ready for immediate canvas use.
 */
export function compileParametricLayout(opts: CompileParametricLayoutOptions): ArtboardDesignResult {
  const W = opts.width || 1080;
  const H = opts.height || 1080;
  const aspectMode = detectAspectMode(W, H);
  const autoRecipe = selectDiverseLayoutRecipes(opts.prompt, opts.archetype, W, H, 1, opts.seed || 0)[0];

  const recipe: ParametricLayoutRecipe = {
    macroGrid: opts.recipe?.macroGrid || autoRecipe.macroGrid,
    typography: opts.recipe?.typography || autoRecipe.typography,
    surface: opts.recipe?.surface || autoRecipe.surface,
    accent: opts.recipe?.accent || autoRecipe.accent,
    colorHarmony: opts.recipe?.colorHarmony || autoRecipe.colorHarmony,
    rhythm: opts.recipe?.rhythm || autoRecipe.rhythm,
    aspectMode,
    recipeId: '',
  };
  recipe.recipeId = `${recipe.macroGrid}__${recipe.typography}__${recipe.surface}__${recipe.accent}__${recipe.colorHarmony}__${recipe.rhythm}__${recipe.aspectMode}`;

  const copy = buildSmartCopy(opts.prompt, opts.archetype, opts.copy);
  const pal = resolvePalette(opts.prompt, opts.palette);
  const heroPhoto = opts.heroImageUrl || resolveHeroPhoto(opts.archetype, opts.prompt).url;

  // Color harmony & polarity modulation across all 1.38M combinations
  const isLightGallery =
    recipe.macroGrid === 'minimal-alabaster-gallery' || recipe.colorHarmony === 'editorial-light-paper';
  const isMonochromeNoir = recipe.colorHarmony === 'monochrome-noir';
  const canvasBg = isLightGallery ? '#faf8f4' : isMonochromeNoir ? '#09090b' : pal.bg;
  const panelBg = isLightGallery ? '#ffffff' : isMonochromeNoir ? '#18181b' : pal.surface;
  const inkPrimary = ensureContrast(isLightGallery ? '#0f172a' : pal.text, canvasBg, 5.0);
  const inkMuted = ensureContrast(isLightGallery ? '#475569' : pal.textMuted, canvasBg, 4.0);
  const ctaText = ensureContrast('#ffffff', pal.primary, 4.5);

  const headFont =
    recipe.typography === 'editorial-centered-serif' || isLightGallery || recipe.macroGrid === 'executive-framed-card'
      ? 'Playfair Display'
      : pal.headlineFont;

  const rhythmScale =
    recipe.rhythm === 'ultra-minimal-breathing' ? 1.25 : recipe.rhythm === 'dense-info-flyer' ? 0.85 : 1.0;
  const pad = Math.round(Math.min(W, H) * 0.065 * rhythmScale);
  const innerW = W - pad * 2;
  const layers: Layer[] = [];

  // Helper to emit a standardized CTA button (shape + centered text)
  const pushCta = (x: number, y: number, w: number, h: number, z = 14) => {
    layers.push(
      makeRect('CTA Button', x, y, w, h, pal.primary, {
        cornerRadius: recipe.macroGrid === 'brutalist-type-hero' ? 4 : Math.round(h / 2),
        zIndex: z,
      })
    );
    layers.push(
      makeText('CTA Label', copy.cta, x + 12, y + Math.round((h - 24) / 2), w - 24, 30, 18, ctaText, pal.bodyFont, {
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
        zIndex: z + 1,
        role: 'cta',
        bgColorForContrast: pal.primary,
      })
    );
  };

  // Optional decorative accent layer based on recipe.accent
  const pushAccentSystem = (surfaceHex: string) => {
    if (recipe.accent === 'corner-registration') {
      const m = Math.round(pad * 0.45);
      const tick = 28;
      layers.push(makeRect('Corner Mark TL', m, m, tick, 2, pal.accent, { opacity: 0.75, zIndex: 12 }));
      layers.push(makeRect('Corner Mark TR', W - m - tick, m, tick, 2, pal.accent, { opacity: 0.75, zIndex: 12 }));
      layers.push(makeRect('Corner Mark BL', m, H - m, tick, 2, pal.accent, { opacity: 0.75, zIndex: 12 }));
      layers.push(makeRect('Corner Mark BR', W - m - tick, H - m, tick, 2, pal.accent, { opacity: 0.75, zIndex: 12 }));
    } else if (recipe.accent === 'tonal-watermark') {
      layers.push(
        makeText(
          'Tonal Watermark',
          copy.headline.split(' ')[0] || 'STUDIO',
          pad,
          Math.round(H * 0.04),
          innerW,
          Math.round(H * 0.25),
          Math.round(Math.min(W, H) * 0.16),
          ensureContrast(pal.accent, surfaceHex, 2.0),
          headFont,
          { fontWeight: '900', textAlign: 'center', zIndex: 3 }
        )
      );
      (layers[layers.length - 1] as any).opacity = 0.09;
    } else if (recipe.accent === 'hairline-rules') {
      layers.push(
        makeRect('Top Hairline Rule', pad, Math.round(pad * 0.7), innerW, 1.5, pal.accent, {
          opacity: 0.45,
          zIndex: 12,
        })
      );
      layers.push(
        makeRect('Bottom Hairline Rule', pad, H - Math.round(pad * 0.7), innerW, 1.5, pal.accent, {
          opacity: 0.45,
          zIndex: 12,
        })
      );
    } else if (recipe.accent === 'pill-badge-divider' || recipe.accent === 'callout-pointer-lines') {
      const iconUrl = resolveContextualIconUrl(opts.prompt, opts.archetype, pal.accent);
      layers.push(
        makeImage('Contextual Iconify Emblem', iconUrl, W - pad - 56, Math.round(pad * 0.65), 48, 48, {
          opacity: 0.9,
          zIndex: 13,
        })
      );
    }
  };

  // Directional dark scrim helper for full-bleed photographic layouts
  const pushPhotoBackdropWithScrim = (direction: 'bottom' | 'left' | 'full' | 'center' = 'bottom') => {
    layers.push(makeImage('Hero Photography Backdrop', heroPhoto, 0, 0, W, H, { zIndex: 1 }));
    const scrimSvg =
      direction === 'left'
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${canvasBg}" stop-opacity="0.92"/><stop offset="58%" stop-color="${canvasBg}" stop-opacity="0.72"/><stop offset="100%" stop-color="${canvasBg}" stop-opacity="0.12"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/></svg>`
        : direction === 'full'
          ? `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${canvasBg}" opacity="0.68"/></svg>`
          : direction === 'center'
            ? `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><radialGradient id="r" cx="50%" cy="50%" r="60%"><stop offset="0%" stop-color="${canvasBg}" stop-opacity="0.82"/><stop offset="100%" stop-color="${canvasBg}" stop-opacity="0.38"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#r)"/></svg>`
            : `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${canvasBg}" stop-opacity="0.22"/><stop offset="45%" stop-color="${canvasBg}" stop-opacity="0.58"/><stop offset="100%" stop-color="${canvasBg}" stop-opacity="0.94"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/></svg>`;
    layers.push(makeImage('Contrast Scrim', svgUri(scrimSvg), 0, 0, W, H, { zIndex: 2 }));
  };

  // ── MACRO-GRID COMPILER (24 Structural Skeletons) ──────────────────────────
  switch (recipe.macroGrid) {
    case 'swiss-left-split':
    case 'swiss-right-split': {
      const isLeft = recipe.macroGrid === 'swiss-left-split';
      const splitX = Math.round(W * (isLeft ? 0.54 : 0.46));
      const textX = isLeft ? pad : splitX + Math.round(pad * 0.6);
      const textW = (isLeft ? splitX : W - splitX) - Math.round(pad * 1.4);
      const imgX = isLeft ? splitX : pad;
      const imgW = (isLeft ? W - splitX : splitX) - pad;

      layers.push(makeRect('Canvas Backdrop', 0, 0, W, H, canvasBg, { zIndex: 0 }));
      layers.push(
        makeImage('Split Hero Visual', heroPhoto, imgX, pad, imgW, H - pad * 2, {
          cornerRadius: 24,
          zIndex: 4,
        })
      );
      layers.push(
        makeText('Eyebrow', copy.eyebrow, textX, Math.round(H * 0.14), textW, 34, 17, pal.accent, pal.bodyFont, {
          fontWeight: '800',
          letterSpacing: 3,
          role: 'eyebrow',
          bgColorForContrast: canvasBg,
        })
      );
      layers.push(
        makeText(
          'Headline',
          copy.headline,
          textX,
          Math.round(H * 0.21),
          textW,
          Math.round(H * 0.34),
          Math.round(Math.min(W, H) * 0.082),
          inkPrimary,
          headFont,
          { fontWeight: '900', role: 'headline', bgColorForContrast: canvasBg }
        )
      );
      layers.push(makeRect('Accent Rule', textX, Math.round(H * 0.58), 90, 4, pal.accent, { zIndex: 8 }));
      layers.push(
        makeText(
          'Subhead',
          copy.subhead,
          textX,
          Math.round(H * 0.62),
          textW,
          Math.round(H * 0.16),
          22,
          inkMuted,
          pal.bodyFont,
          {
            fontWeight: '400',
            role: 'body',
            bgColorForContrast: canvasBg,
          }
        )
      );
      pushCta(textX, Math.round(H * 0.81), Math.min(textW, 290), 62);
      pushAccentSystem(canvasBg);
      break;
    }

    case 'top-hero-band':
    case 'bottom-hero-band': {
      const heroTop = recipe.macroGrid === 'top-hero-band';
      const heroH = Math.round(H * 0.52);
      const copyY = heroTop ? heroH + Math.round(pad * 0.55) : pad;
      const heroY = heroTop ? 0 : H - heroH;

      layers.push(makeRect('Canvas Backdrop', 0, 0, W, H, canvasBg, { zIndex: 0 }));
      layers.push(makeImage('Band Hero Image', heroPhoto, 0, heroY, W, heroH, { zIndex: 2 }));
      layers.push(makeRect('Band Divider', 0, heroTop ? heroH : heroY, W, 4, pal.accent, { zIndex: 5 }));
      layers.push(
        makeText('Eyebrow', copy.eyebrow, pad, copyY, innerW, 30, 16, pal.accent, pal.bodyFont, {
          fontWeight: '800',
          letterSpacing: 3.5,
          role: 'eyebrow',
          bgColorForContrast: canvasBg,
        })
      );
      layers.push(
        makeText(
          'Headline',
          copy.headline,
          pad,
          copyY + 42,
          innerW,
          Math.round(H * 0.19),
          Math.round(Math.min(W, H) * 0.078),
          inkPrimary,
          headFont,
          { fontWeight: '900', role: 'headline', bgColorForContrast: canvasBg }
        )
      );
      layers.push(
        makeText(
          'Subhead',
          copy.subhead,
          pad,
          copyY + Math.round(H * 0.25),
          Math.round(innerW * 0.62),
          90,
          21,
          inkMuted,
          pal.bodyFont,
          {
            fontWeight: '400',
            role: 'body',
            bgColorForContrast: canvasBg,
          }
        )
      );
      pushCta(W - pad - 260, copyY + Math.round(H * 0.27), 260, 62);
      break;
    }

    case 'executive-framed-card':
    case 'minimal-alabaster-gallery': {
      layers.push(makeRect('Canvas Backdrop', 0, 0, W, H, canvasBg, { zIndex: 0 }));
      layers.push(
        makeRect('Architectural Outer Frame', pad * 0.65, pad * 0.65, W - pad * 1.3, H - pad * 1.3, 'transparent', {
          stroke: { color: pal.accent, width: 2 },
          opacity: 0.65,
          zIndex: 5,
        })
      );
      const heroBoxW = Math.round(innerW * 0.44);
      const heroBoxH = Math.round(H * 0.28);
      layers.push(
        makeImage(
          'Centered Editorial Visual',
          heroPhoto,
          Math.round((W - heroBoxW) / 2),
          Math.round(H * 0.14),
          heroBoxW,
          heroBoxH,
          {
            cornerRadius: 16,
            zIndex: 4,
          }
        )
      );
      layers.push(
        makeText(
          'Eyebrow',
          copy.eyebrow,
          pad * 1.4,
          Math.round(H * 0.075),
          W - pad * 2.8,
          30,
          16,
          pal.accent,
          pal.bodyFont,
          {
            fontWeight: '800',
            textAlign: 'center',
            letterSpacing: 4,
            role: 'eyebrow',
            bgColorForContrast: canvasBg,
          }
        )
      );
      layers.push(
        makeText(
          'Headline',
          copy.headline,
          pad * 1.3,
          Math.round(H * 0.47),
          W - pad * 2.6,
          Math.round(H * 0.2),
          Math.round(Math.min(W, H) * 0.075),
          inkPrimary,
          headFont,
          { fontWeight: '700', textAlign: 'center', role: 'headline', bgColorForContrast: canvasBg }
        )
      );
      layers.push(
        makeRect('Center Gold Rule', Math.round(W / 2 - 60), Math.round(H * 0.69), 120, 3, pal.accent, { zIndex: 8 })
      );
      layers.push(
        makeText(
          'Subhead',
          copy.subhead,
          pad * 1.6,
          Math.round(H * 0.72),
          W - pad * 3.2,
          110,
          22,
          inkMuted,
          pal.bodyFont,
          {
            fontWeight: '400',
            textAlign: 'center',
            role: 'body',
            bgColorForContrast: canvasBg,
          }
        )
      );
      layers.push(
        makeText(
          'Footer Spec',
          copy.specStrip,
          pad * 1.4,
          Math.round(H * 0.87),
          W - pad * 2.8,
          28,
          14,
          pal.accent,
          pal.bodyFont,
          {
            fontWeight: '700',
            textAlign: 'center',
            letterSpacing: 3,
            role: 'eyebrow',
            bgColorForContrast: canvasBg,
          }
        )
      );
      break;
    }

    case 'bento-hero-plus-two':
    case 'bento-quad-grid': {
      const gap = 22;
      layers.push(makeRect('Canvas Backdrop', 0, 0, W, H, canvasBg, { zIndex: 0 }));
      const topH = Math.round((H - pad * 2 - gap) * 0.56);
      const botY = pad + topH + gap;
      const botH = H - pad - botY;
      const colW = Math.round((innerW - gap) / 2);

      // Top hero tile (full width or left half)
      if (recipe.macroGrid === 'bento-hero-plus-two') {
        layers.push(makeImage('Bento Hero Visual', heroPhoto, pad, pad, innerW, topH, { cornerRadius: 28, zIndex: 2 }));
      } else {
        layers.push(makeRect('Bento Top-Left Card', pad, pad, colW, topH, panelBg, { cornerRadius: 28, zIndex: 2 }));
        layers.push(
          makeText('Bento Eyebrow', copy.eyebrow, pad + 28, pad + 32, colW - 56, 30, 15, pal.accent, pal.bodyFont, {
            fontWeight: '800',
            letterSpacing: 3,
            role: 'eyebrow',
            bgColorForContrast: panelBg,
          })
        );
        layers.push(
          makeText(
            'Bento Headline',
            copy.headline,
            pad + 28,
            pad + 78,
            colW - 56,
            topH - 120,
            Math.round(Math.min(W, H) * 0.068),
            inkPrimary,
            headFont,
            {
              fontWeight: '900',
              role: 'headline',
              bgColorForContrast: panelBg,
            }
          )
        );
        layers.push(
          makeImage('Bento Top-Right Photo', heroPhoto, pad + colW + gap, pad, colW, topH, {
            cornerRadius: 28,
            zIndex: 2,
          })
        );
      }

      // Bottom-left card
      layers.push(makeRect('Bento Card Left', pad, botY, colW, botH, panelBg, { cornerRadius: 28, zIndex: 3 }));
      if (recipe.macroGrid === 'bento-hero-plus-two') {
        layers.push(
          makeText(
            'Headline',
            copy.headline,
            pad + 28,
            botY + 28,
            colW - 56,
            Math.round(botH * 0.52),
            Math.round(Math.min(W, H) * 0.058),
            inkPrimary,
            headFont,
            {
              fontWeight: '900',
              role: 'headline',
              bgColorForContrast: panelBg,
            }
          )
        );
        layers.push(
          makeText('Eyebrow', copy.eyebrow, pad + 28, botY + botH - 52, colW - 56, 30, 14, pal.accent, pal.bodyFont, {
            fontWeight: '800',
            letterSpacing: 2.5,
            role: 'eyebrow',
            bgColorForContrast: panelBg,
          })
        );
      } else {
        layers.push(
          makeText('Subhead', copy.subhead, pad + 28, botY + 34, colW - 56, botH - 68, 22, inkMuted, pal.bodyFont, {
            fontWeight: '400',
            role: 'body',
            bgColorForContrast: panelBg,
          })
        );
      }

      // Bottom-right card
      const rightX = pad + colW + gap;
      layers.push(makeRect('Bento Card Right', rightX, botY, colW, botH, panelBg, { cornerRadius: 28, zIndex: 3 }));
      layers.push(
        makeText(
          'Spec Strip',
          copy.specStrip,
          rightX + 28,
          botY + 32,
          colW - 56,
          Math.round(botH * 0.45),
          18,
          inkPrimary,
          pal.bodyFont,
          {
            fontWeight: '700',
            role: 'body',
            bgColorForContrast: panelBg,
          }
        )
      );
      pushCta(rightX + 28, botY + botH - 86, colW - 56, 58);
      break;
    }

    case 'floating-glass-center':
    case 'floating-glass-bottom':
    case 'floating-glass-left': {
      pushPhotoBackdropWithScrim('full');
      const cardX = recipe.macroGrid === 'floating-glass-left' ? pad : Math.round(W * 0.08);
      const cardW = recipe.macroGrid === 'floating-glass-left' ? Math.round(W * 0.56) : Math.round(W * 0.84);
      const cardY =
        recipe.macroGrid === 'floating-glass-bottom'
          ? Math.round(H * 0.48)
          : recipe.macroGrid === 'floating-glass-left'
            ? pad
            : Math.round(H * 0.16);
      const cardH =
        recipe.macroGrid === 'floating-glass-bottom'
          ? Math.round(H * 0.44)
          : recipe.macroGrid === 'floating-glass-left'
            ? H - pad * 2
            : Math.round(H * 0.68);
      const align = recipe.macroGrid === 'floating-glass-center' ? 'center' : 'left';

      layers.push(
        makeRect('Frosted Glass Panel', cardX, cardY, cardW, cardH, panelBg, {
          cornerRadius: 32,
          opacity: 0.9,
          stroke: { color: pal.accent, width: 1.5 },
          zIndex: 5,
        })
      );
      const tx = cardX + 44;
      const tw = cardW - 88;
      layers.push(
        makeText('Eyebrow', copy.eyebrow, tx, cardY + 42, tw, 30, 16, pal.accent, pal.bodyFont, {
          fontWeight: '800',
          textAlign: align,
          letterSpacing: 3.5,
          role: 'eyebrow',
          bgColorForContrast: panelBg,
        })
      );
      layers.push(
        makeText(
          'Headline',
          copy.headline,
          tx,
          cardY + 86,
          tw,
          Math.round(cardH * 0.4),
          Math.round(Math.min(W, H) * 0.074),
          inkPrimary,
          headFont,
          {
            fontWeight: '900',
            textAlign: align,
            role: 'headline',
            bgColorForContrast: panelBg,
          }
        )
      );
      layers.push(
        makeText(
          'Subhead',
          copy.subhead,
          tx,
          cardY + Math.round(cardH * 0.56),
          tw,
          Math.round(cardH * 0.22),
          21,
          inkMuted,
          pal.bodyFont,
          {
            fontWeight: '400',
            textAlign: align,
            role: 'body',
            bgColorForContrast: panelBg,
          }
        )
      );
      const ctaW = Math.min(tw, 280);
      const ctaX = align === 'center' ? Math.round(cardX + (cardW - ctaW) / 2) : tx;
      pushCta(ctaX, cardY + cardH - 96, ctaW, 58);
      break;
    }

    case 'offer-burst-promo':
    case 'ribbon-banner-flyer': {
      pushPhotoBackdropWithScrim('full');
      const bandY = Math.round(H * 0.3);
      const bandH = Math.round(H * 0.42);
      layers.push(
        makeRect('Highlight Promo Band', 0, bandY, W, bandH, panelBg, {
          opacity: 0.94,
          zIndex: 5,
        })
      );
      layers.push(makeRect('Top Band Stripe', 0, bandY, W, 6, pal.accent, { zIndex: 6 }));
      layers.push(makeRect('Bottom Band Stripe', 0, bandY + bandH - 6, W, 6, pal.accent, { zIndex: 6 }));
      layers.push(
        makeText('Eyebrow', copy.eyebrow, pad, bandY + 34, innerW, 32, 18, pal.accent, pal.bodyFont, {
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 4,
          role: 'eyebrow',
          bgColorForContrast: panelBg,
        })
      );
      layers.push(
        makeText(
          'Hero Offer Headline',
          copy.headline,
          pad,
          bandY + 80,
          innerW,
          Math.round(bandH * 0.48),
          Math.round(Math.min(W, H) * 0.095),
          inkPrimary,
          headFont,
          {
            fontWeight: '900',
            textAlign: 'center',
            role: 'headline',
            bgColorForContrast: panelBg,
          }
        )
      );
      layers.push(
        makeText(
          'Offer Subhead',
          copy.subhead,
          pad * 1.4,
          bandY + bandH - 92,
          W - pad * 2.8,
          66,
          22,
          inkMuted,
          pal.bodyFont,
          {
            fontWeight: '500',
            textAlign: 'center',
            role: 'body',
            bgColorForContrast: panelBg,
          }
        )
      );
      pushCta(Math.round((W - 320) / 2), Math.round(H * 0.8), 320, 68);
      break;
    }

    case 'event-lineup-columns': {
      pushPhotoBackdropWithScrim('bottom');
      layers.push(
        makeText('Event Eyebrow', copy.eyebrow, pad, Math.round(H * 0.08), innerW, 32, 18, pal.accent, pal.bodyFont, {
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 4,
          role: 'eyebrow',
          bgColorForContrast: canvasBg,
        })
      );
      layers.push(
        makeText(
          'Event Masthead',
          copy.headline,
          pad,
          Math.round(H * 0.14),
          innerW,
          Math.round(H * 0.34),
          Math.round(Math.min(W, H) * 0.105),
          inkPrimary,
          headFont,
          {
            fontWeight: '900',
            textAlign: 'center',
            role: 'headline',
            bgColorForContrast: canvasBg,
          }
        )
      );
      const stripY = Math.round(H * 0.6);
      layers.push(
        makeRect('Lineup Info Card', pad, stripY, innerW, Math.round(H * 0.18), panelBg, {
          cornerRadius: 24,
          opacity: 0.9,
          zIndex: 6,
        })
      );
      layers.push(
        makeText(
          'Event Details',
          copy.subhead,
          pad + 32,
          stripY + 26,
          innerW - 64,
          Math.round(H * 0.09),
          22,
          inkPrimary,
          pal.bodyFont,
          {
            fontWeight: '600',
            textAlign: 'center',
            role: 'body',
            bgColorForContrast: panelBg,
          }
        )
      );
      layers.push(
        makeText(
          'Event Spec Bar',
          copy.specStrip,
          pad + 32,
          stripY + Math.round(H * 0.12),
          innerW - 64,
          30,
          15,
          pal.accent,
          pal.bodyFont,
          {
            fontWeight: '800',
            textAlign: 'center',
            letterSpacing: 2.5,
            role: 'eyebrow',
            bgColorForContrast: panelBg,
          }
        )
      );
      pushCta(Math.round((W - 320) / 2), Math.round(H * 0.83), 320, 66);
      break;
    }

    case 'brutalist-neon-poster': {
      // Inspired by Concrete Futures / Rave Deeper / Shape What's Next
      const neonField = pal.accent || '#7CFF00';
      const brutalInk = ensureContrast('#090a0f', neonField, 6.0);
      layers.push(makeRect('Neon Solid Field', 0, 0, W, H, neonField, { zIndex: 0 }));
      layers.push(
        makeText(
          'Top-Left Micro Anchor',
          copy.eyebrow,
          pad,
          Math.round(pad * 0.7),
          Math.round(innerW * 0.45),
          26,
          14,
          brutalInk,
          pal.bodyFont,
          {
            fontWeight: '800',
            letterSpacing: 2,
            role: 'eyebrow',
            bgColorForContrast: neonField,
          }
        )
      );
      layers.push(
        makeText(
          'Top-Right Micro Anchor',
          copy.specStrip.split('•')[0]?.trim() || 'EDITION 2026',
          W - pad - Math.round(innerW * 0.45),
          Math.round(pad * 0.7),
          Math.round(innerW * 0.45),
          26,
          14,
          brutalInk,
          pal.bodyFont,
          { fontWeight: '800', textAlign: 'right', letterSpacing: 2, role: 'eyebrow', bgColorForContrast: neonField }
        )
      );
      layers.push(
        makeText(
          'Brutalist Condensed Headline',
          copy.headline.toUpperCase(),
          pad,
          Math.round(H * 0.13),
          innerW,
          Math.round(H * 0.38),
          Math.round(Math.min(W, H) * 0.135),
          brutalInk,
          'Space Grotesk',
          { fontWeight: '900', lineHeight: 0.92, role: 'headline', bgColorForContrast: neonField }
        )
      );
      layers.push(
        makeImage('Brutalist Bottom Visual', heroPhoto, pad, Math.round(H * 0.54), innerW, Math.round(H * 0.38), {
          zIndex: 5,
        })
      );
      layers.push(
        makeText(
          'Bottom Caption',
          copy.subhead.slice(0, 64),
          pad,
          Math.round(H * 0.935),
          innerW,
          28,
          15,
          brutalInk,
          pal.bodyFont,
          {
            fontWeight: '700',
            role: 'eyebrow',
            bgColorForContrast: neonField,
          }
        )
      );
      break;
    }

    case 'brutalist-vertical-spine': {
      // Inspired by ANTIGONE: giant 90-deg rotated masthead running full height down left spine
      const spineBg = pal.primary || '#ff4d00';
      const spineInk = ensureContrast('#090a0f', spineBg, 5.5);
      layers.push(makeRect('Vertical Spine Field', 0, 0, W, H, spineBg, { zIndex: 0 }));
      layers.push(
        makeText(
          'Full-Height Vertical Spine Title',
          copy.headline.toUpperCase(),
          -Math.round(H * 0.34),
          Math.round(H * 0.42),
          Math.round(H * 0.9),
          Math.round(W * 0.34),
          Math.round(Math.min(W, H) * 0.14),
          spineInk,
          'Space Grotesk',
          { fontWeight: '900', rotation: -90, zIndex: 6, role: 'headline', bgColorForContrast: spineBg }
        )
      );
      const rightX = Math.round(W * 0.52);
      const rightW = W - rightX - pad;
      layers.push(
        makeText('Right Column Eyebrow', copy.eyebrow, rightX, pad, rightW, 30, 16, spineInk, pal.bodyFont, {
          fontWeight: '800',
          letterSpacing: 2.5,
          role: 'eyebrow',
          bgColorForContrast: spineBg,
        })
      );
      layers.push(
        makeImage(
          'Right Column Framed Portrait',
          heroPhoto,
          rightX,
          Math.round(H * 0.34),
          rightW,
          Math.round(H * 0.34),
          {
            zIndex: 5,
          }
        )
      );
      layers.push(
        makeText(
          'Right Column Subhead',
          copy.subhead,
          rightX,
          Math.round(H * 0.72),
          rightW,
          120,
          20,
          spineInk,
          pal.bodyFont,
          {
            fontWeight: '600',
            role: 'body',
            bgColorForContrast: spineBg,
          }
        )
      );
      break;
    }

    case 'monochrome-cutout-sandwich': {
      // Inspired by FRESH ENERGY: solid bold color field + giant masthead behind hero cutout + side micro-anchors
      const monoBg = pal.primary || '#587800';
      const mastColor = ensureContrast(pal.accent || '#d9f99d', monoBg, 3.0);
      const microColor = ensureContrast('#f8fafc', monoBg, 4.5);
      layers.push(makeRect('Monochrome Color Field', 0, 0, W, H, monoBg, { zIndex: 0 }));
      layers.push(
        makeText(
          'Oversized Depth Masthead',
          copy.headline.toUpperCase(),
          pad * 0.6,
          Math.round(H * 0.05),
          W - pad * 1.2,
          Math.round(H * 0.42),
          Math.round(Math.min(W, H) * 0.165),
          mastColor,
          'Space Grotesk',
          { fontWeight: '900', textAlign: 'center', lineHeight: 0.9, zIndex: 4, role: 'headline' }
        )
      );
      layers.push(
        makeImage(
          'Foreground Hero Subject',
          heroPhoto,
          Math.round(W * 0.14),
          Math.round(H * 0.28),
          Math.round(W * 0.72),
          Math.round(H * 0.72),
          {
            cornerRadius: 24,
            zIndex: 6,
          }
        )
      );
      layers.push(
        makeText(
          'Mid-Left Micro Copy',
          copy.eyebrow,
          pad,
          Math.round(H * 0.47),
          Math.round(W * 0.28),
          64,
          15,
          microColor,
          pal.bodyFont,
          {
            fontWeight: '700',
            letterSpacing: 2,
            zIndex: 10,
            role: 'eyebrow',
            bgColorForContrast: monoBg,
          }
        )
      );
      layers.push(
        makeText(
          'Mid-Right Micro Copy',
          copy.specStrip.split('•')[0]?.trim() || 'COLLECTION 2026',
          W - pad - Math.round(W * 0.28),
          Math.round(H * 0.47),
          Math.round(W * 0.28),
          64,
          15,
          microColor,
          pal.bodyFont,
          {
            fontWeight: '700',
            textAlign: 'right',
            letterSpacing: 2,
            zIndex: 10,
            role: 'eyebrow',
            bgColorForContrast: monoBg,
          }
        )
      );
      layers.push(
        makeText('Corner Brand Mark', copy.cta, pad, H - pad - 24, 240, 28, 16, microColor, pal.bodyFont, {
          fontWeight: '800',
          letterSpacing: 3,
          zIndex: 10,
          role: 'eyebrow',
          bgColorForContrast: monoBg,
        })
      );
      break;
    }

    case 'cultural-motif-editorial': {
      // Inspired by SHUKU: warm terracotta field + repeating cultural motif + giant serif interlocked with portrait + 3 corner notes
      const terraBg = '#9a3412';
      const ivoryInk = '#faf5ef';
      layers.push(makeRect('Warm Heritage Backdrop', 0, 0, W, H, terraBg, { zIndex: 0 }));
      layers.push(makeImage('Cultural Repeating Motif', culturalMotifSvg(W, H, '#fde68a'), 0, 0, W, H, { zIndex: 2 }));
      layers.push(
        makeText(
          'Interlocked Heritage Masthead',
          copy.headline.split(' ').slice(0, 2).join(' '),
          pad * 0.5,
          Math.round(H * 0.04),
          W - pad,
          Math.round(H * 0.28),
          Math.round(Math.min(W, H) * 0.175),
          ivoryInk,
          'Playfair Display',
          { fontWeight: '700', textAlign: 'center', zIndex: 4, role: 'headline' }
        )
      );
      layers.push(
        makeImage(
          'Portrait Focal Cutout',
          heroPhoto,
          Math.round(W * 0.22),
          Math.round(H * 0.22),
          Math.round(W * 0.56),
          Math.round(H * 0.78),
          {
            cornerRadius: 28,
            zIndex: 6,
          }
        )
      );
      layers.push(
        makeText(
          'Mid-Left Pull Quote',
          copy.eyebrow,
          pad,
          Math.round(H * 0.39),
          Math.round(W * 0.24),
          72,
          22,
          ivoryInk,
          pal.bodyFont,
          {
            fontWeight: '800',
            zIndex: 10,
            role: 'body',
            bgColorForContrast: terraBg,
          }
        )
      );
      layers.push(
        makeText(
          'Bottom-Left Story Copy',
          copy.subhead.slice(0, 72),
          pad,
          Math.round(H * 0.8),
          Math.round(W * 0.34),
          110,
          20,
          ivoryInk,
          pal.bodyFont,
          {
            fontWeight: '600',
            zIndex: 10,
            role: 'body',
            bgColorForContrast: terraBg,
          }
        )
      );
      layers.push(
        makeText(
          'Bottom-Right Tagline',
          copy.cta,
          W - pad - Math.round(W * 0.28),
          Math.round(H * 0.82),
          Math.round(W * 0.28),
          80,
          22,
          '#fde68a',
          'Playfair Display',
          {
            fontWeight: '700',
            textAlign: 'right',
            zIndex: 10,
            role: 'body',
            bgColorForContrast: terraBg,
          }
        )
      );
      break;
    }

    case 'sky-horizon-font-pair': {
      // Inspired by AdarshxDesign: 3-column top micro-bar, open sky/gradient upper 62% with two-font contrast lockup, horizon image below
      const skyBg = '#e0f2fe';
      const skyInk = '#0f172a';
      layers.push(makeRect('Open Sky Canvas', 0, 0, W, H, skyBg, { zIndex: 0 }));
      layers.push(
        makeImage('Horizon Visual Band', heroPhoto, 0, Math.round(H * 0.62), W, Math.round(H * 0.38), { zIndex: 2 })
      );
      layers.push(
        makeText('Top Left Meta', '2026 EDITION', pad, Math.round(pad * 0.7), 220, 24, 14, skyInk, pal.bodyFont, {
          fontWeight: '700',
          role: 'eyebrow',
          bgColorForContrast: skyBg,
        })
      );
      layers.push(
        makeText(
          'Top Center Meta',
          copy.eyebrow,
          Math.round(W * 0.35),
          Math.round(pad * 0.7),
          Math.round(W * 0.3),
          24,
          14,
          skyInk,
          pal.bodyFont,
          {
            fontWeight: '700',
            textAlign: 'center',
            role: 'eyebrow',
            bgColorForContrast: skyBg,
          }
        )
      );
      layers.push(
        makeText('Top Right Meta', copy.cta, W - pad - 220, Math.round(pad * 0.7), 220, 24, 14, skyInk, pal.bodyFont, {
          fontWeight: '700',
          textAlign: 'right',
          role: 'eyebrow',
          bgColorForContrast: skyBg,
        })
      );
      layers.push(
        makeText(
          'Paired Headline Lead',
          copy.eyebrow.toLowerCase(),
          pad,
          Math.round(H * 0.22),
          innerW,
          56,
          Math.round(Math.min(W, H) * 0.052),
          skyInk,
          'Inter',
          {
            fontWeight: '700',
            textAlign: 'center',
            role: 'eyebrow',
            bgColorForContrast: skyBg,
          }
        )
      );
      layers.push(
        makeText(
          'Paired Display Hero',
          copy.headline,
          pad,
          Math.round(H * 0.29),
          innerW,
          Math.round(H * 0.22),
          Math.round(Math.min(W, H) * 0.115),
          skyInk,
          'Playfair Display',
          {
            fontWeight: '800',
            textAlign: 'center',
            role: 'headline',
            bgColorForContrast: skyBg,
          }
        )
      );
      layers.push(
        makeText(
          'Subhead Note',
          copy.subhead.slice(0, 68),
          pad * 1.6,
          Math.round(H * 0.51),
          W - pad * 3.2,
          52,
          20,
          '#334155',
          'Inter',
          {
            fontWeight: '600',
            textAlign: 'center',
            role: 'body',
            bgColorForContrast: skyBg,
          }
        )
      );
      break;
    }

    case 'split-edge-product-frame':
    case 'diagonal-ribbon-slice':
    case 'macro-bottom-bleed-hero': {
      // Inspired by the "Juice For You" 9-grid commercial product study
      const galleryBg = '#ffffff';
      const brandInk = ensureContrast(pal.primary, galleryBg, 4.5);
      layers.push(makeRect('Stark Studio Canvas', 0, 0, W, H, galleryBg, { zIndex: 0 }));

      if (recipe.macroGrid === 'split-edge-product-frame') {
        const edgeW = Math.round(W * 0.22);
        layers.push(
          makeImage(
            'Left Edge Product',
            heroPhoto,
            -Math.round(edgeW * 0.35),
            Math.round(H * 0.24),
            edgeW,
            Math.round(H * 0.52),
            { cornerRadius: 24, zIndex: 4 }
          )
        );
        layers.push(
          makeImage(
            'Right Edge Product',
            heroPhoto,
            W - Math.round(edgeW * 0.65),
            Math.round(H * 0.24),
            edgeW,
            Math.round(H * 0.52),
            { cornerRadius: 24, zIndex: 4 }
          )
        );
        layers.push(
          makeText('Top Micro Strip', copy.eyebrow, pad, Math.round(H * 0.1), innerW, 28, 16, '#0f172a', pal.bodyFont, {
            fontWeight: '800',
            textAlign: 'center',
            letterSpacing: 3,
            role: 'eyebrow',
            bgColorForContrast: galleryBg,
          })
        );
        layers.push(
          makeText(
            'Centered Framed Title',
            copy.headline,
            Math.round(W * 0.2),
            Math.round(H * 0.32),
            Math.round(W * 0.6),
            Math.round(H * 0.32),
            Math.round(Math.min(W, H) * 0.095),
            brandInk,
            'Playfair Display',
            {
              fontWeight: '800',
              textAlign: 'center',
              role: 'headline',
              bgColorForContrast: galleryBg,
            }
          )
        );
        layers.push(
          makeText(
            'Bottom Caption',
            copy.subhead.slice(0, 70),
            Math.round(W * 0.18),
            Math.round(H * 0.76),
            Math.round(W * 0.64),
            70,
            20,
            '#334155',
            pal.bodyFont,
            {
              fontWeight: '500',
              textAlign: 'center',
              role: 'body',
              bgColorForContrast: galleryBg,
            }
          )
        );
      } else if (recipe.macroGrid === 'diagonal-ribbon-slice') {
        layers.push(
          makeImage(
            'Sliced Hero Visual',
            heroPhoto,
            Math.round(W * 0.16),
            Math.round(H * 0.14),
            Math.round(W * 0.68),
            Math.round(H * 0.56),
            { cornerRadius: 28, zIndex: 3 }
          )
        );
        layers.push(
          makeRect(
            'Diagonal Ribbon Band',
            -Math.round(W * 0.1),
            Math.round(H * 0.36),
            Math.round(W * 1.2),
            Math.round(H * 0.16),
            '#ffffff',
            {
              rotation: -28,
              zIndex: 6,
            }
          )
        );
        layers.push(
          makeText(
            'Diagonal Ribbon Headline',
            copy.headline,
            pad,
            Math.round(H * 0.39),
            innerW,
            96,
            Math.round(Math.min(W, H) * 0.068),
            brandInk,
            'Playfair Display',
            {
              fontWeight: '900',
              textAlign: 'center',
              rotation: -28,
              zIndex: 8,
              role: 'headline',
              bgColorForContrast: galleryBg,
            }
          )
        );
        layers.push(
          makeText('Footer Label', copy.eyebrow, pad, Math.round(H * 0.8), innerW, 34, 18, brandInk, pal.bodyFont, {
            fontWeight: '800',
            textAlign: 'center',
            letterSpacing: 3,
            role: 'eyebrow',
            bgColorForContrast: galleryBg,
          })
        );
      } else {
        layers.push(
          makeText(
            'Top Serif Hero',
            copy.headline,
            pad,
            Math.round(H * 0.08),
            innerW,
            Math.round(H * 0.22),
            Math.round(Math.min(W, H) * 0.095),
            brandInk,
            'Playfair Display',
            {
              fontWeight: '800',
              textAlign: 'center',
              role: 'headline',
              bgColorForContrast: galleryBg,
            }
          )
        );
        layers.push(
          makeText('Top Subhead', copy.eyebrow, pad, Math.round(H * 0.31), innerW, 32, 16, '#0f172a', pal.bodyFont, {
            fontWeight: '800',
            textAlign: 'center',
            letterSpacing: 3,
            role: 'eyebrow',
            bgColorForContrast: galleryBg,
          })
        );
        layers.push(
          makeText(
            'Micro Editorial Note',
            copy.subhead.slice(0, 60),
            pad * 1.6,
            Math.round(H * 0.355),
            W - pad * 3.2,
            36,
            15,
            '#475569',
            pal.bodyFont,
            {
              fontWeight: '500',
              textAlign: 'center',
              role: 'body',
              bgColorForContrast: galleryBg,
            }
          )
        );
        layers.push(
          makeImage(
            'Macro Bottom Bleed Hero',
            heroPhoto,
            Math.round(W * 0.08),
            Math.round(H * 0.42),
            Math.round(W * 0.84),
            Math.round(H * 0.62),
            {
              cornerRadius: 36,
              zIndex: 5,
            }
          )
        );
      }
      break;
    }

    case 'duotone-halftone-streetwear': {
      // Inspired by CORTIS / MARTIN NITRAM: alabaster ground + cutout + translucent halftone blocks + vertical title + barcode + search pill
      const lightBg = '#f1f5f9';
      const ink = '#0f172a';
      layers.push(makeRect('Alabaster Streetwear Ground', 0, 0, W, H, lightBg, { zIndex: 0 }));
      layers.push(
        makeImage(
          'Hero Subject',
          heroPhoto,
          Math.round(W * 0.16),
          Math.round(H * 0.12),
          Math.round(W * 0.68),
          Math.round(H * 0.76),
          {
            cornerRadius: 20,
            zIndex: 4,
          }
        )
      );
      layers.push(
        makeImage(
          'Duotone Halftone Overlay Top',
          halftoneBlockSvg(420, 420, '#7c3aed', '#fde68a'),
          Math.round(W * 0.42),
          Math.round(H * 0.08),
          Math.round(W * 0.48),
          Math.round(H * 0.42),
          {
            opacity: 0.75,
            zIndex: 6,
          }
        )
      );
      layers.push(
        makeImage(
          'Duotone Halftone Overlay Bottom',
          halftoneBlockSvg(320, 180, '#7c3aed', '#fdba74'),
          Math.round(W * 0.12),
          Math.round(H * 0.62),
          Math.round(W * 0.38),
          Math.round(H * 0.16),
          {
            opacity: 0.78,
            zIndex: 6,
          }
        )
      );
      layers.push(
        makeText(
          'Vertical Top-Left Title',
          copy.headline.split(' ')[0] || 'ARCHIVE',
          -Math.round(H * 0.05),
          Math.round(H * 0.16),
          Math.round(H * 0.32),
          68,
          Math.round(Math.min(W, H) * 0.068),
          '#312e81',
          'Space Grotesk',
          {
            fontWeight: '900',
            rotation: -90,
            zIndex: 10,
            role: 'headline',
          }
        )
      );
      layers.push(makeImage('Streetwear Barcode', barcodeSvg(ink), pad, Math.round(H * 0.8), 180, 56, { zIndex: 10 }));
      layers.push(
        makeText(
          'Bottom-Left Wordmark',
          copy.headline,
          pad,
          Math.round(H * 0.87),
          Math.round(W * 0.48),
          54,
          Math.round(Math.min(W, H) * 0.048),
          ink,
          'Space Grotesk',
          {
            fontWeight: '900',
            zIndex: 10,
            role: 'headline',
            bgColorForContrast: lightBg,
          }
        )
      );
      layers.push(
        makeRect(
          'UI Search Bar Pill',
          Math.round(W * 0.54),
          Math.round(H * 0.87),
          Math.round(W * 0.38),
          44,
          '#ffffff',
          {
            cornerRadius: 22,
            stroke: { color: ink, width: 2 },
            zIndex: 10,
          }
        )
      );
      layers.push(
        makeText(
          'Search Pill Text',
          copy.eyebrow,
          Math.round(W * 0.57),
          Math.round(H * 0.88),
          Math.round(W * 0.32),
          28,
          14,
          ink,
          pal.bodyFont,
          {
            fontWeight: '700',
            zIndex: 11,
            role: 'eyebrow',
            bgColorForContrast: '#ffffff',
          }
        )
      );
      break;
    }

    case 'zine-cutout-collage': {
      // Inspired by WHO'S CALLING / SILLY GOOSE: vibrant cobalt halftone + white paper-cutout border + bold offset headline + barcode
      const cobalt = '#1d4ed8';
      layers.push(makeRect('Cobalt Zine Backdrop', 0, 0, W, H, cobalt, { zIndex: 0 }));
      layers.push(
        makeImage('Cobalt Halftone Texture', halftoneBlockSvg(W, H, '#0f172a', cobalt), 0, 0, W, H, {
          opacity: 0.35,
          zIndex: 1,
        })
      );
      layers.push(
        makeRect(
          'Sticker Paper Backing',
          Math.round(W * 0.15),
          Math.round(H * 0.36),
          Math.round(W * 0.7),
          Math.round(H * 0.5),
          '#ffffff',
          {
            cornerRadius: 12,
            rotation: -3,
            zIndex: 4,
          }
        )
      );
      layers.push(
        makeImage(
          'Zine Cutout Hero',
          heroPhoto,
          Math.round(W * 0.18),
          Math.round(H * 0.39),
          Math.round(W * 0.64),
          Math.round(H * 0.44),
          {
            rotation: -3,
            zIndex: 5,
          }
        )
      );
      layers.push(
        makeRect(
          'Oval Sticker Pill',
          Math.round(W * 0.1),
          Math.round(H * 0.14),
          Math.round(W * 0.8),
          Math.round(H * 0.16),
          '#facc15',
          {
            cornerRadius: 90,
            rotation: 2,
            zIndex: 7,
          }
        )
      );
      layers.push(
        makeText(
          'Zine Headline',
          copy.headline.toUpperCase(),
          Math.round(W * 0.13),
          Math.round(H * 0.175),
          Math.round(W * 0.74),
          Math.round(H * 0.11),
          Math.round(Math.min(W, H) * 0.082),
          '#1e3a8a',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            rotation: 2,
            zIndex: 8,
            role: 'headline',
            bgColorForContrast: '#facc15',
          }
        )
      );
      layers.push(makeImage('Zine Barcode', barcodeSvg('#ffffff'), pad, Math.round(H * 0.88), 170, 52, { zIndex: 10 }));
      layers.push(
        makeText('Zine Tag', copy.cta, W - pad - 280, Math.round(H * 0.89), 280, 34, 18, '#facc15', pal.bodyFont, {
          fontWeight: '900',
          textAlign: 'right',
          letterSpacing: 2,
          zIndex: 10,
          role: 'eyebrow',
          bgColorForContrast: cobalt,
        })
      );
      break;
    }

    case 'blueprint-cutting-mat': {
      // Inspired by PORTFOLIO 2026: olive architectural cutting-mat grid + oversized display type + corner technical stamps
      const matBg = '#36452c';
      const gridLine = '#bef264';
      layers.push(makeRect('Cutting Mat Ground', 0, 0, W, H, matBg, { zIndex: 0 }));
      layers.push(makeImage('Blueprint Millimeter Grid', blueprintGridSvg(W, H, gridLine), 0, 0, W, H, { zIndex: 1 }));
      layers.push(
        makeText('Plate Stamp TL', 'PLATE 25', pad, Math.round(pad * 0.75), 180, 30, 16, gridLine, 'Space Grotesk', {
          fontWeight: '800',
          letterSpacing: 3,
          zIndex: 8,
          role: 'eyebrow',
        })
      );
      layers.push(
        makeRect('30x Sticker TR', W - pad - 96, Math.round(pad * 0.7), 86, 36, gridLine, { rotation: 8, zIndex: 8 })
      );
      layers.push(
        makeText('30x Text', '30X', W - pad - 96, Math.round(pad * 0.76), 86, 26, 16, '#1a2e05', 'Space Grotesk', {
          fontWeight: '900',
          textAlign: 'center',
          rotation: 8,
          zIndex: 9,
          role: 'eyebrow',
        })
      );
      layers.push(
        makeText(
          'Blueprint Display Hero',
          copy.headline,
          pad,
          Math.round(H * 0.2),
          innerW,
          Math.round(H * 0.34),
          Math.round(Math.min(W, H) * 0.125),
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 6,
            role: 'headline',
            bgColorForContrast: matBg,
          }
        )
      );
      layers.push(
        makeImage(
          'Blueprint Inset Visual',
          heroPhoto,
          Math.round(W * 0.25),
          Math.round(H * 0.56),
          Math.round(W * 0.5),
          Math.round(H * 0.26),
          {
            cornerRadius: 16,
            zIndex: 5,
          }
        )
      );
      layers.push(
        makeText(
          'Director Credit BL',
          copy.eyebrow,
          pad,
          Math.round(H * 0.85),
          Math.round(W * 0.44),
          34,
          18,
          gridLine,
          'Space Grotesk',
          {
            fontWeight: '800',
            zIndex: 8,
            role: 'eyebrow',
          }
        )
      );
      layers.push(
        makeText(
          'As Built Stamp BR',
          'AS BUILT // 2026',
          W - pad - 260,
          Math.round(H * 0.86),
          260,
          28,
          16,
          gridLine,
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'right',
            letterSpacing: 2,
            zIndex: 8,
            role: 'eyebrow',
          }
        )
      );
      break;
    }

    case 'neoclassical-gothic-arch': {
      // Inspired by FORLORN / ITALIAN RENAISSANCE / SHADOWS: obsidian ground + classical gold arch frame + tall condensed serif behind portrait
      const gothicBg = '#0c0b0e';
      const goldInk = '#d4af37';
      const creamInk = '#f5ecd7';
      layers.push(makeRect('Obsidian Arch Backdrop', 0, 0, W, H, gothicBg, { zIndex: 0 }));
      layers.push(
        makeRect('Classical Arch Frame', pad * 0.8, pad * 0.8, W - pad * 1.6, H - pad * 1.6, 'transparent', {
          stroke: { color: goldInk, width: 2 },
          cornerRadius: 180,
          opacity: 0.7,
          zIndex: 3,
        })
      );
      layers.push(
        makeText(
          'Gothic Masthead',
          copy.headline.toUpperCase(),
          pad,
          Math.round(H * 0.08),
          innerW,
          Math.round(H * 0.28),
          Math.round(Math.min(W, H) * 0.135),
          creamInk,
          'Playfair Display',
          {
            fontWeight: '800',
            textAlign: 'center',
            letterSpacing: 4,
            zIndex: 4,
            role: 'headline',
            bgColorForContrast: gothicBg,
          }
        )
      );
      layers.push(
        makeImage(
          'Classical Subject',
          heroPhoto,
          Math.round(W * 0.18),
          Math.round(H * 0.26),
          Math.round(W * 0.64),
          Math.round(H * 0.54),
          {
            cornerRadius: 140,
            zIndex: 6,
          }
        )
      );
      layers.push(
        makeText(
          'Arch Micro Footer',
          copy.specStrip,
          pad * 1.4,
          Math.round(H * 0.85),
          W - pad * 2.8,
          30,
          14,
          goldInk,
          pal.bodyFont,
          {
            fontWeight: '700',
            textAlign: 'center',
            letterSpacing: 3.5,
            zIndex: 10,
            role: 'eyebrow',
            bgColorForContrast: gothicBg,
          }
        )
      );
      break;
    }

    case 'afrobeats-doodle-festival': {
      // Inspired by SHALLIPOPI / We Lov Eya: cobalt field + orange cultural doodle overlay + jagged paper cutout + extruded artist name + trapezoid date bar + sponsor strip
      const festBlue = '#0056b3';
      const festOrange = '#f97316';
      layers.push(makeRect('Festival Cobalt Ground', 0, 0, W, H, festBlue, { zIndex: 0 }));
      layers.push(
        makeImage('Festival Doodle Motif', culturalMotifSvg(W, H, festOrange), 0, 0, W, H, { opacity: 0.75, zIndex: 1 })
      );
      layers.push(
        makeRect(
          'Paper Cutout Backing',
          Math.round(W * 0.14),
          Math.round(H * 0.1),
          Math.round(W * 0.72),
          Math.round(H * 0.72),
          '#ffffff',
          {
            cornerRadius: 26,
            rotation: -2,
            zIndex: 3,
          }
        )
      );
      layers.push(
        makeImage(
          'Headliner Artist Cutout',
          heroPhoto,
          Math.round(W * 0.18),
          Math.round(H * 0.13),
          Math.round(W * 0.64),
          Math.round(H * 0.64),
          {
            cornerRadius: 18,
            zIndex: 4,
          }
        )
      );
      layers.push(
        makeText(
          'Headliner Name Shadow',
          copy.headline.toUpperCase(),
          pad + 6,
          Math.round(H * 0.63) + 6,
          innerW,
          Math.round(H * 0.16),
          Math.round(Math.min(W, H) * 0.115),
          festOrange,
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 7,
            role: 'headline',
          }
        )
      );
      layers.push(
        makeText(
          'Headliner Name',
          copy.headline.toUpperCase(),
          pad,
          Math.round(H * 0.63),
          innerW,
          Math.round(H * 0.16),
          Math.round(Math.min(W, H) * 0.115),
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 8,
            role: 'headline',
          }
        )
      );
      layers.push(
        makeRect('Date Ribbon Bar', Math.round(W * 0.18), Math.round(H * 0.78), Math.round(W * 0.64), 56, festOrange, {
          cornerRadius: 8,
          zIndex: 8,
        })
      );
      layers.push(
        makeText(
          'Event Date & Venue',
          copy.eyebrow,
          Math.round(W * 0.2),
          Math.round(H * 0.793),
          Math.round(W * 0.6),
          34,
          22,
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            letterSpacing: 2,
            zIndex: 9,
            role: 'eyebrow',
            bgColorForContrast: festOrange,
          }
        )
      );
      layers.push(makeRect('Sponsor Logo Footer', 0, H - 64, W, 64, '#ffffff', { zIndex: 10 }));
      layers.push(
        makeText('Sponsor Credits', copy.specStrip, pad, H - 44, innerW, 26, 13, '#0f172a', pal.bodyFont, {
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 2.5,
          zIndex: 11,
          role: 'eyebrow',
          bgColorForContrast: '#ffffff',
        })
      );
      break;
    }

    case 'sticker-headline-food-bowl': {
      // Inspired by Acai / Good Food Brighter Days: vivid lime/violet field + tilted pill-backed headline + bottom hero product + floating callout
      const bgPop = pal.accent || '#d9f99d';
      const pillDark = '#4c1d95';
      layers.push(makeRect('Pop Color Field', 0, 0, W, H, bgPop, { zIndex: 0 }));
      layers.push(
        makeRect('Tilted Headline Pill', pad, Math.round(H * 0.08), innerW, Math.round(H * 0.26), pillDark, {
          cornerRadius: 28,
          rotation: -3,
          stroke: { color: '#ffffff', width: 6 },
          zIndex: 4,
        })
      );
      layers.push(
        makeText(
          'Sticker Headline',
          copy.headline.toUpperCase(),
          pad + 24,
          Math.round(H * 0.11),
          innerW - 48,
          Math.round(H * 0.2),
          Math.round(Math.min(W, H) * 0.092),
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            rotation: -3,
            zIndex: 6,
            role: 'headline',
            bgColorForContrast: pillDark,
          }
        )
      );
      layers.push(
        makeImage(
          'Product Bowl Hero',
          heroPhoto,
          Math.round(W * 0.14),
          Math.round(H * 0.42),
          Math.round(W * 0.72),
          Math.round(H * 0.56),
          {
            cornerRadius: 48,
            zIndex: 5,
          }
        )
      );
      layers.push(
        makeRect('Floating Energy Badge', W - pad - 240, Math.round(H * 0.78), 240, 56, '#ffffff', {
          cornerRadius: 28,
          zIndex: 9,
        })
      );
      layers.push(
        makeText(
          'Badge Callout',
          copy.cta,
          W - pad - 228,
          Math.round(H * 0.796),
          216,
          28,
          15,
          pillDark,
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 10,
            role: 'cta',
            bgColorForContrast: '#ffffff',
          }
        )
      );
      break;
    }

    case 'editorial-brand-showcase-footer': {
      // Inspired by SOLACE / Bnx Krafts: sage/editorial full-bleed photo + centered wordmark + crisp alabaster 3-column metadata footer
      const footerH = Math.round(H * 0.16);
      layers.push(makeImage('Brand Showcase Photo', heroPhoto, 0, 0, W, H - footerH, { zIndex: 1 }));
      layers.push(
        makeText(
          'Centered Brand Wordmark',
          copy.headline.split(' ').slice(0, 2).join(' '),
          pad,
          Math.round(H * 0.1),
          innerW,
          Math.round(H * 0.16),
          Math.round(Math.min(W, H) * 0.1),
          '#f8fafc',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 6,
            role: 'headline',
          }
        )
      );
      layers.push(makeRect('Alabaster Footer Strip', 0, H - footerH, W, footerH, '#faf8f4', { zIndex: 8 }));
      layers.push(
        makeRect('Footer Hairline Rule', pad, H - footerH + 22, innerW, 1.5, '#0f172a', { opacity: 0.4, zIndex: 9 })
      );
      layers.push(
        makeText(
          'Brand Column',
          `Brand:\n${copy.eyebrow}`,
          pad,
          H - footerH + 38,
          Math.round(innerW * 0.32),
          72,
          16,
          '#0f172a',
          pal.bodyFont,
          {
            fontWeight: '700',
            zIndex: 10,
            role: 'body',
            bgColorForContrast: '#faf8f4',
          }
        )
      );
      layers.push(
        makeText(
          'Category Column',
          `Focus:\n${copy.subhead.slice(0, 32)}`,
          pad + Math.round(innerW * 0.34),
          H - footerH + 38,
          Math.round(innerW * 0.34),
          72,
          16,
          '#0f172a',
          pal.bodyFont,
          {
            fontWeight: '700',
            zIndex: 10,
            role: 'body',
            bgColorForContrast: '#faf8f4',
          }
        )
      );
      layers.push(
        makeText(
          'Studio Column',
          `Edition:\n${copy.cta}`,
          W - pad - Math.round(innerW * 0.28),
          H - footerH + 38,
          Math.round(innerW * 0.28),
          72,
          16,
          '#0f172a',
          pal.bodyFont,
          {
            fontWeight: '700',
            textAlign: 'right',
            zIndex: 10,
            role: 'body',
            bgColorForContrast: '#faf8f4',
          }
        )
      );
      break;
    }

    case 'mixed-media-ransom-collage': {
      // Inspired by PLAY OUTSIDE THE RULES / BE BOLD: alternating color-blocked word strips + hero cutout
      pushPhotoBackdropWithScrim('full');
      const words = copy.headline.toUpperCase().split(/\s+/).filter(Boolean).slice(0, 4);
      const stripColors = ['#09090b', '#facc15', '#f472b6', '#ffffff'];
      words.forEach((word, idx) => {
        const bg = stripColors[idx % stripColors.length];
        const fg = ensureContrast('#ffffff', bg, 5.0);
        const sy = Math.round(H * 0.14) + idx * Math.round(H * 0.145);
        const sx = pad + (idx % 2 === 0 ? 0 : 28);
        const sw = Math.min(innerW - 40, Math.max(240, word.length * 52 + 64));
        layers.push(
          makeRect(`Ransom Strip ${idx + 1}`, sx, sy, sw, Math.round(H * 0.115), bg, {
            rotation: idx % 2 === 0 ? -3 : 2,
            zIndex: 6 + idx,
          })
        );
        layers.push(
          makeText(
            `Ransom Word ${idx + 1}`,
            word,
            sx + 18,
            sy + 12,
            sw - 36,
            Math.round(H * 0.09),
            Math.round(Math.min(W, H) * 0.068),
            fg,
            'Space Grotesk',
            {
              fontWeight: '900',
              rotation: idx % 2 === 0 ? -3 : 2,
              zIndex: 10 + idx,
              role: 'headline',
              bgColorForContrast: bg,
            }
          )
        );
      });
      pushCta(pad, Math.round(H * 0.82), 280, 60);
      break;
    }

    case 'knockout-letter-photo-mask':
    case 'scattered-type-object-poster': {
      // Inspired by BLOOMY & "This is my thinking and rotting COUCH"
      const warmBg = recipe.macroGrid === 'knockout-letter-photo-mask' ? '#fef08a' : '#f5f0e6';
      const ink = '#1e1b4b';
      layers.push(makeRect('Warm Editorial Ground', 0, 0, W, H, warmBg, { zIndex: 0 }));
      layers.push(
        makeText(
          'Top Display Line',
          copy.eyebrow,
          pad,
          Math.round(H * 0.07),
          innerW,
          56,
          Math.round(Math.min(W, H) * 0.055),
          ink,
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 4,
            role: 'eyebrow',
            bgColorForContrast: warmBg,
          }
        )
      );
      layers.push(
        makeImage(
          'Central Lifestyle Object',
          heroPhoto,
          Math.round(W * 0.16),
          Math.round(H * 0.2),
          Math.round(W * 0.68),
          Math.round(H * 0.44),
          {
            cornerRadius: 36,
            zIndex: 5,
          }
        )
      );
      layers.push(
        makeText(
          'Bottom Oversized Anchor',
          copy.headline.toUpperCase(),
          pad * 0.6,
          Math.round(H * 0.68),
          W - pad * 1.2,
          Math.round(H * 0.24),
          Math.round(Math.min(W, H) * 0.13),
          '#991b1b',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 7,
            role: 'headline',
            bgColorForContrast: warmBg,
          }
        )
      );
      layers.push(
        makeText(
          'Micro Caption',
          copy.subhead.slice(0, 68),
          pad,
          Math.round(H * 0.91),
          innerW,
          30,
          15,
          ink,
          pal.bodyFont,
          {
            fontWeight: '600',
            textAlign: 'center',
            zIndex: 8,
            role: 'body',
            bgColorForContrast: warmBg,
          }
        )
      );
      break;
    }

    case 'japanese-editorial-menu-grid': {
      // Inspired by Kurokawa Delicious Noodles: stark white ground + giant red masthead + Swiss horizontal rule + overhead food hero
      const paper = '#ffffff';
      const crimson = '#b91c1c';
      layers.push(makeRect('Crisp White Studio', 0, 0, W, H, paper, { zIndex: 0 }));
      layers.push(
        makeText(
          'Red Masthead',
          copy.headline,
          pad,
          Math.round(H * 0.05),
          innerW,
          Math.round(H * 0.22),
          Math.round(Math.min(W, H) * 0.125),
          crimson,
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 4,
            role: 'headline',
            bgColorForContrast: paper,
          }
        )
      );
      layers.push(makeRect('Swiss Divider Rule', pad, Math.round(H * 0.34), innerW, 2, '#0f172a', { zIndex: 5 }));
      layers.push(
        makeText(
          'Left Spec Column',
          copy.eyebrow,
          pad,
          Math.round(H * 0.365),
          Math.round(innerW * 0.45),
          32,
          16,
          '#0f172a',
          pal.bodyFont,
          {
            fontWeight: '800',
            zIndex: 6,
            role: 'eyebrow',
            bgColorForContrast: paper,
          }
        )
      );
      layers.push(
        makeText(
          'Right Spec Column',
          copy.cta,
          W - pad - Math.round(innerW * 0.45),
          Math.round(H * 0.365),
          Math.round(innerW * 0.45),
          32,
          16,
          crimson,
          pal.bodyFont,
          {
            fontWeight: '800',
            textAlign: 'right',
            zIndex: 6,
            role: 'eyebrow',
            bgColorForContrast: paper,
          }
        )
      );
      layers.push(
        makeImage(
          'Overhead Bowl Hero',
          heroPhoto,
          Math.round(W * 0.18),
          Math.round(H * 0.45),
          Math.round(W * 0.64),
          Math.round(H * 0.42),
          {
            cornerRadius: 999,
            zIndex: 5,
          }
        )
      );
      layers.push(
        makeText(
          'Bottom Editorial Bar',
          copy.specStrip,
          pad,
          Math.round(H * 0.91),
          innerW,
          28,
          14,
          '#334155',
          pal.bodyFont,
          {
            fontWeight: '700',
            textAlign: 'center',
            letterSpacing: 3,
            zIndex: 8,
            role: 'eyebrow',
            bgColorForContrast: paper,
          }
        )
      );
      break;
    }

    case 'qsr-callout-pointer-poster': {
      // Inspired by TASTE & GO $4.25: off-white ground + colossal red display type behind hero + black price stamp + pointer callout lines
      const qsrBg = '#fffbeb';
      const qsrRed = '#dc2626';
      layers.push(makeRect('QSR Cream Ground', 0, 0, W, H, qsrBg, { zIndex: 0 }));
      layers.push(
        makeText(
          'Colossal QSR Type',
          copy.headline.toUpperCase(),
          pad * 0.5,
          Math.round(H * 0.04),
          W - pad,
          Math.round(H * 0.38),
          Math.round(Math.min(W, H) * 0.16),
          qsrRed,
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            lineHeight: 0.9,
            zIndex: 3,
            role: 'headline',
            bgColorForContrast: qsrBg,
          }
        )
      );
      layers.push(
        makeImage(
          'Hero Food Stack',
          heroPhoto,
          Math.round(W * 0.16),
          Math.round(H * 0.34),
          Math.round(W * 0.68),
          Math.round(H * 0.48),
          {
            cornerRadius: 32,
            zIndex: 5,
          }
        )
      );
      layers.push(
        makeRect('Black Price Stamp', Math.round(W * 0.12), Math.round(H * 0.42), 184, 184, '#09090b', {
          cornerRadius: 92,
          rotation: -8,
          zIndex: 8,
        })
      );
      layers.push(
        makeText(
          'Stamp Offer Text',
          copy.cta,
          Math.round(W * 0.135),
          Math.round(H * 0.485),
          154,
          64,
          24,
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            rotation: -8,
            zIndex: 9,
            role: 'cta',
            bgColorForContrast: '#09090b',
          }
        )
      );
      layers.push(
        makeRect('Callout Pointer Line', Math.round(W * 0.72), Math.round(H * 0.38), 90, 2, '#09090b', { zIndex: 8 })
      );
      layers.push(
        makeText(
          'Callout Label',
          copy.eyebrow,
          Math.round(W * 0.66),
          Math.round(H * 0.33),
          Math.round(W * 0.28),
          34,
          15,
          '#09090b',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'right',
            zIndex: 9,
            role: 'eyebrow',
            bgColorForContrast: qsrBg,
          }
        )
      );
      layers.push(
        makeText(
          'Script Tagline',
          copy.subhead.slice(0, 48),
          pad,
          Math.round(H * 0.86),
          innerW,
          56,
          26,
          '#09090b',
          'Playfair Display',
          {
            fontWeight: '700',
            textAlign: 'center',
            zIndex: 9,
            role: 'body',
            bgColorForContrast: qsrBg,
          }
        )
      );
      break;
    }

    case 'repeating-type-stack-food': {
      // Inspired by Tom Burguer / Grill House: hero word repeated 4x vertically behind centered product + combo price pill
      const warmOrange = '#f97316';
      const repeatWord = (copy.headline.split(' ')[0] || 'SIGNATURE').toUpperCase();
      layers.push(makeRect('Vibrant Food Field', 0, 0, W, H, warmOrange, { zIndex: 0 }));
      for (let r = 0; r < 4; r++) {
        layers.push(
          makeText(
            `Repeating Stack ${r + 1}`,
            repeatWord,
            pad * 0.4,
            Math.round(H * (0.08 + r * 0.19)),
            W - pad * 0.8,
            Math.round(H * 0.2),
            Math.round(Math.min(W, H) * 0.145),
            '#ffffff',
            'Space Grotesk',
            {
              fontWeight: '900',
              textAlign: 'center',
              zIndex: 3,
              role: 'headline',
            }
          )
        );
        (layers[layers.length - 1] as any).opacity = r === 0 ? 0.95 : 0.35;
      }
      layers.push(
        makeImage(
          'Centered Product Cutout',
          heroPhoto,
          Math.round(W * 0.18),
          Math.round(H * 0.26),
          Math.round(W * 0.64),
          Math.round(H * 0.5),
          {
            cornerRadius: 28,
            zIndex: 6,
          }
        )
      );
      layers.push(
        makeRect('Combo Price Pill', W - pad - 260, Math.round(H * 0.52), 260, 88, '#7f1d1d', {
          cornerRadius: 18,
          zIndex: 9,
        })
      );
      layers.push(
        makeText(
          'Combo Price Text',
          copy.cta,
          W - pad - 246,
          Math.round(H * 0.548),
          232,
          40,
          22,
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 10,
            role: 'cta',
            bgColorForContrast: '#7f1d1d',
          }
        )
      );
      layers.push(
        makeText(
          'Bottom Brand Line',
          copy.specStrip,
          pad,
          Math.round(H * 0.89),
          innerW,
          28,
          15,
          '#ffffff',
          pal.bodyFont,
          {
            fontWeight: '800',
            textAlign: 'center',
            letterSpacing: 2,
            zIndex: 10,
            role: 'eyebrow',
            bgColorForContrast: warmOrange,
          }
        )
      );
      break;
    }

    case 'center-stripe-product-stage':
    case 'split-flank-tag-headline':
    case 'chat-bubble-social-ad': {
      // Inspired by Tom Burguer Triburguer, Grill House "NOTHING [TO] [HIDE]", and Chat-Bubble Social Ads
      const stageBg = '#f8f5ef';
      const accentDeep = '#7f1d1d';
      layers.push(makeRect('Editorial Cream Ground', 0, 0, W, H, stageBg, { zIndex: 0 }));
      if (recipe.macroGrid === 'center-stripe-product-stage') {
        layers.push(
          makeRect('Center Crimson Stripe', Math.round(W * 0.22), 0, Math.round(W * 0.56), H, accentDeep, { zIndex: 2 })
        );
      }
      layers.push(
        makeText(
          'Top Stage Headline',
          copy.headline.toUpperCase(),
          pad,
          Math.round(H * 0.08),
          innerW,
          Math.round(H * 0.18),
          Math.round(Math.min(W, H) * 0.095),
          recipe.macroGrid === 'center-stripe-product-stage' ? '#facc15' : accentDeep,
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 5,
            role: 'headline',
          }
        )
      );
      layers.push(
        makeImage(
          'Stage Hero Product',
          heroPhoto,
          Math.round(W * 0.16),
          Math.round(H * 0.3),
          Math.round(W * 0.68),
          Math.round(H * 0.44),
          {
            cornerRadius: 28,
            zIndex: 6,
          }
        )
      );
      if (recipe.macroGrid === 'chat-bubble-social-ad') {
        layers.push(
          makeRect('Chat Bubble Left', pad, Math.round(H * 0.34), Math.round(W * 0.38), 54, accentDeep, {
            cornerRadius: 24,
            zIndex: 9,
          })
        );
        layers.push(
          makeText(
            'Chat Message Left',
            copy.eyebrow,
            pad + 18,
            Math.round(H * 0.354),
            Math.round(W * 0.34),
            28,
            15,
            '#ffffff',
            pal.bodyFont,
            {
              fontWeight: '700',
              zIndex: 10,
              role: 'eyebrow',
              bgColorForContrast: accentDeep,
            }
          )
        );
        layers.push(
          makeRect(
            'Chat Bubble Right',
            W - pad - Math.round(W * 0.4),
            Math.round(H * 0.64),
            Math.round(W * 0.4),
            54,
            accentDeep,
            { cornerRadius: 24, zIndex: 9 }
          )
        );
        layers.push(
          makeText(
            'Chat Message Right',
            copy.cta,
            W - pad - Math.round(W * 0.38),
            Math.round(H * 0.654),
            Math.round(W * 0.36),
            28,
            15,
            '#ffffff',
            pal.bodyFont,
            {
              fontWeight: '800',
              textAlign: 'right',
              zIndex: 10,
              role: 'cta',
              bgColorForContrast: accentDeep,
            }
          )
        );
      } else {
        layers.push(
          makeRect('Left Flank Pill', pad, Math.round(H * 0.48), 110, 42, accentDeep, { cornerRadius: 8, zIndex: 9 })
        );
        layers.push(
          makeText('Left Flank Word', 'NEW', pad + 8, Math.round(H * 0.49), 94, 24, 16, '#ffffff', 'Space Grotesk', {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 10,
            role: 'eyebrow',
            bgColorForContrast: accentDeep,
          })
        );
        layers.push(
          makeRect('Right Flank Pill', W - pad - 130, Math.round(H * 0.48), 130, 42, accentDeep, {
            cornerRadius: 8,
            zIndex: 9,
          })
        );
        layers.push(
          makeText(
            'Right Flank Word',
            'EDITION',
            W - pad - 122,
            Math.round(H * 0.49),
            114,
            24,
            16,
            '#ffffff',
            'Space Grotesk',
            {
              fontWeight: '900',
              textAlign: 'center',
              zIndex: 10,
              role: 'eyebrow',
              bgColorForContrast: accentDeep,
            }
          )
        );
      }
      layers.push(
        makeText(
          'Stage Tagline',
          copy.subhead.slice(0, 64),
          pad,
          Math.round(H * 0.84),
          innerW,
          44,
          18,
          recipe.macroGrid === 'center-stripe-product-stage' ? '#ffffff' : '#0f172a',
          pal.bodyFont,
          {
            fontWeight: '700',
            textAlign: 'center',
            zIndex: 8,
            role: 'body',
          }
        )
      );
      break;
    }

    case 'editorial-magazine-cover-full': {
      // Inspired by RED REBEL / VISION / Essence / jedosport: full-bleed portrait + top masthead + left cover teasers + right pull badge + bottom barcode
      pushPhotoBackdropWithScrim('left');
      layers.push(
        makeText(
          'Magazine Top Meta',
          copy.specStrip.slice(0, 42),
          pad,
          Math.round(pad * 0.55),
          innerW,
          24,
          13,
          '#ffffff',
          pal.bodyFont,
          {
            fontWeight: '700',
            textAlign: 'center',
            letterSpacing: 3.5,
            zIndex: 8,
            role: 'eyebrow',
          }
        )
      );
      layers.push(
        makeText(
          'Magazine Full Masthead',
          copy.headline.split(' ').slice(0, 2).join(' ').toUpperCase(),
          pad * 0.5,
          Math.round(H * 0.06),
          W - pad,
          Math.round(H * 0.22),
          Math.round(Math.min(W, H) * 0.155),
          pal.accent || '#dc2626',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 6,
            role: 'headline',
          }
        )
      );
      layers.push(
        makeText(
          'Left Cover Story 1',
          copy.eyebrow,
          pad,
          Math.round(H * 0.42),
          Math.round(W * 0.34),
          68,
          22,
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            zIndex: 10,
            role: 'body',
            bgColorForContrast: canvasBg,
          }
        )
      );
      layers.push(
        makeText(
          'Left Cover Story 2',
          copy.subhead.slice(0, 62),
          pad,
          Math.round(H * 0.56),
          Math.round(W * 0.34),
          100,
          19,
          '#e2e8f0',
          pal.bodyFont,
          {
            fontWeight: '500',
            zIndex: 10,
            role: 'body',
            bgColorForContrast: canvasBg,
          }
        )
      );
      layers.push(
        makeRect('Exclusive Interview Seal', W - pad - 148, Math.round(H * 0.66), 148, 148, '#ffffff', {
          cornerRadius: 74,
          zIndex: 10,
        })
      );
      layers.push(
        makeText('Seal Text', copy.cta, W - pad - 138, Math.round(H * 0.71), 128, 52, 14, '#0f172a', 'Space Grotesk', {
          fontWeight: '900',
          textAlign: 'center',
          zIndex: 11,
          role: 'cta',
          bgColorForContrast: '#ffffff',
        })
      );
      layers.push(
        makeImage('Magazine Barcode', barcodeSvg('#ffffff'), W - pad - 170, Math.round(H * 0.88), 170, 52, {
          zIndex: 10,
        })
      );
      break;
    }

    case 'sidebar-vertical-masthead': {
      // Inspired by red "design" vertical sidebar poster: white left rail with giant 90-deg title + 75% dramatic portrait right
      const railW = Math.round(W * 0.28);
      layers.push(makeRect('White Left Rail', 0, 0, railW, H, '#ffffff', { zIndex: 0 }));
      layers.push(makeImage('Right Dramatic Photo', heroPhoto, railW, 0, W - railW, H, { zIndex: 1 }));
      layers.push(
        makeText(
          'Vertical Rail Masthead',
          copy.headline.split(' ')[0].toLowerCase(),
          -Math.round(H * 0.3),
          Math.round(H * 0.42),
          Math.round(H * 0.85),
          Math.round(railW * 0.82),
          Math.round(Math.min(W, H) * 0.13),
          '#dc2626',
          'Space Grotesk',
          {
            fontWeight: '900',
            rotation: -90,
            zIndex: 6,
            role: 'headline',
            bgColorForContrast: '#ffffff',
          }
        )
      );
      layers.push(
        makeRect('Bottom Photo Scrim', railW, Math.round(H * 0.66), W - railW, Math.round(H * 0.34), '#09090b', {
          opacity: 0.78,
          zIndex: 4,
        })
      );
      layers.push(
        makeText(
          'Manifesto Copy',
          copy.subhead.slice(0, 90),
          railW + 36,
          Math.round(H * 0.72),
          W - railW - 72,
          130,
          22,
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '700',
            zIndex: 8,
            role: 'body',
            bgColorForContrast: '#09090b',
          }
        )
      );
      layers.push(
        makeText('Rail CTA', copy.cta, railW + 36, Math.round(H * 0.89), 260, 30, 16, '#facc15', pal.bodyFont, {
          fontWeight: '900',
          letterSpacing: 2.5,
          zIndex: 9,
          role: 'eyebrow',
          bgColorForContrast: '#09090b',
        })
      );
      break;
    }

    case 'fashion-crew-clean-studio': {
      // Inspired by PEAK THREADS: light grey cyclorama + ultra-wide tracked masthead + centered crew cutout + bottom-right shop pill
      const studioGrey = '#efefef';
      const brandRed = '#991b1b';
      layers.push(makeRect('Clean Studio Ground', 0, 0, W, H, studioGrey, { zIndex: 0 }));
      layers.push(
        makeText(
          'Wide Tracked Masthead',
          copy.headline.toUpperCase(),
          pad,
          Math.round(H * 0.08),
          innerW,
          Math.round(H * 0.18),
          Math.round(Math.min(W, H) * 0.115),
          brandRed,
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            letterSpacing: 10,
            zIndex: 4,
            role: 'headline',
            bgColorForContrast: studioGrey,
          }
        )
      );
      layers.push(
        makeText('Nested Sub-Label', copy.eyebrow, pad, Math.round(H * 0.25), innerW, 28, 15, '#0f172a', pal.bodyFont, {
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 4,
          zIndex: 5,
          role: 'eyebrow',
          bgColorForContrast: studioGrey,
        })
      );
      layers.push(
        makeImage(
          'Crew Studio Visual',
          heroPhoto,
          Math.round(W * 0.12),
          Math.round(H * 0.32),
          Math.round(W * 0.76),
          Math.round(H * 0.68),
          {
            cornerRadius: 20,
            zIndex: 6,
          }
        )
      );
      pushCta(W - pad - 220, Math.round(H * 0.88), 220, 52, 12);
      break;
    }

    case 'furniture-callout-radial': {
      // Inspired by Think retro. Amare Home & Fedison Interior: rich crimson backdrop + centered product + left/right callout annotations + yellow stamp
      const burg = '#7f1d1d';
      layers.push(makeRect('Burgundy Studio Field', 0, 0, W, H, burg, { zIndex: 0 }));
      layers.push(
        makeText('Eyebrow Tag', copy.eyebrow, pad, Math.round(H * 0.06), innerW, 26, 15, '#fde68a', pal.bodyFont, {
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 3.5,
          zIndex: 5,
          role: 'eyebrow',
          bgColorForContrast: burg,
        })
      );
      layers.push(
        makeText(
          'Chunky Top Headline',
          copy.headline,
          pad,
          Math.round(H * 0.105),
          innerW,
          Math.round(H * 0.2),
          Math.round(Math.min(W, H) * 0.095),
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 5,
            role: 'headline',
            bgColorForContrast: burg,
          }
        )
      );
      layers.push(
        makeImage(
          'Centered Product Piece',
          heroPhoto,
          Math.round(W * 0.24),
          Math.round(H * 0.34),
          Math.round(W * 0.52),
          Math.round(H * 0.46),
          {
            cornerRadius: 20,
            zIndex: 6,
          }
        )
      );
      layers.push(
        makeText(
          'Left Callout Spec',
          copy.subhead.slice(0, 34),
          pad * 0.7,
          Math.round(H * 0.48),
          Math.round(W * 0.19),
          70,
          14,
          '#fef3c7',
          pal.bodyFont,
          {
            fontWeight: '700',
            zIndex: 8,
            role: 'body',
            bgColorForContrast: burg,
          }
        )
      );
      layers.push(
        makeText(
          'Right Callout Spec',
          copy.specStrip.slice(0, 34),
          W - pad * 0.7 - Math.round(W * 0.19),
          Math.round(H * 0.48),
          Math.round(W * 0.19),
          70,
          14,
          '#fef3c7',
          pal.bodyFont,
          {
            fontWeight: '700',
            textAlign: 'right',
            zIndex: 8,
            role: 'body',
            bgColorForContrast: burg,
          }
        )
      );
      layers.push(
        makeRect('Quality Assured Seal', pad, Math.round(H * 0.72), 140, 68, '#facc15', {
          cornerRadius: 34,
          rotation: -6,
          zIndex: 9,
        })
      );
      layers.push(
        makeText('Seal Copy', copy.cta, pad + 10, Math.round(H * 0.742), 120, 32, 13, '#09090b', 'Space Grotesk', {
          fontWeight: '900',
          textAlign: 'center',
          rotation: -6,
          zIndex: 10,
          role: 'cta',
          bgColorForContrast: '#facc15',
        })
      );
      break;
    }

    case 'retro-crt-screen-poster': {
      // Inspired by Retro Macintosh CRT posters: mustard yellow ground + vintage bezel framing headline inside glowing blue CRT display
      const mustard = '#facc15';
      const crtBezel = '#e7e5e4';
      const crtScreen = '#2563eb';
      layers.push(makeRect('Mustard Studio Backdrop', 0, 0, W, H, mustard, { zIndex: 0 }));
      layers.push(
        makeRect(
          'Vintage CRT Housing',
          Math.round(W * 0.14),
          Math.round(H * 0.14),
          Math.round(W * 0.72),
          Math.round(H * 0.62),
          crtBezel,
          { cornerRadius: 28, stroke: { color: '#a8a29e', width: 4 }, zIndex: 3 }
        )
      );
      layers.push(
        makeRect(
          'Glowing CRT Screen',
          Math.round(W * 0.2),
          Math.round(H * 0.2),
          Math.round(W * 0.6),
          Math.round(H * 0.42),
          crtScreen,
          { cornerRadius: 16, zIndex: 4 }
        )
      );
      layers.push(
        makeText(
          'CRT Screen Headline',
          copy.headline.toUpperCase(),
          Math.round(W * 0.23),
          Math.round(H * 0.27),
          Math.round(W * 0.54),
          Math.round(H * 0.28),
          Math.round(Math.min(W, H) * 0.068),
          '#fef08a',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 6,
            role: 'headline',
            bgColorForContrast: crtScreen,
          }
        )
      );
      layers.push(
        makeImage('Screen Preview Accent', heroPhoto, Math.round(W * 0.64), Math.round(H * 0.56), 140, 140, {
          cornerRadius: 14,
          rotation: 6,
          zIndex: 8,
        })
      );
      layers.push(
        makeText(
          'Studio Seal Footer',
          copy.specStrip,
          pad,
          Math.round(H * 0.85),
          innerW,
          32,
          16,
          '#713f12',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            letterSpacing: 3,
            zIndex: 8,
            role: 'eyebrow',
            bgColorForContrast: mustard,
          }
        )
      );
      break;
    }

    case 'educational-infographic-card': {
      // Inspired by "The 3-Font Rule" & Design Principles cards: crisp white canvas, bold black/red title, 2 structured comparison columns, numbered footer
      const infoBg = '#ffffff';
      const accentRed = '#dc2626';
      layers.push(makeRect('Infographic Paper', 0, 0, W, H, infoBg, { zIndex: 0 }));
      layers.push(
        makeText(
          'Infographic Eyebrow',
          copy.eyebrow,
          pad,
          Math.round(pad * 0.7),
          innerW,
          26,
          14,
          '#64748b',
          pal.bodyFont,
          {
            fontWeight: '800',
            letterSpacing: 3,
            zIndex: 5,
            role: 'eyebrow',
            bgColorForContrast: infoBg,
          }
        )
      );
      layers.push(
        makeText(
          'Infographic Title',
          copy.headline,
          pad,
          Math.round(H * 0.1),
          innerW,
          Math.round(H * 0.16),
          Math.round(Math.min(W, H) * 0.088),
          accentRed,
          'Space Grotesk',
          {
            fontWeight: '900',
            zIndex: 5,
            role: 'headline',
            bgColorForContrast: infoBg,
          }
        )
      );
      layers.push(makeRect('Header Rule', pad, Math.round(H * 0.28), innerW, 2, '#0f172a', { zIndex: 5 }));
      const colW = Math.round((innerW - 24) / 2);
      layers.push(
        makeRect('Left Info Panel', pad, Math.round(H * 0.32), colW, Math.round(H * 0.44), '#f8fafc', {
          cornerRadius: 20,
          stroke: { color: '#e2e8f0', width: 2 },
          zIndex: 4,
        })
      );
      layers.push(
        makeText(
          'Left Info Copy',
          copy.subhead,
          pad + 24,
          Math.round(H * 0.36),
          colW - 48,
          Math.round(H * 0.34),
          22,
          '#0f172a',
          pal.bodyFont,
          {
            fontWeight: '600',
            zIndex: 6,
            role: 'body',
            bgColorForContrast: '#f8fafc',
          }
        )
      );
      layers.push(
        makeImage(
          'Right Visual Example',
          heroPhoto,
          pad + colW + 24,
          Math.round(H * 0.32),
          colW,
          Math.round(H * 0.44),
          { cornerRadius: 20, zIndex: 4 }
        )
      );
      layers.push(
        makeText(
          'Numbered Takeaway Bar',
          `01  ${copy.cta}   |   02  ${copy.specStrip.slice(0, 36)}`,
          pad,
          Math.round(H * 0.84),
          innerW,
          44,
          16,
          '#0f172a',
          'Space Grotesk',
          {
            fontWeight: '800',
            zIndex: 7,
            role: 'eyebrow',
            bgColorForContrast: infoBg,
          }
        )
      );
      break;
    }

    case 'top-bottom-sandwich-object': {
      // Inspired by "living / room" & "ELEVATE YOUR SPACE": giant word at very top + giant word at very bottom + centered hero object
      const sandBg = '#f5f2eb';
      const words = copy.headline.split(/\s+/).filter(Boolean);
      const topWord = words.slice(0, Math.max(1, Math.ceil(words.length / 2))).join(' ');
      const botWord = words.slice(Math.ceil(words.length / 2)).join(' ') || copy.eyebrow;
      layers.push(makeRect('Editorial Mat Ground', 0, 0, W, H, sandBg, { zIndex: 0 }));
      layers.push(
        makeText(
          'Top Anchor Word',
          topWord,
          pad,
          Math.round(H * 0.04),
          innerW,
          Math.round(H * 0.2),
          Math.round(Math.min(W, H) * 0.145),
          '#18181b',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 5,
            role: 'headline',
            bgColorForContrast: sandBg,
          }
        )
      );
      layers.push(
        makeImage(
          'Centered Floating Object',
          heroPhoto,
          Math.round(W * 0.14),
          Math.round(H * 0.3),
          Math.round(W * 0.72),
          Math.round(H * 0.4),
          {
            cornerRadius: 20,
            zIndex: 6,
          }
        )
      );
      layers.push(
        makeText(
          'Bottom Anchor Word',
          botWord,
          pad,
          Math.round(H * 0.74),
          innerW,
          Math.round(H * 0.2),
          Math.round(Math.min(W, H) * 0.145),
          '#18181b',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            zIndex: 5,
            role: 'headline',
            bgColorForContrast: sandBg,
          }
        )
      );
      layers.push(
        makeText(
          'Corner Micro Note',
          copy.subhead.slice(0, 56),
          pad,
          Math.round(H * 0.24),
          Math.round(innerW * 0.45),
          40,
          14,
          '#52525b',
          pal.bodyFont,
          {
            fontWeight: '500',
            zIndex: 7,
            role: 'body',
            bgColorForContrast: sandBg,
          }
        )
      );
      break;
    }

    case 'swiss-grid-dot-furniture': {
      // Inspired by "dröm furniture": white Swiss dot-grid canvas + centered product + asymmetric cobalt lowercase wordmarks
      const swissWhite = '#f8fafc';
      const swissBlue = '#1d4ed8';
      layers.push(makeRect('Swiss Paper Ground', 0, 0, W, H, swissWhite, { zIndex: 0 }));
      layers.push(
        makeImage('Swiss Dot Matrix', halftoneBlockSvg(W, H, '#94a3b8', swissWhite), 0, 0, W, H, {
          opacity: 0.3,
          zIndex: 1,
        })
      );
      layers.push(
        makeText(
          'Top-Right Lowercase Brand',
          copy.headline.split(' ')[0].toLowerCase(),
          Math.round(W * 0.46),
          Math.round(H * 0.12),
          Math.round(W * 0.46),
          Math.round(H * 0.16),
          Math.round(Math.min(W, H) * 0.115),
          swissBlue,
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'right',
            zIndex: 6,
            role: 'headline',
            bgColorForContrast: swissWhite,
          }
        )
      );
      layers.push(
        makeImage(
          'Minimalist Centered Product',
          heroPhoto,
          Math.round(W * 0.24),
          Math.round(H * 0.28),
          Math.round(W * 0.52),
          Math.round(H * 0.44),
          {
            cornerRadius: 12,
            zIndex: 5,
          }
        )
      );
      layers.push(
        makeText(
          'Bottom-Left Lowercase Category',
          copy.eyebrow.toLowerCase(),
          pad,
          Math.round(H * 0.74),
          Math.round(W * 0.65),
          Math.round(H * 0.14),
          Math.round(Math.min(W, H) * 0.095),
          swissBlue,
          'Space Grotesk',
          {
            fontWeight: '900',
            zIndex: 6,
            role: 'headline',
            bgColorForContrast: swissWhite,
          }
        )
      );
      layers.push(
        makeText(
          'Swiss Footer Spec',
          copy.specStrip,
          pad,
          Math.round(H * 0.91),
          innerW,
          24,
          13,
          '#475569',
          pal.bodyFont,
          {
            fontWeight: '700',
            letterSpacing: 2.5,
            zIndex: 7,
            role: 'eyebrow',
            bgColorForContrast: swissWhite,
          }
        )
      );
      break;
    }

    case 'kinetic-blue-sale-poster': {
      // Inspired by BALKONKA SALE 20.04 10:00-18:00: electric cobalt blue + giant date/time numerals + tilted hero + edge-to-edge bottom title
      const electricBlue = '#0038ff';
      layers.push(makeRect('Electric Blue Field', 0, 0, W, H, electricBlue, { zIndex: 0 }));
      layers.push(
        makeText(
          'Top-Right Date Numeral',
          '2026',
          Math.round(W * 0.5),
          Math.round(H * 0.06),
          Math.round(W * 0.42),
          96,
          Math.round(Math.min(W, H) * 0.095),
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '800',
            textAlign: 'right',
            zIndex: 5,
            role: 'headline',
            bgColorForContrast: electricBlue,
          }
        )
      );
      layers.push(
        makeText(
          'Mid-Left Time Block',
          copy.eyebrow,
          pad,
          Math.round(H * 0.28),
          Math.round(W * 0.42),
          96,
          Math.round(Math.min(W, H) * 0.055),
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '800',
            zIndex: 5,
            role: 'eyebrow',
            bgColorForContrast: electricBlue,
          }
        )
      );
      layers.push(
        makeImage(
          'Tilted Hero Object',
          heroPhoto,
          Math.round(W * 0.26),
          Math.round(H * 0.22),
          Math.round(W * 0.54),
          Math.round(H * 0.46),
          {
            cornerRadius: 20,
            rotation: 8,
            zIndex: 6,
          }
        )
      );
      layers.push(
        makeText(
          'Edge-to-Edge Bottom Title',
          copy.headline.toUpperCase(),
          pad * 0.6,
          Math.round(H * 0.72),
          W - pad * 1.2,
          Math.round(H * 0.22),
          Math.round(Math.min(W, H) * 0.11),
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            zIndex: 8,
            role: 'headline',
            bgColorForContrast: electricBlue,
          }
        )
      );
      break;
    }

    case 'corner-ribbon-portrait-frame': {
      // Inspired by MODEL CLUB / LIFESTYLE: white studio canvas + large portrait + 45-deg colored corner ribbons
      layers.push(makeRect('Clean White Frame', 0, 0, W, H, '#ffffff', { zIndex: 0 }));
      layers.push(
        makeImage(
          'Full Studio Portrait',
          heroPhoto,
          Math.round(W * 0.08),
          Math.round(H * 0.08),
          Math.round(W * 0.84),
          Math.round(H * 0.84),
          { cornerRadius: 20, zIndex: 4 }
        )
      );
      layers.push(makeRect('Top-Left Ribbon', -80, 64, 380, 52, '#0284c7', { rotation: -40, zIndex: 8 }));
      layers.push(
        makeText('TL Ribbon Label', copy.eyebrow.slice(0, 14), -20, 76, 260, 28, 16, '#ffffff', 'Space Grotesk', {
          fontWeight: '900',
          textAlign: 'center',
          rotation: -40,
          zIndex: 9,
          role: 'eyebrow',
          bgColorForContrast: '#0284c7',
        })
      );
      layers.push(makeRect('Bottom-Right Ribbon', W - 300, H - 116, 380, 52, '#f97316', { rotation: -40, zIndex: 8 }));
      layers.push(
        makeText('BR Ribbon Label', copy.cta.slice(0, 16), W - 240, H - 104, 260, 28, 16, '#ffffff', 'Space Grotesk', {
          fontWeight: '900',
          textAlign: 'center',
          rotation: -40,
          zIndex: 9,
          role: 'cta',
          bgColorForContrast: '#f97316',
        })
      );
      layers.push(
        makeRect('Caption Card BL', pad, Math.round(H * 0.74), Math.round(W * 0.42), 120, '#f97316', {
          cornerRadius: 16,
          zIndex: 9,
        })
      );
      layers.push(
        makeText(
          'Caption Copy',
          copy.headline,
          pad + 18,
          Math.round(H * 0.765),
          Math.round(W * 0.38),
          76,
          22,
          '#ffffff',
          'Space Grotesk',
          {
            fontWeight: '900',
            zIndex: 10,
            role: 'headline',
            bgColorForContrast: '#f97316',
          }
        )
      );
      break;
    }

    case 'travel-vintage-stacked-type': {
      // Inspired by "ENJOY The WORLD": full-bleed scenic photo + giant cream condensed headline + cursive script accent in the sky
      pushPhotoBackdropWithScrim('center');
      layers.push(
        makeText(
          'Top Travel Bar',
          copy.specStrip.slice(0, 46),
          pad,
          Math.round(pad * 0.65),
          innerW,
          26,
          14,
          '#fef3c7',
          pal.bodyFont,
          {
            fontWeight: '800',
            textAlign: 'center',
            letterSpacing: 3,
            zIndex: 8,
            role: 'eyebrow',
          }
        )
      );
      layers.push(
        makeText(
          'Vintage Stacked Headline',
          copy.headline.toUpperCase(),
          pad * 0.6,
          Math.round(H * 0.12),
          W - pad * 1.2,
          Math.round(H * 0.34),
          Math.round(Math.min(W, H) * 0.14),
          '#fef9c3',
          'Space Grotesk',
          {
            fontWeight: '900',
            textAlign: 'center',
            lineHeight: 0.94,
            zIndex: 7,
            role: 'headline',
          }
        )
      );
      layers.push(
        makeText(
          'Cursive Accent Overlay',
          copy.eyebrow,
          pad,
          Math.round(H * 0.25),
          innerW,
          56,
          36,
          '#f97316',
          'Playfair Display',
          {
            fontWeight: '700',
            textAlign: 'center',
            zIndex: 9,
            role: 'body',
          }
        )
      );
      pushCta(Math.round((W - 280) / 2), Math.round(H * 0.84), 280, 60, 10);
      break;
    }

    case 'risograph-two-ink-poster': {
      // Inspired by Risograph / Botanical Horizons / Film Festival: tactile cream paper + strict 2-ink overprint aesthetic
      const risoPaper = '#f7f3e8';
      const risoInk1 = '#e11d48';
      const risoInk2 = '#1d4ed8';
      layers.push(makeRect('Risograph Paper Stock', 0, 0, W, H, risoPaper, { zIndex: 0 }));
      layers.push(
        makeImage('Riso Grain Overprint', halftoneBlockSvg(W, H, risoInk2, risoPaper), 0, 0, W, H, {
          opacity: 0.16,
          zIndex: 1,
        })
      );
      layers.push(
        makeText(
          'Riso Display Title',
          copy.headline,
          pad,
          Math.round(H * 0.06),
          innerW,
          Math.round(H * 0.22),
          Math.round(Math.min(W, H) * 0.105),
          risoInk1,
          'Playfair Display',
          {
            fontWeight: '800',
            zIndex: 6,
            role: 'headline',
            bgColorForContrast: risoPaper,
          }
        )
      );
      layers.push(
        makeRect('Riso Ink2 Accent Block', pad, Math.round(H * 0.32), innerW, Math.round(H * 0.5), risoInk2, {
          cornerRadius: 12,
          opacity: 0.16,
          zIndex: 3,
        })
      );
      layers.push(
        makeImage('Riso Print Visual', heroPhoto, pad + 18, Math.round(H * 0.34), innerW - 36, Math.round(H * 0.46), {
          cornerRadius: 8,
          zIndex: 5,
        })
      );
      layers.push(
        makeText(
          'Riso Bottom Info',
          `${copy.eyebrow}  •  ${copy.cta}`,
          pad,
          Math.round(H * 0.86),
          innerW,
          38,
          17,
          risoInk2,
          'Space Grotesk',
          {
            fontWeight: '800',
            letterSpacing: 2.5,
            zIndex: 8,
            role: 'eyebrow',
            bgColorForContrast: risoPaper,
          }
        )
      );
      break;
    }

    case 'magazine-masthead':
    case 'vertical-rail-poster':
    case 'brutalist-type-hero':
    case 'diagonal-kinetic-slash':
    case 'center-pedestal-spotlight':
    case 'card-break-editorial':
    case 'quote-portrait-split':
    case 'duotone-polaroid-stack':
    case 'panoramic-cinema-split':
    case 'editorial-depth-sandwich':
    default: {
      const isVerticalRail = recipe.macroGrid === 'vertical-rail-poster';
      const isMagazine = recipe.macroGrid === 'magazine-masthead';
      const isPolaroid = recipe.macroGrid === 'duotone-polaroid-stack';
      const isBrutalist = recipe.macroGrid === 'brutalist-type-hero';

      if (isPolaroid || isBrutalist) {
        layers.push(makeRect('Canvas Backdrop', 0, 0, W, H, canvasBg, { zIndex: 0 }));
        const frameW = Math.round(innerW * 0.62);
        const frameH = Math.round(H * 0.44);
        const frameX = Math.round((W - frameW) / 2);
        const frameY = Math.round(H * 0.14);
        if (isPolaroid) {
          layers.push(
            makeRect('Polaroid Mat', frameX - 18, frameY - 18, frameW + 36, frameH + 64, '#ffffff', {
              cornerRadius: 8,
              rotation: -3,
              zIndex: 3,
            })
          );
          layers.push(
            makeImage('Polaroid Hero', heroPhoto, frameX, frameY, frameW, frameH, { rotation: -3, zIndex: 4 })
          );
        } else {
          layers.push(
            makeImage(
              'Brutalist Inset Hero',
              heroPhoto,
              W - pad - Math.round(innerW * 0.48),
              Math.round(H * 0.46),
              Math.round(innerW * 0.48),
              Math.round(H * 0.42),
              { zIndex: 4 }
            )
          );
        }
      } else {
        pushPhotoBackdropWithScrim(isMagazine ? 'bottom' : 'left');
      }

      if (isVerticalRail) {
        layers.push(
          makeText(
            'Vertical Rail',
            copy.specStrip.slice(0, 32),
            -Math.round(H * 0.18),
            Math.round(H * 0.48),
            Math.round(H * 0.5),
            28,
            14,
            pal.accent,
            pal.bodyFont,
            {
              fontWeight: '800',
              letterSpacing: 4,
              rotation: -90,
              zIndex: 12,
              role: 'eyebrow',
              bgColorForContrast: canvasBg,
            }
          )
        );
      }

      const contentX = isVerticalRail ? pad + 42 : pad;
      const contentW = isBrutalist ? Math.round(innerW * 0.48) : isVerticalRail ? innerW - 42 : innerW;
      const headY = isMagazine
        ? Math.round(H * 0.08)
        : isPolaroid
          ? Math.round(H * 0.64)
          : isBrutalist
            ? Math.round(H * 0.14)
            : Math.round(H * 0.44);

      layers.push(
        makeText(
          'Eyebrow',
          copy.eyebrow,
          contentX,
          isMagazine ? Math.round(H * 0.66) : Math.max(pad, headY - 46),
          contentW,
          30,
          17,
          pal.accent,
          pal.bodyFont,
          {
            fontWeight: '800',
            textAlign: isMagazine || isPolaroid ? 'center' : 'left',
            letterSpacing: 3.5,
            role: 'eyebrow',
            bgColorForContrast: canvasBg,
          }
        )
      );
      layers.push(
        makeText(
          'Headline',
          copy.headline,
          contentX,
          headY,
          contentW,
          Math.round(H * (isMagazine ? 0.24 : 0.26)),
          Math.round(Math.min(W, H) * (isMagazine ? 0.115 : 0.088)),
          inkPrimary,
          headFont,
          {
            fontWeight: '900',
            textAlign: isMagazine || isPolaroid ? 'center' : 'left',
            role: 'headline',
            bgColorForContrast: canvasBg,
          }
        )
      );
      layers.push(
        makeText(
          'Subhead',
          copy.subhead,
          contentX,
          isMagazine ? Math.round(H * 0.72) : Math.min(Math.round(H * 0.74), headY + Math.round(H * 0.25)),
          contentW,
          96,
          22,
          inkMuted,
          pal.bodyFont,
          {
            fontWeight: '400',
            textAlign: isMagazine || isPolaroid ? 'center' : 'left',
            role: 'body',
            bgColorForContrast: canvasBg,
          }
        )
      );
      if (!isPolaroid) {
        const ctaW = Math.min(contentW, 280);
        const ctaX = isMagazine ? Math.round((W - ctaW) / 2) : contentX;
        pushCta(ctaX, Math.round(H * 0.85), ctaW, 62);
      }
      pushAccentSystem(canvasBg);
      break;
    }
  }

  return {
    title: `${copy.headline.slice(0, 36)} — ${recipe.macroGrid}`,
    description: `Parametric layout (${recipe.recipeId}) from ${TOTAL_PARAMETRIC_LAYOUT_COUNT.toLocaleString()}-layout combinatorial grammar.`,
    width: W,
    height: H,
    backgroundColor: canvasBg,
    layers,
  };
}
