import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useStore } from '../../store/useStore';
import { MobileTransformController } from '../../components/MobileTransformController';
import { PricingModal } from '../../components/PricingModal';
import { billingService } from '../../services/billingService';
import { geoService } from '../../services/geoService';
import { checkAndDeductCredits } from '../../api/_credits';

describe('Billing, Credit Rollover & Mobile Studio Edge Cases', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('MobileTransformController toggles x10/x1 step size without moving the layer and nudges by the active step', () => {
    const nudgeSpy = vi.fn();
    const selectSpy = vi.fn();
    useStore.setState({
      activeArtboardId: 'ab_mob',
      selectedLayerIds: ['layer_1'],
      nudgeLayer: nudgeSpy,
      selectLayer: selectSpy,
      artboards: [
        {
          id: 'ab_mob',
          name: 'Mobile Board',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          layers: [
            {
              id: 'layer_1',
              type: 'text',
              name: 'Hero Title',
              text: 'HELLO',
              fontSize: 48,
              opacity: 1,
              x: 100,
              y: 100,
              width: 300,
              height: 60,
              rotation: 0,
              locked: false,
              visible: true,
            } as any,
          ],
        } as any,
      ],
    });

    render(<MobileTransformController />);

    // Toggling x10 must NOT nudge immediately
    const step10Btn = screen.getByRole('button', { name: 'Set nudge step to 10 pixels' });
    fireEvent.click(step10Btn);
    expect(nudgeSpy).not.toHaveBeenCalled();
    expect(step10Btn).toHaveAttribute('aria-pressed', 'true');

    // D-pad up nudges by -10px
    fireEvent.click(screen.getByRole('button', { name: 'Nudge up' }));
    expect(nudgeSpy).toHaveBeenLastCalledWith('layer_1', 0, -10);

    // Switching back to x1 nudges by 1px
    fireEvent.click(screen.getByRole('button', { name: 'Set nudge step to 1 pixel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nudge right' }));
    expect(nudgeSpy).toHaveBeenLastCalledWith('layer_1', 1, 0);

    // Done button cleanly deselects the layer
    fireEvent.click(screen.getByRole('button', { name: 'Done editing layer' }));
    expect(selectSpy).toHaveBeenCalledWith(null);
  });

  it('PricingModal shows Manage Billing for Pro users and exposes +1,000 Credit Pack top-up', () => {
    vi.spyOn(geoService, 'detectAsync').mockResolvedValueOnce(geoService.detectSync());
    useStore.setState({
      user: {
        id: 'user-pro-1',
        email: 'pro@kreathief.com',
        name: 'Pro Designer',
        plan: 'pro',
      } as any,
    });

    render(<PricingModal onClose={vi.fn()} />);

    expect(screen.getByText('Included in your plan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Current Plan — Manage Billing/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Top up \+1,000 Credits/i })).toBeInTheDocument();
  });

  it('billingService.openBillingPortal falls back from Stripe 404 to Paystack manage link cleanly', async () => {
    vi.spyOn(billingService, 'createStripePortalSession').mockRejectedValueOnce(
      new Error('No active Stripe billing profile found for this account.')
    );
    vi.spyOn(billingService, 'createPaystackManageLink').mockResolvedValueOnce(
      'https://paystack.com/manage/sub_test_123'
    );

    const url = await billingService.openBillingPortal();
    expect(url).toBe('https://paystack.com/manage/sub_test_123');
  });

  it('checkAndDeductCredits rolls over exhausted free-tier accounts in a new UTC calendar month', async () => {
    const prevUrl = process.env.SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

    const priorMonthIso = new Date(Date.UTC(2025, 0, 15, 12, 0, 0)).toISOString();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/rpc/deduct_user_credits')) {
        return new Response(JSON.stringify([{ allowed: false, remaining: 0 }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/user_subscriptions') && (init?.method || 'GET') === 'GET') {
        return new Response(JSON.stringify([{ plan_id: 'free', ai_credits_balance: 0, updated_at: priorMonthIso }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/user_subscriptions') && init?.method === 'PATCH') {
        return new Response('', { status: 200 });
      }
      return new Response('', { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);

    try {
      const result = await checkAndDeductCredits('free-user-rollover', 2);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(48);
      expect(result.plan).toBe('free');
      expect(fetchMock).toHaveBeenCalledTimes(3);
    } finally {
      process.env.SUPABASE_URL = prevUrl;
      process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
    }
  });

  it('checkAndDeductCredits stays blocked for exhausted free-tier accounts within the same UTC month', async () => {
    const prevUrl = process.env.SUPABASE_URL;
    const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';

    const sameMonthIso = new Date().toISOString();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ allowed: false, remaining: 0 }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ plan_id: 'free', ai_credits_balance: 0, updated_at: sameMonthIso }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    vi.stubGlobal('fetch', fetchMock);

    try {
      const result = await checkAndDeductCredits('free-user-same-month', 2);
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      process.env.SUPABASE_URL = prevUrl;
      process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
    }
  });
});
