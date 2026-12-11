import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { sanitizeImportedSvg, cleanSvgMarkup } from '../../utils/svgSanitize';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { logError } from '../../utils/errorHandling';
import { useStore } from '../../store/useStore';

describe('Top-20 Hardening Suite', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('sanitizeImportedSvg (XSS Defense)', () => {
    it('strips script, iframe, foreignObject, event handlers, and javascript URIs', () => {
      const maliciousSvg = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" onload="alert('xss')">
          <script>window.pwned = true;</script>
          <iframe src="https://evil.example"></iframe>
          <foreignObject width="100" height="100"><body xmlns="http://www.w3.org/1999/xhtml"><script>alert(1)</script></body></foreignObject>
          <a href="javascript:alert(2)" xlink:href="&#106;avascript:alert(3)">
            <rect x="10" y="10" width="80" height="80" fill="#111111" onclick="steal()" />
          </a>
          <image href="data:text/html,<script>alert(4)</script>" width="50" height="50" />
          <path d="M0 0 L100 100 Z" fill="#FAFAFA" style="width: expression(alert(5)); background: url(javascript:alert(6))" />
          <text x="20" y="50" fill="#FFFFFF">Safe Headline</text>
        </svg>
      `;

      const sanitized = sanitizeImportedSvg(maliciousSvg);

      expect(sanitized).not.toMatch(/<script/i);
      expect(sanitized).not.toMatch(/<iframe/i);
      expect(sanitized).not.toMatch(/<foreignObject/i);
      expect(sanitized).not.toMatch(/\bonload\s*=/i);
      expect(sanitized).not.toMatch(/\bonclick\s*=/i);
      expect(sanitized).not.toMatch(/javascript:/i);
      expect(sanitized).not.toMatch(/data:text\/html/i);
      expect(sanitized).not.toMatch(/expression\s*\(/i);

      // Valid vector artwork and typography must remain intact
      expect(sanitized).toContain('<svg');
      expect(sanitized).toContain('d="M0 0 L100 100 Z"');
      expect(sanitized).toContain('Safe Headline');
    });

    it('returns empty string for empty or non-string input and preserves cleanSvgMarkup behavior', () => {
      expect(sanitizeImportedSvg('')).toBe('');
      expect(sanitizeImportedSvg(null as any)).toBe('');

      const clean = cleanSvgMarkup('<svg data-layer-id="123"><g></g><rect width="10" height="10" /></svg>');
      expect(clean).not.toContain('data-layer-id');
      expect(clean).not.toContain('<g></g>');
      expect(clean).toContain('<rect width="10" height="10" />');
    });
  });

  describe('ErrorBoundary React #185 Detection & Panel Isolation', () => {
    it('detects React #185 render loop and recovers cleanly via Reset Editor State', async () => {
      let shouldCrash = true;

      const CrashingEditorChild = () => {
        if (shouldCrash) {
          throw new Error('Minified React error #185: Maximum update depth exceeded.');
        }
        return <div data-testid="editor-recovered">Editor Online</div>;
      };

      // Seed transient selection state that Reset Editor State should clear
      useStore.setState({ selectedLayerIds: ['stuck-layer-1'], showAIOverlay: true } as any);

      render(
        <ErrorBoundary componentName="Editor" variant="fullscreen">
          <CrashingEditorChild />
        </ErrorBoundary>
      );

      expect(screen.getByText('Editor Render Loop Detected')).toBeTruthy();
      const resetBtn = screen.getByRole('button', { name: /Reset Editor State/i });
      expect(resetBtn).toBeTruthy();

      shouldCrash = false;
      fireEvent.click(resetBtn);

      await waitFor(() => {
        expect(screen.getByTestId('editor-recovered')).toBeTruthy();
      });

      expect(useStore.getState().selectedLayerIds).toEqual([]);
      expect(useStore.getState().showAIOverlay).toBe(false);
    });

    it('isolates crashing panel tab and auto-recovers when switching tabs (key change)', () => {
      const TabBody = ({ tab }: { tab: string }) => {
        if (tab === 'broken') {
          throw new Error('Simulated panel crash');
        }
        return <div data-testid={`tab-${tab}`}>Active tab: {tab}</div>;
      };

      const { rerender } = render(
        <ErrorBoundary key="tab-boundary-broken" componentName="Panel:broken" variant="widget">
          <TabBody tab="broken" />
        </ErrorBoundary>
      );

      expect(screen.getByText(/Panel:broken/i)).toBeTruthy();

      rerender(
        <ErrorBoundary key="tab-boundary-layers" componentName="Panel:layers" variant="widget">
          <TabBody tab="layers" />
        </ErrorBoundary>
      );

      expect(screen.getByTestId('tab-layers')).toBeTruthy();
    });
  });

  describe('Lazy Sentry errorHandling', () => {
    it('logs errors safely without throwing when Sentry is disabled in dev/test', () => {
      expect(() =>
        logError(new Error('Non-fatal telemetry test'), {
          component: 'Top20Test',
          action: 'verify-lazy-sentry',
        })
      ).not.toThrow();
    });
  });
});
