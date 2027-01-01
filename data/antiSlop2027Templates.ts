import { CanvasSize } from '../types';
import type { StarterTemplate } from './templates';
import { singleArtboardState, imgLayer, txtLayer, rectLayer, fullBleedTextureUrl } from './flagshipTemplates';

const PORTRAIT_45: CanvasSize = { width: 1080, height: 1350, name: 'Portrait (4:5)' };
const SQUARE_11: CanvasSize = { width: 1080, height: 1080, name: 'Square (1:1)' };

function radialGlowUrl(color: string, peakOpacity = 0.55): string {
  const safe = Math.max(0.05, Math.min(1, peakOpacity));
  const mid = +(safe * 0.45).toFixed(3);
  const tail = +(safe * 0.14).toFixed(3);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${color}" stop-opacity="${safe}"/><stop offset="42%" stop-color="${color}" stop-opacity="${mid}"/><stop offset="74%" stop-color="${color}" stop-opacity="${tail}"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><rect width="400" height="400" fill="url(#g)"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function radialGlowLayer(
  id: string,
  name: string,
  x: number,
  y: number,
  size: number,
  color: string,
  opacity = 0.45,
  zIndex = 1
) {
  return imgLayer(id, name, radialGlowUrl(color, opacity), x, y, size, size, {
    opacity: 1,
    zIndex,
  });
}

/**
 * 14 "Anti-Slop 2027" Starter Templates (2 per Trend across all 7 Design Trends of 2027):
 * - Trend 1: Handmade & Analog Craft (Polaroid Lookbook, Craft Roastery Batch)
 * - Trend 2: Cute & Friendly Brand Mascots (Shiba Coder SaaS, Cobalt Bot Agency)
 * - Trend 3: Process-Driven "Show Your Working" (Founder's Note Graph Ad, Notebook Case Study)
 * - Trend 4: Real Physical Textures (Receipt Streetwear Drop, 35mm Film Contact Editorial)
 * - Trend 5: Surrealism & Scale Juxtaposition (Surreal Tiger Gallery, Chrome Opal Audio)
 * - Trend 6: Custom & Hand-Cut Typography (Ransom Zine Drop, Stencil 01 Limited Ticket)
 * - Trend 7: Intentionally Imperfect / Anti-Design (Misregistered Riso Club, Corkboard Flash Sale)
 * Every text, shape, cutout, and texture layer is 100% live and editable.
 */
export const ANTI_SLOP_2027_TEMPLATES: StarterTemplate[] = [
  // =========================================================================
  // TREND 1: HANDMADE & ANALOG CRAFT (2 templates)
  // =========================================================================
  {
    id: 'as27-analog-polaroid-drop',
    name: 'Polaroid Lookbook Drop — Analog Craft (T1)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 1 (Handmade & Analog): Hollow instant Polaroid frame taped onto warm linen stock with crimson wax seal.',
    size: PORTRAIT_45,
    state: singleArtboardState(PORTRAIT_45, '#EFE7D8', [
      imgLayer('as1_grain', 'Uncoated Paper Grain', fullBleedTextureUrl('paperGrain', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.28,
        blendMode: 'multiply',
        zIndex: 2,
      }),
      txtLayer('as1_tag', 'Issue Stamp', 'AUTUMN LOOKBOOK  //  ARCHIVE 014', 76, 62, 928, 20, '#991B1B', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 5,
      }),
      txtLayer('as1_title', 'Editorial Headline', 'TACTILE\nSEASON', 70, 104, 940, 132, '#171513', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: -3,
        lineHeight: 0.92,
        zIndex: 5,
      }),
      // Portrait sits cleanly BEHIND the hollow transparent Polaroid frame
      rectLayer('as1_photo_bg', 'Polaroid Backdrop Tint', 228, 412, 624, 620, '#D8E3CE', {
        rotation: -2,
        zIndex: 4,
      }),
      imgLayer(
        'as1_model',
        'Scandi Editorial Portrait',
        '/images/studio-2026/nb3-27-baddie-scandi-trench-matcha.webp',
        265,
        438,
        550,
        610,
        { rotation: -2, zIndex: 5 }
      ),
      imgLayer(
        'as1_polaroid',
        'Hollow Instant Polaroid Frame',
        '/images/studio-2026/nb3-27-analog-classic-white-polaroid-frame.webp',
        160,
        355,
        760,
        820,
        { rotation: -2, zIndex: 6 }
      ),
      imgLayer(
        'as1_tape',
        'Torn Cream Masking Tape',
        '/images/studio-2026/nb3-27-analog-cream-masking-tape-long.webp',
        365,
        312,
        350,
        130,
        { rotation: 4, zIndex: 7 }
      ),
      imgLayer(
        'as1_wax',
        'Crimson Star Wax Seal',
        '/images/studio-2026/nb3-27-analog-crimson-wax-seal-star.webp',
        765,
        960,
        210,
        210,
        { rotation: -6, zIndex: 8 }
      ),
      txtLayer(
        'as1_caption',
        'Polaroid Chin Note',
        'HAND-SEWN LINEN & HEAVY COTTON  •  ONLINE FRIDAY',
        110,
        1215,
        860,
        22,
        '#292524',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 2,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  {
    id: 'as27-analog-kraft-coffee',
    name: 'Craft Roastery Batch Card — Analog Craft (T1)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 1 (Handmade & Analog): Torn watercolor deckle paper secured with brown kraft tape, string shipping tag, and antique gold wax seal.',
    size: SQUARE_11,
    state: singleArtboardState(SQUARE_11, '#1E1915', [
      imgLayer('as2_grain', 'Analog Paper Tooth', fullBleedTextureUrl('filmGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.25,
        blendMode: 'overlay',
        zIndex: 2,
      }),
      imgLayer(
        'as2_scrap',
        'Torn Cotton Watercolor Scrap',
        '/images/studio-2026/nb3-27-analog-torn-white-deckle-scrap.webp',
        60,
        125,
        960,
        830,
        { rotation: -1.2, zIndex: 4 }
      ),
      imgLayer(
        'as2_tape1',
        'Brown Kraft Packing Tape Top',
        '/images/studio-2026/nb3-27-analog-brown-kraft-paper-tape.webp',
        345,
        80,
        390,
        140,
        { rotation: 3, zIndex: 6 }
      ),
      imgLayer(
        'as2_tag',
        'Vintage String Shipping Tag',
        '/images/studio-2026/nb3-27-analog-kraft-luggage-paper-tag.webp',
        720,
        490,
        290,
        390,
        { rotation: 8, zIndex: 7 }
      ),
      imgLayer(
        'as2_wax',
        'Antique Gold Laurel Wax Seal',
        '/images/studio-2026/nb3-27-analog-antique-gold-wax-seal-laurel.webp',
        120,
        690,
        215,
        215,
        { rotation: -5, zIndex: 8 }
      ),
      txtLayer(
        'as2_eyebrow',
        'Roast Origin',
        'SINGLE ORIGIN  •  KANO SMALL-BATCH ROAST',
        145,
        250,
        790,
        20,
        '#92400E',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 6,
        }
      ),
      txtLayer('as2_title', 'Roastery Title', 'SLOW ROAST\nBATCH 09', 130, 305, 820, 118, '#1C1917', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: -2,
        lineHeight: 0.96,
        textAlign: 'center',
        zIndex: 6,
      }),
      txtLayer(
        'as2_notes',
        'Tasting Notes',
        'TOASTED HAZELNUT  /  DARK CACAO  /  RAW HONEY',
        145,
        580,
        620,
        22,
        '#44403C',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '600',
          letterSpacing: 1.5,
          zIndex: 6,
        }
      ),
      txtLayer('as2_price', 'Weight & CTA', '250G WHOLE BEAN  —  ROASTED EVERY TUESDAY', 360, 785, 520, 20, '#1C1917', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 2,
        zIndex: 8,
      }),
    ]),
  },

  // =========================================================================
  // TREND 2: CUTE & FRIENDLY BRAND MASCOTS (2 templates)
  // =========================================================================
  {
    id: 'as27-mascot-shiba-saas',
    name: 'Shiba Coder SaaS Ad — Brand Mascot (T2)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 2 (Friendly Brand Mascots): Matte-vinyl 3D Shiba Coder mascot anchored on warm cream card with hand-drawn highlight loop.',
    size: SQUARE_11,
    state: singleArtboardState(SQUARE_11, '#FFFDF5', [
      radialGlowLayer('as3_glow', 'Warm Butter Halo', 420, 140, 620, '#FDE68A', 0.65, 1),
      rectLayer('as3_border', 'Warm Ink Border', 36, 36, 1008, 1008, 'transparent', {
        stroke: { enabled: true, color: '#111827', width: 3 },
        cornerRadius: 24,
        zIndex: 3,
      }),
      txtLayer('as3_tag', 'Brand Badge', 'MEET YOUR NEW SHIPMATE  //  2027', 78, 80, 560, 20, '#2563EB', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2.5,
        zIndex: 5,
      }),
      txtLayer('as3_title', 'Mascot Headline', 'SHIP ADS\nWHILE YOU\nSLEEP.', 74, 134, 520, 114, '#111827', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -4,
        lineHeight: 0.94,
        zIndex: 5,
      }),
      imgLayer(
        'as3_circle',
        'Dry-Brush Marker Loop',
        '/images/studio-2026/nb3-27-analog-riso-black-marker-circle.webp',
        66,
        516,
        360,
        155,
        { rotation: -4, zIndex: 6 }
      ),
      txtLayer('as3_stat', 'Circled Proof', '100% EDITABLE', 112, 574, 270, 28, '#1D4ED8', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: 1,
        textAlign: 'center',
        zIndex: 7,
      }),
      imgLayer(
        'as3_mascot',
        'Shiba Coder 3D Mascot',
        '/images/studio-2026/nb3-msc-shiba-coder.webp',
        490,
        165,
        530,
        660,
        { rotation: 3, zIndex: 6 }
      ),
      rectLayer('as3_cta_bg', 'Primary CTA Pill', 78, 850, 390, 86, '#111827', {
        cornerRadius: 43,
        zIndex: 7,
      }),
      txtLayer('as3_cta_txt', 'CTA Label', 'START FREE IN 30 SEC', 78, 880, 390, 24, '#FFFDF5', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: 2,
        textAlign: 'center',
        zIndex: 8,
      }),
    ]),
  },

  {
    id: 'as27-mascot-robot-agency',
    name: 'Friendly Bot Studio Promo — Brand Mascot (T2)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 2 (Friendly Brand Mascots): Cobalt Thumbs-Up Robot mascot paired with riso hand-drawn cobalt arrow on crisp tactile cobalt-and-cream layout.',
    size: PORTRAIT_45,
    state: singleArtboardState(PORTRAIT_45, '#172554', [
      radialGlowLayer('as4_glow', 'Electric Sky Glow', 160, 260, 760, '#38BDF8', 0.48, 1),
      rectLayer('as4_card', 'Tactile Paper Card', 58, 64, 964, 1222, '#FAF7EE', {
        cornerRadius: 28,
        zIndex: 3,
      }),
      txtLayer('as4_tag', 'Agency Eyebrow', 'CREATIVE STUDIO AUTOMATION', 104, 114, 872, 22, '#1D4ED8', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        textAlign: 'center',
        zIndex: 5,
      }),
      txtLayer('as4_title', 'Headline', 'FRIENDLY AI.\nHUMAN TASTE.', 96, 164, 888, 112, '#0F172A', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -3,
        lineHeight: 0.96,
        textAlign: 'center',
        zIndex: 5,
      }),
      imgLayer(
        'as4_mascot',
        'Cobalt Thumbs-Up Robot Mascot',
        '/images/studio-2026/nb3-msc-cobalt-robot.webp',
        215,
        420,
        650,
        650,
        { rotation: -2, zIndex: 6 }
      ),
      imgLayer(
        'as4_arrow',
        'Risograph Cobalt Arrow',
        '/images/studio-2026/nb3-27-analog-riso-cobalt-hand-arrow.webp',
        125,
        890,
        240,
        180,
        { rotation: 18, zIndex: 7 }
      ),
      rectLayer('as4_cta', 'Bottom Action Strip', 120, 1110, 840, 112, '#1D4ED8', {
        cornerRadius: 18,
        zIndex: 7,
      }),
      txtLayer(
        'as4_cta_txt',
        'Bottom Action Copy',
        'TRY THE EDITABLE MASCOT KIT  ->  KREATHIEF.COM',
        140,
        1152,
        800,
        26,
        '#FFFFFF',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 2,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // =========================================================================
  // TREND 3: PROCESS-DRIVEN "SHOW YOUR WORKING" (2 templates)
  // =========================================================================
  {
    id: 'as27-process-blueprint-ad',
    name: "Founder's Note Graph Ad — Process Design (T3)",
    category: 'Anti-Slop 2027',
    description:
      'Trend 3 (Process-Driven Design): Torn engineering graph paper with dry-brush marker circle, cobalt riso arrow, and orange squiggly underline.',
    size: PORTRAIT_45,
    state: singleArtboardState(PORTRAIT_45, '#F5F2E8', [
      imgLayer(
        'as5_graph',
        'Torn Engineering Graph Paper',
        '/images/studio-2026/nb3-27-analog-vintage-grid-graph-scrap.webp',
        48,
        220,
        984,
        790,
        {
          rotation: 0.8,
          zIndex: 3,
        }
      ),
      imgLayer(
        'as5_tape',
        'Cream Masking Tape Pin',
        '/images/studio-2026/nb3-27-analog-cream-masking-tape-long.webp',
        360,
        178,
        360,
        120,
        {
          rotation: -3,
          zIndex: 5,
        }
      ),
      txtLayer(
        'as5_meta',
        'Draft Spec Header',
        'FIG. 04  //  HOW WE CUT AD TURNAROUND BY 5X',
        72,
        62,
        936,
        20,
        '#1D4ED8',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 2.5,
          zIndex: 6,
        }
      ),
      txtLayer('as5_title', 'Process Headline', 'SHOW YOUR WORKING.', 68, 100, 944, 92, '#111827', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -3,
        zIndex: 6,
      }),
      txtLayer(
        'as5_step1',
        'Step 1 Note',
        '01. DROP 1 PRODUCT PHOTO\n02. KEEP EVERY LAYER LIVE\n03. EXPORT 300 DPI + PSD',
        120,
        345,
        840,
        44,
        '#141A24',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          lineHeight: 1.75,
          zIndex: 6,
        }
      ),
      imgLayer(
        'as5_underline',
        'Orange Squiggly Underline',
        '/images/studio-2026/nb3-27-analog-riso-orange-squiggly-underline.webp',
        125,
        578,
        460,
        110,
        {
          zIndex: 7,
        }
      ),
      imgLayer(
        'as5_circle',
        'Black Marker Circle',
        '/images/studio-2026/nb3-27-analog-riso-black-marker-circle.webp',
        560,
        690,
        380,
        195,
        {
          rotation: -5,
          zIndex: 7,
        }
      ),
      txtLayer('as5_proof', 'Circled Verdict', 'ZERO FLAT\nAI SLOP', 610, 745, 280, 34, '#EA580C', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        lineHeight: 1.1,
        zIndex: 8,
      }),
      imgLayer(
        'as5_arrow',
        'Cobalt Riso Arrow',
        '/images/studio-2026/nb3-27-analog-riso-cobalt-hand-arrow.webp',
        270,
        740,
        260,
        190,
        {
          zIndex: 7,
        }
      ),
      txtLayer(
        'as5_footer',
        'Studio Spec Footer',
        'BUILT IN KREATHIEF  •  EDIT EVERY TEXT & CUTOUT LAYER',
        72,
        1185,
        936,
        22,
        '#111827',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 2,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  {
    id: 'as27-process-notebook-brief',
    name: 'Studio Sketch Case Study — Process Design (T3)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 3 (Process-Driven Design): Ripped spiral notebook page pinned with cherry-red thumbtack and crimson baker twine.',
    size: SQUARE_11,
    state: singleArtboardState(SQUARE_11, '#26231F', [
      imgLayer(
        'as6_page',
        'Ripped Spiral Notebook Page',
        '/images/studio-2026/nb3-27-analog-torn-lined-notebook-sheet.webp',
        120,
        90,
        840,
        900,
        {
          rotation: 1.2,
          zIndex: 4,
        }
      ),
      imgLayer(
        'as6_pin',
        'Cherry Red Pushpin Tack',
        '/images/studio-2026/nb3-27-analog-red-plastic-pushpin-tack.webp',
        465,
        36,
        150,
        150,
        {
          zIndex: 8,
        }
      ),
      imgLayer(
        'as6_twine',
        'Crimson Baker Twine Loop',
        '/images/studio-2026/nb3-27-analog-red-string-yarn-coil.webp',
        745,
        740,
        260,
        260,
        {
          rotation: -12,
          zIndex: 7,
        }
      ),
      txtLayer('as6_header', 'Notebook Date', 'CLIENT BRIEF  //  DRAFT V2.4', 210, 190, 660, 22, '#B91C1C', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 6,
      }),
      txtLayer('as6_title', 'Notebook Title', 'WHY SIMPLE\nADS CONVERT.', 210, 240, 660, 94, '#111827', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -3,
        lineHeight: 0.96,
        zIndex: 6,
      }),
      txtLayer(
        'as6_body',
        'Notebook Checklist',
        '• 1 clear focal visual (no clutter)\n• High-contrast headline at 64px\n• Honest proof over vague hype\n• Editable template for quick tests',
        210,
        495,
        650,
        32,
        '#1F2937',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '600',
          lineHeight: 1.75,
          zIndex: 6,
        }
      ),
      txtLayer('as6_sign', 'Studio Signoff', '— CREATIVE DIRECTION NOTES, 2027', 210, 865, 560, 20, '#6B7280', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2,
        zIndex: 6,
      }),
    ]),
  },

  // =========================================================================
  // TREND 4: REAL PHYSICAL TEXTURES (2 templates)
  // =========================================================================
  {
    id: 'as27-texture-receipt-streetwear',
    name: 'Drop Receipt Streetwear — Real Textures (T4)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 4 (Real Physical Textures): Crumpled thermal receipt taped with matte black cloth gaffer tape beside a 450GSM streetwear cutout.',
    size: PORTRAIT_45,
    state: singleArtboardState(PORTRAIT_45, '#111113', [
      imgLayer('as7_grain', '35mm Coarse Film Grain', fullBleedTextureUrl('filmGrain', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.34,
        blendMode: 'overlay',
        zIndex: 2,
      }),
      txtLayer('as7_title', 'Streetwear Masthead', 'HEAVYWEIGHT', 42, 56, 996, 152, '#FAF8F5', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 4,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        'as7_boy',
        '450GSM Hoodie Streetwear Model',
        '/images/studio-2026/nb3-27-boy-twists-450gsm-hoodie.webp',
        355,
        245,
        695,
        1040,
        { zIndex: 5 }
      ),
      imgLayer(
        'as7_receipt',
        'Crumpled Thermal Receipt Paper',
        '/images/studio-2026/nb3-27-analog-folded-receipt-paper-strip.webp',
        56,
        320,
        420,
        820,
        { rotation: -2.5, zIndex: 6 }
      ),
      imgLayer(
        'as7_gaffer',
        'Black Cloth Gaffer Tape',
        '/images/studio-2026/nb3-27-analog-black-cloth-gaffer-tape.webp',
        120,
        292,
        290,
        110,
        { rotation: 4, zIndex: 7 }
      ),
      txtLayer(
        'as7_rec_txt',
        'Receipt Line Items',
        'DROP 007 RECEIPT\n----------------\n450GSM HOODIE  1X\nWASHED CARBON\nSHIPS FRIDAY\n----------------\nQTY: 200 UNITS\nNO RESTOCKS',
        112,
        465,
        310,
        26,
        '#18181B',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          lineHeight: 1.55,
          rotation: -2.5,
          zIndex: 8,
        }
      ),
      txtLayer(
        'as7_foot',
        'Bottom Spec',
        'LAGOS  /  LONDON  /  NEW YORK  —  LIMITED EDITION',
        68,
        1265,
        944,
        22,
        '#F59E0B',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  {
    id: 'as27-texture-filmstrip-editorial',
    name: '35mm Contact Sheet Editorial — Real Textures (T4)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 4 (Real Physical Textures): Transparent 35mm analog film strip layered over torn vintage newsprint and indigo postmark ink.',
    size: SQUARE_11,
    state: singleArtboardState(SQUARE_11, '#E9E2D2', [
      imgLayer('as8_grain', 'Newsprint Fiber Grain', fullBleedTextureUrl('paperGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.34,
        blendMode: 'multiply',
        zIndex: 2,
      }),
      imgLayer(
        'as8_news',
        'Torn Vintage Newsprint Strip',
        '/images/studio-2026/nb3-27-analog-torn-newspaper-column-scrap.webp',
        62,
        110,
        420,
        860,
        {
          rotation: -1.5,
          zIndex: 3,
        }
      ),
      // Model sits cleanly BEHIND the transparent 35mm film strip
      rectLayer('as8_film_bg', 'Film Window Tint', 540, 130, 400, 820, '#18181B', { zIndex: 4 }),
      imgLayer(
        'as8_model',
        'Editorial French Bob Portrait',
        '/images/studio-2026/nb3-27-baddie-french-bob-pinstripe.webp',
        545,
        165,
        390,
        770,
        {
          zIndex: 5,
        }
      ),
      imgLayer(
        'as8_film',
        'Transparent 35mm Analog Film Strip',
        '/images/studio-2026/nb3-27-analog-black-35mm-film-strip-frame.webp',
        465,
        70,
        550,
        940,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'as8_postmark',
        'Indigo Postmark Wave Stamp',
        '/images/studio-2026/nb3-27-analog-blue-airmail-postmark-stamp.webp',
        210,
        760,
        320,
        195,
        {
          rotation: -8,
          zIndex: 7,
        }
      ),
      txtLayer('as8_eyebrow', 'Contact Sheet Index', 'ROLL 12A  //  400 ISO', 102, 185, 360, 20, '#1E3A8A', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 7,
      }),
      txtLayer('as8_title', 'Editorial Masthead', 'CONTACT\nSHEET\nNO. 12', 98, 240, 380, 94, '#111827', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: -2,
        lineHeight: 0.96,
        zIndex: 7,
      }),
      txtLayer('as8_note', 'Film Caption', 'SHOT ON 35MM.\nUNRETOUCHED GRAIN.', 102, 585, 340, 24, '#374151', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '600',
        lineHeight: 1.6,
        zIndex: 7,
      }),
    ]),
  },

  // =========================================================================
  // TREND 5: SURREALISM & UNEXPECTED JUXTAPOSITION (2 templates)
  // =========================================================================
  {
    id: 'as27-surreal-tiger-gallery',
    name: 'Surreal Gallery Poster — Surrealism (T5)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 5 (Surrealism): White Bengal tiger emerging through a museum cream mat frame beneath a floating liquid opal crescent moon.',
    size: PORTRAIT_45,
    state: singleArtboardState(PORTRAIT_45, '#090D18', [
      radialGlowLayer('as9_glow1', 'Moonlight Opal Halo', 180, 220, 720, '#A78BFA', 0.44, 1),
      radialGlowLayer('as9_glow2', 'Glacier Rim', 160, 480, 760, '#38BDF8', 0.34, 1),
      txtLayer(
        'as9_top',
        'Exhibition Eyebrow',
        'GALLERY EXHIBITION  //  SURREAL STUDIES 2027',
        72,
        58,
        936,
        20,
        '#C4B5FD',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 4,
          textAlign: 'center',
          zIndex: 5,
        }
      ),
      txtLayer('as9_title', 'Gallery Serif Title', 'DREAM STATE', 52, 102, 976, 128, '#F8FAFC', {
        fontFamily: 'Cormorant Garamond',
        fontWeight: '700',
        letterSpacing: 6,
        textAlign: 'center',
        zIndex: 5,
      }),
      imgLayer(
        'as9_mat',
        'Cream Museum Mat Frame',
        '/images/studio-2026/nb3-27-analog-vintage-cream-mat-frame.webp',
        155,
        290,
        770,
        840,
        {
          zIndex: 4,
        }
      ),
      imgLayer(
        'as9_moon',
        'Liquid Opal Crescent Moon',
        '/images/studio-2026/nb3-27-y2k-liquid-opal-crescent-moon.webp',
        640,
        230,
        280,
        280,
        {
          rotation: 12,
          zIndex: 7,
        }
      ),
      imgLayer(
        'as9_tiger',
        'White Bengal Tiger Cutout',
        '/images/studio-2026/nb3-27-mammal-white-bengal-tiger.webp',
        95,
        420,
        890,
        700,
        {
          zIndex: 6,
        }
      ),
      txtLayer(
        'as9_sub',
        'Gallery Venue Line',
        'OPENING NIGHT  •  VICTORIA ISLAND ART SPACE  •  FREE RSVP',
        72,
        1215,
        936,
        22,
        '#E2E8F0',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  {
    id: 'as27-surreal-chrome-audio',
    name: 'Dreamlike Chrome Audio — Surrealism (T5)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 5 (Surrealism): Oversized spiked liquid chrome headphones floating beside an opal crescent moon and iridescent CD-R disc in clean negative space.',
    size: SQUARE_11,
    state: singleArtboardState(SQUARE_11, '#070912', [
      radialGlowLayer('as10_glow', 'Iridescent Aura', 180, 160, 720, '#818CF8', 0.48, 1),
      imgLayer(
        'as10_cd',
        'Holographic Rainbow CD-R',
        '/images/studio-2026/nb3-27-y2k-holographic-rainbow-cdr-disc.webp',
        560,
        120,
        410,
        410,
        {
          rotation: 18,
          opacity: 0.92,
          zIndex: 4,
        }
      ),
      imgLayer(
        'as10_moon',
        'Liquid Opal Crescent Moon',
        '/images/studio-2026/nb3-27-y2k-liquid-opal-crescent-moon.webp',
        80,
        560,
        290,
        290,
        {
          rotation: -16,
          zIndex: 5,
        }
      ),
      imgLayer(
        'as10_hero',
        'Spiked Chrome Headphones',
        '/images/studio-2026/nb3-27-chrome-spiked-chrome-studio-headphones.webp',
        210,
        220,
        660,
        660,
        {
          rotation: -7,
          zIndex: 6,
        }
      ),
      txtLayer('as10_title', 'Surreal Display Title', 'ZERO GRAVITY SOUND', 52, 62, 976, 86, '#FFFFFF', {
        fontFamily: 'Syne',
        fontWeight: '900',
        letterSpacing: -2,
        textAlign: 'center',
        zIndex: 7,
      }),
      txtLayer(
        'as10_sub',
        'Product Tagline',
        'SPATIAL ACOUSTICS  //  EDITION 2027  //  PRE-ORDER NOW',
        72,
        964,
        936,
        22,
        '#C7D2FE',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // =========================================================================
  // TREND 6: CUSTOM & HAND-CUT TYPOGRAPHY (2 templates)
  // =========================================================================
  {
    id: 'as27-type-ransom-zine',
    name: 'Ransom Zine Drop — Custom Type (T6)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 6 (Custom Typography): Hand-cut magazine ransom letters (A, S, &, !), kraft asterisk, and steel safety pin over torn newsprint.',
    size: PORTRAIT_45,
    state: singleArtboardState(PORTRAIT_45, '#F6F1E3', [
      imgLayer('as11_grain', 'Zine Paper Grain', fullBleedTextureUrl('paperGrain', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.3,
        blendMode: 'multiply',
        zIndex: 2,
      }),
      imgLayer(
        'as11_a',
        'Hand-Cut Letter A',
        '/images/studio-2026/nb3-27-analog-ransom-cutout-letter-a.webp',
        80,
        150,
        290,
        290,
        {
          rotation: -6,
          zIndex: 5,
        }
      ),
      imgLayer(
        'as11_amp',
        'Hand-Cut Ampersand',
        '/images/studio-2026/nb3-27-analog-ransom-cutout-ampersand.webp',
        360,
        170,
        280,
        280,
        {
          rotation: 5,
          zIndex: 6,
        }
      ),
      imgLayer(
        'as11_s',
        'Hand-Cut Letter S',
        '/images/studio-2026/nb3-27-analog-ransom-cutout-letter-s.webp',
        620,
        145,
        285,
        285,
        {
          rotation: -4,
          zIndex: 5,
        }
      ),
      imgLayer(
        'as11_excl',
        'Hand-Cut Exclamation',
        '/images/studio-2026/nb3-27-analog-ransom-cutout-exclamation.webp',
        855,
        165,
        180,
        260,
        {
          rotation: 8,
          zIndex: 6,
        }
      ),
      imgLayer(
        'as11_ast',
        'Hand-Cut Kraft Asterisk',
        '/images/studio-2026/nb3-27-analog-ransom-cutout-asterisk.webp',
        95,
        520,
        270,
        270,
        {
          rotation: -12,
          zIndex: 5,
        }
      ),
      imgLayer(
        'as11_pin',
        'Steel Punk Safety Pin',
        '/images/studio-2026/nb3-27-analog-silver-safety-pin-punk.webp',
        760,
        540,
        240,
        240,
        {
          rotation: 18,
          zIndex: 7,
        }
      ),
      rectLayer('as11_band', 'Ink Statement Band', 72, 825, 936, 175, '#121212', {
        rotation: -1.5,
        zIndex: 6,
      }),
      txtLayer('as11_title', 'Zine Headline', 'CUT BY HAND. BUILT TO STAND OUT.', 102, 875, 876, 56, '#FAF7EE', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 4,
        textAlign: 'center',
        rotation: -1.5,
        zIndex: 7,
      }),
      txtLayer(
        'as11_foot',
        'Issue Details',
        'INDEPENDENT PRINT ZINE  //  ISSUE 04  //  LIMITED 500 COPIES',
        72,
        1140,
        936,
        22,
        '#121212',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 2.5,
          textAlign: 'center',
          zIndex: 7,
        }
      ),
    ]),
  },

  {
    id: 'as27-type-stencil-ticket',
    name: 'Stencil 01 Event Poster — Custom Type (T6)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 6 (Custom Typography): Hand-cut stencil 01 ticket scrap paired with scissor-cut orange starburst, black construction arrow, and bold display type.',
    size: SQUARE_11,
    state: singleArtboardState(SQUARE_11, '#141416', [
      imgLayer('as12_grain', 'Xerox Print Grain', fullBleedTextureUrl('filmGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.28,
        blendMode: 'overlay',
        zIndex: 2,
      }),
      imgLayer(
        'as12_01',
        'Hand-Cut Stencil 01 Scrap',
        '/images/studio-2026/nb3-27-analog-ransom-cutout-number-1.webp',
        68,
        72,
        340,
        290,
        {
          rotation: -4,
          zIndex: 5,
        }
      ),
      imgLayer(
        'as12_star',
        'Scissor-Cut Orange Starburst',
        '/images/studio-2026/nb3-27-analog-ransom-cutout-star-badge.webp',
        680,
        68,
        320,
        320,
        {
          rotation: 9,
          zIndex: 5,
        }
      ),
      txtLayer('as12_badge_txt', 'Starburst Promo Text', 'SOLD\nFAST', 735, 178, 210, 44, '#141416', {
        fontFamily: 'Anton',
        fontWeight: '900',
        textAlign: 'center',
        lineHeight: 1.0,
        rotation: 9,
        zIndex: 6,
      }),
      txtLayer('as12_title', 'Poster Title', 'FIRST\nEDITION\nLIVE.', 72, 395, 936, 152, '#FAF8F5', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 3,
        lineHeight: 0.92,
        zIndex: 6,
      }),
      imgLayer(
        'as12_arrow',
        'Scissor-Cut Black Arrow',
        '/images/studio-2026/nb3-27-analog-ransom-cutout-arrow-paper.webp',
        690,
        690,
        290,
        290,
        {
          rotation: -14,
          zIndex: 7,
        }
      ),
      rectLayer('as12_cta', 'Bottom Accent Bar', 72, 922, 620, 86, '#F97316', { zIndex: 7 }),
      txtLayer('as12_cta_txt', 'Ticket Info', 'DOORS 8PM  //  WAREHOUSE STAGE  //  RSVP', 92, 952, 580, 24, '#141416', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2,
        zIndex: 8,
      }),
    ]),
  },

  // =========================================================================
  // TREND 7: INTENTIONALLY IMPERFECT / "ANTI-SLOP" DESIGN (2 templates)
  // =========================================================================
  {
    id: 'as27-imperfect-riso-club',
    name: 'Misregistered Riso Night — Imperfect Anti-Slop (T7)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 7 (Intentionally Imperfect Design): Misregistered red/cobalt riso smiley, fluo-pink star, green crown, and distressed ORIGINAL rubber stamp.',
    size: SQUARE_11,
    state: singleArtboardState(SQUARE_11, '#F7F4EA', [
      imgLayer(
        'as13_riso',
        'Risograph Halftone Plate',
        fullBleedTextureUrl('risoHalftone', 1080, 1080),
        0,
        0,
        1080,
        1080,
        {
          opacity: 0.2,
          blendMode: 'multiply',
          zIndex: 2,
        }
      ),
      txtLayer(
        'as13_top',
        'Riso Registration Header',
        'SPOT INK: COBALT + VERMILION  //  NO PERFECT GRIDS',
        64,
        52,
        952,
        20,
        '#1D4ED8',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 2.5,
          zIndex: 5,
        }
      ),
      txtLayer('as13_title', 'Misregistered Title', 'BEAUTIFULLY\nIMPERFECT.', 60, 114, 960, 118, '#1D4ED8', {
        fontFamily: 'Syne',
        fontWeight: '900',
        letterSpacing: -4,
        lineHeight: 0.94,
        rotation: -1.4,
        shadow: { enabled: true, color: 'rgba(239, 68, 68, 0.82)', blur: 0, offsetX: 5, offsetY: 4 },
        zIndex: 6,
      }),
      imgLayer(
        'as13_crown',
        'Riso Kelly Green Crown',
        '/images/studio-2026/nb3-27-analog-riso-green-crown-doodle.webp',
        565,
        360,
        220,
        190,
        {
          rotation: 12,
          zIndex: 6,
        }
      ),
      imgLayer(
        'as13_smiley',
        'Riso Misregistered Smiley',
        '/images/studio-2026/nb3-27-analog-riso-red-smiley-doodle.webp',
        465,
        495,
        430,
        430,
        {
          rotation: -7,
          zIndex: 7,
        }
      ),
      imgLayer(
        'as13_star',
        'Riso Fluo-Pink Star',
        '/images/studio-2026/nb3-27-analog-riso-fluo-pink-star-sparkle.webp',
        76,
        465,
        290,
        290,
        {
          rotation: -14,
          zIndex: 6,
        }
      ),
      imgLayer(
        'as13_stamp',
        'Red ORIGINAL Rubber Stamp',
        '/images/studio-2026/nb3-27-analog-red-ink-approved-rubber-stamp.webp',
        120,
        745,
        270,
        270,
        {
          rotation: -11,
          zIndex: 8,
        }
      ),
      txtLayer(
        'as13_foot',
        'Party Footer',
        'SATURDAY 10PM  •  ALL VINYL + LIVE RISO PRINT BAR',
        64,
        995,
        952,
        22,
        '#111827',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 2,
          zIndex: 8,
        }
      ),
    ]),
  },

  {
    id: 'as27-imperfect-corkboard-sale',
    name: 'Crooked Corkboard Flash Drop — Imperfect Anti-Slop (T7)',
    category: 'Anti-Slop 2027',
    description:
      'Trend 7 (Intentionally Imperfect Design): Ruled vintage index card pinned crookedly with masking tape X-patch, pushpin, and metallic gold paperclip.',
    size: PORTRAIT_45,
    state: singleArtboardState(PORTRAIT_45, '#C8A981', [
      imgLayer('as14_grain', 'Corkboard Paper Grain', fullBleedTextureUrl('paperGrain', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.32,
        blendMode: 'multiply',
        zIndex: 2,
      }),
      imgLayer(
        'as14_card',
        'Vintage Ruled Index Flashcard',
        '/images/studio-2026/nb3-27-analog-ivory-index-card-ruled.webp',
        90,
        280,
        900,
        620,
        {
          rotation: -3.2,
          zIndex: 4,
        }
      ),
      imgLayer(
        'as14_tape',
        'Crossed Masking Tape X-Patch',
        '/images/studio-2026/nb3-27-analog-beige-masking-tape-cross.webp',
        765,
        210,
        250,
        250,
        {
          rotation: 8,
          zIndex: 7,
        }
      ),
      imgLayer(
        'as14_pin',
        'Cherry Red Pushpin Tack',
        '/images/studio-2026/nb3-27-analog-red-plastic-pushpin-tack.webp',
        150,
        225,
        165,
        165,
        {
          zIndex: 8,
        }
      ),
      imgLayer(
        'as14_clip',
        'Metallic Gold Paperclip',
        '/images/studio-2026/nb3-27-analog-gold-brass-paperclip-gem.webp',
        780,
        765,
        195,
        195,
        {
          rotation: 22,
          zIndex: 8,
        }
      ),
      txtLayer('as14_eyebrow', 'Card Header', 'URGENT STUDIO NOTICE  //  48 HOURS ONLY', 175, 382, 720, 22, '#B91C1C', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2.5,
        rotation: -3.2,
        zIndex: 6,
      }),
      txtLayer('as14_title', 'Flash Drop Headline', '40% OFF\nARCHIVE\nSAMPLES.', 175, 435, 720, 112, '#111827', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -3,
        lineHeight: 0.94,
        rotation: -3.2,
        zIndex: 6,
      }),
      txtLayer(
        'as14_code',
        'Promo Code Note',
        'CODE: HUMAN2027  —  NO CODE NEEDED FOR MEMBERS',
        180,
        785,
        680,
        22,
        '#1D4ED8',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 1.5,
          rotation: -3.2,
          zIndex: 6,
        }
      ),
      rectLayer('as14_cta', 'Bottom Stamp Pill', 170, 1065, 740, 104, '#111827', {
        rotation: 1.8,
        cornerRadius: 16,
        zIndex: 7,
      }),
      txtLayer('as14_cta_txt', 'CTA Copy', 'SHOP THE ARCHIVE BEFORE IT IS GONE ->', 190, 1102, 700, 28, '#FAF7EE', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2,
        textAlign: 'center',
        rotation: 1.8,
        zIndex: 8,
      }),
    ]),
  },
];
