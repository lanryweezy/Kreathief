import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { SEO } from '../SEO';
import { Icons } from '../../constants';
import { STYLE_CATEGORIES, type StyleCategory } from '../../services/designStyleDatabase';
import {
  COMPARE_SEO_PAGES,
  SIZE_SEO_PAGES,
  STYLE_SEO_PAGES,
  resolveCompareSeoPage,
  resolveSizeSeoPage,
  resolveStyleSeoPage,
} from '../../data/programmaticSeoData';
import { SITE_ORIGIN } from '../../seo/siteSeo';
import {
  MarketingShell,
  MarketingStudioProofStrip,
  MARKETING_CARD_CLASS,
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
} from '../layout/MarketingShell';
import { OptimizedPicture } from '../ui/OptimizedPicture';

interface ProgrammaticSeoPageProps {
  section: 'styles' | 'sizes' | 'compare';
}

const StylesDirectoryView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STYLE_SEO_PAGES.filter((s) => {
      if (activeCategory !== 'all' && s.category !== activeCategory) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        s.name.toLowerCase().includes(q) ||
        s.tagline.toLowerCase().includes(q) ||
        s.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [query, activeCategory]);

  return (
    <MarketingShell
      activeSection="styles"
      ctaLabel="Launch Studio"
      heroBackdrop="/images/hero_slide_6.webp"
      finalCtaTitle="Turn any style movement"
      finalCtaAccent="into an editable poster."
      finalCtaSubtitle="Apply any of 68 curated color systems and font pairings directly onto live vector and typography layers."
      finalCtaLabel="Open Style Studio"
    >
      <SEO
        title="68 Graphic Design Styles, Color Palettes & Font Pairings | Kreathief"
        description="Browse 68 graphic design styles from Swiss Grid and Art Deco to 2027 Mixed Media and Risograph. Copy color palettes, font pairings, and launch editable layered posters free."
        url={`${SITE_ORIGIN}/design-styles`}
      />
      <main className="max-w-7xl mx-auto px-6 pt-10 pb-24 sm:pt-14 sm:pb-32">
        <div className="max-w-3xl mb-12">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-bold tracking-[0.18em] uppercase text-zinc-200 mb-5">
            Style Encyclopedia · {STYLE_SEO_PAGES.length} Movements
          </span>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300 mb-5">
            68 Graphic Design Styles With Palettes, Fonts &amp; Editable Layouts
          </h1>
          <p className="text-zinc-300 text-base sm:text-lg leading-relaxed">
            Explore curated color tokens, font pairings, and art direction recipes across every movement. Click any
            style to inspect its tokens and launch an editable layered artboard in Kreathief.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-3 mb-10">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search styles (Swiss, Risograph, Cybercore, Editorial...)"
            aria-label="Search design styles"
            className="flex-1 bg-[#0e0e16] border border-white/15 focus:border-white/40 rounded-full px-5 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none"
          />
          <select
            value={activeCategory}
            onChange={(e) => setActiveCategory(e.target.value)}
            aria-label="Filter by style category"
            className="bg-[#0e0e16] border border-white/15 rounded-full px-5 py-3 text-sm text-white focus:outline-none focus:border-white/40"
          >
            <option value="all">All Categories ({STYLE_SEO_PAGES.length})</option>
            {(Object.keys(STYLE_CATEGORIES) as StyleCategory[]).map((catKey) => (
              <option key={catKey} value={catKey}>
                {STYLE_CATEGORIES[catKey].name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((style) => (
            <Link
              key={style.slug}
              to={`/design-styles/${style.slug}`}
              className={`${MARKETING_CARD_CLASS} group p-6 hover:-translate-y-1 flex flex-col justify-between gap-4`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                    {style.categoryName}
                  </span>
                  <div className="flex items-center gap-1">
                    {[style.palette.background, style.palette.primary, style.palette.accent].map((hex, i) => (
                      <span
                        key={`${style.slug}-c-${i}`}
                        className="w-3.5 h-3.5 rounded-full border border-white/25"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <h2 className="text-xl font-bold tracking-tight text-white mb-1.5">{style.name}</h2>
                <p className="text-xs sm:text-sm text-zinc-400 line-clamp-2 leading-relaxed">{style.tagline}</p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-white/10 text-xs text-zinc-400">
                <span className="truncate font-mono">{style.typography.headlineFont}</span>
                <span className="text-white font-bold inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform shrink-0">
                  <span>Inspect</span>
                  <Icons.ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </MarketingShell>
  );
};

const StyleDetailView: React.FC<{ slug: string }> = ({ slug }) => {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const page = resolveStyleSeoPage(slug);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!page) {
    return (
      <MarketingShell activeSection="styles">
        <main className="max-w-3xl mx-auto px-6 py-28 text-center">
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-5">Design Style Not Found</h1>
          <Link to="/design-styles" className={MARKETING_PRIMARY_CTA_CLASS}>
            Browse All 68 Styles
          </Link>
        </main>
      </MarketingShell>
    );
  }

  const swatches = [
    { label: 'Primary', hex: page.palette.primary },
    { label: 'Secondary', hex: page.palette.secondary },
    { label: 'Accent', hex: page.palette.accent },
    { label: 'Background', hex: page.palette.background },
    { label: 'Surface', hex: page.palette.surface },
    { label: 'Text', hex: page.palette.text },
  ];

  const handleCopyHex = (hex: string) => {
    navigator.clipboard?.writeText(hex).catch(() => {});
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1200);
  };

  const editorHref = `/editor?style=${encodeURIComponent(page.styleId)}&prompt=${encodeURIComponent(page.starterPrompt)}`;

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };

  return (
    <MarketingShell
      activeSection="styles"
      ctaLabel="Launch Studio"
      ctaHref={editorHref}
      heroBackdrop="/images/hero_slide_6.webp"
      finalCtaTitle={`Design in ${page.name}`}
      finalCtaAccent="inside Kreathief."
      finalCtaSubtitle={page.tagline}
      finalCtaLabel={`Launch ${page.name} Artboard`}
    >
      <SEO
        title={page.metaTitle}
        description={page.metaDescription}
        url={`${SITE_ORIGIN}/design-styles/${page.slug}`}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>
      <main className="max-w-6xl mx-auto px-6 pt-8 pb-24 sm:pt-12 sm:pb-32 space-y-16">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
          <Link to="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link to="/design-styles" className="hover:text-white transition-colors">
            Design Styles
          </Link>
          <span>/</span>
          <span className="text-zinc-200">{page.name}</span>
        </nav>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-200">
              {page.categoryName} · {page.era}
            </span>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300">
              {page.h1}
            </h1>
            <p className="text-zinc-300 text-base sm:text-lg leading-relaxed">{page.description}</p>
            <div className="flex flex-wrap gap-3.5 pt-2">
              <Link to={editorHref} className={MARKETING_PRIMARY_CTA_CLASS}>
                <Icons.Sparkles className="w-4 h-4" />
                <span>Design in {page.name}</span>
              </Link>
              <Link to="/design-styles" className={MARKETING_SECONDARY_CTA_CLASS}>
                Browse All Styles
              </Link>
            </div>
          </div>

          <div
            className="lg:col-span-5 rounded-[28px] border border-white/20 p-7 shadow-[0_32px_90px_rgba(0,0,0,0.7)] flex flex-col justify-between min-h-[320px]"
            style={{ backgroundColor: page.palette.background, color: page.palette.text }}
          >
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-widest opacity-85">
              <span>{page.categoryName || page.name}</span>
              <span
                className="px-2.5 py-1 rounded-full font-bold"
                style={{ backgroundColor: page.palette.accent, color: page.palette.background }}
              >
                TOKEN PREVIEW
              </span>
            </div>
            <div className="my-7">
              <div
                className="text-3xl sm:text-4xl font-black leading-tight mb-2.5"
                style={{ fontFamily: page.typography.headlineFont }}
              >
                {page.name} Studio
              </div>
              <p className="text-sm opacity-85 leading-relaxed" style={{ fontFamily: page.typography.bodyFont }}>
                {page.tagline}
              </p>
            </div>
            <div className="flex items-center justify-between text-xs pt-4 border-t border-white/15 font-mono">
              <span>Display: {page.typography.headlineFont}</span>
              <span>Body: {page.typography.bodyFont}</span>
            </div>
          </div>
        </section>

        <section className="space-y-5">
          <h2 className="text-2xl font-black tracking-tight text-white">Color Tokens (Click to Copy Hex)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3.5">
            {swatches.map((sw) => (
              <button
                key={sw.label}
                type="button"
                onClick={() => handleCopyHex(sw.hex)}
                className="p-3.5 rounded-2xl bg-[#0e0e16]/90 border border-white/10 hover:border-white/30 text-left transition-all hover:-translate-y-0.5"
              >
                <div className="h-14 rounded-xl border border-white/15 mb-2.5" style={{ backgroundColor: sw.hex }} />
                <div className="text-[11px] font-semibold text-zinc-400">{sw.label}</div>
                <div className="text-xs font-mono font-bold text-white">
                  {copiedHex === sw.hex ? 'Copied' : sw.hex.toUpperCase()}
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className={`${MARKETING_CARD_CLASS} p-7 space-y-4`}>
            <h2 className="text-xl font-black tracking-tight text-white">Art Direction Recipe</h2>
            <ul className="space-y-2.5 text-sm text-zinc-300 list-disc pl-5 leading-relaxed">
              {page.recipe.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          </div>
          <div className={`${MARKETING_CARD_CLASS} p-7 space-y-4`}>
            <h2 className="text-xl font-black tracking-tight text-white">Typography &amp; Best Use Cases</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Headline: <strong className="text-white">{page.typography.headlineFont}</strong> · Body:{' '}
              <strong className="text-white">{page.typography.bodyFont}</strong> · Accent:{' '}
              <strong className="text-white">{page.typography.accentFont}</strong>
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {page.bestFor.map((use) => (
                <span
                  key={use}
                  className="px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/10 text-xs font-semibold text-zinc-200"
                >
                  {use}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-5">
          <h2 className="text-2xl font-black tracking-tight text-white">Frequently Asked Questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {page.faqs.map((faq) => (
              <div key={faq.question} className={`${MARKETING_CARD_CLASS} p-6 space-y-2.5`}>
                <h3 className="text-sm font-bold text-white">{faq.question}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>

        {page.relatedSlugs.length > 0 && (
          <section className="space-y-5 pt-4 border-t border-white/10">
            <h2 className="text-2xl font-black tracking-tight text-white">Related {page.categoryName} Styles</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {page.relatedSlugs.map((relSlug) => {
                const rel = resolveStyleSeoPage(relSlug);
                if (!rel) {
                  return null;
                }
                return (
                  <Link
                    key={rel.slug}
                    to={`/design-styles/${rel.slug}`}
                    className={`${MARKETING_CARD_CLASS} p-5 hover:-translate-y-0.5`}
                  >
                    <div className="text-sm font-bold text-white">{rel.name}</div>
                    <div className="text-[11px] font-mono text-zinc-400 truncate mt-1.5">
                      {rel.typography.headlineFont}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </MarketingShell>
  );
};

const SizesDirectoryView: React.FC = () => {
  const [category, setCategory] = useState<'All' | 'Social' | 'Video' | 'Print' | 'Digital'>('All');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const filtered = useMemo(
    () => (category === 'All' ? SIZE_SEO_PAGES : SIZE_SEO_PAGES.filter((s) => s.category === category)),
    [category]
  );

  return (
    <MarketingShell
      activeSection="sizes"
      ctaLabel="Launch Studio"
      heroBackdrop="/images/hero_slide_1.webp"
      finalCtaTitle="Exact pixel specs,"
      finalCtaAccent="ready in one click."
      finalCtaSubtitle="Open any social, video, or 300 DPI print format with safe zones and bleed marks pre-configured."
      finalCtaLabel="Open Canvas Picker"
    >
      <SEO
        title="Social Media, Video & 300 DPI Print Canvas Size Guide | Kreathief"
        description="Exact pixel dimensions, safe zones, and 3mm bleed guides for Instagram, TikTok, YouTube thumbnails, Avery 5160 labels, business cards, and A4 print flyers."
        url={`${SITE_ORIGIN}/sizes`}
      />
      <main className="max-w-7xl mx-auto px-6 pt-10 pb-24 sm:pt-14 sm:pb-32">
        <div className="max-w-3xl mb-10">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-200 mb-5">
            Format &amp; Print Specs
          </span>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300 mb-5">
            Social Media &amp; Commercial Print Size Specs
          </h1>
          <p className="text-zinc-300 text-base sm:text-lg leading-relaxed">
            Every format includes exact pixel dimensions, safe-zone margins, DPI guidelines, and a 1-click pre-sized
            canvas inside Kreathief Studio.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 mb-10">
          {(['All', 'Social', 'Video', 'Print', 'Digital'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
                category === cat
                  ? 'bg-white text-black border-white'
                  : 'bg-[#0e0e16] text-zinc-300 border-white/10 hover:border-white/30 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((sz) => (
            <Link
              key={sz.slug}
              to={`/sizes/${sz.slug}`}
              className={`${MARKETING_CARD_CLASS} group p-6 hover:-translate-y-1 flex flex-col justify-between gap-4`}
            >
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 mb-2.5">
                  <span>{sz.category.toUpperCase()}</span>
                  <span>
                    {sz.aspectRatio} · {sz.dpi} DPI
                  </span>
                </div>
                <h2 className="text-xl font-bold tracking-tight text-white mb-1">{sz.name}</h2>
                <p className="text-xs font-mono text-zinc-300">
                  {sz.width} x {sz.height} px
                </p>
              </div>
              <div className="pt-4 border-t border-white/10 text-xs font-bold text-white flex items-center justify-between">
                <span>Open Size Spec</span>
                <Icons.ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </main>
    </MarketingShell>
  );
};

const SizeDetailView: React.FC<{ slug: string }> = ({ slug }) => {
  const page = resolveSizeSeoPage(slug);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!page) {
    return (
      <MarketingShell activeSection="sizes">
        <main className="max-w-3xl mx-auto px-6 py-28 text-center">
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-5">Canvas Size Not Found</h1>
          <Link to="/sizes" className={MARKETING_PRIMARY_CTA_CLASS}>
            View All Sizes
          </Link>
        </main>
      </MarketingShell>
    );
  }

  const editorHref = `/editor?w=${page.width}&h=${page.height}&name=${encodeURIComponent(page.name)}`;
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };

  return (
    <MarketingShell
      activeSection="sizes"
      ctaLabel="Launch Studio"
      ctaHref={editorHref}
      heroBackdrop="/images/hero_slide_1.webp"
      finalCtaTitle={`Design your ${page.name}`}
      finalCtaAccent="at exact print spec."
      finalCtaSubtitle={`Pre-sized ${page.width} x ${page.height} px artboard at ${page.dpi} DPI with zero-watermark exports.`}
      finalCtaLabel={`Open ${page.width} x ${page.height} Canvas`}
    >
      <SEO title={page.metaTitle} description={page.metaDescription} url={`${SITE_ORIGIN}/sizes/${page.slug}`} />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>
      <main className="max-w-6xl mx-auto px-6 pt-8 pb-24 sm:pt-12 sm:pb-32 space-y-14">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
          <Link to="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link to="/sizes" className="hover:text-white transition-colors">
            Canvas Sizes
          </Link>
          <span>/</span>
          <span className="text-zinc-200">{page.name}</span>
        </nav>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-200">
              {page.category} Format · {page.dpi} DPI
            </span>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300">
              {page.h1}
            </h1>
            <p className="text-zinc-300 text-base sm:text-lg leading-relaxed">{page.summary}</p>
            <div className="flex flex-wrap gap-3.5 pt-1">
              <Link to={editorHref} className={MARKETING_PRIMARY_CTA_CLASS}>
                <Icons.Maximize className="w-4 h-4" />
                <span>
                  Open {page.width} x {page.height} Canvas
                </span>
              </Link>
              <Link to="/sizes" className={MARKETING_SECONDARY_CTA_CLASS}>
                All Size Specs
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 p-8 rounded-[28px] bg-[#0e0e16]/90 border border-white/15 shadow-[0_30px_80px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center min-h-[300px]">
            <div
              className="max-w-full max-h-56 border-2 border-dashed border-amber-400/60 p-3 flex items-center justify-center bg-[#08080d] rounded-xl"
              style={{
                aspectRatio: `${page.width} / ${page.height}`,
                width: page.width >= page.height ? '240px' : 'auto',
                height: page.height > page.width ? '200px' : 'auto',
              }}
            >
              <div className="w-full h-full border border-white/30 rounded-lg flex flex-col items-center justify-center text-center p-2">
                <span className="text-xs font-mono font-bold text-white">
                  {page.width} x {page.height}
                </span>
                <span className="text-[10px] font-mono text-zinc-400">
                  {page.aspectRatio} · {page.dpi} DPI
                </span>
              </div>
            </div>
            <span className="mt-4 text-[11px] font-mono text-zinc-400">Dashed guide shows trim / safe zone</span>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className={`${MARKETING_CARD_CLASS} p-7 space-y-2.5`}>
            <h2 className="text-xl font-black tracking-tight text-white">Safe-Zone Rules</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">{page.safeZoneNote}</p>
          </div>
          <div className={`${MARKETING_CARD_CLASS} p-7 space-y-2.5`}>
            <h2 className="text-xl font-black tracking-tight text-white">Bleed &amp; Export Settings</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">{page.bleedNote}</p>
          </div>
        </section>

        <section className="space-y-5">
          <h2 className="text-2xl font-black tracking-tight text-white">Frequently Asked Questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {page.faqs.map((faq) => (
              <div key={faq.question} className={`${MARKETING_CARD_CLASS} p-6 space-y-2.5`}>
                <h3 className="text-sm font-bold text-white">{faq.question}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </MarketingShell>
  );
};

const CompareDirectoryView: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <MarketingShell
      activeSection="compare"
      ctaLabel="Launch Studio"
      heroBackdrop="/images/hero_ai_cinematic.webp"
      finalCtaTitle="Built for creators who"
      finalCtaAccent="outgrow flat templates."
      finalCtaSubtitle="Switch to editable AI layouts, 3D mockups, online PSD editing, and 300 DPI CMYK PDFs free."
      finalCtaLabel="Try Kreathief Free"
    >
      <SEO
        title="Compare Kreathief vs Canva, Kittl, Photopea & Adobe Express | Kreathief"
        description="Honest side-by-side comparisons of Kreathief against Canva, Kittl, Photopea, and Adobe Express across editable AI layers, CMYK print export, and Brand Kits."
        url={`${SITE_ORIGIN}/compare`}
      />
      <main className="max-w-6xl mx-auto px-6 pt-10 pb-24 sm:pt-14 sm:pb-32 space-y-12">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-200 mb-5">
            Product Comparisons
          </span>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300 mb-5">
            How Kreathief Compares to Legacy Design Tools
          </h1>
          <p className="text-zinc-300 text-base sm:text-lg leading-relaxed">
            Compare Kreathief&apos;s editable AI workflows, 3D Mockup Studio, layered PSD support, and browser CMYK
            print pipeline side by side.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {COMPARE_SEO_PAGES.map((cmp) => (
            <Link
              key={cmp.slug}
              to={`/compare/${cmp.slug}`}
              className={`${MARKETING_CARD_CLASS} group p-7 hover:-translate-y-1 flex flex-col justify-between space-y-4`}
            >
              <div className="space-y-2.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                  Side-by-Side Breakdown
                </span>
                <h2 className="text-2xl font-black tracking-tight text-white">Kreathief vs {cmp.competitorName}</h2>
                <p className="text-sm text-zinc-400 leading-relaxed">{cmp.verdictSummary}</p>
              </div>
              <div className="pt-4 border-t border-white/10 text-xs font-bold text-white flex items-center justify-between">
                <span>Read Full Comparison</span>
                <Icons.ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </main>
    </MarketingShell>
  );
};

const CompareDetailView: React.FC<{ slug: string }> = ({ slug }) => {
  const page = resolveCompareSeoPage(slug);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!page) {
    return <CompareDirectoryView />;
  }

  return (
    <MarketingShell
      activeSection="compare"
      ctaLabel="Launch Studio"
      heroBackdrop="/images/hero_ai_cinematic.webp"
      finalCtaTitle={`Outgrowing ${page.competitorName}?`}
      finalCtaAccent="Switch to Kreathief."
      finalCtaSubtitle="Editable AI layers, physical 3D mockups, online PSD support, and 300 DPI CMYK print exports — free forever on Starter."
      finalCtaLabel="Launch Studio Free"
    >
      <SEO title={page.metaTitle} description={page.metaDescription} url={`${SITE_ORIGIN}/compare/${page.slug}`} />
      <main className="max-w-6xl mx-auto px-6 pt-8 pb-24 sm:pt-12 sm:pb-32 space-y-12">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
          <Link to="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link to="/compare" className="hover:text-white transition-colors">
            Compare
          </Link>
          <span>/</span>
          <span className="text-zinc-200">vs {page.competitorName}</span>
        </nav>

        <section className="space-y-6 max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-200">
            Kreathief vs {page.competitorName}
          </span>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300">
            {page.h1}
          </h1>
          <p className="text-zinc-300 text-base sm:text-lg leading-relaxed">{page.intro}</p>
          <div className="flex flex-wrap gap-3.5 pt-2">
            <Link to="/auth?mode=signup&redirect=/editor" className={MARKETING_PRIMARY_CTA_CLASS}>
              <span>Try Kreathief Studio Free</span>
              <Icons.ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/pricing" className={MARKETING_SECONDARY_CTA_CLASS}>
              View Free vs Pro Plans
            </Link>
          </div>
          <MarketingStudioProofStrip className="justify-start pt-2" />
        </section>

        {/* Home Page Flagship Studio Visual Proof Frame */}
        <section className="rounded-[28px] border border-white/15 bg-[#0e0e16]/95 p-2.5 sm:p-3.5 shadow-[0_40px_100px_rgba(0,0,0,0.8)] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 mb-2">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-white/25" />
              <div className="w-2.5 h-2.5 rounded-full bg-white/15" />
              <div className="w-2.5 h-2.5 rounded-full bg-white/10" />
              <span className="ml-2 text-[11px] font-mono text-zinc-400">kreathief.com/editor</span>
            </div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-300">
              Live Studio Workspace
            </span>
          </div>
          <div className="rounded-[20px] overflow-hidden bg-[#08080d]">
            <OptimizedPicture
              src="/images/screenshot_editor_main.webp"
              avifSrc="/images/screenshot_editor_main.avif"
              alt="Kreathief Studio live editor workspace showing editable layers, typography, and design tools"
              width={1920}
              height={1200}
              loading="lazy"
              decoding="async"
              className="w-full h-auto block"
            />
          </div>
        </section>

        <section className="overflow-x-auto rounded-[24px] border border-white/10 bg-[#0e0e16]/90 shadow-[0_24px_70px_rgba(0,0,0,0.5)]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.04] text-xs font-mono uppercase tracking-wider text-zinc-400">
                <th className="p-5">Capability</th>
                <th className="p-5 text-white">Kreathief Studio</th>
                <th className="p-5">{page.competitorName}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.08]">
              {page.rows.map((row) => (
                <tr key={row.capability}>
                  <td className="p-5 font-bold text-white">{row.capability}</td>
                  <td className="p-5 text-emerald-300 font-medium">{row.kreathief}</td>
                  <td className="p-5 text-zinc-400">{row.competitor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className={`${MARKETING_CARD_CLASS} p-7 space-y-4`}>
            <h2 className="text-xl font-black tracking-tight text-white">Choose Kreathief If...</h2>
            <ul className="space-y-2.5 text-sm text-zinc-200 list-disc pl-5 leading-relaxed">
              {page.chooseKreathiefIf.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className={`${MARKETING_CARD_CLASS} p-7 space-y-4`}>
            <h2 className="text-xl font-black tracking-tight text-white">Choose {page.competitorName} If...</h2>
            <ul className="space-y-2.5 text-sm text-zinc-400 list-disc pl-5 leading-relaxed">
              {page.chooseCompetitorIf.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </MarketingShell>
  );
};

export const ProgrammaticSeoPage: React.FC<ProgrammaticSeoPageProps> = ({ section }) => {
  const { slug } = useParams<{ slug?: string }>();

  if (section === 'styles') {
    return slug ? <StyleDetailView slug={slug} /> : <StylesDirectoryView />;
  }
  if (section === 'sizes') {
    return slug ? <SizeDetailView slug={slug} /> : <SizesDirectoryView />;
  }
  return slug ? <CompareDetailView slug={slug} /> : <CompareDirectoryView />;
};

export default ProgrammaticSeoPage;
