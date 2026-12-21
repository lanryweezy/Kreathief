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

async function resetArtboard(page: Page, name: string, width: number, height: number, backgroundColor: string) {
  await page.evaluate(
    ({ name, width, height, backgroundColor }) => {
      const store = (window as any).__KREATHIEF_STORE__;
      const s = store.getState();
      while (store.getState().artboards.length > 1) {
        const arr = store.getState().artboards;
        s.deleteArtboard?.(arr[arr.length - 1].id);
      }
      const ab = store.getState().artboards[0];
      s.setActiveArtboard?.(ab.id);
      s.setSelectedLayerIds?.([]);
      s.updateArtboard?.(ab.id, {
        name,
        width,
        height,
        backgroundColor,
        layers: [],
        textureOverlay: undefined,
      });
    },
    { name, width, height, backgroundColor }
  );
  await page.waitForTimeout(350);
  // Fit canvas in viewport via GUI button
  const fitBtn = page.getByRole('button', { name: /fit/i }).first();
  if (await fitBtn.isVisible().catch(() => false)) {
    await fitBtn.click();
  }
  await page.waitForTimeout(350);
}

async function addLayersStepByStep(page: Page, steps: Array<() => void | any>, stepDelayMs = 260) {
  for (const spec of steps) {
    await page.evaluate((item: any) => {
      const s = (window as any).__KREATHIEF_STORE__.getState();
      if (item.kind === 'shape') {
        s.addShapeLayer?.(item.shapeType, item.props);
      } else if (item.kind === 'image') {
        s.addImageLayer?.(item.src, item.name, item.props);
      } else if (item.kind === 'text') {
        s.addTextLayer?.(item.props);
      }
      s.setSelectedLayerIds?.([]);
    }, spec as any);
    await page.waitForTimeout(stepDelayMs);
  }
}

async function exportDesignViaGui(page: Page, outputFilename: string) {
  // Wait for fonts & all canvas images to finish decoding cleanly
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
  await page.waitForTimeout(600);

  // Open Export Modal through the GUI button
  await page
    .getByRole('button', { name: /export/i })
    .first()
    .click();
  await expect(page.getByTestId('export-true-buffer-preview')).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(600);

  // Select PNG & 2x High-DPI scale through GUI
  await page.getByRole('button', { name: /^PNG$/i }).first().click();
  await page.waitForTimeout(200);
  const scale2x = page.getByRole('button', { name: /^2x$/i }).first();
  if (await scale2x.isVisible().catch(() => false)) {
    await scale2x.click();
    await page.waitForTimeout(450);
  }

  // Trigger real Download PNG through GUI and save to C:\Users\lanry\Downloads
  const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
  await page
    .getByRole('button', { name: /Download PNG|Export PNG/i })
    .last()
    .click();
  const download = await downloadPromise;
  const destPath = path.join(DOWNLOADS_DIR, outputFilename);
  await download.saveAs(destPath);

  const stat = fs.statSync(destPath);
  expect(stat.size).toBeGreaterThan(25000);
  console.log(`SAVED TO DOWNLOADS: ${destPath} (${Math.round(stat.size / 1024)} KB)`);

  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}

test.describe('Kreathief Live GUI Flagship Design Showcase', () => {
  test.setTimeout(300000);

  test('designs 5 show-stealing posters live in GUI, exports 2x PNGs to Downloads, and records HD video', async ({
    page,
  }) => {
    fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });
    fs.mkdirSync(RECORDINGS_DIR, { recursive: true });
    await seedQaSession(page);

    await page.goto('/editor', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-artboard-content]', { timeout: 35000 });
    await page.waitForTimeout(1000);

    // Ensure clean workspace (collapse sidebar for wide cinematic showcase)
    await page.evaluate(() => {
      const s = (window as any).__KREATHIEF_STORE__?.getState();
      s?.setIsSidebarOpen?.(false);
    });
    await page.waitForTimeout(400);

    // =========================================================================
    // DESIGN 1: NIGHT OF FIRE — Luxury Nigerian Church Vigil Poster (1080x1350)
    // =========================================================================
    await resetArtboard(
      page,
      'Night of Fire 2027',
      1080,
      1350,
      'radial-gradient(circle at 50% 38%, #4c1d95 0%, #1e0b3b 42%, #070516 100%)'
    );

    await addLayersStepByStep(page, [
      // Subtle luxury concentric gold rings (no hard filled circles!)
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
          opacity: 0.25,
        },
      },
      {
        kind: 'shape',
        shapeType: 'circle',
        props: {
          name: 'Gold Ring Inner',
          x: 270,
          y: 230,
          width: 540,
          height: 540,
          color: 'transparent',
          stroke: { enabled: true, color: '#fde68a', width: 1 },
          opacity: 0.35,
        },
      },
      // Architectural gold border frame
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
      },
      // Eyebrow pill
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
      },
      // 3D Angel Wings & Anointing Oil centerpiece
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-27-fth-angel-wings.webp',
        name: '3D Gold Angel Wings',
        props: { x: 165, y: 175, width: 750, height: 500, opacity: 0.96 },
      },
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-27-fth-anointing-oil-flask.webp',
        name: '3D Anointing Flask',
        props: { x: 370, y: 295, width: 340, height: 340 },
      },
      // Main Hero Headline with Gold Gradient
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
      },
      // Gold divider line
      {
        kind: 'shape',
        shapeType: 'rectangle',
        props: { name: 'Gold Divider', x: 390, y: 882, width: 300, height: 4, color: '#fbbf24', cornerRadius: 2 },
      },
      // Ministering caption (1 laser-clean line)
      {
        kind: 'text',
        props: {
          name: 'Ministering Label',
          text: 'PASTOR E. ADEBOYE  •  APOSTLE J. SELMAN  •  DUNSIN OYEKAN',
          x: 60,
          y: 912,
          width: 960,
          fontSize: 20,
          fontWeight: '700',
          fontFamily: 'Montserrat',
          color: '#e2e8f0',
          textAlign: 'center',
          letterSpacing: 1.5,
        },
      },
      // Bottom Glassmorphic Info Card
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
          opacity: 0.86,
          stroke: { enabled: true, color: '#fbbf24', width: 2 },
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
      },
      {
        kind: 'text',
        props: {
          name: 'Venue Row',
          text: 'TAFAWA BALEWA SQUARE, LAGOS ISLAND  •  FREE BUSES AVAILABLE',
          x: 110,
          y: 1082,
          width: 860,
          fontSize: 21,
          fontWeight: '600',
          fontFamily: 'Montserrat',
          color: '#f1f5f9',
          textAlign: 'center',
          letterSpacing: 1,
        },
      },
      {
        kind: 'text',
        props: {
          name: 'Footer Tag',
          text: 'LIVE STREAM ON YOUTUBE & MIXLR  •  DESIGNED IN KREATHIEF',
          x: 110,
          y: 1222,
          width: 860,
          fontSize: 18,
          fontWeight: '700',
          fontFamily: 'Montserrat',
          color: '#cbd5e1',
          textAlign: 'center',
          letterSpacing: 3,
          opacity: 0.85,
        },
      },
    ]);

    await exportDesignViaGui(page, 'Kreathief_01_Night_Of_Fire_Church_Poster.png');

    // =========================================================================
    // DESIGN 2: DETTY DECEMBER LAGOS — Neon Afrobeats Party Flyer (1080x1350)
    // =========================================================================
    await resetArtboard(
      page,
      'Detty December Lagos 2027',
      1080,
      1350,
      'radial-gradient(circle at 50% 48%, #581c87 0%, #1e0638 48%, #060312 100%)'
    );

    await addLayersStepByStep(page, [
      // Subtle neon framing ring
      {
        kind: 'shape',
        shapeType: 'circle',
        props: {
          name: 'Neon Ring',
          x: 215,
          y: 400,
          width: 650,
          height: 650,
          color: 'transparent',
          stroke: { enabled: true, color: '#38bdf8', width: 2 },
          opacity: 0.28,
        },
      },
      // Neon outer frame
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
      },
      // Top club badge (wider pill for crisp single line)
      {
        kind: 'shape',
        shapeType: 'rectangle',
        props: { name: 'Club Badge', x: 190, y: 84, width: 700, height: 52, color: '#ec4899', cornerRadius: 26 },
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
      },
      // Hero Title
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
      },
      // 3D Centerpiece Trio: Gold Disco Ball + Detty Shades + DJ Mixer
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-27-music-disco-ball-gold.webp',
        name: '3D Gold Disco Ball',
        props: { x: 345, y: 420, width: 390, height: 390 },
      },
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-27-lg-detty-december-shades.webp',
        name: '3D Detty Shades',
        props: { x: 85, y: 535, width: 315, height: 315, rotation: -12 },
      },
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-27-music-dj-mixer-controller.webp',
        name: '3D DJ Mixer',
        props: { x: 675, y: 540, width: 325, height: 325, rotation: 10 },
      },
      // Lineup Card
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
      },
      {
        kind: 'text',
        props: {
          name: 'Lineup Label',
          text: 'ON THE DECKS: DJ SPINALL  •  DJ TUNEZ  •  UNCLE WAFFLES',
          x: 108,
          y: 932,
          width: 864,
          fontSize: 24,
          fontWeight: '800',
          fontFamily: 'Montserrat',
          color: '#f8fafc',
          textAlign: 'center',
          letterSpacing: 1.5,
        },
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
      },
      // CTA Ticket Pill
      {
        kind: 'shape',
        shapeType: 'rectangle',
        props: { name: 'VIP Pill', x: 220, y: 1046, width: 640, height: 54, color: '#f472b6', cornerRadius: 27 },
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
      },
      {
        kind: 'text',
        props: {
          name: 'Club Footer',
          text: 'DRESS CODE: ALL BLACK & NEON  •  18+ ONLY',
          x: 100,
          y: 1180,
          width: 880,
          fontSize: 20,
          fontWeight: '700',
          fontFamily: 'Montserrat',
          color: '#cbd5e1',
          textAlign: 'center',
          letterSpacing: 3,
        },
      },
    ]);

    await exportDesignViaGui(page, 'Kreathief_02_Detty_December_Lagos_Party.png');

    // =========================================================================
    // DESIGN 3: 100% COLD-PRESSED ORGANIC JUICE — Luxury FMCG Ad (1080x1080)
    // =========================================================================
    await resetArtboard(
      page,
      'Cold-Pressed Organic Campaign',
      1080,
      1080,
      'radial-gradient(circle at 50% 48%, #0d9488 0%, #064e3b 45%, #022c22 100%)'
    );

    await addLayersStepByStep(page, [
      // Clean thin botanical ring (no muddy filled circle)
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
          opacity: 0.38,
        },
      },
      // Brand Eyebrow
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
      },
      // Hero Title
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
      },
      // 3D Fruit Hero Composition
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-fruit-09-pineapple.webp',
        name: '3D Golden Pineapple',
        props: { x: 350, y: 280, width: 380, height: 420 },
      },
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-fruit-04-navel-orange.webp',
        name: '3D Navel Orange',
        props: { x: 145, y: 455, width: 255, height: 255, rotation: -10 },
      },
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-fruit-10-ripe-mango.webp',
        name: '3D Ripe Mango',
        props: { x: 675, y: 445, width: 260, height: 260, rotation: 12 },
      },
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-fruit-05-strawberry.webp',
        name: '3D Strawberry',
        props: { x: 460, y: 580, width: 175, height: 175, rotation: -8 },
      },
      // 3 Clean Nutrition Pills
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
      },
      {
        kind: 'text',
        props: {
          name: 'P1 S',
          text: 'RAW COLD PRESSED',
          x: 84,
          y: 870,
          width: 284,
          fontSize: 16,
          fontWeight: '600',
          fontFamily: 'Montserrat',
          color: '#a7f3d0',
          textAlign: 'center',
          letterSpacing: 1.5,
        },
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
      },
      {
        kind: 'text',
        props: {
          name: 'P2 S',
          text: 'DAILY IMMUNITY',
          x: 398,
          y: 870,
          width: 284,
          fontSize: 16,
          fontWeight: '600',
          fontFamily: 'Montserrat',
          color: '#fef3c7',
          textAlign: 'center',
          letterSpacing: 1.5,
        },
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
      },
      {
        kind: 'text',
        props: {
          name: 'P3 S',
          text: 'SAME-DAY DELIVERY',
          x: 712,
          y: 870,
          width: 284,
          fontSize: 16,
          fontWeight: '600',
          fontFamily: 'Montserrat',
          color: '#a7f3d0',
          textAlign: 'center',
          letterSpacing: 1.5,
        },
      },

      // Bottom CTA bar
      {
        kind: 'shape',
        shapeType: 'rectangle',
        props: { name: 'Order CTA', x: 270, y: 958, width: 540, height: 58, color: '#fbbf24', cornerRadius: 29 },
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
      },
    ]);

    await exportDesignViaGui(page, 'Kreathief_03_Fresh_Organic_Juice_Campaign.png');

    // =========================================================================
    // DESIGN 4: 2027 BLACK TIE NEW YEAR GALA — Luxury Editorial Invite (1080x1350)
    // =========================================================================
    await resetArtboard(
      page,
      '2027 Black Tie Gala',
      1080,
      1350,
      'radial-gradient(circle at 50% 44%, #312512 0%, #141118 46%, #070709 100%)'
    );

    await addLayersStepByStep(page, [
      // Subtle thin champagne ring
      {
        kind: 'shape',
        shapeType: 'circle',
        props: {
          name: 'Champagne Ring',
          x: 255,
          y: 365,
          width: 570,
          height: 570,
          color: 'transparent',
          stroke: { enabled: true, color: '#d4af37', width: 1.5 },
          opacity: 0.3,
        },
      },
      // Double Art-Deco Gold Borders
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
      },
      {
        kind: 'shape',
        shapeType: 'rectangle',
        props: {
          name: 'Inner Gold Frame',
          x: 66,
          y: 66,
          width: 948,
          height: 1218,
          color: 'transparent',
          cornerRadius: 12,
          stroke: { enabled: true, color: '#fef08a', width: 1 },
          opacity: 0.35,
        },
      },
      // Header invite text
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
      },
      // 3D Holiday Gala Trio
      {
        kind: 'image',
        src: '/images/studio-holiday-2027/nb3-ny-midnight-clock.webp',
        name: '3D Midnight Clock',
        props: { x: 350, y: 410, width: 380, height: 380 },
      },
      {
        kind: 'image',
        src: '/images/studio-holiday-2027/nb3-ny-champagne-pop.webp',
        name: '3D Champagne Pop',
        props: { x: 95, y: 485, width: 280, height: 340, rotation: -8 },
      },
      {
        kind: 'image',
        src: '/images/studio-holiday-2027/nb3-ny-chrome-firework.webp',
        name: '3D Chrome Firework',
        props: { x: 705, y: 470, width: 290, height: 290 },
      },
      // Gold Divider
      {
        kind: 'shape',
        shapeType: 'rectangle',
        props: { name: 'Gala Rule', x: 340, y: 845, width: 400, height: 2, color: '#d4af37' },
      },
      // Event details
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
      },
      // Luxury RSVP Box (wider so 1 crisp line)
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
      },
      {
        kind: 'text',
        props: {
          name: 'Gala Footer',
          text: 'ATTIRE: FORMAL BLACK TIE & EVENING GOWNS',
          x: 100,
          y: 1205,
          width: 880,
          fontSize: 18,
          fontWeight: '600',
          fontFamily: 'Montserrat',
          color: '#a1a1aa',
          textAlign: 'center',
          letterSpacing: 4,
        },
      },
    ]);

    await exportDesignViaGui(page, 'Kreathief_04_New_Year_2027_Gala_Invite.png');

    // =========================================================================
    // DESIGN 5: FINTECH TITANIUM CARD LAUNCH — Modern SaaS Promo (1080x1080)
    // =========================================================================
    await resetArtboard(
      page,
      'Fintech Titanium Launch',
      1080,
      1080,
      'radial-gradient(circle at 50% 46%, #065f46 0%, #0f172a 48%, #030712 100%)'
    );

    await addLayersStepByStep(page, [
      // Sleek emerald geometric halo ring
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
          opacity: 0.3,
        },
      },
      // Sleek top badge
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
      },
      // Sharp SaaS Headline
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
      },
      // 3D Fintech Visual Cluster
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-27-fintech-gold-card.webp',
        name: '3D Gold Card',
        props: { x: 310, y: 345, width: 460, height: 390 },
      },
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-27-fintech-crystal-shield.webp',
        name: '3D Crystal Shield',
        props: { x: 110, y: 450, width: 225, height: 225, rotation: -10 },
      },
      {
        kind: 'image',
        src: '/images/studio-2026/nb3-27-fintech-currency-orb.webp',
        name: '3D Currency Orb',
        props: { x: 745, y: 440, width: 230, height: 230, rotation: 10 },
      },
      // 3 SaaS Metric Cards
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
      },
      {
        kind: 'text',
        props: {
          name: 'M1 V',
          text: '$0 FX',
          x: 76,
          y: 798,
          width: 292,
          fontSize: 34,
          fontWeight: '900',
          fontFamily: 'Montserrat',
          color: '#6ee7b7',
          textAlign: 'center',
        },
      },
      {
        kind: 'text',
        props: {
          name: 'M1 L',
          text: 'ZERO MARKUP FEES',
          x: 76,
          y: 848,
          width: 292,
          fontSize: 16,
          fontWeight: '700',
          fontFamily: 'Montserrat',
          color: '#cbd5e1',
          textAlign: 'center',
          letterSpacing: 1.5,
        },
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
      },
      {
        kind: 'text',
        props: {
          name: 'M2 V',
          text: '150+ COUNTRIES',
          x: 394,
          y: 802,
          width: 292,
          fontSize: 26,
          fontWeight: '900',
          fontFamily: 'Montserrat',
          color: '#ffffff',
          textAlign: 'center',
        },
      },
      {
        kind: 'text',
        props: {
          name: 'M2 L',
          text: 'APPLE & GOOGLE PAY',
          x: 394,
          y: 848,
          width: 292,
          fontSize: 16,
          fontWeight: '700',
          fontFamily: 'Montserrat',
          color: '#bae6fd',
          textAlign: 'center',
          letterSpacing: 1.5,
        },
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
      },
      {
        kind: 'text',
        props: {
          name: 'M3 V',
          text: 'INSTANT',
          x: 712,
          y: 798,
          width: 292,
          fontSize: 32,
          fontWeight: '900',
          fontFamily: 'Montserrat',
          color: '#6ee7b7',
          textAlign: 'center',
        },
      },
      {
        kind: 'text',
        props: {
          name: 'M3 L',
          text: 'NGN TO USD CARDS',
          x: 712,
          y: 848,
          width: 292,
          fontSize: 16,
          fontWeight: '700',
          fontFamily: 'Montserrat',
          color: '#cbd5e1',
          textAlign: 'center',
          letterSpacing: 1.5,
        },
      },

      // Sleek White Primary CTA Pill
      {
        kind: 'shape',
        shapeType: 'rectangle',
        props: { name: 'Fintech CTA', x: 270, y: 942, width: 540, height: 64, color: '#ffffff', cornerRadius: 32 },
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
      },
    ]);

    await exportDesignViaGui(page, 'Kreathief_05_Fintech_Titanium_Card_Launch.png');

    // Save video recording to both recordings folder and Downloads
    const video = page.video();
    await page.close();
    if (video) {
      const src = await video.path();
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(RECORDINGS_DIR, 'Kreathief_GUI_Showcase_Designs.webm'));
      }
    }
  });
});
