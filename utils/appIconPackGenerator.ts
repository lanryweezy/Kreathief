/**
 * 1-Click App Icon & Launch Pack Generator
 *
 * Pure client-side generator that converts any square artwork or live Kreathief canvas
 * into a complete production-ready ZIP containing:
 *  - iOS Xcode AppIcon.appiconset (10 PNG sizes + valid Contents.json)
 *  - Android mipmap launcher icons + Play Store 512 + 432px Adaptive Foreground
 *  - Web/PWA favicons (16/32/48 PNG, real multi-res binary favicon.ico, 192/512/maskable,
 *    site.webmanifest, and head-tags.html)
 *  - 1200x630 OpenGraph Social Launch Card (og-launch-card-1200x630.png)
 */

import JSZip from 'jszip';

export interface AppIconTargetSpec {
  path: string;
  size: number;
  platform: 'ios' | 'android' | 'web';
  /** Extra inner safe-zone padding ratio (0..0.35), e.g. Android adaptive or PWA maskable */
  safePaddingRatio?: number;
  /** Whether to keep transparent background (e.g. Android adaptive foreground) */
  transparentBg?: boolean;
}

export interface AppIconPackOptions {
  appName: string;
  tagline?: string;
  backgroundColor: string;
  backgroundColorEnd?: string;
  useGradient?: boolean;
  /** Inner artwork padding percentage (0..25) applied on top of full-bleed square */
  paddingPercent?: number;
  includeIos?: boolean;
  includeAndroid?: boolean;
  includeWeb?: boolean;
  includeOgCard?: boolean;
}

export const APP_ICON_PACK_SPECS: readonly AppIconTargetSpec[] = [
  // iOS Xcode AppIcon.appiconset (full-bleed square; iOS applies squircle mask at OS level)
  { path: 'ios/AppIcon.appiconset/icon-1024.png', size: 1024, platform: 'ios' },
  { path: 'ios/AppIcon.appiconset/icon-180.png', size: 180, platform: 'ios' },
  { path: 'ios/AppIcon.appiconset/icon-167.png', size: 167, platform: 'ios' },
  { path: 'ios/AppIcon.appiconset/icon-152.png', size: 152, platform: 'ios' },
  { path: 'ios/AppIcon.appiconset/icon-120.png', size: 120, platform: 'ios' },
  { path: 'ios/AppIcon.appiconset/icon-87.png', size: 87, platform: 'ios' },
  { path: 'ios/AppIcon.appiconset/icon-80.png', size: 80, platform: 'ios' },
  { path: 'ios/AppIcon.appiconset/icon-76.png', size: 76, platform: 'ios' },
  { path: 'ios/AppIcon.appiconset/icon-60.png', size: 60, platform: 'ios' },
  { path: 'ios/AppIcon.appiconset/icon-40.png', size: 40, platform: 'ios' },

  // Android Play Store + mipmap densities + adaptive foreground
  { path: 'android/playstore-512.png', size: 512, platform: 'android' },
  { path: 'android/mipmap-xxxhdpi/ic_launcher.png', size: 192, platform: 'android' },
  { path: 'android/mipmap-xxhdpi/ic_launcher.png', size: 144, platform: 'android' },
  { path: 'android/mipmap-xhdpi/ic_launcher.png', size: 96, platform: 'android' },
  { path: 'android/mipmap-hdpi/ic_launcher.png', size: 72, platform: 'android' },
  { path: 'android/mipmap-mdpi/ic_launcher.png', size: 48, platform: 'android' },
  {
    path: 'android/adaptive/ic_launcher_foreground.png',
    size: 432,
    platform: 'android',
    safePaddingRatio: 0.17,
    transparentBg: true,
  },

  // Web & PWA favicons + touch + maskable icons
  { path: 'web/favicon-16x16.png', size: 16, platform: 'web' },
  { path: 'web/favicon-32x32.png', size: 32, platform: 'web' },
  { path: 'web/favicon-48x48.png', size: 48, platform: 'web' },
  { path: 'web/apple-touch-icon.png', size: 180, platform: 'web' },
  { path: 'web/icon-192.png', size: 192, platform: 'web' },
  { path: 'web/icon-512.png', size: 512, platform: 'web' },
  { path: 'web/icon-maskable-512.png', size: 512, platform: 'web', safePaddingRatio: 0.1 },
];

export function sanitizeAppSlug(name: string): string {
  return (
    (name || 'app')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'app'
  );
}

/**
 * Generates a valid Xcode AppIcon.appiconset/Contents.json manifest.
 */
export function buildXcodeContentsJson(): string {
  const payload = {
    images: [
      { size: '20x20', idiom: 'iphone', filename: 'icon-40.png', scale: '2x' },
      { size: '20x20', idiom: 'iphone', filename: 'icon-60.png', scale: '3x' },
      { size: '29x29', idiom: 'iphone', filename: 'icon-87.png', scale: '3x' },
      { size: '40x40', idiom: 'iphone', filename: 'icon-80.png', scale: '2x' },
      { size: '40x40', idiom: 'iphone', filename: 'icon-120.png', scale: '3x' },
      { size: '60x60', idiom: 'iphone', filename: 'icon-120.png', scale: '2x' },
      { size: '60x60', idiom: 'iphone', filename: 'icon-180.png', scale: '3x' },
      { size: '76x76', idiom: 'ipad', filename: 'icon-76.png', scale: '1x' },
      { size: '76x76', idiom: 'ipad', filename: 'icon-152.png', scale: '2x' },
      { size: '83.5x83.5', idiom: 'ipad', filename: 'icon-167.png', scale: '2x' },
      { size: '1024x1024', idiom: 'ios-marketing', filename: 'icon-1024.png', scale: '1x' },
    ],
    info: { version: 1, author: 'kreathief' },
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Generates a production-ready PWA site.webmanifest JSON.
 */
export function buildSiteWebManifest(appName: string, themeColor: string, backgroundColor: string): string {
  const cleanName = appName.trim() || 'My App';
  const shortName = cleanName.length > 14 ? cleanName.slice(0, 14).trim() : cleanName;
  const manifest = {
    name: cleanName,
    short_name: shortName,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    theme_color: themeColor,
    background_color: backgroundColor,
    display: 'standalone',
  };
  return JSON.stringify(manifest, null, 2);
}

/**
 * Generates drop-in HTML <head> icon and OpenGraph meta tags.
 */
export function buildHeadTagsSnippet(appName: string, themeColor: string): string {
  const safeName = (appName || 'My App').replace(/"/g, '&quot;');
  return [
    `<!-- ${safeName} App Icons & Launch Metadata (Generated with Kreathief) -->`,
    `<link rel="icon" href="/favicon.ico" sizes="any" />`,
    `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />`,
    `<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`,
    `<link rel="manifest" href="/site.webmanifest" />`,
    `<meta name="theme-color" content="${themeColor}" />`,
    `<meta property="og:image" content="/og-launch-card-1200x630.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
  ].join('\n');
}

/**
 * Encodes one or more PNG buffers (e.g., 16x16, 32x32, 48x48) into a standard
 * multi-resolution binary .ICO file (PNG-in-ICO format supported by all modern browsers & OSes).
 */
export function buildMultiResIcoBuffer(entries: Array<{ size: number; pngBytes: Uint8Array }>): Uint8Array {
  const count = entries.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const dirTotal = headerSize + count * dirEntrySize;
  const payloadTotal = entries.reduce((sum, e) => sum + e.pngBytes.byteLength, 0);

  const out = new Uint8Array(dirTotal + payloadTotal);
  const view = new DataView(out.buffer);

  // ICONDIR header: reserved (0), type (1 = ICO), count
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, count, true);

  let dataOffset = dirTotal;
  for (let i = 0; i < count; i++) {
    const entry = entries[i]!;
    const base = headerSize + i * dirEntrySize;
    const dim = entry.size >= 256 ? 0 : entry.size;
    out[base] = dim; // width (0 means 256)
    out[base + 1] = dim; // height (0 means 256)
    out[base + 2] = 0; // color palette count
    out[base + 3] = 0; // reserved
    view.setUint16(base + 4, 1, true); // color planes
    view.setUint16(base + 6, 32, true); // bits per pixel
    view.setUint32(base + 8, entry.pngBytes.byteLength, true); // size of image data
    view.setUint32(base + 12, dataOffset, true); // offset from start of file

    out.set(entry.pngBytes, dataOffset);
    dataOffset += entry.pngBytes.byteLength;
  }

  return out;
}

export function buildReadmeText(appName: string): string {
  return [
    `${appName || 'App'} - Complete App Icon & Launch Pack`,
    `Generated with Kreathief Studio (https://www.kreathief.com/tools/app-icon-generator)`,
    '',
    '1. iOS / Xcode:',
    '   Drag the ios/AppIcon.appiconset folder directly into Assets.xcassets in Xcode.',
    '',
    '2. Android / Flutter:',
    '   Copy android/mipmap-* folders into android/app/src/main/res/.',
    '   Upload android/playstore-512.png to Google Play Console.',
    '   Use android/adaptive/ic_launcher_foreground.png for Android 8+ adaptive launcher icons.',
    '',
    '3. Web / Next.js / Vite / PWA:',
    '   Copy all files inside web/ into your public/ folder.',
    '   Paste the tags from web/head-tags.html into your HTML <head>.',
    '',
    '4. Social Sharing (OpenGraph):',
    '   Copy social/og-launch-card-1200x630.png into public/ for rich X, LinkedIn, Slack, and iMessage previews.',
  ].join('\n');
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load icon source image.'));
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Multi-step high-quality downscaler so tiny 16px and 32px favicons stay crisp.
 */
function progressiveResizeToCanvas(source: HTMLCanvasElement, targetSize: number): HTMLCanvasElement {
  let current = source;
  while (current.width / 2 >= targetSize * 1.15) {
    const nextW = Math.max(targetSize, Math.round(current.width / 2));
    const step = document.createElement('canvas');
    step.width = nextW;
    step.height = nextW;
    const sctx = step.getContext('2d');
    if (!sctx) {
      break;
    }
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(current, 0, 0, nextW, nextW);
    current = step;
  }

  if (current.width === targetSize && current.height === targetSize) {
    return current;
  }

  const out = document.createElement('canvas');
  out.width = targetSize;
  out.height = targetSize;
  const octx = out.getContext('2d');
  if (!octx) {
    return current;
  }
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(current, 0, 0, targetSize, targetSize);
  return out;
}

function renderMasterIconCanvas(
  img: HTMLImageElement,
  size: number,
  options: AppIconPackOptions,
  extraPaddingRatio = 0,
  transparentBg = false
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  if (!transparentBg) {
    if (options.useGradient && options.backgroundColorEnd) {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, options.backgroundColor);
      grad.addColorStop(1, options.backgroundColorEnd);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = options.backgroundColor || '#0f172a';
    }
    ctx.fillRect(0, 0, size, size);
  }

  const basePad = Math.max(0, Math.min(0.28, (options.paddingPercent ?? 0) / 100));
  const totalPad = Math.min(0.38, basePad + extraPaddingRatio);
  const avail = size * (1 - totalPad * 2);

  const natW = img.naturalWidth || img.width || size;
  const natH = img.naturalHeight || img.height || size;
  const scale = Math.min(avail / natW, avail / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const dx = (size - drawW) / 2;
  const dy = (size - drawH) / 2;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);
  return canvas;
}

function renderOgLaunchCardCanvas(masterIcon: HTMLCanvasElement, options: AppIconPackOptions): HTMLCanvasElement {
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  // Deep editorial backdrop tinted with the icon's primary palette
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#09090d');
  bg.addColorStop(1, '#141521');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient accent spotlight behind icon
  const glow = ctx.createRadialGradient(290, H / 2, 20, 290, H / 2, 340);
  glow.addColorStop(0, `${options.backgroundColor || '#6366f1'}66`);
  glow.addColorStop(1, 'rgba(9,9,13,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Squircle-clipped app icon with studio drop shadow
  const iconSize = 276;
  const ix = 132;
  const iy = Math.round((H - iconSize) / 2);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 20;
  drawRoundedRectPath(ctx, ix, iy, iconSize, iconSize, iconSize * 0.225);
  ctx.fillStyle = options.backgroundColor || '#0f172a';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, ix, iy, iconSize, iconSize, iconSize * 0.225);
  ctx.clip();
  ctx.drawImage(masterIcon, ix, iy, iconSize, iconSize);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, ix, iy, iconSize, iconSize, iconSize * 0.225);
  ctx.stroke();

  // Right-side launch typography
  const tx = 468;
  const title = (options.appName || 'My App').trim();
  const tagline = (options.tagline || 'Available on iOS, Android & Web').trim();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 72px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 22), tx, H / 2 - 36);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 30px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(tagline.slice(0, 48), tx, H / 2 + 34);

  // Clean platform pill badge
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  drawRoundedRectPath(ctx, tx, H / 2 + 86, 260, 42, 21);
  ctx.fill();
  ctx.fillStyle = '#e4e4e7';
  ctx.font = '600 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('iOS  |  ANDROID  |  WEB', tx + 26, H / 2 + 108);

  return canvas;
}

async function canvasToPngUint8Array(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas PNG export failed'))), 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Generates a complete downloadable ZIP Blob containing all selected platform app icons,
 * Xcode Contents.json, PWA site.webmanifest, multi-resolution favicon.ico, and 1200x630 OG card.
 */
export async function generateAppIconLaunchPackZip(
  sourceImageUrl: string,
  options: AppIconPackOptions,
  onProgress?: (percent: number, stage: string) => void
): Promise<{ blob: Blob; filename: string; fileCount: number }> {
  const includeIos = options.includeIos !== false;
  const includeAndroid = options.includeAndroid !== false;
  const includeWeb = options.includeWeb !== false;
  const includeOgCard = options.includeOgCard !== false;

  onProgress?.(5, 'Loading source artwork...');
  const img = await loadImageElement(sourceImageUrl);

  const zip = new JSZip();
  let fileCount = 0;

  const masterFull = renderMasterIconCanvas(img, 1024, options, 0, false);
  const masterMaskable = renderMasterIconCanvas(img, 1024, options, 0.1, false);
  const masterAdaptive = renderMasterIconCanvas(img, 1024, options, 0.17, true);

  const activeSpecs = APP_ICON_PACK_SPECS.filter(
    (spec) =>
      (spec.platform === 'ios' && includeIos) ||
      (spec.platform === 'android' && includeAndroid) ||
      (spec.platform === 'web' && includeWeb)
  );

  const icoFrames: Array<{ size: number; pngBytes: Uint8Array }> = [];

  for (let i = 0; i < activeSpecs.length; i++) {
    const spec = activeSpecs[i]!;
    const pct = 12 + Math.round(((i + 1) / Math.max(1, activeSpecs.length)) * 72);
    onProgress?.(pct, `Rendering ${spec.path} (${spec.size}x${spec.size})...`);

    const master = spec.transparentBg ? masterAdaptive : spec.safePaddingRatio ? masterMaskable : masterFull;
    const resized = progressiveResizeToCanvas(master, spec.size);
    const pngBytes = await canvasToPngUint8Array(resized);
    zip.file(spec.path, pngBytes);
    fileCount++;

    if (spec.platform === 'web' && (spec.size === 16 || spec.size === 32 || spec.size === 48)) {
      icoFrames.push({ size: spec.size, pngBytes });
    }
  }

  if (includeIos) {
    zip.file('ios/AppIcon.appiconset/Contents.json', buildXcodeContentsJson());
    fileCount++;
  }

  if (includeWeb) {
    if (icoFrames.length > 0) {
      zip.file('web/favicon.ico', buildMultiResIcoBuffer(icoFrames));
      fileCount++;
    }
    zip.file(
      'web/site.webmanifest',
      buildSiteWebManifest(options.appName, options.backgroundColor, options.backgroundColor)
    );
    zip.file('web/head-tags.html', buildHeadTagsSnippet(options.appName, options.backgroundColor));
    fileCount += 2;
  }

  if (includeOgCard) {
    onProgress?.(90, 'Composing 1200x630 OpenGraph launch card...');
    const ogCanvas = renderOgLaunchCardCanvas(masterFull, options);
    const ogBytes = await canvasToPngUint8Array(ogCanvas);
    zip.file('social/og-launch-card-1200x630.png', ogBytes);
    fileCount++;
  }

  zip.file('README.txt', buildReadmeText(options.appName));
  fileCount++;

  onProgress?.(96, 'Compressing Launch Pack ZIP...');
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  const slug = sanitizeAppSlug(options.appName);

  onProgress?.(100, 'Launch Pack ready.');
  return {
    blob,
    filename: `${slug}-app-icon-launch-pack.zip`,
    fileCount,
  };
}
