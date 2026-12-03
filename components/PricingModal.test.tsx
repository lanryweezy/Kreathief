import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { PricingModal } from './PricingModal';
import { PLANS } from '../config/plans';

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
    trackFunnelStep: vi.fn(),
  },
}));

describe('PricingModal accessibility and interaction', () => {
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
    expect(screen.getByText(`$${PLANS.pro.monthlyPriceUsd}`)).toBeInTheDocument();

    fireEvent.click(paystackBtn);
    expect(stripeBtn).toHaveAttribute('aria-pressed', 'false');
    expect(paystackBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(`NGN ${PLANS.pro.monthlyPriceNgn.toLocaleString()}`)).toBeInTheDocument();

    const billingGroup = screen.getByRole('group', { name: 'Billing cycle' });
    const annualBtn = within(billingGroup).getByRole('button', { name: /Annual billing/i });
    const monthlyBtn = within(billingGroup).getByRole('button', { name: /Monthly billing/i });
    fireEvent.click(annualBtn);

    expect(annualBtn).toHaveAttribute('aria-pressed', 'true');
    expect(monthlyBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(`NGN ${PLANS.pro.annualPriceNgn.toLocaleString()}`)).toBeInTheDocument();
  });
});
