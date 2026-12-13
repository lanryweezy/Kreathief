import { db as supabase, isSupabaseConfigured } from '../lib/supabase/client';
import { log } from '../utils/log';

export const REFERRAL_STORAGE_KEY = 'kreathief_pending_ref';
export const REFERRAL_BONUS_CREDITS = 25;
const VALID_REF_CODE_PATTERN = /^[A-Za-z0-9_-]{4,24}$/;

export interface ReferralSummary {
  referralCode: string;
  shareUrl: string;
  referralsCount: number;
  bonusCreditsEarned: number;
  isCloudBacked: boolean;
}

export interface ReferralClaimResult {
  claimed: boolean;
  bonusCredits: number;
  reason?: string;
}

export function normalizeReferralCode(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim().toUpperCase();
  if (!VALID_REF_CODE_PATTERN.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function buildReferralShareUrl(code: string, origin = 'https://www.kreathief.com'): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}/?ref=${encodeURIComponent(code.toUpperCase())}`;
}

export function buildFallbackReferralCode(userId: string): string {
  const cleaned = userId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (cleaned.length >= 6) {
    return `KR${cleaned.slice(0, 6)}`;
  }
  return `KR${cleaned.padEnd(6, 'X')}`;
}

/**
 * Captures `?ref=CODE` from any landing, auth, blog, or shared proof URL and persists
 * it across Google OAuth / email signup redirects.
 */
export function captureReferralCodeFromUrl(search?: string): string | null {
  if (typeof window === 'undefined' && !search) {
    return null;
  }
  try {
    const query = search !== undefined ? search : window.location.search;
    const params = new URLSearchParams(query);
    const code = normalizeReferralCode(params.get('ref'));
    if (!code) {
      return null;
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(REFERRAL_STORAGE_KEY, code);
    }
    return code;
  } catch {
    return null;
  }
}

export function getPendingReferralCode(): string | null {
  try {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return normalizeReferralCode(localStorage.getItem(REFERRAL_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearPendingReferralCode(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(REFERRAL_STORAGE_KEY);
    }
  } catch {
    // Ignore restricted storage environments
  }
}

interface GetOrCreateReferralRpcResult {
  referral_code?: string;
  referrals_count?: number;
  bonus_credits_earned?: number;
}

interface ClaimReferralRpcResult {
  claimed?: boolean;
  bonus_credits?: number;
  reason?: string;
}

interface UntypedRpcClient {
  rpc: (fn: string, params?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
}

export async function getMyReferralSummary(userId: string): Promise<ReferralSummary> {
  const origin =
    typeof window !== 'undefined' && window.location.origin && !window.location.origin.includes('localhost')
      ? window.location.origin
      : 'https://www.kreathief.com';
  const fallbackCode = buildFallbackReferralCode(userId);

  if (!isSupabaseConfigured || !supabase || !userId || userId.startsWith('guest_')) {
    return {
      referralCode: fallbackCode,
      shareUrl: buildReferralShareUrl(fallbackCode, origin),
      referralsCount: 0,
      bonusCreditsEarned: 0,
      isCloudBacked: false,
    };
  }

  try {
    const rpcClient = supabase as unknown as UntypedRpcClient;
    const { data, error } = await rpcClient.rpc('get_or_create_referral_code');
    const rpcData = data as GetOrCreateReferralRpcResult | null;
    if (error || !rpcData || !rpcData.referral_code) {
      return {
        referralCode: fallbackCode,
        shareUrl: buildReferralShareUrl(fallbackCode, origin),
        referralsCount: 0,
        bonusCreditsEarned: 0,
        isCloudBacked: false,
      };
    }

    const code = String(rpcData.referral_code).toUpperCase();
    return {
      referralCode: code,
      shareUrl: buildReferralShareUrl(code, origin),
      referralsCount: Number(rpcData.referrals_count) || 0,
      bonusCreditsEarned: Number(rpcData.bonus_credits_earned) || 0,
      isCloudBacked: true,
    };
  } catch (err) {
    log.debug('[referralService] Fallback referral code used', err);
    return {
      referralCode: fallbackCode,
      shareUrl: buildReferralShareUrl(fallbackCode, origin),
      referralsCount: 0,
      bonusCreditsEarned: 0,
      isCloudBacked: false,
    };
  }
}

export async function claimPendingReferralIfEligible(userId: string | undefined): Promise<ReferralClaimResult> {
  if (!userId || userId.startsWith('guest_')) {
    return { claimed: false, bonusCredits: 0, reason: 'guest_or_unauthenticated' };
  }
  const pendingCode = getPendingReferralCode();
  if (!pendingCode) {
    return { claimed: false, bonusCredits: 0, reason: 'no_pending_code' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { claimed: false, bonusCredits: 0, reason: 'supabase_unconfigured' };
  }

  try {
    const rpcClient = supabase as unknown as UntypedRpcClient;
    const { data, error } = await rpcClient.rpc('claim_referral_bonus', { p_code: pendingCode });
    if (error) {
      log.debug('[referralService] claim_referral_bonus RPC unavailable or failed', error);
      return { claimed: false, bonusCredits: 0, reason: 'rpc_error' };
    }

    const rpcData = data as ClaimReferralRpcResult | null;
    const claimed = Boolean(rpcData?.claimed);
    const reason = typeof rpcData?.reason === 'string' ? rpcData.reason : undefined;
    // Clear stored code after successful claim or terminal rejection (already claimed / self-referral / invalid)
    if (
      claimed ||
      reason === 'already_claimed' ||
      reason === 'self_referral_not_allowed' ||
      reason === 'code_not_found' ||
      reason === 'invalid_code'
    ) {
      clearPendingReferralCode();
    }

    return {
      claimed,
      bonusCredits: claimed ? Number(rpcData?.bonus_credits) || REFERRAL_BONUS_CREDITS : 0,
      reason,
    };
  } catch (err) {
    log.debug('[referralService] Failed to claim pending referral', err);
    return { claimed: false, bonusCredits: 0, reason: 'network_error' };
  }
}
