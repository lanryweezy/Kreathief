import { describe, it, expect, vi, afterEach } from 'vitest';
import { checkAndDeductCredits, checkUserPaidPlan, isPaidSubscriptionPlan } from './_credits';

describe('checkAndDeductCredits observability', () => {
  const prevEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...prevEnv };
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('logs structured credits.config.missing error when Supabase creds are absent in prod', async () => {
    process.env.VERCEL_ENV = 'production';
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await checkAndDeductCredits('user-1', 3);
    expect(res).toEqual({ allowed: false, remaining: null });
    expect(errorSpy).toHaveBeenCalledWith('[Credits] credits.config.missing', {
      event: 'credits.config.missing',
      userId: 'user-1',
      cost: 3,
      hasUrl: false,
      hasServiceKey: false,
      failMode: 'closed',
    });
  });

  it('logs structured credits.rpc.failed error on non-404 RPC failures', async () => {
    process.env.VERCEL_ENV = 'production';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'secret-service-key';
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('fail', { status: 500 })));

    const res = await checkAndDeductCredits('user-2', 5);
    expect(res).toEqual({ allowed: false, remaining: null });
    expect(errorSpy).toHaveBeenCalledWith(
      '[Credits] credits.rpc.failed',
      expect.objectContaining({
        event: 'credits.rpc.failed',
        userId: 'user-2',
        cost: 5,
        status: 500,
        failMode: 'closed',
        durationMs: expect.any(Number),
      })
    );
  });

  it('logs structured credits.check.error with timedOut flag on AbortError', async () => {
    process.env.VERCEL_ENV = 'production';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'secret-service-key';
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortErr));

    const res = await checkAndDeductCredits('user-3', 1);
    expect(res).toEqual({ allowed: false, remaining: null });
    expect(errorSpy).toHaveBeenCalledWith(
      '[Credits] credits.check.error',
      expect.objectContaining({
        event: 'credits.check.error',
        userId: 'user-3',
        cost: 1,
        timedOut: true,
        errorName: 'AbortError',
        failMode: 'closed',
        durationMs: expect.any(Number),
      })
    );
  });

  it('evaluates paid subscription plans accurately and fails closed in production when unsubscribed', async () => {
    expect(isPaidSubscriptionPlan('free', 'active')).toBe(false);
    expect(isPaidSubscriptionPlan('starter', 'active')).toBe(false);
    expect(isPaidSubscriptionPlan('pro', 'canceled')).toBe(false);
    expect(isPaidSubscriptionPlan('pro', 'past_due')).toBe(false);
    expect(isPaidSubscriptionPlan('pro', 'active')).toBe(true);
    expect(isPaidSubscriptionPlan('team', 'active')).toBe(true);
    expect(isPaidSubscriptionPlan('pro_monthly', 'trialing')).toBe(true);

    process.env.VERCEL_ENV = 'production';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'secret-service-key';

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify([{ plan_id: 'free', status: 'active' }]), { status: 200 }))
    );
    const freeRes = await checkUserPaidPlan('user-free');
    expect(freeRes).toEqual({ isPaid: false, plan: 'free', status: 'active' });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify([{ plan_id: 'pro', status: 'active' }]), { status: 200 }))
    );
    const proRes = await checkUserPaidPlan('user-pro');
    expect(proRes).toEqual({ isPaid: true, plan: 'pro', status: 'active' });
  });
});
