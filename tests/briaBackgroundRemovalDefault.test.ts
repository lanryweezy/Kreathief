import { describe, it, expect, vi, beforeEach } from 'vitest';

const authFetchMock = vi.fn();
vi.mock('../utils/authFetch', () => ({
  authFetch: (...args: any[]) => authFetchMock(...args),
}));

vi.mock('../utils/creditSync', () => ({
  syncCreditsFromResponseHeaders: vi.fn(),
}));

describe('Bria RMBG 2.0 default background removal routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls fal-ai/bria/background/remove as the primary endpoint in removeBackgroundBria', async () => {
    authFetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ image: { url: 'https://fal.media/bria-cutout.png' } }),
    });

    const { aiModelsService } = await import('../services/aiModelsService');
    const result = await aiModelsService.removeBackgroundBria('https://example.com/photo.jpg');

    expect(result).toBe('https://fal.media/bria-cutout.png');
    expect(authFetchMock).toHaveBeenCalledTimes(1);
    const [, init] = authFetchMock.mock.calls[0];
    const parsed = JSON.parse(init.body);
    expect(parsed.endpoint).toBe('https://fal.run/fal-ai/bria/background/remove');
    expect(parsed.body).toEqual({ image_url: 'https://example.com/photo.jpg' });
  });

  it('falls back to fal-ai/birefnet/v2 only if Bria RMBG 2.0 fails', async () => {
    authFetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Server Error',
        text: async () => 'upstream error',
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Server Error',
        text: async () => 'upstream error',
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Server Error',
        text: async () => 'upstream error',
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Server Error',
        text: async () => 'upstream error',
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ image: { url: 'https://fal.media/birefnet-fallback.png' } }),
      });

    const { aiModelsService } = await import('../services/aiModelsService');
    const result = await aiModelsService.removeBackgroundBria('https://example.com/photo.jpg');

    expect(result).toBe('https://fal.media/birefnet-fallback.png');
    const endpoints = authFetchMock.mock.calls.map((c) => JSON.parse(c[1].body).endpoint);
    expect(endpoints[0]).toBe('https://fal.run/fal-ai/bria/background/remove');
    expect(endpoints[endpoints.length - 1]).toBe('https://fal.run/fal-ai/birefnet/v2');
  });

  it('normalizes relative and blob URLs into base64 data URIs before calling Bria RMBG 2.0', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      blob: async () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }),
    } as any);

    const { aiModelsService } = await import('../services/aiModelsService');
    const normalized = await aiModelsService.normalizeImageForCloud('/images/studio-2026/sample.webp');
    const direct = await aiModelsService.normalizeImageForCloud('https://example.com/direct.png');

    expect(normalized.startsWith('data:image/png;base64,')).toBe(true);
    expect(direct).toBe('https://example.com/direct.png');
    fetchSpy.mockRestore();
  });

  it('routes the Node Studio bg-remove node through Bria RMBG 2.0 by default', async () => {
    authFetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ image: { url: 'https://fal.media/node-bria-cutout.png' } }),
    });

    const { NODE_DEFINITIONS } = await import('../data/nodeDefinitions');
    const bgNode = NODE_DEFINITIONS.find((n) => n.id === 'bg-remove');
    expect(bgNode).toBeDefined();

    const output = await bgNode!.execute({ image: { src: 'https://example.com/product.jpg' } }, {});
    expect(output.image.src).toBe('https://fal.media/node-bria-cutout.png');
    const parsed = JSON.parse(authFetchMock.mock.calls[0][1].body);
    expect(parsed.endpoint).toBe('https://fal.run/fal-ai/bria/background/remove');
  });
});
