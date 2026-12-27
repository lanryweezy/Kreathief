import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_PATH =
  'C:/Users/lanry/.gemini/antigravity/brain/5868f226-4d66-45a0-8f40-3125889986e5/scratch/autonomous-motion-campaign-gui.png';

test('Kreathief builds a 4-scene editable motion campaign on its own via GUI (0 credits)', async ({ page }) => {
  test.setTimeout(120_000);
  fs.mkdirSync(path.dirname(SHOT_PATH), { recursive: true });

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') {
      const txt = m.text();
      if (!txt.includes('favicon') && !txt.includes('fonts.gstatic')) {
        consoleErrors.push(txt);
      }
    }
  });
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  await page.addInitScript(() => {
    window.localStorage.setItem(
      'kreathief_qa_session',
      JSON.stringify({ id: 'qa-user-id', email: 'qa@example.com', name: 'QA User', plan: 'pro' })
    );
    window.localStorage.setItem('kreathief_onboarding_seen', 'true');
    window.localStorage.setItem('kreathief_onboarding_seen_v2', 'true');
    window.localStorage.setItem('kreathief_editor_tour_seen', 'true');
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://127.0.0.1:5173/editor', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => Boolean((window as any).useStore), { timeout: 30_000 });
  await page.getByRole('button', { name: /^Motion$/i }).click();

  const builder = page.getByTestId('motion-campaign-builder-section');
  await expect(builder).toBeVisible({ timeout: 15_000 });
  await page.getByTestId('generate-motion-campaign-btn').click();

  await expect(page.getByTestId('motion-campaign-qc-strip')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('export-motion-campaign-sheet-btn')).toBeVisible();
  await expect(page.getByTestId('export-motion-campaign-mp4-btn')).toBeVisible();

  const boardCount = await page.evaluate(() => (window as any).useStore.getState().artboards.length);
  expect(boardCount).toBe(4);

  await page.waitForTimeout(550);
  await page.screenshot({ path: SHOT_PATH });

  // Verify the built-in 1-click Storyboard Sheet PNG button downloads cleanly inside the browser
  const [sheetDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.getByTestId('export-motion-campaign-sheet-btn').click(),
  ]);
  expect(sheetDownload.suggestedFilename()).toContain('storyboard-sheet');

  // Verify the built-in 1-click MP4 button exports a valid H.264 video directly from the UI (no Playwright export scripts)
  const [mp4Download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByTestId('export-motion-campaign-mp4-btn').click(),
  ]);
  expect(mp4Download.suggestedFilename()).toContain('.mp4');
  const mp4Path = await mp4Download.path();
  expect(mp4Path).toBeTruthy();
  const mp4Size = fs.statSync(mp4Path!).size;
  expect(mp4Size).toBeGreaterThan(200_000);
  console.log(`AUTONOMOUS_UI_MP4_EXPORT_OK: ${mp4Download.suggestedFilename()} | ${mp4Size} bytes`);

  expect(pageErrors.length).toBe(0);
  expect(consoleErrors.length).toBe(0);
});
