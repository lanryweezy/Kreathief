import React, { useMemo, useState } from 'react';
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
import { SITE_NAME, SITE_ORIGIN } from '../../seo/siteSeo';

interface ProgrammaticSeoPageProps {
  section: 'styles' | 'sizes' | 'compare';
}

const PageNav: React.FC<{ activeSection: 'styles' | 'sizes' | 'compare' }> = ({ activeSection }) => (
  <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0A0C]/90 backdrop-blur-xl">
    <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
      <Link to="/" className="flex items-center gap-2.5">
        <img src="/logo.svg" alt="Kreathief" className="w-7 h-7 rounded-lg" />
        <span className="font-bold text-white tracking-tight">Kreathief</span>
      </Link>
      <nav aria-label="SEO Directories" className="hidden md:flex items-center gap-5 text-xs font-medium">
        <Link
          to="/design-styles"
          className={activeSection === 'styles' ? 'text-white font-semibold' : 'text-zinc-400 hover:text-white'}
        >
          Design Styles
        </Link>
        <Link
          to="/sizes"
          className={activeSection === 'sizes' ? 'text-white font-semibold' : 'text-zinc-400 hover:text-white'}
        >
          Canvas Sizes
        </Link>
        <Link
          to="/compare"
          className={activeSection === 'compare' ? 'text-white font-semibold' : 'text-zinc-400 hover:text-white'}
        >
          Comparisons
        </Link>
        <Link to="/tools" className="text-zinc-400 hover:text-white">
          All Tools
        </Link>
        <Link to="/blog" className="text-zinc-400 hover:text-white">
          Blog
        </Link>
      </nav>
      <Link
        to="/editor"
        className="px-4 py-2 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-xs font-semibold transition-colors shrink-0"
      >
        Open Studio
      </Link>
    </div>
  </header>
);

const PageFooter: React.FC = () => (
  <footer className="border-t border-white/10 mt-20 py-10 bg-[#0A0A0C]">
    <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
      <span>{SITE_NAME} — Browser-First AI Creative &amp; Print Studio</span>
      <div className="flex flex-wrap items-center gap-5">
        <Link to="/design-styles" className="hover:text-zinc-200">
          68 Design Styles
        </Link>
        <Link to="/sizes" className="hover:text-zinc-200">
          Social &amp; Print Sizes
        </Link>
        <Link to="/compare/kreathief-vs-canva" className="hover:text-zinc-200">
          Kreathief vs Canva
        </Link>
        <Link to="/tools/cmyk-print-pdf" className="hover:text-zinc-200">
          CMYK Print PDF
        </Link>
      </div>
    </div>
  </footer>
);

const StylesDirectoryView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');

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
    <div className="min-h-screen bg-[#0A0A0C] text-[#FAFAFA]">
      <SEO
        title="68 Graphic Design Styles, Color Palettes & Font Pairings | Kreathief"
        description="Browse 68 graphic design styles from Swiss Grid and Art Deco to 2027 Mixed Media and Risograph. Copy color palettes, font pairings, and launch editable layered posters free."
        url={`${SITE_ORIGIN}/design-styles`}
      />
      <PageNav activeSection="styles" />
      <main className="max-w-6xl mx-auto px-5 pt-12">
        <div className="max-w-3xl mb-10">
          <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold tracking-wider uppercase text-zinc-300 mb-4">
            Style Encyclopedia
          </span>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-4">
            68 Graphic Design Styles With Palettes, Fonts &amp; Editable Layouts
          </h1>
          <p className="text-zinc-400 text-base leading-relaxed">
            Explore curated palettes, font pairings, and art direction recipes across every movement. Click any style to
            inspect its tokens and launch an editable layered artboard in Kreathief.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-3 mb-8">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search styles (Swiss, Risograph, Cybercore, Editorial...)"
            aria-label="Search design styles"
            className="flex-1 bg-[#121216] border border-white/15 focus:border-white/35 rounded-xl px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none"
          />
          <select
            value={activeCategory}
            onChange={(e) => setActiveCategory(e.target.value)}
            aria-label="Filter by style category"
            className="bg-[#121216] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
          >
            <option value="all">All Categories ({STYLE_SEO_PAGES.length})</option>
            {(Object.keys(STYLE_CATEGORIES) as StyleCategory[]).map((catKey) => (
              <option key={catKey} value={catKey}>
                {STYLE_CATEGORIES[catKey].name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((style) => (
            <Link
              key={style.slug}
              to={`/design-styles/${style.slug}`}
              className="group p-5 rounded-2xl bg-[#121216] border border-white/10 hover:border-white/25 transition-all flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                    {style.categoryName}
                  </span>
                  <div className="flex items-center gap-1">
                    {[style.palette.background, style.palette.primary, style.palette.accent].map((hex, i) => (
                      <span
                        key={`${style.slug}-c-${i}`}
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <h2 className="text-lg font-bold text-white group-hover:text-white mb-1.5">{style.name}</h2>
                <p className="text-xs text-zinc-400 line-clamp-2">{style.tagline}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-white/10 text-[11px] text-zinc-400">
                <span className="truncate">{style.typography.headlineFont}</span>
                <span className="text-white font-semibold group-hover:translate-x-0.5 transition-transform">
                  Inspect Style
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>
      <PageFooter />
    </div>
  );
};

const StyleDetailView: React.FC<{ slug: string }> = ({ slug }) => {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const page = resolveStyleSeoPage(slug);

  if (!page) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] text-[#FAFAFA]">
        <PageNav activeSection="styles" />
        <main className="max-w-3xl mx-auto px-5 py-24 text-center">
          <h1 className="text-3xl font-bold mb-4">Design Style Not Found</h1>
          <Link
            to="/design-styles"
            className="px-5 py-2.5 rounded-xl bg-[#FAFAFA] text-[#0A0A0C] text-sm font-semibold"
          >
            Browse All 68 Styles
          </Link>
        </main>
        <PageFooter />
      </div>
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
    <div className="min-h-screen bg-[#0A0A0C] text-[#FAFAFA]">
      <SEO
        title={page.metaTitle}
        description={page.metaDescription}
        url={`${SITE_ORIGIN}/design-styles/${page.slug}`}
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>
      <PageNav activeSection="styles" />
      <main className="max-w-5xl mx-auto px-5 pt-10 space-y-12">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
          <Link to="/" className="hover:text-white">
            Home
          </Link>
          <span>/</span>
          <Link to="/design-styles" className="hover:text-white">
            Design Styles
          </Link>
          <span>/</span>
          <span className="text-zinc-200">{page.name}</span>
        </nav>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
              {page.categoryName} · {page.era}
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">{page.h1}</h1>
            <p className="text-zinc-300 text-base leading-relaxed">{page.description}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={editorHref}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-sm font-bold transition-colors"
              >
                <Icons.Sparkles className="w-4 h-4" />
                <span>Design in {page.name}</span>
              </Link>
              <Link
                to="/design-styles"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-sm font-semibold text-white transition-colors"
              >
                Compare All Styles
              </Link>
            </div>
          </div>

          <div
            className="lg:col-span-5 rounded-2xl border border-white/15 p-6 shadow-2xl flex flex-col justify-between min-h-[300px]"
            style={{ backgroundColor: page.palette.background, color: page.palette.text }}
          >
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-widest opacity-80">
              <span>{page.categoryName || page.name}</span>
              <span
                className="px-2 py-0.5 rounded font-bold"
                style={{ backgroundColor: page.palette.accent, color: page.palette.background }}
              >
                TOKEN PREVIEW
              </span>
            </div>
            <div className="my-6">
              <div
                className="text-3xl font-extrabold leading-tight mb-2"
                style={{ fontFamily: page.typography.headlineFont }}
              >
                {page.name} Studio
              </div>
              <p className="text-sm opacity-80" style={{ fontFamily: page.typography.bodyFont }}>
                {page.tagline}
              </p>
            </div>
            <div className="flex items-center justify-between text-xs pt-3 border-t border-white/15">
              <span>Display: {page.typography.headlineFont}</span>
              <span>Body: {page.typography.bodyFont}</span>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white">Color Tokens (Click to Copy Hex)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {swatches.map((sw) => (
              <button
                key={sw.label}
                type="button"
                onClick={() => handleCopyHex(sw.hex)}
                className="p-3 rounded-xl bg-[#121216] border border-white/10 hover:border-white/30 text-left transition-all"
              >
                <div className="h-12 rounded-lg border border-white/15 mb-2" style={{ backgroundColor: sw.hex }} />
                <div className="text-[11px] font-semibold text-zinc-400">{sw.label}</div>
                <div className="text-xs font-mono font-bold text-white">
                  {copiedHex === sw.hex ? 'Copied' : sw.hex.toUpperCase()}
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-3">
            <h2 className="text-lg font-bold text-white">Art Direction Recipe</h2>
            <ul className="space-y-2 text-sm text-zinc-300 list-disc pl-5">
              {page.recipe.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ul>
          </div>
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-3">
            <h2 className="text-lg font-bold text-white">Typography &amp; Best Use Cases</h2>
            <p className="text-sm text-zinc-300">
              Headline: <strong className="text-white">{page.typography.headlineFont}</strong> · Body:{' '}
              <strong className="text-white">{page.typography.bodyFont}</strong> · Accent:{' '}
              <strong className="text-white">{page.typography.accentFont}</strong>
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {page.bestFor.map((use) => (
                <span
                  key={use}
                  className="px-3 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-zinc-200"
                >
                  {use}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white">Frequently Asked Questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {page.faqs.map((faq) => (
              <div key={faq.question} className="p-5 rounded-2xl bg-[#121216] border border-white/10 space-y-2">
                <h3 className="text-sm font-bold text-white">{faq.question}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>

        {page.relatedSlugs.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-white">Related {page.categoryName} Styles</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {page.relatedSlugs.map((relSlug) => {
                const rel = resolveStyleSeoPage(relSlug);
                if (!rel) {
                  return null;
                }
                return (
                  <Link
                    key={rel.slug}
                    to={`/design-styles/${rel.slug}`}
                    className="p-4 rounded-xl bg-[#121216] border border-white/10 hover:border-white/25 transition-all"
                  >
                    <div className="text-sm font-bold text-white">{rel.name}</div>
                    <div className="text-[11px] text-zinc-400 truncate mt-1">{rel.typography.headlineFont}</div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>
      <PageFooter />
    </div>
  );
};

const SizesDirectoryView: React.FC = () => {
  const [category, setCategory] = useState<'All' | 'Social' | 'Video' | 'Print' | 'Digital'>('All');
  const filtered = useMemo(
    () => (category === 'All' ? SIZE_SEO_PAGES : SIZE_SEO_PAGES.filter((s) => s.category === category)),
    [category]
  );

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#FAFAFA]">
      <SEO
        title="Social Media, Video & 300 DPI Print Canvas Size Guide | Kreathief"
        description="Exact pixel dimensions, safe zones, and 3mm bleed guides for Instagram, TikTok, YouTube thumbnails, Avery 5160 labels, business cards, and A4 print flyers."
        url={`${SITE_ORIGIN}/sizes`}
      />
      <PageNav activeSection="sizes" />
      <main className="max-w-6xl mx-auto px-5 pt-12">
        <div className="max-w-3xl mb-8">
          <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-zinc-300 mb-4">
            Format &amp; Print Specs
          </span>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-4">
            Social Media &amp; Commercial Print Size Specs
          </h1>
          <p className="text-zinc-400 text-base">
            Every format includes exact pixel dimensions, safe-zone margins, DPI guidelines, and a 1-click pre-sized
            canvas inside Kreathief Studio.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 mb-8">
          {(['All', 'Social', 'Video', 'Print', 'Digital'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                category === cat
                  ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                  : 'bg-[#121216] text-zinc-300 border-white/10 hover:border-white/25'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((sz) => (
            <Link
              key={sz.slug}
              to={`/sizes/${sz.slug}`}
              className="p-5 rounded-2xl bg-[#121216] border border-white/10 hover:border-white/25 transition-all flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 mb-2">
                  <span>{sz.category.toUpperCase()}</span>
                  <span>
                    {sz.aspectRatio} · {sz.dpi} DPI
                  </span>
                </div>
                <h2 className="text-lg font-bold text-white mb-1">{sz.name}</h2>
                <p className="text-xs font-mono text-zinc-300">
                  {sz.width} x {sz.height} px
                </p>
              </div>
              <div className="pt-3 border-t border-white/10 text-xs font-semibold text-white">Open Size Spec</div>
            </Link>
          ))}
        </div>
      </main>
      <PageFooter />
    </div>
  );
};

const SizeDetailView: React.FC<{ slug: string }> = ({ slug }) => {
  const page = resolveSizeSeoPage(slug);
  if (!page) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] text-[#FAFAFA]">
        <PageNav activeSection="sizes" />
        <main className="max-w-3xl mx-auto px-5 py-24 text-center">
          <h1 className="text-3xl font-bold mb-4">Canvas Size Not Found</h1>
          <Link to="/sizes" className="px-5 py-2.5 rounded-xl bg-[#FAFAFA] text-[#0A0A0C] text-sm font-semibold">
            View All Sizes
          </Link>
        </main>
        <PageFooter />
      </div>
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
    <div className="min-h-screen bg-[#0A0A0C] text-[#FAFAFA]">
      <SEO title={page.metaTitle} description={page.metaDescription} url={`${SITE_ORIGIN}/sizes/${page.slug}`} />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
      </Helmet>
      <PageNav activeSection="sizes" />
      <main className="max-w-5xl mx-auto px-5 pt-10 space-y-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
          <Link to="/" className="hover:text-white">
            Home
          </Link>
          <span>/</span>
          <Link to="/sizes" className="hover:text-white">
            Canvas Sizes
          </Link>
          <span>/</span>
          <span className="text-zinc-200">{page.name}</span>
        </nav>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
              {page.category} Format · {page.dpi} DPI
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">{page.h1}</h1>
            <p className="text-zinc-300 text-base leading-relaxed">{page.summary}</p>
            <Link
              to={editorHref}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-sm font-bold transition-colors"
            >
              <Icons.Maximize className="w-4 h-4" />
              <span>
                Open {page.width} x {page.height} Canvas
              </span>
            </Link>
          </div>

          <div className="lg:col-span-5 p-6 rounded-2xl bg-[#121216] border border-white/15 flex flex-col items-center justify-center min-h-[280px]">
            <div
              className="max-w-full max-h-52 border-2 border-dashed border-amber-400/60 p-3 flex items-center justify-center bg-[#09090C] rounded-lg"
              style={{
                aspectRatio: `${page.width} / ${page.height}`,
                width: page.width >= page.height ? '240px' : 'auto',
                height: page.height > page.width ? '200px' : 'auto',
              }}
            >
              <div className="w-full h-full border border-white/30 rounded flex flex-col items-center justify-center text-center p-2">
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
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-2">
            <h2 className="text-lg font-bold text-white">Safe-Zone Rules</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">{page.safeZoneNote}</p>
          </div>
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-2">
            <h2 className="text-lg font-bold text-white">Bleed &amp; Export Settings</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">{page.bleedNote}</p>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white">Frequently Asked Questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {page.faqs.map((faq) => (
              <div key={faq.question} className="p-5 rounded-2xl bg-[#121216] border border-white/10 space-y-2">
                <h3 className="text-sm font-bold text-white">{faq.question}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <PageFooter />
    </div>
  );
};

const CompareDirectoryView: React.FC = () => (
  <div className="min-h-screen bg-[#0A0A0C] text-[#FAFAFA]">
    <SEO
      title="Compare Kreathief vs Canva, Kittl, Photopea & Adobe Express | Kreathief"
      description="Honest side-by-side comparisons of Kreathief against Canva, Kittl, Photopea, and Adobe Express across editable AI layers, CMYK print export, and Brand Kits."
      url={`${SITE_ORIGIN}/compare`}
    />
    <PageNav activeSection="compare" />
    <main className="max-w-5xl mx-auto px-5 pt-12 space-y-8">
      <div className="max-w-3xl">
        <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-zinc-300 mb-4">
          Product Comparisons
        </span>
        <h1 className="text-4xl font-extrabold tracking-tight text-white mb-4">
          How Kreathief Compares to Legacy Design Tools
        </h1>
        <p className="text-zinc-400 text-base">
          Compare Kreathief's 5-phase AI Design Director, Nano Banana 3 layered workflows, and browser CMYK print
          pipeline side by side.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {COMPARE_SEO_PAGES.map((cmp) => (
          <Link
            key={cmp.slug}
            to={`/compare/${cmp.slug}`}
            className="p-6 rounded-2xl bg-[#121216] border border-white/10 hover:border-white/25 transition-all space-y-2"
          >
            <h2 className="text-xl font-bold text-white">Kreathief vs {cmp.competitorName}</h2>
            <p className="text-sm text-zinc-400">{cmp.verdictSummary}</p>
            <div className="pt-2 text-xs font-semibold text-white">Read Full Comparison</div>
          </Link>
        ))}
      </div>
    </main>
    <PageFooter />
  </div>
);

const CompareDetailView: React.FC<{ slug: string }> = ({ slug }) => {
  const page = resolveCompareSeoPage(slug);
  if (!page) {
    return <CompareDirectoryView />;
  }

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#FAFAFA]">
      <SEO title={page.metaTitle} description={page.metaDescription} url={`${SITE_ORIGIN}/compare/${page.slug}`} />
      <PageNav activeSection="compare" />
      <main className="max-w-5xl mx-auto px-5 pt-10 space-y-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
          <Link to="/" className="hover:text-white">
            Home
          </Link>
          <span>/</span>
          <Link to="/compare" className="hover:text-white">
            Compare
          </Link>
          <span>/</span>
          <span className="text-zinc-200">vs {page.competitorName}</span>
        </nav>

        <section className="space-y-4 max-w-3xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">{page.h1}</h1>
          <p className="text-zinc-300 text-base leading-relaxed">{page.intro}</p>
          <div className="pt-2">
            <Link
              to="/editor"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-sm font-bold transition-colors"
            >
              Try Kreathief Studio Free
            </Link>
          </div>
        </section>

        <section className="overflow-x-auto rounded-2xl border border-white/10 bg-[#121216]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Capability</th>
                <th className="p-4 text-white">Kreathief Studio</th>
                <th className="p-4">{page.competitorName}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {page.rows.map((row) => (
                <tr key={row.capability}>
                  <td className="p-4 font-semibold text-white">{row.capability}</td>
                  <td className="p-4 text-zinc-200">{row.kreathief}</td>
                  <td className="p-4 text-zinc-400">{row.competitor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-3">
            <h2 className="text-lg font-bold text-white">Choose Kreathief If...</h2>
            <ul className="space-y-2 text-sm text-zinc-300 list-disc pl-5">
              {page.chooseKreathiefIf.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="p-6 rounded-2xl bg-[#121216] border border-white/10 space-y-3">
            <h2 className="text-lg font-bold text-white">Choose {page.competitorName} If...</h2>
            <ul className="space-y-2 text-sm text-zinc-400 list-disc pl-5">
              {page.chooseCompetitorIf.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <PageFooter />
    </div>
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
