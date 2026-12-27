import { StarterTemplate } from './templates';
import { CHURCH_ATMOSPHERE_OVERLAY_PACKS } from '../constants/churchAtmospherePack';
import { STAGE_ATMOSPHERE_OVERLAY_PACKS } from '../constants/stageAtmosphereOverlaysPack';

const FLYER_PORTRAIT = { width: 1080, height: 1350, name: 'Instagram Portrait (4:5)' };
const FLYER_SQUARE = { width: 1080, height: 1080, name: 'Instagram Square (1:1)' };
const FLYER_STORY = { width: 1080, height: 1920, name: 'Story / WhatsApp Status (9:16)' };

const NB3_LOCAL = '/images/studio-2026';
const nb3 = (file: string) => `${NB3_LOCAL}/${file}.webp`;

const CHURCH_FX_BY_ID = new Map(
  (CHURCH_ATMOSPHERE_OVERLAY_PACKS[0]?.items || []).map((item) => [item.id, item.svgData])
);
const STAGE_FX_BY_ID = new Map((STAGE_ATMOSPHERE_OVERLAY_PACKS[0]?.items || []).map((item) => [item.id, item.svgData]));

const svgDataUrl = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const churchFx = (id: string): string => svgDataUrl(CHURCH_FX_BY_ID.get(id) || '');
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
  const lh = typeof extra.lineHeight === 'number' ? extra.lineHeight : 1.06;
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
 * 10 Flagship Vertical Expansion Templates (bringing total dedicated flagship vertical templates to 42):
 * - 2 Nigerian Church & Gospel flyers (Women of Glory, Men of Valor)
 * - 2 Detty December Club/DJ posters (Lagos Island Yacht Cruise, Amapiano Beach Rave)
 * - 2 Lagos/Abuja Luxury Real Estate listings (Abuja Maitama Penthouse, Banana Island Waterfront)
 * - 2 QSR Food & Fresh Produce posters (Organic 50 Fruits & 50 Veggies Market, Midnight Suya & Grill)
 * - 1 Streetwear Capsule Drop (Eko Archive Chrome Sneaker Drop)
 * - 1 Fintech Remittance Campaign (Diaspora Instant Transfer)
 */
export const FLAGSHIP_VERTICAL_EXPANSION_TEMPLATES: StarterTemplate[] = [
  // 1. NIGERIAN CHURCH: WOMEN OF GLORY CONFERENCE
  {
    id: 'church-women-of-glory-conference',
    name: 'Women of Glory Convention (4:5)',
    category: 'Church & Gospel',
    description:
      'Rose-gold and royal plum Nigerian church women convention flyer with Heavenly Light Rays, Peace Dove, and editable speaker schedule.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#260A1F', [
      imgLayer('wog-bg', 'Rose-Gold Plum Backdrop', churchFx('chu-bg-women-of-glory-rose-gold'), 0, 0, 1080, 1350),
      imgLayer('wog-rays', 'Heavenly Throne Rays', churchFx('chu-fx-heavenly-throne-beams'), 0, 0, 1080, 1080, {
        blendMode: 'screen',
        opacity: 0.72,
      }),
      imgLayer('wog-bokeh', '24K Gold Dust Bokeh', churchFx('chu-fx-gold-dust-bokeh'), 0, 0, 1080, 1350, {
        blendMode: 'screen',
        opacity: 0.85,
      }),
      imgLayer('wog-border', 'Gold Cathedral Border', churchFx('chu-fx-gold-cathedral-border'), 0, 0, 1080, 1350, {
        opacity: 0.8,
      }),
      imgLayer('wog-wings', 'Pearl Angel Wings 3D', nb3('nb3-27-fth-angel-wings'), 290, 440, 500, 500, {
        opacity: 0.92,
      }),
      imgLayer('wog-dove', 'Porcelain Peace Dove 3D', nb3('nb3-27-fth-white-dove'), 760, 140, 230, 230, {
        rotation: -8,
      }),
      imgLayer('wog-olive', 'Gilded Olive Branch 3D', nb3('nb3-27-fth-olive-branch'), 80, 810, 240, 240, {
        rotation: 14,
      }),
      imgLayer('wog-candles', 'Sanctuary Pillar Candles 3D', nb3('nb3-27-fth-pillar-candles'), 780, 800, 230, 230),
      rectLayer('wog-pill', 'Church Header Pill', 290, 74, 500, 52, 'rgba(253, 230, 138, 0.16)', {
        cornerRadius: 999,
        stroke: { enabled: true, color: '#FDE68A', width: 1.5 },
      }),
      txtLayer('wog-host', 'Host Ministry', 'ROYAL DIADEM MINISTRIES PRESENTS', 300, 87, 480, 22, '#FEF08A', {
        fontFamily: 'Montserrat',
        fontWeight: '700',
        letterSpacing: 3,
      }),
      txtLayer('wog-title-1', 'Main Headline Top', 'WOMEN OF', 90, 165, 900, 104, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        letterSpacing: 4,
      }),
      txtLayer('wog-title-2', 'Main Headline Gold', 'GLORY 2027', 90, 278, 900, 118, '#FDE047', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
        gradient: { enabled: true, startColor: '#FEF9C3', endColor: '#F472B6', angle: 90 },
        shadow: { enabled: true, color: 'rgba(0,0,0,0.55)', blur: 20, offsetX: 0, offsetY: 8 },
      }),
      imgLayer('wog-div', 'Gold Cross Divider', churchFx('chu-fx-luxury-gold-divider'), 240, 405, 600, 76),
      txtLayer('wog-theme', 'Scripture Theme', 'THEME: ARISE AND SHINE (ISAIAH 60:1)', 110, 948, 860, 32, '#FBCFE8', {
        fontFamily: 'Montserrat',
        fontWeight: '800',
        letterSpacing: 2,
      }),
      imgLayer('wog-footer-bar', 'Venue Footer Bar', churchFx('chu-fx-info-pill-gold-bar'), 70, 1055, 940, 165),
      txtLayer('wog-date', 'Event Date', 'FRI 14 - SUN 16 MAY\n9:00 AM DAILY', 95, 1094, 290, 26, '#FEF08A', {
        fontFamily: 'Montserrat',
        fontWeight: '800',
        lineHeight: 1.3,
      }),
      txtLayer('wog-venue', 'Event Venue', 'GLORY CATHEDRAL\nLEKKI PHASE 1, LAGOS', 395, 1094, 290, 25, '#FFFFFF', {
        fontFamily: 'Montserrat',
        fontWeight: '700',
        lineHeight: 1.3,
      }),
      txtLayer('wog-host-name', 'Ministering', 'HOST: PASTOR (MRS)\nCHINWE OKAFOR', 695, 1094, 290, 25, '#FBCFE8', {
        fontFamily: 'Montserrat',
        fontWeight: '700',
        lineHeight: 1.3,
      }),
    ]),
  },

  // 2. NIGERIAN CHURCH: MEN OF VALOR SUMMIT
  {
    id: 'church-men-of-valor-summit',
    name: 'Men of Valor Leadership Summit (4:5)',
    category: 'Church & Gospel',
    description:
      'Cathedral midnight-navy and 24K gold church men summit poster with Shiloh Starburst Glory, Gold Cross, and Open Bible 3D cutouts.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#060D24', [
      imgLayer(
        'mov-bg',
        'Cathedral Arch Backdrop',
        churchFx('chu-bg-cathedral-stained-arch-backdrop'),
        0,
        0,
        1080,
        1350
      ),
      imgLayer('mov-halo', 'Shiloh 16-Ray Starburst', churchFx('chu-fx-shiloh-starburst-glory'), 140, 160, 800, 800, {
        blendMode: 'screen',
        opacity: 0.65,
      }),
      imgLayer('mov-cross', '24K Gold Cross 3D', nb3('nb3-27-fth-golden-cross'), 340, 390, 400, 440),
      imgLayer('mov-bible', 'Open Holy Bible 3D', nb3('nb3-27-fth-open-bible'), 95, 760, 270, 270, { rotation: -8 }),
      imgLayer('mov-oil', 'Anointing Oil Flask 3D', nb3('nb3-27-fth-anointing-oil-flask'), 740, 745, 250, 250, {
        rotation: 8,
      }),
      imgLayer('mov-flare', 'Gold Lens Flare Streak', churchFx('chu-fx-gold-flare-streak'), 90, 295, 900, 180, {
        blendMode: 'screen',
        opacity: 0.85,
      }),
      txtLayer('mov-kicker', 'Ministry Tagline', 'ANNUAL KINGDOM MEN FELLOWSHIP', 140, 86, 800, 26, '#FDE047', {
        fontFamily: 'Montserrat',
        fontWeight: '800',
        letterSpacing: 5,
      }),
      txtLayer('mov-h1', 'Summit Title', 'MEN OF VALOR', 60, 148, 960, 118, '#FFFFFF', {
        fontFamily: 'Oswald',
        fontWeight: '900',
        letterSpacing: 3,
        shadow: { enabled: true, color: 'rgba(0,0,0,0.65)', blur: 24, offsetX: 0, offsetY: 10 },
      }),
      txtLayer('mov-sub', 'Subtitle', 'BUILDING ALTARS, FAMILIES & PURPOSE', 120, 286, 840, 32, '#93C5FD', {
        fontFamily: 'Montserrat',
        fontWeight: '700',
        letterSpacing: 3,
      }),
      rectLayer('mov-card', 'Schedule Box', 80, 1045, 920, 195, 'rgba(15, 23, 42, 0.9)', {
        cornerRadius: 24,
        stroke: { enabled: true, color: '#FACC15', width: 2.5 },
      }),
      txtLayer(
        'mov-info',
        'Date and Venue',
        'SATURDAY 27 JUNE 2027  •  8:00 AM PROMPT',
        110,
        1082,
        860,
        34,
        '#FEF08A',
        {
          fontFamily: 'Montserrat',
          fontWeight: '900',
        }
      ),
      txtLayer(
        'mov-loc',
        'Venue and Registration',
        'COVENANT AUDITORIUM, IKEJA GRA, LAGOS  •  FREE REGISTRATION',
        110,
        1148,
        860,
        28,
        '#E2E8F0',
        { fontFamily: 'Montserrat', fontWeight: '700' }
      ),
    ]),
  },

  // 3. DETTY DECEMBER CLUB/DJ: LAGOS ISLAND YACHT & BOAT CRUISE
  {
    id: 'club-lagos-yacht-boat-cruise',
    name: 'Lagos Yacht & Boat Cruise VIP (4:5)',
    category: 'Club & Nightlife',
    description:
      'Detty December Lagos Island luxury boat cruise poster with sapphire ocean backdrop, golden overhead laser fan, stage smoke, and VIP champagne 3D cutouts.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#030B1E', [
      imgLayer('yct-bg', 'Midnight Sapphire Backdrop', stageFx('stg-bg-boat-cruise-midnight-ocean'), 0, 0, 1080, 1350),
      imgLayer('yct-lasers', 'VIP Gold Laser Fan', stageFx('stg-fx-laser-fan-golden-vip'), 0, 0, 1080, 1000, {
        blendMode: 'screen',
        opacity: 0.78,
      }),
      imgLayer('yct-smoke', 'Cyan Stage Smoke', stageFx('stg-fx-smoke-cyan-haze'), 0, 740, 1080, 610, {
        blendMode: 'screen',
        opacity: 0.85,
      }),
      imgLayer('yct-confetti', 'Gold Confetti Shower', stageFx('stg-fx-gold-confetti-shower'), 0, 0, 1080, 1080, {
        blendMode: 'screen',
        opacity: 0.72,
      }),
      imgLayer(
        'yct-bucket',
        'VIP Ice Champagne Bucket 3D',
        nb3('nb3-27-music-iced-champagne-bucket'),
        305,
        455,
        470,
        470
      ),
      imgLayer('yct-sparkler', 'Sparkler Bottle 3D', nb3('nb3-27-music-vip-bottle-sparkler'), 735, 490, 275, 360, {
        rotation: 12,
      }),
      imgLayer(
        'yct-shades',
        'Detty December Gold Shades 3D',
        nb3('nb3-27-lg-detty-december-shades'),
        65,
        550,
        280,
        240,
        {
          rotation: -14,
        }
      ),
      imgLayer('yct-ticket', '24K Gold VIP Ticket 3D', nb3('nb3-27-music-golden-ticket-stub'), 740, 965, 260, 210, {
        rotation: -10,
      }),
      rectLayer('yct-badge', 'Detty December Tag', 320, 72, 440, 52, '#FACC15', { cornerRadius: 999 }),
      txtLayer('yct-tag', 'Series Label', 'DETTY DECEMBER 2027 EDITION', 330, 84, 420, 22, '#030B1E', {
        fontFamily: 'Montserrat',
        fontWeight: '900',
        letterSpacing: 2,
      }),
      txtLayer('yct-h1', 'Headline Line 1', 'LAGOS YACHT', 60, 152, 960, 118, '#FFFFFF', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 6,
      }),
      txtLayer('yct-h2', 'Headline Line 2', 'SUNSET CRUISE', 60, 274, 960, 118, '#38BDF8', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 6,
        gradient: { enabled: true, startColor: '#FEF08A', endColor: '#38BDF8', angle: 90 },
      }),
      txtLayer(
        'yct-djs',
        'DJ Lineup',
        'MUSIC BY: DJ SPINALL  •  DJ CONSEQUENCE  •  HYPEMAN BABS',
        70,
        955,
        940,
        28,
        '#E0F2FE',
        {
          fontFamily: 'Montserrat',
          fontWeight: '800',
        }
      ),
      rectLayer('yct-cta', 'Table Reservation Bar', 80, 1040, 620, 185, 'rgba(3, 11, 30, 0.86)', {
        cornerRadius: 22,
        stroke: { enabled: true, color: '#38BDF8', width: 2 },
      }),
      txtLayer(
        'yct-when',
        'Date and Jetty',
        'SUN DEC 26 • BOARDING 4PM\nADMIRALTY JETTY, LEKKI PHASE 1',
        105,
        1068,
        570,
        28,
        '#FFFFFF',
        {
          fontFamily: 'Montserrat',
          fontWeight: '800',
          textAlign: 'left',
          lineHeight: 1.35,
        }
      ),
      txtLayer('yct-rsvp', 'VIP Line', 'CABANA & TABLES: +234 809 555 2027', 105, 1168, 570, 24, '#FDE047', {
        fontFamily: 'Montserrat',
        fontWeight: '800',
        textAlign: 'left',
      }),
    ]),
  },

  // 4. DETTY DECEMBER CLUB/DJ: AMAPIANO BEACH RAVE 9:16 STORY
  {
    id: 'club-amapiano-beach-rave',
    name: 'Amapiano Beach Rave Story (9:16)',
    category: 'Club & Nightlife',
    description:
      'High-energy 9:16 WhatsApp Status & Reels poster for Lagos beach raves featuring DJ Controller, Disco Ball, Crimson Stage Smoke, and Prism Strobe.',
    size: FLYER_STORY,
    state: buildTemplateState(FLYER_STORY, '#041E2B', [
      imgLayer('ama-bg', 'Amapiano Beach Backdrop', stageFx('stg-bg-amapiano-beach-rave'), 0, 0, 1080, 1920),
      imgLayer('ama-strobe', 'Prism Strobe Burst', stageFx('stg-fx-club-strobe-prism-burst'), 40, 320, 1000, 1000, {
        blendMode: 'screen',
        opacity: 0.72,
      }),
      imgLayer('ama-lasers', 'Club RGB Laser Sweep', stageFx('stg-fx-rgb-laser-sweep'), 0, 0, 1080, 1180, {
        blendMode: 'screen',
        opacity: 0.78,
      }),
      imgLayer(
        'ama-smoke',
        'Crimson Bass Stage Smoke',
        stageFx('stg-fx-smoke-crimson-bass-plume'),
        0,
        1240,
        1080,
        680,
        {
          blendMode: 'screen',
          opacity: 0.88,
        }
      ),
      imgLayer('ama-disco', 'Gold Disco Ball 3D', nb3('nb3-27-music-disco-ball-gold'), 375, 120, 330, 330),
      imgLayer('ama-dj', 'Club DJ Controller 3D', nb3('nb3-27-music-dj-mixer-controller'), 140, 910, 800, 480, {
        rotation: -6,
      }),
      imgLayer('ama-phones', 'Liquid Gold Headphones 3D', nb3('nb3-27-music-disco-headphones'), 720, 740, 280, 280, {
        rotation: 16,
      }),
      imgLayer('ama-drum', 'Afrobeat Djembe Drum 3D', nb3('nb3-27-music-afrobeat-djembe-drum'), 75, 1290, 270, 270, {
        rotation: -12,
      }),
      txtLayer('ama-h1', 'Rave Headline 1', 'AMAPIANO', 50, 470, 980, 152, '#FFFFFF', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 8,
      }),
      txtLayer('ama-h2', 'Rave Headline 2', 'BEACH RAVE', 50, 635, 980, 146, '#2DD4BF', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 8,
        gradient: { enabled: true, startColor: '#2DD4BF', endColor: '#FB7185', angle: 90 },
      }),
      txtLayer(
        'ama-sub',
        'Venue & Time',
        'LANDMARK BEACH, ONIRU LAGOS  •  DEC 28  •  9PM TILL DAWN',
        70,
        815,
        940,
        30,
        '#FEF08A',
        {
          fontFamily: 'Montserrat',
          fontWeight: '800',
        }
      ),
      rectLayer('ama-cta', 'Ticket CTA Pill', 170, 1605, 740, 126, '#FB7185', { cornerRadius: 999 }),
      txtLayer('ama-cta-txt', 'Ticket CTA Text', 'EARLY BIRD N15,000  •  VIP N150,000', 190, 1646, 700, 34, '#FFFFFF', {
        fontFamily: 'Montserrat',
        fontWeight: '900',
      }),
    ]),
  },

  // 5. REAL ESTATE: ABUJA MAITAMA LUXURY PENTHOUSE
  {
    id: 'realestate-abuja-maitama-penthouse',
    name: 'Abuja Maitama Sky Penthouse (4:5)',
    category: 'Real Estate',
    description:
      'High-trust Abuja luxury real estate listing with Glass Residential Tower, 24K Gold Villa Key, and Boucle Accent Chair 3D cutouts.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#0F172A', [
      imgLayer(
        'abj-bg',
        'Architectural Slate Backdrop',
        stageFx('stg-bg-realestate-architectural-cream'),
        0,
        0,
        1080,
        1350
      ),
      imgLayer('abj-flare', 'Luxury Gold Light Streak', stageFx('stg-fx-anamorphic-flare-gold'), 60, 290, 960, 240, {
        blendMode: 'screen',
        opacity: 0.72,
      }),
      imgLayer('abj-tower', 'Sapphire Glass Tower 3D', nb3('nb3-prop-glass-tower'), 320, 355, 450, 560),
      imgLayer('abj-chair', 'Designer Boucle Chair 3D', nb3('nb3-27-prop-designer-chair'), 70, 620, 275, 275),
      imgLayer('abj-key', '24K Gold Villa Key 3D', nb3('nb3-27-prop-gold-key'), 735, 610, 270, 270, { rotation: 18 }),
      rectLayer('abj-pill', 'Location Pill', 310, 74, 460, 48, 'rgba(245, 158, 11, 0.2)', {
        cornerRadius: 999,
        stroke: { enabled: true, color: '#F59E0B', width: 1.5 },
      }),
      txtLayer('abj-loc', 'Neighborhood Tag', 'MAITAMA DISTRICT  •  ABUJA FCT', 320, 86, 440, 22, '#FDE047', {
        fontFamily: 'Montserrat',
        fontWeight: '800',
        letterSpacing: 3,
      }),
      txtLayer('abj-h1', 'Listing Headline', 'SKY PENTHOUSE', 60, 148, 960, 102, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
      }),
      txtLayer(
        'abj-sub',
        'Property Specs',
        '5 BEDROOMS  •  PRIVATE ELEVATOR  •  ROOFTOP POOL',
        80,
        268,
        920,
        26,
        '#CBD5E1',
        {
          fontFamily: 'Montserrat',
          fontWeight: '700',
          letterSpacing: 2.5,
        }
      ),
      rectLayer('abj-price-box', 'Price & Agent Card', 80, 985, 920, 250, 'rgba(11, 17, 32, 0.92)', {
        cornerRadius: 24,
        stroke: { enabled: true, color: '#F59E0B', width: 2 },
      }),
      txtLayer('abj-price', 'Asking Price', 'N850,000,000', 110, 1018, 860, 64, '#FDE047', {
        fontFamily: 'Montserrat',
        fontWeight: '900',
      }),
      txtLayer(
        'abj-agent',
        'Broker Call to Action',
        'C OF O TITLE READY  •  FLEXIBLE 12-MONTH PAYMENT PLAN\nBOOK PRIVATE TOUR: +234 803 111 2027',
        110,
        1112,
        860,
        26,
        '#F8FAFC',
        { fontFamily: 'Montserrat', fontWeight: '700', lineHeight: 1.4 }
      ),
    ]),
  },

  // 6. REAL ESTATE: BANANA ISLAND WATERFRONT MANSION (1:1 SQUARE)
  {
    id: 'realestate-banana-island-waterfront',
    name: 'Banana Island Waterfront Villa (1:1)',
    category: 'Real Estate',
    description:
      'Ultra-luxury Lagos Banana Island smart villa square ad powered by Isometric Glass Villa, Lekki-Ikoyi Link Bridge, and EV Wallbox 3D cutouts.',
    size: FLYER_SQUARE,
    state: buildTemplateState(FLYER_SQUARE, '#0B0907', [
      imgLayer('ban-bg', 'VIP Obsidian Gold Backdrop', stageFx('stg-bg-luxury-vip-obsidian-gold'), 0, 0, 1080, 1080),
      imgLayer('ban-spark', 'Luxury Gold Sparkles', stageFx('stg-fx-gold-sparkles-luxury-overlay'), 0, 0, 1080, 1080, {
        blendMode: 'screen',
        opacity: 0.65,
      }),
      imgLayer('ban-villa', 'Minimalist Glass Villa 3D', nb3('nb3-prop-modern-villa'), 250, 300, 580, 440),
      imgLayer('ban-bridge', 'Lekki-Ikoyi Bridge 3D', nb3('nb3-27-lg-lekki-ikoyi-bridge'), 50, 560, 260, 220),
      imgLayer('ban-ev', 'Smart EV Charger 3D', nb3('nb3-27-prop-ev-charger'), 785, 535, 225, 225),
      txtLayer('ban-kicker', 'Estate Kicker', 'BANANA ISLAND, IKOYI • LAGOS', 90, 78, 900, 24, '#FACC15', {
        fontFamily: 'Montserrat',
        fontWeight: '800',
        letterSpacing: 5,
      }),
      txtLayer('ban-h1', 'Hero Title', 'WATERFRONT SMART VILLA', 60, 128, 960, 74, '#FFFFFF', {
        fontFamily: 'Playfair Display',
        fontWeight: '900',
      }),
      rectLayer('ban-bar', 'Bottom CTA Bar', 70, 825, 940, 175, 'rgba(18, 14, 9, 0.92)', {
        cornerRadius: 20,
        stroke: { enabled: true, color: '#D97706', width: 2 },
      }),
      txtLayer(
        'ban-specs',
        'Highlights',
        '6 EN-SUITE BEDS  •  PRIVATE JETTY  •  SOLAR + EV READY',
        95,
        855,
        890,
        26,
        '#FDE68A',
        {
          fontFamily: 'Montserrat',
          fontWeight: '800',
        }
      ),
      txtLayer(
        'ban-cta',
        'Contact Info',
        'STARTING AT $2.4M  •  DM FOR BROCHURE & PRIVATE VIEWING',
        95,
        916,
        890,
        25,
        '#FFFFFF',
        {
          fontFamily: 'Montserrat',
          fontWeight: '700',
        }
      ),
    ]),
  },

  // 7. FOOD & QSR: FRESH ORGANIC PRODUCE MARKET (50 FRUITS + 50 VEGETABLES SHOWCASE!)
  {
    id: 'food-fresh-organic-produce-market',
    name: 'Fresh Organic Fruits & Veggies Market (4:5)',
    category: 'Food & QSR',
    description:
      'Vibrant grocery & farm-to-door promo powered by our brand-new 50 Fresh 3D Fruits and 50 Fresh 3D Vegetables cutouts (including Artichoke & Bok Choy).',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#052E16', [
      imgLayer('org-bg', 'Emerald Market Backdrop', stageFx('stg-bg-fresh-produce-emerald-market'), 0, 0, 1080, 1350),
      imgLayer('org-sun', 'Radial Promo Sunburst', stageFx('stg-fx-sunburst-radial-promo'), 90, 230, 900, 900, {
        blendMode: 'screen',
        opacity: 0.45,
      }),
      imgLayer('org-artichoke', 'Globe Artichoke 3D', nb3('nb3-veg-41-artichoke'), 360, 420, 360, 360),
      imgLayer('org-bokchoy', 'Baby Bok Choy 3D', nb3('nb3-veg-46-bok-choy'), 95, 490, 290, 290, { rotation: -14 }),
      imgLayer('org-melon', 'Watermelon Slice 3D', nb3('nb3-fruit-08-watermelon-slice'), 695, 480, 295, 295, {
        rotation: 12,
      }),
      imgLayer('org-tomato', 'Red Tomato 3D', nb3('nb3-veg-01-red-tomato'), 140, 745, 240, 240),
      imgLayer('org-pepper', 'Red Bell Pepper 3D', nb3('nb3-veg-04-red-bell-pepper'), 430, 760, 235, 235),
      imgLayer('org-apple', 'Glossy Red Apple 3D', nb3('nb3-fruit-01-red-apple'), 705, 745, 235, 235),
      rectLayer('org-pill', 'Organic Badge', 330, 70, 420, 50, '#BEF264', { cornerRadius: 999 }),
      txtLayer('org-tag', 'Organic Tag', 'FARM TO DOORSTEP IN 2 HRS', 340, 82, 400, 22, '#052E16', {
        fontFamily: 'Montserrat',
        fontWeight: '900',
        letterSpacing: 1.5,
      }),
      txtLayer('org-h1', 'Market Headline 1', 'FRESH HARVEST', 60, 148, 960, 106, '#FFFFFF', {
        fontFamily: 'Outfit',
        fontWeight: '900',
      }),
      txtLayer('org-h2', 'Market Headline 2', 'MARKET BOX', 60, 260, 960, 102, '#BEF264', {
        fontFamily: 'Outfit',
        fontWeight: '900',
      }),
      rectLayer('org-cta-card', 'Order Box', 85, 1045, 910, 210, 'rgba(5, 32, 18, 0.92)', {
        cornerRadius: 24,
        stroke: { enabled: true, color: '#BEF264', width: 2.5 },
      }),
      txtLayer('org-deal', 'Weekly Box Offer', 'WEEKLY FAMILY PRODUCE BOX  —  N24,500', 110, 1082, 860, 38, '#FEF08A', {
        fontFamily: 'Montserrat',
        fontWeight: '900',
      }),
      txtLayer(
        'org-order',
        'WhatsApp Ordering',
        '100% ORGANIC FRUITS, LEAFY GREENS & NIGERIAN STAPLES\nORDER ON WHATSAPP: +234 812 900 4040',
        110,
        1148,
        860,
        25,
        '#ECFCCB',
        { fontFamily: 'Montserrat', fontWeight: '700', lineHeight: 1.4 }
      ),
    ]),
  },

  // 8. FOOD & QSR: LAGOS MIDNIGHT SUYA & GRILL LOUNGE
  {
    id: 'food-lagos-midnight-suya-grill',
    name: 'Lagos Midnight Suya & Grill (4:5)',
    category: 'Food & QSR',
    description:
      'Appetite-triggering Nigerian midnight suya & smoky jollof poster with Fiery Crimson Backdrop, Ember Stage Smoke, Suya Platter, and Scotch Bonnet 3D cutouts.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#2D0707', [
      imgLayer('suy-bg', 'Fiery Crimson Backdrop', stageFx('stg-bg-qsr-fiery-crimson'), 0, 0, 1080, 1350),
      imgLayer('suy-smoke', 'Warm Gold Ember Smoke', stageFx('stg-fx-smoke-gold-embers'), 0, 680, 1080, 670, {
        blendMode: 'screen',
        opacity: 0.82,
      }),
      imgLayer('suy-platter', 'Beef Suya Foil Platter 3D', nb3('nb3-27-lg-suya-platter-foil'), 155, 425, 520, 440, {
        rotation: -5,
      }),
      imgLayer('suy-jollof', 'Smoky Party Jollof Bowl 3D', nb3('nb3-27-lg-jollof-rice-bowl'), 555, 575, 430, 380, {
        rotation: 8,
      }),
      imgLayer('suy-pepper', 'Ata Rodo Scotch Bonnet 3D', nb3('nb3-veg-07-scotch-bonnet'), 80, 770, 210, 210, {
        rotation: -18,
      }),
      imgLayer('suy-onion', 'Fresh Red Onion 3D', nb3('nb3-veg-09-red-onion'), 815, 395, 200, 200, { rotation: 15 }),
      txtLayer('suy-kicker', 'Grill Spot Header', 'MALLAM PREMIUM GRILL HOUSE • LAGOS', 100, 76, 880, 26, '#FDE047', {
        fontFamily: 'Montserrat',
        fontWeight: '800',
        letterSpacing: 4,
      }),
      txtLayer('suy-h1', 'Main Headline', 'HOT MIDNIGHT', 60, 134, 960, 114, '#FFFFFF', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 5,
      }),
      txtLayer('suy-h2', 'Sub Headline', 'SUYA & JOLLOF', 60, 254, 960, 122, '#FACC15', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 5,
      }),
      rectLayer('suy-cta', 'Combo Banner', 80, 1045, 920, 200, '#FACC15', { cornerRadius: 24 }),
      txtLayer('suy-price', 'Combo Price', 'BIG MAN PLATTER + 2 DRINKS — N18,500', 100, 1082, 880, 40, '#2D0707', {
        fontFamily: 'Montserrat',
        fontWeight: '900',
      }),
      txtLayer(
        'suy-hours',
        'Delivery Note',
        'OPEN DAILY 4PM - 2AM  •  EXTRA YAJI & ONIONS ON DEMAND',
        100,
        1152,
        880,
        26,
        '#450A0A',
        {
          fontFamily: 'Montserrat',
          fontWeight: '800',
        }
      ),
    ]),
  },

  // 9. STREETWEAR: EKO ARCHIVE CHROME SNEAKER DROP
  {
    id: 'streetwear-eko-chrome-sneaker-drop',
    name: 'Eko Archive Chrome Sneaker Drop (4:5)',
    category: 'Streetwear',
    description:
      'Brutalist dark-concrete and acid-lime streetwear capsule launch featuring Liquid Silver Tech Runner, Chrome Puffer, and Graffiti Crown 3D cutouts.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#111214', [
      imgLayer('eko-bg', 'Concrete Acid Backdrop', stageFx('stg-bg-streetwear-concrete-acid'), 0, 0, 1080, 1350),
      imgLayer('eko-ht', 'Halftone Dot Fade', stageFx('stg-fx-halftone-dot-fade'), 0, 580, 1080, 770, {
        blendMode: 'screen',
        opacity: 0.55,
      }),
      imgLayer('eko-leak', 'Analog Film Light Leak', stageFx('stg-fx-neon-light-leak-pink'), 0, 0, 1080, 1350, {
        blendMode: 'screen',
        opacity: 0.42,
      }),
      imgLayer('eko-frame', 'Barbed Chrome Frame 3D', nb3('nb3-27-swp-barbed-chrome-frame'), 160, 310, 760, 620, {
        opacity: 0.85,
      }),
      imgLayer('eko-sneaker', 'Liquid Silver Tech Runner 3D', nb3('nb3-27-sports-chrome-sneaker'), 180, 375, 720, 500, {
        rotation: -12,
      }),
      imgLayer('eko-puffer', 'Chrome Cropped Puffer 3D', nb3('nb3-street-puffer-jacket'), 725, 745, 290, 290, {
        rotation: 8,
      }),
      imgLayer('eko-crown', 'Chrome Graffiti Crown 3D', nb3('nb3-27-swp-chrome-graffiti-crown'), 75, 775, 240, 220, {
        rotation: -10,
      }),
      txtLayer(
        'eko-code',
        'Archive Code',
        'SEASON 04  //  LAGOS TO LONDON  //  LIMITED 300 PAIRS',
        70,
        72,
        940,
        24,
        '#BEF264',
        {
          fontFamily: 'Montserrat',
          fontWeight: '800',
          letterSpacing: 3,
        }
      ),
      txtLayer('eko-h1', 'Capsule Title', 'EKO ARCHIVE', 50, 128, 980, 134, '#FFFFFF', {
        fontFamily: 'Bebas Neue',
        fontWeight: '900',
        letterSpacing: 8,
      }),
      rectLayer('eko-btn', 'Drop CTA Bar', 120, 1085, 840, 145, '#BEF264', { cornerRadius: 16 }),
      txtLayer('eko-drop', 'Drop Time', 'DROPPING FRIDAY 8:00 PM WAT', 140, 1112, 800, 40, '#0A0B0D', {
        fontFamily: 'Montserrat',
        fontWeight: '900',
      }),
      txtLayer('eko-url', 'Shop URL', 'SHOP ONLINE & VICTORIA ISLAND POP-UP', 140, 1172, 800, 24, '#1F2937', {
        fontFamily: 'Montserrat',
        fontWeight: '800',
        letterSpacing: 2,
      }),
    ]),
  },

  // 10. FINTECH & CRYPTO: DIASPORA INSTANT REMITTANCE
  {
    id: 'fintech-diaspora-instant-remittance',
    name: 'Diaspora Instant Money Transfer (4:5)',
    category: 'Fintech & Crypto',
    description:
      'High-conversion fintech remittance ad with Emerald Midnight Backdrop, Perspective Cyber Grid, NFC Smartphone, Cash Stack, and Biometric Padlock 3D cutouts.',
    size: FLYER_PORTRAIT,
    state: buildTemplateState(FLYER_PORTRAIT, '#04121A', [
      imgLayer('rem-bg', 'Fintech Emerald Backdrop', stageFx('stg-bg-fintech-emerald-midnight'), 0, 0, 1080, 1350),
      imgLayer('rem-grid', 'Cyber Perspective Grid', stageFx('stg-fx-cyber-perspective-grid'), 0, 820, 1080, 530, {
        blendMode: 'screen',
        opacity: 0.52,
      }),
      imgLayer('rem-flare', 'Cyan Anamorphic Flare', stageFx('stg-fx-anamorphic-flare-cyan'), 40, 305, 1000, 260, {
        blendMode: 'screen',
        opacity: 0.78,
      }),
      imgLayer('rem-phone', 'Titanium NFC Smartphone 3D', nb3('nb3-27-fintech-mobile-pay-phone'), 290, 410, 500, 520),
      imgLayer('rem-cash', 'Emerald Bound Cash Stack 3D', nb3('nb3-27-fintech-banknote-bundle'), 70, 625, 280, 260, {
        rotation: -14,
      }),
      imgLayer('rem-lock', 'Biometric Padlock 3D', nb3('nb3-27-fintech-padlock-biometric'), 760, 565, 250, 250, {
        rotation: 10,
      }),
      rectLayer('rem-pill', 'Fintech Pill', 290, 74, 500, 48, 'rgba(16, 185, 129, 0.2)', {
        cornerRadius: 999,
        stroke: { enabled: true, color: '#34D399', width: 1.5 },
      }),
      txtLayer('rem-tag', 'Trust Badge', 'CBN & FCA LICENSED  •  ZERO TRANSFER FEES', 300, 86, 480, 20, '#6EE7B7', {
        fontFamily: 'Montserrat',
        fontWeight: '800',
        letterSpacing: 1.8,
      }),
      txtLayer('rem-h1', 'Headline Line 1', 'SEND HOME IN', 60, 148, 960, 96, '#FFFFFF', {
        fontFamily: 'Outfit',
        fontWeight: '900',
      }),
      txtLayer('rem-h2', 'Headline Line 2', '3 SECONDS FLAT', 60, 252, 960, 104, '#34D399', {
        fontFamily: 'Outfit',
        fontWeight: '900',
        gradient: { enabled: true, startColor: '#34D399', endColor: '#38BDF8', angle: 90 },
      }),
      rectLayer('rem-card', 'Rate & CTA Card', 85, 1010, 910, 235, 'rgba(3, 11, 20, 0.9)', {
        cornerRadius: 26,
        stroke: { enabled: true, color: '#10B981', width: 2.5 },
      }),
      txtLayer(
        'rem-corridors',
        'Supported Corridors',
        'UK • USA • CANADA • EU  -->  NIGERIA & GHANA',
        110,
        1046,
        860,
        30,
        '#38BDF8',
        {
          fontFamily: 'Montserrat',
          fontWeight: '900',
        }
      ),
      rectLayer('rem-btn', 'Download Button', 260, 1118, 560, 86, '#10B981', { cornerRadius: 999 }),
      txtLayer('rem-btn-txt', 'CTA Label', 'GET STARTED FREE  •  APP STORE & PLAY', 270, 1146, 540, 26, '#030B14', {
        fontFamily: 'Montserrat',
        fontWeight: '900',
      }),
    ]),
  },
];
