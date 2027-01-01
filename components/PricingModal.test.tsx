import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { PricingModal } from './PricingModal';
import { PLANS } from '../config/plans';
import { analyticsService } from '../services/analyticsService';
import { billingService } from '../services/billingService';

vi.mock('../services/geoService', () => ({
  geoService: {
    detectSync: () => ({
      countryCode: 'US',
      isAfrica: false,
      recommendedProvider: 'stripe' as const,
      currency: 'USD' as const,
    }),
    detectAsync: () =>
      Promise.resolve({
        countryCode: 'US',
        isAfrica: false,
        recommendedProvider: 'stripe' as const,
        currency: 'USD' as const,
      }),
  },
}));

vi.mock('../services/analyticsService', () => ({
  analyticsService: {
    track: vi.fn(),
    trackFunnelStep: vi.fn(),
  },
}));

vi.mock('../services/billingService', () => ({
  billingService: {
    createStripeCheckout: vi.fn(),
    createPaystackCheckout: vi.fn(),
    redirectToCheckout: vi.fn(),
  },
}));

describe('PricingModal accessibility and interaction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it('renders an accessible modal dialog and dismisses on Escape', async () => {
    const onClose = vi.fn();
    render(<PricingModal onClose={onClose} />);
    await act(async () => {
      await Promise.resolve();
    });

    const dialog = screen.getByRole('dialog', { name: 'Plans and Pricing' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('updates aria-pressed and live price readout when switching gateway and billing cycle', async () => {
    render(<PricingModal onClose={vi.fn()} />);
    await act(async () => {
      await Promise.resolve();
    });

    const gatewayGroup = screen.getByRole('group', { name: 'Payment gateway' });
    const stripeBtn = within(gatewayGroup).getByRole('button', { name: /Stripe/i });
    const paystackBtn = within(gatewayGroup).getByRole('button', { name: /Paystack/i });
    expect(stripeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(paystackBtn).toHaveAttribute('aria-pressed', 'false');
    // PricingModal defaults to annual billing ($15/mo)
    expect(screen.getByText(`$${PLANS.pro.annualPriceUsd}`)).toBeInTheDocument();

    fireEvent.click(paystackBtn);
    expect(stripeBtn).toHaveAttribute('aria-pressed', 'false');
    expect(paystackBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(`NGN ${PLANS.pro.annualPriceNgn.toLocaleString()}`)).toBeInTheDocument();

    const billingGroup = screen.getByRole('group', { name: 'Billing cycle' });
    const annualBtn = within(billingGroup).getByRole('button', { name: /Annual billing/i });
    const monthlyBtn = within(billingGroup).getByRole('button', { name: /Monthly billing/i });
    expect(annualBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(monthlyBtn);

    expect(monthlyBtn).toHaveAttribute('aria-pressed', 'true');
    expect(annualBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(`NGN ${PLANS.pro.monthlyPriceNgn.toLocaleString()}`)).toBeInTheDocument();
  });

  it('tracks upgrade_viewed once on mount and does not re-fire when toggling options', async () => {
    render(<PricingModal onClose={vi.fn()} />);
    await act(async () => {
      await Promise.resolve();
    });

    const gatewayGroup = screen.getByRole('group', { name: 'Payment gateway' });
    fireEvent.click(within(gatewayGroup).getByRole('button', { name: /Paystack/i }));

    expect(analyticsService.trackFunnelStep).toHaveBeenCalledTimes(1);
    expect(analyticsService.trackFunnelStep).toHaveBeenCalledWith('upgrade_viewed', {
      provider: 'stripe',
      billingCycle: 'annual',
    });
  });

  it('tracks upgrade_clicked and non-PII upgrade_error when checkout initialization fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(billingService.createStripeCheckout).mockRejectedValueOnce(new Error('Network request failed for user'));

    render(<PricingModal onClose={vi.fn()} />);
    await act(async () => {
      await Promise.resolve();
    });

    const cta = screen.getByRole('button', { name: /Upgrade to Studio Pro with Stripe/i });
    await act(async () => {
      fireEvent.click(cta);
      await Promise.resolve();
    });

    expect(analyticsService.trackFunnelStep).toHaveBeenCalledWith('upgrade_clicked', {
      provider: 'stripe',
      billingCycle: 'annual',
    });
    expect(analyticsService.track).toHaveBeenCalledWith('upgrade_error', {
      provider: 'stripe',
      billingCycle: 'annual',
      device: expect.stringMatching(/^(mobile|desktop)$/),
      code: 'NETWORK_ERROR',
    });
    const serialized = JSON.stringify(vi.mocked(analyticsService.track).mock.calls);
    expect(serialized).not.toContain('Network request failed');
  });
});
