import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import handler from './brand-extract';

vi.mock('./_auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({ id: 'user-1' }),
}));

vi.mock('./_rateLimit', () => ({
  checkRateLimitAsync: vi.fn().mockResolvedValue(true),
}));

function makeRequest(targetUrl: string): Request {
  return new Request('https://kreathief.com/api/brand-extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: targetUrl }),
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api/brand-extract SSRF redirect protection', () => {
  it('blocks private/metadata redirect targets before making the second fetch', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { Location: 'http://169.254.169.254/latest/meta-data/' },
      })
    );

    const res = await handler(makeRequest('https://evil.example'));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe('Redirect target is not permitted.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.redirect).toBe('manual');
  });

  it('follows safe public redirects and parses extracted HTML', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(null, {
          status: 301,
          headers: { Location: 'https://www.example.com/' },
        })
      )
      .mockResolvedValueOnce(
        new Response('<html><head><title>Example Studio</title></head><body style="color:#635BFF"></body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        })
      );

    const res = await handler(makeRequest('https://example.com'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe('https://www.example.com/');
    expect(body.domain).toBe('example.com');
    expect(body.name).toBe('Example Studio');
  });

  it('aborts excessive redirect chains after MAX_REDIRECTS hops', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(null, {
          status: 302,
          headers: { Location: 'https://hop.example.com/next' },
        })
      )
    );

    const res = await handler(makeRequest('https://start.example.com'));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe('Too many redirects.');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
