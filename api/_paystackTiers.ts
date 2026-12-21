/**
 * Authoritative Server-Side Paystack Tier Catalog
 * Never trust raw client prices — map every checkout & webhook request through this catalog.
 */

export type PaystackTierId =
  | 'creator_weekly'
  | 'creator_monthly'
  | 'credit_topup_mini'
  | 'credit_pack'
  | 'credit_topup_bulk'
  | 'pro_monthly'
  | 'pro_annual'
  | 'team_monthly'
  | 'team_annual';

export interface PaystackTierConfig {
  id: PaystackTierId;
  label: string;
  amountKobo: number;
  credits: number;
  targetPlan: 'pro' | 'team' | null;
}

export const PAYSTACK_TIERS: Record<PaystackTierId, PaystackTierConfig> = {
  creator_weekly: {
    id: 'creator_weekly',
    label: 'Creator Weekly Pass (7 Days)',
    amountKobo: Number(process.env.PAYSTACK_CREATOR_WEEKLY_AMOUNT || 250000),
    credits: 150,
    targetPlan: 'pro',
  },
  creator_monthly: {
    id: 'creator_monthly',
    label: 'Creator Monthly Pass',
    amountKobo: Number(process.env.PAYSTACK_CREATOR_MONTHLY_AMOUNT || 750000),
    credits: 600,
    targetPlan: 'pro',
  },
  credit_topup_mini: {
    id: 'credit_topup_mini',
    label: 'Quick Top-Up (200 Credits)',
    amountKobo: Number(process.env.PAYSTACK_CREDIT_MINI_AMOUNT || 350000),
    credits: 200,
    targetPlan: null,
  },
  credit_pack: {
    id: 'credit_pack',
    label: '1,000 Credit Pack',
    amountKobo: Number(process.env.PAYSTACK_CREDIT_PACK_AMOUNT || 1500000),
    credits: 1000,
    targetPlan: null,
  },
  credit_topup_bulk: {
    id: 'credit_topup_bulk',
    label: 'Agency Bulk Top-Up (2,500 Credits)',
    amountKobo: Number(process.env.PAYSTACK_CREDIT_BULK_AMOUNT || 2500000),
    credits: 2500,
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
