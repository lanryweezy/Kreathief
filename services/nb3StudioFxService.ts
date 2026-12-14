import type { Artboard, ImageLayer, RelightConfig } from '../types';
import { aiModelsService } from './aiModelsService';
import { persistTemporaryMediaUrl } from './assetPersistenceService';
import { renderLayersToDataUrl } from '../utils/designSnapshot';

export type RotateObjectAngleId =
  | 'left-3-4'
  | 'right-3-4'
  | 'side-left'
  | 'side-right'
  | 'top-down'
  | 'low-hero'
  | 'floating-tilt';

export interface RotateObjectPreset {
  id: RotateObjectAngleId;
  label: string;
  shortLabel: string;
  angleDirective: string;
}

export const ROTATE_OBJECT_PRESETS: RotateObjectPreset[] = [
  {
    id: 'left-3-4',
    label: 'Left 3/4 Turn',
    shortLabel: 'Left 3/4',
    angleDirective:
      'Rotate the subject smoothly 35 degrees toward the left into a commercial 3/4 hero angle showing its left side depth and natural perspective',
  },
  {
    id: 'right-3-4',
    label: 'Right 3/4 Turn',
    shortLabel: 'Right 3/4',
    angleDirective:
      'Rotate the subject smoothly 35 degrees toward the right into a commercial 3/4 hero angle showing its right side depth and natural perspective',
  },
  {
    id: 'side-left',
    label: 'Left Profile',
    shortLabel: 'Side L',
    angleDirective:
      'Rotate the subject 75 degrees into a crisp left-facing side profile view while keeping exact proportions, material finish, and graphics',
  },
  {
    id: 'side-right',
    label: 'Right Profile',
    shortLabel: 'Side R',
    angleDirective:
      'Rotate the subject 75 degrees into a crisp right-facing side profile view while keeping exact proportions, material finish, and graphics',
  },
  {
    id: 'top-down',
    label: 'Top-Down Flat Lay',
    shortLabel: 'Top-Down',
    angleDirective:
      'Tilt the camera to a crisp 80-degree overhead top-down flat-lay editorial angle looking down onto the subject',
  },
  {
    id: 'low-hero',
    label: 'Low Hero Angle',
    shortLabel: 'Low Hero',
    angleDirective:
      'Drop the camera to a dramatic low-angle upward hero commercial perspective making the subject feel monumental and iconic',
  },
  {
    id: 'floating-tilt',
    label: 'Floating Dynamic Tilt',
    shortLabel: 'Float Tilt',
    angleDirective:
      'Tilt the subject into a dynamic levitating 20-degree diagonal packshot angle with studio rim lighting',
  },
];

export const RELIGHT_COLOR_PRESETS: Array<{ label: string; color: string; tone: RelightConfig['ambientTone'] }> = [
  { label: 'Golden Hour', color: '#F59E0B', tone: 'warm' },
  { label: 'Studio White', color: '#F8FAFC', tone: 'neutral' },
  { label: 'Neon Cyan', color: '#22D3EE', tone: 'cool' },
  { label: 'Sunset Rose', color: '#FB7185', tone: 'warm' },
  { label: 'Cyber Violet', color: '#A855F7', tone: 'dramatic' },
  { label: 'Emerald Rim', color: '#10B981', tone: 'dramatic' },
];

export function describeLightDirection(x: number, y: number): string {
  const cx = Math.max(0, Math.min(1, x));
  const cy = Math.max(0, Math.min(1, y));

  const horiz = cx < 0.35 ? 'left' : cx > 0.65 ? 'right' : 'center';
  const vert = cy < 0.35 ? 'top' : cy > 0.65 ? 'bottom' : 'mid';

  if (vert === 'top' && horiz === 'left') {
    return 'top-left 45-degree studio key light';
  }
  if (vert === 'top' && horiz === 'right') {
    return 'top-right 45-degree studio key light';
  }
  if (vert === 'top' && horiz === 'center') {
    return 'overhead dramatic top spotlight and hair/rim highlight';
  }
  if (vert === 'bottom' && horiz === 'center') {
    return 'upward dramatic under-lit bounce glow';
  }
  if (vert === 'bottom' && horiz === 'left') {
    return 'low bottom-left rim accent light';
  }
  if (vert === 'bottom' && horiz === 'right') {
    return 'low bottom-right rim accent light';
  }
  if (vert === 'mid' && horiz === 'left') {
    return 'strong left-side raking rim light with deep right falloff';
  }
  if (vert === 'mid' && horiz === 'right') {
    return 'strong right-side raking rim light with deep left falloff';
  }
  return 'soft front-centered beauty dish key light';
}

export function buildRelightPrompt(config: RelightConfig): string {
  const direction = describeLightDirection(config.x, config.y);
  const strength = Math.max(10, Math.min(100, Math.round(config.intensity ?? 65)));
  const strengthWord =
    strength >= 75 ? 'dramatic high-contrast' : strength >= 45 ? 'balanced cinematic' : 'subtle soft';
  const tone = config.ambientTone || 'neutral';
  const hex = /^#[0-9a-fA-F]{6}$/.test(config.color || '') ? config.color.toUpperCase() : '#F59E0B';

  return `Relight this image physically using a ${strengthWord} (${strength}% intensity) ${direction} tinted to exact color ${hex} with ${tone} ambient fill. Cast realistic matching directional shadows, specular highlights, and subsurface light wrap across the subject. Preserve exact subject identity, geometry, pose, text, and packaging labels untouched.`;
}

export function buildRotateObjectPrompt(presetId: RotateObjectAngleId, preserveTransparency = true): string {
  const preset = ROTATE_OBJECT_PRESETS.find((p) => p.id === presetId) || ROTATE_OBJECT_PRESETS[0];
  const bgClause = preserveTransparency
    ? 'Render the rotated subject isolated cleanly on a pure solid #00FF00 chroma green background with zero floor shadows so it cuts out cleanly.'
    : 'Keep the surrounding studio lighting and environment consistent with the new camera angle.';
  return `${preset.angleDirective}. Preserve exact product identity, logos, packaging text, textures, and brand colors with zero distortion. ${bgClause}`;
}

export function buildHarmonizePrompt(options: {
  hasBackdropReference: boolean;
  ambientHex?: string;
  mood?: string;
}): string {
  if (options.hasBackdropReference) {
    return `Generative Harmonize: Seamlessly match the foreground subject (Image 1) to the exact ambient lighting direction, color temperature, atmospheric haze, specular rim highlights, and color grading of the background scene (Image 2). Add realistic grounded contact lighting and tonal integration so Image 1 looks photographed directly inside Image 2's environment. Preserve Image 1's exact silhouette, identity, facial features, and packaging typography 100% intact. Keep clean edges suitable for compositing.`;
  }
  const hex =
    options.ambientHex && /^#[0-9a-fA-F]{6}$/.test(options.ambientHex) ? options.ambientHex.toUpperCase() : '#18181B';
  return `Generative Harmonize: Relight and color-grade this subject to harmonize naturally with a ${hex} ambient studio environment${options.mood ? ` (${options.mood})` : ''}. Add realistic matching ambient rim reflections, balanced shadow contrast, and cohesive color temperature while preserving exact subject identity, geometry, and packaging labels 100% intact.`;
}

/**
 * 1-Click Generative Harmonize (Nano Banana 3 Multi-Reference Scene Match).
 * Automatically captures layers behind `layer` on the artboard (or uses canvas background color)
 * and harmonizes the selected cutout's lighting, rim reflections, and color grade to match.
 */
export async function harmonizeLayerWithScene(
  layer: ImageLayer,
  artboard: Artboard | null,
  fallbackBackgroundColor = '#0E1015'
): Promise<{ src: string; usedBackdropReference: boolean }> {
  if (!layer.src) {
    throw new Error('Selected image layer has no image source to harmonize.');
  }

  const artboardBg =
    artboard &&
    'backgroundColor' in artboard &&
    typeof (artboard as { backgroundColor?: unknown }).backgroundColor === 'string'
      ? ((artboard as { backgroundColor?: string }).backgroundColor as string)
      : fallbackBackgroundColor;

  let backdropRef: string | null = null;
  if (artboard && Array.isArray(artboard.layers)) {
    const layerIndex = artboard.layers.findIndex((l) => l.id === layer.id);
    const layersBelow = layerIndex > 0 ? artboard.layers.slice(0, layerIndex).filter((l) => l.visible !== false) : [];
    const bgImageBelow = [...layersBelow].reverse().find((l) => l.type === 'image' && (l as ImageLayer).src) as
      | ImageLayer
      | undefined;

    if (layersBelow.length > 0 && typeof document !== 'undefined') {
      try {
        const rendered = await renderLayersToDataUrl(layersBelow, artboard.width || 1080, artboard.height || 1080, {
          maxSide: 768,
          background: artboardBg,
        });
        if (rendered && rendered.startsWith('data:image/')) {
          backdropRef = rendered;
        }
      } catch {
        backdropRef = bgImageBelow?.src || null;
      }
    } else if (bgImageBelow?.src) {
      backdropRef = bgImageBelow.src;
    }
  }

  const ambientHex = artboardBg;
  const prompt = buildHarmonizePrompt({
    hasBackdropReference: Boolean(backdropRef),
    ambientHex,
  });

  const sources = backdropRef ? [layer.src, backdropRef] : layer.src;
  const harmonizedRaw = await aiModelsService.editImageWithNB3(sources, prompt);
  if (!harmonizedRaw) {
    throw new Error('Nano Banana 3 Harmonize returned no image.');
  }

  // Re-isolate alpha cleanly if the input was a transparent PNG/WebP cutout over a backdrop reference
  let finalUrl = harmonizedRaw;
  if (backdropRef && /\.(png|webp)(\?|$)/i.test(layer.src)) {
    try {
      const cutout = await aiModelsService.removeBackgroundBria(harmonizedRaw);
      if (cutout) {
        finalUrl = cutout;
      }
    } catch {
      // Keep harmonized image if RMBG is unavailable
    }
  }

  const persisted = await persistTemporaryMediaUrl(finalUrl, { folder: 'nb3-harmonize' }).catch(() => finalUrl);
  return { src: persisted, usedBackdropReference: Boolean(backdropRef) };
}

/**
 * Physically relights an image using Nano Banana 3 based on the interactive 2D light-pad config.
 */
export async function relightImageWithNB3(src: string, config: RelightConfig): Promise<string> {
  if (!src) {
    throw new Error('Image source is required for AI Relight.');
  }
  const prompt = buildRelightPrompt(config);
  const rawUrl = await aiModelsService.editImageWithNB3(src, prompt);
  if (!rawUrl) {
    throw new Error('Nano Banana 3 Relight returned no image.');
  }
  return persistTemporaryMediaUrl(rawUrl, { folder: 'nb3-relight' }).catch(() => rawUrl);
}

/**
 * Turns a subject/product in true 3D space to a target angle using Nano Banana 3,
 * optionally preserving clean transparent cutout alpha via Bria RMBG 2.0.
 */
export async function rotateObjectWithNB3(
  src: string,
  presetId: RotateObjectAngleId,
  options: { preserveTransparency?: boolean } = { preserveTransparency: true }
): Promise<string> {
  if (!src) {
    throw new Error('Image source is required for AI Rotate Object.');
  }
  const preserveTransparency = options.preserveTransparency !== false;
  const prompt = buildRotateObjectPrompt(presetId, preserveTransparency);
  const rotatedRaw = await aiModelsService.editImageWithNB3(src, prompt);
  if (!rotatedRaw) {
    throw new Error('Nano Banana 3 Rotate Object returned no image.');
  }

  let finalUrl = rotatedRaw;
  if (preserveTransparency) {
    try {
      const cutout = await aiModelsService.removeBackgroundBria(rotatedRaw);
      if (cutout) {
        finalUrl = cutout;
      }
    } catch {
      // Keep rotated image if RMBG fails
    }
  }
  return persistTemporaryMediaUrl(finalUrl, { folder: 'nb3-rotate' }).catch(() => finalUrl);
}
