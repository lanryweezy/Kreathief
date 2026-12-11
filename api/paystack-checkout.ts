import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_auth.js';
import { resolvePaystackTier } from './_paystackTiers.js';

const PAYSTACK_TIMEOUT_MS = 15_000;

function parsePaystackAuthUrl(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }
  const rec = payload as { status?: unknown; data?: { authorization_url?: unknown } };
  const rawUrl = rec.status === true ? rec.data?.authorization_url : null;
  if (typeof rawUrl !== 'string') {
    return null;
  }
  try {
    return new URL(rawUrl).protocol === 'https:' ? rawUrl : null;
  } catch {
    return null;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // SECURITY: only authenticated users may initialize transactions, and only
    // for themselves — never trust a client-supplied userId alone.
    let authUser: { id: string; email?: string };
    try {
      authUser = await requireAuth(req);
    } catch (error) {
      if (error instanceof Response) {
        return res.status(error.status).json({
          error: await error
            .clone()
            .json()
            .catch(() => 'Authentication required'),
        });
      }
      return res.status(500).json({ error: 'Internal server error' });
    }

    const { userId: requestedUserId, email, planTier, amount } = req.body || {};
    const userId = authUser.id;
    if (requestedUserId && requestedUserId !== userId) {
      return res.status(403).json({ error: 'Cannot create checkout for another user' });
    }
    if (!email) {
      return res.status(400).json({ error: 'Missing email' });
    }

    if (!process.env.PAYSTACK_SECRET_KEY) {
      console.error('PAYSTACK_SECRET_KEY is not configured');
      return res.status(503).json({ error: 'Payment provider not configured' });
    }

    // Authoritative server-side price & tier lookup (prevents client-side amount tampering)
    const tier = resolvePaystackTier(planTier, amount);
    const planCodeByTier: Record<string, string | undefined> = {
      pro_monthly: process.env.PAYSTACK_PRO_MONTHLY_PLAN_CODE,
      pro_annual: process.env.PAYSTACK_PRO_ANNUAL_PLAN_CODE,
      team_monthly: process.env.PAYSTACK_TEAM_MONTHLY_PLAN_CODE,
    };
    const recurringPlanCode = planCodeByTier[tier.id]?.trim();
    const frontendUrl = (
      process.env.VITE_FRONTEND_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://www.kreathief.com')
    ).replace(/\/$/, '');

    // Initialize Paystack Transaction (bounded timeout; non-idempotent POST so no auto-retry)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PAYSTACK_TIMEOUT_MS);
    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        amount: tier.amountKobo,
        ...(recurringPlanCode ? { plan: recurringPlanCode } : {}),
        callback_url: `${frontendUrl}/success?provider=paystack&tier=${tier.id}`,
        metadata: {
          userId: userId,
          type: tier.id,
          credits: tier.credits,
          targetPlan: tier.targetPlan,
          custom_fields: [
            {
              display_name: 'User ID',
              variable_name: 'user_id',
              value: userId,
            },
            {
              display_name: 'Tier',
              variable_name: 'plan_tier',
              value: tier.label,
            },
          ],
        },
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after') || response.headers.get('x-ratelimit-reset');
      if (retryAfter) {
        res.setHeader('Retry-After', retryAfter);
      }
      console.error('[PaystackCheckout] Rate limited', { userId, tier: tier.id, retryAfter });
      return res.status(429).json({ error: 'Payment provider rate limit exceeded. Please try again shortly.' });
    }

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      console.error('[PaystackCheckout] Upstream error', { status: response.status, userId, tier: tier.id });
      return res.status(502).json({ error: 'Payment provider unavailable. Please try again.' });
    }

    const authUrl = parsePaystackAuthUrl(data);
    if (!authUrl) {
      console.error('[PaystackCheckout] Invalid initialize response', { userId, tier: tier.id });
      return res.status(502).json({ error: 'Payment provider returned an invalid checkout URL.' });
    }

    return res.status(200).json({ url: authUrl, tier: tier.id });
  } catch (error: any) {
    if (error instanceof Error && error.name === 'AbortError') {
      console.error('[PaystackCheckout] Request timed out');
      return res.status(504).json({ error: 'Payment provider timed out. Please try again.' });
    }
    console.error('Paystack Checkout Error:', error);
    return res.status(500).json({ error: 'Failed to initialize checkout' });
  }
}
