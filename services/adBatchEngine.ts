import { v4 as uuidv4 } from '../utils/uuid';
import type { Artboard, BrandKit, ImageLayer, Layer, ShapeLayer, TextLayer } from '../types';
import { getContrastRatio } from '../utils/colorUtils';

/**
 * Static Ad Batch Studio Engine
 *
 * Turns ONE product image + brand name + headline + offer/price into 12 proven,
 * fully editable high-ROAS Meta/Instagram/TikTok static ad frameworks across
 * 4:5 (Feed), 1:1 (Square), and 9:16 (Stories/Reels) placements with a 1-click
 * multi-style switcher, WCAG contrast verification, Meta Ad Copy CSV, and ZIP export.
 */

export type AdBatchStyleId = 'obsidian-dtc' | 'swiss-chalk' | 'streetwear-drop' | 'luxury-sand' | 'cobalt-saas';

export type AdPlacementFilter = 'all' | '4:5' | '1:1' | '9:16';

export type StaticAdAngleId =
  | '01-hero-offer'
  | '02-us-vs-them'
  | '03-three-benefits'
  | '04-social-proof'
  | '05-bold-stat'
  | '06-founder-note'
  | '07-problem-solution'
  | '08-urgency-drop'
  | '09-spec-grid'
  | '10-price-anchor'
  | '11-story-spotlight'
  | '12-minimal-editorial';

export interface AdBatchStylePreset {
  id: AdBatchStyleId;
  label: string;
  tagline: string;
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
}

export const AD_BATCH_STYLES: ReadonlyArray<AdBatchStylePreset> = [
  {
    id: 'obsidian-dtc',
    label: 'Obsidian DTC',
    tagline: 'Dark editorial contrast + emerald conversion accent',
    bg: '#09090B',
    bgAlt: '#111115',
    surface: '#16161C',
    border: '#2B2B33',
    fg: '#FAFAFA',
    muted: '#A1A1AA',
    accent: '#22C55E',
    accentFg: '#052E16',
    displayFont: 'Outfit',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
  },
  {
    id: 'swiss-chalk',
    label: 'Swiss Chalk',
    tagline: 'Bright museum grid + Swiss crimson hook',
    bg: '#F6F5F1',
    bgAlt: '#ECEAE3',
    surface: '#FFFFFF',
    border: '#D4D1C7',
    fg: '#0B0B0E',
    muted: '#52525B',
    accent: '#E11D48',
    accentFg: '#FFFFFF',
    displayFont: 'Outfit',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
  },
  {
    id: 'streetwear-drop',
    label: 'Streetwear Drop',
    tagline: 'Brutalist pitch black + high-vis caution yellow',
    bg: '#0A0A0A',
    bgAlt: '#141414',
    surface: '#19191D',
    border: '#303036',
    fg: '#FFFFFF',
    muted: '#A1A1AA',
    accent: '#FACC15',
    accentFg: '#09090B',
    displayFont: 'Syne',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
  },
  {
    id: 'luxury-sand',
    label: 'Editorial Sand',
    tagline: 'Warm linen paper + espresso serif craft',
    bg: '#ECE6DC',
    bgAlt: '#E2D9CB',
    surface: '#F8F5EF',
    border: '#CFC4B4',
    fg: '#1A1511',
    muted: '#5C5044',
    accent: '#B45309',
    accentFg: '#FFFFFF',
    displayFont: 'Playfair Display',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
  },
  {
    id: 'cobalt-saas',
    label: 'Cobalt Performance',
    tagline: 'Deep midnight slate + electric sky CTA',
    bg: '#070B18',
    bgAlt: '#0D1429',
    surface: '#121B36',
    border: '#25335C',
    fg: '#F8FAFC',
    muted: '#94A3B8',
    accent: '#38BDF8',
    accentFg: '#082F49',
    displayFont: 'Space Grotesk',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
  },
];

export const AD_BATCH_PRODUCT_PRESETS: ReadonlyArray<{ id: string; label: string; src: string }> = [
  { id: 'hoodie-450gsm', label: '450GSM Hoodie', src: '/mockups/streetwear-hoodie-flatlay-cutout.webp' },
  { id: 'crewneck-420gsm', label: 'Boxy Crewneck', src: '/mockups/streetwear-crewneck-flatlay-cutout.webp' },
  { id: 'agbada-lion', label: 'Agbada Lion 3D', src: '/images/studio-2026/nb3-msc2-agbada-lion.webp' },
  { id: 'afrobeats-lion', label: 'Afrobeats Lion 3D', src: '/images/studio-2026/nb3-msc3-afrobeats-lion.webp' },
  { id: 'rocket-buddy', label: 'Rocket Mascot', src: '/images/studio-2026/nb3-msc2-rocket-buddy.webp' },
  { id: 'iced-coffee', label: 'Iced Coffee Buddy', src: '/images/studio-2026/nb3-msc3-coffee-cup-buddy.webp' },
  { id: 'serum-bunny', label: 'Skincare Bunny', src: '/images/studio-2026/nb3-msc2-serum-bunny.webp' },
  { id: 'astronaut-corgi', label: 'Astronaut Corgi', src: '/images/studio-2026/nb3-msc3-astronaut-corgi.webp' },
];

export interface AdBatchInput {
  brandName: string;
  productName: string;
  headline: string;
  offerPrice: string;
  compareAtPrice?: string;
  ctaText?: string;
  productUrl?: string;
  productImageUrl?: string;
  benefits?: string[];
  competitorLabel?: string;
  customerQuote?: string;
  customerName?: string;
  proofStat?: string;
  proofStatLabel?: string;
  guaranteeText?: string;
  styleId?: AdBatchStyleId;
  brandKit?: BrandKit | null;
  lockBrandKit?: boolean;
}

export interface NormalizedAdBrief {
  brandName: string;
  productName: string;
  headline: string;
  offerPrice: string;
  compareAtPrice: string;
  ctaText: string;
  productUrl: string;
  productImageUrl: string;
  benefits: [string, string, string];
  competitorLabel: string;
  customerQuote: string;
  customerName: string;
  proofStat: string;
  proofStatLabel: string;
  guaranteeText: string;
}

export interface StaticAdVariant {
  id: StaticAdAngleId;
  index: number;
  title: string;
  framework: string;
  hookCategory: 'Offer' | 'Comparison' | 'Proof' | 'Story' | 'Editorial';
  placement: string;
  aspectLabel: '4:5' | '1:1' | '9:16';
  width: number;
  height: number;
  artboard: Artboard;
  primaryText: string;
  adHeadline: string;
  ctaLabel: string;
  filenameBase: string;
  minContrastRatio: number;
}

export interface GeneratedAdBatch {
  id: string;
  createdAt: string;
  styleId: AdBatchStyleId;
  brief: NormalizedAdBrief;
  palette: AdBatchStylePreset;
  ads: StaticAdVariant[];
  minContrastRatio: number;
  csvContent: string;
}

function clampText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) {
    return clean;
  }
  return `${clean.slice(0, Math.max(8, maxLen - 1)).trim()}...`;
}

function normalizeUrl(raw?: string): string {
  const clean = (raw || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  return clean || 'kreathief.com';
}

export function normalizeAdBatchInput(input: AdBatchInput): NormalizedAdBrief {
  const brandName = clampText(input.brandName || 'Street Heart', 32);
  const productName = clampText(input.productName || '450GSM Heavyweight Boxy Hoodie', 64);
  const headline = clampText(input.headline || 'Heavyweight 450GSM cotton engineered to hold its boxy silhouette.', 84);
  const rawOfferPrice = (input.offerPrice || '$78').trim();
  const inlineWasMatch = rawOfferPrice.match(/\(\s*was\s+([^)]+)\)/i);
  const offerPrice = clampText(rawOfferPrice, 32);
  let resolvedCompare = (input.compareAtPrice || '').trim();
  if (!resolvedCompare && inlineWasMatch?.[1]) {
    resolvedCompare = inlineWasMatch[1].trim();
  }
  if (!resolvedCompare) {
    // Derive a same-currency anchor instead of leaking hardcoded USD '$118' onto Naira/GBP/EUR products
    const currencyMatch = rawOfferPrice.match(/^(₦|NGN|£|GBP|€|EUR|\$|USD)\s*([\d,]+(?:\.\d+)?)/i);
    if (currencyMatch) {
      const sym = currencyMatch[1];
      const num = parseFloat(currencyMatch[2].replace(/,/g, ''));
      if (Number.isFinite(num) && num > 0) {
        const anchor = Math.round(num * 1.25);
        resolvedCompare = `${sym}${anchor.toLocaleString('en-US')}`;
      }
    }
  }
  const compareAtPrice = clampText(resolvedCompare || '$118', 24);
  const isApparelProduct =
    /\b(hoodie|tee|t-shirt|shirt|garment|streetwear|cotton|fleece|450gsm|denim|jacket|apparel|blank|clothing)\b/i.test(
      `${input.brandName || ''} ${input.productName || ''} ${input.headline || ''}`
    );
  const ctaText = clampText(input.ctaText || (isApparelProduct ? 'Shop the Drop' : `Shop ${brandName}`), 28);
  const productUrl = normalizeUrl(input.productUrl);
  const productImageUrl = (input.productImageUrl || '').trim() || AD_BATCH_PRODUCT_PRESETS[0].src;

  const rawBenefits = (input.benefits || []).map((b) => clampText(b, 64)).filter(Boolean);
  const benefits: [string, string, string] = isApparelProduct
    ? [
        rawBenefits[0] || '450GSM combed French terry that never loses structure',
        rawBenefits[1] || 'Pre-shrunk enzyme wash with double-lined boxy hood',
        rawBenefits[2] || 'Ships worldwide in 48 hours with 30-day fit guarantee',
      ]
    : [
        rawBenefits[0] || `Engineered precision built specifically for ${brandName}`,
        rawBenefits[1] || 'Verified studio-grade durability and all-day performance',
        rawBenefits[2] || 'Fast worldwide shipping with 30-day risk-free guarantee',
      ];

  const competitorLabel = clampText(
    input.competitorLabel || (isApparelProduct ? 'Thin Fast-Fashion Blanks' : 'Overpriced Legacy Brands'),
    32
  );
  const customerQuote = clampText(
    input.customerQuote ||
      (isApparelProduct
        ? 'Worn it 30+ times and the collar still sits like day one. Easily the best heavyweight blank in my closet.'
        : `Switched to ${brandName} ${productName} last month and the quality difference is unmistakable from day one.`),
    130
  );
  const customerName = clampText(input.customerName || 'Tunde O. · Verified Buyer', 36);
  const proofStat = clampText(input.proofStat || '4.9/5', 14);
  const proofStatLabel = clampText(
    input.proofStatLabel ||
      (isApparelProduct ? 'Rated across 1,400+ verified customer drops' : `Rated across verified ${brandName} buyers`),
    56
  );
  const guaranteeText = clampText(
    input.guaranteeText ||
      (isApparelProduct ? '30-Day Fit Guarantee · Free Exchanges' : '30-Day Money-Back Guarantee · Fast Support'),
    48
  );

  return {
    brandName,
    productName,
    headline,
    offerPrice,
    compareAtPrice,
    ctaText,
    productUrl,
    productImageUrl,
    benefits,
    competitorLabel,
    customerQuote,
    customerName,
    proofStat,
    proofStatLabel,
    guaranteeText,
  };
}

export function resolveAdBatchPalette(
  styleId: AdBatchStyleId = 'obsidian-dtc',
  brandKit?: BrandKit | null,
  lockBrandKit = false
): AdBatchStylePreset {
  const base = AD_BATCH_STYLES.find((s) => s.id === styleId) || AD_BATCH_STYLES[0];
  if (!lockBrandKit || !brandKit) {
    return base;
  }

  const colors = (brandKit.colors || []).filter((c) => /^#[0-9a-fA-F]{6}$/.test(c));
  const accent = colors[0] || base.accent;
  const darkContrast = getContrastRatio(accent, '#09090B');
  const lightContrast = getContrastRatio(accent, '#FFFFFF');
  const accentFg = darkContrast >= lightContrast ? '#09090B' : '#FFFFFF';
  const fontsVal = brandKit.fonts as unknown;
  const displayFont = Array.isArray(fontsVal)
    ? String(fontsVal[0] || base.displayFont)
    : String((fontsVal as { heading?: string } | undefined)?.heading || base.displayFont);
  const bodyFont = Array.isArray(fontsVal)
    ? String(fontsVal[1] || fontsVal[0] || base.bodyFont)
    : String((fontsVal as { body?: string } | undefined)?.body || base.bodyFont);

  return {
    ...base,
    accent,
    accentFg,
    displayFont,
    bodyFont,
  };
}

function makeRect(
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  opts: Partial<ShapeLayer> = {}
): ShapeLayer {
  return {
    id: `ad_s_${uuidv4().slice(0, 8)}`,
    type: 'rectangle',
    name,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    rotation: 0,
    opacity: opts.opacity ?? 1,
    locked: false,
    visible: true,
    color,
    cornerRadius: opts.cornerRadius ?? 0,
    stroke: opts.stroke,
  };
}

function makeText(
  name: string,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fontSize: number,
  color: string,
  fontFamily: string,
  opts: Partial<TextLayer> = {}
): TextLayer {
  return {
    id: `ad_t_${uuidv4().slice(0, 8)}`,
    type: 'text',
    name,
    text,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    rotation: 0,
    opacity: opts.opacity ?? 1,
    locked: false,
    visible: true,
    fontSize: Math.round(fontSize),
    fontFamily,
    fontWeight: opts.fontWeight ?? '700',
    fontStyle: opts.fontStyle ?? 'normal',
    textDecoration: opts.textDecoration ?? 'none',
    textAlign: opts.textAlign ?? 'left',
    color,
    lineHeight: opts.lineHeight ?? 1.12,
    letterSpacing: opts.letterSpacing ?? 0,
    textTransform: opts.textTransform ?? 'none',
  };
}

function makeImage(
  name: string,
  src: string,
  x: number,
  y: number,
  width: number,
  height: number,
  cornerRadius = 24
): ImageLayer {
  return {
    id: `ad_i_${uuidv4().slice(0, 8)}`,
    type: 'image',
    name,
    src,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    cornerRadius,
    flipX: false,
    flipY: false,
  };
}

function makeArtboard(name: string, width: number, height: number, bg: string, layers: Layer[]): Artboard {
  return {
    id: `ab_ad_${uuidv4().slice(0, 8)}`,
    name,
    x: 0,
    y: 0,
    width,
    height,
    backgroundColor: bg,
    layers,
  };
}

function computeContrastFloor(palette: AdBatchStylePreset): number {
  const c1 = getContrastRatio(palette.bg, palette.fg);
  const c2 = getContrastRatio(palette.surface, palette.fg);
  const c3 = getContrastRatio(palette.accent, palette.accentFg);
  return Number(Math.min(c1, c2, c3).toFixed(2));
}

function resolveProductStageFill(productUrl: string, palette: AdBatchStylePreset, fallback: string): string {
  const isDarkTheme = palette.id === 'obsidian-dtc' || palette.id === 'streetwear-drop' || palette.id === 'cobalt-saas';
  const isDarkGarment = /(hoodie|sweatpants|onyx|black-tee|dark-garment)/i.test(productUrl);
  if (isDarkTheme && isDarkGarment) {
    return '#EAE8E2';
  }
  return fallback;
}

function build01HeroOffer(b: NormalizedAdBrief, p: AdBatchStylePreset, logoSrc: string): StaticAdVariant {
  const w = 1080;
  const h = 1350;
  const layers: Layer[] = [
    makeRect('Backdrop Frame', 48, 48, w - 96, h - 96, p.surface, {
      cornerRadius: 36,
      stroke: { color: p.border, width: 2 },
    }),
    makeRect('Offer Pill', 88, 88, 300, 48, p.accent, { cornerRadius: 999 }),
    makeText(
      'Offer Pill Text',
      `${b.brandName.toUpperCase()} · ${b.offerPrice}`,
      88,
      100,
      300,
      30,
      18,
      p.accentFg,
      p.monoFont,
      {
        textAlign: 'center',
        fontWeight: '700',
        letterSpacing: 1.2,
      }
    ),
    makeText('Brand URL', b.productUrl.toUpperCase(), w - 390, 100, 300, 28, 18, p.muted, p.monoFont, {
      textAlign: 'right',
      fontWeight: '600',
      letterSpacing: 1,
    }),
    makeText('Hero Headline', b.headline, 88, 168, w - 176, 220, 62, p.fg, p.displayFont, {
      fontWeight: '800',
      lineHeight: 1.06,
      letterSpacing: -1.2,
    }),
    makeRect('Product Stage', 110, 420, w - 220, 640, resolveProductStageFill(b.productImageUrl, p, p.bgAlt), {
      cornerRadius: 28,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Hero Product', b.productImageUrl, 230, 456, 620, 568, 20),
    makeRect('Price Badge', w - 310, 444, 180, 96, p.accent, { cornerRadius: 20 }),
    makeText('Price Value', b.offerPrice, w - 310, 458, 180, 46, 38, p.accentFg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
    }),
    makeText('Compare Price', `WAS ${b.compareAtPrice}`, w - 310, 506, 180, 24, 16, p.accentFg, p.monoFont, {
      textAlign: 'center',
      fontWeight: '600',
      opacity: 0.85,
    }),
    makeRect('CTA Button', 88, 1110, w - 176, 94, p.accent, { cornerRadius: 20 }),
    makeText('CTA Text', `${b.ctaText.toUpperCase()}  ->`, 88, 1138, w - 176, 44, 30, p.accentFg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
      letterSpacing: 0.8,
    }),
    makeText('Guarantee Footer', b.guaranteeText, 88, 1226, w - 176, 32, 20, p.muted, p.bodyFont, {
      textAlign: 'center',
      fontWeight: '500',
    }),
  ];
  if (logoSrc) {
    layers.push(makeImage('Brand Logo', logoSrc, w - 168, 84, 56, 56, 12));
  }
  return {
    id: '01-hero-offer',
    index: 1,
    title: 'Hero Offer Drop',
    framework: 'Direct Offer + Price Anchor',
    hookCategory: 'Offer',
    placement: 'Meta & IG Feed',
    aspectLabel: '4:5',
    width: w,
    height: h,
    artboard: makeArtboard('01 Hero Offer (4:5)', w, h, p.bg, layers),
    primaryText: `${b.headline} Get ${b.productName} today for ${b.offerPrice} (regularly ${b.compareAtPrice}). ${b.guaranteeText}.`,
    adHeadline: `${b.productName} — Now ${b.offerPrice}`,
    ctaLabel: b.ctaText,
    filenameBase: '01-hero-offer-4x5',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build02UsVsThem(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1350;
  const colW = 468;
  const layers: Layer[] = [
    makeText('Eyebrow', 'SIDE-BY-SIDE COMPARISON', 64, 72, 600, 30, 20, p.accent, p.monoFont, {
      fontWeight: '700',
      letterSpacing: 2,
    }),
    makeText('Title', `Why buyers switch to ${b.brandName}.`, 64, 116, 680, 150, 56, p.fg, p.displayFont, {
      fontWeight: '800',
      lineHeight: 1.06,
      letterSpacing: -1,
    }),
    makeRect('Mini Product Frame', w - 260, 72, 196, 196, resolveProductStageFill(b.productImageUrl, p, p.surface), {
      cornerRadius: 24,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Product Cutout', b.productImageUrl, w - 246, 86, 168, 168, 16),

    // Left Card: US
    makeRect('Us Card', 64, 310, colW, 810, p.surface, {
      cornerRadius: 28,
      stroke: { color: p.accent, width: 3 },
    }),
    makeRect('Us Header Pill', 96, 344, colW - 64, 58, p.accent, { cornerRadius: 14 }),
    makeText('Us Header', b.brandName.toUpperCase(), 96, 360, colW - 64, 32, 24, p.accentFg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
    }),
    ...b.benefits.flatMap((benefit, idx) => {
      const rowY = 442 + idx * 195;
      return [
        makeRect(`Us Row ${idx + 1}`, 96, rowY, colW - 64, 165, p.bgAlt, { cornerRadius: 18 }),
        makeText(`Us Check ${idx + 1}`, `[+]  ${benefit}`, 118, rowY + 32, colW - 108, 110, 24, p.fg, p.bodyFont, {
          fontWeight: '600',
          lineHeight: 1.28,
        }),
      ];
    }),
    makeText('Us Price', `Only ${b.offerPrice}`, 96, 1044, colW - 64, 42, 30, p.accent, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
    }),

    // Right Card: THEM
    makeRect('Them Card', w - 64 - colW, 310, colW, 810, p.bgAlt, {
      cornerRadius: 28,
      stroke: { color: p.border, width: 2 },
    }),
    makeRect('Them Header Pill', w - 64 - colW + 32, 344, colW - 64, 58, p.surface, {
      cornerRadius: 14,
      stroke: { color: p.border, width: 1.5 },
    }),
    makeText(
      'Them Header',
      b.competitorLabel.toUpperCase(),
      w - 64 - colW + 32,
      362,
      colW - 64,
      30,
      18,
      p.muted,
      p.monoFont,
      {
        textAlign: 'center',
        fontWeight: '700',
      }
    ),
    ...[
      'Generic thin materials that warp after 3 washes',
      'Inconsistent sizing and slow overseas fulfillment',
      'Marked up retail pricing with zero fit guarantee',
    ].flatMap((con, idx) => {
      const rowY = 442 + idx * 195;
      return [
        makeRect(`Them Row ${idx + 1}`, w - 64 - colW + 32, rowY, colW - 64, 165, p.surface, {
          cornerRadius: 18,
          opacity: 0.72,
        }),
        makeText(
          `Them X ${idx + 1}`,
          `[-]  ${con}`,
          w - 64 - colW + 54,
          rowY + 32,
          colW - 108,
          110,
          23,
          p.muted,
          p.bodyFont,
          {
            fontWeight: '500',
            lineHeight: 1.28,
          }
        ),
      ];
    }),
    makeText(
      'Them Price',
      `Costs ${b.compareAtPrice}+`,
      w - 64 - colW + 32,
      1044,
      colW - 64,
      42,
      26,
      p.muted,
      p.bodyFont,
      {
        textAlign: 'center',
        fontWeight: '600',
      }
    ),

    // Bottom CTA
    makeRect('CTA Bar', 64, 1166, w - 128, 104, p.accent, { cornerRadius: 22 }),
    makeText(
      'CTA Label',
      `${b.ctaText.toUpperCase()} · ${b.productUrl.toUpperCase()}`,
      64,
      1202,
      w - 128,
      38,
      26,
      p.accentFg,
      p.displayFont,
      {
        textAlign: 'center',
        fontWeight: '800',
      }
    ),
  ];
  return {
    id: '02-us-vs-them',
    index: 2,
    title: 'Us vs. Old Way',
    framework: 'Comparison Table Matrix',
    hookCategory: 'Comparison',
    placement: 'Meta & IG Feed',
    aspectLabel: '4:5',
    width: w,
    height: h,
    artboard: makeArtboard('02 Us vs Them (4:5)', w, h, p.bg, layers),
    primaryText: `Still paying ${b.compareAtPrice}+ for ${b.competitorLabel.toLowerCase()}? Compare side by side why customers switch to ${b.brandName} ${b.productName}.`,
    adHeadline: `${b.brandName} vs. ${b.competitorLabel}`,
    ctaLabel: b.ctaText,
    filenameBase: '02-us-vs-them-4x5',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build03ThreeBenefits(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1350;
  const layers: Layer[] = [
    makeText('Eyebrow', `3 REASONS TO UPGRADE`, 72, 68, w - 144, 30, 20, p.accent, p.monoFont, {
      fontWeight: '700',
      letterSpacing: 2,
    }),
    makeText('Headline', b.productName, 72, 108, w - 144, 110, 54, p.fg, p.displayFont, {
      fontWeight: '800',
      lineHeight: 1.06,
      letterSpacing: -1,
    }),
    makeRect('Product Banner', 72, 240, w - 144, 420, p.surface, {
      cornerRadius: 28,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Product Visual', b.productImageUrl, 340, 260, 400, 380, 18),
    ...b.benefits.flatMap((benefit, idx) => {
      const y = 696 + idx * 162;
      return [
        makeRect(`Benefit Card ${idx + 1}`, 72, y, w - 144, 140, p.surface, {
          cornerRadius: 22,
          stroke: { color: p.border, width: 2 },
        }),
        makeRect(`Benefit Num Box ${idx + 1}`, 100, y + 32, 76, 76, p.accent, { cornerRadius: 16 }),
        makeText(`Benefit Num ${idx + 1}`, `0${idx + 1}`, 100, y + 50, 76, 40, 30, p.accentFg, p.monoFont, {
          textAlign: 'center',
          fontWeight: '800',
        }),
        makeText(`Benefit Copy ${idx + 1}`, benefit, 204, y + 38, w - 310, 74, 28, p.fg, p.bodyFont, {
          fontWeight: '600',
          lineHeight: 1.24,
        }),
      ];
    }),
    makeRect('Footer CTA', 72, 1200, w - 144, 88, p.accent, { cornerRadius: 18 }),
    makeText(
      'Footer CTA Text',
      `${b.ctaText.toUpperCase()} — ${b.offerPrice}`,
      72,
      1228,
      w - 144,
      38,
      28,
      p.accentFg,
      p.displayFont,
      {
        textAlign: 'center',
        fontWeight: '800',
      }
    ),
  ];
  return {
    id: '03-three-benefits',
    index: 3,
    title: '3-Feature Callout Stack',
    framework: 'Numbered Feature Stack',
    hookCategory: 'Offer',
    placement: 'Meta & IG Feed',
    aspectLabel: '4:5',
    width: w,
    height: h,
    artboard: makeArtboard('03 3-Benefits (4:5)', w, h, p.bg, layers),
    primaryText: `3 reasons ${b.productName} sells out every drop: 1) ${b.benefits[0]}. 2) ${b.benefits[1]}. 3) ${b.benefits[2]}.`,
    adHeadline: `3 Reasons Customers Love ${b.brandName}`,
    ctaLabel: b.ctaText,
    filenameBase: '03-three-benefits-4x5',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build04SocialProof(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1080;
  const layers: Layer[] = [
    makeRect('Card Frame', 56, 56, w - 112, h - 112, p.surface, {
      cornerRadius: 34,
      stroke: { color: p.border, width: 2 },
    }),
    makeRect('Star Pill', 100, 102, 290, 48, p.accent, { cornerRadius: 999 }),
    makeText('Stars Text', '★★★★★  VERIFIED REVIEW', 100, 114, 290, 26, 17, p.accentFg, p.monoFont, {
      textAlign: 'center',
      fontWeight: '800',
    }),
    makeText('Quote Body', `"${b.customerQuote}"`, 100, 190, 560, 440, 42, p.fg, p.displayFont, {
      fontWeight: '700',
      lineHeight: 1.2,
      letterSpacing: -0.6,
    }),
    makeText('Reviewer Name', b.customerName, 100, 668, 540, 36, 24, p.accent, p.bodyFont, {
      fontWeight: '700',
    }),
    makeText('Product Caption', `${b.brandName} · ${b.productName}`, 100, 712, 540, 32, 20, p.muted, p.bodyFont, {
      fontWeight: '500',
    }),
    makeRect('Right Product Frame', 690, 170, 300, 570, resolveProductStageFill(b.productImageUrl, p, p.bgAlt), {
      cornerRadius: 24,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Product Cutout', b.productImageUrl, 706, 250, 268, 410, 16),
    makeRect('Bottom CTA', 100, 824, w - 200, 108, p.accent, { cornerRadius: 20 }),
    makeText(
      'CTA Text',
      `${b.ctaText.toUpperCase()} · ${b.offerPrice}`,
      100,
      860,
      w - 200,
      40,
      28,
      p.accentFg,
      p.displayFont,
      {
        textAlign: 'center',
        fontWeight: '800',
      }
    ),
  ];
  return {
    id: '04-social-proof',
    index: 4,
    title: '5-Star Social Proof',
    framework: 'Customer Voice Testimonial',
    hookCategory: 'Proof',
    placement: 'Meta Square & Carousel',
    aspectLabel: '1:1',
    width: w,
    height: h,
    artboard: makeArtboard('04 Social Proof (1:1)', w, h, p.bg, layers),
    primaryText: `"${b.customerQuote}" — ${b.customerName}. Try ${b.productName} today for ${b.offerPrice}.`,
    adHeadline: `${b.proofStat} Rated · ${b.productName}`,
    ctaLabel: b.ctaText,
    filenameBase: '04-social-proof-1x1',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build05BoldStat(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1080;
  const layers: Layer[] = [
    makeText('Brand Kicker', b.brandName.toUpperCase(), 72, 72, 460, 32, 22, p.muted, p.monoFont, {
      fontWeight: '700',
      letterSpacing: 2.2,
    }),
    makeRect('Offer Tag', w - 290, 64, 218, 48, p.surface, {
      cornerRadius: 999,
      stroke: { color: p.border, width: 2 },
    }),
    makeText('Offer Tag Text', `NOW ${b.offerPrice}`, w - 290, 76, 218, 28, 20, p.accent, p.monoFont, {
      textAlign: 'center',
      fontWeight: '800',
    }),
    makeText('Giant Stat', b.proofStat, 72, 150, 560, 210, 156, p.accent, p.displayFont, {
      fontWeight: '800',
      lineHeight: 0.96,
      letterSpacing: -4,
    }),
    makeText('Stat Label', b.proofStatLabel, 72, 376, 520, 120, 34, p.fg, p.displayFont, {
      fontWeight: '700',
      lineHeight: 1.18,
    }),
    makeText('Subcopy', b.benefits[0], 72, 520, 500, 110, 26, p.muted, p.bodyFont, {
      fontWeight: '500',
      lineHeight: 1.32,
    }),
    makeRect('Product Frame', 606, 154, 402, 660, resolveProductStageFill(b.productImageUrl, p, p.surface), {
      cornerRadius: 28,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Hero Product', b.productImageUrl, 626, 214, 362, 540, 18),
    makeRect('CTA Pill', 72, 710, 480, 96, p.accent, { cornerRadius: 20 }),
    makeText('CTA Text', `${b.ctaText.toUpperCase()}  ->`, 72, 742, 480, 38, 28, p.accentFg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
    }),
    makeText('Bottom URL', `${b.guaranteeText} · ${b.productUrl}`, 72, 956, w - 144, 34, 20, p.muted, p.monoFont, {
      textAlign: 'center',
      fontWeight: '600',
    }),
  ];
  return {
    id: '05-bold-stat',
    index: 5,
    title: 'Bold Proof Metric',
    framework: 'Data-Led Authority Hook',
    hookCategory: 'Proof',
    placement: 'Meta Square & LinkedIn',
    aspectLabel: '1:1',
    width: w,
    height: h,
    artboard: makeArtboard('05 Bold Stat (1:1)', w, h, p.bg, layers),
    primaryText: `${b.proofStat} — ${b.proofStatLabel}. Experience ${b.productName} starting at ${b.offerPrice}.`,
    adHeadline: `${b.proofStat} · ${b.brandName}`,
    ctaLabel: b.ctaText,
    filenameBase: '05-bold-stat-1x1',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build06FounderNote(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1350;
  const layers: Layer[] = [
    makeRect('Letter Card', 64, 64, w - 128, h - 128, p.surface, {
      cornerRadius: 34,
      stroke: { color: p.border, width: 2 },
    }),
    makeText(
      'Note Eyebrow',
      `FOUNDER NOTE · ${b.brandName.toUpperCase()}`,
      112,
      114,
      w - 224,
      32,
      20,
      p.accent,
      p.monoFont,
      {
        fontWeight: '700',
        letterSpacing: 2,
      }
    ),
    makeText('Note Title', `Why we built ${b.productName}.`, 112, 166, w - 224, 150, 56, p.fg, p.displayFont, {
      fontWeight: '800',
      lineHeight: 1.08,
      letterSpacing: -1,
    }),
    makeRect('Divider', 112, 338, 160, 4, p.accent, { cornerRadius: 2 }),
    makeText(
      'Founder Paragraph',
      `We got tired of paying ${b.compareAtPrice}+ for ${b.competitorLabel.toLowerCase()} that looked great online and fell apart in real life.\n\nSo we engineered ${b.productName} from the ground up: ${b.benefits[0].toLowerCase()}, ${b.benefits[1].toLowerCase()}.`,
      112,
      374,
      w - 224,
      340,
      30,
      p.fg,
      p.bodyFont,
      {
        fontWeight: '500',
        lineHeight: 1.38,
      }
    ),
    makeRect('Spotlight Strip', 112, 742, w - 224, 320, p.bgAlt, {
      cornerRadius: 24,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Product Cutout', b.productImageUrl, 144, 766, 272, 272, 16),
    makeText('Strip Heading', b.productName, 452, 796, 480, 96, 34, p.fg, p.displayFont, {
      fontWeight: '800',
      lineHeight: 1.15,
    }),
    makeText('Strip Price', `${b.offerPrice}  (Was ${b.compareAtPrice})`, 452, 912, 480, 44, 28, p.accent, p.monoFont, {
      fontWeight: '800',
    }),
    makeText('Strip Guarantee', b.guaranteeText, 452, 972, 480, 40, 21, p.muted, p.bodyFont, {
      fontWeight: '500',
    }),
    makeRect('CTA Button', 112, 1110, w - 224, 96, p.accent, { cornerRadius: 20 }),
    makeText('CTA Text', `${b.ctaText.toUpperCase()}  ->`, 112, 1142, w - 224, 40, 28, p.accentFg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
    }),
  ];
  return {
    id: '06-founder-note',
    index: 6,
    title: 'Founder Story Note',
    framework: 'Editorial Origin Story',
    hookCategory: 'Story',
    placement: 'Meta & IG Feed',
    aspectLabel: '4:5',
    width: w,
    height: h,
    artboard: makeArtboard('06 Founder Note (4:5)', w, h, p.bg, layers),
    primaryText: `Why we built ${b.productName}: we got tired of ${b.competitorLabel.toLowerCase()} charging ${b.compareAtPrice}+ for average quality. Try ${b.brandName} for ${b.offerPrice}.`,
    adHeadline: `Why We Built ${b.brandName}`,
    ctaLabel: b.ctaText,
    filenameBase: '06-founder-note-4x5',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build07ProblemSolution(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1350;
  const layers: Layer[] = [
    // Top Half: Problem
    makeRect('Problem Zone', 56, 56, w - 112, 400, p.bgAlt, {
      cornerRadius: 30,
      stroke: { color: p.border, width: 2 },
    }),
    makeRect('Problem Badge', 96, 94, 250, 44, p.surface, {
      cornerRadius: 999,
      stroke: { color: p.border, width: 1.5 },
    }),
    makeText('Problem Badge Text', 'THE OLD WAY', 96, 106, 250, 24, 17, p.muted, p.monoFont, {
      textAlign: 'center',
      fontWeight: '700',
      letterSpacing: 1.6,
    }),
    makeText(
      'Problem Copy',
      `Stop overpaying ${b.compareAtPrice}+ for ${b.competitorLabel.toLowerCase()} that disappoint after week one.`,
      96,
      166,
      w - 192,
      220,
      46,
      p.muted,
      p.displayFont,
      {
        fontWeight: '700',
        lineHeight: 1.15,
      }
    ),

    // Bottom Half: Solution
    makeRect('Solution Zone', 56, 488, w - 112, 806, p.surface, {
      cornerRadius: 30,
      stroke: { color: p.accent, width: 3 },
    }),
    makeRect('Solution Badge', 96, 530, 310, 46, p.accent, { cornerRadius: 999 }),
    makeText(
      'Solution Badge Text',
      `THE ${b.brandName.toUpperCase()} UPGRADE`,
      96,
      542,
      310,
      26,
      17,
      p.accentFg,
      p.monoFont,
      {
        textAlign: 'center',
        fontWeight: '800',
        letterSpacing: 1.4,
      }
    ),
    makeText('Solution Headline', b.headline, 96, 602, w - 192, 165, 48, p.fg, p.displayFont, {
      fontWeight: '800',
      lineHeight: 1.1,
    }),
    makeImage('Solution Product', b.productImageUrl, 112, 790, 350, 350, 20),
    makeText('Bullet 1', `• ${b.benefits[0]}`, 496, 814, 480, 92, 24, p.fg, p.bodyFont, {
      fontWeight: '600',
      lineHeight: 1.25,
    }),
    makeText('Bullet 2', `• ${b.benefits[1]}`, 496, 924, 480, 92, 24, p.fg, p.bodyFont, {
      fontWeight: '600',
      lineHeight: 1.25,
    }),
    makeText('Price Tag', `${b.offerPrice}`, 496, 1036, 480, 62, 50, p.accent, p.displayFont, {
      fontWeight: '800',
    }),
    makeRect('CTA Strip', 96, 1168, w - 192, 88, p.accent, { cornerRadius: 18 }),
    makeText('CTA Strip Text', `${b.ctaText.toUpperCase()}  ->`, 96, 1196, w - 192, 38, 28, p.accentFg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
    }),
  ];
  return {
    id: '07-problem-solution',
    index: 7,
    title: 'Problem -> Upgrade Split',
    framework: 'Before / After Contrast Split',
    hookCategory: 'Comparison',
    placement: 'Meta & IG Feed',
    aspectLabel: '4:5',
    width: w,
    height: h,
    artboard: makeArtboard('07 Problem-Solution (4:5)', w, h, p.bg, layers),
    primaryText: `Stop settling for ${b.competitorLabel.toLowerCase()}. Upgrade to ${b.brandName} ${b.productName} for ${b.offerPrice}.`,
    adHeadline: `Upgrade From ${b.competitorLabel}`,
    ctaLabel: b.ctaText,
    filenameBase: '07-problem-solution-4x5',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build08UrgencyDrop(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1920;
  // Respects IG Story / TikTok safe zones: top >= 220px, bottom <= 1600px
  const layers: Layer[] = [
    makeRect('Limited Pill', 290, 236, 500, 56, p.accent, { cornerRadius: 999 }),
    makeText('Limited Text', 'LIMITED DROP · IN STOCK NOW', 290, 252, 500, 28, 21, p.accentFg, p.monoFont, {
      textAlign: 'center',
      fontWeight: '800',
      letterSpacing: 1.6,
    }),
    makeText('Story Headline', b.productName, 76, 326, w - 152, 160, 68, p.fg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
      lineHeight: 1.04,
      letterSpacing: -1.4,
    }),
    makeRect('Product Stage', 96, 512, w - 192, 680, resolveProductStageFill(b.productImageUrl, p, p.surface), {
      cornerRadius: 36,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Product Cutout', b.productImageUrl, 210, 558, 660, 588, 22),
    makeRect('Price Banner', 96, 1228, w - 192, 176, p.surface, {
      cornerRadius: 28,
      stroke: { color: p.accent, width: 3 },
    }),
    makeText('Launch Price', b.offerPrice, 132, 1266, 380, 96, 76, p.accent, p.displayFont, {
      fontWeight: '800',
    }),
    makeText('Was Price', `REGULARLY ${b.compareAtPrice}`, 520, 1272, 430, 34, 22, p.muted, p.monoFont, {
      textAlign: 'right',
      fontWeight: '700',
    }),
    makeText('Guarantee', b.guaranteeText, 520, 1322, 430, 40, 22, p.fg, p.bodyFont, {
      textAlign: 'right',
      fontWeight: '600',
    }),
    makeRect('Story CTA', 96, 1446, w - 192, 114, p.accent, { cornerRadius: 24 }),
    makeText('Story CTA Text', `${b.ctaText.toUpperCase()}  ->`, 96, 1484, w - 192, 44, 34, p.accentFg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
      letterSpacing: 1,
    }),
  ];
  return {
    id: '08-urgency-drop',
    index: 8,
    title: '9:16 Limited Drop Story',
    framework: 'Story Safe-Zone Urgency',
    hookCategory: 'Offer',
    placement: 'IG Stories & TikTok',
    aspectLabel: '9:16',
    width: w,
    height: h,
    artboard: makeArtboard('08 Urgency Story (9:16)', w, h, p.bg, layers),
    primaryText: `Limited drop now live: ${b.productName} at ${b.offerPrice} (regularly ${b.compareAtPrice}). Tap to claim yours before restock closes.`,
    adHeadline: `${b.productName} — Limited Drop`,
    ctaLabel: b.ctaText,
    filenameBase: '08-urgency-drop-9x16',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build09SpecGrid(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1080;
  const specs = [
    { label: '01 · CRAFT', copy: b.benefits[0] },
    { label: '02 · DETAIL', copy: b.benefits[1] },
    { label: '03 · SHIPPING', copy: b.benefits[2] },
    { label: '04 · PROMISE', copy: b.guaranteeText },
  ];
  const layers: Layer[] = [
    makeText('Top Brand', b.brandName.toUpperCase(), 64, 54, 520, 32, 22, p.accent, p.monoFont, {
      fontWeight: '800',
      letterSpacing: 2,
    }),
    makeText('Top Price', b.offerPrice, w - 264, 48, 200, 44, 34, p.fg, p.displayFont, {
      textAlign: 'right',
      fontWeight: '800',
    }),
    makeRect('Center Showcase', 64, 108, w - 128, 430, resolveProductStageFill(b.productImageUrl, p, p.surface), {
      cornerRadius: 28,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Product Hero', b.productImageUrl, 340, 128, 400, 390, 18),
    ...specs.flatMap((sp, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cellW = 464;
      const cellH = 204;
      const x = 64 + col * (cellW + 24);
      const y = 564 + row * (cellH + 22);
      return [
        makeRect(`Spec Card ${idx + 1}`, x, y, cellW, cellH, p.surface, {
          cornerRadius: 22,
          stroke: { color: p.border, width: 2 },
        }),
        makeText(`Spec Label ${idx + 1}`, sp.label, x + 28, y + 26, cellW - 56, 26, 17, p.accent, p.monoFont, {
          fontWeight: '800',
          letterSpacing: 1.4,
        }),
        makeText(`Spec Body ${idx + 1}`, sp.copy, x + 28, y + 66, cellW - 56, 114, 23, p.fg, p.bodyFont, {
          fontWeight: '600',
          lineHeight: 1.28,
        }),
      ];
    }),
  ];
  return {
    id: '09-spec-grid',
    index: 9,
    title: '4-Spec Bento Breakdown',
    framework: 'Bento Feature Grid',
    hookCategory: 'Editorial',
    placement: 'Meta Square & Carousel',
    aspectLabel: '1:1',
    width: w,
    height: h,
    artboard: makeArtboard('09 Spec Bento (1:1)', w, h, p.bg, layers),
    primaryText: `Inside ${b.productName}: ${b.benefits.join(' · ')}. Available now for ${b.offerPrice}.`,
    adHeadline: `Built Different: ${b.productName}`,
    ctaLabel: b.ctaText,
    filenameBase: '09-spec-grid-1x1',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build10PriceAnchor(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1350;
  const layers: Layer[] = [
    makeText('Eyebrow', 'DIRECT-TO-YOU LAUNCH OFFER', 72, 72, w - 144, 30, 20, p.accent, p.monoFont, {
      textAlign: 'center',
      fontWeight: '800',
      letterSpacing: 2,
    }),
    makeText('Headline', `Skip retail markups. Get ${b.productName}.`, 72, 116, w - 144, 150, 54, p.fg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
      lineHeight: 1.08,
      letterSpacing: -1,
    }),
    makeRect('Product Card', 180, 294, w - 360, 440, resolveProductStageFill(b.productImageUrl, p, p.surface), {
      cornerRadius: 30,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Product Cutout', b.productImageUrl, 340, 320, 400, 388, 18),
    makeRect('Price Compare Box', 72, 770, w - 144, 270, p.surface, {
      cornerRadius: 28,
      stroke: { color: p.accent, width: 3 },
    }),
    makeText('Retail Label', 'TYPICAL RETAIL', 112, 814, 360, 28, 19, p.muted, p.monoFont, {
      fontWeight: '700',
    }),
    makeText('Retail Value', b.compareAtPrice, 112, 854, 360, 74, 58, p.muted, p.displayFont, {
      fontWeight: '700',
      textDecoration: 'line-through',
    }),
    makeText('Direct Label', `${b.brandName.toUpperCase()} DIRECT`, 520, 814, 440, 28, 19, p.accent, p.monoFont, {
      textAlign: 'right',
      fontWeight: '800',
    }),
    makeText('Direct Value', b.offerPrice, 520, 848, 440, 96, 82, p.fg, p.displayFont, {
      textAlign: 'right',
      fontWeight: '800',
    }),
    makeText('Guarantee Line', b.guaranteeText, 112, 972, w - 224, 36, 22, p.muted, p.bodyFont, {
      textAlign: 'center',
      fontWeight: '600',
    }),
    makeRect('CTA Button', 72, 1084, w - 144, 104, p.accent, { cornerRadius: 22 }),
    makeText('CTA Text', `${b.ctaText.toUpperCase()} NOW  ->`, 72, 1120, w - 144, 40, 30, p.accentFg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
    }),
    makeText('URL Foot', b.productUrl.toUpperCase(), 72, 1222, w - 144, 28, 18, p.muted, p.monoFont, {
      textAlign: 'center',
      fontWeight: '600',
      letterSpacing: 1.5,
    }),
  ];
  return {
    id: '10-price-anchor',
    index: 10,
    title: 'Price Anchor & Value Stack',
    framework: 'Strikethrough Retail Anchor',
    hookCategory: 'Offer',
    placement: 'Meta & IG Feed',
    aspectLabel: '4:5',
    width: w,
    height: h,
    artboard: makeArtboard('10 Price Anchor (4:5)', w, h, p.bg, layers),
    primaryText: `Typical retail: ${b.compareAtPrice}. Direct from ${b.brandName}: ${b.offerPrice}. ${b.guaranteeText}.`,
    adHeadline: `Save Direct: ${b.offerPrice} (Was ${b.compareAtPrice})`,
    ctaLabel: b.ctaText,
    filenameBase: '10-price-anchor-4x5',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build11StorySpotlight(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1920;
  const layers: Layer[] = [
    makeText(
      'Brand Top',
      `${b.brandName.toUpperCase()} · ${b.proofStat} RATED`,
      84,
      240,
      w - 168,
      34,
      22,
      p.accent,
      p.monoFont,
      {
        textAlign: 'center',
        fontWeight: '800',
        letterSpacing: 2,
      }
    ),
    makeText('Story Hook', b.headline, 84, 302, w - 168, 220, 62, p.fg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
      lineHeight: 1.08,
      letterSpacing: -1.2,
    }),
    makeRect('Spotlight Card', 110, 558, w - 220, 610, p.surface, {
      cornerRadius: 36,
      stroke: { color: p.border, width: 2 },
    }),
    makeImage('Product Cutout', b.productImageUrl, 240, 594, 600, 538, 20),
    makeRect('Proof Pill 1', 84, 1212, w - 168, 92, p.surface, {
      cornerRadius: 20,
      stroke: { color: p.border, width: 2 },
    }),
    makeText('Proof Text 1', `01 · ${b.benefits[0]}`, 114, 1244, w - 228, 36, 24, p.fg, p.bodyFont, {
      fontWeight: '600',
    }),
    makeRect('Proof Pill 2', 84, 1326, w - 168, 92, p.surface, {
      cornerRadius: 20,
      stroke: { color: p.border, width: 2 },
    }),
    makeText('Proof Text 2', `02 · ${b.benefits[1]}`, 114, 1358, w - 228, 36, 24, p.fg, p.bodyFont, {
      fontWeight: '600',
    }),
    makeRect('CTA Button', 84, 1458, w - 168, 108, p.accent, { cornerRadius: 24 }),
    makeText(
      'CTA Text',
      `${b.ctaText.toUpperCase()} · ${b.offerPrice}`,
      84,
      1494,
      w - 168,
      42,
      32,
      p.accentFg,
      p.displayFont,
      {
        textAlign: 'center',
        fontWeight: '800',
      }
    ),
  ];
  return {
    id: '11-story-spotlight',
    index: 11,
    title: '9:16 Reels Spotlight',
    framework: 'Vertical Feature Spotlight',
    hookCategory: 'Story',
    placement: 'IG Reels & TikTok',
    aspectLabel: '9:16',
    width: w,
    height: h,
    artboard: makeArtboard('11 Story Spotlight (9:16)', w, h, p.bg, layers),
    primaryText: `${b.headline} Built with ${b.benefits[0].toLowerCase()}. Shop ${b.productName} for ${b.offerPrice}.`,
    adHeadline: `${b.brandName}: ${b.productName}`,
    ctaLabel: b.ctaText,
    filenameBase: '11-story-spotlight-9x16',
    minContrastRatio: computeContrastFloor(p),
  };
}

function build12MinimalEditorial(b: NormalizedAdBrief, p: AdBatchStylePreset): StaticAdVariant {
  const w = 1080;
  const h = 1080;
  const layers: Layer[] = [
    makeRect('Gallery Border', 44, 44, w - 88, h - 88, 'transparent', {
      cornerRadius: 24,
      stroke: { color: p.border, width: 2 },
    }),
    makeText('Brand Mark', b.brandName.toUpperCase(), 88, 86, 480, 32, 22, p.fg, p.monoFont, {
      fontWeight: '800',
      letterSpacing: 3,
    }),
    makeText('Edition Tag', `EDITION 2027 · ${b.offerPrice}`, w - 488, 86, 400, 32, 20, p.muted, p.monoFont, {
      textAlign: 'right',
      fontWeight: '600',
      letterSpacing: 1.6,
    }),
    makeImage('Gallery Product', b.productImageUrl, 260, 178, 560, 560, 20),
    makeText('Product Caption', b.productName, 88, 774, w - 176, 62, 44, p.fg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
      letterSpacing: -0.8,
    }),
    makeText('Minimal Sub', b.benefits[0], 120, 846, w - 240, 40, 23, p.muted, p.bodyFont, {
      textAlign: 'center',
      fontWeight: '500',
    }),
    makeRect('Minimal Pill', 350, 916, 380, 74, p.accent, { cornerRadius: 999 }),
    makeText('Minimal CTA', b.ctaText.toUpperCase(), 350, 938, 380, 34, 24, p.accentFg, p.displayFont, {
      textAlign: 'center',
      fontWeight: '800',
      letterSpacing: 1.4,
    }),
  ];
  return {
    id: '12-minimal-editorial',
    index: 12,
    title: 'Minimal Gallery Frame',
    framework: 'Luxury Whitespace Showcase',
    hookCategory: 'Editorial',
    placement: 'IG Feed & Retargeting',
    aspectLabel: '1:1',
    width: w,
    height: h,
    artboard: makeArtboard('12 Minimal Editorial (1:1)', w, h, p.bg, layers),
    primaryText: `${b.productName} by ${b.brandName}. ${b.benefits[0]}. Now available at ${b.productUrl}.`,
    adHeadline: `${b.brandName} — ${b.productName}`,
    ctaLabel: b.ctaText,
    filenameBase: '12-minimal-editorial-1x1',
    minContrastRatio: computeContrastFloor(p),
  };
}

function escapeCsvField(value: string): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates an RFC-4180 CSV file mapping all 12 static ad PNGs to their ready-to-paste
 * Meta Ads Manager / Postiz / Mixpost / Buffer primary text, headline, CTA, and URL.
 */
export function buildAdBatchCsv(ads: StaticAdVariant[], brief: NormalizedAdBrief): string {
  const header = [
    'filename',
    'angle_id',
    'angle_name',
    'framework',
    'placement',
    'aspect_ratio',
    'dimensions',
    'primary_text',
    'headline',
    'cta_label',
    'offer_price',
    'destination_url',
  ];
  const rows = ads.map((ad) =>
    [
      `${ad.filenameBase}.png`,
      ad.id,
      ad.title,
      ad.framework,
      ad.placement,
      ad.aspectLabel,
      `${ad.width}x${ad.height}`,
      ad.primaryText,
      ad.adHeadline,
      ad.ctaLabel,
      brief.offerPrice,
      `https://${brief.productUrl}`,
    ]
      .map(escapeCsvField)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

/**
 * Generates all 12 editable High-ROAS static ad artboards from 1 product brief.
 */
export function generateStaticAdBatch(input: AdBatchInput): GeneratedAdBatch {
  const styleId = input.styleId || 'obsidian-dtc';
  const brief = normalizeAdBatchInput(input);
  const palette = resolveAdBatchPalette(styleId, input.brandKit, Boolean(input.lockBrandKit));
  const logoSrc = input.lockBrandKit ? input.brandKit?.primaryLogo || input.brandKit?.logos?.[0] || '' : '';

  const ads: StaticAdVariant[] = [
    build01HeroOffer(brief, palette, logoSrc),
    build02UsVsThem(brief, palette),
    build03ThreeBenefits(brief, palette),
    build04SocialProof(brief, palette),
    build05BoldStat(brief, palette),
    build06FounderNote(brief, palette),
    build07ProblemSolution(brief, palette),
    build08UrgencyDrop(brief, palette),
    build09SpecGrid(brief, palette),
    build10PriceAnchor(brief, palette),
    build11StorySpotlight(brief, palette),
    build12MinimalEditorial(brief, palette),
  ];

  const minContrastRatio = Number(Math.min(...ads.map((a) => a.minContrastRatio)).toFixed(2));
  const csvContent = buildAdBatchCsv(ads, brief);

  return {
    id: `adbatch_${uuidv4().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    styleId,
    brief,
    palette,
    ads,
    minContrastRatio,
    csvContent,
  };
}

/**
 * Renders all 12 static ad artboards into crisp PNGs + `meta-ads-copy.csv` +
 * `ad-batch-manifest.json` packaged in a single downloadable `.zip`.
 */
export async function exportAdBatchZip(
  batch: GeneratedAdBatch,
  onProgress?: (pct: number, stage: string) => void
): Promise<Blob> {
  const [{ default: JSZip }, { exportDesignToImage }] = await Promise.all([import('jszip'), import('./exportService')]);

  const zip = new JSZip();
  const slug =
    batch.brief.brandName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'kreathief';

  for (let i = 0; i < batch.ads.length; i++) {
    const ad = batch.ads[i];
    const pct = Math.round(((i + 0.5) / batch.ads.length) * 86);
    onProgress?.(pct, `Rendering ${i + 1}/12: ${ad.title}...`);

    const pngBlob = await exportDesignToImage(
      ad.artboard.layers as any,
      {
        format: 'png',
        width: ad.width,
        height: ad.height,
        backgroundColor: ad.artboard.backgroundColor || batch.palette.bg,
        scale: 1,
      } as any
    );
    zip.file(`ads/${ad.filenameBase}.png`, pngBlob);
  }

  onProgress?.(92, 'Packing Meta Ads CSV & Manifest...');
  zip.file('meta-ads-copy.csv', batch.csvContent);
  zip.file(
    'ad-batch-manifest.json',
    JSON.stringify(
      {
        generator: 'Kreathief Static Ad Batch Studio',
        createdAt: batch.createdAt,
        styleId: batch.styleId,
        brief: batch.brief,
        minContrastRatio: batch.minContrastRatio,
        ads: batch.ads.map((a) => ({
          id: a.id,
          title: a.title,
          framework: a.framework,
          placement: a.placement,
          aspectLabel: a.aspectLabel,
          dimensions: `${a.width}x${a.height}`,
          filename: `ads/${a.filenameBase}.png`,
          adHeadline: a.adHeadline,
          primaryText: a.primaryText,
          ctaLabel: a.ctaLabel,
        })),
      },
      null,
      2
    )
  );

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  onProgress?.(100, `Packed ${slug}-12-static-ads.zip`);
  return blob;
}
