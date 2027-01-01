import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useScroll, useTransform, useMotionValue, useSpring } from 'framer-motion';
import { Icons } from '../../constants';
import { MagneticButton } from './LandingUtils';
import { OptimizedPicture } from '../ui/OptimizedPicture';

interface HeroProps {
  onGetStarted: () => void;
}

interface HeroSlide {
  image: string;
  title: string;
}

const HERO_SLIDES: HeroSlide[] = [
  { image: '/images/hero_slide_1.webp', title: 'Cybernetic Avant-Garde' },
  { image: '/images/hero_slide_6.webp', title: 'Kinetic Pyrotechnics' },
  { image: '/images/hero_ai_cinematic.webp', title: 'Chiaroscuro Arena Synthesis' },
  { image: '/images/hero_slide_3.webp', title: 'Open Field Narrative Architecture' },
];

export const Hero: React.FC<HeroProps> = ({ onGetStarted }) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const { scrollY } = useScroll();

  // 3D Parallax Tilt for product canvas preview
  const frameRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 120, damping: 20 });

  const handleFrameMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!frameRef.current) {
      return;
    }
    const rect = frameRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x * 6);
    mouseY.set(-y * 6);
  };

  const handleFrameMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 14000);
    return () => clearInterval(timer);
  }, []);

  const bgY = useTransform(scrollY, [0, 800], [0, 80]);
  const previewRotateX = useTransform(scrollY, [0, 600], [4, 0]);
  const previewScale = useTransform(scrollY, [0, 600], [0.97, 1.07]);

  const currentSlide = HERO_SLIDES[activeSlide];

  return (
    <section className="relative pt-28 pb-16 sm:pt-36 md:pt-44 md:pb-28 overflow-hidden min-h-[100vh] flex flex-col items-center justify-start bg-[#08080d]">
      {/* Background Rotating Cinematic Imagery */}
      <div className="absolute top-0 inset-x-0 h-[85vh] pointer-events-none overflow-hidden select-none">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSlide}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
            style={{ y: bgY }}
            className="absolute inset-0 w-full h-full"
          >
            <img
              src={currentSlide.image}
              alt={currentSlide.title}
              width="1920"
              height="1080"
              decoding={activeSlide === 0 ? 'sync' : 'async'}
              className="w-full h-full object-cover object-top filter contrast-105"
            />
          </motion.div>
        </AnimatePresence>

        {/* High-contrast cinematic scrim for readable above-the-fold typography */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#08080d]/75 via-[#08080d]/45 to-[#08080d]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_20%,rgba(255,255,255,0.03),transparent)]" />
        <div className="absolute inset-0 bg-dot-pattern opacity-[0.03] mix-blend-overlay" />
      </div>

      <div className="max-w-[1400px] mx-auto px-6 mt-6 md:mt-10 relative z-10 w-full flex flex-col items-center">
        {/* Main Headline & Visible Value Proposition */}
        <div className="text-center w-full max-w-5xl mb-8 relative flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/15 bg-black/60 backdrop-blur-md text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-200 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            <span>Kreathief // Editable AI Creative Production Engine</span>
          </div>
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-[80px] font-black tracking-tighter leading-[0.95] text-white select-none text-balance">
            One product photo. <br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-white to-neutral-300 drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)]">
              A full, editable campaign.
            </span>
          </h1>
          <p className="mt-5 text-base sm:text-lg md:text-xl text-zinc-200 max-w-2xl leading-relaxed font-medium drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
            Describe what you are selling or upload a single product shot. Generate original directions, 12 Meta &amp;
            IG ad angles, 450GSM apparel mockups, and 300 DPI CMYK print files — with every headline, price, and layer
            100% editable.
          </p>
        </div>

        {/* Action Controls */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-6 z-20"
        >
          <MagneticButton strength={25}>
            <button
              onClick={onGetStarted}
              className="px-9 py-4 min-h-[48px] border border-white/20 bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black hover:bg-neutral-100 rounded-full font-black text-sm tracking-wide uppercase transition-all transform active:scale-95 flex items-center justify-center gap-3 shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_4px_20px_rgba(255,255,255,0.15)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_8px_30px_rgba(255,255,255,0.3)] group"
            >
              <span>Start Free in Studio</span>
              <Icons.ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-300" />
            </button>
          </MagneticButton>
          <Link
            to="/editor?tool=ad-batch"
            className="px-7 py-4 min-h-[48px] rounded-full border border-white/20 bg-black/60 backdrop-blur-md text-zinc-100 hover:text-white hover:bg-white/10 hover:border-white/35 font-bold text-sm tracking-wide transition-all flex items-center justify-center"
          >
            12-Angle Ad Studio
          </Link>
          <a
            href="https://wa.me/2348137502933?text=Hi%20Sulaiman%2C%20I%27d%20like%20a%2010-minute%20live%20Kreathief%20demo%20using%20one%20of%20our%20product%20photos."
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-4 min-h-[48px] rounded-full border border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 hover:text-white font-bold text-sm tracking-wide transition-all flex items-center justify-center"
          >
            Book 10-Min Live Demo
          </a>
        </motion.div>

        <div className="flex flex-wrap items-center justify-center gap-2 mb-5 z-20">
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-500 mr-1">
            Try instant preset:
          </span>
          <Link
            to="/editor?tool=ad-batch"
            className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-xs font-semibold text-zinc-200 transition-colors"
          >
            Skincare 12-Ad Pack
          </Link>
          <Link
            to="/editor?tool=mockup"
            className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-xs font-semibold text-zinc-200 transition-colors"
          >
            450GSM Hoodie Drop
          </Link>
          <Link
            to="/tools/coreldraw-alternative"
            className="px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-xs font-semibold text-zinc-200 transition-colors"
          >
            Print Flyer (300 DPI CMYK)
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] font-mono uppercase tracking-[0.16em] text-zinc-400 mb-6 z-20">
          <span>Originality: Divergent Directions</span>
          <span>Control: 100% Editable Layers</span>
          <span>Production: PSD · SVG · 300 DPI CMYK · MP4</span>
          <Link
            to="/mcp"
            className="text-amber-300 hover:text-amber-200 underline underline-offset-4 transition-colors"
          >
            Connect ChatGPT / Claude via MCP
          </Link>
        </div>

        {/* 3D PRODUCT CANVAS PREVIEW */}
        <div
          ref={frameRef}
          onMouseMove={handleFrameMouseMove}
          onMouseLeave={handleFrameMouseLeave}
          className="relative w-full max-w-[1320px] perspective-[2000px] mt-8"
        >
          {/* Ambient Subtle Glow */}
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-3/4 h-32 blur-[110px] rounded-full pointer-events-none bg-white/10" />
          <div className="absolute top-1/3 -left-20 w-72 h-72 bg-amber-600/5 blur-[100px] rounded-full pointer-events-none" />
          <div className="absolute top-1/3 -right-20 w-72 h-72 bg-neutral-600/5 blur-[100px] rounded-full pointer-events-none" />

          {/* Main Central Product Frame */}
          <motion.div
            style={{
              rotateX: previewRotateX,
              scale: previewScale,
              rotateY: springX,
              transformOrigin: 'top center',
            }}
            initial={{ opacity: 0.94, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0, ease: [0.16, 1, 0.3, 1] }}
            className="w-full rounded-[24px] sm:rounded-[32px] border border-white/15 bg-[#0e0e16]/95 backdrop-blur-3xl shadow-[0_40px_100px_rgba(0,0,0,0.85)] overflow-hidden relative group"
          >
            {/* Real Kreathief Studio Screenshot */}
            <div className="relative overflow-hidden w-full bg-[#0c0c10]">
              <OptimizedPicture
                src="/images/screenshot_editor_main.webp"
                avifSrc="/images/screenshot_editor_main.avif"
                alt="Kreathief Studio interface showing live canvas, templates, and design tools"
                width={1920}
                height={1200}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="w-full h-auto block select-none pointer-events-none"
              />
            </div>
          </motion.div>

          {/* Smooth Bottom Fade Transition */}
          <div className="absolute -bottom-10 inset-x-0 h-40 bg-gradient-to-t from-[#08080d] via-[#08080d]/80 to-transparent z-20 pointer-events-none" />
        </div>
      </div>
    </section>
  );
};
