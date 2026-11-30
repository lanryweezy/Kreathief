import type { StarterTemplate } from './templates';
import { singleArtboardState, imgLayer, txtLayer, rectLayer, svgDataUrl } from './flagshipTemplates';
import { CHRISTMAS_ASSETS } from '../constants/christmasAssetsPack';

const SQ = { width: 1080, height: 1080, name: 'Instagram Square' };
const PORTRAIT = { width: 1080, height: 1350, name: 'Portrait Flyer (4:5)' };
const STORY = { width: 1080, height: 1920, name: 'Vertical Poster (9:16)' };
const WIDE = { width: 1920, height: 1080, name: 'Widescreen Banner (16:9)' };

function xmasAssetUrl(id: string): string {
  const item = CHRISTMAS_ASSETS.find((asset) => asset.id === id);
  return item ? svgDataUrl(item.svgData) : '';
}

function radialBackdrop(
  w: number,
  h: number,
  bgStart: string,
  bgEnd: string,
  glowColor: string,
  glowX = '50%',
  glowY = '38%',
  glowOpacity = 0.28
): string {
  return svgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>
        <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${bgStart}"/>
          <stop offset="100%" stop-color="${bgEnd}"/>
        </linearGradient>
        <radialGradient id="halo" cx="${glowX}" cy="${glowY}" r="55%">
          <stop offset="0%" stop-color="${glowColor}" stop-opacity="${glowOpacity}"/>
          <stop offset="100%" stop-color="${glowColor}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#bgGrad)"/>
      <rect width="${w}" height="${h}" fill="url(#halo)"/>
    </svg>
  `);
}

export const CHRISTMAS_TEMPLATES: StarterTemplate[] = [
  // ── 1. CORPORATE: Executive Banking & Finance Season's Greetings ───────────
  {
    id: 'xmas-corp-executive-gold',
    name: "Corporate Season's Greetings (Executive Gold)",
    category: 'Christmas',
    description:
      'Luxury forest-green and burnished-gold corporate Christmas card for banks, firms, and executive teams thanking valued clients.',
    size: SQ,
    state: singleArtboardState(SQ, '#071A14', [
      imgLayer(
        'bg-1',
        'Emerald Velvet Backdrop',
        radialBackdrop(1080, 1080, '#062018', '#04110D', '#FACC15', '50%', '34%', 0.22),
        0,
        0,
        1080,
        1080
      ),
      imgLayer('snow-1', 'Snowfall Overlay', xmasAssetUrl('xmas-snowfall-overlay'), 0, 0, 1080, 1080, {
        opacity: 0.28,
      }),
      imgLayer('frame-1', 'Gold Frame', xmasAssetUrl('xmas-gold-frame'), 34, 34, 1012, 1012, {
        opacity: 0.9,
      }),
      txtLayer('brand-1', 'Company Wordmark', 'MERIDIAN CAPITAL GROUP', 140, 110, 800, 22, '#EAB308', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 6,
      }),
      imgLayer('tree-1', 'Luxury Gold Tree', xmasAssetUrl('xmas-gold-tree'), 430, 175, 220, 220),
      txtLayer('eyebrow-1', 'Greeting Eyebrow', 'TO OUR VALUED CLIENTS & PARTNERS', 140, 425, 800, 18, '#A7F3D0', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      txtLayer('headline-1', 'Headline', "Season's Greetings", 90, 470, 900, 96, '#FDFBF7', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
      }),
      imgLayer('div-1', 'Gold Divider', xmasAssetUrl('xmas-gold-divider'), 340, 588, 400, 64),
      txtLayer(
        'body-1',
        'Customer Appreciation Copy',
        'Thank you for your trust and partnership throughout the year. Wishing you, your team, and your loved ones a joyful Christmas and a prosperous New Year.',
        145,
        675,
        790,
        24,
        '#D1FAE5',
        {
          fontFamily: 'Inter',
          fontWeight: '400',
          textAlign: 'center',
          lineHeight: 1.55,
        }
      ),
      rectLayer('pill-1', 'Sign-off Divider', 450, 835, 180, 2, '#EAB308', { opacity: 0.7 }),
      txtLayer('signoff-1', 'Executive Sign-off', 'Warm regards, Management & Staff', 160, 860, 760, 20, '#FDE68A', {
        fontFamily: 'Playfair Display',
        fontWeight: '600',
        fontStyle: 'italic',
        textAlign: 'center',
      }),
      txtLayer('url-1', 'Company Footer', 'WWW.MERIDIANCAPITAL.COM', 140, 935, 800, 16, '#6EE7B7', {
        fontFamily: 'Inter',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 4,
      }),
    ]),
  },

  // ── 2. CORPORATE: Tech & SaaS Customer Appreciation Card ───────────────────
  {
    id: 'xmas-corp-tech-appreciation',
    name: 'Tech & SaaS Customer Christmas Wish',
    category: 'Christmas',
    description:
      'Modern midnight-navy holiday greeting designed for SaaS, fintech, and tech companies thanking customers for a great year.',
    size: SQ,
    state: singleArtboardState(SQ, '#0B1120', [
      imgLayer(
        'bg-2',
        'Midnight Tech Backdrop',
        radialBackdrop(1080, 1080, '#0F172A', '#020617', '#38BDF8', '50%', '28%', 0.28),
        0,
        0,
        1080,
        1080
      ),
      imgLayer('snow-2', 'Crystal Snowfall', xmasAssetUrl('xmas-snowfall-overlay'), 0, 0, 1080, 1080, {
        opacity: 0.25,
      }),
      imgLayer('flake-l2', 'Left Snowflake', xmasAssetUrl('xmas-snowflake-crystal'), 75, 90, 120, 120, {
        opacity: 0.45,
      }),
      imgLayer('flake-r2', 'Right Snowflake', xmasAssetUrl('xmas-snowflake-crystal'), 885, 120, 110, 110, {
        opacity: 0.35,
      }),
      rectLayer('card-2', 'Glass Card Panel', 86, 170, 908, 740, '#111C33', {
        cornerRadius: 36,
        opacity: 0.88,
      }),
      rectLayer('badge-bg-2', 'Eyebrow Pill', 355, 225, 370, 44, '#1E3A5F', {
        cornerRadius: 22,
      }),
      txtLayer('badge-txt-2', 'Eyebrow Label', 'CUSTOMER APPRECIATION 2026', 355, 236, 370, 16, '#7DD3FC', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2.5,
      }),
      imgLayer('star-2', 'North Star', xmasAssetUrl('xmas-north-star'), 470, 295, 140, 140),
      txtLayer('headline-2', 'Headline', 'Thank You For\nBuilding With Us', 130, 455, 820, 76, '#F8FAFC', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.08,
      }),
      txtLayer(
        'body-2',
        'Holiday Message',
        'Every milestone we reached this year was powered by customers like you. From our entire team, we wish you a restful holiday season and an extraordinary New Year.',
        170,
        650,
        740,
        24,
        '#CBD5E1',
        {
          fontFamily: 'Inter',
          fontWeight: '400',
          textAlign: 'center',
          lineHeight: 1.55,
        }
      ),
      imgLayer('gift-2', 'Luxury Gift Accent', xmasAssetUrl('xmas-gift-luxury'), 145, 775, 86, 86),
      imgLayer('spark-2', 'Sparkle Cluster', xmasAssetUrl('xmas-sparkle-cluster'), 848, 775, 86, 86),
      rectLayer('cta-2', 'Brand Strip', 350, 800, 380, 56, '#38BDF8', { cornerRadius: 28 }),
      txtLayer('cta-txt-2', 'Company Name', 'HAPPY HOLIDAYS FROM ACME LABS', 350, 817, 380, 16, '#020617', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 1.5,
      }),
      txtLayer('footer-2', 'Footer Handle', 'acmelabs.io   |   @acmelabs', 140, 955, 800, 18, '#64748B', {
        fontFamily: 'Inter',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // ── 3. CORPORATE: Royal Crimson & Gold Merry Christmas Greeting ────────────
  {
    id: 'xmas-corp-crimson-wishes',
    name: 'Corporate Crimson & Gold Customer Greeting',
    category: 'Christmas',
    description:
      'Classic portrait 4:5 royal crimson and gold holiday wish card for corporate brands, agencies, telecoms, and financial services.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#4C0519', [
      imgLayer(
        'bg-3',
        'Royal Crimson Backdrop',
        radialBackdrop(1080, 1350, '#7F1D1D', '#3B0613', '#FACC15', '50%', '35%', 0.24),
        0,
        0,
        1080,
        1350
      ),
      imgLayer('orn-3', 'Hanging Ornament Trio', xmasAssetUrl('xmas-ornament-trio'), 280, -10, 520, 320),
      imgLayer('holly-l3', 'Left Holly', xmasAssetUrl('xmas-holly-sprig'), 64, 1170, 120, 120),
      imgLayer('holly-r3', 'Right Holly', xmasAssetUrl('xmas-holly-sprig'), 896, 1170, 120, 120),
      rectLayer('border-3', 'Inner Cream Border', 54, 54, 972, 1242, 'transparent', {
        stroke: { color: '#FDE047', width: 2 },
        opacity: 0.45,
      }),
      txtLayer('eyebrow-3', 'Audience Line', 'TO OUR CHERISHED CUSTOMERS', 140, 355, 800, 20, '#FDE047', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 5,
      }),
      txtLayer('headline-3', 'Main Greeting', 'Merry\nChristmas', 100, 405, 880, 124, '#FFFBEB', {
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 0.98,
      }),
      txtLayer('sub-3', 'Sub Greeting', '& A PROSPEROUS NEW YEAR', 140, 685, 800, 28, '#FDE68A', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      imgLayer('div-3', 'Gold Divider', xmasAssetUrl('xmas-gold-divider'), 340, 738, 400, 60),
      txtLayer(
        'body-3',
        'Appreciation Note',
        'Your loyalty means everything to us. As we celebrate this wonderful season, we pray your home is filled with warmth, joy, and abundant success in the year ahead.',
        140,
        825,
        800,
        26,
        '#FFE4E6',
        {
          fontFamily: 'Inter',
          fontWeight: '400',
          textAlign: 'center',
          lineHeight: 1.55,
        }
      ),
      rectLayer('sign-box-3', 'Company Signature Box', 240, 1045, 600, 120, '#2B040E', {
        cornerRadius: 20,
        opacity: 0.72,
      }),
      txtLayer('from-3', 'From Label', 'WITH GRATITUDE FROM ALL OF US AT', 260, 1072, 560, 15, '#FDE047', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 3,
      }),
      txtLayer('company-3', 'Company Brand', 'APEX GLOBAL HOLDINGS', 260, 1102, 560, 32, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      txtLayer('site-3', 'Website', 'www.apexglobal.com', 240, 1210, 600, 18, '#FDA4AF', {
        fontFamily: 'Inter',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // ── 4. CORPORATE: Minimalist Ivory & Emerald Luxury Brand Card ─────────────
  {
    id: 'xmas-corp-ivory-luxury',
    name: 'Minimalist Luxury Brand Holiday Card',
    category: 'Christmas',
    description:
      'Editorial alabaster-white, pine-emerald, and antique-gold Christmas card for boutiques, clinics, real estate, and luxury brands.',
    size: SQ,
    state: singleArtboardState(SQ, '#FAF8F4', [
      imgLayer(
        'bg-4',
        'Warm Ivory Paper',
        radialBackdrop(1080, 1080, '#FCFBF8', '#F2EDE3', '#D97706', '50%', '40%', 0.08),
        0,
        0,
        1080,
        1080
      ),
      imgLayer('corner-tl-4', 'Corner Garland', xmasAssetUrl('xmas-garland-corner'), 24, 24, 220, 220),
      imgLayer('corner-br-4', 'Corner Garland Bottom', xmasAssetUrl('xmas-garland-corner'), 836, 836, 220, 220, {
        rotation: 180,
      }),
      txtLayer('brand-4', 'Brand Name', 'MAISON AURELIA', 180, 105, 720, 24, '#064E3B', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 6,
      }),
      imgLayer('wreath-4', 'Christmas Wreath', xmasAssetUrl('xmas-wreath'), 410, 165, 260, 260),
      txtLayer('headline-4', 'Main Headline', 'Wishing You Peace,\nJoy & Warmth', 110, 455, 860, 74, '#064E3B', {
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 1.12,
      }),
      rectLayer('rule-4', 'Gold Accent Rule', 470, 650, 140, 3, '#B45309'),
      txtLayer(
        'body-4',
        'Customer Message',
        'It has been a privilege serving you this year. Thank you for being part of our story. May your holidays sparkle with joy and your New Year bring new milestones.',
        155,
        685,
        770,
        24,
        '#374151',
        {
          fontFamily: 'Inter',
          fontWeight: '400',
          textAlign: 'center',
          lineHeight: 1.6,
        }
      ),
      txtLayer('season-4', 'Season Tag', 'MERRY CHRISTMAS  •  HAPPY NEW YEAR', 160, 885, 760, 17, '#B45309', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      txtLayer('handle-4', 'Footer Link', 'MAISONAURELIA.COM', 160, 938, 760, 15, '#6B7280', {
        fontFamily: 'Inter',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 3,
      }),
    ]),
  },

  // ── 5. CORPORATE: Holiday Office Hours & Customer Notice ───────────────────
  {
    id: 'xmas-corp-office-hours',
    name: 'Corporate Holiday Hours & Season Greeting',
    category: 'Christmas',
    description:
      'Essential December business announcement combining a warm Christmas greeting with clear holiday office hours and customer support info.',
    size: SQ,
    state: singleArtboardState(SQ, '#0F172A', [
      imgLayer(
        'bg-5',
        'Navy Holiday Backdrop',
        radialBackdrop(1080, 1080, '#13213C', '#090F1E', '#EF4444', '85%', '15%', 0.22),
        0,
        0,
        1080,
        1080
      ),
      imgLayer('lights-5', 'Fairy Lights', xmasAssetUrl('xmas-fairy-lights'), 40, 10, 1000, 130),
      imgLayer('pine-5', 'Snowy Pine', xmasAssetUrl('xmas-snowy-pine'), 820, 140, 180, 180),
      txtLayer('brand-5', 'Company Tag', 'NORTHSTAR LOGISTICS & CO.', 90, 148, 700, 20, '#FACC15', {
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 4,
      }),
      txtLayer('headline-5', 'Title', 'Holiday Hours &\nSeason Wishes', 90, 190, 760, 74, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        lineHeight: 1.08,
      }),
      txtLayer(
        'sub-5',
        'Customer Intro',
        'Merry Christmas to our amazing customers. Please note our festive operating schedule below:',
        90,
        365,
        820,
        24,
        '#CBD5E1',
        {
          fontFamily: 'Inter',
          fontWeight: '400',
          lineHeight: 1.45,
        }
      ),
      rectLayer('sched-card-5', 'Schedule Card', 90, 455, 900, 390, '#1E293B', {
        cornerRadius: 28,
      }),
      rectLayer('row1-5', 'Row 1 Accent', 130, 500, 8, 52, '#22C55E', { cornerRadius: 4 }),
      txtLayer('d1-5', 'Date 1', 'DEC 24 (CHRISTMAS EVE)', 160, 502, 460, 22, '#F8FAFC', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('t1-5', 'Hours 1', '9:00 AM - 2:00 PM', 640, 502, 310, 22, '#86EFAC', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'right',
      }),
      rectLayer('row2-5', 'Row 2 Accent', 130, 588, 8, 52, '#EF4444', { cornerRadius: 4 }),
      txtLayer('d2-5', 'Date 2', 'DEC 25 - DEC 26 (CHRISTMAS)', 160, 590, 480, 22, '#F8FAFC', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('t2-5', 'Hours 2', 'CLOSED', 640, 590, 310, 22, '#FCA5A5', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'right',
      }),
      rectLayer('row3-5', 'Row 3 Accent', 130, 676, 8, 52, '#FACC15', { cornerRadius: 4 }),
      txtLayer('d3-5', 'Date 3', 'DEC 31 (NEW YEAR EVE)', 160, 678, 460, 22, '#F8FAFC', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('t3-5', 'Hours 3', '9:00 AM - 3:00 PM', 640, 678, 310, 22, '#FDE047', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'right',
      }),
      rectLayer('row4-5', 'Row 4 Accent', 130, 764, 8, 52, '#38BDF8', { cornerRadius: 4 }),
      txtLayer('d4-5', 'Date 4', 'JAN 2 (NORMAL OPERATIONS)', 160, 766, 480, 22, '#F8FAFC', {
        fontFamily: 'Inter',
        fontWeight: '800',
      }),
      txtLayer('t4-5', 'Hours 4', 'REGULAR HOURS', 640, 766, 310, 22, '#7DD3FC', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'right',
      }),
      imgLayer('bells-5', 'Jingle Bells', xmasAssetUrl('xmas-jingle-bells'), 90, 888, 92, 92),
      txtLayer(
        'support-5',
        'Support Note',
        '24/7 Urgent Support: support@northstar.co   |   +234 800 555 0199',
        200,
        918,
        790,
        21,
        '#E2E8F0',
        {
          fontFamily: 'Inter',
          fontWeight: '600',
        }
      ),
    ]),
  },

  // ── 6. CORPORATE: LinkedIn / Newsletter Widescreen Holiday Banner ──────────
  {
    id: 'xmas-corp-linkedin-banner',
    name: 'Corporate LinkedIn & Email Christmas Banner',
    category: 'Christmas',
    description:
      'Widescreen 16:9 corporate holiday banner built for LinkedIn company updates, email newsletter headers, and end-of-year client decks.',
    size: WIDE,
    state: singleArtboardState(WIDE, '#052E16', [
      imgLayer(
        'bg-6',
        'Emerald Widescreen Backdrop',
        radialBackdrop(1920, 1080, '#064E3B', '#022C22', '#FACC15', '76%', '48%', 0.3),
        0,
        0,
        1920,
        1080
      ),
      imgLayer('snow-6', 'Snowfall Overlay', xmasAssetUrl('xmas-snowfall-overlay'), 0, 0, 1920, 1080, {
        opacity: 0.25,
      }),
      rectLayer('panel-6', 'Right Decorative Glow Box', 1140, 110, 670, 860, '#042319', {
        cornerRadius: 42,
        opacity: 0.72,
      }),
      imgLayer('tree-6', 'Gold Christmas Tree', xmasAssetUrl('xmas-gold-tree'), 1275, 190, 400, 400),
      imgLayer('gifts-6', 'Gift Stack', xmasAssetUrl('xmas-gift-stack'), 1320, 560, 310, 310),
      imgLayer('bauble-6', 'Red Bauble', xmasAssetUrl('xmas-bauble-red'), 1185, 165, 115, 115),
      imgLayer('spark-6', 'Sparkle Cluster', xmasAssetUrl('xmas-sparkle-cluster'), 1640, 165, 120, 120),
      rectLayer('tag-6', 'Season Tag Pill', 110, 160, 360, 52, '#FACC15', { cornerRadius: 26 }),
      txtLayer('tag-txt-6', 'Season Tag Text', "SEASON'S GREETINGS 2026", 110, 174, 360, 18, '#052E16', {
        fontFamily: 'Inter',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2.5,
      }),
      txtLayer(
        'headline-6',
        'Main Headline',
        'Happy Holidays\nFrom Our Team\nTo Yours',
        110,
        260,
        960,
        104,
        '#FFFFFF',
        {
          fontFamily: 'Playfair Display',
          fontWeight: '800',
          lineHeight: 1.05,
        }
      ),
      txtLayer(
        'body-6',
        'Corporate Thank You',
        'Thank you for choosing us as your trusted partner this year. Wishing our clients, partners, and community a joyful Christmas and an inspiring year ahead.',
        110,
        640,
        920,
        28,
        '#D1FAE5',
        {
          fontFamily: 'Inter',
          fontWeight: '400',
          lineHeight: 1.5,
        }
      ),
      rectLayer('line-6', 'Gold Accent Bar', 110, 845, 220, 4, '#FACC15'),
      txtLayer('brand-6', 'Company Signature', 'VANGUARD ENTERPRISES   •   VANGUARD.CO', 110, 882, 920, 22, '#FDE68A', {
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        letterSpacing: 3,
      }),
    ]),
  },

  // ── 7. RETAIL: Christmas Mega Sale & Flash Offer Flyer ─────────────────────
  {
    id: 'xmas-retail-mega-sale',
    name: 'Christmas Mega Sale Promo Flyer',
    category: 'Christmas',
    description:
      'High-converting festive red and gold Christmas sale poster with discount badge, gift stack, promo code, and shop CTA.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#991B1B', [
      imgLayer(
        'bg-7',
        'Festive Red Backdrop',
        radialBackdrop(1080, 1350, '#DC2626', '#7F1D1D', '#FACC15', '50%', '35%', 0.3),
        0,
        0,
        1080,
        1350
      ),
      imgLayer('snow-7', 'Snowfall', xmasAssetUrl('xmas-snowfall-overlay'), 0, 0, 1080, 1350, {
        opacity: 0.3,
      }),
      imgLayer('sale-badge-7', 'Sale Badge', xmasAssetUrl('xmas-badge-sale'), 60, 60, 270, 180, {
        rotation: -6,
      }),
      imgLayer('free-gift-7', 'Free Gift Badge', xmasAssetUrl('xmas-badge-free-gift'), 755, 65, 265, 176, {
        rotation: 6,
      }),
      txtLayer('eyebrow-7', 'Eyebrow', 'LIMITED HOLIDAY OFFER', 140, 265, 800, 22, '#FEF08A', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 5,
      }),
      txtLayer('headline-7', 'Headline', 'CHRISTMAS\nMEGA SALE', 80, 305, 920, 118, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        lineHeight: 0.96,
      }),
      rectLayer('offer-box-7', 'Discount Highlight Pill', 170, 575, 740, 150, '#FACC15', {
        cornerRadius: 32,
      }),
      txtLayer('offer-txt-7', 'Offer Percentage', 'UP TO 50% OFF', 170, 602, 740, 82, '#7F1D1D', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
      }),
      imgLayer('gifts-7', 'Gift Stack', xmasAssetUrl('xmas-gift-stack'), 355, 745, 370, 320),
      imgLayer('hat-7', 'Santa Hat', xmasAssetUrl('xmas-santa-hat'), 110, 845, 180, 180, {
        rotation: -14,
      }),
      imgLayer('cane-7', 'Candy Canes', xmasAssetUrl('xmas-twin-candy-canes'), 790, 845, 180, 180, {
        rotation: 10,
      }),
      rectLayer('cta-7', 'Bottom Promo Bar', 120, 1110, 840, 110, '#064E3B', {
        cornerRadius: 24,
      }),
      txtLayer(
        'code-7',
        'Promo Code',
        'USE CODE: XMAS50   |   FREE NATIONWIDE DELIVERY',
        130,
        1146,
        820,
        24,
        '#FFFFFF',
        {
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 1.5,
        }
      ),
      txtLayer('shop-7', 'Store URL', 'SHOP NOW AT WWW.YOURSTORE.COM', 140, 1255, 800, 18, '#FEE2E2', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 3,
      }),
    ]),
  },

  // ── 8. CHURCH / COMMUNITY: Christmas Eve Candlelight Carol Service ─────────
  {
    id: 'xmas-church-carol-night',
    name: 'Christmas Eve Candlelight & Carol Service',
    category: 'Christmas',
    description:
      'Warm midnight-blue and candle-gold flyer for church carol nights, Christmas Eve services, and community concerts.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#090D1F', [
      imgLayer(
        'bg-8',
        'Cathedral Night Backdrop',
        radialBackdrop(1080, 1350, '#172554', '#060916', '#F59E0B', '50%', '30%', 0.32),
        0,
        0,
        1080,
        1350
      ),
      imgLayer('star-8', 'Star of Bethlehem', xmasAssetUrl('xmas-north-star'), 455, 70, 170, 170),
      imgLayer('badge-8', 'Carol Night Badge', xmasAssetUrl('xmas-badge-carol-night'), 375, 255, 330, 130),
      txtLayer('headline-8', 'Service Title', 'Christmas Eve\nCandlelight Service', 90, 405, 900, 86, '#FEF3C7', {
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        textAlign: 'center',
        lineHeight: 1.08,
      }),
      txtLayer('verse-8', 'Theme Line', 'NINE LESSONS, CAROLS & WORSHIP', 140, 620, 800, 22, '#FBBF24', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      imgLayer('candle-8', 'Festive Candle', xmasAssetUrl('xmas-festive-candle'), 440, 680, 200, 200),
      rectLayer('info-8', 'Event Details Card', 110, 910, 860, 255, '#111A38', {
        cornerRadius: 28,
        opacity: 0.9,
      }),
      txtLayer('date-8', 'Date & Time', 'WEDNESDAY, DECEMBER 24   •   6:00 PM', 140, 955, 800, 28, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
      }),
      txtLayer('venue-8', 'Venue Address', 'GRACE CHAPEL AUDITORIUM, VICTORIA ISLAND', 140, 1015, 800, 22, '#BFDBFE', {
        fontFamily: 'Inter',
        fontWeight: '600',
        textAlign: 'center',
      }),
      txtLayer(
        'invite-8',
        'Invitation Note',
        'Bring your family and friends for an unforgettable night of joy.',
        150,
        1080,
        780,
        21,
        '#FDE68A',
        {
          fontFamily: 'Inter',
          fontWeight: '400',
          textAlign: 'center',
        }
      ),
      txtLayer('footer-8', 'Admission Footer', 'FREE ENTRY   •   ALL ARE WELCOME', 140, 1225, 800, 18, '#93C5FD', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 4,
      }),
    ]),
  },

  // ── 9. EVENT / NIGHTLIFE: Detty December & Christmas Gala Story ────────────
  {
    id: 'xmas-detty-december-gala',
    name: 'Detty December & Christmas Gala Story',
    category: 'Christmas',
    description:
      'Vertical 9:16 story and poster for Christmas Eve parties, corporate end-of-year galas, and Detty December celebrations.',
    size: STORY,
    state: singleArtboardState(STORY, '#09090B', [
      imgLayer(
        'bg-9',
        'Noir Gala Backdrop',
        radialBackdrop(1080, 1920, '#270A16', '#09090B', '#FACC15', '50%', '34%', 0.28),
        0,
        0,
        1080,
        1920
      ),
      imgLayer('lights-9', 'Top Lights', xmasAssetUrl('xmas-fairy-lights'), 40, 30, 1000, 140),
      imgLayer('fw-l9', 'Left Firework', xmasAssetUrl('xmas-firework-burst'), 55, 220, 210, 210, {
        opacity: 0.75,
      }),
      imgLayer('fw-r9', 'Right Firework', xmasAssetUrl('xmas-firework-burst'), 815, 250, 210, 210, {
        opacity: 0.75,
      }),
      imgLayer('detty-badge-9', 'Detty December Badge', xmasAssetUrl('xmas-badge-detty-dec'), 320, 240, 440, 190),
      txtLayer('headline-9', 'Party Title', 'CHRISTMAS\nEVE GALA', 80, 470, 920, 132, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        lineHeight: 0.94,
      }),
      txtLayer('sub-9', 'Subtitle', 'END OF YEAR CELEBRATION & AFTERPARTY', 100, 775, 880, 26, '#FACC15', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      imgLayer('champ-9', 'Champagne Glasses', xmasAssetUrl('xmas-champagne-glasses'), 360, 865, 360, 360),
      rectLayer('info-9', 'Event Details Pill', 95, 1275, 890, 340, '#18181B', {
        cornerRadius: 36,
        opacity: 0.92,
      }),
      txtLayer('date-9', 'Date', 'DEC 24   •   DOORS OPEN 8:00 PM', 130, 1330, 820, 34, '#FACC15', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
      }),
      txtLayer('venue-9', 'Venue', 'THE GRAND TERRACE, LEKKI PHASE 1', 130, 1400, 820, 26, '#F4F4F5', {
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
      }),
      txtLayer('dress-9', 'Dress Code', 'DRESS CODE: RED, GOLD & BLACK TIE', 130, 1465, 820, 22, '#FDA4AF', {
        fontFamily: 'Inter',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      rectLayer('cta-9', 'RSVP Button', 240, 1675, 600, 92, '#E11D48', { cornerRadius: 46 }),
      txtLayer('cta-txt-9', 'RSVP Label', 'RESERVE VIP TABLES NOW', 240, 1705, 600, 28, '#FFFFFF', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // ── 10. HOSPITALITY / RETAIL: Holiday Gift Voucher Card ────────────────────
  {
    id: 'xmas-holiday-gift-voucher',
    name: 'Christmas Gift Voucher & Special Offer',
    category: 'Christmas',
    description:
      'Festive emerald, cream, and berry-red Christmas gift voucher for spas, restaurants, boutiques, and customer loyalty rewards.',
    size: SQ,
    state: singleArtboardState(SQ, '#064E3B', [
      imgLayer(
        'bg-10',
        'Forest Green Backdrop',
        radialBackdrop(1080, 1080, '#065F46', '#022C22', '#FDE047', '50%', '50%', 0.2),
        0,
        0,
        1080,
        1080
      ),
      rectLayer('ticket-10', 'Cream Voucher Card', 72, 110, 936, 860, '#FFFDF7', {
        cornerRadius: 34,
      }),
      rectLayer('inner-border-10', 'Voucher Inner Frame', 102, 140, 876, 800, 'transparent', {
        stroke: { color: '#D97706', width: 2 },
        cornerRadius: 24,
      }),
      imgLayer('bow-10', 'Velvet Bow', xmasAssetUrl('xmas-velvet-bow'), 455, 56, 170, 140),
      imgLayer('poin-l10', 'Left Poinsettia', xmasAssetUrl('xmas-poinsettia'), 120, 165, 110, 110),
      imgLayer('poin-r10', 'Right Poinsettia', xmasAssetUrl('xmas-poinsettia'), 850, 165, 110, 110),
      txtLayer('eyebrow-10', 'Voucher Label', 'SPECIAL CHRISTMAS REWARD', 180, 225, 720, 20, '#DC2626', {
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 5,
      }),
      txtLayer('headline-10', 'Voucher Title', 'Holiday Gift Voucher', 140, 265, 800, 72, '#064E3B', {
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        textAlign: 'center',
      }),
      rectLayer('amount-pill-10', 'Amount Container', 250, 395, 580, 170, '#064E3B', {
        cornerRadius: 26,
      }),
      txtLayer('amount-10', 'Voucher Value', '$100 OFF', 250, 425, 580, 88, '#FACC15', {
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
      }),
      txtLayer(
        'body-10',
        'Voucher Message',
        'A festive thank-you gift for our valued customers. Redeemable in-store or online on all holiday collections and services.',
        170,
        610,
        740,
        24,
        '#374151',
        {
          fontFamily: 'Inter',
          fontWeight: '500',
          textAlign: 'center',
          lineHeight: 1.5,
        }
      ),
      imgLayer('cocoa-10', 'Hot Cocoa', xmasAssetUrl('xmas-hot-cocoa'), 145, 765, 110, 110),
      imgLayer('gift-10', 'Gift Box', xmasAssetUrl('xmas-gift-red'), 825, 765, 110, 110),
      txtLayer('code-10', 'Redeem Code', 'VOUCHER CODE: HOLIDAY100', 250, 785, 580, 24, '#DC2626', {
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      txtLayer(
        'valid-10',
        'Expiry Notice',
        'VALID THROUGH JANUARY 31   •   YOURBRAND.COM',
        220,
        835,
        640,
        17,
        '#6B7280',
        {
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2,
        }
      ),
    ]),
  },
];
