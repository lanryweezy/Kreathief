import { noStoreHeaders } from '../utils/cacheHeaders';

export const config = {
  runtime: 'edge',
};

export interface HealthReport {
  ok: boolean;
  status: 'healthy' | 'degraded';
  timestamp: string;
  checks: {
    supabase: {
      configured: boolean;
      reachable: boolean;
      latencyMs: number | null;
    };
    providers: {
      openrouter: boolean;
      fal: boolean;
      replicate: boolean;
      stripe: boolean;
      paystack: boolean;
      redisRateLimit: boolean;
    };
  };
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
    });
  }

  const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';

  const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);
  let supabaseReachable = false;
  let latencyMs: number | null = null;

  if (supabaseConfigured) {
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const resp = await fetch(`${supabaseUrl}/rest/v1/`, {
        method: 'GET',
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      latencyMs = Date.now() - start;
      supabaseReachable = resp.status < 500;
    } catch {
      latencyMs = Date.now() - start;
      supabaseReachable = false;
    }
  }

  const ok = !supabaseConfigured || supabaseReachable;
  const report: HealthReport = {
    ok,
    status: ok ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    checks: {
      supabase: {
        configured: supabaseConfigured,
        reachable: supabaseReachable,
        latencyMs,
      },
      providers: {
        openrouter: Boolean(process.env.OPENROUTER_API_KEY),
        fal: Boolean(process.env.FAL_KEY),
        replicate: Boolean(process.env.REPLICATE_API_KEY),
        stripe: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET),
        paystack: Boolean(process.env.PAYSTACK_SECRET_KEY),
        redisRateLimit: Boolean(
          (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) ||
          (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN)
        ),
      },
    },
  };

  return new Response(JSON.stringify(report), {
    status: ok ? 200 : 503,
    headers: { 'Content-Type': 'application/json', ...noStoreHeaders() },
  });
}
