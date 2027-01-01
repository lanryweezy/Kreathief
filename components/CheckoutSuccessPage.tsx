import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';
import { analyticsService } from '../services/analyticsService';
import { KreathiefLogoLockup, MARKETING_PRIMARY_CTA_CLASS } from './layout/MarketingShell';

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
    credit_topup_mini: 'Starter Top-Up (+200 AI Credits)',
    credit_pack: 'Creator Credit Pack (+1,000 AI Credits)',
    credit_topup_bulk: 'Studio Bulk Pack (+2,500 AI Credits)',
    creator_weekly: 'Weekly Credit Pass (150 AI Credits)',
    creator_monthly: '30-Day Credit Pass (600 AI Credits)',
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
    <div className="min-h-dvh bg-[#08080d] text-white flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none bg-noise opacity-[0.025] mix-blend-overlay" />
      <div className="fixed inset-x-0 top-0 h-[500px] pointer-events-none bg-[radial-gradient(ellipse_75%_50%_at_50%_0%,rgba(255,255,255,0.06),transparent)]" />

      <div className="mb-8 relative z-10">
        <KreathiefLogoLockup />
      </div>

      <div className="max-w-md w-full rounded-[28px] border border-white/15 bg-[#0e0e16]/95 backdrop-blur-2xl p-7 sm:p-9 shadow-[0_30px_100px_rgba(0,0,0,0.75)] space-y-6 relative z-10">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
            <Icons.Check className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <p className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-emerald-300">
              Payment Confirmed
            </p>
            <h1 className="text-xl font-black text-white tracking-tight">Your Studio Credits Are Updating</h1>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
          Thank you for upgrading on Kreathief via{' '}
          <span className="font-bold text-white">{provider === 'stripe' ? 'Stripe' : 'Paystack'}</span>. Your credit
          balance syncs automatically once webhook verification finishes.
        </p>

        <div className="rounded-2xl border border-white/10 bg-black/45 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-zinc-400">Plan / Pack</span>
            <span className="font-bold text-white">{tierLabel}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-zinc-400">Account</span>
            <span className="font-medium text-zinc-200 truncate max-w-[200px]">
              {user?.email || 'Authenticated Creator'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-zinc-400">Current Credits</span>
            <span className="font-mono font-bold text-emerald-300">
              {isSyncing ? 'Syncing...' : `${credits ?? 0} credits`}
            </span>
          </div>
          {reference && (
            <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-white/10">
              <span className="text-zinc-500">Reference</span>
              <span className="font-mono text-[10px] text-zinc-300 truncate max-w-[200px]">{reference}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            onClick={() => navigate('/editor')}
            className={`${MARKETING_PRIMARY_CTA_CLASS} flex-1 py-3 min-h-[42px] text-xs`}
          >
            <span>Back to Studio</span>
            <Icons.ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="px-5 py-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-zinc-200 text-xs font-bold transition-colors"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};

export default CheckoutSuccessPage;
