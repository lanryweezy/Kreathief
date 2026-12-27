/**
 * Kreathief Mockup Studio Pro Suite (Pillar 2, Items 9-17)
 *
 * Pure, deterministic client-side engines ($0 credits) powering:
 *  - Item 9:  1-Click "Upload Logo -> Full 10-Piece Brand Kit" (10 matched mockups + Brand Identity Board)
 *  - Item 10: Real UV-Wrapped 3D Packaging Blanks from NVIDIA SimReady (CC-BY-4.0)
 *  - Item 11: Batch Multi-SKU Mockup Exporter (N designs -> N separate Shopify-ready ZIP packs)
 *  - Item 13: Curated Editorial Lookbook & On-Model Scene Presets
 *  - Item 14: True Garment Colorway Sync from Full Brand Kit Palette
 *  - Item 15: Print-Ready Preflight & DPI Warning (DTF / Screen Print / Embroidery / Sublimation / Packaging)
 *  - Item 17: Full Reusable Custom Mockup Presets (camera angle, lighting rig, wash, primary + secondary zones)
 */

import type { MockupDef, MockupPlacement } from '../services/enhancedMockupsLibrary';
import type { SimReady3DObject } from '../services/simready3dCatalogService';
import type {
  ArtworkMaskShape,
  BackdropMode,
  FabricWashTexture,
  MockupCanvasAspect,
  PatternRepeatStyle,
  PrintFinish,
  SecondaryPrintZoneConfig,
  StudioGoboOverlay,
  StudioGradientId,
} from '../workers/mockup.worker';
import type { MockupLightingPresetId } from './mockupArtworkHelper';

// ---------------------------------------------------------------------------
// Item 9: 1-Click "Upload Logo -> Full 10-Piece Brand Kit"
// ---------------------------------------------------------------------------

export interface BrandKitPieceSlot {
  slotIndex: number;
  mockupId: string;
  label: string;
  categoryTag: string;
  filenameSlug: string;
  supportsBrandRecolor: boolean;
}

export const BRAND_KIT_10_PIECE_SLOTS: BrandKitPieceSlot[] = [
  {
    slotIndex: 1,
    mockupId: 'streetwear_hoodie_flatlay',
    label: '450GSM Heavyweight Hoodie',
    categoryTag: 'Apparel Hero',
    filenameSlug: '01-heavyweight-hoodie',
    supportsBrandRecolor: true,
  },
  {
    slotIndex: 2,
    mockupId: 'boxy_tee_flatlay',
    label: '300GSM Boxy Tee',
    categoryTag: 'Apparel Core',
    filenameSlug: '02-boxy-tee',
    supportsBrandRecolor: true,
  },
  {
    slotIndex: 3,
    mockupId: 'vintage_dad_cap_charcoal',
    label: 'Structured Studio Cap',
    categoryTag: 'Headwear',
    filenameSlug: '03-structured-cap',
    supportsBrandRecolor: true,
  },
  {
    slotIndex: 4,
    mockupId: 'totebag',
    label: 'Heavy Canvas Tote Bag',
    categoryTag: 'Merch Carry',
    filenameSlug: '04-canvas-tote',
    supportsBrandRecolor: true,
  },
  {
    slotIndex: 5,
    mockupId: 'shipping_box',
    label: 'Brand Mailer Shipping Box',
    categoryTag: 'Unboxing',
    filenameSlug: '05-shipping-box',
    supportsBrandRecolor: true,
  },
  {
    slotIndex: 6,
    mockupId: 'mug',
    label: 'Glazed Ceramic Mug',
    categoryTag: 'Drinkware',
    filenameSlug: '06-ceramic-mug',
    supportsBrandRecolor: false,
  },
  {
    slotIndex: 7,
    mockupId: 'clay_iphone16_front',
    label: 'iPhone Brand App Screen',
    categoryTag: 'Digital Device',
    filenameSlug: '07-iphone-showcase',
    supportsBrandRecolor: false,
  },
  {
    slotIndex: 8,
    mockupId: 'billboard',
    label: 'Outdoor Street Billboard',
    categoryTag: 'OOH Campaign',
    filenameSlug: '08-outdoor-billboard',
    supportsBrandRecolor: false,
  },
  {
    slotIndex: 9,
    mockupId: 'obsidian_business_card',
    label: 'Luxury Business Card',
    categoryTag: 'Stationery',
    filenameSlug: '09-business-card',
    supportsBrandRecolor: true,
  },
  {
    slotIndex: 10,
    mockupId: 'diecut_vinyl_sticker',
    label: 'Die-Cut Vinyl Sticker',
    categoryTag: 'Swag / Decal',
    filenameSlug: '10-vinyl-sticker',
    supportsBrandRecolor: false,
  },
];

export interface RenderedBrandKitPiece {
  slot: BrandKitPieceSlot;
  src: string;
  mockupName: string;
}

/**
 * Composes all 10 rendered Brand Kit mockups into a 2400x1260 Brand Identity Showcase Board PNG ($0).
 */
export async function compose10PieceBrandKitBoard(
  pieces: RenderedBrandKitPiece[],
  brandName = 'BRAND IDENTITY KIT',
  brandColors: string[] = []
): Promise<string> {
  const W = 2400;
  const H = 1260;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for 10-Piece Brand Kit board');
  }

  ctx.fillStyle = '#09090C';
  ctx.fillRect(0, 0, W, H);

  // Header strip
  ctx.fillStyle = '#121218';
  ctx.fillRect(0, 0, W, 118);
  ctx.fillStyle = '#252633';
  ctx.fillRect(0, 117, W, 1);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px Inter, Arial, sans-serif';
  ctx.fillText(`${brandName.toUpperCase()} — 10-PIECE BRAND KIT`, 52, 70);

  // Render Brand Kit swatches on right of header
  const swatches = brandColors.filter((c) => /^#[0-9a-fA-F]{6}$/.test(c)).slice(0, 8);
  swatches.forEach((hex, i) => {
    const sx = W - 56 - (swatches.length - i) * 44;
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.roundRect(sx, 40, 32, 32, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // 5 columns x 2 rows grid
  const cols = 5;
  const padX = 48;
  const padTop = 152;
  const gap = 24;
  const cellW = Math.floor((W - padX * 2 - gap * (cols - 1)) / cols);
  const cellH = 516;

  for (let i = 0; i < Math.min(10, pieces.length); i++) {
    const piece = pieces[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padX + col * (cellW + gap);
    const y = padTop + row * (cellH + gap);

    ctx.fillStyle = '#14151D';
    ctx.beginPath();
    ctx.roundRect(x, y, cellW, cellH, 18);
    ctx.fill();
    ctx.strokeStyle = '#262836';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('load error'));
        img.src = piece.src;
      });
      const imgPad = 14;
      const boxW = cellW - imgPad * 2;
      const boxH = cellH - 84;
      const scale = Math.min(boxW / Math.max(1, img.naturalWidth), boxH / Math.max(1, img.naturalHeight));
      const dw = Math.round(img.naturalWidth * scale);
      const dh = Math.round(img.naturalHeight * scale);
      const dx = x + Math.round((cellW - dw) / 2);
      const dy = y + imgPad + Math.round((boxH - dh) / 2);

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + imgPad, y + imgPad, boxW, boxH, 12);
      ctx.clip();
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    } catch {
      // Skip failed tile gracefully
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 18px Inter, Arial, sans-serif';
    ctx.fillText(`${String(piece.slot.slotIndex).padStart(2, '0')} · ${piece.slot.label}`, x + 18, y + cellH - 38);
    ctx.fillStyle = '#8E92A4';
    ctx.font = '600 13px monospace';
    ctx.fillText(piece.slot.categoryTag.toUpperCase(), x + 18, y + cellH - 16);
  }

  return canvas.toDataURL('image/png');
}

// ---------------------------------------------------------------------------
// Item 10: Real UV-Wrapped 3D Packaging Blanks from NVIDIA SimReady
// ---------------------------------------------------------------------------

/**
 * Converts curated NVIDIA SimReady packaging objects (`box`, `bottle`, `jar`, `can`, `pouch`, `carton`, `container`)
 * into perspective-accurate UV-wrapped MockupDefs with CC-BY-4.0 metadata.
 */
export function buildSimReadyPackagingMockups(objects: SimReady3DObject[], limit = 18): MockupDef[] {
  const packagingRe =
    /\b(box|carton|bottle|jar|can\b|pouch|bag|container|crate|jug|mug|cup|tin|spray|dispenser|package|milk|cereal)\b/i;
  const cylindricalRe = /\b(bottle|jar|can\b|mug|cup|tin|spray|jug|drum|cylinder|tumbler)\b/i;

  const matched = objects.filter(
    (o) =>
      o.packId === 'simready-packaging-retail' ||
      o.packId === 'simready-cafe-food' ||
      packagingRe.test(`${o.name} ${o.hfDir}`)
  );

  const selected = matched.slice(0, limit);
  return selected.map((obj) => {
    const isCylindrical = cylindricalRe.test(`${obj.name} ${obj.hfDir}`);
    const defaultPlacement: MockupPlacement = isCylindrical
      ? {
          top: 34,
          left: 34,
          width: 32,
          rotate: 0,
          skewX: 0,
          skewY: 0,
          opacity: 0.92,
          blendMode: 'multiply',
          curve: 24,
        }
      : {
          top: 32,
          left: 30,
          width: 36,
          rotate: 0,
          skewX: -4,
          skewY: 6,
          opacity: 0.93,
          blendMode: 'multiply',
          useCornerPinning: true,
          cornerTopLeft: { x: 28, y: 31 },
          cornerTopRight: { x: 64, y: 37 },
          cornerBottomRight: { x: 62, y: 74 },
          cornerBottomLeft: { x: 26, y: 67 },
        };

    return {
      id: `simready_pkg_${obj.id.replace(/^simready-/, '').replace(/-/g, '_')}`,
      name: `${obj.name} — SimReady 3D Blank`,
      category: 'SimReady 3D Packaging',
      bg: obj.hfThumbUrl,
      previewUrl: obj.hfThumbUrl,
      defaultPlacement,
      tags: [...obj.keywords, 'simready', 'packaging', '3d', 'uv', 'cc-by-4.0'],
      description: `UV-wrapped 3D packaging blank adapted from NVIDIA SimReady Assets (${obj.license || 'CC-BY-4.0'}).`,
      substrateType: isCylindrical ? 'cylindrical' : 'paper',
      surfaceTone: 'light',
      studioBadge: isCylindrical ? 'SimReady 3D Cyl UV' : 'SimReady 3D Quad UV',
      supportsRecolor: true,
      cylindricalRadius: isCylindrical ? 52 : undefined,
      displacementIntensity: isCylindrical ? 3 : 6,
      placementZones: ['center_hero'],
    };
  });
}

// ---------------------------------------------------------------------------
// Item 11: Batch Multi-SKU Mockup Exporter
// ---------------------------------------------------------------------------

export interface BatchSkuItem {
  id: string;
  name: string;
  slug: string;
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
}

export function sanitizeSkuSlug(filename: string, fallbackIndex: number): string {
  const stem = filename.replace(/\.[^.]+$/, '');
  const clean = stem
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return clean || `sku-${String(fallbackIndex + 1).padStart(2, '0')}`;
}

export interface BatchSkuPackDescriptor {
  skuIndex: number;
  skuSlug: string;
  skuZipFilename: string;
  skuName: string;
}

export function buildBatchSkuPackManifest(skus: BatchSkuItem[], productName: string): BatchSkuPackDescriptor[] {
  const prodSlug =
    (productName || 'mockup')
      .split('—')[0]
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'mockup';

  return skus.map((sku, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    return {
      skuIndex: idx + 1,
      skuSlug: sku.slug,
      skuName: sku.name,
      skuZipFilename: `${num}-${sku.slug}-${prodSlug}-shopify-pack.zip`,
    };
  });
}

// ---------------------------------------------------------------------------
// Item 13: Curated AI Lookbook & On-Model Scene Presets
// ---------------------------------------------------------------------------

export interface LookbookScenePreset {
  id: string;
  label: string;
  badge: string;
  prompt: string;
  /** Deterministic fallback styling parameters for instant $0 preview/fallback */
  fallbackBackdropHex: string;
  fallbackAccentHex: string;
  shadowPreset: 'studio-overhead' | 'studio-left' | 'studio-right' | 'dramatic-low';
}

export const LOOKBOOK_SCENE_PRESETS: LookbookScenePreset[] = [
  {
    id: 'lagos-street-lookbook',
    label: 'Lagos Street Lookbook',
    badge: 'Editorial',
    prompt:
      'editorial streetwear lookbook shot in Victoria Island Lagos, warm sunlit terracotta and minimalist architectural concrete, crisp natural golden hour shadows, preserve exact product print and logo',
    fallbackBackdropHex: '#2B2018',
    fallbackAccentHex: '#E09F5A',
    shadowPreset: 'studio-left',
  },
  {
    id: 'minimalist-concrete-studio',
    label: 'Minimalist Concrete Studio',
    badge: 'Gallery',
    prompt:
      'minimalist brutalist concrete studio plinth with soft diffused museum skylight, neutral architectural plaster walls, high-fashion commercial product photography, keep garment logo pixel-locked',
    fallbackBackdropHex: '#23252A',
    fallbackAccentHex: '#D4D7DF',
    shadowPreset: 'studio-overhead',
  },
  {
    id: 'sunlit-cafe-table',
    label: 'Sunlit Cafe Table',
    badge: 'Lifestyle',
    prompt:
      'warm travertine and marble sunlit artisan cafe table with dappled morning window light and botanical leaf shadow, editorial lifestyle photography, preserve exact product artwork',
    fallbackBackdropHex: '#3A3128',
    fallbackAccentHex: '#F3DFC1',
    shadowPreset: 'studio-right',
  },
  {
    id: 'on-model-street-editorial',
    label: 'On-Model Street Lookbook',
    badge: 'On-Model',
    prompt:
      'high-fashion editorial studio model wearing the exact garment in natural daylight concrete loft, sharp Hasselblad 85mm depth of field, keep printed graphic 100 percent unchanged',
    fallbackBackdropHex: '#181A20',
    fallbackAccentHex: '#9CA3AF',
    shadowPreset: 'dramatic-low',
  },
  {
    id: 'tokyo-neon-night',
    label: 'Noir Nightlife Drop',
    badge: 'Drop',
    prompt:
      'moody streetwear drop showcase on dark wet basalt slate with subtle cyan and amber studio rim lighting, sharp editorial contrast, keep product artwork pixel-locked',
    fallbackBackdropHex: '#0F1320',
    fallbackAccentHex: '#38BDF8',
    shadowPreset: 'dramatic-low',
  },
];

// ---------------------------------------------------------------------------
// Item 14: True Garment Colorway Sync from Brand Kit
// ---------------------------------------------------------------------------

export interface BrandKitColorwaySwatch {
  name: string;
  hex: string;
  recommendedInkHex: '#FFFFFF' | '#141416';
}

function getHexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return 128;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Syncs ALL hex colors from the user's active Brand Kit (not capped at 4) into colorway swatches
 * with automatic high-contrast print ink pairing so dark and light fabrics both stay razor-legible.
 */
export function buildBrandKitColorwayPalette(brandColors: string[], brandName = 'Brand'): BrandKitColorwaySwatch[] {
  const seen = new Set<string>();
  const cleanHexes: string[] = [];
  for (const raw of brandColors || []) {
    const normalized = raw.trim().toUpperCase();
    if (/^#[0-9A-F]{6}$/.test(normalized) && !seen.has(normalized)) {
      seen.add(normalized);
      cleanHexes.push(normalized);
    }
  }
  const fallback = ['#141416', '#F4F1EA', '#1E293B', '#A44A3F'];
  const source = cleanHexes.length > 0 ? cleanHexes.slice(0, 12) : fallback;
  const roleNames = ['Primary', 'Secondary', 'Accent', 'Neutral', 'Highlight', 'Deep'];

  return source.map((hex, idx) => {
    const lum = getHexLuminance(hex);
    const label =
      cleanHexes.length > 0
        ? `${brandName} ${roleNames[idx] || `Color ${idx + 1}`}`
        : ['Jet Obsidian', 'Optic White', 'Midnight Navy', 'Dusty Clay'][idx] || `Color ${idx + 1}`;
    return {
      name: label,
      hex,
      recommendedInkHex: lum < 132 ? '#FFFFFF' : '#141416',
    };
  });
}

// ---------------------------------------------------------------------------
// Item 15: Print-Ready Preflight & DPI Warning
// ---------------------------------------------------------------------------

export type PrintMethodKind = 'DTF' | 'Screen Print' | 'Embroidery' | 'Sublimation' | 'UV Packaging' | 'Digital';

export interface PrintPreflightInput {
  naturalWidth: number;
  naturalHeight: number;
  placementWidthPct: number;
  substrateType?: 'fabric' | 'cylindrical' | 'flat' | 'glass' | 'paper' | 'device';
  printFinish?: PrintFinish | string;
  secondaryZoneEnabled?: boolean;
  secondaryZoneWidthPct?: number;
  secondaryNaturalWidth?: number;
}

export interface PrintPreflightReport {
  status: 'pass' | 'caution' | 'fail';
  effectiveDpi: number;
  targetDpi: number;
  printMethod: PrintMethodKind;
  physicalWidthInches: number;
  physicalHeightInches: number;
  recommendedMinPx: number;
  headline: string;
  warnings: string[];
  requiresExportConfirmation: boolean;
}

export function resolvePrintMethodFromFinish(
  printFinish?: string,
  substrateType?: string
): { method: PrintMethodKind; targetDpi: number } {
  if (substrateType === 'device') {
    return { method: 'Digital', targetDpi: 144 };
  }
  if (printFinish === 'embroidery') {
    return { method: 'Embroidery', targetDpi: 300 };
  }
  if (printFinish === 'screen_print' || printFinish === 'puff_print') {
    return { method: 'Screen Print', targetDpi: 300 };
  }
  if (printFinish === 'glossy' || substrateType === 'cylindrical' || substrateType === 'glass') {
    return { method: 'UV Packaging', targetDpi: 300 };
  }
  if (substrateType === 'paper') {
    return { method: 'UV Packaging', targetDpi: 300 };
  }
  return { method: 'DTF', targetDpi: 300 };
}

/**
 * Evaluates uploaded artwork resolution against physical print dimensions and print technique.
 * Flags any DTF, Screen Print, Embroidery, or Packaging artwork below 300 DPI before export.
 */
export function evaluatePrintPreflight(input: PrintPreflightInput): PrintPreflightReport {
  const natW = Math.max(0, Math.round(input.naturalWidth || 0));
  const natH = Math.max(0, Math.round(input.naturalHeight || 0));
  const { method, targetDpi } = resolvePrintMethodFromFinish(input.printFinish, input.substrateType);

  // Calibrated real-world physical span in inches per substrate class
  const fullSpanInches =
    input.substrateType === 'fabric'
      ? 35
      : input.substrateType === 'cylindrical'
        ? 11
        : input.substrateType === 'paper'
          ? 14
          : input.substrateType === 'device'
            ? 6.2
            : 18;

  const physicalWidthInches = Number(
    Math.max(1.2, Math.min(24, ((input.placementWidthPct || 32) / 100) * fullSpanInches)).toFixed(1)
  );
  const aspect = natW > 0 && natH > 0 ? natH / natW : 1;
  const physicalHeightInches = Number((physicalWidthInches * aspect).toFixed(1));
  const recommendedMinPx = Math.ceil(physicalWidthInches * targetDpi);

  if (natW <= 0) {
    return {
      status: 'caution',
      effectiveDpi: 0,
      targetDpi,
      printMethod: method,
      physicalWidthInches,
      physicalHeightInches,
      recommendedMinPx,
      headline: 'Upload artwork to run 300 DPI print preflight',
      warnings: ['No raster dimensions measured yet.'],
      requiresExportConfirmation: false,
    };
  }

  const effectiveDpi = Math.round(natW / Math.max(0.5, physicalWidthInches));
  const warnings: string[] = [];

  if (effectiveDpi < 150) {
    warnings.push(
      `Artwork is ${effectiveDpi} DPI at ${physicalWidthInches}" wide (below 150 DPI). Upload at least ${recommendedMinPx}px wide for crisp ${method}.`
    );
  } else if (effectiveDpi < targetDpi) {
    warnings.push(
      `Artwork is ${effectiveDpi} DPI at ${physicalWidthInches}" wide (recommended ${targetDpi} DPI / ${recommendedMinPx}px wide for ${method}).`
    );
  }

  if (method === 'Embroidery' && physicalWidthInches > 5.5) {
    warnings.push(
      `Large embroidery zone (${physicalWidthInches}" wide) increases stitch count & fabric puckering; ideal chest/sleeve embroidery is 2.5"-4.5".`
    );
  }

  if (input.secondaryZoneEnabled && input.secondaryZoneWidthPct) {
    const secWIn = Number(Math.max(1.0, (input.secondaryZoneWidthPct / 100) * fullSpanInches).toFixed(1));
    const secNatW = input.secondaryNaturalWidth || natW;
    const secDpi = Math.round(secNatW / Math.max(0.5, secWIn));
    if (secDpi < targetDpi) {
      warnings.push(`Secondary print zone (${secWIn}" wide) measures ${secDpi} DPI — below ${targetDpi} DPI.`);
    }
  }

  const status: PrintPreflightReport['status'] =
    effectiveDpi >= targetDpi ? 'pass' : effectiveDpi >= 150 ? 'caution' : 'fail';

  const headline =
    status === 'pass'
      ? `${effectiveDpi} DPI · Print Ready (${method})`
      : status === 'caution'
        ? `${effectiveDpi} DPI · Below ${targetDpi} DPI (${method})`
        : `${effectiveDpi} DPI · Low-Res Warning (${method})`;

  return {
    status,
    effectiveDpi,
    targetDpi,
    printMethod: method,
    physicalWidthInches,
    physicalHeightInches,
    recommendedMinPx,
    headline,
    warnings,
    requiresExportConfirmation: status !== 'pass' && method !== 'Digital',
  };
}

// ---------------------------------------------------------------------------
// Item 17: Save Custom Mockup Presets (Full Camera / Lighting / Wash / Multi-Zone Rig)
// ---------------------------------------------------------------------------

export interface CustomMockupPreset {
  id: string;
  name: string;
  createdAt: string;
  mockupId: string;
  cameraTilt: { rotateX: number; rotateY: number; enabled: boolean };
  lightingPreset: MockupLightingPresetId | null;
  shadowIntensity: number;
  reflectionIntensity: number;
  lightingBrightness: number;
  lightingContrast: number;
  goboOverlay: StudioGoboOverlay;
  fabricWash: FabricWashTexture;
  substrateColor: string;
  backdropMode: BackdropMode;
  customBackdropColor: string;
  gradientPreset: StudioGradientId;
  canvasAspect: MockupCanvasAspect;
  printFinish: PrintFinish;
  artworkTintColor: string;
  allOverPattern: boolean;
  patternRepeatStyle: PatternRepeatStyle;
  artworkMaskShape: ArtworkMaskShape;
  placement: MockupPlacement;
  secondaryPrintZone: SecondaryPrintZoneConfig;
}

const CUSTOM_MOCKUP_PRESETS_KEY = 'kreathief_custom_mockup_presets_v1';

export function loadCustomMockupPresets(): CustomMockupPreset[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(CUSTOM_MOCKUP_PRESETS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomMockupPreset[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomMockupPreset(preset: Omit<CustomMockupPreset, 'id' | 'createdAt'>): CustomMockupPreset[] {
  const existing = loadCustomMockupPresets();
  const nextItem: CustomMockupPreset = {
    ...preset,
    id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextItem, ...existing.filter((p) => p.name.toLowerCase() !== preset.name.toLowerCase())].slice(
    0,
    24
  );
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CUSTOM_MOCKUP_PRESETS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota restrictions
    }
  }
  return updated;
}

export function deleteCustomMockupPreset(id: string): CustomMockupPreset[] {
  const updated = loadCustomMockupPresets().filter((p) => p.id !== id);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CUSTOM_MOCKUP_PRESETS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota restrictions
    }
  }
  return updated;
}

export function serializeMockupPresetsJson(presets: CustomMockupPreset[]): string {
  return JSON.stringify(
    { format: 'kreathief-mockup-presets-v1', exportedAt: new Date().toISOString(), presets },
    null,
    2
  );
}

export function parseMockupPresetsJson(rawJson: string): CustomMockupPreset[] {
  const parsed = JSON.parse(rawJson);
  const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.presets) ? parsed.presets : [];
  return arr.filter(
    (item: any) => item && typeof item.name === 'string' && item.placement && typeof item.placement.width === 'number'
  );
}
