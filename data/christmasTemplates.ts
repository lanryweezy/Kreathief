import type { StarterTemplate } from './templates';
import { singleArtboardState, imgLayer, txtLayer, rectLayer } from './flagshipTemplates';

const SQ = { width: 1080, height: 1080, name: 'Instagram Square (1:1)' };
const PORTRAIT = { width: 1080, height: 1350, name: 'Portrait Flyer (4:5)' };
const STORY = { width: 1080, height: 1920, name: 'Story / Reel (9:16)' };
const WIDE = { width: 1920, height: 1080, name: 'Widescreen Banner (16:9)' };

const HOL_LOCAL = '/images/studio-holiday-2027';
const hol = (slug: string): string => `${HOL_LOCAL}/${slug}.webp`;

/**
 * 6 Agency-Grade Holiday & New Year 2027 Templates
 * Powered by Kreathief's photorealistic 3D WebP holiday studio renders (`public/images/studio-holiday-2027`),
 * restrained editorial typography, luxury dark velvet / warm ivory palettes, and zero overlapping text.
 */
export const CHRISTMAS_TEMPLATES: StarterTemplate[] = [
  // 1. CORPORATE: Executive Season's Greetings (Emerald Velvet & Burnished Gold)
  {
    id: 'xmas-corp-executive-gold',
    name: "Corporate Season's Greetings (Executive Gold)",
    category: 'Christmas',
    description:
      'Editorial forest-emerald and 24K gold corporate holiday card featuring photorealistic 3D gold gift tower, brass lantern, and refined serif typography.',
    size: SQ,
    state: singleArtboardState(SQ, '#061A14', [
      rectLayer('xg-bg-grad', 'Emerald Studio Backdrop', 0, 0, 1080, 1080, '#061A14', {
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 145,
          stops: [
            { offset: 0, color: '#0A2C21' },
            { offset: 0.6, color: '#061A14' },
            { offset: 1, color: '#030E0A' },
          ],
        },
      }),
      rectLayer('xg-frame', 'Architectural Gold Border', 48, 48, 984, 984, 'transparent', {
        stroke: { enabled: true, color: '#D4AF37', width: 2 },
        opacity: 0.6,
      }),
      txtLayer('xg-brand', 'Company Wordmark', 'MERIDIAN CAPITAL PARTNERS', 96, 92, 888, 20, '#E5C158', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 7,
      }),
      rectLayer('xg-rule-top', 'Top Hairline Rule', 440, 134, 200, 2, '#D4AF37', { opacity: 0.75 }),
      imgLayer('xg-hero-gift', '3D Gold Foil Gift Tower', hol('nb3-hol-gift-tower'), 320, 162, 440, 440),
      imgLayer('xg-lantern', '3D Brass Lantern Accent', hol('nb3-hol-brass-lantern'), 96, 260, 210, 210, {
        opacity: 0.92,
      }),
      imgLayer('xg-snowflake', '3D Crystal Snowflake Accent', hol('nb3-hol-crystal-snowflake'), 774, 240, 200, 200, {
        opacity: 0.9,
      }),
      txtLayer('xg-title', 'Headline', "Season's Greetings", 80, 624, 920, 88, '#FBF8F1', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: -1,
      }),
      txtLayer(
        'xg-body',
        'Appreciation Note',
        'Thank you for your continued trust and partnership. Wishing your team a joyful holiday season and a remarkable New Year.',
        140,
        742,
        800,
        24,
        '#CBD5E1',
        {
          fontFamily: 'Inter',
          fontWeight: '400',
          textAlign: 'center',
          lineHeight: 1.5,
        }
      ),
      rectLayer('xg-rule-bot', 'Bottom Hairline Rule', 460, 878, 160, 2, '#D4AF37', { opacity: 0.7 }),
      txtLayer('xg-signoff', 'Sign-Off', 'WARM REGARDS  •  MANAGEMENT & TEAM', 120, 906, 840, 18, '#E5C158', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
      }),
    ]),
  },

  // 2. LUXURY RETAIL: Holiday Gift Box & 40% Off Campaign (4:5 Portrait)
  {
    id: 'xmas-retail-mega-sale',
    name: 'Holiday Luxury Gift Sale Flyer (4:5)',
    category: 'Christmas',
    description:
      'High-converting crimson and warm ivory luxury holiday sale poster with 3D velvet perfume gift box, ribbon parcel, and crisp editorial pricing lockup.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#1A070B', [
      rectLayer('xr-bg', 'Crimson Velvet Backdrop', 0, 0, 1080, 1350, '#1A070B', {
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 160,
          stops: [
            { offset: 0, color: '#3B0A14' },
            { offset: 0.55, color: '#1A070B' },
            { offset: 1, color: '#0C0305' },
          ],
        },
      }),
      rectLayer('xr-top-rule', 'Editorial Top Rule', 72, 72, 936, 2, '#F5D08A', { opacity: 0.65 }),
      txtLayer(
        'xr-kicker',
        'Collection Eyebrow',
        'WINTER GIFTING EDIT  •  LIMITED EDITION',
        72,
        94,
        936,
        20,
        '#F5D08A',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 6,
        }
      ),
      txtLayer('xr-headline', 'Main Offer Headline', 'THE HOLIDAY\nGIFT EDIT', 64, 142, 952, 104, '#FFFDF9', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 0.96,
      }),
      imgLayer('xr-perfume', '3D Luxury Perfume Gift', hol('nb3-hol-perfume-gift'), 275, 415, 530, 530),
      imgLayer('xr-crimson', '3D Crimson Velvet Gift', hol('nb3-hol-crimson-gift'), 52, 575, 290, 290, {
        rotation: -6,
      }),
      imgLayer('xr-gold-bag', '3D Gold Shopping Bag', hol('nb3-hol-gift-bag-gold'), 742, 560, 290, 290, {
        rotation: 6,
      }),
      rectLayer('xr-offer-card', 'Bottom Offer Strip', 72, 1018, 936, 152, '#2A0B12', {
        cornerRadius: 16,
        stroke: { enabled: true, color: '#F5D08A', width: 1.5 },
      }),
      txtLayer('xr-offer-big', 'Discount Offer', 'UP TO 40% OFF CURATED SETS', 100, 1048, 880, 36, '#FFFDF9', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 1,
      }),
      txtLayer(
        'xr-offer-sub',
        'Shipping Note',
        'COMPLIMENTARY GIFT WRAPPING  •  SAME-DAY DELIVERY',
        100,
        1112,
        880,
        19,
        '#F5D08A',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
          textAlign: 'center',
          letterSpacing: 3,
        }
      ),
      rectLayer('xr-cta-pill', 'CTA Button', 320, 1206, 440, 66, '#F5D08A', { cornerRadius: 33 }),
      txtLayer('xr-cta-txt', 'CTA Text', 'SHOP THE COLLECTION', 320, 1226, 440, 22, '#1A070B', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 3. NEW YEAR 2027: Black-Tie Champagne Gala Invitation (4:5 Portrait)
  {
    id: 'xmas-detty-december-gala',
    name: 'New Year 2027 Black-Tie Champagne Gala',
    category: 'Christmas',
    description:
      'Obsidian and champagne-gold New Year Eve gala poster featuring 3D champagne coupe tower, crystal chandelier drop, and VIP RSVP bar.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#07070A', [
      rectLayer('ny-bg', 'Obsidian Gala Backdrop', 0, 0, 1080, 1350, '#07070A', {
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#14121B' },
            { offset: 0.55, color: '#07070A' },
            { offset: 1, color: '#040406' },
          ],
        },
      }),
      imgLayer('ny-chand', '3D Crystal Chandelier', hol('nb3-ny-chandelier-drop'), 330, 0, 420, 320, {
        opacity: 0.88,
      }),
      txtLayer('ny-eyebrow', 'Gala Eyebrow', 'DEC 31  •  BLACK-TIE COUNTDOWN GALA', 80, 310, 920, 20, '#E8C670', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 6,
      }),
      txtLayer('ny-title', 'Main Headline', 'MIDNIGHT\nIN GOLD', 64, 356, 952, 118, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 0.94,
      }),
      imgLayer('ny-tower', '3D Champagne Coupe Tower', hol('nb3-ny-coupe-tower'), 300, 620, 480, 480),
      imgLayer('ny-pop', '3D Champagne Bottle Pop', hol('nb3-ny-champagne-pop'), 56, 680, 280, 280, {
        rotation: -10,
      }),
      imgLayer('ny-clock', '3D Midnight Clock', hol('nb3-ny-midnight-clock'), 744, 690, 270, 270, {
        rotation: 8,
      }),
      rectLayer('ny-rule', 'Gold Rule', 96, 1126, 888, 2, '#E8C670', { opacity: 0.65 }),
      txtLayer(
        'ny-venue',
        'Venue & Dress Code',
        'THE GRAND PAVILION  •  DOORS 9:00 PM  •  BLACK TIE',
        80,
        1154,
        920,
        21,
        '#E2E8F0',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
          textAlign: 'center',
          letterSpacing: 3,
        }
      ),
      rectLayer('ny-cta', 'RSVP Pill', 340, 1216, 400, 64, '#E8C670', { cornerRadius: 32 }),
      txtLayer('ny-cta-txt', 'RSVP Label', 'RESERVE VIP TABLE', 340, 1236, 400, 21, '#07070A', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 4. IVORY EDITORIAL: Minimalist Corporate Holiday Appreciation (Square 1:1)
  {
    id: 'xmas-corp-ivory-luxury',
    name: 'Warm Ivory Minimalist Holiday Card',
    category: 'Christmas',
    description:
      'Kinfolk-inspired warm alabaster holiday greeting featuring 3D wax-sealed letter, holiday hamper, and crisp charcoal editorial serif typography.',
    size: SQ,
    state: singleArtboardState(SQ, '#F5F0E6', [
      rectLayer('xi-border', 'Inner Editorial Frame', 52, 52, 976, 976, 'transparent', {
        stroke: { enabled: true, color: '#1C1917', width: 1.5 },
        opacity: 0.2,
      }),
      txtLayer('xi-kicker', 'Studio Name', 'ATELIER NORDIC  •  HOLIDAY 2027', 96, 96, 888, 18, '#78716C', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 6,
      }),
      txtLayer('xi-headline', 'Main Headline', 'Warm Wishes\nfor the Season', 96, 150, 888, 86, '#1C1917', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 1.04,
      }),
      imgLayer('xi-hamper', '3D Luxury Holiday Hamper', hol('nb3-hol-holiday-hamper'), 300, 386, 480, 480),
      imgLayer('xi-wax', '3D Wax Sealed Envelope', hol('nb3-hol-wax-envelope'), 86, 510, 230, 230, {
        rotation: -8,
      }),
      imgLayer('xi-candle', '3D Pillar Candles', hol('nb3-hol-pillar-candles'), 764, 510, 220, 220),
      txtLayer(
        'xi-footer',
        'Footer Note',
        'GRATEFUL FOR EVERY PROJECT WE BUILT TOGETHER THIS YEAR',
        96,
        904,
        888,
        19,
        '#44403C',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
          textAlign: 'center',
          letterSpacing: 3,
        }
      ),
      txtLayer('xi-url', 'Website', 'WWW.ATELIERNORDIC.CO', 96, 948, 888, 16, '#A8A29E', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
      }),
    ]),
  },

  // 5. HOSPITALITY: Festive Cocktail & Winter Tasting Menu (9:16 Story)
  {
    id: 'xmas-festive-cocktail-story',
    name: 'Festive Cocktails & Winter Menu Story (9:16)',
    category: 'Christmas',
    description:
      'Moody espresso-and-copper Instagram Story poster featuring 3D festive espresso martini, cranberry cocktail, and crisp tasting menu hierarchy.',
    size: STORY,
    state: singleArtboardState(STORY, '#100C0A', [
      rectLayer('xc-bg', 'Espresso Copper Backdrop', 0, 0, 1080, 1920, '#100C0A', {
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 170,
          stops: [
            { offset: 0, color: '#241711' },
            { offset: 0.55, color: '#100C0A' },
            { offset: 1, color: '#070504' },
          ],
        },
      }),
      txtLayer('xc-eyebrow', 'Lounge Tag', 'WINTER LOUNGE MENU  •  DEC 15 — JAN 05', 80, 128, 920, 22, '#D99B52', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 5,
      }),
      txtLayer('xc-title', 'Headline', 'FESTIVE\nSPIRITS', 72, 188, 936, 134, '#FFF8EE', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 0.94,
      }),
      imgLayer('xc-martini', '3D Espresso Martini', hol('nb3-hol-espresso-martini-xmas'), 210, 540, 660, 660),
      imgLayer('xc-cran', '3D Cranberry Cocktail', hol('nb3-hol-cranberry-cocktail'), 48, 860, 310, 310, {
        rotation: -6,
      }),
      imgLayer('xc-truffle', '3D Chocolate Truffles', hol('nb3-hol-chocolate-truffles'), 730, 910, 290, 290),
      rectLayer('xc-menu-box', 'Menu Highlights Box', 88, 1280, 904, 280, '#1C1410', {
        cornerRadius: 20,
        stroke: { enabled: true, color: '#D99B52', width: 1.5 },
      }),
      txtLayer(
        'xc-item-1',
        'Menu Item 1',
        'SPICED ESPRESSO MARTINI  •  CINNAMON CREMA',
        120,
        1326,
        840,
        24,
        '#FFF8EE',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2,
        }
      ),
      txtLayer('xc-item-2', 'Menu Item 2', 'RUBY CRANBERRY SPRITZ  •  ROSEMARY SMOKE', 120, 1402, 840, 24, '#F3D5A5', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      txtLayer('xc-item-3', 'Menu Item 3', 'ARTISAN TRUFFLE FLIGHT  •  DARK CACAO', 120, 1478, 840, 24, '#D99B52', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      rectLayer('xc-cta', 'CTA Pill', 280, 1630, 520, 76, '#D99B52', { cornerRadius: 38 }),
      txtLayer('xc-cta-txt', 'CTA Label', 'BOOK YOUR TABLE TONIGHT', 280, 1654, 520, 24, '#100C0A', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 6. LINKEDIN / WEB BANNER: Widescreen Corporate Holiday Header (16:9)
  {
    id: 'xmas-corp-linkedin-banner',
    name: 'Corporate Holiday LinkedIn & Web Banner (16:9)',
    category: 'Christmas',
    description:
      'Ultra-clean obsidian and gold widescreen company header featuring 3D obsidian gift cube, crystal reindeer, and modern typographic lockup.',
    size: WIDE,
    state: singleArtboardState(WIDE, '#090B10', [
      rectLayer('xw-bg', 'Obsidian Slate Gradient', 0, 0, 1920, 1080, '#090B10', {
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 120,
          stops: [
            { offset: 0, color: '#090B10' },
            { offset: 0.65, color: '#111521' },
            { offset: 1, color: '#1B1814' },
          ],
        },
      }),
      rectLayer('xw-rule', 'Vertical Gold Accent', 120, 220, 5, 640, '#E5C158'),
      txtLayer('xw-eyebrow', 'Brand Tag', 'HAPPY HOLIDAYS  •  2026 — 2027', 164, 232, 920, 24, '#E5C158', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'left',
        letterSpacing: 6,
      }),
      txtLayer('xw-title', 'Main Headline', 'Wishing You a\nBrilliant New Year.', 164, 298, 960, 112, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'left',
        lineHeight: 1.04,
      }),
      txtLayer(
        'xw-body',
        'Company Message',
        'Thank you to our clients, builders, and partners worldwide for an unforgettable year.',
        164,
        590,
        820,
        30,
        '#CBD5E1',
        {
          fontFamily: 'Inter',
          fontWeight: '400',
          textAlign: 'left',
          lineHeight: 1.45,
        }
      ),
      rectLayer('xw-cta', 'CTA Pill', 164, 738, 340, 68, '#FFFFFF', { cornerRadius: 34 }),
      txtLayer('xw-cta-txt', 'CTA Label', 'OUR 2027 ROADMAP', 164, 759, 340, 22, '#090B10', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      imgLayer('xw-gift', '3D Obsidian Gift Box', hol('nb3-hol-obsidian-gift'), 1120, 240, 580, 580),
      imgLayer('xw-reindeer', '3D Crystal Reindeer', hol('nb3-hol-crystal-reindeer'), 1450, 140, 380, 380, {
        opacity: 0.94,
      }),
    ]),
  },
];
