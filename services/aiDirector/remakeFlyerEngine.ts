/**
 * 1-Click "Remake This Flyer" Reference-to-Editable-Canvas Engine (Item 24)
 * Converts any uploaded reference flyer screenshot into a fully editable Kreathief artboard
 * with matching visual hierarchy, extracted palette, matched typography, swappable live
 * 3D cutouts from Kreathief's 1,307+ Supabase + NB3 library, and automatic Critic polish.
 */

import { v4 as uuidv4 } from '../../utils/uuid';
import type { Artboard, ImageLayer, Layer, ShapeLayer, StyleReference, TextLayer } from '../../types';
import {
  detectDesignVertical,
  resolveLive3DCutoutIngredients,
  type Live3DCutoutIngredient,
} from './live3DCutoutIngredientResolver';
import {
  pickAccessibleInkColor,
  relativeLuminance,
  runPostGenerationDesignCritic,
  type DesignCriticReport,
} from './postGenerationCritic';

export interface RemakeFlyerOptions {
  width?: number;
  height?: number;
  customBrief?: string;
  artboardName?: string;
}

export interface RemakeFlyerResult {
  artboard: Artboard;
  criticReport: DesignCriticReport;
  matchedCutouts: Live3DCutoutIngredient[];
  extractedPalette: {
    background: string;
    surface: string;
    primary: string;
    accent: string;
    ink: string;
  };
  matchedFonts: {
    headline: string;
    body: string;
  };
}

function normalizeHex(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const m = raw.trim().match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (!m) {
    return null;
  }
  const h = m[1];
  return h.length === 3
    ? `#${h
        .split('')
        .map((c) => c + c)
        .join('')
        .toUpperCase()}`
    : `#${h.toUpperCase()}`;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/**
 * Samples dominant dark/surface/accent colors from a reference image in the browser
 * when vision palette extraction is unavailable or incomplete.
 */
async function samplePaletteFromImageDataUrl(imageUrl: string): Promise<string[]> {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || !imageUrl) {
    return [];
  }
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      const timer = setTimeout(() => reject(new Error('timeout')), 1500);
      el.onload = () => {
        clearTimeout(timer);
        resolve(el);
      };
      el.onerror = () => {
        clearTimeout(timer);
        reject(new Error('load failed'));
      };
      el.src = imageUrl;
    });

    const sampleSize = 36;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return [];
    }
    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    const buckets = new Map<string, { r: number; g: number; b: number; count: number; sat: number }>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) {
        continue;
      }
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const qr = Math.round(r / 32) * 32;
      const qg = Math.round(g / 32) * 32;
      const qb = Math.round(b / 32) * 32;
      const key = `${qr},${qg},${qb}`;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const prev = buckets.get(key);
      if (prev) {
        prev.r += r;
        prev.g += g;
        prev.b += b;
        prev.count += 1;
      } else {
        buckets.set(key, { r, g, b, count: 1, sat });
      }
    }

    const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
    const dominant = sorted.slice(0, 3).map((b) => rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count));
    const vibrant = sorted
      .filter((b) => b.sat >= 0.35 && b.count >= 4)
      .sort((a, b) => b.sat * Math.sqrt(b.count) - a.sat * Math.sqrt(a.count))
      .slice(0, 2)
      .map((b) => rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count));

    return Array.from(new Set([...dominant, ...vibrant])).slice(0, 5);
  } catch {
    return [];
  }
}

function resolvePaletteFromReference(rawColors: string[], verticalId: string): RemakeFlyerResult['extractedPalette'] {
  const valid = rawColors.map(normalizeHex).filter((c): c is string => Boolean(c));

  const verticalDefaults: Record<string, { bg: string; surface: string; primary: string; accent: string }> = {
    'church-gospel': { bg: '#0B132B', surface: '#152042', primary: '#F5C542', accent: '#FDE68A' },
    'club-nightlife': { bg: '#101113', surface: '#1C1D22', primary: '#FF3B1F', accent: '#F5F3EF' },
    'food-qsr': { bg: '#1B130F', surface: '#2C1E17', primary: '#EA580C', accent: '#F59E0B' },
    'streetwear-fashion': { bg: '#0E0F12', surface: '#1B1D22', primary: '#D9FF3F', accent: '#F4F4F5' },
    'real-estate': { bg: '#F4EFE6', surface: '#E8E0D2', primary: '#1A1512', accent: '#8C5A2B' },
    'tech-ai': { bg: '#0F172A', surface: '#1E293B', primary: '#10B981', accent: '#38BDF8' },
    'sports-fitness': { bg: '#0E1015', surface: '#1A1E29', primary: '#F97316', accent: '#FACC15' },
  };
  const fallback = verticalDefaults[verticalId] || {
    bg: '#111318',
    surface: '#1A1D26',
    primary: '#F59E0B',
    accent: '#F5F3EF',
  };

  if (valid.length === 0) {
    return {
      background: fallback.bg,
      surface: fallback.surface,
      primary: fallback.primary,
      accent: fallback.accent,
      ink: pickAccessibleInkColor(fallback.bg),
    };
  }

  // Prefer a neutral/low-saturation dominant tone as canvas background so saturated accents never flood the stage
  const saturationOf = (hex: string): number => {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return maxC > 0 ? (maxC - minC) / maxC : 0;
  };
  const sortedByLum = [...valid].sort((a, b) => relativeLuminance(a) - relativeLuminance(b));
  const neutralCandidates = valid.filter((c) => saturationOf(c) < 0.55);
  const background =
    neutralCandidates[0] ||
    (valid.length >= 2
      ? relativeLuminance(sortedByLum[0]) < 0.25
        ? sortedByLum[0]
        : sortedByLum[sortedByLum.length - 1]
      : valid[0]) ||
    fallback.bg;
  const bgLum = relativeLuminance(background);
  const surface =
    valid.find((c) => c !== background && Math.abs(relativeLuminance(c) - bgLum) < 0.28) ||
    (bgLum < 0.35 ? '#161B28' : '#F1F5F9');
  const accentCandidates = valid.filter((c) => c !== background && c !== surface);
  const primary = accentCandidates[0] || sortedByLum[sortedByLum.length - 1] || fallback.primary;
  const accent = accentCandidates[1] || primary || fallback.accent;
  const ink = pickAccessibleInkColor(background);

  return { background, surface, primary, accent, ink };
}

function matchTypographyFromReference(
  typographyHint: string,
  moodHint: string,
  verticalId: string
): {
  headline: string;
  body: string;
} {
  const combined = `${typographyHint} ${moodHint} ${verticalId}`.toLowerCase();
  if (/minimal|swiss|fintech|bank|saas|checkout|payment/.test(combined)) {
    return { headline: 'Space Grotesk', body: 'Inter' };
  }
  if (/beauty|skincare|perfume|cosmetic|fragrance/.test(combined)) {
    return { headline: 'Cormorant Garamond', body: 'DM Sans' };
  }
  if (/serif|luxury|editorial|classic|gospel|church|elegant|royal|real-estate/.test(combined)) {
    return { headline: 'Cormorant Garamond', body: 'Plus Jakarta Sans' };
  }
  if (/condensed|impact|poster|club|rave|sport|fight|boxing|nba|nfl|bold|food/.test(combined)) {
    return { headline: 'Bebas Neue', body: 'Space Grotesk' };
  }
  if (/streetwear|cyber|y2k|tech|ai|futuristic|crypto|fintech|modern/.test(combined)) {
    return { headline: 'Syne', body: 'DM Sans' };
  }
  return { headline: 'Space Grotesk', body: 'Plus Jakarta Sans' };
}

function buildAtmosphereBackdropSvg(
  width: number,
  height: number,
  bg: string,
  primary: string,
  accent: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
    <defs>
      <radialGradient id="rmkG1" cx="50%" cy="32%" r="68%">
        <stop offset="0%" stop-color="${primary}" stop-opacity="0.16"/>
        <stop offset="60%" stop-color="${accent}" stop-opacity="0.05"/>
        <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="rmkVignette" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#000000" stop-opacity="0.12"/>
        <stop offset="50%" stop-color="#000000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.22"/>
      </linearGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="${bg}"/>
    <rect width="${width}" height="${height}" fill="url(#rmkG1)"/>
    <rect width="${width}" height="${height}" fill="url(#rmkVignette)"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Converts an uploaded reference flyer screenshot into a fully editable Kreathief artboard
 * with matched hierarchy, palette, fonts, swappable live 3D cutouts, and Critic verification.
 */
export async function remakeReferenceFlyerToEditableCanvas(
  reference: StyleReference,
  options: RemakeFlyerOptions = {}
): Promise<RemakeFlyerResult> {
  const width = options.width || 1080;
  const height = options.height || 1350;
  const extracted = reference.extracted;

  const extractedTextCorpus = (extracted?.textBlocks || []).map((b) => b.text).join(' ');
  const subjectQuery = [
    options.customBrief || '',
    extracted?.subjectBox?.description || '',
    extracted?.summary || '',
    extractedTextCorpus,
    reference.name?.replace(/\.[^.]+$/, '') || '',
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  const vertical = detectDesignVertical(subjectQuery);
  const verticalId = vertical?.id || 'general';

  // 1. Resolve palette (prefer vision-extracted palette, supplement with direct canvas pixel sampling)
  let rawPalette = Array.isArray(extracted?.palette) ? [...extracted.palette] : [];
  if (rawPalette.length < 2 && reference.image) {
    const sampled = await samplePaletteFromImageDataUrl(reference.image);
    rawPalette = [...rawPalette, ...sampled];
  }
  const palette = resolvePaletteFromReference(rawPalette, verticalId);

  // 2. Match headline + body font pairing
  const fonts = matchTypographyFromReference(extracted?.typography || '', extracted?.mood || '', verticalId);

  // 3. Pull swappable 3D cutouts from Kreathief's live 1,307+ Supabase + NB3 library
  const matchedCutouts = await resolveLive3DCutoutIngredients(subjectQuery || '3d studio spotlight icon', {
    limit: 6,
  });

  const layers: Layer[] = [];

  // Layer 1: Editable atmospheric gradient backdrop
  const backdropLayer: ImageLayer = {
    id: `remake_bg_${uuidv4().slice(0, 6)}`,
    type: 'image',
    name: 'Remake Atmospheric Backdrop',
    src: buildAtmosphereBackdropSvg(width, height, palette.background, palette.primary, palette.accent),
    x: 0,
    y: 0,
    width,
    height,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    flipX: false,
    flipY: false,
  };
  layers.push(backdropLayer);

  // Layer 2: Primary + optional flanking swappable 3D cutouts
  const heroCutout = matchedCutouts[0];
  if (heroCutout) {
    const box = extracted?.subjectBox;
    const cutoutW = box
      ? Math.max(220, Math.min(Math.round(width * 0.72), Math.round(box.width * width)))
      : Math.round(Math.min(width, height) * 0.46);
    const cutoutH = box ? Math.max(220, Math.min(Math.round(height * 0.56), Math.round(box.height * height))) : cutoutW;
    const cutoutX = box ? Math.round(box.x * width) : Math.round((width - cutoutW) / 2);
    const cutoutY = box ? Math.round(box.y * height) : Math.round(height * 0.34);

    layers.push({
      id: `remake_hero_3d_${uuidv4().slice(0, 6)}`,
      type: 'image',
      name: `${heroCutout.name} (Swappable 3D)`,
      src: heroCutout.src,
      x: Math.max(20, Math.min(width - cutoutW - 20, cutoutX)),
      y: Math.max(40, Math.min(height - cutoutH - 40, cutoutY)),
      width: cutoutW,
      height: cutoutH,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
    } as ImageLayer);
  }

  // Restraint: add at most ONE high-confidence secondary accent cutout (never clutter both sides symmetrically)
  const secondaryAccent = matchedCutouts[1];
  if (secondaryAccent && secondaryAccent.score >= 85) {
    const sz = Math.round(Math.min(width, height) * 0.19);
    layers.push({
      id: `remake_accent_${uuidv4().slice(0, 6)}`,
      type: 'image',
      name: `${secondaryAccent.name} (Swappable 3D)`,
      src: secondaryAccent.src,
      x: Math.round(width - sz - width * 0.07),
      y: Math.round(height * 0.56),
      width: sz,
      height: sz,
      rotation: 6,
      opacity: 0.94,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
    } as ImageLayer);
  }

  // Layer 3: Editable Typography Hierarchy (reconstructed from vision textBlocks or synthesized editorial hierarchy)
  const textBlocks = (extracted?.textBlocks || []).filter((b) => Boolean(b.text && b.text.trim()));
  if (textBlocks.length > 0) {
    const sortedBlocks = [...textBlocks].sort((a, b) => a.y - b.y);
    sortedBlocks.forEach((block, idx) => {
      const ratio = block.fontSizeRatio ?? (idx === 0 ? 0.08 : idx === 1 ? 0.04 : 0.024);
      const isHeadline = ratio >= 0.055 || idx === 0;
      const fontSize = Math.max(18, Math.min(132, Math.round(height * ratio)));
      const boxW = Math.max(180, Math.min(width - 96, Math.round((block.width || 0.82) * width)));
      const boxH = Math.max(Math.round(fontSize * 1.4), Math.round((block.height || 0.1) * height));
      const boxX = Math.max(48, Math.min(width - boxW - 48, Math.round((block.x ?? 0.09) * width)));
      const boxY = Math.max(48, Math.min(height - boxH - 48, Math.round((block.y ?? 0.08 + idx * 0.14) * height)));
      const preferredColor = normalizeHex(block.color) || (isHeadline ? palette.ink : palette.accent);

      const textLayer: TextLayer = {
        id: `remake_txt_${idx}_${uuidv4().slice(0, 5)}`,
        type: 'text',
        name: isHeadline ? `Headline ${idx + 1}` : `Copy Block ${idx + 1}`,
        text: block.text.trim(),
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize,
        fontFamily: isHeadline ? fonts.headline : fonts.body,
        fontWeight: block.fontWeight || (isHeadline ? '900' : '700'),
        fontStyle: 'normal',
        color: pickAccessibleInkColor(palette.background, preferredColor, isHeadline ? 3.0 : 4.5),
        textAlign: block.align || 'center',
        textDecoration: 'none',
        textTransform: 'none',
        lineHeight: isHeadline ? 1.05 : 1.32,
        letterSpacing: isHeadline ? 2 : 1,
      };
      layers.push(textLayer);
    });
  } else {
    // Structured editorial remake hierarchy when no vision textBlocks are cached
    const titleSeed = (options.customBrief || reference.name?.replace(/\.[^.]+$/, '') || 'LIVE SPECIAL EDITION')
      .replace(/[_-]+/g, ' ')
      .trim()
      .toUpperCase();
    const shortHeadline = titleSeed.split(/\s+/).slice(0, 4).join(' ') || 'FEATURED EVENT';

    const footerCard: ShapeLayer = {
      id: `remake_footer_card_${uuidv4().slice(0, 5)}`,
      type: 'rectangle',
      name: 'Event Details Card',
      x: Math.round(width * 0.07),
      y: Math.round(height * 0.77),
      width: Math.round(width * 0.86),
      height: Math.round(height * 0.15),
      rotation: 0,
      opacity: 0.92,
      locked: false,
      visible: true,
      color: palette.surface,
      cornerRadius: 24,
      stroke: { color: palette.primary, width: 2 },
    };
    layers.push(footerCard);

    layers.push(
      {
        id: `remake_kicker_${uuidv4().slice(0, 5)}`,
        type: 'text',
        name: 'Top Kicker',
        text: 'SPECIAL EDITION  •  EDITABLE REMAKE',
        x: Math.round(width * 0.08),
        y: Math.round(height * 0.06),
        width: Math.round(width * 0.84),
        height: 40,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: 22,
        fontFamily: fonts.body,
        fontWeight: '800',
        fontStyle: 'normal',
        color: pickAccessibleInkColor(palette.background, palette.accent, 4.5),
        textAlign: 'center',
        textDecoration: 'none',
        textTransform: 'none',
        lineHeight: 1.2,
        letterSpacing: 4,
      } as TextLayer,
      {
        id: `remake_headline_${uuidv4().slice(0, 5)}`,
        type: 'text',
        name: 'Main Headline',
        text: shortHeadline,
        x: Math.round(width * 0.06),
        y: Math.round(height * 0.12),
        width: Math.round(width * 0.88),
        height: Math.round(height * 0.18),
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: Math.round(Math.min(width, height) * 0.1),
        fontFamily: fonts.headline,
        fontWeight: '900',
        fontStyle: 'normal',
        color: palette.ink,
        textAlign: 'center',
        textDecoration: 'none',
        textTransform: 'none',
        lineHeight: 1.04,
        letterSpacing: 3,
      } as TextLayer,
      {
        id: `remake_details_${uuidv4().slice(0, 5)}`,
        type: 'text',
        name: 'Venue & Date Info',
        text: 'SATURDAY 7:00 PM  •  MAIN AUDITORIUM / VENUE\nCLICK ANY TEXT OR 3D CUTOUT TO CUSTOMIZE',
        x: Math.round(width * 0.1),
        y: Math.round(height * 0.8),
        width: Math.round(width * 0.8),
        height: Math.round(height * 0.1),
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: 22,
        fontFamily: fonts.body,
        fontWeight: '700',
        fontStyle: 'normal',
        color: pickAccessibleInkColor(palette.surface, palette.ink, 4.5),
        textAlign: 'center',
        textDecoration: 'none',
        textTransform: 'none',
        lineHeight: 1.45,
        letterSpacing: 1.5,
      } as TextLayer
    );
  }

  // 4. Run automatic Post-Generation Overlap, Safe-Zone & WCAG Contrast Critic
  const rawArtboard: Artboard = {
    id: `artboard_remake_${uuidv4().slice(0, 6)}`,
    name: options.artboardName || `Remake - ${reference.name?.replace(/\.[^.]+$/, '') || 'Reference Flyer'}`,
    x: 0,
    y: 0,
    width,
    height,
    backgroundColor: palette.background,
    layers,
  };

  const { artboard: polishedArtboard, report: criticReport } = runPostGenerationDesignCritic(rawArtboard);

  return {
    artboard: polishedArtboard,
    criticReport,
    matchedCutouts,
    extractedPalette: palette,
    matchedFonts: fonts,
  };
}
