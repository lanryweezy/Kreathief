import React, { useState, useEffect, useRef } from 'react';
import { Icons } from '../constants';
import { geoService, GeoLocationInfo } from '../services/geoService';
import { billingService } from '../services/billingService';
import { useStore } from '../store/useStore';
import { PLANS } from '../config/plans';
import { analyticsService } from '../services/analyticsService';
import { getErrorDetails } from '../utils/errorMessages';

interface PricingModalProps {
  onClose: () => void;
  onUpgrade?: () => void;
}

export const PricingModal: React.FC<PricingModalProps> = ({ onClose }) => {
  const addToast = useStore((state) => (state as any).addToast);
  const [geoInfo, setGeoInfo] = useState<GeoLocationInfo>(() => geoService.detectSync());
  const [selectedProvider, setSelectedProvider] = useState<'stripe' | 'paystack'>(
    () => geoService.detectSync().recommendedProvider
  );
  const [isLoading, setIsLoading] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const dialogRef = useRef<HTMLDivElement>(null);
  const hasTrackedViewRef = useRef(false);

  useEffect(() => {
    if (!hasTrackedViewRef.current) {
      hasTrackedViewRef.current = true;
      analyticsService.trackFunnelStep('upgrade_viewed', { provider: selectedProvider, billingCycle });
    }
  }, [selectedProvider, billingCycle]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  useEffect(() => {
    geoService.detectAsync().then((info) => {
      setGeoInfo(info);
      setSelectedProvider(info.recommendedProvider);
    });
  }, []);

  const handleCheckout = async () => {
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
        const checkoutUrl = await billingService.createStripeCheckout(priceId);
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

  const isNgn = selectedProvider === 'paystack';
  const priceDisplay = isNgn
    ? billingCycle === 'annual'
      ? `NGN ${PLANS.pro.annualPriceNgn.toLocaleString()}`
      : `NGN ${PLANS.pro.monthlyPriceNgn.toLocaleString()}`
    : billingCycle === 'annual'
      ? `$${PLANS.pro.annualPriceUsd}`
      : `$${PLANS.pro.monthlyPriceUsd}`;
  const cycleLabel = billingCycle === 'annual' ? '/month (billed yearly)' : '/month';

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pricing-modal-title"
        className="bg-surface-dark-2 border border-white/10 rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col relative my-8 outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="pricing-modal-title" className="sr-only">
          Plans and Pricing
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close pricing modal"
          className="absolute top-4 right-4 text-gray-400 hover:text-white z-10 p-2 rounded-lg hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <Icons.X className="w-4 h-4" />
        </button>

        {/* Region & Payment Provider Selector Banner */}
        <div className="bg-surface-dark-1 border-b border-white/10 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 pr-14">
          <div className="flex items-center gap-2 text-xs text-gray-300">
            <Icons.Globe className="w-4 h-4 text-brand-400 shrink-0" />
            <span>
              Region detected:{' '}
              <strong className="text-white">{geoInfo.isAfrica ? 'Africa (Nigeria & Continental)' : 'Global'}</strong>
            </span>
            <span className="hidden sm:inline text-gray-500">•</span>
            <span className="hidden sm:inline text-gray-400">
              {geoInfo.isAfrica
                ? 'Paystack recommended for local cards, transfer & USSD'
                : 'Stripe recommended for international cards'}
            </span>
          </div>

          {/* Payment Gateway Toggle */}
          <div
            role="group"
            aria-label="Payment gateway"
            className="flex items-center bg-surface-dark-0 border border-white/10 rounded-lg p-1 text-xs"
          >
            <button
              type="button"
              aria-pressed={selectedProvider === 'stripe'}
              onClick={() => setSelectedProvider('stripe')}
              className={`px-3 py-1 rounded-md font-medium transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                selectedProvider === 'stripe' ? 'bg-brand-600 text-white shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              <span>Stripe</span>
              <span className="text-[10px] opacity-75">(Card / Apple Pay)</span>
            </button>
            <button
              type="button"
              aria-pressed={selectedProvider === 'paystack'}
              onClick={() => setSelectedProvider('paystack')}
              className={`px-3 py-1 rounded-md font-medium transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                selectedProvider === 'paystack' ? 'bg-emerald-600 text-white shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              <span>Paystack</span>
              <span className="text-[10px] opacity-75">(Bank / Transfer / Verve)</span>
            </button>
          </div>
        </div>

        {/* Free Non-AI Guarantee Banner */}
        <div className="mx-8 mt-4 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-300">
          <Icons.Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            Every non-AI pro tool (CMYK Print PDF, SVG, Transparent PNG, Magic Resize, Brand Kits, Custom Fonts, Dev
            Mode &amp; Bulk CSV) is 100% FREE forever. Upgrade only for more AI credits &amp; team sync.
          </span>
        </div>

        {/* Monthly vs Annual Toggle */}
        <div className="flex justify-center pt-6 pb-2">
          <div
            role="group"
            aria-label="Billing cycle"
            className="bg-surface-dark-1 border border-white/10 rounded-full p-1 flex items-center text-xs"
          >
            <button
              type="button"
              aria-pressed={billingCycle === 'monthly'}
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-1.5 rounded-full font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                billingCycle === 'monthly' ? 'bg-white/15 text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              Monthly billing
            </button>
            <button
              type="button"
              aria-pressed={billingCycle === 'annual'}
              onClick={() => setBillingCycle('annual')}
              className={`px-4 py-1.5 rounded-full font-semibold transition-all flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                billingCycle === 'annual'
                  ? 'bg-brand-600 text-white shadow-glow-brand'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <span>Annual billing</span>
              <span className="bg-emerald-500/20 text-emerald-400 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                Save 20%
              </span>
            </button>
          </div>
        </div>

        {/* Tiers Container */}
        <div className="flex flex-col md:flex-row">
          {/* Free Tier */}
          <div className="flex-1 p-8 border-b md:border-b-0 md:border-r border-white/10 flex flex-col">
            <div className="mb-6">
              <h3 className="text-xl font-bold text-white mb-2">{PLANS.free.name}</h3>
              <p className="text-gray-400 text-sm">{PLANS.free.description}</p>
            </div>
            <div className="mb-8">
              <span className="text-3xl font-bold text-white">{isNgn ? 'NGN 0' : '$0'}</span>
              <span className="text-gray-500 text-sm ml-1">/forever</span>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              {PLANS.free.features.map((feat, i) => (
                <li key={i} className="flex items-center gap-2.5 text-sm text-gray-300">
                  <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <Icons.Check className="w-3 h-3 text-gray-300" />
                  </div>
                  {feat}
                </li>
              ))}
            </ul>
            <button
              disabled
              className="w-full py-3 bg-white/5 text-gray-400 rounded-lg font-semibold text-sm cursor-default border border-white/5"
            >
              Current Plan
            </button>
          </div>

          {/* Pro Tier */}
          <div className="flex-1 p-8 bg-gradient-to-b from-surface-dark-2 to-indigo-950/20 flex flex-col relative overflow-hidden">
            <div className="absolute top-0 right-0 bg-brand-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-lg uppercase tracking-wider">
              {PLANS.pro.badge}
            </div>
            <div className="mb-6">
              <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                {PLANS.pro.name} <Icons.Sparkles className="w-4 h-4 text-brand-400" />
              </h3>
              <p className="text-gray-400 text-sm">{PLANS.pro.description}</p>
            </div>
            <div className="mb-8" aria-live="polite" aria-atomic="true">
              <span className="text-3xl font-extrabold text-white tracking-tight">{priceDisplay}</span>
              <span className="text-gray-400 text-xs ml-1.5">{cycleLabel}</span>
            </div>
            <ul className="space-y-3 mb-8 flex-1">
              {PLANS.pro.features.map((feat, i) => (
                <li key={i} className="flex items-center gap-2.5 text-sm text-white">
                  <div className="w-5 h-5 rounded-full bg-brand-600/90 flex items-center justify-center shrink-0 shadow-sm shadow-brand-500/50">
                    <Icons.Check className="w-3 h-3 text-white" />
                  </div>
                  {feat}
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={handleCheckout}
              disabled={isLoading}
              className={`w-full py-3.5 text-white rounded-lg font-semibold text-sm shadow-lg transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                selectedProvider === 'paystack'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-950/40'
                  : 'bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 shadow-purple-950/40'
              } disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.01]`}
            >
              {isLoading ? (
                <>
                  <Icons.RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Connecting to {selectedProvider === 'paystack' ? 'Paystack' : 'Stripe'}...</span>
                </>
              ) : (
                <>
                  <span>
                    Upgrade to {PLANS.pro.name} with {selectedProvider === 'paystack' ? 'Paystack' : 'Stripe'}
                  </span>
                  <Icons.ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
            <p className="text-[11px] text-gray-400 text-center mt-3 flex items-center justify-center gap-1.5">
              <Icons.Lock className="w-3.5 h-3.5 text-gray-500" />
              <span>256-bit encrypted checkout. Cancel anytime with 1-click.</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
