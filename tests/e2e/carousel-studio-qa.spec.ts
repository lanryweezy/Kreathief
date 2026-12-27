import { test, expect } from '@playwright/test';

const ALLOWED_NON_FATAL = [/fonts\.googleapis|fonts\.gstatic|vercel-analytics|sentry/i, /ResizeObserver loop/i];

function isFatalConsoleError(msg: string): boolean {
  return !ALLOWED_NON_FATAL.some((re) => re.test(msg));
}

const QA_SESSION_INIT = () => {
  const userSession = JSON.stringify({
    id: 'qa-carousel-user',
    email: 'qa@kreathief.app',
    name: 'QA Carousel Director',
    avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=qa-carousel',
    plan: 'pro',
    credits: 500,
  });
  window.localStorage.setItem('kreathief_guest_session', userSession);
  window.localStorage.setItem('kreathief_qa_session', userSession);
  window.localStorage.setItem('kreathief_onboarding_seen', 'true');
  window.localStorage.setItem('kreathief_onboarding_seen_v2', 'true');
  window.localStorage.setItem('kreathief_editor_tour_seen', 'true');
};

test.describe('Scroll-Stopping Carousel Studio GUI E2E', () => {
  test('Desktop: Brief -> 3-Option Cover Mixer -> Grain & Airplane Cue -> Arrow-Key Lightbox -> QA -> Apply Editable Slides', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error' && isFatalConsoleError(msg.text())) {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(QA_SESSION_INIT);
    const mockStoryboardJson = JSON.stringify({
      coverOptions: [
        {
          archetype: 'editorial-hero',
          eyebrow: 'VOYAGER ATELIER',
          headline: '6 Cities Too Good To Fly Home From',
          subheadline: 'Sunlit streets, alpine passes, and quiet courtyards curated for your bucket list.',
          heroNumber: '6',
          imagePrompt: 'Sunlit Lisbon coastal tram street at golden hour, no text',
        },
        {
          archetype: 'bold-number-impact',
          eyebrow: 'CURATED ISSUE',
          headline: 'Why Everyone Extends Their Ticket Here',
          subheadline: 'Six stops with unforgettable light, human warmth, and architecture.',
          heroNumber: '6',
          imagePrompt: 'Wide aerial canyon overlook with warm light, no text',
        },
        {
          archetype: 'hemisphere-cards',
          eyebrow: 'INSIDE THIS GUIDE',
          headline: 'Six Places That Change Your Pace',
          subheadline: 'Swipe through coastlines, mountains, deserts, and cedar temples.',
          heroNumber: '6',
          imagePrompt: 'Clean gallery editorial collage backdrop, no text',
        },
      ],
      contentSlides: [
        {
          kicker: '01 PORTUGAL',
          headline: 'Lisbon Golden Hills',
          body: 'Vintage trams climb sunlit tiled alleys while Atlantic breezes cool every terracotta rooftop.',
          environmentTag: 'sunlit coastal terrace',
          imagePrompt: 'Lisbon historic tram sunlit alleyway, no text',
        },
        {
          kicker: '02 JAPAN',
          headline: 'Kyoto Cedar Dawn',
          body: 'Walk quiet maple paths at sunrise before the city wakes up around wooden shrines.',
          environmentTag: 'misty cedar temple path',
          imagePrompt: 'Kyoto cedar temple path morning mist, no text',
        },
        {
          kicker: '03 MOROCCO',
          headline: 'Marrakech Courtyard Gold',
          body: 'Hand-laid zellige tiles and lantern courtyards turn every afternoon tea into theatre.',
          environmentTag: 'warm desert courtyard',
          imagePrompt: 'Marrakech courtyard lantern warm sunlight, no text',
        },
        {
          kicker: '04 SWITZERLAND',
          headline: 'Zermatt Alpine Snow',
          body: 'Crisp glacier air and car-free timber lanes frame snow peaks above pine forests.',
          environmentTag: 'snow-dusted alpine ridge',
          imagePrompt: 'Zermatt alpine snow village crisp daylight, no text',
        },
      ],
      outroSlide: {
        kicker: 'VOYAGER ATELIER',
        headline: 'Which City Gets Your Next Stamp?',
        body: 'Save this list for your next trip and drop your favorite city below.',
        ctaLabel: 'SAVE & SHARE',
        imagePrompt: 'Minimal warm horizon studio light, no text',
      },
    });
    await page.route('**/api/openrouter**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [{ message: { content: mockStoryboardJson } }],
        }),
      });
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="artboard-carousel-studio-btn"]', { timeout: 25000 });

    // Open Carousel Studio directly from the Artboard Workspace Bar
    await page.getByTestId('artboard-carousel-studio-btn').click();
    await expect(page.getByTestId('carousel-studio-modal')).toBeVisible();

    // Enter a goal-driven brief + pasted notes
    await page.getByTestId('carousel-topic-input').fill('6 Dream Cities Ranked By How Hard It Is To Fly Home');
    await page
      .getByTestId('carousel-notes-input')
      .fill('Lisbon: Golden trams climbing sunlit tiled hills.\nKyoto: Quiet cedar temples wrapped in autumn mist.');

    // Build Storyboard + 3 Cover Options
    await page.getByTestId('carousel-build-storyboard-btn').click();
    await expect(page.getByTestId('storyboard-slide-card-1')).toBeVisible({ timeout: 20000 });
    await expect(page.getByTestId('storyboard-slide-card-6')).toBeVisible();

    // Toggle Hemisphere Mini-Cards + lock logo corner + pick Airplane swipe cue + Sharp Grain
    await page.getByTestId('cover-mix-minicards-toggle').check();
    await page.getByTestId('carousel-logo-corner-select').selectOption('top-right');
    await page.getByTestId('carousel-swipe-cue-select').selectOption('airplane');
    await page.getByTestId('carousel-texture-select').selectOption('iso3200Speckle');

    // Open full-screen swipe lightbox and navigate with keyboard arrows
    await page.getByTestId('carousel-open-lightbox-btn').click();
    const lightbox = page.getByTestId('carousel-lightbox');
    await expect(lightbox).toBeVisible();
    await expect(lightbox).toHaveAttribute('aria-label', /slide 1 of 6/i);
    await page.keyboard.press('ArrowRight');
    await expect(lightbox).toHaveAttribute('aria-label', /slide 2 of 6/i);
    await page.keyboard.press('Escape');
    await expect(lightbox).toBeHidden();

    // Run Pre-Publish QA & Fact-Check Gate
    await page.getByTestId('carousel-goto-qa-btn').click();
    await expect(page.getByTestId('carousel-qa-score')).toBeVisible();

    // Apply all 6 slides to editable multi-artboard canvas
    await page.getByTestId('carousel-apply-canvas-final-btn').click();
    await expect(page.getByTestId('carousel-studio-modal')).toBeHidden();

    // Verify all 6 slides appear in the Artboard Workspace Bar
    await expect(page.getByTestId('artboard-workspace-bar')).toContainText('Fit All (6)');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Mobile 360x800: Deep link /editor?tool=carousel opens Carousel Studio cleanly without overflow errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error' && isFatalConsoleError(msg.text())) {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(QA_SESSION_INIT);
    const mockStoryboardJson = JSON.stringify({
      coverOptions: [
        {
          archetype: 'editorial-hero',
          eyebrow: 'VOYAGER ATELIER',
          headline: '6 Cities Too Good To Fly Home From',
          subheadline: 'Sunlit streets, alpine passes, and quiet courtyards curated for your bucket list.',
          heroNumber: '6',
          imagePrompt: 'Sunlit Lisbon coastal tram street at golden hour, no text',
        },
        {
          archetype: 'bold-number-impact',
          eyebrow: 'CURATED ISSUE',
          headline: 'Why Everyone Extends Their Ticket Here',
          subheadline: 'Six stops with unforgettable light, human warmth, and architecture.',
          heroNumber: '6',
          imagePrompt: 'Wide aerial canyon overlook with warm light, no text',
        },
        {
          archetype: 'hemisphere-cards',
          eyebrow: 'INSIDE THIS GUIDE',
          headline: 'Six Places That Change Your Pace',
          subheadline: 'Swipe through coastlines, mountains, deserts, and cedar temples.',
          heroNumber: '6',
          imagePrompt: 'Clean gallery editorial collage backdrop, no text',
        },
      ],
      contentSlides: [
        {
          kicker: '01 PORTUGAL',
          headline: 'Lisbon Golden Hills',
          body: 'Vintage trams climb sunlit tiled alleys while Atlantic breezes cool every terracotta rooftop.',
          environmentTag: 'sunlit coastal terrace',
          imagePrompt: 'Lisbon historic tram sunlit alleyway, no text',
        },
        {
          kicker: '02 JAPAN',
          headline: 'Kyoto Cedar Dawn',
          body: 'Walk quiet maple paths at sunrise before the city wakes up around wooden shrines.',
          environmentTag: 'misty cedar temple path',
          imagePrompt: 'Kyoto cedar temple path morning mist, no text',
        },
        {
          kicker: '03 MOROCCO',
          headline: 'Marrakech Courtyard Gold',
          body: 'Hand-laid zellige tiles and lantern courtyards turn every afternoon tea into theatre.',
          environmentTag: 'warm desert courtyard',
          imagePrompt: 'Marrakech courtyard lantern warm sunlight, no text',
        },
        {
          kicker: '04 SWITZERLAND',
          headline: 'Zermatt Alpine Snow',
          body: 'Crisp glacier air and car-free timber lanes frame snow peaks above pine forests.',
          environmentTag: 'snow-dusted alpine ridge',
          imagePrompt: 'Zermatt alpine snow village crisp daylight, no text',
        },
      ],
      outroSlide: {
        kicker: 'VOYAGER ATELIER',
        headline: 'Which City Gets Your Next Stamp?',
        body: 'Save this list for your next trip and drop your favorite city below.',
        ctaLabel: 'SAVE & SHARE',
        imagePrompt: 'Minimal warm horizon studio light, no text',
      },
    });
    await page.route('**/api/openrouter**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [{ message: { content: mockStoryboardJson } }],
        }),
      });
    });

    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/editor?tool=carousel', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('carousel-studio-modal')).toBeVisible({ timeout: 25000 });
    await page.getByTestId('carousel-build-storyboard-btn').click();
    await expect(page.getByTestId('storyboard-slide-card-1')).toBeVisible({ timeout: 20000 });
    await page.getByTestId('carousel-apply-canvas-btn').click();
    await expect(page.getByTestId('carousel-studio-modal')).toBeHidden();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
