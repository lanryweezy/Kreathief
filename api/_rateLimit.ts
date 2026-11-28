// Distributed rate limiter backed by Upstash Redis / Vercel KV REST API,
// with an automatic per-instance in-memory sliding-window fallback.

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimits = new Map<string, RateLimitEntry>();
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup(now: number) {
  if (now - lastCleanup > CLEANUP_INTERVAL_MS) {
    for (const [key, entry] of rateLimits.entries()) {
      if (entry.resetAt <= now) {
        rateLimits.delete(key);
      }
    }
    lastCleanup = now;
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
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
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
    clearTimeout(timer);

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
      }).catch(() => {});
    }

    return count <= limit;
  } catch {
    return checkRateLimit(key, limit, windowMs);
  }
}

export function getRemainingRequests(key: string, limit = 20, windowMs = 60000): number {
  const now = Date.now();
  const entry = rateLimits.get(key);
  if (!entry || entry.resetAt <= now) {
    return limit;
  }
  return Math.max(0, limit - entry.count);
}
