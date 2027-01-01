/**
 * Server-side AI credit verification, atomic deduction, and failure refunds for API routes.
 *
 * Uses Supabase PostgREST directly with SUPABASE_SERVICE_ROLE_KEY so it works inside
 * both Vercel Node.js and Edge runtimes without heavy SDK dependencies.
 */

import { computeActualCallCostUsd, getModelPricing } from '../config/aiModelRegistry.js';

export interface CreditCheckResult {
  allowed: boolean;
  remaining: number | null;
  plan?: string;
}

export interface CreditRefundResult {
  refunded: boolean;
  remaining: number | null;
}

export interface PaidPlanCheckResult {
  isPaid: boolean;
  plan: string;
  status: string;
}

const CREDIT_TIMEOUT_MS = 4000;
const DEFAULT_FREE_CREDITS = 50;
export const PAID_PLAN_FAL_CREDIT_THRESHOLD = 50;

const NON_PAID_PLANS = new Set(['', 'free', 'starter', 'guest', 'none', 'canceled', 'cancelled']);
const INACTIVE_SUB_STATUSES = new Set(['canceled', 'cancelled', 'past_due', 'unpaid', 'expired', 'incomplete_expired']);

/**
 * Base upfront deposit for an OpenRouter LLM call derived from the shared model registry.
 * Post-call reconciliation via `calculateTokenMeteredCredits` scales final billing
 * proportionally with actual provider cost / token usage (#11).
 */
export function getOpenRouterCreditCost(model?: string): number {
  if (!model) {
    return 1;
  }
  return getModelPricing(model).creditCost;
}

/**
 * Computes actual token-metered credits for an OpenRouter completion from provider-reported
 * USD cost (preferred) or exact input/output token pricing in `config/aiModelRegistry.ts`.
 * Priced at $0.015 per credit, bounded [1, 25] so huge multi-thousand-token frontier calls
 * are metered fairly while small calls stay at 1 credit.
 */
export function calculateTokenMeteredCredits(
  executedModel: string,
  usage?: {
    cost?: number;
    total_cost?: number;
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  }
): { credits: number; costUsd: number; costSource: 'provider' | 'registry_tokens' } {
  const { usd, source } = computeActualCallCostUsd(executedModel, usage);
  const USD_PER_CREDIT = 0.015;
  const computed = usd > 0 ? Math.ceil(usd / USD_PER_CREDIT) : getOpenRouterCreditCost(executedModel);
  const credits = Math.max(1, Math.min(25, computed));
  return { credits, costUsd: usd, costSource: source };
}

/**
 * Margin-safe credit cost for OpenRouter `/api/v1/videos` generation, video-to-video editing,
 * clip extension, and neural video upscaling (zero fal.ai credits required).
 */
export function getOpenRouterVideoCreditCost(
  model?: string,
  resolution?: string,
  task?: 'generate' | 'edit' | 'extend' | 'upscale'
): number {
  const lower = String(model || '').toLowerCase();
  const r = String(resolution || '720p')
    .trim()
    .toLowerCase();
  if (task === 'upscale' || lower.includes('video-upscale')) {
    return 10;
  }
  if (lower.includes('flux-video-edit')) {
    return 6;
  }
  if (lower.includes('aleph-2')) {
    return 28;
  }
  if (lower.includes('grok-imagine-video-1.5-lite') || lower.includes('seedance-2.0-mini')) {
    if (r === '480p' || r === 'draft') {
      return 4;
    }
    if (r === '720p' || r === 'standard') {
      return 6;
    }
    return 14;
  }
  if (lower.includes('happywan-prime') || lower.includes('wan-3.0-prime')) {
    if (r === '480p' || r === 'draft') {
      return 12;
    }
    if (r === '720p' || r === 'standard') {
      return 20;
    }
    return 36;
  }
  if (lower.includes('happywan') || lower.includes('wan-3.0') || lower.includes('happyhorse')) {
    if (r === '480p' || r === 'draft') {
      return 8;
    }
    if (r === '720p' || r === 'standard') {
      return 14;
    }
    return 24;
  }
  if (lower.includes('muse-video-2') || lower.includes('seedance-2.5-flash') || lower.includes('seedance-2.0-fast')) {
    return r === '480p' || r === 'draft' ? 8 : 12;
  }
  if (lower.includes('seedance-2.6-flash') || lower.includes('grok-imagine-video')) {
    return r === '1080p' ? 20 : 12;
  }
  if (lower.includes('veo-3.1-lite') || lower.includes('veo-3.1-fast') || lower.includes('gemini-omni')) {
    if (r === '4k') {
      return 42;
    }
    return r === '1080p' ? 26 : 18;
  }
  if (lower.includes('veo-3.1') || lower.includes('seedance-2.6') || lower.includes('flux-3')) {
    return r === '4k' ? 48 : 36;
  }
  return 12;
}

/**
 * Tiered margin-safe AI credit cost by Fal endpoint/model across all 6 multimodal categories:
 * - Whisper STT: 1 cr
 * - MiniMax / Kokoro TTS: 2 cr
 * - ElevenLabs TTS: 6 cr
 * - Stable Audio 2.5 / MMAudio v2 SFX: 5 cr
 * - Trellis / Hunyuan3D 3D Mesh: 10 cr
 * - Video Upscaler: 15 cr
 * - Talking Avatars & Lip-Sync (Paid Plan): 50-65 cr
 * - Frontier Cinema Video (Paid Plan): 50-80 cr
 */
export function getEndpointCreditCost(endpoint?: string, resolution?: string): number {
  if (!endpoint) {
    return 1;
  }
  const lower = endpoint.toLowerCase();

  // 1. Word-Level Auto-Captions (STT): 1 cr
  if (/(?:^|\/)whisper(?:\b|$)/.test(lower)) {
    return 1;
  }

  // 2. Speech / AI Voiceover (TTS): 6 cr ElevenLabs, 2 cr MiniMax/Kokoro
  if (/elevenlabs\/tts/.test(lower)) {
    return 6;
  }
  if (/minimax\/speech|kokoro\//.test(lower)) {
    return 2;
  }

  // 3. Music & Video-to-SFX: 5 cr
  if (/stable-audio|mmaudio/.test(lower)) {
    return 5;
  }

  // 4. Image-to-3D Mesh: 10 cr
  if (/(?:^|\/)(?:trellis|hunyuan3d)(?:\/|$)/.test(lower)) {
    return 10;
  }

  // 5. Video Upscaler: 15 cr
  if (/video-upscaler/.test(lower)) {
    return 15;
  }

  // 6. Talking Avatars & Lip-Sync (Paid Plan): 50-65 cr
  if (/omnihuman/.test(lower)) {
    return 65;
  }
  if (/lipsync|sync-lipsync/.test(lower)) {
    return 50;
  }

  // 7. Value Long-Shot & Draft Video Models (Happy Wan & Magi 2)
  if (/happy[-/]wan/.test(lower)) {
    const r = String(resolution || '1080p').toLowerCase();
    if (r === '480p' || r === 'draft') {
      return 8;
    }
    if (r === '720p' || r === 'standard') {
      return 16;
    }
    return 32;
  }
  if (/magi[-/]2/.test(lower)) {
    const r = String(resolution || '1080p').toLowerCase();
    return r === '480p' || r === 'draft' ? 10 : 18;
  }

  // 8. Frontier Cinema Video (480p Draft = 0.4x, 720p = 0.7x, 1080p Final = 1x)
  const rNorm = String(resolution || '')
    .trim()
    .toLowerCase();
  const resMult = rNorm === '480p' || rNorm === 'draft' ? 0.4 : rNorm === '720p' || rNorm === 'standard' ? 0.7 : 1;
  if (/veo3\.1|veo3(?![-/]fast)/.test(lower)) {
    return Math.max(8, Math.round(80 * resMult));
  }
  if (/kling-video\/(?:v3|o1)/.test(lower)) {
    return Math.max(8, Math.round(65 * resMult));
  }
  if (/veo3\/fast/.test(lower)) {
    return Math.max(8, Math.round(55 * resMult));
  }
  if (/seedance|kling-video\/v2\.1/.test(lower)) {
    return Math.max(8, Math.round(50 * resMult));
  }

  // 8. Legacy / budget video models: 5 cr
  if (/kling|luma[-/]dream|minimax\/video|wan-t2v|video/.test(lower)) {
    return 5;
  }

  // 9. Multi-layer & flagship image models: 3 cr
  if (
    /qwen-image-layered|nano-banana-3\/(?:layer-decomposition|svg-layering)|flux-pro|gpt-image-2|recraft\/v4|seedream\/v5/.test(
      lower
    )
  ) {
    return 3;
  }

  // 10. Mid-tier image & upscalers: 2 cr
  if (
    /flux-2-pro|flux-3-image|nano-banana-3|nano-banana-pro|ideogram\/v[34]|clarity-upscaler|creative-upscaler/.test(
      lower
    )
  ) {
    return 2;
  }

  return 1;
}

/**
 * Returns true when a Fal model/endpoint requires an active paid subscription
 * (Frontier Video & Talking Avatar/Lip-Sync models at >= 50 credits/run).
 */
export function requiresPaidPlanForFalModel(endpoint?: string, resolution?: string): boolean {
  return getEndpointCreditCost(endpoint, resolution) >= PAID_PLAN_FAL_CREDIT_THRESHOLD;
}

/**
 * Evaluates whether a subscription plan identifier & status qualify as an active paid plan.
 */
export function isPaidSubscriptionPlan(plan?: string | null, status?: string | null): boolean {
  const normalizedPlan = String(plan || '')
    .trim()
    .toLowerCase();
  if (NON_PAID_PLANS.has(normalizedPlan)) {
    return false;
  }
  const normalizedStatus = String(status || 'active')
    .trim()
    .toLowerCase();
  if (INACTIVE_SUB_STATUSES.has(normalizedStatus)) {
    return false;
  }
  return true;
}

/**
 * Verifies whether a user holds an active paid subscription in Supabase `user_subscriptions`.
 * Fails closed in production and fails open in local dev/QA bypass when Supabase creds are absent.
 */
export async function checkUserPaidPlan(userId: string | undefined): Promise<PaidPlanCheckResult> {
  const isProd = process.env.VERCEL_ENV === 'production';

  if (!userId) {
    return { isPaid: !isProd, plan: isProd ? 'free' : 'dev', status: isProd ? 'none' : 'active' };
  }
  if (!isProd && userId === 'qa-bypass-user') {
    return { isPaid: true, plan: 'pro', status: 'active' };
  }

  const { supabaseUrl, serviceKey } = getSupabaseCreditConfig();
  if (!supabaseUrl || !serviceKey) {
    return { isPaid: !isProd, plan: isProd ? 'free' : 'dev', status: isProd ? 'unknown' : 'active' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CREDIT_TIMEOUT_MS);

  try {
    const queryUrl = `${supabaseUrl}/rest/v1/user_subscriptions?user_id=eq.${encodeURIComponent(
      userId
    )}&select=plan_id,plan,status&limit=1`;
    const res = await fetch(queryUrl, {
      method: 'GET',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { isPaid: !isProd, plan: isProd ? 'free' : 'dev', status: `http_${res.status}` };
    }

    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) {
      return { isPaid: false, plan: 'free', status: 'active' };
    }
    const plan = String(row.plan_id || row.plan || 'free')
      .trim()
      .toLowerCase();
    const status = String(row.status || 'active')
      .trim()
      .toLowerCase();
    return {
      isPaid: isPaidSubscriptionPlan(plan, status),
      plan,
      status,
    };
  } catch (err) {
    clearTimeout(timer);
    console.error('[Credits] credits.plan_check.error', {
      event: 'credits.plan_check.error',
      userId,
      failMode: isProd ? 'closed' : 'open',
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    return { isPaid: !isProd, plan: isProd ? 'free' : 'dev', status: 'error' };
  }
}

/**
 * Total credit cost for a Fal image/utility request, scaling linearly with clamped num_images (1..4)
 * so callers cannot generate 4 images for the price of 1.
 */
export function getFalCreditCost(endpoint?: string, numImages?: unknown, resolution?: string): number {
  const baseCost = getEndpointCreditCost(endpoint, resolution);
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
    if (!isPriorMonth || DEFAULT_FREE_CREDITS < cost) {
      return null;
    }
    const nextBalance = Math.max(0, DEFAULT_FREE_CREDITS - cost);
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
