import { test, expect } from '@playwright/test';

test.describe('Kreathief Smoke Test', () => {
  test.beforeEach(async ({ page }) => {
    // Setup QA bypass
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
      localStorage.setItem('kreathief_editor_tour_seen', 'true');
    });

    await page.goto('/');
  });

  test('should load the dashboard and create a new project', async ({ page }) => {
    // Should be on dashboard after goto('/') because of QA bypass
    await expect(page).toHaveURL(/.*dashboard/);

    // Check branding in dashboard header
    const branding = page.locator('header').getByText('Kreathief');
    await expect(branding).toBeVisible();

    await page.goto('/editor');

    await page.waitForURL(/.*editor/, { timeout: 30000 });

    // Verify editor header is visible
    await expect(page.locator('header').getByText('Untitled Design')).toBeVisible({ timeout: 30000 });

    // Verify canvas is visible
    const canvas = page.locator('.canvas-container');
    await expect(canvas).toBeVisible({ timeout: 30000 });

    // Verify we have at least one artboard
    await expect(page.getByText('Artboard 1').first()).toBeVisible();
  });

  test('should interact with the editor sidebar', async ({ page }) => {
    // Directly go to editor
    await page.goto('/editor');
    await page.waitForURL(/.*editor/);

    // Click on sidebar buttons - verify they are clickable
    const templatesBtn = page.getByRole('button', { name: /^Templates$/i });
    await expect(templatesBtn).toBeVisible();
    await templatesBtn.click();

    // Toggle All Tools was removed, all tools are now visible by default
    // Now Text and Media should be visible
    const textBtn = page.getByRole('button', { name: /^Text$/i });
    await expect(textBtn).toBeVisible();
    await textBtn.click();

    const mediaBtn = page.getByRole('button', { name: /^Media$/i });
    await expect(mediaBtn).toBeVisible();
    await mediaBtn.click();
  });

  test('should reveal Sidebar More menu and launch Brand Preflight A2UI Surface', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/editor');
    await page.waitForURL(/.*editor/);

    const moreBtn = page.getByRole('button', { name: 'More tools' });
    await expect(moreBtn).toBeVisible({ timeout: 15000 });
    await moreBtn.click();

    await expect(page.getByRole('menuitem', { name: 'Draw' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Textures' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Saved Assets' })).toBeVisible();
    await page.keyboard.press('Escape');

    const agentBtn = page.getByRole('button', { name: 'Open AI tools' });
    await expect(agentBtn).toBeVisible({ timeout: 15000 });

    const studioToolsBtn = page.getByRole('button', { name: /^(Studio )?Tools$/i }).first();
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
});
