import { v4 as uuidv4 } from '../utils/uuid';
import type { Artboard, BrandKit, ImageLayer, Layer, ShapeLayer, TextLayer } from '../types';
import { getContrastRatio, getLuminance, hexToRGB } from '../utils/colorUtils';
import {
  CURATED_MOTION_BLUEPRINTS,
  rebuildArtboardsFromMotionBlueprint,
  serializeMotionBlueprintToMd,
  type MotionBlueprint,
} from './motionBlueprintEngine';

/**
 * 1-Click Launch Drop Engine
 *
 * Takes ONE product URL or short brief + optional Brand Kit and generates a
 * coordinated 6-piece editable launch kit:
 *   1. 16:9 Launch Film (5 animated Motion.md scenes -> H.264 MP4 ready)
 *   2. 9:16 Vertical Reel (5 animated Motion.md scenes -> TikTok/Reels MP4 ready)
 *   3. 4:5 Feed Post (1080x1350 editorial IG / LinkedIn poster)
 *   4. X / Twitter Header (1500x500 avatar-safe banner)
 *   5. Product Hunt Gallery Card (1270x760 hero showcase + metric callout)
 *   6. 450GSM 3D Merch Mockup (1080x1080 studio flat-lay hoodie/crewneck/quarterzip)
 */

export type LaunchDropPieceId =
  | 'launch-film-16x9'
  | 'vertical-reel-9x16'
  | 'ig-feed-4x5'
  | 'x-header-1500x500'
  | 'product-hunt-card'
  | 'merch-mockup-450gsm';

export type LaunchMockupBlankId = 'hoodie' | 'crewneck' | 'quarterzip';
export type LaunchFabricWashId = 'acid-wash' | 'raw-450gsm' | 'heather-fleece';

export interface LaunchMockupBlankOption {
  id: LaunchMockupBlankId;
  label: string;
  src: string;
  specLabel: string;
  chestYRatio: number;
  chestWidthRatio: number;
}

export const LAUNCH_MOCKUP_BLANKS: ReadonlyArray<LaunchMockupBlankOption> = [
  {
    id: 'hoodie',
    label: '450GSM Hoodie',
    src: '/mockups/streetwear-hoodie-flatlay-cutout.webp',
    specLabel: '450GSM HEAVYWEIGHT HOODIE',
    chestYRatio: 0.43,
    chestWidthRatio: 0.28,
  },
  {
    id: 'crewneck',
    label: 'Heavy Crewneck',
    src: '/mockups/streetwear-crewneck-flatlay-cutout.webp',
    specLabel: '420GSM BOXY CREWNECK',
    chestYRatio: 0.41,
    chestWidthRatio: 0.3,
  },
  {
    id: 'quarterzip',
    label: 'Quarter-Zip',
    src: '/mockups/streetwear-quarterzip-flatlay-cutout.webp',
    specLabel: '440GSM QUARTER-ZIP FLEECE',
    chestYRatio: 0.45,
    chestWidthRatio: 0.26,
  },
];

export const LAUNCH_FABRIC_WASHES: ReadonlyArray<{
  id: LaunchFabricWashId;
  label: string;
  badge: string;
  overlayColor: string;
  overlayOpacity: number;
}> = [
  {
    id: 'acid-wash',
    label: 'Acid Wash',
    badge: 'ACID WASH',
    overlayColor: '#1E1B24',
    overlayOpacity: 0.14,
  },
  {
    id: 'raw-450gsm',
    label: 'Raw 450GSM',
    badge: 'RAW 450GSM',
    overlayColor: '#09090B',
    overlayOpacity: 0.06,
  },
  {
    id: 'heather-fleece',
    label: 'Heather Fleece',
    badge: 'HEATHER FLEECE',
    overlayColor: '#27272A',
    overlayOpacity: 0.12,
  },
];

export const LAUNCH_DROP_MASCOT_PRESETS: ReadonlyArray<{ id: string; label: string; src: string }> = [
  { id: 'rocket-corgi', label: 'Rocket Corgi', src: '/images/studio-2026/nb3-msc-rocket-corgi.webp' },
  { id: 'agbada-lion', label: 'Agbada Lion', src: '/images/studio-2026/nb3-msc2-agbada-lion.webp' },
  { id: 'afrobeats-lion', label: 'Afrobeats Lion', src: '/images/studio-2026/nb3-msc3-afrobeats-lion.webp' },
  { id: 'astronaut-corgi', label: 'Astronaut Corgi', src: '/images/studio-2026/nb3-msc3-astronaut-corgi.webp' },
  { id: 'football-lion', label: 'Striker Lion', src: '/images/studio-2026/nb3-msc3-football-lion.webp' },
  { id: 'dj-cat', label: 'DJ Cat', src: '/images/studio-2026/nb3-msc3-dj-cat.webp' },
  { id: 'iced-coffee', label: 'Iced Coffee', src: '/images/studio-2026/nb3-msc3-coffee-cup-buddy.webp' },
  { id: 'trophy-buddy', label: 'Gold Trophy', src: '/images/studio-2026/nb3-msc3-trophy-buddy.webp' },
  { id: 'cobalt-robot', label: 'AI Robot', src: '/images/studio-2026/nb3-msc-cobalt-robot.webp' },
  { id: 'samurai-shiba', label: 'Samurai Shiba', src: '/images/studio-2026/nb3-msc2-samurai-shiba.webp' },
];

export interface LaunchDropInput {
  rawInput: string;
  brandName?: string;
  tagline?: string;
  productUrl?: string;
  ctaText?: string;
  brandKit?: BrandKit | null;
  lockBrandKit?: boolean;
  heroImageUrl?: string;
  mockupBlank?: LaunchMockupBlankId;
  fabricWash?: LaunchFabricWashId;
}

export interface ParsedLaunchDropBrief {
  brandName: string;
  productUrl: string;
  eyebrow: string;
  tagline: string;
  subcopy: string;
  statValue: string;
  statLabel: string;
  featurePoints: string[];
  ctaText: string;
}

export interface LaunchDropPiece {
  id: LaunchDropPieceId;
  title: string;
  channel: string;
  kind: 'video' | 'static' | 'mockup';
  width: number;
  height: number;
  aspectLabel: string;
  artboards: Artboard[];
  totalDurationSec?: number;
  motionMd?: string;
  filenameBase: string;
  minContrastRatio: number;
}

export interface LaunchDropPalette {
  bg: string;
  bgAlt: string;
  surface: string;
  border: string;
  fg: string;
  muted: string;
  accent: string;
  accentFg: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  brandKitApplied: boolean;
}

export interface GeneratedLaunchDropKit {
  id: string;
  createdAt: string;
  brief: ParsedLaunchDropBrief;
  palette: LaunchDropPalette;
  pieces: LaunchDropPiece[];
  minContrastRatio: number;
}

function isValidHex(val: string | undefined): val is string {
  return typeof val === 'string' && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim());
}

function normalizeHex(val: string | undefined, fallback: string): string {
  if (!isValidHex(val)) {
    return fallback;
  }
  const c = val.trim();
  if (c.length === 4) {
    return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`.toUpperCase();
  }
  return c.toUpperCase();
}

function pickHighContrast(bgHex: string, preferred?: string): string {
  if (preferred && isValidHex(preferred) && getContrastRatio(bgHex, preferred) >= 4.5) {
    return normalizeHex(preferred, '#FAFAFA');
  }
  return getContrastRatio(bgHex, '#FAFAFA') >= getContrastRatio(bgHex, '#111113') ? '#FAFAFA' : '#111113';
}

function shiftSurface(bgHex: string, deltaDark: number, deltaLight: number): string {
  const { r, g, b } = hexToRGB(bgHex);
  const lum = getLuminance(r, g, b);
  const delta = lum < 0.35 ? deltaDark : deltaLight;
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n + delta)));
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${hex(clamp(r))}${hex(clamp(g))}${hex(clamp(b))}`.toUpperCase();
}

function truncateClean(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) {
    return clean;
  }
  return clean
    .slice(0, maxChars)
    .replace(/\s+\S*$/, '')
    .trim();
}

function titleCaseWord(word: string): string {
  if (!word) {
    return '';
  }
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Extracts structured brand, domain, headline, proof metric, and 3 feature points
 * from a pasted URL or multi-line product launch brief.
 */
export function parseLaunchDropBrief(input: LaunchDropInput): ParsedLaunchDropBrief {
  const raw = String(input.rawInput || '').trim();
  const urlMatch = raw.match(/(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z]{2,})+)(?:\/[^\s]*)?/i);
  const detectedDomain = urlMatch ? urlMatch[1].toLowerCase() : '';
  const productUrl =
    (input.productUrl || '').trim() || detectedDomain || input.brandKit?.domain?.trim() || 'kreathief.com';

  let derivedBrand = (input.brandName || '').trim() || input.brandKit?.name?.trim() || '';
  if (!derivedBrand && detectedDomain) {
    const rootPart = detectedDomain.split('.')[0] || 'Launch';
    derivedBrand = rootPart.split(/[-_]+/).map(titleCaseWord).join(' ');
  }

  // Strip URLs from copy lines so raw links never leak into display headlines
  const lines = raw
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/https?:\/\/\S+/gi, '')
        .replace(/^[-*•\d.)\s]+/, '')
        .trim()
    )
    .filter((l) => l.length > 2 && l.toLowerCase() !== detectedDomain);

  if (!derivedBrand) {
    const firstLineBrand = lines[0]?.split(/[:—–-]/)[0]?.trim();
    derivedBrand = firstLineBrand && firstLineBrand.length <= 24 ? firstLineBrand : 'Kreathief';
  }

  const lower = raw.toLowerCase();
  const isStreetwear = /\b(hoodie|450gsm|streetwear|capsule|drop|tee|garment|apparel|merch|blank)\b/.test(lower);
  const isEvent = /\b(concert|festival|summit|conference|church|tickets|rsvp|tour|live show)\b/.test(lower);

  const eyebrow = isStreetwear
    ? `${derivedBrand.toUpperCase()} // CAPSULE DROP`
    : isEvent
      ? `${derivedBrand.toUpperCase()} // LIVE EVENT`
      : `INTRODUCING ${derivedBrand.toUpperCase()}`;

  const rawHeadline =
    (input.tagline || '').trim() ||
    lines[0] ||
    (isStreetwear
      ? 'Heavyweight 450GSM blanks built to outlast trends.'
      : 'Design, animate, and launch from one editable studio.');
  const tagline = truncateClean(rawHeadline, 64);

  const subcopy = truncateClean(
    lines[1] ||
      (isStreetwear
        ? 'Pre-shrunk combed cotton, custom acid wash, and multi-zone puff ink ready to ship.'
        : 'Every headline, color token, mockup, and motion scene stays 100% editable in your browser.'),
    112
  );

  // Extract concrete proof metric if mentioned in brief (e.g. "450GSM", "10x", "73%", "$19/mo", "100+")
  const statMatch = raw.match(/\b(\d{1,4}(?:\.\d+)?(?:GSM|x|%|K\+|\+|ms|s))\b/i);
  const statValue = statMatch ? statMatch[1].toUpperCase() : isStreetwear ? '450GSM' : '10x';
  const statLabel = isStreetwear
    ? 'HEAVYWEIGHT COTTON SPEC'
    : statMatch
      ? 'VERIFIED LAUNCH BENCHMARK'
      : 'FASTER FROM BRIEF TO LAUNCH';

  const bulletCandidates = lines.slice(1).filter((l) => l !== subcopy);
  const featurePoints: string[] = [];
  for (const cand of bulletCandidates) {
    if (featurePoints.length >= 3) {
      break;
    }
    featurePoints.push(truncateClean(cand, 64));
  }
  const fallbackBullets = isStreetwear
    ? [
        '450GSM heavyweight boxy silhouette with drop shoulders',
        'Multi-zone chest, sleeve, and oversized back prints',
        '4 washed colorways ready for instant store dispatch',
      ]
    : [
        '100% editable multi-layer layouts locked to your Brand Kit',
        'Studio 450GSM mockups and transparent 3D cutouts built in',
        'Export 4K PNG, SVG, CMYK Print PDF, PSD, and H.264 MP4',
      ];
  while (featurePoints.length < 3) {
    featurePoints.push(fallbackBullets[featurePoints.length]);
  }

  const ctaText = (
    (input.ctaText || '').trim() || (isStreetwear ? 'SHOP DROP' : isEvent ? 'GET TICKETS' : 'START FREE')
  ).toUpperCase();

  return {
    brandName: derivedBrand,
    productUrl,
    eyebrow,
    tagline,
    subcopy,
    statValue,
    statLabel,
    featurePoints,
    ctaText,
  };
}

function resolveLaunchPalette(kit: BrandKit | null | undefined, lockBrandKit: boolean): LaunchDropPalette {
  const hasColors = Boolean(lockBrandKit && kit && Array.isArray(kit.colors) && kit.colors.length > 0);
  const hasFonts = Boolean(lockBrandKit && kit && Array.isArray(kit.fonts) && kit.fonts.length > 0);

  let bg = '#09090B';
  let accent = '#10B981';

  if (hasColors && kit) {
    const valid = kit.colors.filter(isValidHex).map((c) => normalizeHex(c, '#09090B'));
    if (valid.length > 0) {
      const byLum = [...valid].sort((a, b) => {
        const la = getLuminance(hexToRGB(a).r, hexToRGB(a).g, hexToRGB(a).b);
        const lb = getLuminance(hexToRGB(b).r, hexToRGB(b).g, hexToRGB(b).b);
        return la - lb;
      });
      bg = byLum[0];
      const chosenAccent = valid.find((c) => c !== bg && getContrastRatio(bg, c) >= 3.0) || byLum[byLum.length - 1];
      accent = chosenAccent === bg ? '#10B981' : chosenAccent;
    }
  }

  const fg = pickHighContrast(bg);
  const surface = shiftSurface(bg, 16, -14);
  const border = shiftSurface(bg, 38, -32);
  const bgLum = getLuminance(hexToRGB(bg).r, hexToRGB(bg).g, hexToRGB(bg).b);
  const muted = bgLum < 0.4 ? '#A1A1AA' : '#52525B';
  const bgAlt = bgLum > 0.55 ? '#111113' : shiftSurface(bg, 10, -10);
  const accentFg = pickHighContrast(accent);

  const displayFont = hasFonts && kit?.fonts?.[0] ? kit.fonts[0] : 'Space Grotesk';
  const bodyFont = hasFonts && kit?.fonts?.[1] ? kit.fonts[1] : hasFonts && kit?.fonts?.[0] ? kit.fonts[0] : 'Inter';

  return {
    bg,
    bgAlt,
    surface,
    border,
    fg,
    muted,
    accent,
    accentFg,
    displayFont,
    bodyFont,
    monoFont: 'JetBrains Mono',
    brandKitApplied: hasColors || hasFonts || Boolean(lockBrandKit && (kit?.primaryLogo || kit?.logos?.[0])),
  };
}

function makeShape(
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  opts?: Partial<ShapeLayer>
): ShapeLayer {
  return {
    id: `ld_shape_${uuidv4().slice(0, 6)}`,
    type: 'rectangle',
    name: opts?.name || 'Shape',
    x: Math.round(x),
    y: Math.round(y),
    width: Math.max(2, Math.round(width)),
    height: Math.max(2, Math.round(height)),
    rotation: 0,
    opacity: 1,
    color,
    cornerRadius: 0,
    visible: true,
    locked: false,
    ...opts,
  };
}

function makeText(
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
  fontFamily: string,
  color: string,
  opts?: Partial<TextLayer>
): TextLayer {
  return {
    id: `ld_text_${uuidv4().slice(0, 6)}`,
    type: 'text',
    name: opts?.name || 'Text',
    text,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.max(40, Math.round(width)),
    height: Math.max(20, Math.round(height)),
    rotation: 0,
    opacity: 1,
    fontFamily,
    fontSize: Math.max(12, Math.round(fontSize)),
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textTransform: 'none',
    color,
    letterSpacing: 0,
    lineHeight: 1.12,
    textAlign: 'left',
    visible: true,
    locked: false,
    ...opts,
  };
}

function makeImage(
  src: string,
  x: number,
  y: number,
  width: number,
  height: number,
  name: string,
  opts?: Partial<ImageLayer>
): ImageLayer {
  return {
    id: `ld_img_${uuidv4().slice(0, 6)}`,
    type: 'image',
    name,
    src,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.max(24, Math.round(width)),
    height: Math.max(24, Math.round(height)),
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    cornerRadius: 16,
    visible: true,
    locked: false,
    ...opts,
  };
}

function buildFeedPost4x5(
  brief: ParsedLaunchDropBrief,
  palette: LaunchDropPalette,
  heroVisual: string,
  logoSrc: string
): LaunchDropPiece {
  const W = 1080;
  const H = 1350;
  const pad = 80;
  const contentW = W - pad * 2;
  const accentOnBg = getContrastRatio(palette.bg, palette.accent) >= 3.2 ? palette.accent : palette.fg;
  const surfaceFg = pickHighContrast(palette.surface, palette.fg);

  const layers: Layer[] = [
    makeShape(pad, 64, 72, 5, accentOnBg, { name: 'Top Accent Rule', cornerRadius: 99 }),
    makeText(brief.eyebrow, pad, 86, contentW - 180, 30, 17, palette.monoFont, accentOnBg, {
      name: 'Feed Eyebrow',
      letterSpacing: 2.5,
      textTransform: 'uppercase',
    }),
    makeText(brief.tagline, pad, 134, contentW, 210, 64, palette.displayFont, palette.fg, {
      name: 'Feed Headline',
      fontWeight: '800',
      letterSpacing: -2.0,
      lineHeight: 1.04,
    }),
    makeText(brief.subcopy, pad, 356, contentW, 88, 25, palette.bodyFont, palette.muted, {
      name: 'Feed Subcopy',
      fontWeight: '500',
      lineHeight: 1.35,
    }),
    // Showcase frame
    makeShape(pad, 476, contentW, 470, palette.surface, {
      name: 'Visual Showcase Card',
      cornerRadius: 28,
      stroke: { color: palette.border, width: 2 },
    }),
    makeImage(heroVisual, pad + 240, 508, 440, 406, 'Hero Visual', {
      cornerRadius: 20,
    }),
    // Stat pill inside top-left of showcase card
    makeShape(pad + 28, 504, 184, 86, palette.bg, {
      name: 'Metric Badge Frame',
      cornerRadius: 16,
      stroke: { color: palette.border, width: 1.5 },
    }),
    makeText(brief.statValue, pad + 28, 514, 184, 42, 34, palette.displayFont, accentOnBg, {
      name: 'Metric Value',
      textAlign: 'center',
      fontWeight: '900',
    }),
    makeText('LAUNCH SPEC', pad + 28, 558, 184, 22, 11, palette.monoFont, palette.muted, {
      name: 'Metric Label',
      textAlign: 'center',
      letterSpacing: 1.8,
    }),
  ];

  // 3 compact feature strips below showcase
  brief.featurePoints.slice(0, 3).forEach((pt, idx) => {
    const y = 976 + idx * 66;
    layers.push(
      makeShape(pad, y, contentW, 54, palette.surface, {
        name: `Feature Row ${idx + 1}`,
        cornerRadius: 12,
        stroke: { color: palette.border, width: 1 },
      }),
      makeShape(pad + 20, y + 21, 12, 12, accentOnBg, { name: `Dot ${idx + 1}`, cornerRadius: 99 }),
      makeText(pt, pad + 48, y + 14, contentW - 72, 28, 20, palette.bodyFont, surfaceFg, {
        name: `Feature ${idx + 1}`,
        fontWeight: '600',
      })
    );
  });

  // Footer CTA pill + URL
  layers.push(
    makeShape(pad, 1204, 290, 68, palette.accent, { name: 'CTA Button', cornerRadius: 999 }),
    makeText(brief.ctaText, pad, 1224, 290, 30, 20, palette.monoFont, palette.accentFg, {
      name: 'CTA Label',
      textAlign: 'center',
      fontWeight: '800',
      letterSpacing: 1.6,
    }),
    makeText(brief.productUrl, pad + 320, 1226, contentW - 320, 30, 22, palette.monoFont, palette.muted, {
      name: 'Brand URL',
      textAlign: 'right',
      fontWeight: '600',
    })
  );

  if (logoSrc) {
    layers.push(makeImage(logoSrc, W - pad - 76, 56, 76, 76, 'Brand Logo', { cornerRadius: 14 }));
  }

  const artboard: Artboard = {
    id: `ld_feed_${uuidv4().slice(0, 6)}`,
    name: '03 - 4:5 Feed Post',
    x: 0,
    y: 0,
    width: W,
    height: H,
    backgroundColor: palette.bg,
    layers,
  };

  return {
    id: 'ig-feed-4x5',
    title: '4:5 Feed Post',
    channel: 'Instagram & LinkedIn',
    kind: 'static',
    width: W,
    height: H,
    aspectLabel: '4:5',
    artboards: [artboard],
    filenameBase: '03-feed-post-4x5',
    minContrastRatio: Number(
      Math.min(
        getContrastRatio(palette.bg, palette.fg),
        getContrastRatio(palette.surface, surfaceFg),
        getContrastRatio(palette.accent, palette.accentFg)
      ).toFixed(2)
    ),
  };
}

function buildXHeaderBanner(
  brief: ParsedLaunchDropBrief,
  palette: LaunchDropPalette,
  heroVisual: string,
  logoSrc: string
): LaunchDropPiece {
  const W = 1500;
  const H = 500;
  const accentOnBg = getContrastRatio(palette.bg, palette.accent) >= 3.2 ? palette.accent : palette.fg;

  // Keep bottom-left 300x160 clear for X profile avatar overlap
  const leftSafeX = 320;
  const copyW = 720;

  const layers: Layer[] = [
    makeShape(0, 0, W, 6, accentOnBg, { name: 'Top Accent Strip' }),
    makeShape(W - 410, 44, 356, 412, palette.surface, {
      name: 'Right Showcase Card',
      cornerRadius: 24,
      stroke: { color: palette.border, width: 2 },
    }),
    makeImage(heroVisual, W - 386, 68, 308, 364, 'Banner Visual', { cornerRadius: 16 }),
    makeText(brief.eyebrow, leftSafeX, 74, copyW, 28, 16, palette.monoFont, accentOnBg, {
      name: 'Banner Eyebrow',
      letterSpacing: 2.6,
      textTransform: 'uppercase',
    }),
    makeText(brief.tagline, leftSafeX, 114, copyW, 152, 54, palette.displayFont, palette.fg, {
      name: 'Banner Headline',
      fontWeight: '800',
      letterSpacing: -1.8,
      lineHeight: 1.06,
    }),
    makeText(brief.subcopy, leftSafeX, 276, copyW - 20, 68, 21, palette.bodyFont, palette.muted, {
      name: 'Banner Subcopy',
      fontWeight: '500',
      lineHeight: 1.32,
    }),
    makeShape(leftSafeX, 376, 224, 58, palette.accent, { name: 'Banner CTA', cornerRadius: 999 }),
    makeText(brief.ctaText, leftSafeX, 394, 224, 26, 17, palette.monoFont, palette.accentFg, {
      name: 'Banner CTA Label',
      textAlign: 'center',
      fontWeight: '800',
      letterSpacing: 1.5,
    }),
    makeText(brief.productUrl, leftSafeX + 248, 394, 380, 28, 20, palette.monoFont, palette.fg, {
      name: 'Banner Domain',
      fontWeight: '600',
    }),
  ];

  if (logoSrc) {
    layers.push(makeImage(logoSrc, 64, 56, 84, 84, 'Brand Logo', { cornerRadius: 16 }));
  } else {
    layers.push(
      makeShape(64, 56, 190, 52, palette.surface, {
        name: 'Brand Pill',
        cornerRadius: 12,
        stroke: { color: palette.border, width: 1.5 },
      }),
      makeText(brief.brandName.toUpperCase(), 64, 71, 190, 24, 16, palette.monoFont, palette.fg, {
        name: 'Brand Pill Text',
        textAlign: 'center',
        letterSpacing: 2.0,
      })
    );
  }

  const artboard: Artboard = {
    id: `ld_xhdr_${uuidv4().slice(0, 6)}`,
    name: '04 - X Header (1500x500)',
    x: 0,
    y: 0,
    width: W,
    height: H,
    backgroundColor: palette.bg,
    layers,
  };

  return {
    id: 'x-header-1500x500',
    title: 'X / Twitter Header',
    channel: 'Profile Banner (Avatar-Safe)',
    kind: 'static',
    width: W,
    height: H,
    aspectLabel: '3:1',
    artboards: [artboard],
    filenameBase: '04-x-header-1500x500',
    minContrastRatio: Number(
      Math.min(getContrastRatio(palette.bg, palette.fg), getContrastRatio(palette.accent, palette.accentFg)).toFixed(2)
    ),
  };
}

function buildProductHuntCard(
  brief: ParsedLaunchDropBrief,
  palette: LaunchDropPalette,
  heroVisual: string,
  logoSrc: string
): LaunchDropPiece {
  const W = 1270;
  const H = 760;
  const pad = 68;
  const leftW = 630;
  const rightX = pad + leftW + 44;
  const rightW = W - rightX - pad;
  const accentOnBg = getContrastRatio(palette.bg, palette.accent) >= 3.2 ? palette.accent : palette.fg;
  const surfaceFg = pickHighContrast(palette.surface, palette.fg);

  const layers: Layer[] = [
    makeShape(pad, 62, 186, 36, palette.surface, {
      name: 'Launch Pill',
      cornerRadius: 999,
      stroke: { color: palette.border, width: 1.5 },
    }),
    makeText('LAUNCHING TODAY', pad, 72, 186, 20, 12, palette.monoFont, accentOnBg, {
      name: 'Launch Pill Text',
      textAlign: 'center',
      letterSpacing: 1.8,
      fontWeight: '700',
    }),
    makeText(brief.tagline, pad, 124, leftW, 196, 56, palette.displayFont, palette.fg, {
      name: 'PH Headline',
      fontWeight: '800',
      letterSpacing: -1.8,
      lineHeight: 1.05,
    }),
    makeText(brief.subcopy, pad, 332, leftW, 74, 21, palette.bodyFont, palette.muted, {
      name: 'PH Subcopy',
      fontWeight: '500',
      lineHeight: 1.35,
    }),
    // Right visual frame
    makeShape(rightX, 62, rightW, H - 124, palette.surface, {
      name: 'PH Showcase Frame',
      cornerRadius: 28,
      stroke: { color: palette.border, width: 2 },
    }),
    makeImage(heroVisual, rightX + 36, 98, rightW - 72, H - 290, 'PH Hero Visual', { cornerRadius: 20 }),
    makeShape(rightX + 36, H - 172, rightW - 72, 82, palette.bg, {
      name: 'PH Metric Card',
      cornerRadius: 16,
      stroke: { color: palette.border, width: 1.5 },
    }),
    makeText(brief.statValue, rightX + 56, H - 154, 150, 48, 36, palette.displayFont, accentOnBg, {
      name: 'PH Metric Value',
      fontWeight: '900',
    }),
    makeText(brief.statLabel, rightX + 206, H - 144, rightW - 260, 32, 13, palette.monoFont, palette.muted, {
      name: 'PH Metric Label',
      letterSpacing: 1.4,
      fontWeight: '600',
    }),
  ];

  brief.featurePoints.slice(0, 3).forEach((pt, idx) => {
    const y = 430 + idx * 54;
    layers.push(
      makeShape(pad, y + 10, 12, 12, accentOnBg, { name: `PH Dot ${idx + 1}`, cornerRadius: 99 }),
      makeText(pt, pad + 26, y + 2, leftW - 30, 30, 19, palette.bodyFont, palette.fg, {
        name: `PH Feature ${idx + 1}`,
        fontWeight: '600',
      })
    );
  });

  layers.push(
    makeShape(pad, H - 122, 240, 62, palette.accent, { name: 'PH CTA Button', cornerRadius: 999 }),
    makeText(brief.ctaText, pad, H - 103, 240, 26, 18, palette.monoFont, palette.accentFg, {
      name: 'PH CTA Label',
      textAlign: 'center',
      fontWeight: '800',
      letterSpacing: 1.6,
    }),
    makeText(brief.productUrl, pad + 262, H - 102, 360, 28, 20, palette.monoFont, palette.muted, {
      name: 'PH Domain',
      fontWeight: '600',
    })
  );

  if (logoSrc) {
    layers.push(makeImage(logoSrc, pad + 204, 52, 54, 54, 'Brand Logo', { cornerRadius: 12 }));
  }

  const artboard: Artboard = {
    id: `ld_ph_${uuidv4().slice(0, 6)}`,
    name: '05 - Product Hunt Card',
    x: 0,
    y: 0,
    width: W,
    height: H,
    backgroundColor: palette.bg,
    layers,
  };

  return {
    id: 'product-hunt-card',
    title: 'Product Hunt Card',
    channel: 'Gallery & Directory Cover',
    kind: 'static',
    width: W,
    height: H,
    aspectLabel: '1270x760',
    artboards: [artboard],
    filenameBase: '05-product-hunt-1270x760',
    minContrastRatio: Number(
      Math.min(
        getContrastRatio(palette.bg, palette.fg),
        getContrastRatio(palette.surface, surfaceFg),
        getContrastRatio(palette.accent, palette.accentFg)
      ).toFixed(2)
    ),
  };
}

function build450GsmMerchMockup(
  brief: ParsedLaunchDropBrief,
  palette: LaunchDropPalette,
  logoSrc: string,
  blankId: LaunchMockupBlankId,
  washId: LaunchFabricWashId
): LaunchDropPiece {
  const W = 1080;
  const H = 1080;
  const blank = LAUNCH_MOCKUP_BLANKS.find((b) => b.id === blankId) || LAUNCH_MOCKUP_BLANKS[0];
  const wash = LAUNCH_FABRIC_WASHES.find((w) => w.id === washId) || LAUNCH_FABRIC_WASHES[0];
  const accentOnBg = getContrastRatio(palette.bg, palette.accent) >= 3.2 ? palette.accent : palette.fg;

  const chestW = Math.round(W * blank.chestWidthRatio);
  const chestX = Math.round((W - chestW) / 2);
  const chestY = Math.round(H * blank.chestYRatio);

  const layers: Layer[] = [
    // Subtle studio stage card behind the 450GSM garment flat-lay
    makeShape(56, 118, W - 112, H - 252, palette.surface, {
      name: 'Studio Stage Backdrop',
      cornerRadius: 32,
      stroke: { color: palette.border, width: 2 },
    }),
    makeImage(blank.src, 116, 134, W - 232, H - 284, blank.label, {
      cornerRadius: 20,
    }),
    // Fabric wash atmospheric overlay layer (editable opacity)
    makeShape(116, 134, W - 232, H - 284, wash.overlayColor, {
      name: `Fabric Wash (${wash.label})`,
      opacity: wash.overlayOpacity,
      cornerRadius: 20,
    }),
    // Top spec bar
    makeText(brief.brandName.toUpperCase(), 64, 52, 520, 32, 20, palette.monoFont, palette.fg, {
      name: 'Merch Brand Header',
      letterSpacing: 3.0,
      fontWeight: '700',
    }),
    makeShape(W - 304, 44, 240, 42, palette.surface, {
      name: 'Fabric Spec Pill',
      cornerRadius: 999,
      stroke: { color: palette.border, width: 1.5 },
    }),
    makeText(wash.badge, W - 304, 56, 240, 22, 13, palette.monoFont, accentOnBg, {
      name: 'Fabric Wash Badge',
      textAlign: 'center',
      letterSpacing: 2.0,
      fontWeight: '700',
    }),
  ];

  // Chest print zone: Brand Kit logo OR crisp typographic chest emblem
  if (logoSrc) {
    const logoDim = Math.round(chestW * 0.56);
    layers.push(
      makeImage(logoSrc, Math.round((W - logoDim) / 2), chestY - 12, logoDim, logoDim, 'Chest Logo Print', {
        cornerRadius: 16,
        opacity: 0.94,
      }),
      makeText(
        brief.brandName.toUpperCase(),
        chestX,
        chestY + logoDim - 2,
        chestW,
        30,
        17,
        palette.monoFont,
        '#F5F5F2',
        {
          name: 'Chest Wordmark Print',
          textAlign: 'center',
          letterSpacing: 3.2,
          fontWeight: '800',
          opacity: 0.92,
        }
      )
    );
  } else {
    layers.push(
      makeShape(chestX + 24, chestY, chestW - 48, 4, accentOnBg, {
        name: 'Chest Puff-Ink Accent Rule',
        cornerRadius: 99,
        opacity: 0.92,
      }),
      makeText(brief.brandName.toUpperCase(), chestX, chestY + 18, chestW, 44, 30, palette.displayFont, '#F5F5F2', {
        name: 'Chest Puff-Ink Brand Print',
        textAlign: 'center',
        letterSpacing: 2.6,
        fontWeight: '900',
        opacity: 0.94,
      }),
      makeText('LIMITED LAUNCH EDITION', chestX, chestY + 66, chestW, 24, 11, palette.monoFont, '#D4D4D8', {
        name: 'Chest Print Subline',
        textAlign: 'center',
        letterSpacing: 2.4,
        fontWeight: '600',
        opacity: 0.88,
      })
    );
  }

  // Bottom garment spec footer
  layers.push(
    makeText(blank.specLabel, 64, H - 96, 620, 28, 16, palette.monoFont, palette.muted, {
      name: 'Garment Spec Footer',
      letterSpacing: 2.2,
      fontWeight: '600',
    }),
    makeText(brief.productUrl, W - 424, H - 96, 360, 28, 18, palette.monoFont, palette.fg, {
      name: 'Merch Store URL',
      textAlign: 'right',
      fontWeight: '700',
    })
  );

  const artboard: Artboard = {
    id: `ld_merch_${uuidv4().slice(0, 6)}`,
    name: `06 - ${blank.label} Mockup`,
    x: 0,
    y: 0,
    width: W,
    height: H,
    backgroundColor: palette.bg,
    layers,
  };

  return {
    id: 'merch-mockup-450gsm',
    title: `${blank.label} Mockup`,
    channel: `Shopify & Merch (${wash.label})`,
    kind: 'mockup',
    width: W,
    height: H,
    aspectLabel: '1:1',
    artboards: [artboard],
    filenameBase: `06-${blank.id}-mockup-1080x1080`,
    minContrastRatio: Number(getContrastRatio(palette.bg, palette.fg).toFixed(2)),
  };
}

/**
 * Generates a coordinated 6-piece editable Launch Drop Kit locked to the Brand Kit.
 */
export function generateLaunchDropKit(input: LaunchDropInput): GeneratedLaunchDropKit {
  const brief = parseLaunchDropBrief(input);
  const lockKit = input.lockBrandKit !== false;
  const palette = resolveLaunchPalette(input.brandKit, lockKit);
  const logoSrc = lockKit ? input.brandKit?.primaryLogo || input.brandKit?.logos?.[0] || '' : '';
  const heroVisual =
    input.heroImageUrl?.trim() || input.brandKit?.productCutouts?.[0]?.src || LAUNCH_DROP_MASCOT_PRESETS[0].src;

  const brandCtx = {
    brandName: brief.brandName,
    tagline: brief.tagline,
    productUrl: brief.productUrl,
    ctaText: brief.ctaText,
    featurePoints: brief.featurePoints,
    heroImageUrl: heroVisual,
    brandKit: input.brandKit || null,
    useBrandKitColors: lockKit,
    useBrandKitFonts: lockKit,
    includeLogo: lockKit,
  };

  // Piece 1: 16:9 Launch Film (Keynote Product Reveal Motion.md)
  const keynoteBp: MotionBlueprint = {
    ...CURATED_MOTION_BLUEPRINTS[0],
    shots: CURATED_MOTION_BLUEPRINTS[0].shots.map((s, idx) =>
      idx === 2
        ? { ...s, statValue: brief.statValue, headline: brief.statLabel }
        : idx === 3
          ? { ...s, bullets: brief.featurePoints }
          : s
    ),
  };
  const film16x9 = rebuildArtboardsFromMotionBlueprint(keynoteBp, { ...brandCtx, aspectOverride: '16:9' });

  // Piece 2: 9:16 Vertical Reel (High-tempo Launch Reel Motion.md)
  const reelSourceBp =
    CURATED_MOTION_BLUEPRINTS.find((b) => b.id === 'streetwear-450gsm-drop') || CURATED_MOTION_BLUEPRINTS[1];
  const reelBp: MotionBlueprint = {
    ...reelSourceBp,
    name: `${brief.brandName} Vertical Reel`,
    shots: reelSourceBp.shots.map((s, idx) => {
      if (idx === 0) {
        return { ...s, eyebrow: brief.eyebrow, headline: brief.brandName, subcopy: brief.tagline };
      }
      if (idx === 1) {
        return {
          ...s,
          eyebrow: brief.statLabel,
          statValue: brief.statValue,
          headline: brief.tagline,
          subcopy: brief.subcopy,
        };
      }
      if (idx === 2) {
        return { ...s, eyebrow: 'LIVE PREVIEW', headline: 'Built for instant launch speed.', subcopy: brief.subcopy };
      }
      if (idx === 3) {
        return { ...s, eyebrow: 'HIGHLIGHTS', headline: 'Everything in one drop.', bullets: brief.featurePoints };
      }
      return {
        ...s,
        eyebrow: 'AVAILABLE NOW',
        headline: `Explore ${brief.brandName}.`,
        subcopy: brief.productUrl,
        ctaLabel: brief.ctaText,
      };
    }),
  };
  const reel9x16 = rebuildArtboardsFromMotionBlueprint(reelBp, { ...brandCtx, aspectOverride: '9:16' });

  const pieces: LaunchDropPiece[] = [
    {
      id: 'launch-film-16x9',
      title: '16:9 Launch Film',
      channel: 'X Video, YouTube & Website',
      kind: 'video',
      width: 1920,
      height: 1080,
      aspectLabel: '16:9',
      artboards: film16x9.artboards,
      totalDurationSec: film16x9.totalDurationSec,
      motionMd: serializeMotionBlueprintToMd(film16x9.blueprint),
      filenameBase: '01-launch-film-16x9',
      minContrastRatio: film16x9.minContrastRatio,
    },
    {
      id: 'vertical-reel-9x16',
      title: '9:16 Vertical Reel',
      channel: 'TikTok, IG Reels & Shorts',
      kind: 'video',
      width: 1080,
      height: 1920,
      aspectLabel: '9:16',
      artboards: reel9x16.artboards,
      totalDurationSec: reel9x16.totalDurationSec,
      motionMd: serializeMotionBlueprintToMd(reel9x16.blueprint),
      filenameBase: '02-vertical-reel-9x16',
      minContrastRatio: reel9x16.minContrastRatio,
    },
    buildFeedPost4x5(brief, palette, heroVisual, logoSrc),
    buildXHeaderBanner(brief, palette, heroVisual, logoSrc),
    buildProductHuntCard(brief, palette, heroVisual, logoSrc),
    build450GsmMerchMockup(brief, palette, logoSrc, input.mockupBlank || 'hoodie', input.fabricWash || 'acid-wash'),
  ];

  const minContrastRatio = Number(Math.min(...pieces.map((p) => p.minContrastRatio)).toFixed(2));

  return {
    id: `drop_${uuidv4().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    brief,
    palette,
    pieces,
    minContrastRatio,
  };
}

/**
 * Packages all 6 coordinated Launch Drop pieces into a single store/social-ready `.zip`:
 *   - High-res PNGs for all 4 static/mockup pieces + cover frames for both video films
 *   - Portable `Motion.md` shot-by-shot specs for both 16:9 Launch Film and 9:16 Reel
 *   - `launch-manifest.json` summarizing dimensions, brand colors, and copy
 */
export async function exportLaunchDropKitZip(
  kit: GeneratedLaunchDropKit,
  onProgress?: (pct: number, stage: string) => void
): Promise<Blob> {
  const [{ default: JSZip }, { exportDesignToImage }] = await Promise.all([import('jszip'), import('./exportService')]);

  const zip = new JSZip();
  const slug =
    kit.brief.brandName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'kreathief';

  for (let i = 0; i < kit.pieces.length; i++) {
    const piece = kit.pieces[i];
    const pct = Math.round(((i + 0.5) / kit.pieces.length) * 85);
    onProgress?.(pct, `Rendering ${piece.title}...`);

    const coverBoard = piece.artboards[0];
    if (coverBoard) {
      const pngBlob = await exportDesignToImage(
        coverBoard.layers as any,
        {
          format: 'png',
          width: coverBoard.width,
          height: coverBoard.height,
          backgroundColor: coverBoard.backgroundColor || kit.palette.bg,
          scale: 1,
        } as any
      );
      if (piece.kind === 'video') {
        zip.file(`${piece.filenameBase}/${piece.filenameBase}-cover.png`, pngBlob);
        if (piece.motionMd) {
          zip.file(`${piece.filenameBase}/Motion.md`, piece.motionMd);
        }
      } else {
        zip.file(`${piece.filenameBase}.png`, pngBlob);
      }
    }
  }

  onProgress?.(92, 'Packing Launch Drop ZIP & Scheduler CSV...');
  const csvEsc = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const scheduleRows = [
    ['day_offset', 'platform', 'media_file', 'post_copy', 'reply_link', 'hashtags'].join(','),
    [
      'Day 0',
      'X / Twitter',
      '01-launch-film-16x9/01-launch-film-16x9-cover.png',
      `${kit.brief.brandName}: ${kit.brief.tagline} ${kit.brief.subcopy}`,
      `Try ${kit.brief.brandName} -> https://${kit.brief.productUrl}`,
      '#launch #design #ai',
    ]
      .map(csvEsc)
      .join(','),
    [
      'Day 1',
      'Instagram Reels / TikTok',
      '02-vertical-reel-9x16/02-vertical-reel-9x16-cover.png',
      `${kit.brief.tagline} (${kit.brief.statValue} ${kit.brief.statLabel}).`,
      `https://${kit.brief.productUrl}`,
      '#reels #branding #creative',
    ]
      .map(csvEsc)
      .join(','),
    [
      'Day 2',
      'Instagram / LinkedIn Feed',
      '03-ig-feed-4x5.png',
      `${kit.brief.brandName} — ${kit.brief.featurePoints.join(' · ')}`,
      `https://${kit.brief.productUrl}`,
      '#productlaunch #designstudio',
    ]
      .map(csvEsc)
      .join(','),
    [
      'Day 3',
      'Product Hunt',
      '05-product-hunt-card.png',
      `${kit.brief.brandName} is live: ${kit.brief.tagline}`,
      `https://${kit.brief.productUrl}`,
      '#producthunt #saas',
    ]
      .map(csvEsc)
      .join(','),
    [
      'Day 4',
      'Instagram / Shopify Drop',
      '06-merch-mockup-450gsm.png',
      `${kit.brief.brandName} 450GSM Capsule Merch Drop. ${kit.brief.ctaText}.`,
      `https://${kit.brief.productUrl}`,
      '#streetwear #450gsm #merch',
    ]
      .map(csvEsc)
      .join(','),
  ];
  zip.file('social-schedule.csv', scheduleRows.join('\n'));
  zip.file(
    'launch-manifest.json',
    JSON.stringify(
      {
        generator: 'Kreathief 1-Click Launch Drop',
        createdAt: kit.createdAt,
        brand: kit.brief,
        palette: kit.palette,
        pieces: kit.pieces.map((p) => ({
          id: p.id,
          title: p.title,
          channel: p.channel,
          kind: p.kind,
          dimensions: `${p.width}x${p.height}`,
          scenes: p.artboards.length,
          durationSec: p.totalDurationSec ?? null,
          minContrastRatio: p.minContrastRatio,
        })),
      },
      null,
      2
    )
  );

  const outBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  onProgress?.(100, `Packed ${slug}-launch-drop.zip`);
  return outBlob;
}
