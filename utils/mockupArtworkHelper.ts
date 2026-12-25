/**
 * Deterministic Mockup Artwork Utilities ($0 credits, client-side Canvas2D)
 *
 * - Calibrated 1-click Studio Lighting Moods (Softbox, Daylight, Moody, Glossy Rim)
 * - Instant white-background knockout for JPEG/opaque logos on dark garments
 * - Crisp vector sample emblem so users on an empty canvas can preview finishes in 1 click
 */

export type MockupLightingPresetId = 'softbox' | 'daylight' | 'moody' | 'glossy-rim';

export interface MockupLightingPreset {
  id: MockupLightingPresetId;
  label: string;
  shadowIntensity: number;
  reflectionIntensity: number;
  lightingBrightness: number;
  lightingContrast: number;
}

export interface MockupBackdropOption {
  id: 'original' | 'warm-sand' | 'studio-mist' | 'obsidian' | 'gradient' | 'transparent' | 'custom';
  label: string;
  swatch: string;
}

export const STUDIO_GRADIENT_PRESETS: Array<{
  id: 'sunset' | 'ocean' | 'sage' | 'violet';
  label: string;
  css: string;
}> = [
  { id: 'sunset', label: 'Sunset', css: 'linear-gradient(135deg, #f7d8c6 0%, #e0ced4 52%, #bac4e0 100%)' },
  { id: 'ocean', label: 'Ocean', css: 'linear-gradient(135deg, #cce8f8 0%, #b8d2f0 52%, #a4bae8 100%)' },
  { id: 'sage', label: 'Sage', css: 'linear-gradient(135deg, #d8eee0 0%, #cbe2d7 52%, #bed4ce 100%)' },
  { id: 'violet', label: 'Noir Violet', css: 'linear-gradient(135deg, #30244a 0%, #1e1a34 52%, #121422 100%)' },
];

export function nextStudioGradientPreset(
  current: 'sunset' | 'ocean' | 'sage' | 'violet'
): 'sunset' | 'ocean' | 'sage' | 'violet' {
  const order: Array<'sunset' | 'ocean' | 'sage' | 'violet'> = ['sunset', 'ocean', 'sage', 'violet'];
  return order[(order.indexOf(current) + 1) % order.length];
}

export const STUDIO_GOBO_OPTIONS: Array<{ id: 'none' | 'blinds' | 'palm' | 'window' | 'sunbeam'; label: string }> = [
  { id: 'none', label: 'Off' },
  { id: 'blinds', label: 'Blinds' },
  { id: 'palm', label: 'Palm' },
  { id: 'window', label: 'Window' },
  { id: 'sunbeam', label: 'Beam' },
];

export const FABRIC_WASH_OPTIONS: Array<{
  id: 'clean' | 'heavy-cotton' | 'acid-wash' | 'heather';
  label: string;
}> = [
  { id: 'clean', label: 'Clean' },
  { id: 'heavy-cotton', label: '450GSM' },
  { id: 'acid-wash', label: 'Acid' },
  { id: 'heather', label: 'Heather' },
];

export interface SecondaryZonePreset {
  id: 'neck_tag' | 'left_sleeve' | 'right_sleeve' | 'hem_patch';
  label: string;
  top: number;
  left: number;
  width: number;
  rotate: number;
}

export const SECONDARY_PRINT_ZONE_PRESETS: SecondaryZonePreset[] = [
  { id: 'neck_tag', label: 'Neck', top: 37, left: 45, width: 10, rotate: 0 },
  { id: 'left_sleeve', label: 'L Sleeve', top: 58, left: 26, width: 10, rotate: 16 },
  { id: 'right_sleeve', label: 'R Sleeve', top: 58, left: 65, width: 10, rotate: -16 },
  { id: 'hem_patch', label: 'Hem Tag', top: 73, left: 56, width: 9, rotate: 0 },
];

export type SecondaryFinishOption =
  | 'auto'
  | 'dtg'
  | 'screen_print'
  | 'puff_print'
  | 'vintage_cracked'
  | 'embroidery'
  | 'gold_foil'
  | 'silver_foil'
  | 'deboss';

export const SECONDARY_FINISH_OPTIONS: Array<{ id: SecondaryFinishOption; label: string }> = [
  { id: 'auto', label: 'Same' },
  { id: 'embroidery', label: 'Embroidery' },
  { id: 'puff_print', label: '3D Puff' },
  { id: 'dtg', label: 'DTG' },
  { id: 'vintage_cracked', label: 'Vintage' },
  { id: 'gold_foil', label: 'Gold Foil' },
  { id: 'silver_foil', label: 'Silver' },
  { id: 'deboss', label: 'Deboss' },
];

export interface MultiZoneComboPreset {
  id: 'chest_sleeve' | 'neck_center' | 'chest_hem';
  label: string;
  subtitle: string;
  primaryZone: 'left_chest' | 'center_hero';
  primaryFinish: SecondaryFinishOption;
  secondaryZoneId: SecondaryZonePreset['id'];
  secondaryFinish: SecondaryFinishOption;
}

export const MULTI_ZONE_COMBO_PRESETS: MultiZoneComboPreset[] = [
  {
    id: 'chest_sleeve',
    label: 'Chest + Sleeve',
    subtitle: 'Embroidery + 3D Puff',
    primaryZone: 'left_chest',
    primaryFinish: 'embroidery',
    secondaryZoneId: 'right_sleeve',
    secondaryFinish: 'puff_print',
  },
  {
    id: 'neck_center',
    label: 'Neck + Center',
    subtitle: '3D Puff + Woven Tag',
    primaryZone: 'center_hero',
    primaryFinish: 'puff_print',
    secondaryZoneId: 'neck_tag',
    secondaryFinish: 'screen_print',
  },
  {
    id: 'chest_hem',
    label: 'Chest + Hem',
    subtitle: 'DTG + Woven Patch',
    primaryZone: 'left_chest',
    primaryFinish: 'dtg',
    secondaryZoneId: 'hem_patch',
    secondaryFinish: 'embroidery',
  },
];

export const ARTWORK_INK_TINT_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: 'Original', hex: '' },
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Vintage Cream', hex: '#F3EAD8' },
  { name: 'Jet Black', hex: '#141416' },
  { name: 'Metallic Gold', hex: '#D4AF37' },
  { name: 'Crimson', hex: '#DC2626' },
];

export const MOCKUP_ASPECT_OPTIONS: Array<{ id: '1:1' | '4:5' | '9:16' | '16:9'; label: string; hint: string }> = [
  { id: '1:1', label: '1:1', hint: 'Square / Shopify' },
  { id: '4:5', label: '4:5', hint: 'Instagram Feed' },
  { id: '9:16', label: '9:16', hint: 'Story / Reels / TikTok' },
  { id: '16:9', label: '16:9', hint: 'Website Hero / X' },
];

export function computeFramedCanvasSize(
  srcW: number,
  srcH: number,
  aspect: '1:1' | '4:5' | '9:16' | '16:9'
): { width: number; height: number } {
  if (aspect === '1:1' || srcW <= 0 || srcH <= 0) {
    return { width: srcW, height: srcH };
  }
  const targetRatio = aspect === '4:5' ? 4 / 5 : aspect === '9:16' ? 9 / 16 : 16 / 9;
  if (srcW / srcH > targetRatio) {
    return { width: srcW, height: Math.round(srcW / targetRatio) };
  }
  return { width: Math.round(srcH * targetRatio), height: srcH };
}

/**
 * Returns the inner 1:1 product rectangle percentage inside a framed studio canvas
 * so on-stage drag, corner resize, rotation, and safe print-zone guides stay pixel-aligned
 * across 1:1, 4:5, 9:16, and 16:9 frames.
 */
export function getFramedProductBoundsPct(aspect: '1:1' | '4:5' | '9:16' | '16:9'): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  if (aspect === '4:5') {
    return { left: 0, top: 10, width: 100, height: 80 };
  }
  if (aspect === '9:16') {
    return { left: 0, top: 21.875, width: 100, height: 56.25 };
  }
  if (aspect === '16:9') {
    return { left: 21.875, top: 0, width: 56.25, height: 100 };
  }
  return { left: 0, top: 0, width: 100, height: 100 };
}

export const MOCKUP_BACKDROP_OPTIONS: MockupBackdropOption[] = [
  { id: 'original', label: 'Orig', swatch: '#FFFFFF' },
  { id: 'warm-sand', label: 'Sand', swatch: '#EAE3D6' },
  { id: 'studio-mist', label: 'Mist', swatch: '#D8DCE3' },
  { id: 'obsidian', label: 'Dark', swatch: '#111218' },
  { id: 'transparent', label: 'PNG', swatch: 'repeating-conic-gradient(#3f3f46 0% 25%, #18181b 0% 50%) 50% / 8px 8px' },
];

export const MOCKUP_LIGHTING_PRESETS: MockupLightingPreset[] = [
  {
    id: 'softbox',
    label: 'Softbox',
    shadowIntensity: 1.0,
    reflectionIntensity: 0.15,
    lightingBrightness: 102,
    lightingContrast: 104,
  },
  {
    id: 'daylight',
    label: 'Daylight',
    shadowIntensity: 0.6,
    reflectionIntensity: 0.1,
    lightingBrightness: 110,
    lightingContrast: 102,
  },
  {
    id: 'moody',
    label: 'Moody',
    shadowIntensity: 1.7,
    reflectionIntensity: 0.25,
    lightingBrightness: 92,
    lightingContrast: 118,
  },
  {
    id: 'glossy-rim',
    label: 'Glossy',
    shadowIntensity: 1.2,
    reflectionIntensity: 0.65,
    lightingBrightness: 105,
    lightingContrast: 112,
  },
];

/**
 * Generates a crisp transparent vector emblem PNG data URL so users opening Mockup Studio
 * on a blank canvas can test DTG, 3D Puff, Embroidery, and Foil finishes in 1 click.
 */
export function buildSampleStudioEmblemDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
    <g fill="none" stroke="#F59E0B" stroke-width="18">
      <circle cx="400" cy="400" r="320" stroke-opacity="0.92"/>
      <circle cx="400" cy="400" r="286" stroke-width="4" stroke-dasharray="14 10" stroke-opacity="0.65"/>
    </g>
    <text x="400" y="345" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-size="112" font-weight="900" letter-spacing="8" fill="#FFFFFF">KREATHIEF</text>
    <rect x="210" y="382" width="380" height="6" rx="3" fill="#F59E0B"/>
    <text x="400" y="456" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="40" font-weight="700" letter-spacing="14" fill="#F5F5F5">STUDIO EDITION</text>
    <text x="400" y="535" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="700" letter-spacing="10" fill="#F59E0B">LAGOS · LONDON · 2027</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Pure RGBA pixel buffer white-background knockout with soft anti-aliased edge feathering.
 * Turns near-white pixels (and high-luma low-saturation halo pixels) transparent so JPEG logos
 * sit cleanly on dark hoodies/totes with zero white box ($0 credits).
 */
export function knockOutWhiteRgbaBuffer(
  data: Uint8ClampedArray,
  threshold = 232,
  featherRange = 28
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data);
  const softFloor = Math.max(0, threshold - featherRange);

  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    const a = out[i + 3];
    if (a === 0) {
      continue;
    }

    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    const chroma = maxC - minC;

    // Only knock out low-saturation near-white background pixels (preserves bright yellows/creams)
    if (chroma <= 26 && minC >= softFloor) {
      if (minC >= threshold) {
        out[i + 3] = 0;
      } else {
        const t = (threshold - minC) / Math.max(1, featherRange);
        out[i + 3] = Math.round(a * Math.max(0, Math.min(1, t)));
      }
    }
  }
  return out;
}

/**
 * Pure RGBA pixel buffer ink inversion (preserves alpha & chromatic accents while flipping
 * dark ink <-> white ink so a single black logo adapts cleanly to dark hoodies at $0 credits).
 */
export function invertInkRgbaBuffer(data: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data);
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) {
      continue;
    }
    out[i] = 255 - out[i];
    out[i + 1] = 255 - out[i + 1];
    out[i + 2] = 255 - out[i + 2];
  }
  return out;
}

/**
 * Pure RGBA pixel buffer monochrome ink recolor (preserves alpha and subtle internal shading
 * while printing any logo cleanly in crisp white, cream, jet black, gold, or brand hex at $0 credits).
 */
export function tintArtworkRgbaBuffer(data: Uint8ClampedArray, hexColor: string): Uint8ClampedArray {
  const clean = hexColor.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return new Uint8ClampedArray(data);
  }
  const tr = parseInt(clean.slice(0, 2), 16);
  const tg = parseInt(clean.slice(2, 4), 16);
  const tb = parseInt(clean.slice(4, 6), 16);

  const out = new Uint8ClampedArray(data);
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] === 0) {
      continue;
    }
    // Preserve subtle internal luminance variation (18%) so layered emblems stay crisp without washing out
    const luma = (0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2]) / 255;
    const shade = 0.88 + luma * 0.14;
    out[i] = Math.min(255, Math.round(tr * shade));
    out[i + 1] = Math.min(255, Math.round(tg * shade));
    out[i + 2] = Math.min(255, Math.round(tb * shade));
  }
  return out;
}

/**
 * Loads an image data/blob URL into an offscreen canvas and applies optional white-background
 * knockout + ink inversion + monochrome ink recolor in a single deterministic $0 pass.
 */
export async function processArtworkFromUrl(
  src: string,
  options: { knockOutWhite?: boolean; invertInk?: boolean; tintColor?: string; threshold?: number }
): Promise<string> {
  const hasTint = Boolean(options.tintColor && /^#[0-9a-fA-F]{6}$/.test(options.tintColor));
  if (!options.knockOutWhite && !options.invertInk && !hasTint) {
    return src;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load artwork for processing'));
    img.src = src;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 1000;
  canvas.height = img.naturalHeight || 1000;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return src;
  }
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let pixels: Uint8ClampedArray = imgData.data;
  if (options.knockOutWhite) {
    pixels = knockOutWhiteRgbaBuffer(pixels, options.threshold ?? 232);
  }
  if (options.invertInk) {
    pixels = invertInkRgbaBuffer(pixels);
  }
  if (hasTint && options.tintColor) {
    pixels = tintArtworkRgbaBuffer(pixels, options.tintColor);
  }
  imgData.data.set(pixels);
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

export async function knockOutWhiteBackgroundFromUrl(src: string, threshold = 232): Promise<string> {
  return processArtworkFromUrl(src, { knockOutWhite: true, threshold });
}

export interface ColorwayDropSwatch {
  name: string;
  hex: string;
}

export const DEFAULT_COLORWAY_DROP_PALETTE: ColorwayDropSwatch[] = [
  { name: 'Off-White', hex: '#F4F1EA' },
  { name: 'Charcoal', hex: '#2B2D30' },
  { name: 'Forest', hex: '#1F4037' },
  { name: 'Sand', hex: '#D8CBB8' },
];

/**
 * Selects 4 distinct colorways for a 1-click Brand Drop Contact Sheet, prioritizing
 * up to 2 valid hex colors from the user's active Brand Kit followed by studio neutrals.
 */
export function selectColorwayDropPalette(brandColors: string[] = []): ColorwayDropSwatch[] {
  const validHex = brandColors
    .map((c) =>
      String(c || '')
        .trim()
        .toUpperCase()
    )
    .filter((c) => /^#[0-9A-F]{6}$/.test(c));

  const picked: ColorwayDropSwatch[] = [];
  const seen = new Set<string>();

  for (const hex of validHex.slice(0, 2)) {
    if (!seen.has(hex)) {
      seen.add(hex);
      picked.push({ name: `Brand ${picked.length + 1}`, hex });
    }
  }
  for (const fallback of DEFAULT_COLORWAY_DROP_PALETTE) {
    if (picked.length >= 4) {
      break;
    }
    const upper = fallback.hex.toUpperCase();
    if (!seen.has(upper)) {
      seen.add(upper);
      picked.push({ name: fallback.name, hex: upper });
    }
  }
  return picked.slice(0, 4);
}

/**
 * Composites 4 rendered colorway mockup images into a clean 1600x1600 2x2 editorial
 * Brand Drop Contact Sheet ($0 credits, deterministic Canvas2D).
 */
export async function composeColorwayContactSheet(
  items: Array<{ name: string; hex: string; src: string }>,
  productTitle: string
): Promise<string> {
  const SIZE = 1600;
  const PAD = 56;
  const HEADER_H = 92;
  const GAP = 32;
  const CELL_W = Math.floor((SIZE - PAD * 2 - GAP) / 2);
  const CELL_H = Math.floor((SIZE - PAD * 2 - HEADER_H - GAP) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D context for contact sheet');
  }

  // Obsidian studio background
  ctx.fillStyle = '#0C0D12';
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Header
  ctx.fillStyle = '#FAFAFA';
  ctx.font = '700 34px Inter, Arial, sans-serif';
  ctx.fillText(productTitle.toUpperCase(), PAD, PAD + 36);
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 18px Inter, Arial, sans-serif';
  ctx.fillText('4-COLORWAY STUDIO DROP · KREATHIEF', PAD, PAD + 66);

  const loadedImgs = await Promise.all(
    items.slice(0, 4).map(
      (item) =>
        new Promise<{ item: typeof item; img: HTMLImageElement }>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve({ item, img });
          img.onerror = () => reject(new Error(`Failed to load colorway ${item.name}`));
          img.src = item.src;
        })
    )
  );

  loadedImgs.forEach(({ item, img }, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = PAD + col * (CELL_W + GAP);
    const y = PAD + HEADER_H + row * (CELL_H + GAP);
    const labelBarH = 54;
    const imgAreaH = CELL_H - labelBarH;

    // Card frame
    ctx.fillStyle = '#14151C';
    ctx.fillRect(x, y, CELL_W, CELL_H);

    // Draw image cover-fit inside upper image area
    const imgAspect = (img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1);
    const boxAspect = CELL_W / Math.max(1, imgAreaH);
    let dw = CELL_W;
    let dh = imgAreaH;
    let dx = x;
    let dy = y;
    if (imgAspect > boxAspect) {
      dh = Math.round(CELL_W / imgAspect);
      dy = y + Math.round((imgAreaH - dh) / 2);
    } else {
      dw = Math.round(imgAreaH * imgAspect);
      dx = x + Math.round((CELL_W - dw) / 2);
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, CELL_W, imgAreaH);
    ctx.drawImage(img, dx, dy, dw, dh);

    // Bottom colorway swatch footer bar
    ctx.fillStyle = '#14151C';
    ctx.fillRect(x, y + imgAreaH, CELL_W, labelBarH);

    // Swatch dot (uses exact hex color or studio gold dot for product-grid tags)
    ctx.beginPath();
    ctx.arc(x + 26, y + imgAreaH + labelBarH / 2, 9, 0, Math.PI * 2);
    ctx.fillStyle = /^#[0-9a-fA-F]{6}$/.test(item.hex) ? item.hex : '#F59E0B';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Name + Hex label
    ctx.fillStyle = '#FAFAFA';
    ctx.font = '600 18px Inter, Arial, sans-serif';
    ctx.fillText(item.name, x + 48, y + imgAreaH + 33);
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 15px monospace';
    ctx.fillText(item.hex.toUpperCase(), x + CELL_W - 96, y + imgAreaH + 33);
  });

  return canvas.toDataURL('image/jpeg', 0.94);
}

/**
 * Curated 4-product local/flagship lineup for 1-click Brand Lookbook Grid export ($0 credits).
 */
export const FLAGSHIP_PRODUCT_DROP_IDS = [
  'streetwear_hoodie_flatlay',
  'streetwear_quarterzip_flatlay',
  'streetwear_sweatpants_flatlay',
  'streetwear_dipdye_trousers',
] as const;

/**
 * Composites 4 different mocked-up products into a single 1600x1600 2x2 Brand Drop
 * Lookbook Sheet ($0 credits, deterministic Canvas2D).
 */
export async function composeProductLookbookGrid(
  items: Array<{ title: string; subtitle: string; src: string }>,
  collectionTitle = 'BRAND DROP LOOKBOOK'
): Promise<string> {
  return composeColorwayContactSheet(
    items.slice(0, 4).map((it) => ({
      name: it.title.slice(0, 26),
      hex: it.subtitle.slice(0, 12),
      src: it.src,
    })),
    collectionTitle
  );
}

/**
 * Computes mean BT.709 luminance (0..1) of visible non-transparent pixels in an RGBA buffer.
 * Used to detect invisible black-on-black or white-on-white logo placements ($0 credits).
 */
export function estimateRgbaMeanLuminance(data: Uint8ClampedArray): number | null {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 40) {
      continue;
    }
    const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    sum += lum;
    count += 1;
  }
  return count > 0 ? sum / count : null;
}

/**
 * Returns true when visible artwork ink will blend invisibly into the garment tone
 * (e.g., light ink > 0.70 on a light shirt, or dark ink < 0.26 on a dark hoodie).
 */
export function hasLowInkContrast(
  artworkMeanLuminance: number | null,
  surfaceTone: 'light' | 'dark' | undefined,
  substrateColor?: string
): boolean {
  if (artworkMeanLuminance === null) {
    return false;
  }
  let effectiveTone = surfaceTone;
  if (substrateColor && /^#[0-9a-fA-F]{6}$/.test(substrateColor)) {
    const clean = substrateColor.slice(1);
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const subLum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    effectiveTone = subLum >= 0.52 ? 'light' : 'dark';
  }
  if (effectiveTone === 'light') {
    return artworkMeanLuminance > 0.7;
  }
  if (effectiveTone === 'dark') {
    return artworkMeanLuminance < 0.26;
  }
  return false;
}

export async function estimateArtworkLuminanceFromUrl(src: string): Promise<number | null> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load artwork for luminance check'));
    img.src = src;
  });
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (!ctx) {
    return null;
  }
  ctx.drawImage(img, 0, 0, 96, 96);
  const { data } = ctx.getImageData(0, 0, 96, 96);
  return estimateRgbaMeanLuminance(data);
}

export interface SavedMockupLook {
  id: string;
  name: string;
  substrateColor: string;
  backdropMode: 'original' | 'warm-sand' | 'studio-mist' | 'obsidian' | 'gradient' | 'transparent' | 'custom';
  customBackdropColor?: string;
  gradientPreset?: 'sunset' | 'ocean' | 'sage' | 'violet';
  canvasAspect?: '1:1' | '4:5' | '9:16' | '16:9';
  goboOverlay?: 'none' | 'blinds' | 'palm' | 'window' | 'sunbeam';
  fabricWash?: 'clean' | 'heavy-cotton' | 'acid-wash' | 'heather';
  artworkTintColor?: string;
  printFinish: string;
  lightingPreset: MockupLightingPresetId | null;
  shadowIntensity: number;
  reflectionIntensity: number;
  lightingBrightness: number;
  lightingContrast: number;
  allOverPattern?: boolean;
  patternRepeatStyle?: 'brick' | 'grid' | 'diagonal';
  artworkMaskShape?: 'none' | 'rounded' | 'circle' | 'soft-fade';
}

export const CURATED_STARTER_MOCKUP_LOOKS: SavedMockupLook[] = [
  {
    id: 'starter_editorial',
    name: 'Editorial',
    substrateColor: '',
    backdropMode: 'warm-sand',
    printFinish: 'dtg',
    lightingPreset: 'softbox',
    shadowIntensity: 1.0,
    reflectionIntensity: 0.15,
    lightingBrightness: 102,
    lightingContrast: 104,
    allOverPattern: false,
    patternRepeatStyle: 'brick',
    artworkMaskShape: 'none',
  },
  {
    id: 'starter_luxury_foil',
    name: 'Luxury Foil',
    substrateColor: '',
    backdropMode: 'obsidian',
    printFinish: 'gold_foil',
    lightingPreset: 'moody',
    shadowIntensity: 1.7,
    reflectionIntensity: 0.25,
    lightingBrightness: 92,
    lightingContrast: 118,
    allOverPattern: false,
    patternRepeatStyle: 'brick',
    artworkMaskShape: 'none',
  },
  {
    id: 'starter_couture_aop',
    name: 'Couture AOP',
    substrateColor: '',
    backdropMode: 'warm-sand',
    printFinish: 'gold_foil',
    lightingPreset: 'moody',
    shadowIntensity: 1.7,
    reflectionIntensity: 0.25,
    lightingBrightness: 92,
    lightingContrast: 118,
    allOverPattern: true,
    patternRepeatStyle: 'diagonal',
    artworkMaskShape: 'none',
  },
];

const SAVED_LOOKS_KEY = 'kreathief_mockup_saved_looks_v1';
const RECENT_MOCKUPS_KEY = 'kreathief_mockup_recent_v1';
const SESSION_STATE_KEY = 'kreathief_mockup_session_v1';

export interface MockupStudioSessionState {
  activeMockupId?: string;
  backdropMode?: 'original' | 'warm-sand' | 'studio-mist' | 'obsidian' | 'gradient' | 'transparent' | 'custom';
  customBackdropColor?: string;
  gradientPreset?: 'sunset' | 'ocean' | 'sage' | 'violet';
  canvasAspect?: '1:1' | '4:5' | '9:16' | '16:9';
  goboOverlay?: 'none' | 'blinds' | 'palm' | 'window' | 'sunbeam';
  fabricWash?: 'clean' | 'heavy-cotton' | 'acid-wash' | 'heather';
  printFinish?: string;
  substrateColor?: string;
  artworkTintColor?: string;
  lightingPreset?: MockupLightingPresetId | null;
  exportFormat?: MockupExportFormat;
  exportResolution?: 1200 | 2400;
}

export function loadMockupSessionState(): MockupStudioSessionState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(SESSION_STATE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as MockupStudioSessionState) : {};
  } catch {
    return {};
  }
}

export function saveMockupSessionState(state: MockupStudioSessionState): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(SESSION_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadRecentMockupIds(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(RECENT_MOCKUPS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function recordRecentMockupId(mockupId: string): string[] {
  if (!mockupId || mockupId === 'custom') {
    return loadRecentMockupIds();
  }
  const existing = loadRecentMockupIds().filter((id) => id !== mockupId);
  const updated = [mockupId, ...existing].slice(0, 8);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(RECENT_MOCKUPS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota errors
    }
  }
  return updated;
}

export function loadSavedMockupLooks(): SavedMockupLook[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(SAVED_LOOKS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveMockupLook(look: Omit<SavedMockupLook, 'id'>): SavedMockupLook[] {
  const existing = loadSavedMockupLooks();
  const next: SavedMockupLook = {
    ...look,
    id: `look_${Date.now()}_${existing.length}`,
  };
  const updated = [next, ...existing.filter((item) => item.name !== look.name)].slice(0, 6);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota errors
    }
  }
  return updated;
}

export function deleteMockupLook(id: string): SavedMockupLook[] {
  const updated = loadSavedMockupLooks().filter((item) => item.id !== id);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota errors
    }
  }
  return updated;
}

/**
 * Computes a harmonious 1-click Brand Hero mockup configuration from active Brand Kit colors:
 * chooses primary brand garment color, WCAG-contrasting ink hex, and complementary cyclorama backdrop.
 */
export function buildBrandHeroStyle(
  brandColors: string[],
  supportsRecolor: boolean
): {
  substrateColor: string;
  artworkTintColor: string;
  backdropMode: 'warm-sand' | 'obsidian';
} | null {
  const valid = brandColors.filter((c) => /^#[0-9a-fA-F]{6}$/.test(c));
  if (valid.length === 0) {
    return null;
  }
  const lumOf = (hex: string): number => {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const primary = valid[0];
  const primaryLum = lumOf(primary);
  const secondary = valid.find((c) => Math.abs(lumOf(c) - primaryLum) >= 0.42);
  const fallbackInk = primaryLum < 0.52 ? '#FFFFFF' : '#141416';
  return {
    substrateColor: supportsRecolor ? primary : '',
    artworkTintColor: secondary || fallbackInk,
    backdropMode: primaryLum < 0.45 ? 'warm-sand' : 'obsidian',
  };
}

/**
 * Generates a concise human-readable label for a Saved Studio Look (e.g. "Sand · Gold Foil",
 * "Dark · Diagonal AOP", "Mist · 16:9") so saved presets are instantly scannable without a rename modal.
 */
export function buildSmartLookName(config: {
  backdropMode: string;
  printFinish: string;
  allOverPattern?: boolean;
  patternRepeatStyle?: string;
  canvasAspect?: string;
  goboOverlay?: string;
  fabricWash?: string;
  lightingPreset?: string | null;
  fallbackIndex?: number;
}): string {
  const backdropLabels: Record<string, string> = {
    'warm-sand': 'Sand',
    'studio-mist': 'Mist',
    obsidian: 'Dark',
    gradient: 'Sunset',
    transparent: 'PNG',
    custom: 'Custom',
  };
  const goboLabels: Record<string, string> = {
    blinds: 'Blinds',
    palm: 'Palm',
    window: 'Window',
    sunbeam: 'Sunbeam',
  };
  const washLabels: Record<string, string> = {
    'heavy-cotton': '450GSM',
    'acid-wash': 'Acid',
    heather: 'Heather',
  };
  const finishLabels: Record<string, string> = {
    dtg: 'DTG',
    screen_print: 'Screen',
    puff_print: '3D Puff',
    vintage_cracked: 'Vintage',
    embroidery: 'Stitch',
    gold_foil: 'Gold Foil',
    silver_foil: 'Silver Foil',
    deboss: 'Deboss',
    glossy: 'Glossy',
  };

  const parts: string[] = [];
  if (backdropLabels[config.backdropMode]) {
    parts.push(backdropLabels[config.backdropMode]);
  }
  if (config.allOverPattern) {
    const rep = config.patternRepeatStyle
      ? config.patternRepeatStyle.charAt(0).toUpperCase() + config.patternRepeatStyle.slice(1)
      : 'AOP';
    parts.push(`${rep} AOP`);
  } else if (finishLabels[config.printFinish]) {
    parts.push(finishLabels[config.printFinish]);
  }
  if (config.goboOverlay && goboLabels[config.goboOverlay] && parts.length < 2) {
    parts.push(goboLabels[config.goboOverlay]);
  }
  if (config.fabricWash && washLabels[config.fabricWash] && parts.length < 2) {
    parts.push(washLabels[config.fabricWash]);
  }
  if (config.canvasAspect && config.canvasAspect !== '1:1' && parts.length < 2) {
    parts.push(config.canvasAspect);
  }
  if (parts.length === 0 && config.lightingPreset && config.lightingPreset !== 'softbox') {
    parts.push(config.lightingPreset.charAt(0).toUpperCase() + config.lightingPreset.slice(1));
  }
  return parts.length > 0 ? parts.slice(0, 2).join(' · ') : `Look ${(config.fallbackIndex ?? 0) + 1}`;
}

export interface TechPackSpecInput {
  productName: string;
  garmentColorHex: string;
  fabricWash: string;
  printFinish: string;
  inkColorHex: string;
  primaryPlacement: { top: number; left: number; width: number; rotate: number; opacity: number };
  secondaryZoneLabel?: string;
  secondaryWidthPct?: number;
  secondaryFinish?: string;
  allOverPattern?: boolean;
  patternRepeatStyle?: string;
}

export function buildTechPackSpecRows(input: TechPackSpecInput): Array<{ label: string; value: string }> {
  const finishNames: Record<string, string> = {
    auto: 'DTG Cotton (Auto)',
    dtg: 'DTG Direct-to-Garment Cotton',
    screen_print: 'Plastisol Screen Print',
    puff_print: '3D Raised Puff Ink',
    vintage_cracked: 'Distressed Vintage Cracked Ink',
    embroidery: '3D Satin Stitch Embroidery',
    gold_foil: '24K Metallic Gold Heat Foil',
    silver_foil: 'Chrome Silver Heat Foil',
    deboss: 'Blind Thermal Deboss',
    glossy: 'Glossy Ceramic / UV Print',
  };
  const washNames: Record<string, string> = {
    clean: 'Standard Smooth Studio Blank',
    'heavy-cotton': '450GSM Heavyweight Loopback Slub',
    'acid-wash': 'Mineral Acid / Pigment Vintage Wash',
    heather: 'Marled Heather Cotton Fleece',
  };
  return [
    { label: 'BLANK GARMENT', value: input.productName },
    {
      label: 'COLORWAY / DYE',
      value: input.garmentColorHex ? input.garmentColorHex.toUpperCase() : 'Original Studio Blank',
    },
    { label: 'FABRIC / WASH', value: washNames[input.fabricWash] || input.fabricWash },
    { label: 'PRINT METHOD', value: finishNames[input.printFinish] || input.printFinish },
    { label: 'INK COLOR', value: input.inkColorHex ? input.inkColorHex.toUpperCase() : 'Full-Color Original Artwork' },
    {
      label: 'PRIMARY ZONE',
      value: input.allOverPattern
        ? `All-Over Print (${(input.patternRepeatStyle || 'brick').toUpperCase()}, ${Math.round(input.primaryPlacement.width)}% tile)`
        : `Width ${Math.round(input.primaryPlacement.width)}% · X ${Math.round(input.primaryPlacement.left)}% · Y ${Math.round(input.primaryPlacement.top)}% · Rot ${Math.round(input.primaryPlacement.rotate)} deg`,
    },
    {
      label: 'PRINT OPACITY',
      value: `${Math.round((input.primaryPlacement.opacity ?? 0.94) * 100)}%`,
    },
    {
      label: 'SECONDARY ZONE',
      value: input.secondaryZoneLabel
        ? `${input.secondaryZoneLabel} (${Math.round(input.secondaryWidthPct || 10)}% width${
            input.secondaryFinish && input.secondaryFinish !== 'auto'
              ? ` · ${finishNames[input.secondaryFinish] || input.secondaryFinish}`
              : ''
          })`
        : 'None',
    },
  ];
}

/**
 * Composes a factory-ready 2000x1320 Apparel Production Tech Pack PNG sheet ($0 credits)
 * pairing the rendered studio mockup with calibrated spec metadata for print shops & factories.
 */
export async function composeManufacturerTechPack(mockupImageUrl: string, spec: TechPackSpecInput): Promise<string> {
  const W = 2000;
  const H = 1320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create canvas for Tech Pack');
  }

  // Clean editorial paper sheet background
  ctx.fillStyle = '#0C0D12';
  ctx.fillRect(0, 0, W, H);

  // Header bar
  ctx.fillStyle = '#14161F';
  ctx.fillRect(0, 0, W, 110);
  ctx.fillStyle = '#272936';
  ctx.fillRect(0, 109, W, 1);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px Inter, Arial, sans-serif';
  ctx.fillText('PRODUCTION TECH PACK', 56, 66);

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '500 20px monospace';
  const dateStr = new Date().toISOString().slice(0, 10);
  ctx.fillText(`KREATHIEF STUDIO SPEC  ·  ${dateStr}`, W - 520, 64);

  // Left: High-res mockup hero card
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load mockup image for Tech Pack'));
    img.src = mockupImageUrl;
  });

  const frameX = 56;
  const frameY = 158;
  const frameW = 1040;
  const frameH = 1096;
  ctx.fillStyle = '#161822';
  ctx.beginPath();
  ctx.roundRect(frameX, frameY, frameW, frameH, 24);
  ctx.fill();

  const scale = Math.min((frameW - 48) / Math.max(1, img.naturalWidth), (frameH - 48) / Math.max(1, img.naturalHeight));
  const dw = Math.round(img.naturalWidth * scale);
  const dh = Math.round(img.naturalHeight * scale);
  const dx = frameX + Math.round((frameW - dw) / 2);
  const dy = frameY + Math.round((frameH - dh) / 2);
  ctx.drawImage(img, dx, dy, dw, dh);

  // Right: Factory Specification Panel
  const panelX = 1144;
  const panelY = 158;
  const panelW = 800;
  const panelH = 1096;
  ctx.fillStyle = '#14161F';
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 24);
  ctx.fill();
  ctx.strokeStyle = '#272936';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#E5E7EB';
  ctx.font = '700 22px Inter, Arial, sans-serif';
  ctx.fillText('MANUFACTURING SPECIFICATIONS', panelX + 44, panelY + 64);

  // Color swatch chips (Garment + Ink)
  const swY = panelY + 100;
  ctx.fillStyle = spec.garmentColorHex || '#1A1C24';
  ctx.beginPath();
  ctx.roundRect(panelX + 44, swY, 56, 56, 12);
  ctx.fill();
  ctx.strokeStyle = '#4B5563';
  ctx.stroke();

  ctx.fillStyle = spec.inkColorHex || '#F59E0B';
  ctx.beginPath();
  ctx.roundRect(panelX + 116, swY, 56, 56, 12);
  ctx.fill();
  ctx.strokeStyle = '#4B5563';
  ctx.stroke();

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '600 16px monospace';
  ctx.fillText('GARMENT + INK SWATCHES', panelX + 194, swY + 34);

  // Spec rows
  const rows = buildTechPackSpecRows(spec);
  let ry = panelY + 208;
  for (const row of rows) {
    ctx.fillStyle = '#222534';
    ctx.fillRect(panelX + 44, ry - 28, panelW - 88, 1);

    ctx.fillStyle = '#9CA3AF';
    ctx.font = '700 15px monospace';
    ctx.fillText(row.label, panelX + 44, ry + 8);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 21px Inter, Arial, sans-serif';
    const trimmed = row.value.length > 48 ? `${row.value.slice(0, 45)}...` : row.value;
    ctx.fillText(trimmed, panelX + 44, ry + 42);
    ry += 96;
  }

  // Bottom QA approval signoff line
  ctx.fillStyle = '#6B7280';
  ctx.font = '500 16px monospace';
  ctx.fillText('FACTORY CHECK: VERIFY PANTONE / INK CURING TEMP BEFORE BULK RUN', panelX + 44, panelY + panelH - 36);

  return canvas.toDataURL('image/png');
}

export function clampSecondaryZonePosition(
  left: number,
  top: number,
  width: number
): { left: number; top: number; width: number } {
  const clampedW = Math.max(5, Math.min(24, Math.round(width * 10) / 10));
  const clampedL = Math.max(4, Math.min(92, Math.round(left * 10) / 10));
  const clampedT = Math.max(4, Math.min(92, Math.round(top * 10) / 10));
  return { left: clampedL, top: clampedT, width: clampedW };
}

export function buildColorwayZipFilenames(
  productName: string,
  palette: Array<{ name: string; hex: string }>,
  ext: 'jpg' | 'png' | 'webp' = 'jpg',
  startIndex = 1
): string[] {
  const baseSlug =
    (productName || 'mockup')
      .split('—')[0]
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'mockup';

  return palette.map((swatch, idx) => {
    const colorSlug =
      (swatch.name || swatch.hex.replace('#', ''))
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `variant-${idx + 1}`;
    return `${String(startIndex + idx).padStart(2, '0')}-${baseSlug}-${colorSlug}.${ext}`;
  });
}

export interface ShopifyPackEntrySpec {
  filename: string;
  label: string;
  aspect: '1:1' | '4:5' | '9:16';
  backdropModeOverride?: 'transparent';
  substrateColorOverride?: string;
  format: 'jpg' | 'png' | 'webp';
}

/**
 * Builds the complete, cleanly-named 1-click Multi-Variant Shopify ZIP Pack manifest:
 *   01: 1:1 Shopify Main
 *   02: 4:5 Instagram Feed
 *   03: 9:16 Story / Reels
 *   04: Transparent PNG Cutout
 *   05-08: 4 Individual Colorway SKUs (when product supports recoloring)
 */
export function buildShopifyMultiVariantPackManifest(
  productName: string,
  primaryExt: 'jpg' | 'png' | 'webp',
  palette: Array<{ name: string; hex: string }>,
  includeColorways = true
): ShopifyPackEntrySpec[] {
  const slug =
    (productName || 'mockup')
      .split('—')[0]
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'mockup';

  const entries: ShopifyPackEntrySpec[] = [
    {
      filename: `01-${slug}-shopify-main-1x1.${primaryExt}`,
      label: '1:1 Shopify Main',
      aspect: '1:1',
      format: primaryExt,
    },
    {
      filename: `02-${slug}-instagram-feed-4x5.${primaryExt}`,
      label: '4:5 IG Feed',
      aspect: '4:5',
      format: primaryExt,
    },
    {
      filename: `03-${slug}-story-9x16.${primaryExt}`,
      label: '9:16 Story',
      aspect: '9:16',
      format: primaryExt,
    },
    {
      filename: `04-${slug}-cutout-transparent.png`,
      label: 'Transparent PNG',
      aspect: '1:1',
      backdropModeOverride: 'transparent',
      format: 'png',
    },
  ];

  if (includeColorways && palette.length > 0) {
    const colorwayNames = buildColorwayZipFilenames(productName, palette, primaryExt, 5);
    palette.forEach((swatch, idx) => {
      entries.push({
        filename: colorwayNames[idx],
        label: `Colorway: ${swatch.name}`,
        aspect: '1:1',
        substrateColorOverride: swatch.hex,
        format: primaryExt,
      });
    });
  }

  return entries;
}

export type ContextualPlacementPresetId =
  | 'center_hero'
  | 'left_chest'
  | 'oversized'
  | 'pocket'
  | 'full_bleed'
  | 'fit_screen'
  | 'fill_screen'
  | 'center_app'
  | 'inset_screen'
  | 'center_label'
  | 'wrap_wide'
  | 'minimal_badge';

export interface ContextualPlacementPreset {
  id: ContextualPlacementPresetId;
  label: string;
}

export interface ContextualMockupControlsConfig {
  mode: 'fabric' | 'device' | 'packaging';
  placementPresets: ContextualPlacementPreset[];
  finishOrder: Array<
    | 'auto'
    | 'dtg'
    | 'screen_print'
    | 'puff_print'
    | 'vintage_cracked'
    | 'embroidery'
    | 'gold_foil'
    | 'silver_foil'
    | 'deboss'
    | 'glossy'
  >;
  initialFinishCount: number;
  showSecondaryZone: boolean;
  showAllOverPattern: boolean;
  showFabricWash: boolean;
}

export function getContextualMockupControls(substrateType?: string): ContextualMockupControlsConfig {
  if (substrateType === 'device') {
    return {
      mode: 'device',
      placementPresets: [
        { id: 'fit_screen', label: 'Fit Screen' },
        { id: 'fill_screen', label: 'Fill Screen' },
        { id: 'center_app', label: 'Center App' },
        { id: 'inset_screen', label: 'Inset' },
      ],
      finishOrder: ['auto', 'glossy', 'screen_print', 'deboss'],
      initialFinishCount: 4,
      showSecondaryZone: false,
      showAllOverPattern: false,
      showFabricWash: false,
    };
  }

  if (
    substrateType === 'cylindrical' ||
    substrateType === 'glass' ||
    substrateType === 'paper' ||
    substrateType === 'flat'
  ) {
    const isFlatPrint = substrateType === 'paper' || substrateType === 'flat';
    return {
      mode: 'packaging',
      placementPresets: isFlatPrint
        ? [
            { id: 'center_label', label: 'Fit Frame' },
            { id: 'wrap_wide', label: 'Large Print' },
            { id: 'minimal_badge', label: 'Minimal Badge' },
            { id: 'full_bleed', label: 'Full Bleed' },
          ]
        : [
            { id: 'center_label', label: 'Center Label' },
            { id: 'wrap_wide', label: 'Wrap Wide' },
            { id: 'minimal_badge', label: 'Minimal Badge' },
            { id: 'full_bleed', label: 'Full Bleed' },
          ],
      finishOrder: [
        'auto',
        'glossy',
        'gold_foil',
        'silver_foil',
        'deboss',
        'screen_print',
        'dtg',
        'puff_print',
        'vintage_cracked',
        'embroidery',
      ],
      initialFinishCount: 6,
      showSecondaryZone: false,
      showAllOverPattern: true,
      showFabricWash: false,
    };
  }

  return {
    mode: 'fabric',
    placementPresets: [
      { id: 'center_hero', label: 'Center Hero' },
      { id: 'left_chest', label: 'Left Chest' },
      { id: 'oversized', label: 'Oversized' },
      { id: 'pocket', label: 'Pocket' },
      { id: 'full_bleed', label: 'Full Bleed' },
    ],
    finishOrder: [
      'auto',
      'dtg',
      'screen_print',
      'puff_print',
      'vintage_cracked',
      'embroidery',
      'gold_foil',
      'silver_foil',
      'deboss',
      'glossy',
    ],
    initialFinishCount: 6,
    showSecondaryZone: true,
    showAllOverPattern: true,
    showFabricWash: true,
  };
}

export interface StudioLookRecipe {
  name: string;
  backdropMode: 'warm-sand' | 'studio-mist' | 'obsidian' | 'gradient';
  gradientPreset?: 'sunset' | 'ocean' | 'sage' | 'violet';
  printFinish:
    | 'auto'
    | 'dtg'
    | 'screen_print'
    | 'puff_print'
    | 'vintage_cracked'
    | 'embroidery'
    | 'gold_foil'
    | 'silver_foil'
    | 'deboss'
    | 'glossy';
  goboOverlay: 'none' | 'blinds' | 'palm' | 'window' | 'sunbeam';
  fabricWash: 'clean' | 'heavy-cotton' | 'acid-wash' | 'heather';
  lightingPreset: MockupLightingPresetId;
  canvasAspect?: '1:1' | '4:5' | '9:16' | '16:9';
}

const FABRIC_STUDIO_RECIPES: StudioLookRecipe[] = [
  {
    name: 'Editorial Sand · Palm',
    backdropMode: 'warm-sand',
    printFinish: 'dtg',
    goboOverlay: 'palm',
    fabricWash: 'clean',
    lightingPreset: 'softbox',
  },
  {
    name: 'Noir Violet · 3D Puff',
    backdropMode: 'gradient',
    gradientPreset: 'violet',
    printFinish: 'puff_print',
    goboOverlay: 'sunbeam',
    fabricWash: 'heavy-cotton',
    lightingPreset: 'moody',
  },
  {
    name: 'Obsidian · Gold Foil',
    backdropMode: 'obsidian',
    printFinish: 'gold_foil',
    goboOverlay: 'none',
    fabricWash: 'heavy-cotton',
    lightingPreset: 'moody',
  },
  {
    name: 'Ocean · Acid Wash',
    backdropMode: 'gradient',
    gradientPreset: 'ocean',
    printFinish: 'vintage_cracked',
    goboOverlay: 'window',
    fabricWash: 'acid-wash',
    lightingPreset: 'daylight',
  },
  {
    name: 'Sage · Embroidery',
    backdropMode: 'gradient',
    gradientPreset: 'sage',
    printFinish: 'embroidery',
    goboOverlay: 'blinds',
    fabricWash: 'clean',
    lightingPreset: 'softbox',
  },
  {
    name: 'Sunset · Studio Drop',
    backdropMode: 'gradient',
    gradientPreset: 'sunset',
    printFinish: 'screen_print',
    goboOverlay: 'palm',
    fabricWash: 'clean',
    lightingPreset: 'daylight',
  },
];

const DEVICE_STUDIO_RECIPES: StudioLookRecipe[] = [
  {
    name: 'Sunset Showcase',
    backdropMode: 'gradient',
    gradientPreset: 'sunset',
    printFinish: 'glossy',
    goboOverlay: 'none',
    fabricWash: 'clean',
    lightingPreset: 'softbox',
    canvasAspect: '16:9',
  },
  {
    name: 'Noir Violet Hero',
    backdropMode: 'gradient',
    gradientPreset: 'violet',
    printFinish: 'glossy',
    goboOverlay: 'none',
    fabricWash: 'clean',
    lightingPreset: 'moody',
    canvasAspect: '16:9',
  },
  {
    name: 'Ocean Glass',
    backdropMode: 'gradient',
    gradientPreset: 'ocean',
    printFinish: 'auto',
    goboOverlay: 'none',
    fabricWash: 'clean',
    lightingPreset: 'daylight',
    canvasAspect: '4:5',
  },
  {
    name: 'Obsidian Launch',
    backdropMode: 'obsidian',
    printFinish: 'glossy',
    goboOverlay: 'none',
    fabricWash: 'clean',
    lightingPreset: 'glossy-rim',
    canvasAspect: '16:9',
  },
  {
    name: 'Warm Sand Editorial',
    backdropMode: 'warm-sand',
    printFinish: 'auto',
    goboOverlay: 'window',
    fabricWash: 'clean',
    lightingPreset: 'softbox',
    canvasAspect: '1:1',
  },
];

const PACKAGING_STUDIO_RECIPES: StudioLookRecipe[] = [
  {
    name: 'Obsidian · Gold Foil',
    backdropMode: 'obsidian',
    printFinish: 'gold_foil',
    goboOverlay: 'none',
    fabricWash: 'clean',
    lightingPreset: 'moody',
  },
  {
    name: 'Warm Sand · Palm',
    backdropMode: 'warm-sand',
    printFinish: 'glossy',
    goboOverlay: 'palm',
    fabricWash: 'clean',
    lightingPreset: 'softbox',
  },
  {
    name: 'Sage · Deboss',
    backdropMode: 'gradient',
    gradientPreset: 'sage',
    printFinish: 'deboss',
    goboOverlay: 'blinds',
    fabricWash: 'clean',
    lightingPreset: 'softbox',
  },
  {
    name: 'Sunset · Silver Foil',
    backdropMode: 'gradient',
    gradientPreset: 'sunset',
    printFinish: 'silver_foil',
    goboOverlay: 'sunbeam',
    fabricWash: 'clean',
    lightingPreset: 'glossy-rim',
  },
];

export function getNextStudioRecipe(
  currentIndex: number,
  substrateType?: string
): { recipe: StudioLookRecipe; nextIndex: number } {
  const list =
    substrateType === 'device'
      ? DEVICE_STUDIO_RECIPES
      : substrateType === 'cylindrical' ||
          substrateType === 'glass' ||
          substrateType === 'paper' ||
          substrateType === 'flat'
        ? PACKAGING_STUDIO_RECIPES
        : FABRIC_STUDIO_RECIPES;
  const idx = ((currentIndex % list.length) + list.length) % list.length;
  return { recipe: list[idx], nextIndex: (idx + 1) % list.length };
}

export interface SessionArtworkItem {
  id: string;
  name: string;
  dataUrl: string;
}

export function upsertSessionArtwork(
  list: SessionArtworkItem[],
  item: { name: string; dataUrl: string },
  maxItems = 5
): SessionArtworkItem[] {
  const filtered = list.filter((x) => x.dataUrl !== item.dataUrl);
  return [{ id: `art_${Date.now()}_${filtered.length}`, name: item.name, dataUrl: item.dataUrl }, ...filtered].slice(
    0,
    maxItems
  );
}

export interface Studio3dAnglePreset {
  id: 'hero-left' | 'front' | 'hero-right' | 'flat-tilt';
  label: string;
  rotateX: number;
  rotateY: number;
}

export const STUDIO_3D_ANGLE_PRESETS: Studio3dAnglePreset[] = [
  { id: 'hero-left', label: 'Hero Left', rotateX: 6, rotateY: -18 },
  { id: 'front', label: 'Front', rotateX: 0, rotateY: 0 },
  { id: 'hero-right', label: 'Hero Right', rotateX: 6, rotateY: 18 },
  { id: 'flat-tilt', label: 'Flat Tilt', rotateX: 20, rotateY: -8 },
];

export function clamp3dStudioTilt(rotateX: number, rotateY: number): { rotateX: number; rotateY: number } {
  return {
    rotateX: Math.max(-28, Math.min(28, Math.round(rotateX * 10) / 10)),
    rotateY: Math.max(-28, Math.min(28, Math.round(rotateY * 10) / 10)),
  };
}

/**
 * Renders a 1600px transparent-edge PNG snapshot of a tilted 3D studio card
 * using vertical-slice projective foreshortening + directional drop shadow + specular glare ($0 credits).
 */
export async function render3dTiltedSnapshotDataUrl(
  src: string,
  rotateXDeg: number,
  rotateYDeg: number,
  outSize = 1400
): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load mockup image for 3D snapshot'));
    img.src = src;
  });

  const c = document.createElement('canvas');
  c.width = outSize;
  c.height = outSize;
  const ctx = c.getContext('2d');
  if (!ctx) {
    return src;
  }

  const aspect = (img.naturalWidth || 1000) / Math.max(1, img.naturalHeight || 1000);
  const maxCard = outSize * 0.76;
  const baseW = aspect >= 1 ? maxCard : maxCard * aspect;
  const baseH = aspect >= 1 ? maxCard / aspect : maxCard;

  const ryRad = (rotateYDeg * Math.PI) / 180;
  const rxRad = (rotateXDeg * Math.PI) / 180;
  const cosY = Math.cos(ryRad);
  const cosX = Math.cos(rxRad);
  const drawW = Math.max(120, baseW * (0.72 + 0.28 * cosY));
  const drawH = Math.max(120, baseH * (0.78 + 0.22 * cosX));
  const cx = outSize / 2;
  const cy = outSize / 2;
  const x0 = cx - drawW / 2;
  const y0 = cy - drawH / 2;

  // Directional soft studio shadow shifting opposite the tilt
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = Math.round(outSize * 0.055);
  ctx.shadowOffsetX = Math.round(-rotateYDeg * 1.8);
  ctx.shadowOffsetY = Math.round(24 + Math.max(0, rotateXDeg) * 1.4);
  ctx.fillStyle = '#111218';
  ctx.beginPath();
  ctx.roundRect(x0 + 8, y0 + 8, drawW - 16, drawH - 16, 26);
  ctx.fill();
  ctx.restore();

  // Pre-render rounded card onto offscreen buffer for clean anti-aliased strip projection
  const cardBuf = document.createElement('canvas');
  cardBuf.width = Math.round(baseW);
  cardBuf.height = Math.round(baseH);
  const bctx = cardBuf.getContext('2d');
  if (!bctx) {
    return src;
  }
  const rad = Math.max(18, Math.round(Math.min(cardBuf.width, cardBuf.height) * 0.036));
  bctx.save();
  bctx.beginPath();
  bctx.roundRect(0, 0, cardBuf.width, cardBuf.height, rad);
  bctx.clip();
  bctx.drawImage(img, 0, 0, cardBuf.width, cardBuf.height);

  // Dynamic specular glare sweep matching the CSS 3D stage lighting
  const glareCenter = 0.5 - rotateYDeg / 56;
  const glareGrad = bctx.createLinearGradient(0, 0, cardBuf.width, cardBuf.height);
  glareGrad.addColorStop(Math.max(0, glareCenter - 0.28), 'rgba(255,255,255,0)');
  glareGrad.addColorStop(Math.max(0, Math.min(1, glareCenter)), 'rgba(255,255,255,0.16)');
  glareGrad.addColorStop(Math.min(1, glareCenter + 0.28), 'rgba(255,255,255,0)');
  bctx.fillStyle = glareGrad;
  bctx.fillRect(0, 0, cardBuf.width, cardBuf.height);

  // Subtle rim highlight
  bctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  bctx.lineWidth = 2;
  bctx.beginPath();
  bctx.roundRect(1, 1, cardBuf.width - 2, cardBuf.height - 2, rad);
  bctx.stroke();
  bctx.restore();

  // Projective vertical strip slicing for crisp Y-axis perspective taper + subtle X-axis pitch
  const strips = 96;
  const perspFactor = Math.sin(ryRad) * 0.16;
  const pitchSkew = Math.sin(rxRad) * 0.06;
  for (let i = 0; i < strips; i++) {
    const t0 = i / strips;
    const t1 = (i + 1) / strips;
    const uMid = (t0 + t1) / 2 - 0.5;
    const scaleH = 1 + uMid * perspFactor;
    const stripH = drawH * scaleH;
    const sx = t0 * cardBuf.width;
    const sw = Math.max(1, (t1 - t0) * cardBuf.width + 0.8);
    const dx = x0 + t0 * drawW;
    const dw = Math.max(1, (t1 - t0) * drawW + 0.9);
    const dy = cy - stripH / 2 + uMid * pitchSkew * drawH;
    ctx.drawImage(cardBuf, sx, 0, sw, cardBuf.height, dx, dy, dw, stripH);
  }

  return c.toDataURL('image/png');
}

export type MockupExportFormat = 'jpg' | 'png' | 'webp';

export function resolveMockupDownloadFormat(
  preferred: MockupExportFormat,
  backdropMode: string,
  hasAiScene: boolean
): MockupExportFormat {
  if (hasAiScene) {
    return preferred === 'webp' ? 'webp' : preferred === 'png' ? 'png' : 'jpg';
  }
  if (backdropMode === 'transparent' && preferred === 'jpg') {
    return 'png';
  }
  return preferred;
}

/**
 * Estimates real-world physical print width in inches for apparel/fabric mockups
 * (calibrated to a standard 22" adult heavyweight chest flat-lay at ~62% frame span).
 */
export function formatEstimatedPrintInches(widthPct: number): string {
  const inches = Math.max(1.5, Math.min(20, (widthPct / 100) * 35));
  return `~${inches.toFixed(1)}"`;
}
