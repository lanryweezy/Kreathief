import { test, expect } from '@playwright/test';

/**
 * Generates a tiny valid silent WAV buffer (0.25s mono 8kHz PCM) so Web Audio decodeAudioData
 * succeeds cleanly inside headless & headed Chromium without external CDN dependencies.
 */
function createTinySilentWavBuffer(): Buffer {
  const sampleRate = 8000;
  const numSamples = 2000;
  const byteRate = sampleRate * 2;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  return buf;
}

const QA_SESSION_INIT = () => {
  const userSession = JSON.stringify({
    id: 'qa-multimodal-user',
    email: 'qa@kreathief.app',
    name: 'QA Director',
    avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=qa-director',
    plan: 'pro',
    credits: 500,
  });
  window.localStorage.setItem('kreathief_guest_session', userSession);
  window.localStorage.setItem('kreathief_qa_session', userSession);
  window.localStorage.setItem('kreathief_onboarding_seen', 'true');
  window.localStorage.setItem('kreathief_onboarding_seen_v2', 'true');
  window.localStorage.setItem('kreathief_editor_tour_seen', 'true');
  window.localStorage.setItem('kreathief_export_format', 'mp4');
};

test.describe('Task 20: Multimodal All-in-One Studio E2E QA', () => {
  test('Desktop: Voiceover, Whisper Captions Timeline, Flyer-to-Reel, Cinema Rigs, Talking Presenter, Music/SFX & Upscaler with zero console errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore expected third-party font/analytics network noise if offline
        if (!/fonts\.googleapis|vercel-analytics|sentry/i.test(text)) {
          consoleErrors.push(text);
        }
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.addInitScript(QA_SESSION_INIT);

    const silentWav = createTinySilentWavBuffer();

    // Serve local deterministic silent WAV for mocked audio URLs
    await page.route('**/__qa_mock_audio__/*.wav', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        body: silentWav,
      });
    });

    // Mock /api/fal deterministically across TTS, Whisper, Stable Audio, MMAudio
    await page.route('**/api/fal', async (route) => {
      const postData = route.request().postDataJSON() as Record<string, unknown>;
      const endpoint = String(postData?.endpoint || '');
      const queueModel = String(postData?.queueModel || '');
      const target = endpoint || queueModel;

      if (target.includes('whisper')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'X-Credits-Remaining': '499' },
          body: JSON.stringify({
            text: 'Step into Night of Fire this Friday in Lagos',
            chunks: [
              { text: 'Step', timestamp: [0.0, 0.35] },
              { text: 'into', timestamp: [0.35, 0.7] },
              { text: 'Night', timestamp: [0.7, 1.1] },
              { text: 'of', timestamp: [1.1, 1.35] },
              { text: 'Fire', timestamp: [1.35, 1.8] },
              { text: 'Lagos', timestamp: [1.8, 2.4] },
            ],
          }),
        });
        return;
      }

      if (target.includes('stable-audio-25')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'X-Credits-Remaining': '494' },
          body: JSON.stringify({
            audio_file: { url: 'http://localhost:5173/__qa_mock_audio__/afrobeats-beat.wav' },
          }),
        });
        return;
      }

      if (target.includes('mmaudio-v2')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'X-Credits-Remaining': '489' },
          body: JSON.stringify({
            audio_file: { url: 'http://localhost:5173/__qa_mock_audio__/whooshes-sfx.wav' },
          }),
        });
        return;
      }

      // Default TTS voiceover (MiniMax / ElevenLabs / Kokoro)
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'X-Credits-Remaining': '498' },
        body: JSON.stringify({
          audio: { url: 'http://localhost:5173/__qa_mock_audio__/voiceover.wav' },
        }),
      });
    });

    // Mock /api/openrouter for fast script drafting
    await page.route('**/api/openrouter', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [{ message: { content: 'Step into Night of Fire this Friday in Lagos. Save your seat today.' } }],
        }),
      });
    });

    await page.goto('/editor');
    await page.waitForURL(/.*editor/, { timeout: 30000 });
    await expect(page.locator('.canvas-container')).toBeVisible({ timeout: 30000 });

    // Open Motion Studio sidebar tab
    const motionTabBtn = page.getByRole('button', { name: /^Motion$/i });
    await expect(motionTabBtn).toBeVisible();
    await motionTabBtn.click();

    // 1. Verify Voiceover Studio UI & generate synced voiceover onto Timeline
    const voSection = page.getByTestId('ai-voiceover-studio');
    await voSection.scrollIntoViewIfNeeded();
    await expect(voSection).toBeVisible();
    await page.locator('#voiceover-script-input').fill('Step into Night of Fire this Friday in Lagos.');
    await page.getByTestId('generate-voiceover-btn').click();

    // Voiceover waveform track row should appear on the docked Motion Timeline
    await expect(page.getByTestId('motion-voiceover-track-row')).toBeVisible({ timeout: 15000 });

    // 2. Verify Whisper Auto-Captions timeline rendering
    const whisperSection = page.getByTestId('whisper-captions-section');
    await whisperSection.scrollIntoViewIfNeeded();
    await expect(whisperSection).toBeVisible();
    await page.getByTestId('generate-whisper-captions-btn').click();
    await expect(page.getByTestId('active-captions-controls')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('motion-caption-track-row')).toBeVisible({ timeout: 15000 });

    // 3. Verify 1-Click Flyer-to-9:16 Reel
    const reelSection = page.getByTestId('flyer-to-reel-section');
    await reelSection.scrollIntoViewIfNeeded();
    await expect(reelSection).toBeVisible();
    await page.getByTestId('turn-flyer-into-reel-btn').click();
    await expect(page.getByText(/9:16 Reel/i).first()).toBeVisible({ timeout: 15000 });

    // 4. Verify Cinema Rig & Optical Lens presets in Animate Between Artboards
    const bridgeSection = page.getByTestId('artboard-bridge-section');
    await bridgeSection.scrollIntoViewIfNeeded();
    await expect(bridgeSection).toBeVisible();
    const rigSelect = page.locator('#bridge-camera-rig');
    await expect(rigSelect).toBeVisible();
    await rigSelect.selectOption('crash-zoom');
    await expect(rigSelect).toHaveValue('crash-zoom');
    const lensSelect = page.locator('#bridge-optical-lens');
    await lensSelect.selectOption('anamorphic-35mm');
    await expect(lensSelect).toHaveValue('anamorphic-35mm');

    // 5. Verify Talking Presenter PiP + 1-click 3D Gold Photo Frame auto-clip detection
    const presenterSection = page.getByTestId('talking-presenter-section');
    await presenterSection.scrollIntoViewIfNeeded();
    await expect(presenterSection).toBeVisible();
    await page.getByTestId('presenter-persona-dj').click();
    await expect(page.getByTestId('presenter-auto-script-btn')).toContainText('Auto-Write for DJ');
    await page.getByTestId('presenter-persona-pastor').click();
    await page.getByTestId('add-3d-frame-gold-minister-ring').click();
    await expect(page.getByTestId('detected-3d-frame-badge')).toContainText('1 Frame Found');

    // 6. Verify 1-Click Video Dubbing language switcher (EN / Pidgin / FR / ES / AR)
    const dubSection = page.getByTestId('video-dub-section');
    await dubSection.scrollIntoViewIfNeeded();
    await expect(dubSection).toBeVisible();
    await page.getByTestId('dub-lang-pcm').click();
    await expect(page.getByTestId('run-video-dub-btn')).toContainText('Dub Video to Pidgin');
    await page.getByTestId('dub-lang-ar').click();
    await expect(page.getByTestId('run-video-dub-btn')).toContainText('Dub Video to Arabic');

    // 7. Verify Music (Stable Audio 2.5) & Auto-SFX (MMAudio v2) track controls
    const soundtrackSection = page.getByTestId('soundtrack-sfx-section');
    await soundtrackSection.scrollIntoViewIfNeeded();
    await expect(soundtrackSection).toBeVisible();
    await page.getByTestId('music-preset-afrobeats').click();
    await page.getByTestId('generate-ai-music-btn').click();
    await expect(page.getByRole('button', { name: /^Play$/i }).first()).toBeVisible({ timeout: 15000 });

    await page.getByTestId('soundtrack-tab-sfx').click();
    await page.getByTestId('sfx-preset-whooshes-hits').click();
    await expect(page.getByTestId('generate-auto-sfx-btn')).toBeVisible();

    // 8. Verify ExportModal AI Video Upscale toggle + 15 cr credit preview
    const exportBtn = page.getByTestId('motion-export-mp4-btn');
    await exportBtn.scrollIntoViewIfNeeded();
    await exportBtn.click();

    await expect(page.getByTestId('export-ai-video-upscale-card')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('export-video-upscale-cost-badge')).toContainText('15 cr');
    await page.getByLabel('Toggle AI Upscale to 1080p or 4K').click();
    await page.getByTestId('export-upscale-target-4k').click();
    await expect(page.getByTestId('export-video-upscale-preview')).toContainText('2160 x 3840 (4K)');
    await expect(page.getByTestId('download-btn')).toContainText('Download 4K MP4 (15 cr)');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Mobile 360x800: Dashboard and Editor load cleanly with zero horizontal overflow and zero console errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!/fonts\.googleapis|vercel-analytics|sentry/i.test(text)) {
          consoleErrors.push(text);
        }
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript(QA_SESSION_INIT);

    // Check Dashboard at 360x800
    await page.goto('/dashboard');
    await expect(page.locator('header')).toBeVisible({ timeout: 25000 });
    const dashOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(dashOverflow).toBeLessThanOrEqual(4);

    // Check Editor at 360x800
    await page.goto('/editor');
    await page.waitForURL(/.*editor/, { timeout: 25000 });
    await expect(page.locator('.canvas-container')).toBeVisible({ timeout: 25000 });
    const editorOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(editorOverflow).toBeLessThanOrEqual(4);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
