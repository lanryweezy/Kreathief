import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useTransform, useMotionValue, useSpring } from 'framer-motion';
import { Icons } from '../../constants';
import { MagneticButton } from './LandingUtils';
import { OptimizedPicture } from '../ui/OptimizedPicture';

interface HeroProps {
  onGetStarted: () => void;
}

type StudioMode = 'diffusion' | 'vector' | 'spatial' | 'director';

interface HeroSlide {
  image: string;
  tag: string;
  title: string;
  prompt: string;
  palette: string[];
  vectorNodes: number;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    image: '/images/hero_slide_1.webp',
    tag: 'FASHION & EDITORIAL',
    title: 'Cybernetic Avant-Garde',
    prompt:
      'avant-garde fashion portrait, chrome liquid jewelry, hyper-detailed chiaroscuro, high-gloss studio lighting, 8k resolution',
    palette: ['#0A0A0F', '#8B5CF6', '#EC4899', '#E0E7FF'],
    vectorNodes: 184,
  },
  {
    image: '/images/hero_slide_6.webp',
    tag: 'CINEMATOGRAPHY',
    title: 'Kinetic Pyrotechnics',
    prompt:
      'kinetic dynamic motion blur, high-velocity sparks, neon ember trails, cinematic anamorphic widescreen bokeh',
    palette: ['#07070B', '#F59E0B', '#EF4444', '#FDE68A'],
    vectorNodes: 242,
  },
  {
    image: '/images/hero_ai_cinematic.webp',
    tag: 'CREATIVE DIRECTION',
    title: 'Chiaroscuro Arena Synthesis',
    prompt:
      'cinematic gladiatorial arena, dramatic baroque lighting, sculptural silhouette, gold Leaf embroidery, architectural tension',
    palette: ['#09090E', '#6366F1', '#A855F7', '#C7D2FE'],
    vectorNodes: 156,
  },
  {
    image: '/images/hero_slide_3.webp',
    tag: 'SPATIAL SURREALISM',
    title: 'Open Field Narrative Architecture',
    prompt:
      'surrealist brutalist monolith in open misty grassland, atmospheric fog, photorealistic natural materials, dawn ambient glow',
    palette: ['#060609', '#10B981', '#06B6D4', '#A7F3D0'],
    vectorNodes: 198,
  },
];

export const Hero: React.FC<HeroProps> = ({ onGetStarted }) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeMode, setActiveMode] = useState<StudioMode>('diffusion');
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [seed, setSeed] = useState(8492041);
  const { scrollY } = useScroll();

  // 3D Parallax Tilt for product canvas preview
  const frameRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 120, damping: 20 });
  const springY = useSpring(mouseY, { stiffness: 120, damping: 20 });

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

  const triggerSynthesisSimulation = () => {
    setIsSynthesizing(true);
    setSeed(Math.floor(Math.random() * 9000000) + 1000000);
    setTimeout(() => {
      setIsSynthesizing(false);
    }, 1200);
  };

  const bgY = useTransform(scrollY, [0, 800], [0, 80]);
  const previewRotateX = useTransform(scrollY, [0, 600], [4, 0]);
  const previewScale = useTransform(scrollY, [0, 600], [0.97, 1.07]);

  const currentSlide = HERO_SLIDES[activeSlide];

  return (
    <section className="relative pt-24 pb-16 sm:pt-32 md:pt-36 md:pb-28 overflow-hidden min-h-[100vh] md:min-h-[110vh] flex flex-col items-center justify-start bg-[#08080d]">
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

        {/* Cinematic Vignette & Grain */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#08080d]/25 via-transparent via-80% to-[#08080d]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_20%,rgba(255,255,255,0.02),transparent)]" />
        <div className="absolute inset-0 bg-dot-pattern opacity-[0.03] mix-blend-overlay" />
      </div>

      <div className="max-w-[1400px] mx-auto px-6 mt-4 md:mt-6 relative z-10 w-full flex flex-col items-center">
        {/* Main Headline */}
        <div className="text-center w-full max-w-5xl mb-7 relative flex flex-col items-center">
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-[80px] font-black tracking-tighter leading-[0.95] text-white select-none text-balance">
            Design at the <br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-white to-neutral-200 drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)]">
              speed of thought.
            </span>
            <span className="sr-only">
              {' '}
              — AI Creative Studio for Vector Graphics, Brand Campaigns, and Print Design
            </span>
          </h1>
          <p className="mt-5 max-w-2xl text-sm sm:text-base md:text-lg text-zinc-300/90 font-medium leading-relaxed text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]">
            The AI creative studio that builds editable vector layers, 3D mockups, and 300 DPI print-ready CMYK PDFs
            directly in your browser.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-col items-center justify-center gap-3 mb-6 z-20">
          <MagneticButton strength={25}>
            <button
              onClick={onGetStarted}
              className="px-9 py-4 border border-white/20 bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black hover:bg-neutral-100 rounded-full font-black text-sm tracking-wide uppercase transition-all transform active:scale-95 flex items-center justify-center gap-3 shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_4px_20px_rgba(255,255,255,0.15)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_8px_30px_rgba(255,255,255,0.3)] group"
            >
              <span>Start Free Studio</span>
              <Icons.ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-300" />
            </button>
          </MagneticButton>
          <p className="text-[11px] sm:text-xs font-medium text-zinc-300 text-center tracking-wide drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)]">
            50 free AI credits/mo · No card required · PNG, SVG, PSD &amp; Print PDF
          </p>
        </div>

        {/* 3D PRODUCT CANVAS PREVIEW */}
        <div
          ref={frameRef}
          onMouseMove={handleFrameMouseMove}
          onMouseLeave={handleFrameMouseLeave}
          className="relative w-full max-w-[1320px] perspective-[2000px] mt-4 md:mt-6"
        >
          {/* Ambient Subtle Glow based on active mode */}
          <div
            className={`absolute -top-12 left-1/2 -translate-x-1/2 w-3/4 h-32 blur-[110px] rounded-full pointer-events-none transition-colors duration-700 ${
              activeMode === 'diffusion'
                ? 'bg-purple-600/15'
                : activeMode === 'vector'
                  ? 'bg-emerald-600/15'
                  : activeMode === 'spatial'
                    ? 'bg-cyan-600/15'
                    : 'bg-pink-600/15'
            }`}
          />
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
            initial={{ opacity: 0, y: 80 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.2, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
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
