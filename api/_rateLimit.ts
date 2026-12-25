// Distributed rate limiter backed by Upstash Redis / Vercel KV REST API,
// with an automatic per-instance in-memory sliding-window fallback.

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimits = new Map<string, RateLimitEntry>();
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const MAX_RATE_LIMIT_ENTRIES = 5000;
const REDIS_TIMEOUT_MS = 1500;
let lastCleanup = Date.now();

function readHeaderValue(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== 'object') {
    return null;
  }
  const h = headers as { get?: (key: string) => string | null } & Record<string, string | string[] | undefined>;
  if (typeof h.get === 'function') {
    const val = h.get(name) ?? h.get(name.toLowerCase());
    return typeof val === 'string' && val.trim() ? val.trim() : null;
  }
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(h)) {
    if (k.toLowerCase() === target) {
      if (Array.isArray(v)) {
        return typeof v[0] === 'string' && v[0].trim() ? v[0].trim() : null;
      }
      return typeof v === 'string' && v.trim() ? v.trim() : null;
    }
  }
  return null;
}

function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const cleaned = raw.trim().replace(/^::ffff:/i, '');
  if (!cleaned || cleaned.length > 64) {
    return null;
  }
  return cleaned;
}

/**
 * Extracts a client IP address without trusting spoofable leftmost x-forwarded-for entries
 * on Vercel/edge deployments.
 */
export function getTrustedClientIp(req: unknown): string {
  if (!req || typeof req !== 'object') {
    return 'unknown';
  }
  const r = req as { headers?: unknown; socket?: { remoteAddress?: string } };

  const vercelIp = normalizeIp(readHeaderValue(r.headers, 'x-vercel-forwarded-for')?.split(',')[0]);
  if (vercelIp) {
    return vercelIp;
  }

  const realIp = normalizeIp(readHeaderValue(r.headers, 'x-real-ip'));
  if (realIp) {
    return realIp;
  }

  // Only inspect x-forwarded-for outside Vercel edge/serverless where leftmost can be client-forged;
  // prefer the rightmost proxy-appended address.
  if (process.env.VERCEL !== '1') {
    const xff = readHeaderValue(r.headers, 'x-forwarded-for');
    if (xff) {
      const parts = xff
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      const rightmost = normalizeIp(parts[parts.length - 1]);
      if (rightmost) {
        return rightmost;
      }
    }
  }

  const socketIp = normalizeIp(r.socket?.remoteAddress);
  return socketIp || 'unknown';
}

function cleanup(now: number) {
  if (now - lastCleanup > CLEANUP_INTERVAL_MS || rateLimits.size >= MAX_RATE_LIMIT_ENTRIES) {
    for (const [key, entry] of rateLimits.entries()) {
      if (entry.resetAt <= now) {
        rateLimits.delete(key);
      }
    }
    lastCleanup = now;
  }
  while (rateLimits.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = rateLimits.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    rateLimits.delete(oldestKey);
  }
}

function getRedisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (!url || !token) {
    return null;
  }
  return { url: url.replace(/\/+$/, ''), token };
}

/**
 * Synchronous in-memory rate limit check (kept for backwards compatibility).
 */
export function checkRateLimit(key: string, limit = 20, windowMs = 60000): boolean {
  const now = Date.now();
  cleanup(now);

  const entry = rateLimits.get(key);
  if (!entry || entry.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= limit) {
    return false;
  }

  entry.count += 1;
  return true;
}

/**
 * Distributed rate limit check backed by Upstash Redis / Vercel KV REST pipeline.
 * Falls back to in-memory checkRateLimit when Redis env vars are absent or unreachable.
 */
export async function checkRateLimitAsync(key: string, limit = 20, windowMs = 60000): Promise<boolean> {
  const redis = getRedisConfig();
  if (!redis) {
    return checkRateLimit(key, limit, windowMs);
  }

  const redisKey = `rl:${key}`;
  // Bound both /pipeline and /pexpire under one shared deadline and release the timer in finally
  // so stalled Redis sockets or aborted requests cannot hang Edge routes or leak timers.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REDIS_TIMEOUT_MS);
  try {
    const resp = await fetch(`${redis.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', redisKey],
        ['PTTL', redisKey],
      ]),
      signal: controller.signal,
    });

    if (!resp.ok) {
      return checkRateLimit(key, limit, windowMs);
    }

    const payload = (await resp.json()) as Array<{ result?: number }>;
    const count = Number(payload?.[0]?.result ?? 1);
    const pttl = Number(payload?.[1]?.result ?? -1);

    if (count === 1 || pttl < 0) {
      await fetch(`${redis.url}/pexpire/${encodeURIComponent(redisKey)}/${windowMs}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${redis.token}` },
        signal: controller.signal,
      }).catch((err) => {
        console.warn('[RateLimit] Redis pexpire failed', {
          event: 'ratelimit.redis.pexpire_failed',
          key,
          errorMessage: err instanceof Error ? err.message : String(err),
        });
      });
    }

    return count <= limit;
  } catch (err) {
    console.warn('[RateLimit] Redis rate limit failed; falling back to in-memory', {
      event: 'ratelimit.redis.fallback',
      key,
      timedOut: err instanceof Error && err.name === 'AbortError',
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    return checkRateLimit(key, limit, windowMs);
  } finally {
    clearTimeout(timer);
  }
}

export function getRemainingRequests(key: string, limit = 20, _windowMs = 60000): number {
  const now = Date.now();
  const entry = rateLimits.get(key);
  if (!entry || entry.resetAt <= now) {
    return limit;
  }
  return Math.max(0, limit - entry.count);
}
