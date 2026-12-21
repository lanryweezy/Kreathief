import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const RECORDINGS_DIR = path.resolve(process.cwd(), 'marketing/linkedin-2027/media/recordings');
const SCREENSHOTS_DIR = path.join(RECORDINGS_DIR, 'screenshots');

test.beforeAll(() => {
  fs.mkdirSync(RECORDINGS_DIR, { recursive: true });
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
});

async function seedQaSession(page: Page) {
  await page.addInitScript(() => {
    const userSession = JSON.stringify({
      id: 'qa-user',
      email: 'qa@kreathief.app',
      name: 'QA Engineer',
      avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=qa',
      plan: 'pro',
    });
    window.localStorage.setItem('kreathief_guest_session', userSession);
    window.localStorage.setItem('kreathief_qa_session', userSession);
    window.localStorage.setItem('kreathief_onboarding_seen', 'true');
    window.localStorage.setItem('kreathief_onboarding_seen_v2', 'true');
    window.localStorage.setItem('kreathief_editor_tour_seen', 'true');
  });
}

async function saveRecording(page: Page, name: string) {
  const video = page.video();
  await page.close();
  if (video) {
    const src = await video.path();
    const dest = path.join(RECORDINGS_DIR, `${name}.webm`);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
    }
  }
}

test.describe('Kreathief Full GUI Feature Test & Video Recording Suite', () => {
  test('01 - Landing Page & Free Tools Directory', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: RECORDINGS_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText(/kreathief/i, { timeout: 45000 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '01_landing.png') });

    // Scroll smoothly through landing page sections
    await page.evaluate(() => window.scrollBy({ top: 750, behavior: 'smooth' }));
    await page.waitForTimeout(900);

    // Visit Free Tools directory
    await page.goto('/tools', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
    await expect(page.locator('body')).toContainText(/Safe-Zone/i);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '02_free_tools.png') });

    // Click interactive safe-zone tab if present
    const igTab = page.getByRole('button', { name: /4:5|Instagram|Church/i }).first();
    if (await igTab.isVisible().catch(() => false)) {
      await igTab.click();
      await page.waitForTimeout(700);
    }

    expect(errors).toEqual([]);
    await saveRecording(page, '01_landing_and_free_tools');
    await context.close();
  });

  test('02 - Dashboard & Artboard Core Controls', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: RECORDINGS_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedQaSession(page);

    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '03_dashboard.png') });

    // Verify removed Custom Size cards and header "New Design" stay absent
    await expect(page.getByText('Roll-up Banner')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^New Design$/i })).toHaveCount(0);

    // Navigate to Studio Editor
    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-artboard-content]', { timeout: 45000 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '04_editor_canvas.png') });

    // Test enlarged Artboard Duplicate & Add controls if visible
    const dupBtn = page
      .locator('button[title*="Duplicate Artboard"], button[aria-label*="Duplicate Artboard"]')
      .first();
    if (await dupBtn.isVisible().catch(() => false)) {
      await dupBtn.click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '05_artboard_duplicated.png') });
    }

    expect(errors).toEqual([]);
    await saveRecording(page, '02_dashboard_and_editor_core');
    await context.close();
  });

  test('03 - Elements 3D Cutouts, Text & Layers Panel', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: RECORDINGS_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedQaSession(page);

    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-artboard-content]', { timeout: 25000 });
    await page.waitForTimeout(800);

    // Open Elements panel
    const elementsTab = page.getByRole('button', { name: /elements/i }).first();
    if (await elementsTab.isVisible().catch(() => false)) {
      await elementsTab.click();
      await page.waitForTimeout(900);
      const searchInput = page.locator('input[placeholder*="Search"], input[type="search"]').first();
      if (await searchInput.isVisible().catch(() => false)) {
        await searchInput.fill('tomato');
        await page.waitForTimeout(1000);
      }
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '06_elements_3d_cutouts.png') });
    }

    // Open Text panel and add heading
    const textTab = page.getByRole('button', { name: /^text$/i }).first();
    if (await textTab.isVisible().catch(() => false)) {
      await textTab.click();
      await page.waitForTimeout(700);
      const addHeading = page.getByRole('button', { name: /add a heading|heading/i }).first();
      if (await addHeading.isVisible().catch(() => false)) {
        await addHeading.click();
        await page.waitForTimeout(800);
      }
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '07_text_added.png') });
    }

    // Open Layers panel
    const layersTab = page.getByRole('button', { name: /layers/i }).first();
    if (await layersTab.isVisible().catch(() => false)) {
      await layersTab.click();
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '08_layers_panel.png') });
    }

    expect(errors).toEqual([]);
    await saveRecording(page, '03_elements_3d_cutouts_text_layers');
    await context.close();
  });

  test('04 - Templates, Weekly Church Pack, Brand & Mockups', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: RECORDINGS_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedQaSession(page);

    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-artboard-content]', { timeout: 25000 });
    await page.waitForTimeout(700);

    // Open Templates panel + Weekly Church Pack modal
    const templatesTab = page.getByRole('button', { name: /templates/i }).first();
    if (await templatesTab.isVisible().catch(() => false)) {
      await templatesTab.click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '09_templates_panel.png') });

      const churchPackBtn = page.getByRole('button', { name: /Weekly Church Pack/i }).first();
      if (await churchPackBtn.isVisible().catch(() => false)) {
        await churchPackBtn.click();
        await page.waitForTimeout(900);
        await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '10_weekly_church_pack_modal.png') });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
      }
    }

    // Open Brand panel
    const brandTab = page.getByRole('button', { name: /brand/i }).first();
    if (await brandTab.isVisible().catch(() => false)) {
      await brandTab.click();
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '11_brand_panel.png') });
    }

    // Open Mockups panel
    const mockupsTab = page.getByRole('button', { name: /mockup/i }).first();
    if (await mockupsTab.isVisible().catch(() => false)) {
      await mockupsTab.click();
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '12_mockups_panel.png') });
    }

    expect(errors).toEqual([]);
    await saveRecording(page, '04_templates_church_pack_and_brand');
    await context.close();
  });

  test('05 - Motion Timeline, Draw/Pen Tool & AI Assistant', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: RECORDINGS_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedQaSession(page);

    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-artboard-content]', { timeout: 25000 });
    await page.waitForTimeout(700);

    // Open Draw / Pen panel
    const drawTab = page.getByRole('button', { name: /draw|pen/i }).first();
    if (await drawTab.isVisible().catch(() => false)) {
      await drawTab.click();
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '13_draw_pen_panel.png') });
    }

    // Open Motion panel / Timeline
    const motionTab = page.getByRole('button', { name: /motion|animate/i }).first();
    if (await motionTab.isVisible().catch(() => false)) {
      await motionTab.click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '14_motion_panel.png') });
    }

    // Open AI Assistant panel
    const aiTab = page.getByRole('button', { name: /assistant|ai director|magic/i }).first();
    if (await aiTab.isVisible().catch(() => false)) {
      await aiTab.click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '15_ai_assistant_panel.png') });
    }

    expect(errors).toEqual([]);
    await saveRecording(page, '05_motion_pen_and_ai_assistant');
    await context.close();
  });

  test('06 - Node Graph Workspace & WYSIWYG Export Modal', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: RECORDINGS_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedQaSession(page);

    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-artboard-content]', { timeout: 25000 });
    await page.waitForTimeout(700);

    // Toggle Node Graph if button is visible
    const nodeToggle = page.getByRole('button', { name: /node graph|nodes/i }).first();
    if (await nodeToggle.isVisible().catch(() => false)) {
      await nodeToggle.click();
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '16_node_graph_workspace.png') });
      // Toggle back to canvas
      await nodeToggle.click();
      await page.waitForTimeout(900);
    }

    // Seed visible layer & open Export Modal to record True-Buffer WYSIWYG Preview + PNG Download
    await page.evaluate(() => {
      const store = (window as any).__KREATHIEF_STORE__ || null;
      if (!store) {
        return;
      }
      const state = store.getState();
      const abId = state.activeArtboardId || state.artboards[0]?.id;
      if (!abId) {
        return;
      }
      state.updateArtboard?.(abId, {
        backgroundColor: 'linear-gradient(135deg, #0f172a 0%, #3b0764 100%)',
      });
      state.addTextLayer?.({
        name: 'Demo Headline',
        text: 'KREATHIEF 2027',
        x: 120,
        y: 340,
        width: 520,
        fontSize: 64,
        fontWeight: '800',
        fontFamily: 'Montserrat',
        color: '#f8fafc',
      });
    });
    await page.waitForTimeout(700);

    const exportBtn = page.getByRole('button', { name: /export/i }).first();
    await exportBtn.click();
    await expect(page.getByTestId('export-true-buffer-preview')).toBeVisible({ timeout: 12000 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '17_export_modal_wysiwyg.png') });

    const downloadPromise = page.waitForEvent('download', { timeout: 20000 });
    await page
      .getByRole('button', { name: /export png|download/i })
      .last()
      .click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.png$/i);
    await page.waitForTimeout(600);

    expect(errors).toEqual([]);
    await saveRecording(page, '06_node_graph_and_wysiwyg_export');
    await context.close();
  });
});
