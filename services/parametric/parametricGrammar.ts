/**
 * Parametric Layout Grammar & Procedural Motif Primitives
 * Extracted from parametricLayoutEngine.ts to modularize grammar dimensions,
 * WCAG contrast helpers, and procedural SVG motif generators.
 */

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
  ASPECT_MODES.length;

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

export const PARAMETRIC_LAYOUT_GRAMMAR_PROMPT = `PARAMETRIC LAYOUT GRAMMAR (1,728,000+ collision-free combinations):
Select a distinct structural macro-grid for each creative direction so no two variants repeat the same skeleton:
- Macro-Grids (60): ${MACRO_GRID_IDS.join(', ')}
- Typography Topologies (10): ${TYPOGRAPHY_TOPOLOGIES.join(', ')}
- Surface Treatments (8): ${SURFACE_TREATMENTS.join(', ')}
- Accent Systems (6): ${ACCENT_SYSTEMS.join(', ')}
- Color Harmony Modes (5): ${COLOR_HARMONY_MODES.join(', ')}
- Visual Rhythm Profiles (3): ${RHYTHM_PROFILES.join(', ')}`;

export function hashString(input: string): number {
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

export function hexLuminance(hex: string): number {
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

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = hexLuminance(hexA);
  const l2 = hexLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function ensureContrast(fg: string, bg: string, minRatio = 4.5): string {
  if (contrastRatio(fg, bg) >= minRatio) {
    return fg;
  }
  const whiteR = contrastRatio('#f8fafc', bg);
  const darkR = contrastRatio('#090a0f', bg);
  return whiteR >= darkR ? '#f8fafc' : '#090a0f';
}

export function svgUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function culturalMotifSvg(w: number, h: number, strokeHex: string): string {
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

export function blueprintGridSvg(w: number, h: number, lineHex: string): string {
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

export function halftoneBlockSvg(w: number, h: number, dotHex: string, tintHex: string): string {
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

export function barcodeSvg(inkHex: string): string {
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
