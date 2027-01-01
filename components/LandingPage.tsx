import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Hero } from './landing/Hero';
import { LogoTicker } from './landing/LogoTicker';
import { EditableVsFlatDemo } from './landing/EditableVsFlatDemo';
import { ModelIntegration } from './landing/ModelIntegration';
import { McpAgentShowcase } from './landing/McpAgentShowcase';
import { Features } from './landing/Features';
import { ScrollShowcase } from './landing/ScrollShowcase';
import { TemplateGallery } from './landing/TemplateGallery';
import { Stats, Pricing } from './landing/StatsAndPricing';
import { Testimonials } from './landing/Testimonials';
import { FAQSection } from './landing/FAQSection';
import { BlogPreview, Footer } from './landing/BlogAndFooter';
import { FinalCTA } from './landing/FinalCTA';
import { SEO } from './SEO';
import { MorphingNavPill } from './ui/MorphingNavPill';
import { analyticsService } from '../services/analyticsService';

interface LandingPageProps {
  onGetStarted: () => void;
  onTryGuest?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onGetStarted, onTryGuest }) => {
  const [scrolled, setScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    analyticsService.trackFunnelStep('landing_view', { slug: 'home' });
  }, []);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) {
      return;
    }

    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        ([entry]) => {
          setScrolled(!entry.isIntersecting);
        },
        { threshold: 0 }
      );
      observer.observe(sentinel);
      return () => observer.disconnect();
    } else {
      let ticking = false;
      const handleScroll = () => {
        if (!ticking) {
          requestAnimationFrame(() => {
            setScrolled(window.scrollY > 20);
            ticking = false;
          });
          ticking = true;
        }
      };
      window.addEventListener('scroll', handleScroll, { passive: true });
      return () => window.removeEventListener('scroll', handleScroll);
    }
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-surface-dark-0 text-white selection:bg-white selection:text-black font-sans overflow-x-clip relative">
        {/* Global tactile noise overlay */}
        <div className="fixed inset-0 pointer-events-none z-[999] bg-noise opacity-[0.025] mix-blend-overlay"></div>
        <div
          ref={sentinelRef}
          className="absolute top-0 left-0 w-full h-8 pointer-events-none -z-10"
          aria-hidden="true"
        />
        <SEO />

        {/* Skip navigation link for keyboard/screen reader users */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-brand-600 focus:text-white focus:rounded-lg focus:text-sm focus:font-bold focus:outline-none focus:ring-2 focus:ring-white"
        >
          Skip to main content
        </a>

        {/* Navigation */}
        <header>
          <nav
            className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
              scrolled
                ? 'py-3 bg-black/80 backdrop-blur-2xl border-b border-white/10 shadow-2xl shadow-black/50'
                : 'py-6 bg-transparent'
            }`}
          >
            {/* Navigation Laser Top Border */}
            {scrolled && (
              <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent"></div>
            )}

            <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
              <div
                className="flex items-center gap-3 group cursor-pointer"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                <div className="w-10 h-10 aspect-square rounded-xl bg-[#09090b] border border-white/10 shadow-lg group-hover:border-white/25 group-hover:shadow-white/10 transition-all duration-500 overflow-hidden flex items-center justify-center">
                  <img src="/logo.svg" alt="Kreathief" className="w-7 h-7 object-contain" />
                </div>
                <span className="font-display font-bold text-xl tracking-tight">Kreathief</span>
              </div>

              <div className="hidden md:flex items-center gap-8">
                <a
                  href="#features"
                  className="text-sm font-bold text-gray-400 hover:text-white transition-colors relative group"
                >
                  Features
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-neutral-400 to-white transition-all group-hover:w-full"></span>
                </a>
                <Link
                  to="/tools"
                  className="text-sm font-bold text-gray-400 hover:text-white transition-colors relative group"
                >
                  Tools
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-neutral-400 to-white transition-all group-hover:w-full"></span>
                </Link>
                <Link
                  to="/mcp"
                  className="text-sm font-bold text-gray-400 hover:text-white transition-colors relative group"
                >
                  MCP
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-neutral-400 to-white transition-all group-hover:w-full"></span>
                </Link>
                <Link
                  to="/arena"
                  className="text-sm font-bold text-gray-400 hover:text-white transition-colors relative group"
                >
                  Arena
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-neutral-400 to-white transition-all group-hover:w-full"></span>
                </Link>
                <a
                  href="#pricing"
                  className="text-sm font-bold text-gray-400 hover:text-white transition-colors relative group"
                >
                  Pricing
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-neutral-400 to-white transition-all group-hover:w-full"></span>
                </a>
                <Link
                  to="/blog"
                  className="text-sm font-bold text-gray-400 hover:text-white transition-colors relative group"
                >
                  Blog
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-neutral-400 to-white transition-all group-hover:w-full"></span>
                </Link>
              </div>

              <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                <Link
                  to="/auth?mode=signin"
                  className="hidden sm:block text-sm font-bold text-gray-400 hover:text-white transition-colors"
                >
                  Sign In
                </Link>
                <button
                  type="button"
                  onClick={onTryGuest || onGetStarted}
                  className="bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black px-4 py-2 sm:px-6 sm:py-2.5 rounded-full text-xs sm:text-sm font-black tracking-wide whitespace-nowrap shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_4px_12px_rgba(255,255,255,0.1)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_6px_20px_rgba(255,255,255,0.2)] transition-all transform hover:scale-105 active:scale-95"
                >
                  Get Started
                </button>
              </div>
            </div>
          </nav>

          {/* Mobile Bottom Smoked-Glass Morphing Navigation Pill */}
          <MorphingNavPill
            isOpen={isMobileMenuOpen}
            onToggle={() => setIsMobileMenuOpen((prev) => !prev)}
            onClose={() => setIsMobileMenuOpen(false)}
            onBrandClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            primaryItems={[
              { label: 'Features', to: '#features', isAnchor: true },
              { label: 'Tools', to: '/tools' },
              { label: 'Pricing', to: '#pricing', isAnchor: true },
              { label: 'MCP', to: '/mcp' },
              { label: 'Blog', to: '/blog' },
            ]}
            secondaryItems={[
              { label: 'Arena', to: '/arena' },
              { label: 'Sign In', to: '/auth?mode=signin' },
            ]}
            ctaLabel="Open Studio"
            onCtaClick={onTryGuest || onGetStarted}
          />
        </header>

        <main id="main-content">
          <Hero onGetStarted={onTryGuest || onGetStarted} />
          <LogoTicker />
          <EditableVsFlatDemo />
          <ModelIntegration />
          <McpAgentShowcase />
          <Features />
          <ScrollShowcase />
          <TemplateGallery onGetStarted={onTryGuest || onGetStarted} />
          <Stats />
          <Testimonials />
          <Pricing onPlanSelect={onGetStarted} />
          <FAQSection />
          <BlogPreview />
          <FinalCTA onGetStarted={onTryGuest || onGetStarted} />
        </main>

        <Footer />
      </div>
    </MotionConfig>
  );
};
