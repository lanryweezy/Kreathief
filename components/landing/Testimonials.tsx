import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import { ScrollBoldLine } from './LandingUtils';
import { SpinningGlobe3D } from './SpinningGlobe3D';
import { Icons } from '../../constants';

interface ProofDeliverable {
  tag: string;
  title: string;
  summary: string;
  specs: string;
  href: string;
  image: string;
}

const VERIFIED_DELIVERABLES: ProofDeliverable[] = [
  {
    tag: '01 // DTC AD TESTING',
    title: '12 Editable Static Ad Angles + Meta CSV',
    summary:
      'Turn one product photo, headline, and NGN/USD/GBP/EUR offer into 12 campaign angles across 4:5, 9:16, and 1:1 with zero flat-image lock-in.',
    specs: 'ZIP + Meta Ads CSV · Editable Layers',
    href: '/editor?tool=ad-batch',
    image: '/arena/bench-opus-2-street-heart-drop.png',
  },
  {
    tag: '02 // LAUNCH CAMPAIGNS',
    title: '6-Piece Coordinated Launch Drop',
    summary:
      'One product URL or brief generates a 16:9 Launch Film frame, 9:16 Reel, 4:5 Feed post, X header, product card, and 450GSM mockup in one workspace.',
    specs: '6 Artboards · 1-Click ZIP + Studio Handoff',
    href: '/editor?tool=launch-drop',
    image: '/arena/bench-opus-3-payflow-fintech-ad.png',
  },
  {
    tag: '03 // PRINT & AGENCIES',
    title: '300 DPI CMYK Print PDF & Non-Flattened PSD',
    summary:
      'Export press-ready FOGRA39/SWOP CMYK PDFs with bleed and crop marks, live-text vector SVGs, and multi-layer PSD files that open cleanly in Photoshop.',
    specs: '300 DPI · Bleed & Crop Marks · Layered PSD',
    href: '/editor',
    image: '/images/blog_cmyk_print_proofing.webp',
  },
  {
    tag: '04 // EDITORIAL & PACKAGING',
    title: 'Original Visual Directions Before Layout',
    summary:
      'Explore genuinely distinct creative concepts with locked brief facts and automatic overlap/contrast checks — human taste stays in charge.',
    specs: 'Fact-Lock Audit · Auto Overlap & Contrast Check',
    href: '/editor',
    image: '/arena/bench-opus-1-maison-noir-perfume.png',
  },
  {
    tag: '05 // MOTION & REELS',
    title: 'Kinetic Launch Motion, Lottie JSON & MP4',
    summary:
      'Animate any layered poster with named motion recipes and 19 scene transitions, then export lightweight Lottie JSON, interactive HTML, or H.264 MP4.',
    specs: 'Lottie .json · HTML Embed · H.264 MP4',
    href: '/editor?tool=motion',
    image: '/arena/bench-opus-5-kano-roasters-coffee.png',
  },
  {
    tag: '06 // FOUNDING PILOT PROGRAM',
    title: 'Real Customer Case Studies — Built Live With You',
    summary:
      'We do not publish fake testimonials. Join our founding DTC and agency pilot cohort, ship your real campaign in Kreathief, and get featured here with permission.',
    specs: 'Direct Founder Onboarding · WhatsApp Support',
    href: '/for/ecommerce-dtc',
    image: '/images/blog_editable_ai_layouts.webp',
  },
];

export const Testimonials: React.FC = () => {
  const headingRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: headingRef,
    offset: ['start 85%', 'center 42%'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 24,
    restDelta: 0.001,
  });

  return (
    <section className="py-32 relative bg-surface-dark-0 overflow-hidden">
      <div className="absolute inset-0 bg-dot-pattern opacity-[0.08] pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[600px] bg-neutral-600/10 blur-[180px] rounded-full pointer-events-none" />

      <div
        ref={headingRef}
        className="max-w-7xl mx-auto px-6 relative z-10 text-center mb-16 flex flex-col items-center"
      >
        <h2 className="text-4xl sm:text-6xl md:text-7xl mb-6 tracking-tighter text-balance leading-[0.95]">
          <ScrollBoldLine text="Real deliverables." progress={smoothProgress} start={0} end={0.5} />
          <ScrollBoldLine
            text="Zero flat AI lock-in."
            progress={smoothProgress}
            start={0.4}
            end={1}
            trailing={<SpinningGlobe3D />}
          />
        </h2>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="text-base sm:text-lg text-neutral-400 font-normal max-w-2xl mx-auto"
        >
          Every workflow below runs directly in the browser today — with editable layers and commercial export files you
          actually own.
        </motion.p>
      </div>

      <div className="max-w-7xl mx-auto px-6 relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {VERIFIED_DELIVERABLES.map((item) => (
          <div
            key={item.tag}
            className="rounded-3xl bg-[#0e0e16] border border-white/10 hover:border-white/25 transition-all overflow-hidden flex flex-col justify-between shadow-xl group"
          >
            <div>
              <div className="h-48 w-full overflow-hidden bg-black/50 border-b border-white/10">
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
                />
              </div>
              <div className="p-6">
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber-300/90 mb-2">
                  {item.tag}
                </div>
                <h3 className="text-lg font-extrabold text-white tracking-tight mb-2">{item.title}</h3>
                <p className="text-sm text-neutral-400 leading-relaxed">{item.summary}</p>
              </div>
            </div>

            <div className="px-6 pb-6 pt-3 border-t border-white/5 flex items-center justify-between gap-3">
              <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">{item.specs}</span>
              <Link
                to={item.href}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white hover:text-amber-300 shrink-0 transition-colors"
              >
                <span>Open</span>
                <Icons.ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
