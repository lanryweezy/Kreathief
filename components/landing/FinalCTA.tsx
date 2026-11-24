import React, { useRef } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Icons } from '../../constants';
import { MagneticButton } from './LandingUtils';

interface FinalCTAProps {
  onGetStarted: () => void;
}

export const FinalCTA: React.FC<FinalCTAProps> = ({ onGetStarted }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 24,
    restDelta: 0.001,
  });
  const bgY = useTransform(smoothProgress, [0, 1], ['-6%', '6%']);
  const bgScale = useTransform(smoothProgress, [0, 0.5, 1], [1.02, 1.06, 1.02]);

  return (
    <section
      ref={sectionRef}
      className="py-44 relative bg-[#08080d] overflow-hidden flex flex-col items-center justify-center text-center"
    >
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
        <motion.div
          style={{ y: bgY, scale: bgScale }}
          className="absolute -inset-10 w-[calc(100%+80px)] h-[calc(100%+80px)]"
        >
          <img
            src="/images/cta_acid_aura.webp"
            alt="Kreathief Acid Aura"
            width="1024"
            height="535"
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-center"
          />
        </motion.div>
        {/* Subtle edge feathering so image melts into surrounding dark sections */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#08080d] via-transparent to-[#08080d]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#08080d]/60 via-transparent to-[#08080d]/60" />
        {/* Soft radial vignette to keep headline and button ultra-crisp and readable */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_50%,rgba(8,8,13,0.3)_0%,rgba(8,8,13,0.65)_70%,rgba(8,8,13,0.95)_100%)]" />
      </div>

      <div className="max-w-5xl mx-auto px-6 relative z-10 flex flex-col items-center">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-6xl sm:text-7xl md:text-9xl font-black tracking-tighter text-white leading-[0.88] mb-8 drop-shadow-[0_4px_30px_rgba(0,0,0,0.9)]"
        >
          Your creative era <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-neutral-100 to-neutral-300 drop-shadow-[0_4px_30px_rgba(0,0,0,0.9)]">
            starts today.
          </span>
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="text-lg sm:text-2xl text-neutral-100 max-w-2xl font-normal leading-relaxed mb-12 drop-shadow-[0_2px_16px_rgba(0,0,0,0.9)]"
        >
          Join 10,000+ creators pushing the boundaries of visual synthesis and vector precision.
        </motion.p>

        <MagneticButton strength={30}>
          <button
            onClick={onGetStarted}
            className="px-12 sm:px-16 py-5 sm:py-6 border border-white/20 bg-gradient-to-b from-white via-neutral-200 to-neutral-400 text-black hover:bg-neutral-100 rounded-full font-black text-base sm:text-lg tracking-wide uppercase transition-all transform active:scale-95 flex items-center justify-center gap-3 shadow-[inset_0_2px_4px_rgba(255,255,255,0.8),0_8px_30px_rgba(0,0,0,0.6)] hover:shadow-[inset_0_2px_4px_rgba(255,255,255,1),0_12px_40px_rgba(0,0,0,0.8)] group mb-10"
          >
            <span>Launch Studio</span>
            <Icons.ArrowRight className="w-5 h-5 group-hover:translate-x-1.5 transition-transform duration-300" />
          </button>
        </MagneticButton>

        <div className="flex flex-wrap items-center justify-center gap-8 text-xs font-mono text-neutral-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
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
  );
};
