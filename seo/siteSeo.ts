/**
 * Site-wide SEO configuration (lightweight, safe to import at runtime).
 *
 * The apex domain kreathief.com redirects to www, so every canonical, og:url and sitemap entry
 * must use the www origin; pointing canonicals at a redirecting URL tells Google to ignore them.
 */

export const SITE_ORIGIN = 'https://www.kreathief.com';
export const SITE_NAME = 'Kreathief';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-image.png`;

export interface StaticPageSeo {
  path: string;
  title: string;
  description: string;
  h1: string;
  intro: string[];
}

export const STATIC_PAGE_SEO: StaticPageSeo[] = [
  {
    path: '/',
    title: 'Kreathief | AI Creative Design Software & Print Studio',
    description:
      'Design social campaigns, print flyers, 3D mockups and vector brand assets in your browser with an AI design director. Free to start; export SVG, PNG and 300 DPI PDF.',
    h1: 'AI Creative Design Software for Brand Campaigns, Social Graphics and Print Design',
    intro: [
      'Kreathief is a browser-based creative design studio that combines precision vector editing, auto-layout, 3D product mockups and an AI design director in one workspace. Designers, founders and marketing teams use it to produce social campaigns, print flyers, pitch visuals and brand assets without heavy desktop software.',
      'Unlike single-image generators that flatten artwork into uneditable pixels, Kreathief builds layered artboards with editable typography, vector paths and non-destructive image masks, then exports SVG, PNG, WebP and 300 DPI CMYK print PDFs.',
    ],
  },
  {
    path: '/tools',
    title: 'Free AI Creative Tools & Utilities Directory | Kreathief',
    description:
      'Explore free AI design tools: object eraser, background remover, 3D mockup generator, SVG vectorizer, smart resize, print design with CMYK PDF export, and more.',
    h1: 'Free AI Creative Tools for Design, Photo Editing and Print',
    intro: [
      'Every Kreathief tool runs in your browser and opens straight into the full editor, so you can remove a background, vectorize a logo, stage a product mockup or prepare a print-ready PDF without switching apps.',
    ],
  },
  {
    path: '/blog',
    title: 'Kreathief Blog: Design Trends, AI Workflows & Print Tutorials',
    description:
      'Practical guides on graphic design trends, AI image workflows, typography, brand kits, print production and CMYK proofing from the Kreathief team.',
    h1: 'Kreathief Blog: Design Trends, AI Workflows and Print Tutorials',
    intro: [
      'Guides and deep dives on graphic design trends, AI-assisted workflows, typography, brand systems and getting artwork ready for print.',
    ],
  },
  {
    path: '/design-styles',
    title: '68 Graphic Design Styles, Color Palettes & Font Pairings | Kreathief',
    description:
      'Browse 68 graphic design styles from Swiss Grid and Art Deco to 2027 Mixed Media and Risograph with palettes, font pairings and editable layered posters.',
    h1: '68 Graphic Design Styles With Palettes, Fonts and Editable Layouts',
    intro: [
      'Explore curated palettes, font pairings and art direction recipes across 68 design movements, each ready to open in Kreathief as an editable layered canvas.',
    ],
  },
  {
    path: '/sizes',
    title: 'Social Media, Video & 300 DPI Print Canvas Size Guide | Kreathief',
    description:
      'Exact pixel dimensions, safe zones and 3mm bleed guides for Instagram, TikTok, YouTube thumbnails, Avery 5160 labels, business cards and A4 flyers.',
    h1: 'Social Media and Commercial Print Size Specs',
    intro: [
      'Check exact dimensions, aspect ratios, bleed margins and social safe zones, then launch any pre-sized canvas in Kreathief Studio in one click.',
    ],
  },
  {
    path: '/compare',
    title: 'Compare Kreathief vs Canva, Kittl, Photopea & Adobe Express | Kreathief',
    description:
      'Side-by-side comparisons of Kreathief vs Canva, Kittl, Photopea and Adobe Express across editable AI layers, 300 DPI CMYK print PDFs and Brand Kits.',
    h1: 'How Kreathief Compares to Legacy Design Tools',
    intro: [
      'Compare Kreathief against popular browser design platforms across AI art direction, editable layer decomposition, ICC CMYK prepress and pricing.',
    ],
  },
  {
    path: '/node',
    title: 'Kreathief Node Engine | Visual AI Workflow Canvas',
    description:
      'Moodboard, chain AI workflows and combine multiple image models on a single infinite node canvas, then send results straight into the Kreathief editor.',
    h1: 'Kreathief Node Engine: One Infinite Workspace for AI Workflows',
    intro: [
      'The Node Engine lets you chain prompts, image models, upscalers and editing steps on an infinite canvas, so repeatable creative pipelines run with one click.',
    ],
  },
  {
    path: '/showcase',
    title: 'Product Showcase & Five-Chapter Film Demo | Kreathief',
    description:
      'Watch Kreathief build real campaigns live across 5 chapter films, an uninterrupted single-take demo, and downloadable MP4, PNG, and Lottie JSON exports.',
    h1: 'Watch Kreathief Build The Proof',
    intro: [
      'Real interface recordings, a single uninterrupted editing demo, and downloadable MP4, Storyboard PNG, and Lottie JSON files exported directly from Kreathief.',
    ],
  },
  {
    path: '/pricing',
    title: 'Pricing — Free Starter, Studio Pro & Team Plans | Kreathief',
    description:
      'Every core design and export tool free forever with 50 AI credits/mo, zero watermarks, transparent PNG, SVG, PSD, and 300 DPI CMYK PDF exports.',
    h1: 'Simple, Transparent Pricing',
    intro: [
      'Unlimited canvas projects and zero-watermark exports on Starter forever. Upgrade to Studio Pro only when you want more monthly AI credits.',
    ],
  },
  {
    path: '/templates',
    title: 'Design Styles & Editable Templates | Kreathief',
    description:
      'Browse curated design styles, palettes, font pairings, and editable layered templates ready to open inside Kreathief Studio.',
    h1: 'Design Styles and Editable Templates',
    intro: [
      'Explore editable layouts across editorial, streetwear, fintech, church, nightlife, and print production formats.',
    ],
  },
  {
    path: '/about',
    title: 'About Kreathief | The Team Behind the AI Design Studio',
    description:
      'Kreathief is building a browser-based AI design studio for creators and marketing teams. Learn about our mission, founder and the principles behind the product.',
    h1: 'About Kreathief',
    intro: [
      'Kreathief was founded by Sulaiman Adebayo of Street Heart Technologies to give creators and growing brands studio-quality design tools that run in any browser.',
    ],
  },
  {
    path: '/privacy',
    title: 'Privacy Policy | Kreathief',
    description:
      'How Kreathief collects, uses and protects your data, including design files, uploads, account information and analytics, and how to exercise your privacy rights.',
    h1: 'Kreathief Privacy Policy',
    intro: ['This policy explains what data Kreathief collects, why we collect it and how you can control it.'],
  },
  {
    path: '/terms',
    title: 'Terms of Service | Kreathief',
    description:
      'The terms for using Kreathief, including account rules, acceptable use, subscriptions, and your full ownership and commercial rights to everything you create.',
    h1: 'Kreathief Terms of Service',
    intro: [
      'These terms govern your use of Kreathief. Designs and exports you create are yours, with full commercial rights.',
    ],
  },
  {
    path: '/security',
    title: 'Security at Kreathief | How We Protect Your Designs',
    description:
      'How Kreathief secures your account and design files: encryption in transit and at rest, access controls, private storage and responsible disclosure.',
    h1: 'Security at Kreathief',
    intro: ['An overview of the safeguards that protect your account, uploads and design files.'],
  },
  {
    path: '/contact',
    title: 'Contact Kreathief | Support, Sales & Partnerships',
    description:
      'Get in touch with the Kreathief team for product support, team and enterprise plans, partnerships or press enquiries.',
    h1: 'Contact Kreathief',
    intro: ['Reach the Kreathief team for support, sales, partnerships or press.'],
  },
  {
    path: '/help',
    title: 'Kreathief Help Center | Guides & Troubleshooting',
    description:
      'Step-by-step help for the Kreathief editor: getting started, AI generation, exports, print PDFs, brand kits, billing and account questions.',
    h1: 'Kreathief Help Center',
    intro: ['Answers and step-by-step guides for getting the most out of the Kreathief editor.'],
  },
  {
    path: '/changelog',
    title: 'Kreathief Changelog | New Features & Improvements',
    description:
      'Every new feature, improvement and fix shipped to Kreathief, from AI design agent upgrades to new export formats and editor tools.',
    h1: 'Kreathief Changelog',
    intro: ['A running log of features, improvements and fixes shipped to Kreathief.'],
  },
  {
    path: '/api',
    title: 'Kreathief API | Programmatic Design Generation',
    description:
      'Generate, edit and export layered designs programmatically with the Kreathief API, for automated campaign production and integrations.',
    h1: 'Kreathief API',
    intro: ['Automate layered design generation, editing and export with the Kreathief API.'],
  },
  {
    path: '/mcp',
    title: 'Kreathief MCP | Connect Claude, ChatGPT & AI Agents to Editable Design',
    description:
      'Connect Claude Opus 5.6, ChatGPT, Cursor, and n8n to Kreathief MCP (/api/mcp) with 29 tools and 14 slash skills for editable posters, 10x headline variants, carousels, and 450GSM mockups.',
    h1: 'Kreathief MCP: Editable Graphic Design for Claude, ChatGPT and AI Agents',
    intro: [
      'Connect Claude Opus 5.6, ChatGPT, Cursor, or n8n to Kreathief remote Streamable HTTP MCP server (/api/mcp) using 29 live design, headline multiplier, brand QA, carousel, and mockup tools.',
      'Every design opens directly inside Kreathief Studio with editable text, vector shapes, and 300 DPI CMYK export.',
    ],
  },
  {
    path: '/claude',
    title: 'Kreathief for Claude | Editable Graphic Design MCP Connector',
    description:
      'Connect Claude Opus 5.6, Claude Sonnet 5.6, and Claude Code directly to Kreathief Studio via Streamable HTTP MCP to build editable layered posters, carousels, and 450GSM mockups.',
    h1: 'Kreathief MCP for Claude Desktop, Claude Web and Claude Code',
    intro: [
      'Install Kreathief MCP in Claude in 10 seconds to generate real layered graphic design files, 10x ad headline variants, and print-ready posters.',
    ],
  },
  {
    path: '/chatgpt',
    title: 'Kreathief for ChatGPT | Editable Graphic Design MCP Connector',
    description:
      'Connect ChatGPT directly to Kreathief Studio via MCP (/api/mcp) to build editable layered ads, localized static campaigns, carousels, and 450GSM apparel mockups.',
    h1: 'Kreathief MCP Connector for ChatGPT',
    intro: ['Connect ChatGPT to Kreathief MCP to generate real editable design layers instead of flattened AI images.'],
  },
  {
    path: '/arena',
    title: 'Kreathief Design Arena | Blind AI Graphic Design Leaderboard',
    description:
      'Vote blind on real editable graphic design posters rendered inside Kreathief Studio. Live Elo leaderboard comparing Claude Opus 5.6, GPT-6.3 Astra, Sonnet 5.6, Gemini 2.5 Pro, and Mistral 5 Flash.',
    h1: 'Kreathief Design Arena: Blind Editable Graphic Design Model Leaderboard',
    intro: [
      'Compare frontier AI models on real editable graphic design layouts judged by blind community votes, AutoFA zero-overlap QA scores, cost per poster, and wall-clock speed.',
    ],
  },
  {
    path: '/benchmarks',
    title: 'Claude Opus 5.6 vs GPT-6.3 Astra Graphic Design Benchmarks | Kreathief',
    description:
      'Live GUI benchmark comparing Claude Opus 5.6 and GPT-6.3 Astra on real editable graphic design layouts inside Kreathief Studio with token costs and AutoFA QA scores.',
    h1: 'Claude Opus 5.6 vs GPT-6.3 Astra Live Graphic Design Benchmarks',
    intro: [
      'Live OpenRouter telemetry and AutoFA overlap QA scorecards comparing frontier models generating editable posters inside Kreathief Studio.',
    ],
  },
];

/** App surfaces that must never be indexed (they duplicate marketing pages or hold user content). */
export const NOINDEX_PATH_PREFIXES = [
  '/editor',
  '/dashboard',
  '/studio',
  '/auth',
  '/success',
  '/share/',
  '/r/',
  '/profile/',
];

export function normalizePath(pathname: string): string {
  const path = (pathname || '/').split(/[?#]/)[0] || '/';
  if (path.length > 1 && path.endsWith('/')) {
    return path.slice(0, -1);
  }
  return path;
}

export function canonicalUrl(pathname: string): string {
  const path = normalizePath(pathname);
  return path === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
}

/** Keep meta descriptions inside Google's snippet width, cutting at a word boundary. */
export function clampMetaDescription(text: string, max = 160): string {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= max) {
    return clean;
  }
  const cut = clean.slice(0, max - 3);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.-]+$/, '')}...`;
}

export function findStaticPageSeo(pathname: string): StaticPageSeo | undefined {
  const path = normalizePath(pathname);
  return STATIC_PAGE_SEO.find((page) => page.path === path);
}

export function isNoindexPath(pathname: string): boolean {
  const path = normalizePath(pathname);
  return NOINDEX_PATH_PREFIXES.some((prefix) =>
    prefix.endsWith('/') ? path.startsWith(prefix) : path === prefix || path.startsWith(`${prefix}/`)
  );
}
