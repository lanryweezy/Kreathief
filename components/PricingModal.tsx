import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../constants';
import { useDialogA11y } from './modals/ModalWrapper';
import { geoService, GeoLocationInfo } from '../services/geoService';
import { billingService } from '../services/billingService';
import { useStore } from '../store/useStore';
import { CREDIT_PACKS, PLANS } from '../config/plans';
import { analyticsService } from '../services/analyticsService';
import { getErrorDetails } from '../utils/errorMessages';

interface PricingModalProps {
  onClose: () => void;
  onUpgrade?: () => void;
}

const COMPACT_STARTER_HIGHLIGHTS = [
  '50 AI credits/mo + 12-Angle Static Ad Batch Studio',
  '300 Studio 3D Mascots + 450GSM Streetwear Mockups',
  'Free 4K PNG, SVG, CMYK PDF, PSD & Motion.md',
  'Live MCP Server (30 tools for Claude & ChatGPT)',
];

const COMPACT_PRO_HIGHLIGHTS = [
  '500 fast-queue AI credits/mo (Opus 5.6 & GPT-6.3 Astra)',
  'AI Cutouts, Precision Eraser & Generative Inpaint',
  '300+ DPI Auto-Upscale, Lookbooks & AI Video Reels',
  'Priority GPU routing & 1-Click 6-Piece Launch Drop',
  '20 GB cloud sync + pay-as-you-go rollover packs',
];

export const PricingModal: React.FC<PricingModalProps> = ({ onClose }) => {
  const addToast = useStore((state) => (state as any).addToast);
  const currentUser = useStore((state) => state.user);
  const currentUserPlan = String(currentUser?.plan || 'free').toLowerCase();
  const isAlreadyPaid = currentUserPlan === 'pro' || currentUserPlan === 'team' || currentUserPlan === 'enterprise';
  const [geoInfo, setGeoInfo] = useState<GeoLocationInfo>(() => geoService.detectSync());
  const [selectedProvider, setSelectedProvider] = useState<'stripe' | 'paystack'>(
    () => geoService.detectSync().recommendedProvider
  );
  const [stripeCurrency, setStripeCurrency] = useState<'usd' | 'eur'>(() =>
    geoService.detectSync().currency === 'EUR' ? 'eur' : 'usd'
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isTopUpLoading, setIsTopUpLoading] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const dialogRef = useRef<HTMLDivElement>(null);
  const hasTrackedViewRef = useRef(false);
  const hasManualProviderOverrideRef = useRef(false);
  const hasManualCurrencyOverrideRef = useRef(false);

  useEffect(() => {
    if (!hasTrackedViewRef.current) {
      hasTrackedViewRef.current = true;
      analyticsService.trackFunnelStep('upgrade_viewed', { provider: selectedProvider, billingCycle });
    }
  }, [selectedProvider, billingCycle]);

  useDialogA11y(true, onClose, dialogRef);

  useEffect(() => {
    let active = true;
    geoService.detectAsync().then((info) => {
      if (!active) {
        return;
      }
      setGeoInfo(info);
      if (!hasManualProviderOverrideRef.current) {
        setSelectedProvider(info.recommendedProvider);
      }
      if (!hasManualCurrencyOverrideRef.current && info.currency === 'EUR') {
        setStripeCurrency('eur');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const redirectGuestToAuth = (): boolean => {
    if (currentUser?.isGuest) {
      addToast?.('Create a free account first so your credits and plan stay synced.', 'info');
      onClose();
      if (typeof window !== 'undefined') {
        window.location.assign('/auth?mode=signup&redirect=/pricing');
      }
      return true;
    }
    return false;
  };

  const handleCheckout = async () => {
    if (redirectGuestToAuth()) {
      return;
    }
    analyticsService.trackFunnelStep('upgrade_clicked', { provider: selectedProvider, billingCycle });
    setIsLoading(true);
    try {
      if (selectedProvider === 'paystack') {
        addToast?.('Redirecting to Paystack Secure Checkout...', 'info');
        const paystackTier = billingCycle === 'annual' ? 'pro_annual' : 'pro_monthly';
        const checkoutUrl = await billingService.createPaystackCheckout(undefined, paystackTier);
        billingService.redirectToCheckout(checkoutUrl);
      } else {
        addToast?.('Redirecting to Stripe Secure Checkout...', 'info');
        const priceId = billingCycle === 'annual' ? 'price_pro_annual' : 'price_pro_monthly';
        const checkoutUrl =
          stripeCurrency === 'eur'
            ? await billingService.createStripeCheckout(priceId, 'eur')
            : await billingService.createStripeCheckout(priceId);
        billingService.redirectToCheckout(checkoutUrl);
      }
    } catch (err: any) {
      console.error('[PricingModal] Checkout error:', err);
      analyticsService.track?.('upgrade_error', {
        provider: selectedProvider,
        billingCycle,
        device: typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'desktop',
        code: getErrorDetails(err).code,
      });
      addToast?.(err.message || 'Failed to initialize checkout. Please try again.', 'error');
      setIsLoading(false);
    }
  };

  const handleNairaPassCheckout = async (
    tier: 'creator_weekly' | 'creator_monthly' | 'credit_topup_mini',
    label: string
  ) => {
    if (redirectGuestToAuth()) {
      return;
    }
    analyticsService.trackFunnelStep('upgrade_clicked', { provider: 'paystack', billingCycle: tier });
    setIsTopUpLoading(true);
    try {
      addToast?.(`Redirecting to Paystack for ${label}...`, 'info');
      const checkoutUrl = await billingService.createPaystackCheckout(undefined, tier);
      billingService.redirectToCheckout(checkoutUrl);
    } catch (err: any) {
      addToast?.(err.message || `Failed to initialize ${label} checkout.`, 'error');
      setIsTopUpLoading(false);
    }
  };

  const handleCreditPackCheckout = async (
    packId: 'credit_topup_mini' | 'credit_pack' | 'credit_topup_bulk' = 'credit_pack'
  ) => {
    if (redirectGuestToAuth()) {
      return;
    }
    analyticsService.trackFunnelStep('upgrade_clicked', { provider: selectedProvider, billingCycle: packId });
    setIsTopUpLoading(true);
    try {
      const packLabel = CREDIT_PACKS.find((p) => p.id === packId)?.name || 'Credit Pack';
      if (selectedProvider === 'paystack') {
        addToast?.(`Redirecting to Paystack for ${packLabel}...`, 'info');
        const checkoutUrl = await billingService.createPaystackCheckout(undefined, packId);
        billingService.redirectToCheckout(checkoutUrl);
      } else {
        addToast?.(`Redirecting to Stripe for ${packLabel}...`, 'info');
        const checkoutUrl = await billingService.createStripeCheckout(`price_${packId}`, stripeCurrency);
        billingService.redirectToCheckout(checkoutUrl);
      }
    } catch (err: any) {
      addToast?.(err.message || 'Failed to initialize credit pack checkout.', 'error');
      setIsTopUpLoading(false);
    }
  };

  const handleManageBilling = async () => {
    setIsLoading(true);
    try {
      const url = await billingService.openBillingPortal();
      window.location.href = url;
    } catch (err: any) {
      addToast?.(err?.message || 'Unable to open billing portal right now.', 'error');
      setIsLoading(false);
    }
  };

  const isNgn = selectedProvider === 'paystack';
  const priceDisplay = isNgn
    ? billingCycle === 'annual'
      ? `NGN ${PLANS.pro.annualPriceNgn.toLocaleString()}`
      : `NGN ${PLANS.pro.monthlyPriceNgn.toLocaleString()}`
    : stripeCurrency === 'eur'
      ? billingCycle === 'annual'
        ? `EUR ${PLANS.pro.annualPriceEur}`
        : `EUR ${PLANS.pro.monthlyPriceEur}`
      : billingCycle === 'annual'
        ? `$${PLANS.pro.annualPriceUsd}`
        : `$${PLANS.pro.monthlyPriceUsd}`;
  const cycleLabel = billingCycle === 'annual' ? '/mo, billed yearly' : '/month';

  const modalContent = (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pricing-modal-title"
        className="bg-[#0C0C0F] border border-white/[0.1] rounded-2xl shadow-elevated-lg max-w-3xl w-full max-h-[92vh] overflow-y-auto flex flex-col relative outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Single Compact Header: Title + Billing Toggle + Gateway Toggle + Close */}
        <div className="px-5 py-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="pricing-modal-title" className="text-sm font-semibold text-[#FAFAFA] tracking-tight">
              Plans and Pricing
            </h2>
            <p className="text-[11px] text-zinc-400 leading-tight mt-0.5">
              All non-AI pro exports &amp; Brand Kits stay free forever.
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            {/* Billing Cycle Toggle */}
            <div
              role="group"
              aria-label="Billing cycle"
              className="flex items-center bg-[#141418] border border-white/[0.08] rounded-lg p-0.5 text-[11px]"
            >
              <button
                type="button"
                aria-pressed={billingCycle === 'monthly'}
                onClick={() => setBillingCycle('monthly')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  billingCycle === 'monthly'
                    ? 'bg-[#FAFAFA] text-[#0A0A0C] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Monthly billing
              </button>
              <button
                type="button"
                aria-pressed={billingCycle === 'annual'}
                onClick={() => setBillingCycle('annual')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  billingCycle === 'annual'
                    ? 'bg-[#FAFAFA] text-[#0A0A0C] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>Annual billing</span>
                <span
                  className={`text-[10px] px-1 py-0.2 rounded font-bold ${
                    billingCycle === 'annual' ? 'bg-black/15 text-[#0A0A0C]' : 'bg-white/10 text-zinc-200'
                  }`}
                >
                  {isNgn ? '2 mo free' : '-20%'}
                </span>
              </button>
            </div>

            {/* Payment Gateway Toggle */}
            <div
              role="group"
              aria-label="Payment gateway"
              className="flex items-center bg-[#141418] border border-white/[0.08] rounded-lg p-0.5 text-[11px]"
            >
              <button
                type="button"
                aria-pressed={selectedProvider === 'stripe'}
                onClick={() => {
                  hasManualProviderOverrideRef.current = true;
                  setSelectedProvider('stripe');
                }}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  selectedProvider === 'stripe'
                    ? 'bg-[#FAFAFA] text-[#0A0A0C] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Stripe
              </button>
              <button
                type="button"
                aria-pressed={selectedProvider === 'paystack'}
                onClick={() => {
                  hasManualProviderOverrideRef.current = true;
                  setSelectedProvider('paystack');
                }}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  selectedProvider === 'paystack'
                    ? 'bg-[#FAFAFA] text-[#0A0A0C] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Paystack
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close pricing modal"
              className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <Icons.X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Asymmetric 2-Column Plan Comparison (Fits cleanly in 1 viewport without scroll) */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Starter (Free) — Compact Reference Column */}
          <div className="md:col-span-5 p-5 border-b md:border-b-0 md:border-r border-white/[0.07] flex flex-col justify-between bg-[#0C0C0F]">
            <div>
              <div className="flex items-baseline justify-between mb-1">
                <h3 className="text-base font-semibold text-white">{PLANS.free.name}</h3>
                <div className="text-right">
                  <span className="text-xl font-bold text-white">
                    {isNgn ? 'NGN 0' : stripeCurrency === 'eur' ? 'EUR 0' : '$0'}
                  </span>
                  <span className="text-[11px] text-zinc-500 ml-1">/forever</span>
                </div>
              </div>
              <p className="text-xs text-zinc-400 mb-4">Core studio design &amp; exports included free.</p>

              <ul className="space-y-2.5 mb-5">
                {COMPACT_STARTER_HIGHLIGHTS.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-zinc-300 leading-snug">
                    <Icons.Check className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              disabled
              className="w-full py-2.5 bg-white/[0.04] text-zinc-500 rounded-xl font-medium text-xs cursor-default border border-white/[0.06]"
            >
              {isAlreadyPaid ? 'Included in your plan' : 'Current Plan'}
            </button>
          </div>

          {/* Studio Pro — Primary Upgrade Focus */}
          <div className="md:col-span-7 p-5 bg-[#121216] flex flex-col justify-between relative">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-white">{PLANS.pro.name}</h3>
                  {PLANS.pro.badge && (
                    <span className="bg-[#FAFAFA] text-[#0A0A0C] text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {PLANS.pro.badge}
                    </span>
                  )}
                </div>
                <div className="text-right" aria-live="polite" aria-atomic="true">
                  <span className="text-2xl font-bold text-white tracking-tight">{priceDisplay}</span>
                  <span className="text-[11px] text-zinc-400 ml-1">{cycleLabel}</span>
                </div>
              </div>
              <p className="text-xs text-zinc-400 mb-4">
                Full Pro workspace: priority GPU queue, neural cutouts, AI upscaling, 20 GB cloud sync &amp; 500
                fast-queue credits/mo.
              </p>

              <ul className="space-y-2.5 mb-5">
                {COMPACT_PRO_HIGHLIGHTS.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2 text-[13px] text-zinc-100 leading-snug">
                    <span className="w-4 h-4 rounded-full bg-white/[0.12] flex items-center justify-center shrink-0 mt-0.5">
                      <Icons.Check className="w-2.5 h-2.5 text-white" />
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              {isAlreadyPaid ? (
                <button
                  type="button"
                  onClick={handleManageBilling}
                  disabled={isLoading}
                  className="w-full py-3 bg-[#FAFAFA] hover:bg-zinc-200 text-[#0A0A0C] rounded-xl font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 disabled:opacity-50"
                >
                  <span>{isLoading ? 'Opening Billing Portal...' : 'Current Plan — Manage Billing'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={isLoading}
                  className="w-full py-3 bg-[#FAFAFA] hover:bg-zinc-200 text-[#0A0A0C] rounded-xl font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99]"
                >
                  {isLoading ? (
                    <>
                      <Icons.RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Connecting to {selectedProvider === 'paystack' ? 'Paystack' : 'Stripe'}...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        Upgrade to {PLANS.pro.name} with {selectedProvider === 'paystack' ? 'Paystack' : 'Stripe'}
                      </span>
                      <Icons.ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}

              {isNgn && (
                <div
                  data-testid="naira-creator-passes"
                  className="mt-2.5 p-2.5 rounded-xl bg-emerald-500/[0.07] border border-emerald-400/25 space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-300">
                    <span>Short-Term Naira Credit Passes (Credits Only)</span>
                    <span className="text-[10px] text-emerald-200/75">Transfer · Card · USSD</span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-snug">
                    Need burst AI credits without Studio Pro GPU priority or 20 GB cloud sync? Pick a timed pass:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="paystack-weekly-pass-btn"
                      disabled={isTopUpLoading}
                      onClick={() => handleNairaPassCheckout('creator_weekly', 'Creator Weekly Pass')}
                      className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-left transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="text-[11px] font-bold text-white">Weekly Credit Pass</div>
                      <div className="text-xs font-black text-emerald-300">NGN 2,500</div>
                      <div className="text-[10px] text-zinc-400">150 credits · expires in 7d</div>
                    </button>
                    <button
                      type="button"
                      data-testid="paystack-monthly-pass-btn"
                      disabled={isTopUpLoading}
                      onClick={() => handleNairaPassCheckout('creator_monthly', 'Creator Monthly Pass')}
                      className="px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-left transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="text-[11px] font-bold text-white">30-Day Credit Pass</div>
                      <div className="text-xs font-black text-emerald-200">NGN 7,500</div>
                      <div className="text-[10px] text-emerald-100/80">600 credits · expires in 30d</div>
                    </button>
                  </div>
                </div>
              )}

              {!isNgn && (
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                  <span>Stripe card currency:</span>
                  <div className="inline-flex bg-[#18181f] border border-white/10 rounded-md p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        hasManualCurrencyOverrideRef.current = true;
                        setStripeCurrency('usd');
                      }}
                      className={`px-2 py-0.5 rounded font-mono font-bold ${
                        stripeCurrency === 'usd' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      USD
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        hasManualCurrencyOverrideRef.current = true;
                        setStripeCurrency('eur');
                      }}
                      className={`px-2 py-0.5 rounded font-mono font-bold ${
                        stripeCurrency === 'eur' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      EUR
                    </button>
                  </div>
                </div>
              )}

              <div
                data-testid="flexible-credit-packs-strip"
                className="mt-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2"
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                  <span>Flexible Credit Packs (No Subscription)</span>
                  <span className="text-emerald-400">Never expire</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {CREDIT_PACKS.map((pack) => (
                    <button
                      key={pack.id}
                      type="button"
                      disabled={isTopUpLoading}
                      onClick={() => handleCreditPackCheckout(pack.id)}
                      className="px-2 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-left transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="text-[10px] font-bold text-white">+{pack.credits.toLocaleString()} cr</div>
                      <div className="text-[11px] font-black text-emerald-300">
                        {isNgn
                          ? `NGN ${pack.priceNgn.toLocaleString()}`
                          : stripeCurrency === 'eur'
                            ? `EUR ${pack.priceEur}`
                            : `$${pack.priceUsd}`}
                      </div>
                      <div className="text-[9px] text-zinc-400 truncate">{pack.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-500">
                <span className="flex items-center gap-1">
                  <Icons.Globe className="w-3 h-3 shrink-0" />
                  <span>{geoInfo.isAfrica ? 'Africa (Transfer, Card, USSD)' : 'Global (Card, Apple Pay)'}</span>
                </span>
                <span className="flex items-center gap-1">
                  <Icons.Lock className="w-3 h-3 shrink-0" />
                  <span>Cancel anytime</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modalContent, document.body) : modalContent;
};
