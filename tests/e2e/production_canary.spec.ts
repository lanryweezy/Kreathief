import { test, expect } from '@playwright/test';

const CANARY_URL = (process.env.CANARY_URL || 'https://kreathief.com').replace(/\/$/, '');

test.describe('Kreathief Production Canary Suite', () => {
  test('1. landing page loads cleanly with 50-credit Free FAQ parity and zero console crashes', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const t0 = Date.now();
    await page.goto(CANARY_URL, { waitUntil: 'domcontentloaded' });
    const elapsed = Date.now() - t0;

    expect(elapsed).toBeLessThan(15000);
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('body')).toContainText(/kreathief/i, { timeout: 10000 });

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/100\s+AI\s+generations/i);
    expect(pageErrors).toEqual([]);
  });

  test('2. auth page renders sign-in and sign-up inputs without errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${CANARY_URL}/auth`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('input[type="password"]')).toBeVisible({ timeout: 10000 });
    expect(pageErrors).toEqual([]);
  });

  test('3. /success checkout confirmation route renders cleanly without bouncing', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${CANARY_URL}/success?provider=paystack&tier=pro_monthly&reference=ref_canary`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByText('Payment Confirmed')).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: /Back to Studio/i })).toBeVisible();
    expect(page.url()).toContain('/success');
    expect(pageErrors).toEqual([]);
  });

  test('4. unauthenticated /editor?tool=templates redirects to /auth preserving deep link and /tools loads cleanly', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${CANARY_URL}/editor?tool=templates`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/auth\?redirect=.*templates/i, { timeout: 15000 });
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 10000 });

    await page.goto(`${CANARY_URL}/tools`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('body')).toContainText(/kreathief|tools/i, { timeout: 10000 });
    expect(pageErrors).toEqual([]);
  });

  test('5. unauthenticated /editor?guest=1 redirects to /auth (no bypass) and public /node landing renders cleanly', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${CANARY_URL}/editor?guest=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/auth/i, { timeout: 15000 });
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 10000 });

    await page.goto(`${CANARY_URL}/node`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('body')).toContainText(/node|kreathief/i, { timeout: 10000 });
    expect(pageErrors).toEqual([]);
  });

  test('6. client review link (?review=1&mode=comment) auto-opens Client Review panel and allows posting feedback', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${CANARY_URL}/editor?review=1&mode=comment`, { waitUntil: 'domcontentloaded' });
    const panel = page.getByTestId('client-review-panel');
    await expect(panel).toBeVisible({ timeout: 15000 });

    const nameInput = panel.getByLabel('Reviewer name');
    if (await nameInput.isVisible().catch(() => false)) {
      await nameInput.fill('Ade Founder');
    }
    await panel.getByLabel('Review feedback comment').fill('Make headline gold');
    await panel.getByRole('button', { name: 'Post' }).click();

    await expect(panel.getByText('Make headline gold')).toBeVisible({ timeout: 5000 });
    expect(pageErrors).toEqual([]);
  });

  test('7. mobile viewport (390x844) Client Review drawer renders without horizontal overflow', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto(`${CANARY_URL}/editor?review=1&mode=comment`, { waitUntil: 'domcontentloaded' });
    const panel = page.getByTestId('client-review-panel');
    await expect(panel).toBeVisible({ timeout: 15000 });

    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(390);
    expect(pageErrors).toEqual([]);
  });
});
