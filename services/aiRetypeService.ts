/**
 * AI Retype Engine (Identify Font from Raster Image -> Match Closest Google Font -> Convert to Live Text).
 *
 * Inspects any uploaded flyer, poster, or logo image via Vision AI, matches every detected
 * text block to Kreathief's closest real Google Font, estimates weight/size/color/bounds,
 * and can optionally erase the original raster lettering with Nano Banana 3 so the user
 * gets clean editable TextLayers aligned directly on top.
 */

import type { ImageLayer, TextLayer } from '../types';
import { authFetch } from '../utils/authFetch';
import { aiModelsService } from './aiModelsService';
import { persistTemporaryMediaUrl } from './assetPersistenceService';
import { loadFont } from './FontLoader';
import { normalizeHex } from './generativeRecolorService';

export interface RetypeDetectedBlock {
  text: string;
  fontFamily: string;
  matchedFromHint?: string;
  fontWeight: string;
  fontStyle: 'normal' | 'italic';
  color: string;
  textAlign: 'left' | 'center' | 'right';
  letterSpacing: number;
  /** Normalized 0..1 coordinates relative to the source image bounds. */
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  estimatedFontSizePx?: number;
  confidence?: number;
}

export const KREATHIEF_RETYPE_FONTS: Array<{ name: string; category: string; aliases: string[] }> = [
  {
    name: 'Inter',
    category: 'sans',
    aliases: ['helvetica', 'arial', 'sf pro', 'san francisco', 'neue haas', 'clean sans'],
  },
  {
    name: 'Montserrat',
    category: 'geometric-sans',
    aliases: ['gotham', 'proxima nova', 'avenir', 'metropolis', 'geometric'],
  },
  {
    name: 'Bebas Neue',
    category: 'condensed-display',
    aliases: ['impact', 'league gothic', 'anton', 'condensed', 'tall bold', 'poster'],
  },
  { name: 'Oswald', category: 'condensed-sans', aliases: ['din', 'trade gothic', 'alternate gothic', 'narrow'] },
  {
    name: 'Syne',
    category: 'avant-garde',
    aliases: ['druk', 'wide display', 'extended', 'streetwear', 'experimental'],
  },
  { name: 'Space Grotesk', category: 'tech-sans', aliases: ['grotesk', 'akzidenz', 'tech', 'brutalist'] },
  {
    name: 'Playfair Display',
    category: 'editorial-serif',
    aliases: ['didot', 'bodoni', 'vogue', 'luxury serif', 'high contrast serif'],
  },
  {
    name: 'Cormorant Garamond',
    category: 'classic-serif',
    aliases: ['garamond', 'caslon', 'baskerville', 'editorial serif', 'times'],
  },
  {
    name: 'DM Serif Display',
    category: 'display-serif',
    aliases: ['cooper', 'recoleta', 'serif display', 'warm serif'],
  },
  {
    name: 'Poppins',
    category: 'rounded-geometric',
    aliases: ['futura', 'circular', 'gilroy', 'product sans', 'century gothic'],
  },
  {
    name: 'Plus Jakarta Sans',
    category: 'modern-sans',
    aliases: ['satoshi', 'general sans', 'cabinet', 'startup sans'],
  },
  {
    name: 'Archivo Black',
    category: 'heavy-display',
    aliases: ['helvetica black', 'akzidenz bold', 'heavy grotesque', 'brutal bold'],
  },
  { name: 'Unbounded', category: 'wide-futuristic', aliases: ['cyber', 'y2k', 'wide futuristic', 'techno'] },
  {
    name: 'JetBrains Mono',
    category: 'mono',
    aliases: ['courier', 'monaco', 'consolas', 'code', 'monospace', 'terminal'],
  },
  { name: 'Pacifico', category: 'script', aliases: ['brush script', 'cursive', 'handwritten', 'retro script'] },
  { name: 'Cinzel', category: 'roman-luxury', aliases: ['trajan', 'roman', 'engraved', 'chiseled', 'monument'] },
];

/**
 * Matches any font name or typographic description from Vision AI to a guaranteed real Google Font in Kreathief.
 */
export function matchClosestKreathiefFont(rawFontName: string): string {
  const query = String(rawFontName || '')
    .trim()
    .toLowerCase();
  if (!query) {
    return 'Inter';
  }

  for (const entry of KREATHIEF_RETYPE_FONTS) {
    if (entry.name.toLowerCase() === query) {
      return entry.name;
    }
  }

  for (const entry of KREATHIEF_RETYPE_FONTS) {
    if (query.includes(entry.name.toLowerCase()) || entry.name.toLowerCase().includes(query)) {
      return entry.name;
    }
  }

  for (const entry of KREATHIEF_RETYPE_FONTS) {
    for (const alias of entry.aliases) {
      if (query.includes(alias) || alias.includes(query)) {
        return entry.name;
      }
    }
  }

  if (query.includes('serif')) {
    return 'Playfair Display';
  }
  if (query.includes('mono') || query.includes('code')) {
    return 'JetBrains Mono';
  }
  if (query.includes('script') || query.includes('cursive') || query.includes('hand')) {
    return 'Pacifico';
  }
  if (query.includes('condensed') || query.includes('tall')) {
    return 'Bebas Neue';
  }
  if (query.includes('bold') || query.includes('black') || query.includes('heavy')) {
    return 'Archivo Black';
  }
  return 'Montserrat';
}

function clamp01(n: number, fallback: number): number {
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.max(0.01, Math.min(0.98, n));
}

/**
 * Converts normalized Vision AI Retype blocks into positioned live editable Kreathief TextLayers
 * aligned cleanly inside the source ImageLayer's bounding box.
 */
export function buildEditableTextLayersFromRetype(
  sourceLayer: Pick<ImageLayer, 'x' | 'y' | 'width' | 'height'>,
  blocks: RetypeDetectedBlock[]
): TextLayer[] {
  const imgW = Math.max(40, sourceLayer.width || 600);
  const imgH = Math.max(40, sourceLayer.height || 600);

  return blocks
    .filter((b) => String(b.text || '').trim().length > 0)
    .map((block, index) => {
      const matchedFont = matchClosestKreathiefFont(block.fontFamily);
      const xPct = clamp01(block.xPct, 0.1);
      const yPct = clamp01(block.yPct, 0.15 + index * 0.14);
      const wPct = Math.max(0.12, Math.min(0.96, Number.isFinite(block.widthPct) ? block.widthPct : 0.72));
      const hPct = Math.max(0.05, Math.min(0.6, Number.isFinite(block.heightPct) ? block.heightPct : 0.12));

      const width = Math.round(imgW * wPct);
      const height = Math.round(imgH * hPct);
      const estimatedSize =
        block.estimatedFontSizePx && Number.isFinite(block.estimatedFontSizePx)
          ? Math.max(12, Math.min(220, Math.round(block.estimatedFontSizePx)))
          : Math.max(14, Math.min(180, Math.round(height * 0.68)));

      return {
        id: `retype_txt_${Date.now()}_${index}`,
        type: 'text',
        name: `Retype: ${block.text.slice(0, 20)}`,
        text: block.text.trim(),
        x: Math.round(sourceLayer.x + imgW * xPct),
        y: Math.round(sourceLayer.y + imgH * yPct),
        width,
        height,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: estimatedSize,
        fontFamily: matchedFont,
        fontWeight: String(block.fontWeight || '700'),
        fontStyle: block.fontStyle === 'italic' ? 'italic' : 'normal',
        textDecoration: 'none',
        textAlign: block.textAlign || 'left',
        color: normalizeHex(block.color, '#FFFFFF'),
        letterSpacing: Number.isFinite(block.letterSpacing) ? Math.max(-4, Math.min(24, block.letterSpacing)) : 0,
        lineHeight: 1.15,
        textTransform: 'none',
        autoFit: true,
      };
    });
}

/**
 * Inspects an image with Vision AI to detect text, identify the closest Google Font,
 * and return structured editable text blocks.
 */
export async function identifyFontsAndTextInImage(imageSrc: string): Promise<RetypeDetectedBlock[]> {
  if (!imageSrc) {
    throw new Error('Select an image layer with a valid source for AI Retype.');
  }

  const availableFontsList = KREATHIEF_RETYPE_FONTS.map((f) => f.name).join(', ');
  const res = await authFetch('/api/openrouter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      temperature: 0.1,
      max_tokens: 1400,
      messages: [
        {
          role: 'system',
          content: `You are an expert typographer and OCR layout extractor. Inspect the provided design image and extract every visible text block. For each block, pick the closest matching font from this Google Font list: [${availableFontsList}]. Return ONLY valid JSON with shape: { "blocks": [ { "text": "...", "fontFamily": "...", "matchedFromHint": "original visual style or foundry hint", "fontWeight": "400"|"600"|"700"|"800"|"900", "fontStyle": "normal"|"italic", "color": "#RRGGBB", "textAlign": "left"|"center"|"right", "letterSpacing": 0, "xPct": 0.1, "yPct": 0.2, "widthPct": 0.8, "heightPct": 0.12, "confidence": 0.92 } ] }. Coordinates must be normalized 0..1 relative to the image dimensions.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Identify all typography blocks, closest Google Fonts, hex colors, and normalized bounding boxes in this image.',
            },
            {
              type: 'image_url',
              image_url: { url: imageSrc },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`AI Retype vision inspection failed (${res.status}).`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data?.choices?.[0]?.message?.content || '';
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('AI Retype could not parse typography blocks from this image.');
  }

  const parsed = JSON.parse(jsonMatch[0]) as { blocks?: Partial<RetypeDetectedBlock>[] };
  const rawBlocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
  const normalized: RetypeDetectedBlock[] = rawBlocks
    .filter((b) => typeof b.text === 'string' && b.text.trim().length > 0)
    .map((b) => {
      const matched = matchClosestKreathiefFont(b.fontFamily || b.matchedFromHint || 'Inter');
      if (typeof window !== 'undefined') {
        loadFont(matched);
      }
      return {
        text: String(b.text).trim(),
        fontFamily: matched,
        matchedFromHint: b.matchedFromHint
          ? String(b.matchedFromHint)
          : b.fontFamily
            ? String(b.fontFamily)
            : undefined,
        fontWeight: String(b.fontWeight || '700'),
        fontStyle: b.fontStyle === 'italic' ? 'italic' : 'normal',
        color: normalizeHex(b.color, '#FFFFFF'),
        textAlign: b.textAlign === 'center' || b.textAlign === 'right' ? b.textAlign : 'left',
        letterSpacing: Number.isFinite(Number(b.letterSpacing)) ? Number(b.letterSpacing) : 0,
        xPct: clamp01(Number(b.xPct), 0.1),
        yPct: clamp01(Number(b.yPct), 0.15),
        widthPct: Math.max(0.12, Math.min(0.96, Number(b.widthPct) || 0.7)),
        heightPct: Math.max(0.05, Math.min(0.5, Number(b.heightPct) || 0.12)),
        confidence: Number.isFinite(Number(b.confidence)) ? Number(b.confidence) : 0.85,
      };
    });

  return normalized;
}

/**
 * Cleanly removes baked-in raster typography from `imageSrc` using Nano Banana 3 so live
 * Retype TextLayers can sit cleanly on top with zero double-text ghosting.
 */
export async function eraseRasterTextWithNB3(imageSrc: string): Promise<string> {
  const prompt =
    'Remove ALL overlaid text, headlines, dates, captions, and typography from this design cleanly. Seamlessly inpaint the background texture, gradients, lighting, and artwork behind the removed letters while keeping every photo, subject, illustration, and graphic element 100% untouched.';
  const cleanedRaw = await aiModelsService.editImageWithNB3(imageSrc, prompt);
  if (!cleanedRaw) {
    throw new Error('Nano Banana 3 text removal returned no image.');
  }
  return persistTemporaryMediaUrl(cleanedRaw, { folder: 'nb3-retype-clean' }).catch(() => cleanedRaw);
}
