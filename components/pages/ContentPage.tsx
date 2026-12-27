import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { SEO } from '../SEO';
import { MarketingShell, MarketingStudioProofStrip } from '../layout/MarketingShell';

interface ContentPageProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  heroBackdrop?: string | false;
  children: React.ReactNode;
}

export const ContentPage: React.FC<ContentPageProps> = ({
  title,
  eyebrow = 'Kreathief Studio',
  subtitle,
  heroBackdrop = '/images/hero_slide_3.webp',
  children,
}) => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [title]);

  return (
    <MarketingShell activeSection="static" heroBackdrop={heroBackdrop}>
      <SEO title={title} description={subtitle} />
      <main className="max-w-5xl mx-auto px-6 pt-10 pb-20 sm:pt-14 sm:pb-24">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500 mb-8">
          <Link to="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-zinc-300">{title}</span>
        </nav>

        <div className="mb-12 max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-200 mb-5">
            {eyebrow}
          </span>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300 mb-5">
            {title}
          </h1>
          {subtitle && <p className="text-base sm:text-lg text-zinc-300 leading-relaxed font-medium">{subtitle}</p>}
        </div>

        <div className="rounded-[28px] border border-white/12 bg-[#0e0e16]/90 backdrop-blur-2xl p-7 sm:p-11 shadow-[0_30px_90px_rgba(0,0,0,0.6)] space-y-8 text-zinc-300 font-medium leading-relaxed">
          {children}
        </div>

        <MarketingStudioProofStrip className="mt-12" />
      </main>
    </MarketingShell>
  );
};
