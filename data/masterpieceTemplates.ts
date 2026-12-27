import { CanvasSize } from '../types';
import type { StarterTemplate } from './templates';
import { singleArtboardState, imgLayer, txtLayer, rectLayer, badgeUrl } from './flagshipTemplates';

const SQ: CanvasSize = { width: 1080, height: 1080, name: 'Square (1080x1080)' };
const PORTRAIT: CanvasSize = { width: 1080, height: 1350, name: 'Portrait (4:5)' };
const STORY: CanvasSize = { width: 1080, height: 1920, name: 'Story / Reel (1080x1920)' };
const WIDE: CanvasSize = { width: 1920, height: 1080, name: 'Widescreen (16:9)' };

/**
 * 10 Agency-Grade Studio Masterpiece Templates
 * Every template pairs bespoke 1080px WebP studio photography (zero generic stock)
 * with extreme editorial typography scale contrast, hairline rules, gradient scrims,
 * and 100% live clickable/editable layers.
 */
export const MASTERPIECE_TEMPLATES: StarterTemplate[] = [
  // 1. Alfa Romeo x Ferrari — Wind Tunnel Speed Editorial
  {
    id: 'mp-alfa-ferrari-speed',
    name: 'Alfa Romeo x Ferrari — Speed Minimalism',
    category: 'Studio Masterpieces',
    description: 'Minimalist wind-tunnel automotive editorial with dramatic crimson and obsidian typography.',
    size: SQ,
    state: singleArtboardState(SQ, '#06070A', [
      imgLayer('af-bg', 'Wind Tunnel Hero Photo', '/images/tpl_alfa_ferrari_speed.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('af-top-scrim', 'Top Scrim', 0, 0, 1080, 340, '#06070A', {
        zIndex: 2,
        opacity: 0.65,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#06070A' },
            { offset: 1, color: 'rgba(6,7,10,0)' },
          ],
        },
      }),
      rectLayer('af-rule-top', 'Top Hairline Rule', 72, 78, 936, 2, '#DC2626', { zIndex: 3, opacity: 0.85 }),
      txtLayer(
        'af-eyebrow',
        'Brand Lockup',
        'ALFA ROMEO  x  FERRARI  •  MILANO — MARANELLO',
        72,
        98,
        936,
        20,
        '#E5E7EB',
        {
          zIndex: 4,
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 6,
        }
      ),
      txtLayer('af-headline', 'Primary Headline', 'SAME WIND.\nDIFFERENT FIRE.', 72, 148, 936, 94, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        lineHeight: 0.98,
        letterSpacing: -3,
      }),
      rectLayer('af-accent-bar', 'Speed Accent Bar', 72, 360, 110, 5, '#EF4444', { zIndex: 5 }),
      txtLayer(
        'af-sub',
        'Aerodynamic Spec',
        'PURE AERODYNAMIC VELOCITY  •  0–100 KM/H IN 2.7S',
        72,
        935,
        620,
        22,
        '#D1D5DB',
        {
          zIndex: 6,
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 3,
        }
      ),
      rectLayer('af-cta-bg', 'CTA Pill', 736, 916, 272, 62, '#DC2626', { zIndex: 6, cornerRadius: 4 }),
      txtLayer('af-cta-txt', 'CTA Label', 'BOOK TEST DRIVE', 736, 935, 272, 20, '#FFFFFF', {
        zIndex: 7,
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 2. Konga Cyber Monday — 45% Off Laptop Flash Sale
  {
    id: 'mp-konga-cyber-monday',
    name: 'Konga Cyber Monday — Laptop Flash Sale',
    category: 'African Market',
    description: 'High-converting e-commerce Cyber Monday flyer with bold Konga magenta CTA and 45% OFF badge.',
    size: SQ,
    state: singleArtboardState(SQ, '#0B0D24', [
      imgLayer('kg-bg', 'Cyber Monday Laptop Studio', '/images/tpl_konga_cyber_laptop.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('kg-top-scrim', 'Top Gradient', 0, 0, 1080, 420, '#0B0D24', {
        zIndex: 2,
        opacity: 0.78,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#0B0D24' },
            { offset: 1, color: 'rgba(11,13,36,0)' },
          ],
        },
      }),
      rectLayer('kg-bot-scrim', 'Bottom Gradient', 0, 760, 1080, 320, '#0B0D24', {
        zIndex: 2,
        opacity: 0.88,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 0,
          stops: [
            { offset: 0, color: '#0B0D24' },
            { offset: 1, color: 'rgba(11,13,36,0)' },
          ],
        },
      }),
      rectLayer('kg-brand-pill', 'Konga Brand Pill', 64, 58, 250, 48, '#ED017F', { zIndex: 4, cornerRadius: 24 }),
      txtLayer('kg-brand-txt', 'Brand Name', 'KONGA NIGERIA', 64, 71, 250, 20, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      txtLayer('kg-eyebrow', 'Event Tag', 'CYBER MONDAY FLASH SALE', 336, 70, 520, 22, '#F472B6', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 4,
      }),
      txtLayer('kg-headline', 'Main Offer', 'UP TO 45% OFF', 64, 126, 780, 104, '#FFFFFF', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -3,
      }),
      txtLayer(
        'kg-sub',
        'Product Offer',
        'MacBook Pro, RTX Gaming Laptops & Accessories',
        64,
        270,
        760,
        32,
        '#E2E8F0',
        {
          zIndex: 6,
          fontFamily: 'Inter',
          fontWeight: '600',
        }
      ),
      imgLayer('kg-badge', '45% Off Burst Badge', badgeUrl('45% OFF', 'starburst', 'neon-pink'), 830, 88, 196, 196, {
        zIndex: 7,
        rotation: 10,
      }),
      txtLayer(
        'kg-perks',
        'Delivery Perks',
        'SAME-DAY LAGOS DELIVERY  •  PAY ON DELIVERY  •  100% GENUINE',
        64,
        868,
        952,
        20,
        '#CBD5E1',
        {
          zIndex: 6,
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2,
        }
      ),
      rectLayer('kg-cta-bg', 'CTA Button', 240, 922, 600, 80, '#ED017F', { zIndex: 6, cornerRadius: 40 }),
      txtLayer('kg-cta-txt', 'CTA Copy', 'SHOP NOW ON KONGA.COM', 240, 945, 600, 28, '#FFFFFF', {
        zIndex: 7,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 3. Call to Bar — The Barrister Suite Regalia Sale
  {
    id: 'mp-call-to-bar-regalia',
    name: 'Call to Bar — Barrister Wig & Gown Package',
    category: 'African Market',
    description:
      'Prestigious Nigerian Law School Call to Bar regalia flyer in judicial black, ivory, and burnished gold.',
    size: SQ,
    state: singleArtboardState(SQ, '#0B0B0D', [
      imgLayer('ctb-bg', 'Barrister Regalia Studio', '/images/tpl_call_to_bar_regalia.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('ctb-frame', 'Gold Border Frame', 38, 38, 1004, 1004, 'transparent', {
        zIndex: 2,
        stroke: { color: '#D4AF37', width: 2, style: 'solid' },
        opacity: 0.7,
      }),
      rectLayer('ctb-top-scrim', 'Top Velvet Scrim', 0, 0, 1080, 320, '#0B0B0D', {
        zIndex: 2,
        opacity: 0.82,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#0B0B0D' },
            { offset: 1, color: 'rgba(11,11,13,0)' },
          ],
        },
      }),
      rectLayer('ctb-bot-scrim', 'Bottom Velvet Scrim', 0, 760, 1080, 320, '#0B0B0D', {
        zIndex: 2,
        opacity: 0.9,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 0,
          stops: [
            { offset: 0, color: '#0B0B0D' },
            { offset: 1, color: 'rgba(11,11,13,0)' },
          ],
        },
      }),
      txtLayer(
        'ctb-eyebrow',
        'Ceremony Tag',
        'NIGERIAN LAW SCHOOL  •  CALL TO BAR INVESTITURE',
        72,
        76,
        936,
        20,
        '#D4AF37',
        {
          zIndex: 4,
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 5,
        }
      ),
      txtLayer('ctb-headline', 'Main Title', 'THE BARRISTER SUITE', 72, 118, 936, 78, '#FAF7F0', {
        zIndex: 5,
        fontFamily: 'Playfair Display',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 1,
      }),
      txtLayer(
        'ctb-sub',
        'Package Details',
        'Premium Horsehair Wig  •  Collarette & Bib  •  Tailored Silk Gown',
        72,
        214,
        936,
        24,
        '#D1D5DB',
        {
          zIndex: 5,
          fontFamily: 'Inter',
          fontWeight: '500',
          textAlign: 'center',
        }
      ),
      rectLayer('ctb-rule', 'Gold Divider', 420, 816, 240, 2, '#D4AF37', { zIndex: 5 }),
      txtLayer('ctb-pkg', 'Package Label', 'COMPLETE CEREMONIAL PACKAGE', 72, 834, 936, 18, '#D4AF37', {
        zIndex: 6,
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
      }),
      txtLayer('ctb-price', 'Price Tag', 'N95,000', 72, 864, 520, 72, '#FAF7F0', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'left',
      }),
      txtLayer(
        'ctb-delivery',
        'Delivery Note',
        'NATIONWIDE ABUJA & LAGOS EXPRESS DELIVERY',
        72,
        952,
        560,
        17,
        '#9CA3AF',
        {
          zIndex: 6,
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 2,
        }
      ),
      rectLayer('ctb-cta-bg', 'Order CTA', 680, 886, 320, 74, '#D4AF37', { zIndex: 6, cornerRadius: 4 }),
      txtLayer('ctb-cta-txt', 'Order Label', 'ORDER NOW', 680, 908, 320, 24, '#0B0B0D', {
        zIndex: 7,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
      }),
    ]),
  },

  // 4. Detty December — Lagos Afrobeats Festival Flyer
  {
    id: 'mp-detty-december-fest',
    name: 'Detty December — Lagos Afrobeats Festival',
    category: 'African Market',
    description: 'High-energy Lagos nightlife and concert flyer with neon emerald rim lighting and VIP ticket strip.',
    size: SQ,
    state: singleArtboardState(SQ, '#05070A', [
      imgLayer('dd-bg', 'Afrobeats Concert Hero', '/images/tpl_detty_dec_afrobeats.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('dd-left-scrim', 'Left Editorial Scrim', 0, 0, 620, 1080, '#05070A', {
        zIndex: 2,
        opacity: 0.78,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 90,
          stops: [
            { offset: 0, color: '#05070A' },
            { offset: 1, color: 'rgba(5,7,10,0)' },
          ],
        },
      }),
      rectLayer('dd-tag-bg', 'Live Tag', 64, 64, 240, 42, '#00FF88', { zIndex: 4, cornerRadius: 4 }),
      txtLayer('dd-tag-txt', 'Live Tag Text', 'LAGOS LIVE 2026', 64, 74, 240, 18, '#05070A', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
      }),
      txtLayer('dd-headline', 'Festival Name', 'DETTY\nDEC\nFEST', 60, 134, 540, 128, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        lineHeight: 0.9,
        letterSpacing: -4,
      }),
      rectLayer('dd-rule', 'Neon Divider', 64, 520, 420, 3, '#00FF88', { zIndex: 5 }),
      txtLayer('dd-date', 'Event Date', 'FRI 18 DEC 2026  •  8PM', 64, 546, 500, 32, '#00FF88', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        letterSpacing: 1,
      }),
      txtLayer('dd-venue', 'Venue', 'LANDMARK BEACH, VICTORIA ISLAND, LAGOS', 64, 594, 500, 22, '#E2E8F0', {
        zIndex: 6,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 2,
      }),
      rectLayer('dd-strip', 'Ticket Strip', 64, 838, 952, 86, '#111827', {
        zIndex: 6,
        opacity: 0.92,
        cornerRadius: 12,
        stroke: { color: '#00FF88', width: 1.5, style: 'solid' },
      }),
      txtLayer(
        'dd-tickets',
        'Ticket Tiers',
        'REGULAR N15K    |    VIP N50K    |    CABANA TABLE N500K',
        64,
        868,
        952,
        24,
        '#FFFFFF',
        {
          zIndex: 7,
          fontFamily: 'Space Grotesk',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 2,
        }
      ),
      rectLayer('dd-cta-bg', 'Ticket CTA', 64, 944, 340, 68, '#00FF88', { zIndex: 7, cornerRadius: 34 }),
      txtLayer('dd-cta-txt', 'Ticket CTA Text', 'GET TICKETS NOW', 64, 964, 340, 24, '#05070A', {
        zIndex: 8,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 5. Grill House Lekki — Fiery QSR Smash Burger Combo
  {
    id: 'mp-qsr-smash-burger',
    name: 'Grill House Lekki — Jumbo Smash Burger Combo',
    category: 'African Market',
    description:
      'Mouthwatering QSR restaurant promo flyer with N6,500 price burst and warm crimson editorial typography.',
    size: SQ,
    state: singleArtboardState(SQ, '#450A0A', [
      imgLayer('qsr-bg', 'Smash Burger Studio Photo', '/images/tpl_qsr_smash_burger.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('qsr-top-scrim', 'Crimson Top Scrim', 0, 0, 1080, 350, '#450A0A', {
        zIndex: 2,
        opacity: 0.8,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#450A0A' },
            { offset: 1, color: 'rgba(69,10,10,0)' },
          ],
        },
      }),
      txtLayer(
        'qsr-brand',
        'Restaurant Name',
        'GRILL HOUSE LEKKI  •  FLAME-GRILLED DAILY',
        64,
        56,
        952,
        20,
        '#FDE68A',
        {
          zIndex: 4,
          fontFamily: 'Inter',
          fontWeight: '800',
          textAlign: 'center',
          letterSpacing: 5,
        }
      ),
      txtLayer('qsr-headline', 'Combo Headline', 'JUMBO SMASH COMBO', 48, 96, 984, 88, '#FFFBEB', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: -2,
      }),
      txtLayer(
        'qsr-sub',
        'Combo Contents',
        'Double Aged-Cheddar Patty  +  Crispy Fries  +  Ice-Cold Drink',
        64,
        206,
        952,
        26,
        '#FEF3C7',
        {
          zIndex: 5,
          fontFamily: 'Inter',
          fontWeight: '600',
          textAlign: 'center',
        }
      ),
      imgLayer('qsr-badge', 'Price Burst Badge', badgeUrl('N6,500', 'starburst', 'gold-luxury'), 68, 740, 210, 210, {
        zIndex: 7,
        rotation: -8,
      }),
      rectLayer('qsr-cta-bg', 'Order Pill', 660, 910, 356, 78, '#FFFBEB', { zIndex: 7, cornerRadius: 39 }),
      txtLayer('qsr-cta-txt', 'Order Copy', 'ORDER NOW', 660, 932, 356, 28, '#7F1D1D', {
        zIndex: 8,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
      }),
      txtLayer(
        'qsr-addr',
        'Location',
        'ADMIRALTY WAY, LEKKI PHASE 1  •  HOT DELIVERY IN 25 MINS',
        64,
        1010,
        952,
        18,
        '#FDE68A',
        {
          zIndex: 7,
          fontFamily: 'Inter',
          fontWeight: '700',
          textAlign: 'center',
          letterSpacing: 2,
        }
      ),
    ]),
  },

  // 6. Lekki Waterfront — Luxury Villa Real Estate
  {
    id: 'mp-lekki-luxury-villa',
    name: 'Lekki Waterfront — Luxury Villa Listing',
    category: 'Business',
    description: 'Architectural twilight real estate flyer with clean spec bar and installment callout.',
    size: SQ,
    state: singleArtboardState(SQ, '#0A1120', [
      imgLayer('re-bg', 'Waterfront Villa Twilight', '/images/tpl_lekki_luxury_villa.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('re-top-scrim', 'Twilight Top Scrim', 0, 0, 1080, 360, '#0A1120', {
        zIndex: 2,
        opacity: 0.78,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#0A1120' },
            { offset: 1, color: 'rgba(10,17,32,0)' },
          ],
        },
      }),
      rectLayer('re-bot-card', 'Bottom Spec Card', 56, 820, 968, 204, '#0A1120', {
        zIndex: 4,
        opacity: 0.92,
        cornerRadius: 16,
        stroke: { color: '#D4AF37', width: 1.5, style: 'solid' },
      }),
      txtLayer(
        're-eyebrow',
        'Listing Tag',
        'EXCLUSIVE WATERFRONT LIVING  •  LEKKI PHASE 1',
        72,
        68,
        936,
        20,
        '#D4AF37',
        {
          zIndex: 5,
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 5,
        }
      ),
      txtLayer('re-headline', 'Property Name', 'THE AZURE RESIDENCE', 72, 108, 936, 76, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Playfair Display',
        fontWeight: '800',
      }),
      txtLayer(
        're-specs',
        'Specs Strip',
        '5 BEDROOMS   •   600 SQM   •   INFINITY POOL   •   SMART HOME',
        92,
        852,
        896,
        22,
        '#E2E8F0',
        {
          zIndex: 6,
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 2,
        }
      ),
      rectLayer('re-rule', 'Gold Rule', 92, 894, 896, 1, '#D4AF37', { zIndex: 6, opacity: 0.5 }),
      txtLayer('re-price', 'Price', 'N450M', 92, 916, 360, 56, '#FFFFFF', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
      }),
      txtLayer('re-plan', 'Payment Plan', '30% DEPOSIT • 12-MONTH PLAN', 92, 982, 420, 18, '#D4AF37', {
        zIndex: 6,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 2,
      }),
      rectLayer('re-cta-bg', 'Viewing CTA', 640, 922, 348, 70, '#D4AF37', { zIndex: 6, cornerRadius: 8 }),
      txtLayer('re-cta-txt', 'Viewing Label', 'BOOK PRIVATE VIEWING', 640, 944, 348, 20, '#0A1120', {
        zIndex: 7,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 7. Maison Noir — Royal Oud Luxury Fragrance Ad
  {
    id: 'mp-luxury-oud-perfume',
    name: 'Maison Noir — Luxury Oud Campaign',
    category: 'Studio Masterpieces',
    description: 'High-fashion luxury fragrance campaign with obsidian marble textures and gold serif elegance.',
    size: SQ,
    state: singleArtboardState(SQ, '#080706', [
      imgLayer('oud-bg', 'Oud Perfume Hero', '/images/tpl_luxury_oud_perfume.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('oud-top-scrim', 'Top Vignette', 0, 0, 1080, 340, '#080706', {
        zIndex: 2,
        opacity: 0.72,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#080706' },
            { offset: 1, color: 'rgba(8,7,6,0)' },
          ],
        },
      }),
      txtLayer('oud-house', 'Perfume House', 'MAISON NOIR  •  PARIS', 72, 72, 936, 20, '#D6B87A', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 8,
      }),
      txtLayer('oud-title', 'Fragrance Title', 'ROYAL OUD', 72, 112, 936, 104, '#FAF6EE', {
        zIndex: 5,
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 6,
      }),
      txtLayer('oud-sub', 'Concentration', 'EXTRAIT DE PARFUM  •  100ML', 72, 256, 936, 20, '#C4B59B', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '500',
        textAlign: 'center',
        letterSpacing: 5,
      }),
      rectLayer('oud-cta-bg', 'Shop CTA', 360, 930, 360, 62, 'transparent', {
        zIndex: 6,
        cornerRadius: 2,
        stroke: { color: '#D6B87A', width: 2, style: 'solid' },
      }),
      txtLayer('oud-cta-txt', 'Shop Label', 'SHOP THE COLLECTION', 360, 949, 360, 19, '#FAF6EE', {
        zIndex: 7,
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 4,
      }),
    ]),
  },

  // 8. KoraBlack — Titanium Metal Card Fintech Launch
  {
    id: 'mp-fintech-titanium-card',
    name: 'KoraBlack — Titanium Fintech Card Launch',
    category: 'Business',
    description: 'Modern fintech product promo with 3D brushed titanium card, emerald accents, and trust footer.',
    size: SQ,
    state: singleArtboardState(SQ, '#041410', [
      imgLayer('ft-bg', 'Titanium Card Studio Render', '/images/tpl_fintech_titanium_card.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('ft-top-scrim', 'Emerald Top Scrim', 0, 0, 1080, 360, '#041410', {
        zIndex: 2,
        opacity: 0.78,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#041410' },
            { offset: 1, color: 'rgba(4,20,16,0)' },
          ],
        },
      }),
      txtLayer('ft-brand', 'Fintech Brand', 'KORABLACK  •  PRIVATE BANKING', 72, 68, 936, 20, '#34D399', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 5,
      }),
      txtLayer('ft-headline', 'Value Prop', 'ZERO FX FEES.\nGLOBAL POWER.', 72, 114, 936, 86, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        lineHeight: 0.98,
        letterSpacing: -3,
      }),
      txtLayer(
        'ft-sub',
        'Card Features',
        'Spend in USD, GBP & EUR worldwide with instant virtual & metal cards.',
        72,
        304,
        720,
        26,
        '#A7F3D0',
        {
          zIndex: 5,
          fontFamily: 'Inter',
          fontWeight: '500',
        }
      ),
      rectLayer('ft-cta-bg', 'Claim CTA', 72, 916, 380, 72, '#10B981', { zIndex: 6, cornerRadius: 36 }),
      txtLayer('ft-cta-txt', 'Claim Label', 'CLAIM YOUR BLACK CARD', 72, 938, 380, 22, '#041410', {
        zIndex: 7,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      txtLayer('ft-trust', 'Compliance', 'LICENSED & REGULATED  •  ZERO ANNUAL FEES', 500, 942, 508, 18, '#6EE7B7', {
        zIndex: 6,
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'right',
        letterSpacing: 2,
      }),
    ]),
  },

  // 9. Scuderia Showroom — Vertical 9:16 Supercar Story
  {
    id: 'mp-supercar-story-9x16',
    name: 'Rosso Corsa — Vertical Supercar Story (9:16)',
    category: 'Social',
    description: 'High-impact 1080x1920 Instagram/TikTok story ad for luxury automotive launches and showrooms.',
    size: STORY,
    state: singleArtboardState(STORY, '#070709', [
      imgLayer('sc-bg', 'Supercar Showroom Photo', '/images/tpl_supercar_showroom.webp', 0, 380, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('sc-top-bar', 'Top Editorial Block', 0, 0, 1080, 440, '#070709', { zIndex: 2 }),
      rectLayer('sc-bot-bar', 'Bottom Editorial Block', 0, 1420, 1080, 500, '#070709', { zIndex: 2 }),
      txtLayer('sc-eyebrow', 'Showroom Tag', 'PRIVATE SHOWROOM UNVEILING  •  2026', 72, 110, 936, 22, '#EF4444', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 6,
      }),
      txtLayer('sc-title', 'Story Headline', 'ROSSO CORSA', 72, 168, 936, 112, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: -3,
      }),
      rectLayer('sc-rule', 'Red Rule', 440, 326, 200, 4, '#EF4444', { zIndex: 5 }),
      txtLayer('sc-loc', 'Location', 'VICTORIA ISLAND SHOWROOM  •  BY INVITATION ONLY', 72, 1500, 936, 24, '#D1D5DB', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '600',
        textAlign: 'center',
        letterSpacing: 3,
      }),
      rectLayer('sc-cta-bg', 'RSVP Button', 240, 1590, 600, 86, '#DC2626', { zIndex: 6, cornerRadius: 43 }),
      txtLayer('sc-cta-txt', 'RSVP Label', 'RSVP FOR VIP ACCESS', 240, 1618, 600, 28, '#FFFFFF', {
        zIndex: 7,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
      }),
    ]),
  },

  // 10. Neon Pulse — Minimalist Club Night Poster
  {
    id: 'mp-neon-pulse-nightlife',
    name: 'Neon Pulse — Minimalist Club Night',
    category: 'Social',
    description:
      'Clean magenta-and-navy neon stage nightlife flyer with zero clutter and instant typography legibility.',
    size: SQ,
    state: singleArtboardState(SQ, '#0B0618', [
      imgLayer('np-bg', 'Neon Stage Backdrop', '/images/tpl_neon_stage_backdrop.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      txtLayer('np-eyebrow', 'Club Tag', 'SATURDAY NIGHT LIVE  •  10PM TILL DAWN', 72, 120, 936, 22, '#F472B6', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 6,
      }),
      txtLayer('np-headline', 'Main Title', 'NEON\nPULSE', 72, 220, 936, 156, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        lineHeight: 0.9,
        letterSpacing: -5,
      }),
      txtLayer('np-dj', 'Lineup', 'SOUNDS BY DJ SPINALL  •  WURLD  •  LAGOS COLLECTIVE', 72, 620, 936, 24, '#FBCFE8', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 3,
      }),
      rectLayer('np-cta-bg', 'RSVP Pill', 310, 860, 460, 76, '#EC4899', { zIndex: 6, cornerRadius: 38 }),
      txtLayer('np-cta-txt', 'RSVP Copy', 'RESERVE VIP TABLE', 310, 882, 460, 26, '#FFFFFF', {
        zIndex: 7,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
      }),
    ]),
  },

  // 11. Maison Solis — Botanical Skincare Serum Editorial (4:5 Portrait)
  {
    id: 'mp-botanical-skincare-serum',
    name: 'Maison Solis — Luxury Skincare Editorial (4:5)',
    category: 'Studio Masterpieces',
    description:
      'Aesop-inspired frosted amber dropper bottle on warm travertine stone with understated luxury serif hierarchy.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#EAE3D9', [
      imgLayer('sk-bg', 'Botanical Serum Editorial Plate', '/images/tpl_skincare_editorial.webp', 0, 0, 1080, 1350, {
        zIndex: 1,
      }),
      rectLayer('sk-rule-top', 'Top Hairline Rule', 76, 68, 928, 1.5, '#1C1917', { zIndex: 2, opacity: 0.28 }),
      txtLayer('sk-house', 'Brand Line', 'MAISON SOLIS  •  APOTHECARY NO. 04', 76, 90, 928, 18, '#57534E', {
        zIndex: 3,
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 7,
      }),
      txtLayer('sk-title', 'Headline', 'LUMIERE SERUM', 76, 136, 928, 86, '#1C1917', {
        zIndex: 4,
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      txtLayer(
        'sk-sub',
        'Formula Notes',
        'COLD-PRESSED MARULA  •  15% VITAMIN C  •  30ML',
        76,
        258,
        928,
        19,
        '#78716C',
        {
          zIndex: 4,
          fontFamily: 'Inter',
          fontWeight: '600',
          textAlign: 'center',
          letterSpacing: 4,
        }
      ),
      rectLayer('sk-rule-bot', 'Bottom Hairline Rule', 76, 1148, 928, 1.5, '#1C1917', { zIndex: 3, opacity: 0.24 }),
      txtLayer(
        'sk-tagline',
        'Editorial Note',
        'RESTORATIVE DAILY RITUAL FOR RADIANT SKIN',
        76,
        1178,
        610,
        20,
        '#292524',
        {
          zIndex: 4,
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 3,
        }
      ),
      rectLayer('sk-cta-bg', 'Shop Pill', 736, 1168, 268, 56, '#1C1917', { zIndex: 4, cornerRadius: 2 }),
      txtLayer('sk-cta-txt', 'Shop Label', 'SHOP FORMULAS', 736, 1185, 268, 17, '#FAF7F2', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 3,
      }),
    ]),
  },

  // 12. Koto Roasters — Specialty Coffee & Espresso Tonic Poster (4:5 Portrait)
  {
    id: 'mp-specialty-coffee-roastery',
    name: 'Koto Roasters — Specialty Coffee Poster (4:5)',
    category: 'Food & QSR',
    description:
      'Kinfolk-style iced espresso tonic and terracotta pour-over editorial on dark basalt with warm cream typography.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#141312', [
      imgLayer('cf-bg', 'Specialty Coffee Studio Plate', '/images/tpl_specialty_coffee.webp', 0, 0, 1080, 1350, {
        zIndex: 1,
      }),
      rectLayer('cf-top-scrim', 'Top Gradient', 0, 0, 1080, 390, '#141312', {
        zIndex: 2,
        opacity: 0.72,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#141312' },
            { offset: 1, color: 'rgba(20,19,18,0)' },
          ],
        },
      }),
      rectLayer('cf-bot-scrim', 'Bottom Gradient', 0, 1020, 1080, 330, '#141312', {
        zIndex: 2,
        opacity: 0.85,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 0,
          stops: [
            { offset: 0, color: '#141312' },
            { offset: 1, color: 'rgba(20,19,18,0)' },
          ],
        },
      }),
      txtLayer('cf-eyebrow', 'Roastery Eyebrow', 'SINGLE ORIGIN  •  ETHIOPIA YIRGACHEFFE', 76, 72, 928, 19, '#D99B52', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 6,
      }),
      txtLayer('cf-headline', 'Main Headline', 'SLOW POURED.\nCOLD CRAFTED.', 76, 114, 928, 86, '#FAF6EE', {
        zIndex: 5,
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        lineHeight: 1.0,
      }),
      rectLayer('cf-rule', 'Copper Rule', 76, 1138, 928, 1.5, '#D99B52', { zIndex: 4, opacity: 0.65 }),
      txtLayer(
        'cf-menu',
        'Menu Feature',
        'ICED ESPRESSO TONIC  •  HAND-POUR V60  •  OPEN DAILY 7AM',
        76,
        1168,
        660,
        20,
        '#E7E0D5',
        {
          zIndex: 5,
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 2,
        }
      ),
      rectLayer('cf-cta-bg', 'Order Pill', 768, 1160, 236, 58, '#D99B52', { zIndex: 5, cornerRadius: 4 }),
      txtLayer('cf-cta-txt', 'Order Label', 'VIEW MENU', 768, 1178, 236, 19, '#141312', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 13. High-CTR YouTube Tech Review Thumbnail (16:9 Widescreen)
  {
    id: 'mp-youtube-tech-review',
    name: 'Pro Tech Review YouTube Thumbnail (16:9)',
    category: 'Video',
    description:
      'MKBHD-grade widescreen YouTube thumbnail with studio hardware on the right and bold uncluttered left headline zone.',
    size: WIDE,
    state: singleArtboardState(WIDE, '#090B10', [
      imgLayer('yt-bg', 'Tech Studio Desk Plate', '/images/tpl_youtube_tech_studio.webp', 0, 0, 1920, 1080, {
        zIndex: 1,
      }),
      rectLayer('yt-left-scrim', 'Left Readability Scrim', 0, 0, 1040, 1080, '#090B10', {
        zIndex: 2,
        opacity: 0.68,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 90,
          stops: [
            { offset: 0, color: '#090B10' },
            { offset: 1, color: 'rgba(9,11,16,0)' },
          ],
        },
      }),
      rectLayer('yt-tag-bg', 'Category Tag', 96, 130, 320, 54, '#22D3EE', { zIndex: 4, cornerRadius: 8 }),
      txtLayer('yt-tag-txt', 'Tag Copy', '30 DAYS LATER', 96, 145, 320, 24, '#090B10', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 3,
      }),
      txtLayer('yt-h1', 'Headline Top', 'WORTH', 92, 236, 860, 168, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -5,
        lineHeight: 0.94,
      }),
      txtLayer('yt-h2', 'Headline Accent', 'THE SWAP?', 92, 464, 920, 164, '#22D3EE', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -5,
        lineHeight: 0.94,
      }),
      txtLayer('yt-sub', 'Subhook', 'HONEST BATTERY, CAMERA & WORKFLOW BENCHMARK', 96, 706, 820, 30, '#CBD5E1', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 2,
      }),
      rectLayer('yt-score-box', 'Verdict Pill', 96, 816, 360, 82, '#111622', {
        zIndex: 5,
        cornerRadius: 12,
        stroke: { enabled: true, color: '#22D3EE', width: 2 },
      }),
      txtLayer('yt-score-txt', 'Verdict Text', 'FINAL VERDICT: 9.4 / 10', 96, 842, 360, 26, '#FFFFFF', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 1,
      }),
    ]),
  },

  // 14. Broadcast Podcast Show Cover (1:1 Square)
  {
    id: 'mp-podcast-show-cover',
    name: 'Founders Unfiltered — Podcast Cover (1:1)',
    category: 'Video',
    description:
      'Apple Podcasts editorial square cover with matte dynamic broadcast mic, walnut studio bokeh, and crisp typographic lockup.',
    size: SQ,
    state: singleArtboardState(SQ, '#0B0C10', [
      imgLayer('pd-bg', 'Broadcast Mic Studio Plate', '/images/tpl_podcast_studio.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('pd-top-scrim', 'Upper Readability Scrim', 0, 0, 1080, 440, '#0B0C10', {
        zIndex: 2,
        opacity: 0.65,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#0B0C10' },
            { offset: 1, color: 'rgba(11,12,16,0)' },
          ],
        },
      }),
      txtLayer('pd-kicker', 'Show Eyebrow', 'A WEEKLY SHOW ON DESIGN & BUILDING', 72, 68, 936, 20, '#F59E0B', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 5,
      }),
      txtLayer('pd-title', 'Show Title', 'SIGNAL\n& CRAFT', 68, 118, 720, 124, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        lineHeight: 0.92,
        letterSpacing: -4,
      }),
      rectLayer('pd-accent-bar', 'Amber Accent Bar', 72, 396, 96, 5, '#F59E0B', { zIndex: 5 }),
      txtLayer('pd-host', 'Host Line', 'HOSTED BY\nSULAIMAN ADEBAYO', 72, 434, 380, 26, '#E2E8F0', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '600',
        lineHeight: 1.35,
        letterSpacing: 2,
      }),
      rectLayer('pd-ep-pill', 'Episode Pill', 72, 930, 310, 56, '#F59E0B', { zIndex: 5, cornerRadius: 28 }),
      txtLayer('pd-ep-txt', 'Episode Copy', 'NEW EPISODES TUESDAYS', 72, 948, 310, 18, '#0B0C10', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 1.5,
      }),
    ]),
  },

  // 15. AI SaaS Keynote & Pitch Deck Cover (16:9 Widescreen)
  {
    id: 'mp-saas-keynote-deck',
    name: 'SaaS & AI Keynote Pitch Cover (16:9)',
    category: 'Business',
    description:
      'Linear and Apple Keynote-grade obsidian glass prism slide cover with crisp left-aligned deck typography.',
    size: WIDE,
    state: singleArtboardState(WIDE, '#07090F', [
      imgLayer('skn-bg', 'Obsidian Prism Keynote Plate', '/images/tpl_saas_keynote.webp', 0, 0, 1920, 1080, {
        zIndex: 1,
      }),
      rectLayer('skn-rule', 'Top Hairline Rule', 112, 118, 860, 1.5, '#94A3B8', { zIndex: 3, opacity: 0.35 }),
      txtLayer('skn-kicker', 'Company Eyebrow', 'SERIES A INVESTOR KEYNOTE  •  Q1 2027', 112, 146, 860, 22, '#93C5FD', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 5,
      }),
      txtLayer(
        'skn-title',
        'Deck Headline',
        'Infrastructure\nfor Modern\nCreative Teams.',
        112,
        232,
        920,
        112,
        '#FFFFFF',
        {
          zIndex: 5,
          fontFamily: 'Space Grotesk',
          fontWeight: '800',
          lineHeight: 1.02,
          letterSpacing: -3,
        }
      ),
      txtLayer(
        'skn-sub',
        'Subtitle',
        'Unified design canvas, deterministic brand compliance, and programmable media pipelines in one platform.',
        112,
        668,
        820,
        28,
        '#CBD5E1',
        {
          zIndex: 5,
          fontFamily: 'Inter',
          fontWeight: '400',
          lineHeight: 1.45,
        }
      ),
      rectLayer('skn-pill', 'Confidential Pill', 112, 856, 260, 54, '#FFFFFF', { zIndex: 5, cornerRadius: 27 }),
      txtLayer('skn-pill-txt', 'Pill Copy', 'DECK OVERVIEW', 112, 872, 260, 19, '#07090F', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
      txtLayer('skn-url', 'Footer Domain', 'KREATHIEF.COM  •  SAN FRANCISCO / LAGOS', 404, 872, 560, 19, '#94A3B8', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '600',
        letterSpacing: 3,
      }),
    ]),
  },

  // 16. Brutalist Concrete 450GSM Streetwear Lookbook (4:5 Portrait)
  {
    id: 'mp-brutalist-streetwear-lookbook',
    name: 'Heavyweight 450GSM Streetwear Lookbook (4:5)',
    category: 'Streetwear',
    description:
      'Medium-format concrete gallery fashion editorial featuring washed-charcoal heavyweight fleece with Swiss brutalist typography.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#C8C5BE', [
      imgLayer('lb-bg', 'Concrete Gallery Lookbook Plate', '/images/tpl_fashion_lookbook.webp', 0, 0, 1080, 1350, {
        zIndex: 1,
      }),
      rectLayer('lb-top-scrim', 'Upper Soft Scrim', 0, 0, 1080, 340, '#0D0E10', {
        zIndex: 2,
        opacity: 0.45,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#0D0E10' },
            { offset: 1, color: 'rgba(13,14,16,0)' },
          ],
        },
      }),
      rectLayer('lb-bot-scrim', 'Lower Scrim', 0, 1060, 1080, 290, '#0D0E10', {
        zIndex: 2,
        opacity: 0.72,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 0,
          stops: [
            { offset: 0, color: '#0D0E10' },
            { offset: 1, color: 'rgba(13,14,16,0)' },
          ],
        },
      }),
      txtLayer('lb-meta-l', 'Collection Code', 'CAPSULE 07  //  450GSM FLEECE', 68, 62, 540, 18, '#F5F5F4', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 5,
      }),
      txtLayer('lb-meta-r', 'Season Code', 'AW27 ARCHIVE', 680, 62, 332, 18, '#F5F5F4', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'right',
        letterSpacing: 5,
      }),
      txtLayer('lb-title', 'Editorial Masthead', 'CONCRETE UNIFORM', 64, 108, 952, 88, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        letterSpacing: -3,
      }),
      rectLayer('lb-rule', 'Bottom Rule', 68, 1148, 944, 1.5, '#FFFFFF', { zIndex: 4, opacity: 0.4 }),
      txtLayer(
        'lb-spec',
        'Garment Spec',
        'GARMENT-DYED HEAVY COTTON  •  DROPS FRIDAY 12PM',
        68,
        1180,
        640,
        20,
        '#E7E5E4',
        {
          zIndex: 5,
          fontFamily: 'Inter',
          fontWeight: '600',
          letterSpacing: 2.5,
        }
      ),
      rectLayer('lb-cta-bg', 'Drop CTA', 748, 1170, 264, 58, '#FFFFFF', { zIndex: 5, cornerRadius: 2 }),
      txtLayer('lb-cta-txt', 'Drop Label', 'EARLY ACCESS', 748, 1188, 264, 19, '#0D0E10', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 17. Kinetic Athletic Performance Campaign (4:5 Portrait)
  {
    id: 'mp-athletic-performance-campaign',
    name: 'Velocity Zero — Athletic Campaign Poster (4:5)',
    category: 'Social',
    description: 'High-contrast rim-lit track sprinter campaign poster with bold volt-and-chalk athletic typography.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#08090B', [
      imgLayer('at-bg', 'Sprinter Campaign Plate', '/images/tpl_fitness_athlete.webp', 0, 0, 1080, 1350, {
        zIndex: 1,
      }),
      rectLayer('at-top-scrim', 'Top Shadow Scrim', 0, 0, 1080, 390, '#08090B', {
        zIndex: 2,
        opacity: 0.72,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#08090B' },
            { offset: 1, color: 'rgba(8,9,11,0)' },
          ],
        },
      }),
      txtLayer('at-kicker', 'Campaign Tag', 'PERFORMANCE LAB  •  CARBON SERIES', 72, 68, 936, 20, '#D9F99D', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '800',
        letterSpacing: 6,
      }),
      txtLayer('at-h1', 'Campaign Headline', 'OUTRUN\nYESTERDAY.', 68, 114, 944, 104, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        lineHeight: 0.94,
        letterSpacing: -4,
      }),
      rectLayer('at-bot-rule', 'Bottom Track Rule', 72, 1152, 936, 2, '#D9F99D', { zIndex: 4, opacity: 0.75 }),
      txtLayer(
        'at-sub',
        'Product Callout',
        'ULTRA-LIGHT COMPRESSION  •  ENGINEERED FOR SPEED',
        72,
        1184,
        650,
        21,
        '#E5E7EB',
        {
          zIndex: 5,
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 2,
        }
      ),
      rectLayer('at-cta-bg', 'Shop CTA', 756, 1176, 252, 58, '#D9F99D', { zIndex: 5, cornerRadius: 4 }),
      txtLayer('at-cta-txt', 'Shop Copy', 'SHOP GEAR', 756, 1193, 252, 20, '#08090B', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 18. Executive Tech & Design Summit Flyer (4:5 Portrait)
  {
    id: 'mp-executive-tech-summit',
    name: 'Global Builders Summit — Conference Flyer (4:5)',
    category: 'Business',
    description:
      'Architectural dark-bronze conference stage with warm vertical light ribs and clean executive typography.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#0C0B0A', [
      imgLayer('ex-bg', 'Architectural Summit Stage Plate', '/images/tpl_executive_summit.webp', 0, 0, 1080, 1350, {
        zIndex: 1,
      }),
      rectLayer('ex-left-scrim', 'Left Scrim', 0, 0, 760, 1350, '#0C0B0A', {
        zIndex: 2,
        opacity: 0.56,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 90,
          stops: [
            { offset: 0, color: '#0C0B0A' },
            { offset: 1, color: 'rgba(12,11,10,0)' },
          ],
        },
      }),
      txtLayer('ex-kicker', 'Summit Eyebrow', 'ANNUAL FOUNDERS & DESIGN SUMMIT', 76, 86, 720, 19, '#E5C185', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 5,
      }),
      txtLayer('ex-title', 'Summit Name', 'FUTURE\nSYSTEMS\n2027', 72, 140, 720, 114, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        lineHeight: 0.94,
        letterSpacing: -4,
      }),
      rectLayer('ex-rule', 'Bronze Rule', 76, 514, 140, 4, '#E5C185', { zIndex: 5 }),
      txtLayer(
        'ex-desc',
        'Summit Description',
        'Two days of live keynotes, AI product architecture sessions, and executive roundtables.',
        76,
        552,
        580,
        28,
        '#D6D3D1',
        {
          zIndex: 5,
          fontFamily: 'Inter',
          fontWeight: '400',
          lineHeight: 1.45,
        }
      ),
      txtLayer('ex-date', 'Date & City', 'OCT 14–15, 2027  •  LONDON & LAGOS', 76, 1126, 620, 22, '#E5C185', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 3,
      }),
      rectLayer('ex-cta', 'Register CTA', 76, 1186, 320, 66, '#E5C185', { zIndex: 5, cornerRadius: 6 }),
      txtLayer('ex-cta-txt', 'Register Copy', 'REQUEST INVITE', 76, 1207, 320, 20, '#0C0B0A', {
        zIndex: 6,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },

  // 19. Lagos Midnight — Afrobeats / Alt-R&B Album Cover (1:1 Square)
  {
    id: 'mp-lagos-midnight-album',
    name: 'Lagos After Rain — Music Album Cover (1:1)',
    category: 'Club & Nightlife',
    description:
      '35mm Kodak Cinestill twilight street photography cover art with clean editorial album title typography.',
    size: SQ,
    state: singleArtboardState(SQ, '#080B14', [
      imgLayer('mu-bg', 'Lagos Rain Cinema Plate', '/images/tpl_music_album_cover.webp', 0, 0, 1080, 1080, {
        zIndex: 1,
      }),
      rectLayer('mu-top-scrim', 'Upper Sky Scrim', 0, 0, 1080, 270, '#080B14', {
        zIndex: 2,
        opacity: 0.72,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 180,
          stops: [
            { offset: 0, color: '#080B14' },
            { offset: 1, color: 'rgba(8,11,20,0)' },
          ],
        },
      }),
      rectLayer('mu-bot-scrim', 'Lower Street Scrim', 0, 840, 1080, 240, '#080B14', {
        zIndex: 2,
        opacity: 0.8,
        gradient: {
          enabled: true,
          type: 'linear',
          angle: 0,
          stops: [
            { offset: 0, color: '#080B14' },
            { offset: 1, color: 'rgba(8,11,20,0)' },
          ],
        },
      }),
      txtLayer('mu-artist', 'Artist Name', 'KOLA ADE  •  NEW SINGLE', 72, 48, 936, 20, '#FCA5A5', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 8,
      }),
      txtLayer('mu-title', 'Album Title', 'MIDNIGHT RAIN', 64, 88, 952, 86, '#FFFFFF', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 6,
      }),
      txtLayer('mu-credit-l', 'Label Credit', 'OUT NOW ON ALL PLATFORMS', 72, 976, 480, 18, '#E2E8F0', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 4,
      }),
      txtLayer('mu-credit-r', 'Catalog Number', 'SIDE A  //  03:42', 660, 976, 348, 18, '#93C5FD', {
        zIndex: 5,
        fontFamily: 'Inter',
        fontWeight: '700',
        textAlign: 'right',
        letterSpacing: 4,
      }),
    ]),
  },

  // 20. Personal Brand & Creative Director Portfolio Card (4:5 Portrait)
  {
    id: 'mp-personal-brand-portfolio',
    name: 'Creative Director — Personal Brand Card (4:5)',
    category: 'Personal',
    description:
      'Minimalist gallery-framed personal brand introduction & speaking bio card built on crisp Japandi interior photography.',
    size: PORTRAIT,
    state: singleArtboardState(PORTRAIT, '#F6F3EE', [
      imgLayer('pb-photo', 'Architectural Backdrop Plate', '/styles/japandi.jpg', 76, 370, 928, 620, {
        zIndex: 2,
        cornerRadius: 12,
      }),
      rectLayer('pb-rule-top', 'Top Hairline', 76, 72, 928, 1.5, '#1C1917', { zIndex: 2, opacity: 0.25 }),
      txtLayer(
        'pb-kicker',
        'Role Eyebrow',
        'CREATIVE DIRECTOR  •  PRODUCT & BRAND SYSTEMS',
        76,
        98,
        928,
        18,
        '#78716C',
        {
          zIndex: 3,
          fontFamily: 'Inter',
          fontWeight: '700',
          letterSpacing: 5,
        }
      ),
      txtLayer('pb-name', 'Name Headline', 'Tomiwa Adeyemi', 76, 146, 928, 86, '#1C1917', {
        zIndex: 4,
        fontFamily: 'Playfair Display',
        fontWeight: '700',
      }),
      txtLayer(
        'pb-bio',
        'Short Bio',
        'Helping ambitious founders turn complex products into unmistakable visual identities.',
        76,
        266,
        880,
        26,
        '#44403C',
        {
          zIndex: 4,
          fontFamily: 'Inter',
          fontWeight: '400',
          lineHeight: 1.4,
        }
      ),
      rectLayer('pb-rule-bot', 'Bottom Hairline', 76, 1044, 928, 1.5, '#1C1917', { zIndex: 2, opacity: 0.22 }),
      txtLayer('pb-avail', 'Availability', 'BOOKING Q2 2027 ADVISORY & KEYNOTES', 76, 1078, 600, 19, '#57534E', {
        zIndex: 4,
        fontFamily: 'Inter',
        fontWeight: '700',
        letterSpacing: 3,
      }),
      txtLayer('pb-handle', 'Contact Handle', 'HELLO@TOMIWA.STUDIO  •  LAGOS / LONDON', 76, 1134, 620, 22, '#1C1917', {
        zIndex: 4,
        fontFamily: 'Space Grotesk',
        fontWeight: '700',
        letterSpacing: 1,
      }),
      rectLayer('pb-cta', 'Portfolio Pill', 736, 1110, 268, 62, '#1C1917', { zIndex: 4, cornerRadius: 31 }),
      txtLayer('pb-cta-txt', 'Portfolio Label', 'VIEW PORTFOLIO', 736, 1130, 268, 18, '#FAF8F5', {
        zIndex: 5,
        fontFamily: 'Space Grotesk',
        fontWeight: '800',
        textAlign: 'center',
        letterSpacing: 2,
      }),
    ]),
  },
];
