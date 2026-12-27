import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { noStoreHeaders } from '../utils/cacheHeaders.js';
import { requireAuth } from './_auth.js';
import { corsHeaders, getOrigin } from './_cors.js';
import { resolvePaystackTier } from './_paystackTiers.js';
import { checkRateLimitAsync, getTrustedClientIp } from './_rateLimit.js';

const PAYSTACK_TIMEOUT_MS = 15_000;
const CHECKOUT_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const CHECKOUT_MAX_REQUESTS = 10;

function applyHeaders(res: VercelResponse, headers: Record<string, string>) {
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
}

async function fetchPaystackWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PAYSTACK_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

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
  const origin = getOrigin(req);
  applyHeaders(res, corsHeaders(origin, 'POST, OPTIONS', 'Content-Type, Authorization'));
  applyHeaders(res, noStoreHeaders());

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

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

    const clientIp = getTrustedClientIp(req);
    if (
      !(await checkRateLimitAsync(
        `paystack-checkout:${authUser.id}:${clientIp}`,
        CHECKOUT_MAX_REQUESTS,
        CHECKOUT_RATE_LIMIT_WINDOW_MS
      ))
    ) {
      return res.status(429).json({ error: 'Too many checkout requests. Please wait a moment.' });
    }

    const { userId: requestedUserId, email, planTier, amount, action } = req.body || {};
    const userId = authUser.id;
    if (requestedUserId && requestedUserId !== userId) {
      return res.status(403).json({ error: 'Cannot create checkout for another user' });
    }

    if (!process.env.PAYSTACK_SECRET_KEY) {
      console.error('PAYSTACK_SECRET_KEY is not configured');
      return res.status(503).json({ error: 'Payment provider not configured' });
    }

    // Self-serve Paystack Subscription Management / Cancellation link (multiplexed to stay under Vercel function limit)
    if (action === 'manage') {
      const supabaseUrl =
        process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!supabaseUrl || !serviceKey) {
        return res.status(503).json({ error: 'Billing profile lookup unavailable.' });
      }
      const supabase = createClient(supabaseUrl, serviceKey);
      const { data: subRow } = await supabase
        .from('user_subscriptions')
        .select('paystack_customer_id')
        .eq('user_id', userId)
        .maybeSingle();

      const customerCode = subRow?.paystack_customer_id;
      if (!customerCode) {
        return res.status(404).json({ error: 'No active Paystack subscription found for this account.' });
      }

      const authHeaders = {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      };
      const customerRes = await fetchPaystackWithTimeout(
        `https://api.paystack.co/customer/${encodeURIComponent(customerCode)}`,
        {
          method: 'GET',
          headers: authHeaders,
        }
      );
      const customerData = await customerRes.json().catch(() => null);
      const subscriptions: any[] = Array.isArray(customerData?.data?.subscriptions)
        ? customerData.data.subscriptions
        : [];
      const activeSub =
        subscriptions.find((s) => s?.status === 'active' || s?.status === 'non-renewing') || subscriptions[0];
      const subCode = activeSub?.subscription_code;
      if (!subCode) {
        return res.status(404).json({
          error: 'Your Paystack pass is a one-time payment and will not auto-renew. No cancellation is required.',
        });
      }

      const linkRes = await fetchPaystackWithTimeout(
        `https://api.paystack.co/subscription/${encodeURIComponent(subCode)}/manage/link`,
        {
          method: 'GET',
          headers: authHeaders,
        }
      );
      const linkData = await linkRes.json().catch(() => null);
      const manageUrl = typeof linkData?.data?.link === 'string' ? linkData.data.link : null;
      if (!linkRes.ok || !manageUrl || !manageUrl.startsWith('https://')) {
        return res.status(502).json({ error: 'Unable to generate Paystack subscription management link.' });
      }
      return res.status(200).json({ url: manageUrl });
    }

    if (!email) {
      return res.status(400).json({ error: 'Missing email' });
    }

    // Authoritative server-side price & tier lookup (prevents client-side amount tampering)
    const tier = resolvePaystackTier(planTier, amount);
    const planCodeByTier: Record<string, string | undefined> = {
      pro_monthly: process.env.PAYSTACK_PRO_MONTHLY_PLAN_CODE,
      pro_annual: process.env.PAYSTACK_PRO_ANNUAL_PLAN_CODE,
      team_monthly: process.env.PAYSTACK_TEAM_MONTHLY_PLAN_CODE,
      team_annual: process.env.PAYSTACK_TEAM_ANNUAL_PLAN_CODE,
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
