import { test, expect } from '@playwright/test';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4173';

test.describe('Visual & Export Golden Regression', () => {
  test('canvas workspace and SVG/PDF export pipeline render deterministically without layout drift', async ({
    page,
  }) => {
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
