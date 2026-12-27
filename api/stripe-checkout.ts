import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { noStoreHeaders } from '../utils/cacheHeaders.js';
import { requireAuth } from './_auth.js';
import { corsHeaders, getOrigin } from './_cors.js';
import { checkRateLimitAsync, getTrustedClientIp } from './_rateLimit.js';

const CHECKOUT_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const CHECKOUT_MAX_REQUESTS = 10;

function applyHeaders(res: VercelResponse, headers: Record<string, string>) {
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
}

function resolveSafeReturnPath(raw: unknown, fallback = '/dashboard'): string {
  if (typeof raw !== 'string') {
    return fallback;
  }
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed.slice(0, 200);
}

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  return new Stripe(key);
}

function getSupabase() {
  const url = process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Supabase server credentials not configured');
  }
  return createClient(url, key);
}

interface StripeTierSpec {
  type:
    | 'pro_monthly'
    | 'pro_annual'
    | 'team_monthly'
    | 'team_annual'
    | 'credit_topup_mini'
    | 'credit_pack'
    | 'credit_topup_bulk';
  label: string;
  envVar: string;
  eurEnvVar?: string;
  mode: 'subscription' | 'payment';
  interval?: 'month' | 'year';
  targetPlan: 'pro' | 'team' | null;
  credits: number;
  usdCents: number;
  eurCents: number;
}

const STRIPE_TIER_CATALOG: StripeTierSpec[] = [
  {
    type: 'pro_monthly',
    label: 'Kreathief Studio Pro (Monthly)',
    envVar: 'STRIPE_PRO_MONTHLY_PRICE_ID',
    eurEnvVar: 'STRIPE_PRO_MONTHLY_EUR_PRICE_ID',
    mode: 'subscription',
    interval: 'month',
    targetPlan: 'pro',
    credits: 500,
    usdCents: 1900,
    eurCents: 1700,
  },
  {
    type: 'pro_annual',
    label: 'Kreathief Studio Pro (Annual)',
    envVar: 'STRIPE_PRO_ANNUAL_PRICE_ID',
    eurEnvVar: 'STRIPE_PRO_ANNUAL_EUR_PRICE_ID',
    mode: 'subscription',
    interval: 'year',
    targetPlan: 'pro',
    credits: 6000,
    usdCents: 18000,
    eurCents: 16800,
  },
  {
    type: 'team_monthly',
    label: 'Kreathief Team Studio (Monthly)',
    envVar: 'STRIPE_TEAM_MONTHLY_PRICE_ID',
    eurEnvVar: 'STRIPE_TEAM_MONTHLY_EUR_PRICE_ID',
    mode: 'subscription',
    interval: 'month',
    targetPlan: 'team',
    credits: 2000,
    usdCents: 4900,
    eurCents: 4500,
  },
  {
    type: 'team_annual',
    label: 'Kreathief Team Studio (Annual)',
    envVar: 'STRIPE_TEAM_ANNUAL_PRICE_ID',
    eurEnvVar: 'STRIPE_TEAM_ANNUAL_EUR_PRICE_ID',
    mode: 'subscription',
    interval: 'year',
    targetPlan: 'team',
    credits: 24000,
    usdCents: 46800,
    eurCents: 43200,
  },
  {
    type: 'credit_topup_mini',
    label: 'Kreathief 200 AI Credit Top-Up',
    envVar: 'STRIPE_CREDIT_MINI_PRICE_ID',
    eurEnvVar: 'STRIPE_CREDIT_MINI_EUR_PRICE_ID',
    mode: 'payment',
    targetPlan: null,
    credits: 200,
    usdCents: 500,
    eurCents: 500,
  },
  {
    type: 'credit_pack',
    label: 'Kreathief 1,000 AI Credit Pack',
    envVar: 'STRIPE_CREDIT_PACK_PRICE_ID',
    eurEnvVar: 'STRIPE_CREDIT_PACK_EUR_PRICE_ID',
    mode: 'payment',
    targetPlan: null,
    credits: 1000,
    usdCents: 1200,
    eurCents: 1100,
  },
  {
    type: 'credit_topup_bulk',
    label: 'Kreathief 2,500 AI Credit Bulk Pack',
    envVar: 'STRIPE_CREDIT_BULK_PRICE_ID',
    eurEnvVar: 'STRIPE_CREDIT_BULK_EUR_PRICE_ID',
    mode: 'payment',
    targetPlan: null,
    credits: 2500,
    usdCents: 2500,
    eurCents: 2300,
  },
];

const LOGICAL_KEY_MAP: Record<string, StripeTierSpec> = {
  ...Object.fromEntries(
    STRIPE_TIER_CATALOG.flatMap((spec) => [
      [spec.type, spec],
      [`price_${spec.type}`, spec],
    ])
  ),
  // Backward-compatible aliases
  price_credit_pack_1000: STRIPE_TIER_CATALOG.find((s) => s.type === 'credit_pack')!,
  price_credit_pack_200: STRIPE_TIER_CATALOG.find((s) => s.type === 'credit_topup_mini')!,
  price_credit_pack_2500: STRIPE_TIER_CATALOG.find((s) => s.type === 'credit_topup_bulk')!,
};

type ResolvedStripePrice =
  | {
      ok: true;
      stripePriceId?: string;
      inlinePriceData?: Stripe.Checkout.SessionCreateParams.LineItem.PriceData;
      mode: 'subscription' | 'payment';
      type: StripeTierSpec['type'];
      targetPlan: 'pro' | 'team' | null;
      credits: number;
      currency: 'usd' | 'eur';
    }
  | { ok: false; status: 400 | 503; error: string };

function resolveStripePrice(requestedPriceId: string, requestedCurrency: unknown = 'usd'): ResolvedStripePrice {
  const currency: 'usd' | 'eur' =
    typeof requestedCurrency === 'string' && requestedCurrency.toLowerCase() === 'eur' ? 'eur' : 'usd';
  const logicalSpec = LOGICAL_KEY_MAP[requestedPriceId];
  if (logicalSpec) {
    const primaryEnvVar = currency === 'eur' && logicalSpec.eurEnvVar ? logicalSpec.eurEnvVar : logicalSpec.envVar;
    const envPriceId = process.env[primaryEnvVar]?.trim();
    if (envPriceId) {
      return {
        ok: true,
        stripePriceId: envPriceId,
        mode: logicalSpec.mode,
        type: logicalSpec.type,
        targetPlan: logicalSpec.targetPlan,
        credits: logicalSpec.credits,
        currency,
      };
    }

    // Authoritative server-side price_data for pay-as-you-go credit packs & EUR checkout
    // when dedicated Stripe dashboard Price IDs are not explicitly set yet.
    const unitAmount = currency === 'eur' ? logicalSpec.eurCents : logicalSpec.usdCents;
    if (logicalSpec.mode === 'payment' || currency === 'eur') {
      return {
        ok: true,
        inlinePriceData: {
          currency,
          unit_amount: unitAmount,
          product_data: {
            name: logicalSpec.label,
            description: `${logicalSpec.credits.toLocaleString('en-US')} AI credits for Kreathief Studio`,
          },
          ...(logicalSpec.mode === 'subscription' && logicalSpec.interval
            ? { recurring: { interval: logicalSpec.interval } }
            : {}),
        },
        mode: logicalSpec.mode,
        type: logicalSpec.type,
        targetPlan: logicalSpec.targetPlan,
        credits: logicalSpec.credits,
        currency,
      };
    }

    console.error(`${logicalSpec.envVar} is not configured`);
    return { ok: false, status: 503, error: 'Selected Stripe plan is not configured on the server' };
  }

  for (const spec of STRIPE_TIER_CATALOG) {
    const envPriceId = process.env[spec.envVar]?.trim();
    if (envPriceId && envPriceId === requestedPriceId) {
      return {
        ok: true,
        stripePriceId: envPriceId,
        mode: spec.mode,
        type: spec.type,
        targetPlan: spec.targetPlan,
        credits: spec.credits,
        currency: 'usd',
      };
    }
    const eurPriceId = spec.eurEnvVar ? process.env[spec.eurEnvVar]?.trim() : undefined;
    if (eurPriceId && eurPriceId === requestedPriceId) {
      return {
        ok: true,
        stripePriceId: eurPriceId,
        mode: spec.mode,
        type: spec.type,
        targetPlan: spec.targetPlan,
        credits: spec.credits,
        currency: 'eur',
      };
    }
  }

  const allowedPriceIds = (process.env.STRIPE_ALLOWED_PRICE_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowedPriceIds.includes(requestedPriceId)) {
    return {
      ok: true,
      stripePriceId: requestedPriceId,
      mode: 'payment',
      type: 'credit_pack',
      targetPlan: null,
      credits: 1000,
      currency,
    };
  }

  return { ok: false, status: 400, error: 'Invalid priceId' };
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
    // SECURITY: require a valid session and only ever create checkouts for the
    // authenticated user — a client-supplied userId alone can contaminate other
    // accounts' stripe_customer_id rows.
    let authUser: { id: string };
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
        `stripe-checkout:${authUser.id}:${clientIp}`,
        CHECKOUT_MAX_REQUESTS,
        CHECKOUT_RATE_LIMIT_WINDOW_MS
      ))
    ) {
      return res.status(429).json({ error: 'Too many checkout requests. Please wait a moment.' });
    }

    if (!process.env.STRIPE_SECRET_KEY) {
      console.error('STRIPE_SECRET_KEY is not configured');
      return res.status(503).json({ error: 'Payment provider not configured' });
    }

    const stripe = getStripe();
    const supabase = getSupabase();

    const { priceId, userId: requestedUserId, action, returnPath, currency } = req.body || {};
    const userId = authUser.id;
    if (requestedUserId && requestedUserId !== userId) {
      return res.status(403).json({ error: 'Cannot create checkout for another user' });
    }

    const frontendUrl = (
      process.env.VITE_FRONTEND_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://www.kreathief.com')
    ).replace(/\/$/, '');

    // Self-serve Stripe Customer Billing Portal (multiplexed to stay under Vercel function limit)
    if (action === 'portal') {
      const { data: subRow } = await supabase
        .from('user_subscriptions')
        .select('stripe_customer_id')
        .eq('user_id', userId)
        .maybeSingle();

      if (!subRow?.stripe_customer_id) {
        return res.status(404).json({ error: 'No active Stripe billing profile found for this account.' });
      }

      const safeReturnPath = resolveSafeReturnPath(returnPath, '/dashboard');
      const portalSession = await stripe.billingPortal.sessions.create({
        customer: subRow.stripe_customer_id,
        return_url: `${frontendUrl}${safeReturnPath}`,
      });
      return res.status(200).json({ url: portalSession.url });
    }

    if (!userId || !priceId || typeof priceId !== 'string') {
      return res.status(400).json({ error: 'Missing priceId' });
    }

    const resolved = resolveStripePrice(priceId.trim(), currency);
    if (!resolved.ok) {
      return res.status(resolved.status).json({ error: resolved.error });
    }

    // 2. Look up the user's Stripe Customer ID in Supabase (use maybeSingle so first-time payers do not error)
    const { data: userData } = await supabase
      .from('user_subscriptions')
      .select('user_id, stripe_customer_id')
      .eq('user_id', userId)
      .maybeSingle();

    let customerId = userData?.stripe_customer_id;

    // 3. If they don't have a Stripe Customer ID, create one and ensure user_subscriptions row exists
    if (!customerId) {
      const customer = await stripe.customers.create(
        {
          metadata: { supabase_user_id: userId },
        },
        {
          idempotencyKey: `stripe_customer_create_${userId}`,
        }
      );
      customerId = customer.id;

      if (userData?.user_id) {
        await supabase.from('user_subscriptions').update({ stripe_customer_id: customerId }).eq('user_id', userId);
      } else {
        await supabase.from('user_subscriptions').upsert(
          {
            user_id: userId,
            plan_id: 'free',
            plan: 'free',
            status: 'active',
            ai_credits_balance: 50,
            stripe_customer_id: customerId,
          },
          { onConflict: 'user_id' }
        );
      }
    }

    // 4. Create the Stripe Checkout Session
    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = resolved.inlinePriceData
      ? { price_data: resolved.inlinePriceData, quantity: 1 }
      : { price: resolved.stripePriceId!, quantity: 1 };

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      customer: customerId,
      payment_method_types: ['card'],
      line_items: [lineItem],
      mode: resolved.mode,
      success_url: `${frontendUrl}/success?session_id={CHECKOUT_SESSION_ID}&tier=${resolved.type}`,
      cancel_url: `${frontendUrl}/pricing`,
      metadata: {
        userId: userId,
        type: resolved.type,
        targetPlan: resolved.targetPlan || '',
        credits: String(resolved.credits),
        currency: resolved.currency,
      },
    };

    if (resolved.mode === 'subscription') {
      sessionParams.subscription_data = {
        metadata: {
          userId: userId,
          type: resolved.type,
          targetPlan: resolved.targetPlan || '',
        },
      };
    } else if (resolved.mode === 'payment') {
      sessionParams.payment_intent_data = {
        metadata: {
          userId: userId,
          type: resolved.type,
          targetPlan: '',
          credits: String(resolved.credits),
        },
      };
    }

    const session = await stripe.checkout.sessions.create(sessionParams);

    return res.status(200).json({ url: session.url });
  } catch (error: any) {
    console.error('Stripe Checkout Error:', error);
    return res.status(500).json({ error: 'Failed to initialize checkout' });
  }
}
