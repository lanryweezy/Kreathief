import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, MotionConfig } from 'framer-motion';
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
import { Icons } from '../constants';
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
                <a
                  href="/auth?mode=signin"
                  className="hidden sm:block text-sm font-bold text-gray-400 hover:text-white transition-colors"
                >
                  Sign In
                </a>
                <button
                  onClick={onTryGuest || onGetStarted}
                  className="bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black px-3.5 py-2 sm:px-6 sm:py-2.5 rounded-full text-xs sm:text-sm font-black tracking-wide whitespace-nowrap shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_4px_12px_rgba(255,255,255,0.1)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_6px_20px_rgba(255,255,255,0.2)] transition-all transform hover:scale-105 active:scale-95"
                >
                  Get Started
                </button>

                {/* Mobile Menu Toggle */}
                <button
                  aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                  aria-expanded={isMobileMenuOpen}
                  className="md:hidden p-2 text-gray-400 hover:text-white transition-colors"
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                >
                  {isMobileMenuOpen ? <Icons.X className="w-6 h-6" /> : <Icons.Menu className="w-6 h-6" />}
                </button>
              </div>
            </div>

            {/* Mobile Menu Overlay */}
            <motion.div
              initial={false}
              animate={isMobileMenuOpen ? { height: 'auto', opacity: 1 } : { height: 0, opacity: 0 }}
              className="md:hidden overflow-hidden bg-surface-dark-0 border-b border-white/5 px-6"
            >
              <div className="flex flex-col py-8 gap-5">
                <a
                  href="#features"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-base font-bold tracking-wide text-gray-300 hover:text-white transition-colors"
                >
                  Features
                </a>
                <Link
                  to="/tools"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-base font-bold tracking-wide text-gray-300 hover:text-white transition-colors"
                >
                  Tools
                </Link>
                <Link
                  to="/mcp"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-base font-bold tracking-wide text-gray-300 hover:text-white transition-colors"
                >
                  MCP
                </Link>
                <Link
                  to="/arena"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-base font-bold tracking-wide text-gray-300 hover:text-white transition-colors"
                >
                  Arena
                </Link>
                <a
                  href="#pricing"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-base font-bold tracking-wide text-gray-300 hover:text-white transition-colors"
                >
                  Pricing
                </a>
                <Link
                  to="/blog"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-base font-bold tracking-wide text-gray-300 hover:text-white transition-colors"
                >
                  Blog
                </Link>
                <a
                  href="/auth?mode=signin"
                  className="w-full py-3.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold tracking-wider text-white text-center block"
                >
                  Sign In
                </a>
              </div>
            </motion.div>
          </nav>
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
