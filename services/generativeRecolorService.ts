/**
 * Generative Recolor Engine (WCAG-Safe Whole-Artboard & Selection Palette Remapping).
 *
 * Maps any natural-language mood prompt ("Lagos sunset warm terracotta", "cyberpunk neon noir",
 * "luxury matte emerald & gold") into a harmonious 5-slot semantic palette and remaps every
 * background, vector fill, stroke, gradient, and text color across the artboard or selection
 * while automatically enforcing W3C WCAG AA contrast (>= 4.5:1 body, >= 3.0:1 large display).
 */

import type { Layer, ShapeLayer, TextLayer } from '../types';
import { authFetch } from '../utils/authFetch';

export interface RecolorPalette {
  name: string;
  background: string;
  surface: string;
  primaryAccent: string;
  secondaryAccent: string;
  textPrimary: string;
  textSecondary: string;
}

export interface RecolorPreset extends RecolorPalette {
  id: string;
  keywords: string[];
}

export const RECOLOR_PRESETS: RecolorPreset[] = [
  {
    id: 'lagos-sunset',
    name: 'Lagos Sunset Terracotta',
    keywords: ['lagos', 'sunset', 'terracotta', 'warm', 'african', 'ochre', 'earth', 'desert', 'clay'],
    background: '#1C110C',
    surface: '#2F1B12',
    primaryAccent: '#E86A33',
    secondaryAccent: '#F6B856',
    textPrimary: '#FFF6EC',
    textSecondary: '#F2C9A0',
  },
  {
    id: 'cyberpunk-noir',
    name: 'Cyberpunk Neon Noir',
    keywords: ['cyberpunk', 'neon', 'noir', 'synthwave', 'night', 'rave', 'cyber', 'club', 'vapor'],
    background: '#080912',
    surface: '#14172B',
    primaryAccent: '#00F0FF',
    secondaryAccent: '#FF2E93',
    textPrimary: '#F4F7FF',
    textSecondary: '#9EA8D4',
  },
  {
    id: 'luxury-emerald',
    name: 'Luxury Emerald & Gold',
    keywords: ['luxury', 'emerald', 'gold', 'matte', 'royal', 'wealth', 'gala', 'vip', 'jewelry', 'prestige'],
    background: '#061B15',
    surface: '#0D2E24',
    primaryAccent: '#D9B25F',
    secondaryAccent: '#1FA37A',
    textPrimary: '#FBF7EE',
    textSecondary: '#C8D9CE',
  },
  {
    id: 'swiss-editorial',
    name: 'Swiss Editorial Ink',
    keywords: ['swiss', 'editorial', 'minimal', 'paper', 'print', 'magazine', 'poster', 'red', 'bauhaus', 'clean'],
    background: '#F4F1EA',
    surface: '#E6E1D6',
    primaryAccent: '#D92B2B',
    secondaryAccent: '#18181B',
    textPrimary: '#111113',
    textSecondary: '#4A4945',
  },
  {
    id: 'matcha-botanical',
    name: 'Matcha & Cream Botanical',
    keywords: ['matcha', 'organic', 'skincare', 'wellness', 'botanical', 'cafe', 'tea', 'spa', 'sage', 'green'],
    background: '#F3F5EC',
    surface: '#E0E7D1',
    primaryAccent: '#4B6E3A',
    secondaryAccent: '#8CA871',
    textPrimary: '#182414',
    textSecondary: '#46573E',
  },
  {
    id: 'cobalt-brutalist',
    name: 'Cobalt Brutalist Tech',
    keywords: ['cobalt', 'blue', 'fintech', 'banking', 'saas', 'corporate', 'tech', 'brutalist', 'ai'],
    background: '#091126',
    surface: '#132247',
    primaryAccent: '#3B82F6',
    secondaryAccent: '#38BDF8',
    textPrimary: '#F8FAFC',
    textSecondary: '#A5B8D9',
  },
  {
    id: 'y2k-chrome',
    name: 'Y2K Chrome Ice',
    keywords: ['y2k', 'chrome', 'silver', 'metallic', 'ice', 'streetwear', 'archive', 'album', 'acid'],
    background: '#0D0E12',
    surface: '#1D2028',
    primaryAccent: '#C4FF00',
    secondaryAccent: '#B8C4D9',
    textPrimary: '#FFFFFF',
    textSecondary: '#B3BAC8',
  },
  {
    id: 'coquette-rose',
    name: 'Velvet Rose & Espresso',
    keywords: ['rose', 'pink', 'coquette', 'beauty', 'fashion', 'valentine', 'romance', 'peach', 'coral'],
    background: '#221319',
    surface: '#381E29',
    primaryAccent: '#F472B6',
    secondaryAccent: '#FBCFE8',
    textPrimary: '#FFF5F9',
    textSecondary: '#E7B9CE',
  },
];

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function normalizeHex(input: string | undefined, fallback = '#18181B'): string {
  if (!input || typeof input !== 'string') {
    return fallback;
  }
  const trimmed = input.trim();
  const shortMatch = trimmed.match(/^#([0-9a-fA-F]{3})$/);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const fullMatch = trimmed.match(/^#([0-9a-fA-F]{6})/);
  if (fullMatch) {
    return `#${fullMatch[1]}`.toUpperCase();
  }
  const rgbMatch = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    const hex = [rgbMatch[1], rgbMatch[2], rgbMatch[3]]
      .map((v) => clampByte(Number(v)).toString(16).padStart(2, '0'))
      .join('');
    return `#${hex}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHex(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function mixHex(hexA: string, hexB: string, ratio: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, ratio));
  const r = clampByte(a.r + (b.r - a.r) * t);
  const g = clampByte(a.g + (b.g - a.g) * t);
  const bl = clampByte(a.b + (b.b - a.b) * t);
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/**
 * Guarantees WCAG AA contrast (>= 4.5 for regular text, >= 3.0 for large display text)
 * against `bgHex` while staying as close as possible to `preferredHex`.
 */
export function ensureWcagContrastColor(preferredHex: string, bgHex: string, minRatio = 4.5): string {
  const cleanPref = normalizeHex(preferredHex, '#FFFFFF');
  const cleanBg = normalizeHex(bgHex, '#0E1015');
  if (contrastRatio(cleanPref, cleanBg) >= minRatio) {
    return cleanPref;
  }

  const bgLum = relativeLuminance(cleanBg);
  const anchor = bgLum > 0.35 ? '#0A0A0D' : '#FFFFFF';
  for (let step = 1; step <= 10; step += 1) {
    const candidate = mixHex(cleanPref, anchor, step / 10);
    if (contrastRatio(candidate, cleanBg) >= minRatio) {
      return candidate;
    }
  }
  return anchor;
}

/**
 * Instant deterministic palette matcher for any mood prompt (used as instant fallback and offline path).
 */
export function resolveRecolorPaletteFromPrompt(prompt: string): RecolorPalette {
  const lower = String(prompt || '')
    .toLowerCase()
    .trim();
  let bestPreset = RECOLOR_PRESETS[0];
  let bestScore = -1;

  for (const preset of RECOLOR_PRESETS) {
    let score = 0;
    if (lower.includes(preset.name.toLowerCase())) {
      score += 10;
    }
    for (const kw of preset.keywords) {
      if (lower.includes(kw)) {
        score += 3;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestPreset = preset;
    }
  }

  if (bestScore > 0) {
    return {
      name: bestPreset.name,
      background: bestPreset.background,
      surface: bestPreset.surface,
      primaryAccent: bestPreset.primaryAccent,
      secondaryAccent: bestPreset.secondaryAccent,
      textPrimary: bestPreset.textPrimary,
      textSecondary: bestPreset.textSecondary,
    };
  }

  // Deterministic hash-derived harmonious palette for arbitrary custom prompts
  let hash = 0;
  for (let i = 0; i < lower.length; i += 1) {
    hash = (hash * 31 + lower.charCodeAt(i)) >>> 0;
  }
  const preset = RECOLOR_PRESETS[hash % RECOLOR_PRESETS.length];
  return {
    name: prompt.trim() || preset.name,
    background: preset.background,
    surface: preset.surface,
    primaryAccent: preset.primaryAccent,
    secondaryAccent: preset.secondaryAccent,
    textPrimary: preset.textPrimary,
    textSecondary: preset.textSecondary,
  };
}

/**
 * Synthesizes a tailored 6-color WCAG-checked palette via Kreathief's AI text endpoint,
 * falling back seamlessly to `resolveRecolorPaletteFromPrompt` if offline or unauthenticated.
 */
export async function generateRecolorPalette(prompt: string): Promise<RecolorPalette> {
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    return RECOLOR_PRESETS[0];
  }

  // Fast exact match against built-in presets
  const directPreset = RECOLOR_PRESETS.find(
    (p) => p.id === cleanPrompt.toLowerCase() || p.name.toLowerCase() === cleanPrompt.toLowerCase()
  );
  if (directPreset) {
    return {
      name: directPreset.name,
      background: directPreset.background,
      surface: directPreset.surface,
      primaryAccent: directPreset.primaryAccent,
      secondaryAccent: directPreset.secondaryAccent,
      textPrimary: directPreset.textPrimary,
      textSecondary: directPreset.textSecondary,
    };
  }

  try {
    const res = await authFetch('/api/openrouter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        temperature: 0.4,
        max_tokens: 220,
        messages: [
          {
            role: 'system',
            content:
              'You are a color director. Return ONLY valid JSON with keys: name, background, surface, primaryAccent, secondaryAccent, textPrimary, textSecondary. Every color must be a 6-digit #RRGGBB hex string with strong WCAG contrast between textPrimary and background.',
          },
          {
            role: 'user',
            content: `Create a cohesive commercial design color palette for: "${cleanPrompt}"`,
          },
        ],
      }),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = json?.choices?.[0]?.message?.content || '';
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]) as Partial<RecolorPalette>;
        const background = normalizeHex(parsed.background, '#121318');
        const surface = normalizeHex(parsed.surface, mixHex(background, '#808080', 0.14));
        const primaryAccent = normalizeHex(parsed.primaryAccent, '#E86A33');
        const secondaryAccent = normalizeHex(parsed.secondaryAccent, '#F6B856');
        const textPrimary = ensureWcagContrastColor(normalizeHex(parsed.textPrimary, '#FFFFFF'), background, 4.5);
        const textSecondary = ensureWcagContrastColor(
          normalizeHex(parsed.textSecondary, mixHex(textPrimary, background, 0.25)),
          background,
          4.5
        );
        return {
          name: parsed.name?.trim() || cleanPrompt,
          background,
          surface,
          primaryAccent,
          secondaryAccent,
          textPrimary,
          textSecondary,
        };
      }
    }
  } catch {
    // Graceful fallback to deterministic palette matcher
  }

  return resolveRecolorPaletteFromPrompt(cleanPrompt);
}

function doesOverlap(a: Layer, b: Layer): boolean {
  const ax2 = a.x + (a.width || 0);
  const ay2 = a.y + (a.height || 0);
  const bx2 = b.x + (b.width || 0);
  const by2 = b.y + (b.height || 0);
  return a.x < bx2 && ax2 > b.x && a.y < by2 && ay2 > b.y;
}

export interface RecolorResult {
  backgroundColor: string;
  updates: Record<string, Partial<Layer>>;
  recoloredLayerCount: number;
  wcagFixedCount: number;
  palette: RecolorPalette;
}

/**
 * Remaps all targeted vector shapes, strokes, gradients, and text layers onto `palette`,
 * automatically checking and fixing WCAG contrast on every text layer against its effective backdrop.
 */
export function computeGenerativeRecolorUpdates(
  allLayers: Layer[],
  palette: RecolorPalette,
  options?: {
    targetLayerIds?: string[];
    artboardWidth?: number;
    artboardHeight?: number;
    recolorBackground?: boolean;
  }
): RecolorResult {
  const targetSet =
    options?.targetLayerIds && options.targetLayerIds.length > 0 ? new Set(options.targetLayerIds) : null;
  const artW = options?.artboardWidth || 1080;
  const artH = options?.artboardHeight || 1080;
  const artArea = artW * artH;

  const updates: Record<string, Partial<Layer>> = {};
  const resolvedShapeColorById = new Map<string, string>();
  let shapeAccentToggle = 0;
  let wcagFixedCount = 0;

  // Pass 1: Recolor shapes & vector paths semantically by area / role
  for (const layer of allLayers) {
    if (layer.type === 'text' || layer.type === 'image' || layer.isGroup) {
      continue;
    }
    const shape = layer as ShapeLayer;
    const isTargeted = !targetSet || targetSet.has(shape.id);
    if (!isTargeted || shape.locked || shape.lockStyle) {
      if (shape.color) {
        resolvedShapeColorById.set(shape.id, normalizeHex(shape.color, palette.surface));
      }
      continue;
    }

    const areaRatio = ((shape.width || 0) * (shape.height || 0)) / Math.max(1, artArea);
    const nameLower = (shape.name || '').toLowerCase();
    let nextColor: string;

    if (areaRatio >= 0.65 || nameLower.includes('bg') || nameLower.includes('background')) {
      nextColor = palette.background;
    } else if (
      areaRatio >= 0.22 ||
      nameLower.includes('card') ||
      nameLower.includes('panel') ||
      nameLower.includes('surface')
    ) {
      nextColor = palette.surface;
    } else if (
      nameLower.includes('cta') ||
      nameLower.includes('button') ||
      nameLower.includes('badge') ||
      shapeAccentToggle % 2 === 0
    ) {
      nextColor = palette.primaryAccent;
      shapeAccentToggle += 1;
    } else {
      nextColor = palette.secondaryAccent;
      shapeAccentToggle += 1;
    }

    resolvedShapeColorById.set(shape.id, nextColor);

    const patch: Partial<ShapeLayer> = {
      color: nextColor,
    };

    if (shape.gradient?.enabled && Array.isArray(shape.gradient.colors) && shape.gradient.colors.length >= 2) {
      const stopCount = shape.gradient.colors.length;
      patch.gradient = {
        ...shape.gradient,
        colors: shape.gradient.colors.map((stop, idx) => ({
          ...stop,
          color: idx === 0 ? palette.primaryAccent : idx === stopCount - 1 ? palette.secondaryAccent : palette.surface,
        })),
      };
    }

    if (shape.stroke && shape.stroke.width > 0) {
      patch.stroke = {
        ...shape.stroke,
        color: ensureWcagContrastColor(palette.secondaryAccent, nextColor, 3.0),
      };
    }

    updates[shape.id] = patch;
  }

  // Pass 2: Recolor text layers with automatic WCAG AA contrast verification against their underlying backdrop
  for (let i = 0; i < allLayers.length; i += 1) {
    const layer = allLayers[i];
    if (layer.type !== 'text') {
      continue;
    }
    const textLayer = layer as TextLayer;
    const isTargeted = !targetSet || targetSet.has(textLayer.id);
    if (!isTargeted || textLayer.locked || textLayer.lockStyle) {
      continue;
    }

    // Find topmost visible shape directly behind this text layer
    let effectiveBg = palette.background;
    for (let j = i - 1; j >= 0; j -= 1) {
      const below = allLayers[j];
      if (below.visible === false || below.type === 'text' || below.isGroup) {
        continue;
      }
      if (doesOverlap(textLayer, below)) {
        const shapeColor = resolvedShapeColorById.get(below.id);
        if (shapeColor) {
          effectiveBg = shapeColor;
          break;
        }
      }
    }

    const isLargeDisplay = (textLayer.fontSize || 16) >= 28;
    const minRatio = isLargeDisplay ? 3.0 : 4.5;
    const desiredColor = isLargeDisplay ? palette.textPrimary : palette.textSecondary;
    const safeColor = ensureWcagContrastColor(desiredColor, effectiveBg, minRatio);
    if (safeColor !== normalizeHex(desiredColor)) {
      wcagFixedCount += 1;
    }

    const patch: Partial<TextLayer> = {
      color: safeColor,
    };

    if (textLayer.gradient?.enabled) {
      patch.gradient = {
        ...textLayer.gradient,
        startColor: ensureWcagContrastColor(palette.primaryAccent, effectiveBg, 3.0),
        endColor: ensureWcagContrastColor(palette.secondaryAccent, effectiveBg, 3.0),
      };
    }

    if (textLayer.textStroke && textLayer.textStroke.width > 0) {
      patch.textStroke = {
        ...textLayer.textStroke,
        color: effectiveBg,
      };
    }

    updates[textLayer.id] = patch;
  }

  return {
    backgroundColor: options?.recolorBackground === false ? '' : palette.background,
    updates,
    recoloredLayerCount: Object.keys(updates).length,
    wcagFixedCount,
    palette,
  };
}
