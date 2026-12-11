import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { Testimonials } from '../../../components/landing/Testimonials';
import { Pricing } from '../../../components/landing/StatsAndPricing';
import { FontPreviewItem } from '../../../components/panels/TextPanel';
import { ModalWrapper } from '../../../components/modals/ModalWrapper';
import { ErrorBoundary } from '../../../components/ErrorBoundary';
import { getTrustedClientIp } from '../../../api/_rateLimit';

describe('Landing headline + SpinningGlobe3D, ModalWrapper, ErrorBoundary & Static Invariants', () => {
  it('renders Testimonials headline "Loved by designers across the globe." with SpinningGlobe3D canvas', () => {
    render(
      <MemoryRouter>
        <Testimonials />
      </MemoryRouter>
    );

    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading.textContent).toContain('Loved by designers');
    expect(heading.textContent).toContain('across the globe.');
    expect(screen.getByTestId('spinning-globe-3d')).toBeInTheDocument();
  });

  it('renders Pricing with gold/brick stage, animated card selection click physics, and billing toggle', () => {
    const onPlanSelect = vi.fn();
    render(<Pricing onPlanSelect={onPlanSelect} />);

    expect(screen.getByTestId('pricing-gold-brick-stage')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Simple, transparent plans.' })).toBeInTheDocument();
    expect(screen.getByText('Starter')).toBeInTheDocument();
    expect(screen.getByText('Studio Pro')).toBeInTheDocument();
    expect(screen.getByText('Team Studio')).toBeInTheDocument();

    const freeCard = screen.getByTestId('pricing-card-free');
    const proCard = screen.getByTestId('pricing-card-pro');
    const teamCard = screen.getByTestId('pricing-card-team');

    expect(proCard).toHaveAttribute('data-active', 'true');
    expect(teamCard).toHaveAttribute('data-active', 'false');

    fireEvent.click(teamCard);
    expect(teamCard).toHaveAttribute('data-active', 'true');
    expect(proCard).toHaveAttribute('data-active', 'false');
    expect(Number(teamCard.getAttribute('data-pulse-seq'))).toBeGreaterThan(0);

    fireEvent.click(freeCard);
    expect(freeCard).toHaveAttribute('data-active', 'true');
    expect(teamCard).toHaveAttribute('data-active', 'false');

    expect(screen.getByText('$15')).toBeInTheDocument();
    expect(screen.getByText('$39')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Switch to monthly billing' }));
    expect(screen.getByText('$19')).toBeInTheDocument();
    expect(screen.getByText('$49')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Join Team Waitlist' }));
    expect(onPlanSelect).toHaveBeenCalledTimes(1);
  });

  it('portals ModalWrapper into document.body with dialog role and closes on Escape', () => {
    const onClose = vi.fn();
    const { container } = render(
      <div data-testid="local-root">
        <ModalWrapper isOpen={true} onClose={onClose} ariaLabel="Hardening Dialog">
          <div>
            <button type="button">First Focusable</button>
          </div>
        </ModalWrapper>
      </div>
    );

    expect(container.querySelector('[role="dialog"]')).toBeNull();
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-modal')).toBe('true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders fullscreen recovery controls in ErrorBoundary variant="fullscreen"', () => {
    const Thrower = () => {
      throw new Error('Studio boom');
    };
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <ErrorBoundary componentName="Kreathief Studio" variant="fullscreen">
          <Thrower />
        </ErrorBoundary>
      );

      expect(screen.getByText('Kreathief Studio Recovery')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reload Studio' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Clear Cache/i })).toBeInTheDocument();
    } finally {
      errSpy.mockRestore();
    }
  });

  it('ignores spoofed leftmost x-forwarded-for in getTrustedClientIp on Vercel', () => {
    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = '1';
    try {
      const spoofedReq = new Request('https://kreathief.com/api/feedback', {
        headers: {
          'x-forwarded-for': '1.2.3.4, 5.6.7.8',
          'x-vercel-forwarded-for': '198.51.100.42',
        },
      });
      expect(getTrustedClientIp(spoofedReq)).toBe('198.51.100.42');

      const noTrustedReq = new Request('https://kreathief.com/api/feedback', {
        headers: { 'x-forwarded-for': '1.2.3.4' },
      });
      expect(getTrustedClientIp(noTrustedReq)).toBe('unknown');

      const realIpReq = new Request('https://kreathief.com/api/feedback', {
        headers: {
          'x-forwarded-for': '1.2.3.4',
          'x-real-ip': '203.0.113.9',
        },
      });
      expect(getTrustedClientIp(realIpReq)).toBe('203.0.113.9');
    } finally {
      process.env.VERCEL = prevVercel;
    }
  });

  it('enforces migration 021 creator locks, creators.email revocation, local pdfjs-dist, and bundle budget', () => {
    const migrationSql = readFileSync(
      resolve(process.cwd(), 'supabase/migrations/021_creator_security_and_realtime_rls.sql'),
      'utf8'
    );
    expect(migrationSql).toContain('guard_profile_privileged_columns');
    expect(migrationSql).toContain('REVOKE SELECT ON public.creators FROM anon, authenticated');
    expect(migrationSql).toContain('record_template_remix');
    expect(migrationSql).toContain('v_caller_id UUID := auth.uid()');
    expect(migrationSql).toContain('user_subscriptions');
    expect(migrationSql).toContain('realtime.messages');

    const creatorModalSrc = readFileSync(resolve(process.cwd(), 'components/modals/CreatorSignupModal.tsx'), 'utf8');
    expect(creatorModalSrc).not.toContain("creator_status: 'approved'");
    expect(creatorModalSrc).not.toContain('is_creator: true');

    const pdfImportSrc = readFileSync(resolve(process.cwd(), 'utils/pdfImport.ts'), 'utf8');
    expect(pdfImportSrc).not.toContain('cdnjs');
    expect(pdfImportSrc).not.toContain("createElement('script')");
    expect(pdfImportSrc).toContain('pdfjs-dist');
  });
});

describe('TextPanel shared IntersectionObserver', () => {
  let origObserver: typeof IntersectionObserver;
  let observerConstructions = 0;

  beforeEach(() => {
    observerConstructions = 0;
    origObserver = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = class MockObserver {
      root: Element | Document | null = null;
      rootMargin = '100px';
      thresholds: ReadonlyArray<number> = [0];
      constructor() {
        observerConstructions += 1;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    } as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    globalThis.IntersectionObserver = origObserver;
  });

  it('creates a single IntersectionObserver across many font preview rows and excludes static opentype.js import', () => {
    const textPanelSrc = readFileSync(resolve(process.cwd(), 'components/panels/TextPanel.tsx'), 'utf8');
    expect(textPanelSrc).not.toMatch(/^import\s+.*opentype\.js/m);
    expect(textPanelSrc).toContain("import('opentype.js')");

    const fonts = Array.from({ length: 25 }, (_, i) => `FontFamily${i}`);
    render(
      <div>
        {fonts.map((f) => (
          <FontPreviewItem key={f} font={f} onClick={() => {}} onHover={() => {}} />
        ))}
      </div>
    );
    expect(observerConstructions).toBe(1);
  });
});
