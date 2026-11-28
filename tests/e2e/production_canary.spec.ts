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

  test('4. guest Studio loads, Sidebar More menu reveals hidden tools cleanly', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${CANARY_URL}/editor?tool=templates`, { waitUntil: 'domcontentloaded' });
    const moreBtn = page.getByRole('button', { name: 'More tools' });
    await expect(moreBtn).toBeVisible({ timeout: 15000 });
    await moreBtn.click();

    await expect(page.getByRole('menuitem', { name: 'Textures' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Design Linter' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Saved Assets' })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('5. Assistant Panel Studio Tools launches Brand Preflight A2UI Surface', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${CANARY_URL}/editor?guest=1`, { waitUntil: 'domcontentloaded' });
    const agentBtn = page.getByRole('button', { name: 'Open AI tools' });
    await expect(agentBtn).toBeVisible({ timeout: 15000 });

    const studioToolsBtn = page.getByRole('button', { name: /Studio Tools/i });
    if (!(await studioToolsBtn.isVisible().catch(() => false))) {
      await agentBtn.click();
    }
    await expect(studioToolsBtn).toBeVisible({ timeout: 10000 });
    await studioToolsBtn.click();

    const preflightBtn = page.getByRole('button', { name: 'Brand Preflight' });
    await expect(preflightBtn).toBeVisible();
    await preflightBtn.click();

    await expect(page.getByTestId('a2ui-surface-brand_guardrail')).toBeVisible({ timeout: 10000 });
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
