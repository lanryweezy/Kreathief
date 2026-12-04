/**
 * Authoritative Server-Side Paystack Tier Catalog
 * Never trust raw client prices — map every checkout & webhook request through this catalog.
 */

export type PaystackTierId = 'credit_pack' | 'pro_monthly' | 'pro_annual' | 'team_monthly' | 'team_annual';

export interface PaystackTierConfig {
  id: PaystackTierId;
  label: string;
  amountKobo: number;
  credits: number;
  targetPlan: 'pro' | 'team' | null;
}

export const PAYSTACK_TIERS: Record<PaystackTierId, PaystackTierConfig> = {
  credit_pack: {
    id: 'credit_pack',
    label: '1,000 Credit Pack',
    amountKobo: Number(process.env.PAYSTACK_CREDIT_PACK_AMOUNT || 1500000),
    credits: 1000,
    targetPlan: null,
  },
  pro_monthly: {
    id: 'pro_monthly',
    label: 'Studio Pro Monthly',
    amountKobo: Number(process.env.PAYSTACK_PRO_MONTHLY_AMOUNT || 2850000),
    credits: 500,
    targetPlan: 'pro',
  },
  pro_annual: {
    id: 'pro_annual',
    label: 'Studio Pro Annual',
    amountKobo: Number(process.env.PAYSTACK_PRO_ANNUAL_AMOUNT || 28500000),
    credits: 6000,
    targetPlan: 'pro',
  },
  team_monthly: {
    id: 'team_monthly',
    label: 'Team Studio Monthly',
    amountKobo: Number(process.env.PAYSTACK_TEAM_MONTHLY_AMOUNT || 7350000),
    credits: 2000,
    targetPlan: 'team',
  },
  team_annual: {
    id: 'team_annual',
    label: 'Team Studio Annual',
    amountKobo: Number(process.env.PAYSTACK_TEAM_ANNUAL_AMOUNT || 70200000),
    credits: 24000,
    targetPlan: 'team',
  },
};

export function resolvePaystackTier(planTier?: unknown, legacyAmountKobo?: unknown): PaystackTierConfig {
  if (typeof planTier === 'string' && planTier in PAYSTACK_TIERS) {
    return PAYSTACK_TIERS[planTier as PaystackTierId];
  }
  if (typeof legacyAmountKobo === 'number' && Number.isFinite(legacyAmountKobo)) {
    const matched = Object.values(PAYSTACK_TIERS).find((t) => t.amountKobo === Math.round(legacyAmountKobo));
    if (matched) {
      return matched;
    }
  }
  return PAYSTACK_TIERS.credit_pack;
}
