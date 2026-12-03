import { describe, it, expect, vi, afterEach } from 'vitest';
import handler from './paystack-checkout';

vi.mock('./_auth.js', () => ({
  requireAuth: async () => ({ id: 'user-1', email: 'buyer@example.com' }),
}));

function makeReqRes(body: Record<string, unknown> = { email: 'buyer@example.com', planTier: 'pro_monthly' }) {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let jsonBody: unknown;
  const req = { method: 'POST', headers: { authorization: 'Bearer test' }, body } as never;
  const res = {
    setHeader: vi.fn((k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      jsonBody = payload;
      return res;
    }),
  } as never;
  return { req, res, headers, getStatus: () => statusCode, getBody: () => jsonBody };
}

describe('paystack-checkout integration seam', () => {
  const prevEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...prevEnv };
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('passes an AbortSignal and returns validated https checkout url on 200', async () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_dummy';
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: true, data: { authorization_url: 'https://checkout.paystack.com/abc' } }), {
        status: 200,
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const { req, res, getStatus, getBody } = makeReqRes();
    await handler(req, res);

    expect(fetchMock.mock.calls[0][1]).toEqual(expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(getStatus()).toBe(200);
    expect(getBody()).toEqual({ url: 'https://checkout.paystack.com/abc', tier: 'pro_monthly' });
  });

  it('returns 504 when Paystack initialize times out (AbortError)', async () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_dummy';
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortErr));

    const { req, res, getStatus } = makeReqRes();
    await handler(req, res);
    expect(getStatus()).toBe(504);
  });

  it('returns 429 and forwards Retry-After from x-ratelimit-reset when rate-limited', async () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_dummy';
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: false, message: 'Too many requests' }), {
          status: 429,
          headers: { 'x-ratelimit-reset': '45' },
        })
      )
    );

    const { req, res, headers, getStatus } = makeReqRes();
    await handler(req, res);
    expect(getStatus()).toBe(429);
    expect(headers['retry-after']).toBe('45');
  });

  it('rejects malformed or non-HTTPS authorization_url payloads with 502', async () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_dummy';
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: true, data: { authorization_url: 'javascript:alert(1)' } }), {
          status: 200,
        })
      )
    );

    const { req, res, getStatus } = makeReqRes();
    await handler(req, res);
    expect(getStatus()).toBe(502);
  });

  it('handles non-JSON upstream 502 HTML responses gracefully with 502', async () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_dummy';
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502 })));

    const { req, res, getStatus } = makeReqRes();
    await handler(req, res);
    expect(getStatus()).toBe(502);
  });
});
