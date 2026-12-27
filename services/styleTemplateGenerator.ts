/**
 * Style Template Generator
 * Generates agency-grade, canvas-ready editorial templates for each design style
 * backed by real local `/styles/*.jpg` editorial photography, directional gradient scrims,
 * hairline architectural rules, and mathematically collision-free typography.
 */

import { v4 as uuidv4 } from '../utils/uuid';
import { Layer, TextLayer, ShapeLayer, ImageLayer, Gradient } from '../types';
import { DesignStyleEntry, getAllStyles } from './designStyleDatabase';

export interface StyleTemplate {
  id: string;
  styleId: string;
  styleName: string;
  name: string;
  description: string;
  category: 'social' | 'print' | 'web' | 'presentation';
  width: number;
  height: number;
  backgroundColor: string;
  backgroundGradient?: Gradient;
  layers: Layer[];
  previewColors: string[];
}

const AVAILABLE_STYLE_BACKDROPS = new Set([
  'acid_streetwear',
  'art_deco',
  'art_nouveau',
  'aurora',
  'barbiecore',
  'baroque',
  'bauhaus',
  'brutalism',
  'chinoiserie',
  'chrome_editorial',
  'cybercore',
  'cyber_y2k',
  'dark_academia',
  'filigree',
  'flat',
  'geometric',
  'glassmorphism',
  'gothic',
  'graffiti',
  'japandi',
  'kawaii',
  'kpop_cybercore',
  'mcbling',
  'memphis',
  'mid_century',
  'minimalism',
  'modernism',
  'neoclassical',
  'neon_noir',
  'pop_art',
  'punk_grunge',
  'retro_vintage',
  'risograph',
  'steampunk',
  'streetwear_chrome',
  'swiss_style',
  'synthwave',
  'techwear_editorial',
  'vaporwave',
  'victorian',
  'y2k',
]);

const CATEGORY_FALLBACK_BACKDROP: Record<string, string> = {
  classical: 'neoclassical',
  modernist: 'swiss_style',
  retro: 'retro_vintage',
  raw: 'brutalism',
  dark: 'neon_noir',
  organic: 'japandi',
  playful: 'pop_art',
  typography: 'swiss_style',
  digital: 'glassmorphism',
  fantasy: 'aurora',
  trending: 'chrome_editorial',
};

function resolveStylePhotoSrc(style: DesignStyleEntry): string {
  const snake = style.id.toLowerCase().replace(/-/g, '_');
  if (AVAILABLE_STYLE_BACKDROPS.has(snake)) {
    return `/styles/${snake}.jpg`;
  }
  const fallback = CATEGORY_FALLBACK_BACKDROP[style.category] || 'minimalism';
  return `/styles/${fallback}.jpg`;
}

function makeId(): string {
  return `tmpl_${uuidv4().slice(0, 8)}`;
}

function textLayer(opts: Partial<TextLayer> & Pick<TextLayer, 'text' | 'x' | 'y' | 'width' | 'height'>): TextLayer {
  return {
    id: makeId(),
    type: 'text',
    name: opts.text.slice(0, 30),
    visible: true,
    locked: false,
    opacity: 1,
    rotation: 0,
    blendMode: 'normal',
    fontSize: 24,
    fontFamily: 'Inter',
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.15,
    textTransform: 'none',
    ...opts,
  } as TextLayer;
}

function shapeLayer(opts: {
  name?: string;
  shapeType?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  opacity?: number;
  cornerRadius?: number;
  gradient?: Gradient;
  stroke?: { enabled: boolean; color: string; width: number };
}): ShapeLayer {
  return {
    id: makeId(),
    type: 'rectangle' as const,
    name: opts.name || 'Shape',
    visible: true,
    locked: false,
    opacity: opts.opacity ?? 1,
    rotation: 0,
    blendMode: 'normal' as const,
    color: opts.color || '#0A0A0C',
    x: opts.x,
    y: opts.y,
    width: opts.width,
    height: opts.height,
    cornerRadius: opts.cornerRadius ?? 0,
    ...(opts.gradient ? { gradient: opts.gradient } : {}),
    ...(opts.stroke ? { stroke: opts.stroke } : {}),
  } as unknown as ShapeLayer;
}

function imageLayer(opts: {
  name: string;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity?: number;
  cornerRadius?: number;
}): ImageLayer {
  return {
    id: makeId(),
    type: 'image',
    name: opts.name,
    src: opts.src,
    x: opts.x,
    y: opts.y,
    width: opts.width,
    height: opts.height,
    rotation: 0,
    opacity: opts.opacity ?? 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
    blendMode: 'normal',
    cornerRadius: opts.cornerRadius ?? 0,
  } as ImageLayer;
}

/**
 * Generate 3 editorial photography-backed templates for a given style
 */
export function generateStyleTemplates(
  style: DesignStyleEntry,
  format: 'instagram' | 'story' | 'presentation' = 'instagram'
): StyleTemplate[] {
  const dims = {
    instagram: { width: 1080, height: 1080 },
    story: { width: 1080, height: 1920 },
    presentation: { width: 1920, height: 1080 },
  }[format];

  const W = dims.width;
  const H = dims.height;
  const pad = Math.round(W * 0.068);
  const p = style.palette;
  const t = style.typography;
  const photoSrc = resolveStylePhotoSrc(style);
  const darkBase = '#090A0E';
  const headlineDisplay = style.name.toUpperCase();
  const shortTagline = style.tagline || 'Curated editorial system built for modern campaigns.';

  const templates: StyleTemplate[] = [];

  // Template 1: Full-Bleed Editorial Poster (Real Photography + Dual Scrim + Architectural Rules)
  templates.push({
    id: makeId(),
    styleId: style.id,
    styleName: style.name,
    name: `${style.name} — Editorial Poster`,
    description: `Full-bleed ${style.name.toLowerCase()} editorial artwork with directional contrast scrim and Swiss grid typography.`,
    category: format === 'presentation' ? 'presentation' : 'social',
    width: W,
    height: H,
    backgroundColor: darkBase,
    previewColors: [p.primary, p.secondary, p.accent],
    layers: [
      imageLayer({
        name: `${style.name} Editorial Plate`,
        src: photoSrc,
        x: 0,
        y: 0,
        width: W,
        height: H,
      }),
      shapeLayer({
        name: 'Top Editorial Scrim',
        x: 0,
        y: 0,
        width: W,
        height: Math.round(H * 0.48),
        color: darkBase,
        opacity: 0.82,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: darkBase },
            { offset: 1, color: 'rgba(9,10,14,0)' },
          ],
        } as unknown as Gradient,
      }),
      shapeLayer({
        name: 'Bottom Editorial Scrim',
        x: 0,
        y: Math.round(H * 0.62),
        width: W,
        height: Math.round(H * 0.38),
        color: darkBase,
        opacity: 0.9,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 0,
          stops: [
            { offset: 0, color: darkBase },
            { offset: 1, color: 'rgba(9,10,14,0)' },
          ],
        } as unknown as Gradient,
      }),
      shapeLayer({
        name: 'Top Hairline Rule',
        x: pad,
        y: Math.round(H * 0.065),
        width: W - pad * 2,
        height: 2,
        color: p.accent,
        opacity: 0.9,
      }),
      textLayer({
        text: `${style.badge}  •  ${style.era.toUpperCase()}`,
        x: pad,
        y: Math.round(H * 0.085),
        width: W - pad * 2,
        height: 30,
        fontSize: Math.max(16, Math.round(W * 0.017)),
        fontFamily: t.accentFont,
        fontWeight: '700',
        color: p.accent,
        letterSpacing: 5,
        textTransform: 'uppercase',
      }),
      textLayer({
        text: headlineDisplay,
        x: pad,
        y: Math.round(H * 0.135),
        width: W - pad * 2,
        height: Math.round(W * 0.19),
        fontSize: Math.max(54, Math.round(W * 0.078)),
        fontFamily: t.headlineFont,
        fontWeight: t.headlineWeight,
        color: '#FFFFFF',
        letterSpacing: t.letterSpacing,
        lineHeight: 0.98,
        textTransform: t.textTransform,
      }),
      textLayer({
        text: shortTagline,
        x: pad,
        y: Math.round(H * 0.77),
        width: Math.round((W - pad * 2) * 0.68),
        height: 76,
        fontSize: Math.max(20, Math.round(W * 0.023)),
        fontFamily: t.bodyFont,
        fontWeight: '500',
        color: '#E5E7EB',
        lineHeight: 1.38,
      }),
      shapeLayer({
        name: 'CTA Pill',
        x: W - pad - Math.round(W * 0.24),
        y: Math.round(H * 0.82),
        width: Math.round(W * 0.24),
        height: 60,
        color: '#FFFFFF',
        cornerRadius: 6,
      }),
      textLayer({
        text: 'EXPLORE',
        x: W - pad - Math.round(W * 0.24),
        y: Math.round(H * 0.82) + 18,
        width: Math.round(W * 0.24),
        height: 28,
        fontSize: 18,
        fontFamily: t.accentFont,
        fontWeight: '800',
        color: '#090A0E',
        textAlign: 'center',
        letterSpacing: 3,
      }),
    ],
  });

  // Template 2: Split Editorial Spread (Photography Right + Clean Typographic Spine Left)
  const splitX = Math.round(W * 0.46);
  templates.push({
    id: makeId(),
    styleId: style.id,
    styleName: style.name,
    name: `${style.name} — Split Magazine`,
    description: `Asymmetric editorial layout pairing a typographic column with full-bleed ${style.name.toLowerCase()} photography.`,
    category: format === 'presentation' ? 'presentation' : 'social',
    width: W,
    height: H,
    backgroundColor: p.background,
    previewColors: [p.primary, p.secondary, p.accent],
    layers: [
      imageLayer({
        name: `${style.name} Feature Photo`,
        src: photoSrc,
        x: splitX,
        y: 0,
        width: W - splitX,
        height: H,
      }),
      shapeLayer({
        name: 'Typographic Spine',
        x: 0,
        y: 0,
        width: splitX,
        height: H,
        color: p.background,
      }),
      shapeLayer({
        name: 'Accent Spine Rule',
        x: splitX - 3,
        y: 0,
        width: 3,
        height: H,
        color: p.accent,
        opacity: 0.85,
      }),
      textLayer({
        text: style.badge,
        x: Math.round(W * 0.05),
        y: Math.round(H * 0.1),
        width: splitX - Math.round(W * 0.1),
        height: 28,
        fontSize: Math.max(15, Math.round(W * 0.015)),
        fontFamily: t.accentFont,
        fontWeight: '700',
        color: p.accent,
        letterSpacing: 4,
        textTransform: 'uppercase',
      }),
      textLayer({
        text: headlineDisplay,
        x: Math.round(W * 0.05),
        y: Math.round(H * 0.18),
        width: splitX - Math.round(W * 0.09),
        height: Math.round(H * 0.34),
        fontSize: Math.max(42, Math.round(W * 0.056)),
        fontFamily: t.headlineFont,
        fontWeight: t.headlineWeight,
        color: p.text,
        letterSpacing: t.letterSpacing,
        lineHeight: 1.02,
        textTransform: t.textTransform,
      }),
      shapeLayer({
        name: 'Short Divider',
        x: Math.round(W * 0.05),
        y: Math.round(H * 0.58),
        width: Math.round(W * 0.09),
        height: 4,
        color: p.accent,
      }),
      textLayer({
        text: shortTagline,
        x: Math.round(W * 0.05),
        y: Math.round(H * 0.63),
        width: splitX - Math.round(W * 0.1),
        height: Math.round(H * 0.22),
        fontSize: Math.max(18, Math.round(W * 0.02)),
        fontFamily: t.bodyFont,
        fontWeight: '400',
        color: p.textMuted,
        lineHeight: 1.5,
      }),
    ],
  });

  // Template 3: Framed Gallery Exhibition Poster (Clean Architectural Margin + Recessed Artwork)
  const frameInset = Math.round(W * 0.075);
  const frameTop = Math.round(H * 0.28);
  const frameHeight = Math.round(H * 0.5);
  templates.push({
    id: makeId(),
    styleId: style.id,
    styleName: style.name,
    name: `${style.name} — Gallery Frame`,
    description: `Museum-grade poster frame showcasing ${style.name.toLowerCase()} visual art with clean typographic margins.`,
    category: format === 'presentation' ? 'presentation' : 'print',
    width: W,
    height: H,
    backgroundColor: p.background,
    previewColors: [p.primary, p.accent, p.background],
    layers: [
      shapeLayer({
        name: 'Outer Gallery Border',
        x: Math.round(frameInset * 0.5),
        y: Math.round(frameInset * 0.5),
        width: W - frameInset,
        height: H - frameInset,
        color: 'transparent',
        stroke: { enabled: true, color: p.border || p.accent, width: 1.5 },
        opacity: 0.45,
      }),
      textLayer({
        text: `${style.badge}  //  EDITION 01`,
        x: frameInset,
        y: Math.round(H * 0.075),
        width: W - frameInset * 2,
        height: 26,
        fontSize: Math.max(15, Math.round(W * 0.015)),
        fontFamily: t.accentFont,
        fontWeight: '700',
        color: p.accent,
        textAlign: 'center',
        letterSpacing: 5,
        textTransform: 'uppercase',
      }),
      textLayer({
        text: headlineDisplay,
        x: frameInset,
        y: Math.round(H * 0.125),
        width: W - frameInset * 2,
        height: Math.round(H * 0.13),
        fontSize: Math.max(46, Math.round(W * 0.068)),
        fontFamily: t.headlineFont,
        fontWeight: t.headlineWeight,
        color: p.text,
        textAlign: 'center',
        letterSpacing: t.letterSpacing,
        lineHeight: 1.0,
        textTransform: t.textTransform,
      }),
      imageLayer({
        name: `${style.name} Gallery Artwork`,
        src: photoSrc,
        x: frameInset,
        y: frameTop,
        width: W - frameInset * 2,
        height: frameHeight,
        cornerRadius: 8,
      }),
      textLayer({
        text: shortTagline,
        x: frameInset,
        y: frameTop + frameHeight + Math.round(H * 0.045),
        width: W - frameInset * 2,
        height: 70,
        fontSize: Math.max(18, Math.round(W * 0.02)),
        fontFamily: t.bodyFont,
        fontWeight: '400',
        color: p.textMuted,
        textAlign: 'center',
        lineHeight: 1.45,
      }),
    ],
  });

  return templates;
}

/**
 * Generate templates for ALL styles in the database.
 */
export function generateAllStyleTemplates(
  format: 'instagram' | 'story' | 'presentation' = 'instagram'
): StyleTemplate[] {
  const allStyles = getAllStyles();
  const templates: StyleTemplate[] = [];

  for (const style of allStyles) {
    templates.push(...generateStyleTemplates(style, format));
  }

  return templates;
}

/**
 * Get a preview of templates for the style picker / dashboard
 */
export function getStylePreviewTemplates(count: number = 12): StyleTemplate[] {
  const allStyles = getAllStyles();
  return allStyles.slice(0, count).map((style) => {
    const templates = generateStyleTemplates(style, 'instagram');
    return templates[0];
  });
}
