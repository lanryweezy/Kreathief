/**
 * Scroll-Stopping Carousel Studio Service
 *
 * Implements the complete goal-driven, iterative carousel workflow:
 * 1. Goal & Emotion Briefing (humans describe desired feeling/outcome, AI crafts visual prompts)
 * 2. Inspiration Swipe-File Extraction (borrow palette/composition/rhythm without copying)
 * 3. Single-Color Brand Palette Expansion (harmonize 1 primary color into a WCAG-safe system)
 * 4. Anti-Default Editorial Aesthetics & Visual Range Enforcer
 * 5. Never Take First Version: 3 Distinct Cover Options + Mix-and-Match Compositor
 * 6. Storyboard-First Iterative Polish (per-slide regenerate, Bring-Your-Own-Photo, model labels)
 * 7. Strict Brand Continuity (locked logo position, font pairing, max 3-line body, swipe cues)
 * 8. Natural Feathered Edge Scrims + Tactile Grain/Paper Overlays
 * 9. Pre-Export QA & Fact-Check Auditor
 * 10. Multi-Artboard Editable Canvas Compiler
 */

import { v4 as uuidv4 } from '../utils/uuid';
import {
  AspectRatio,
  type Artboard,
  type BrandKit,
  type ExtractedReferenceStyle,
  type ImageLayer,
  type Layer,
  type ShapeLayer,
  type StyleReference,
  type TextLayer,
  type TextureOverlayConfig,
} from '../types';
import { SchemaType } from '@google/generative-ai';
import { getImageModel } from '../config/imageModels';
import { generateImageWithModel } from './imageGenService';
import { analyzeReferenceImage, callBackendGeminiAPI } from './geminiService';
import { createTextureOverlayConfig } from './textureOverlayEngine';
import { safeParseJSON } from '../utils/errorHandling';
import { log } from '../utils/log';

export type CarouselFormatId = 'ig-4-5' | 'linkedin-1-1' | 'editorial-3-4' | 'story-9-16';

export type CarouselEmotionId =
  | 'expensive-luxury'
  | 'excitement-joy'
  | 'bold-authority'
  | 'warm-editorial'
  | 'urgent-shock'
  | 'cultural-vibrant'
  | 'calm-minimal';

export type CarouselLightingMood = 'bright-daytime' | 'clean-white-editorial' | 'moody-night' | 'golden-hour';

export type CarouselAestheticId =
  | 'luxury-travel-magazine'
  | 'editorial-white-grain'
  | 'dark-contrast-authority'
  | 'pigment-culture-portrait'
  | 'minimalist-drone-space'
  | 'kinetic-street-zine';

export type CarouselLogoCorner = 'top-right' | 'top-left' | 'bottom-left' | 'bottom-center' | 'hidden';

export type CarouselSwipeCue = 'arrow' | 'airplane' | 'chevron' | 'dots' | 'pill' | 'none';

export type CarouselTexturePresetId =
  | 'none'
  | 'subtleStudioNoise'
  | 'filmGrain'
  | 'iso3200Speckle'
  | 'paperGrain'
  | 'canvasWeave'
  | 'risoHalftone';

export type CoverLayoutArchetype = 'editorial-hero' | 'bold-number-impact' | 'hemisphere-cards';

export type SlideTextZone = 'bottom-left' | 'top-left' | 'bottom-center' | 'top-center' | 'center-split';

export interface CarouselFormatSpec {
  id: CarouselFormatId;
  label: string;
  ratioLabel: string;
  width: number;
  height: number;
  aspectRatio: AspectRatio;
}

export const CAROUSEL_FORMATS: CarouselFormatSpec[] = [
  {
    id: 'ig-4-5',
    label: 'Instagram Portrait',
    ratioLabel: '4:5',
    width: 1080,
    height: 1350,
    aspectRatio: AspectRatio.TALL,
  },
  {
    id: 'linkedin-1-1',
    label: 'LinkedIn Square',
    ratioLabel: '1:1',
    width: 1080,
    height: 1080,
    aspectRatio: AspectRatio.SQUARE,
  },
  {
    id: 'editorial-3-4',
    label: 'Editorial Magazine',
    ratioLabel: '3:4',
    width: 1080,
    height: 1440,
    aspectRatio: AspectRatio.TALL,
  },
  {
    id: 'story-9-16',
    label: 'Story / Reel Cover',
    ratioLabel: '9:16',
    width: 1080,
    height: 1920,
    aspectRatio: AspectRatio.PORTRAIT,
  },
];

export const CAROUSEL_EMOTIONS: Array<{ id: CarouselEmotionId; label: string; directive: string }> = [
  {
    id: 'expensive-luxury',
    label: 'Expensive & Luxury',
    directive: 'Feel expensive, curated, refined, with generous negative space and authoritative editorial poise.',
  },
  {
    id: 'excitement-joy',
    label: 'Excitement & Joy',
    directive: 'Communicate genuine human joy, aspirational energy, and unmistakable must-have excitement.',
  },
  {
    id: 'bold-authority',
    label: 'Bold Authority',
    directive: 'High-conviction leadership voice, razor-sharp insights, scroll-stopping typographic contrast.',
  },
  {
    id: 'warm-editorial',
    label: 'Warm Editorial',
    directive:
      'Tactile magazine storytelling with human warmth, authentic documentary framing, and approachable elegance.',
  },
  {
    id: 'urgent-shock',
    label: 'Pattern-Interrupt Hook',
    directive: 'Immediate curiosity gap and tension on slide 1 that forces the viewer to stop scrolling and swipe.',
  },
  {
    id: 'cultural-vibrant',
    label: 'Cultural & Human',
    directive:
      'Celebrate authentic people, rich heritage, vivid pigments, and real human experiences rather than sterile stock objects.',
  },
  {
    id: 'calm-minimal',
    label: 'Minimal & Classy',
    directive: 'Quiet luxury, calm restraint, spacious margins, crisp alignment, and effortless readability.',
  },
];

export const CAROUSEL_LIGHTING_MOODS: Array<{ id: CarouselLightingMood; label: string; directive: string }> = [
  {
    id: 'bright-daytime',
    label: 'Bright Daytime',
    directive: 'Crisp natural daylight, airy sunlit clarity, vibrant authentic colors',
  },
  {
    id: 'clean-white-editorial',
    label: 'White Editorial + Grain',
    directive:
      'Clean gallery-white paper canvas with tactile grain, crisp studio photography cutouts and generous breathing room',
  },
  {
    id: 'golden-hour',
    label: 'Golden Hour Warmth',
    directive: 'Rich late-afternoon golden sunlight, warm highlights, cinematic depth',
  },
  {
    id: 'moody-night',
    label: 'Moody Night / Studio',
    directive: 'Deep dramatic studio contrast, selective rim lighting, atmospheric night tones',
  },
];

export interface CarouselAestheticPreset {
  id: CarouselAestheticId;
  name: string;
  tagline: string;
  backgroundColor: string;
  surfaceColor: string;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  mutedTextColor: string;
  headingFont: string;
  bodyFont: string;
  defaultTexture: CarouselTexturePresetId;
  textureOpacity: number;
  scrimOpacity: number;
  defaultSwipeCue: CarouselSwipeCue;
  visualDirection: string;
}

export const CAROUSEL_AESTHETICS: CarouselAestheticPreset[] = [
  {
    id: 'luxury-travel-magazine',
    name: 'Luxury Travel Magazine',
    tagline: 'Sunlit photography, editorial serif headlines, natural corner gradients',
    backgroundColor: '#0C1219',
    surfaceColor: '#131D28',
    primaryColor: '#F8FAFC',
    accentColor: '#F59E0B',
    textColor: '#FFFFFF',
    mutedTextColor: '#E2E8F0',
    headingFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    defaultTexture: 'filmGrain',
    textureOpacity: 0.14,
    scrimOpacity: 0.62,
    defaultSwipeCue: 'airplane',
    visualDirection:
      'Condé Nast Traveler photography, crisp natural daylight, authentic local atmosphere, real people and architectural depth, zero generic stock look',
  },
  {
    id: 'editorial-white-grain',
    name: 'Gallery White + Sharp Grain',
    tagline: 'Clean off-white textured paper, bold pigment accents, human portraits',
    backgroundColor: '#F7F5F0',
    surfaceColor: '#EDE9E0',
    primaryColor: '#111827',
    accentColor: '#C2410C',
    textColor: '#111827',
    mutedTextColor: '#4B5563',
    headingFont: 'Instrument Serif',
    bodyFont: 'Inter',
    defaultTexture: 'iso3200Speckle',
    textureOpacity: 0.18,
    scrimOpacity: 0.0,
    defaultSwipeCue: 'arrow',
    visualDirection:
      'Fine-art gallery editorial, clean tactile off-white paper canvas, expressive human portraiture, vibrant natural pigments, balanced whitespace',
  },
  {
    id: 'dark-contrast-authority',
    name: 'Dark Contrast Authority',
    tagline: 'Obsidian ground, high-impact sans typography, electric accent highlights',
    backgroundColor: '#09090B',
    surfaceColor: '#18181B',
    primaryColor: '#FAFAFA',
    accentColor: '#38BDF8',
    textColor: '#FAFAFA',
    mutedTextColor: '#A1A1AA',
    headingFont: 'Space Grotesk',
    bodyFont: 'Inter',
    defaultTexture: 'subtleStudioNoise',
    textureOpacity: 0.16,
    scrimOpacity: 0.68,
    defaultSwipeCue: 'chevron',
    visualDirection:
      'Sleek founder-grade visual direction, dramatic studio lighting, sharp geometric depth, premium editorial contrast',
  },
  {
    id: 'pigment-culture-portrait',
    name: 'Cultural Pigment Editorial',
    tagline: 'Warm archival paper, vivid cultural color accents, human celebration',
    backgroundColor: '#FAF6EE',
    surfaceColor: '#F1E8D9',
    primaryColor: '#1C1917',
    accentColor: '#B91C1C',
    textColor: '#1C1917',
    mutedTextColor: '#57534E',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Plus Jakarta Sans',
    defaultTexture: 'paperGrain',
    textureOpacity: 0.24,
    scrimOpacity: 0.0,
    defaultSwipeCue: 'dots',
    visualDirection:
      'Celebratory documentary photography of real people and lived cultural rituals, rich textiles, natural light, warm tactile grain',
  },
  {
    id: 'minimalist-drone-space',
    name: 'Minimalist Wide Scale',
    tagline: 'Vast environmental scale, ultra-clean corner type, calm prestige',
    backgroundColor: '#111315',
    surfaceColor: '#1C2126',
    primaryColor: '#F4F4F5',
    accentColor: '#D4D4D8',
    textColor: '#FFFFFF',
    mutedTextColor: '#D4D4D8',
    headingFont: 'Syne',
    bodyFont: 'Inter',
    defaultTexture: 'filmGrain',
    textureOpacity: 0.12,
    scrimOpacity: 0.48,
    defaultSwipeCue: 'pill',
    visualDirection:
      'Architectural aerial perspective, vast uncluttered natural terrain, tiny human scale figure, ultra-minimal negative space for corner typography',
  },
  {
    id: 'kinetic-street-zine',
    name: 'Modern Print Zine',
    tagline: 'Risograph halftone tooth, bold condensed uppercase, punchy poster energy',
    backgroundColor: '#14110F',
    surfaceColor: '#221D19',
    primaryColor: '#FFFBEB',
    accentColor: '#FACC15',
    textColor: '#FFFBEB',
    mutedTextColor: '#D6D3D1',
    headingFont: 'Oswald',
    bodyFont: 'Space Grotesk',
    defaultTexture: 'risoHalftone',
    textureOpacity: 0.15,
    scrimOpacity: 0.65,
    defaultSwipeCue: 'arrow',
    visualDirection:
      'High-energy print zine photography, flash-lit candid portraits, vivid color contrast, editorial graphic composition',
  },
];

export const CAROUSEL_IMAGE_MODELS: Array<{ id: string; label: string; badge: string; hint: string }> = [
  { id: 'nano-banana-3', label: 'Nano Banana 3', badge: 'Latest', hint: 'Fastest studio photorealism' },
  { id: 'nano-banana-pro', label: 'Nano Banana Pro', badge: 'Cinema', hint: 'Cinema photoreal depth' },
  { id: 'nano-banana-2', label: 'Nano Banana 2', badge: 'Fast', hint: 'Quick draft iterations' },
  { id: 'flux-2-pro', label: 'Flux 2 Pro', badge: 'Studio', hint: 'Studio product photography' },
  { id: 'seedream-4-5', label: 'Seedream 4.5', badge: 'Stylized', hint: 'Editorial color scenes' },
  { id: 'qwen-image', label: 'Qwen Image', badge: 'Type-Safe', hint: 'Clean scene compositions' },
];

export const CAROUSEL_TEXTURE_OPTIONS: Array<{ id: CarouselTexturePresetId; label: string }> = [
  { id: 'none', label: 'Clean Flat' },
  { id: 'subtleStudioNoise', label: 'Fine Noise' },
  { id: 'filmGrain', label: 'Film Grain' },
  { id: 'iso3200Speckle', label: 'Sharp Grain' },
  { id: 'paperGrain', label: 'Warm Paper' },
  { id: 'canvasWeave', label: 'Linen Weave' },
  { id: 'risoHalftone', label: 'Riso Halftone' },
];

export interface CarouselBriefInput {
  topic: string;
  rawNotes?: string;
  brandName?: string;
  slideCount: number;
  formatId: CarouselFormatId;
  aestheticId: CarouselAestheticId;
  emotions: CarouselEmotionId[];
  lightingMood: CarouselLightingMood;
  audience?: string;
  inclusiveRange: boolean;
  visualRangeEnforcement: boolean;
  useRealPeople: boolean;
  preferredModelId: string;
  brandKit?: BrandKit | null;
  singleBrandColor?: string;
  inspirationStyle?: ExtractedReferenceStyle | null;
  inspirationImage?: string | null;
  logoCorner: CarouselLogoCorner;
  swipeCue: CarouselSwipeCue;
  texturePreset: CarouselTexturePresetId;
  textureOpacity: number;
  scrimOpacity: number;
}

export interface CarouselCoverOption {
  id: string;
  label: string;
  archetype: CoverLayoutArchetype;
  eyebrow: string;
  headline: string;
  subheadline: string;
  heroNumber?: string;
  imagePrompt: string;
  imageUrl?: string;
  generatedModelLabel?: string;
  includeMiniCards: boolean;
}

export interface CarouselSlidePlan {
  id: string;
  index: number; // 1-based
  role: 'cover' | 'content' | 'cta';
  kicker: string;
  headline: string;
  body: string;
  ctaLabel?: string;
  environmentTag: string;
  textZone: SlideTextZone;
  imagePrompt: string;
  imageUrl?: string;
  isUserPhoto?: boolean;
  generatedModelLabel?: string;
  factCheckNote?: string;
  factVerified?: boolean;
}

export interface CarouselThemeTokens {
  brandName: string;
  brandLogoUrl?: string;
  backgroundColor: string;
  surfaceColor: string;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  mutedTextColor: string;
  headingFont: string;
  bodyFont: string;
  isLightTheme: boolean;
}

export interface CarouselCoverMixState {
  visualOptionId: string;
  copyOptionId: string;
  layoutOptionId: string;
  includeMiniCards: boolean;
  emphasizeHeroNumber: boolean;
}

export interface CarouselStoryboard {
  id: string;
  topic: string;
  format: CarouselFormatSpec;
  aestheticId: CarouselAestheticId;
  theme: CarouselThemeTokens;
  coverOptions: CarouselCoverOption[];
  coverMix: CarouselCoverMixState;
  slides: CarouselSlidePlan[]; // Slide 1 mirrors active mixed cover; 2..N-1 content; N CTA/Brand outro
  logoCorner: CarouselLogoCorner;
  swipeCue: CarouselSwipeCue;
  texturePreset: CarouselTexturePresetId;
  textureOpacity: number;
  scrimOpacity: number;
  preferredModelId: string;
  inspirationSummary?: string;
  createdAt: number;
}

export interface CarouselQaIssue {
  id: string;
  severity: 'warning' | 'info' | 'pass';
  category: 'fact-check' | 'contrast' | 'consistency' | 'density' | 'variety' | 'story-flow' | 'hierarchy';
  slideIndex?: number;
  message: string;
}

export interface CarouselStoryFlowSummary {
  totalWords: number;
  avgWordsPerSlide: number;
  maxWordsSlideIndex: number;
  maxWordsCount: number;
  wordinessPassed: boolean;
  hierarchyPassed: boolean;
  storyFlowPassed: boolean;
  perSlideWords: Array<{
    slideIndex: number;
    role: CarouselSlidePlan['role'];
    headlineWords: number;
    bodyWords: number;
    totalWords: number;
    flag: 'ok' | 'tighten' | 'heavy';
  }>;
}

export interface CarouselQaReport {
  score: number;
  issues: CarouselQaIssue[];
  unverifiedFactSlides: number[];
  storyFlow: CarouselStoryFlowSummary;
}

// --- Color Math Helpers (Single-Color Brand Expansion & Contrast) ---

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = (hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return null;
  }
  return {
    r: parseInt(cleaned.slice(0, 2), 16),
    g: parseInt(cleaned.slice(2, 4), 16),
    b: parseInt(cleaned.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hn < 60) {
    [r, g, b] = [c, x, 0];
  } else if (hn < 120) {
    [r, g, b] = [x, c, 0];
  } else if (hn < 180) {
    [r, g, b] = [0, c, x];
  } else if (hn < 240) {
    [r, g, b] = [0, x, c];
  } else if (hn < 300) {
    [r, g, b] = [x, 0, c];
  } else {
    [r, g, b] = [c, 0, x];
  }
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    return 0;
  }
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Expands a single brand hex color into a harmonious, contrast-safe carousel palette.
 * Directly solves the Q&A need: "We only have 1 brand color and a logo — how do we build a rich guide?"
 */
export function expandSingleColorBrandPalette(
  primaryHex: string,
  preferLightSurface = false
): Pick<
  CarouselThemeTokens,
  'backgroundColor' | 'surfaceColor' | 'primaryColor' | 'accentColor' | 'textColor' | 'mutedTextColor' | 'isLightTheme'
> {
  const rgb = hexToRgb(primaryHex) || { r: 245, g: 158, b: 11 };
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const splitCompHue = (hsl.h + 150) % 360;

  if (preferLightSurface) {
    const backgroundColor = hslToHex(hsl.h, Math.min(22, hsl.s * 0.35), 96);
    const surfaceColor = hslToHex(hsl.h, Math.min(26, hsl.s * 0.4), 91);
    const accentColor = hslToHex(hsl.h, clamp(hsl.s, 55, 88), clamp(hsl.l, 34, 48));
    const secondary = hslToHex(splitCompHue, clamp(hsl.s * 0.75, 40, 75), 36);
    return {
      backgroundColor,
      surfaceColor,
      primaryColor: secondary,
      accentColor,
      textColor: '#111827',
      mutedTextColor: '#4B5563',
      isLightTheme: true,
    };
  }

  const backgroundColor = hslToHex(hsl.h, Math.min(34, Math.max(12, hsl.s * 0.45)), 8);
  const surfaceColor = hslToHex(hsl.h, Math.min(30, Math.max(12, hsl.s * 0.4)), 14);
  const accentColor = hslToHex(hsl.h, clamp(hsl.s, 62, 95), clamp(hsl.l, 52, 68));
  const primaryColor = hslToHex(splitCompHue, clamp(hsl.s * 0.55, 25, 65), 88);
  return {
    backgroundColor,
    surfaceColor,
    primaryColor,
    accentColor,
    textColor: '#FFFFFF',
    mutedTextColor: '#D4D4D8',
    isLightTheme: false,
  };
}

export function resolveCarouselTheme(input: CarouselBriefInput): CarouselThemeTokens {
  const preset = CAROUSEL_AESTHETICS.find((a) => a.id === input.aestheticId) || CAROUSEL_AESTHETICS[0];
  const preferLight =
    input.lightingMood === 'clean-white-editorial' ||
    preset.id === 'editorial-white-grain' ||
    preset.id === 'pigment-culture-portrait';

  let palette = {
    backgroundColor: preset.backgroundColor,
    surfaceColor: preset.surfaceColor,
    primaryColor: preset.primaryColor,
    accentColor: preset.accentColor,
    textColor: preset.textColor,
    mutedTextColor: preset.mutedTextColor,
    isLightTheme: relativeLuminance(preset.backgroundColor) > 0.45,
  };

  let headingFont = preset.headingFont;
  let bodyFont = preset.bodyFont;
  let brandName = (input.brandName || input.brandKit?.name || '').trim();
  const brandLogoUrl = input.brandKit?.primaryLogo || input.brandKit?.logos?.[0];

  if (input.inspirationStyle?.palette && input.inspirationStyle.palette.length >= 2) {
    const validHexes = input.inspirationStyle.palette.filter((c) => Boolean(hexToRgb(c)));
    if (validHexes.length >= 2) {
      const sortedByLuma = [...validHexes].sort((a, b) => relativeLuminance(a) - relativeLuminance(b));
      const darkest = sortedByLuma[0];
      const lightest = sortedByLuma[sortedByLuma.length - 1];
      const vivid = validHexes.find((c) => c !== darkest && c !== lightest) || (preferLight ? darkest : lightest);
      palette = {
        backgroundColor: preferLight
          ? relativeLuminance(lightest) > 0.7
            ? lightest
            : '#F7F5F0'
          : relativeLuminance(darkest) < 0.18
            ? darkest
            : '#0D1117',
        surfaceColor: preferLight ? '#EDEAE2' : '#181C24',
        primaryColor: preferLight ? darkest : lightest,
        accentColor: vivid,
        textColor: preferLight ? '#111827' : '#FFFFFF',
        mutedTextColor: preferLight ? '#4B5563' : '#D4D4D8',
        isLightTheme: preferLight,
      };
    }
  }

  if (input.singleBrandColor && hexToRgb(input.singleBrandColor)) {
    palette = expandSingleColorBrandPalette(input.singleBrandColor, preferLight);
  } else if (input.brandKit?.colors && input.brandKit.colors.length > 0) {
    const valid = input.brandKit.colors.filter((c) => Boolean(hexToRgb(c)));
    if (valid.length === 1) {
      palette = expandSingleColorBrandPalette(valid[0], preferLight);
    } else if (valid.length >= 2) {
      const primary = valid[0];
      const expanded = expandSingleColorBrandPalette(primary, preferLight);
      palette = {
        ...expanded,
        accentColor: valid[1] || expanded.accentColor,
      };
    }
  }

  if (input.brandKit?.fonts && input.brandKit.fonts.length > 0) {
    headingFont = input.brandKit.fonts[0] || headingFont;
    bodyFont = input.brandKit.fonts[1] || bodyFont;
  }

  if (!brandName) {
    brandName = deriveEditorialBrandName(input.topic);
  }

  return {
    brandName,
    brandLogoUrl,
    ...palette,
    headingFont,
    bodyFont,
  };
}

function deriveEditorialBrandName(topic: string): string {
  const colonMatch = String(topic || '')
    .trim()
    .match(/^([A-Za-z0-9&'. -]{2,36})\s*[:—–-]\s+\S/);
  if (colonMatch) {
    const candidate = colonMatch[1].trim();
    if (!/^\d+\s+/.test(candidate) && candidate.split(/\s+/).length <= 4) {
      return candidate.toUpperCase();
    }
  }
  const clean = topic.replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
  const words = clean
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 2 &&
        !/^(the|and|for|with|about|around|your|that|this|from|into|make|create|carousel|slides?)$/i.test(w)
    );
  if (words.length === 0) {
    return 'KREATHIEF STUDIO';
  }
  return words.slice(0, 2).join(' ').toUpperCase();
}

/**
 * Enforces disciplined max-3-line body copy (roughly <= 24 words / 135 chars)
 * so slides stay crisp and scannable across the entire deck.
 */
export function clampCarouselBodyCopy(raw: string, maxWords = 24): string {
  const normalized = (raw || '').replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return '';
  }
  const words = normalized.split(' ');
  if (words.length <= maxWords && normalized.length <= 145) {
    return normalized;
  }
  const trimmed = words
    .slice(0, maxWords)
    .join(' ')
    .replace(/[,;:-]+$/, '');
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/**
 * Extracts inspiration facets from an uploaded swipe-file screenshot using Kreathief's Vision analyzer.
 */
export async function analyzeCarouselInspirationImage(base64Image: string): Promise<ExtractedReferenceStyle> {
  return analyzeReferenceImage(base64Image);
}

/**
 * Computes the active Cover Slide derived from the user's Mix & Match selection
 * (Visual from Option A + Copy from Option B + Layout from Option C).
 */
export function resolveMixedCover(
  coverOptions: CarouselCoverOption[],
  coverMix: CarouselCoverMixState
): CarouselCoverOption {
  const visualSrc = coverOptions.find((o) => o.id === coverMix.visualOptionId) || coverOptions[0];
  const copySrc = coverOptions.find((o) => o.id === coverMix.copyOptionId) || coverOptions[0];
  const layoutSrc = coverOptions.find((o) => o.id === coverMix.layoutOptionId) || coverOptions[0];

  return {
    id: `mixed_${visualSrc.id}_${copySrc.id}_${layoutSrc.id}`,
    label: 'Custom Mix',
    archetype: layoutSrc.archetype,
    eyebrow: copySrc.eyebrow,
    headline: copySrc.headline,
    subheadline: copySrc.subheadline,
    heroNumber: coverMix.emphasizeHeroNumber ? copySrc.heroNumber || layoutSrc.heroNumber || '01' : undefined,
    imagePrompt: visualSrc.imagePrompt,
    imageUrl: visualSrc.imageUrl,
    generatedModelLabel: visualSrc.generatedModelLabel,
    includeMiniCards: coverMix.includeMiniCards,
  };
}

/**
 * Rotates text placement rhythm across inner slides so the deck never feels stamped or monotonous,
 * while always preserving edge padding and locked logo separation.
 */
const CONTENT_ZONE_RHYTHM: SlideTextZone[] = ['bottom-left', 'top-left', 'bottom-center', 'bottom-left', 'top-center'];

const VISUAL_RANGE_ENVIRONMENTS = [
  'sunlit coastal terrace',
  'high-altitude alpine mountain ridge',
  'warm golden desert dunes',
  'vibrant historic city alleyway',
  'lush tropical courtyard garden',
  'crisp snow-dusted winter street',
  'modern architectural atrium',
  'bustling artisan cultural market',
];

function extractHeroNumber(topic: string, slideCount: number): string {
  const m = topic.match(/\b(\d{1,2})\b/);
  if (m) {
    return m[1];
  }
  return String(Math.max(3, slideCount - 2));
}

function buildDeterministicFallbackStoryboard(
  input: CarouselBriefInput,
  theme: CarouselThemeTokens
): CarouselStoryboard {
  const format = CAROUSEL_FORMATS.find((f) => f.id === input.formatId) || CAROUSEL_FORMATS[0];
  const preset = CAROUSEL_AESTHETICS.find((a) => a.id === input.aestheticId) || CAROUSEL_AESTHETICS[0];
  const lighting = CAROUSEL_LIGHTING_MOODS.find((l) => l.id === input.lightingMood) || CAROUSEL_LIGHTING_MOODS[0];
  const count = clamp(input.slideCount || 6, 3, 12);
  const contentCount = Math.max(1, count - 2);
  const heroNum = extractHeroNumber(input.topic, count);
  const cleanTopic = input.topic.trim() || 'Iconic Destinations Worth Saving';

  // If user pasted raw notes/facts, turn each line/sentence into a dedicated slide seed
  const noteLines = (input.rawNotes || '')
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);

  const peopleClause = input.useRealPeople
    ? 'featuring expressive real people and authentic human moments, diverse global representation'
    : 'featuring editorial photography with sculptural lighting and tactile materiality';
  const moodPrompt = `${preset.visualDirection}, ${lighting.directive}, ${peopleClause}, crisp editorial composition with clean negative space for typography, zero text in image`;

  const coverOptions: CarouselCoverOption[] = [
    {
      id: 'cover_opt_a',
      label: 'Option A: Editorial Hero',
      archetype: 'editorial-hero',
      eyebrow: theme.brandName,
      headline: cleanTopic.length > 44 ? `${cleanTopic.slice(0, 42).trim()}...` : cleanTopic,
      subheadline: 'Swipe for the curated breakdown you will want to save and revisit.',
      heroNumber: heroNum,
      imagePrompt: `Scroll-stopping magazine cover photograph capturing the essence of ${cleanTopic}, ${moodPrompt}`,
      includeMiniCards: false,
    },
    {
      id: 'cover_opt_b',
      label: 'Option B: Bold Number Punch',
      archetype: 'bold-number-impact',
      eyebrow: 'CURATED EDITION',
      headline: `${heroNum} ${cleanTopic.replace(new RegExp(`^${heroNum}\\s+`, 'i'), '').slice(0, 38)}`,
      subheadline: 'The details most people miss until they see them side by side.',
      heroNumber: heroNum,
      imagePrompt: `Dramatic wide editorial hero scene for ${cleanTopic}, sweeping scale and golden atmosphere, ${moodPrompt}`,
      includeMiniCards: false,
    },
    {
      id: 'cover_opt_c',
      label: 'Option C: Collage Hemisphere',
      archetype: 'hemisphere-cards',
      eyebrow: 'INSIDE THIS ISSUE',
      headline: `Why Everyone Stops For ${cleanTopic.slice(0, 28)}`,
      subheadline: 'Every frame curated with visual range, crisp hierarchy, and human story.',
      heroNumber: heroNum,
      imagePrompt: `Vibrant sunlit lifestyle focal visual for ${cleanTopic}, inviting foreground depth and luminous backdrop, ${moodPrompt}`,
      includeMiniCards: true,
    },
  ];

  const coverMix: CarouselCoverMixState = {
    visualOptionId: coverOptions[0].id,
    copyOptionId: coverOptions[0].id,
    layoutOptionId: coverOptions[0].id,
    includeMiniCards: false,
    emphasizeHeroNumber: true,
  };

  const slides: CarouselSlidePlan[] = [];
  const activeCover = resolveMixedCover(coverOptions, coverMix);
  slides.push({
    id: `slide_${uuidv4().slice(0, 8)}`,
    index: 1,
    role: 'cover',
    kicker: activeCover.eyebrow,
    headline: activeCover.headline,
    body: clampCarouselBodyCopy(activeCover.subheadline),
    environmentTag: 'Hero Cover',
    textZone: 'bottom-left',
    imagePrompt: activeCover.imagePrompt,
    factVerified: true,
  });

  for (let i = 0; i < contentCount; i++) {
    const slideNum = i + 2;
    const envTag = input.visualRangeEnforcement
      ? VISUAL_RANGE_ENVIRONMENTS[i % VISUAL_RANGE_ENVIRONMENTS.length]
      : 'consistent studio setting';
    const noteSeed = noteLines[i];
    const headline = noteSeed
      ? noteSeed
          .split(/[:.—-]/)[0]
          .trim()
          .slice(0, 44)
      : `0${i + 1}. ${cleanTopic.slice(0, 22)} — Perspective ${i + 1}`;
    const body = noteSeed
      ? clampCarouselBodyCopy(noteSeed)
      : clampCarouselBodyCopy(
          `Crafted to highlight a distinct angle in ${envTag} with crisp readability, honest detail, and zero filler copy.`
        );

    slides.push({
      id: `slide_${uuidv4().slice(0, 8)}`,
      index: slideNum,
      role: 'content',
      kicker: `CHAPTER ${String(i + 1).padStart(2, '0')}`,
      headline,
      body,
      environmentTag: envTag,
      textZone: CONTENT_ZONE_RHYTHM[i % CONTENT_ZONE_RHYTHM.length],
      imagePrompt: `Editorial photograph for "${headline}" set in ${envTag}, distinct visual range from other slides, ${moodPrompt}`,
      factCheckNote: noteSeed ? undefined : 'Verify specific claims, names, or stats before publishing.',
      factVerified: Boolean(noteSeed),
    });
  }

  slides.push({
    id: `slide_${uuidv4().slice(0, 8)}`,
    index: count,
    role: 'cta',
    kicker: theme.brandName,
    headline: 'Save This For Your Next Launch',
    body: clampCarouselBodyCopy(
      `Bookmark this carousel, share it with your team, and follow ${theme.brandName} for the next curated edition.`
    ),
    ctaLabel: 'SAVE & SHARE',
    environmentTag: 'Brand Outro',
    textZone: 'bottom-center',
    imagePrompt: `Minimal high-craft editorial closing frame with warm light beam and subtle texture matching ${cleanTopic}, clean center breathing space, ${moodPrompt}`,
    factVerified: true,
  });

  return {
    id: `carousel_${uuidv4().slice(0, 8)}`,
    topic: cleanTopic,
    format,
    aestheticId: input.aestheticId,
    theme,
    coverOptions,
    coverMix,
    slides,
    logoCorner: input.logoCorner,
    swipeCue: input.swipeCue,
    texturePreset: input.texturePreset,
    textureOpacity: input.textureOpacity,
    scrimOpacity: input.scrimOpacity,
    preferredModelId: input.preferredModelId || 'nano-banana-pro',
    inspirationSummary: input.inspirationStyle?.summary,
    createdAt: Date.now(),
  };
}

/**
 * Generates a goal-oriented Carousel Storyboard with 3 distinct Cover Options
 * and visually varied inner slides via Gemini, with resilient deterministic fallback.
 */
export async function generateScrollStoppingStoryboard(input: CarouselBriefInput): Promise<CarouselStoryboard> {
  const theme = resolveCarouselTheme(input);
  const format = CAROUSEL_FORMATS.find((f) => f.id === input.formatId) || CAROUSEL_FORMATS[0];
  const preset = CAROUSEL_AESTHETICS.find((a) => a.id === input.aestheticId) || CAROUSEL_AESTHETICS[0];
  const lighting = CAROUSEL_LIGHTING_MOODS.find((l) => l.id === input.lightingMood) || CAROUSEL_LIGHTING_MOODS[0];
  const count = clamp(input.slideCount || 6, 3, 12);
  const contentCount = Math.max(1, count - 2);

  const emotionDirectives = input.emotions
    .map((id) => CAROUSEL_EMOTIONS.find((e) => e.id === id)?.directive)
    .filter(Boolean)
    .join(' ');

  const inspirationDirective = input.inspirationStyle
    ? `INSPIRATION SWIPE FILE (borrow visual rhythm & energy ONLY, never plagiarize): Summary: ${input.inspirationStyle.summary}. Mood: ${input.inspirationStyle.mood}. Lighting: ${input.inspirationStyle.lighting}. Composition: ${input.inspirationStyle.composition}.`
    : '';

  const notesDirective = input.rawNotes?.trim()
    ? `USER SOURCE FACTS/DOCUMENT (prioritize these exact facts across slides):\n${input.rawNotes.trim().slice(0, 3500)}`
    : '';

  const systemInstruction = `You are an elite Editorial Creative Director building a ${count}-slide scroll-stopping social carousel for ${theme.brandName}.
Follow these strict creative principles:
1. GOAL-DRIVEN BRIEFING: Translate emotional goals into vivid, non-generic editorial art direction and specific photographic image prompts (the user does not write technical image prompts; you do).
2. NEVER TAKE THE FIRST COVER: Produce exactly 3 genuinely distinct Cover Options for Slide 1:
   - Option A ("editorial-hero"): dramatic single editorial visual + refined headline
   - Option B ("bold-number-impact"): high-contrast oversized number + punchy hook
   - Option C ("hemisphere-cards"): multi-card preview cover hook teasing the range inside
3. ANTI-DEFAULT VISUAL RANGE: Every inner slide (Slides 2 to ${count - 1}) MUST feature a distinct environment/setting tag (e.g., mountain, desert, coastal street, snow, bustling market, studio portrait — never repeat the same setting or color monotony).
4. HUMAN & INCLUSIVE: ${input.useRealPeople ? 'Feature real expressive people and lived human experiences rather than sterile objects.' : 'Feature tactile editorial photography and authentic objects.'} ${input.inclusiveRange ? 'Ensure authentic global diversity and cultural inclusivity across slides.' : ''}
5. MAX 3-LINE COPY DISCIPLINE: Every slide body MUST be crisp, punchy, and <= 22 words (strictly max 3 short lines). Headlines <= 8 words. Never repeat the same number awkwardly.
6. NO TEXT IN IMAGE PROMPTS: Every imagePrompt MUST specify "no text, no words, no watermarks, clean negative space for typography" because Kreathief renders crisp editable text layers natively on top.
7. FACT-CHECK TRANSPARENCY: If a slide states real-world facts, dates, locations, or statistics not provided by the user, include a concise factCheckNote reminding the creator what to verify before posting.
Return ONLY valid JSON matching the schema.`;

  const userPrompt = [
    `Topic: ${input.topic.trim()}`,
    `Audience: ${input.audience?.trim() || 'Ambitious global social audience'}`,
    `Emotional Goal: ${emotionDirectives || 'Feel expensive, curated, and impossible to scroll past.'}`,
    `Aesthetic Direction: ${preset.name} — ${preset.visualDirection}`,
    `Lighting Mood: ${lighting.label} — ${lighting.directive}`,
    `Total Slides: ${count} (Slide 1 cover + ${contentCount} unique insight slides + Slide ${count} brand/CTA outro).`,
    inspirationDirective,
    notesDirective,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const isTest = typeof process !== 'undefined' && Boolean(process.env?.VITEST);
    if (isTest) {
      return buildDeterministicFallbackStoryboard(input, theme);
    }

    const data = await callBackendGeminiAPI({
      modelName: 'google/gemini-3.8-flash',
      systemInstruction,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            coverOptions: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  archetype: { type: SchemaType.STRING },
                  eyebrow: { type: SchemaType.STRING },
                  headline: { type: SchemaType.STRING },
                  subheadline: { type: SchemaType.STRING },
                  heroNumber: { type: SchemaType.STRING },
                  imagePrompt: { type: SchemaType.STRING },
                },
                required: ['eyebrow', 'headline', 'subheadline', 'imagePrompt'],
              },
            },
            contentSlides: {
              type: SchemaType.ARRAY,
              items: {
                type: SchemaType.OBJECT,
                properties: {
                  kicker: { type: SchemaType.STRING },
                  headline: { type: SchemaType.STRING },
                  body: { type: SchemaType.STRING },
                  environmentTag: { type: SchemaType.STRING },
                  imagePrompt: { type: SchemaType.STRING },
                  factCheckNote: { type: SchemaType.STRING },
                },
                required: ['kicker', 'headline', 'body', 'environmentTag', 'imagePrompt'],
              },
            },
            outroSlide: {
              type: SchemaType.OBJECT,
              properties: {
                kicker: { type: SchemaType.STRING },
                headline: { type: SchemaType.STRING },
                body: { type: SchemaType.STRING },
                ctaLabel: { type: SchemaType.STRING },
                imagePrompt: { type: SchemaType.STRING },
              },
              required: ['headline', 'body', 'ctaLabel', 'imagePrompt'],
            },
          },
          required: ['coverOptions', 'contentSlides', 'outroSlide'],
        },
      },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    });

    const parsed = safeParseJSON<{
      coverOptions?: Array<{
        archetype?: string;
        eyebrow?: string;
        headline?: string;
        subheadline?: string;
        heroNumber?: string;
        imagePrompt?: string;
      }>;
      contentSlides?: Array<{
        kicker?: string;
        headline?: string;
        body?: string;
        environmentTag?: string;
        imagePrompt?: string;
        factCheckNote?: string;
      }>;
      outroSlide?: {
        kicker?: string;
        headline?: string;
        body?: string;
        ctaLabel?: string;
        imagePrompt?: string;
      };
    } | null>(data.text || 'null', null);

    if (
      parsed &&
      Array.isArray(parsed.coverOptions) &&
      parsed.coverOptions.length >= 1 &&
      Array.isArray(parsed.contentSlides) &&
      parsed.contentSlides.length >= 1
    ) {
      const fallback = buildDeterministicFallbackStoryboard(input, theme);
      const archetypes: CoverLayoutArchetype[] = ['editorial-hero', 'bold-number-impact', 'hemisphere-cards'];
      const labels = ['Option A: Editorial Hero', 'Option B: Bold Number Punch', 'Option C: Collage Hemisphere'];

      const coverOptions: CarouselCoverOption[] = [0, 1, 2].map((idx) => {
        const raw = parsed.coverOptions![idx] || parsed.coverOptions![0];
        const fb = fallback.coverOptions[idx];
        return {
          id: `cover_opt_${idx}`,
          label: labels[idx],
          archetype: archetypes[idx],
          eyebrow: (raw.eyebrow || fb.eyebrow).trim().slice(0, 40),
          headline: (raw.headline || fb.headline).trim().slice(0, 72),
          subheadline: clampCarouselBodyCopy(raw.subheadline || fb.subheadline, 20),
          heroNumber: (raw.heroNumber || fb.heroNumber || extractHeroNumber(input.topic, count)).trim().slice(0, 4),
          imagePrompt: `${(raw.imagePrompt || fb.imagePrompt).trim()}. Clean negative space for typography, no text, no watermarks.`,
          includeMiniCards: idx === 2,
        };
      });

      const coverMix: CarouselCoverMixState = {
        visualOptionId: coverOptions[0].id,
        copyOptionId: coverOptions[0].id,
        layoutOptionId: coverOptions[0].id,
        includeMiniCards: false,
        emphasizeHeroNumber: true,
      };

      const activeCover = resolveMixedCover(coverOptions, coverMix);
      const slides: CarouselSlidePlan[] = [
        {
          id: `slide_${uuidv4().slice(0, 8)}`,
          index: 1,
          role: 'cover',
          kicker: activeCover.eyebrow,
          headline: activeCover.headline,
          body: activeCover.subheadline,
          environmentTag: 'Hero Cover',
          textZone: 'bottom-left',
          imagePrompt: activeCover.imagePrompt,
          factVerified: true,
        },
      ];

      for (let i = 0; i < contentCount; i++) {
        const raw = parsed.contentSlides![i];
        const fb = fallback.slides[i + 1];
        slides.push({
          id: `slide_${uuidv4().slice(0, 8)}`,
          index: i + 2,
          role: 'content',
          kicker: (raw?.kicker || fb?.kicker || `POINT ${String(i + 1).padStart(2, '0')}`).trim().slice(0, 32),
          headline: (raw?.headline || fb?.headline || `Slide ${i + 2}`).trim().slice(0, 64),
          body: clampCarouselBodyCopy(raw?.body || fb?.body || '', 24),
          environmentTag: (
            raw?.environmentTag ||
            fb?.environmentTag ||
            VISUAL_RANGE_ENVIRONMENTS[i % VISUAL_RANGE_ENVIRONMENTS.length]
          )
            .trim()
            .slice(0, 40),
          textZone: CONTENT_ZONE_RHYTHM[i % CONTENT_ZONE_RHYTHM.length],
          imagePrompt: `${(raw?.imagePrompt || fb?.imagePrompt || '').trim()}. Clean negative space for typography, no text, no logos, no watermarks.`,
          factCheckNote: raw?.factCheckNote?.trim() || undefined,
          factVerified: !raw?.factCheckNote?.trim(),
        });
      }

      const outroRaw = parsed.outroSlide;
      const outroFb = fallback.slides[fallback.slides.length - 1];
      slides.push({
        id: `slide_${uuidv4().slice(0, 8)}`,
        index: count,
        role: 'cta',
        kicker: (outroRaw?.kicker || theme.brandName).trim().slice(0, 36),
        headline: (outroRaw?.headline || outroFb.headline).trim().slice(0, 64),
        body: clampCarouselBodyCopy(outroRaw?.body || outroFb.body, 22),
        ctaLabel: (outroRaw?.ctaLabel || 'SAVE & SHARE').trim().slice(0, 28),
        environmentTag: 'Brand Outro',
        textZone: 'bottom-center',
        imagePrompt: `${(outroRaw?.imagePrompt || outroFb.imagePrompt).trim()}. Minimal clean center negative space, no text, no watermarks.`,
        factVerified: true,
      });

      return {
        id: `carousel_${uuidv4().slice(0, 8)}`,
        topic: input.topic.trim(),
        format,
        aestheticId: input.aestheticId,
        theme,
        coverOptions,
        coverMix,
        slides,
        logoCorner: input.logoCorner,
        swipeCue: input.swipeCue,
        texturePreset: input.texturePreset,
        textureOpacity: input.textureOpacity,
        scrimOpacity: input.scrimOpacity,
        preferredModelId: input.preferredModelId || 'nano-banana-pro',
        inspirationSummary: input.inspirationStyle?.summary,
        createdAt: Date.now(),
      };
    }
  } catch (error) {
    log.warn('[CarouselStudio] Gemini storyboard generation fell back to deterministic builder', error);
  }

  return buildDeterministicFallbackStoryboard(input, theme);
}

/**
 * Generates an editorial slide image using the user's selected AI image model
 * (Nano Banana Pro, Nano Banana 3, Flux 2 Pro, Seedream 4.5, etc.) and returns
 * the image URL alongside the human-readable model attribution badge.
 */
export async function generateCarouselSlideVisual(params: {
  prompt: string;
  modelId: string;
  aspectRatio: AspectRatio;
  feedbackInstruction?: string;
  styleReference?: StyleReference | null;
}): Promise<{ imageUrl: string; modelLabel: string }> {
  const modelMeta = getImageModel(params.modelId);
  const modelLabel =
    CAROUSEL_IMAGE_MODELS.find((m) => m.id === params.modelId)?.label || modelMeta?.name || 'Nano Banana Pro';

  const fullPrompt = [
    params.prompt.trim(),
    params.feedbackInstruction?.trim() ? `Refinement directive: ${params.feedbackInstruction.trim()}.` : '',
    'Render pure editorial photography or visual art with deliberate negative space for overlaid typography; NO text, NO letters, NO numbers, NO watermarks.',
  ]
    .filter(Boolean)
    .join(' ');

  const imageUrl = await generateImageWithModel(fullPrompt, {
    modelId: params.modelId,
    aspectRatio: params.aspectRatio,
    styleReference: params.styleReference || null,
    allowFallback: true,
  });

  return { imageUrl, modelLabel };
}

/**
 * Runs a pre-export Carousel QA & Fact-Check Audit directly inspired by the live class:
 * - Flags factual claims / statistics / named locations not yet marked verified
 * - Checks contrast ratio on text vs surface / scrim
 * - Checks max 3-line paragraph density
 * - Checks duplicate numbers or repeated headline hooks
 * - Checks visual range variety across inner slides
 */
export function auditCarouselStoryboard(storyboard: CarouselStoryboard): CarouselQaReport {
  const issues: CarouselQaIssue[] = [];
  const unverifiedFactSlides: number[] = [];

  // 1. Fact-check scan (numbers, years, percentages, or explicit factCheckNote)
  storyboard.slides.forEach((slide) => {
    const combined = `${slide.headline} ${slide.body}`;
    const hasVerifiableClaim =
      Boolean(slide.factCheckNote) ||
      /\b(\d{4}|%\b|\$\d+|\d+\s*(million|billion|thousand|years?|cities|countries|percent))\b/i.test(combined);
    if (hasVerifiableClaim && !slide.factVerified) {
      unverifiedFactSlides.push(slide.index);
      issues.push({
        id: `fact_${slide.id}`,
        severity: 'warning',
        category: 'fact-check',
        slideIndex: slide.index,
        message: slide.factCheckNote
          ? `Slide ${slide.index}: ${slide.factCheckNote}`
          : `Slide ${slide.index} contains specific figures/claims — verify accuracy before publishing.`,
      });
    }
  });

  // 2. Density / max 3-line body check
  storyboard.slides.forEach((slide) => {
    const words = slide.body.trim().split(/\s+/).filter(Boolean).length;
    if (words > 26) {
      issues.push({
        id: `density_${slide.id}`,
        severity: 'warning',
        category: 'density',
        slideIndex: slide.index,
        message: `Slide ${slide.index} body has ${words} words (target <= 24 words / 3 lines for mobile readability).`,
      });
    }
  });

  // 3. Duplicate number check on Cover (e.g. "10" appearing in both heroNumber and headline)
  const mixedCover = resolveMixedCover(storyboard.coverOptions, storyboard.coverMix);
  if (
    storyboard.coverMix.emphasizeHeroNumber &&
    mixedCover.heroNumber &&
    new RegExp(`\\b${mixedCover.heroNumber}\\b`).test(mixedCover.headline)
  ) {
    issues.push({
      id: 'cover_dup_num',
      severity: 'info',
      category: 'consistency',
      slideIndex: 1,
      message: `Cover displays "${mixedCover.heroNumber}" both as oversized number and inside the headline — consider trimming one for cleaner typography.`,
    });
  }

  // 4. Contrast & readability check
  const hasAnyPhoto = storyboard.slides.some((s) => Boolean(s.imageUrl));
  if (hasAnyPhoto && !storyboard.theme.isLightTheme && storyboard.scrimOpacity < 0.35) {
    issues.push({
      id: 'low_scrim',
      severity: 'warning',
      category: 'contrast',
      message:
        'Natural edge scrim opacity is below 35% on photographic slides — increase scrim so corner typography stays legible.',
    });
  } else {
    const ratio = computeContrastRatio(storyboard.theme.textColor, storyboard.theme.backgroundColor);
    if (ratio < 4.5) {
      issues.push({
        id: 'low_contrast',
        severity: 'warning',
        category: 'contrast',
        message: `Text-to-background contrast is ${ratio}:1 (below WCAG AA 4.5:1). Adjust palette or scrim.`,
      });
    }
  }

  // 5. Visual range check across content slides
  const contentSlides = storyboard.slides.filter((s) => s.role === 'content');
  if (contentSlides.length >= 3) {
    const envSet = new Set(contentSlides.map((s) => s.environmentTag.toLowerCase().trim()));
    if (envSet.size <= Math.floor(contentSlides.length / 2)) {
      issues.push({
        id: 'low_variety',
        severity: 'info',
        category: 'variety',
        message:
          'Several inner slides share similar environments — diversify settings (mountains, interiors, portraits, streets) for stronger swipe retention.',
      });
    }
  }

  // 6. Texture / flatness check for light white slides
  if (storyboard.theme.isLightTheme && storyboard.texturePreset === 'none') {
    issues.push({
      id: 'flat_white',
      severity: 'info',
      category: 'variety',
      message: 'Light editorial backgrounds look richer with subtle Film Grain, Sharp Grain, or Warm Paper texture.',
    });
  }

  // 7. Contra-inspired grayscale rubric: Wordiness, Hierarchy & Slide-to-Slide Story Flow
  let totalWords = 0;
  let maxWordsCount = 0;
  let maxWordsSlideIndex = 1;
  let wordinessPassed = true;
  let hierarchyPassed = true;
  let storyFlowPassed = true;

  const perSlideWords = storyboard.slides.map((slide) => {
    const headlineText = slide.role === 'cover' ? mixedCover.headline : slide.headline;
    const bodyText = slide.role === 'cover' ? mixedCover.subheadline : slide.body;
    const headlineWords = headlineText.trim().split(/\s+/).filter(Boolean).length;
    const bodyWords = bodyText.trim().split(/\s+/).filter(Boolean).length;
    const slideTotal = headlineWords + bodyWords;
    totalWords += slideTotal;
    if (slideTotal > maxWordsCount) {
      maxWordsCount = slideTotal;
      maxWordsSlideIndex = slide.index;
    }

    const flag: 'ok' | 'tighten' | 'heavy' = slideTotal > 34 ? 'heavy' : slideTotal > 26 ? 'tighten' : 'ok';
    if (slideTotal > 34) {
      wordinessPassed = false;
      issues.push({
        id: `wordiness_${slide.id}`,
        severity: 'warning',
        category: 'density',
        slideIndex: slide.index,
        message: `Slide ${slide.index} totals ${slideTotal} words (${headlineWords} headline + ${bodyWords} body). Trim below 28 words so it survives a grayscale skim.`,
      });
    }

    if (slide.role === 'cover' && headlineWords > 10) {
      hierarchyPassed = false;
      issues.push({
        id: `hierarchy_cover_${slide.id}`,
        severity: 'warning',
        category: 'hierarchy',
        slideIndex: slide.index,
        message: `Cover headline has ${headlineWords} words — tighten to <= 10 words so hierarchy locks in under 1.5s.`,
      });
    } else if (slide.role === 'content' && headlineWords >= bodyWords && bodyWords > 0 && headlineWords > 8) {
      hierarchyPassed = false;
      issues.push({
        id: `hierarchy_ratio_${slide.id}`,
        severity: 'info',
        category: 'hierarchy',
        slideIndex: slide.index,
        message: `Slide ${slide.index} headline (${headlineWords}w) rivals its body (${bodyWords}w) — shorten the headline for sharper scale contrast.`,
      });
    }

    return { slideIndex: slide.index, role: slide.role, headlineWords, bodyWords, totalWords: slideTotal, flag };
  });

  // Slide-to-slide flow checks: repetitive openings, missing hook, or weak closing CTA
  const coverSlide = storyboard.slides.find((s) => s.role === 'cover');
  if (!coverSlide || mixedCover.headline.trim().split(/\s+/).filter(Boolean).length < 2) {
    storyFlowPassed = false;
    issues.push({
      id: 'flow_weak_hook',
      severity: 'warning',
      category: 'story-flow',
      slideIndex: 1,
      message: 'Slide 1 lacks a clear opening hook — lead with a concrete tension, question, or promise.',
    });
  }

  for (let i = 1; i < storyboard.slides.length; i++) {
    const prevLead = (storyboard.slides[i - 1].headline || '').trim().toLowerCase().split(/\s+/).slice(0, 2).join(' ');
    const curLead = (storyboard.slides[i].headline || '').trim().toLowerCase().split(/\s+/).slice(0, 2).join(' ');
    if (prevLead && curLead && prevLead === curLead && prevLead.split(' ').length >= 2) {
      storyFlowPassed = false;
      issues.push({
        id: `flow_repeat_${storyboard.slides[i].id}`,
        severity: 'info',
        category: 'story-flow',
        slideIndex: storyboard.slides[i].index,
        message: `Slides ${storyboard.slides[i - 1].index} and ${storyboard.slides[i].index} open with the same phrase ("${curLead}") — vary transitions for forward momentum.`,
      });
    }
  }

  const lastSlide = storyboard.slides[storyboard.slides.length - 1];
  if (lastSlide && lastSlide.role === 'cta' && !lastSlide.ctaLabel?.trim() && !lastSlide.body.trim()) {
    storyFlowPassed = false;
    issues.push({
      id: 'flow_weak_close',
      severity: 'info',
      category: 'story-flow',
      slideIndex: lastSlide.index,
      message: 'Final slide has no clear takeaway or CTA label — add one decisive closing prompt.',
    });
  }

  if (issues.length === 0) {
    issues.push({
      id: 'all_clear',
      severity: 'pass',
      category: 'consistency',
      message: 'All slides pass contrast, wordiness, hierarchy, story-flow, visual variety, and fact-check gates.',
    });
  }

  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;
  const score = clamp(100 - warningCount * 14 - infoCount * 5, 45, 100);
  const avgWordsPerSlide = Math.round((totalWords / Math.max(1, storyboard.slides.length)) * 10) / 10;

  return {
    score,
    issues,
    unverifiedFactSlides,
    storyFlow: {
      totalWords,
      avgWordsPerSlide,
      maxWordsSlideIndex,
      maxWordsCount,
      wordinessPassed,
      hierarchyPassed,
      storyFlowPassed,
      perSlideWords,
    },
  };
}

// --- Editable Canvas Multi-Artboard Compiler ---

function buildSwipeCueText(cue: CarouselSwipeCue, index: number, total: number): string {
  if (cue === 'none' || index >= total) {
    return '';
  }
  switch (cue) {
    case 'airplane':
      return 'SWIPE  [JET]  -->';
    case 'chevron':
      return 'SWIPE  >>>';
    case 'dots': {
      const dots = Array.from({ length: Math.min(total, 8) }, (_, i) => (i === index - 1 ? '●' : '○')).join(' ');
      return dots;
    }
    case 'pill':
      return 'NEXT SLIDE ->';
    case 'arrow':
    default:
      return 'SWIPE ->';
  }
}

function buildTextureOverlayForStoryboard(storyboard: CarouselStoryboard): TextureOverlayConfig | undefined {
  if (storyboard.texturePreset === 'none' || storyboard.textureOpacity <= 0) {
    return undefined;
  }
  const base = createTextureOverlayConfig(storyboard.texturePreset);
  if (!base) {
    return undefined;
  }
  return {
    ...base,
    opacity: clamp(storyboard.textureOpacity, 0.04, 0.55),
    blendMode: storyboard.theme.isLightTheme ? 'multiply' : 'overlay',
  };
}

function buildTextLayer(
  partial: Partial<TextLayer> &
    Pick<TextLayer, 'name' | 'text' | 'x' | 'y' | 'width' | 'height' | 'fontSize' | 'fontFamily' | 'color'>
): TextLayer {
  return {
    id: `txt_${uuidv4().slice(0, 8)}`,
    type: 'text',
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.18,
    textTransform: 'none',
    ...partial,
  };
}

function buildRectShapeLayer(
  partial: Partial<ShapeLayer> & Pick<ShapeLayer, 'name' | 'x' | 'y' | 'width' | 'height' | 'color'>
): ShapeLayer {
  return {
    id: `shp_${uuidv4().slice(0, 8)}`,
    type: 'rectangle',
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    cornerRadius: 0,
    ...partial,
  };
}

function buildImageLayer(
  partial: Partial<ImageLayer> & Pick<ImageLayer, 'name' | 'src' | 'x' | 'y' | 'width' | 'height'>
): ImageLayer {
  return {
    id: `img_${uuidv4().slice(0, 8)}`,
    type: 'image',
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    ...partial,
  };
}

function addLockedBrandLayers(
  layers: Layer[],
  storyboard: CarouselStoryboard,
  W: number,
  H: number,
  padX: number,
  padY: number,
  inkColor: string
): void {
  if (storyboard.logoCorner === 'hidden') {
    return;
  }
  const logoWidth = Math.round(W * 0.28);
  const logoHeight = 44;
  let x = W - padX - logoWidth;
  let y = padY;
  let textAlign: 'left' | 'center' | 'right' = 'right';

  if (storyboard.logoCorner === 'top-left') {
    x = padX;
    y = padY;
    textAlign = 'left';
  } else if (storyboard.logoCorner === 'bottom-left') {
    x = padX;
    y = H - padY - logoHeight;
    textAlign = 'left';
  } else if (storyboard.logoCorner === 'bottom-center') {
    x = Math.round((W - logoWidth) / 2);
    y = H - padY - logoHeight;
    textAlign = 'center';
  }

  if (storyboard.theme.brandLogoUrl) {
    const imgW = 132;
    const imgH = 48;
    const imgX =
      storyboard.logoCorner === 'top-left' || storyboard.logoCorner === 'bottom-left'
        ? padX
        : storyboard.logoCorner === 'bottom-center'
          ? Math.round((W - imgW) / 2)
          : W - padX - imgW;
    layers.push(
      buildImageLayer({
        name: 'Brand Logo (Locked)',
        src: storyboard.theme.brandLogoUrl,
        x: imgX,
        y,
        width: imgW,
        height: imgH,
      })
    );
  } else {
    layers.push(
      buildTextLayer({
        name: 'Brand Wordmark (Locked)',
        text: storyboard.theme.brandName.toUpperCase(),
        x,
        y,
        width: logoWidth,
        height: logoHeight,
        fontSize: 20,
        fontWeight: '800',
        fontFamily: storyboard.theme.bodyFont,
        color: inkColor,
        textAlign,
        letterSpacing: 3,
        opacity: 0.92,
      })
    );
  }
}

/**
 * Compiles a finalized CarouselStoryboard into fully editable Kreathief Artboards
 * arranged cleanly side-by-side with locked brand placement, natural edge scrims,
 * tactile grain overlays, custom swipe indicators, and optional Hemisphere Mini-Cards on Cover.
 */
export function compileCarouselToArtboards(
  storyboard: CarouselStoryboard,
  options: { startX?: number; startY?: number; gap?: number } = {}
): Artboard[] {
  const W = storyboard.format.width;
  const H = storyboard.format.height;
  const padX = Math.round(W * 0.075);
  const padY = Math.round(H * 0.06);
  const gap = options.gap ?? 96;
  const startY = options.startY ?? 0;
  let cursorX = options.startX ?? 0;

  const textureOverlay = buildTextureOverlayForStoryboard(storyboard);
  const mixedCover = resolveMixedCover(storyboard.coverOptions, storyboard.coverMix);
  const total = storyboard.slides.length;
  const isLight = storyboard.theme.isLightTheme;

  return storyboard.slides.map((slide, idx) => {
    const isCover = slide.role === 'cover';
    const isCta = slide.role === 'cta';
    const slideImage = isCover ? mixedCover.imageUrl || slide.imageUrl : slide.imageUrl;
    const layers: Layer[] = [];
    const hasPhoto = Boolean(slideImage);

    // Light editorial frames put the photo in an editorial card frame so paper grain stays visible;
    // dark/magazine frames go full-bleed with natural feathered edge scrims.
    const fullBleedPhoto = hasPhoto && !isLight;
    const inkColor = fullBleedPhoto ? '#FFFFFF' : storyboard.theme.textColor;
    const mutedColor = fullBleedPhoto ? '#E5E7EB' : storyboard.theme.mutedTextColor;

    // 1. Subtle Accent Top Rule / Framing Geometry
    if (!fullBleedPhoto) {
      layers.push(
        buildRectShapeLayer({
          name: 'Editorial Accent Bar',
          x: padX,
          y: padY + 46,
          width: 72,
          height: 5,
          color: storyboard.theme.accentColor,
          cornerRadius: 3,
        })
      );
    }

    // 2. Hero / Slide Photograph Layer
    if (hasPhoto && slideImage) {
      if (fullBleedPhoto) {
        layers.push(
          buildImageLayer({
            name: `Slide ${slide.index} Visual`,
            src: slideImage,
            x: 0,
            y: 0,
            width: W,
            height: H,
          })
        );
      } else {
        // Editorial white-paper inset frame with clean margins
        const frameTop = slide.textZone.startsWith('top') ? Math.round(H * 0.44) : Math.round(H * 0.14);
        const frameH = Math.round(H * 0.48);
        layers.push(
          buildImageLayer({
            name: `Slide ${slide.index} Editorial Photo`,
            src: slideImage,
            x: padX,
            y: frameTop,
            width: W - padX * 2,
            height: frameH,
            cornerRadius: 24,
          })
        );
      }
    } else if (!isLight) {
      // Rich non-flat atmospheric backdrop when no photo generated yet
      layers.push(
        buildRectShapeLayer({
          name: 'Atmospheric Backdrop Gradient',
          x: 0,
          y: 0,
          width: W,
          height: H,
          color: storyboard.theme.surfaceColor,
          gradient: {
            enabled: true,
            type: 'linear',
            angle: idx % 2 === 0 ? 145 : 215,
            colors: [
              { color: storyboard.theme.backgroundColor, position: 0 },
              { color: storyboard.theme.surfaceColor, position: 60 },
              { color: storyboard.theme.accentColor, position: 100 },
            ],
          },
          opacity: 0.35,
        })
      );
    }

    // 3. Natural Feathered Edge Gradient Scrim (never a boxy harsh dark overlay)
    if (fullBleedPhoto && storyboard.scrimOpacity > 0.02) {
      const isTopText = slide.textZone.startsWith('top') && !isCover && !isCta;
      const scrimH = Math.round(H * 0.62);
      layers.push(
        buildRectShapeLayer({
          name: 'Natural Edge Scrim',
          x: 0,
          y: isTopText ? 0 : H - scrimH,
          width: W,
          height: scrimH,
          color: '#000000',
          opacity: clamp(storyboard.scrimOpacity, 0.15, 0.9),
          gradient: {
            enabled: true,
            type: 'linear',
            angle: isTopText ? 180 : 0,
            colors: [
              { color: '#05070B', position: 0 },
              { color: 'rgba(5,7,11,0.55)', position: 52 },
              { color: 'rgba(5,7,11,0)', position: 100 },
            ],
          },
        })
      );
    }

    // 4. Hemisphere Mini-Cards Preview on Cover (when Option C / Mix Mini-Cards enabled!)
    if (isCover && mixedCover.includeMiniCards) {
      const innerThumbs = storyboard.slides.filter((s) => s.role === 'content').slice(0, 5);
      const cardW = Math.round(W * 0.19);
      const cardH = Math.round(cardW * 1.28);
      const spreadCount = Math.max(3, innerThumbs.length);
      const centerX = W / 2;
      const arcCenterY = Math.round(H * 0.34);

      for (let c = 0; c < spreadCount; c++) {
        const t = spreadCount === 1 ? 0 : (c / (spreadCount - 1)) * 2 - 1; // -1..1
        const angleDeg = Math.round(t * 18);
        const cx = Math.round(centerX + t * (W * 0.34) - cardW / 2);
        const cy = Math.round(arcCenterY - (1 - t * t) * 76 - cardH / 2);
        const thumbSlide = innerThumbs[c];

        layers.push(
          buildRectShapeLayer({
            name: `Cover Preview Card Frame ${c + 1}`,
            x: cx - 5,
            y: cy - 5,
            width: cardW + 10,
            height: cardH + 10,
            color: '#FFFFFF',
            cornerRadius: 18,
            rotation: angleDeg,
            opacity: 0.92,
          })
        );

        if (thumbSlide?.imageUrl) {
          layers.push(
            buildImageLayer({
              name: `Cover Preview Card ${c + 1}`,
              src: thumbSlide.imageUrl,
              x: cx,
              y: cy,
              width: cardW,
              height: cardH,
              cornerRadius: 14,
              rotation: angleDeg,
            })
          );
        } else {
          layers.push(
            buildRectShapeLayer({
              name: `Cover Preview Card Placeholder ${c + 1}`,
              x: cx,
              y: cy,
              width: cardW,
              height: cardH,
              color: c % 2 === 0 ? storyboard.theme.accentColor : storyboard.theme.surfaceColor,
              cornerRadius: 14,
              rotation: angleDeg,
            })
          );
        }
      }
    }

    // 5. Slide Counter Badge (top-left unless logo is top-left, then top-right)
    const counterText = `${String(slide.index).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    const counterOnRight = storyboard.logoCorner === 'top-left';
    layers.push(
      buildTextLayer({
        name: 'Slide Counter',
        text: counterText,
        x: counterOnRight ? W - padX - 140 : padX,
        y: padY,
        width: 140,
        height: 36,
        fontSize: 20,
        fontWeight: '700',
        fontFamily: storyboard.theme.bodyFont,
        color: mutedColor,
        textAlign: counterOnRight ? 'right' : 'left',
        letterSpacing: 2,
        opacity: 0.85,
      })
    );

    // 6. Locked Consistent Brand Logo / Wordmark across ALL slides
    addLockedBrandLayers(layers, storyboard, W, H, padX, padY, inkColor);

    // 7. Typography Block positioned with generous corner padding
    const textW = W - padX * 2;
    const coverHeadline = isCover ? mixedCover.headline : slide.headline;
    const coverKicker = isCover ? mixedCover.eyebrow : slide.kicker;
    const coverBody = isCover ? mixedCover.subheadline : slide.body;

    if (isCover) {
      const coverBottomY = Math.round(H * 0.56);
      const isCenteredCover =
        mixedCover.archetype === 'hemisphere-cards' || mixedCover.archetype === 'bold-number-impact';

      if (storyboard.coverMix.emphasizeHeroNumber && mixedCover.heroNumber) {
        layers.push(
          buildTextLayer({
            name: 'Cover Hero Number',
            text: mixedCover.heroNumber,
            x: padX,
            y: mixedCover.includeMiniCards ? Math.round(H * 0.48) : Math.round(H * 0.4),
            width: textW,
            height: 136,
            fontSize: 120,
            fontWeight: '900',
            fontFamily: storyboard.theme.headingFont,
            color: storyboard.theme.accentColor,
            textAlign: isCenteredCover ? 'center' : 'left',
            lineHeight: 0.95,
          })
        );
      }

      const headlineY =
        storyboard.coverMix.emphasizeHeroNumber && mixedCover.heroNumber
          ? mixedCover.includeMiniCards
            ? Math.round(H * 0.65)
            : Math.round(H * 0.56)
          : coverBottomY;

      layers.push(
        buildTextLayer({
          name: 'Cover Eyebrow',
          text: coverKicker.toUpperCase(),
          x: padX,
          y: Math.max(padY + 64, headlineY - 40),
          width: textW,
          height: 34,
          fontSize: 20,
          fontWeight: '700',
          fontFamily: storyboard.theme.bodyFont,
          color: storyboard.theme.accentColor,
          textAlign: isCenteredCover ? 'center' : 'left',
          letterSpacing: 4,
        })
      );

      layers.push(
        buildTextLayer({
          name: 'Cover Headline',
          text: coverHeadline,
          x: padX,
          y: headlineY,
          width: textW,
          height: 220,
          fontSize: Math.min(82, Math.max(54, Math.round(W * 0.068))),
          fontWeight: '800',
          fontFamily: storyboard.theme.headingFont,
          color: inkColor,
          textAlign: isCenteredCover ? 'center' : 'left',
          lineHeight: 1.06,
        })
      );

      layers.push(
        buildTextLayer({
          name: 'Cover Subheadline',
          text: clampCarouselBodyCopy(coverBody, 20),
          x: padX,
          y: Math.min(H - padY - 130, headlineY + 210),
          width: textW,
          height: 96,
          fontSize: 28,
          fontWeight: '400',
          fontFamily: storyboard.theme.bodyFont,
          color: mutedColor,
          textAlign: isCenteredCover ? 'center' : 'left',
          lineHeight: 1.38,
        })
      );
    } else if (isCta) {
      const centerY = Math.round(H * 0.34);
      layers.push(
        buildTextLayer({
          name: 'Outro Kicker',
          text: slide.kicker.toUpperCase(),
          x: padX,
          y: centerY - 52,
          width: textW,
          height: 36,
          fontSize: 22,
          fontWeight: '700',
          fontFamily: storyboard.theme.bodyFont,
          color: storyboard.theme.accentColor,
          textAlign: 'center',
          letterSpacing: 4,
        })
      );
      layers.push(
        buildTextLayer({
          name: 'Outro Headline',
          text: slide.headline,
          x: padX,
          y: centerY,
          width: textW,
          height: 190,
          fontSize: 72,
          fontWeight: '800',
          fontFamily: storyboard.theme.headingFont,
          color: inkColor,
          textAlign: 'center',
          lineHeight: 1.08,
        })
      );
      layers.push(
        buildTextLayer({
          name: 'Outro Body',
          text: clampCarouselBodyCopy(slide.body, 22),
          x: padX + 40,
          y: centerY + 195,
          width: textW - 80,
          height: 110,
          fontSize: 28,
          fontWeight: '400',
          fontFamily: storyboard.theme.bodyFont,
          color: mutedColor,
          textAlign: 'center',
          lineHeight: 1.4,
        })
      );

      const pillW = 340;
      const pillH = 68;
      const pillX = Math.round((W - pillW) / 2);
      const pillY = Math.min(H - padY - 120, centerY + 340);
      const ctaTextColor = relativeLuminance(storyboard.theme.accentColor) > 0.45 ? '#0B0B0D' : '#FFFFFF';
      layers.push(
        buildRectShapeLayer({
          name: 'CTA Pill Background',
          x: pillX,
          y: pillY,
          width: pillW,
          height: pillH,
          color: storyboard.theme.accentColor,
          cornerRadius: 34,
        })
      );
      layers.push(
        buildTextLayer({
          name: 'CTA Pill Label',
          text: (slide.ctaLabel || 'SAVE & SHARE').toUpperCase(),
          x: pillX,
          y: pillY + 18,
          width: pillW,
          height: 36,
          fontSize: 22,
          fontWeight: '800',
          fontFamily: storyboard.theme.bodyFont,
          color: ctaTextColor,
          textAlign: 'center',
          letterSpacing: 2,
        })
      );
    } else {
      // Content slides: rotate vertical zone rhythm cleanly with generous corner padding
      const isTopZone = slide.textZone.startsWith('top');
      const isCentered = slide.textZone.endsWith('center');
      const blockY = isTopZone ? Math.round(H * 0.13) : Math.round(H * 0.64);
      const align: 'left' | 'center' = isCentered ? 'center' : 'left';

      layers.push(
        buildTextLayer({
          name: `Slide ${slide.index} Kicker`,
          text: slide.kicker.toUpperCase(),
          x: padX,
          y: blockY,
          width: textW,
          height: 32,
          fontSize: 20,
          fontWeight: '700',
          fontFamily: storyboard.theme.bodyFont,
          color: storyboard.theme.accentColor,
          textAlign: align,
          letterSpacing: 3.5,
        })
      );

      layers.push(
        buildTextLayer({
          name: `Slide ${slide.index} Headline`,
          text: slide.headline,
          x: padX,
          y: blockY + 42,
          width: textW,
          height: 150,
          fontSize: 56,
          fontWeight: '800',
          fontFamily: storyboard.theme.headingFont,
          color: inkColor,
          textAlign: align,
          lineHeight: 1.1,
        })
      );

      layers.push(
        buildTextLayer({
          name: `Slide ${slide.index} Body`,
          text: clampCarouselBodyCopy(slide.body, 24),
          x: padX,
          y: blockY + 188,
          width: textW,
          height: 120,
          fontSize: 28,
          fontWeight: '400',
          fontFamily: storyboard.theme.bodyFont,
          color: mutedColor,
          textAlign: align,
          lineHeight: 1.42,
        })
      );
    }

    // 8. Custom Swipe Indicator Cue (Bottom-Right, consistent across slides 1..N-1)
    const swipeLabel = buildSwipeCueText(storyboard.swipeCue, slide.index, total);
    if (swipeLabel) {
      const swipeW = 240;
      const swipeX = storyboard.logoCorner === 'bottom-center' ? W - padX - swipeW : W - padX - swipeW;
      layers.push(
        buildTextLayer({
          name: 'Swipe Indicator',
          text: swipeLabel,
          x: swipeX,
          y: H - padY - 32,
          width: swipeW,
          height: 32,
          fontSize: 18,
          fontWeight: '700',
          fontFamily: storyboard.theme.bodyFont,
          color: storyboard.theme.accentColor,
          textAlign: 'right',
          letterSpacing: 2.5,
          opacity: 0.92,
        })
      );
    }

    const artboard: Artboard = {
      id: `ab_carousel_${slide.index}_${uuidv4().slice(0, 6)}`,
      name:
        slide.role === 'cover'
          ? `01 Cover — ${storyboard.topic.slice(0, 22)}`
          : slide.role === 'cta'
            ? `${String(slide.index).padStart(2, '0')} Outro CTA`
            : `${String(slide.index).padStart(2, '0')} ${slide.headline.slice(0, 24)}`,
      x: cursorX,
      y: startY,
      width: W,
      height: H,
      backgroundColor: storyboard.theme.backgroundColor,
      textureOverlay,
      layers,
    };

    cursorX += W + gap;
    return artboard;
  });
}
