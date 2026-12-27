import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PLAN_LIST } from '../../config/plans';
import { SEO } from '../SEO';
import { Icons } from '../../constants';
import {
  MarketingShell,
  MarketingStudioProofStrip,
  MARKETING_CARD_CLASS,
  MARKETING_PRIMARY_CTA_CLASS,
  MARKETING_SECONDARY_CTA_CLASS,
} from '../layout/MarketingShell';

const FAQS = [
  {
    q: 'Is Kreathief Starter really free with no watermarks?',
    a: 'Yes. Starter includes unlimited canvas projects, 50 AI credits per month, transparent PNG, SVG, layered PSD, and 300 DPI CMYK PDF exports with zero watermarks and full commercial rights.',
  },
  {
    q: 'Do I need a credit card to try the editor?',
    a: 'No credit card is required to sign up and use Starter. You can also watch the full five-chapter live product demo and download real exported files at /showcase before creating an account.',
  },
  {
    q: 'Can I pay in NGN or USD?',
    a: 'Yes. Studio Pro is available in both USD ($19/mo or $15/mo billed annually) and NGN (28,500/mo or 23,750/mo billed annually) via Paystack.',
  },
  {
    q: 'Do I own everything I create and export?',
    a: 'Yes. Everything you design and export belongs to you with full commercial rights for client work, print production, merchandise, and marketing.',
  },
];

const COMPARISON_ROWS = [
  { feature: 'Layered editable AI designs (not flat PNGs)', kreathief: 'Included', typical: 'Often flat images' },
  {
    feature: 'Transparent PNG & SVG export on free plan',
    kreathief: 'Included (0 watermarks)',
    typical: 'Usually paywalled',
  },
  { feature: '300 DPI CMYK print-ready PDF with bleed', kreathief: 'Included', typical: 'Extra desktop app' },
  { feature: 'Layered PSD handoff export', kreathief: 'Included', typical: 'Rarely included' },
  { feature: 'Motion films, Lottie JSON & Grayscale QA', kreathief: 'Included', typical: 'Separate tool' },
  { feature: 'Commercial rights on free plan', kreathief: 'Full rights', typical: 'Often restricted' },
];

export const PricingPage: React.FC = () => {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('annual');
  const [currency, setCurrency] = useState<'USD' | 'NGN'>('USD');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const formatPrice = (usd: number, ngn: number) => {
    if (usd === 0) {
      return currency === 'USD' ? '$0' : 'NGN 0';
    }
    return currency === 'USD' ? `$${usd}` : `NGN ${ngn.toLocaleString('en-US')}`;
  };

  return (
    <MarketingShell
      activeSection="pricing"
      ctaLabel="Start Free"
      heroBackdrop="/images/hero_slide_6.webp"
      finalCtaTitle="Start free forever."
      finalCtaAccent="Upgrade when you scale."
      finalCtaSubtitle="50 monthly AI credits, transparent PNG, SVG, layered PSD, and 300 DPI CMYK PDF exports with zero watermarks."
      finalCtaLabel="Create Free Account"
    >
      <SEO
        title="Pricing — Free Starter, Studio Pro & Team Plans | Kreathief"
        description="Every core design and export tool free forever with 50 AI credits/mo, zero watermarks, transparent PNG, SVG, PSD, and 300 DPI CMYK PDF exports. Upgrade only for more AI credits."
        url="https://www.kreathief.com/pricing"
      />

      <main className="max-w-6xl mx-auto px-6 pt-10 pb-24 sm:pt-14 sm:pb-32 space-y-20">
        {/* Heading + Toggles */}
        <section className="text-center max-w-3xl mx-auto space-y-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-200">
            Simple, Transparent Pricing
          </span>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300">
            Every core export free forever. Pay only for more AI credits.
          </h1>
          <p className="text-zinc-300 text-base sm:text-lg leading-relaxed">
            No watermarks, no locked SVG or CMYK PDF exports, and full commercial rights starting on Starter.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <div className="inline-flex p-1 rounded-full border border-white/15 bg-[#0e0e16] text-xs">
              <button
                type="button"
                onClick={() => setBilling('monthly')}
                className={`px-4 py-1.5 rounded-full font-bold transition-colors ${
                  billing === 'monthly' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBilling('annual')}
                className={`px-4 py-1.5 rounded-full font-bold transition-colors ${
                  billing === 'annual' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Annual (Save 20%)
              </button>
            </div>

            <div className="inline-flex p-1 rounded-full border border-white/15 bg-[#0e0e16] text-xs font-mono">
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`px-3.5 py-1.5 rounded-full font-bold transition-colors ${
                  currency === 'USD' ? 'bg-white/15 text-white' : 'text-zinc-500 hover:text-white'
                }`}
              >
                USD
              </button>
              <button
                type="button"
                onClick={() => setCurrency('NGN')}
                className={`px-3.5 py-1.5 rounded-full font-bold transition-colors ${
                  currency === 'NGN' ? 'bg-white/15 text-white' : 'text-zinc-500 hover:text-white'
                }`}
              >
                NGN
              </button>
            </div>
          </div>
          <MarketingStudioProofStrip className="pt-2" />
        </section>

        {/* Plan Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {PLAN_LIST.map((plan) => {
            const usd = billing === 'annual' ? plan.annualPriceUsd : plan.monthlyPriceUsd;
            const ngn = billing === 'annual' ? plan.annualPriceNgn : plan.monthlyPriceNgn;
            const isPro = Boolean(plan.popular);
            return (
              <div
                key={plan.id}
                className={`rounded-[28px] p-8 flex flex-col justify-between border backdrop-blur-xl transition-all ${
                  isPro
                    ? 'border-white/30 bg-gradient-to-b from-[#171724] to-[#0e0e16] shadow-[0_30px_90px_rgba(0,0,0,0.65)]'
                    : 'border-white/10 bg-[#0e0e16]/85 hover:border-white/20'
                }`}
              >
                <div className="space-y-6">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xl font-black tracking-tight text-white">{plan.name}</h2>
                      {plan.badge && (
                        <span
                          className={`px-3 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider ${
                            isPro ? 'bg-white text-black' : 'bg-white/[0.07] text-zinc-300 border border-white/15'
                          }`}
                        >
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-zinc-400 leading-relaxed">{plan.description}</p>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-4xl font-black tracking-tight text-white whitespace-nowrap">
                      {formatPrice(usd, ngn)}
                    </span>
                    <span className="text-xs text-zinc-500 font-mono whitespace-nowrap">
                      / mo{billing === 'annual' && usd > 0 ? ' billed annually' : ''}
                    </span>
                  </div>

                  <ul className="space-y-3 text-sm text-zinc-300 border-t border-white/10 pt-6">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Icons.Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-8">
                  <Link
                    to={
                      plan.id === 'team'
                        ? '/contact'
                        : `/auth?mode=signup&redirect=${plan.id === 'pro' ? '/dashboard' : '/editor'}`
                    }
                    className={`w-full ${isPro ? MARKETING_PRIMARY_CTA_CLASS : MARKETING_SECONDARY_CTA_CLASS}`}
                  >
                    <span>{plan.ctaText}</span>
                    {isPro && <Icons.ArrowRight className="w-4 h-4" />}
                  </Link>
                </div>
              </div>
            );
          })}
        </section>

        {/* Honest Comparison Table */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                What you stop paying extra for
              </h2>
              <p className="text-zinc-400 text-sm mt-1">
                One workspace replacing separate vector, mockup, print-PDF, and motion subscriptions.
              </p>
            </div>
            <Link to="/showcase" className="text-xs font-mono font-bold text-white hover:underline">
              Watch live proof on /showcase -&gt;
            </Link>
          </div>
          <div className="rounded-[24px] border border-white/10 overflow-hidden bg-[#0e0e16]/90">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.04] text-zinc-400 font-mono text-xs uppercase border-b border-white/10">
                <tr>
                  <th className="py-4 px-6">Capability</th>
                  <th className="py-4 px-6 text-white">Kreathief Starter ($0)</th>
                  <th className="py-4 px-6">Typical Free Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="py-4 px-6 text-zinc-200 font-medium">{row.feature}</td>
                    <td className="py-4 px-6 text-emerald-400 font-bold">{row.kreathief}</td>
                    <td className="py-4 px-6 text-zinc-500">{row.typical}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ */}
        <section className="space-y-6">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">Common questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {FAQS.map((item) => (
              <div key={item.q} className={`${MARKETING_CARD_CLASS} p-7 space-y-2.5`}>
                <h3 className="font-bold text-white text-base tracking-tight">{item.q}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </MarketingShell>
  );
};
