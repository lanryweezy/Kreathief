import { CanvasSize } from '../types';
import type { StarterTemplate } from './templates';
import { NEW_YEAR_2027_COLLECTION_VECTORS } from '../constants/newYear2027CollectionVectors';
import { singleArtboardState, imgLayer, txtLayer, rectLayer, svgDataUrl } from './flagshipTemplates';

const SQUARE: CanvasSize = { width: 1080, height: 1080, name: 'Square (1:1)' };
const PORTRAIT: CanvasSize = { width: 1080, height: 1350, name: 'Portrait (4:5)' };
const STORY: CanvasSize = { width: 1080, height: 1920, name: 'Story / Reel (9:16)' };
const WHATSAPP: CanvasSize = { width: 1080, height: 1920, name: 'WhatsApp Status (9:16)' };
const LANDSCAPE: CanvasSize = { width: 1920, height: 1080, name: 'Widescreen (16:9)' };

function colSvgUrl(assetId: string): string {
  for (const pack of NEW_YEAR_2027_COLLECTION_VECTORS) {
    const found = pack.items.find((item) => item.id === assetId);
    if (found) {
      return svgDataUrl(found.svgData);
    }
  }
  return '';
}

/**
 * 20 Production Templates built directly from the NEW_YEAR_2027 90-Asset Library:
 * - 4 Social Square (1080x1080)
 * - 4 Instagram Portrait (1080x1350)
 * - 4 Stories (1080x1920)
 * - 4 WhatsApp Status (1080x1920)
 * - 4 Landscape (1920x1080)
 * Every template uses live editable text, real PNG cutouts from 01_PNG_CUTOUTS,
 * native SVG 1.1 vectors from 02_SVG_VECTORS, and studio backdrops from 03_ADDITIONAL_ASSETS.
 */
export const NEW_YEAR_2027_COLLECTION_TEMPLATES: StarterTemplate[] = [
  {
    id: 'ny27-col-t01-electric-pop-square',
    name: 'Electric Pop 2027 \u2014 Street Sticker Hero',
    category: 'New Year 2027',
    description:
      'High-energy cobalt & acid-yellow 2027 composition combining Electric Yellow 2027, Iconic Smiley, Inflatable Star, Confetti & HELLO 2027 vector sticker.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#1D4ED8', [
      imgLayer(
        'ny27-col-t01-electric-pop-square_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-electric-blue.webp',
        0,
        0,
        1080,
        1080,
        { zIndex: 1 }
      ),
      imgLayer(
        't01_pat',
        'Optical Grid Backdrop SVG',
        colSvgUrl('ny27-svg-30-optical-illusion-geometry'),
        -40,
        -40,
        1160,
        1160,
        { zIndex: 2, opacity: 0.14 }
      ),
      imgLayer(
        't01_conf',
        'Celebration Confetti Explosion',
        '/images/studio-2026/nb3-27-col-28-celebration-confetti-explosion.webp',
        40,
        20,
        1000,
        1000,
        { zIndex: 3, opacity: 0.92 }
      ),
      rectLayer('t01_frame', 'Bold Street Frame', 54, 54, 972, 972, 'transparent', {
        zIndex: 4,
        cornerRadius: 36,
        stroke: { enabled: true, color: '#FACC15', width: 8 },
      }),
      imgLayer(
        't01_badge',
        'HELLO 2027 Sticker SVG',
        colSvgUrl('ny27-svg-37-new-year-sticker-label'),
        72,
        74,
        300,
        300,
        { zIndex: 6, rotation: -6 }
      ),
      imgLayer(
        't01_star',
        'Inflatable Five-Point Star',
        '/images/studio-2026/nb3-27-col-21-inflatable-five-point-star.webp',
        760,
        82,
        240,
        240,
        { zIndex: 6, rotation: 12 }
      ),
      imgLayer(
        't01_hero',
        'Electric Yellow 2027 Cutout',
        '/images/studio-2026/nb3-27-col-01-electric-yellow-2027.webp',
        70,
        240,
        940,
        560,
        { zIndex: 8 }
      ),
      imgLayer(
        't01_smiley',
        'The Iconic Smiley',
        '/images/studio-2026/nb3-27-col-15-the-iconic-smiley.webp',
        768,
        720,
        236,
        236,
        { zIndex: 9, rotation: -10 }
      ),
      txtLayer('t01_kicker', 'Top Edition Label', 'NEW ERA COLLECTION', 370, 104, 410, 24, '#FEF08A', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 6,
        lineHeight: 1.08,
        zIndex: 10,
        textTransform: 'uppercase',
      }),
      txtLayer('t01_sub', 'Hero Subtitle', 'MAKE IT LOUD. MAKE IT YOURS.', 90, 818, 670, 40, '#FFFFFF', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'left',
        letterSpacing: 1,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer('t01_meta', 'Footer Date', 'JANUARY 01 \u00b7 2027 STUDIO EDITION', 90, 922, 650, 22, '#BAE6FD', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'left',
        letterSpacing: 4,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t02-royal-gold-gala-square',
    name: 'Royal 24K Midnight Gala \u2014 Square Invite',
    category: 'New Year 2027',
    description:
      'Black-tie luxury New Year 2027 gala invitation featuring Royal Gold 2027, Golden Ornamental Frame, Champagne Bottle, Floating Glasses & Limited Edition Seal.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#0B0B0F', [
      imgLayer(
        'ny27-col-t02-royal-gold-gala-square_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-obsidian-gold.webp',
        0,
        0,
        1080,
        1080,
        { zIndex: 1 }
      ),
      imgLayer(
        't02_fw',
        'Golden Fireworks Explosion',
        '/images/studio-2026/nb3-27-col-26-golden-fireworks-explosion.webp',
        120,
        -60,
        840,
        840,
        { zIndex: 2, opacity: 0.68 }
      ),
      imgLayer(
        't02_frame',
        'Golden Ornamental Frame',
        '/images/studio-2026/nb3-27-col-41-golden-ornamental-frame.webp',
        36,
        36,
        1008,
        1008,
        { zIndex: 4 }
      ),
      imgLayer(
        't02_corners',
        'Ornamental Corners SVG',
        colSvgUrl('ny27-svg-26-ornamental-corner-decorations'),
        76,
        76,
        928,
        928,
        { zIndex: 5, opacity: 0.75 }
      ),
      txtLayer('t02_eyebrow', 'Gala Eyebrow', 'YOU ARE CORDIALLY INVITED TO', 180, 174, 720, 22, '#FDE68A', {
        fontFamily: 'Cormorant Garamond',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 6,
        lineHeight: 1.08,
        zIndex: 8,
        textTransform: 'uppercase',
      }),
      imgLayer(
        't02_gold27',
        'Royal Gold 2027',
        '/images/studio-2026/nb3-27-col-03-royal-gold-2027.webp',
        210,
        214,
        660,
        340,
        { zIndex: 7 }
      ),
      imgLayer(
        't02_bottle',
        'Golden Champagne Bottle',
        '/images/studio-2026/nb3-27-col-35-golden-champagne-bottle-sculpture.webp',
        134,
        570,
        260,
        340,
        { zIndex: 8, rotation: -8 }
      ),
      imgLayer(
        't02_glasses',
        'Floating Champagne Glasses',
        '/images/studio-2026/nb3-27-col-36-floating-champagne-glasses.webp',
        665,
        585,
        275,
        315,
        { zIndex: 8, rotation: 6 }
      ),
      imgLayer(
        't02_seal',
        'Limited Edition 2027 Seal',
        colSvgUrl('ny27-svg-36-limited-edition-2027-seal'),
        452,
        748,
        176,
        176,
        { zIndex: 9 }
      ),
      txtLayer('t02_title', 'Event Title', 'THE MIDNIGHT GALA', 230, 560, 620, 40, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer('t02_details', 'Event Details', 'DEC 31 \u00b7 22:00 \u00b7 BLACK TIE', 240, 624, 600, 20, '#E5BE53', {
        fontFamily: 'Montserrat',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 5,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t03-liquid-chrome-future-square',
    name: 'Liquid Chrome Portal 2027 \u2014 Future Lab',
    category: 'New Year 2027',
    description:
      'Avant-garde metallic sci-fi poster built with Liquid Chrome 2027, Holographic Portal Ring, Liquid Chrome Starburst & Futuristic Portal SVG.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#0A1026', [
      imgLayer(
        'ny27-col-t03-liquid-chrome-future-square_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-midnight-cobalt.webp',
        0,
        0,
        1080,
        1080,
        { zIndex: 1 }
      ),
      imgLayer(
        't03_portal_svg',
        'Futuristic Portal SVG',
        colSvgUrl('ny27-svg-31-futuristic-portal'),
        60,
        60,
        960,
        960,
        { zIndex: 2, opacity: 0.42 }
      ),
      imgLayer(
        't03_portal',
        'Holographic Portal Ring',
        '/images/studio-2026/nb3-27-col-42-holographic-portal-ring.webp',
        130,
        130,
        820,
        820,
        { zIndex: 4 }
      ),
      imgLayer(
        't03_chrome27',
        'Liquid Chrome 2027',
        '/images/studio-2026/nb3-27-col-02-liquid-chrome-2027.webp',
        110,
        300,
        860,
        460,
        { zIndex: 7 }
      ),
      imgLayer(
        't03_burst',
        'Liquid Chrome Starburst',
        '/images/studio-2026/nb3-27-col-24-liquid-chrome-starburst.webp',
        760,
        110,
        240,
        240,
        { zIndex: 8, rotation: 14 }
      ),
      imgLayer(
        't03_sculp',
        'Liquid Chrome Sculpture',
        '/images/studio-2026/nb3-27-col-44-liquid-chrome-sculpture.webp',
        72,
        725,
        250,
        250,
        { zIndex: 8, rotation: -12 }
      ),
      imgLayer(
        't03_sig',
        'Creative Signature Symbol',
        colSvgUrl('ny27-svg-40-creative-signature-symbol'),
        866,
        866,
        134,
        134,
        { zIndex: 9 }
      ),
      txtLayer('t03_top', 'Top Coordinates', 'FUTURE ARCHIVE // 00:00:00', 120, 82, 840, 24, '#38BDF8', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 10,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer('t03_bottom', 'Bottom Tagline', 'ENTER THE NEW DIMENSION', 260, 890, 580, 34, '#F8FAFC', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 3,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t04-playful-mascot-party-square',
    name: 'Playful Mascot Squad \u2014 Inflatable 2027',
    category: 'New Year 2027',
    description:
      'Joyful character-driven celebration square starring Inflatable 2027, Star Character, Happy Sun, Celebration Cloud, Party Popper & Happy New Year Badge.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#FACC15', [
      imgLayer(
        'ny27-col-t04-playful-mascot-party-square_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-acid-yellow.webp',
        0,
        0,
        1080,
        1080,
        { zIndex: 1 }
      ),
      imgLayer(
        't04_conf_svg',
        'Confetti Explosion SVG',
        colSvgUrl('ny27-svg-21-confetti-explosion'),
        30,
        30,
        1020,
        1020,
        { zIndex: 2, opacity: 0.55 }
      ),
      rectLayer('t04_card', 'Crisp White Poster Stage', 58, 58, 964, 964, '#FFFDF5', {
        zIndex: 3,
        cornerRadius: 42,
        stroke: { enabled: true, color: '#0B0D14', width: 10 },
      }),
      imgLayer(
        't04_cloud',
        'Celebration Cloud',
        '/images/studio-2026/nb3-27-col-19-celebration-cloud.webp',
        84,
        90,
        270,
        240,
        { zIndex: 5, rotation: -6 }
      ),
      imgLayer('t04_sun', 'Happy Sun', '/images/studio-2026/nb3-27-col-17-happy-sun.webp', 738, 86, 250, 250, {
        zIndex: 5,
        rotation: 8,
      }),
      imgLayer(
        't04_inf27',
        'Inflatable 2027',
        '/images/studio-2026/nb3-27-col-05-inflatable-2027.webp',
        86,
        272,
        908,
        430,
        { zIndex: 7 }
      ),
      imgLayer(
        't04_popper',
        'Premium Party Popper',
        '/images/studio-2026/nb3-27-col-29-premium-party-popper.webp',
        74,
        712,
        240,
        240,
        { zIndex: 8 }
      ),
      imgLayer(
        't04_star_char',
        'Star Character',
        '/images/studio-2026/nb3-27-col-16-star-character.webp',
        756,
        704,
        236,
        236,
        { zIndex: 8, rotation: -8 }
      ),
      imgLayer(
        't04_badge',
        'Happy New Year Badge SVG',
        colSvgUrl('ny27-svg-35-happy-new-year-badge'),
        432,
        82,
        216,
        216,
        { zIndex: 6 }
      ),
      txtLayer('t04_head', 'Main Greeting', 'CHEERS TO BRIGHTER DAYS!', 285, 724, 510, 38, '#0B0D14', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 1,
        lineHeight: 1.14,
        zIndex: 10,
      }),
      txtLayer('t04_foot', 'Subcopy', 'GOOD VIBES ALL YEAR LONG', 285, 886, 510, 20, '#1D4ED8', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t05-editorial-crystal-portrait',
    name: 'Crystal Editorial Cover \u2014 4:5 Portrait',
    category: 'New Year 2027',
    description:
      'Magazine-cover aesthetic combining Crystal Glass 2027, Crystal Star, Floating Celestial Moon, New Beginnings Butterfly & Cosmic Constellation SVG.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#0A1026', [
      imgLayer(
        'ny27-col-t05-editorial-crystal-portrait_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-midnight-cobalt.webp',
        0,
        0,
        1080,
        1350,
        { zIndex: 1 }
      ),
      imgLayer(
        't05_const',
        'Cosmic Constellation SVG',
        colSvgUrl('ny27-svg-12-cosmic-constellation'),
        60,
        120,
        960,
        960,
        { zIndex: 2, opacity: 0.45 }
      ),
      rectLayer('t05_border', 'Editorial Hairline Border', 48, 48, 984, 1254, 'transparent', {
        zIndex: 3,
        stroke: { enabled: true, color: '#93C5FD', width: 3 },
      }),
      txtLayer('t05_masthead', 'Magazine Masthead', 'NEW HORIZONS', 90, 86, 900, 78, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 12,
        lineHeight: 1.08,
        zIndex: 9,
      }),
      txtLayer(
        't05_issue',
        'Issue Line',
        'ISSUE NO. 27  \u00b7  JANUARY 2027  \u00b7  COLLECTOR EDITION',
        90,
        188,
        900,
        20,
        '#93C5FD',
        {
          fontFamily: 'Montserrat',
          fontWeight: '600',
          textAlign: 'center',
          letterSpacing: 6,
          lineHeight: 1.08,
          zIndex: 9,
        }
      ),
      imgLayer(
        't05_moon',
        'Floating Celestial Moon',
        '/images/studio-2026/nb3-27-col-25-floating-celestial-moon.webp',
        650,
        240,
        340,
        340,
        { zIndex: 6 }
      ),
      imgLayer(
        't05_crystal27',
        'Crystal Glass 2027',
        '/images/studio-2026/nb3-27-col-04-crystal-glass-2027.webp',
        80,
        420,
        920,
        480,
        { zIndex: 7 }
      ),
      imgLayer(
        't05_butterfly',
        'New Beginnings Butterfly',
        '/images/studio-2026/nb3-27-col-50-new-beginnings-butterfly.webp',
        100,
        820,
        350,
        350,
        { zIndex: 8, rotation: -10 }
      ),
      imgLayer('t05_cstar', 'Crystal Star', '/images/studio-2026/nb3-27-col-23-crystal-star.webp', 730, 860, 250, 250, {
        zIndex: 8,
        rotation: 14,
      }),
      imgLayer('t05_ed27', 'Editorial 2027 Accent SVG', colSvgUrl('ny27-svg-07-editorial-2027'), 370, 1130, 340, 160, {
        zIndex: 8,
        opacity: 0.85,
      }),
      txtLayer('t05_quote', 'Cover Line', 'CLARITY \u00b7 LIGHT \u00b7 TRANSFORMATION', 140, 1055, 800, 36, '#E0F2FE', {
        fontFamily: 'Cormorant Garamond',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 6,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t06-streetwear-graffiti-portrait',
    name: 'Streetwear 2027 Capsule Drop \u2014 4:5 Poster',
    category: 'New Year 2027',
    description:
      'Rebellious hype-drop poster uniting HNY Graffiti Lettering, 2027 Sneaker Sculpture, Melting Dimensional 2027, Iconic Smiley & Explosive Geometric Burst SVG.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#FACC15', [
      imgLayer(
        'ny27-col-t06-streetwear-graffiti-portrait_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-acid-yellow.webp',
        0,
        0,
        1080,
        1350,
        { zIndex: 1 }
      ),
      imgLayer(
        't06_burst',
        'Explosive Geometric Burst',
        colSvgUrl('ny27-svg-27-explosive-geometric-burst'),
        40,
        220,
        1000,
        1000,
        { zIndex: 2, opacity: 0.35 }
      ),
      rectLayer('t06_header_bar', 'Top Ticker Strip', 0, 0, 1080, 88, '#0B0D14', { zIndex: 3 }),
      txtLayer(
        't06_ticker',
        'Ticker Copy',
        'LIMITED CAPSULE DROP  //  2027 EDITION  //  WORLDWIDE',
        40,
        26,
        1000,
        24,
        '#FACC15',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 5,
          lineHeight: 1.08,
          zIndex: 9,
        }
      ),
      imgLayer(
        't06_graff',
        'HNY Graffiti Lettering',
        '/images/studio-2026/nb3-27-col-11-hny-graffiti-lettering.webp',
        90,
        116,
        900,
        390,
        { zIndex: 6 }
      ),
      imgLayer(
        't06_sneaker',
        '2027 Sneaker Sculpture',
        '/images/studio-2026/nb3-27-col-48-2027-sneaker-sculpture.webp',
        120,
        440,
        840,
        560,
        { zIndex: 7, rotation: -8 }
      ),
      imgLayer(
        't06_melt',
        'Melting Dimensional 2027',
        '/images/studio-2026/nb3-27-col-07-melting-dimensional-2027.webp',
        68,
        955,
        520,
        270,
        { zIndex: 8 }
      ),
      imgLayer(
        't06_smiley',
        'The Iconic Smiley',
        '/images/studio-2026/nb3-27-col-15-the-iconic-smiley.webp',
        756,
        895,
        250,
        250,
        { zIndex: 9, rotation: 12 }
      ),
      imgLayer(
        't06_sticker',
        'HELLO 2027 Sticker SVG',
        colSvgUrl('ny27-svg-37-new-year-sticker-label'),
        68,
        430,
        250,
        250,
        { zIndex: 8, rotation: -14 }
      ),
      txtLayer('t06_cta', 'Drop CTA', 'RELEASE 01.01.27 \u00b7 AT MIDNIGHT', 90, 1235, 900, 34, '#0B0D14', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 3,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t07-surreal-gallery-portrait',
    name: 'Surreal Midnight Exhibition \u2014 4:5 Art Poster',
    category: 'New Year 2027',
    description:
      'Contemporary museum exhibition poster pairing Melting Clock Sculpture, Cosmic Eye, Liquid Chrome 2027, Liquid Gold Ribbon & Optical Illusion SVG.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#F6F2E9', [
      imgLayer(
        'ny27-col-t07-surreal-gallery-portrait_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-editorial-ivory.webp',
        0,
        0,
        1080,
        1350,
        { zIndex: 1 }
      ),
      imgLayer(
        't07_op',
        'Optical Illusion Backdrop',
        colSvgUrl('ny27-svg-30-optical-illusion-geometry'),
        90,
        240,
        900,
        900,
        { zIndex: 2, opacity: 0.16 }
      ),
      rectLayer('t07_rule_top', 'Top Gallery Rule', 72, 132, 936, 4, '#0B0D14', { zIndex: 3 }),
      txtLayer(
        't07_museum',
        'Gallery Header',
        'CONTEMPORARY ART ARCHIVE  \u00b7  EXHIBITION 2027',
        72,
        76,
        936,
        24,
        '#0B0D14',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 6,
          lineHeight: 1.08,
          zIndex: 9,
        }
      ),
      imgLayer(
        't07_ribbon',
        'Liquid Gold Ribbon',
        '/images/studio-2026/nb3-27-col-38-liquid-gold-ribbon.webp',
        80,
        180,
        920,
        420,
        { zIndex: 5, rotation: -6 }
      ),
      imgLayer(
        't07_clock',
        'Melting Clock Sculpture',
        '/images/studio-2026/nb3-27-col-47-melting-clock-sculpture.webp',
        130,
        320,
        520,
        560,
        { zIndex: 7 }
      ),
      imgLayer('t07_eye', 'Cosmic Eye', '/images/studio-2026/nb3-27-col-49-cosmic-eye.webp', 590, 270, 390, 390, {
        zIndex: 8,
        rotation: 8,
      }),
      imgLayer(
        't07_chrome',
        'Liquid Chrome 2027',
        '/images/studio-2026/nb3-27-col-02-liquid-chrome-2027.webp',
        150,
        865,
        780,
        340,
        { zIndex: 8 }
      ),
      imgLayer(
        't07_mclock',
        'Surreal Melting Clock SVG',
        colSvgUrl('ny27-svg-38-surreal-melting-clock'),
        816,
        730,
        190,
        190,
        { zIndex: 6, opacity: 0.8 }
      ),
      txtLayer('t07_title', 'Exhibition Title', 'TIME MELTS INTO THE FUTURE', 72, 1218, 936, 42, '#0B0D14', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 3,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t08-soft-plush-portrait',
    name: 'Soft Sculpture Greeting Card \u2014 4:5 Portrait',
    category: 'New Year 2027',
    description:
      'Tactile, cozy editorial greeting combining Soft Sculpture 2027, Celebration Cloud, Electric-Blue Bow, Smiley Flower, Lucky Clover & Star Garland SVG.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#F6F2E9', [
      imgLayer(
        'ny27-col-t08-soft-plush-portrait_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-editorial-ivory.webp',
        0,
        0,
        1080,
        1350,
        { zIndex: 1 }
      ),
      imgLayer('t08_garland', 'Star Garland SVG', colSvgUrl('ny27-svg-25-star-garland'), 40, 28, 1000, 340, {
        zIndex: 4,
      }),
      rectLayer('t08_card', 'Tactile Card Mat', 66, 200, 948, 1070, '#FFFFFF', {
        zIndex: 2,
        cornerRadius: 40,
        stroke: { enabled: true, color: '#1E3A8A', width: 6 },
      }),
      imgLayer(
        't08_bow',
        'Electric-Blue Celebration Bow',
        '/images/studio-2026/nb3-27-col-39-electric-blue-celebration-bow.webp',
        360,
        140,
        360,
        310,
        { zIndex: 6 }
      ),
      imgLayer(
        't08_soft27',
        'Soft Sculpture 2027',
        '/images/studio-2026/nb3-27-col-08-soft-sculpture-2027.webp',
        110,
        440,
        860,
        420,
        { zIndex: 7 }
      ),
      imgLayer(
        't08_flower',
        'Smiley Flower',
        '/images/studio-2026/nb3-27-col-46-smiley-flower.webp',
        100,
        855,
        290,
        340,
        { zIndex: 8, rotation: -8 }
      ),
      imgLayer(
        't08_clover',
        'Lucky 2027 Clover',
        '/images/studio-2026/nb3-27-col-20-lucky-2027-character.webp',
        690,
        865,
        285,
        320,
        { zIndex: 8, rotation: 8 }
      ),
      imgLayer(
        't08_cloud',
        'Celebration Cloud',
        '/images/studio-2026/nb3-27-col-19-celebration-cloud.webp',
        410,
        955,
        260,
        220,
        { zIndex: 7 }
      ),
      txtLayer('t08_wish', 'Card Greeting', 'WISHING YOU A SOFT, JOYFUL NEW YEAR', 130, 825, 820, 36, '#1E3A8A', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 1,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer('t08_from', 'Signature Line', 'WITH WARMTH & GOOD LUCK FOR 2027', 150, 1188, 780, 22, '#475569', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 5,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t09-neon-countdown-story',
    name: 'Neon Midnight Countdown \u2014 9:16 Story',
    category: 'New Year 2027',
    description:
      'Electric nightlife vertical story uniting HNY Neon Lettering, Electric-Blue Fireworks, Digital Countdown Cube, Holographic Portal Ring & 00:00 HUD SVG.',
    size: STORY,
    state: singleArtboardState(STORY, '#0A1026', [
      imgLayer(
        'ny27-col-t09-neon-countdown-story_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-midnight-cobalt.webp',
        0,
        0,
        1080,
        1920,
        { zIndex: 1 }
      ),
      imgLayer(
        't09_fw_b',
        'Electric-Blue Fireworks',
        '/images/studio-2026/nb3-27-col-27-electric-blue-fireworks.webp',
        80,
        70,
        920,
        920,
        { zIndex: 2, opacity: 0.78 }
      ),
      imgLayer(
        't09_portal',
        'Holographic Portal Ring',
        '/images/studio-2026/nb3-27-col-42-holographic-portal-ring.webp',
        90,
        560,
        900,
        900,
        { zIndex: 4, opacity: 0.88 }
      ),
      imgLayer(
        't09_neon',
        'HNY Neon Lettering',
        '/images/studio-2026/nb3-27-col-13-hny-neon-lettering.webp',
        80,
        180,
        920,
        560,
        { zIndex: 7 }
      ),
      imgLayer(
        't09_cube',
        'Digital Countdown Cube',
        '/images/studio-2026/nb3-27-col-43-digital-countdown-cube.webp',
        210,
        710,
        660,
        660,
        { zIndex: 8 }
      ),
      imgLayer(
        't09_hud',
        'Digital Countdown 00:00 SVG',
        colSvgUrl('ny27-svg-32-digital-countdown'),
        240,
        1410,
        600,
        280,
        { zIndex: 9 }
      ),
      imgLayer('t09_dig27', 'Digital 2027 Accent SVG', colSvgUrl('ny27-svg-05-digital-2027'), 340, 82, 400, 150, {
        zIndex: 6,
        opacity: 0.65,
      }),
      txtLayer(
        't09_sub',
        'Party Venue Copy',
        'DOORS OPEN 22:00 \u00b7 COUNTDOWN AT 00:00',
        80,
        1718,
        920,
        28,
        '#38BDF8',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 5,
          lineHeight: 1.08,
          zIndex: 10,
        }
      ),
      txtLayer('t09_swipe', 'Swipe Pill Copy', 'RSVP FOR VIP ACCESS', 180, 1796, 720, 34, '#FFFFFF', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 4,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t10-champagne-toast-story',
    name: 'Champagne Toast Gala \u2014 9:16 Luxury Story',
    category: 'New Year 2027',
    description:
      'Opulent vertical luxury gala story featuring HNY Gold Foil Lettering, Golden Fireworks, Floating Champagne Glasses, Golden Clock Midnight & Liquid Gold Ribbon.',
    size: STORY,
    state: singleArtboardState(STORY, '#0B0B0F', [
      imgLayer(
        'ny27-col-t10-champagne-toast-story_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-obsidian-gold.webp',
        0,
        0,
        1080,
        1920,
        { zIndex: 1 }
      ),
      imgLayer(
        't10_fw',
        'Golden Fireworks Explosion',
        '/images/studio-2026/nb3-27-col-26-golden-fireworks-explosion.webp',
        60,
        80,
        960,
        960,
        { zIndex: 2, opacity: 0.72 }
      ),
      imgLayer(
        't10_ribbon',
        'Liquid Gold Ribbon',
        '/images/studio-2026/nb3-27-col-38-liquid-gold-ribbon.webp',
        40,
        560,
        1000,
        540,
        { zIndex: 4, rotation: 10, opacity: 0.88 }
      ),
      imgLayer(
        't10_hny',
        'HNY Gold Foil Lettering',
        '/images/studio-2026/nb3-27-col-12-hny-gold-foil-lettering.webp',
        90,
        175,
        900,
        460,
        { zIndex: 7 }
      ),
      imgLayer(
        't10_clock',
        'Golden Clock at Midnight',
        '/images/studio-2026/nb3-27-col-37-golden-clock-at-midnight.webp',
        290,
        650,
        500,
        500,
        { zIndex: 6 }
      ),
      imgLayer(
        't10_glasses',
        'Floating Champagne Glasses',
        '/images/studio-2026/nb3-27-col-36-floating-champagne-glasses.webp',
        170,
        1040,
        740,
        620,
        { zIndex: 8 }
      ),
      imgLayer('t10_lux27', 'Luxury 2027 Vector SVG', colSvgUrl('ny27-svg-03-luxury-2027'), 250, 1620, 580, 220, {
        zIndex: 9,
      }),
      txtLayer('t10_kicker', 'Top Header', 'RAISE YOUR GLASS TO', 120, 118, 840, 34, '#FDE68A', {
        fontFamily: 'Cormorant Garamond',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 9,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer('t10_foot', 'Bottom Line', 'MIDNIGHT CELEBRATION \u00b7 DEC 31', 120, 1824, 840, 24, '#FDE68A', {
        fontFamily: 'Montserrat',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 7,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t11-holographic-dream-story',
    name: 'Holographic New Beginnings \u2014 9:16 Story',
    category: 'New Year 2027',
    description:
      'Iridescent futuristic story pairing Holographic 2027, New Beginnings Butterfly, Crystal Star, Chrome Balloon Cluster & Holographic Diamond SVG.',
    size: STORY,
    state: singleArtboardState(STORY, '#121026', [
      imgLayer(
        'ny27-col-t11-holographic-dream-story_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-holo-aurora.webp',
        0,
        0,
        1080,
        1920,
        { zIndex: 1 }
      ),
      imgLayer(
        't11_blobs',
        'Liquid Organic Shapes SVG',
        colSvgUrl('ny27-svg-28-liquid-organic-shapes'),
        40,
        200,
        1000,
        1100,
        { zIndex: 2, opacity: 0.26 }
      ),
      imgLayer(
        't11_balloons',
        'Chrome Balloon Cluster',
        '/images/studio-2026/nb3-27-col-33-chrome-balloon-cluster.webp',
        560,
        140,
        480,
        580,
        { zIndex: 5, rotation: 8 }
      ),
      imgLayer(
        't11_butterfly',
        'New Beginnings Butterfly',
        '/images/studio-2026/nb3-27-col-50-new-beginnings-butterfly.webp',
        80,
        240,
        480,
        480,
        { zIndex: 6, rotation: -12 }
      ),
      imgLayer(
        't11_holo27',
        'Holographic 2027',
        '/images/studio-2026/nb3-27-col-06-holographic-2027.webp',
        70,
        740,
        940,
        470,
        { zIndex: 8 }
      ),
      imgLayer(
        't11_cstar',
        'Crystal Star',
        '/images/studio-2026/nb3-27-col-23-crystal-star.webp',
        660,
        1210,
        340,
        340,
        { zIndex: 7, rotation: -10 }
      ),
      imgLayer(
        't11_dia',
        'Holographic Diamond SVG',
        colSvgUrl('ny27-svg-33-holographic-diamond'),
        120,
        1260,
        310,
        310,
        { zIndex: 7 }
      ),
      imgLayer('t11_future', 'Future Symbol SVG', colSvgUrl('ny27-svg-34-future-symbol'), 445, 1660, 190, 190, {
        zIndex: 9,
      }),
      txtLayer('t11_top', 'Story Header', 'A NEW CHAPTER UNFOLDS', 100, 128, 880, 30, '#E0F2FE', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 8,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer('t11_mid', 'Subheadline', 'DREAM BIGGER IN 2027', 100, 1556, 880, 46, '#FFFFFF', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t12-bubble-pop-story',
    name: 'Bubble Pop Party \u2014 9:16 Street Story',
    category: 'New Year 2027',
    description:
      'High-impact Gen-Z party story with HNY Bubble Lettering, Electric Yellow 2027, Iconic Smiley, Shooting Star, Star Balloons & Bubble 2027 SVG.',
    size: STORY,
    state: singleArtboardState(STORY, '#1D4ED8', [
      imgLayer(
        'ny27-col-t12-bubble-pop-story_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-electric-blue.webp',
        0,
        0,
        1080,
        1920,
        { zIndex: 1 }
      ),
      imgLayer(
        't12_burst',
        'Starburst Collection SVG',
        colSvgUrl('ny27-svg-13-starburst-collection'),
        60,
        120,
        960,
        960,
        { zIndex: 2, opacity: 0.22 }
      ),
      imgLayer(
        't12_shoot',
        'Shooting Star Character',
        '/images/studio-2026/nb3-27-col-18-shooting-star.webp',
        560,
        130,
        440,
        440,
        { zIndex: 5 }
      ),
      imgLayer(
        't12_hny',
        'HNY Bubble Lettering',
        '/images/studio-2026/nb3-27-col-09-hny-bubble-lettering.webp',
        80,
        340,
        920,
        540,
        { zIndex: 7 }
      ),
      imgLayer(
        't12_el27',
        'Electric Yellow 2027',
        '/images/studio-2026/nb3-27-col-01-electric-yellow-2027.webp',
        90,
        860,
        900,
        450,
        { zIndex: 8 }
      ),
      imgLayer(
        't12_starbal',
        'Star Balloon Collection',
        '/images/studio-2026/nb3-27-col-34-star-shaped-balloon-collection.webp',
        60,
        1320,
        450,
        450,
        { zIndex: 7 }
      ),
      imgLayer(
        't12_smiley',
        'The Iconic Smiley',
        '/images/studio-2026/nb3-27-col-15-the-iconic-smiley.webp',
        620,
        1350,
        380,
        380,
        { zIndex: 9, rotation: 10 }
      ),
      imgLayer('t12_popper', 'Party Popper SVG', colSvgUrl('ny27-svg-22-party-popper'), 92, 136, 260, 260, {
        zIndex: 6,
      }),
      txtLayer('t12_foot', 'Bottom Shoutout', 'LET THE GOOD TIMES ROLL', 100, 1796, 880, 42, '#FACC15', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t13-lucky-blessing-status',
    name: 'Good Luck & Abundance 2027 \u2014 WhatsApp Status',
    category: 'New Year 2027',
    description:
      'Heartfelt celebratory WhatsApp Status with Royal Gold 2027, Lucky 2027 Clover, Golden Shooting Star, Firework Fountain & Crescent Moon SVG.',
    size: WHATSAPP,
    state: singleArtboardState(WHATSAPP, '#0B0B0F', [
      imgLayer(
        'ny27-col-t13-lucky-blessing-status_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-obsidian-gold.webp',
        0,
        0,
        1080,
        1920,
        { zIndex: 1 }
      ),
      imgLayer(
        't13_fountain',
        'Firework Fountain Sculpture',
        '/images/studio-2026/nb3-27-col-30-firework-fountain-sculpture.webp',
        180,
        820,
        720,
        680,
        { zIndex: 3, opacity: 0.88 }
      ),
      imgLayer(
        't13_gshoot',
        'Golden Shooting Star',
        '/images/studio-2026/nb3-27-col-22-golden-shooting-star.webp',
        100,
        140,
        880,
        440,
        { zIndex: 5 }
      ),
      imgLayer(
        't13_gold27',
        'Royal Gold 2027',
        '/images/studio-2026/nb3-27-col-03-royal-gold-2027.webp',
        90,
        490,
        900,
        460,
        { zIndex: 7 }
      ),
      imgLayer(
        't13_clover',
        'Lucky 2027 Clover',
        '/images/studio-2026/nb3-27-col-20-lucky-2027-character.webp',
        330,
        930,
        420,
        420,
        { zIndex: 8 }
      ),
      imgLayer('t13_moon', 'Crescent Moon SVG', colSvgUrl('ny27-svg-11-crescent-moon'), 760, 104, 240, 240, {
        zIndex: 6,
      }),
      imgLayer(
        't13_seal',
        'Limited Edition Seal SVG',
        colSvgUrl('ny27-svg-36-limited-edition-2027-seal'),
        76,
        1612,
        196,
        196,
        { zIndex: 9 }
      ),
      txtLayer('t13_head', 'Blessing Title', 'PEACE, LUCK & ABUNDANCE', 80, 1480, 920, 52, '#FEF08A', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 2,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer(
        't13_body',
        'Blessing Body',
        'May every month of 2027 bring new wins, health, and bright opportunities.',
        308,
        1648,
        690,
        28,
        '#F8FAFC',
        {
          fontFamily: 'Montserrat',
          fontWeight: '500',
          textAlign: 'left',
          letterSpacing: 0,
          lineHeight: 1.42,
          zIndex: 10,
        }
      ),
    ]),
  },
  {
    id: 'ny27-col-t14-love-and-joy-status',
    name: 'Warm Wishes & Joy \u2014 WhatsApp Status',
    category: 'New Year 2027',
    description:
      'Cheerful greeting status featuring HNY Playful Lettering, Floating Heart Balloon, Smiley Flower, Happy Sun & Decorative Bow SVG.',
    size: WHATSAPP,
    state: singleArtboardState(WHATSAPP, '#F6F2E9', [
      imgLayer(
        'ny27-col-t14-love-and-joy-status_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-editorial-ivory.webp',
        0,
        0,
        1080,
        1920,
        { zIndex: 1 }
      ),
      imgLayer('t14_orgfw', 'Organic Fireworks SVG', colSvgUrl('ny27-svg-20-organic-fireworks'), 40, 80, 1000, 920, {
        zIndex: 2,
        opacity: 0.35,
      }),
      imgLayer(
        't14_heart',
        'Floating Heart Balloon',
        '/images/studio-2026/nb3-27-col-32-floating-heart-balloon.webp',
        610,
        120,
        400,
        500,
        { zIndex: 5, rotation: 10 }
      ),
      imgLayer('t14_sun', 'Happy Sun', '/images/studio-2026/nb3-27-col-17-happy-sun.webp', 70, 140, 350, 350, {
        zIndex: 5,
        rotation: -8,
      }),
      imgLayer(
        't14_playful',
        'HNY Playful Lettering',
        '/images/studio-2026/nb3-27-col-14-hny-playful-lettering.webp',
        70,
        560,
        940,
        540,
        { zIndex: 7 }
      ),
      imgLayer(
        't14_flower',
        'Smiley Flower',
        '/images/studio-2026/nb3-27-col-46-smiley-flower.webp',
        300,
        1090,
        480,
        500,
        { zIndex: 8 }
      ),
      imgLayer('t14_bow', 'Decorative Bow SVG', colSvgUrl('ny27-svg-24-decorative-bow'), 415, 220, 250, 250, {
        zIndex: 6,
        rotation: -4,
      }),
      txtLayer('t14_msg', 'Warm Message', 'SENDING LOVE & BRIGHT BEGINNINGS', 90, 1636, 900, 42, '#1E3A8A', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 1,
        lineHeight: 1.15,
        zIndex: 10,
      }),
      txtLayer('t14_yr', 'Year Tag', 'HAPPY NEW YEAR 2027', 90, 1790, 900, 28, '#E11D48', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 7,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t15-silver-starlight-status',
    name: 'Silver Starlight Midnight \u2014 WhatsApp Status',
    category: 'New Year 2027',
    description:
      'Sleek midnight silver celebration status using HNY Chrome Lettering, Metallic 2027 Balloons, Floating Celestial Moon, Silver Star Garland & Geometric Fireworks SVG.',
    size: WHATSAPP,
    state: singleArtboardState(WHATSAPP, '#0A1026', [
      imgLayer(
        'ny27-col-t15-silver-starlight-status_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-midnight-cobalt.webp',
        0,
        0,
        1080,
        1920,
        { zIndex: 1 }
      ),
      imgLayer('t15_gfw', 'Geometric Fireworks SVG', colSvgUrl('ny27-svg-19-geometric-fireworks'), 60, 300, 960, 960, {
        zIndex: 2,
        opacity: 0.35,
      }),
      imgLayer(
        't15_garland',
        'Silver Star Garland',
        '/images/studio-2026/nb3-27-col-40-silver-star-garland.webp',
        40,
        80,
        1000,
        380,
        { zIndex: 5 }
      ),
      imgLayer(
        't15_hny_c',
        'HNY Chrome Lettering',
        '/images/studio-2026/nb3-27-col-10-hny-chrome-lettering.webp',
        80,
        420,
        920,
        480,
        { zIndex: 7 }
      ),
      imgLayer(
        't15_bal27',
        'Metallic 2027 Balloons',
        '/images/studio-2026/nb3-27-col-31-metallic-2027-balloons.webp',
        60,
        890,
        960,
        420,
        { zIndex: 8 }
      ),
      imgLayer(
        't15_moon',
        'Floating Celestial Moon',
        '/images/studio-2026/nb3-27-col-25-floating-celestial-moon.webp',
        310,
        1300,
        460,
        440,
        { zIndex: 7 }
      ),
      imgLayer('t15_shoot', 'Shooting Star SVG', colSvgUrl('ny27-svg-10-shooting-star'), 70, 1400, 260, 260, {
        zIndex: 6,
      }),
      txtLayer('t15_note', 'Midnight Note', 'SHINE BRIGHTER THAN EVER IN 2027', 100, 1780, 880, 30, '#E2E8F0', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 5,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t16-retro-countdown-status',
    name: 'Retro Psychedelic Party \u2014 WhatsApp Status',
    category: 'New Year 2027',
    description:
      'Vibrant 70s/2027 party status uniting Melting Dimensional 2027, Star Character, Premium Party Popper, Confetti Explosion & Retro/Psychedelic 2027 SVGs.',
    size: WHATSAPP,
    state: singleArtboardState(WHATSAPP, '#FACC15', [
      imgLayer(
        'ny27-col-t16-retro-countdown-status_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-acid-yellow.webp',
        0,
        0,
        1080,
        1920,
        { zIndex: 1 }
      ),
      imgLayer(
        't16_conf',
        'Celebration Confetti Explosion',
        '/images/studio-2026/nb3-27-col-28-celebration-confetti-explosion.webp',
        30,
        80,
        1020,
        1020,
        { zIndex: 2, opacity: 0.85 }
      ),
      imgLayer(
        't16_retro27',
        'Retro Dimensional 2027 SVG',
        colSvgUrl('ny27-svg-04-retro-dimensional-2027'),
        90,
        160,
        900,
        380,
        { zIndex: 5 }
      ),
      imgLayer(
        't16_melt27',
        'Melting Dimensional 2027',
        '/images/studio-2026/nb3-27-col-07-melting-dimensional-2027.webp',
        70,
        590,
        940,
        480,
        { zIndex: 7 }
      ),
      imgLayer(
        't16_star',
        'Star Character',
        '/images/studio-2026/nb3-27-col-16-star-character.webp',
        100,
        1090,
        420,
        420,
        { zIndex: 8, rotation: -8 }
      ),
      imgLayer(
        't16_popper',
        'Premium Party Popper',
        '/images/studio-2026/nb3-27-col-29-premium-party-popper.webp',
        550,
        1090,
        440,
        440,
        { zIndex: 8 }
      ),
      imgLayer('t16_psych', 'Psychedelic 2027 SVG', colSvgUrl('ny27-svg-08-psychedelic-2027'), 240, 1520, 600, 240, {
        zIndex: 9,
      }),
      txtLayer(
        't16_copy',
        'Party Line',
        'NEW YEAR \u00b7 FULL COLOR \u00b7 ZERO LIMITS',
        90,
        1796,
        900,
        36,
        '#0B0D14',
        { fontFamily: 'Syne', fontWeight: '800', textAlign: 'center', letterSpacing: 2, lineHeight: 1.08, zIndex: 10 }
      ),
    ]),
  },
  {
    id: 'ny27-col-t17-keynote-future-landscape',
    name: '2027 Vision Keynote & Awards \u2014 16:9 Banner',
    category: 'New Year 2027',
    description:
      'Widescreen keynote/conference header pairing Futuristic Celebration Trophy, Liquid Chrome 2027, Digital Countdown Cube, Chrome Starburst & Modular Pattern SVG.',
    size: LANDSCAPE,
    state: singleArtboardState(LANDSCAPE, '#0A1026', [
      imgLayer(
        'ny27-col-t17-keynote-future-landscape_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-midnight-cobalt.webp',
        0,
        0,
        1920,
        1080,
        { zIndex: 1 }
      ),
      imgLayer(
        't17_pat',
        'Modular Geometric Pattern SVG',
        colSvgUrl('ny27-svg-29-modular-geometric-pattern'),
        0,
        0,
        1920,
        1080,
        { zIndex: 2, opacity: 0.14 }
      ),
      imgLayer('t17_portal', 'Futuristic Portal SVG', colSvgUrl('ny27-svg-31-futuristic-portal'), 1080, 60, 860, 860, {
        zIndex: 3,
        opacity: 0.35,
      }),
      imgLayer(
        't17_trophy',
        'Futuristic Celebration Trophy',
        '/images/studio-2026/nb3-27-col-45-futuristic-celebration-trophy.webp',
        1180,
        110,
        640,
        860,
        { zIndex: 7 }
      ),
      imgLayer(
        't17_cube',
        'Digital Countdown Cube',
        '/images/studio-2026/nb3-27-col-43-digital-countdown-cube.webp',
        930,
        590,
        340,
        340,
        { zIndex: 8, rotation: -8 }
      ),
      imgLayer(
        't17_burst',
        'Liquid Chrome Starburst',
        '/images/studio-2026/nb3-27-col-24-liquid-chrome-starburst.webp',
        1610,
        90,
        240,
        240,
        { zIndex: 8 }
      ),
      imgLayer(
        't17_chrome',
        'Liquid Chrome 2027',
        '/images/studio-2026/nb3-27-col-02-liquid-chrome-2027.webp',
        100,
        240,
        840,
        380,
        { zIndex: 7 }
      ),
      imgLayer('t17_future', 'Future Symbol SVG', colSvgUrl('ny27-svg-34-future-symbol'), 110, 92, 110, 110, {
        zIndex: 8,
      }),
      txtLayer('t17_eyebrow', 'Keynote Eyebrow', 'ANNUAL VISION KEYNOTE & AWARDS', 244, 124, 720, 28, '#38BDF8', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'left',
        letterSpacing: 6,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer('t17_title', 'Keynote Headline', 'DESIGNING THE NEXT DECADE', 110, 650, 820, 64, '#FFFFFF', {
        fontFamily: 'Syne',
        fontWeight: '800',
        textAlign: 'left',
        letterSpacing: 0,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer(
        't17_meta',
        'Date & Location',
        'JANUARY 2027  \u00b7  LIVE GLOBAL STREAM',
        110,
        860,
        820,
        26,
        '#93C5FD',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '700',
          textAlign: 'left',
          letterSpacing: 5,
          lineHeight: 1.08,
          zIndex: 10,
        }
      ),
    ]),
  },
  {
    id: 'ny27-col-t18-midnight-fireworks-landscape',
    name: 'Grand Midnight Fireworks Gala \u2014 16:9 Header',
    category: 'New Year 2027',
    description:
      'Cinematic widescreen gala hero uniting Royal Gold 2027, Golden & Electric-Blue Fireworks, Golden Clock at Midnight, Champagne Bottle & Ornamental Corners SVG.',
    size: LANDSCAPE,
    state: singleArtboardState(LANDSCAPE, '#0B0B0F', [
      imgLayer(
        'ny27-col-t18-midnight-fireworks-landscape_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-obsidian-gold.webp',
        0,
        0,
        1920,
        1080,
        { zIndex: 1 }
      ),
      imgLayer(
        't18_fw_g',
        'Golden Fireworks Explosion',
        '/images/studio-2026/nb3-27-col-26-golden-fireworks-explosion.webp',
        60,
        -40,
        780,
        780,
        { zIndex: 2, opacity: 0.82 }
      ),
      imgLayer(
        't18_fw_b',
        'Electric-Blue Fireworks',
        '/images/studio-2026/nb3-27-col-27-electric-blue-fireworks.webp',
        1140,
        -20,
        760,
        760,
        { zIndex: 2, opacity: 0.78 }
      ),
      imgLayer(
        't18_corners',
        'Ornamental Corners SVG',
        colSvgUrl('ny27-svg-26-ornamental-corner-decorations'),
        54,
        44,
        1812,
        992,
        { zIndex: 4, opacity: 0.78 }
      ),
      imgLayer(
        't18_clock',
        'Golden Clock at Midnight',
        '/images/studio-2026/nb3-27-col-37-golden-clock-at-midnight.webp',
        120,
        520,
        380,
        380,
        { zIndex: 6 }
      ),
      imgLayer(
        't18_bottle',
        'Golden Champagne Bottle',
        '/images/studio-2026/nb3-27-col-35-golden-champagne-bottle-sculpture.webp',
        1460,
        460,
        360,
        490,
        { zIndex: 6, rotation: 7 }
      ),
      imgLayer(
        't18_gold27',
        'Royal Gold 2027',
        '/images/studio-2026/nb3-27-col-03-royal-gold-2027.webp',
        460,
        230,
        1000,
        520,
        { zIndex: 8 }
      ),
      txtLayer('t18_eyebrow', 'Top Title', 'GRAND NEW YEAR CELEBRATION', 420, 136, 1080, 36, '#FDE68A', {
        fontFamily: 'Cormorant Garamond',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 12,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer('t18_sub', 'Bottom Line', 'RING IN 2027 WITH RADIANCE & STYLE', 420, 816, 1080, 44, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
        lineHeight: 1.08,
        zIndex: 10,
      }),
    ]),
  },
  {
    id: 'ny27-col-t19-street-festival-landscape',
    name: '2027 Street Festival Billboard \u2014 16:9 Wide',
    category: 'New Year 2027',
    description:
      'Bold outdoor billboard combining Electric Yellow 2027, HNY Bubble Lettering, Iconic Smiley, 2027 Sneaker, Inflatable Star & Electric 2027 / Five-Point Star SVGs.',
    size: LANDSCAPE,
    state: singleArtboardState(LANDSCAPE, '#1D4ED8', [
      imgLayer(
        'ny27-col-t19-street-festival-landscape_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-electric-blue.webp',
        0,
        0,
        1920,
        1080,
        { zIndex: 1 }
      ),
      imgLayer(
        't19_burst',
        'Explosive Geometric Burst SVG',
        colSvgUrl('ny27-svg-27-explosive-geometric-burst'),
        940,
        20,
        960,
        960,
        { zIndex: 2, opacity: 0.28 }
      ),
      rectLayer('t19_strip', 'Bottom Black Ticker', 0, 966, 1920, 114, '#0B0D14', { zIndex: 3 }),
      imgLayer(
        't19_hny',
        'HNY Bubble Lettering',
        '/images/studio-2026/nb3-27-col-09-hny-bubble-lettering.webp',
        84,
        70,
        640,
        370,
        { zIndex: 6 }
      ),
      imgLayer(
        't19_el27',
        'Electric Yellow 2027',
        '/images/studio-2026/nb3-27-col-01-electric-yellow-2027.webp',
        74,
        420,
        880,
        440,
        { zIndex: 8 }
      ),
      imgLayer(
        't19_sneaker',
        '2027 Sneaker Sculpture',
        '/images/studio-2026/nb3-27-col-48-2027-sneaker-sculpture.webp',
        1040,
        210,
        740,
        560,
        { zIndex: 7, rotation: -10 }
      ),
      imgLayer(
        't19_smiley',
        'The Iconic Smiley',
        '/images/studio-2026/nb3-27-col-15-the-iconic-smiley.webp',
        1570,
        590,
        280,
        280,
        { zIndex: 9, rotation: 12 }
      ),
      imgLayer(
        't19_star',
        'Inflatable Five-Point Star',
        '/images/studio-2026/nb3-27-col-21-inflatable-five-point-star.webp',
        950,
        90,
        240,
        240,
        { zIndex: 6, rotation: -12 }
      ),
      imgLayer(
        't19_star_svg',
        'Five-Point Star SVG',
        colSvgUrl('ny27-svg-09-five-point-celebration-star'),
        1650,
        84,
        180,
        180,
        { zIndex: 6 }
      ),
      txtLayer(
        't19_ticker',
        'Billboard Ticker',
        'MUSIC  \u00b7  DESIGN  \u00b7  STREET CULTURE  \u00b7  JANUARY 01, 2027  \u00b7  ALL NIGHT LIVE',
        60,
        1002,
        1800,
        32,
        '#FACC15',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 6,
          lineHeight: 1.08,
          zIndex: 10,
        }
      ),
    ]),
  },
  {
    id: 'ny27-col-t20-holographic-showcase-landscape',
    name: 'Holographic Studio 2027 \u2014 16:9 Showcase',
    category: 'New Year 2027',
    description:
      'Hero showcase banner for the entire 2027 collection featuring Holographic 2027, Portal Ring, Liquid Chrome Sculpture, Cosmic Eye, Butterfly & Signature Symbol SVG.',
    size: LANDSCAPE,
    state: singleArtboardState(LANDSCAPE, '#121026', [
      imgLayer(
        'ny27-col-t20-holographic-showcase-landscape_bg',
        'Collection Studio Backdrop',
        '/images/studio-2026/ny27-bg-holo-aurora.webp',
        0,
        0,
        1920,
        1080,
        { zIndex: 1 }
      ),
      imgLayer(
        't20_portal',
        'Holographic Portal Ring',
        '/images/studio-2026/nb3-27-col-42-holographic-portal-ring.webp',
        560,
        90,
        800,
        800,
        { zIndex: 3, opacity: 0.88 }
      ),
      imgLayer(
        't20_sculp',
        'Liquid Chrome Sculpture',
        '/images/studio-2026/nb3-27-col-44-liquid-chrome-sculpture.webp',
        70,
        260,
        440,
        440,
        { zIndex: 6, rotation: -10 }
      ),
      imgLayer(
        't20_butterfly',
        'New Beginnings Butterfly',
        '/images/studio-2026/nb3-27-col-50-new-beginnings-butterfly.webp',
        1410,
        170,
        420,
        420,
        { zIndex: 6, rotation: 10 }
      ),
      imgLayer('t20_eye', 'Cosmic Eye', '/images/studio-2026/nb3-27-col-49-cosmic-eye.webp', 1440, 600, 340, 340, {
        zIndex: 7,
        rotation: -8,
      }),
      imgLayer(
        't20_holo27',
        'Holographic 2027',
        '/images/studio-2026/nb3-27-col-06-holographic-2027.webp',
        420,
        270,
        1080,
        520,
        { zIndex: 8 }
      ),
      imgLayer(
        't20_sig',
        'Creative Signature Symbol',
        colSvgUrl('ny27-svg-40-creative-signature-symbol'),
        96,
        86,
        128,
        128,
        { zIndex: 9 }
      ),
      imgLayer('t20_dia', 'Holographic Diamond SVG', colSvgUrl('ny27-svg-33-holographic-diamond'), 120, 760, 210, 210, {
        zIndex: 7,
      }),
      txtLayer('t20_brand', 'Top Brand Header', 'NEW YEAR 2027 CREATIVE ASSET UNIVERSE', 252, 124, 900, 28, '#E0F2FE', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'left',
        letterSpacing: 7,
        lineHeight: 1.08,
        zIndex: 10,
      }),
      txtLayer(
        't20_tagline',
        'Bottom Tagline',
        '90 MODULAR ASSETS  \u00b7  INFINITE COMPOSITIONS',
        420,
        888,
        1080,
        44,
        '#FFFFFF',
        { fontFamily: 'Syne', fontWeight: '800', textAlign: 'center', letterSpacing: 3, lineHeight: 1.08, zIndex: 10 }
      ),
    ]),
  },
];
