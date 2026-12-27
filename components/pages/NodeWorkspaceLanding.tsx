import React, { useEffect } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Icons } from '../../constants';
import { SEO } from '../SEO';
import { OptimizedPicture } from '../ui/OptimizedPicture';
import {
  MarketingShell,
  MARKETING_CARD_CLASS,
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
} from '../layout/MarketingShell';

export const NodeWorkspaceLanding: React.FC = () => {
  const navigate = useNavigate();
  const { scrollYProgress } = useScroll();
  const yHero = useTransform(scrollYProgress, [0, 1], [0, 180]);
  const opacityHero = useTransform(scrollYProgress, [0, 0.25], [1, 0.2]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleStart = () => {
    navigate('/auth?mode=signup&redirect=/editor');
  };

  return (
    <MarketingShell
      activeSection="node"
      ctaLabel="Try Nodes"
      onCtaClick={handleStart}
      heroBackdrop="/images/hero_ai_cinematic.webp"
      finalCtaTitle="The creative engine"
      finalCtaAccent="built to ship."
      finalCtaSubtitle="Chain multi-model AI generation, upscaling, cutouts, and editable vector artboards in one node workspace."
      finalCtaLabel="Start Building Free"
    >
      <SEO
        title="Kreathief Node Engine | One Infinite Creative Workspace"
        description="Moodboard, chain AI workflows, and combine multiple image, vector, and video models on a single infinite browser canvas."
        url="https://www.kreathief.com/node"
      />

      {/* Hero Section */}
      <section className="pt-14 pb-24 sm:pt-20 sm:pb-28 px-6 max-w-5xl mx-auto text-center relative z-10">
        <motion.div
          style={{ y: yHero, opacity: opacityHero }}
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-center"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-zinc-200 text-[11px] font-bold uppercase tracking-[0.18em] mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Kreathief Node Engine 2.0</span>
          </div>
          <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-[84px] font-black tracking-tighter mb-6 leading-[0.94] bg-clip-text text-transparent bg-gradient-to-b from-white via-white to-neutral-300">
            One Workspace.
            <br />
            Every Workflow.
          </h1>
          <p className="text-base sm:text-lg md:text-xl text-zinc-300 max-w-2xl mx-auto mb-10 leading-relaxed font-medium">
            Moodboard, chain AI workflows, and combine image, vector, mockup, and motion models on a single infinite
            canvas. Stop switching tabs and start building repeatable creative pipelines.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button type="button" onClick={handleStart} className={`${MARKETING_PRIMARY_CTA_CLASS} px-9 py-4`}>
              <Icons.Sparkles className="w-4 h-4" />
              <span>Launch Node Engine</span>
              <Icons.ArrowRight className="w-4 h-4" />
            </button>
            <Link to="/showcase" className={MARKETING_SECONDARY_CTA_CLASS}>
              Watch Live Demo
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Big Node Screenshot/Demo matching Home Page 3D frame */}
      <section className="relative px-6 max-w-[1320px] mx-auto pb-28 z-20">
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="relative rounded-[28px] overflow-hidden border border-white/15 bg-[#0e0e16]/95 shadow-[0_40px_100px_rgba(0,0,0,0.85)] aspect-video group"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080d] via-transparent to-transparent opacity-60 z-10 pointer-events-none" />
          <OptimizedPicture
            src="/images/screenshot_editor_main.webp"
            avifSrc="/images/screenshot_editor_main.avif"
            alt="Kreathief Node Engine Workspace"
            width={1920}
            height={1200}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="w-full h-full object-cover object-top scale-[1.01] group-hover:scale-[1.03] transition-transform duration-[1.5s] ease-out"
          />
        </motion.div>
      </section>

      {/* 3 Steps Section */}
      <section className="py-24 relative border-y border-white/10 bg-[#0b0b12]/70 z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">Pipeline Flow</span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tighter mt-2 text-white">How to start creating</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
            {[
              {
                num: '01',
                title: 'Drop a node',
                desc: 'Any prompt, reference image, brand kit, or raw footage becomes your starting point on the canvas.',
              },
              {
                num: '02',
                title: 'Chain your flow',
                desc: 'Connect nodes to mix models. Feed a Flux generated image into Luma for 3D, or route a vector to Recraft for styling.',
              },
              {
                num: '03',
                title: 'Export to layers',
                desc: 'Push any node output straight onto your editable Kreathief artboard for typography, CMYK PDF, PSD, or MP4 delivery.',
              },
            ].map((step, i) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: i * 0.15 }}
                className={`${MARKETING_CARD_CLASS} p-8 group`}
              >
                <div className="w-14 h-14 rounded-2xl bg-[#08080d] flex items-center justify-center border border-white/15 text-lg font-mono font-black text-white mb-6 group-hover:border-white/35 transition-colors">
                  {step.num}
                </div>
                <h3 className="text-2xl font-black tracking-tight mb-3 text-white">{step.title}</h3>
                <p className="text-zinc-400 text-sm sm:text-base leading-relaxed font-medium">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Deep Dives */}
      <section className="py-28 px-6 max-w-7xl mx-auto space-y-28 z-10 relative">
        <div className="flex flex-col md:flex-row items-center gap-12 lg:gap-16">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="w-full md:w-1/2 space-y-6"
          >
            <div className="w-12 h-12 rounded-xl bg-white/[0.06] border border-white/15 flex items-center justify-center text-white">
              <Icons.Layout className="w-6 h-6" />
            </div>
            <h2 className="text-4xl sm:text-5xl font-black tracking-tighter leading-[1.05] text-white">
              A visual workspace
            </h2>
            <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-lg font-medium">
              Kreathief Node Engine is a node-based editor where prompts, images, and video models connect into a single
              creative pipeline. No code. No switching tabs. Just drag, connect, and generate.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="w-full md:w-1/2"
          >
            <div className="aspect-square rounded-[28px] bg-[#0e0e16] border border-white/15 overflow-hidden relative shadow-[0_30px_90px_rgba(0,0,0,0.65)] p-2">
              <OptimizedPicture
                src="/images/bento_grid_features_1772681955750.webp"
                avifSrc="/images/bento_grid_features_1772681955750.avif"
                alt="Visual Workspace"
                width={1200}
                height={1200}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover rounded-[22px] relative z-10"
              />
            </div>
          </motion.div>
        </div>

        <div className="flex flex-col md:flex-row-reverse items-center gap-12 lg:gap-16">
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="w-full md:w-1/2 space-y-6"
          >
            <div className="w-12 h-12 rounded-xl bg-white/[0.06] border border-white/15 flex items-center justify-center text-white">
              <Icons.GitBranch className="w-6 h-6" />
            </div>
            <h2 className="text-4xl sm:text-5xl font-black tracking-tighter leading-[1.05] text-white">
              Multi-model in one graph
            </h2>
            <p className="text-base sm:text-lg text-zinc-400 leading-relaxed max-w-lg font-medium">
              Google, Flux, Luma, Recraft — run them side by side. Render an entire campaign using the best-of-breed
              model for each specific asset type, perfectly routed together.
            </p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="w-full md:w-1/2"
          >
            <div className="aspect-square rounded-[28px] bg-[#0e0e16] border border-white/15 overflow-hidden relative shadow-[0_30px_90px_rgba(0,0,0,0.65)] p-2">
              <OptimizedPicture
                src="/images/mockup_google_1790408643182.webp"
                avifSrc="/images/mockup_google_1790408643182.avif"
                alt="Multi-Model"
                width={1200}
                height={1200}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover rounded-[22px] relative z-10"
              />
            </div>
          </motion.div>
        </div>
      </section>
    </MarketingShell>
  );
};
