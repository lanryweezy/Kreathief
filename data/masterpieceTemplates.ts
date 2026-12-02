import { CanvasSize } from '../types';
import type { StarterTemplate } from './templates';
import { singleArtboardState, imgLayer, txtLayer, rectLayer, badgeUrl } from './flagshipTemplates';

const SQ: CanvasSize = { width: 1080, height: 1080, name: 'Square (1080x1080)' };
const STORY: CanvasSize = { width: 1080, height: 1920, name: 'Story / Reel (1080x1920)' };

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
      txtLayer('kg-headline', 'Main Offer', 'UP TO 45% OFF', 64, 130, 780, 108, '#FFFFFF', {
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
        260,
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
      txtLayer('oud-title', 'Fragrance Title', 'ROYAL OUD', 72, 118, 936, 104, '#FAF6EE', {
        zIndex: 5,
        fontFamily: 'Playfair Display',
        fontWeight: '700',
        textAlign: 'center',
        letterSpacing: 6,
      }),
      txtLayer('oud-sub', 'Concentration', 'EXTRAIT DE PARFUM  •  100ML', 72, 244, 936, 20, '#C4B59B', {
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
];
