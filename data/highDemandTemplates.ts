import { StarterTemplate } from './templates';
import { STAGE_ATMOSPHERE_OVERLAY_PACKS } from '../constants/stageAtmosphereOverlaysPack';

const FLYER_PORTRAIT = { width: 1080, height: 1350, name: 'Instagram Portrait (4:5)' };
const FLYER_SQUARE = { width: 1080, height: 1080, name: 'Instagram Square (1:1)' };
const FLYER_STORY = { width: 1080, height: 1920, name: 'Story / WhatsApp Status (9:16)' };

const NB3_LOCAL = '/images/studio-2026';
const nb3 = (file: string) => `${NB3_LOCAL}/${file}.webp`;

const STAGE_FX_BY_ID = new Map((STAGE_ATMOSPHERE_OVERLAY_PACKS[0]?.items || []).map((item) => [item.id, item.svgData]));

const svgDataUrl = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const stageFx = (id: string): string => svgDataUrl(STAGE_FX_BY_ID.get(id) || '');

const imgLayer = (
  id: string,
  name: string,
  src: string,
  x: number,
  y: number,
  width: number,
  height: number,
  extra: Record<string, unknown> = {}
) => ({
  id,
  type: 'image',
  name,
  src,
  x,
  y,
  width,
  height,
  rotation: 0,
  opacity: 1,
  locked: false,
  visible: true,
  flipX: false,
  flipY: false,
  cornerRadius: 0,
  ...extra,
});

const txtLayer = (
  id: string,
  name: string,
  text: string,
  x: number,
  y: number,
  width: number,
  fontSize: number,
  color: string,
  extra: Record<string, unknown> = {}
) => {
  const lh = typeof extra.lineHeight === 'number' ? extra.lineHeight : 1.08;
  const lineCount = Math.max(1, String(text || '').split('\n').length);
  return {
    id,
    type: 'text',
    name,
    text,
    x,
    y,
    width,
    height: Math.round(fontSize * lh * lineCount),
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize,
    fontFamily: 'Outfit',
    fontWeight: '800',
    fontStyle: 'normal',
    color,
    textAlign: 'center',
    lineHeight: lh,
    letterSpacing: 0,
    ...extra,
  };
};

const rectLayer = (
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  extra: Record<string, unknown> = {}
) => ({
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
  color,
  cornerRadius: 20,
  ...extra,
});

const buildTemplateState = (size: { width: number; height: number }, bg: string, layers: any[]) => ({
  canvasBackgroundColor: bg,
  activeArtboardId: 'artboard-1',
  artboards: [
    {
      id: 'artboard-1',
      name: 'Main Design',
      x: 0,
      y: 0,
      width: size.width,
      height: size.height,
      backgroundColor: bg,
      layers,
    },
  ],
  layers,
});

/**
 * 24 Ready-to-Edit High-Demand Templates powered by Kreathief's live 3D Cutouts
 * and scalable Stage/Atmosphere Overlay packs across 5 top-converting verticals:
 * - Club / DJ & Detty December Posters (6)
 * - QSR / Food & Hospitality Menus (5)
 * - Streetwear Drops & Merch (5)
 * - Real Estate Listings (4)
 * - Fintech & Crypto Promos (4)
 */
export const HIGH_DEMAND_TEMPLATES: StarterTemplate[] = [
  // =========================================================================
  // CLUB / DJ & DETTY DECEMBER POSTERS (6 Templates)
  // =========================================================================
  {
    id: 'club-detty-december-lagos-rave',
    name: 'Detty December Lagos Rave Flyer',
    category: 'Club & Nightlife',
    description:
      'Electric Victoria Island nightlife poster with RGB crossing laser beams, violet stage fog, gold disco ball, DJ mixer controller, and VIP bottle sparkler.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#090314', [
      imgLayer('dd-bg', 'Nightlife Gradient Backdrop', stageFx('stg-bg-detty-december-nightlife'), 0, 0, 1080, 1350),
      imgLayer('dd-lasers', 'RGB Crossing Lasers', stageFx('stg-fx-rgb-laser-sweep'), 0, 0, 1080, 1080, {
        opacity: 0.78,
        blendMode: 'screen',
      }),
      imgLayer('dd-smoke', 'Violet Stage Smoke', stageFx('stg-fx-smoke-violet-plume'), 0, 820, 1080, 540, {
        opacity: 0.85,
      }),
      imgLayer('dd-confetti', 'Gold & Neon Confetti', stageFx('stg-fx-gold-confetti-shower'), 0, 0, 1080, 1100, {
        opacity: 0.65,
      }),
      txtLayer('dd-kicker', 'Promoter Line', 'VICTORIA ISLAND NIGHTLIFE PRESENTS', 80, 72, 920, 22, '#22D3EE', {
        fontFamily: 'Inter',
        letterSpacing: 5,
      }),
      txtLayer('dd-h1', 'Main Headline 1', 'DETTY', 60, 128, 960, 138, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 6,
        textShadow: { offsetX: 0, offsetY: 10, blur: 32, color: 'rgba(217, 70, 239, 0.85)' },
      }),
      txtLayer('dd-h2', 'Main Headline 2', 'DECEMBER', 60, 280, 960, 118, '#FACC15', {
        fontWeight: '900',
        letterSpacing: 4,
      }),
      imgLayer('dd-disco', '3D Gold Disco Ball', nb3('nb3-27-music-disco-ball-gold'), 375, 420, 330, 330),
      imgLayer('dd-dj', '3D DJ Mixer Controller', nb3('nb3-27-music-dj-mixer-controller'), 70, 610, 340, 340, {
        rotation: -8,
      }),
      imgLayer('dd-bottle', '3D VIP Champagne Sparkler', nb3('nb3-27-music-vip-bottle-sparkler'), 705, 560, 320, 360, {
        rotation: 8,
      }),
      rectLayer('dd-pill', 'Event Info Card', 70, 1010, 940, 185, 'rgba(15, 6, 36, 0.86)', {
        stroke: { color: '#D946EF', width: 2 },
        cornerRadius: 24,
      }),
      txtLayer('dd-date', 'Date & Time', 'FRIDAY DEC 27  •  DOORS OPEN 10 PM', 100, 1044, 880, 28, '#FDE047', {
        fontFamily: 'Inter',
        letterSpacing: 3,
      }),
      txtLayer(
        'dd-venue',
        'Venue & DJs',
        'THE VAULT ROOFTOP, ADMIRALTY WAY, LEKKI PHASE 1\nMUSIC BY DJ SPINALL  •  DJ CONSEQUENCE  •  HYPEMAN BOBBY',
        100,
        1094,
        880,
        21,
        '#F8FAFC',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
          lineHeight: 1.45,
        }
      ),
      txtLayer(
        'dd-rsvp',
        'Table RSVP',
        'VIP TABLES & CABANAS: +234 800 555 0199  •  DRESS CODE: ALL BLACK & NEON',
        70,
        1246,
        940,
        18,
        '#22D3EE',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 2,
        }
      ),
    ]),
  },
  {
    id: 'club-vip-bottle-service-night',
    name: 'VIP Bottle Service & Champagne Friday',
    category: 'Club & Nightlife',
    description:
      'Obsidian & 24k gold luxury nightclub flyer with iced champagne bucket, VIP sparkler bottle, luxury hookah, and brushed gold border.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#080705', [
      imgLayer('vp-bg', 'VIP Obsidian Gold Backdrop', stageFx('stg-bg-luxury-vip-obsidian-gold'), 0, 0, 1080, 1350),
      imgLayer('vp-flare', 'Gold Anamorphic Streak', stageFx('stg-fx-anamorphic-flare-gold'), 40, 230, 1000, 220, {
        opacity: 0.78,
        blendMode: 'screen',
      }),
      imgLayer('vp-sparkles', 'Luxury Gold Glitter', stageFx('stg-fx-gold-sparkles-luxury-overlay'), 0, 0, 1080, 1100, {
        opacity: 0.7,
      }),
      txtLayer('vp-top', 'Lounge Brand', 'NOIR LUXURY LOUNGE  •  IKOYI LAGOS', 80, 82, 920, 22, '#FACC15', {
        fontFamily: 'Inter',
        letterSpacing: 5,
      }),
      txtLayer('vp-h1', 'Title Line 1', 'BLACK GOLD', 60, 146, 960, 114, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 5,
      }),
      txtLayer('vp-h2', 'Title Line 2', 'FRIDAYS', 60, 266, 960, 96, '#FACC15', {
        fontWeight: '900',
        letterSpacing: 8,
      }),
      imgLayer('vp-bucket', '3D Iced Champagne Bucket', nb3('nb3-27-music-iced-champagne-bucket'), 310, 420, 460, 460),
      imgLayer('vp-hookah', '3D Luxury Hookah Pipe', nb3('nb3-27-music-shisha-hookah-luxury'), 60, 560, 280, 340),
      imgLayer('vp-sparkler', '3D VIP Bottle Sparkler', nb3('nb3-27-music-vip-bottle-sparkler'), 750, 540, 270, 340),
      rectLayer('vp-footer', 'VIP Bar', 85, 975, 910, 195, 'rgba(20, 14, 7, 0.88)', {
        stroke: { color: '#D97706', width: 2 },
        cornerRadius: 20,
      }),
      txtLayer(
        'vp-deal',
        'VIP Offer',
        'COMPLIMENTARY MOET FOR LADIES TABLES BEFORE MIDNIGHT',
        110,
        1012,
        860,
        23,
        '#FEF08A',
        {
          fontFamily: 'Inter',
          letterSpacing: 2,
        }
      ),
      txtLayer(
        'vp-details',
        'Time & Venue',
        'EVERY FRIDAY  |  10 PM TILL DAWN  |  24 BOURDILLON RD, IKOYI',
        110,
        1072,
        860,
        22,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
        }
      ),
      txtLayer('vp-res', 'Reservation Phone', 'RESERVATIONS ONLY: +234 809 000 4411', 110, 1120, 860, 20, '#F59E0B', {
        fontFamily: 'Inter',
        letterSpacing: 3,
      }),
    ]),
  },
  {
    id: 'club-afrobeats-dj-headliner',
    name: 'Afrobeats DJ Headliner Live Poster',
    category: 'Club & Nightlife',
    description:
      'Bold Afrobeats concert & DJ tour poster featuring dual club spotlights, chrome stage mic, beaded shekere, talking drum, and platinum record plaque.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#090314', [
      imgLayer('ab-bg', 'Nightlife Backdrop', stageFx('stg-bg-detty-december-nightlife'), 0, 0, 1080, 1350),
      imgLayer('ab-spots', 'Dual Stage Spotlights', stageFx('stg-fx-dual-club-spotlights'), 0, 0, 1080, 1080, {
        opacity: 0.72,
        blendMode: 'screen',
      }),
      imgLayer('ab-smoke', 'Cyan Stage Mist', stageFx('stg-fx-smoke-cyan-haze'), 0, 860, 1080, 500, {
        opacity: 0.78,
      }),
      txtLayer('ab-tag', 'Tour Tag', 'AFROBEATS TO THE WORLD  •  LAGOS LIVE EDITION', 80, 74, 920, 21, '#38BDF8', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('ab-h1', 'Headline', 'AFRO NIGHTS', 50, 134, 980, 112, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 4,
      }),
      txtLayer('ab-sub', 'Subheadline', 'LIVE DJ SET  •  AMAPIANO  •  AFRO-FUSION', 80, 260, 920, 26, '#FACC15', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      imgLayer('ab-mic', '3D Chrome Stage Mic', nb3('nb3-27-music-chrome-stage-mic'), 370, 385, 340, 380),
      imgLayer('ab-shekere', '3D Gold Beaded Shekere', nb3('nb3-27-music-shekere-beaded-gold'), 65, 520, 290, 290, {
        rotation: -14,
      }),
      imgLayer(
        'ab-plaque',
        '3D Platinum Record Plaque',
        nb3('nb3-27-music-platinum-record-plaque'),
        725,
        510,
        290,
        290,
        {
          rotation: 10,
        }
      ),
      imgLayer('ab-drum', '3D Talking Drum', nb3('nb3-27-lg-talking-drum-gangan'), 400, 770, 280, 240),
      rectLayer('ab-card', 'Ticket Strip', 70, 1050, 940, 155, 'rgba(8, 12, 28, 0.88)', {
        stroke: { color: '#38BDF8', width: 2 },
        cornerRadius: 20,
      }),
      txtLayer(
        'ab-info',
        'Ticket Info',
        'SAT NOV 28  •  EKO CONVENTION CENTRE  •  EARLY BIRD N15,000',
        100,
        1086,
        880,
        24,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          letterSpacing: 1.5,
        }
      ),
      txtLayer('ab-cta', 'Ticket Link', 'TICKETS AT AFRONIGHTS.LIVE  •  DOORS 8 PM', 100, 1142, 880, 21, '#FDE047', {
        fontFamily: 'Inter',
        letterSpacing: 3,
      }),
    ]),
  },
  {
    id: 'club-rooftop-sunset-party',
    name: 'Rooftop Pool & Sunset Party Square',
    category: 'Club & Nightlife',
    description:
      'Vibrant 1:1 Instagram flyer for weekend rooftop & beach club parties with neon film light leaks, disco ball, DJ deck, and chilled cocktails.',
    size: FLYER_SQUARE,
    state: buildTemplateState(FLYER_SQUARE, '#120726', [
      imgLayer('rp-bg', 'Nightlife Backdrop', stageFx('stg-bg-detty-december-nightlife'), 0, 0, 1080, 1080),
      imgLayer('rp-leak', 'Neon Pink & Orange Light Leak', stageFx('stg-fx-neon-light-leak-pink'), 0, 0, 1080, 1080, {
        opacity: 0.75,
        blendMode: 'screen',
      }),
      txtLayer(
        'rp-kicker',
        'Day Party Kicker',
        'SUNDAY DAY PARTY  •  LANDMARK BEACHFRONT',
        80,
        56,
        920,
        21,
        '#FDE047',
        {
          fontFamily: 'Inter',
          letterSpacing: 4,
        }
      ),
      txtLayer('rp-h1', 'Headline', 'SUNSET GROOVE', 50, 116, 980, 98, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 3,
      }),
      imgLayer('rp-dj', '3D DJ Controller', nb3('nb3-27-music-dj-mixer-controller'), 290, 290, 500, 420),
      imgLayer('rp-disco', '3D Gold Disco Ball', nb3('nb3-27-music-disco-ball-gold'), 64, 300, 220, 220),
      imgLayer('rp-bucket', '3D Champagne Bucket', nb3('nb3-27-music-iced-champagne-bucket'), 790, 320, 230, 230),
      rectLayer('rp-bar', 'Bottom Bar', 70, 790, 940, 165, 'rgba(12, 4, 24, 0.85)', {
        stroke: { color: '#FB7185', width: 2 },
        cornerRadius: 22,
      }),
      txtLayer(
        'rp-time',
        'Time & Entry',
        'EVERY SUNDAY  •  3 PM - 11 PM  •  FREE ENTRY BEFORE 5 PM',
        100,
        826,
        880,
        24,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
        }
      ),
      txtLayer(
        'rp-sub',
        'Dress Code',
        'SWIMWEAR & RESORT CHIC  •  CABANAS: 0800-SUNSET-VI',
        100,
        882,
        880,
        20,
        '#FDE047',
        {
          fontFamily: 'Inter',
          letterSpacing: 2.5,
        }
      ),
    ]),
  },
  {
    id: 'club-all-white-luxury-story',
    name: 'All-White Luxury Party Story (9:16)',
    category: 'Club & Nightlife',
    description:
      'Vertical WhatsApp Status & Instagram Reels party invite with dry-ice stage fog, gold sparkles, champagne bucket, and bold countdown typography.',
    size: FLYER_STORY,
    state: buildTemplateState(FLYER_STORY, '#0B0907', [
      imgLayer('aw-bg', 'Luxury Obsidian Gold Backdrop', stageFx('stg-bg-luxury-vip-obsidian-gold'), 0, 0, 1080, 1920),
      imgLayer('aw-fog', 'Concert Dry-Ice Fog', stageFx('stg-fx-smoke-white-dryice'), 0, 1320, 1080, 600, {
        opacity: 0.72,
      }),
      imgLayer('aw-sp', 'Gold Sparkles Overlay', stageFx('stg-fx-gold-sparkles-luxury-overlay'), 0, 100, 1080, 1200, {
        opacity: 0.78,
      }),
      txtLayer('aw-top', 'Exclusive Invite', 'EXCLUSIVE INVITATION  •  LAGOS', 80, 180, 920, 26, '#FACC15', {
        fontFamily: 'Inter',
        letterSpacing: 6,
      }),
      txtLayer('aw-h1', 'Headline 1', 'ALL WHITE', 60, 270, 960, 134, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 6,
      }),
      txtLayer('aw-h2', 'Headline 2', 'SOIREE', 60, 420, 960, 124, '#FDE047', {
        fontWeight: '900',
        letterSpacing: 12,
      }),
      imgLayer('aw-champ', '3D Iced Champagne Bucket', nb3('nb3-27-music-iced-champagne-bucket'), 250, 640, 580, 580),
      rectLayer('aw-card', 'Details Box', 85, 1320, 910, 280, 'rgba(12, 10, 8, 0.86)', {
        stroke: { color: '#FACC15', width: 2 },
        cornerRadius: 28,
      }),
      txtLayer(
        'aw-when',
        'Date & Venue',
        'SATURDAY DEC 19  •  9 PM\nCIVIC CENTRE ROOFTOP, VICTORIA ISLAND',
        110,
        1372,
        860,
        28,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          lineHeight: 1.45,
        }
      ),
      txtLayer('aw-dress', 'Dress Code', 'STRICTLY ALL WHITE  •  RSVP REQUIRED', 110, 1508, 860, 24, '#FACC15', {
        fontFamily: 'Inter',
        letterSpacing: 3,
      }),
    ]),
  },
  {
    id: 'club-new-year-countdown-gala',
    name: 'New Year Eve Countdown Club Poster',
    category: 'Club & Nightlife',
    description:
      'High-impact NYE countdown club flyer with confetti shower, cyan anamorphic flare, disco ball, and VIP sparkler bottles.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#050816', [
      imgLayer('ny-bg', 'Nightlife Backdrop', stageFx('stg-bg-detty-december-nightlife'), 0, 0, 1080, 1350),
      imgLayer('ny-conf', 'Party Confetti Shower', stageFx('stg-fx-gold-confetti-shower'), 0, 0, 1080, 1200, {
        opacity: 0.85,
      }),
      imgLayer('ny-flare', 'Cyan Anamorphic Flare', stageFx('stg-fx-anamorphic-flare-cyan'), 0, 245, 1080, 220, {
        opacity: 0.85,
        blendMode: 'screen',
      }),
      txtLayer('ny-kicker', 'Countdown Tag', 'DEC 31  •  THE OFFICIAL LAGOS COUNTDOWN', 80, 74, 920, 22, '#22D3EE', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('ny-h1', 'Headline 1', 'HELLO 2027', 50, 138, 980, 126, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 4,
      }),
      txtLayer('ny-h2', 'Headline 2', 'MIDNIGHT GALA & RAVE', 80, 280, 920, 34, '#FACC15', {
        fontWeight: '800',
        letterSpacing: 5,
      }),
      imgLayer('ny-disco', '3D Gold Disco Ball', nb3('nb3-27-music-disco-ball-gold'), 350, 410, 380, 380),
      imgLayer('ny-b1', '3D VIP Sparkler Left', nb3('nb3-27-music-vip-bottle-sparkler'), 70, 540, 290, 340, {
        rotation: -14,
      }),
      imgLayer('ny-b2', '3D VIP Sparkler Right', nb3('nb3-27-music-vip-bottle-sparkler'), 720, 540, 290, 340, {
        flipX: true,
        rotation: 14,
      }),
      rectLayer('ny-box', 'Info Footer', 75, 1005, 930, 190, 'rgba(9, 6, 24, 0.88)', {
        stroke: { color: '#FACC15', width: 2 },
        cornerRadius: 24,
      }),
      txtLayer(
        'ny-details',
        'Event Details',
        'FIREWORKS AT 12:00 AM  •  OPEN CHAMPAGNE TOAST\nEKO HOTEL ROOFTOP  •  TICKETS FROM N25,000',
        100,
        1048,
        880,
        24,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          lineHeight: 1.5,
        }
      ),
    ]),
  },

  // =========================================================================
  // QSR / FOOD & HOSPITALITY MENUS (5 Templates)
  // =========================================================================
  {
    id: 'food-double-smash-burger-combo',
    name: 'Double Smash Burger Combo Promo',
    category: 'Food & QSR',
    description:
      'Mouthwatering QSR burger deal poster with fiery crimson ember backdrop, sunburst promo rays, 3D double cheeseburger cutout, floating cheddar, and bold price callout.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#2D0707', [
      imgLayer('fb-bg', 'QSR Fiery Crimson Backdrop', stageFx('stg-bg-qsr-fiery-crimson'), 0, 0, 1080, 1350),
      imgLayer('fb-rays', 'Promo Radial Sunburst', stageFx('stg-fx-sunburst-radial-promo'), 0, 160, 1080, 960, {
        opacity: 0.72,
        blendMode: 'screen',
      }),
      txtLayer('fb-brand', 'Restaurant Name', 'FLAMEHOUSE BURGER CO.  •  HOT & FRESH', 80, 68, 920, 22, '#FDE047', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('fb-h1', 'Hero Headline', 'SMASH DEAL', 50, 122, 980, 128, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 3,
      }),
      txtLayer(
        'fb-sub',
        'Subheadline',
        'DOUBLE CHEDDAR BEEF BURGER + CRISPY FRIES + DRINK',
        80,
        266,
        920,
        24,
        '#FEF08A',
        {
          fontFamily: 'Inter',
          letterSpacing: 2,
        }
      ),
      imgLayer('fb-burger', '3D Double Cheeseburger', nb3('nb3-27-food-double-cheese-beef-burger'), 220, 355, 640, 600),
      imgLayer('fb-tomato', '3D Tomato Slice', nb3('nb3-27-food-tomato-slice'), 60, 420, 190, 190, { rotation: -20 }),
      imgLayer('fb-cheese', '3D Melted Cheddar', nb3('nb3-27-food-melted-cheddar-slice'), 830, 430, 190, 190, {
        rotation: 16,
      }),
      rectLayer('fb-price-pill', 'Price Badge', 100, 995, 880, 185, '#FACC15', { cornerRadius: 28 }),
      txtLayer('fb-price', 'Price Callout', 'ONLY N6,500', 120, 1018, 840, 74, '#1C0604', {
        fontWeight: '900',
        letterSpacing: 2,
      }),
      txtLayer(
        'fb-order',
        'Order CTA',
        'ORDER ON WHATSAPP: 0800-FLAME-QSR  •  FREE DELIVERY IN LEKKI & IKEJA',
        110,
        1118,
        860,
        21,
        '#450A0A',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
    ]),
  },
  {
    id: 'food-nigerian-jollof-grills-menu',
    name: 'Smoky Party Jollof & Suya Grills Menu',
    category: 'Food & QSR',
    description:
      'Authentic Nigerian kitchen & buka restaurant poster featuring 3D Jollof & plantain bowl, smoky suya platter, pepper soup pot, and editable menu pricing.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#1C0604', [
      imgLayer('fj-bg', 'QSR Fiery Backdrop', stageFx('stg-bg-qsr-fiery-crimson'), 0, 0, 1080, 1350),
      imgLayer('fj-smoke', 'Warm Gold Ember Haze', stageFx('stg-fx-smoke-gold-embers'), 0, 760, 1080, 590, {
        opacity: 0.72,
      }),
      txtLayer('fj-top', 'Kitchen Name', 'MAMA EKO KITCHEN & GRILLS  •  LAGOS', 80, 64, 920, 22, '#FACC15', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('fj-h1', 'Headline', 'SMOKY JOLLOF', 50, 118, 980, 114, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 2,
      }),
      txtLayer('fj-h2', 'Subheadline', '& WEEKEND GRILLS MENU', 60, 238, 960, 42, '#FDE047', {
        fontWeight: '800',
        letterSpacing: 4,
      }),
      imgLayer('fj-jollof', '3D Jollof & Plantain Bowl', nb3('nb3-27-fh-jollof-plantain-bowl'), 300, 320, 480, 440),
      imgLayer('fj-suya', '3D Suya Platter', nb3('nb3-27-lg-suya-platter-foil'), 45, 510, 300, 280, { rotation: -8 }),
      imgLayer('fj-soup', '3D Pepper Soup Pot', nb3('nb3-27-fh-pepper-soup-pot'), 740, 505, 300, 280, { rotation: 8 }),
      rectLayer('fj-menu', 'Menu Card', 75, 835, 930, 355, 'rgba(18, 6, 4, 0.88)', {
        stroke: { color: '#F59E0B', width: 2 },
        cornerRadius: 24,
      }),
      txtLayer(
        'fj-items',
        'Menu List',
        'SMOKY PARTY JOLLOF + DODO + CHICKEN   ........   N5,500\nSPICY BEEF SUYA PLATTER (JUMBO)   ............   N7,000\nASSORTED GOAT MEAT PEPPER SOUP   .............   N6,000\nGOLDEN PUFF-PUFF SMALL CHOPS CONE   ..........   N2,500',
        115,
        878,
        850,
        24,
        '#FFFBEB',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'left',
          lineHeight: 1.8,
        }
      ),
      txtLayer(
        'fj-cta',
        'Delivery Footer',
        'ORDER NOW: 0812-345-6789  •  CHOWDECK & GLOVO AVAILABLE  •  OPEN DAILY 9AM - 10PM',
        65,
        1236,
        950,
        19,
        '#FDE047',
        {
          fontFamily: 'Inter',
          letterSpacing: 1.5,
        }
      ),
    ]),
  },
  {
    id: 'food-woodfired-pizza-delivery',
    name: 'Wood-Fired Pizza Delivery Square Ad',
    category: 'Food & QSR',
    description:
      'High-converting 1:1 social promo for pizzerias with 3D wood-fired pizza slice, floating fresh ingredients, sunburst glow, and 2-for-1 promo banner.',
    size: FLYER_SQUARE,
    state: buildTemplateState(FLYER_SQUARE, '#2D0707', [
      imgLayer('fp-bg', 'QSR Crimson Backdrop', stageFx('stg-bg-qsr-fiery-crimson'), 0, 0, 1080, 1080),
      imgLayer('fp-rays', 'Sunburst Rays', stageFx('stg-fx-sunburst-radial-promo'), 0, 0, 1080, 1080, {
        opacity: 0.6,
        blendMode: 'screen',
      }),
      txtLayer('fp-top', 'Offer Kicker', 'TUESDAY BUY 1 GET 1 FREE', 80, 54, 920, 26, '#FDE047', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('fp-h1', 'Headline', 'HOT PIZZA', 60, 108, 960, 122, '#FFFFFF', {
        fontWeight: '900',
      }),
      imgLayer('fp-pizza', '3D Wood-Fired Pizza Slice', nb3('nb3-27-fh-woodfired-pizza-slice'), 260, 250, 560, 510),
      imgLayer('fp-onion', '3D Red Onion Slice', nb3('nb3-27-food-red-onion-slice'), 70, 350, 180, 180),
      imgLayer('fp-tom', '3D Tomato Slice', nb3('nb3-27-food-tomato-slice'), 830, 360, 180, 180),
      rectLayer('fp-bar', 'CTA Bar', 85, 815, 910, 165, '#FACC15', { cornerRadius: 24 }),
      txtLayer('fp-price', 'Promo Price', '2 LARGE PIZZAS FOR N14,900', 110, 845, 860, 44, '#1C0604', {
        fontWeight: '900',
      }),
      txtLayer(
        'fp-cta',
        'Delivery Speed',
        '30-MINUTE HOT DELIVERY  •  CALL 0800-PIZZA-NG',
        110,
        916,
        860,
        22,
        '#450A0A',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
    ]),
  },
  {
    id: 'food-small-chops-puff-puff-box',
    name: 'Small Chops & Puff-Puff Catering Flyer',
    category: 'Food & QSR',
    description:
      'Catering & event small chops platter flyer featuring 3D golden puff-puff cone, smoky jollof bowl, and customizable party tray packages.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#1C0604', [
      imgLayer('sc-bg', 'QSR Fiery Backdrop', stageFx('stg-bg-qsr-fiery-crimson'), 0, 0, 1080, 1350),
      imgLayer('sc-sp', 'Gold Sparkles', stageFx('stg-fx-gold-sparkles-luxury-overlay'), 0, 0, 1080, 1100, {
        opacity: 0.55,
      }),
      txtLayer('sc-top', 'Catering Tag', 'OWAMBE  •  OFFICE LUNCH  •  BIRTHDAY TRAYS', 80, 72, 920, 22, '#FDE047', {
        fontFamily: 'Inter',
        letterSpacing: 3.5,
      }),
      txtLayer('sc-h1', 'Headline 1', 'GOLDEN', 60, 128, 960, 112, '#FACC15', { fontWeight: '900' }),
      txtLayer('sc-h2', 'Headline 2', 'SMALL CHOPS', 60, 242, 960, 104, '#FFFFFF', { fontWeight: '900' }),
      imgLayer('sc-puff', '3D Golden Puff-Puff Cone', nb3('nb3-27-fh-puff-puff-cone'), 290, 370, 500, 500),
      imgLayer('sc-jollof', '3D Jollof Bowl', nb3('nb3-27-lg-jollof-rice-bowl'), 65, 630, 260, 260),
      imgLayer('sc-suya', '3D Suya Platter', nb3('nb3-27-lg-suya-platter-foil'), 755, 630, 260, 260),
      rectLayer('sc-card', 'Pricing Card', 80, 930, 920, 250, 'rgba(20, 6, 4, 0.88)', {
        stroke: { color: '#FACC15', width: 2 },
        cornerRadius: 24,
      }),
      txtLayer(
        'sc-tiers',
        'Tray Packages',
        'SOLO BOX (12 PCS) - N4,500   |   PARTY TRAY (60 PCS) - N22,000\nOWAMBE BULK CATERING (100+ GUESTS) - DM FOR QUOTE',
        110,
        976,
        860,
        24,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          lineHeight: 1.65,
        }
      ),
      txtLayer(
        'sc-cta',
        'WhatsApp Order',
        'SAME-DAY DELIVERY  •  WHATSAPP: +234 803 555 2210',
        110,
        1108,
        860,
        22,
        '#FACC15',
        {
          fontFamily: 'Inter',
          letterSpacing: 2,
        }
      ),
    ]),
  },
  {
    id: 'food-late-night-peppersoup-story',
    name: 'Late Night Pepper Soup & Grills Story',
    category: 'Food & QSR',
    description:
      'Vertical 9:16 WhatsApp Status food menu featuring steaming 3D pepper soup pot, suya platter, warm ember haze, and instant order CTA.',
    size: FLYER_STORY,
    state: buildTemplateState(FLYER_STORY, '#1C0604', [
      imgLayer('ps-bg', 'QSR Ember Backdrop', stageFx('stg-bg-qsr-fiery-crimson'), 0, 0, 1080, 1920),
      imgLayer('ps-smoke', 'Warm Ember Smoke', stageFx('stg-fx-smoke-gold-embers'), 0, 1280, 1080, 640, {
        opacity: 0.78,
      }),
      txtLayer('ps-top', 'Night Spot Tag', 'OPEN TILL 2 AM  •  SURULERE & LEKKI', 80, 170, 920, 26, '#FDE047', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('ps-h1', 'Headline 1', 'HOT SPICY', 60, 250, 960, 122, '#FFFFFF', { fontWeight: '900' }),
      txtLayer('ps-h2', 'Headline 2', 'PEPPER SOUP', 60, 382, 960, 112, '#FACC15', { fontWeight: '900' }),
      imgLayer('ps-pot', '3D Steaming Pepper Soup Pot', nb3('nb3-27-fh-pepper-soup-pot'), 210, 560, 660, 620),
      rectLayer('ps-box', 'Order Box', 85, 1290, 910, 310, 'rgba(24, 6, 4, 0.88)', {
        stroke: { color: '#F97316', width: 2 },
        cornerRadius: 28,
      }),
      txtLayer(
        'ps-menu',
        'Menu Highlights',
        'POINT & KILL CATFISH  •  GOAT MEAT  •  COW LEG\nSERVED PIPING HOT WITH BOILED YAM OR AGIDI',
        110,
        1345,
        860,
        26,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          lineHeight: 1.55,
        }
      ),
      txtLayer('ps-cta', 'CTA', 'SWIPE UP OR CALL 0809-GRILL-NOW', 110, 1510, 860, 26, '#FDE047', {
        fontFamily: 'Inter',
        letterSpacing: 2.5,
      }),
    ]),
  },

  // =========================================================================
  // STREETWEAR DROPS & MERCH (5 Templates)
  // =========================================================================
  {
    id: 'streetwear-chrome-hoodie-drop',
    name: 'Limited Chrome Zip Hoodie Drop Poster',
    category: 'Streetwear',
    description:
      'Editorial dark concrete & acid lime streetwear capsule poster featuring 3D chrome zip hoodie, combat derby boot, halftone fade, and limited edition countdown.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#0A0B0D', [
      imgLayer('sw-bg', 'Concrete & Acid Backdrop', stageFx('stg-bg-streetwear-concrete-acid'), 0, 0, 1080, 1350),
      imgLayer('sw-ht', 'Halftone Dot Fade', stageFx('stg-fx-halftone-dot-fade'), 0, 550, 1080, 800, { opacity: 0.65 }),
      txtLayer('sw-brand', 'Brand Header', 'ARCHIVE 04  //  LAGOS STREETWEAR COLLECTIVE', 70, 66, 940, 21, '#BEF264', {
        fontFamily: 'Inter',
        letterSpacing: 5,
      }),
      txtLayer('sw-h1', 'Headline', 'CHROME DROP', 45, 118, 990, 124, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 3,
      }),
      imgLayer('sw-hoodie', '3D Chrome Zip Hoodie', nb3('nb3-27-sw-zip-hoodie-chrome'), 230, 280, 620, 620),
      imgLayer('sw-beanie', '3D Chrome Beanie Visor', nb3('nb3-27-sw-chrome-beanie-visor'), 60, 390, 220, 220, {
        rotation: -12,
      }),
      imgLayer('sw-boot', '3D Combat Derby Boot', nb3('nb3-27-sw-combat-derby'), 790, 640, 240, 240, { rotation: 10 }),
      rectLayer('sw-bar', 'Drop Banner', 70, 975, 940, 200, '#BEF264', { cornerRadius: 18 }),
      txtLayer('sw-qty', 'Edition Callout', 'LIMITED TO 150 PIECES WORLDWIDE', 100, 1008, 880, 38, '#0A0B0D', {
        fontWeight: '900',
        letterSpacing: 2,
      }),
      txtLayer(
        'sw-time',
        'Drop Time',
        'RELEASING FRIDAY 6:00 PM WAT  •  SHOP ARCHIVE04.STORE',
        100,
        1076,
        880,
        22,
        '#18181B',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          letterSpacing: 2,
        }
      ),
      txtLayer(
        'sw-sizes',
        'Sizing',
        'HEAVYWEIGHT 500GSM COTTON  •  SIZES S - XXL  •  WORLDWIDE DHL',
        100,
        1124,
        880,
        18,
        '#27272A',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
        }
      ),
    ]),
  },
  {
    id: 'streetwear-moto-leather-capsule',
    name: 'Moto Leather Jacket & Cargo Lookbook',
    category: 'Streetwear',
    description:
      'High-fashion dark streetwear lookbook flyer showcasing 3D leather moto jacket, cargo shorts, messenger bag, and chrome cuff bracelet.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#111214', [
      imgLayer('ml-bg', 'Streetwear Concrete Backdrop', stageFx('stg-bg-streetwear-concrete-acid'), 0, 0, 1080, 1350),
      imgLayer('ml-flare', 'Cyan Anamorphic Streak', stageFx('stg-fx-anamorphic-flare-cyan'), 0, 210, 1080, 220, {
        opacity: 0.55,
        blendMode: 'screen',
      }),
      txtLayer('ml-season', 'Season Tag', 'FW27 CAPSULE COLLECTION  //  NO RESTOCK', 80, 68, 920, 21, '#94A3B8', {
        fontFamily: 'Inter',
        letterSpacing: 5,
      }),
      txtLayer('ml-h1', 'Headline', 'MOTOR CLUB', 50, 122, 980, 122, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 4,
      }),
      imgLayer('ml-jacket', '3D Leather Moto Jacket', nb3('nb3-27-sw-leather-moto-jacket'), 240, 285, 600, 600),
      imgLayer('ml-bag', '3D Messenger Bag', nb3('nb3-27-sw-messenger-bag'), 60, 620, 260, 260, { rotation: -10 }),
      imgLayer('ml-cuff', '3D Metal Cuff Bracelet', nb3('nb3-27-sw-metal-cuff-bracelet'), 780, 580, 230, 230, {
        rotation: 12,
      }),
      rectLayer('ml-card', 'Info Box', 75, 965, 930, 205, 'rgba(17, 18, 20, 0.92)', {
        stroke: { color: '#FFFFFF', width: 2 },
        cornerRadius: 16,
      }),
      txtLayer(
        'ml-copy',
        'Collection Info',
        'FULL-GRAIN LEATHER  •  HARDWARE ZIPPERS  •  NUMBERED LABELS',
        100,
        1006,
        880,
        24,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          letterSpacing: 2,
        }
      ),
      txtLayer(
        'ml-cta',
        'CTA',
        'PRE-ORDER LIVE NOW  •  DM FOR PRIVATE SHOWROOM BOOKING',
        100,
        1078,
        880,
        22,
        '#BEF264',
        {
          fontFamily: 'Inter',
          letterSpacing: 2.5,
        }
      ),
    ]),
  },
  {
    id: 'streetwear-y2k-chrome-merch-square',
    name: 'Y2K Chrome Graphic Merch Square Ad',
    category: 'Streetwear',
    description:
      'Edgy 1:1 Y2K chrome merch drop graphic with skeleton hands, flaming chrome dice, graffiti crown, and neon light leak.',
    size: FLYER_SQUARE,
    state: buildTemplateState(FLYER_SQUARE, '#09090B', [
      imgLayer('yk-bg', 'Concrete Backdrop', stageFx('stg-bg-streetwear-concrete-acid'), 0, 0, 1080, 1080),
      imgLayer('yk-leak', 'Neon Light Leak', stageFx('stg-fx-neon-light-leak-pink'), 0, 0, 1080, 1080, {
        opacity: 0.55,
        blendMode: 'screen',
      }),
      txtLayer('yk-tag', 'Series Label', 'Y2K CHROME GRAPHIC TEES  •  DROP 09', 80, 54, 920, 22, '#F472B6', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('yk-h1', 'Headline', 'HEAVY METAL', 50, 104, 980, 108, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 4,
      }),
      imgLayer('yk-hands', '3D Chrome Skeleton Hands', nb3('nb3-27-swp-chrome-skeleton-hands'), 260, 250, 560, 500),
      imgLayer('yk-dice', '3D Flaming Chrome Dice', nb3('nb3-27-swp-flaming-chrome-dice'), 64, 340, 220, 220, {
        rotation: -14,
      }),
      imgLayer('yk-crown', '3D Chrome Graffiti Crown', nb3('nb3-27-swp-chrome-graffiti-crown'), 790, 320, 220, 220, {
        rotation: 12,
      }),
      rectLayer('yk-bar', 'Bottom CTA', 80, 815, 920, 155, 'rgba(9, 9, 11, 0.9)', {
        stroke: { color: '#F472B6', width: 2 },
        cornerRadius: 20,
      }),
      txtLayer(
        'yk-price',
        'Price & Promo',
        'OVERSIZED GRAPHIC TEES N35,000  •  FREE STICKER PACK',
        100,
        850,
        880,
        28,
        '#FFFFFF',
        {
          fontWeight: '800',
        }
      ),
      txtLayer('yk-url', 'Shop URL', 'SHOP NOW AT CHROMESTREET.CO', 100, 908, 880, 22, '#BEF264', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
    ]),
  },
  {
    id: 'streetwear-lagos-popup-store',
    name: 'Streetwear Pop-Up Store Opening Flyer',
    category: 'Streetwear',
    description:
      'Lagos skate & streetwear pop-up event poster combining 3D iced Cuban chain, graffiti spray can, chrome boombox, and bold editorial layout.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#0A0B0D', [
      imgLayer('pu-bg', 'Concrete & Acid Backdrop', stageFx('stg-bg-streetwear-concrete-acid'), 0, 0, 1080, 1350),
      imgLayer('pu-ht', 'Halftone Overlay', stageFx('stg-fx-halftone-dot-fade'), 0, 600, 1080, 750, { opacity: 0.6 }),
      txtLayer('pu-top', 'Location Tag', 'VICTORIA ISLAND POP-UP EXPERIENCE', 80, 70, 920, 22, '#BEF264', {
        fontFamily: 'Inter',
        letterSpacing: 5,
      }),
      txtLayer('pu-h1', 'Headline 1', 'OUTSIDE', 50, 126, 980, 134, '#FFFFFF', { fontWeight: '900', letterSpacing: 5 }),
      txtLayer('pu-h2', 'Headline 2', 'POP-UP SHOP', 60, 266, 960, 82, '#BEF264', {
        fontWeight: '900',
        letterSpacing: 6,
      }),
      imgLayer('pu-boombox', '3D Chrome Boombox', nb3('nb3-27-hh-chrome-boombox'), 260, 410, 560, 450),
      imgLayer('pu-spray', '3D Graffiti Spray Can', nb3('nb3-27-hh-graffiti-spray-can'), 60, 520, 240, 260, {
        rotation: -14,
      }),
      imgLayer('pu-chain', '3D Iced Cuban Chain', nb3('nb3-27-hh-iced-cuban-chain'), 780, 520, 240, 260, {
        rotation: 12,
      }),
      rectLayer('pu-info', 'Event Card', 75, 955, 930, 230, 'rgba(14, 15, 18, 0.92)', {
        stroke: { color: '#BEF264', width: 2 },
        cornerRadius: 22,
      }),
      txtLayer(
        'pu-when',
        'Date & Venue',
        'DEC 12 - 14  •  11 AM TO 8 PM\n18 ADEOLA ODEKU STREET, VICTORIA ISLAND',
        100,
        996,
        880,
        26,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          lineHeight: 1.5,
        }
      ),
      txtLayer(
        'pu-perks',
        'Perks',
        'EXCLUSIVE ARCHIVE PIECES  •  LIVE DJ  •  FREE CUSTOM SCREEN PRINTING',
        100,
        1110,
        880,
        20,
        '#BEF264',
        {
          fontFamily: 'Inter',
          letterSpacing: 2,
        }
      ),
    ]),
  },
  {
    id: 'streetwear-flash-restock-story',
    name: 'Streetwear Restock Alert Story (9:16)',
    category: 'Streetwear',
    description:
      'High-urgency vertical 9:16 story for streetwear restocks featuring 3D track pants, combat derby boot, and bold neon acid CTA bar.',
    size: FLYER_STORY,
    state: buildTemplateState(FLYER_STORY, '#0A0B0D', [
      imgLayer('rs-bg', 'Concrete & Acid Backdrop', stageFx('stg-bg-streetwear-concrete-acid'), 0, 0, 1080, 1920),
      imgLayer('rs-ht', 'Halftone Fade', stageFx('stg-fx-halftone-dot-fade'), 0, 1000, 1080, 920, { opacity: 0.6 }),
      txtLayer('rs-tag', 'Alert Tag', 'LIVE RIGHT NOW  //  FINAL RESTOCK', 80, 180, 920, 26, '#BEF264', {
        fontFamily: 'Inter',
        letterSpacing: 5,
      }),
      txtLayer('rs-h1', 'Headline', 'BACK IN STOCK', 50, 260, 980, 120, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 3,
      }),
      imgLayer('rs-pants', '3D Streetwear Track Pants', nb3('nb3-27-sw-track-pants'), 240, 500, 600, 640),
      imgLayer('rs-boot', '3D Combat Derby', nb3('nb3-27-sw-combat-derby'), 680, 960, 320, 300, { rotation: 8 }),
      rectLayer('rs-cta', 'CTA Pill', 95, 1380, 890, 220, '#BEF264', { cornerRadius: 28 }),
      txtLayer('rs-cta-t1', 'CTA Main', 'TAP LINK TO COP', 120, 1422, 840, 56, '#0A0B0D', { fontWeight: '900' }),
      txtLayer('rs-cta-t2', 'CTA Sub', 'EXPRESS LAGOS & ABUJA DISPATCH TODAY', 120, 1510, 840, 24, '#18181B', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 2,
      }),
    ]),
  },

  // =========================================================================
  // REAL ESTATE LISTINGS (4 Templates)
  // =========================================================================
  {
    id: 'realestate-lekki-luxury-duplex',
    name: 'Lekki Luxury Duplex Listing Flyer',
    category: 'Real Estate',
    description:
      'Premium Nigerian real estate flyer featuring architectural slate & gold backdrop, 3D modern luxury villa, gold property keys, and clean specs grid.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#0F172A', [
      imgLayer(
        're-bg',
        'Real Estate Slate Backdrop',
        stageFx('stg-bg-realestate-architectural-cream'),
        0,
        0,
        1080,
        1350
      ),
      imgLayer('re-flare', 'Gold Anamorphic Streak', stageFx('stg-fx-anamorphic-flare-gold'), 60, 220, 960, 180, {
        opacity: 0.62,
        blendMode: 'screen',
      }),
      txtLayer('re-tag', 'Agency Header', 'PRIME HAVEN PROPERTIES  •  FOR SALE', 80, 76, 920, 22, '#F59E0B', {
        fontFamily: 'Inter',
        letterSpacing: 5,
      }),
      txtLayer('re-h1', 'Property Title', '5-BED SMART DUPLEX', 50, 130, 980, 86, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 2,
      }),
      txtLayer('re-loc', 'Location', 'LEKKI PHASE 1, LAGOS  •  C OF O TITLE', 80, 232, 920, 26, '#FDE047', {
        fontFamily: 'Inter',
        letterSpacing: 3,
      }),
      imgLayer('re-villa', '3D Modern Luxury Villa', nb3('nb3-prop-modern-villa'), 190, 310, 700, 560),
      imgLayer('re-keys', '3D Gold Property Keys', nb3('nb3-prop-gold-keys'), 760, 680, 240, 240, { rotation: 10 }),
      rectLayer('re-card', 'Specs & Price Box', 75, 920, 930, 265, 'rgba(15, 23, 42, 0.92)', {
        stroke: { color: '#F59E0B', width: 2 },
        cornerRadius: 22,
      }),
      txtLayer('re-price', 'Asking Price', 'N420,000,000', 105, 956, 870, 58, '#FACC15', { fontWeight: '900' }),
      txtLayer(
        're-specs',
        'Property Specs',
        'SWIMMING POOL  •  CINEMA ROOM  •  SOLAR INVERTER  •  2-ROOM BQ  •  FITTED KITCHEN',
        105,
        1040,
        870,
        21,
        '#E2E8F0',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
        }
      ),
      txtLayer(
        're-call',
        'Inspection Contact',
        'BOOK PRIVATE INSPECTION: +234 809 888 2100  •  @PRIMEHAVENLAGOS',
        105,
        1112,
        870,
        21,
        '#FDE047',
        {
          fontFamily: 'Inter',
          letterSpacing: 2,
        }
      ),
    ]),
  },
  {
    id: 'realestate-commercial-glass-tower',
    name: 'Commercial Office Tower To Let Poster',
    category: 'Real Estate',
    description:
      'Corporate commercial leasing poster with 3D architectural glass tower, gold key icon, and clean floor-plate & rent breakdown.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#0F172A', [
      imgLayer('ct-bg', 'Real Estate Backdrop', stageFx('stg-bg-realestate-architectural-cream'), 0, 0, 1080, 1350),
      txtLayer('ct-tag', 'Listing Status', 'GRADE-A COMMERCIAL OFFICE SPACE  •  TO LET', 80, 74, 920, 22, '#38BDF8', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('ct-h1', 'Building Name', 'EKO HORIZON TOWER', 50, 128, 980, 88, '#FFFFFF', { fontWeight: '900' }),
      txtLayer('ct-loc', 'Address', 'ADEOLA ODEKU, VICTORIA ISLAND, LAGOS', 80, 232, 920, 24, '#F59E0B', {
        fontFamily: 'Inter',
        letterSpacing: 3,
      }),
      imgLayer('ct-tower', '3D Architectural Glass Tower', nb3('nb3-prop-glass-tower'), 230, 300, 620, 610),
      imgLayer('ct-key', '3D Gold Key', nb3('nb3-27-prop-gold-key'), 775, 650, 210, 210),
      rectLayer('ct-box', 'Lease Card', 75, 955, 930, 235, 'rgba(15, 23, 42, 0.92)', {
        stroke: { color: '#38BDF8', width: 2 },
        cornerRadius: 22,
      }),
      txtLayer(
        'ct-specs',
        'Floor Specs',
        '250 SQM - 1,200 SQM OPEN PLAN FLOORS  •  24/7 POWER & FIBER\nBASEMENT PARKING  •  CONCIERGE LOBBY  •  HIGH-SPEED ELEVATORS',
        105,
        996,
        870,
        22,
        '#F8FAFC',
        {
          fontFamily: 'Inter',
          lineHeight: 1.55,
        }
      ),
      txtLayer(
        'ct-cta',
        'Leasing Desk',
        'CORPORATE LEASING DESK: +234 802 440 9900  •  LEASING@EKOHORIZON.COM',
        105,
        1118,
        870,
        20,
        '#38BDF8',
        {
          fontFamily: 'Inter',
          letterSpacing: 1.5,
        }
      ),
    ]),
  },
  {
    id: 'realestate-shortlet-luxury-square',
    name: 'Luxury Shortlet Apartment Square Card',
    category: 'Real Estate',
    description:
      'Clean 1:1 Airbnb & Lagos shortlet promo card with 3D designer lounge chair, gold house keys, nightly rate badge, and WhatsApp booking CTA.',
    size: FLYER_SQUARE,
    state: buildTemplateState(FLYER_SQUARE, '#0F172A', [
      imgLayer('sl-bg', 'Real Estate Backdrop', stageFx('stg-bg-realestate-architectural-cream'), 0, 0, 1080, 1080),
      txtLayer('sl-top', 'Shortlet Tag', 'EXECUTIVE SHORTLET  •  IKOYI & LEKKI', 80, 56, 920, 22, '#F59E0B', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('sl-h1', 'Headline', 'LUXURY STAYCATION', 50, 110, 980, 86, '#FFFFFF', { fontWeight: '900' }),
      imgLayer('sl-chair', '3D Designer Lounge Chair', nb3('nb3-27-prop-designer-chair'), 280, 245, 520, 480),
      imgLayer('sl-keys', '3D Gold Keys', nb3('nb3-prop-gold-keys'), 770, 490, 220, 220),
      rectLayer('sl-bar', 'Rate Card', 80, 770, 920, 205, 'rgba(15, 23, 42, 0.92)', {
        stroke: { color: '#F59E0B', width: 2 },
        cornerRadius: 22,
      }),
      txtLayer('sl-rate', 'Nightly Rate', 'FROM N185,000 / NIGHT', 105, 804, 870, 42, '#FACC15', { fontWeight: '900' }),
      txtLayer(
        'sl-amenities',
        'Amenities',
        'STARLINK WIFI  •  24/7 POWER  •  PS5  •  POOL  •  CHEF ON REQUEST',
        105,
        872,
        870,
        21,
        '#E2E8F0',
        {
          fontFamily: 'Inter',
        }
      ),
      txtLayer('sl-book', 'Booking CTA', 'INSTANT WHATSAPP BOOKING: +234 818 220 3300', 105, 922, 870, 20, '#FDE047', {
        fontFamily: 'Inter',
        letterSpacing: 2,
      }),
    ]),
  },
  {
    id: 'realestate-solar-smart-estate',
    name: 'Solar Smart Estate Land Investment Flyer',
    category: 'Real Estate',
    description:
      'Eco-estate & green energy real estate launch poster featuring 3D solar panels, EV charger, modern villa, and flexible 12-month payment plan.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#04121A', [
      imgLayer('se-bg', 'Emerald Midnight Backdrop', stageFx('stg-bg-fintech-emerald-midnight'), 0, 0, 1080, 1350),
      txtLayer(
        'se-top',
        'Launch Header',
        'PRE-LAUNCH OFFER  •  EPE - IBEJU LEKKI CORRIDOR',
        80,
        72,
        920,
        22,
        '#34D399',
        {
          fontFamily: 'Inter',
          letterSpacing: 4,
        }
      ),
      txtLayer('se-h1', 'Estate Title', 'SOLAR CITY ESTATE', 50, 128, 980, 96, '#FFFFFF', { fontWeight: '900' }),
      txtLayer('se-sub', 'Value Prop', '100% CLEAN SOLAR MICROGRID  •  EV-READY PLOTS', 80, 242, 920, 25, '#A7F3D0', {
        fontFamily: 'Inter',
        letterSpacing: 3,
      }),
      imgLayer('se-villa', '3D Modern Villa', nb3('nb3-prop-modern-villa'), 250, 320, 580, 480),
      imgLayer('se-solar', '3D Solar Panel', nb3('nb3-prop-solar-panel'), 60, 590, 260, 260),
      imgLayer('se-ev', '3D EV Charger', nb3('nb3-27-prop-ev-charger'), 770, 590, 250, 260),
      rectLayer('se-card', 'Investment Card', 75, 915, 930, 275, 'rgba(4, 24, 32, 0.9)', {
        stroke: { color: '#10B981', width: 2 },
        cornerRadius: 24,
      }),
      txtLayer('se-price', 'Plot Price', '500 SQM PLOT: N18,500,000', 105, 954, 870, 48, '#34D399', {
        fontWeight: '900',
      }),
      txtLayer(
        'se-plan',
        'Payment Plan',
        'INITIAL DEPOSIT N3,000,000  •  SPREAD BALANCE OVER 12 MONTHS\nVERIFIED REGISTERED SURVEY & DEED OF ASSIGNMENT',
        105,
        1030,
        870,
        22,
        '#F8FAFC',
        {
          fontFamily: 'Inter',
          lineHeight: 1.5,
        }
      ),
      txtLayer(
        'se-cta',
        'Call to Action',
        'CALL / WHATSAPP FOR SITE INSPECTION: +234 803 111 7788',
        105,
        1130,
        870,
        21,
        '#FDE047',
        {
          fontFamily: 'Inter',
          letterSpacing: 2,
        }
      ),
    ]),
  },

  // =========================================================================
  // FINTECH & CRYPTO PROMOS (4 Templates)
  // =========================================================================
  {
    id: 'fintech-zero-fee-transfers',
    name: 'Zero-Fee Instant Transfer Fintech Ad',
    category: 'Fintech & Crypto',
    description:
      'Sleek emerald & midnight fintech campaign poster featuring 3D mobile pay phone, banknote bundle, biometric vault lock, and zero-fee transfer offer.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#04121A', [
      imgLayer('ft-bg', 'Fintech Emerald Backdrop', stageFx('stg-bg-fintech-emerald-midnight'), 0, 0, 1080, 1350),
      imgLayer('ft-grid', 'Cyber Perspective Grid', stageFx('stg-fx-cyber-perspective-grid'), 0, 900, 1080, 450, {
        opacity: 0.48,
      }),
      txtLayer('ft-brand', 'Fintech Brand', 'PAYFLOW AFRICA  •  LICENSED & NDIC INSURED', 80, 72, 920, 22, '#34D399', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('ft-h1', 'Headline 1', 'ZERO FEES.', 50, 120, 980, 116, '#FFFFFF', { fontWeight: '900' }),
      txtLayer('ft-h2', 'Headline 2', 'INSTANT PAY.', 50, 250, 980, 108, '#10B981', { fontWeight: '900' }),
      imgLayer('ft-phone', '3D Mobile Pay Phone', nb3('nb3-27-fintech-mobile-pay-phone'), 280, 385, 520, 520),
      imgLayer('ft-cash', '3D Banknote Bundle', nb3('nb3-27-fintech-banknote-bundle'), 60, 580, 250, 250, {
        rotation: -12,
      }),
      imgLayer('ft-lock', '3D Biometric Padlock', nb3('nb3-27-fintech-padlock-biometric'), 775, 560, 240, 250, {
        rotation: 10,
      }),
      rectLayer('ft-pill', 'Download CTA', 85, 980, 910, 200, '#10B981', { cornerRadius: 26 }),
      txtLayer('ft-offer', 'Offer Text', 'SEND TO ALL NIGERIAN BANKS IN 2 SECONDS', 110, 1018, 860, 34, '#030B14', {
        fontWeight: '900',
      }),
      txtLayer(
        'ft-dl',
        'Store CTA',
        'DOWNLOAD ON APP STORE & GOOGLE PLAY  •  SIGN UP IN 60 SECONDS',
        110,
        1094,
        860,
        22,
        '#042F2E',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
        }
      ),
    ]),
  },
  {
    id: 'fintech-virtual-usd-card-square',
    name: 'Virtual USD Card Launch Square Promo',
    category: 'Fintech & Crypto',
    description:
      'High-converting 1:1 fintech product launch graphic featuring 3D leather cardholder, diamond vault key, and global USD spending highlights.',
    size: FLYER_SQUARE,
    state: buildTemplateState(FLYER_SQUARE, '#04121A', [
      imgLayer('vc-bg', 'Fintech Emerald Backdrop', stageFx('stg-bg-fintech-emerald-midnight'), 0, 0, 1080, 1080),
      imgLayer('vc-flare', 'Cyan Anamorphic Streak', stageFx('stg-fx-anamorphic-flare-cyan'), 0, 195, 1080, 200, {
        opacity: 0.72,
        blendMode: 'screen',
      }),
      txtLayer('vc-tag', 'Feature Tag', 'GLOBAL PAYMENTS MADE SIMPLE', 80, 54, 920, 22, '#38BDF8', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('vc-h1', 'Headline', 'VIRTUAL USD CARD', 50, 106, 980, 94, '#FFFFFF', { fontWeight: '900' }),
      imgLayer('vc-card', '3D Leather Cardholder', nb3('nb3-27-fintech-leather-cardholder'), 270, 245, 540, 480),
      imgLayer('vc-key', '3D Diamond Vault Key', nb3('nb3-27-fintech-diamond-vault-key'), 775, 470, 225, 225),
      rectLayer('vc-box', 'Highlights Bar', 75, 770, 930, 200, 'rgba(4, 18, 26, 0.92)', {
        stroke: { color: '#38BDF8', width: 2 },
        cornerRadius: 22,
      }),
      txtLayer(
        'vc-copy',
        'Use Cases',
        'WORKS ON APPLE, NETFLIX, AMAZON, META ADS & AWS',
        100,
        810,
        880,
        26,
        '#FFFFFF',
        {
          fontWeight: '800',
        }
      ),
      txtLayer(
        'vc-cta',
        'CTA',
        'FUND WITH NAIRA INSTANTLY  •  CREATE YOUR CARD FREE TODAY',
        100,
        886,
        880,
        22,
        '#34D399',
        {
          fontFamily: 'Inter',
          letterSpacing: 2,
        }
      ),
    ]),
  },
  {
    id: 'fintech-high-yield-savings',
    name: 'High-Yield 22% P.A. Savings Campaign',
    category: 'Fintech & Crypto',
    description:
      'Trust-building wealth & savings app poster with 3D marble bank pillar, candlestick sculpture, gold cube, and clear APY headline.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#04121A', [
      imgLayer('hy-bg', 'Fintech Emerald Backdrop', stageFx('stg-bg-fintech-emerald-midnight'), 0, 0, 1080, 1350),
      imgLayer('hy-sp', 'Gold Sparkles', stageFx('stg-fx-gold-sparkles-luxury-overlay'), 0, 0, 1080, 1000, {
        opacity: 0.45,
      }),
      txtLayer('hy-top', 'Brand Header', 'VAULTWISE WEALTH  •  SMART NAIRA & USD SAVINGS', 80, 74, 920, 22, '#FACC15', {
        fontFamily: 'Inter',
        letterSpacing: 4,
      }),
      txtLayer('hy-h1', 'APY Hero', 'EARN 22% P.A.', 45, 130, 990, 118, '#FFFFFF', { fontWeight: '900' }),
      txtLayer(
        'hy-sub',
        'Subhead',
        'DAILY INTEREST PAYOUTS  •  AUTOMATED TARGET SAVINGS',
        80,
        266,
        920,
        24,
        '#34D399',
        {
          fontFamily: 'Inter',
          letterSpacing: 2.5,
        }
      ),
      imgLayer('hy-chart', '3D Candlestick Sculpture', nb3('nb3-27-fintech-candlestick-sculpture'), 260, 355, 560, 520),
      imgLayer('hy-pillar', '3D Bank Pillar', nb3('nb3-27-fintech-marble-bank-pillar'), 60, 560, 240, 280),
      imgLayer('hy-cube', '3D Gold Cube', nb3('nb3-27-crypto-gold-cube'), 780, 570, 230, 230),
      rectLayer('hy-card', 'CTA Card', 80, 960, 920, 220, 'rgba(6, 40, 53, 0.9)', {
        stroke: { color: '#FACC15', width: 2 },
        cornerRadius: 24,
      }),
      txtLayer(
        'hy-copy',
        'Benefits',
        'START WITH N5,000  •  ZERO HIDDEN CHARGES  •  SEC REGULATED',
        110,
        1004,
        860,
        24,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
        }
      ),
      txtLayer('hy-cta', 'Action', 'LOCK YOUR 2027 GOALS AT VAULTWISE.APP', 110, 1088, 860, 26, '#FACC15', {
        fontWeight: '900',
        letterSpacing: 2,
      }),
    ]),
  },
  {
    id: 'fintech-web3-crypto-summit',
    name: 'Web3 & Crypto Summit Lagos Flyer',
    category: 'Fintech & Crypto',
    description:
      'Futuristic blockchain & Web3 conference poster featuring cyber perspective grid, 3D Bitcoin coin, Ethereum crystal prism, Solana ribbon, and cold wallet.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#050816', [
      imgLayer('w3-bg', 'Nightlife / Cyber Backdrop', stageFx('stg-bg-detty-december-nightlife'), 0, 0, 1080, 1350),
      imgLayer('w3-grid', 'Neon Perspective Grid', stageFx('stg-fx-cyber-perspective-grid'), 0, 880, 1080, 470, {
        opacity: 0.72,
      }),
      imgLayer('w3-flare', 'Cyan Lens Flare', stageFx('stg-fx-anamorphic-flare-cyan'), 0, 230, 1080, 200, {
        opacity: 0.8,
        blendMode: 'screen',
      }),
      txtLayer('w3-top', 'Summit Header', 'AFRICA BLOCKCHAIN WEEK  •  LAGOS EDITION', 80, 74, 920, 22, '#22D3EE', {
        fontFamily: 'Inter',
        letterSpacing: 5,
      }),
      txtLayer('w3-h1', 'Headline', 'WEB3 LAGOS', 50, 132, 980, 122, '#FFFFFF', {
        fontWeight: '900',
        letterSpacing: 4,
      }),
      txtLayer(
        'w3-sub',
        'Subheadline',
        'DEFI  •  STABLECOINS  •  AI AGENTS  •  ONCHAIN BUILDERS',
        80,
        270,
        920,
        24,
        '#C084FC',
        {
          fontFamily: 'Inter',
          letterSpacing: 3,
        }
      ),
      imgLayer('w3-eth', '3D Ethereum Crystal Prism', nb3('nb3-27-crypto-eth-crystal'), 330, 360, 420, 460),
      imgLayer('w3-btc', '3D Bitcoin Coin', nb3('nb3-crypto-btc-coin'), 65, 480, 260, 260, { rotation: -12 }),
      imgLayer('w3-sol', '3D Solana Ribbon', nb3('nb3-crypto-sol-ribbon'), 760, 480, 250, 250, { rotation: 10 }),
      imgLayer('w3-wallet', '3D Cold Hardware Wallet', nb3('nb3-crypto-cold-wallet'), 410, 760, 260, 200),
      rectLayer('w3-box', 'Event Info Box', 75, 990, 930, 200, 'rgba(6, 10, 28, 0.9)', {
        stroke: { color: '#22D3EE', width: 2 },
        cornerRadius: 24,
      }),
      txtLayer(
        'w3-when',
        'Date & Venue',
        'NOV 14 - 15, 2027  •  LANDMARK EVENT CENTRE, VICTORIA ISLAND',
        100,
        1030,
        880,
        24,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
        }
      ),
      txtLayer(
        'w3-cta',
        'Registration',
        '5,000+ BUILDERS & INVESTORS  •  CLAIM FREE PASS AT WEB3LAGOS.IO',
        100,
        1102,
        880,
        22,
        '#22D3EE',
        {
          fontFamily: 'Inter',
          letterSpacing: 2,
        }
      ),
    ]),
  },
];
