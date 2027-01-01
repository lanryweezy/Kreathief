import { CanvasSize } from '../types';
import type { StarterTemplate } from './templates';
import { NEW_YEAR_2027_VECTOR_PACKS } from '../constants/newYear2027VectorPack';
import {
  singleArtboardState,
  imgLayer,
  txtLayer,
  rectLayer,
  fullBleedTextureUrl,
  svgDataUrl,
} from './flagshipTemplates';

const SQUARE: CanvasSize = { width: 1080, height: 1080, name: 'Square (1:1)' };
const PORTRAIT: CanvasSize = { width: 1080, height: 1350, name: 'Portrait (4:5)' };
const STORY: CanvasSize = { width: 1080, height: 1920, name: 'Story / Reel (9:16)' };

function radialGlowUrl(color: string, peakOpacity = 0.58): string {
  const safe = Math.max(0.05, Math.min(1, peakOpacity));
  const mid = +(safe * 0.46).toFixed(3);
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
  opacity = 0.5,
  zIndex = 1
) {
  return imgLayer(id, name, radialGlowUrl(color, opacity), x, y, size, size, {
    opacity: 1,
    zIndex,
  });
}

function nySvgUrl(assetId: string): string {
  for (const pack of NEW_YEAR_2027_VECTOR_PACKS) {
    const found = pack.items.find((i) => i.id === assetId);
    if (found) {
      return svgDataUrl(found.svgData);
    }
  }
  return '';
}

/**
 * 20 Commercial, Studio-Grade, 100% Native Editable "Happy New Year 2027" Templates.
 * Built as a unified Creative Asset Universe:
 * - Native live text layers (editable copy, fonts, tracking, colors)
 * - Native editable shapes & frames
 * - Reusable SVG vector elements from `NEW_YEAR_2027_VECTOR_PACKS`
 * - Procedural 2027 textures from `textureOverlayEngine.ts`
 * - Independently movable NB3 2027 transparent cutouts (`nb3-27-ny-*.webp`)
 */
export const NEW_YEAR_2027_TEMPLATES: StarterTemplate[] = [
  // 1. PLAYFUL POP 2027 LAB — Canary Yellow + Electric Cobalt + Thick Outlines (Square)
  {
    id: 'ny27-playful-pop-yellow-cobalt',
    name: 'Pop Lab 2027 — Electric Yellow & Cobalt',
    category: 'New Year 2027',
    description:
      'Rebellious celebratory pop studio graphic with oversized yellow-cobalt 2027 lettering, smiley shutter mascot, and thick graphic outlines.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#1D4ED8', [
      imgLayer(
        'ny1_ht',
        'Pop Cobalt-Yellow Halftone',
        fullBleedTextureUrl('cobaltYellowHalftone2027', 1080, 1080),
        0,
        0,
        1080,
        1080,
        {
          opacity: 0.24,
          blendMode: 'overlay',
          zIndex: 2,
        }
      ),
      imgLayer('ny1_check', 'Checkered Top Strip', nySvgUrl('ny27-svg-checkered-strip-frame'), 0, 0, 1080, 92, {
        zIndex: 3,
      }),
      rectLayer('ny1_card_shadow', 'Ink Offset Card', 74, 134, 948, 868, '#09090B', { cornerRadius: 30, zIndex: 3 }),
      rectLayer('ny1_card', 'Electric Cobalt Stage', 58, 118, 948, 868, '#2563EB', {
        cornerRadius: 30,
        stroke: { enabled: true, color: '#09090B', width: 7 },
        zIndex: 4,
      }),
      imgLayer('ny1_burst', 'Pop Comic Burst SVG', nySvgUrl('ny27-svg-pop-comic-burst'), 690, 145, 290, 290, {
        rotation: 10,
        zIndex: 5,
      }),
      txtLayer('ny1_top', 'Greeting Eyebrow', 'HAPPY NEW YEAR  •  HELLO FRESH ENERGY', 96, 152, 640, 24, '#FEF08A', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 6,
      }),
      imgLayer(
        'ny1_hero_type',
        'Pop Yellow & Cobalt 2027 Sculpture',
        '/images/studio-2026/nb3-27-ny-pop-yellow-cobalt-2027.webp',
        80,
        195,
        650,
        440,
        {
          rotation: -3,
          zIndex: 7,
        }
      ),
      imgLayer(
        'ny1_mascot',
        'Smiley Shutter-Shades Mascot',
        '/images/studio-2026/nb3-27-ny-smiley-shutter-mascot.webp',
        565,
        420,
        425,
        425,
        {
          rotation: 5,
          zIndex: 8,
        }
      ),
      imgLayer(
        'ny1_popper',
        'Party Popper Character',
        '/images/studio-2026/nb3-27-ny-party-popper-character.webp',
        76,
        560,
        270,
        270,
        {
          rotation: -8,
          zIndex: 7,
        }
      ),
      rectLayer('ny1_pill', 'Yellow Statement Pill', 96, 845, 535, 92, '#FACC15', {
        cornerRadius: 46,
        stroke: { enabled: true, color: '#09090B', width: 6 },
        zIndex: 8,
      }),
      txtLayer('ny1_cta', 'Celebration Line', 'MAKE 2027 LOUDER!', 116, 872, 495, 40, '#09090B', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 3,
        textAlign: 'center',
        zIndex: 9,
      }),
    ]),
  },

  // 2. ART DECO MIDNIGHT LUXURY — Obsidian & 24K Gold (Portrait 4:5)
  {
    id: 'ny27-artdeco-obsidian-gold',
    name: 'Art Deco Midnight Luxury — 24K Gold Gala',
    category: 'New Year 2027',
    description:
      'Obsidian black and 24K gold Art Deco geometric frame with sculpted gold 2027 numerals, clinking crystal flutes, and champagne dust.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#08080A', [
      radialGlowLayer('ny2_glow1', 'Champagne Center Glow', 160, 240, 760, '#D4AF37', 0.42, 1),
      imgLayer(
        'ny2_deco_pat',
        'Art Deco Gold Fan Pattern',
        fullBleedTextureUrl('artDecoGoldLines', 1080, 1350),
        0,
        0,
        1080,
        1350,
        {
          opacity: 0.2,
          blendMode: 'screen',
          zIndex: 2,
        }
      ),
      imgLayer(
        'ny2_dust',
        'Champagne Gold Dust',
        fullBleedTextureUrl('champagneGoldDust', 1080, 1350),
        0,
        0,
        1080,
        1350,
        {
          opacity: 0.5,
          blendMode: 'screen',
          zIndex: 3,
        }
      ),
      imgLayer('ny2_frame', 'Art Deco Gold Frame SVG', nySvgUrl('ny27-svg-artdeco-frame'), 44, 44, 992, 1262, {
        zIndex: 4,
      }),
      txtLayer('ny2_kicker', 'Luxury Header', 'WISHING YOU A BRILLIANT NEW YEAR', 110, 118, 860, 22, '#FDE68A', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 7,
        textAlign: 'center',
        zIndex: 6,
      }),
      imgLayer(
        'ny2_num',
        '24K Gold Art Deco 2027',
        '/images/studio-2026/nb3-27-ny-artdeco-gold-numerals-2027.webp',
        140,
        165,
        800,
        420,
        {
          zIndex: 6,
        }
      ),
      imgLayer('ny2_div', 'Gold Diamond Divider SVG', nySvgUrl('ny27-svg-gold-divider-diamond'), 210, 560, 660, 54, {
        zIndex: 6,
      }),
      imgLayer(
        'ny2_flutes',
        'Clinking Crystal Champagne Flutes',
        '/images/studio-2026/nb3-27-ny-crystal-champagne-flutes-toast.webp',
        250,
        615,
        580,
        510,
        {
          zIndex: 7,
        }
      ),
      txtLayer('ny2_title', 'Editorial Greeting', 'HAPPY NEW YEAR', 110, 1112, 860, 64, '#FFFFFF', {
        fontFamily: 'Cormorant Garamond',
        fontWeight: '700',
        letterSpacing: 10,
        textAlign: 'center',
        zIndex: 8,
      }),
      txtLayer(
        'ny2_sub',
        'Brand Signature',
        'PROSPERITY  •  CLARITY  •  TIMELESS CRAFT',
        110,
        1200,
        860,
        18,
        '#D4AF37',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '600',
          letterSpacing: 4,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 3. SWISS MUSEUM POSTER 2027 — Warm Gallery Paper (Portrait 4:5)
  {
    id: 'ny27-swiss-editorial-minimal',
    name: 'Swiss Museum Poster — 2027 Edition',
    category: 'New Year 2027',
    description:
      'High-craft Swiss International Style poster with giant cropped typography, registration crop frame, and JAN 01 optical glass cube.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#F5F2EA', [
      imgLayer(
        'ny3_paper',
        'Uncoated Cotton Paper Grain',
        fullBleedTextureUrl('paperGrain', 1080, 1350),
        0,
        0,
        1080,
        1350,
        {
          opacity: 0.25,
          blendMode: 'multiply',
          zIndex: 2,
        }
      ),
      imgLayer('ny3_frame', 'Swiss Registration Frame', nySvgUrl('ny27-svg-swiss-crop-frame'), 42, 42, 996, 1266, {
        zIndex: 3,
      }),
      txtLayer(
        'ny3_eyebrow',
        'Catalog Reference',
        'NO. 01 / 365   —   INTERNATIONAL STUDIO GREETING',
        96,
        110,
        888,
        18,
        '#1D4ED8',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          zIndex: 5,
        }
      ),
      txtLayer('ny3_big', 'Monumental Swiss Headline', '2027', 74, 148, 932, 310, '#111827', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -14,
        lineHeight: 0.9,
        zIndex: 5,
      }),
      rectLayer('ny3_rule', 'Swiss Red Accent Rule', 96, 470, 888, 4, '#EF4444', { zIndex: 5 }),
      txtLayer(
        'ny3_left',
        'Left Editorial Column',
        'NEW YEAR.\nNEW SYSTEMS.\nBETTER TASTE.',
        96,
        518,
        420,
        48,
        '#111827',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '800',
          letterSpacing: -1.5,
          lineHeight: 1.15,
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny3_cube',
        'Dichroic Optical-Glass JAN 01 Cube',
        '/images/studio-2026/nb3-27-ny-dichroic-glass-jan01-cube.webp',
        525,
        505,
        455,
        455,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny3_stamp',
        'Crimson 2027 Rubber Stamp',
        '/images/studio-2026/nb3-27-ny-crimson-2027-rubber-stamp.webp',
        100,
        915,
        250,
        250,
        {
          rotation: -11,
          zIndex: 7,
        }
      ),
      txtLayer(
        'ny3_foot',
        'Bottom Studio Note',
        'DESIGNED WITH INTENTION  •  JANUARY 1, 2027',
        96,
        1212,
        888,
        20,
        '#374151',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'right',
          zIndex: 7,
        }
      ),
    ]),
  },

  // 4. CROSSOVER NIGHT 2027 — Church & Ministry (Square)
  {
    id: 'ny27-church-crossover-glory',
    name: 'Crossover Night 2027 — Church & Ministry',
    category: 'New Year 2027',
    description:
      'Cathedral navy and 24K gold Crossover Service flyer featuring sculpted dove of peace, gold arch frame, fanfare trumpet, and live service details.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#0B1124', [
      radialGlowLayer('ny4_glow1', 'Sanctuary Gold Halo', 150, 80, 780, '#F59E0B', 0.52, 1),
      imgLayer(
        'ny4_dust',
        'Golden Light Particles',
        fullBleedTextureUrl('champagneGoldDust', 1080, 1080),
        0,
        0,
        1080,
        1080,
        {
          opacity: 0.48,
          blendMode: 'screen',
          zIndex: 2,
        }
      ),
      imgLayer('ny4_arch', 'Cathedral Gold Arch SVG', nySvgUrl('ny27-svg-crossover-arch-frame'), 90, 40, 900, 1000, {
        zIndex: 3,
      }),
      txtLayer('ny4_church', 'Ministry Name', 'GRACE TABERNACLE PRESENTS', 140, 118, 800, 20, '#FDE68A', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 7,
        textAlign: 'center',
        zIndex: 6,
      }),
      txtLayer('ny4_title', 'Crossover Headline', 'CROSSOVER\nINTO 2027', 110, 158, 860, 106, '#FFFFFF', {
        fontFamily: 'Cinzel',
        fontWeight: '900',
        letterSpacing: 4,
        lineHeight: 0.98,
        textAlign: 'center',
        zIndex: 6,
      }),
      imgLayer(
        'ny4_dove',
        'White & Gold Dove of Peace',
        '/images/studio-2026/nb3-27-ny-white-gold-dove-peace.webp',
        270,
        360,
        540,
        440,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny4_trumpet',
        'Royal Fanfare Trumpet',
        '/images/studio-2026/nb3-27-ny-brass-royal-fanfare-trumpet.webp',
        92,
        650,
        240,
        240,
        {
          rotation: -14,
          zIndex: 7,
        }
      ),
      rectLayer('ny4_info_bar', 'Service Details Band', 148, 845, 784, 146, '#131C3A', {
        cornerRadius: 16,
        stroke: { enabled: true, color: '#D4AF37', width: 2 },
        opacity: 0.92,
        zIndex: 7,
      }),
      txtLayer('ny4_theme', 'Prophetic Theme', 'OUR YEAR OF GREATER LIGHT & OPEN DOORS', 168, 870, 744, 24, '#FACC15', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        letterSpacing: 2.5,
        textAlign: 'center',
        zIndex: 8,
      }),
      txtLayer(
        'ny4_schedule',
        'Time & Venue',
        'DEC 31 • 9:00 PM TILL DAWN  |  MAIN AUDITORIUM, LEKKI',
        168,
        922,
        744,
        20,
        '#F8FAFC',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '600',
          letterSpacing: 1.5,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 5. LAGOS MIDNIGHT COUNTDOWN PARTY — Afrobeats Nightlife (Portrait 4:5)
  {
    id: 'ny27-lagos-detty-december-nyt',
    name: 'Lagos Midnight Countdown — Afrobeats NYE',
    category: 'New Year 2027',
    description:
      'High-energy Lagos Detty December NYE nightlife flyer with fireworks burst, mirror disco ball, talking drum, Ankara fan, and VIP table CTA.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#0D061A', [
      radialGlowLayer('ny5_glow1', 'Hot Magenta Pulse', 80, 120, 860, '#D946EF', 0.45, 1),
      radialGlowLayer('ny5_glow2', 'Lagos Gold Burst', 260, 460, 760, '#F59E0B', 0.46, 1),
      imgLayer(
        'ny5_fw',
        'Gold & Cobalt Firework Burst',
        '/images/studio-2026/nb3-27-ny-gold-cobalt-firework-burst.webp',
        560,
        30,
        480,
        480,
        {
          zIndex: 3,
        }
      ),
      txtLayer(
        'ny5_eyebrow',
        'Nightlife Promoter',
        'EKO NIGHTS  //  DETTY DECEMBER FINALE',
        64,
        60,
        952,
        22,
        '#FDE047',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 4,
          textAlign: 'center',
          zIndex: 6,
        }
      ),
      txtLayer('ny5_title', 'Party Title', 'MIDNIGHT\nIN LAGOS', 44, 108, 992, 146, '#FFFFFF', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 4,
        lineHeight: 0.92,
        textAlign: 'center',
        zIndex: 6,
      }),
      imgLayer(
        'ny5_disco',
        'Mirror Disco Ball',
        '/images/studio-2026/nb3-27-ny-chrome-gold-disco-ball.webp',
        270,
        395,
        540,
        540,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny5_drum',
        'Mahogany Talking Drum',
        '/images/studio-2026/nb3-27-ny-mahogany-gold-talking-drum.webp',
        52,
        745,
        310,
        310,
        {
          rotation: -12,
          zIndex: 7,
        }
      ),
      imgLayer(
        'ny5_fan',
        'Cobalt & Gold Ankara Fan',
        '/images/studio-2026/nb3-27-ny-ankara-cobalt-gold-fan.webp',
        725,
        730,
        300,
        300,
        {
          rotation: 12,
          zIndex: 7,
        }
      ),
      imgLayer('ny5_ticker', '00:00 Countdown Ticker SVG', nySvgUrl('ny27-svg-countdown-ticker'), 210, 980, 660, 145, {
        zIndex: 8,
      }),
      rectLayer('ny5_cta', 'VIP Table Bar', 120, 1170, 840, 108, '#FACC15', { cornerRadius: 54, zIndex: 8 }),
      txtLayer(
        'ny5_cta_txt',
        'VIP Info',
        'DEC 31  •  VICTORIA ISLAND  •  RSVP VIP TABLES',
        140,
        1208,
        800,
        28,
        '#09090B',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '900',
          letterSpacing: 2.5,
          textAlign: 'center',
          zIndex: 9,
        }
      ),
    ]),
  },

  // 6. Y2K LIQUID CHROME NEW ERA 27 (Square)
  {
    id: 'ny27-y2k-liquid-chrome-era',
    name: 'Y2K Liquid Chrome — NEW ERA 2027',
    category: 'New Year 2027',
    description:
      'Futuristic cyber-midnight poster pairing liquid-chrome foil balloon 2027, molten chrome starburst crown, and orbital nova vector.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#070A16', [
      radialGlowLayer('ny6_glow1', 'Electric Cyan Halo', 140, 120, 800, '#06B6D4', 0.45, 1),
      radialGlowLayer('ny6_glow2', 'Violet Edge', 420, 440, 600, '#8B5CF6', 0.4, 1),
      imgLayer('ny6_orbit', 'Orbital Saturn Star Nova SVG', nySvgUrl('ny27-svg-orbital-nova'), 640, 56, 360, 360, {
        opacity: 0.72,
        zIndex: 3,
      }),
      txtLayer('ny6_top', 'Editable Header', 'HAPPY NEW YEAR  //  EDITION 27', 72, 54, 936, 22, '#7DD3FC', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 6,
        textAlign: 'center',
        zIndex: 6,
      }),
      imgLayer(
        'ny6_crown',
        'Molten Chrome Starburst Crown',
        '/images/studio-2026/nb3-27-ny-molten-chrome-starburst-crown.webp',
        320,
        96,
        440,
        340,
        {
          zIndex: 5,
        }
      ),
      imgLayer(
        'ny6_chrome27',
        'Liquid Chrome Foil Balloon 2027',
        '/images/studio-2026/nb3-27-ny-chrome-foil-balloon-2027.webp',
        80,
        340,
        920,
        460,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny6_ribbon',
        '3D Gold & Cobalt NEW ERA Ribbon',
        '/images/studio-2026/nb3-27-ny-new-era-gold-ribbon-3d.webp',
        240,
        745,
        600,
        200,
        {
          zIndex: 7,
        }
      ),
      txtLayer(
        'ny6_foot',
        'Cyber Subtitle',
        'SYSTEM REBOOT  //  01.01.2027  //  WELCOME TO THE FUTURE',
        72,
        976,
        936,
        20,
        '#BAE6FD',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3.5,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 7. DTC E-COMMERCE NEW YEAR FLASH SALE (Portrait 4:5)
  {
    id: 'ny27-dtc-new-year-flash-sale',
    name: 'DTC New Year 27% OFF — E-Commerce Ad',
    category: 'New Year 2027',
    description:
      'High-converting DTC promo card with tactile paper scrap, masking tape, 27% OFF vector seal, and editable discount code CTA.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#FAF7EE', [
      imgLayer('ny7_paper', 'Cotton Paper Grain', fullBleedTextureUrl('paperGrain', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.25,
        blendMode: 'multiply',
        zIndex: 2,
      }),
      rectLayer('ny7_topbar', 'Cobalt Promo Banner', 0, 0, 1080, 86, '#1D4ED8', { zIndex: 4 }),
      txtLayer(
        'ny7_top_txt',
        'Urgency Strip',
        'NEW YEAR ARCHIVE EVENT  •  ENDS JANUARY 3RD  •  FREE SHIPPING',
        40,
        28,
        1000,
        20,
        '#FFFFFF',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 5,
        }
      ),
      txtLayer('ny7_title', 'Sale Headline', 'START 2027\nUPGRADED.', 72, 136, 720, 128, '#09090B', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -4,
        lineHeight: 0.94,
        zIndex: 5,
      }),
      imgLayer('ny7_badge', '27% OFF Promo Badge SVG', nySvgUrl('ny27-svg-27-off-promo-star'), 735, 132, 275, 275, {
        rotation: 10,
        zIndex: 7,
      }),
      rectLayer('ny7_stage', 'Product Drop Frame', 72, 430, 936, 590, '#111827', { cornerRadius: 28, zIndex: 4 }),
      imgLayer(
        'ny7_tape',
        'Cream Masking Tape Strip',
        '/images/studio-2026/nb3-27-analog-cream-masking-tape-long.webp',
        360,
        392,
        360,
        118,
        {
          rotation: -2,
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny7_hero',
        'Pop-Art 2027 Hero Burst',
        '/images/studio-2026/nb3-27-ny-pop-art-2027-badge-burst.webp',
        215,
        485,
        650,
        480,
        {
          zIndex: 6,
        }
      ),
      rectLayer('ny7_cta', 'Primary Shop CTA', 72, 1075, 936, 124, '#FACC15', {
        cornerRadius: 20,
        stroke: { enabled: true, color: '#09090B', width: 5 },
        zIndex: 7,
      }),
      txtLayer(
        'ny7_cta_txt',
        'Discount Code CTA',
        'USE CODE: HELLO2027  —  SHOP NOW ->',
        92,
        1118,
        896,
        36,
        '#09090B',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '900',
          letterSpacing: 2,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
      txtLayer(
        'ny7_note',
        'Fine Print',
        'DROP YOUR PRODUCT PHOTO ON THE DARK STAGE LAYER TO CUSTOMIZE IN 5 SECONDS',
        72,
        1242,
        936,
        16,
        '#52525B',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '600',
          letterSpacing: 1.5,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 8. CREATIVE AGENCY / CORPORATE CLIENT THANK YOU CARD (Square)
  {
    id: 'ny27-agency-client-thank-you',
    name: 'Executive Client Greeting — Emerald & Gold',
    category: 'New Year 2027',
    description:
      'Refined emerald and ivory B2B / agency New Year card with velvet gold-seal envelope, golden laurel wreath, and dignified serif copy.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#062620', [
      radialGlowLayer('ny8_glow', 'Emerald Warmth', 160, 120, 760, '#10B981', 0.34, 1),
      rectLayer('ny8_card', 'Ivory Letterpress Card', 62, 62, 956, 956, '#FAF6EC', {
        cornerRadius: 12,
        stroke: { enabled: true, color: '#D4AF37', width: 3 },
        zIndex: 3,
      }),
      imgLayer('ny8_laurel', 'Golden Laurel 2027 SVG', nySvgUrl('ny27-svg-laurel-2027'), 330, 96, 420, 260, {
        zIndex: 5,
      }),
      txtLayer('ny8_title', 'Executive Greeting', 'THANK YOU FOR\nBUILDING WITH US.', 120, 368, 840, 68, '#062620', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: -1,
        lineHeight: 1.08,
        textAlign: 'center',
        zIndex: 6,
      }),
      txtLayer(
        'ny8_body',
        'Client Message',
        'Wishing your team bold breakthroughs, lasting partnerships,\nand remarkable creative milestones throughout 2027.',
        140,
        540,
        800,
        26,
        '#374151',
        {
          fontFamily: 'Inter',
          fontWeight: '500',
          lineHeight: 1.55,
          textAlign: 'center',
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny8_env',
        'Velvet VIP Wax Envelope',
        '/images/studio-2026/nb3-27-ny-velvet-vip-wax-envelope.webp',
        345,
        650,
        390,
        260,
        {
          rotation: -3,
          zIndex: 6,
        }
      ),
      txtLayer(
        'ny8_sig',
        'Company Signoff',
        'WARM REGARDS  —  THE STUDIO LEADERSHIP TEAM',
        120,
        940,
        840,
        18,
        '#064E3B',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3.5,
          textAlign: 'center',
          zIndex: 7,
        }
      ),
    ]),
  },

  // 9. RISOGRAPH ANTI-SLOP 2027 ZINE POSTER (Portrait 4:5)
  {
    id: 'ny27-riso-anti-slop-zine',
    name: 'Risograph Anti-Slop 2027 — Print Zine',
    category: 'New Year 2027',
    description:
      'Two-plate cobalt and yellow risograph firework burst, misregistered Syne typography, hand-cut 2027 ticket, and ransom 27! sticker.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#F7F4EA', [
      imgLayer(
        'ny9_riso',
        'Risograph Halftone Texture',
        fullBleedTextureUrl('risoHalftone', 1080, 1350),
        0,
        0,
        1080,
        1350,
        {
          opacity: 0.22,
          blendMode: 'multiply',
          zIndex: 2,
        }
      ),
      txtLayer(
        'ny9_meta',
        'Riso Ink Plate Info',
        '2-COLOR RISOGRAPH  //  COBALT + CANARY  //  JAN 01',
        68,
        56,
        944,
        20,
        '#1D4ED8',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          zIndex: 5,
        }
      ),
      txtLayer('ny9_title', 'Misregistered Zine Title', 'HAPPY\nNEW\nYEAR.', 64, 104, 952, 146, '#1D4ED8', {
        fontFamily: 'Syne',
        fontWeight: '900',
        letterSpacing: -5,
        lineHeight: 0.88,
        rotation: -1.2,
        shadow: { enabled: true, color: 'rgba(239, 68, 68, 0.82)', blur: 0, offsetX: 6, offsetY: 5 },
        zIndex: 6,
      }),
      imgLayer(
        'ny9_fw',
        'Risograph Cobalt & Yellow Firework',
        '/images/studio-2026/nb3-27-ny-riso-cobalt-yellow-firework.webp',
        520,
        420,
        510,
        510,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny9_27',
        'Hand-Cut Ransom 27! Sticker',
        '/images/studio-2026/nb3-27-ny-ransom-collage-27-sticker.webp',
        68,
        600,
        440,
        410,
        {
          rotation: -7,
          zIndex: 7,
        }
      ),
      imgLayer(
        'ny9_ticket',
        'Vintage Perforated 2027 Ticket',
        '/images/studio-2026/nb3-27-ny-perforated-paper-ticket-2027.webp',
        520,
        920,
        480,
        290,
        {
          rotation: 4,
          zIndex: 7,
        }
      ),
      txtLayer(
        'ny9_foot',
        'Anti-Slop Line',
        'NO BORING TEMPLATES IN 2027  —  CREATE WITH HUMAN TASTE',
        68,
        1245,
        944,
        20,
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

  // 10. STREETWEAR BRAND CHAPTER 27 DROP (Square)
  {
    id: 'ny27-streetwear-chapter-27',
    name: 'Streetwear Chapter 27 — Acid & Obsidian',
    category: 'New Year 2027',
    description:
      'Brutalist streetwear New Year lookbook card combining acid-lime 2027 stencil vector, chenille varsity 27 patch, and holographic VIP wristband.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#09090B', [
      imgLayer('ny10_grain', '35mm Gritty Film Grain', fullBleedTextureUrl('filmGrain', 1080, 1080), 0, 0, 1080, 1080, {
        opacity: 0.32,
        blendMode: 'overlay',
        zIndex: 2,
      }),
      imgLayer('ny10_acid', 'Acid Lime 2027 Stencil SVG', nySvgUrl('ny27-svg-neon-glow-2027'), 160, 62, 760, 260, {
        zIndex: 5,
      }),
      imgLayer(
        'ny10_patch',
        'Varsity Chenille 27 Patch',
        '/images/studio-2026/nb3-27-ny-varsity-chenille-patch-27.webp',
        95,
        355,
        440,
        440,
        {
          rotation: -6,
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny10_band',
        'Holographic VIP Wristband',
        '/images/studio-2026/nb3-27-ny-holographic-vip-wristband.webp',
        525,
        380,
        465,
        395,
        {
          rotation: 8,
          zIndex: 6,
        }
      ),
      txtLayer('ny10_title', 'Drop Headline', 'CHAPTER 27  //  NEW SEASON', 64, 830, 952, 68, '#A3E635', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 4,
        textAlign: 'center',
        zIndex: 7,
      }),
      txtLayer(
        'ny10_sub',
        'Drop Details',
        'HEAVYWEIGHT CAPSULE RELEASES JAN 01  •  WORLDWIDE SHIPPING',
        64,
        932,
        952,
        20,
        '#E4E4E7',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 7,
        }
      ),
    ]),
  },

  // 11. 9:16 VERTICAL MIDNIGHT COUNTDOWN STORY / REEL
  {
    id: 'ny27-9x16-countdown-story',
    name: '9:16 Midnight Countdown — Story & Reel',
    category: 'New Year 2027',
    description:
      'Safe-zone verified 9:16 Instagram/TikTok/WhatsApp countdown graphic with 00:00 split-flap clock, popped champagne splash, and sparkler wand.',
    size: STORY,
    state: singleArtboardState(STORY, '#080B14', [
      radialGlowLayer('ny11_glow1', 'Golden Burst Center', 140, 420, 800, '#FACC15', 0.45, 1),
      imgLayer(
        'ny11_bokeh',
        'Midnight Confetti Bokeh',
        fullBleedTextureUrl('midnightConfettiBokeh', 1080, 1920),
        0,
        0,
        1080,
        1920,
        {
          opacity: 0.4,
          blendMode: 'screen',
          zIndex: 2,
        }
      ),
      txtLayer('ny11_kicker', 'Safe-Zone Top Tag', 'IT IS OFFICIAL  //  01.01.2027', 96, 250, 888, 24, '#FDE047', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 5,
        textAlign: 'center',
        zIndex: 6,
      }),
      txtLayer('ny11_title', 'Vertical Hero Title', 'HAPPY\nNEW YEAR\n2027', 72, 310, 936, 138, '#FFFFFF', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 4,
        lineHeight: 0.94,
        textAlign: 'center',
        zIndex: 6,
      }),
      imgLayer(
        'ny11_clock',
        'Split-Flap 00:00 Clock',
        '/images/studio-2026/nb3-27-ny-flip-clock-midnight-0000.webp',
        190,
        770,
        700,
        420,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny11_splash',
        'Popped Cork & Golden Splash',
        '/images/studio-2026/nb3-27-ny-popped-cork-golden-splash.webp',
        560,
        1110,
        440,
        440,
        {
          rotation: 8,
          zIndex: 7,
        }
      ),
      imgLayer(
        'ny11_spark',
        'Golden Star Sparkler Wand',
        '/images/studio-2026/nb3-27-ny-silver-golden-sparkler-wand.webp',
        80,
        1120,
        420,
        420,
        {
          rotation: -14,
          zIndex: 7,
        }
      ),
      rectLayer('ny11_cta', 'Bottom Safe-Zone Pill', 170, 1525, 740, 98, '#FACC15', { cornerRadius: 49, zIndex: 8 }),
      txtLayer(
        'ny11_cta_txt',
        'Shareable Story Prompt',
        'CHEERS TO OUR BIGGEST YEAR YET',
        190,
        1558,
        700,
        28,
        '#09090B',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '900',
          letterSpacing: 2,
          textAlign: 'center',
          zIndex: 9,
        }
      ),
    ]),
  },

  // 12. 9:16 AESTHETIC 2027 VISION & MANIFESTATION STORY
  {
    id: 'ny27-9x16-resolutions-vision-story',
    name: '9:16 Vision & Goals 2027 — Aesthetic Story',
    category: 'New Year 2027',
    description:
      'Ethereal 9:16 New Year resolutions checklist with iridescent dichroic glass 2027, frosted star hourglass, and editable goal slots.',
    size: STORY,
    state: singleArtboardState(STORY, '#100E24', [
      radialGlowLayer('ny12_glow1', 'Opal Lavender Dawn', 140, 220, 820, '#C084FC', 0.45, 1),
      radialGlowLayer('ny12_glow2', 'Soft Cyan Horizon', 160, 1080, 780, '#38BDF8', 0.36, 1),
      txtLayer('ny12_top', 'Story Header', 'MY 2027 INTENTIONS  •  TAP TO EDIT', 96, 240, 888, 22, '#E9D5FF', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 4,
        textAlign: 'center',
        zIndex: 5,
      }),
      imgLayer(
        'ny12_glass27',
        'Iridescent Dichroic Glass 2027',
        '/images/studio-2026/nb3-27-ny-dichroic-glass-2027.webp',
        120,
        295,
        840,
        420,
        {
          zIndex: 6,
        }
      ),
      rectLayer('ny12_box', 'Goals Checklist Card', 96, 755, 888, 690, '#1A1638', {
        cornerRadius: 28,
        opacity: 0.88,
        stroke: { enabled: true, color: '#C084FC', width: 2 },
        zIndex: 5,
      }),
      txtLayer(
        'ny12_list',
        'Editable Goals Checklist',
        '01.  SHIP BOLD WORK EVERY WEEK\n\n02.  PROTECT PEACE & DEEP FOCUS\n\n03.  BUILD MEANINGFUL WEALTH\n\n04.  TRAVEL TO TWO NEW CITIES\n\n05.  CREATE MORE THAN I CONSUME',
        150,
        835,
        780,
        34,
        '#FAF5FF',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '700',
          lineHeight: 1.5,
          zIndex: 7,
        }
      ),
      imgLayer(
        'ny12_hour',
        'Frosted Glass Star Hourglass',
        '/images/studio-2026/nb3-27-ny-frosted-glass-star-hourglass.webp',
        685,
        1280,
        310,
        360,
        {
          rotation: 8,
          zIndex: 8,
        }
      ),
      txtLayer('ny12_foot', 'Bottom Signoff', 'DAY 01 OF 365  —  WATCH THIS SPACE', 96, 1560, 620, 22, '#7DD3FC', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 7,
      }),
    ]),
  },

  // 13. FINE DINING & NYE GALA DINNER INVITE (Portrait 4:5)
  {
    id: 'ny27-restaurant-nye-gala-menu',
    name: 'NYE Black-Tie Gala Menu — Burgundy & Gold',
    category: 'New Year 2027',
    description:
      'Warm burgundy velvet gala dinner invite with matte-black champagne bottle, brass taper candle, and editable 3-course menu.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#230710', [
      radialGlowLayer('ny13_glow', 'Candlelight Glow', 200, 180, 720, '#F59E0B', 0.36, 1),
      imgLayer('ny13_frame', 'Art Deco Gold Frame SVG', nySvgUrl('ny27-svg-artdeco-frame'), 46, 46, 988, 1258, {
        zIndex: 3,
      }),
      txtLayer('ny13_host', 'Restaurant Header', 'MAISON NOIR  •  NEW YEAR EVE GALA', 100, 118, 880, 20, '#FDE68A', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 7,
        textAlign: 'center',
        zIndex: 6,
      }),
      txtLayer('ny13_title', 'Gala Headline', 'MIDNIGHT\nSUPPER 2027', 96, 162, 888, 108, '#FFF1F2', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: 2,
        lineHeight: 0.98,
        textAlign: 'center',
        zIndex: 6,
      }),
      imgLayer(
        'ny13_bottle',
        'Matte-Black Gold Champagne Bottle',
        '/images/studio-2026/nb3-27-ny-matte-black-gold-champagne.webp',
        105,
        420,
        410,
        560,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny13_candle',
        'Fluted Brass Taper Candle',
        '/images/studio-2026/nb3-27-ny-brass-obsidian-taper-candle.webp',
        720,
        430,
        270,
        520,
        {
          zIndex: 6,
        }
      ),
      txtLayer(
        'ny13_menu',
        'Editable Tasting Menu',
        'FIRST COURSE\nSeared Scallops & Saffron Veloute\n\nMAIN COURSE\nWagyu Ribeye & Black Truffle Jus\n\nMIDNIGHT TOAST\nVintage Brut Champagne & Praline',
        415,
        470,
        380,
        24,
        '#FCE7F3',
        {
          fontFamily: 'Cormorant Garamond',
          fontWeight: '700',
          lineHeight: 1.5,
          textAlign: 'center',
          zIndex: 7,
        }
      ),
      imgLayer('ny13_div', 'Gold Divider SVG', nySvgUrl('ny27-svg-gold-divider-diamond'), 210, 1045, 660, 52, {
        zIndex: 7,
      }),
      txtLayer(
        'ny13_rsvp',
        'Reservation Footer',
        'SEATING AT 8:30 PM  |  BLACK TIE  |  RESERVATIONS REQUIRED',
        100,
        1135,
        880,
        20,
        '#FDE68A',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '700',
          letterSpacing: 2.5,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 14. FINTECH / STARTUP 2027 GROWTH GREETING (Square)
  {
    id: 'ny27-fintech-wealth-2027',
    name: 'Fintech & Startup 2027 — Obsidian & Emerald',
    category: 'New Year 2027',
    description:
      'Clean executive startup/fintech 2027 greeting featuring obsidian-gold hourglass, celestial compass rose, and bold Space Grotesk display.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#070D0E', [
      radialGlowLayer('ny14_glow1', 'Emerald Growth Glow', 160, 140, 760, '#10B981', 0.42, 1),
      txtLayer('ny14_tag', 'Brand Header', 'NEW YEAR OUTLOOK  //  2027', 74, 72, 600, 20, '#34D399', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 4,
        zIndex: 5,
      }),
      txtLayer('ny14_title', 'Growth Headline', 'BUILD\nSMARTER\nIN 2027.', 70, 126, 580, 122, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -4,
        lineHeight: 0.94,
        zIndex: 6,
      }),
      imgLayer(
        'ny14_hour',
        'Obsidian & 24K Gold Hourglass',
        '/images/studio-2026/nb3-27-ny-obsidian-gold-hourglass.webp',
        540,
        150,
        470,
        620,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny14_compass',
        '24K Gold Compass Rose',
        '/images/studio-2026/nb3-27-ny-celestial-gold-compass-rose.webp',
        74,
        650,
        230,
        230,
        {
          zIndex: 6,
        }
      ),
      rectLayer('ny14_bar', 'Bottom Pill', 74, 920, 932, 86, '#10B981', { cornerRadius: 16, zIndex: 7 }),
      txtLayer(
        'ny14_bar_txt',
        'Brand Callout',
        'FASTER PAYMENTS  •  CLEARER DECISIONS  •  HAPPY 2027',
        94,
        950,
        892,
        24,
        '#04120E',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '900',
          letterSpacing: 2.5,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 15. MUSIC ARTIST / DJ 2027 MIXTAPE & SHOW COVER (Square 1:1)
  {
    id: 'ny27-music-artist-nye-release',
    name: 'DJ / Artist NYE 2027 — Mixtape & Show Cover',
    category: 'New Year 2027',
    description:
      'High-contrast 1:1 streaming cover & DJ flyer with chrome-gold vinyl turntable, disco-head DJ mascot, and 64px-readable title.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#0B0A12', [
      radialGlowLayer('ny15_glow', 'Cobalt & Gold Stage Glow', 160, 140, 780, '#2563EB', 0.52, 1),
      imgLayer('ny15_seal', 'Circular HNY 2027 Seal SVG', nySvgUrl('ny27-svg-hny-circular-seal'), 725, 58, 290, 290, {
        rotation: 10,
        zIndex: 5,
      }),
      txtLayer('ny15_artist', 'DJ / Artist Credit', 'DJ KINETIC PRESENTS', 68, 66, 620, 22, '#93C5FD', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 5,
        zIndex: 6,
      }),
      txtLayer('ny15_title', 'Mixtape Title', '2027\nANTHEMS', 64, 114, 700, 138, '#FACC15', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 3,
        lineHeight: 0.92,
        zIndex: 6,
      }),
      imgLayer(
        'ny15_deck',
        'Chrome & Gold DJ Turntable',
        '/images/studio-2026/nb3-27-ny-chrome-gold-dj-turntable.webp',
        64,
        480,
        560,
        480,
        {
          rotation: -4,
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny15_dj',
        'Mirror Disco-Head 27 DJ Mascot',
        '/images/studio-2026/nb3-27-ny-disco-dj-bomber-mascot.webp',
        565,
        420,
        460,
        540,
        {
          zIndex: 7,
        }
      ),
      txtLayer(
        'ny15_foot',
        'Tracklist Meta',
        'NON-STOP NEW YEAR MIX  •  STREAMING EVERYWHERE',
        68,
        988,
        944,
        22,
        '#FFFFFF',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '800',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 16. ANALOG POLAROID 2026 -> 2027 RECAP COLLAGE (Portrait 4:5)
  {
    id: 'ny27-polaroid-memories-2026-2027',
    name: '2026 -> 2027 Polaroid Recap — Analog Memories',
    category: 'New Year 2027',
    description:
      'Tactile scrapbook New Year recap pairing our hollow double Polaroid strip, torn masking tape, sparkler matchbox, and 2026 -> 2027 transition pill.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#EDE4D3', [
      imgLayer('ny16_paper', 'Cotton Paper Grain', fullBleedTextureUrl('paperGrain', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.28,
        blendMode: 'multiply',
        zIndex: 2,
      }),
      imgLayer('ny16_pill', '2026 -> 2027 Pill SVG', nySvgUrl('ny27-svg-2026-to-2027-pill'), 210, 62, 660, 120, {
        zIndex: 5,
      }),
      txtLayer('ny16_title', 'Scrapbook Title', 'WHAT A YEAR.\nNOW WATCH 2027.', 72, 210, 936, 86, '#171513', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: -2,
        lineHeight: 0.98,
        textAlign: 'center',
        zIndex: 5,
      }),
      rectLayer('ny16_slot_bg', 'Photo Strip Backing', 180, 445, 360, 740, '#1E293B', { rotation: -3, zIndex: 4 }),
      imgLayer(
        'ny16_strip',
        'Hollow Double Polaroid Strip',
        '/images/studio-2026/nb3-27-analog-double-polaroid-film-strip.webp',
        120,
        405,
        480,
        820,
        {
          rotation: -3,
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny16_tape',
        'Crossed Masking Tape Patch',
        '/images/studio-2026/nb3-27-analog-beige-masking-tape-cross.webp',
        460,
        365,
        220,
        220,
        {
          rotation: 8,
          zIndex: 7,
        }
      ),
      imgLayer(
        'ny16_match',
        'Boutique Sparkler Matchbox',
        '/images/studio-2026/nb3-27-ny-sparkler-matchbox-gold.webp',
        620,
        500,
        380,
        380,
        {
          rotation: 7,
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny16_star',
        'Folded Gold Origami Star',
        '/images/studio-2026/nb3-27-ny-gold-origami-lucky-star.webp',
        670,
        895,
        260,
        260,
        {
          rotation: -12,
          zIndex: 7,
        }
      ),
      txtLayer(
        'ny16_note',
        'Handwritten Caption',
        'DROP YOUR FAVORITE 2026 PHOTOS BEHIND THE STRIP!',
        72,
        1255,
        936,
        20,
        '#9A3412',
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

  // 17. LUXURY REAL ESTATE NEW KEYS 2027 (Square)
  {
    id: 'ny27-real-estate-new-home-2027',
    name: 'Real Estate New Keys 2027 — Architectural Split',
    category: 'New Year 2027',
    description:
      'Refined architectural split layout pairing emerald & brass 2027 hotel keytag, gold skyline trophy, and timeless brokerage typography.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#F6F3EC', [
      rectLayer('ny17_right', 'Deep Emerald Panel', 540, 0, 540, 1080, '#062C24', { zIndex: 2 }),
      txtLayer('ny17_kicker', 'Brokerage Tag', 'NEW YEAR  //  NEW ADDRESS', 64, 92, 430, 18, '#065F46', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 5,
      }),
      txtLayer('ny17_title', 'Real Estate Title', 'NEW KEYS.\nNEW\nCHAPTER\n2027.', 62, 148, 440, 96, '#111827', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: -2,
        lineHeight: 0.98,
        zIndex: 5,
      }),
      rectLayer('ny17_rule', 'Gold Rule', 64, 640, 220, 4, '#D4AF37', { zIndex: 5 }),
      txtLayer(
        'ny17_copy',
        'Client Greeting',
        'Wishing our homeowners and investors peace, joy, and lasting value in 2027.',
        64,
        680,
        420,
        26,
        '#374151',
        {
          fontFamily: 'Inter',
          fontWeight: '500',
          lineHeight: 1.55,
          zIndex: 5,
        }
      ),
      imgLayer(
        'ny17_keytag',
        'Emerald & Brass 2027 Keytag',
        '/images/studio-2026/nb3-27-ny-emerald-brass-keytag-2027.webp',
        565,
        110,
        470,
        500,
        {
          rotation: 8,
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny17_skyline',
        'Matte-Gold Skyline Trophy',
        '/images/studio-2026/nb3-27-ny-gold-city-skyline-trophy.webp',
        625,
        620,
        360,
        360,
        {
          zIndex: 6,
        }
      ),
      txtLayer('ny17_brand', 'Agency Footer', 'HAVEN REALTY GROUP  •  LAGOS & LONDON', 64, 968, 440, 18, '#111827', {
        fontFamily: 'IBM Plex Mono',
        fontWeight: '700',
        letterSpacing: 2,
        zIndex: 6,
      }),
    ]),
  },

  // 18. FITNESS & WELLNESS DAY 01 / 365 (Portrait 4:5)
  {
    id: 'ny27-fitness-day-one-2027',
    name: 'Fitness Day 01 / 365 — High-Voltage 2027',
    category: 'New Year 2027',
    description:
      'High-impact gym & wellness New Year campaign poster with Art Deco gold lightning bolt, DAY 01 / 365 badge, and kinetic orange-black punch.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#0B0B0D', [
      radialGlowLayer('ny18_glow', 'Solar Orange Pulse', 160, 300, 760, '#F97316', 0.52, 1),
      imgLayer('ny18_badge', 'DAY 01 / 365 Badge SVG', nySvgUrl('ny27-svg-day1-of-365-badge'), 260, 76, 560, 146, {
        zIndex: 5,
      }),
      txtLayer('ny18_title', 'Fitness Headline', 'NO EXCUSES\nIN 2027.', 52, 260, 976, 162, '#FFFFFF', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 3,
        lineHeight: 0.92,
        textAlign: 'center',
        zIndex: 6,
      }),
      imgLayer(
        'ny18_bolt',
        'Art Deco 24K Gold Lightning Bolt',
        '/images/studio-2026/nb3-27-ny-artdeco-gold-lightning-bolt.webp',
        275,
        550,
        530,
        530,
        {
          rotation: 8,
          zIndex: 6,
        }
      ),
      rectLayer('ny18_cta', 'Gym Offer Bar', 96, 1115, 888, 128, '#F97316', { cornerRadius: 20, zIndex: 7 }),
      txtLayer(
        'ny18_cta_txt',
        'Membership Offer',
        'JOIN JANUARY CHALLENGE  —  FIRST MONTH 50% OFF',
        116,
        1160,
        848,
        32,
        '#09090B',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '900',
          letterSpacing: 2,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },

  // 19. EXPERIMENTAL BAUHAUS GRAPHIC LAB 2027 (Square)
  {
    id: 'ny27-bauhaus-colorblock-2027',
    name: 'Bauhaus Graphic Lab — Primary 2027 Poster',
    category: 'New Year 2027',
    description:
      'Experimental design-laboratory poster fusing primary yellow, cobalt, and red geometry, Bauhaus 20/27 toy blocks, and optical checkerboard orb.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#FAF6EC', [
      rectLayer('ny19_blue', 'Cobalt Block Top-Left', 48, 48, 480, 480, '#1D4ED8', {
        stroke: { enabled: true, color: '#09090B', width: 6 },
        zIndex: 3,
      }),
      rectLayer('ny19_yellow', 'Canary Block Bottom-Right', 552, 552, 480, 480, '#FACC15', {
        stroke: { enabled: true, color: '#09090B', width: 6 },
        zIndex: 3,
      }),
      rectLayer('ny19_red', 'Crimson Accent Strip', 48, 552, 480, 116, '#EF4444', {
        stroke: { enabled: true, color: '#09090B', width: 6 },
        zIndex: 3,
      }),
      imgLayer(
        'ny19_blocks',
        'Bauhaus Primary 20/27 Blocks',
        '/images/studio-2026/nb3-27-ny-bauhaus-stacked-blocks-2027.webp',
        84,
        78,
        410,
        420,
        {
          zIndex: 6,
        }
      ),
      imgLayer(
        'ny19_orb',
        'Cobalt & Yellow Checker Orb',
        '/images/studio-2026/nb3-27-ny-cobalt-yellow-checker-orb.webp',
        595,
        588,
        395,
        395,
        {
          zIndex: 6,
        }
      ),
      imgLayer('ny19_cal', 'JAN 01 Calendar SVG', nySvgUrl('ny27-svg-jan01-calendar'), 655, 72, 275, 315, {
        rotation: 5,
        zIndex: 6,
      }),
      txtLayer('ny19_red_txt', 'Lab Manifesto', 'HAPPY NEW YEAR!', 64, 590, 448, 44, '#FFFFFF', {
        fontFamily: 'Anton',
        fontWeight: '900',
        letterSpacing: 3,
        textAlign: 'center',
        zIndex: 6,
      }),
      txtLayer('ny19_quote', 'Studio Statement', 'FORM.\nCOLOR.\nJOY.\n2027.', 64, 700, 450, 76, '#09090B', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -3,
        lineHeight: 0.96,
        zIndex: 6,
      }),
    ]),
  },

  // 20. QUIET LUXURY CHAMPAGNE TOAST CARD (Square)
  {
    id: 'ny27-minimal-champagne-toast-card',
    name: 'Quiet Luxury Toast — Minimal Champagne 2027',
    category: 'New Year 2027',
    description:
      'Effortless alabaster gallery card anchored by a single crystal champagne coupe with floating 24K gold ribbon and editorial MMXXVII crest.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#F8F5EE', [
      imgLayer(
        'ny20_paper',
        'Fine Cotton Paper Grain',
        fullBleedTextureUrl('paperGrain', 1080, 1080),
        0,
        0,
        1080,
        1080,
        {
          opacity: 0.24,
          blendMode: 'multiply',
          zIndex: 2,
        }
      ),
      rectLayer('ny20_border', 'Gallery Hairline Frame', 48, 48, 984, 984, 'transparent', {
        stroke: { enabled: true, color: '#D4AF37', width: 2 },
        zIndex: 3,
      }),
      imgLayer('ny20_roman', 'MMXXVII Roman Crest SVG', nySvgUrl('ny27-svg-roman-mmxxvii'), 240, 88, 600, 175, {
        zIndex: 5,
      }),
      imgLayer(
        'ny20_coupe',
        'Minimalist Champagne Coupe & Gold Ribbon',
        '/images/studio-2026/nb3-27-ny-luxury-champagne-coupe-ribbon.webp',
        260,
        265,
        560,
        560,
        {
          zIndex: 6,
        }
      ),
      txtLayer('ny20_title', 'Quiet Luxury Greeting', 'CHEERS TO 2027', 96, 842, 888, 72, '#1C1917', {
        fontFamily: 'Cormorant Garamond',
        fontWeight: '700',
        letterSpacing: 10,
        textAlign: 'center',
        zIndex: 7,
      }),
      txtLayer(
        'ny20_sub',
        'Warm Wishes',
        'HERE IS TO GOOD HEALTH, GREAT COMPANY & QUIET EXCELLENCE',
        96,
        942,
        888,
        17,
        '#78716C',
        {
          fontFamily: 'IBM Plex Mono',
          fontWeight: '600',
          letterSpacing: 3,
          textAlign: 'center',
          zIndex: 7,
        }
      ),
    ]),
  },
];
