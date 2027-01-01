import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CREDIT_PACKS,
  PLAN_LIST,
  formatBillingPrice,
  type BillingCurrency,
  type CreditPackConfig,
} from '../../config/plans';
import { geoService } from '../../services/geoService';
import { billingService } from '../../services/billingService';
import { useStore } from '../../store/useStore';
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
    q: 'Can I buy AI credits without a monthly subscription?',
    a: 'Yes. Flexible pay-as-you-go Credit Packs (+200, +1,000, or +2,500 AI credits) work with zero recurring subscription and never expire.',
  },
  {
    q: 'Can I pay with Naira/African cards or global USD/EUR cards?',
    a: 'Yes. Local Naira and African cards, bank transfer, and USSD route cleanly through Paystack. Global USD and EUR cards plus Apple Pay route through Stripe.',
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
  { feature: 'Custom font upload (.TTF / .OTF / .WOFF2)', kreathief: 'Included Free', typical: 'Paid Pro only' },
  {
    feature: 'Flexible no-expiry AI credit top-up packs',
    kreathief: 'Paystack + Stripe',
    typical: 'Subscription lock-in',
  },
  { feature: 'Commercial rights on free plan', kreathief: 'Full rights', typical: 'Often restricted' },
];

export const PricingPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useStore((s) => s.user);
  const addToast = useStore((s) => s.addToast);
  const [billing, setBilling] = useState<'monthly' | 'annual'>('annual');
  const [currency, setCurrency] = useState<BillingCurrency>(() => {
    const detected = geoService.detectSync();
    if (detected.isAfrica) {
      return 'NGN';
    }
    return detected.currency === 'EUR' ? 'EUR' : 'USD';
  });
  const [checkoutBusyId, setCheckoutBusyId] = useState<string | null>(null);
  const hasManualCurrencyOverrideRef = useRef(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    let active = true;
    geoService.detectAsync().then((info) => {
      if (!active || hasManualCurrencyOverrideRef.current) {
        return;
      }
      if (info.isAfrica) {
        setCurrency('NGN');
      } else if (info.currency === 'EUR') {
        setCurrency('EUR');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const activeProvider: 'paystack' | 'stripe' = currency === 'NGN' ? 'paystack' : 'stripe';
  const stripeCurrency: 'usd' | 'eur' = currency === 'EUR' ? 'eur' : 'usd';

  const formatPlanPrice = (usd: number, eur: number, ngn: number) => {
    if (usd === 0) {
      return formatBillingPrice(0, currency);
    }
    if (currency === 'NGN') {
      return formatBillingPrice(ngn, 'NGN');
    }
    if (currency === 'EUR') {
      return formatBillingPrice(eur, 'EUR');
    }
    return formatBillingPrice(usd, 'USD');
  };

  const formatPackPrice = (pack: CreditPackConfig) => {
    if (currency === 'NGN') {
      return formatBillingPrice(pack.priceNgn, 'NGN');
    }
    if (currency === 'EUR') {
      return formatBillingPrice(pack.priceEur, 'EUR');
    }
    return formatBillingPrice(pack.priceUsd, 'USD');
  };

  const handlePlanCheckout = async (planId: 'free' | 'pro' | 'team') => {
    if (planId === 'team') {
      navigate('/contact');
      return;
    }
    if (planId === 'free') {
      navigate(user && !user.isGuest ? '/editor' : '/auth?mode=signup&redirect=/editor');
      return;
    }
    if (!user || user.isGuest) {
      navigate(`/auth?mode=signup&redirect=${encodeURIComponent('/pricing')}`);
      return;
    }
    setCheckoutBusyId(`plan:${planId}`);
    try {
      const url =
        activeProvider === 'paystack'
          ? await billingService.createPaystackCheckout(user.email, billing === 'annual' ? 'pro_annual' : 'pro_monthly')
          : await billingService.createStripeCheckout(
              billing === 'annual' ? 'price_pro_annual' : 'price_pro_monthly',
              stripeCurrency
            );
      billingService.redirectToCheckout(url);
    } catch (err: any) {
      addToast?.(err?.message || 'Unable to start checkout right now.', 'error');
      setCheckoutBusyId(null);
    }
  };

  const handleCreditPackBuy = async (pack: CreditPackConfig) => {
    if (!user || user.isGuest) {
      navigate(`/auth?mode=signup&redirect=${encodeURIComponent('/pricing')}`);
      return;
    }
    setCheckoutBusyId(`pack:${pack.id}`);
    try {
      const url = await billingService.createCreditPackCheckout(activeProvider, pack.id, stripeCurrency);
      billingService.redirectToCheckout(url);
    } catch (err: any) {
      addToast?.(err?.message || `Unable to start ${pack.name} checkout.`, 'error');
      setCheckoutBusyId(null);
    }
  };

  return (
    <MarketingShell
      activeSection="pricing"
      ctaLabel="Start Free"
      heroBackdrop="/images/hero_slide_6.webp"
      finalCtaTitle="Start free forever."
      finalCtaAccent="Upgrade or top up anytime."
      finalCtaSubtitle="50 monthly AI credits, transparent PNG, SVG, layered PSD, and 300 DPI CMYK PDF exports with zero watermarks."
      finalCtaLabel="Create Free Account"
    >
      <SEO
        title="Pricing — Free Starter, Studio Pro & Pay-As-You-Go Credits | Kreathief"
        description="Every core design and export tool free forever. Pay locally in NGN with Paystack or globally in USD/EUR with Stripe, or buy flexible no-expiry AI credit packs."
        url="https://www.kreathief.com/pricing"
      />

      <main className="max-w-6xl mx-auto px-6 pt-10 pb-24 sm:pt-14 sm:pb-32 space-y-20">
        {/* Heading + Billing & Hybrid Gateway Switcher */}
        <section className="text-center max-w-3xl mx-auto space-y-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-200">
            Hybrid Paystack + Stripe Billing
          </span>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter leading-[0.98] text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-neutral-300">
            Every core export free forever. Pay only for more AI credits.
          </h1>
          <p className="text-zinc-300 text-base sm:text-lg leading-relaxed">
            Subscribe monthly, save 20% annually, or buy pay-as-you-go credit packs with local Naira cards (Paystack) or
            global USD/EUR cards (Stripe).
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

            <div
              role="group"
              aria-label="Billing currency and payment gateway"
              className="inline-flex p-1 rounded-full border border-white/15 bg-[#0e0e16] text-xs font-mono"
            >
              {(
                [
                  { id: 'USD', label: 'USD · Stripe' },
                  { id: 'EUR', label: 'EUR · Stripe' },
                  { id: 'NGN', label: 'NGN · Paystack' },
                ] as Array<{ id: BillingCurrency; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`pricing-currency-${opt.id.toLowerCase()}`}
                  aria-pressed={currency === opt.id}
                  onClick={() => {
                    hasManualCurrencyOverrideRef.current = true;
                    setCurrency(opt.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-full font-bold transition-colors ${
                    currency === opt.id ? 'bg-white/15 text-white' : 'text-zinc-500 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs font-mono text-zinc-400">
            {activeProvider === 'paystack'
              ? 'Active Gateway: Paystack (Naira Visa/Mastercard/Verve, Instant Bank Transfer & USSD)'
              : `Active Gateway: Stripe (${currency} Global Cards & Apple Pay — zero FX surprises)`}
          </p>

          <MarketingStudioProofStrip className="pt-2" />
        </section>

        {/* Plan Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {PLAN_LIST.map((plan) => {
            const usd = billing === 'annual' ? plan.annualPriceUsd : plan.monthlyPriceUsd;
            const eur = billing === 'annual' ? plan.annualPriceEur : plan.monthlyPriceEur;
            const ngn = billing === 'annual' ? plan.annualPriceNgn : plan.monthlyPriceNgn;
            const isPro = Boolean(plan.popular);
            const busy = checkoutBusyId === `plan:${plan.id}`;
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
                      {formatPlanPrice(usd, eur, ngn)}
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
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePlanCheckout(plan.id)}
                    className={`w-full ${isPro ? MARKETING_PRIMARY_CTA_CLASS : MARKETING_SECONDARY_CTA_CLASS} disabled:opacity-50`}
                  >
                    <span>
                      {busy
                        ? `Opening ${activeProvider === 'paystack' ? 'Paystack' : 'Stripe'}...`
                        : plan.id === 'pro'
                          ? `${plan.ctaText} (${activeProvider === 'paystack' ? 'Paystack' : 'Stripe'})`
                          : plan.ctaText}
                    </span>
                    {isPro && <Icons.ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        {/* Flexible Pay-As-You-Go AI Credit Packs */}
        <section
          data-testid="pricing-credit-packs"
          className="rounded-[32px] border border-white/15 bg-gradient-to-b from-[#13131e] to-[#0a0a10] p-8 sm:p-10 space-y-8 shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                No Subscription Required · Rollover Credits
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Pay-As-You-Go AI Credit Packs
              </h2>
              <p className="text-sm text-zinc-400">
                Only design occasionally or need extra credits for a big launch? Buy a one-time top-up pack via{' '}
                {activeProvider === 'paystack' ? 'Paystack (NGN)' : `Stripe (${currency})`}. Unused credits never
                expire.
              </p>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              1 credit = quick AI edit · 3-5 credits = full poster / upscale
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {CREDIT_PACKS.map((pack) => {
              const busy = checkoutBusyId === `pack:${pack.id}`;
              const highlight = pack.id === 'credit_pack';
              return (
                <div
                  key={pack.id}
                  data-testid={`credit-pack-card-${pack.id}`}
                  className={`rounded-2xl p-6 flex flex-col justify-between border transition-all ${
                    highlight ? 'border-white/30 bg-white/[0.06]' : 'border-white/10 bg-[#0d0d14] hover:border-white/20'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-white">{pack.name}</h3>
                      {pack.badge && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-white/10 text-zinc-200 border border-white/15">
                          {pack.badge}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black text-white">{formatPackPrice(pack)}</span>
                      <span className="text-xs font-mono text-emerald-400 font-bold">
                        +{pack.credits.toLocaleString('en-US')} credits
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">{pack.description}</p>
                  </div>

                  <button
                    type="button"
                    data-testid={`buy-pack-${pack.id}`}
                    disabled={busy}
                    onClick={() => handleCreditPackBuy(pack)}
                    className={`mt-6 w-full py-3 rounded-xl text-xs font-black uppercase tracking-wide transition-all disabled:opacity-50 ${
                      highlight
                        ? 'bg-white text-black hover:bg-zinc-200'
                        : 'bg-white/[0.08] text-white border border-white/15 hover:bg-white/[0.14]'
                    }`}
                  >
                    {busy
                      ? 'Connecting...'
                      : `Buy +${pack.credits.toLocaleString('en-US')} Credits (${activeProvider === 'paystack' ? 'Paystack' : 'Stripe'})`}
                  </button>
                </div>
              );
            })}
          </div>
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
          <div className="rounded-[24px] border border-white/10 overflow-x-auto bg-[#0e0e16]/90">
            <table className="w-full min-w-[560px] text-left text-sm">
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

export default PricingPage;
