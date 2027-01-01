import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icons } from '../../constants';
import { SEO } from '../SEO';
import {
  MARKETING_CARD_CLASS,
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
  MarketingShell,
  MarketingStudioProofStrip,
} from '../layout/MarketingShell';

type BuyerPersona = 'all' | 'dtc' | 'agency' | 'creator';
type HookChannel = 'dtc-ads' | 'agency-outreach' | 'x-linkedin' | 'short-video' | 'mcp-agent';

interface Trend2027Card {
  number: string;
  id: string;
  title: string;
  subtitle: string;
  personas: Exclude<BuyerPersona, 'all'>[];
  whyItConverts: string;
  kreathiefWorkflow: string;
  ctaLabel: string;
  ctaTo: string;
  accentBg: string;
  accentBorder: string;
  assets: Array<{ src: string; alt: string }>;
}

interface SalesHookItem {
  id: string;
  channel: HookChannel;
  label: string;
  audience: string;
  headline: string;
  copy: string;
}

const TRENDS_2027: Trend2027Card[] = [
  {
    number: '01',
    id: 'handmade-analog-craft',
    title: 'Handmade & Analog Human Craft',
    subtitle: 'Torn paper, masking tape, wax seals & tactile warmth',
    personas: ['dtc', 'agency', 'creator'],
    whyItConverts:
      'Shoppers scroll past smooth, plastic AI ads in under a second. Physical cues like torn deckle edges, painter tape, and wax seals signal real human care and stop thumb-scroll immediately.',
    kreathiefWorkflow:
      'Drop any of the 50 new Handmade & Analog Craft transparent cutouts (tapes, hollow Polaroids, wax seals, 35mm film strips) onto an editable canvas in one click.',
    ctaLabel: 'Open Analog Craft Studio',
    ctaTo: '/editor?tool=elements&q=analog',
    accentBg: 'from-amber-500/15 via-orange-500/10 to-transparent',
    accentBorder: 'border-amber-500/25',
    assets: [
      { src: '/images/studio-2026/nb3-27-analog-cream-masking-tape-long.webp', alt: 'Torn cream masking tape cutout' },
      { src: '/images/studio-2026/nb3-27-analog-crimson-wax-seal-star.webp', alt: 'Crimson red wax seal cutout' },
      {
        src: '/images/studio-2026/nb3-27-analog-classic-white-polaroid-frame.webp',
        alt: 'Hollow white Polaroid frame cutout',
      },
    ],
  },
  {
    number: '02',
    id: 'friendly-brand-mascots',
    title: 'Cute & Friendly Brand Mascots',
    subtitle: 'Character-led recall that outlives any single ad',
    personas: ['dtc', 'agency'],
    whyItConverts:
      'Products get copied overnight; characters build memory. Friendly brand mascots lift organic shares, packaging unboxing appeal, and repeat ad recognition across Meta, TikTok, and email.',
    kreathiefWorkflow:
      'Pick from 300+ transparent matte-vinyl 3D mascots across tech, food, fashion, and lifestyle, then drop them straight into 10-piece brand mockups and motion reels.',
    ctaLabel: 'Browse Free 3D Mascots',
    ctaTo: '/tools/free-3d-mascots',
    accentBg: 'from-blue-500/15 via-cyan-500/10 to-transparent',
    accentBorder: 'border-blue-500/25',
    assets: [
      { src: '/images/studio-2026/nb3-msc-shiba-coder.webp', alt: 'Shiba Coder 3D mascot' },
      { src: '/images/studio-2026/nb3-msc-cobalt-robot.webp', alt: 'Cobalt Robot 3D mascot' },
      { src: '/images/studio-2026/nb3-27-vint-retro-globe-mascot-peace.webp', alt: 'Retro Globe mascot' },
    ],
  },
  {
    number: '03',
    id: 'process-driven-design',
    title: 'Process-Driven Design ("Show Your Working")',
    subtitle: 'Visible grids, engineering paper, callouts & marker loops',
    personas: ['agency', 'dtc'],
    whyItConverts:
      'Showing annotations, circled benefits, graph paper, and transparent proof builds instant trust. High-performing DTC static ads increasingly look like founder notes and studio boards rather than glossy billboards.',
    kreathiefWorkflow:
      'Layer Swiss Editorial Grids, torn engineering graph paper, and transparent dry-brush marker circles over product photos while keeping every callout editable.',
    ctaLabel: 'Build Static Ad Batch',
    ctaTo: '/tools/static-ad-batch-generator',
    accentBg: 'from-emerald-500/15 via-teal-500/10 to-transparent',
    accentBorder: 'border-emerald-500/25',
    assets: [
      {
        src: '/images/studio-2026/nb3-27-analog-vintage-grid-graph-scrap.webp',
        alt: 'Torn engineering graph paper scrap',
      },
      {
        src: '/images/studio-2026/nb3-27-analog-riso-black-marker-circle.webp',
        alt: 'Dry-brush black marker highlight loop',
      },
      {
        src: '/images/studio-2026/nb3-27-analog-riso-cobalt-hand-arrow.webp',
        alt: 'Risograph cobalt hand-drawn arrow',
      },
    ],
  },
  {
    number: '04',
    id: 'real-physical-textures',
    title: 'Real Physical Textures',
    subtitle: 'Crumpled receipts, newsprint fibers, kraft tape & 35mm grain',
    personas: ['dtc', 'agency', 'creator'],
    whyItConverts:
      'Flat vector gradients blend together in social feeds. Real tactile grain, folded paper creases, and film-strip edges make digital campaigns feel physical — especially for apparel, coffee, skincare, and music drops.',
    kreathiefWorkflow:
      'Combine full-bleed film grain and tactile SVG overlays with crumpled paper ephemera and export print-ready 300 DPI CMYK PDFs or layered PSDs.',
    ctaLabel: 'Try 450GSM & Print Studio',
    ctaTo: '/tools/450gsm-hoodie-mockup',
    accentBg: 'from-stone-400/15 via-amber-400/10 to-transparent',
    accentBorder: 'border-white/20',
    assets: [
      {
        src: '/images/studio-2026/nb3-27-analog-folded-receipt-paper-strip.webp',
        alt: 'Crumpled thermal receipt paper cutout',
      },
      {
        src: '/images/studio-2026/nb3-27-analog-brown-kraft-paper-tape.webp',
        alt: 'Torn brown kraft packing tape cutout',
      },
      {
        src: '/images/studio-2026/nb3-27-analog-black-35mm-film-strip-frame.webp',
        alt: 'Transparent 35mm analog film strip cutout',
      },
    ],
  },
  {
    number: '05',
    id: 'surreal-scale-editorial',
    title: 'Surrealism & Unexpected Juxtaposition',
    subtitle: 'Apex wildlife, liquid opal objects & dreamlike scale',
    personas: ['dtc', 'creator', 'agency'],
    whyItConverts:
      'When every competitor runs the same white-studio product shot, surreal scale contrast (pairing a white Bengal tiger, floating liquid moon, or sculptural chrome piece with clean type) forces a double-take.',
    kreathiefWorkflow:
      'Composite from 1,660 transparent cutouts across 72 studio packs (Wild Mammals, Designer Interiors, Y2K Holographic, Liquid Chrome) with true type-behind-subject depth.',
    ctaLabel: 'Explore Surreal Cutouts',
    ctaTo: '/editor?tool=elements&q=surreal',
    accentBg: 'from-fuchsia-500/15 via-violet-500/10 to-transparent',
    accentBorder: 'border-fuchsia-500/25',
    assets: [
      { src: '/images/studio-2026/nb3-27-mammal-white-bengal-tiger.webp', alt: 'White Bengal tiger studio cutout' },
      { src: '/images/studio-2026/nb3-27-y2k-liquid-opal-crescent-moon.webp', alt: 'Liquid opal crescent moon cutout' },
      {
        src: '/images/studio-2026/nb3-27-chrome-spiked-chrome-studio-headphones.webp',
        alt: 'Spiked liquid chrome headphones cutout',
      },
    ],
  },
  {
    number: '06',
    id: 'custom-expressive-typography',
    title: 'Custom & Hand-Cut Typography',
    subtitle: 'Scissor-cut ransom letters, editorial serifs & 3D lettering',
    personas: ['agency', 'creator', 'dtc'],
    whyItConverts:
      'Default geometric sans-serifs make every brand look interchangeable. Expressive custom type — from hand-cut zine lettering to high-contrast editorial serifs — carries brand attitude even at 64px thumbnail size.',
    kreathiefWorkflow:
      'Mix Kreathief custom fonts, 3D lettering packs, scissor-cut magazine ransom cutouts, and automatic 64px thumbnail & contrast checks before export.',
    ctaLabel: 'Launch Typography & Cover Studio',
    ctaTo: '/editor?tool=templates',
    accentBg: 'from-rose-500/15 via-red-500/10 to-transparent',
    accentBorder: 'border-rose-500/25',
    assets: [
      {
        src: '/images/studio-2026/nb3-27-analog-ransom-cutout-letter-a.webp',
        alt: 'Hand-cut magazine ransom letter A',
      },
      {
        src: '/images/studio-2026/nb3-27-analog-ransom-cutout-ampersand.webp',
        alt: 'Hand-cut crimson paper ampersand',
      },
      {
        src: '/images/studio-2026/nb3-27-analog-ransom-cutout-exclamation.webp',
        alt: 'Hand-cut chartreuse exclamation mark',
      },
    ],
  },
  {
    number: '07',
    id: 'intentionally-imperfect-design',
    title: 'Intentionally Imperfect ("Anti-Slop") Design',
    subtitle: 'Misregistered riso ink, crooked stickers & unapologetic charm',
    personas: ['creator', 'dtc', 'agency'],
    whyItConverts:
      'Perfection now looks automated. Slight ink misregistration, crooked pushpins, and lo-fi riso doodles prove a human creative director stood behind the brand — winning Gen-Z, streetwear, and indie music audiences.',
    kreathiefWorkflow:
      'Combine optical-ink transparent riso doodles, rubber stamps, and punk safety pins on live movable layers — then animate them in Motion Studio.',
    ctaLabel: 'Try Anti-Slop Templates',
    ctaTo: '/editor?tool=elements&q=riso',
    accentBg: 'from-lime-500/15 via-emerald-500/10 to-transparent',
    accentBorder: 'border-lime-400/25',
    assets: [
      {
        src: '/images/studio-2026/nb3-27-analog-riso-red-smiley-doodle.webp',
        alt: 'Misregistered risograph smiley doodle',
      },
      {
        src: '/images/studio-2026/nb3-27-analog-red-ink-approved-rubber-stamp.webp',
        alt: 'Distressed red ORIGINAL rubber stamp',
      },
      {
        src: '/images/studio-2026/nb3-27-analog-silver-safety-pin-punk.webp',
        alt: 'Polished steel punk safety pin cutout',
      },
    ],
  },
];

const SALES_HOOKS: SalesHookItem[] = [
  {
    id: 'hook-dtc-1',
    channel: 'dtc-ads',
    label: 'Meta / TikTok Static Ad Angle',
    audience: 'DTC Apparel, Skincare & CPG Founders',
    headline: 'Your customers spot flat AI ads in 0.4 seconds. Give them tactile 2027 craft instead.',
    copy: 'Stop running sterile white-box templates that blend into every feed. Drop 1 product photo into Kreathief, add real torn masking tape, hand-drawn marker callouts, a brand mascot, and generate 12 editable ad angles ready for Meta, TikTok, and Shopify in minutes.',
  },
  {
    id: 'hook-dtc-2',
    channel: 'dtc-ads',
    label: 'Founder Email / Landing Hero Hook',
    audience: 'E-Commerce & Streetwear Brands',
    headline: 'One product photo -> 10 realistic mockups + 2027 editorial campaign — zero flat AI slop.',
    copy: 'Most AI generators trap your design inside one uneditable JPEG with broken text. Kreathief keeps every layer live: swap prices, move torn-paper tape, switch fonts, check 300 DPI print readiness, and export layered PSD, SVG, PNG, or motion reels.',
  },
  {
    id: 'hook-agency-1',
    channel: 'agency-outreach',
    label: 'Cold Email / DM to Performance Agencies',
    audience: 'Creative Directors & Paid Social Agencies',
    headline: 'Subject: 2027 anti-slop ad creative without 4-day Photoshop bottlenecks',
    copy: 'Hi [Name] — noticed your team ships a lot of Meta/TikTok creative for DTC clients. In 2027, raw analog craft (process notes, marker circles, torn paper, brand mascots) is outperforming glossy stock templates, but building editable variants manually eats designer hours. We built Kreathief with 1,660 transparent studio cutouts (including a new 50-piece Handmade & Analog pack), 12-angle static ad batches, and layered PSD export. Happy to send you a free agency workspace link to test on 1 client brief today.',
  },
  {
    id: 'hook-agency-2',
    channel: 'agency-outreach',
    label: 'Agency Retainer Expansion Pitch',
    audience: 'Design & Branding Studios',
    headline: 'Turn every logo or product shoot into a full 2027 visual ecosystem in one afternoon',
    copy: 'Use Kreathief as your Creative Director bench: AI handles the repetitive resizing, mockup staging, and background matting while your designers keep 100% control of typography, real textures, and brand taste — plus 300 DPI CMYK print PDFs when clients need packaging or merch.',
  },
  {
    id: 'hook-social-1',
    channel: 'x-linkedin',
    label: 'X / LinkedIn Viral Breakdown Post',
    audience: 'Founders, Designers & Marketers',
    headline: 'The 7 Design Trends of 2027 all have one thing in common: audiences are sick of AI slop.',
    copy: 'Look at what is winning in 2027:\n1. Handmade & analog craft (masking tape, torn paper, wax seals)\n2. Friendly brand mascots\n3. Process-driven "show your working" layouts\n4. Real physical textures\n5. Surrealism\n6. Custom & hand-cut typography\n7. Intentionally imperfect riso design\n\nGeneric AI image generators fail all 7 because they flatten everything into glossy plastic.\n\nWe just shipped 50 real-looking Handmade & Analog transparent cutouts (hollow Polaroids, 35mm film strips, optical-ink riso doodles, wax seals) inside Kreathief — bringing the library to 1,660 transparent cutouts across 72 packs, 100% editable on canvas.\n\nSee the full 2027 playbook: https://www.kreathief.com/trends-2027',
  },
  {
    id: 'hook-video-1',
    channel: 'short-video',
    label: '30-Second TikTok / Reels Creator Script',
    audience: 'Designers, Music Artists & Brand Owners',
    headline: 'Hook (0-3s): "Stop posting flat AI designs that scream \'nobody cared\'."',
    copy: '[0-3s] Show a boring generic AI poster on screen, then rip/swipe it away.\n[3-12s] "In 2027, handmade analog craft wins. Watch this:" Drop a product or artist cutout onto Kreathief, slap a hollow white Polaroid frame + torn cream masking tape + a red wax seal + a dry-brush marker circle around the headline.\n[12-22s] Show the live editable layers moving smoothly and run the 1-click Cover / Print check.\n[22-30s] "AI speed, human taste — every layer editable. Link in bio to grab all 50 analog cutouts free in Kreathief."',
  },
  {
    id: 'hook-mcp-1',
    channel: 'mcp-agent',
    label: 'Claude / ChatGPT MCP Workflow Prompt',
    audience: 'AI-Native Builders & Growth Engineers',
    headline: 'Trigger a 2027 Anti-Slop Campaign Directly from Claude Code or ChatGPT',
    copy: 'Connect to https://www.kreathief.com/api/mcp, call search_3d_cutouts with query "analog masking tape polaroid wax seal", create a 1080x1350 DTC launch poster for [Product Name] using process-driven typography and torn paper cutouts, run critique_design and auto_fix_layout, then return the editable Kreathief Studio link.',
  },
];

const HOOK_TABS: Array<{ id: HookChannel; label: string }> = [
  { id: 'dtc-ads', label: 'DTC Ad Hooks' },
  { id: 'agency-outreach', label: 'Agency Outreach' },
  { id: 'x-linkedin', label: 'X / LinkedIn Post' },
  { id: 'short-video', label: '30s Reels Script' },
  { id: 'mcp-agent', label: 'Claude / ChatGPT MCP' },
];

export const Trends2027LandingPage: React.FC = () => {
  const [persona, setPersona] = useState<BuyerPersona>('all');
  const [hookTab, setHookTab] = useState<HookChannel>('dtc-ads');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleTrends = useMemo(() => {
    if (persona === 'all') {
      return TRENDS_2027;
    }
    return TRENDS_2027.filter((t) => t.personas.includes(persona));
  }, [persona]);

  const visibleHooks = useMemo(() => SALES_HOOKS.filter((h) => h.channel === hookTab), [hookTab]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
    } catch {
      // Clipboard blocked in restricted environments
    }
  };

  return (
    <MarketingShell activeSection="blog">
      <SEO
        title="2027 Design Trends Playbook for Agencies & DTC Brands — Beat AI Slop | Kreathief"
        description="Turn the Top 7 Design Trends of 2027 — handmade analog craft, brand mascots, process-driven layouts, real textures, surrealism, custom typography, and anti-slop design — into editable campaigns in Kreathief."
        url="https://www.kreathief.com/trends-2027"
      />

      <main className="relative overflow-hidden">
        {/* Ambient Studio Lighting */}
        <div
          className="pointer-events-none absolute top-[-140px] left-1/2 -translate-x-1/2 w-[920px] h-[520px] rounded-full opacity-35 blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(234,88,12,0.45) 0%, rgba(168,85,247,0.22) 50%, rgba(9,9,11,0) 75%)',
          }}
        />

        {/* Hero Section */}
        <section className="relative max-w-6xl mx-auto px-5 sm:px-8 pt-16 sm:pt-24 pb-14 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-mono uppercase tracking-[0.16em] text-amber-200 mb-6">
            <span>2027 Creative Director Report</span>
            <span className="text-zinc-500">/</span>
            <span>Agencies & DTC Brands</span>
          </div>

          <h1 className="font-display text-4xl sm:text-6xl lg:text-[68px] font-black tracking-tight text-white leading-[1.03] max-w-4xl mx-auto">
            Beat AI Slop in 2027.
            <span className="block mt-2 bg-gradient-to-r from-amber-200 via-white to-orange-300 bg-clip-text text-transparent">
              Ship Human Craft at AI Speed.
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-zinc-300 max-w-2xl mx-auto leading-relaxed">
            In 2027, smooth plastic AI renders lose attention. The seven visual movements winning commercial campaigns —
            handmade analog craft, friendly mascots, visible process, real textures, surrealism, custom typography, and
            intentional imperfection — all require <strong className="text-white">live editable layers</strong>.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link to="/editor" className={MARKETING_PRIMARY_CTA_CLASS}>
              <span>Open Editable Studio Free</span>
              <Icons.ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/blog/top-7-design-trends-2027-beat-ai-slop-dtc-agencies"
              className={MARKETING_SECONDARY_CTA_CLASS}
            >
              <span>Read the Full 2027 Guide</span>
            </Link>
            <Link to="/mcp" className={MARKETING_SECONDARY_CTA_CLASS}>
              <span>Connect Claude / ChatGPT MCP</span>
            </Link>
          </div>

          {/* Real Verified Library Counters (Zero Invented Metrics) */}
          <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto">
            {[
              { value: '1,660', label: 'Transparent Studio Cutouts (72 Packs)' },
              { value: '50', label: 'New Handmade & Analog Craft Assets' },
              { value: '300+', label: 'Matte-Vinyl 3D Brand Mascots' },
              { value: '300 DPI', label: 'CMYK Print PDF, SVG & Layered PSD' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-white/[0.03] border border-white/10 px-4 py-4 text-left">
                <div className="font-display text-2xl sm:text-3xl font-black text-white">{stat.value}</div>
                <div className="text-xs text-zinc-400 mt-1 leading-snug">{stat.label}</div>
              </div>
            ))}
          </div>

          <MarketingStudioProofStrip className="mt-8" />
        </section>

        {/* Interactive 7 Trends Showcase */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-amber-300">
                The 7 Shifts Defining 2027 Visual Culture
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-black text-white mt-2">
                Every 2027 Trend, Built Ready to Edit
              </h2>
            </div>

            {/* Persona Filter */}
            <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/10">
              {(
                [
                  { id: 'all', label: 'All 7 Trends' },
                  { id: 'dtc', label: 'DTC Brands' },
                  { id: 'agency', label: 'Agencies' },
                  { id: 'creator', label: 'Music & Creators' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPersona(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    persona === tab.id ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {visibleTrends.map((trend) => (
              <article
                key={trend.id}
                className={`${MARKETING_CARD_CLASS} overflow-hidden flex flex-col justify-between p-6 sm:p-7 relative`}
              >
                <div
                  className={`pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b ${trend.accentBg}`}
                />
                <div className="relative space-y-5">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-zinc-400">
                        Trend {trend.number} / 07
                      </span>
                      <h3 className="font-display text-xl sm:text-2xl font-black text-white mt-1">{trend.title}</h3>
                      <p className="text-xs sm:text-sm text-zinc-300 mt-1">{trend.subtitle}</p>
                    </div>
                  </div>

                  {/* Live Asset Strip (Real On-Disk Transparent WebPs) */}
                  <div className={`grid grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[#08090D] border ${trend.accentBorder}`}>
                    {trend.assets.map((asset) => (
                      <div
                        key={asset.src}
                        className="aspect-square rounded-xl bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.08),rgba(255,255,255,0.02))] border border-white/[0.06] flex items-center justify-center p-2.5 overflow-hidden"
                      >
                        <img
                          src={asset.src}
                          alt={asset.alt}
                          loading="lazy"
                          className="w-full h-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Commercial Rationale & Kreathief Execution */}
                  <div className="space-y-3 text-xs sm:text-sm leading-relaxed">
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300 block mb-1">
                        Why It Wins Commercial Attention
                      </span>
                      <p className="text-zinc-300">{trend.whyItConverts}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-300 block mb-1">
                        Ship It Inside Kreathief
                      </span>
                      <p className="text-zinc-200">{trend.kreathiefWorkflow}</p>
                    </div>
                  </div>
                </div>

                <div className="relative pt-5 mt-5 border-t border-white/10 flex items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {trend.personas.map((p) => (
                      <span
                        key={p}
                        className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-mono uppercase text-zinc-300"
                      >
                        {p === 'dtc' ? 'DTC' : p === 'agency' ? 'Agency' : 'Creator'}
                      </span>
                    ))}
                  </div>
                  <Link
                    to={trend.ctaTo}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-white hover:text-amber-200 transition-colors"
                  >
                    <span>{trend.ctaLabel}</span>
                    <Icons.ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Honest Structural Comparison for Agency & DTC Decision Makers */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-14">
          <div className={`${MARKETING_CARD_CLASS} p-6 sm:p-10`}>
            <div className="max-w-2xl mb-8">
              <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-400">
                Why Creative Directors Switch
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-white mt-2">
                AI Handles the Manual Craft. Your Team Holds the Taste.
              </h2>
              <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
                Flat AI generators trap copy and elements inside dead JPEGs. Kreathief gives DTC teams and agencies an
                editable production canvas where every cutout, font, tape strip, and export format stays under human
                direction.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/15 text-zinc-400 font-mono text-[11px] uppercase tracking-wider">
                    <th className="py-3 pr-4">2027 Production Need</th>
                    <th className="py-3 px-4">Flat AI Image Generators</th>
                    <th className="py-3 px-4">Basic Social Templates</th>
                    <th className="py-3 pl-4 text-white">Kreathief Studio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-zinc-300">
                  <tr>
                    <td className="py-3.5 pr-4 font-semibold text-white">Analog Craft & Transparent Cutouts</td>
                    <td className="py-3.5 px-4 text-zinc-400">Baked into flat pixels; garbled details</td>
                    <td className="py-3.5 px-4 text-zinc-400">Flat clipart stickers</td>
                    <td className="py-3.5 pl-4 text-emerald-300 font-semibold">
                      1,660 transparent cutouts (hollow Polaroids, wax seals, mascots, riso ink)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-semibold text-white">Post-Generation Editability</td>
                    <td className="py-3.5 px-4 text-zinc-400">Re-prompt and hope</td>
                    <td className="py-3.5 px-4 text-zinc-300">Editable text, weak print/PSD</td>
                    <td className="py-3.5 pl-4 text-emerald-300 font-semibold">
                      Live editable layers + multi-layer PSD & SVG export
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-semibold text-white">Commercial Print & Streaming Specs</td>
                    <td className="py-3.5 px-4 text-zinc-400">RGB 72 DPI JPEGs</td>
                    <td className="py-3.5 px-4 text-zinc-400">Limited CMYK proofing</td>
                    <td className="py-3.5 pl-4 text-emerald-300 font-semibold">
                      300 DPI FOGRA39 CMYK PDF + 3000x3000 Cover Check
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3.5 pr-4 font-semibold text-white">AI Agent & Automation Ready</td>
                    <td className="py-3.5 px-4 text-zinc-400">Closed web box</td>
                    <td className="py-3.5 px-4 text-zinc-400">Manual point-and-click only</td>
                    <td className="py-3.5 pl-4 text-emerald-300 font-semibold">
                      Live MCP Server for Claude, ChatGPT, Cursor & Codex
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Ready-to-Use Sales Hooks & Outreach Vault */}
        <section className="max-w-6xl mx-auto px-5 sm:px-8 py-12" id="sales-hooks">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-amber-300">
                Copy-Ready Distribution & Sales Kit
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-black text-white mt-2">
                2027 Sales Hooks & Outreach Scripts
              </h2>
              <p className="text-sm text-zinc-400 mt-1.5 max-w-2xl">
                Ready-to-deploy hooks built around the 7 trends for DTC paid social, agency outbound, X/LinkedIn posts,
                short-form video creators, and Claude/ChatGPT MCP demos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            {HOOK_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHookTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  hookTab === tab.id
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleHooks.map((hook) => {
              const fullText = `${hook.headline}\n\n${hook.copy}`;
              const isCopied = copiedId === hook.id;
              return (
                <div key={hook.id} className={`${MARKETING_CARD_CLASS} p-6 flex flex-col justify-between gap-4`}>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-white/[0.07] border border-white/10 text-[10px] font-mono uppercase tracking-wider text-amber-200">
                        {hook.label}
                      </span>
                      <span className="text-[11px] text-zinc-400">{hook.audience}</span>
                    </div>
                    <h3 className="text-base font-bold text-white leading-snug">{hook.headline}</h3>
                    <p className="text-xs sm:text-sm text-zinc-300 whitespace-pre-line leading-relaxed bg-black/30 rounded-xl p-4 border border-white/[0.06]">
                      {hook.copy}
                    </p>
                  </div>
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => void handleCopy(hook.id, fullText)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition-colors"
                    >
                      {isCopied ? (
                        <Icons.Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Icons.Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{isCopied ? 'Copied to Clipboard' : 'Copy Hook'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Final Conversion Banner */}
        <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-8 pb-20">
          <div className="rounded-[28px] p-8 sm:p-12 bg-gradient-to-br from-[#19141C] via-[#101118] to-[#0B0C10] border border-white/15 text-center space-y-5 shadow-2xl">
            <h2 className="font-display text-2xl sm:text-4xl font-black text-white">
              Ready to Turn One Product Photo Into a 2027 Campaign?
            </h2>
            <p className="text-sm sm:text-base text-zinc-300 max-w-xl mx-auto leading-relaxed">
              Start free in your browser with 1,660 transparent cutouts, 50 new Handmade & Analog craft assets, 20 Album
              Art templates, and full commercial export.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <Link to="/editor" className={MARKETING_PRIMARY_CTA_CLASS}>
                <span>Start Creating Free</span>
                <Icons.ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/pricing" className={MARKETING_SECONDARY_CTA_CLASS}>
                <span>View Agency & Pro Plans</span>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </MarketingShell>
  );
};

export default Trends2027LandingPage;
