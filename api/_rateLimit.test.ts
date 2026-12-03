import { describe, it, expect, vi, afterEach } from 'vitest';
import { checkRateLimitAsync } from './_rateLimit';

describe('checkRateLimitAsync resilience', () => {
  const prevEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...prevEnv };
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function enableRedis() {
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.com';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'super-secret-redis-token';
  }

  it('passes an AbortSignal to both /pipeline and /pexpire calls under the shared timeout', async () => {
    enableRedis();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ result: 1 }, { result: -1 }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 1 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(checkRateLimitAsync('flora:shared-signal', 5, 60_000)).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1]).toEqual(expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(fetchMock.mock.calls[1][1]).toEqual(expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('logs pexpire failure without leaking secrets and still enforces limit', async () => {
    enableRedis();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify([{ result: 1 }, { result: -1 }]), { status: 200 }))
        .mockRejectedValueOnce(abortErr)
    );

    await expect(checkRateLimitAsync('flora:pexpire-fail', 5, 60_000)).resolves.toBe(true);
    expect(warnSpy).toHaveBeenCalledWith(
      '[RateLimit] Redis pexpire failed',
      expect.objectContaining({ event: 'ratelimit.redis.pexpire_failed', key: 'flora:pexpire-fail' })
    );
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('super-secret-redis-token');
  });

  it('logs timeout fallback and degrades cleanly to in-memory rate limiting when /pipeline aborts', async () => {
    enableRedis();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortErr));

    await expect(checkRateLimitAsync('flora:pipeline-abort', 1, 60_000)).resolves.toBe(true);
    await expect(checkRateLimitAsync('flora:pipeline-abort', 1, 60_000)).resolves.toBe(false);
    expect(warnSpy).toHaveBeenCalledWith(
      '[RateLimit] Redis rate limit failed; falling back to in-memory',
      expect.objectContaining({
        event: 'ratelimit.redis.fallback',
        key: 'flora:pipeline-abort',
        timedOut: true,
      })
    );
  });
});
