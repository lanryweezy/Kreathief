import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchWithTimeout } from './_fetch';

describe('api/_fetch fetchWithTimeout', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('passes an AbortSignal and returns the response on success', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    const res = await fetchWithTimeout('https://example.com/api', { method: 'GET' }, 5000);

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.com/api',
      expect.objectContaining({ method: 'GET', signal: expect.any(AbortSignal) })
    );
    expect(clearSpy).toHaveBeenCalledTimes(1);
    clearSpy.mockRestore();
  });

  it('clears timeout when fetch rejects', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('network error'));
    vi.stubGlobal('fetch', fetchMock);

    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    await expect(fetchWithTimeout('https://example.com/fail', {}, 5000)).rejects.toThrow('network error');
    expect(clearSpy).toHaveBeenCalledTimes(1);
    clearSpy.mockRestore();
  });

  it('aborts the in-flight request when timeoutMs elapses', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_input: unknown, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
        });
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const pending = fetchWithTimeout('https://example.com/slow', {}, 1500);
    const assertion = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    await vi.advanceTimersByTimeAsync(1500);
    await assertion;
  });
});
