/**
 * CAL-RAG: Content-Aware Layout Retrieval-Augmented Grounding
 * (Walmart Global Tech, SIGIR 2025, arXiv:2506.21934)
 *
 * Retrieves the top-K structurally matching agency-vetted layout exemplars before
 * `generateDesignBlueprint` predicts coordinates — grounding typography scale,
 * negative space, focal zone, and element budgets in proven human designs instead
 * of zero-shot LLM coordinate guessing.
 */

export type ExemplarAspectBucket = 'square' | 'portrait' | 'story' | 'landscape';

export interface CalRagSlot {
  role: 'background' | 'hero-subject' | 'eyebrow' | 'headline' | 'subheadline' | 'body' | 'cta' | 'footer' | 'badge';
  /** Normalized 0..1 coordinates relative to canvas dimensions. */
  x: number;
  y: number;
  w: number;
  h: number;
  align?: 'left' | 'center' | 'right';
  fontScaleRatio?: number;
}

export interface CalRagLayoutExemplar {
  id: string;
  title: string;
  vertical: string;
  tags: string[];
  aspectAffinities: ExemplarAspectBucket[];
  aestheticFamily: string;
  palette: {
    background: string;
    surface: string;
    ink: string;
    accent: string;
  };
  fontPairing: {
    display: string;
    body: string;
  };
  negativeSpaceTarget: string;
  focalZone: string;
  elementBudget: number;
  slots: CalRagSlot[];
  craftNotes: string;
}

export interface CalRagRetrievalMatch {
  exemplar: CalRagLayoutExemplar;
  score: number;
  matchedTerms: string[];
}

export const AGENCY_LAYOUT_EXEMPLARS: CalRagLayoutExemplar[] = [
  {
    id: 'calrag-luxury-editorial-perfume',
    title: 'Asymmetric Luxury Editorial Hero',
    vertical: 'luxury-fashion-beauty',
    tags: [
      'luxury',
      'perfume',
      'oud',
      'fashion',
      'skincare',
      'jewelry',
      'watch',
      'cosmetics',
      'editorial',
      'boutique',
      'vogue',
      'minimal',
    ],
    aspectAffinities: ['portrait', 'square', 'story'],
    aestheticFamily: 'Editorial Minimalist Luxury',
    palette: { background: '#F6F1E9', surface: '#ECE4D8', ink: '#1B1714', accent: '#A67C52' },
    fontPairing: { display: 'Cormorant Garamond', body: 'Inter' },
    negativeSpaceTarget: '42%',
    focalZone: 'right-lower-product-hero',
    elementBudget: 7,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.07, y: 0.07, w: 0.45, h: 0.04, align: 'left', fontScaleRatio: 0.018 },
      { role: 'headline', x: 0.07, y: 0.13, w: 0.56, h: 0.22, align: 'left', fontScaleRatio: 0.082 },
      { role: 'subheadline', x: 0.07, y: 0.37, w: 0.44, h: 0.11, align: 'left', fontScaleRatio: 0.025 },
      { role: 'hero-subject', x: 0.46, y: 0.28, w: 0.48, h: 0.62 },
      { role: 'cta', x: 0.07, y: 0.84, w: 0.34, h: 0.06, align: 'left', fontScaleRatio: 0.02 },
      { role: 'footer', x: 0.07, y: 0.92, w: 0.55, h: 0.035, align: 'left', fontScaleRatio: 0.015 },
    ],
    craftNotes:
      'Keep headline crisp serif with tight leading (1.02); let product silhouette breathe into warm negative space; zero neon glow orbs.',
  },
  {
    id: 'calrag-nigerian-church-revival',
    title: 'Royal Sanctuary Revival & Convention Flyer',
    vertical: 'church-ministry',
    tags: [
      'church',
      'pastor',
      'revival',
      'vigil',
      'shiloh',
      'sunday',
      'service',
      'worship',
      'gospel',
      'anointing',
      'crossover',
      'parish',
      'harvest',
      'ministry',
      'prayer',
    ],
    aspectAffinities: ['square', 'portrait', 'story'],
    aestheticFamily: 'Royal Cathedral Gold & Deep Midnight',
    palette: { background: '#0B1020', surface: '#162038', ink: '#F8F5EE', accent: '#E5B85B' },
    fontPairing: { display: 'Cinzel', body: 'Plus Jakarta Sans' },
    negativeSpaceTarget: '28%',
    focalZone: 'upper-center-minister-or-emblem',
    elementBudget: 9,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.1, y: 0.05, w: 0.8, h: 0.04, align: 'center', fontScaleRatio: 0.02 },
      { role: 'hero-subject', x: 0.2, y: 0.11, w: 0.6, h: 0.38 },
      { role: 'headline', x: 0.08, y: 0.51, w: 0.84, h: 0.16, align: 'center', fontScaleRatio: 0.074 },
      { role: 'subheadline', x: 0.12, y: 0.69, w: 0.76, h: 0.07, align: 'center', fontScaleRatio: 0.026 },
      { role: 'body', x: 0.1, y: 0.78, w: 0.8, h: 0.09, align: 'center', fontScaleRatio: 0.022 },
      { role: 'footer', x: 0.08, y: 0.9, w: 0.84, h: 0.05, align: 'center', fontScaleRatio: 0.018 },
    ],
    craftNotes:
      'Reserve clean top-center stage for minister portrait or sacred emblem; place date, time, and venue in structured high-contrast footer band.',
  },
  {
    id: 'calrag-lagos-concert-nightlife',
    title: 'High-Voltage Afrobeats Concert & Nightlife Poster',
    vertical: 'music-nightlife-events',
    tags: [
      'concert',
      'club',
      'dj',
      'detty',
      'december',
      'lagos',
      'afrobeats',
      'amapiano',
      'party',
      'nightlife',
      'festival',
      'rave',
      'live',
      'tickets',
      'vip',
      'nye',
    ],
    aspectAffinities: ['portrait', 'story', 'square'],
    aestheticFamily: 'Kinetic Nocturne Editorial',
    palette: { background: '#07070A', surface: '#14141D', ink: '#FFFFFF', accent: '#FF4D2E' },
    fontPairing: { display: 'Syne', body: 'Space Grotesk' },
    negativeSpaceTarget: '26%',
    focalZone: 'center-hero-performer-or-3d-prop',
    elementBudget: 8,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'badge', x: 0.06, y: 0.05, w: 0.34, h: 0.045, align: 'left', fontScaleRatio: 0.018 },
      { role: 'headline', x: 0.06, y: 0.12, w: 0.88, h: 0.2, align: 'left', fontScaleRatio: 0.088 },
      { role: 'hero-subject', x: 0.18, y: 0.32, w: 0.64, h: 0.42 },
      { role: 'subheadline', x: 0.06, y: 0.76, w: 0.88, h: 0.06, align: 'left', fontScaleRatio: 0.028 },
      { role: 'cta', x: 0.06, y: 0.84, w: 0.42, h: 0.065, align: 'left', fontScaleRatio: 0.022 },
      { role: 'footer', x: 0.52, y: 0.84, w: 0.42, h: 0.07, align: 'right', fontScaleRatio: 0.018 },
    ],
    craftNotes:
      'Use dramatic display typography with high contrast against deep obsidian; keep ticket/table details legible at bottom rail.',
  },
  {
    id: 'calrag-food-restaurant-menu',
    title: 'Tactile Culinary & Restaurant Hero Promo',
    vertical: 'food-beverage',
    tags: [
      'food',
      'jollof',
      'burger',
      'suya',
      'grill',
      'restaurant',
      'cafe',
      'coffee',
      'bakery',
      'menu',
      'catering',
      'kitchen',
      'brunch',
      'pizza',
      'drink',
      'feast',
    ],
    aspectAffinities: ['square', 'portrait', 'landscape'],
    aestheticFamily: 'Warm Editorial Gastronomy',
    palette: { background: '#1A120E', surface: '#2A1D16', ink: '#FFF7ED', accent: '#F59E0B' },
    fontPairing: { display: 'DM Serif Display', body: 'Plus Jakarta Sans' },
    negativeSpaceTarget: '32%',
    focalZone: 'bottom-right-dish-hero',
    elementBudget: 8,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.07, y: 0.07, w: 0.5, h: 0.04, align: 'left', fontScaleRatio: 0.02 },
      { role: 'headline', x: 0.07, y: 0.13, w: 0.86, h: 0.18, align: 'left', fontScaleRatio: 0.078 },
      { role: 'subheadline', x: 0.07, y: 0.33, w: 0.46, h: 0.14, align: 'left', fontScaleRatio: 0.026 },
      { role: 'hero-subject', x: 0.45, y: 0.35, w: 0.5, h: 0.52 },
      { role: 'badge', x: 0.07, y: 0.62, w: 0.32, h: 0.1, align: 'left', fontScaleRatio: 0.036 },
      { role: 'cta', x: 0.07, y: 0.82, w: 0.38, h: 0.07, align: 'left', fontScaleRatio: 0.022 },
    ],
    craftNotes:
      'Pair appetizing warm lighting with high-contrast price callout badge; keep food dish large and unobstructed.',
  },
  {
    id: 'calrag-saas-fintech-swiss',
    title: 'Swiss Precision Fintech & SaaS Launch Card',
    vertical: 'saas-fintech-tech',
    tags: [
      'saas',
      'fintech',
      'app',
      'startup',
      'ai',
      'software',
      'tech',
      'launch',
      'product',
      'bank',
      'payment',
      'api',
      'developer',
      'b2b',
      'kreathief',
      'platform',
    ],
    aspectAffinities: ['landscape', 'portrait', 'square'],
    aestheticFamily: 'Swiss Neo-Grotesque Editorial',
    palette: { background: '#090A0F', surface: '#141722', ink: '#F8FAFC', accent: '#38BDF8' },
    fontPairing: { display: 'Space Grotesk', body: 'Inter' },
    negativeSpaceTarget: '38%',
    focalZone: 'lower-right-product-stage',
    elementBudget: 8,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.06, y: 0.07, w: 0.4, h: 0.04, align: 'left', fontScaleRatio: 0.017 },
      { role: 'headline', x: 0.06, y: 0.14, w: 0.62, h: 0.24, align: 'left', fontScaleRatio: 0.074 },
      { role: 'body', x: 0.06, y: 0.42, w: 0.46, h: 0.22, align: 'left', fontScaleRatio: 0.024 },
      { role: 'hero-subject', x: 0.54, y: 0.24, w: 0.4, h: 0.58 },
      { role: 'cta', x: 0.06, y: 0.78, w: 0.34, h: 0.075, align: 'left', fontScaleRatio: 0.022 },
      { role: 'footer', x: 0.06, y: 0.9, w: 0.88, h: 0.04, align: 'left', fontScaleRatio: 0.016 },
    ],
    craftNotes:
      'Enforce strict left-rail Swiss grid alignment, crisp hairlines, and generous whitespace; avoid decorative neon blobs.',
  },
  {
    id: 'calrag-streetwear-merch-drop',
    title: 'Brutalist Streetwear & Merch Drop Poster',
    vertical: 'streetwear-apparel',
    tags: [
      'streetwear',
      'hoodie',
      'sneaker',
      'merch',
      'drop',
      'apparel',
      'clothing',
      'brand',
      'capsule',
      'tee',
      'fashion',
      'urban',
    ],
    aspectAffinities: ['portrait', 'square', 'story'],
    aestheticFamily: 'Swiss Brutalist Streetwear',
    palette: { background: '#F4F4F0', surface: '#E4E4DC', ink: '#111111', accent: '#DC2626' },
    fontPairing: { display: 'Archivo Black', body: 'JetBrains Mono' },
    negativeSpaceTarget: '30%',
    focalZone: 'center-garment-cutout',
    elementBudget: 8,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.06, y: 0.05, w: 0.88, h: 0.04, align: 'left', fontScaleRatio: 0.018 },
      { role: 'headline', x: 0.06, y: 0.1, w: 0.88, h: 0.18, align: 'left', fontScaleRatio: 0.092 },
      { role: 'hero-subject', x: 0.18, y: 0.26, w: 0.64, h: 0.52 },
      { role: 'body', x: 0.06, y: 0.8, w: 0.54, h: 0.1, align: 'left', fontScaleRatio: 0.02 },
      { role: 'cta', x: 0.64, y: 0.81, w: 0.3, h: 0.08, align: 'center', fontScaleRatio: 0.022 },
    ],
    craftNotes: 'Oversized condensed or heavy display title paired with technical monospace SKU/drop specs.',
  },
  {
    id: 'calrag-holiday-christmas-nye-gala',
    title: 'Holiday & New Year 2027 Luxury Celebration',
    vertical: 'holiday-seasonal',
    tags: [
      'christmas',
      'holiday',
      'new year',
      '2027',
      'xmas',
      'festive',
      'gala',
      'sale',
      'gift',
      'winter',
      'season',
      'celebration',
      'countdown',
    ],
    aspectAffinities: ['portrait', 'square', 'story'],
    aestheticFamily: '24K Gold & Deep Evergreen/Obsidian Gala',
    palette: { background: '#0B1A14', surface: '#122A21', ink: '#FDFBF7', accent: '#D4AF37' },
    fontPairing: { display: 'Playfair Display', body: 'Montserrat' },
    negativeSpaceTarget: '34%',
    focalZone: 'center-3d-ornament-or-champagne',
    elementBudget: 8,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.1, y: 0.06, w: 0.8, h: 0.04, align: 'center', fontScaleRatio: 0.019 },
      { role: 'headline', x: 0.08, y: 0.12, w: 0.84, h: 0.18, align: 'center', fontScaleRatio: 0.078 },
      { role: 'hero-subject', x: 0.22, y: 0.32, w: 0.56, h: 0.4 },
      { role: 'subheadline', x: 0.12, y: 0.74, w: 0.76, h: 0.07, align: 'center', fontScaleRatio: 0.025 },
      { role: 'cta', x: 0.3, y: 0.84, w: 0.4, h: 0.065, align: 'center', fontScaleRatio: 0.022 },
    ],
    craftNotes:
      'Showcase translucent 3D holiday cutouts from Kreathief studio vault; keep serif display refined with metallic gold accents.',
  },
  {
    id: 'calrag-real-estate-architectural',
    title: 'Architectural Luxury Property Showcase',
    vertical: 'real-estate',
    tags: [
      'real estate',
      'property',
      'apartment',
      'villa',
      'lekki',
      'ikoyi',
      'house',
      'home',
      'listing',
      'rent',
      'architecture',
      'interior',
      'estate',
    ],
    aspectAffinities: ['portrait', 'landscape', 'square'],
    aestheticFamily: 'Architectural Monograph',
    palette: { background: '#F7F5F0', surface: '#EAE5DC', ink: '#18181B', accent: '#8C6D46' },
    fontPairing: { display: 'Playfair Display', body: 'Inter' },
    negativeSpaceTarget: '36%',
    focalZone: 'upper-framed-property-photo',
    elementBudget: 8,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'hero-subject', x: 0.06, y: 0.06, w: 0.88, h: 0.5 },
      { role: 'eyebrow', x: 0.06, y: 0.6, w: 0.5, h: 0.035, align: 'left', fontScaleRatio: 0.017 },
      { role: 'headline', x: 0.06, y: 0.65, w: 0.88, h: 0.12, align: 'left', fontScaleRatio: 0.058 },
      { role: 'body', x: 0.06, y: 0.79, w: 0.52, h: 0.09, align: 'left', fontScaleRatio: 0.021 },
      { role: 'badge', x: 0.62, y: 0.79, w: 0.32, h: 0.09, align: 'right', fontScaleRatio: 0.028 },
    ],
    craftNotes:
      'Frame architectural photography cleanly in upper half with zero text over windows; organize bedrooms/price specs in bottom editorial footer.',
  },
  {
    id: 'calrag-ecommerce-flash-sale',
    title: 'High-Conversion Commerce & Flash Offer Card',
    vertical: 'ecommerce-retail',
    tags: [
      'sale',
      'discount',
      'offer',
      'promo',
      'shop',
      'store',
      'black friday',
      'flash',
      'deal',
      'off',
      'ecommerce',
      'product',
      'bundle',
      'price',
    ],
    aspectAffinities: ['square', 'portrait', 'story'],
    aestheticFamily: 'Bold Retail Studio',
    palette: { background: '#FFFFFF', surface: '#F4F4F5', ink: '#09090B', accent: '#EA580C' },
    fontPairing: { display: 'Montserrat', body: 'Inter' },
    negativeSpaceTarget: '34%',
    focalZone: 'right-studio-product-podium',
    elementBudget: 8,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'badge', x: 0.06, y: 0.07, w: 0.34, h: 0.06, align: 'left', fontScaleRatio: 0.024 },
      { role: 'headline', x: 0.06, y: 0.16, w: 0.54, h: 0.24, align: 'left', fontScaleRatio: 0.084 },
      { role: 'subheadline', x: 0.06, y: 0.43, w: 0.46, h: 0.12, align: 'left', fontScaleRatio: 0.025 },
      { role: 'hero-subject', x: 0.5, y: 0.18, w: 0.45, h: 0.66 },
      { role: 'cta', x: 0.06, y: 0.76, w: 0.38, h: 0.08, align: 'left', fontScaleRatio: 0.024 },
      { role: 'footer', x: 0.06, y: 0.88, w: 0.44, h: 0.04, align: 'left', fontScaleRatio: 0.016 },
    ],
    craftNotes: 'Lead with single bold discount/value proposition on left and crisp isolated 3D product hero on right.',
  },
  {
    id: 'calrag-corporate-conference-summit',
    title: 'Executive Conference & Keynote Summit Poster',
    vertical: 'business-conference',
    tags: [
      'conference',
      'summit',
      'webinar',
      'workshop',
      'seminar',
      'business',
      'leadership',
      'keynote',
      'founder',
      'panel',
      'corporate',
      'masterclass',
      'training',
    ],
    aspectAffinities: ['landscape', 'square', 'portrait'],
    aestheticFamily: 'Executive Editorial Grid',
    palette: { background: '#0F172A', surface: '#1E293B', ink: '#F8FAFC', accent: '#10B981' },
    fontPairing: { display: 'Plus Jakarta Sans', body: 'Inter' },
    negativeSpaceTarget: '35%',
    focalZone: 'right-speaker-frame',
    elementBudget: 8,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.06, y: 0.08, w: 0.5, h: 0.04, align: 'left', fontScaleRatio: 0.018 },
      { role: 'headline', x: 0.06, y: 0.15, w: 0.58, h: 0.24, align: 'left', fontScaleRatio: 0.068 },
      { role: 'subheadline', x: 0.06, y: 0.42, w: 0.52, h: 0.12, align: 'left', fontScaleRatio: 0.024 },
      { role: 'body', x: 0.06, y: 0.58, w: 0.5, h: 0.14, align: 'left', fontScaleRatio: 0.021 },
      { role: 'hero-subject', x: 0.62, y: 0.16, w: 0.32, h: 0.64 },
      { role: 'cta', x: 0.06, y: 0.78, w: 0.36, h: 0.075, align: 'left', fontScaleRatio: 0.022 },
    ],
    craftNotes:
      'Keep date, venue, and registration CTA anchored cleanly below left-column headline; give speaker portrait generous framing.',
  },
  {
    id: 'calrag-podcast-music-cover',
    title: 'Bold Square Podcast & Album Cover Art',
    vertical: 'podcast-music-media',
    tags: [
      'podcast',
      'album',
      'single',
      'episode',
      'cover',
      'music',
      'spotify',
      'youtube',
      'thumbnail',
      'show',
      'audio',
      'interview',
    ],
    aspectAffinities: ['square', 'landscape'],
    aestheticFamily: 'High-Contrast Editorial Cover',
    palette: { background: '#111114', surface: '#1D1D24', ink: '#FAFAFA', accent: '#FACC15' },
    fontPairing: { display: 'Bebas Neue', body: 'Inter' },
    negativeSpaceTarget: '30%',
    focalZone: 'center-portrait-or-microphone',
    elementBudget: 6,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.07, y: 0.06, w: 0.86, h: 0.045, align: 'left', fontScaleRatio: 0.024 },
      { role: 'headline', x: 0.07, y: 0.12, w: 0.86, h: 0.24, align: 'left', fontScaleRatio: 0.11 },
      { role: 'hero-subject', x: 0.22, y: 0.34, w: 0.66, h: 0.58 },
      { role: 'badge', x: 0.07, y: 0.84, w: 0.34, h: 0.08, align: 'left', fontScaleRatio: 0.026 },
    ],
    craftNotes:
      'Must remain readable at 120px mobile thumbnail size; cap total layers at 6 and maximize headline contrast.',
  },
  {
    id: 'calrag-infographic-carousel-slide',
    title: 'Structured LinkedIn Carousel & Insight Card',
    vertical: 'editorial-education-infographic',
    tags: [
      'carousel',
      'linkedin',
      'tips',
      'guide',
      'steps',
      'infographic',
      'data',
      'stats',
      'report',
      'case study',
      'comparison',
      'deck',
      'slide',
    ],
    aspectAffinities: ['portrait', 'square', 'landscape'],
    aestheticFamily: 'Editorial Data Journalism',
    palette: { background: '#F8FAFC', surface: '#FFFFFF', ink: '#0F172A', accent: '#2563EB' },
    fontPairing: { display: 'Space Grotesk', body: 'Inter' },
    negativeSpaceTarget: '36%',
    focalZone: 'middle-structured-card-grid',
    elementBudget: 9,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.07, y: 0.06, w: 0.55, h: 0.035, align: 'left', fontScaleRatio: 0.018 },
      { role: 'headline', x: 0.07, y: 0.11, w: 0.86, h: 0.16, align: 'left', fontScaleRatio: 0.062 },
      { role: 'body', x: 0.07, y: 0.32, w: 0.86, h: 0.48, align: 'left', fontScaleRatio: 0.024 },
      { role: 'footer', x: 0.07, y: 0.89, w: 0.86, h: 0.04, align: 'left', fontScaleRatio: 0.016 },
    ],
    craftNotes: 'Use crisp hairline dividers, numbered hierarchy, and high-contrast ink over off-white paper canvas.',
  },
  // ── 2027 Anti-Slop Human Craft Agency Layout Exemplars (7 Core Movements) ──
  {
    id: 'calrag-2027-analog-craft-polaroid',
    title: '2027 Handmade Analog Polaroid & Masking Tape Collage',
    vertical: 'anti-slop-2027',
    tags: [
      'analog',
      'handmade',
      'craft',
      'polaroid',
      'masking tape',
      'tape',
      'wax seal',
      'scrapbook',
      'tactile',
      'torn paper',
      'lookbook',
      'anti-slop',
    ],
    aspectAffinities: ['portrait', 'square', 'story'],
    aestheticFamily: '2027 Handmade Analog Collage',
    palette: { background: '#EFE7D8', surface: '#FAF7F0', ink: '#171513', accent: '#B91C1C' },
    fontPairing: { display: 'Playfair Display', body: 'IBM Plex Mono' },
    negativeSpaceTarget: '34%',
    focalZone: 'center-tilted-polaroid-cutout',
    elementBudget: 9,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.08, y: 0.06, w: 0.84, h: 0.035, align: 'left', fontScaleRatio: 0.017 },
      { role: 'headline', x: 0.08, y: 0.11, w: 0.84, h: 0.15, align: 'left', fontScaleRatio: 0.086 },
      { role: 'hero-subject', x: 0.16, y: 0.28, w: 0.68, h: 0.52 },
      { role: 'badge', x: 0.72, y: 0.68, w: 0.18, h: 0.15 },
      { role: 'body', x: 0.08, y: 0.83, w: 0.58, h: 0.08, align: 'left', fontScaleRatio: 0.021 },
      { role: 'footer', x: 0.08, y: 0.92, w: 0.84, h: 0.03, align: 'left', fontScaleRatio: 0.015 },
    ],
    craftNotes:
      'Use warm uncoated paper ground (#EFE7D8), slight +/-2deg physical rotation on photo frame or tape accents, monospace stamp metadata, and zero neon or plastic gradients.',
  },
  {
    id: 'calrag-2027-friendly-mascot-ad',
    title: '2027 Friendly Brand Mascot Conversion Card',
    vertical: 'anti-slop-2027',
    tags: [
      'mascot',
      'character',
      'cute',
      'friendly',
      'brand mascot',
      'vinyl toy',
      'saas',
      'dtc',
      'startup',
      'onboarding',
      'playful',
    ],
    aspectAffinities: ['square', 'portrait', 'landscape'],
    aestheticFamily: '2027 Character-Led Brand Card',
    palette: { background: '#FFFDF5', surface: '#FEF3C7', ink: '#111827', accent: '#2563EB' },
    fontPairing: { display: 'Space Grotesk', body: 'Inter' },
    negativeSpaceTarget: '36%',
    focalZone: 'right-center-3d-mascot',
    elementBudget: 8,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.07, y: 0.08, w: 0.52, h: 0.035, align: 'left', fontScaleRatio: 0.018 },
      { role: 'headline', x: 0.07, y: 0.14, w: 0.56, h: 0.28, align: 'left', fontScaleRatio: 0.085 },
      { role: 'subheadline', x: 0.07, y: 0.45, w: 0.48, h: 0.14, align: 'left', fontScaleRatio: 0.025 },
      { role: 'hero-subject', x: 0.52, y: 0.18, w: 0.44, h: 0.64 },
      { role: 'cta', x: 0.07, y: 0.78, w: 0.38, h: 0.08, align: 'center', fontScaleRatio: 0.022 },
      { role: 'footer', x: 0.07, y: 0.91, w: 0.86, h: 0.03, align: 'left', fontScaleRatio: 0.015 },
    ],
    craftNotes:
      'Give the character mascot generous clean silhouette contrast and clear eye direction pointing toward the headline and CTA.',
  },
  {
    id: 'calrag-2027-process-blueprint-note',
    title: '2027 Process-Driven "Show Your Working" Blueprint Ad',
    vertical: 'anti-slop-2027',
    tags: [
      'process',
      'blueprint',
      'graph paper',
      'notebook',
      'founder note',
      'show your working',
      'annotated',
      'diagram',
      'case study',
      'agency',
      'wireframe',
    ],
    aspectAffinities: ['portrait', 'square'],
    aestheticFamily: '2027 Process Blueprint & Studio Note',
    palette: { background: '#F5F2E8', surface: '#E8E2D0', ink: '#141A24', accent: '#1D4ED8' },
    fontPairing: { display: 'Space Grotesk', body: 'IBM Plex Mono' },
    negativeSpaceTarget: '38%',
    focalZone: 'center-annotated-product-diagram',
    elementBudget: 9,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.07, y: 0.06, w: 0.86, h: 0.03, align: 'left', fontScaleRatio: 0.016 },
      { role: 'headline', x: 0.07, y: 0.11, w: 0.86, h: 0.16, align: 'left', fontScaleRatio: 0.072 },
      { role: 'hero-subject', x: 0.22, y: 0.31, w: 0.56, h: 0.44 },
      { role: 'badge', x: 0.72, y: 0.34, w: 0.21, h: 0.14 },
      { role: 'body', x: 0.07, y: 0.78, w: 0.86, h: 0.11, align: 'left', fontScaleRatio: 0.022 },
      { role: 'footer', x: 0.07, y: 0.92, w: 0.86, h: 0.03, align: 'left', fontScaleRatio: 0.015 },
    ],
    craftNotes:
      'Expose crisp 1px grid rules, numbered callout specs in monospace, and high-contrast cobalt or vermilion annotation highlights.',
  },
  {
    id: 'calrag-2027-tactile-receipt-texture',
    title: '2027 Real Physical Texture & Receipt Streetwear Poster',
    vertical: 'anti-slop-2027',
    tags: [
      'texture',
      'real texture',
      'receipt',
      'newsprint',
      '35mm',
      'film strip',
      'kraft',
      'grain',
      'tactile',
      'streetwear',
      'drop',
    ],
    aspectAffinities: ['portrait', 'square', 'story'],
    aestheticFamily: '2027 Tactile Print & Film Ephemera',
    palette: { background: '#111113', surface: '#F3EFE6', ink: '#FAF8F5', accent: '#EA580C' },
    fontPairing: { display: 'Anton', body: 'IBM Plex Mono' },
    negativeSpaceTarget: '30%',
    focalZone: 'center-layered-ephemera-cutout',
    elementBudget: 9,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.07, y: 0.05, w: 0.86, h: 0.03, align: 'center', fontScaleRatio: 0.016 },
      { role: 'headline', x: 0.06, y: 0.1, w: 0.88, h: 0.17, align: 'center', fontScaleRatio: 0.11 },
      { role: 'hero-subject', x: 0.15, y: 0.27, w: 0.7, h: 0.56 },
      { role: 'body', x: 0.08, y: 0.85, w: 0.56, h: 0.07, align: 'left', fontScaleRatio: 0.02 },
      { role: 'badge', x: 0.7, y: 0.84, w: 0.22, h: 0.08 },
    ],
    craftNotes:
      'Contrast raw off-white receipt/newsprint cards against deep matte charcoal (#111113) with coarse film grain and zero glossy glassmorphism.',
  },
  {
    id: 'calrag-2027-surreal-scale-gallery',
    title: '2027 Surreal Scale & Dreamlike Editorial Poster',
    vertical: 'anti-slop-2027',
    tags: [
      'surreal',
      'surrealism',
      'dreamlike',
      'unexpected',
      'gallery',
      'tiger',
      'lion',
      'moon',
      'chrome',
      'avant-garde',
      'art poster',
    ],
    aspectAffinities: ['portrait', 'square'],
    aestheticFamily: '2027 Editorial Surrealism',
    palette: { background: '#0B0F1A', surface: '#161E31', ink: '#F8FAFC', accent: '#C084FC' },
    fontPairing: { display: 'Cormorant Garamond', body: 'Inter' },
    negativeSpaceTarget: '44%',
    focalZone: 'center-oversized-surreal-object',
    elementBudget: 7,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'headline', x: 0.07, y: 0.08, w: 0.86, h: 0.18, align: 'center', fontScaleRatio: 0.095 },
      { role: 'hero-subject', x: 0.14, y: 0.24, w: 0.72, h: 0.58 },
      { role: 'subheadline', x: 0.12, y: 0.84, w: 0.76, h: 0.06, align: 'center', fontScaleRatio: 0.022 },
      { role: 'footer', x: 0.12, y: 0.92, w: 0.76, h: 0.03, align: 'center', fontScaleRatio: 0.015 },
    ],
    craftNotes: 'Commit to 40%+ uncluttered atmosphere so one surreal scale juxtaposition commands the entire frame.',
  },
  {
    id: 'calrag-2027-custom-ransom-zine',
    title: '2027 Custom Hand-Cut Typography & Punk Zine Flyer',
    vertical: 'anti-slop-2027',
    tags: [
      'zine',
      'ransom',
      'hand-cut',
      'custom typography',
      'punk',
      'stencil',
      'ticket',
      'music flyer',
      'underground',
      'concert',
    ],
    aspectAffinities: ['portrait', 'square'],
    aestheticFamily: '2027 Hand-Cut Zine Typography',
    palette: { background: '#F6F1E3', surface: '#141414', ink: '#121212', accent: '#E11D48' },
    fontPairing: { display: 'Bebas Neue', body: 'IBM Plex Mono' },
    negativeSpaceTarget: '28%',
    focalZone: 'upper-monumental-cutout-type',
    elementBudget: 9,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'headline', x: 0.06, y: 0.07, w: 0.88, h: 0.28, align: 'left', fontScaleRatio: 0.115 },
      { role: 'hero-subject', x: 0.24, y: 0.34, w: 0.68, h: 0.44 },
      { role: 'badge', x: 0.06, y: 0.62, w: 0.22, h: 0.16 },
      { role: 'body', x: 0.06, y: 0.82, w: 0.88, h: 0.08, align: 'left', fontScaleRatio: 0.022 },
      { role: 'footer', x: 0.06, y: 0.92, w: 0.88, h: 0.03, align: 'left', fontScaleRatio: 0.016 },
    ],
    craftNotes: 'Mix oversized condensed ink type with jagged scissor-cut badge accents and raw Xerox print contrast.',
  },
  {
    id: 'calrag-2027-imperfect-riso-anti-slop',
    title: '2027 Intentionally Imperfect Risograph Anti-Slop Poster',
    vertical: 'anti-slop-2027',
    tags: [
      'riso',
      'risograph',
      'imperfect',
      'bad design',
      'anti-design',
      'anti-slop',
      'doodle',
      'smiley',
      'corkboard',
      'pushpin',
      'club',
      'hyperpop',
    ],
    aspectAffinities: ['square', 'portrait'],
    aestheticFamily: '2027 Risograph Anti-Slop',
    palette: { background: '#F7F4EA', surface: '#1D4ED8', ink: '#111827', accent: '#EF4444' },
    fontPairing: { display: 'Syne', body: 'IBM Plex Mono' },
    negativeSpaceTarget: '30%',
    focalZone: 'off-center-riso-icon-and-skewed-title',
    elementBudget: 9,
    slots: [
      { role: 'background', x: 0, y: 0, w: 1, h: 1 },
      { role: 'eyebrow', x: 0.07, y: 0.06, w: 0.86, h: 0.035, align: 'left', fontScaleRatio: 0.018 },
      { role: 'headline', x: 0.07, y: 0.13, w: 0.86, h: 0.24, align: 'left', fontScaleRatio: 0.105 },
      { role: 'hero-subject', x: 0.44, y: 0.4, w: 0.48, h: 0.42 },
      { role: 'badge', x: 0.07, y: 0.56, w: 0.28, h: 0.2 },
      { role: 'footer', x: 0.07, y: 0.89, w: 0.86, h: 0.05, align: 'left', fontScaleRatio: 0.019 },
    ],
    craftNotes:
      'Use 2-3 bold spot riso colors (cobalt, vermilion, fluo-pink, kelly green) on warm newsprint paper with intentional +/-2.5deg tilt and crisp ink-plate offset.',
  },
];

export function classifyAspectBucket(width: number, height: number): ExemplarAspectBucket {
  const ratio = width / Math.max(1, height);
  if (ratio <= 0.65) {
    return 'story';
  }
  if (ratio < 0.92) {
    return 'portrait';
  }
  if (ratio <= 1.15) {
    return 'square';
  }
  return 'landscape';
}

function tokenize(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Retrieves the top-K agency layout exemplars matching the user's prompt and target aspect ratio.
 */
export function retrieveCalRagExemplars(
  prompt: string,
  canvasSize: { width: number; height: number },
  topK: number = 2
): CalRagRetrievalMatch[] {
  const tokens = new Set(tokenize(prompt));
  const lower = String(prompt || '').toLowerCase();
  const aspectBucket = classifyAspectBucket(canvasSize.width, canvasSize.height);

  const scored: CalRagRetrievalMatch[] = AGENCY_LAYOUT_EXEMPLARS.map((exemplar) => {
    let score = 0;
    const matchedTerms: string[] = [];

    for (const tag of exemplar.tags) {
      if (tag.includes(' ')) {
        if (lower.includes(tag)) {
          score += 5;
          matchedTerms.push(tag);
        }
      } else if (tokens.has(tag)) {
        score += 3.5;
        matchedTerms.push(tag);
      } else if (tag.length >= 4 && lower.includes(tag)) {
        score += 2;
        matchedTerms.push(tag);
      }
    }

    if (exemplar.aspectAffinities[0] === aspectBucket) {
      score += 2.2;
    } else if (exemplar.aspectAffinities.includes(aspectBucket)) {
      score += 1.0;
    }

    return { exemplar, score, matchedTerms };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.max(1, Math.min(topK, scored.length)));
}

/**
 * Formats retrieved CAL-RAG layout exemplars into exact pixel coordinates for the target canvas
 * so `generateDesignBlueprint` grounds coordinates in proven human-designed proportions.
 */
export function formatCalRagDirectiveForPrompt(
  prompt: string,
  canvasSize: { width: number; height: number },
  topK: number = 2
): string {
  const matches = retrieveCalRagExemplars(prompt, canvasSize, topK);
  if (matches.length === 0) {
    return '';
  }

  const W = Math.max(200, canvasSize.width || 1080);
  const H = Math.max(200, canvasSize.height || 1080);

  const sections = matches.map((m, idx) => {
    const ex = m.exemplar;
    const slotLines = ex.slots
      .map((s) => {
        const px = Math.round(s.x * W);
        const py = Math.round(s.y * H);
        const pw = Math.round(s.w * W);
        const ph = Math.round(s.h * H);
        const fs = s.fontScaleRatio ? `, fontSize~${Math.round(s.fontScaleRatio * Math.min(W, H))}px` : '';
        const align = s.align ? `, align=${s.align}` : '';
        return `  - ${s.role}: x=${px}, y=${py}, w=${pw}, h=${ph}${align}${fs}`;
      })
      .join('\n');

    return [
      `EXEMPLAR ${idx + 1}: ${ex.title} (${ex.aestheticFamily} | target whitespace ${ex.negativeSpaceTarget} | max ~${ex.elementBudget} layers)`,
      `Palette anchor: bg=${ex.palette.background}, ink=${ex.palette.ink}, accent=${ex.palette.accent} | Fonts: ${ex.fontPairing.display} + ${ex.fontPairing.body}`,
      `Focal zone: ${ex.focalZone} | Craft rule: ${ex.craftNotes}`,
      `Pixel geometry reference for ${W}x${H}:`,
      slotLines,
    ].join('\n');
  });

  return [
    '======================================================================',
    'CAL-RAG STRUCTURAL LAYOUT GROUNDING (PROVEN AGENCY EXEMPLARS)',
    'Use the retrieved pixel geometry and breathing-room proportions below as your structural anchor (adapt copy/subject strictly to the user request):',
    '======================================================================',
    sections.join('\n\n'),
  ].join('\n');
}
