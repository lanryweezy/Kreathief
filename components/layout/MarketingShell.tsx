import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Icons } from '../../constants';
import { Footer } from '../landing/BlogAndFooter';

export type MarketingNavSection =
  | 'home'
  | 'tools'
  | 'styles'
  | 'sizes'
  | 'compare'
  | 'pricing'
  | 'blog'
  | 'showcase'
  | 'node'
  | 'mcp'
  | 'arena'
  | 'static';

export const MARKETING_PRIMARY_CTA_CLASS =
  'inline-flex items-center justify-center gap-2.5 px-7 py-3.5 min-h-[46px] rounded-full border border-white/20 bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black hover:bg-neutral-100 text-xs sm:text-sm font-black uppercase tracking-wide whitespace-nowrap shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_4px_20px_rgba(255,255,255,0.15)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_8px_28px_rgba(255,255,255,0.28)] transition-all transform hover:scale-[1.03] active:scale-95';

export const MARKETING_SECONDARY_CTA_CLASS =
  'inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[46px] rounded-full border border-white/20 bg-black/50 backdrop-blur-md text-zinc-100 hover:text-white hover:bg-white/10 hover:border-white/35 text-xs sm:text-sm font-bold tracking-wide whitespace-nowrap transition-all';

export const MARKETING_CARD_CLASS =
  'rounded-[24px] bg-[#0e0e16]/90 backdrop-blur-xl border border-white/10 hover:border-white/25 transition-all duration-300 shadow-[0_20px_60px_rgba(0,0,0,0.45)]';

export const KreathiefLogoLockup: React.FC<{ to?: string; onClick?: () => void }> = ({ to = '/', onClick }) => {
  const inner = (
    <>
      <div className="w-10 h-10 aspect-square rounded-xl bg-[#09090b] border border-white/10 shadow-lg group-hover:border-white/25 group-hover:shadow-white/10 transition-all duration-500 overflow-hidden flex items-center justify-center shrink-0">
        <img src="/logo.svg" alt="Kreathief" className="w-7 h-7 object-contain" />
      </div>
      <span className="font-display font-bold text-xl tracking-tight text-white">Kreathief</span>
    </>
  );

  if (onClick) {
    return (
      <div className="flex items-center gap-3 group cursor-pointer shrink-0" onClick={onClick}>
        {inner}
      </div>
    );
  }

  return (
    <Link to={to} className="flex items-center gap-3 group cursor-pointer shrink-0">
      {inner}
    </Link>
  );
};

export const MarketingStudioProofStrip: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-400 ${className}`}
  >
    {['Editable SVG & PSD Layers', '300 DPI CMYK Print PDF', '3D Mockup Physics', 'Full Commercial Rights'].map(
      (item) => (
        <div key={item} className="inline-flex items-center gap-2">
          <span className="text-[#e6ff00] font-bold" aria-hidden="true">
            ✓
          </span>
          <span>{item}</span>
        </div>
      )
    )}
  </div>
);

interface MarketingShellProps {
  activeSection?: MarketingNavSection;
  ctaLabel?: string;
  ctaHref?: string;
  onCtaClick?: () => void;
  /** Optional cinematic top backdrop image matching the Home Page Hero aesthetic */
  heroBackdrop?: string | false;
  /** Show the dramatic Home Page acid-aura FinalCTA section above the footer */
  showFinalCta?: boolean;
  finalCtaTitle?: string;
  finalCtaAccent?: string;
  finalCtaSubtitle?: string;
  finalCtaLabel?: string;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ label: string; to: string; section: MarketingNavSection; isAnchor?: boolean }> = [
  { label: 'Features', to: '/#features', section: 'home', isAnchor: true },
  { label: 'Tools', to: '/tools', section: 'tools' },
  { label: 'MCP', to: '/mcp', section: 'mcp' },
  { label: 'Arena', to: '/arena', section: 'arena' },
  { label: 'Pricing', to: '/pricing', section: 'pricing' },
  { label: 'Blog', to: '/blog', section: 'blog' },
];

export const MarketingShell: React.FC<MarketingShellProps> = ({
  activeSection,
  ctaLabel = 'Get Started',
  ctaHref = '/auth?mode=signup&redirect=/editor',
  onCtaClick,
  heroBackdrop = '/images/hero_slide_1.webp',
  showFinalCta = true,
  finalCtaTitle = 'Your creative era',
  finalCtaAccent = 'starts today.',
  finalCtaSubtitle = 'Join 10,000+ creators pushing the boundaries of editable AI layouts, 3D mockups, and vector precision.',
  finalCtaLabel = 'Launch Studio',
  children,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) {
      return;
    }
    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting), { threshold: 0 });
      observer.observe(sentinel);
      return () => observer.disconnect();
    }
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-dvh bg-[#08080d] text-white selection:bg-white selection:text-black font-sans overflow-x-clip relative flex flex-col">
      {/* Global tactile noise overlay (exact Home Page texture) */}
      <div className="fixed inset-0 pointer-events-none z-[999] bg-noise opacity-[0.025] mix-blend-overlay" />

      {/* Top Cinematic Hero Atmosphere matching Home Page Hero.tsx */}
      <div className="absolute top-0 inset-x-0 h-[620px] pointer-events-none overflow-hidden select-none z-0">
        {heroBackdrop && (
          <img
            src={heroBackdrop}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="w-full h-full object-cover object-top opacity-[0.22] filter contrast-110 scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#08080d]/70 via-[#08080d]/70 to-[#08080d]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_50%_15%,rgba(255,255,255,0.06),transparent)]" />
        <div className="absolute inset-0 bg-dot-pattern opacity-[0.03] mix-blend-overlay" />
      </div>

      <div
        ref={sentinelRef}
        className="absolute top-0 left-0 w-full h-8 pointer-events-none -z-10"
        aria-hidden="true"
      />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-white focus:text-black focus:rounded-lg focus:text-sm focus:font-bold focus:outline-none focus:ring-2 focus:ring-white"
      >
        Skip to main content
      </a>

      {/* Navigation matching Home Page 1:1 */}
      <header>
        <nav
          aria-label="Main navigation"
          className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
            scrolled
              ? 'py-3 bg-black/85 backdrop-blur-2xl border-b border-white/10 shadow-2xl shadow-black/50'
              : 'py-5 bg-[#08080d]/55 backdrop-blur-xl border-b border-white/[0.05]'
          }`}
        >
          {scrolled && (
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          )}

          <div className="max-w-7xl mx-auto px-6 flex items-center justify-between gap-4">
            <KreathiefLogoLockup />

            <div className="hidden md:flex items-center gap-8">
              {NAV_ITEMS.map((item) => {
                const isActive = activeSection === item.section;
                const linkClass = `text-sm font-bold transition-colors relative group ${
                  isActive ? 'text-white' : 'text-gray-400 hover:text-white'
                }`;
                const underline = (
                  <span
                    className={`absolute -bottom-1 left-0 h-0.5 bg-gradient-to-r from-neutral-400 to-white transition-all ${
                      isActive ? 'w-full' : 'w-0 group-hover:w-full'
                    }`}
                  />
                );
                if (item.isAnchor) {
                  return (
                    <a key={item.label} href={item.to} className={linkClass}>
                      {item.label}
                      {underline}
                    </a>
                  );
                }
                return (
                  <Link key={item.label} to={item.to} className={linkClass}>
                    {item.label}
                    {underline}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-2 sm:gap-4 shrink-0">
              <Link
                to="/auth?mode=signin"
                className="hidden sm:block text-sm font-bold text-gray-400 hover:text-white transition-colors"
              >
                Sign In
              </Link>
              {onCtaClick ? (
                <button
                  type="button"
                  onClick={onCtaClick}
                  className="bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black px-3.5 py-2 sm:px-6 sm:py-2.5 rounded-full text-xs sm:text-sm font-black tracking-wide whitespace-nowrap shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_4px_12px_rgba(255,255,255,0.1)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_6px_20px_rgba(255,255,255,0.2)] transition-all transform hover:scale-105 active:scale-95"
                >
                  {ctaLabel}
                </button>
              ) : (
                <Link
                  to={ctaHref}
                  className="bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black px-3.5 py-2 sm:px-6 sm:py-2.5 rounded-full text-xs sm:text-sm font-black tracking-wide whitespace-nowrap shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_4px_12px_rgba(255,255,255,0.1)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_6px_20px_rgba(255,255,255,0.2)] transition-all transform hover:scale-105 active:scale-95"
                >
                  {ctaLabel}
                </Link>
              )}

              <button
                type="button"
                aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={isMobileMenuOpen}
                className="md:hidden p-2 text-gray-400 hover:text-white transition-colors"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              >
                {isMobileMenuOpen ? <Icons.X className="w-6 h-6" /> : <Icons.Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>

          <motion.div
            initial={false}
            animate={isMobileMenuOpen ? { height: 'auto', opacity: 1 } : { height: 0, opacity: 0 }}
            className="md:hidden overflow-hidden bg-[#08080d] border-b border-white/5 px-6"
          >
            <div className="flex flex-col py-7 gap-5">
              {NAV_ITEMS.map((item) =>
                item.isAnchor ? (
                  <a
                    key={item.label}
                    href={item.to}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-base font-bold tracking-wide text-gray-300 hover:text-white transition-colors"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-base font-bold tracking-wide text-gray-300 hover:text-white transition-colors"
                  >
                    {item.label}
                  </Link>
                )
              )}
              <Link
                to="/auth?mode=signin"
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full py-3.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold tracking-wider text-white text-center block"
              >
                Sign In
              </Link>
            </div>
          </motion.div>
        </nav>
      </header>

      <div id="main-content" className="relative z-10 flex-1 pt-20 sm:pt-24">
        {children}
      </div>

      {/* Dramatic Home Page Acid-Aura Final CTA */}
      {showFinalCta && (
        <section className="py-28 sm:py-36 relative bg-[#08080d] overflow-hidden flex flex-col items-center justify-center text-center border-t border-white/5">
          <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
            <img
              src="/images/cta_acid_aura.webp"
              alt=""
              aria-hidden="true"
              width="1024"
              height="535"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover object-center opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#08080d] via-transparent to-[#08080d]" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#08080d]/60 via-transparent to-[#08080d]/60" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_50%,rgba(8,8,13,0.3)_0%,rgba(8,8,13,0.68)_70%,rgba(8,8,13,0.96)_100%)]" />
          </div>

          <div className="max-w-4xl mx-auto px-6 relative z-10 flex flex-col items-center">
            <div className="w-12 h-12 rounded-2xl bg-[#09090b]/90 border border-white/15 shadow-2xl flex items-center justify-center mb-7">
              <img src="/logo.svg" alt="Kreathief" className="w-8 h-8 object-contain" />
            </div>

            <h2 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tighter text-white leading-[0.92] mb-6 drop-shadow-[0_4px_30px_rgba(0,0,0,0.9)]">
              {finalCtaTitle} <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-neutral-100 to-neutral-300">
                {finalCtaAccent}
              </span>
            </h2>

            <p className="text-base sm:text-xl text-neutral-200 max-w-2xl font-normal leading-relaxed mb-10 drop-shadow-[0_2px_16px_rgba(0,0,0,0.9)]">
              {finalCtaSubtitle}
            </p>

            {onCtaClick ? (
              <button
                type="button"
                onClick={onCtaClick}
                className="px-10 sm:px-14 py-4 sm:py-5 border border-white/20 bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black hover:bg-neutral-100 rounded-full font-black text-sm sm:text-base tracking-wide uppercase transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3 shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_8px_30px_rgba(0,0,0,0.6)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_12px_40px_rgba(0,0,0,0.8)] group mb-8"
              >
                <span>{finalCtaLabel}</span>
                <Icons.ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform duration-300" />
              </button>
            ) : (
              <Link
                to={ctaHref}
                className="px-10 sm:px-14 py-4 sm:py-5 border border-white/20 bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black hover:bg-neutral-100 rounded-full font-black text-sm sm:text-base tracking-wide uppercase transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3 shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_8px_30px_rgba(0,0,0,0.6)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_12px_40px_rgba(0,0,0,0.8)] group mb-8"
              >
                <span>{finalCtaLabel}</span>
                <Icons.ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform duration-300" />
              </Link>
            )}

            <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8 text-xs font-mono text-neutral-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
              <div className="flex items-center gap-2">
                <span className="text-[#e6ff00]">✓</span>
                <span>Free Tier Never Expires</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#e6ff00]">✓</span>
                <span>No Credit Card</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#e6ff00]">✓</span>
                <span>Export SVG, PNG, PDF</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Full Home Page Footer with unified Kreathief logo */}
      <Footer />
    </div>
  );
};
