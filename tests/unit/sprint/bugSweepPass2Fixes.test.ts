import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useNodeGraph, syncNodeGraphIdCounters } from '../../../hooks/useNodeGraph';
import { extractPdfFontSize, normalizePdfFontFamily } from '../../../utils/pdfImport';

describe('Deep Bug Sweep Pass 2 — Regression Suite (BUG-17..BUG-28)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('BUG-19: Node Graph never produces duplicate node or wire IDs after JSON import or reload', () => {
    const imported = JSON.stringify({
      id: 'g-reload',
      name: 'Persisted Workflow',
      nodes: [
        { id: 'node-1', type: 'prompt', x: 0, y: 0, settings: {} },
        { id: 'node-5', type: 'image-gen', x: 300, y: 0, settings: {} },
      ],
      wires: [{ id: 'wire-4', fromNode: 'node-1', fromPort: 'text', toNode: 'node-5', toPort: 'prompt' }],
    });

    const ok = useNodeGraph.getState().importGraphJson(imported);
    expect(ok).toBe(true);

    syncNodeGraphIdCounters(useNodeGraph.getState().graph);
    const addedId = useNodeGraph.getState().addNode('prompt', 600, 0);
    expect(addedId).not.toBe('node-1');
    expect(addedId).not.toBe('node-5');
    expect(Number(addedId.replace('node-', ''))).toBeGreaterThan(5);

    const dupId = useNodeGraph.getState().duplicateNode('node-1');
    expect(dupId).toBeTruthy();
    expect(dupId).not.toBe('node-1');
    expect(dupId).not.toBe(addedId);

    const allNodeIds = useNodeGraph.getState().graph.nodes.map((n) => n.id);
    expect(new Set(allNodeIds).size).toBe(allNodeIds.length);
  });

  it('BUG-23: PDF import normalizes opaque PDF.js font IDs and computes rotated/scaled font matrix sizes', () => {
    expect(normalizePdfFontFamily('g_d0_f1')).toBe('Inter');
    expect(normalizePdfFontFamily('g_font_42')).toBe('Inter');
    expect(normalizePdfFontFamily('ABCDEE+Montserrat-Bold')).toBe('Montserrat');
    expect(normalizePdfFontFamily('PlayfairDisplay-Regular')).toBe('PlayfairDisplay');

    // 90-degree rotated 24pt text matrix has transform[0] = 0, transform[1] = 24
    expect(extractPdfFontSize([0, 24, -24, 0, 100, 200])).toBe(24);
    // Negatively scaled text matrix
    expect(extractPdfFontSize([-18, 0, 0, -18, 50, 50])).toBe(18);
  });

  it('BUG-20: Dynamic Mockups blocks partial SSRF bypass when both image_url and malicious designUrl are sent', async () => {
    vi.resetModules();
    process.env.DYNAMIC_MOCKUPS_API_KEY = 'dm_test_key';

    vi.doMock('../../../api/_auth', () => ({
      requireAuth: vi.fn().mockResolvedValue({ id: 'user-dm-1' }),
    }));
    vi.doMock('../../../api/_rateLimit', () => ({
      checkRateLimitAsync: vi.fn().mockResolvedValue(true),
      getTrustedClientIp: vi.fn().mockReturnValue('127.0.0.1'),
    }));
    vi.doMock('../../../api/_credits', () => ({
      checkAndDeductCredits: vi.fn().mockResolvedValue({ allowed: true, remaining: 49 }),
      refundCredits: vi.fn().mockResolvedValue(undefined),
    }));

    const { default: handler } = await import('../../../api/_routes/dynamic-mockups');

    const ssrfReq = new Request('https://kreathief.com/api/dynamic-mockups?action=generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        origin: 'https://kreathief.com',
      },
      body: JSON.stringify({
        template_id: 'tpl-1',
        image_url: 'https://cdn.kreathief.com/safe.png',
        designUrl: 'http://169.254.169.254/latest/meta-data/',
      }),
    });

    const res = await handler(ssrfReq);
    expect(res.status).toBe(400);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://kreathief.com');
  });

  it('BUG-18: POST /api/assets rejects uncredited users with 402 before calling Fal.ai', async () => {
    vi.resetModules();
    process.env.FAL_KEY = 'fal_test_key';
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service_role_test';

    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    vi.doMock('../../../api/_auth', () => ({
      requireAuth: vi.fn().mockResolvedValue({ id: 'user-free-0', email: 'free@example.com' }),
    }));
    vi.doMock('../../../api/_rateLimit', () => ({
      checkRateLimitAsync: vi.fn().mockResolvedValue(true),
      getTrustedClientIp: vi.fn().mockReturnValue('127.0.0.1'),
    }));
    vi.doMock('../../../api/_credits', () => ({
      checkAndDeductCredits: vi.fn().mockResolvedValue({ allowed: false, remaining: 0 }),
      refundCredits: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock('../../../api/_assetStorage', () => ({
      getActiveAssetStorageProvider: vi.fn().mockReturnValue('supabase'),
      uploadStudioAssetBuffer: vi.fn(),
    }));

    const { default: assetsHandler } = await import('../../../api/_routes/assets');

    const req = new Request('https://kreathief.com/api/assets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', origin: 'https://kreathief.com' },
      body: JSON.stringify({ prompt: 'golden luxury trophy 3d icon' }),
    });

    const res = await assetsHandler(req);
    expect(res.status).toBe(402);
    expect(res.headers.get('X-Credits-Remaining')).toBe('0');
    // Must NEVER call fal.run when credits are insufficient
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('fal.run'))).toBe(false);
  });

  it('BUG-25: /api/error-log responds with allowlisted request origin instead of hardcoded VITE_FRONTEND_URL', async () => {
    vi.resetModules();
    process.env.VITE_FRONTEND_URL = 'https://www.kreathief.com';

    vi.doMock('../../../api/_rateLimit', () => ({
      checkRateLimitAsync: vi.fn().mockResolvedValue(true),
      getTrustedClientIp: vi.fn().mockReturnValue('127.0.0.1'),
    }));

    const { default: errorLogHandler } = await import('../../../api/_routes/error-log');

    const req = new Request('https://kreathief.com/api/error-log', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        origin: 'https://kreathief.com',
      },
      body: JSON.stringify({ message: 'test error', filename: 'app.js', lineno: 42 }),
    });

    const res = await errorLogHandler(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://kreathief.com');
  });
});
