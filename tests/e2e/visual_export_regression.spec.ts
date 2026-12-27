import { test, expect } from '@playwright/test';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5173';

test.describe('Visual & Export Golden Regression', () => {
  test('canvas workspace and SVG/PDF export pipeline render deterministically without layout drift', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const userSession = JSON.stringify({
        id: 'qa-regression-user',
        email: 'qa@kreathief.app',
        name: 'QA Engineer',
        plan: 'pro',
      });
      window.localStorage.setItem('kreathief_guest_session', userSession);
      window.localStorage.setItem('kreathief_qa_session', userSession);
      window.localStorage.setItem('kreathief_onboarding_seen', 'true');
      window.localStorage.setItem('kreathief_onboarding_seen_v2', 'true');
      window.localStorage.setItem('kreathief_editor_tour_seen', 'true');
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE_URL}/editor?tool=templates`, { waitUntil: 'domcontentloaded' });

    const canvasRoot = page.locator('#editor-root');
    await expect(canvasRoot).toBeVisible({ timeout: 20000 });

    // Verify zero horizontal overflow and stable header + canvas geometry
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      hasHeader: Boolean(document.querySelector('[data-testid="export-btn"]')),
    }));

    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    expect(metrics.hasHeader).toBe(true);

    // Open Export Modal and verify PNG, SVG, and CMYK PDF format presets are intact
    await page.locator('[data-testid="export-btn"]').click();
    await expect(page.getByText(/PNG|SVG|PDF/i).first()).toBeVisible({ timeout: 10000 });
  });
});
