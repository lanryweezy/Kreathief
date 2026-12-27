/**
 * Dual Billing Service
 * Connects frontend payment flows with Stripe Checkout (Global) and Paystack (Africa).
 */

import { db as supabase } from '../lib/supabase/client';
import { logger } from './logger';

export type PaystackPlanTier =
  | 'creator_weekly'
  | 'creator_monthly'
  | 'credit_topup_mini'
  | 'credit_pack'
  | 'credit_topup_bulk'
  | 'pro_monthly'
  | 'pro_annual'
  | 'team_monthly'
  | 'team_annual';

export interface CheckoutOptions {
  provider: 'stripe' | 'paystack';
  planId?: string;
  email?: string;
  amountKoboOrCents?: number; // In smallest unit (e.g. cents for USD, kobo for NGN)
}

function resolveTierFromArg(tierOrAmount: PaystackPlanTier | number): {
  planTier: PaystackPlanTier;
  amountKobo: number;
} {
  const koboMap: Record<PaystackPlanTier, number> = {
    creator_weekly: 250000,
    creator_monthly: 750000,
    credit_topup_mini: 350000,
    credit_pack: 1500000,
    credit_topup_bulk: 2500000,
    pro_monthly: 2850000,
    pro_annual: 28500000,
    team_monthly: 7350000,
    team_annual: 70200000,
  };
  if (typeof tierOrAmount === 'string') {
    return { planTier: tierOrAmount, amountKobo: koboMap[tierOrAmount] || koboMap.pro_monthly };
  }
  const matched = (Object.entries(koboMap) as Array<[PaystackPlanTier, number]>).find(
    ([, amt]) => amt === Math.round(tierOrAmount)
  );
  return matched
    ? { planTier: matched[0], amountKobo: matched[1] }
    : { planTier: 'credit_pack', amountKobo: koboMap.credit_pack };
}

class BillingService {
  /**
   * Retrieves the current Supabase session JWT to pass as Bearer token to API endpoints.
   */
  private async getAuthToken(): Promise<{ token: string; userId: string; email?: string } | null> {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session || !session.access_token) {
        return null;
      }
      return {
        token: session.access_token,
        userId: session.user.id,
        email: session.user.email,
      };
    } catch (err) {
      logger.error('[Billing] Failed to get session token', { error: err });
      return null;
    }
  }

  /**
   * Initializes a Stripe Checkout session (USD or EUR) and returns the hosted Stripe URL.
   */
  async createStripeCheckout(priceId: string = 'price_pro_monthly', currency: 'usd' | 'eur' = 'usd'): Promise<string> {
    const auth = await this.getAuthToken();
    if (!auth) {
      throw new Error('Please sign in or create an account to upgrade.');
    }

    const res = await fetch('/api/stripe-checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({
        userId: auth.userId,
        priceId,
        currency,
      }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Stripe checkout error (${res.status})`);
    }

    const data = await res.json();
    if (!data.url) {
      throw new Error('No checkout URL returned from Stripe');
    }

    return data.url;
  }

  /**
   * Unified pay-as-you-go credit pack purchase via Paystack (NGN/Africa) or Stripe (USD/EUR).
   */
  async createCreditPackCheckout(
    provider: 'stripe' | 'paystack',
    packId: 'credit_topup_mini' | 'credit_pack' | 'credit_topup_bulk',
    currency: 'usd' | 'eur' = 'usd'
  ): Promise<string> {
    if (provider === 'paystack') {
      return this.createPaystackCheckout(undefined, packId);
    }
    return this.createStripeCheckout(`price_${packId}`, currency);
  }

  /**
   * Opens the self-serve Stripe Customer Billing Portal for plan management, invoices, and cancellation.
   */
  async createStripePortalSession(): Promise<string> {
    const auth = await this.getAuthToken();
    if (!auth) {
      throw new Error('Please sign in to manage your billing.');
    }

    const res = await fetch('/api/stripe-checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({
        userId: auth.userId,
        action: 'portal',
      }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Billing portal error (${res.status})`);
    }

    const data = await res.json();
    if (!data.url) {
      throw new Error('No billing portal URL returned');
    }

    return data.url;
  }

  /**
   * Generates a hosted Paystack subscription management / cancellation link.
   */
  async createPaystackManageLink(): Promise<string> {
    const auth = await this.getAuthToken();
    if (!auth) {
      throw new Error('Please sign in to manage your billing.');
    }

    const res = await fetch('/api/paystack-checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({
        userId: auth.userId,
        action: 'manage',
      }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Paystack billing management error (${res.status})`);
    }

    const data = await res.json();
    if (!data.url) {
      throw new Error('No management link returned from Paystack');
    }

    return data.url;
  }

  /**
   * Opens the appropriate self-serve billing management portal (Stripe or Paystack).
   */
  async openBillingPortal(): Promise<string> {
    try {
      return await this.createStripePortalSession();
    } catch (stripeErr: any) {
      try {
        return await this.createPaystackManageLink();
      } catch (paystackErr: any) {
        const msg =
          paystackErr?.message && /one-time payment/i.test(paystackErr.message)
            ? paystackErr.message
            : stripeErr?.message || paystackErr?.message || 'Unable to open billing portal right now.';
        throw new Error(msg);
      }
    }
  }

  /**
   * Initializes a Paystack transaction and returns the hosted Paystack authorization URL.
   */
  async createPaystackCheckout(
    userEmail?: string,
    tierOrAmount: PaystackPlanTier | number = 'pro_monthly'
  ): Promise<string> {
    const auth = await this.getAuthToken();
    if (!auth) {
      throw new Error('Please sign in or create an account to upgrade.');
    }

    const email = userEmail || auth.email;
    if (!email) {
      throw new Error('An email address is required to initialize Paystack checkout.');
    }

    const { planTier, amountKobo } = resolveTierFromArg(tierOrAmount);

    const res = await fetch('/api/paystack-checkout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({
        userId: auth.userId,
        email,
        planTier,
        amount: amountKobo,
      }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Paystack checkout error (${res.status})`);
    }

    const data = await res.json();
    if (!data.url) {
      throw new Error('No authorization URL returned from Paystack');
    }

    return data.url;
  }

  /**
   * Redirects the browser to the payment gateway.
   */
  redirectToCheckout(url: string) {
    window.location.href = url;
  }
}

export const billingService = new BillingService();
