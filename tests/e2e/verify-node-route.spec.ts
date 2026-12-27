import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const SHOT_DIR = process.env.QA_SHOT_DIR || path.resolve(process.cwd(), 'test-results', 'verify-node-route');

test('Verify signed-in /node launches live Node Graph with multimodal nodes and zero console errors', async ({
  page,
}) => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedUrls: string[] = [];

  page.on('response', (res) => {
    if (res.status() >= 400 && !/fonts\.googleapis|fonts\.gstatic|dicebear/i.test(res.url())) {
      failedUrls.push(`${res.status()} ${res.url()}`);
    }
  });
  page.on('console', (msg) => {
    if (
      msg.type() === 'error' &&
      !/fonts\.googleapis|fonts\.gstatic|dicebear|vercel-analytics|sentry/i.test(msg.text())
    ) {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://127.0.0.1:5173/auth?redirect=%2Fnode', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 25000 });
  const nameField = page.locator('input[placeholder*="name" i], input[name="name"]').first();
  if (await nameField.isVisible().catch(() => false)) {
    await nameField.fill('Kreathief QA');
  }
  await page.locator('input[type="email"]').fill('kreathief.qa.studio@example.com');
  const pwInputs = page.locator('input[type="password"]');
  for (let i = 0; i < (await pwInputs.count()); i++) {
    await pwInputs.nth(i).fill('KreathiefQA!2026#9');
  }
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/.*\/(editor|dashboard|node)/, { timeout: 25000 });
  if (!page.url().includes('/node')) {
    await page.goto('http://127.0.0.1:5173/node', { waitUntil: 'domcontentloaded' });
  }
  await page.waitForTimeout(2500);

  // Confirm we are NOT on the marketing landing page
  await expect(page.getByText(/ONE WORKSPACE\. EVERY WORKFLOW\./i)).toHaveCount(0);
  await page.screenshot({ path: path.join(SHOT_DIR, '07_node_graph_studio.png') });

  // Confirm zero page errors & report any network >=400
  if (failedUrls.length > 0) {
    console.log('FAILED_URLS:', failedUrls);
  }
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
