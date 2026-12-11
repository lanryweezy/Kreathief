import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { chromium } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_IMAGES_DIR = path.join(ROOT_DIR, 'public', 'images');
const ASSETS_DIR = path.join(ROOT_DIR, 'marketing-videos', 'assets');

function loadFalKey() {
  if (process.env.FAL_KEY && process.env.FAL_KEY.trim()) {
    return process.env.FAL_KEY.trim();
  }
  const envCandidates = ['.env.local', '.env'];
  for (const filename of envCandidates) {
    const fullPath = path.join(ROOT_DIR, filename);
    if (!fs.existsSync(fullPath)) {
      continue;
    }
    const content = fs.readFileSync(fullPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^\s*FAL_KEY\s*=\s*(.+?)\s*$/);
      if (match) {
        return match[1].replace(/^['"]|['"]$/g, '').trim();
      }
    }
  }
  return '';
}

function isCachedFileValid(filePath, minBytes = 5000) {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).size >= minBytes;
  } catch {
    return false;
  }
}

async function callFalJson(endpoint, body, falKey, timeoutMs = 90000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${falKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 240)}`);
    }
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

async function downloadImageAsPng(urlOrDataUri, outPath) {
  let buffer;
  if (urlOrDataUri.startsWith('data:image/')) {
    const base64Part = urlOrDataUri.split(',')[1] || '';
    buffer = Buffer.from(base64Part, 'base64');
  } else {
    const res = await fetch(urlOrDataUri);
    if (!res.ok) {
      throw new Error(`Failed downloading generated asset (${res.status})`);
    }
    buffer = Buffer.from(await res.arrayBuffer());
  }
  await sharp(buffer).png().toFile(outPath);
}

async function generateFalAssetWithFallback({ falKey, outPath, attempts, fallbackPublicFile, label }) {
  if (isCachedFileValid(outPath)) {
    console.log(`[assets] Cached: ${path.basename(outPath)}`);
    return outPath;
  }

  if (falKey) {
    for (const attempt of attempts) {
      try {
        console.log(`[assets] Generating ${label} via ${attempt.label}...`);
        const data = await callFalJson(attempt.endpoint, attempt.body, falKey);
        const imageUrl = data?.images?.[0]?.url || data?.image?.url || data?.data?.images?.[0]?.url;
        if (!imageUrl) {
          throw new Error('No image URL returned');
        }
        await downloadImageAsPng(imageUrl, outPath);
        console.log(`[assets] Saved ${path.basename(outPath)} (${attempt.label})`);
        return outPath;
      } catch (err) {
        console.warn(`[assets] ${attempt.label} failed for ${label}: ${err.message}`);
      }
    }
  } else {
    console.warn(`[assets] FAL_KEY not present; using local studio visual for ${label}`);
  }

  const fallbackPath = path.join(PUBLIC_IMAGES_DIR, fallbackPublicFile);
  if (fs.existsSync(fallbackPath)) {
    await sharp(fallbackPath).png().toFile(outPath);
    console.log(`[assets] Used local fallback -> ${path.basename(outPath)}`);
    return outPath;
  }

  throw new Error(`Could not generate or locate fallback image for ${label}`);
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.json': 'application/json; charset=utf-8',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.wasm': 'application/wasm',
  };
  return map[ext] || 'application/octet-stream';
}

function startStaticDistServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let target = path.join(DIST_DIR, cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, ''));
      if (!target.startsWith(DIST_DIR)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        // Check HTML folder routes from SEO prerender or fallback to SPA index.html
        const htmlCandidate = path.join(DIST_DIR, cleanUrl.replace(/^\/+/, ''), 'index.html');
        target = fs.existsSync(htmlCandidate) ? htmlCandidate : path.join(DIST_DIR, 'index.html');
      }
      try {
        const data = fs.readFileSync(target);
        res.setHeader('Content-Type', getMimeType(target));
        res.statusCode = 200;
        res.end(data);
      } catch {
        res.statusCode = 500;
        res.end('Server error');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function captureStudioUiScreenshots() {
  const landingPath = path.join(ASSETS_DIR, 'ui-landing-hero.png');
  const editorPath = path.join(ASSETS_DIR, 'ui-editor-studio.png');

  if (isCachedFileValid(landingPath) && isCachedFileValid(editorPath)) {
    console.log('[assets] Cached UI captures already present.');
    return { landingPath, editorPath };
  }

  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.warn('[assets] dist/index.html missing; skipping Playwright UI screenshots.');
    return { landingPath: null, editorPath: null };
  }

  let server;
  let browser;
  try {
    const started = await startStaticDistServer();
    server = started.server;
    const baseUrl = started.baseUrl;

    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    if (!isCachedFileValid(landingPath)) {
      console.log('[assets] Capturing landing page UI screenshot...');
      await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1800);
      await page.screenshot({ path: landingPath, type: 'png' });
      console.log('[assets] Saved ui-landing-hero.png');
    }

    if (!isCachedFileValid(editorPath)) {
      console.log('[assets] Capturing Studio editor UI screenshot...');
      await page.addInitScript(() => {
        try {
          window.localStorage.setItem('kreathief_qa_bypass', '1');
        } catch {
          // Ignore storage error
        }
      });
      await page.goto(`${baseUrl}/editor`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page
        .locator('[data-testid="canvas-stage"], #side-panel')
        .first()
        .waitFor({ state: 'visible', timeout: 8000 })
        .catch(() => {});
      await page.waitForTimeout(1600);
      await page.screenshot({ path: editorPath, type: 'png' });
      console.log('[assets] Saved ui-editor-studio.png');
    }

    return { landingPath, editorPath };
  } catch (err) {
    console.warn(`[assets] Playwright UI capture warning: ${err.message}`);
    return { landingPath: fs.existsSync(landingPath) ? landingPath : null, editorPath: fs.existsSync(editorPath) ? editorPath : null };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (server) {
      await new Promise((res) => server.close(() => res()));
    }
  }
}

export async function prepareVideoAssets() {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  const falKey = loadFalKey();

  const squareHeroPath = path.join(ASSETS_DIR, 'nb3-hero-square.png');
  const wideHeroPath = path.join(ASSETS_DIR, 'nb3-hero-wide.png');
  const editorialPosterPath = path.join(ASSETS_DIR, 'nb3-editorial-poster.png');

  // 1. Square Luxury Studio Product Shot (Hero Source for Magic Expand & Design Director)
  await generateFalAssetWithFallback({
    falKey,
    outPath: squareHeroPath,
    label: 'square product hero',
    fallbackPublicFile: 'feature_cutout_mockup_1772615585150.webp',
    attempts: [
      {
        label: 'Nano Banana 3',
        endpoint: 'https://fal.run/google/nano-banana-3',
        body: {
          prompt:
            'High-fashion luxury obsidian matte perfume bottle centered on a wet volcanic dark slate plinth, warm champagne gold key rim lighting, subtle mist, clean dark moody studio seamless backdrop, crisp 85mm commercial advertising photography, zero text, zero labels, zero watermarks',
          aspect_ratio: '1:1',
        },
      },
      {
        label: 'FLUX Pro v1.1',
        endpoint: 'https://fal.run/fal-ai/flux-pro/v1.1',
        body: {
          prompt:
            'Luxury dark obsidian glass perfume bottle centered on wet dark slate, warm champagne gold rim light, minimalist moody studio backdrop, commercial product photography, zero text',
          image_size: 'square_hd',
        },
      },
      {
        label: 'FLUX Schnell',
        endpoint: 'https://fal.run/fal-ai/flux/schnell',
        body: {
          prompt:
            'Luxury dark obsidian perfume bottle centered on wet dark slate, warm gold rim lighting, moody studio photography, no text',
          image_size: 'square_hd',
        },
      },
    ],
  });

  // 2. Real Nano Banana 3 Outpainted 16:9 Scene (extending squareHeroPath seamlessly)
  if (!isCachedFileValid(wideHeroPath)) {
    const squareBuffer = fs.readFileSync(squareHeroPath);
    const squareDataUri = `data:image/png;base64,${squareBuffer.toString('base64')}`;

    await generateFalAssetWithFallback({
      falKey,
      outPath: wideHeroPath,
      label: '16:9 outpainted hero scene',
      fallbackPublicFile: 'feature_gen_fill_pro.webp',
      attempts: [
        {
          label: 'Nano Banana 3 Edit Outpaint 16:9',
          endpoint: 'https://fal.run/google/nano-banana-3/edit',
          body: {
            image_urls: [squareDataUri],
            prompt:
              'Seamlessly expand and outpaint the dark slate studio table, dramatic champagne gold rim reflections, and deep obsidian atmosphere left and right into a wide cinematic 16:9 composition while keeping the centered obsidian perfume bottle identical and unchanged. Zero text, no borders.',
            aspect_ratio: '16:9',
          },
        },
        {
          label: 'FLUX.2 Pro Edit Outpaint',
          endpoint: 'https://fal.run/fal-ai/flux-2-pro/edit',
          body: {
            image_urls: [squareDataUri],
            prompt:
              'Seamlessly expand the dark slate table and moody studio lighting outward left and right into a wide 16:9 frame while keeping the center bottle unchanged.',
          },
        },
      ],
    });
  } else {
    console.log('[assets] Cached: nb3-hero-wide.png');
  }

  // 3. Editorial Hero Poster Artwork (for Layer Explosion & Design Director showcase)
  await generateFalAssetWithFallback({
    falKey,
    outPath: editorialPosterPath,
    label: 'editorial sculptural sneaker poster art',
    fallbackPublicFile: 'feature_vector_mockup_1772615626869.webp',
    attempts: [
      {
        label: 'Nano Banana 3',
        endpoint: 'https://fal.run/google/nano-banana-3',
        body: {
          prompt:
            'Architectural luxury minimalist matte black and ivory sculptural sneaker floating over obsidian stone pedestal, dramatic editorial studio sidelight, ultra-clean dark atmosphere, commercial footwear campaign photography, zero text, zero watermarks',
          aspect_ratio: '3:4',
        },
      },
      {
        label: 'FLUX Pro v1.1',
        endpoint: 'https://fal.run/fal-ai/flux-pro/v1.1',
        body: {
          prompt:
            'Architectural minimalist matte black and ivory sculptural sneaker hovering over dark obsidian pedestal, dramatic editorial studio sidelight, clean dark background, zero text',
          image_size: 'portrait_4_3',
        },
      },
    ],
  });

  const { landingPath, editorPath } = await captureStudioUiScreenshots();

  return {
    assetsDir: ASSETS_DIR,
    squareHeroPath,
    wideHeroPath,
    editorialPosterPath,
    landingPath,
    editorPath,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  prepareVideoAssets()
    .then((result) => {
      console.log('[assets] Asset preparation complete:', result);
    })
    .catch((err) => {
      console.error('[assets] Failed:', err);
      process.exit(1);
    });
}
