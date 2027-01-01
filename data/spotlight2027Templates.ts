import { CanvasSize } from '../types';
import type { StarterTemplate } from './templates';
import { singleArtboardState, imgLayer, txtLayer, rectLayer, fullBleedTextureUrl, badgeUrl } from './flagshipTemplates';

const PORTRAIT: CanvasSize = { width: 1080, height: 1350, name: 'Portrait (4:5)' };
const SQUARE: CanvasSize = { width: 1080, height: 1080, name: 'Square (1080x1080)' };

function radialGlowUrl(color: string, peakOpacity = 0.65): string {
  const safeOpacity = Math.max(0.05, Math.min(1, peakOpacity));
  const midOpacity = +(safeOpacity * 0.48).toFixed(3);
  const tailOpacity = +(safeOpacity * 0.14).toFixed(3);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${color}" stop-opacity="${safeOpacity}"/><stop offset="40%" stop-color="${color}" stop-opacity="${midOpacity}"/><stop offset="74%" stop-color="${color}" stop-opacity="${tailOpacity}"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><rect width="400" height="400" fill="url(#g)"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function radialGlowLayer(
  id: string,
  name: string,
  x: number,
  y: number,
  size: number,
  color: string,
  opacity = 0.58,
  zIndex = 1
) {
  return imgLayer(id, name, radialGlowUrl(color, opacity), x, y, size, size, {
    opacity: 1,
    zIndex,
  });
}

/**
 * 8 Eye-Catching 2027 Spotlight Templates
 * Engineered with true Type-Behind-Subject depth sandwiching, 10:1 editorial scale contrast,
 * atmospheric radial lighting halos, tactile film-grain textures, and photorealistic local NB3 3D cutouts.
 * Every text, badge, shape, and cutout layer is 100% live and editable on canvas.
 */
export const SPOTLIGHT_2027_TEMPLATES: StarterTemplate[] = [
  // 1. CHROME SONIC — Spiked Liquid Chrome Headphones Poster (Type-Behind-Subject)
  {
    id: 'spot27-chrome-sonic',
    name: 'Chrome Sonic — Y2K Liquid Audio Drop',
    category: 'Studio Masterpieces',
    description: 'Type-behind-subject liquid chrome poster with spiked 3D headphones, crimson aura, and molten frame.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#07070B', [
      radialGlowLayer('s27_1_glow1', 'Crimson Studio Halo', 40, 160, 1000, '#E11D48', 0.62, 1),
      radialGlowLayer('s27_1_glow2', 'Silver Rim Glow', 190, 360, 700, '#E4E4E7', 0.24, 1),
      imgLayer('s27_1_grain', '35mm Film Grain', fullBleedTextureUrl('filmBurnCrimson', 1080, 1350), 0, 0, 1080, 1350, {
        opacity: 0.32,
        blendMode: 'screen',
        zIndex: 2,
      }),
      imgLayer(
        's27_1_frame',
        'Molten Chrome Poster Frame',
        '/images/studio-2026/nb3-27-chrome-molten-chrome-poster-frame.webp',
        36,
        92,
        1008,
        1180,
        { opacity: 0.9, zIndex: 3 }
      ),
      txtLayer(
        's27_1_eyebrow',
        'Series Index',
        'AURA ACOUSTICS  //  SERIES 09  //  EDITION 2027',
        96,
        46,
        888,
        19,
        '#FDA4AF',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 5,
          textAlign: 'center',
          zIndex: 5,
        }
      ),
      // Giant background word sandwiched BEHIND the 3D headphones
      txtLayer('s27_1_giant', 'Monumental Depth Type', 'SONIC', 40, 185, 1000, 232, '#FAFAFA', {
        fontFamily: 'Syne',
        fontWeight: '900',
        letterSpacing: -8,
        textAlign: 'center',
        opacity: 0.95,
        surfaceEffect: { enabled: true, preset: 'liquid-chrome', intensity: 1.15 },
        zIndex: 4,
      }),
      imgLayer(
        's27_1_hero',
        'Spiked Chrome Studio Headphones',
        '/images/studio-2026/nb3-27-chrome-spiked-chrome-studio-headphones.webp',
        165,
        290,
        750,
        750,
        { rotation: -6, zIndex: 6 }
      ),
      imgLayer(
        's27_1_star',
        '8-Point Chrome Star',
        '/images/studio-2026/nb3-27-chrome-eight-point-chrome-compass-star.webp',
        810,
        220,
        175,
        175,
        { rotation: 14, zIndex: 7 }
      ),
      rectLayer('s27_1_rule', 'Hairline Divider', 110, 1058, 860, 2, '#F43F5E', { opacity: 0.75, zIndex: 7 }),
      txtLayer('s27_1_sub', 'Product Spec', '40HR SPATIAL ANC  •  TITANIUM DRIVERS', 110, 1084, 540, 18, '#E4E4E7', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 2,
        zIndex: 8,
      }),
      txtLayer('s27_1_price', 'Offer Price', '₦185,000', 110, 1130, 420, 52, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -1,
        zIndex: 8,
      }),
      rectLayer('s27_1_cta_bg', 'CTA Pill', 666, 1106, 304, 72, '#E11D48', { cornerRadius: 36, zIndex: 8 }),
      txtLayer('s27_1_cta_txt', 'CTA Label', 'ORDER DROP 09', 666, 1130, 304, 22, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        letterSpacing: 2,
        textAlign: 'center',
        zIndex: 9,
      }),
    ]),
  },

  // 2. DANG! GLOW — Luxury Melanin Skincare Editorial Ad
  {
    id: 'spot27-dang-glow-serum',
    name: 'Luxury Glow Serum — Skincare Editorial Ad',
    category: 'African Market',
    description:
      'Warm obsidian and 24K amber beauty editorial with 3D serum dropper, editorial serif, and Naira price anchor.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#0E0A08', [
      radialGlowLayer('s27_2_glow', '24K Amber Backlight', 90, 240, 900, '#D97706', 0.64, 1),
      radialGlowLayer('s27_2_glow2', 'Warm Gold Rim', 240, 400, 600, '#FDE68A', 0.32, 1),
      rectLayer('s27_2_frame', 'Editorial Inner Border', 48, 48, 984, 1254, 'transparent', {
        stroke: '#D97706',
        strokeWidth: 2,
        opacity: 0.45,
        cornerRadius: 24,
        zIndex: 2,
      }),
      txtLayer('s27_2_brand', 'Brand Masthead', 'MAISON GLOW  ·  LAGOS', 88, 92, 904, 22, '#F59E0B', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 7,
        textAlign: 'center',
        zIndex: 4,
      }),
      txtLayer('s27_2_h1', 'Editorial Serif Title', 'GLASS SKIN\nIN 14 DAYS.', 72, 148, 936, 118, '#FAF5EE', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        lineHeight: 0.96,
        letterSpacing: -2,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        's27_2_drop',
        '3D Golden Serum Splash',
        '/images/studio-2026/nb3-27-beauty-golden-serum-drop.webp',
        120,
        470,
        420,
        420,
        { rotation: -12, opacity: 0.9, zIndex: 5 }
      ),
      imgLayer(
        's27_2_hero',
        '3D Luxury Serum Dropper',
        '/images/studio-2026/nb3-27-beauty-serum-dropper.webp',
        260,
        395,
        590,
        590,
        { rotation: 7, zIndex: 6 }
      ),
      rectLayer('s27_2_card', 'Offer Glass Card', 84, 1020, 912, 222, '#1A130F', {
        cornerRadius: 24,
        stroke: '#F59E0B',
        strokeWidth: 2,
        opacity: 0.94,
        zIndex: 7,
      }),
      txtLayer('s27_2_prod', 'Formula Line', '15% VITAMIN C  +  NIACINAMIDE ELIXIR', 124, 1054, 560, 20, '#FCD34D', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 3,
        zIndex: 8,
      }),
      txtLayer('s27_2_price', 'Naira Price', '₦28,500', 124, 1098, 340, 62, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        zIndex: 8,
      }),
      txtLayer(
        's27_2_was',
        'Compare Anchor',
        'WAS ₦36,000  ·  SAME-DAY LAGOS DELIVERY',
        124,
        1178,
        520,
        18,
        '#A8A29E',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 2,
          zIndex: 8,
        }
      ),
      rectLayer('s27_2_cta', 'Gold CTA Button', 676, 1094, 282, 74, '#F59E0B', { cornerRadius: 37, zIndex: 8 }),
      txtLayer('s27_2_cta_t', 'CTA Copy', 'SHOP SERUM', 676, 1118, 282, 22, '#0E0A08', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: 2,
        textAlign: 'center',
        zIndex: 9,
      }),
    ]),
  },

  // 3. DETTY DECEMBER — Lagos Afrobeats Festival Poster
  {
    id: 'spot27-detty-december-lagos',
    name: 'Detty December — Lagos Afrobeats Festival',
    category: 'Club & Nightlife',
    description:
      'High-energy Lagos nightlife festival poster with giant depth type behind 3D Afrobeats dancer & gold disco ball.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#090B1E', [
      radialGlowLayer('s27_3_g1', 'Electric Violet Glow', -160, 60, 920, '#7C3AED', 0.65, 1),
      radialGlowLayer('s27_3_g2', 'Lagos Gold Glow', 280, 340, 920, '#F59E0B', 0.56, 1),
      imgLayer(
        's27_3_disco',
        '3D Gold Disco Ball',
        '/images/studio-2026/nb3-27-music-disco-ball-gold.webp',
        720,
        55,
        290,
        290,
        { rotation: 10, zIndex: 3 }
      ),
      txtLayer('s27_3_top', 'Venue Eyebrow', 'LANDMARK BEACH · VICTORIA ISLAND · DEC 29', 72, 82, 680, 21, '#FDE68A', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 4,
        zIndex: 4,
      }),
      txtLayer('s27_3_giant', 'Giant City Depth Type', 'LAGOS\nNIGHTS', 44, 152, 992, 198, '#FACC15', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        lineHeight: 0.88,
        letterSpacing: 4,
        textAlign: 'center',
        surfaceEffect: { enabled: true, preset: 'gold-chrome', intensity: 1.1 },
        zIndex: 4,
      }),
      imgLayer(
        's27_3_dancer',
        '3D Afrobeats Headliner',
        '/images/studio-2026/nb3-27-chr-afrobeats-dancer.webp',
        175,
        340,
        730,
        730,
        { zIndex: 6 }
      ),
      imgLayer(
        's27_3_drum',
        '3D Talking Drum',
        '/images/studio-2026/nb3-27-music-talking-drum.webp',
        54,
        760,
        260,
        260,
        { rotation: -16, zIndex: 7 }
      ),
      imgLayer('s27_3_badge', 'VIP Badge', badgeUrl('VIP TABLES', 'starburst', 'gold'), 775, 760, 240, 240, {
        rotation: 12,
        zIndex: 7,
      }),
      rectLayer('s27_3_bar', 'Bottom Ticket Strip', 64, 1085, 952, 195, '#121633', {
        cornerRadius: 24,
        stroke: '#FACC15',
        strokeWidth: 2,
        zIndex: 8,
      }),
      txtLayer(
        's27_3_lineup',
        'Lineup Header',
        'AFROBEATS  •  AMAPIANO  •  LIVE DRUMS',
        100,
        1118,
        600,
        24,
        '#FFFFFF',
        {
          fontFamily: 'Space Grotesk',
          fontWeight: '800',
          letterSpacing: 2,
          zIndex: 9,
        }
      ),
      txtLayer(
        's27_3_doors',
        'Doors & Entry',
        'DOORS 8PM  ·  EARLY BIRD ₦25,000  ·  VIP ₦250,000',
        100,
        1172,
        620,
        20,
        '#C7D2FE',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 1.5,
          zIndex: 9,
        }
      ),
      rectLayer('s27_3_cta', 'Ticket CTA', 736, 1140, 246, 78, '#FACC15', { cornerRadius: 16, zIndex: 9 }),
      txtLayer('s27_3_cta_t', 'Ticket CTA Label', 'GET PASSES', 736, 1166, 246, 22, '#090B1E', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
        zIndex: 10,
      }),
    ]),
  },

  // 4. 450GSM ARCHIVE — Swiss Brutalist Streetwear Drop (Light Chalk + Acid Lime)
  {
    id: 'spot27-450gsm-archive-drop',
    name: '450GSM Archive — Swiss Streetwear Drop',
    category: 'Streetwear',
    description:
      'High-contrast chalk ivory, jet black, and acid chartreuse brutalist streetwear drop with 3D model cutout.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#F2F0E8', [
      rectLayer('s27_4_grid_top', 'Top Grid Rule', 56, 56, 968, 3, '#111113', { zIndex: 2 }),
      rectLayer('s27_4_acid_band', 'Acid Accent Block', 56, 620, 968, 250, '#C8FF00', { zIndex: 2 }),
      txtLayer('s27_4_meta_l', 'Brand Spec Left', 'STREET HEART ARCHIVE // 004', 56, 78, 520, 20, '#111113', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 3,
        zIndex: 3,
      }),
      txtLayer('s27_4_meta_r', 'Brand Spec Right', 'LAGOS — LONDON', 680, 78, 344, 20, '#111113', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 3,
        textAlign: 'right',
        zIndex: 3,
      }),
      txtLayer('s27_4_giant', 'Brutalist Giant Type', '450GSM\nHEAVY.', 48, 126, 984, 184, '#09090B', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        lineHeight: 0.9,
        letterSpacing: -7,
        zIndex: 4,
      }),
      imgLayer(
        's27_4_model',
        '3D Streetwear Editorial Model',
        '/images/studio-2026/nb3-27-chr-streetwear-model.webp',
        215,
        355,
        690,
        690,
        { zIndex: 6 }
      ),
      imgLayer(
        's27_4_star',
        'Chrome Compass Emblem',
        '/images/studio-2026/nb3-27-chrome-eight-point-chrome-compass-star.webp',
        785,
        130,
        210,
        210,
        { rotation: 10, zIndex: 7 }
      ),
      rectLayer('s27_4_bottom_box', 'Bottom Spec Box', 56, 1068, 968, 214, '#09090B', { cornerRadius: 18, zIndex: 8 }),
      txtLayer(
        's27_4_spec',
        'Garment Specs',
        '450GSM FRENCH TERRY · ACID WASH · PUFF INK',
        96,
        1106,
        610,
        20,
        '#C8FF00',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 1.5,
          zIndex: 9,
        }
      ),
      txtLayer('s27_4_price', 'Drop Price', '$88  //  ₦135,000', 96, 1158, 520, 52, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -1,
        zIndex: 9,
      }),
      rectLayer('s27_4_cta', 'Acid CTA', 710, 1138, 274, 76, '#C8FF00', { cornerRadius: 12, zIndex: 9 }),
      txtLayer('s27_4_cta_t', 'CTA Text', 'CLAIM DROP', 710, 1164, 274, 22, '#09090B', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
        zIndex: 10,
      }),
    ]),
  },

  // 5. SMASH HOUSE — High-Impact QSR Burger Drop
  {
    id: 'spot27-smash-burger-qsr',
    name: 'Smash House — Bold QSR Burger Promo',
    category: 'Food & QSR',
    description:
      'Appetite-triggering crimson and butter-cream QSR ad with giant stacked type behind 3D double smash burger.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#991B1B', [
      radialGlowLayer('s27_5_glow', 'Warm Grill Halo', 40, 40, 1000, '#F59E0B', 0.58, 1),
      rectLayer('s27_5_border', 'Diner Frame', 38, 38, 1004, 1004, 'transparent', {
        stroke: '#FEF3C7',
        strokeWidth: 3,
        opacity: 0.45,
        cornerRadius: 28,
        zIndex: 2,
      }),
      txtLayer('s27_5_eyebrow', 'QSR Tag', 'SMASH HOUSE LAGOS  ·  FRESH OFF THE IRON', 72, 74, 936, 20, '#FDE68A', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 5,
        textAlign: 'center',
        zIndex: 3,
      }),
      txtLayer('s27_5_giant', 'Monumental Burger Type', 'DOUBLE\nSMASH', 40, 118, 1000, 198, '#FEF3C7', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        lineHeight: 0.86,
        letterSpacing: 5,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        's27_5_burger',
        '3D Double Cheese Smash Burger',
        '/images/studio-2026/nb3-27-food-double-cheese-beef-burger.webp',
        215,
        245,
        650,
        650,
        { rotation: -4, zIndex: 6 }
      ),
      imgLayer('s27_5_badge', 'Hot Deal Starburst', badgeUrl('₦9,500', 'starburst', 'gold'), 756, 210, 240, 240, {
        rotation: 12,
        zIndex: 7,
      }),
      rectLayer('s27_5_bar', 'Order Bar', 72, 892, 936, 110, '#1C090A', { cornerRadius: 20, zIndex: 8 }),
      txtLayer(
        's27_5_sub',
        'Combo Details',
        'AGED CHEDDAR  +  CRISPY FRIES  +  CHILLED COLA',
        108,
        935,
        600,
        20,
        '#FEF3C7',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 1.5,
          zIndex: 9,
        }
      ),
      rectLayer('s27_5_cta', 'Order CTA', 736, 914, 240, 66, '#FACC15', { cornerRadius: 33, zIndex: 9 }),
      txtLayer('s27_5_cta_t', 'Order Label', 'ORDER NOW', 736, 936, 240, 21, '#1C090A', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
        zIndex: 10,
      }),
    ]),
  },

  // 6. KANO MATCHA & ESPRESSO — Editorial Cafe Poster
  {
    id: 'spot27-kano-matcha-cafe',
    name: 'Kano Matcha — Artisanal Cafe Editorial',
    category: 'Food & QSR',
    description:
      'Warm sage linen, forest green, and terracotta specialty cafe poster with 3D iced matcha and croissant cube.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#EBE7DB', [
      rectLayer('s27_6_panel', 'Forest Editorial Arch Card', 72, 410, 936, 620, '#143628', {
        cornerRadius: 42,
        zIndex: 2,
      }),
      txtLayer(
        's27_6_eyebrow',
        'Cafe Header',
        'KANO ROASTERS  ·  MORNING RITUAL  ·  07:00 – 19:00',
        72,
        82,
        936,
        19,
        '#143628',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 5,
          textAlign: 'center',
          zIndex: 3,
        }
      ),
      txtLayer('s27_6_title', 'Serif Editorial Title', 'CEREMONIAL\nICED MATCHA.', 72, 134, 936, 112, '#143628', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        lineHeight: 0.96,
        letterSpacing: -2,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        's27_6_matcha',
        '3D Iced Matcha Latte',
        '/images/studio-2026/nb3-27-food-iced-matcha.webp',
        120,
        360,
        560,
        560,
        { rotation: -5, zIndex: 6 }
      ),
      imgLayer(
        's27_6_croissant',
        '3D Cube Croissant',
        '/images/studio-2026/nb3-27-food-croissant-cube.webp',
        560,
        575,
        390,
        390,
        { rotation: 8, zIndex: 7 }
      ),
      rectLayer('s27_6_pill', 'Terracotta Pairing Pill', 610, 465, 340, 74, '#C85A28', { cornerRadius: 37, zIndex: 7 }),
      txtLayer('s27_6_pill_t', 'Pairing Copy', 'MORNING SET · ₦7,500', 610, 490, 340, 21, '#FAF7F0', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 1.5,
        zIndex: 8,
      }),
      txtLayer(
        's27_6_foot',
        'Location Footer',
        'SINGLE-ORIGIN UJI MATCHA + BUTTER CROISSANT CUBE  ·  LEKKI PHASE 1',
        72,
        1104,
        936,
        22,
        '#143628',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 2,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
      rectLayer('s27_6_cta', 'Forest CTA', 340, 1170, 400, 76, '#143628', { cornerRadius: 38, zIndex: 8 }),
      txtLayer('s27_6_cta_t', 'CTA Label', 'VISIT THE BAR TODAY', 340, 1196, 400, 22, '#EBE7DB', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2.5,
        zIndex: 9,
      }),
    ]),
  },

  // 7. KOBO PAY — Global Naira & USD Fintech Card Launch
  {
    id: 'spot27-kobo-fintech-card',
    name: 'Kobo Pay — Modern Fintech Card Launch',
    category: 'Fintech & Crypto',
    description:
      'Crisp sapphire and electric-cyan fintech launch poster with 3D metallic gold card, mobile app, and KPI row.',
    size: SQUARE,
    state: singleArtboardState(SQUARE, '#06112B', [
      radialGlowLayer('s27_7_g1', 'Cyan Tech Halo', 290, 40, 860, '#0284C7', 0.62, 1),
      radialGlowLayer('s27_7_g2', 'Gold Accent Halo', 60, 310, 700, '#F59E0B', 0.38, 1),
      rectLayer('s27_7_pill', 'Brand Pill', 72, 68, 220, 48, '#0EA5E9', { cornerRadius: 24, zIndex: 3 }),
      txtLayer('s27_7_brand', 'Brand Text', 'KOBO PAY', 72, 80, 220, 21, '#06112B', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
        zIndex: 4,
      }),
      txtLayer('s27_7_h1', 'Fintech Headline', 'SPEND GLOBALLY.\nSETTLE IN SECONDS.', 72, 148, 660, 78, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        lineHeight: 1.0,
        letterSpacing: -3,
        zIndex: 4,
      }),
      txtLayer(
        's27_7_sub',
        'Subcopy',
        'Virtual USD, GBP & NGN cards with instant zero-friction business payouts.',
        72,
        336,
        520,
        24,
        '#BAE6FD',
        {
          fontFamily: 'Inter',
          fontWeight: '500',
          lineHeight: 1.35,
          zIndex: 4,
        }
      ),
      imgLayer(
        's27_7_phone',
        '3D Mobile Pay Phone',
        '/images/studio-2026/nb3-27-fintech-mobile-pay-phone.webp',
        560,
        240,
        460,
        460,
        { rotation: 8, zIndex: 5 }
      ),
      imgLayer(
        's27_7_card',
        '3D Metallic Gold Card',
        '/images/studio-2026/nb3-27-fintech-gold-card.webp',
        430,
        470,
        460,
        460,
        { rotation: -12, zIndex: 6 }
      ),
      rectLayer('s27_7_kpi1', 'KPI Box 1', 72, 740, 290, 128, '#0D1F49', {
        cornerRadius: 20,
        stroke: '#38BDF8',
        strokeWidth: 1.5,
        zIndex: 7,
      }),
      txtLayer('s27_7_k1v', 'KPI 1 Value', '0% FX', 102, 766, 230, 44, '#38BDF8', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        zIndex: 8,
      }),
      txtLayer('s27_7_k1l', 'KPI 1 Label', 'HIDDEN CARD FEES', 102, 824, 230, 16, '#CBD5E1', {
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 2,
        zIndex: 8,
      }),
      rectLayer('s27_7_cta', 'Open Account CTA', 72, 910, 340, 74, '#FFFFFF', { cornerRadius: 37, zIndex: 8 }),
      txtLayer('s27_7_cta_t', 'CTA Copy', 'OPEN FREE ACCOUNT', 72, 935, 340, 21, '#06112B', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
        zIndex: 9,
      }),
    ]),
  },

  // 8. MAISON OUD — Haute Parfumerie Print Editorial (Alabaster + Obsidian + Chrome Rose)
  {
    id: 'spot27-maison-oud-parfum',
    name: 'Maison Oud — Haute Parfumerie Print Editorial',
    category: 'Studio Masterpieces',
    description:
      'Gallery-grade alabaster print editorial with 3D crystal perfume flacon, liquid chrome rose, and Vogue typography.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#F7F4EE', [
      rectLayer('s27_8_outer', 'Outer Gallery Rule', 44, 44, 992, 1262, 'transparent', {
        stroke: '#111113',
        strokeWidth: 2,
        zIndex: 2,
      }),
      rectLayer('s27_8_inner', 'Inner Hairline Rule', 60, 60, 960, 1230, 'transparent', {
        stroke: '#111113',
        strokeWidth: 1,
        opacity: 0.35,
        zIndex: 2,
      }),
      txtLayer('s27_8_top', 'Editorial Issue', 'EXTRAIT DE PARFUM  ·  NO. 07  ·  100 ML', 88, 94, 904, 19, '#52525B', {
        fontFamily: 'Inter',
        fontWeight: '600',
        letterSpacing: 6,
        textAlign: 'center',
        zIndex: 3,
      }),
      txtLayer('s27_8_brand', 'Monumental Serif Brand', 'MAISON\nOUD', 72, 146, 936, 152, '#111113', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        lineHeight: 0.9,
        letterSpacing: -3,
        textAlign: 'center',
        zIndex: 4,
      }),
      imgLayer(
        's27_8_rose',
        'Liquid Chrome Thorned Rose',
        '/images/studio-2026/nb3-27-chrome-liquid-chrome-thorned-rose.webp',
        540,
        520,
        420,
        420,
        { rotation: 16, opacity: 0.9, zIndex: 5 }
      ),
      imgLayer(
        's27_8_flacon',
        '3D Crystal Perfume Flacon',
        '/images/studio-2026/nb3-27-beauty-crystal-perfume-flacon.webp',
        180,
        425,
        640,
        640,
        { zIndex: 6 }
      ),
      rectLayer('s27_8_rule', 'Bottom Editorial Rule', 110, 1086, 860, 1.5, '#111113', { opacity: 0.35, zIndex: 7 }),
      txtLayer(
        's27_8_notes',
        'Fragrance Notes',
        'SMOKED OUD  ·  DAMASCUS ROSE  ·  AMBERGRIS',
        110,
        1114,
        860,
        20,
        '#27272A',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 4,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
      txtLayer(
        's27_8_cta',
        'Store Line',
        'PRIVATE COLLECTION  —  ₦92,000  //  MAISONOUD.COM',
        110,
        1172,
        860,
        24,
        '#111113',
        {
          fontFamily: 'Playfair Display',
          fontWeight: '700',
          letterSpacing: 2,
          textAlign: 'center',
          zIndex: 8,
        }
      ),
    ]),
  },
];
