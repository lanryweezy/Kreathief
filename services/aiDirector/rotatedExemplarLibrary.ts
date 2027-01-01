/**
 * Rotated Designer-Approved Blueprint Exemplar Library (Variety Change #2).
 *
 * Replaces the single static cream (#F4EFE6) + Cormorant Garamond + "Lagos"
 * few-shot anchor with 10 structurally distinct, multi-domain JSON blueprint
 * examples tagged by industry, mood, palette polarity, typography, and layout
 * mechanic. For every brief, retrieves 2 maximally diverse examples so models
 * learn structural craft without copying one recurring template.
 */

import approvedExemplarsData from '../../config/approvedExemplars.json';

export type PalettePolarity = 'light' | 'dark' | 'saturated';

export type LayoutFamily = 'giant-type' | 'full-bleed-photo' | 'collage' | 'framed' | 'poster-grid';

export type TypeVoice = 'painted-sign' | 'high-serif' | 'heavy-condensed' | 'geometric-sans' | 'editorial-italic';

export type ImageTreatment =
  | 'photo-inside-letters'
  | 'edge-spilling-cutout'
  | 'macro-fabric-bleed'
  | 'warm-quiet-documentary'
  | 'hand-painted-collage'
  | 'framed-arch-plate'
  | 'studio-product-float'
  | 'split-architectural';

export type DesignDensity = 'sparse' | 'balanced' | 'rich';

export type ExemplarLicenseStatus = 'owner-approved' | 'synthetic-reference';

export type LayoutMechanic =
  | 'centered-monumental'
  | 'diagonal-price-burst'
  | 'oversized-kpi-grid'
  | 'edge-cropped-brutalist'
  | 'botanical-crest-symmetry'
  | 'type-behind-subject'
  | 'asymmetric-atelier-column'
  | 'bento-telemetry-cards'
  | 'circular-portrait-editorial'
  | 'architectural-split-60-40';

export interface RotatedBlueprintExemplar {
  id: string;
  title: string;
  industries: string[];
  moods: string[];
  palettePolarity: PalettePolarity;
  paletteHex: [string, string, string];
  displayFont: string;
  bodyFont: string;
  layoutMechanic: LayoutMechanic;
  compactBlueprintJson: string;
  whyItWorks?: string;
  layoutFamily?: LayoutFamily;
  typeVoice?: TypeVoice;
  imageTreatment?: ImageTreatment;
  density?: DesignDensity;
  licenseStatus?: ExemplarLicenseStatus;
  sourceCredit?: string;
}

export interface ApprovedExemplarInput {
  id: string;
  category: 'church' | 'food' | 'fashion' | 'events' | 'business';
  title: string;
  whyItWorks: string;
  layoutFamily: LayoutFamily;
  typeVoice: TypeVoice;
  imageTreatment: ImageTreatment;
  density: DesignDensity;
  palettePolarity: PalettePolarity;
  paletteHex: [string, string, string];
  displayFont: string;
  bodyFont: string;
  layoutMechanic?: LayoutMechanic;
  moods?: string[];
  industries?: string[];
  sourceCredit?: string;
  compactBlueprintJson?: string;
}

export const ROTATED_BLUEPRINT_EXEMPLARS: readonly RotatedBlueprintExemplar[] = [
  {
    id: 'church_cathedral_light',
    title: 'Midnight Cathedral Worship Encounter',
    industries: ['church', 'gospel', 'worship', 'ministry', 'faith', 'revival', 'conference'],
    moods: ['reverent', 'radiant', 'ceremonial', 'uplifting', 'night'],
    palettePolarity: 'dark',
    paletteHex: ['#0D1224', '#F8F5EE', '#E5B54A'],
    displayFont: 'Cinzel',
    bodyFont: 'Plus Jakarta Sans',
    layoutMechanic: 'centered-monumental',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Centered golden architectural arch framing choir silhouette',
        readingOrder: '1. Monumental serif title -> 2. Date/venue strip -> 3. Ministering line',
        negativeSpaceRatio: '36%',
        layoutRationale: 'Symmetrical cathedral axis with deep midnight navy and warm gold',
      },
      canvas: { width: 1080, height: 1080, background: '#0D1224' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Midnight Nave',
          zIndex: 1,
          properties: { fill: '#0D1224', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'arch_1',
          type: 'shape',
          role: 'vector-accent',
          name: 'Gold Arch Frame',
          zIndex: 2,
          properties: { fill: '#17203D', stroke: '#E5B54A', strokeWidth: 2, x: 140, y: 84, width: 800, height: 912 },
        },
        {
          id: 'eyebrow_1',
          type: 'text',
          role: 'typography',
          name: 'Encounter Tag',
          zIndex: 8,
          properties: {
            text: 'ANNUAL WORSHIP ENCOUNTER',
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 18,
            fontWeight: '700',
            align: 'center',
            color: '#E5B54A',
            letterSpacing: 4,
            lineHeight: 1.2,
            x: 160,
            y: 140,
            width: 760,
            height: 30,
          },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Event Title',
          zIndex: 8,
          properties: {
            text: 'NIGHT OF\nGLORY',
            fontFamily: 'Cinzel',
            fontSize: 112,
            fontWeight: '700',
            align: 'center',
            color: '#F8F5EE',
            letterSpacing: 2,
            lineHeight: 0.96,
            x: 120,
            y: 210,
            width: 840,
            height: 240,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Choir Light Rays',
          zIndex: 5,
          properties: {
            prompt:
              'Warm golden sunbeams through stained glass cathedral arches, atmospheric haze, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 260,
            y: 450,
            width: 560,
            height: 340,
          },
        },
        {
          id: 'details_1',
          type: 'text',
          role: 'typography',
          name: 'Schedule & Venue',
          zIndex: 9,
          properties: {
            text: 'SUNDAY OCT 19 · 5:00 PM | COVENANT HALL, ABUJA',
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 22,
            fontWeight: '600',
            align: 'center',
            color: '#F8F5EE',
            letterSpacing: 1,
            lineHeight: 1.4,
            x: 120,
            y: 840,
            width: 840,
            height: 42,
          },
        },
        {
          id: 'cta_1',
          type: 'text',
          role: 'typography',
          name: 'Admission Note',
          zIndex: 9,
          properties: {
            text: 'FREE ADMISSION · LIVE CHOIR & WORD',
            fontFamily: 'JetBrains Mono',
            fontSize: 15,
            fontWeight: '600',
            align: 'center',
            color: '#E5B54A',
            letterSpacing: 2.5,
            lineHeight: 1.2,
            x: 180,
            y: 906,
            width: 720,
            height: 28,
          },
        },
      ],
      metadata: {
        title: 'Night of Glory',
        description: 'Centered cathedral poster',
        archetype: 'event',
        colorPalette: ['#0D1224', '#F8F5EE', '#E5B54A'],
      },
    }),
  },
  {
    id: 'food_fiery_qsr',
    title: 'Saturated Vermilion Street Grill Promo',
    industries: ['food', 'restaurant', 'qsr', 'grill', 'suya', 'burger', 'cafe', 'delivery'],
    moods: ['appetite', 'energetic', 'bold', 'warm', 'spicy'],
    palettePolarity: 'saturated',
    paletteHex: ['#C82616', '#FFF7E8', '#FFC83D'],
    displayFont: 'Bebas Neue',
    bodyFont: 'DM Sans',
    layoutMechanic: 'diagonal-price-burst',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Overhead charred platter hero with bold yellow price badge',
        readingOrder: '1. Oversized stacked grill headline -> 2. Platter visual -> 3. Price badge & order URL',
        negativeSpaceRatio: '30%',
        layoutRationale: 'High-appetite vermilion ground with crisp butter typography and warm gold price anchor',
      },
      canvas: { width: 1080, height: 1080, background: '#C82616' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Chili Ground',
          zIndex: 1,
          properties: { fill: '#C82616', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Hero Offer',
          zIndex: 4,
          properties: {
            text: 'SMOKED\nCHARCOAL\nFEAST',
            fontFamily: 'Bebas Neue',
            fontSize: 148,
            fontWeight: '800',
            align: 'left',
            color: '#FFF7E8',
            letterSpacing: 1,
            lineHeight: 0.86,
            x: 68,
            y: 74,
            width: 560,
            height: 390,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Sizzling Platter',
          zIndex: 6,
          properties: {
            prompt:
              'Studio top-down macro photograph of spiced grilled beef skewers with golden crispy yam fries on slate board, crisp side light, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 420,
            y: 240,
            width: 610,
            height: 610,
          },
        },
        {
          id: 'price_bg',
          type: 'shape',
          role: 'vector-accent',
          name: 'Price Seal',
          zIndex: 8,
          properties: { fill: '#FFC83D', x: 68, y: 520, width: 280, height: 112 },
        },
        {
          id: 'price_txt',
          type: 'text',
          role: 'typography',
          name: 'Price Value',
          zIndex: 9,
          properties: {
            text: '₦8,500',
            fontFamily: 'Bebas Neue',
            fontSize: 72,
            fontWeight: '800',
            align: 'center',
            color: '#1F0C08',
            letterSpacing: 1,
            lineHeight: 1.0,
            x: 68,
            y: 538,
            width: 280,
            height: 80,
          },
        },
        {
          id: 'sub_1',
          type: 'text',
          role: 'typography',
          name: 'Combo Copy',
          zIndex: 9,
          properties: {
            text: 'Flame-grilled beef platter + crispy fries + chilled zobo.',
            fontFamily: 'DM Sans',
            fontSize: 24,
            fontWeight: '500',
            align: 'left',
            color: '#FFF7E8',
            letterSpacing: 0,
            lineHeight: 1.35,
            x: 68,
            y: 680,
            width: 390,
            height: 96,
          },
        },
        {
          id: 'cta_bg',
          type: 'shape',
          role: 'cta',
          name: 'Order CTA',
          zIndex: 10,
          properties: { fill: '#1F0C08', x: 68, y: 890, width: 320, height: 68 },
        },
        {
          id: 'cta_txt',
          type: 'text',
          role: 'cta',
          name: 'Order CTA Text',
          zIndex: 11,
          properties: {
            text: 'ORDER IN 20 MINS',
            fontFamily: 'DM Sans',
            fontSize: 18,
            fontWeight: '700',
            align: 'center',
            color: '#FFC83D',
            letterSpacing: 2,
            lineHeight: 1.2,
            x: 68,
            y: 912,
            width: 320,
            height: 28,
          },
        },
      ],
      metadata: {
        title: 'Smoked Charcoal Feast',
        description: 'High-appetite saturated food poster',
        archetype: 'food',
        colorPalette: ['#C82616', '#FFF7E8', '#FFC83D'],
      },
    }),
  },
  {
    id: 'fintech_cobalt_grid',
    title: 'Architectural Ice & Cobalt Giant Numeral Fintech',
    industries: ['fintech', 'banking', 'payments', 'finance', 'crypto', 'remittance', 'card'],
    moods: ['trustworthy', 'crisp', 'modern', 'precision', 'clean'],
    palettePolarity: 'light',
    paletteHex: ['#EEF3F9', '#0B1A33', '#1D5BFF'],
    displayFont: 'Space Grotesk',
    bodyFont: 'Inter',
    layoutMechanic: 'oversized-kpi-grid',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Giant "0% FX" typographic anchor paired with floating matte card render',
        readingOrder: '1. Giant KPI numeral -> 2. Concise value headline -> 3. Card render -> 4. Trust proof + CTA',
        negativeSpaceRatio: '40%',
        layoutRationale: 'High-trust architectural ice ground with decisive cobalt accent and quantitative proof',
      },
      canvas: { width: 1080, height: 1080, background: '#EEF3F9' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Ice Grid Ground',
          zIndex: 1,
          properties: { fill: '#EEF3F9', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'kpi_1',
          type: 'text',
          role: 'typography',
          name: 'Giant Metric',
          zIndex: 4,
          properties: {
            text: '0% FX',
            fontFamily: 'Space Grotesk',
            fontSize: 192,
            fontWeight: '800',
            align: 'left',
            color: '#1D5BFF',
            letterSpacing: -8,
            lineHeight: 0.9,
            x: 68,
            y: 84,
            width: 640,
            height: 190,
          },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Headline',
          zIndex: 8,
          properties: {
            text: 'Global transfers.\nZero hidden fees.',
            fontFamily: 'Space Grotesk',
            fontSize: 64,
            fontWeight: '700',
            align: 'left',
            color: '#0B1A33',
            letterSpacing: -2,
            lineHeight: 1.05,
            x: 72,
            y: 300,
            width: 540,
            height: 160,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Metal Card Hero',
          zIndex: 6,
          properties: {
            prompt:
              'Minimalist matte midnight blue metallic debit card angled in soft studio rim lighting, clean geometric bevel, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 540,
            y: 360,
            width: 480,
            height: 420,
          },
        },
        {
          id: 'sub_1',
          type: 'text',
          role: 'typography',
          name: 'Proof Stat',
          zIndex: 9,
          properties: {
            text: 'Instant USD, GBP & EUR virtual cards trusted by 180,000+ remote professionals.',
            fontFamily: 'Inter',
            fontSize: 22,
            fontWeight: '400',
            align: 'left',
            color: '#334155',
            letterSpacing: 0,
            lineHeight: 1.45,
            x: 72,
            y: 500,
            width: 430,
            height: 120,
          },
        },
        {
          id: 'cta_bg',
          type: 'shape',
          role: 'cta',
          name: 'Primary CTA',
          zIndex: 10,
          properties: { fill: '#0B1A33', x: 72, y: 860, width: 300, height: 66 },
        },
        {
          id: 'cta_txt',
          type: 'text',
          role: 'cta',
          name: 'CTA Label',
          zIndex: 11,
          properties: {
            text: 'GET VIRTUAL CARD',
            fontFamily: 'Space Grotesk',
            fontSize: 16,
            fontWeight: '700',
            align: 'center',
            color: '#FFFFFF',
            letterSpacing: 1.5,
            lineHeight: 1.2,
            x: 72,
            y: 882,
            width: 300,
            height: 24,
          },
        },
      ],
      metadata: {
        title: 'Zero FX Global Card',
        description: 'Giant-numeral fintech campaign',
        archetype: 'saas',
        colorPalette: ['#EEF3F9', '#0B1A33', '#1D5BFF'],
      },
    }),
  },
  {
    id: 'streetwear_brutalist_drop',
    title: 'Acid Concrete & Caution Lime Brutalist Drop',
    industries: ['streetwear', 'fashion', 'apparel', 'hoodie', 'sneakers', 'drop', 'merch'],
    moods: ['brutalist', 'raw', 'kinetic', 'underground', 'bold'],
    palettePolarity: 'dark',
    paletteHex: ['#111214', '#F4F4F5', '#D6FF3E'],
    displayFont: 'Syne',
    bodyFont: 'JetBrains Mono',
    layoutMechanic: 'edge-cropped-brutalist',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Full-width cropped brutalist display headline over heavyweight garment silhouette',
        readingOrder: '1. Cropped display headline -> 2. Garment cutout -> 3. Spec rail & release timestamp',
        negativeSpaceRatio: '32%',
        layoutRationale: 'Industrial obsidian concrete with high-vis acid lime telemetry tags',
      },
      canvas: { width: 1080, height: 1080, background: '#111214' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Concrete Ground',
          zIndex: 1,
          properties: { fill: '#111214', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'spec_1',
          type: 'text',
          role: 'typography',
          name: 'Spec Strip',
          zIndex: 8,
          properties: {
            text: '450GSM FRENCH TERRY // LIMITED 200 UNITS',
            fontFamily: 'JetBrains Mono',
            fontSize: 16,
            fontWeight: '700',
            align: 'left',
            color: '#D6FF3E',
            letterSpacing: 2,
            lineHeight: 1.2,
            x: 64,
            y: 68,
            width: 640,
            height: 26,
          },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Cropped Masthead',
          zIndex: 4,
          properties: {
            text: 'DROP 05\nHEAVY',
            fontFamily: 'Syne',
            fontSize: 156,
            fontWeight: '800',
            align: 'left',
            color: '#F4F4F5',
            letterSpacing: -6,
            lineHeight: 0.85,
            x: 60,
            y: 120,
            width: 960,
            height: 290,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Boxy Hoodie Cutout',
          zIndex: 6,
          properties: {
            prompt:
              'Studio flat-lay photograph of heavyweight acid-washed charcoal boxy pullover hoodie, crisp fabric folds, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 430,
            y: 290,
            width: 580,
            height: 640,
          },
        },
        {
          id: 'rule_1',
          type: 'shape',
          role: 'vector-accent',
          name: 'Lime Accent Bar',
          zIndex: 8,
          properties: { fill: '#D6FF3E', x: 64, y: 770, width: 220, height: 6 },
        },
        {
          id: 'foot_1',
          type: 'text',
          role: 'typography',
          name: 'Drop Time',
          zIndex: 9,
          properties: {
            text: 'RELEASES FRIDAY 8PM WAT\nBONE & OBSIDIAN',
            fontFamily: 'JetBrains Mono',
            fontSize: 20,
            fontWeight: '600',
            align: 'left',
            color: '#F4F4F5',
            letterSpacing: 1,
            lineHeight: 1.45,
            x: 64,
            y: 804,
            width: 380,
            height: 74,
          },
        },
      ],
      metadata: {
        title: 'Drop 05 Heavy',
        description: 'Brutalist streetwear release poster',
        archetype: 'fashion',
        colorPalette: ['#111214', '#F4F4F5', '#D6FF3E'],
      },
    }),
  },
  {
    id: 'wedding_botanical_vellum',
    title: 'Sage Botanical & Champagne Celebration Suite',
    industries: ['wedding', 'invitation', 'celebration', 'bridal', 'gala', 'anniversary'],
    moods: ['romantic', 'botanical', 'serene', 'intimate', 'refined'],
    palettePolarity: 'light',
    paletteHex: ['#E9EFEA', '#1D2E25', '#C98A7E'],
    displayFont: 'Fraunces',
    bodyFont: 'DM Sans',
    layoutMechanic: 'botanical-crest-symmetry',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Centered botanical monogram crest above romantic Fraunces display names',
        readingOrder: '1. Invitation prelude -> 2. Couple display names -> 3. Date, garden venue & dress code',
        negativeSpaceRatio: '44%',
        layoutRationale: 'Soft sage vellum ground with forest green ink and warm rose-champagne rules',
      },
      canvas: { width: 1080, height: 1080, background: '#E9EFEA' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Sage Vellum',
          zIndex: 1,
          properties: { fill: '#E9EFEA', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'frame_1',
          type: 'shape',
          role: 'vector-accent',
          name: 'Inner Hairline Border',
          zIndex: 2,
          properties: { fill: 'transparent', stroke: '#C98A7E', strokeWidth: 2, x: 72, y: 72, width: 936, height: 936 },
        },
        {
          id: 'pre_1',
          type: 'text',
          role: 'typography',
          name: 'Prelude',
          zIndex: 8,
          properties: {
            text: 'TOGETHER WITH THEIR FAMILIES',
            fontFamily: 'DM Sans',
            fontSize: 16,
            fontWeight: '600',
            align: 'center',
            color: '#4B6356',
            letterSpacing: 4,
            lineHeight: 1.2,
            x: 160,
            y: 150,
            width: 760,
            height: 28,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Botanical Sprig',
          zIndex: 5,
          properties: {
            prompt:
              'Delicate watercolor illustration of olive and eucalyptus botanical branches in sage and champagne gold, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 370,
            y: 200,
            width: 340,
            height: 210,
          },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Couple Names',
          zIndex: 8,
          properties: {
            text: 'Amara &\nChinedu',
            fontFamily: 'Fraunces',
            fontSize: 118,
            fontWeight: '600',
            align: 'center',
            color: '#1D2E25',
            letterSpacing: -2,
            lineHeight: 0.98,
            x: 140,
            y: 420,
            width: 800,
            height: 260,
          },
        },
        {
          id: 'date_1',
          type: 'text',
          role: 'typography',
          name: 'Wedding Date & Venue',
          zIndex: 9,
          properties: {
            text: 'SATURDAY, NOVEMBER 21, 2027\nENUGU BOTANICAL GARDENS',
            fontFamily: 'DM Sans',
            fontSize: 22,
            fontWeight: '500',
            align: 'center',
            color: '#1D2E25',
            letterSpacing: 2,
            lineHeight: 1.5,
            x: 160,
            y: 740,
            width: 760,
            height: 80,
          },
        },
        {
          id: 'rsvp_1',
          type: 'text',
          role: 'typography',
          name: 'Dress Code & RSVP',
          zIndex: 9,
          properties: {
            text: 'DRESS CODE: SAGE & CHAMPAGNE  ·  RSVP BY OCT 15',
            fontFamily: 'DM Sans',
            fontSize: 15,
            fontWeight: '600',
            align: 'center',
            color: '#A16256',
            letterSpacing: 2.5,
            lineHeight: 1.2,
            x: 140,
            y: 880,
            width: 800,
            height: 28,
          },
        },
      ],
      metadata: {
        title: 'Amara & Chinedu Wedding',
        description: 'Botanical vellum wedding invitation',
        archetype: 'editorial',
        colorPalette: ['#E9EFEA', '#1D2E25', '#C98A7E'],
      },
    }),
  },
  {
    id: 'music_type_behind_subject',
    title: 'Type-Behind-Subject Neon Coral Festival Poster',
    industries: ['music', 'festival', 'concert', 'nightlife', 'club', 'dj', 'afrobeats'],
    moods: ['electric', 'kinetic', 'loud', 'vibrant', 'editorial'],
    palettePolarity: 'dark',
    paletteHex: ['#140B1F', '#FFFFFF', '#FF5A36'],
    displayFont: 'Bebas Neue',
    bodyFont: 'Space Grotesk',
    layoutMechanic: 'type-behind-subject',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Giant display lettering sitting behind a centered performer/headphone cutout',
        readingOrder: '1. Monumental behind-subject masthead -> 2. Cutout focal -> 3. Lineup & date footer',
        negativeSpaceRatio: '28%',
        layoutRationale: '4-plane depth sandwich putting oversized coral display type behind foreground subject',
      },
      canvas: { width: 1080, height: 1080, background: '#140B1F' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Deep Plum Stage',
          zIndex: 1,
          properties: { fill: '#140B1F', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Type Behind Subject',
          zIndex: 4,
          properties: {
            text: 'SOUND\nWAVE 27',
            fontFamily: 'Bebas Neue',
            fontSize: 220,
            fontWeight: '800',
            align: 'center',
            color: '#FF5A36',
            letterSpacing: 2,
            lineHeight: 0.85,
            x: 64,
            y: 120,
            width: 952,
            height: 420,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Chrome Headphones Hero',
          zIndex: 6,
          properties: {
            prompt:
              'Studio photography of sculptural liquid chrome DJ headphones with subtle warm rim light, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 240,
            y: 240,
            width: 600,
            height: 600,
          },
        },
        {
          id: 'foot_1',
          type: 'text',
          role: 'typography',
          name: 'Lineup Details',
          zIndex: 9,
          properties: {
            text: 'DEC 19 · HARBOUR ARENA · LIVE SETS FROM 9PM',
            fontFamily: 'Space Grotesk',
            fontSize: 20,
            fontWeight: '700',
            align: 'center',
            color: '#FFFFFF',
            letterSpacing: 2,
            lineHeight: 1.3,
            x: 80,
            y: 920,
            width: 920,
            height: 36,
          },
        },
      ],
      metadata: {
        title: 'Sound Wave 27',
        description: 'Type-behind-subject festival poster',
        archetype: 'event',
        colorPalette: ['#140B1F', '#FFFFFF', '#FF5A36'],
      },
    }),
  },
  {
    id: 'luxury_obsidian_atelier',
    title: 'Smoked Charcoal & Travertine Luxury Atelier',
    industries: ['luxury', 'fragrance', 'jewelry', 'watch', 'beauty', 'cosmetics', 'perfume'],
    moods: ['sculptural', 'quiet', 'architectural', 'prestigious', 'dark'],
    palettePolarity: 'dark',
    paletteHex: ['#161412', '#E6DDD0', '#B07D4F'],
    displayFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    layoutMechanic: 'asymmetric-atelier-column',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Right-aligned sculptural bottle with disciplined left serif column',
        readingOrder: '1. Brand wordmark -> 2. Sculptural product -> 3. Olfactory notes',
        negativeSpaceRatio: '42%',
        layoutRationale: 'Quiet dark obsidian gallery ground with travertine typography and warm bronze hairline',
      },
      canvas: { width: 1080, height: 1080, background: '#161412' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Charcoal Atelier',
          zIndex: 1,
          properties: { fill: '#161412', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Brand Wordmark',
          zIndex: 8,
          properties: {
            text: 'ATELIER\nNO. 09',
            fontFamily: 'Playfair Display',
            fontSize: 104,
            fontWeight: '600',
            align: 'left',
            color: '#E6DDD0',
            letterSpacing: -1,
            lineHeight: 0.96,
            x: 76,
            y: 160,
            width: 460,
            height: 220,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Sculptural Flacon',
          zIndex: 6,
          properties: {
            prompt:
              'Architectural frosted smoked-glass perfume bottle with brushed travertine stone cap, dramatic raking studio light, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 520,
            y: 170,
            width: 480,
            height: 740,
          },
        },
        {
          id: 'rule_1',
          type: 'shape',
          role: 'vector-accent',
          name: 'Bronze Rule',
          zIndex: 8,
          properties: { fill: '#B07D4F', x: 76, y: 740, width: 240, height: 2 },
        },
        {
          id: 'notes_1',
          type: 'text',
          role: 'typography',
          name: 'Notes',
          zIndex: 9,
          properties: {
            text: 'Smoked oud, dry vetiver, crushed black fig.',
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 22,
            fontWeight: '400',
            align: 'left',
            color: '#C7BDB0',
            letterSpacing: 0,
            lineHeight: 1.45,
            x: 76,
            y: 774,
            width: 380,
            height: 76,
          },
        },
      ],
      metadata: {
        title: 'Atelier No 09',
        description: 'Dark architectural luxury board',
        archetype: 'luxury',
        colorPalette: ['#161412', '#E6DDD0', '#B07D4F'],
      },
    }),
  },
  {
    id: 'saas_telemetry_dark',
    title: 'Graphite & Emerald Bento Enterprise AI',
    industries: ['saas', 'ai', 'tech', 'software', 'cloud', 'infrastructure', 'developer'],
    moods: ['technical', 'engineered', 'minimal', 'dark', 'crisp'],
    palettePolarity: 'dark',
    paletteHex: ['#0B0F17', '#F8FAFC', '#10B981'],
    displayFont: 'Sora',
    bodyFont: 'Inter',
    layoutMechanic: 'bento-telemetry-cards',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Clean top display thesis anchored over a 2-column telemetry metric bento',
        readingOrder: '1. Product thesis -> 2. Quantitative metric tiles -> 3. Action button',
        negativeSpaceRatio: '36%',
        layoutRationale: 'Precision dark slate engineering interface with emerald live-status accents',
      },
      canvas: { width: 1080, height: 1080, background: '#0B0F17' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Graphite Surface',
          zIndex: 1,
          properties: { fill: '#0B0F17', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Thesis Headline',
          zIndex: 8,
          properties: {
            text: 'Deploy inference\nin 14 milliseconds.',
            fontFamily: 'Sora',
            fontSize: 78,
            fontWeight: '700',
            align: 'left',
            color: '#F8FAFC',
            letterSpacing: -2.5,
            lineHeight: 1.06,
            x: 76,
            y: 120,
            width: 920,
            height: 190,
          },
        },
        {
          id: 'tile_1',
          type: 'shape',
          role: 'vector-accent',
          name: 'Metric Tile A',
          zIndex: 3,
          properties: { fill: '#131A26', stroke: '#233044', strokeWidth: 1, x: 76, y: 400, width: 444, height: 240 },
        },
        {
          id: 'tile_1_txt',
          type: 'text',
          role: 'typography',
          name: 'Uptime Stat',
          zIndex: 8,
          properties: {
            text: '99.98%\nGLOBAL UPTIME',
            fontFamily: 'JetBrains Mono',
            fontSize: 44,
            fontWeight: '700',
            align: 'left',
            color: '#10B981',
            letterSpacing: -1,
            lineHeight: 1.2,
            x: 112,
            y: 454,
            width: 372,
            height: 130,
          },
        },
        {
          id: 'tile_2',
          type: 'shape',
          role: 'vector-accent',
          name: 'Metric Tile B',
          zIndex: 3,
          properties: { fill: '#131A26', stroke: '#233044', strokeWidth: 1, x: 560, y: 400, width: 444, height: 240 },
        },
        {
          id: 'tile_2_txt',
          type: 'text',
          role: 'typography',
          name: 'Throughput Stat',
          zIndex: 8,
          properties: {
            text: '128 NODES\nZERO COLD START',
            fontFamily: 'JetBrains Mono',
            fontSize: 40,
            fontWeight: '700',
            align: 'left',
            color: '#F8FAFC',
            letterSpacing: -1,
            lineHeight: 1.2,
            x: 596,
            y: 454,
            width: 372,
            height: 130,
          },
        },
        {
          id: 'cta_bg',
          type: 'shape',
          role: 'cta',
          name: 'Deploy CTA',
          zIndex: 10,
          properties: { fill: '#10B981', x: 76, y: 860, width: 300, height: 64 },
        },
        {
          id: 'cta_txt',
          type: 'text',
          role: 'cta',
          name: 'Deploy Label',
          zIndex: 11,
          properties: {
            text: 'START FREE CLUSTER',
            fontFamily: 'Sora',
            fontSize: 16,
            fontWeight: '700',
            align: 'center',
            color: '#061510',
            letterSpacing: 1.2,
            lineHeight: 1.2,
            x: 76,
            y: 882,
            width: 300,
            height: 24,
          },
        },
      ],
      metadata: {
        title: 'Inference Infrastructure',
        description: 'Dark engineering bento poster',
        archetype: 'saas',
        colorPalette: ['#0B0F17', '#F8FAFC', '#10B981'],
      },
    }),
  },
  {
    id: 'wellness_terracotta_organic',
    title: 'Warm Clay & Olive Organic Skincare',
    industries: ['wellness', 'skincare', 'organic', 'botanical', 'health', 'spa'],
    moods: ['earthy', 'warm', 'tactile', 'calm', 'natural'],
    palettePolarity: 'saturated',
    paletteHex: ['#EBD8C8', '#261C15', '#4F6346'],
    displayFont: 'Fraunces',
    bodyFont: 'Plus Jakarta Sans',
    layoutMechanic: 'circular-portrait-editorial',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Warm botanical dropper centered above olive emblem band',
        readingOrder: '1. Organic headline -> 2. Product visual -> 3. Ingredient proof',
        negativeSpaceRatio: '38%',
        layoutRationale: 'Sun-baked clay surface paired with deep olive botanical accent',
      },
      canvas: { width: 1080, height: 1080, background: '#EBD8C8' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Clay Surface',
          zIndex: 1,
          properties: { fill: '#EBD8C8', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Headline',
          zIndex: 8,
          properties: {
            text: 'Cold-Pressed\nShea Serum',
            fontFamily: 'Fraunces',
            fontSize: 96,
            fontWeight: '600',
            align: 'center',
            color: '#261C15',
            letterSpacing: -2,
            lineHeight: 0.98,
            x: 100,
            y: 96,
            width: 880,
            height: 210,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Serum Dropper',
          zIndex: 6,
          properties: {
            prompt:
              'Amber glass botanical skincare dropper bottle surrounded by soft warm daylight shadows, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 310,
            y: 310,
            width: 460,
            height: 480,
          },
        },
        {
          id: 'band_1',
          type: 'shape',
          role: 'vector-accent',
          name: 'Olive Footer Band',
          zIndex: 7,
          properties: { fill: '#4F6346', x: 76, y: 870, width: 928, height: 112 },
        },
        {
          id: 'band_txt',
          type: 'text',
          role: 'typography',
          name: 'Ingredient Copy',
          zIndex: 9,
          properties: {
            text: '100% UNREFINED BOTANICALS · DERMATOLOGIST TESTED',
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 18,
            fontWeight: '700',
            align: 'center',
            color: '#F5EFE9',
            letterSpacing: 2.5,
            lineHeight: 1.2,
            x: 100,
            y: 914,
            width: 880,
            height: 28,
          },
        },
      ],
      metadata: {
        title: 'Cold-Pressed Shea Serum',
        description: 'Warm organic skincare poster',
        archetype: 'ecommerce',
        colorPalette: ['#EBD8C8', '#261C15', '#4F6346'],
      },
    }),
  },
  {
    id: 'realestate_architectural_split',
    title: '60/40 Architectural Split Property Showcase',
    industries: ['realestate', 'property', 'architecture', 'interior', 'housing', 'hotel'],
    moods: ['structured', 'prestigious', 'clean', 'architectural', 'light'],
    palettePolarity: 'light',
    paletteHex: ['#F7F8F9', '#1C232B', '#A68446'],
    displayFont: 'Montserrat',
    bodyFont: 'Inter',
    layoutMechanic: 'architectural-split-60-40',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint: 'Right 60% architectural elevation framed cleanly against left 40% crisp white info rail',
        readingOrder: '1. Property name -> 2. Architectural photo -> 3. Bedroom/area specs & inquiry line',
        negativeSpaceRatio: '36%',
        layoutRationale: 'Clean architectural 60/40 split with brass index line and structured specs',
      },
      canvas: { width: 1080, height: 1080, background: '#F7F8F9' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Chalk Ground',
          zIndex: 1,
          properties: { fill: '#F7F8F9', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Villa Facade',
          zIndex: 5,
          properties: {
            prompt:
              'Contemporary minimalist concrete and glass waterfront villa at golden hour, architectural digest style, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 460,
            y: 72,
            width: 548,
            height: 936,
          },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Residence Name',
          zIndex: 8,
          properties: {
            text: 'THE\nCOURTYARD\nRESIDENCES',
            fontFamily: 'Montserrat',
            fontSize: 54,
            fontWeight: '800',
            align: 'left',
            color: '#1C232B',
            letterSpacing: -1,
            lineHeight: 1.05,
            x: 68,
            y: 120,
            width: 360,
            height: 220,
          },
        },
        {
          id: 'rule_1',
          type: 'shape',
          role: 'vector-accent',
          name: 'Brass Rule',
          zIndex: 8,
          properties: { fill: '#A68446', x: 68, y: 380, width: 160, height: 4 },
        },
        {
          id: 'specs_1',
          type: 'text',
          role: 'typography',
          name: 'Property Specs',
          zIndex: 9,
          properties: {
            text: '4 BEDROOMS · 520 SQM\nPRIVATE JETTY & SOLAR ROOF',
            fontFamily: 'Inter',
            fontSize: 18,
            fontWeight: '600',
            align: 'left',
            color: '#334155',
            letterSpacing: 1,
            lineHeight: 1.6,
            x: 68,
            y: 420,
            width: 360,
            height: 90,
          },
        },
        {
          id: 'cta_bg',
          type: 'shape',
          role: 'cta',
          name: 'Viewing CTA',
          zIndex: 10,
          properties: { fill: '#1C232B', x: 68, y: 880, width: 320, height: 64 },
        },
        {
          id: 'cta_txt',
          type: 'text',
          role: 'cta',
          name: 'Viewing Label',
          zIndex: 11,
          properties: {
            text: 'BOOK PRIVATE VIEWING',
            fontFamily: 'Montserrat',
            fontSize: 15,
            fontWeight: '700',
            align: 'center',
            color: '#F7F8F9',
            letterSpacing: 1.8,
            lineHeight: 1.2,
            x: 68,
            y: 902,
            width: 320,
            height: 24,
          },
        },
      ],
      metadata: {
        title: 'The Courtyard Residences',
        description: 'Architectural 60/40 split showcase',
        archetype: 'realEstate',
        colorPalette: ['#F7F8F9', '#1C232B', '#A68446'],
      },
    }),
  },
  {
    id: 'analog_craft_collage_2027',
    title: '2027 Handmade Analog Polaroid & Masking Tape Drop',
    industries: ['analog', 'craft', 'dtc', 'fashion', 'coffee', 'skincare', 'lifestyle', 'editorial', 'lookbook'],
    moods: ['tactile', 'handmade', 'warm', 'authentic', 'anti-slop', 'human'],
    palettePolarity: 'light',
    paletteHex: ['#EFE7D8', '#171513', '#B91C1C'],
    displayFont: 'Playfair Display',
    bodyFont: 'IBM Plex Mono',
    layoutMechanic: 'asymmetric-atelier-column',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint:
          'Slightly tilted physical product photo framed like an analog Polaroid print secured with paper tape',
        readingOrder:
          '1. Batch stamp eyebrow -> 2. Tactile serif title -> 3. Framed physical hero -> 4. Monospace batch notes',
        negativeSpaceRatio: '35%',
        layoutRationale: '2027 handmade analog craft aesthetic on warm cotton paper ground — zero glossy AI gradients',
      },
      canvas: { width: 1080, height: 1080, background: '#EFE7D8' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Cotton Paper Ground',
          zIndex: 1,
          properties: { fill: '#EFE7D8', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'tag_1',
          type: 'text',
          role: 'typography',
          name: 'Batch Stamp',
          zIndex: 8,
          properties: {
            text: 'SMALL BATCH 014  //  HAND-PACKED',
            fontFamily: 'IBM Plex Mono',
            fontSize: 16,
            fontWeight: '700',
            align: 'left',
            color: '#B91C1C',
            letterSpacing: 3,
            lineHeight: 1.2,
            x: 72,
            y: 68,
            width: 560,
            height: 28,
          },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Craft Headline',
          zIndex: 8,
          properties: {
            text: 'MADE BY\nHUMAN HANDS',
            fontFamily: 'Playfair Display',
            fontSize: 104,
            fontWeight: '900',
            align: 'left',
            color: '#171513',
            letterSpacing: -2,
            lineHeight: 0.94,
            x: 72,
            y: 112,
            width: 640,
            height: 210,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Craft Product Cutout',
          zIndex: 6,
          properties: {
            prompt:
              'Tactile ceramic bottle with kraft paper label, warm studio daylight flat-lay, authentic paper texture, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 470,
            y: 260,
            width: 520,
            height: 640,
          },
        },
        {
          id: 'note_1',
          type: 'text',
          role: 'typography',
          name: 'Process Note',
          zIndex: 9,
          properties: {
            text: 'Cold-pressed botanicals.\nNumbered kraft sleeves.',
            fontFamily: 'IBM Plex Mono',
            fontSize: 20,
            fontWeight: '600',
            align: 'left',
            color: '#3F3A34',
            letterSpacing: 0.5,
            lineHeight: 1.5,
            x: 72,
            y: 820,
            width: 390,
            height: 76,
          },
        },
        {
          id: 'cta_bg',
          type: 'shape',
          role: 'cta',
          name: 'Crimson Stamp CTA',
          zIndex: 10,
          properties: { fill: '#B91C1C', x: 72, y: 928, width: 320, height: 64 },
        },
        {
          id: 'cta_txt',
          type: 'text',
          role: 'cta',
          name: 'CTA Label',
          zIndex: 11,
          properties: {
            text: 'CLAIM BATCH 014',
            fontFamily: 'IBM Plex Mono',
            fontSize: 16,
            fontWeight: '700',
            align: 'center',
            color: '#FAF7F0',
            letterSpacing: 2,
            lineHeight: 1.2,
            x: 72,
            y: 950,
            width: 320,
            height: 24,
          },
        },
      ],
      metadata: {
        title: 'Made By Human Hands',
        description: '2027 analog craft collage poster',
        archetype: 'editorial',
        colorPalette: ['#EFE7D8', '#171513', '#B91C1C'],
      },
    }),
  },
  {
    id: 'riso_process_zine_2027',
    title: '2027 Risograph Anti-Slop Process Zine Poster',
    industries: ['music', 'club', 'agency', 'zine', 'streetwear', 'creative', 'event', 'startup'],
    moods: ['rebellious', 'imperfect', 'raw', 'playful', 'riso', 'anti-slop'],
    palettePolarity: 'saturated',
    paletteHex: ['#F7F4EA', '#1D4ED8', '#EF4444'],
    displayFont: 'Syne',
    bodyFont: 'IBM Plex Mono',
    layoutMechanic: 'edge-cropped-brutalist',
    compactBlueprintJson: JSON.stringify({
      artDirectionScratchpad: {
        focalPoint:
          'Bold 2-color cobalt & vermilion riso typography paired with quirky tactile character/icon and process metadata',
        readingOrder:
          '1. Oversized Syne display word -> 2. Tactile spot-ink visual -> 3. Raw monospace event/offer line',
        negativeSpaceRatio: '32%',
        layoutRationale:
          '2027 Japanese risograph zine aesthetic with intentional ink contrast and zero generic corporate polish',
      },
      canvas: { width: 1080, height: 1080, background: '#F7F4EA' },
      layers: [
        {
          id: 'bg_1',
          type: 'background',
          role: 'background',
          name: 'Uncoated Riso Stock',
          zIndex: 1,
          properties: { fill: '#F7F4EA', x: 0, y: 0, width: 1080, height: 1080 },
        },
        {
          id: 'top_1',
          type: 'text',
          role: 'typography',
          name: 'Print Registration',
          zIndex: 8,
          properties: {
            text: 'RISO SPOT-INK  //  2-PLATE EDITION  //  2027',
            fontFamily: 'IBM Plex Mono',
            fontSize: 16,
            fontWeight: '700',
            align: 'left',
            color: '#1D4ED8',
            letterSpacing: 2.5,
            lineHeight: 1.2,
            x: 68,
            y: 60,
            width: 880,
            height: 28,
          },
        },
        {
          id: 'head_1',
          type: 'text',
          role: 'typography',
          name: 'Riso Headline',
          zIndex: 8,
          properties: {
            text: 'RAW\nCRAFT',
            fontFamily: 'Syne',
            fontSize: 158,
            fontWeight: '800',
            align: 'left',
            color: '#1D4ED8',
            letterSpacing: -5,
            lineHeight: 0.88,
            x: 64,
            y: 112,
            width: 920,
            height: 310,
          },
        },
        {
          id: 'hero_1',
          type: 'generated-image',
          role: 'hero-cutout',
          name: 'Riso Character Cutout',
          zIndex: 6,
          properties: {
            prompt:
              'Playful risograph spot-ink illustrated character mascot in vermilion red and cobalt blue, grainy halftone texture, isolated subject on clean transparent background, crisp edges, no floor shadow, no text, no watermark',
            removeBackground: false,
            x: 520,
            y: 380,
            width: 490,
            height: 520,
          },
        },
        {
          id: 'rule_1',
          type: 'shape',
          role: 'vector-accent',
          name: 'Vermilion Accent Bar',
          zIndex: 8,
          properties: { fill: '#EF4444', x: 68, y: 830, width: 380, height: 8 },
        },
        {
          id: 'foot_1',
          type: 'text',
          role: 'typography',
          name: 'Zine Footer',
          zIndex: 9,
          properties: {
            text: 'NO TEMPLATES · 100% EDITABLE LAYERS',
            fontFamily: 'IBM Plex Mono',
            fontSize: 18,
            fontWeight: '700',
            align: 'left',
            color: '#111827',
            letterSpacing: 2,
            lineHeight: 1.3,
            x: 68,
            y: 868,
            width: 580,
            height: 42,
          },
        },
      ],
      metadata: {
        title: 'Raw Craft Zine',
        description: '2027 risograph anti-slop poster',
        archetype: 'event',
        colorPalette: ['#F7F4EA', '#1D4ED8', '#EF4444'],
      },
    }),
  },
];

function tokenizeBrief(text: string): Set<string> {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2)
  );
}

function scoreExemplarRelevance(ex: RotatedBlueprintExemplar, promptTokens: Set<string>, lowerPrompt: string): number {
  let score = 0;
  for (const ind of ex.industries) {
    if (promptTokens.has(ind) || lowerPrompt.includes(ind)) {
      score += 6;
    }
  }
  for (const mood of ex.moods) {
    if (promptTokens.has(mood) || lowerPrompt.includes(mood)) {
      score += 2.5;
    }
  }
  return score;
}

function exemplarStructuralDistance(a: RotatedBlueprintExemplar, b: RotatedBlueprintExemplar): number {
  let dist = 0;
  if (a.palettePolarity !== b.palettePolarity) {
    dist += 3;
  }
  if (a.layoutMechanic !== b.layoutMechanic) {
    dist += 3;
  }
  if (a.displayFont !== b.displayFont) {
    dist += 2;
  }
  if (a.paletteHex[0] !== b.paletteHex[0]) {
    dist += 1;
  }
  return dist;
}

function normalizeApprovedExemplars(raw: unknown): RotatedBlueprintExemplar[] {
  const list = Array.isArray((raw as any)?.examples) ? (raw as any).examples : [];
  const out: RotatedBlueprintExemplar[] = [];
  for (const item of list) {
    if (!item || typeof item.id !== 'string' || typeof item.title !== 'string' || typeof item.whyItWorks !== 'string') {
      continue;
    }
    const categoryIndustries: Record<string, string[]> = {
      church: ['church', 'harvest', 'thanksgiving', 'gospel', 'worship', 'ministry'],
      food: ['food', 'restaurant', 'grill', 'cafe', 'delivery', 'bakery'],
      fashion: ['fashion', 'streetwear', 'apparel', 'hoodie', 'atelier', 'beauty'],
      events: ['event', 'concert', 'festival', 'conference', 'wedding', 'summit'],
      business: ['business', 'saas', 'fintech', 'corporate', 'real estate', 'agency'],
    };
    const cat = String(item.category || 'business').toLowerCase();
    out.push({
      id: item.id,
      title: item.title,
      industries:
        Array.isArray(item.industries) && item.industries.length ? item.industries : categoryIndustries[cat] || [cat],
      moods: Array.isArray(item.moods) ? item.moods : [item.density || 'balanced'],
      palettePolarity:
        item.palettePolarity === 'light' || item.palettePolarity === 'dark' || item.palettePolarity === 'saturated'
          ? item.palettePolarity
          : 'light',
      paletteHex:
        Array.isArray(item.paletteHex) && item.paletteHex.length >= 3
          ? ([String(item.paletteHex[0]), String(item.paletteHex[1]), String(item.paletteHex[2])] as [
              string,
              string,
              string,
            ])
          : ['#F4F5F7', '#09090B', '#10B981'],
      displayFont: String(item.displayFont || 'Space Grotesk'),
      bodyFont: String(item.bodyFont || 'Inter'),
      layoutMechanic:
        item.layoutMechanic || 'poster-grid' === item.layoutFamily ? 'oversized-kpi-grid' : 'centered-monumental',
      compactBlueprintJson:
        typeof item.compactBlueprintJson === 'string' && item.compactBlueprintJson.trim()
          ? item.compactBlueprintJson
          : JSON.stringify({
              whyItWorks: item.whyItWorks,
              layoutFamily: item.layoutFamily,
              typeVoice: item.typeVoice,
              imageTreatment: item.imageTreatment,
              density: item.density,
            }),
      whyItWorks: item.whyItWorks,
      layoutFamily: item.layoutFamily,
      typeVoice: item.typeVoice,
      imageTreatment: item.imageTreatment,
      density: item.density,
      licenseStatus: 'owner-approved',
      sourceCredit: item.sourceCredit,
    });
  }
  return out;
}

export function getActiveExemplarPool(extraApproved: ApprovedExemplarInput[] = []): RotatedBlueprintExemplar[] {
  const fromConfig = normalizeApprovedExemplars(approvedExemplarsData);
  const fromExtra = normalizeApprovedExemplars({ examples: extraApproved });
  const builtIn: RotatedBlueprintExemplar[] = ROTATED_BLUEPRINT_EXEMPLARS.map((ex) => ({
    ...ex,
    licenseStatus: ex.licenseStatus || 'synthetic-reference',
  }));
  const seen = new Set<string>();
  return [...fromExtra, ...fromConfig, ...builtIn].filter((ex) => {
    if (seen.has(ex.id)) {
      return false;
    }
    seen.add(ex.id);
    return true;
  });
}

/**
 * Selects `count` (default 2) rotated examples per brief:
 *  - Owner-approved licensed designs receive priority over synthetic references when present.
 *  - #1 is the highest industry/mood match (excluding `excludeIds` when possible).
 *  - #2..#k maximize structural + polarity + typography distance from already selected examples
 *    so the model sees two genuinely different solutions instead of one recurring template.
 */
export function selectRotatedExemplars(
  prompt: string,
  count: number = 2,
  excludeIds: string[] = [],
  extraApproved: ApprovedExemplarInput[] = []
): RotatedBlueprintExemplar[] {
  const allPool = getActiveExemplarPool(extraApproved);
  const excluded = new Set(excludeIds);
  const pool = allPool.filter((ex) => !excluded.has(ex.id));
  const candidates = pool.length >= count ? pool : [...allPool];

  const tokens = tokenizeBrief(prompt);
  const lower = String(prompt || '').toLowerCase();

  const ranked = candidates
    .map((ex) => ({
      ex,
      rel: scoreExemplarRelevance(ex, tokens, lower) + (ex.licenseStatus === 'owner-approved' ? 8 : 0),
    }))
    .sort((a, b) => b.rel - a.rel);

  const chosen: RotatedBlueprintExemplar[] = [];
  if (ranked.length === 0) {
    return chosen;
  }

  chosen.push(ranked[0].ex);

  while (chosen.length < count && chosen.length < ranked.length) {
    let bestCandidate = ranked[0].ex;
    let bestCombined = -Infinity;
    for (const item of ranked) {
      if (chosen.some((c) => c.id === item.ex.id)) {
        continue;
      }
      const minDist = Math.min(...chosen.map((c) => exemplarStructuralDistance(c, item.ex)));
      // Strongly reward structural + polarity diversity while keeping moderate brief relevance
      const combined = minDist * 2.5 + item.rel * 0.6;
      if (combined > bestCombined) {
        bestCombined = combined;
        bestCandidate = item.ex;
      }
    }
    chosen.push(bestCandidate);
  }

  return chosen;
}

export function formatRotatedExemplarsForPrompt(exemplars: RotatedBlueprintExemplar[]): string {
  if (!exemplars.length) {
    return '';
  }
  return exemplars
    .map((ex, i) => {
      const originLabel = ex.licenseStatus === 'owner-approved' ? 'APPROVED' : 'REFERENCE';
      const whyClause = ex.whyItWorks ? ` | why it works: ${ex.whyItWorks}` : '';
      return `ROTATED ${originLabel} EXAMPLE ${i + 1} (${ex.layoutMechanic} | polarity=${ex.palettePolarity} | fonts=${ex.displayFont} + ${ex.bodyFont}${whyClause} — study layout grammar ONLY, NEVER copy its subject/colors/copy):\n${ex.compactBlueprintJson}`;
    })
    .join('\n\n');
}
