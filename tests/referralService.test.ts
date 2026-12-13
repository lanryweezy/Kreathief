import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildFallbackReferralCode,
  buildReferralShareUrl,
  captureReferralCodeFromUrl,
  clearPendingReferralCode,
  claimPendingReferralIfEligible,
  getPendingReferralCode,
  normalizeReferralCode,
  REFERRAL_STORAGE_KEY,
} from '../services/referralService';

describe('Viral Referral Credit Loop (referralService)', () => {
  beforeEach(() => {
    clearPendingReferralCode();
  });

  it('normalizes valid referral codes and rejects malformed or unsafe inputs', () => {
    expect(normalizeReferralCode('  kr7x4m2p  ')).toBe('KR7X4M2P');
    expect(normalizeReferralCode('ab')).toBeNull();
    expect(normalizeReferralCode('<script>alert(1)</script>')).toBeNull();
    expect(normalizeReferralCode('')).toBeNull();
  });

  it('captures ?ref=CODE from URLs into localStorage and builds canonical share links', () => {
    const captured = captureReferralCodeFromUrl('?utm_source=x&ref=kr9a2b3c');
    expect(captured).toBe('KR9A2B3C');
    expect(getPendingReferralCode()).toBe('KR9A2B3C');
    expect(localStorage.getItem(REFERRAL_STORAGE_KEY)).toBe('KR9A2B3C');

    expect(buildReferralShareUrl('kr9a2b3c')).toBe('https://www.kreathief.com/?ref=KR9A2B3C');
    expect(buildFallbackReferralCode('550e8400-e29b-41d4-a716-446655440000')).toBe('KR550E84');
  });

  it('blocks guest accounts from claiming referral bonuses', async () => {
    captureReferralCodeFromUrl('?ref=KR9A2B3C');
    const guestRes = await claimPendingReferralIfEligible('guest_review_abc');
    expect(guestRes.claimed).toBe(false);
    expect(guestRes.reason).toBe('guest_or_unauthenticated');
    // Code remains preserved until the guest actually creates a real account
    expect(getPendingReferralCode()).toBe('KR9A2B3C');
  });
});
