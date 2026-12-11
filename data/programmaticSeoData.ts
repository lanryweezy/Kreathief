import {
  DESIGN_STYLE_DATABASE,
  STYLE_CATEGORIES,
  type DesignStyleEntry,
  type StyleCategory,
} from '../services/designStyleDatabase';
import { clampMetaDescription } from '../seo/siteSeo';

export interface StyleSeoPage {
  slug: string;
  styleId: string;
  name: string;
  category: StyleCategory;
  categoryName: string;
  era: string;
  tagline: string;
  description: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  palette: DesignStyleEntry['palette'];
  typography: DesignStyleEntry['typography'];
  mood: string[];
  bestFor: string[];
  keywords: string[];
  recipe: string[];
  starterPrompt: string;
  faqs: Array<{ question: string; answer: string }>;
  relatedSlugs: string[];
}

export interface CanvasSizeSeoPage {
  slug: string;
  id: string;
  name: string;
  category: 'Social' | 'Video' | 'Print' | 'Digital';
  width: number;
  height: number;
  aspectRatio: string;
  dpi: 72 | 300;
  bleedNote: string;
  safeZoneNote: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  summary: string;
  bestUses: string[];
  faqs: Array<{ question: string; answer: string }>;
  relatedSlugs: string[];
}

export interface ComparisonRow {
  capability: string;
  kreathief: string;
  competitor: string;
  winner: 'kreathief' | 'tie' | 'competitor';
}

export interface ComparisonSeoPage {
  slug: string;
  competitorName: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  intro: string;
  verdictSummary: string;
  rows: ComparisonRow[];
  chooseKreathiefIf: string[];
  chooseCompetitorIf: string[];
  faqs: Array<{ question: string; answer: string }>;
  relatedSlugs: string[];
}

export function toStyleKebabSlug(rawId: string): string {
  return String(rawId || '')
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase();
}

function formatAspectRatio(w: number, h: number): string {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(w, h) || 1;
  const rw = Math.round(w / d);
  const rh = Math.round(h / d);
  if (rw > 32 || rh > 32) {
    return `${(w / h).toFixed(2)}:1`;
  }
  return `${rw}:${rh}`;
}

function buildStylePages(): StyleSeoPage[] {
  const entries = Object.values(DESIGN_STYLE_DATABASE);
  const seenSlugs = new Map<string, number>();

  const preliminary = entries.map((entry) => {
    let slug = toStyleKebabSlug(entry.id);
    const prev = seenSlugs.get(slug) || 0;
    seenSlugs.set(slug, prev + 1);
    if (prev > 0) {
      slug = `${slug}-${prev + 1}`;
    }

    const catMeta = STYLE_CATEGORIES[entry.category] || { name: entry.category, description: '' };
    const headlineFont = entry.typography?.headlineFont || 'Inter';
    const bodyFont = entry.typography?.bodyFont || 'Inter';
    const recipe =
      entry.artDirection?.recipe && entry.artDirection.recipe.length > 0
        ? entry.artDirection.recipe
        : [
            `Ground the canvas with ${entry.palette.background} and surface ${entry.palette.surface} keeping 30%+ negative space.`,
            `Pair ${headlineFont} headlines in ${entry.palette.text} with ${bodyFont} supporting copy.`,
            `Reserve ${entry.palette.accent} strictly for primary badges and high-contrast focal CTAs.`,
          ];

    const bestFor =
      entry.bestFor && entry.bestFor.length > 0
        ? entry.bestFor
        : ['Brand Launch Campaigns', 'Editorial Posters', 'Social Graphics', 'Merch & Print'];

    const starterPrompt =
      entry.artDirection?.imagePrompt ||
      `Create an editable layered ${entry.name} hero campaign poster with ${headlineFont} display type, primary ${entry.palette.primary} and accent ${entry.palette.accent}.`;

    const faqs = [
      {
        question: `What defines the ${entry.name} graphic design style?`,
        answer: `${entry.name} (${catMeta.name}${entry.era ? `, ${entry.era}` : ''}) combines ${entry.tagline.toLowerCase()} with structured ${headlineFont} typography and colors led by ${entry.palette.primary} and ${entry.palette.accent}.`,
      },
      {
        question: `What fonts work best for ${entry.name} designs?`,
        answer: `In Kreathief, ${entry.name} pairs ${headlineFont} for display headings with ${bodyFont} for body text and ${entry.typography?.accentFont || bodyFont} for metadata labels.`,
      },
      {
        question: `Can I edit generated ${entry.name} layers and export for print?`,
        answer: `Yes. Every ${entry.name} layout built by Kreathief's AI Design Director uses live text layers, vector shapes, and 300 DPI CMYK PDF/X-1a print export with zero watermarks.`,
      },
    ];

    return {
      slug,
      styleId: entry.id,
      name: entry.name,
      category: entry.category,
      categoryName: catMeta.name,
      era: entry.era || 'Contemporary',
      tagline: entry.tagline,
      description: entry.description,
      metaTitle: `${entry.name} Design Style Guide, Palette & Fonts | Kreathief`,
      metaDescription: clampMetaDescription(
        `${entry.name} aesthetic palette (${entry.palette.primary}, ${entry.palette.accent}), ${headlineFont} font pairing, and editable layered layouts free in Kreathief.`,
        158
      ),
      h1: `${entry.name} Graphic Design Style: Colors, Fonts & Layered Layouts`,
      palette: entry.palette,
      typography: entry.typography,
      mood: entry.mood || [],
      bestFor,
      keywords: entry.keywords || [],
      recipe,
      starterPrompt,
      faqs,
      relatedSlugs: [] as string[],
    };
  });

  for (const page of preliminary) {
    page.relatedSlugs = preliminary
      .filter((other) => other.slug !== page.slug && other.category === page.category)
      .slice(0, 4)
      .map((other) => other.slug);
  }

  return preliminary;
}

export const STYLE_SEO_PAGES: StyleSeoPage[] = buildStylePages();

interface RawSizeSeed {
  id: string;
  name: string;
  category: 'Social' | 'Video' | 'Print' | 'Digital';
  width: number;
  height: number;
  dpi?: 72 | 300;
  bleedNote: string;
  safeZoneNote: string;
  bestUses: string[];
}

const RAW_SIZE_SEEDS: RawSizeSeed[] = [
  {
    id: 'ig-post',
    name: 'Instagram Post (Square)',
    category: 'Social',
    width: 1080,
    height: 1080,
    bleedNote: 'Zero bleed required for digital feed delivery; keep 64px outer padding.',
    safeZoneNote: 'Keep headlines inside 920x920 inner grid so carousel crops never clip edge letters.',
    bestUses: ['Product Drops', 'Carousel Slides', 'Brand Announcements', 'Quote Cards'],
  },
  {
    id: 'ig-portrait-4-5',
    name: 'Instagram Portrait (4:5 Feed)',
    category: 'Social',
    width: 1080,
    height: 1350,
    bleedNote: 'Zero bleed needed for digital upload; export lossless PNG or sRGB WebP.',
    safeZoneNote: 'Center hero artwork within the middle 1080x1080 band so profile grid thumbnails stay balanced.',
    bestUses: ['High-Engagement Feed Ads', 'Lookbooks', 'Event Flyers', 'Editorial Posters'],
  },
  {
    id: 'ig-story',
    name: 'Instagram Story & Reels Cover',
    category: 'Social',
    width: 1080,
    height: 1920,
    bleedNote: 'Full-bleed vertical canvas for fullscreen mobile playback.',
    safeZoneNote: 'Leave top 14% (270px) and bottom 20% (380px) clear of CTAs to avoid profile headers and reply bars.',
    bestUses: ['Story Campaigns', 'Reels Covers', 'Flash Promos', 'Mobile Launch Teasers'],
  },
  {
    id: 'tiktok',
    name: 'TikTok Vertical Video & Cover',
    category: 'Social',
    width: 1080,
    height: 1920,
    bleedNote: 'Full-bleed 9:16 canvas exported in PNG or WebM/MP4 motion.',
    safeZoneNote: 'Keep text clear of bottom 22% captions and right-edge 140px engagement icons.',
    bestUses: ['TikTok Cover Frames', 'UGC Ad Overlays', 'Product Showcases'],
  },
  {
    id: 'wa-status',
    name: 'WhatsApp Status Flyer',
    category: 'Social',
    width: 1080,
    height: 1920,
    bleedNote: 'Optimize typography weight for high-compression mobile sharing.',
    safeZoneNote: 'Avoid top 240px timestamp bar and bottom 280px reply field; use >= 36px body text for legibility.',
    bestUses: ['Vendor Catalog Promos', 'Event Tickets', 'Weekend Sales', 'WhatsApp Communities'],
  },
  {
    id: 'fb-post',
    name: 'Facebook Feed Link & Promo Image',
    category: 'Social',
    width: 1200,
    height: 630,
    bleedNote: 'Digital landscape container matching 1.91:1 Open Graph previews.',
    safeZoneNote: 'Keep primary offer and headline centered inside 1080x540 to avoid feed thumbnail cropping.',
    bestUses: ['Paid Social Ads', 'Link Share Cards', 'Event Banners'],
  },
  {
    id: 'li-post',
    name: 'LinkedIn Square Campaign Graphic',
    category: 'Social',
    width: 1200,
    height: 1200,
    bleedNote: 'High-DPI 1:1 asset for crisp desktop and mobile feed rendering.',
    safeZoneNote: 'Preserve generous negative space and 72px margins for executive scannability.',
    bestUses: ['B2B Case Studies', 'Product Launches', 'Founder Announcements'],
  },
  {
    id: 'x-post',
    name: 'X (Twitter) Widescreen Post Graphic',
    category: 'Social',
    width: 1200,
    height: 675,
    bleedNote: '16:9 full-bleed digital canvas without vertical feed clipping.',
    safeZoneNote: 'Place high-contrast headline in left or top third; avoid bottom-left alt-text pill region.',
    bestUses: ['Product Changelogs', 'Feature Announcements', 'Comparison Charts'],
  },
  {
    id: 'pin-pin',
    name: 'Pinterest Standard Pin',
    category: 'Social',
    width: 1000,
    height: 1500,
    bleedNote: '2:3 vertical ratio recommended for full-height feed discovery.',
    safeZoneNote: 'Place crisp title badge in upper 40% so save overlays never obscure the hook.',
    bestUses: ['Moodboards', 'Recipe & Tutorial Infographics', 'Ecommerce Product Pins'],
  },
  {
    id: 'yt-thumb',
    name: 'YouTube Thumbnail',
    category: 'Video',
    width: 1280,
    height: 720,
    bleedNote: '16:9 widescreen raster exported crisp under 2 MB.',
    safeZoneNote: 'Never put key text in bottom-right corner where the YouTube duration badge overlaps.',
    bestUses: ['Creator Video Thumbnails', 'Course Lesson Covers', 'Launch Trailers'],
  },
  {
    id: 'yt-short',
    name: 'YouTube Shorts Cover & Frame',
    category: 'Video',
    width: 1080,
    height: 1920,
    bleedNote: 'Vertical 9:16 canvas for crisp mobile playback.',
    safeZoneNote: 'Reserve bottom 20% and right 12% for Shorts title, channel handle, and like buttons.',
    bestUses: ['Shorts Covers', '3-Frame Hooks', 'Product Teasers'],
  },
  {
    id: 'podcast-cover',
    name: 'Podcast Cover Artwork',
    category: 'Video',
    width: 3000,
    height: 3000,
    dpi: 300,
    bleedNote: '3000x3000 px meets Apple Podcasts and Spotify maximum sharpness requirements.',
    safeZoneNote: 'Test readability at 64px thumbnail scale — use bold 2-4 word display typography.',
    bestUses: ['Podcast Show Covers', 'Single/Album Art', 'Audiobook Covers'],
  },
  {
    id: 'presentation',
    name: 'Presentation Slide (16:9 HD)',
    category: 'Print',
    width: 1920,
    height: 1080,
    bleedNote: 'Full HD 16:9 aspect matching modern monitors and pitch decks.',
    safeZoneNote: 'Keep 96px side margins and minimum 24px body copy for conference room legibility.',
    bestUses: ['Investor Pitch Decks', 'Keynote Slides', 'Client Proposals'],
  },
  {
    id: 'presentation-43',
    name: 'Classic Presentation Deck (4:3)',
    category: 'Print',
    width: 1440,
    height: 1080,
    bleedNote: 'Standard 4:3 projector and print handout proportion.',
    safeZoneNote: 'Keep 72px inset margins around charts and headers.',
    bestUses: ['Lecture Decks', 'Board Handouts', 'Legacy Projectors'],
  },
  {
    id: 'a4',
    name: 'A4 Print Document (210 x 297 mm)',
    category: 'Print',
    width: 2480,
    height: 3508,
    dpi: 300,
    bleedNote: 'Enable 3mm CMYK bleed + crop marks in Kreathief Export for edge-to-edge printing.',
    safeZoneNote: 'Keep critical text at least 5mm (60px) inside trim edges.',
    bestUses: ['Company Profiles', 'Event Programs', 'Retail Posters', 'Menus'],
  },
  {
    id: 'a5',
    name: 'A5 Print Flyer (148 x 210 mm)',
    category: 'Print',
    width: 1748,
    height: 2480,
    dpi: 300,
    bleedNote: 'Export 300 DPI CMYK PDF/X-1a with 3mm bleed under FOGRA39 or SWOP v2.',
    safeZoneNote: 'Keep QR codes and contact phone numbers 5mm clear of the trim edge.',
    bestUses: ['Street Flyers', 'Concert Handbills', 'Packaging Inserts'],
  },
  {
    id: 'letter',
    name: 'US Letter Print (8.5 x 11 in)',
    category: 'Print',
    width: 2550,
    height: 3300,
    dpi: 300,
    bleedNote: 'Supports 0.125 in (3mm) full bleed + vector crop marks for US print shops.',
    safeZoneNote: 'Keep body text inside 0.25 in safe margin.',
    bestUses: ['One-Pagers', 'Menus', 'Retail Flyers', 'Certificates'],
  },
  {
    id: 'business-card',
    name: 'Standard Business Card (3.5 x 2 in)',
    category: 'Print',
    width: 1050,
    height: 600,
    dpi: 300,
    bleedNote: 'Always export CMYK PDF with 3mm bleed and crop marks before sending to press.',
    safeZoneNote: 'Inset names and logos at least 36px (3mm) inside trim; keep contact copy >= 8pt.',
    bestUses: ['Brand Stationery', 'VIP Pass Cards', 'Packaging Thank-You Cards'],
  },
  {
    id: 'avery-5160-label',
    name: 'Avery 5160 Product & Address Label (2.625 x 1 in)',
    category: 'Print',
    width: 788,
    height: 300,
    dpi: 300,
    bleedNote: '300 DPI print-sharp CMYK canvas sized precisely for standard 2.625" x 1" die-cut labels.',
    safeZoneNote: 'Keep barcodes, SKUs, and brand marks 24px inside label borders to handle printer feed variance.',
    bestUses: ['Cosmetic & Jar Labels', 'Shipping Seals', 'Retail Price Tags', 'Avery 5160 Sheets'],
  },
  {
    id: 'billboard',
    name: 'Out-of-Home Billboard (14 x 48 ft Ratio)',
    category: 'Print',
    width: 4032,
    height: 1152,
    dpi: 300,
    bleedNote: 'Scaled wide-format artboard exporting clean vector text + high-res CMYK print PDF.',
    safeZoneNote: 'Use <= 7 words total at massive contrast ratio for 3-second highway legibility.',
    bestUses: ['Roadside Billboards', 'Transit Shelter Headers', 'Trade Show Backdrops'],
  },
  {
    id: 'email-header',
    name: 'Newsletter & Email Header Banner',
    category: 'Digital',
    width: 600,
    height: 200,
    bleedNote: 'Compact 3:1 header banner sized for Gmail, Apple Mail, and Substack.',
    safeZoneNote: 'Use crisp high-contrast dark/light grounds that stay legible across mobile dark mode.',
    bestUses: ['Product Launches', 'Weekly Newsletters', 'Welcome Sequences'],
  },
  {
    id: 'blog-hero',
    name: 'Blog & Article Featured Cover',
    category: 'Digital',
    width: 1200,
    height: 630,
    bleedNote: 'Clean 1.91:1 editorial cover optimized for WebP and CMS speed.',
    safeZoneNote: 'Leave breathing room around central focal art so CMS aspect crops remain clean.',
    bestUses: ['Blog Post Covers', 'Documentation Headers', 'Press Releases'],
  },
  {
    id: 'og-image',
    name: 'Open Graph Social Preview Card',
    category: 'Digital',
    width: 1200,
    height: 630,
    bleedNote: 'Official 1200x630 Open Graph / X summary_large_image dimension.',
    safeZoneNote: 'Keep headline and brand mark inside centered 1040x520 region across iMessage, Slack, and X.',
    bestUses: ['Website Link Previews', 'Product Hunt Cards', 'SaaS Feature Shares'],
  },
];

export const SIZE_SEO_PAGES: CanvasSizeSeoPage[] = RAW_SIZE_SEEDS.map((seed) => {
  const dpi = seed.dpi || (seed.category === 'Print' ? 300 : 72);
  const ratio = formatAspectRatio(seed.width, seed.height);
  return {
    slug: seed.id,
    id: seed.id,
    name: seed.name,
    category: seed.category,
    width: seed.width,
    height: seed.height,
    aspectRatio: ratio,
    dpi,
    bleedNote: seed.bleedNote,
    safeZoneNote: seed.safeZoneNote,
    metaTitle: `${seed.name} Size Guide (${seed.width}x${seed.height}px) | Kreathief`,
    metaDescription: clampMetaDescription(
      `Exact ${seed.name} dimensions (${seed.width} x ${seed.height} px, ${ratio}, ${dpi} DPI) with safe zones, bleed specs, and 1-click free pre-sized canvas in Kreathief.`,
      158
    ),
    h1: `${seed.name} Dimensions, Safe Zones & Pre-Sized Canvas`,
    summary: `Create pixel-accurate ${seed.name} artwork at ${seed.width} x ${seed.height} px (${ratio}, ${dpi} DPI) directly in Kreathief with built-in safe-zone guides${dpi === 300 ? ' and 300 DPI CMYK PDF print export' : ''}.`,
    bestUses: seed.bestUses,
    faqs: [
      {
        question: `What are the exact dimensions for a ${seed.name}?`,
        answer: `The recommended canvas size for ${seed.name} is ${seed.width} x ${seed.height} pixels (${ratio} aspect ratio) at ${dpi} DPI.`,
      },
      {
        question: `How do I prevent clipping or overlap on ${seed.name}?`,
        answer: seed.safeZoneNote,
      },
      {
        question: `Can I resize an existing design to ${seed.name} automatically?`,
        answer: `Yes. Kreathief Smart Resize and Omnichannel Campaign Pack automatically reflow your layers to ${seed.width} x ${seed.height} px without stretching photos or text.`,
      },
    ],
    relatedSlugs: RAW_SIZE_SEEDS.filter((other) => other.id !== seed.id && other.category === seed.category)
      .slice(0, 4)
      .map((other) => other.id),
  };
});

export const COMPARE_SEO_PAGES: ComparisonSeoPage[] = [
  {
    slug: 'kreathief-vs-canva',
    competitorName: 'Canva',
    metaTitle: 'Kreathief vs Canva (2027): Editable AI Layers & Real CMYK Print',
    metaDescription:
      'Compare Kreathief vs Canva for AI campaign generation, Nano Banana 3 layer editing, real 300 DPI CMYK print PDFs, WCAG auditing, and local Paystack NGN billing.',
    h1: 'Kreathief vs Canva: Built for Creators Who Outgrow Flat Templates',
    intro:
      'Canva excels at fast beginner templates. Kreathief combines a 5-phase AI Creative Director, vector precision, real-time WCAG & Brand Compliance auditing, and press-grade LittleCMS2 CMYK PDF/X-1a export in one browser workspace.',
    verdictSummary:
      'Choose Canva for massive team presentation libraries; choose Kreathief when you want original AI-directed campaigns with editable layers, commercial print proofing, and zero-Acrobat CMYK export.',
    rows: [
      {
        capability: 'AI Campaign Direction',
        kreathief: '5-phase Director (brief triage + 3 divergent layered concepts)',
        competitor: 'Prompt-to-template matching',
        winner: 'kreathief',
      },
      {
        capability: 'Unflatten AI Images to Layers',
        kreathief: 'Native Nano Banana 3 + Qwen layer decomposition & SVG compiler',
        competitor: 'Basic Grab Text / foreground split',
        winner: 'kreathief',
      },
      {
        capability: 'Commercial CMYK Print PDF',
        kreathief: 'True LittleCMS2 ICC soft-proof (FOGRA39/SWOP v2) + 3mm bleed & crop marks',
        competitor: 'Basic CMYK PDF (Pro only, no live ICC gamut warning)',
        winner: 'kreathief',
      },
      {
        capability: 'Vector & Surface Craft Effects',
        kreathief: 'Bezier editor + Rhinestone, Xerox halftone & torn paper masks',
        competitor: 'Limited vector path editing',
        winner: 'kreathief',
      },
      {
        capability: 'Local NGN / African Payment Support',
        kreathief: 'Native Paystack NGN + global Stripe USD billing',
        competitor: 'USD / international card heavy',
        winner: 'kreathief',
      },
    ],
    chooseKreathiefIf: [
      'You want AI generations decomposed into real editable text, vector, and cutout layers.',
      'You send flyers, labels, or packaging to commercial printers and need accurate 300 DPI CMYK PDFs.',
      'You want real-time Brand Kit compliance & WCAG contrast auto-fixing on every artboard.',
    ],
    chooseCompetitorIf: [
      'You need thousands of pre-built slideshow decks for non-design office teams.',
      'You rely on legacy enterprise social calendar scheduling integrations.',
    ],
    faqs: [
      {
        question: 'Is Kreathief a free Canva alternative?',
        answer:
          'Yes. Kreathief Starter is free with 50 AI credits/month, unlimited projects, SVG/PNG/PSD export, and 300 DPI CMYK print PDFs with zero watermarks.',
      },
      {
        question: 'Can Kreathief import PSDs or edit existing photos like Canva Pro?',
        answer:
          'Yes. Kreathief opens layered PSDs directly in the browser and includes AI Background Removal, Magic Expand 2.0 outpainting, 4x upscaling, and Explode-to-Layers.',
      },
    ],
    relatedSlugs: ['kreathief-vs-kittl', 'kreathief-vs-photopea', 'kreathief-vs-adobe-express'],
  },
  {
    slug: 'kreathief-vs-kittl',
    competitorName: 'Kittl',
    metaTitle: 'Kreathief vs Kittl (2027): Multi-Model AI Studio & Commercial CMYK',
    metaDescription:
      'Compare Kreathief vs Kittl: Nano Banana 3 layered outpainting, 68 built-in design styles, visual Node Engine workflows, React/SVG dev handoff, and CMYK print prepress.',
    h1: 'Kreathief vs Kittl: From Tactile Merch Trends to Full Multi-Channel Production',
    intro:
      'Kittl popularized retro badges and textured merch graphics. Kreathief pairs those tactile craft effects (rhinestones, halftone/Xerox, torn paper collage, hand-drawn ink) with a visual AI Node Engine, multi-format campaign packing, and true ICC CMYK prepress.',
    verdictSummary:
      'Pick Kreathief when you need end-to-end campaign packs, programmatic brand compliance, clean W3C SVG compilation, and Node Engine automation alongside tactile studio FX.',
    rows: [
      {
        capability: 'AI Brief Thinking & Critique',
        kreathief: 'Pre-flight scoring, 3 divergent directions & vision self-critique',
        competitor: 'Single-turn Flows / canvas prompts',
        winner: 'kreathief',
      },
      {
        capability: 'Nano Banana 3 + Qwen Layering',
        kreathief: 'Outpaint anchors, packaging label lock & SVG + RGBA decomposition',
        competitor: 'Standard raster & vector generators',
        winner: 'kreathief',
      },
      {
        capability: 'Brand Compliance & WCAG Audit',
        kreathief: 'Sub-5ms deterministic brand font/hex/copy & AA contrast auto-fix',
        competitor: 'Manual palette application',
        winner: 'kreathief',
      },
      {
        capability: 'Print-Ready CMYK Soft Proofing',
        kreathief: 'FOGRA39 / SWOP v2 ICC gamut preview + PDF/X-1a free on Starter',
        competitor: 'Export raster / basic PDF',
        winner: 'kreathief',
      },
      {
        capability: 'Tactile 2027 Craft Effects',
        kreathief: '68 styles + Rhinestone pave, Xerox grain, torn collage edges',
        competitor: 'Rich curated retro & merch templates',
        winner: 'tie',
      },
    ],
    chooseKreathiefIf: [
      'You build multi-format brand campaigns (1:1, 9:16, 16:9, 3D mockups) from a single brief.',
      'You want zero-Acrobat CMYK soft-proofing plus open W3C SVG & layered PSD workflows.',
    ],
    chooseCompetitorIf: ['You focus purely on vintage apparel emblem templates without brand compliance tooling.'],
    faqs: [
      {
        question: 'Does Kreathief include tactile merch effects like rhinestones and distressed textures?',
        answer:
          'Yes. Kreathief supports live SVG rhinestone/crystal-pave filters, Xerox monochrome halftone, thermal duotones, torn paper collage borders, and 68 curated style presets.',
      },
    ],
    relatedSlugs: ['kreathief-vs-canva', 'kreathief-vs-photopea', 'kreathief-vs-adobe-express'],
  },
  {
    slug: 'kreathief-vs-photopea',
    competitorName: 'Photopea',
    metaTitle: 'Kreathief vs Photopea (2027): AI Creative Director + Browser PSD Studio',
    metaDescription:
      'Compare Kreathief vs Photopea: open layered PSDs online while unlocking an AI Design Director, 1-click background removal, Nano Banana 3 outpainting, and brand kits.',
    h1: 'Kreathief vs Photopea: Modern AI Direction Meets Browser PSD Editing',
    intro:
      'Photopea brings classic Photoshop menus into the browser. Kreathief pairs browser PSD support and vector precision with a modern Obsidian & Chalk UI, multi-model AI generation, automated layouts, and 3D product mockups.',
    verdictSummary:
      'Photopea feels like legacy 2015 desktop menus for manual photo surgery; Kreathief gives creators and teams an autonomous AI Design Director plus fast campaign production.',
    rows: [
      {
        capability: 'AI Design Director & Coping Engine',
        kreathief: 'Full multi-step agent, brief triage, auto-reflow & vision audit',
        competitor: 'Manual pixel editing (minimal AI)',
        winner: 'kreathief',
      },
      {
        capability: 'Layered PSD Import & Export',
        kreathief: 'Open and export layered PSD directly in browser',
        competitor: 'Deep legacy PSD filter compatibility',
        winner: 'tie',
      },
      {
        capability: 'Brand Kits & 1-Click Mockups',
        kreathief: 'Persistent Brand Kits + 2400px 3D warped mockups',
        competitor: 'Manual smart object setup',
        winner: 'kreathief',
      },
      {
        capability: 'Interface & Mobile Usability',
        kreathief: 'Clean Obsidian & Chalk studio + mobile drawer controls',
        competitor: 'Dense desktop toolbars difficult on phones',
        winner: 'kreathief',
      },
    ],
    chooseKreathiefIf: [
      'You want modern AI generation, 1-click outpainting, Brand Kits, and faster social/print turnaround.',
      'You want an ad-free studio without cluttered desktop menus.',
    ],
    chooseCompetitorIf: ['You primarily need niche Photoshop smart-object actions or legacy channel retouching.'],
    faqs: [
      {
        question: 'Can Kreathief open and export PSD files in the browser?',
        answer:
          'Yes. Drop any .psd file into Kreathief Uploads or export your layered Kreathief project directly to layered .psd.',
      },
    ],
    relatedSlugs: ['kreathief-vs-canva', 'kreathief-vs-kittl', 'kreathief-vs-adobe-express'],
  },
  {
    slug: 'kreathief-vs-adobe-express',
    competitorName: 'Adobe Express',
    metaTitle: 'Kreathief vs Adobe Express (2027): No Creative Cloud Lock-In',
    metaDescription:
      'Compare Kreathief vs Adobe Express: multi-model AI choice (Nano Banana 3, FLUX, Recraft, Qwen), real W3C SVG & PSD export, and flexible pay-as-you-go + NGN billing.',
    h1: 'Kreathief vs Adobe Express: Multi-Model Freedom Without Creative Cloud Bloat',
    intro:
      'Adobe Express locks you into Adobe Firefly and heavy subscription tiers. Kreathief runs fast in any browser with multi-model AI routing (Nano Banana 3, FLUX, Recraft SVG, Qwen Layered), native PDF/X-1a CMYK print export, and pay-as-you-go flexibility.',
    verdictSummary:
      'Use Adobe Express if your company already lives inside Creative Cloud Libraries; use Kreathief for sharper multi-model AI art direction, editable SVG decomposition, and transparent pricing.',
    rows: [
      {
        capability: 'AI Image Model Choice',
        kreathief: 'Nano Banana 3, FLUX Pro, Recraft V3 SVG, Qwen Image Layered',
        competitor: 'Firefly only',
        winner: 'kreathief',
      },
      {
        capability: 'Print CMYK Soft Proofing',
        kreathief: 'Live LittleCMS2 ICC gamut preview + crop marks + bleed',
        competitor: 'Limited print presets (no ICC gamut check)',
        winner: 'kreathief',
      },
      {
        capability: 'Visual AI Node Workflows',
        kreathief: 'Built-in infinite Kreathief Node Engine',
        competitor: 'Not available',
        winner: 'kreathief',
      },
      {
        capability: 'Subscription Lock-In',
        kreathief: 'Free forever Starter + cancel-anytime Stripe / Paystack plans',
        competitor: 'Tied to Adobe Creative Cloud billing',
        winner: 'kreathief',
      },
    ],
    chooseKreathiefIf: [
      'You want best-in-class model variety (NB3 + Recraft SVG + FLUX) inside one clean canvas.',
      'You want full source portability (SVG, PSD, 300 DPI PDF) without Adobe subscription penalties.',
    ],
    chooseCompetitorIf: ['Your organization mandates syncing assets exclusively via Adobe Creative Cloud Libraries.'],
    faqs: [
      {
        question: 'How does Kreathief handle commercial rights compared to Adobe Express?',
        answer:
          'Every image, SVG, and print layout you generate or export in Kreathief belongs 100% to you with full commercial rights across Starter, Pro, and Team plans.',
      },
    ],
    relatedSlugs: ['kreathief-vs-canva', 'kreathief-vs-kittl', 'kreathief-vs-photopea'],
  },
];

export function resolveStyleSeoPage(slug: string | undefined): StyleSeoPage | undefined {
  if (!slug) {
    return undefined;
  }
  const norm = slug.trim().toLowerCase();
  return (
    STYLE_SEO_PAGES.find((s) => s.slug === norm || s.styleId.toLowerCase() === norm) ||
    STYLE_SEO_PAGES.find((s) => toStyleKebabSlug(s.styleId) === norm)
  );
}

export function resolveSizeSeoPage(slug: string | undefined): CanvasSizeSeoPage | undefined {
  if (!slug) {
    return undefined;
  }
  const norm = slug.trim().toLowerCase();
  return SIZE_SEO_PAGES.find((s) => s.slug === norm || s.id.toLowerCase() === norm);
}

export function resolveCompareSeoPage(slug: string | undefined): ComparisonSeoPage | undefined {
  if (!slug) {
    return undefined;
  }
  const norm = slug.trim().toLowerCase();
  return COMPARE_SEO_PAGES.find((c) => c.slug === norm);
}
