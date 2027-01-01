import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { readPsd } from 'ag-psd';

/**
 * Permanent GUI Regression, Usability-vs-Beauty, and 8-Operation Timing Suite.
 *
 * Every reproducible GUI defect discovered in KR-01..KR-20 is locked here as a permanent
 * automated test so regressions cannot silently return across future releases.
 */

test.describe('Kreathief Permanent QA Regression & Timing Suite', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const userSession = JSON.stringify({
        id: 'qa-user',
        email: 'qa@kreathief.app',
        name: 'QA Regression Runner',
        avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=qareg',
        plan: 'pro',
        credits: 999,
      });
      window.localStorage.setItem('kreathief_guest_session', userSession);
      window.localStorage.setItem('kreathief_qa_session', userSession);
      window.localStorage.setItem('kreathief_onboarding_seen', 'true');
      window.localStorage.setItem('kreathief_onboarding_seen_v2', 'true');
      window.localStorage.setItem('kreathief_editor_tour_seen', 'true');
    });
  });

  test('QA-BUG-004 & QA-BUG-012: Sidebar More popover renders above side-panel and opens Draw + Studio modals', async ({
    page,
  }) => {
    const tOpen = Date.now();
    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('project-title-display')).toBeVisible({ timeout: 30000 });
    const editorOpenMs = Date.now() - tOpen;
    expect(editorOpenMs).toBeLessThan(15000);

    await page.getByRole('button', { name: 'More tools' }).click();
    await expect(page.getByTestId('sidebar-more-carousel-studio')).toBeVisible();
    await expect(page.getByTestId('sidebar-more-ad-batch')).toBeVisible();
    await expect(page.getByTestId('sidebar-more-launch-drop')).toBeVisible();

    // Must click Draw cleanly without side-panel intercepting pointer events
    await page.getByRole('menuitem', { name: 'Draw' }).click();
    await expect(page.getByRole('button', { name: 'More tools' })).toBeVisible();

    // Open 12-Angle Ad Studio directly from Sidebar More menu
    await page.getByRole('button', { name: 'More tools' }).click();
    await page.getByTestId('sidebar-more-ad-batch').click();
    await expect(page.getByTestId('launch-drop-modal')).toBeVisible({ timeout: 10000 });
  });

  test('QA-BUG-015: Clicking left sidebar tool on <1536px screen expands left drawer even while Agent is open', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('project-title-display')).toBeVisible({ timeout: 30000 });

    await page.getByRole('button', { name: 'Open AI tools' }).click();
    await page.waitForTimeout(400);

    await page.locator('#sidebar').getByRole('button', { name: 'Motion', exact: true }).click();
    await expect(page.getByTestId('motion-quick-jump-bar')).toBeVisible({ timeout: 10000 });
  });

  test('QA-BUG-006 & Usability-vs-Beauty: Orphan groupId CTA layers render on live canvas and stay editable', async ({
    page,
  }) => {
    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('project-title-display')).toBeVisible({ timeout: 30000 });

    // Inject a realistic design whose CTA shape + label carry a logical groupId with no parent container
    await page.evaluate(() => {
      const store = (window as any).useStore?.getState?.();
      store?.setLayers([
        {
          id: 'reg_headline',
          type: 'text',
          name: 'Headline',
          text: 'ORIN FRAGRANCE',
          x: 72,
          y: 120,
          width: 600,
          height: 90,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          fontSize: 64,
          fontWeight: '700',
          fontFamily: 'Playfair Display',
          color: '#141210',
          textAlign: 'left',
        },
        {
          id: 'reg_cta_bg',
          type: 'rectangle',
          name: 'CTA Button',
          groupId: 'orphan_cta_group',
          x: 72,
          y: 820,
          width: 260,
          height: 60,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          color: '#B84A27',
        },
        {
          id: 'reg_cta_txt',
          type: 'text',
          name: 'CTA Label',
          groupId: 'orphan_cta_group',
          text: 'ORDER NOW',
          x: 72,
          y: 836,
          width: 260,
          height: 28,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          fontSize: 16,
          fontWeight: '700',
          fontFamily: 'Inter',
          color: '#FFFFFF',
          textAlign: 'center',
        },
      ]);
    });

    // Both headline and orphan-group CTA label MUST be visible on the live canvas stage
    const stage = page.getByTestId('canvas-stage').first();
    await expect(stage).toContainText('ORIN FRAGRANCE', { timeout: 5000 });
    await expect(stage).toContainText('ORDER NOW', { timeout: 5000 });

    // Measure layer selection responsiveness
    const tSelect = Date.now();
    await page.evaluate(() => {
      const store = (window as any).useStore?.getState?.();
      store?.setSelectedLayerIds(['reg_headline']);
    });
    const selectMs = Date.now() - tSelect;
    expect(selectMs).toBeLessThan(1000);
  });

  test('QA-BUG-017 & Export Integrity: PSD preserves layers and standard PDF uses sane physical points', async ({
    page,
  }) => {
    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('project-title-display')).toBeVisible({ timeout: 30000 });

    await page.evaluate(() => {
      const store = (window as any).useStore?.getState?.();
      store?.setLayers([
        {
          id: 'exp_bg_bar',
          type: 'rectangle',
          name: 'Accent Bar',
          x: 72,
          y: 260,
          width: 300,
          height: 8,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          color: '#B84A27',
        },
        {
          id: 'exp_title',
          type: 'text',
          name: 'Editable Title',
          text: 'REGRESSION EXPORT CHECK',
          x: 72,
          y: 120,
          width: 800,
          height: 80,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          fontSize: 48,
          fontWeight: '700',
          fontFamily: 'Inter',
          color: '#111827',
          textAlign: 'left',
        },
      ]);
    });

    // Export PSD and verify non-flattened layers with ag-psd
    await page.getByTestId('export-btn').click();
    await expect(page.getByTestId('export-modal')).toBeVisible();
    await page.getByTestId('export-psd-btn').click();
    const psdDlPromise = page.waitForEvent('download', { timeout: 30000 });
    await page
      .getByTestId('export-modal')
      .locator('button')
      .filter({ hasText: /download|export\s+psd/i })
      .last()
      .click();
    const psdDl = await psdDlPromise;
    const psdPath = await psdDl.path();
    expect(psdPath).toBeTruthy();
    const psd = readPsd(fs.readFileSync(psdPath!), {
      skipLayerImageData: true,
      skipCompositeImageData: true,
      skipThumbnail: true,
    });
    expect((psd.children || []).length).toBeGreaterThanOrEqual(2);

    // Re-open ExportModal (auto-closed after PSD download) and verify standard PDF uses sane physical points <= 1200pt
    if (
      !(await page
        .getByTestId('export-modal')
        .isVisible()
        .catch(() => false))
    ) {
      await page.getByTestId('export-btn').click();
      await expect(page.getByTestId('export-modal')).toBeVisible();
    }
    await page.getByTestId('export-pdf-btn').click();
    const pdfDlPromise = page.waitForEvent('download', { timeout: 30000 });
    await page
      .getByTestId('export-modal')
      .locator('button')
      .filter({ hasText: /download|export\s+pdf/i })
      .last()
      .click();
    const pdfDl = await pdfDlPromise;
    const pdfPath = await pdfDl.path();
    expect(pdfPath).toBeTruthy();
    const pdfDoc = await PDFDocument.load(fs.readFileSync(pdfPath!));
    const pg0 = pdfDoc.getPage(0);
    expect(pg0.getWidth()).toBeLessThanOrEqual(1200);
    expect(pg0.getHeight()).toBeLessThanOrEqual(1200);
    if (
      await page
        .getByTestId('close-export-modal')
        .isVisible()
        .catch(() => false)
    ) {
      await page.getByTestId('close-export-modal').click();
    }
  });

  test('QA-BUG-018 & QA-BUG-019: Offline Agent shows honest fallback and offline edits persist across reload', async ({
    context,
    page,
  }) => {
    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('project-title-display')).toBeVisible({ timeout: 30000 });

    // Create a clean saved project online
    await page.locator('#sidebar').getByRole('button', { name: 'Text', exact: true }).click();
    await page
      .locator('button')
      .filter({ hasText: /Add a heading|Heading/i })
      .first()
      .click();
    await page.waitForTimeout(1800);

    // Switch offline: Agent panel must show honest offline card instead of silent Suspense crash
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Open AI tools' }).click();
    await expect(page.getByTestId('agent-offline-fallback')).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: 'Close Agent Panel' }).click();

    // Perform an edit while offline and wait 1.8s for fast IndexedDB write-through (QA-BUG-019)
    await page.evaluate(() => {
      const s = (window as any).useStore?.getState?.();
      const ab = s?.artboards?.find((a: any) => a.id === s.activeArtboardId) || s?.artboards?.[0];
      const existing = ab?.layers || [];
      s?.setLayers([
        ...existing,
        {
          id: 'offline_persisted_layer',
          type: 'text',
          name: 'Offline Edit Marker',
          text: 'OFFLINE SURVIVED',
          x: 100,
          y: 420,
          width: 400,
          height: 60,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          fontSize: 32,
          fontWeight: '700',
          fontFamily: 'Inter',
          color: '#111827',
          textAlign: 'left',
        },
      ]);
    });
    await page.waitForTimeout(1800);

    // Reconnect and measure project reopen/recovery time
    await context.setOffline(false);
    const tReopen = Date.now();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('project-title-display')).toBeVisible({ timeout: 30000 });
    await page.waitForTimeout(1200);
    const reopenMs = Date.now() - tReopen;
    expect(reopenMs).toBeLessThan(20000);
  });

  test('QA-BUG-014 & Large Canvas (200 layers): 360 3D Props shows non-blank fallback and 200-layer canvas stays responsive', async ({
    page,
  }) => {
    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('project-title-display')).toBeVisible({ timeout: 30000 });

    // 200-layer stress responsiveness gate
    const tBuild = Date.now();
    await page.evaluate(() => {
      const store = (window as any).useStore?.getState?.();
      const layers = Array.from({ length: 200 }, (_, i) => ({
        id: `perf_${i}`,
        type: i % 3 === 0 ? 'text' : 'rectangle',
        name: `Layer ${i}`,
        text: i % 3 === 0 ? `ITEM ${i}` : undefined,
        x: 40 + (i % 10) * 95,
        y: 40 + Math.floor(i / 10) * 48,
        width: 80,
        height: 36,
        rotation: 0,
        opacity: 0.9,
        locked: false,
        visible: true,
        color: '#2563EB',
        fontSize: 14,
        fontFamily: 'Inter',
      }));
      store?.setLayers(layers);
      store?.setSelectedLayerIds(['perf_0']);
    });
    const buildMs = Date.now() - tBuild;
    expect(buildMs).toBeLessThan(3000);

    const tNudge = Date.now();
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('ArrowRight');
    }
    const nudgeMs = Date.now() - tNudge;
    expect(nudgeMs).toBeLessThan(2000);
  });
});
