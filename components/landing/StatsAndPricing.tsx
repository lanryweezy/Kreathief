import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useInView, useMotionValue, useSpring } from 'framer-motion';
import { Icons } from '../../constants';
import { PLAN_LIST, PLATFORM_METRICS } from '../../config/plans';
import { PricingGoldBrickStage, type GoldBurstSignal } from './PricingGoldBrickStage';

const AnimatedNumber: React.FC<{ value: number; suffix?: string; prefix?: string }> = ({
  value,
  suffix = '',
  prefix = '',
}) => {
  const [display, setDisplay] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true });

  useEffect(() => {
    if (!isInView) {
      return;
    }
    const start = 0;
    const duration = 1600;
    const startTime = performance.now();

    const updateCounter = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = Math.floor(start + (value - start) * ease);
      setDisplay(current);

      if (progress < 1) {
        requestAnimationFrame(updateCounter);
      }
    };

    requestAnimationFrame(updateCounter);
  }, [isInView, value]);

  return (
    <span ref={ref}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
};

export const Stats: React.FC = () => {
  return (
    <div className="py-24 border-y border-white/5 bg-[#0a0a10]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12 text-center items-center">
          <div className="group">
            <div className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-1.5 tracking-tight text-white group-hover:text-neutral-300 transition-colors">
              <AnimatedNumber value={PLATFORM_METRICS.adAnglesPerPhoto} />
            </div>
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-neutral-400">
              Editable Ad Angles / Photo
            </div>
          </div>

          <div className="group">
            <div className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-1.5 tracking-tight text-white group-hover:text-neutral-300 transition-colors">
              <AnimatedNumber value={PLATFORM_METRICS.printDpiStandard} suffix=" DPI" />
            </div>
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-neutral-400">
              CMYK Print PDF &amp; PSD
            </div>
          </div>

          <div className="group">
            <div className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-1.5 tracking-tight text-white group-hover:text-neutral-300 transition-colors">
              <AnimatedNumber value={PLATFORM_METRICS.mcpToolsCount} />
            </div>
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-neutral-400">Live MCP Studio Tools</div>
          </div>

          <div className="group">
            <div className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-1.5 tracking-tight text-white group-hover:text-neutral-300 transition-colors">
              <AnimatedNumber value={PLATFORM_METRICS.exportFormatsCount} />
            </div>
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-neutral-400">
              Commercial Export Formats
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const CampaignCostEstimator: React.FC = () => {
  const [campaignsPerMonth, setCampaignsPerMonth] = useState(4);
  const [costPerCampaignUsd, setCostPerCampaignUsd] = useState(150);

  const currentMonthlySpend = campaignsPerMonth * costPerCampaignUsd;
  const kreathiefAnnualMonthly = 15;
  const illustrativeDelta = Math.max(0, currentMonthlySpend - kreathiefAnnualMonthly);

  return (
    <div
      data-testid="campaign-cost-estimator"
      className="mt-12 p-6 sm:p-8 rounded-3xl bg-[#0e0e16]/90 border border-white/10"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-xl">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-400 mb-2">
            Illustrative Campaign Spend Estimator (Not Measured Savings)
          </div>
          <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white mb-2">
            Compare outsourced per-campaign spend vs. Studio Pro.
          </h3>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            Adjust your typical monthly campaign volume and external design cost below to calculate an illustrative
            budget comparison against Studio Pro ($15/mo billed annually).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1 max-w-2xl">
          <div className="p-4 rounded-2xl bg-black/45 border border-white/10">
            <label
              htmlFor="est-campaigns-range"
              className="flex items-center justify-between text-[11px] font-mono text-zinc-300 mb-2"
            >
              <span>Campaigns / mo</span>
              <span className="text-white font-bold">{campaignsPerMonth}</span>
            </label>
            <input
              id="est-campaigns-range"
              type="range"
              min={1}
              max={20}
              value={campaignsPerMonth}
              onChange={(e) => setCampaignsPerMonth(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          <div className="p-4 rounded-2xl bg-black/45 border border-white/10">
            <label
              htmlFor="est-cost-range"
              className="flex items-center justify-between text-[11px] font-mono text-zinc-300 mb-2"
            >
              <span>Cost / campaign</span>
              <span className="text-white font-bold">${costPerCampaignUsd}</span>
            </label>
            <input
              id="est-cost-range"
              type="range"
              min={25}
              max={500}
              step={25}
              value={costPerCampaignUsd}
              onChange={(e) => setCostPerCampaignUsd(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex flex-col justify-between">
            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300">Illustrative Difference</div>
            <div className="text-2xl font-black text-white mt-1">
              ${illustrativeDelta.toLocaleString()}
              <span className="text-xs font-mono text-zinc-400">/mo</span>
            </div>
            <div className="text-[10px] font-mono text-zinc-400">
              ${currentMonthlySpend.toLocaleString()} vs. ${kreathiefAnnualMonthly}/mo Pro
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PricingProps {
  onPlanSelect: () => void;
}

interface ResolvedPlanCard {
  id: 'free' | 'pro' | 'team';
  name: string;
  windowLabel: string;
  price: string;
  description: string;
  features: string[];
  button: string;
  popular: boolean;
}

const WINDOW_LABELS: Record<'free' | 'pro' | 'team', string> = {
  free: 'starter.studio',
  pro: 'studio-pro.studio',
  team: 'team-studio.studio',
};

interface InteractivePricingCardProps {
  plan: ResolvedPlanCard;
  idx: number;
  isActive: boolean;
  annualBilling: boolean;
  pulseSeq: number;
  onCardClick: () => void;
  onPlanSelect: () => void;
}

const InteractivePricingCard: React.FC<InteractivePricingCardProps> = ({
  plan,
  idx,
  isActive,
  annualBilling,
  pulseSeq,
  onCardClick,
  onPlanSelect,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 24 });
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 24 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }
    const xPct = (e.clientX - rect.left) / rect.width - 0.5;
    const yPct = (e.clientY - rect.top) / rect.height - 0.5;
    rawRotateY.set(xPct * 7);
    rawRotateX.set(-yPct * 7);
  };

  const handleMouseLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  return (
    <motion.div
      ref={cardRef}
      data-testid={`pricing-card-${plan.id}`}
      data-active={isActive ? 'true' : 'false'}
      data-pulse-seq={pulseSeq}
      tabIndex={0}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onCardClick}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget && (e.target as HTMLElement).closest('button')) {
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onCardClick();
        }
      }}
      whileTap={{ scale: 0.985 }}
      animate={{
        y: isActive ? -10 : 0,
        scale: isActive ? 1.015 : 1,
      }}
      transition={{
        type: 'spring',
        stiffness: 340,
        damping: 26,
        delay: pulseSeq === 0 ? idx * 0.08 : 0,
      }}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 1100,
      }}
      className={
        'group rounded-[28px] bg-[#0c0b0f]/82 backdrop-blur-md flex flex-col justify-between relative overflow-hidden cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 transition-[border-color,box-shadow] duration-300 ' +
        (isActive
          ? 'border border-amber-300/60 shadow-[0_24px_72px_-12px_rgba(245,158,11,0.28),inset_0_1px_0_rgba(255,246,194,0.28)]'
          : 'border border-white/12 hover:border-amber-200/30 shadow-[0_18px_44px_-16px_rgba(0,0,0,0.75)]')
      }
    >
      {/* Kinetic Click Shockwave Border Pulse */}
      <AnimatePresence>
        {pulseSeq > 0 && (
          <motion.div
            key={`ring-${pulseSeq}`}
            initial={{ opacity: 0.9, scale: 0.97 }}
            animate={{ opacity: 0, scale: 1.03 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 rounded-[28px] border-2 border-amber-300/85 z-30"
          />
        )}
      </AnimatePresence>

      {/* Kinetic Diagonal Light Sweep Across Frosted Card Surface */}
      <AnimatePresence>
        {pulseSeq > 0 && (
          <motion.div
            key={`sheen-${pulseSeq}`}
            initial={{ x: '-130%', opacity: 0 }}
            animate={{ x: '230%', opacity: [0, 0.45, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
            style={{ skewX: -18 }}
            className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-amber-100/25 to-transparent z-20"
          />
        )}
      </AnimatePresence>

      <div>
        {/* HeyClicky-Inspired Tactile Studio Window Titlebar */}
        <div className="px-6 py-3.5 border-b border-white/10 bg-black/55 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <motion.span
              animate={{
                scale: pulseSeq > 0 ? [1, 1.35, 1] : 1,
                backgroundColor: isActive ? '#fde047' : 'rgba(255, 255, 255, 0.16)',
              }}
              transition={{ duration: 0.28 }}
              className="w-2.5 h-2.5 rounded-full inline-block"
            />
            <motion.span
              animate={{
                scale: pulseSeq > 0 ? [1, 1.35, 1] : 1,
                backgroundColor: isActive ? '#f59e0b' : 'rgba(255, 255, 255, 0.12)',
              }}
              transition={{ duration: 0.28, delay: 0.04 }}
              className="w-2.5 h-2.5 rounded-full inline-block"
            />
            <motion.span
              animate={{
                scale: pulseSeq > 0 ? [1, 1.35, 1] : 1,
                backgroundColor: isActive ? '#b45309' : 'rgba(255, 255, 255, 0.08)',
              }}
              transition={{ duration: 0.28, delay: 0.08 }}
              className="w-2.5 h-2.5 rounded-full inline-block"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono tracking-wide text-neutral-400">{plan.windowLabel}</span>
            {plan.popular && (
              <span className="text-[10px] font-mono font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-300/15 text-amber-200 border border-amber-300/35">
                Most Popular
              </span>
            )}
          </div>
        </div>

        <div className="p-7 sm:p-9 pb-0">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-mono uppercase tracking-[0.25em] text-amber-200/90 font-bold">{plan.name}</h3>
            {isActive && (
              <motion.span
                layoutId="active-plan-indicator"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="text-[10px] font-mono uppercase tracking-widest text-amber-300 font-bold"
              >
                Selected
              </motion.span>
            )}
          </div>

          <p className="text-sm text-neutral-300/90 mb-6 min-h-[42px] leading-relaxed">{plan.description}</p>

          {/* Mechanical Odometer Price Transition */}
          <div className="flex items-baseline gap-2 mb-7 overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${plan.price}-${annualBilling ? 'annual' : 'monthly'}`}
                initial={{ y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1, scale: pulseSeq > 0 ? [1, 1.05, 1] : 1 }}
                exit={{ y: -18, opacity: 0 }}
                transition={{
                  y: { type: 'spring', stiffness: 380, damping: 28 },
                  opacity: { duration: 0.2 },
                  scale: { duration: 0.3 },
                }}
                className="text-6xl font-black text-white tracking-tighter inline-block"
              >
                {'$' + plan.price}
              </motion.span>
            </AnimatePresence>
            <span className="text-neutral-400 text-sm font-medium">/ month</span>
          </div>

          <div className="h-px bg-white/10 w-full mb-7" />

          <ul className="space-y-3.5 mb-9">
            {plan.features.map((f, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-neutral-200/95">
                <motion.span
                  key={`chk-${i}-${pulseSeq}`}
                  animate={pulseSeq > 0 ? { scale: [1, 1.35, 1] } : { scale: 1 }}
                  transition={{ delay: i * 0.03, duration: 0.28 }}
                  className="inline-flex shrink-0 mt-0.5"
                >
                  <Icons.Check
                    className={`w-4 h-4 transition-colors duration-300 ${
                      isActive ? 'text-amber-300' : 'text-neutral-400'
                    }`}
                  />
                </motion.span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="p-7 sm:p-9 pt-0">
        <motion.button
          type="button"
          whileTap={{ y: 2, scale: 0.98 }}
          onClick={(e) => {
            e.stopPropagation();
            onCardClick();
            onPlanSelect();
          }}
          className={
            'w-full py-4 rounded-2xl font-bold text-sm uppercase tracking-wider transition-all cursor-pointer ' +
            (isActive
              ? 'bg-gradient-to-b from-[#fffbeb] via-[#fde68a] to-[#f59e0b] text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_6px_24px_rgba(245,158,11,0.32)] hover:brightness-105'
              : 'bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/15 hover:border-amber-200/40')
          }
        >
          {plan.button}
        </motion.button>
      </div>
    </motion.div>
  );
};

export const Pricing: React.FC<PricingProps> = ({ onPlanSelect }) => {
  const [annualBilling, setAnnualBilling] = useState(true);
  const [activeCardIdx, setActiveCardIdx] = useState(1);
  const [clickPulse, setClickPulse] = useState<{ idx: number; seq: number }>({ idx: 1, seq: 0 });
  const [burstSignal, setBurstSignal] = useState<GoldBurstSignal | null>(null);
  const burstSeqRef = useRef(0);

  const fireBurst = (xRatio: number, count: number) => {
    burstSeqRef.current += 1;
    setBurstSignal({ seq: burstSeqRef.current, xRatio, count });
  };

  const plans: ResolvedPlanCard[] = PLAN_LIST.map((plan) => ({
    id: plan.id,
    name: plan.name,
    windowLabel: WINDOW_LABELS[plan.id],
    price: String(annualBilling ? plan.annualPriceUsd : plan.monthlyPriceUsd),
    description: plan.description,
    features: plan.features,
    button: plan.ctaText,
    popular: Boolean(plan.popular),
  }));

  const handleBillingChange = (annual: boolean) => {
    if (annual === annualBilling) {
      return;
    }
    setAnnualBilling(annual);
    fireBurst(0.5, 10);
  };

  return (
    <section id="pricing" className="py-36 pb-48 relative overflow-hidden bg-[#09080a]">
      <PricingGoldBrickStage burst={burstSignal} />

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="text-center mb-20">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-5xl sm:text-6xl md:text-8xl font-black mb-6 tracking-tighter text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]"
          >
            Simple, transparent plans.
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-lg sm:text-xl text-neutral-300 font-normal max-w-2xl mx-auto mb-10 drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)]"
          >
            Begin completely free. Upgrade when your volume scales. Cancel whenever you choose.
          </motion.p>

          <div className="inline-flex items-center gap-2 p-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 shadow-xl">
            <button
              type="button"
              onClick={() => handleBillingChange(false)}
              aria-label="Switch to monthly billing"
              aria-pressed={!annualBilling}
              className="relative px-5 py-2 rounded-full text-xs font-bold transition-colors"
            >
              {!annualBilling && (
                <motion.span
                  layoutId="pricing-billing-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-white shadow-md"
                />
              )}
              <span className={`relative z-10 ${!annualBilling ? 'text-black' : 'text-neutral-300 hover:text-white'}`}>
                Monthly Billing
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleBillingChange(true)}
              aria-label="Switch to annual billing"
              aria-pressed={annualBilling}
              className="relative px-5 py-2 rounded-full text-xs font-bold transition-colors flex items-center gap-2"
            >
              {annualBilling && (
                <motion.span
                  layoutId="pricing-billing-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-gradient-to-b from-[#fef3c7] via-[#fde68a] to-[#f59e0b] shadow-[0_4px_18px_rgba(245,158,11,0.35)]"
                />
              )}
              <span className={`relative z-10 ${annualBilling ? 'text-black' : 'text-neutral-300 hover:text-white'}`}>
                Annual Billing
              </span>
              <span
                className={`relative z-10 text-[10px] uppercase font-mono px-2 py-0.5 rounded-full font-black ${
                  annualBilling ? 'bg-black/15 text-black' : 'bg-white/15 text-amber-200'
                }`}
              >
                SAVE 20%
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {plans.map((plan, idx) => (
            <InteractivePricingCard
              key={plan.id}
              plan={plan}
              idx={idx}
              isActive={activeCardIdx === idx}
              annualBilling={annualBilling}
              pulseSeq={clickPulse.idx === idx ? clickPulse.seq : 0}
              onCardClick={() => {
                setActiveCardIdx(idx);
                setClickPulse((prev) => ({ idx, seq: prev.seq + 1 }));
                fireBurst((idx + 0.5) / plans.length, 16);
              }}
              onPlanSelect={onPlanSelect}
            />
          ))}
        </div>

        {/* Illustrative Campaign Cost Estimator (Transparent Arithmetic — Clearly Labeled Illustrative) */}
        <CampaignCostEstimator />

        {/* Done-With-You Paid Pilot & Live Demo Direct Conversion Strip */}
        <div className="mt-12 p-7 sm:p-9 rounded-3xl bg-[#111118]/90 border border-amber-400/25 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-amber-300 mb-2">
              Done-With-You Campaign Pilot // Paystack NGN &amp; Stripe USD/EUR
            </div>
            <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white mb-2">
              Want us to build your first 12-angle campaign live on your product?
            </h3>
            <p className="text-sm text-neutral-300 leading-relaxed">
              Send one product photo on WhatsApp. We run a 10-minute live studio demo, hand you editable Kreathief files
              (Meta ads, carousel, mockup, and print PDF), and set up your brand kit so your team can iterate weekly.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="https://wa.me/2348137502933?text=Hi%20Sulaiman%2C%20I%20want%20to%20book%20a%2010-minute%20Kreathief%20live%20demo%20%2F%20paid%20campaign%20pilot%20for%20our%20brand."
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3.5 rounded-2xl bg-gradient-to-b from-[#fffbeb] via-[#fde68a] to-[#f59e0b] text-black font-black text-xs uppercase tracking-wider hover:brightness-105 transition-all"
            >
              WhatsApp for Live Demo
            </a>
            <button
              type="button"
              onClick={onPlanSelect}
              className="px-5 py-3.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
            >
              View Credit Packs
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
