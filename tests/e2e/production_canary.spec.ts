import { test, expect } from '@playwright/test';

const CANARY_URL = (process.env.CANARY_URL || 'https://kreathief.com').replace(/\/$/, '');

test.describe('Kreathief Production Canary Suite', () => {
  test('landing page loads cleanly with 50-credit Free FAQ parity and zero console crashes', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const t0 = Date.now();
    await page.goto(CANARY_URL, { waitUntil: 'domcontentloaded' });
    const elapsed = Date.now() - t0;

    expect(elapsed).toBeLessThan(8000);
    await expect(page.locator('body')).toBeVisible();

    const bodyText = await page.locator('body').innerText();
    expect(bodyText.toLowerCase()).toContain('kreathief');
    // Ensure old stale "100 AI generations" FAQ copy never regresses
    expect(bodyText).not.toMatch(/100\s+AI\s+generations/i);
    expect(pageErrors).toEqual([]);
  });

  test('auth page renders sign-in and sign-up flows without errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${CANARY_URL}/auth`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('input[type="password"]')).toBeVisible({ timeout: 10000 });
    expect(pageErrors).toEqual([]);
  });

  test('zero-login guest entry into Studio mounts editor cleanly', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${CANARY_URL}/editor?tool=ai-design-generator`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);

    // Editor workspace should render without redirecting to a broken state
    expect(page.url()).toContain('/editor');
    expect(pageErrors).toEqual([]);
  });

  test('segment landing page /for/streetwear-brands renders cleanly', async ({ page }) => {
    const response = await page.goto(`${CANARY_URL}/for/streetwear-brands`, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBeLessThan(400);
    await expect(page.locator('body')).toBeVisible();
  });
});
