// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import imageProxyHandler from './_routes/image-proxy';
import { setDefaultDnsLookupForTests } from './_ssrf';

describe('CORS Image Proxy (/api/image-proxy) SSRF & Streaming Security', () => {
  beforeEach(() => {
    setDefaultDnsLookupForTests(async (hostname: string) => {
      if (hostname.includes('internal') || hostname.includes('local')) {
        return [{ address: '127.0.0.1', family: 4 }];
      }
      return [{ address: '93.184.216.34', family: 4 }];
    });
  });

  afterEach(() => {
    setDefaultDnsLookupForTests(null);
    vi.restoreAllMocks();
  });

  it('rejects missing url parameter and non-GET methods', async () => {
    const missing = await imageProxyHandler(new Request('https://kreathief.com/api/image-proxy'));
    expect(missing.status).toBe(400);

    const post = await imageProxyHandler(
      new Request('https://kreathief.com/api/image-proxy?url=https://example.com/a.png', { method: 'POST' })
    );
    expect(post.status).toBe(405);
  });

  it('blocks SSRF targets (localhost, metadata IPs, private DNS answers)', async () => {
    const metadata = await imageProxyHandler(
      new Request('https://kreathief.com/api/image-proxy?url=http://169.254.169.254/latest/meta-data/')
    );
    expect(metadata.status).toBe(403);

    const localhost = await imageProxyHandler(
      new Request('https://kreathief.com/api/image-proxy?url=http://localhost:3000/secret.png')
    );
    expect(localhost.status).toBe(403);

    const privateDns = await imageProxyHandler(
      new Request('https://kreathief.com/api/image-proxy?url=https://internal.corp.example/logo.png')
    );
    expect(privateDns.status).toBe(403);
  });

  it('rejects non-image upstream content types (text/html)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html>not an image</html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      })
    );

    const res = await imageProxyHandler(
      new Request('https://kreathief.com/api/image-proxy?url=https://images.unsplash.com/page.html')
    );
    expect(res.status).toBe(415);
  });

  it('proxies valid public images with CORS headers for untainted canvas exports', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(pngBytes, {
        status: 200,
        headers: {
          'content-type': 'image/png',
          'content-length': String(pngBytes.byteLength),
        },
      })
    );

    const res = await imageProxyHandler(
      new Request('https://kreathief.com/api/image-proxy?url=https://images.unsplash.com/photo-1.png', {
        headers: { origin: 'https://kreathief.com' },
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('https://kreathief.com');
    expect(res.headers.get('content-type')).toBe('image/png');
    const out = new Uint8Array(await res.arrayBuffer());
    expect(out.byteLength).toBe(pngBytes.byteLength);
  });

  it('sandboxes proxied SVG responses with strict CSP to prevent same-origin script execution', async () => {
    const svgBody = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(svgBody, {
        status: 200,
        headers: { 'content-type': 'image/svg+xml' },
      })
    );

    const res = await imageProxyHandler(
      new Request('https://kreathief.com/api/image-proxy?url=https://cdn.example.com/icon.svg', {
        headers: { origin: 'https://kreathief.com' },
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/svg+xml');
    expect(res.headers.get('content-security-policy')).toContain('sandbox');
  });
});
