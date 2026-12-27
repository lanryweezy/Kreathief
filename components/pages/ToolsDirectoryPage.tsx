import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FEATURES_DATA, type FeaturePageData } from '../../data/featuresData';
import { SEO } from '../SEO';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { ViralFreeToolsStrip } from './ViralFreeToolsStrip';
import {
  MarketingShell,
  MarketingStudioProofStrip,
  MARKETING_CARD_CLASS,
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
} from '../layout/MarketingShell';

type ToolFilterTab = 'all' | 'mockups' | 'flyers' | 'photo' | 'vector_print';

const TOOL_FILTER_TABS: Array<{ id: ToolFilterTab; label: string }> = [
  { id: 'all', label: 'All Free Tools' },
  { id: 'mockups', label: 'Mockups & Merch' },
  { id: 'flyers', label: 'Flyers, Ads & Social' },
  { id: 'photo', label: 'Eraser, Cutouts & Photo' },
  { id: 'vector_print', label: 'Vector, Fonts & Print' },
];

function classifyToolTab(tool: FeaturePageData): Exclude<ToolFilterTab, 'all'> {
  if (tool.demoType === 'mockup') {
    return 'mockups';
  }
  if (tool.demoType === 'eraser' || tool.demoType === 'bg_remove') {
    return 'photo';
  }
  if (
    tool.demoType === 'vector' ||
    tool.demoType === 'resize' ||
    tool.slug.includes('font') ||
    tool.slug.includes('cmyk') ||
    tool.slug.includes('psd')
  ) {
    return 'vector_print';
  }
  return 'flyers';
}

export const ToolsDirectoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ToolFilterTab>('all');
  const allEntries = Object.values(FEATURES_DATA);
  const segmentSolutions = allEntries.filter((item) => item.category === 'segment');
  const tools = useMemo(() => allEntries.filter((item) => item.category !== 'segment'), [allEntries]);
  const visibleTools = useMemo(
    () => (activeTab === 'all' ? tools : tools.filter((t) => classifyToolTab(t) === activeTab)),
    [tools, activeTab]
  );

  const handleOpenEditor = () => {
    const currentUser = useStore.getState().user;
    if (!currentUser || currentUser.isGuest) {
      navigate('/auth?mode=signup&redirect=/editor');
      return;
    }
    navigate('/editor');
  };

  return (
    <MarketingShell activeSection="tools" ctaLabel="Launch Studio" onCtaClick={handleOpenEditor}>
      <SEO
        title="Free AI Creative Tools & Utilities Directory | Kreathief"
        description="Explore Kreathief's suite of free AI design tools: Magic Object Eraser, Background Remover, 3D Mockup Generator, SVG Vectorizer, Smart Resize, and 60+ Style Presets."
        url="https://www.kreathief.com/tools"
      />

      <main className="max-w-7xl mx-auto px-6 pt-10 pb-24 sm:pt-14 sm:pb-32">
        {/* Hero */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-zinc-200 text-[11px] font-bold uppercase tracking-[0.18em] mb-6">
            <Icons.Sparkles className="w-3.5 h-3.5 text-white" />
            <span>Creative Utilities &amp; Studio Workflows</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] mb-5 text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300">
            Professional AI Design Tools, Built for Precision
          </h1>

          <p className="text-zinc-300 text-base sm:text-lg leading-relaxed mb-8">
            Specialized browser utilities and tailored studio workflows powered by physical mockup compositing, neural
            inpainting, and vector intelligence — free to start with full commercial rights.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button type="button" onClick={handleOpenEditor} className={MARKETING_PRIMARY_CTA_CLASS}>
              <span>Launch Full Studio</span>
              <Icons.ArrowRight className="w-4 h-4" />
            </button>
            <Link to="/design-styles" className={MARKETING_SECONDARY_CTA_CLASS}>
              Browse 68 Design Styles
            </Link>
          </div>
          <MarketingStudioProofStrip className="mt-8" />
        </div>

        {/* Interactive Viral Free Tools & No-Login Safe-Zone Checker */}
        <ViralFreeToolsStrip />

        {/* Tailored Studio & Industry Solutions */}
        {segmentSolutions.length > 0 && (
          <section className="mb-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                  Tailored Studio Workflows
                </span>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
                  Built for Brands, Studios &amp; Growth Teams
                </h2>
              </div>
              <Link to="/showcase" className="text-xs font-bold text-zinc-300 hover:text-white transition-colors">
                Watch Live Product Proof -&gt;
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {segmentSolutions.map((solution) => {
                const href = solution.segmentAlias ? `/for/${solution.segmentAlias}` : `/tools/${solution.slug}`;
                return (
                  <Link
                    key={solution.slug}
                    to={href}
                    className={`${MARKETING_CARD_CLASS} p-7 hover:-translate-y-1 group flex flex-col justify-between bg-gradient-to-b from-[#151521] to-[#0c0c14]`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-5">
                        <span className="text-[10px] font-black uppercase tracking-widest text-white bg-white/10 border border-white/15 px-3 py-1 rounded-full">
                          {solution.badge}
                        </span>
                        <Icons.ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-white group-hover:translate-x-1 transition-all" />
                      </div>
                      <h3 className="text-xl font-bold tracking-tight text-white mb-2.5">{solution.title}</h3>
                      <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed mb-6">{solution.subheadline}</p>
                    </div>
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-bold text-white">
                      <span>{solution.heroCta}</span>
                      <Icons.ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <div className="mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
              Micro-Tools ({tools.length} Free Utilities)
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
              All Free Creative Utilities
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter free tools">
            {TOOL_FILTER_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border ${
                    active
                      ? 'bg-white text-black border-white'
                      : 'bg-white/[0.04] text-zinc-400 border-white/10 hover:text-white hover:border-white/25'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tools Directory Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleTools.map((tool) => (
            <Link
              key={tool.slug}
              to={`/tools/${tool.slug}`}
              className={`${MARKETING_CARD_CLASS} p-7 hover:-translate-y-1 group flex flex-col justify-between`}
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-200 bg-white/[0.07] border border-white/10 px-2.5 py-1 rounded-full">
                    {tool.badge}
                  </span>
                  <Icons.ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-1 transition-all" />
                </div>

                <h3 className="text-xl font-bold tracking-tight text-white mb-2.5">{tool.title}</h3>

                <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed mb-6">{tool.subheadline}</p>
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-bold text-zinc-200 group-hover:text-white">
                <span>Try Online Free</span>
                <Icons.ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </main>
    </MarketingShell>
  );
};
