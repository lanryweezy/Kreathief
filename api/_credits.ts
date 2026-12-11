/**
 * Server-side AI credit verification, atomic deduction, and failure refunds for API routes.
 *
 * Uses Supabase PostgREST directly with SUPABASE_SERVICE_ROLE_KEY so it works inside
 * both Vercel Node.js and Edge runtimes without heavy SDK dependencies.
 */

export interface CreditCheckResult {
  allowed: boolean;
  remaining: number | null;
  plan?: string;
}

export interface CreditRefundResult {
  refunded: boolean;
  remaining: number | null;
}

const CREDIT_TIMEOUT_MS = 4000;
const DEFAULT_FREE_CREDITS = 50;

/**
 * Tiered AI credit cost by OpenRouter LLM model so heavy reasoning models are
 * metered fairly while fast routing/editing models stay at 1 credit.
 */
export function getOpenRouterCreditCost(model?: string): number {
  if (!model) {
    return 1;
  }
  const lower = model.toLowerCase();
  if (/opus|\/o3\b|gpt-6\.2/i.test(lower)) {
    return 2;
  }
  return 1;
}

/**
 * Tiered AI credit cost by Fal endpoint so heavy multi-layer / video models are metered
 * accurately while fast utilities remain affordable.
 */
export function getEndpointCreditCost(endpoint?: string): number {
  if (!endpoint) {
    return 1;
  }
  const lower = endpoint.toLowerCase();
  if (/kling|luma[-/]dream|minimax|wan|video/i.test(lower)) {
    return 5;
  }
  if (
    /qwen-image-layered|nano-banana-3\/(layer-decomposition|svg-layering)|flux-pro|gpt-image-2|recraft\/v4|seedream\/v5/i.test(
      lower
    )
  ) {
    return 3;
  }
  if (
    /flux-2-pro|flux-3-image|nano-banana-3|nano-banana-pro|ideogram\/v[34]|clarity-upscaler|creative-upscaler/i.test(
      lower
    )
  ) {
    return 2;
  }
  return 1;
}

/**
 * Total credit cost for a Fal image/utility request, scaling linearly with clamped num_images (1..4)
 * so callers cannot generate 4 images for the price of 1.
 */
export function getFalCreditCost(endpoint?: string, numImages?: unknown): number {
  const baseCost = getEndpointCreditCost(endpoint);
  const parsed = typeof numImages === 'number' && Number.isFinite(numImages) ? Math.floor(numImages) : 1;
  const clampedCount = Math.min(4, Math.max(1, parsed));
  return baseCost * clampedCount;
}

/**
 * Tiered AI credit cost for paid Freepik AI endpoints.
 */
export function getFreepikCreditCost(action: string): number {
  switch (action) {
    case 'generate':
    case 'upscale_precision':
    case 'style_transfer':
    case 'expand':
      return 2;
    case 'remove_bg':
    case 'upscale':
      return 1;
    default:
      return 1;
  }
}

function getSupabaseCreditConfig(): { supabaseUrl: string; serviceKey: string } {
  const supabaseUrl = (
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { supabaseUrl, serviceKey };
}

async function provisionFreeSubscriptionRow(
  supabaseUrl: string,
  serviceKey: string,
  userId: string,
  cost: number,
  signal: AbortSignal
): Promise<CreditCheckResult> {
  const initialRemaining = Math.max(0, DEFAULT_FREE_CREDITS - cost);
  try {
    const insertRes = await fetch(`${supabaseUrl}/rest/v1/user_subscriptions`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates,return=representation',
      },
      body: JSON.stringify({
        user_id: userId,
        plan_id: 'free',
        plan: 'free',
        status: 'active',
        ai_credits_balance: initialRemaining,
      }),
      signal,
    });
    if (insertRes.ok) {
      const inserted = await insertRes.json();
      const first = Array.isArray(inserted) ? inserted[0] : inserted;
      const remaining =
        first && typeof first.ai_credits_balance === 'number' ? first.ai_credits_balance : initialRemaining;
      return { allowed: true, remaining, plan: first?.plan_id || 'free' };
    }
  } catch (err) {
    console.warn('[Credits] credits.provision.error', {
      event: 'credits.provision.error',
      userId,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
  }
  const isProd = process.env.VERCEL_ENV === 'production';
  return { allowed: !isProd, remaining: isProd ? 0 : initialRemaining, plan: 'free' };
}

async function maybeRolloverMonthlyFreeCredits(
  supabaseUrl: string,
  serviceKey: string,
  userId: string,
  cost: number,
  signal: AbortSignal
): Promise<CreditCheckResult | null> {
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/user_subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=plan_id,ai_credits_balance,updated_at&limit=1`,
      {
        method: 'GET',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          Accept: 'application/json',
        },
        signal,
      }
    );
    if (!res.ok) {
      return null;
    }
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row || String(row.plan_id || 'free').toLowerCase() !== 'free' || !row.updated_at) {
      return null;
    }
    const lastUpdated = new Date(row.updated_at);
    const now = new Date();
    const isPriorMonth =
      !isNaN(lastUpdated.getTime()) &&
      (lastUpdated.getUTCFullYear() < now.getUTCFullYear() ||
        (lastUpdated.getUTCFullYear() === now.getUTCFullYear() && lastUpdated.getUTCMonth() < now.getUTCMonth()));
    if (!isPriorMonth || FREE_STARTER_CREDITS < cost) {
      return null;
    }
    const nextBalance = Math.max(0, FREE_STARTER_CREDITS - cost);
    const patchRes = await fetch(`${supabaseUrl}/rest/v1/user_subscriptions?user_id=eq.${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ ai_credits_balance: nextBalance, updated_at: now.toISOString() }),
      signal,
    });
    if (!patchRes.ok) {
      return null;
    }
    return { allowed: true, remaining: nextBalance, plan: 'free' };
  } catch {
    return null;
  }
}

export async function checkAndDeductCredits(userId: string | undefined, cost: number = 1): Promise<CreditCheckResult> {
  const isProd = process.env.VERCEL_ENV === 'production';

  if (!userId || cost <= 0) {
    return { allowed: !isProd || cost <= 0, remaining: null };
  }
  if (!isProd && userId === 'qa-bypass-user') {
    return { allowed: true, remaining: null };
  }

  const { supabaseUrl, serviceKey } = getSupabaseCreditConfig();

  const startedAt = Date.now();
  const logErr = (event: string, extra?: Record<string, unknown>) =>
    console.error(`[Credits] ${event}`, { event, userId, cost, failMode: isProd ? 'closed' : 'open', ...extra });

  if (!supabaseUrl || !serviceKey) {
    logErr('credits.config.missing', { hasUrl: Boolean(supabaseUrl), hasServiceKey: Boolean(serviceKey) });
    return { allowed: !isProd, remaining: null };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CREDIT_TIMEOUT_MS);

  try {
    // Prefer atomic Postgres RPC (015/019) to eliminate GET+PATCH TOCTOU races.
    const rpcUrl = `${supabaseUrl}/rest/v1/rpc/deduct_user_credits`;
    const rpcRes = await fetch(rpcUrl, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ p_user_id: userId, p_cost: cost }),
      signal: controller.signal,
    });

    if (rpcRes.ok) {
      const rpcRows = await rpcRes.json();
      const first = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
      if (first && typeof first.allowed === 'boolean') {
        if (first.allowed && typeof first.remaining !== 'number') {
          const provisioned = await provisionFreeSubscriptionRow(
            supabaseUrl,
            serviceKey,
            userId,
            cost,
            controller.signal
          );
          clearTimeout(timer);
          return provisioned;
        }
        if (!first.allowed) {
          const rolledOver = await maybeRolloverMonthlyFreeCredits(
            supabaseUrl,
            serviceKey,
            userId,
            cost,
            controller.signal
          );
          if (rolledOver) {
            clearTimeout(timer);
            return rolledOver;
          }
        }
        clearTimeout(timer);
        return {
          allowed: first.allowed,
          remaining: typeof first.remaining === 'number' ? first.remaining : null,
        };
      }
    }

    // Fallback path only if the RPC migration has not yet been applied (HTTP 404)
    if (rpcRes.status !== 404) {
      clearTimeout(timer);
      logErr('credits.rpc.failed', { status: rpcRes.status, durationMs: Date.now() - startedAt });
      return { allowed: !isProd, remaining: null };
    }

    const queryUrl = `${supabaseUrl}/rest/v1/user_subscriptions?user_id=eq.${encodeURIComponent(
      userId
    )}&select=ai_credits_balance,plan_id,status&limit=1`;

    const getRes = await fetch(queryUrl, {
      method: 'GET',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!getRes.ok) {
      clearTimeout(timer);
      if (getRes.status === 404) {
        return { allowed: true, remaining: null };
      }
      logErr('credits.fallback.lookup_failed', { status: getRes.status, durationMs: Date.now() - startedAt });
      return { allowed: !isProd, remaining: null };
    }

    const rows = await getRes.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      const provisioned = await provisionFreeSubscriptionRow(supabaseUrl, serviceKey, userId, cost, controller.signal);
      clearTimeout(timer);
      return provisioned;
    }

    const row = rows[0];
    const balance = typeof row.ai_credits_balance === 'number' ? row.ai_credits_balance : null;
    if (balance === null) {
      clearTimeout(timer);
      return { allowed: true, remaining: null, plan: row.plan_id };
    }

    if (balance < cost) {
      clearTimeout(timer);
      return { allowed: false, remaining: balance, plan: row.plan_id };
    }

    const nextBalance = balance - cost;
    const patchUrl = `${supabaseUrl}/rest/v1/user_subscriptions?user_id=eq.${encodeURIComponent(userId)}`;
    const patchRes = await fetch(patchUrl, {
      method: 'PATCH',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ ai_credits_balance: nextBalance }),
      signal: controller.signal,
    });

    if (!patchRes.ok) {
      logErr('credits.fallback.update_failed', { status: patchRes.status, durationMs: Date.now() - startedAt });
    }

    clearTimeout(timer);
    return { allowed: true, remaining: nextBalance, plan: row.plan_id };
  } catch (err) {
    clearTimeout(timer);
    const errorName = err instanceof Error ? err.name : 'UnknownError';
    const errorMessage = err instanceof Error ? err.message : String(err);
    logErr('credits.check.error', {
      timedOut: errorName === 'AbortError',
      errorName,
      errorMessage,
      durationMs: Date.now() - startedAt,
    });
    return { allowed: !isProd, remaining: null };
  }
}

/**
 * Refunds previously deducted AI credits when an upstream provider call fails or times out.
 * Never throws so the original upstream error response is preserved.
 */
export async function refundCredits(
  userId: string | undefined,
  cost: number,
  reason: string = 'upstream_error'
): Promise<CreditRefundResult> {
  const isProd = process.env.VERCEL_ENV === 'production';
  if (!userId || !Number.isFinite(cost) || cost <= 0) {
    return { refunded: false, remaining: null };
  }
  if (!isProd && userId === 'qa-bypass-user') {
    return { refunded: true, remaining: null };
  }

  const { supabaseUrl, serviceKey } = getSupabaseCreditConfig();
  if (!supabaseUrl || !serviceKey) {
    return { refunded: false, remaining: null };
  }

  const refundAmount = Math.floor(cost);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CREDIT_TIMEOUT_MS);

  try {
    const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/refund_user_credits`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ p_user_id: userId, p_cost: refundAmount }),
      signal: controller.signal,
    });

    if (rpcRes.ok) {
      const rpcRows = await rpcRes.json();
      const first = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
      clearTimeout(timer);
      return {
        refunded: Boolean(first?.refunded ?? true),
        remaining: typeof first?.remaining === 'number' ? first.remaining : null,
      };
    }

    // Fallback when migration 020 has not yet been applied
    if (rpcRes.status === 404) {
      const getRes = await fetch(
        `${supabaseUrl}/rest/v1/user_subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=ai_credits_balance&limit=1`,
        {
          method: 'GET',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            Accept: 'application/json',
          },
          signal: controller.signal,
        }
      );

      if (getRes.ok) {
        const rows = await getRes.json();
        const current =
          Array.isArray(rows) && typeof rows[0]?.ai_credits_balance === 'number' ? rows[0].ai_credits_balance : null;
        if (current !== null) {
          const nextBalance = current + refundAmount;
          const patchRes = await fetch(
            `${supabaseUrl}/rest/v1/user_subscriptions?user_id=eq.${encodeURIComponent(userId)}`,
            {
              method: 'PATCH',
              headers: {
                apikey: serviceKey,
                Authorization: `Bearer ${serviceKey}`,
                'Content-Type': 'application/json',
                Prefer: 'return=minimal',
              },
              body: JSON.stringify({ ai_credits_balance: nextBalance }),
              signal: controller.signal,
            }
          );
          clearTimeout(timer);
          return { refunded: patchRes.ok, remaining: patchRes.ok ? nextBalance : null };
        }
      }
    }

    clearTimeout(timer);
    console.error('[Credits] credits.refund.failed', {
      event: 'credits.refund.failed',
      userId,
      cost: refundAmount,
      reason,
      status: rpcRes.status,
    });
    return { refunded: false, remaining: null };
  } catch (err) {
    clearTimeout(timer);
    console.error('[Credits] credits.refund.error', {
      event: 'credits.refund.error',
      userId,
      cost: refundAmount,
      reason,
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    return { refunded: false, remaining: null };
  }
}
