import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';
import { analyticsService } from '../services/analyticsService';

export const CheckoutSuccessPage: React.FC = () => {
  const navigate = useNavigate();
  const credits = useStore((s) => (s as any).credits as number | undefined);
  const user = useStore((s) => s.user);
  const [isSyncing, setIsSyncing] = useState(true);

  const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const provider = params.get('provider') || (params.get('session_id') ? 'stripe' : 'paystack');
  const reference = params.get('reference') || params.get('trxref') || params.get('session_id') || '';
  const tier = params.get('tier') || 'pro_monthly';

  const tierLabelMap: Record<string, string> = {
    credit_pack: '1,000 AI Credits Pack',
    pro_monthly: 'Studio Pro (Monthly)',
    pro_annual: 'Studio Pro (Annual)',
    team_monthly: 'Team Studio (Monthly)',
    team_annual: 'Team Studio (Annual)',
  };
  const tierLabel = tierLabelMap[tier] || 'Studio Upgrade';

  useEffect(() => {
    let active = true;
    const syncOnce = async () => {
      try {
        await (useStore.getState() as any).syncCreditsFromServer?.();
      } finally {
        if (active) {
          setIsSyncing(false);
        }
      }
    };

    void syncOnce();
    // Follow-up sync after 2.5s in case webhook fulfillment arrives slightly after redirect
    const timer = window.setTimeout(() => {
      void (useStore.getState() as any).syncCreditsFromServer?.();
    }, 2500);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (reference) {
      analyticsService.trackFunnelStep('upgrade_completed', {
        provider: provider === 'stripe' ? 'stripe' : 'paystack',
        tier,
      });
    }
  }, [provider, reference, tier]);

  return (
    <div className="min-h-dvh bg-[#08080d] text-white flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full rounded-2xl border border-white/15 bg-[#12131c] p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
            <Icons.Check className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">Payment Confirmed</p>
            <h1 className="text-xl font-black text-white tracking-tight">Your Studio Credits Are Updating</h1>
          </div>
        </div>

        <p className="text-xs text-gray-300 leading-relaxed">
          Thank you for upgrading on Kreathief via{' '}
          <span className="font-semibold text-white">{provider === 'stripe' ? 'Stripe' : 'Paystack'}</span>. Your credit
          balance syncs automatically once webhook verification finishes.
        </p>

        <div className="rounded-xl border border-white/10 bg-black/35 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-400">Plan / Pack</span>
            <span className="font-semibold text-white">{tierLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-400">Account</span>
            <span className="font-medium text-gray-200 truncate max-w-[200px]">
              {user?.email || 'Authenticated Creator'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-400">Current Credits</span>
            <span className="font-mono font-bold text-emerald-300">
              {isSyncing ? 'Syncing...' : `${credits ?? 0} credits`}
            </span>
          </div>
          {reference && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <span className="text-gray-500">Reference</span>
              <span className="font-mono text-[10px] text-gray-300 truncate max-w-[200px]">{reference}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => navigate('/editor')}
            className="flex-1 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <span>Back to Studio</span>
            <Icons.ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 text-xs font-semibold transition-colors"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};
