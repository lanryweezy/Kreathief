/**
 * 1-Prompt Multi-Slide Carousel Director (Pillar 4, Item 30)
 *
 * Generates 5-10 cohesive LinkedIn / Instagram carousel slides as editable Artboards
 * from a single topic prompt — with locked 72px safe margins, matching typography,
 * automatic `01 / N` slide numbering, consistent header/footer rails, and strict Brand Kit DNA lock.
 */

import type { Artboard, BrandKit, Layer, ShapeLayer, TextLayer } from '../../types';
import { enforceStrictBrandDna, extractBrandKitFonts } from './strictBrandDnaLock';

export type CarouselDeckFormat = 'linkedin-4-5' | 'instagram-4-5' | 'square-1-1';

export interface CarouselDeckOptions {
  topic: string;
  slideCount?: number; // clamped to 5..10
  format?: CarouselDeckFormat;
  brandKit?: BrandKit | null;
  authorHandle?: string;
  ctaText?: string;
}

export interface GeneratedCarouselDeck {
  topic: string;
  slideCount: number;
  width: number;
  height: number;
  safeMarginPx: number;
  artboards: Artboard[];
}

function makeBaseFilters() {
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

function makeShape(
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
    blendMode: 'normal',
    color,
    cornerRadius,
    filters: makeBaseFilters(),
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
    lineHeight: opts.lineHeight ?? 1.2,
    textTransform: 'none',
    filters: makeBaseFilters(),
  };
}

function buildSlideCopyPlan(
  topic: string,
  slideCount: number,
  ctaText: string
): Array<{ kicker: string; title: string; body: string }> {
  const cleanTopic = (topic || 'How Top Brands Design High-Converting Visual Systems').trim();
  const bodyBeats = [
    {
      kicker: 'THE PROBLEM',
      title: 'Why Most Campaigns Blend Into The Feed',
      body: 'Generic stock templates, mismatched typography, and flat ungrounded cutouts lose attention in under 1.2 seconds.',
    },
    {
      kicker: 'SYSTEM RULE 01',
      title: 'Lock Grid Margins & Visual Hierarchy',
      body: 'Consistent 72px safe zones, bold masthead contrast, and disciplined negative space make every slide feel editorial.',
    },
    {
      kicker: 'SYSTEM RULE 02',
      title: 'Use Physically Grounded 3D & Editorial Assets',
      body: 'Swap shiny plastic AI clips for natural daylight studio cutouts with directional contact shadows and matched poster temperature.',
    },
    {
      kicker: 'SYSTEM RULE 03',
      title: 'Keep Brand Kit DNA Unbreakable',
      body: 'Lock your exact hex palette, display serif/grotesk pair, and logo placement across every slide and mockup SKU.',
    },
    {
      kicker: 'SYSTEM RULE 04',
      title: 'Ship Omnichannel Formats In One Click',
      body: 'Turn one approved visual concept into Shopify packs, 9:16 Reels turntables, and client approval proofs without starting over.',
    },
    {
      kicker: 'SYSTEM RULE 05',
      title: 'Audit Contrast & Print DPI Before Publishing',
      body: 'Check WCAG readability for social feeds and 300 DPI print readiness for physical packaging before hitting export.',
    },
    {
      kicker: 'CASE PROOF',
      title: 'Faster Turnaround, Higher Save & Share Rates',
      body: 'Teams that standardize slide grids cut production time by 70% while doubling saves and client sign-off speed.',
    },
    {
      kicker: 'EXECUTION CHECKLIST',
      title: 'Apply This Framework On Your Next Drop',
      body: 'Start with a crisp hook cover, limit each body slide to one high-signal takeaway, and close with one clear action.',
    },
  ];

  const plan: Array<{ kicker: string; title: string; body: string }> = [
    {
      kicker: 'SWIPE PLAYBOOK',
      title: cleanTopic.toUpperCase(),
      body: `${slideCount}-slide breakdown engineered for saves, shares, and instant brand recall.`,
    },
  ];

  const middleCount = Math.max(1, slideCount - 2);
  for (let i = 0; i < middleCount; i++) {
    const beat = bodyBeats[i % bodyBeats.length];
    plan.push({
      kicker: `INSIGHT ${String(i + 1).padStart(2, '0')}`,
      title: beat.title,
      body: beat.body,
    });
  }

  plan.push({
    kicker: 'NEXT STEP',
    title: ctaText || 'SAVE THIS PLAYBOOK & BUILD YOUR NEXT DROP',
    body: `Follow for daily visual systems, brand kits, and high-converting design breakdowns on ${cleanTopic}.`,
  });

  return plan.slice(0, slideCount);
}

/**
 * Generates a cohesive 5-10 slide editable carousel deck with locked safe margins and automatic numbering.
 */
export function generateOnePromptCarouselDeck(options: CarouselDeckOptions): GeneratedCarouselDeck {
  const slideCount = Math.max(5, Math.min(10, Math.round(options.slideCount ?? 7)));
  const format = options.format || 'linkedin-4-5';
  const width = 1080;
  const height = format === 'square-1-1' ? 1080 : 1350;
  const safeMarginPx = 72;
  const contentW = width - safeMarginPx * 2;
  const handle = (options.authorHandle || options.brandKit?.name || '@KREATHIEF').trim();
  const slidesPlan = buildSlideCopyPlan(options.topic, slideCount, options.ctaText || '');
  const ts = Date.now().toString(36);

  const bgHex = '#0E0F14';
  const surfaceHex = '#171923';
  const inkHex = '#FAFAFA';
  const accentHex = '#F59E0B';
  const kitFonts = options.brandKit ? extractBrandKitFonts(options.brandKit) : null;
  const headingFont = kitFonts?.heading || 'Playfair Display';
  const bodyFont = kitFonts?.body || 'Inter';

  const artboards: Artboard[] = slidesPlan.map((slide, idx) => {
    const slideNum = String(idx + 1).padStart(2, '0');
    const totalStr = String(slideCount).padStart(2, '0');
    const isCover = idx === 0;
    const isClosing = idx === slideCount - 1;

    let layers: Layer[] = [
      makeShape(`car-bg-${idx}-${ts}`, 'Slide Background', 0, 0, width, height, bgHex),
      // Top safe-margin rail (brand handle + automatic slide counter)
      makeText(`car-brand-${idx}-${ts}`, 'Header Brand Handle', handle.toUpperCase(), safeMarginPx, 58, 520, 30, {
        fontSize: 18,
        fontFamily: bodyFont,
        fontWeight: '700',
        color: accentHex,
        letterSpacing: 3,
      }),
      makeText(
        `car-num-${idx}-${ts}`,
        'Automatic Slide Number',
        `${slideNum} / ${totalStr}`,
        width - safeMarginPx - 160,
        58,
        160,
        30,
        {
          fontSize: 18,
          fontFamily: bodyFont,
          fontWeight: '700',
          color: inkHex,
          textAlign: 'right',
          letterSpacing: 2,
        }
      ),
      makeShape(`car-rule-top-${idx}-${ts}`, 'Top Grid Rule', safeMarginPx, 108, contentW, 2, accentHex),
      // Kicker pill
      makeText(
        `car-kicker-${idx}-${ts}`,
        'Slide Kicker',
        slide.kicker,
        safeMarginPx,
        isCover ? 210 : 186,
        contentW,
        34,
        {
          fontSize: 20,
          fontFamily: bodyFont,
          fontWeight: '800',
          color: accentHex,
          letterSpacing: 4,
        }
      ),
      // Headline
      makeText(
        `car-h1-${idx}-${ts}`,
        'Slide Headline',
        slide.title,
        safeMarginPx,
        isCover ? 268 : 244,
        contentW,
        isCover ? 340 : 240,
        {
          fontSize: isCover ? 78 : isClosing ? 66 : 62,
          fontFamily: headingFont,
          fontWeight: '700',
          color: inkHex,
          lineHeight: 1.08,
        }
      ),
      // Content card surface
      makeShape(
        `car-card-${idx}-${ts}`,
        'Slide Surface Card',
        safeMarginPx,
        isCover ? 660 : 540,
        contentW,
        isCover ? 290 : 380,
        surfaceHex,
        18
      ),
      makeText(
        `car-body-${idx}-${ts}`,
        'Slide Body Copy',
        slide.body,
        safeMarginPx + 42,
        isCover ? 720 : 610,
        contentW - 84,
        250,
        {
          fontSize: 32,
          fontFamily: bodyFont,
          fontWeight: '500',
          color: '#E4E4E7',
          lineHeight: 1.45,
        }
      ),
      // Bottom progress rail + swipe indicator
      makeShape(`car-rule-bot-${idx}-${ts}`, 'Footer Grid Rule', safeMarginPx, height - 130, contentW, 2, surfaceHex),
      makeShape(
        `car-prog-${idx}-${ts}`,
        'Slide Progress Bar',
        safeMarginPx,
        height - 130,
        Math.round((contentW * (idx + 1)) / slideCount),
        4,
        accentHex
      ),
      makeText(
        `car-swipe-${idx}-${ts}`,
        'Footer Swipe Cue',
        isClosing ? 'SAVE & SHARE THIS DECK' : 'SWIPE NEXT ->',
        safeMarginPx,
        height - 96,
        contentW,
        32,
        {
          fontSize: 18,
          fontFamily: bodyFont,
          fontWeight: '700',
          color: accentHex,
          textAlign: 'right',
          letterSpacing: 3,
        }
      ),
    ];

    if (options.brandKit) {
      layers = enforceStrictBrandDna(layers, options.brandKit, {
        width,
        height,
        injectLogo: isCover || isClosing,
      }).layers;
    }

    return {
      id: `carousel-slide-${idx + 1}-${ts}`,
      name: `Slide ${slideNum} — ${isCover ? 'Cover' : isClosing ? 'CTA' : slide.kicker}`,
      x: idx * (width + 80),
      y: 0,
      width,
      height,
      backgroundColor: bgHex,
      layers,
    };
  });

  return {
    topic: options.topic,
    slideCount,
    width,
    height,
    safeMarginPx,
    artboards,
  };
}
