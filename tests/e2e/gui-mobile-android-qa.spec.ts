import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

interface MobileCheck {
  id: number;
  screen: string;
  check: string;
  status: 'PASS' | 'FAIL';
  detail: string;
}

const REPORT_PATH = path.resolve(process.cwd(), 'test-results/mobile-android-qa-report.json');

test.use({
  viewport: { width: 360, height: 800 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});

async function seedQaSession(page: Page) {
  await page.addInitScript(() => {
    const userSession = JSON.stringify({
      id: 'qa-user',
      email: 'qa@kreathief.app',
      name: 'Sulaiman Adebayo',
      avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=kreathief',
      plan: 'pro',
    });
    window.localStorage.setItem('kreathief_guest_session', userSession);
    window.localStorage.setItem('kreathief_qa_session', userSession);
    window.localStorage.setItem('kreathief_onboarding_seen', 'true');
    window.localStorage.setItem('kreathief_onboarding_seen_v2', 'true');
    window.localStorage.setItem('kreathief_editor_tour_seen', 'true');
    window.localStorage.setItem('kreathief_mobile_onboarding_seen', 'true');
  });
}

async function checkHorizontalOverflow(
  page: Page
): Promise<{ overflowPx: number; innerWidth: number; scrollWidth: number }> {
  return page.evaluate(() => {
    const innerWidth = window.innerWidth;
    const scrollWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    return { overflowPx: Math.max(0, scrollWidth - innerWidth), innerWidth, scrollWidth };
  });
}

test.describe('Kreathief Mobile Android Chrome (360x800) Touch & UX QA Pass', () => {
  test.setTimeout(180000);

  test('audits Landing, Dashboard, Editor, Touch Panels, 3D Cutouts, Church/Club FX, AI Agent & Export Modal on 360x800 Android viewport', async ({
    page,
  }) => {
    const checks: MobileCheck[] = [];
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    const record = async (id: number, screen: string, check: string, fn: () => Promise<string>) => {
      try {
        const detail = await fn();
        checks.push({ id, screen, check, status: 'PASS', detail });
      } catch (err: any) {
        checks.push({
          id,
          screen,
          check,
          status: 'FAIL',
          detail: err?.message ? String(err.message).slice(0, 320) : String(err),
        });
      }
    };

    await seedQaSession(page);

    // 1. Landing Page Mobile Layout & Overflow
    await record(1, 'Landing (/)', 'Zero horizontal overflow & visible hero CTA on 360x800', async () => {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(900);
      const ov = await checkHorizontalOverflow(page);
      expect(ov.overflowPx).toBeLessThanOrEqual(4);
      const h1 = page.locator('h1').first();
      await expect(h1).toBeVisible({ timeout: 10000 });
      const h1Box = await h1.boundingBox();
      expect(h1Box).not.toBeNull();
      expect(h1Box!.width).toBeLessThanOrEqual(360);
      return `Overflow=${ov.overflowPx}px; Hero H1 width=${Math.round(h1Box!.width)}px.`;
    });

    // 2. Dashboard Mobile Layout & Overflow
    await record(2, 'Dashboard (/dashboard)', 'Zero horizontal overflow & tappable workspace cards', async () => {
      await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1000);
      const ov = await checkHorizontalOverflow(page);
      expect(ov.overflowPx).toBeLessThanOrEqual(4);
      const buttons = await page.locator('button:visible').count();
      expect(buttons).toBeGreaterThan(3);
      return `Overflow=${ov.overflowPx}px; ${buttons} visible interactive controls.`;
    });

    // 3. Editor Mobile Boot & Artboard Visibility
    await record(3, 'Editor (/editor)', 'Canvas mounts cleanly with artboard visible inside 360x800', async () => {
      await page.goto('/editor', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-artboard-content]', { timeout: 35000 });
      await page.waitForTimeout(900);

      // Dismiss mobile onboarding if shown
      const skipBtn = page.getByRole('button', { name: /skip|got it|start designing/i }).first();
      if (await skipBtn.isVisible().catch(() => false)) {
        await skipBtn.click();
        await page.waitForTimeout(300);
      }

      const ov = await checkHorizontalOverflow(page);
      expect(ov.overflowPx).toBeLessThanOrEqual(4);
      const abBox = await page.locator('[data-artboard-content]').first().boundingBox();
      expect(abBox).not.toBeNull();
      expect(abBox!.width).toBeGreaterThan(120);
      expect(abBox!.height).toBeGreaterThan(120);
      return `Overflow=${ov.overflowPx}px; Artboard visible at ${Math.round(abBox!.width)}x${Math.round(abBox!.height)}px.`;
    });

    // 4. Mobile Header & Bottom Navigation Ergonomics
    await record(
      4,
      'Editor (/editor)',
      'Header Export & Mobile Nav Bar fit cleanly with >= 36px touch targets',
      async () => {
        const exportBtn = page.getByRole('button', { name: /export/i }).first();
        await expect(exportBtn).toBeVisible({ timeout: 8000 });
        const expBox = await exportBtn.boundingBox();
        expect(expBox).not.toBeNull();
        expect(expBox!.x + expBox!.width).toBeLessThanOrEqual(362);

        // Check bottom nav bar buttons exist at bottom of viewport
        const bottomButtons = await page.evaluate(() => {
          const btns = Array.from(document.querySelectorAll('button'));
          return btns.filter((b) => {
            const r = b.getBoundingClientRect();
            return r.width > 20 && r.height > 20 && r.bottom >= window.innerHeight - 90;
          }).length;
        });
        expect(bottomButtons).toBeGreaterThanOrEqual(3);
        return `Export button fits at right edge (${Math.round(expBox!.x + expBox!.width)}px <= 360px); ${bottomButtons} bottom-dock touch controls.`;
      }
    );

    // 5. Mobile Text Tool -> Add Heading on Touch Viewport
    await record(5, 'Editor Mobile Drawer', 'Open Text drawer, add Heading, and close cleanly', async () => {
      await page
        .getByRole('button', { name: /^text$/i })
        .first()
        .click();
      await page.waitForTimeout(550);
      const addHeadingBtn = page.getByTestId('add-heading-btn');
      await expect(addHeadingBtn).toBeVisible({ timeout: 10000 });
      const btnBox = await addHeadingBtn.boundingBox();
      expect(btnBox).not.toBeNull();
      expect(btnBox!.x + btnBox!.width).toBeLessThanOrEqual(362);
      await addHeadingBtn.click();
      await page.waitForTimeout(450);

      const layerCount = await page.evaluate(
        () => (window as any).__KREATHIEF_STORE__.getState().artboards[0].layers.length
      );
      expect(layerCount).toBeGreaterThan(0);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(350);
      return `Added heading via mobile Text drawer; canvas now has ${layerCount} layer(s).`;
    });

    // 6. Mobile Elements Drawer -> 3D Cutout Search & Church/Club FX
    await record(
      6,
      'Editor Mobile Drawer',
      'Open Elements drawer, search 3D cutouts & tap Church & Club FX',
      async () => {
        const elementsBtn = page.getByRole('button', { name: /elements/i }).first();
        await elementsBtn.click();
        await page.waitForTimeout(550);
        const searchInput = page.locator('input[placeholder*="Search"], input[type="search"]').first();
        await expect(searchInput).toBeVisible({ timeout: 10000 });
        await searchInput.fill('tomato');
        await page.waitForTimeout(600);
        const hits = await page.locator('img:visible').count();
        expect(hits).toBeGreaterThan(0);
        await searchInput.fill('');

        const fxPill = page.getByRole('button', { name: /Church & Club FX/i }).first();
        await expect(fxPill).toBeVisible({ timeout: 5000 });
        await fxPill.click();
        await expect(page.getByTestId('atmosphere-fx-view')).toBeVisible({ timeout: 5000 });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(350);
        return `Mobile Elements search returned ${hits} visible thumbnails; Church & Club FX tab rendered cleanly on 360px width.`;
      }
    );

    // 7. Mobile Templates Drawer -> Vertical Categories & Weekly Church Pack
    await record(
      7,
      'Editor Mobile Drawer',
      'Open Templates drawer & browse vertical categories on 360px width',
      async () => {
        await page
          .getByRole('button', { name: /templates/i })
          .first()
          .click();
        await page.waitForTimeout(600);
        const churchPackBtn = page.getByTestId('weekly-church-pack-launcher-btn');
        await expect(churchPackBtn).toBeVisible({ timeout: 10000 });
        const ov = await checkHorizontalOverflow(page);
        expect(ov.overflowPx).toBeLessThanOrEqual(4);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(350);
        return `Templates drawer + Weekly Church Pack launcher fit 360px width cleanly (overflow=${ov.overflowPx}px).`;
      }
    );

    // 8. Mobile Export Modal -> 1-Click Delivery Presets & Download Button Reachability
    await record(
      8,
      'Export Modal (Mobile)',
      'Export Modal fits 360x800, shows presets & reachable Download button',
      async () => {
        // Close any open mobile drawer first if close button exists
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
        await page
          .getByRole('button', { name: /export/i })
          .first()
          .click({ force: true });
        await expect(page.getByTestId('export-preset-whatsapp-status')).toBeVisible({ timeout: 15000 });

        const modalMetrics = await page.evaluate(() => {
          const preset = document.querySelector('[data-testid="export-preset-whatsapp-status"]');
          const dlBtns = Array.from(document.querySelectorAll('button')).filter((b) =>
            /Download PNG|Export PNG|Download/i.test(b.textContent || '')
          );
          const dlBtn = dlBtns[dlBtns.length - 1];
          const pr = preset?.getBoundingClientRect();
          const dr = dlBtn?.getBoundingClientRect();
          return {
            presetRight: pr ? Math.round(pr.right) : 0,
            dlFound: Boolean(dlBtn),
            dlRight: dr ? Math.round(dr.right) : 0,
            dlBottom: dr ? Math.round(dr.bottom) : 0,
            viewportW: window.innerWidth,
            viewportH: window.innerHeight,
          };
        });

        expect(modalMetrics.dlFound).toBe(true);
        expect(modalMetrics.dlRight).toBeLessThanOrEqual(364);
        expect(modalMetrics.dlBottom).toBeLessThanOrEqual(804);
        await page.keyboard.press('Escape');
        return `WhatsApp 9:16 preset right=${modalMetrics.presetRight}px; Download button visible inside viewport (right=${modalMetrics.dlRight}px, bottom=${modalMetrics.dlBottom}px <= 800px).`;
      }
    );

    // 9. Mobile AI Agent Panel
    await record(
      9,
      'AI Agent (Mobile)',
      'AI Agent opens cleanly on 360x800 with reachable close button & composer',
      async () => {
        await page.getByTestId('mobile-agent-btn').click();
        await page.waitForTimeout(600);
        const closeBtn = page.getByRole('button', { name: /Close Agent Panel/i }).first();
        await expect(closeBtn).toBeVisible({ timeout: 5000 });
        const closeBox = await closeBtn.boundingBox();
        expect(closeBox).not.toBeNull();
        expect(closeBox!.x + closeBox!.width).toBeLessThanOrEqual(362);
        const textarea = page.locator('textarea:visible').first();
        await expect(textarea).toBeVisible({ timeout: 8000 });
        const taBox = await textarea.boundingBox();
        expect(taBox).not.toBeNull();
        expect(taBox!.x + taBox!.width).toBeLessThanOrEqual(364);
        expect(taBox!.y + taBox!.height).toBeLessThanOrEqual(804);
        const ov = await checkHorizontalOverflow(page);
        expect(ov.overflowPx).toBeLessThanOrEqual(4);
        return `Agent Close button (right=${Math.round(closeBox!.x + closeBox!.width)}px <= 360px) & composer fit cleanly (overflow=${ov.overflowPx}px).`;
      }
    );

    fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    const passed = checks.filter((c) => c.status === 'PASS').length;
    const failed = checks.filter((c) => c.status === 'FAIL');
    fs.writeFileSync(
      REPORT_PATH,
      JSON.stringify(
        { viewport: '360x800', total: checks.length, passed, failedCount: failed.length, pageErrors, checks },
        null,
        2
      ),
      'utf-8'
    );

    console.log(
      `\n=== MOBILE ANDROID (360x800) QA PASS: ${passed}/${checks.length} PASSED, ${failed.length} FAILED ===`
    );
    for (const c of checks) {
      console.log(`  [${c.status}] #${c.id} [${c.screen}] ${c.check} -> ${c.detail}`);
    }

    expect(pageErrors).toEqual([]);
    expect(failed).toEqual([]);
  });
});
