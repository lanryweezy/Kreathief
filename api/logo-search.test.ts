import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import handler from './_routes/logo-search';
import { checkRateLimitAsync } from './_rateLimit';

vi.mock('./_auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({ id: 'user-1' }),
}));

vi.mock('./_rateLimit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./_rateLimit')>();
  return {
    ...actual,
    checkRateLimitAsync: vi.fn(),
  };
});

function makeRequest(query = '', ip = '203.0.113.5'): Request {
  const url = query
    ? `https://kreathief.com/api/logo-search?q=${encodeURIComponent(query)}`
    : 'https://kreathief.com/api/logo-search';
  return new Request(url, {
    method: 'GET',
    headers: { 'x-real-ip': ip },
  });
}

describe('api/logo-search distributed rate limiting', () => {
  const originalSecretKey = process.env.LOGO_DEV_SECRET_KEY;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.LOGO_DEV_SECRET_KEY = 'test-logo-secret';
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalSecretKey === undefined) {
      delete process.env.LOGO_DEV_SECRET_KEY;
    } else {
      process.env.LOGO_DEV_SECRET_KEY = originalSecretKey;
    }
  });

  it('awaits checkRateLimitAsync and returns 429 without calling upstream fetch when rate-limited', async () => {
    vi.mocked(checkRateLimitAsync).mockResolvedValueOnce(false);

    const res = await handler(makeRequest('acme'));
    const body = await res.json();

    expect(checkRateLimitAsync).toHaveBeenCalledWith('logo-search:user-1:203.0.113.5', 30, 60000);
    expect(res.status).toBe(429);
    expect(body).toEqual({ error: 'Too many requests' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forwards allowed search queries to Logo.dev with Bearer auth', async () => {
    vi.mocked(checkRateLimitAsync).mockResolvedValueOnce(true);
    const upstreamPayload = [{ name: 'Acme Corp', domain: 'acme.com' }];
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(upstreamPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const res = await handler(makeRequest('acme'));
    const body = await res.json();

    expect(checkRateLimitAsync).toHaveBeenCalledWith('logo-search:user-1:203.0.113.5', 30, 60000);
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.logo.dev/search?q=acme',
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-logo-secret' },
        signal: expect.any(AbortSignal),
      })
    );
    expect(body).toEqual(upstreamPayload);
  });

  it('returns an empty array without calling Logo.dev when query is empty', async () => {
    vi.mocked(checkRateLimitAsync).mockResolvedValueOnce(true);

    const res = await handler(makeRequest('   '));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
