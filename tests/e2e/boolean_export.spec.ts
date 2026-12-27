import { test, expect } from '@playwright/test';

test('Boolean operations and Export pipeline exploration', async ({ page }) => {
  // Capture console logs from the beginning
  page.on('console', (msg) => {
    const text = msg.text();
    console.log(`BROWSER [${msg.type()}]: ${text}`);
    if (text.includes('Maximum update depth exceeded') || text.includes('error #185')) {
      console.error('CRITICAL: DETECTED INFINITE LOOP ERROR (#185)');
    }
  });

  // Use bypass to reach editor directly
  console.log('Injecting QA session and navigating to editor...');
  await page.addInitScript(() => {
    const mockUser = {
      id: 'qa-user-id',
      email: 'qa@example.com',
      name: 'QA User',
      plan: 'pro',
    };
    window.localStorage.setItem('kreathief_qa_session', JSON.stringify(mockUser));
    window.localStorage.setItem('kreathief_onboarding_seen', 'true');
    localStorage.setItem('kreathief_onboarding_seen_v2', 'true');
    localStorage.setItem('kreathief_editor_tour_seen', 'true');
  });

  await page.goto('http://localhost:5173/editor');

  try {
    console.log('Waiting for editor root or intent overlay...');
    await page.waitForSelector('#editor-root, h1', { timeout: 15000 });

    const skipIntentBtn = page.getByRole('button', { name: "Skip — I'll figure it out" });
    if (await skipIntentBtn.isVisible()) {
      console.log('Clicking Skip on CreativeIntentMode overlay');
      await skipIntentBtn.click({ force: true });
    }

    await expect(page.locator('#editor-root')).toBeVisible({ timeout: 15000 });
    console.log('Editor loaded successfully');
  } catch (err) {
    console.error('Editor failed to load within timeout');
    const crash = await page.evaluate(() => localStorage.getItem('kreathief_crash'));
    if (crash) {
      console.error('DETECTED CRASH IN LOCALSTORAGE:', JSON.parse(crash));
    }
    await page.screenshot({ path: 'test-results/load-failure.png' });
    throw err;
  }

  // 1. Create two overlapping shapes (Paths)
  console.log('Opening Draw tab in Sidebar');
  const drawTab = page.getByRole('button', { name: 'Draw' });
  if (!(await drawTab.isVisible())) {
    console.log('Draw tab not visible, clicking All Tools');
    await page.getByLabel('Toggle All Tools').click();
  }
  await drawTab.click();

  console.log('Selecting Bezier Pen tool in Draw panel');
  const bezierPenBtn = page
    .getByRole('button', { name: 'Bezier Pen' })
    .or(page.getByRole('button', { name: 'Vector Pen' }))
    .first();
  await bezierPenBtn.click();

  const startBtn = page.getByRole('button', { name: /Start Drawing|^Start$/i }).first();
  if (await startBtn.isVisible().catch(() => false)) {
    console.log('Confirming start drawing');
    await startBtn.click();
  }

  const canvasContainer = page.locator('.canvas-container');
  await canvasContainer.waitFor({ state: 'visible' });
  const box = await canvasContainer.boundingBox();
  if (!box) {
    throw new Error('Canvas container box not found');
  }

  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;

  console.log('Drawing first path...');
  await page.mouse.click(startX, startY);
  await page.mouse.click(startX + 100, startY);
  await page.mouse.click(startX + 50, startY + 100);
  await page.mouse.click(startX, startY); // Close

  console.log('Finishing first path');
  const doneBtn = page
    .getByRole('button', { name: /Done & Add Layer|Finish Path|^Done$/i })
    .or(page.getByTitle('Done'))
    .first();
  await expect(doneBtn).toBeVisible({ timeout: 5000 });
  await doneBtn.click();

  await expect
    .poll(async () => {
      return await page.evaluate(() => {
        const s = (window as any).useStore.getState();
        const ab = s.artboards.find((a: any) => a.id === s.activeArtboardId);
        return ab?.layers?.length || 0;
      });
    })
    .toBe(1);

  console.log('Drawing second path...');
  // Re-open Draw panel and re-activate Bezier Pen after finishing path 1
  const bezierPenBtn2 = page.getByRole('button', { name: 'Bezier Pen' }).first();
  if (!(await bezierPenBtn2.isVisible().catch(() => false))) {
    const reopenDrawTab = page.getByRole('button', { name: /^Draw$/i }).first();
    if (await reopenDrawTab.isVisible().catch(() => false)) {
      await reopenDrawTab.click();
    } else {
      await page.getByRole('button', { name: 'More tools' }).click();
      await page.getByRole('menuitem', { name: 'Draw' }).click();
    }
  }
  await expect(bezierPenBtn2).toBeVisible({ timeout: 5000 });
  await bezierPenBtn2.click();
  if (await startBtn.isVisible().catch(() => false)) {
    await startBtn.click();
  }
  await expect(page.getByText('ACTIVE', { exact: true }).first()).toBeVisible({ timeout: 5000 });

  const startX2 = startX + 30;
  const startY2 = startY + 30;
  await page.mouse.click(startX2, startY2);
  await page.mouse.click(startX2 + 100, startY2);
  await page.mouse.click(startX2 + 50, startY2 + 100);
  await page.mouse.click(startX2, startY2);
  await expect(doneBtn).toBeVisible({ timeout: 5000 });
  await doneBtn.click();

  await expect
    .poll(async () => {
      return await page.evaluate(() => {
        const s = (window as any).useStore.getState();
        const ab = s.artboards.find((a: any) => a.id === s.activeArtboardId);
        return ab?.layers?.length || 0;
      });
    })
    .toBe(2);

  // 2. Select both paths
  console.log('Selecting both paths via evaluate (force state)');
  await page.evaluate(() => {
    const s = (window as any).useStore.getState();
    const ab = s.artboards.find((a: any) => a.id === s.activeArtboardId);
    const ids = ab.layers.map((l: any) => l.id);
    s.setSelectedLayerIds(ids);
  });

  // Verify selection
  const appState = await page.evaluate(() => {
    const s = (window as any).useStore.getState();
    const ab = s.artboards.find((a: any) => a.id === s.activeArtboardId);
    return {
      layerCount: ab?.layers?.length || 0,
      selectedCount: s.selectedLayerIds?.length || 0,
      layers: ab?.layers?.map((l: any) => ({ id: l.id, type: l.type })),
    };
  });
  console.log('App State after force selection:', appState);
  expect(appState.selectedCount).toBe(2);

  // 3. Hover over Boolean Union and verify preview
  console.log('Hovering over Boolean Union');
  const unionBtn = page
    .getByRole('button', { name: /^union$/i })
    .or(page.getByTitle('Union', { exact: true }))
    .first();

  await expect(unionBtn).toBeVisible({ timeout: 5000 });
  await expect(unionBtn).toBeEnabled({ timeout: 5000 });
  console.log('Union button found, hovering');
  await unionBtn.hover();

  // Take screenshot of preview
  await page.screenshot({ path: 'test-results/boolean-export/boolean_preview_hover.png' });

  // 4. Perform Boolean Union
  console.log('Performing Boolean Union');
  await unionBtn.click();
  await expect
    .poll(async () => {
      return await page.evaluate(() => {
        const s = (window as any).useStore.getState();
        const ab = s.artboards.find((a: any) => a.id === s.activeArtboardId);
        return ab?.layers?.length || 0;
      });
    })
    .toBe(1);

  await page.screenshot({ path: 'test-results/boolean-export/boolean_result.png' });

  // 5. Trigger Export Modal
  console.log('Triggering Export Modal');
  await page.keyboard.down('Control');
  await page.keyboard.press('e');
  await page.keyboard.up('Control');

  const exportModal = page.locator('[data-testid="export-modal"]');
  try {
    await expect(exportModal).toBeVisible({ timeout: 5000 });

    // Change format to JPEG
    console.log('Changing format to JPEG');
    await page.locator('[data-testid="export-jpeg-btn"]').click();

    // Adjust quality slider
    console.log('Adjusting quality slider');
    const qualitySlider = page.locator('[data-testid="export-quality-slider"]');
    await qualitySlider.fill('80');

    // 6. Perform Export
    console.log('Clicking Download');
    const downloadBtn = page.locator('[data-testid="download-btn"]');

    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 10000 }).catch(() => null),
      downloadBtn.click(),
    ]);

    if (download) {
      console.log('Download started:', download.suggestedFilename());
    } else {
      console.log('Download event not caught, checking for errors');
    }
  } catch (e) {
    console.warn('Export modal not visible or failed');
    await page.screenshot({ path: 'test-results/boolean-export/export_failed.png' });
  }

  await page.screenshot({ path: 'test-results/boolean-export/post_export.png' });

  // Check if the fallback error is visible
  const errorMsg = page.locator('text=An unexpected error occurred');
  const isErrorVisible = await errorMsg.isVisible();
  if (isErrorVisible) {
    console.error('CRITICAL: "An unexpected error occurred" visible after export');
    const crashAfter = await page.evaluate(() => localStorage.getItem('kreathief_crash'));
    if (crashAfter) {
      console.error('CRASH DETAILS:', JSON.parse(crashAfter));
    }
  } else {
    console.log('No visible error after export');
  }

  console.log('Exploration complete');
});
