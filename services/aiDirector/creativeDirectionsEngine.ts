/**
 * 1-Click "3 Creative Directions" Picker Engine (Pillar 4, Item 27)
 *
 * Synthesizes 3 distinct, studio-grade layout directions from a single prompt in <5ms ($0):
 *   1. Swiss Editorial   — Asymmetric gallery grid, hairline rules, editorial serif + grotesk
 *   2. Bold Streetwear   — Brutalist heavy display type, high-contrast obsidian + neon vermilion stamp
 *   3. Luxury Minimal    — Centered atelier symmetry, tracked display serif, champagne gold + calm negative space
 *
 * Each direction provides a crisp inline SVG thumbnail preview AND a complete editable `Layer[]`
 * blueprint ready for progressive live canvas assembly.
 */

import type { BrandKit, Layer, ShapeLayer, TextLayer } from '../../types';
import { enforceStrictBrandDna } from './strictBrandDnaLock';

export type CreativeDirectionId = 'swiss-editorial' | 'bold-streetwear' | 'luxury-minimal';

export interface CreativeDirectionConcept {
  id: CreativeDirectionId;
  title: string;
  subtitle: string;
  palette: { bg: string; surface: string; ink: string; accent: string };
  fonts: { heading: string; body: string };
  thumbnailSvgDataUri: string;
  layers: Layer[];
}

function extractHeadlineAndMeta(prompt: string): { kicker: string; headline: string; subhead: string; footer: string } {
  const clean = (prompt || 'STUDIO LAUNCH 2027').trim().replace(/\s+/g, ' ');
  const words = clean.split(' ');
  const headline = words.slice(0, Math.min(5, words.length)).join(' ').toUpperCase();
  const subhead =
    words.length > 5 ? words.slice(5, 16).join(' ') : 'Crafted visual campaign layout ready for instant layer editing.';
  return {
    kicker: 'EDITION 2027 · STUDIO DIRECTION',
    headline: headline || 'MODERN STUDIO EDITION',
    subhead,
    footer: 'LAGOS · LONDON · NEW YORK',
  };
}

function defaultFilters() {
  return {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    grayscale: 0,
    blur: 0,
    sepia: 0,
    hueRotate: 0,
    vignette: 0,
    opacity: 1,
  };
}

function makeRect(
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  cornerRadius = 0
): ShapeLayer {
  return {
    id,
    type: 'rectangle',
    name,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    blendMode: 'normal',
    color,
    cornerRadius,
    filters: defaultFilters(),
  };
}

function makeText(
  id: string,
  name: string,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  opts: {
    fontSize: number;
    fontFamily: string;
    fontWeight: string;
    color: string;
    textAlign?: TextLayer['textAlign'];
    letterSpacing?: number;
    lineHeight?: number;
  }
): TextLayer {
  return {
    id,
    type: 'text',
    name,
    text,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    blendMode: 'normal',
    fontSize: opts.fontSize,
    fontWeight: opts.fontWeight,
    fontStyle: 'normal',
    textDecoration: 'none',
    color: opts.color,
    fontFamily: opts.fontFamily,
    textAlign: opts.textAlign || 'left',
    letterSpacing: opts.letterSpacing ?? 0,
    lineHeight: opts.lineHeight ?? 1.12,
    textTransform: 'none',
    filters: defaultFilters(),
  };
}

function buildThumbnailSvg(
  bg: string,
  ink: string,
  accent: string,
  headline: string,
  variant: CreativeDirectionId
): string {
  const safeTitle = headline.replace(/[<>&"]/g, '').slice(0, 18);
  const body =
    variant === 'swiss-editorial'
      ? `<rect x="18" y="34" width="164" height="2" fill="${ink}" />
         <rect x="164" y="14" width="16" height="16" fill="${accent}" />
         <text x="18" y="84" font-family="Georgia,serif" font-size="18" font-weight="700" fill="${ink}">${safeTitle}</text>
         <rect x="18" y="108" width="164" height="112" rx="4" fill="${ink}" fill-opacity="0.08" />
         <rect x="18" y="232" width="84" height="2" fill="${accent}" />`
      : variant === 'bold-streetwear'
        ? `<rect x="14" y="14" width="172" height="232" fill="none" stroke="${accent}" stroke-width="3" />
           <rect x="24" y="26" width="76" height="18" rx="3" fill="${accent}" />
           <text x="24" y="96" font-family="Impact,sans-serif" font-size="24" font-weight="900" fill="${ink}">${safeTitle}</text>
           <rect x="24" y="118" width="152" height="106" rx="6" fill="${ink}" fill-opacity="0.12" />`
        : `<rect x="24" y="24" width="152" height="212" fill="none" stroke="${accent}" stroke-opacity="0.55" stroke-width="1" />
           <text x="100" y="76" text-anchor="middle" font-family="Georgia,serif" font-size="16" letter-spacing="3" fill="${ink}">${safeTitle}</text>
           <line x1="72" y1="90" x2="128" y2="90" stroke="${accent}" stroke-width="1.5" />
           <circle cx="100" cy="158" r="42" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-width="1" />`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 260" width="200" height="260"><rect width="200" height="260" fill="${bg}"/>${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Generates 3 distinct editable creative directions from one brief (optionally locked to Brand Kit DNA).
 */
export function generateThreeCreativeDirections(
  prompt: string,
  options: {
    width?: number;
    height?: number;
    brandKit?: BrandKit | null;
    strictBrandLock?: boolean;
  } = {}
): CreativeDirectionConcept[] {
  const W = options.width || 1080;
  const H = options.height || 1350;
  const copy = extractHeadlineAndMeta(prompt);
  const ts = Date.now().toString(36);

  const rawConcepts: CreativeDirectionConcept[] = [
    {
      id: 'swiss-editorial',
      title: 'Swiss Editorial',
      subtitle: 'Museum grid · Hairline rules · Calm negative space',
      palette: { bg: '#F4F1EA', surface: '#E8E3D8', ink: '#121214', accent: '#E04F33' },
      fonts: { heading: 'Playfair Display', body: 'Inter' },
      thumbnailSvgDataUri: '',
      layers: [
        makeRect(`dir-swiss-bg-${ts}`, 'Background Canvas', 0, 0, W, H, '#F4F1EA'),
        makeText(`dir-swiss-rail-${ts}`, 'Top Header Rail', copy.footer, 72, 54, 620, 32, {
          fontSize: 18,
          fontFamily: 'Inter',
          fontWeight: '700',
          color: '#121214',
          letterSpacing: 4,
        }),
        makeRect(`dir-swiss-marker-${ts}`, 'Vermilion Accent Marker', W - 104, 48, 32, 32, '#E04F33'),
        makeRect(`dir-swiss-rule-top-${ts}`, 'Top Structural Rule', 72, 108, W - 144, 3, '#121214'),
        makeText(`dir-swiss-h1-${ts}`, 'Editorial Masthead Headline', copy.headline, 72, 148, W - 144, 210, {
          fontSize: 84,
          fontFamily: 'Playfair Display',
          fontWeight: '700',
          color: '#121214',
          lineHeight: 1.04,
        }),
        makeRect(`dir-swiss-stage-${ts}`, 'Hero Subject Stage Frame', 72, 400, W - 144, 680, '#E8E3D8', 8),
        makeRect(`dir-swiss-rule-bot-${ts}`, 'Footer Structural Rule', 72, H - 208, W - 144, 2, '#121214'),
        makeText(`dir-swiss-sub-${ts}`, 'Editorial Subhead', copy.subhead, 72, H - 180, W - 144, 96, {
          fontSize: 26,
          fontFamily: 'Inter',
          fontWeight: '500',
          color: '#2B2B30',
          lineHeight: 1.35,
        }),
      ],
    },
    {
      id: 'bold-streetwear',
      title: 'Bold Streetwear',
      subtitle: 'Brutalist impact · Heavy display · Drop stamp energy',
      palette: { bg: '#0B0B0F', surface: '#17171F', ink: '#FAFAFA', accent: '#F59E0B' },
      fonts: { heading: 'Syne', body: 'Space Grotesk' },
      thumbnailSvgDataUri: '',
      layers: [
        makeRect(`dir-street-bg-${ts}`, 'Obsidian Background', 0, 0, W, H, '#0B0B0F'),
        makeRect(`dir-street-badge-${ts}`, 'Drop Accent Badge', 72, 72, 340, 48, '#F59E0B', 6),
        makeText(`dir-street-kicker-${ts}`, 'Drop Kicker', copy.kicker, 88, 84, 310, 28, {
          fontSize: 16,
          fontFamily: 'Space Grotesk',
          fontWeight: '800',
          color: '#0B0B0F',
          letterSpacing: 2,
        }),
        makeText(`dir-street-h1-${ts}`, 'Brutalist Hero Headline', copy.headline, 72, 152, W - 144, 260, {
          fontSize: 96,
          fontFamily: 'Syne',
          fontWeight: '800',
          color: '#FAFAFA',
          lineHeight: 0.98,
        }),
        makeRect(`dir-street-stage-${ts}`, 'Streetwear Hero Plate', 72, 444, W - 144, 640, '#17171F', 18),
        makeText(`dir-street-sub-${ts}`, 'Drop Specs Copy', copy.subhead, 72, H - 200, W - 144, 96, {
          fontSize: 28,
          fontFamily: 'Space Grotesk',
          fontWeight: '600',
          color: '#E4E4E7',
          lineHeight: 1.3,
        }),
        makeText(`dir-street-foot-${ts}`, 'City Strip Footer', copy.footer, 72, H - 86, W - 144, 32, {
          fontSize: 18,
          fontFamily: 'Space Grotesk',
          fontWeight: '700',
          color: '#F59E0B',
          letterSpacing: 5,
        }),
      ],
    },
    {
      id: 'luxury-minimal',
      title: 'Luxury Minimal',
      subtitle: 'Atelier symmetry · Tracked serif · Quiet prestige',
      palette: { bg: '#101012', surface: '#18181D', ink: '#F7F3E9', accent: '#D4AF37' },
      fonts: { heading: 'Cormorant Garamond', body: 'Montserrat' },
      thumbnailSvgDataUri: '',
      layers: [
        makeRect(`dir-lux-bg-${ts}`, 'Atelier Background', 0, 0, W, H, '#101012'),
        makeText(`dir-lux-kicker-${ts}`, 'Atelier Kicker', copy.kicker, 120, 88, W - 240, 32, {
          fontSize: 16,
          fontFamily: 'Montserrat',
          fontWeight: '600',
          color: '#D4AF37',
          textAlign: 'center',
          letterSpacing: 6,
        }),
        makeText(`dir-lux-h1-${ts}`, 'Luxury Centered Masthead', copy.headline, 100, 148, W - 200, 190, {
          fontSize: 82,
          fontFamily: 'Cormorant Garamond',
          fontWeight: '600',
          color: '#F7F3E9',
          textAlign: 'center',
          letterSpacing: 4,
          lineHeight: 1.08,
        }),
        makeRect(`dir-lux-divider-${ts}`, 'Gold Hairline Divider', Math.round(W / 2 - 90), 366, 180, 2, '#D4AF37'),
        makeRect(`dir-lux-stage-${ts}`, 'Luxury Pedestal Frame', 140, 424, W - 280, 620, '#18181D', 12),
        makeText(`dir-lux-sub-${ts}`, 'Atelier Description', copy.subhead, 140, H - 230, W - 280, 90, {
          fontSize: 24,
          fontFamily: 'Montserrat',
          fontWeight: '400',
          color: '#D6D2C8',
          textAlign: 'center',
          lineHeight: 1.45,
        }),
        makeText(`dir-lux-foot-${ts}`, 'Atelier Cities', copy.footer, 140, H - 96, W - 280, 32, {
          fontSize: 15,
          fontFamily: 'Montserrat',
          fontWeight: '600',
          color: '#D4AF37',
          textAlign: 'center',
          letterSpacing: 7,
        }),
      ],
    },
  ];

  return rawConcepts.map((concept) => {
    let layers = concept.layers;
    let palette = concept.palette;
    let fonts = concept.fonts;

    if (options.strictBrandLock && options.brandKit) {
      const locked = enforceStrictBrandDna(layers, options.brandKit, { width: W, height: H });
      layers = locked.layers;
      palette = {
        bg: locked.resolvedPalette.background,
        surface: locked.resolvedPalette.surface,
        ink: locked.resolvedPalette.ink,
        accent: locked.resolvedPalette.accent,
      };
      fonts = {
        heading: locked.resolvedFonts.heading,
        body: locked.resolvedFonts.body,
      };
    }

    return {
      ...concept,
      palette,
      fonts,
      layers,
      thumbnailSvgDataUri: buildThumbnailSvg(palette.bg, palette.ink, palette.accent, copy.headline, concept.id),
    };
  });
}
