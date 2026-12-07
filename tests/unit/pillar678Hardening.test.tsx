import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { validateUploadBytes } from '../../utils/uploadValidation';
import { checkRateLimitAsync } from '../../api/_rateLimit';
import healthHandler from '../../api/_routes/health';
import { isAuthorizedReplayRequest } from '../../api/webhook-replay';
import { shareOrDownloadBlob } from '../../utils/shareExport';
import { EmptyState } from '../../components/EmptyState';
import { FloatingLayerToolbar } from '../../components/canvas/FloatingLayerToolbar';
import { OfflineSyncBanner } from '../../components/ui/OfflineSyncBanner';
import { OnboardingTour } from '../../components/OnboardingTour';
import { storageService } from '../../services/storageService';
import { useStore } from '../../store/useStore';
import { Icons } from '../../constants';

describe('Pillar 6: UI/UX Clarity & Onboarding Consolidation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('OnboardingTour skips automatically when ?review=1 is present and syncs seen keys on Skip', () => {
    vi.useFakeTimers();

    const { unmount } = render(
      <MemoryRouter initialEntries={['/editor?review=1']}>
        <OnboardingTour />
      </MemoryRouter>
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();

    render(
      <MemoryRouter initialEntries={['/editor']}>
        <OnboardingTour />
      </MemoryRouter>
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    const skipBtn = screen.getByRole('button', { name: /dismiss onboarding tour/i });
    fireEvent.click(skipBtn);
    expect(localStorage.getItem('kreathief_onboarding_seen_v2')).toBe('true');
    expect(localStorage.getItem('mobile-onboarding-seen')).toBe('true');
  });

  it('EmptyState renders 4 starter recipes and triggers click callbacks', () => {
    const onRecipeClick = vi.fn();
    render(
      <EmptyState
        title="Blank Canvas"
        description="Pick a recipe"
        onboardingCards={[
          {
            id: 'poster',
            title: 'Upload & Explode a Poster',
            description: 'AI',
            icon: Icons.Sparkles,
            onClick: onRecipeClick,
          },
          {
            id: 'ig',
            title: 'Create Instagram Flyer',
            description: '1080x1080',
            icon: Icons.Image,
            onClick: onRecipeClick,
          },
          {
            id: 'card',
            title: 'Print Business Card',
            description: '300 DPI',
            icon: Icons.Printer,
            onClick: onRecipeClick,
          },
          { id: 'mockup', title: 'Mockup a Product', description: '3D', icon: Icons.Mockup, onClick: onRecipeClick },
        ]}
      />
    );

    expect(screen.getByTestId('starter-recipe-poster')).toBeTruthy();
    expect(screen.getByTestId('starter-recipe-ig')).toBeTruthy();
    expect(screen.getByTestId('starter-recipe-card')).toBeTruthy();
    expect(screen.getByTestId('starter-recipe-mockup')).toBeTruthy();

    fireEvent.click(screen.getByTestId('starter-recipe-poster'));
    expect(onRecipeClick).toHaveBeenCalledTimes(1);
  });

  it('FloatingLayerToolbar exposes Duplicate, Lock, Opacity, Bring Forward, AI, and Delete controls', () => {
    const duplicateSelected = vi.fn();
    const toggleLockSelected = vi.fn();
    const moveLayer = vi.fn();
    const setShowAIOverlay = vi.fn();
    const deleteSelected = vi.fn();

    useStore.setState({
      duplicateSelected,
      toggleLockSelected,
      moveLayer,
      setShowAIOverlay,
      deleteSelected,
    } as any);

    const mockLayer: any = {
      id: 'layer-1',
      type: 'shape',
      name: 'Box',
      x: 100,
      y: 120,
      width: 200,
      height: 150,
      rotation: 0,
      opacity: 0.85,
      locked: false,
      visible: true,
    };

    render(<FloatingLayerToolbar selectedLayerIds={['layer-1']} selectedLayers={[mockLayer]} zoom={1} />);

    fireEvent.click(screen.getByTestId('flt-duplicate'));
    fireEvent.click(screen.getByTestId('flt-lock'));
    fireEvent.click(screen.getByTestId('flt-bring-forward'));
    fireEvent.click(screen.getByTestId('flt-ai-action'));
    expect(screen.getByTestId('flt-ai-popover')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Full Agent'));
    fireEvent.click(screen.getByTestId('flt-delete'));

    expect(duplicateSelected).toHaveBeenCalledTimes(1);
    expect(toggleLockSelected).toHaveBeenCalledTimes(1);
    expect(moveLayer).toHaveBeenCalledWith('layer-1', 'forward');
    expect(setShowAIOverlay).toHaveBeenCalledWith(true, 'assistant');
    expect(deleteSelected).toHaveBeenCalledTimes(1);
  });
});

describe('Pillar 7: Mobile, Web Share & Offline Sync', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shareOrDownloadBlob invokes navigator.share when supported for files', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);

    Object.defineProperty(navigator, 'canShare', { configurable: true, value: canShareMock });
    Object.defineProperty(navigator, 'share', { configurable: true, value: shareMock });

    const result = await shareOrDownloadBlob(new Blob(['pngdata'], { type: 'image/png' }), 'poster.png', 'Kreathief');
    expect(result).toEqual({ shared: true, downloaded: false });
    expect(shareMock).toHaveBeenCalledTimes(1);
  });

  it('OfflineSyncBanner displays conflict resolution actions and invokes resolveSyncConflict', () => {
    vi.spyOn(storageService, 'getConnectionStatus').mockReturnValue('connected');
    vi.spyOn(storageService, 'getPendingChangesCount').mockReturnValue(1);
    vi.spyOn(storageService, 'getSyncConflict').mockReturnValue({
      projectId: 'proj-1',
      projectName: 'Launch Poster',
      localUpdatedAt: 1000,
      cloudUpdatedAt: 9000,
    });
    const resolveSpy = vi.spyOn(storageService, 'resolveSyncConflict').mockResolvedValue(undefined);

    render(<OfflineSyncBanner />);
    expect(screen.getByTestId('offline-sync-banner').textContent).toContain('Launch Poster');
    fireEvent.click(screen.getByTestId('sync-conflict-keep-local'));
    expect(resolveSpy).toHaveBeenCalledWith('keep_local');
  });

  it('OfflineSyncBanner does not pop up for non-conflict pending sync edits', () => {
    vi.spyOn(storageService, 'getConnectionStatus').mockReturnValue('connected');
    vi.spyOn(storageService, 'getPendingChangesCount').mockReturnValue(3);
    vi.spyOn(storageService, 'getSyncConflict').mockReturnValue(null);

    const { container } = render(<OfflineSyncBanner />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByTestId('offline-sync-banner')).toBeNull();
  });
});

describe('Pillar 8: Security, Privacy & Backend Hardening', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('validateUploadBytes validates PNG/TTF magic bytes and blocks SVG XSS and decompression bombs', () => {
    // Valid 100x100 PNG header
    const validPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00,
      0x64, 0x00, 0x00, 0x00, 0x64,
    ]);
    const pngRes = validateUploadBytes(validPng, { fileName: 'ok.png', expectedKind: 'image' });
    expect(pngRes.valid).toBe(true);
    expect(pngRes.detectedType).toBe('image/png');
    expect(pngRes.width).toBe(100);

    // Decompression bomb PNG (20000 x 20000)
    const bombPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x4e,
      0x20, 0x00, 0x00, 0x4e, 0x20,
    ]);
    const bombRes = validateUploadBytes(bombPng, { fileName: 'bomb.png', expectedKind: 'image' });
    expect(bombRes.valid).toBe(false);
    expect(bombRes.error).toContain('exceed');

    // SVG XSS rejection
    const xssSvg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const svgRes = validateUploadBytes(xssSvg, { fileName: 'evil.svg', mimeType: 'image/svg+xml' });
    expect(svgRes.valid).toBe(false);
    expect(svgRes.error).toContain('script');

    // Valid WOFF2 font signature
    const woff2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0x00, 0x01, 0x00, 0x00]);
    const fontRes = validateUploadBytes(woff2, { fileName: 'custom.woff2', expectedKind: 'font' });
    expect(fontRes.valid).toBe(true);
    expect(fontRes.detectedType).toBe('font/woff2');
  });

  it('checkRateLimitAsync falls back to memory when Redis env is absent and uses Upstash pipeline when configured', async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;

    const k = `mem_${Date.now()}`;
    expect(await checkRateLimitAsync(k, 2, 60_000)).toBe(true);
    expect(await checkRateLimitAsync(k, 2, 60_000)).toBe(true);
    expect(await checkRateLimitAsync(k, 2, 60_000)).toBe(false);

    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.com';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify([{ result: 1 }, { result: -1 }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ result: 1 }), { status: 200 }));

    expect(await checkRateLimitAsync('redis_user', 5, 60_000)).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://redis.example.com/pipeline',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('api/health reports healthy when Supabase responds and 503 degraded when Supabase fails', async () => {
    process.env.VITE_SUPABASE_URL = 'https://sb.example.com';
    process.env.VITE_SUPABASE_ANON_KEY = 'anon-key';

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('{}', { status: 200 }));
    const okRes = await healthHandler(new Request('https://kreathief.com/api/health', { method: 'GET' }));
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.ok).toBe(true);
    expect(okBody.checks.supabase.reachable).toBe(true);

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('timeout'));
    const badRes = await healthHandler(new Request('https://kreathief.com/api/health', { method: 'GET' }));
    expect(badRes.status).toBe(503);
    const badBody = await badRes.json();
    expect(badBody.ok).toBe(false);
  });

  it('isAuthorizedReplayRequest enforces timing-safe bearer secret', () => {
    expect(isAuthorizedReplayRequest(undefined, 'top-secret')).toBe(false);
    expect(isAuthorizedReplayRequest('Bearer wrong', 'top-secret')).toBe(false);
    expect(isAuthorizedReplayRequest('Bearer top-secret', 'top-secret')).toBe(true);
  });
});
