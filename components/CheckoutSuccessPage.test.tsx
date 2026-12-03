import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CheckoutSuccessPage } from './CheckoutSuccessPage';
import { analyticsService } from '../services/analyticsService';
import { useStore } from '../store/useStore';

describe('CheckoutSuccessPage upgrade_completed funnel tracking', () => {
  const providerSpy = vi.fn();

  beforeEach(() => {
    providerSpy.mockReset();
    sessionStorage.clear();
    localStorage.clear();
    analyticsService.registerProvider({ id: 'test-checkout-funnel', track: providerSpy });
    useStore.setState({
      user: { id: 'u-1', email: 'creator@example.com', name: 'Creator', plan: 'free' },
      credits: 50,
      syncCreditsFromServer: vi.fn().mockResolvedValue(undefined),
    } as any);
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
  });

  it('fires upgrade_completed with device context and no PII on Paystack return, once per session', async () => {
    window.history.replaceState({}, '', '/success?provider=paystack&tier=pro_monthly&reference=ref_secret_123');

    const { unmount } = render(
      <MemoryRouter>
        <CheckoutSuccessPage />
      </MemoryRouter>
    );
    await act(async () => {
      await Promise.resolve();
    });

    const completedCalls = providerSpy.mock.calls.filter(
      (call) => call[0] === 'funnel_step' && call[1]?.stage === 'upgrade_completed'
    );
    expect(completedCalls).toHaveLength(1);
    expect(completedCalls[0][1]).toMatchObject({
      stage: 'upgrade_completed',
      provider: 'paystack',
      tier: 'pro_monthly',
    });
    expect(['mobile', 'desktop']).toContain(completedCalls[0][1].device);
    const serialized = JSON.stringify(completedCalls[0][1]);
    expect(serialized).not.toContain('ref_secret_123');
    expect(serialized).not.toContain('creator@example.com');

    unmount();

    // Refresh / re-mount in the same session should not duplicate upgrade_completed
    render(
      <MemoryRouter>
        <CheckoutSuccessPage />
      </MemoryRouter>
    );
    await act(async () => {
      await Promise.resolve();
    });

    const totalCompleted = providerSpy.mock.calls.filter(
      (call) => call[0] === 'funnel_step' && call[1]?.stage === 'upgrade_completed'
    );
    expect(totalCompleted).toHaveLength(1);
  });

  it('infers stripe provider on Stripe session_id return without leaking session_id', async () => {
    window.history.replaceState({}, '', '/success?session_id=cs_test_123');

    render(
      <MemoryRouter>
        <CheckoutSuccessPage />
      </MemoryRouter>
    );
    await act(async () => {
      await Promise.resolve();
    });

    const completedCalls = providerSpy.mock.calls.filter(
      (call) => call[0] === 'funnel_step' && call[1]?.stage === 'upgrade_completed'
    );
    expect(completedCalls).toHaveLength(1);
    expect(completedCalls[0][1]).toMatchObject({
      stage: 'upgrade_completed',
      provider: 'stripe',
      tier: 'pro_monthly',
    });
    expect(JSON.stringify(completedCalls[0][1])).not.toContain('cs_test_123');
  });

  it('does not fire upgrade_completed when /success is visited without a checkout reference', async () => {
    window.history.replaceState({}, '', '/success');

    render(
      <MemoryRouter>
        <CheckoutSuccessPage />
      </MemoryRouter>
    );
    await act(async () => {
      await Promise.resolve();
    });

    const completedCalls = providerSpy.mock.calls.filter(
      (call) => call[0] === 'funnel_step' && call[1]?.stage === 'upgrade_completed'
    );
    expect(completedCalls).toHaveLength(0);
  });
});
