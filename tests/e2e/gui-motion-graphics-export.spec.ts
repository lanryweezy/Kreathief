import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const DOWNLOADS_DIR = 'C:\\Users\\lanry\\Downloads';
const RECORDINGS_DIR = path.resolve(process.cwd(), 'marketing/linkedin-2027/media/recordings');

test.use({
  video: { mode: 'on', size: { width: 1280, height: 720 } },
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
  });
}

async function setupMotionArtboard(
  page: Page,
  config: {
    name: string;
    width: number;
    height: number;
    backgroundColor: string;
    motionSettings: any;
    layers: any[];
  }
) {
  await page.evaluate((cfg) => {
    const store = (window as any).__KREATHIEF_STORE__;
    const s = store.getState();
    while (store.getState().artboards.length > 1) {
      const arr = store.getState().artboards;
      s.deleteArtboard?.(arr[arr.length - 1].id);
    }
    const ab = store.getState().artboards[0];
    s.setActiveArtboard?.(ab.id);
    s.setSelectedLayerIds?.([]);
    s.setIsPlaying?.(false);
    s.setCurrentTime?.(0);
    s.updateArtboard?.(ab.id, {
      name: cfg.name,
      width: cfg.width,
      height: cfg.height,
      backgroundColor: cfg.backgroundColor,
      motionSettings: cfg.motionSettings,
      layers: [],
      textureOverlay: undefined,
    });
  }, config);

  await page.waitForTimeout(250);
  const fitBtn = page.getByRole('button', { name: /fit/i }).first();
  if (await fitBtn.isVisible().catch(() => false)) {
    await fitBtn.click();
  }
  await page.waitForTimeout(200);

  for (const item of config.layers) {
    await page.evaluate((spec) => {
      const s = (window as any).__KREATHIEF_STORE__.getState();
      if (spec.kind === 'shape') {
        s.addShapeLayer?.(spec.shapeType, spec.props);
      } else if (spec.kind === 'image') {
        s.addImageLayer?.(spec.src, spec.name, spec.props);
      } else if (spec.kind === 'text') {
        s.addTextLayer?.(spec.props);
      }
      if (spec.animation) {
        const layers = (window as any).__KREATHIEF_STORE__.getState().artboards[0].layers;
        const last = layers[layers.length - 1];
        if (last) {
          s.updateLayer?.(last.id, { animation: spec.animation });
        }
      }
      s.setSelectedLayerIds?.([]);
    }, item);
    await page.waitForTimeout(90);
  }

  // Wait for fonts & 3D cutouts to decode cleanly
  await page.evaluate(async () => {
    await document.fonts.ready;
    const imgs = Array.from(document.querySelectorAll('[data-artboard-content] img')) as HTMLImageElement[];
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? img.decode?.().catch(() => {})
          : new Promise((res) => {
              img.onload = res;
              img.onerror = res;
            })
      )
    );
  });

  // Live GUI Motion Playback Preview on the Canvas Timeline (1.6s preview)
  await page.evaluate(() => {
    const s = (window as any).__KREATHIEF_STORE__.getState();
    s.setTimelineDuration?.(4);
    s.setCurrentTime?.(0);
    s.setIsPlaying?.(true);
  });
  await page.waitForTimeout(1600);
  await page.evaluate(() => {
    const s = (window as any).__KREATHIEF_STORE__.getState();
    s.setIsPlaying?.(false);
    s.setCurrentTime?.(0);
  });
  await page.waitForTimeout(300);
}

async function exportMotionVideoViaGui(page: Page, outputBaseName: string, durationSec = 4) {
  // Open Export Modal via GUI button
  await page
    .getByRole('button', { name: /export/i })
    .first()
    .click();
  await expect(page.getByTestId('export-mp4-btn')).toBeVisible({ timeout: 12000 });
  await page.waitForTimeout(350);

  // Select MP4 format through GUI
  await page.getByTestId('export-mp4-btn').click();
  await page.waitForTimeout(350);

  // Set duration slider via GUI
  const durSlider = page.getByLabel('Video Duration');
  if (await durSlider.isVisible().catch(() => false)) {
    await durSlider.fill(String(durationSec));
    await page.waitForTimeout(200);
  }

  // Ensure 30 FPS (Standard) selected for crisp reliable export
  const fps30 = page.getByRole('button', { name: /30 FPS/i }).first();
  if (await fps30.isVisible().catch(() => false)) {
    await fps30.click();
    await page.waitForTimeout(200);
  }

  // Trigger real Download MP4 through GUI and save to C:\Users\lanry\Downloads
  const downloadPromise = page.waitForEvent('download', { timeout: 90000 });
  const exportCta = page.getByRole('button', { name: /Download MP4|Export MP4|Download Video|Export Video/i }).last();
  await expect(exportCta).toBeVisible({ timeout: 8000 });
  await exportCta.click();

  const download = await downloadPromise;
  const suggested = download.suggestedFilename() || `${outputBaseName}.mp4`;
  const ext = path.extname(suggested) || '.mp4';
  const destPath = path.join(DOWNLOADS_DIR, `${outputBaseName}${ext}`);
  await download.saveAs(destPath);

  const stat = fs.statSync(destPath);
  expect(stat.size).toBeGreaterThan(20000);
  console.log(`MOTION VIDEO EXPORTED -> ${destPath} (${Math.round(stat.size / 1024)} KB, suggested=${suggested})`);

  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
  return destPath;
}

test.describe('Kreathief Live GUI Motion Graphics Testing & 5-Video Export Suite', () => {
  test.setTimeout(420000);

  test('tests Motion Panel, Live Timeline & downloads 5 show-stopping motion graphic videos to Downloads', async ({
    page,
  }) => {
    fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });
    fs.mkdirSync(RECORDINGS_DIR, { recursive: true });
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await seedQaSession(page);

    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-artboard-content]', { timeout: 35000 });
    await page.waitForTimeout(800);

    // Open Motion Panel first in GUI to test real Motion sidebar controls
    await page
      .getByRole('button', { name: /motion/i })
      .first()
      .click();
    await page.waitForTimeout(700);
    await expect(page.locator('[data-testid="side-panel"]')).toContainText(/motion|camera|overlay|animation/i);

    const exportedFiles: string[] = [];

    // =========================================================================
    // MOTION 1: NIGHT OF FIRE — Church Vigil Reel (Gold Dust + Ken Burns + Mask-Rise)
    // =========================================================================
    await setupMotionArtboard(page, {
      name: 'Night of Fire Motion Reel',
      width: 1080,
      height: 1350,
      backgroundColor: 'radial-gradient(circle at 50% 38%, #4c1d95 0%, #1e0b3b 42%, #070516 100%)',
      motionSettings: {
        camera: 'ken-burns',
        cameraIntensity: 1.0,
        overlay: 'gold-dust',
        overlayIntensity: 1.35,
        bpm: 110,
      },
      layers: [
        {
          kind: 'shape',
          shapeType: 'circle',
          props: {
            name: 'Gold Ring Outer',
            x: 200,
            y: 160,
            width: 680,
            height: 680,
            color: 'transparent',
            stroke: { enabled: true, color: '#fbbf24', width: 1.5 },
            opacity: 0.28,
          },
          animation: {
            type: 'zoom',
            duration: 0.9,
            delay: 0,
            easing: 'expo-out',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 3.0, intensity: 0.5 },
          },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'Luxury Gold Frame',
            x: 48,
            y: 48,
            width: 984,
            height: 1254,
            color: 'transparent',
            cornerRadius: 32,
            stroke: { enabled: true, color: '#fbbf24', width: 2 },
            opacity: 0.45,
          },
          animation: { type: 'fade', duration: 0.6, delay: 0, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'Eyebrow Pill',
            x: 215,
            y: 88,
            width: 650,
            height: 52,
            color: '#fbbf24',
            cornerRadius: 26,
            opacity: 0.16,
            stroke: { enabled: true, color: '#fbbf24', width: 1.5 },
          },
          animation: {
            type: 'slide',
            direction: 'down',
            duration: 0.6,
            delay: 0.1,
            easing: 'spring',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Eyebrow Text',
            text: 'GRACE CATHEDRAL LAGOS PRESENTS',
            x: 215,
            y: 101,
            width: 650,
            fontSize: 22,
            fontWeight: '700',
            fontFamily: 'Montserrat',
            color: '#fde68a',
            textAlign: 'center',
            letterSpacing: 4,
          },
          animation: { type: 'fade', duration: 0.6, delay: 0.15, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-27-fth-angel-wings.webp',
          name: '3D Gold Angel Wings',
          props: { x: 165, y: 175, width: 750, height: 500, opacity: 0.96 },
          animation: {
            type: 'zoom',
            duration: 0.9,
            delay: 0.15,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'float', duration: 2.6, intensity: 0.8 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-27-fth-anointing-oil-flask.webp',
          name: '3D Anointing Flask',
          props: { x: 370, y: 295, width: 340, height: 340 },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.85,
            delay: 0.3,
            easing: 'elastic',
            iterationCount: 1,
            loop: { type: 'float', duration: 2.2, intensity: 1.0 },
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Hero Title',
            text: 'NIGHT OF FIRE',
            x: 70,
            y: 695,
            width: 940,
            fontSize: 104,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#ffffff',
            textAlign: 'center',
            letterSpacing: 3,
            gradient: { enabled: true, startColor: '#fef08a', endColor: '#f59e0b', angle: 90 },
            shadow: { enabled: true, color: 'rgba(0,0,0,0.65)', blur: 28, offsetX: 0, offsetY: 10 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.8,
            delay: 0.45,
            easing: 'back-out',
            iterationCount: 1,
            textKinetic: 'mask-rise',
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Theme Subtitle',
            text: 'SUPERNATURAL BREAKTHROUGH & PROPHETIC VIGIL',
            x: 70,
            y: 822,
            width: 940,
            fontSize: 25,
            fontWeight: '700',
            fontFamily: 'Montserrat',
            color: '#f8fafc',
            textAlign: 'center',
            letterSpacing: 3.5,
          },
          animation: {
            type: 'fade',
            duration: 0.7,
            delay: 0.7,
            easing: 'ease-out',
            iterationCount: 1,
            textKinetic: 'word-pop',
          },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'Info Glass Card',
            x: 88,
            y: 985,
            width: 904,
            height: 196,
            color: '#0b081c',
            cornerRadius: 26,
            opacity: 0.88,
            stroke: { enabled: true, color: '#fbbf24', width: 2 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.75,
            delay: 0.85,
            easing: 'expo-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Date Row',
            text: 'FRIDAY, NOVEMBER 26, 2027   |   10:00 PM WAT',
            x: 110,
            y: 1020,
            width: 860,
            fontSize: 29,
            fontWeight: '800',
            fontFamily: 'Montserrat',
            color: '#fbbf24',
            textAlign: 'center',
            letterSpacing: 2,
          },
          animation: { type: 'fade', duration: 0.6, delay: 1.0, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'text',
          props: {
            name: 'Venue Row',
            text: 'TAFAWA BALEWA SQUARE, LAGOS ISLAND  •  FREE BUSES',
            x: 110,
            y: 1082,
            width: 860,
            fontSize: 22,
            fontWeight: '600',
            fontFamily: 'Montserrat',
            color: '#f1f5f9',
            textAlign: 'center',
            letterSpacing: 1,
          },
          animation: { type: 'fade', duration: 0.6, delay: 1.15, easing: 'ease-out', iterationCount: 1 },
        },
      ],
    });
    exportedFiles.push(await exportMotionVideoViaGui(page, 'Kreathief_Motion_01_Night_Of_Fire_Reel', 4));

    // =========================================================================
    // MOTION 2: DETTY DECEMBER LAGOS — Club Reel (Beat-Punch + Laser-Sweep + Glitch)
    // =========================================================================
    await setupMotionArtboard(page, {
      name: 'Detty December Club Motion',
      width: 1080,
      height: 1350,
      backgroundColor: 'radial-gradient(circle at 50% 48%, #581c87 0%, #1e0638 48%, #060312 100%)',
      motionSettings: {
        camera: 'beat-punch',
        cameraIntensity: 1.15,
        overlay: 'laser-sweep',
        overlayIntensity: 1.3,
        bpm: 124,
      },
      layers: [
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'Neon Frame',
            x: 44,
            y: 44,
            width: 992,
            height: 1262,
            color: 'transparent',
            cornerRadius: 34,
            stroke: { enabled: true, color: '#f472b6', width: 2.5 },
            opacity: 0.55,
          },
          animation: { type: 'fade', duration: 0.5, delay: 0, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: { name: 'Club Badge', x: 190, y: 84, width: 700, height: 52, color: '#ec4899', cornerRadius: 26 },
          animation: { type: 'zoom', duration: 0.55, delay: 0.05, easing: 'spring', iterationCount: 1 },
        },
        {
          kind: 'text',
          props: {
            name: 'Club Badge Text',
            text: 'VICTORIA ISLAND  •  AFROBEATS & AMAPIANO',
            x: 190,
            y: 98,
            width: 700,
            fontSize: 20,
            fontWeight: '800',
            fontFamily: 'Montserrat',
            color: '#ffffff',
            textAlign: 'center',
            letterSpacing: 2.5,
          },
          animation: { type: 'fade', duration: 0.5, delay: 0.1, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'text',
          props: {
            name: 'Detty Title 1',
            text: 'DETTY',
            x: 80,
            y: 162,
            width: 920,
            fontSize: 124,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#ffffff',
            textAlign: 'center',
            letterSpacing: 8,
            shadow: { enabled: true, color: '#ec4899', blur: 32, offsetX: 0, offsetY: 6 },
          },
          animation: {
            type: 'zoom',
            duration: 0.65,
            delay: 0.15,
            easing: 'spring',
            iterationCount: 1,
            textKinetic: 'glitch-decode',
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Detty Title 2',
            text: 'DECEMBER',
            x: 80,
            y: 290,
            width: 920,
            fontSize: 112,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#38bdf8',
            textAlign: 'center',
            letterSpacing: 6,
            gradient: { enabled: true, startColor: '#f472b6', endColor: '#38bdf8', angle: 90 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.7,
            delay: 0.3,
            easing: 'back-out',
            iterationCount: 1,
            textKinetic: 'char-wave',
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-27-music-disco-ball-gold.webp',
          name: '3D Gold Disco Ball',
          props: { x: 345, y: 420, width: 390, height: 390 },
          animation: {
            type: 'slide',
            direction: 'down',
            duration: 0.85,
            delay: 0.25,
            easing: 'bounce',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 1.0, intensity: 1.0 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-27-lg-detty-december-shades.webp',
          name: '3D Detty Shades',
          props: { x: 85, y: 535, width: 315, height: 315, rotation: -12 },
          animation: {
            type: 'slide',
            direction: 'left',
            duration: 0.75,
            delay: 0.45,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'float', duration: 2.0, intensity: 1.1 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-27-music-dj-mixer-controller.webp',
          name: '3D DJ Mixer',
          props: { x: 675, y: 540, width: 325, height: 325, rotation: 10 },
          animation: {
            type: 'slide',
            direction: 'right',
            duration: 0.75,
            delay: 0.55,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'float', duration: 2.2, intensity: 1.0 },
          },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'Lineup Card',
            x: 84,
            y: 900,
            width: 912,
            height: 225,
            color: '#0c0820',
            cornerRadius: 28,
            opacity: 0.88,
            stroke: { enabled: true, color: '#38bdf8', width: 2 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.7,
            delay: 0.7,
            easing: 'expo-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Lineup Label',
            text: 'DJ SPINALL  •  DJ TUNEZ  •  UNCLE WAFFLES',
            x: 108,
            y: 932,
            width: 864,
            fontSize: 28,
            fontWeight: '800',
            fontFamily: 'Montserrat',
            color: '#f8fafc',
            textAlign: 'center',
            letterSpacing: 2,
          },
          animation: { type: 'fade', duration: 0.6, delay: 0.85, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'text',
          props: {
            name: 'Event Date',
            text: 'DEC 28, 2027  •  10PM TILL DAWN  •  LANDMARK BEACH VI',
            x: 108,
            y: 990,
            width: 864,
            fontSize: 23,
            fontWeight: '700',
            fontFamily: 'Montserrat',
            color: '#38bdf8',
            textAlign: 'center',
            letterSpacing: 2,
          },
          animation: { type: 'fade', duration: 0.6, delay: 0.95, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: { name: 'VIP Pill', x: 220, y: 1046, width: 640, height: 54, color: '#f472b6', cornerRadius: 27 },
          animation: {
            type: 'zoom',
            duration: 0.5,
            delay: 1.05,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 1.5, intensity: 0.8 },
          },
        },
        {
          kind: 'text',
          props: {
            name: 'VIP Text',
            text: 'VIP TABLES & TICKETS: KREATHIEF.COM/LAGOS',
            x: 220,
            y: 1060,
            width: 640,
            fontSize: 21,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#09090b',
            textAlign: 'center',
            letterSpacing: 2,
          },
          animation: { type: 'fade', duration: 0.4, delay: 1.1, easing: 'ease-out', iterationCount: 1 },
        },
      ],
    });
    exportedFiles.push(await exportMotionVideoViaGui(page, 'Kreathief_Motion_02_Detty_December_Club_Reel', 4));

    // =========================================================================
    // MOTION 3: PURE TROPICAL ORGANIC JUICE — Product Ad (Dolly-Push + Light-Leak)
    // =========================================================================
    await setupMotionArtboard(page, {
      name: 'Pure Tropical Organic Motion',
      width: 1080,
      height: 1080,
      backgroundColor: 'radial-gradient(circle at 50% 48%, #0d9488 0%, #064e3b 45%, #022c22 100%)',
      motionSettings: {
        camera: 'dolly-push',
        cameraIntensity: 0.9,
        overlay: 'light-leak',
        overlayIntensity: 1.15,
        bpm: 118,
      },
      layers: [
        {
          kind: 'shape',
          shapeType: 'circle',
          props: {
            name: 'Studio Ring',
            x: 255,
            y: 245,
            width: 570,
            height: 570,
            color: 'transparent',
            stroke: { enabled: true, color: '#6ee7b7', width: 2 },
            opacity: 0.4,
          },
          animation: {
            type: 'zoom',
            duration: 0.9,
            delay: 0,
            easing: 'expo-out',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 2.8, intensity: 0.6 },
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Organic Brand',
            text: 'VERDANT LAGOS  •  BOTANICAL COLLECTION',
            x: 90,
            y: 66,
            width: 900,
            fontSize: 22,
            fontWeight: '700',
            fontFamily: 'Montserrat',
            color: '#6ee7b7',
            textAlign: 'center',
            letterSpacing: 5,
          },
          animation: { type: 'fade', duration: 0.5, delay: 0.05, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'text',
          props: {
            name: 'Juice Title',
            text: 'PURE TROPICAL',
            x: 70,
            y: 116,
            width: 940,
            fontSize: 88,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#ffffff',
            textAlign: 'center',
            letterSpacing: 3,
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.75,
            delay: 0.15,
            easing: 'back-out',
            iterationCount: 1,
            textKinetic: 'word-pop',
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Juice Sub',
            text: '100% COLD-PRESSED  •  ZERO ADDED SUGAR',
            x: 90,
            y: 220,
            width: 900,
            fontSize: 24,
            fontWeight: '700',
            fontFamily: 'Montserrat',
            color: '#fde68a',
            textAlign: 'center',
            letterSpacing: 3.5,
          },
          animation: { type: 'fade', duration: 0.6, delay: 0.35, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-fruit-09-pineapple.webp',
          name: '3D Pineapple',
          props: { x: 350, y: 280, width: 380, height: 420 },
          animation: {
            type: 'zoom',
            duration: 0.8,
            delay: 0.25,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'float', duration: 2.4, intensity: 1.0 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-fruit-04-navel-orange.webp',
          name: '3D Orange',
          props: { x: 145, y: 455, width: 255, height: 255, rotation: -10 },
          animation: {
            type: 'slide',
            direction: 'left',
            duration: 0.75,
            delay: 0.4,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'bounce', duration: 2.2, intensity: 0.7 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-fruit-10-ripe-mango.webp',
          name: '3D Mango',
          props: { x: 675, y: 445, width: 260, height: 260, rotation: 12 },
          animation: {
            type: 'slide',
            direction: 'right',
            duration: 0.75,
            delay: 0.5,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'float', duration: 2.6, intensity: 0.9 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-fruit-05-strawberry.webp',
          name: '3D Strawberry',
          props: { x: 460, y: 580, width: 175, height: 175, rotation: -8 },
          animation: {
            type: 'zoom',
            duration: 0.65,
            delay: 0.65,
            easing: 'elastic',
            iterationCount: 1,
            loop: { type: 'float', duration: 1.9, intensity: 0.8 },
          },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'Pill 1',
            x: 84,
            y: 805,
            width: 284,
            height: 112,
            color: '#064e3b',
            cornerRadius: 22,
            opacity: 0.9,
            stroke: { enabled: true, color: '#34d399', width: 2 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.6,
            delay: 0.75,
            easing: 'back-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'P1 T',
            text: '0g SUGAR',
            x: 84,
            y: 828,
            width: 284,
            fontSize: 28,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#ffffff',
            textAlign: 'center',
          },
          animation: { type: 'fade', duration: 0.5, delay: 0.8, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'Pill 2',
            x: 398,
            y: 805,
            width: 284,
            height: 112,
            color: '#064e3b',
            cornerRadius: 22,
            opacity: 0.9,
            stroke: { enabled: true, color: '#fbbf24', width: 2 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.6,
            delay: 0.9,
            easing: 'back-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'P2 T',
            text: 'VITAMIN C',
            x: 398,
            y: 828,
            width: 284,
            fontSize: 28,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#fde68a',
            textAlign: 'center',
          },
          animation: { type: 'fade', duration: 0.5, delay: 0.95, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'Pill 3',
            x: 712,
            y: 805,
            width: 284,
            height: 112,
            color: '#064e3b',
            cornerRadius: 22,
            opacity: 0.9,
            stroke: { enabled: true, color: '#34d399', width: 2 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.6,
            delay: 1.05,
            easing: 'back-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'P3 T',
            text: 'N4,500',
            x: 712,
            y: 828,
            width: 284,
            fontSize: 28,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#ffffff',
            textAlign: 'center',
          },
          animation: { type: 'fade', duration: 0.5, delay: 1.1, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: { name: 'Order CTA', x: 270, y: 958, width: 540, height: 58, color: '#fbbf24', cornerRadius: 29 },
          animation: {
            type: 'zoom',
            duration: 0.55,
            delay: 1.15,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 1.8, intensity: 0.7 },
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Order Text',
            text: 'ORDER NOW  •  VERDANTLAGOS.COM',
            x: 270,
            y: 974,
            width: 540,
            fontSize: 22,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#022c22',
            textAlign: 'center',
            letterSpacing: 2,
          },
          animation: { type: 'fade', duration: 0.4, delay: 1.2, easing: 'ease-out', iterationCount: 1 },
        },
      ],
    });
    exportedFiles.push(await exportMotionVideoViaGui(page, 'Kreathief_Motion_03_Organic_Juice_Ad', 4));

    // =========================================================================
    // MOTION 4: 2027 BLACK TIE GALA — Countdown Invite (Confetti + Ken Burns)
    // =========================================================================
    await setupMotionArtboard(page, {
      name: '2027 Black Tie Gala Motion',
      width: 1080,
      height: 1350,
      backgroundColor: 'radial-gradient(circle at 50% 44%, #312512 0%, #141118 46%, #070709 100%)',
      motionSettings: {
        camera: 'ken-burns',
        cameraIntensity: 0.85,
        overlay: 'confetti',
        overlayIntensity: 1.35,
        bpm: 120,
      },
      layers: [
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'Outer Gold Frame',
            x: 46,
            y: 46,
            width: 988,
            height: 1258,
            color: 'transparent',
            cornerRadius: 18,
            stroke: { enabled: true, color: '#d4af37', width: 2.5 },
            opacity: 0.75,
          },
          animation: { type: 'fade', duration: 0.6, delay: 0, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'text',
          props: {
            name: 'Invite Eyebrow',
            text: 'YOU ARE CORDIALLY INVITED TO THE',
            x: 100,
            y: 112,
            width: 880,
            fontSize: 22,
            fontWeight: '600',
            fontFamily: 'Montserrat',
            color: '#e5c158',
            textAlign: 'center',
            letterSpacing: 6,
          },
          animation: { type: 'fade', duration: 0.6, delay: 0.1, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'text',
          props: {
            name: 'Year Hero',
            text: '2027',
            x: 100,
            y: 158,
            width: 880,
            fontSize: 138,
            fontWeight: '900',
            fontFamily: 'Playfair Display',
            color: '#fef08a',
            textAlign: 'center',
            letterSpacing: 12,
            gradient: { enabled: true, startColor: '#fef9c3', endColor: '#ca8a04', angle: 90 },
          },
          animation: {
            type: 'zoom',
            duration: 0.85,
            delay: 0.15,
            easing: 'spring',
            iterationCount: 1,
            textKinetic: 'mask-rise',
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Gala Title',
            text: 'BLACK TIE NEW YEAR GALA',
            x: 100,
            y: 318,
            width: 880,
            fontSize: 42,
            fontWeight: '700',
            fontFamily: 'Playfair Display',
            color: '#ffffff',
            textAlign: 'center',
            letterSpacing: 5,
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.75,
            delay: 0.35,
            easing: 'ease-out',
            iterationCount: 1,
            textKinetic: 'char-wave',
          },
        },
        {
          kind: 'image',
          src: '/images/studio-holiday-2027/nb3-ny-midnight-clock.webp',
          name: '3D Midnight Clock',
          props: { x: 350, y: 410, width: 380, height: 380 },
          animation: {
            type: 'zoom',
            duration: 0.85,
            delay: 0.3,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 2.0, intensity: 0.75 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-holiday-2027/nb3-ny-champagne-pop.webp',
          name: '3D Champagne Pop',
          props: { x: 95, y: 485, width: 280, height: 340, rotation: -8 },
          animation: {
            type: 'slide',
            direction: 'left',
            duration: 0.8,
            delay: 0.5,
            easing: 'back-out',
            iterationCount: 1,
            loop: { type: 'float', duration: 2.4, intensity: 0.9 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-holiday-2027/nb3-ny-chrome-firework.webp',
          name: '3D Chrome Firework',
          props: { x: 705, y: 470, width: 290, height: 290 },
          animation: {
            type: 'zoom',
            duration: 0.7,
            delay: 0.6,
            easing: 'elastic',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 1.6, intensity: 1.0 },
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Gala Venue',
            text: 'EKO HOTEL GRAND BALLROOM  •  VICTORIA ISLAND',
            x: 90,
            y: 885,
            width: 900,
            fontSize: 28,
            fontWeight: '700',
            fontFamily: 'Montserrat',
            color: '#ffffff',
            textAlign: 'center',
            letterSpacing: 3,
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.65,
            delay: 0.8,
            easing: 'expo-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Gala Date',
            text: 'THURSDAY, DECEMBER 31  •  RED CARPET 8:00 PM',
            x: 90,
            y: 944,
            width: 900,
            fontSize: 24,
            fontWeight: '600',
            fontFamily: 'Montserrat',
            color: '#e5c158',
            textAlign: 'center',
            letterSpacing: 2.5,
          },
          animation: { type: 'fade', duration: 0.6, delay: 0.95, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'RSVP Box',
            x: 130,
            y: 1030,
            width: 820,
            height: 120,
            color: '#141419',
            cornerRadius: 20,
            opacity: 0.92,
            stroke: { enabled: true, color: '#d4af37', width: 2 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.7,
            delay: 1.0,
            easing: 'expo-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'RSVP Line 1',
            text: 'CHAMPAGNE RECEPTION  •  LIVE ORCHESTRA  •  FIREWORKS',
            x: 150,
            y: 1058,
            width: 780,
            fontSize: 19,
            fontWeight: '700',
            fontFamily: 'Montserrat',
            color: '#f8fafc',
            textAlign: 'center',
            letterSpacing: 1.8,
          },
          animation: { type: 'fade', duration: 0.5, delay: 1.15, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'text',
          props: {
            name: 'RSVP Line 2',
            text: 'STRICTLY BY INVITATION  •  RSVP@GALA2027.COM',
            x: 150,
            y: 1102,
            width: 780,
            fontSize: 19,
            fontWeight: '600',
            fontFamily: 'Montserrat',
            color: '#fde68a',
            textAlign: 'center',
            letterSpacing: 2,
          },
          animation: { type: 'fade', duration: 0.5, delay: 1.25, easing: 'ease-out', iterationCount: 1 },
        },
      ],
    });
    exportedFiles.push(await exportMotionVideoViaGui(page, 'Kreathief_Motion_04_New_Year_2027_Gala', 4));

    // =========================================================================
    // MOTION 5: FINTECH TITANIUM LAUNCH — SaaS Motion Ad (Dolly-Push + Typewriter)
    // =========================================================================
    await setupMotionArtboard(page, {
      name: 'Fintech Titanium Launch Motion',
      width: 1080,
      height: 1080,
      backgroundColor: 'radial-gradient(circle at 50% 46%, #065f46 0%, #0f172a 48%, #030712 100%)',
      motionSettings: {
        camera: 'dolly-push',
        cameraIntensity: 1.0,
        overlay: 'light-leak',
        overlayIntensity: 1.0,
        bpm: 120,
      },
      layers: [
        {
          kind: 'shape',
          shapeType: 'circle',
          props: {
            name: 'Emerald Ring',
            x: 240,
            y: 270,
            width: 600,
            height: 600,
            color: 'transparent',
            stroke: { enabled: true, color: '#34d399', width: 1.5 },
            opacity: 0.35,
          },
          animation: {
            type: 'zoom',
            duration: 0.9,
            delay: 0,
            easing: 'expo-out',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 2.6, intensity: 0.6 },
          },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'SaaS Badge',
            x: 315,
            y: 62,
            width: 450,
            height: 46,
            color: '#10b981',
            cornerRadius: 23,
            opacity: 0.18,
            stroke: { enabled: true, color: '#34d399', width: 1.5 },
          },
          animation: {
            type: 'slide',
            direction: 'down',
            duration: 0.55,
            delay: 0.05,
            easing: 'spring',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'SaaS Badge Text',
            text: 'NOVA PAY  •  TITANIUM SERIES 2027',
            x: 315,
            y: 74,
            width: 450,
            fontSize: 18,
            fontWeight: '800',
            fontFamily: 'Montserrat',
            color: '#6ee7b7',
            textAlign: 'center',
            letterSpacing: 2.5,
          },
          animation: { type: 'fade', duration: 0.45, delay: 0.1, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'text',
          props: {
            name: 'Fintech Title 1',
            text: 'ZERO FEES.',
            x: 80,
            y: 132,
            width: 920,
            fontSize: 92,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#ffffff',
            textAlign: 'center',
            letterSpacing: 2,
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.7,
            delay: 0.15,
            easing: 'expo-out',
            iterationCount: 1,
            textKinetic: 'mask-rise',
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Fintech Title 2',
            text: 'GLOBAL SPEND.',
            x: 80,
            y: 232,
            width: 920,
            fontSize: 92,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#34d399',
            textAlign: 'center',
            letterSpacing: 2,
            gradient: { enabled: true, startColor: '#6ee7b7', endColor: '#38bdf8', angle: 90 },
          },
          animation: {
            type: 'fade',
            duration: 0.85,
            delay: 0.35,
            easing: 'ease-out',
            iterationCount: 1,
            textKinetic: 'typewriter',
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-27-fintech-gold-card.webp',
          name: '3D Gold Card',
          props: { x: 310, y: 345, width: 460, height: 390 },
          animation: {
            type: 'flip',
            duration: 0.85,
            delay: 0.3,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'float', duration: 2.4, intensity: 1.0 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-27-fintech-crystal-shield.webp',
          name: '3D Crystal Shield',
          props: { x: 110, y: 450, width: 225, height: 225, rotation: -10 },
          animation: {
            type: 'slide',
            direction: 'left',
            duration: 0.75,
            delay: 0.5,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'float', duration: 2.2, intensity: 0.85 },
          },
        },
        {
          kind: 'image',
          src: '/images/studio-2026/nb3-27-fintech-currency-orb.webp',
          name: '3D Currency Orb',
          props: { x: 745, y: 440, width: 230, height: 230, rotation: 10 },
          animation: {
            type: 'slide',
            direction: 'right',
            duration: 0.75,
            delay: 0.6,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 2.0, intensity: 0.85 },
          },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'M1',
            x: 76,
            y: 775,
            width: 292,
            height: 120,
            color: '#0f172a',
            cornerRadius: 22,
            opacity: 0.88,
            stroke: { enabled: true, color: '#34d399', width: 1.5 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.6,
            delay: 0.75,
            easing: 'back-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'M1 V',
            text: '$0 FX',
            x: 76,
            y: 805,
            width: 292,
            fontSize: 36,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#6ee7b7',
            textAlign: 'center',
          },
          animation: { type: 'fade', duration: 0.45, delay: 0.8, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'M2',
            x: 394,
            y: 775,
            width: 292,
            height: 120,
            color: '#0f172a',
            cornerRadius: 22,
            opacity: 0.88,
            stroke: { enabled: true, color: '#38bdf8', width: 1.5 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.6,
            delay: 0.9,
            easing: 'back-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'M2 V',
            text: '150+ COUNTRIES',
            x: 394,
            y: 810,
            width: 292,
            fontSize: 26,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#ffffff',
            textAlign: 'center',
          },
          animation: { type: 'fade', duration: 0.45, delay: 0.95, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: {
            name: 'M3',
            x: 712,
            y: 775,
            width: 292,
            height: 120,
            color: '#0f172a',
            cornerRadius: 22,
            opacity: 0.88,
            stroke: { enabled: true, color: '#34d399', width: 1.5 },
          },
          animation: {
            type: 'slide',
            direction: 'up',
            duration: 0.6,
            delay: 1.05,
            easing: 'back-out',
            iterationCount: 1,
          },
        },
        {
          kind: 'text',
          props: {
            name: 'M3 V',
            text: 'INSTANT',
            x: 712,
            y: 805,
            width: 292,
            fontSize: 34,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#6ee7b7',
            textAlign: 'center',
          },
          animation: { type: 'fade', duration: 0.45, delay: 1.1, easing: 'ease-out', iterationCount: 1 },
        },
        {
          kind: 'shape',
          shapeType: 'rectangle',
          props: { name: 'Fintech CTA', x: 270, y: 942, width: 540, height: 64, color: '#ffffff', cornerRadius: 32 },
          animation: {
            type: 'zoom',
            duration: 0.55,
            delay: 1.15,
            easing: 'spring',
            iterationCount: 1,
            loop: { type: 'pulse', duration: 1.8, intensity: 0.7 },
          },
        },
        {
          kind: 'text',
          props: {
            name: 'Fintech CTA Text',
            text: 'CLAIM YOUR TITANIUM CARD  ->',
            x: 270,
            y: 960,
            width: 540,
            fontSize: 22,
            fontWeight: '900',
            fontFamily: 'Montserrat',
            color: '#030712',
            textAlign: 'center',
            letterSpacing: 1.5,
          },
          animation: { type: 'fade', duration: 0.4, delay: 1.2, easing: 'ease-out', iterationCount: 1 },
        },
      ],
    });
    exportedFiles.push(await exportMotionVideoViaGui(page, 'Kreathief_Motion_05_Fintech_Titanium_Launch', 4));

    console.log('\n=== EXPORTED 5 MOTION GRAPHICS VIA LIVE GUI ===');
    for (const f of exportedFiles) {
      console.log('  OK:', f);
    }

    const video = page.video();
    await page.close();
    if (video) {
      const src = await video.path();
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(RECORDINGS_DIR, 'Kreathief_GUI_Motion_Testing_Session.webm'));
      }
    }

    expect(exportedFiles.length).toBe(5);
    expect(pageErrors).toEqual([]);
  });
});
