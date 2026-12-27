import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { FEATURES_DATA, FeaturePageData, resolveFeaturePage } from '../../data/featuresData';
import { SEO } from '../SEO';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { Helmet } from 'react-helmet-async';
import { analyticsService } from '../../services/analyticsService';
import {
  EraserDemo,
  BgRemoveDemo,
  MockupDemo,
  VectorizerDemo,
  SmartResizeDemo,
  DesignStylesDemo,
} from './featureDemos/FeatureDemos';
import { ToolWorkbench } from './ToolWorkbench';
import {
  MarketingShell,
  MarketingStudioProofStrip,
  MARKETING_CARD_CLASS,
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
} from '../layout/MarketingShell';

export const FeatureLandingPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const feature: FeaturePageData | undefined = resolveFeaturePage(slug);

  React.useEffect(() => {
    window.scrollTo(0, 0);
    if (feature) {
      analyticsService.trackFunnelStep('landing_view', { slug: feature.slug });
    }
  }, [feature]);

  if (!feature) {
    return (
      <MarketingShell activeSection="tools">
        <div className="max-w-3xl mx-auto px-6 py-28 text-center">
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-4">Creative Tool Not Found</h1>
          <p className="text-zinc-400 mb-8 max-w-md mx-auto">
            Explore our suite of browser-native creative tools or head straight into the studio.
          </p>
          <Link to="/tools" className={MARKETING_PRIMARY_CTA_CLASS}>
            View All Creative Tools
          </Link>
        </div>
      </MarketingShell>
    );
  }

  const handleLaunchEditor = (customTool?: string) => {
    const toolParam = customTool || feature.editorToolParam;
    const targetPath = toolParam && toolParam !== 'editor' ? `/editor?tool=${toolParam}` : '/editor';
    const currentUser = useStore.getState().user;
    if (!currentUser || currentUser.isGuest) {
      navigate(`/auth?mode=signup&redirect=${encodeURIComponent(targetPath)}`);
      return;
    }
    navigate(targetPath);
  };

  const canonicalPath = feature.segmentAlias ? `/for/${feature.segmentAlias}` : `/tools/${feature.slug}`;
  const isSegmentPage = feature.category === 'segment';

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: feature.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };

  const softwareAppSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `Kreathief ${feature.title}`,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Web',
    url: `https://www.kreathief.com${canonicalPath}`,
    description: feature.metaDescription,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  return (
    <MarketingShell
      activeSection="tools"
      ctaLabel="Launch Studio"
      onCtaClick={() => handleLaunchEditor()}
      heroBackdrop="/images/hero_slide_1.webp"
      finalCtaTitle={`Master ${feature.title}`}
      finalCtaAccent="inside Kreathief."
      finalCtaSubtitle={feature.subheadline}
      finalCtaLabel={feature.heroCta}
    >
      <SEO
        title={feature.metaTitle}
        description={feature.metaDescription}
        url={`https://www.kreathief.com${canonicalPath}`}
        type="article"
      />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(softwareAppSchema)}</script>
      </Helmet>

      <main className="max-w-6xl mx-auto px-6 pt-8 pb-24 sm:pt-12 sm:pb-32">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center justify-center gap-2 text-xs text-zinc-500 mb-8">
          <Link to="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link to="/tools" className="hover:text-white transition-colors">
            {isSegmentPage ? 'Solutions' : 'Tools'}
          </Link>
          <span>/</span>
          <span className="text-zinc-300">{feature.title}</span>
        </nav>

        {/* Hero Section */}
        <div className="text-center max-w-4xl mx-auto mb-14 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-zinc-200 text-[11px] font-bold uppercase tracking-[0.18em] mb-6">
            <Icons.Sparkles className="w-3.5 h-3.5 text-white" />
            <span>{feature.badge}</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-[68px] font-black tracking-tighter leading-[0.98] mb-6 text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300">
            {feature.headline}
          </h1>

          <p className="text-base sm:text-lg md:text-xl text-zinc-300 max-w-2xl mx-auto leading-relaxed mb-9 font-medium">
            {feature.subheadline}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => handleLaunchEditor()}
              className={`${MARKETING_PRIMARY_CTA_CLASS} w-full sm:w-auto px-9 py-4`}
            >
              <span>{feature.heroCta}</span>
              <Icons.ArrowRight className="w-4 h-4" />
            </button>
            <Link to="/tools" className={`${MARKETING_SECONDARY_CTA_CLASS} w-full sm:w-auto`}>
              Explore All Free Tools
            </Link>
          </div>
          <MarketingStudioProofStrip className="mt-7" />
        </div>

        {/* Interactive Feature Demo Sandbox (matches Home Page 3D Product Frame) */}
        <div className="relative rounded-[28px] overflow-hidden border border-white/15 bg-[#0e0e16]/95 backdrop-blur-3xl shadow-[0_40px_100px_rgba(0,0,0,0.8)] p-4 sm:p-8 max-w-5xl mx-auto mb-24">
          <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-6">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-white/15" />
              <div className="w-3 h-3 rounded-full bg-white/15" />
              <div className="w-3 h-3 rounded-full bg-white/15" />
              <span className="text-xs text-zinc-400 font-mono ml-2">
                kreathief.com/editor?tool={feature.editorToolParam || feature.slug}
              </span>
            </div>
            <span className="text-[10px] bg-white/[0.08] text-zinc-200 font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border border-white/15">
              Interactive Workbench
            </span>
          </div>

          <ToolWorkbench feature={feature} onLaunchEditor={handleLaunchEditor} />

          {feature.demoType === 'eraser' && <EraserDemo onLaunchEditor={handleLaunchEditor} />}
          {feature.demoType === 'bg_remove' && <BgRemoveDemo onLaunchEditor={handleLaunchEditor} />}
          {feature.demoType === 'mockup' && <MockupDemo onLaunchEditor={handleLaunchEditor} />}
          {feature.demoType === 'vector' && <VectorizerDemo onLaunchEditor={handleLaunchEditor} />}
          {feature.demoType === 'resize' && <SmartResizeDemo onLaunchEditor={handleLaunchEditor} />}
          {feature.demoType === 'styles' && <DesignStylesDemo onLaunchEditor={handleLaunchEditor} />}
        </div>

        {/* Core Value Proposition Grid */}
        <section className="mb-24">
          <div className="text-center mb-12">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">Studio Precision</span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight mt-2 mb-3 text-white">
              Why creators love our {feature.title.toLowerCase()}
            </h2>
            <p className="text-zinc-400 text-sm sm:text-base max-w-xl mx-auto">
              Engineered with modern browser technologies and production AI models for speed, layer control, and
              privacy.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {feature.benefits.map((benefit, idx) => (
              <div key={idx} className={`${MARKETING_CARD_CLASS} p-7 hover:-translate-y-0.5 group`}>
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/15 flex items-center justify-center text-white mb-5 group-hover:scale-105 transition-transform">
                  <Icons.Check className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-lg font-bold tracking-tight text-white mb-2">{benefit.title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">{benefit.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3-Step Walkthrough */}
        <section className="mb-24 rounded-[32px] border border-white/10 bg-[#0e0e16]/85 p-8 sm:p-12 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
          <div className="text-center mb-12">
            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.18em]">Simple 3-Step Flow</span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight mt-2 text-white">
              How to use the {feature.title}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {feature.steps.map((st, idx) => (
              <div key={idx} className="flex flex-col p-6 rounded-2xl bg-white/[0.02] border border-white/[0.07]">
                <span className="text-3xl font-black text-white/25 mb-3 font-mono">{st.step}</span>
                <h3 className="text-lg font-bold text-white mb-2">{st.title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">{st.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Long-form overview */}
        {feature.overview && feature.overview.length > 0 && (
          <section className="max-w-3xl mx-auto mb-24" data-testid="feature-overview">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight mb-6 text-white">About {feature.title}</h2>
            <div className="space-y-4 text-zinc-300 text-sm sm:text-base leading-relaxed">
              {feature.overview.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </section>
        )}

        {/* FAQ Accordion Section */}
        <section className="max-w-3xl mx-auto mb-24">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight mb-2 text-white">
              Frequently Asked Questions
            </h2>
            <p className="text-zinc-400 text-sm">Everything you need to know about {feature.title}.</p>
          </div>

          <div className="space-y-3.5">
            {feature.faqs.map((faq, i) => {
              const isOpen = openFaq === i;
              return (
                <div
                  key={i}
                  className="rounded-2xl border border-white/10 bg-[#0e0e16]/90 overflow-hidden transition-colors hover:border-white/20"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="w-full text-left px-6 py-4 flex items-center justify-between font-bold text-sm text-zinc-100 hover:text-white"
                  >
                    <span>{faq.question}</span>
                    <span className="text-white text-lg ml-4 font-mono">{isOpen ? '-' : '+'}</span>
                  </button>
                  <div
                    hidden={!isOpen}
                    className="px-6 pb-5 text-zinc-400 text-xs sm:text-sm leading-relaxed border-t border-white/[0.07] pt-3"
                  >
                    {faq.answer}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Related Tools Internal Linking Cluster */}
        <section className="border-t border-white/10 pt-16">
          <div className="flex flex-col sm:flex-row items-baseline justify-between mb-8 gap-2">
            <div>
              <h2 className="text-2xl font-black tracking-tight text-white">Related Creative Tools</h2>
              <p className="text-zinc-400 text-xs mt-1">Continue your workflow with companion studio utilities.</p>
            </div>
            <Link to="/tools" className="text-xs text-white hover:underline font-bold">
              View All Tools -&gt;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {feature.relatedSlugs.map((relSlug) => {
              const rel = FEATURES_DATA[relSlug];
              if (!rel) {
                return null;
              }
              return (
                <Link
                  key={relSlug}
                  to={`/tools/${relSlug}`}
                  className={`${MARKETING_CARD_CLASS} p-6 hover:-translate-y-0.5 group`}
                >
                  <span className="text-[10px] text-zinc-300 uppercase font-black tracking-widest block mb-2">
                    {rel.badge}
                  </span>
                  <h3 className="text-base font-bold text-white mb-1.5">{rel.title}</h3>
                  <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">{rel.subheadline}</p>
                </Link>
              );
            })}
          </div>
        </section>
      </main>
    </MarketingShell>
  );
};
