/**
 * Server-side AI credit verification and atomic deduction for Edge API routes.
 *
 * Uses Supabase PostgREST directly with SUPABASE_SERVICE_ROLE_KEY so it works inside
 * Vercel Edge runtime without heavy Node dependencies. Fails open when the service role
 * key is not configured or when a user does not yet have a `user_subscriptions` row, so
 * dev/preview environments and newly registered accounts continue working cleanly.
 */

export interface CreditCheckResult {
  allowed: boolean;
  remaining: number | null;
  plan?: string;
}

const CREDIT_TIMEOUT_MS = 2500;
const DEFAULT_FREE_CREDITS = 50;

/**
 * Tiered AI credit cost by endpoint so heavy multi-layer / video models are metered
 * accurately while fast utilities remain affordable.
 */
export function getEndpointCreditCost(endpoint?: string): number {
  if (!endpoint) {
    return 1;
  }
  const lower = endpoint.toLowerCase();
  if (/kling|luma\/dream|minimax|wan|video/i.test(lower)) {
    return 5;
  }
  if (/qwen-image-layered|flux-pro|gpt-image-2|recraft\/v4|seedream\/v5/i.test(lower)) {
    return 3;
  }
  return 1;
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
  return { allowed: true, remaining: initialRemaining, plan: 'free' };
}

export async function checkAndDeductCredits(userId: string | undefined, cost: number = 1): Promise<CreditCheckResult> {
  const isProd = process.env.VERCEL_ENV === 'production';

  if (!userId || cost <= 0) {
    return { allowed: !isProd || cost <= 0, remaining: null };
  }
  if (!isProd && userId === 'qa-bypass-user') {
    return { allowed: true, remaining: null };
  }

  const supabaseUrl = (
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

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
    // Prefer atomic Postgres RPC (015_security_rls_hardening.sql) to eliminate GET+PATCH TOCTOU races.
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
        // Table not yet provisioned in Supabase schema — fail open so AI routes remain usable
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
