import { v4 as uuidv4 } from 'uuid';
import type { Gradient, ImageLayer, Layer, ShapeLayer, TextLayer } from '../types';
import type { GradientFill } from '../types/design';
import { svgToDesignNodes } from '../utils/svgIngest';
import { ensureReadableColorOnBg, getHexContrastRatio } from './designCompositionEngine';
import { matchBestStudioFont } from './hybridLayerExploder';

export interface SvgCompileOptions {
  /** Clean redundant anchor points on vector paths. Default true. */
  cleanPaths?: boolean;
  /** Deterministically heal WCAG AA (< 4.5:1) failing text fills in <1ms locally. Default true. */
  autoHealWcag?: boolean;
  /** Fallback artboard background hex when no full-bleed background <rect> is present. Default '#0A0A0C'. */
  fallbackBackgroundHex?: string;
  /** Promote a full-bleed bottom <rect> into `backgroundColor` instead of a movable rectangle layer. Default false. */
  extractFullBleedBackground?: boolean;
  /** Optional provenance tag attached to compiled layers. */
  modelId?: string;
}

export interface CompiledSvgStats {
  totalLayers: number;
  textCount: number;
  shapeCount: number;
  imageCount: number;
  wcagHealedCount: number;
  sourceViewBox: { width: number; height: number };
}

export interface CompiledSvgDocument {
  layers: Layer[];
  detectedBackgroundColor: string;
  stats: CompiledSvgStats;
}

function toLayerGradient(fill: GradientFill): Gradient {
  return {
    enabled: true,
    type: fill.type,
    angle: fill.angle ?? 135,
    colors: fill.stops.map((s) => ({
      color: s.color,
      position: Math.max(0, Math.min(100, Math.round(s.offset * 100))),
    })),
  };
}

function isHexLike(color: unknown): color is string {
  return typeof color === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color.trim());
}

/**
 * Compiles a W3C SVG document (including Nano Banana 3 `svg-layering` output, Recraft vectors,
 * or imported `.svg` artwork) directly into native, editable Kreathief `Artboard.layers`
 * (`ImageLayer`, `ShapeLayer`, and `TextLayer`), scaling coordinates to the target artboard
 * and applying local <1ms WCAG AA contrast healing on live text nodes.
 */
export function compileSvgToKreathiefLayers(
  svgSource: string,
  targetWidth: number,
  targetHeight: number,
  options: SvgCompileOptions = {}
): CompiledSvgDocument {
  const {
    cleanPaths = true,
    autoHealWcag = true,
    fallbackBackgroundHex = '#0A0A0C',
    extractFullBleedBackground = false,
    modelId = 'nano-banana-3-svg',
  } = options;

  const parsed = svgToDesignNodes(svgSource, { clean: cleanPaths, idPrefix: 'nb3svg' });
  const srcW = parsed.viewBox.width > 0 ? parsed.viewBox.width : parsed.width || targetWidth;
  const srcH = parsed.viewBox.height > 0 ? parsed.viewBox.height : parsed.height || targetHeight;
  const scaleX = targetWidth / srcW;
  const scaleY = targetHeight / srcH;
  const fontScale = Math.min(scaleX, scaleY);

  let detectedBackgroundColor = fallbackBackgroundHex;
  const solidRectBgs: Array<{ x: number; y: number; width: number; height: number; hex: string }> = [];

  for (let i = 0; i < parsed.nodes.length; i++) {
    const n = parsed.nodes[i];
    if (n.type === 'rect' && isHexLike(n.fill)) {
      const box = {
        x: (n.x - parsed.viewBox.x) * scaleX,
        y: (n.y - parsed.viewBox.y) * scaleY,
        width: n.width * scaleX,
        height: n.height * scaleY,
        hex: n.fill,
      };
      solidRectBgs.push(box);
      if (i === 0 && n.width >= srcW * 0.9 && n.height >= srcH * 0.9) {
        detectedBackgroundColor = n.fill;
      }
    }
  }

  const layers: Layer[] = [];
  let textCount = 0;
  let shapeCount = 0;
  let imageCount = 0;
  let wcagHealedCount = 0;

  for (let i = 0; i < parsed.nodes.length; i++) {
    const node = parsed.nodes[i];
    if (
      extractFullBleedBackground &&
      i === 0 &&
      node.type === 'rect' &&
      isHexLike(node.fill) &&
      node.width >= srcW * 0.92 &&
      node.height >= srcH * 0.92
    ) {
      continue;
    }

    const x = Math.round((node.x - parsed.viewBox.x) * scaleX);
    const y = Math.round((node.y - parsed.viewBox.y) * scaleY);
    const width = Math.max(4, Math.round(node.width * scaleX));
    const height = Math.max(4, Math.round(node.height * scaleY));
    const opacity = typeof node.opacity === 'number' && Number.isFinite(node.opacity) ? node.opacity : 1;

    if (node.type === 'image' && node.imageUrl) {
      const imgLayer: ImageLayer = {
        id: uuidv4(),
        name: node.name || `SVG Raster Plate ${imageCount + 1}`,
        type: 'image',
        src: node.imageUrl,
        x,
        y,
        width,
        height,
        rotation: 0,
        opacity,
        locked: false,
        visible: true,
        flipX: false,
        flipY: false,
        aiProvenance: {
          source: 'generated',
          modelId,
        },
      };
      layers.push(imgLayer);
      imageCount++;
      continue;
    }

    if (node.type === 'text' && node.text) {
      const rawFill = typeof node.fill === 'string' && node.fill ? node.fill : '#FFFFFF';
      const normalizedFill = isHexLike(rawFill) ? rawFill : '#FFFFFF';

      // Find the topmost underlying solid rect behind this text center for accurate local contrast checking
      const cx = x + width / 2;
      const cy = y + height / 2;
      let localBg = detectedBackgroundColor;
      for (const rect of solidRectBgs) {
        if (cx >= rect.x && cx <= rect.x + rect.width && cy >= rect.y && cy <= rect.y + rect.height) {
          localBg = rect.hex;
        }
      }

      const fontSize = Math.max(10, Math.round((node.fontSize || 24) * fontScale));
      const minRatio = fontSize >= 36 ? 3.0 : 4.5;
      let finalColor = normalizedFill;
      if (autoHealWcag && isHexLike(localBg)) {
        if (getHexContrastRatio(normalizedFill, localBg) < minRatio) {
          finalColor = ensureReadableColorOnBg(normalizedFill, localBg, '#FAFAFA', '#0A0A0C', minRatio);
          if (finalColor.toLowerCase() !== normalizedFill.toLowerCase()) {
            wcagHealedCount++;
          }
        }
      }

      const align =
        node.textAlign === 'center' || node.textAlign === 'right' || node.textAlign === 'justify'
          ? node.textAlign
          : 'left';

      const textLayer: TextLayer = {
        id: uuidv4(),
        name: node.text.split('\n')[0].slice(0, 28) || `Text ${textCount + 1}`,
        type: 'text',
        text: node.text,
        x,
        y,
        width: Math.max(width, fontSize * 2),
        height: Math.max(height, Math.round(fontSize * 1.25)),
        rotation: 0,
        opacity,
        locked: false,
        visible: true,
        fontSize,
        fontFamily: matchBestStudioFont(node.fontFamily),
        fontWeight: String(node.fontWeight || '600'),
        fontStyle: node.fontStyle === 'italic' ? 'italic' : 'normal',
        textDecoration: 'none',
        color: finalColor,
        textAlign: align,
        letterSpacing: Math.round((Number(node.letterSpacing) || 0) * fontScale * 10) / 10,
        lineHeight: 1.2,
        textTransform: 'none',
        aiProvenance: {
          source: 'generated',
          modelId,
        },
      };
      layers.push(textLayer);
      textCount++;
      continue;
    }

    // Vector shapes: rect | ellipse | path
    const isGrad = typeof node.fill === 'object' && node.fill !== null && 'stops' in node.fill;
    const isOutlineOnly = node.fill === 'none';
    const solidColor = isOutlineOnly
      ? 'transparent'
      : typeof node.fill === 'string' && node.fill
        ? node.fill
        : isGrad
          ? (node.fill as GradientFill).stops[0]?.color || '#7C3AED'
          : '#7C3AED';

    const shapeType = node.type === 'rect' ? 'rectangle' : node.type === 'ellipse' ? 'circle' : 'path';
    const shapeLayer: ShapeLayer = {
      id: uuidv4(),
      name: node.name || `Vector ${shapeType} ${shapeCount + 1}`,
      type: shapeType,
      x,
      y,
      width,
      height,
      rotation: 0,
      opacity,
      locked: false,
      visible: true,
      color: solidColor,
      cornerRadius: node.cornerRadius ? Math.round(node.cornerRadius * fontScale) : 0,
      ...(isGrad ? { gradient: toLayerGradient(node.fill as GradientFill) } : {}),
      ...(shapeType === 'path' && node.pathData
        ? {
            pathData: node.pathData,
            viewBox: `${node.x} ${node.y} ${Math.max(1, node.width)} ${Math.max(1, node.height)}`,
          }
        : {}),
      ...(node.stroke
        ? {
            stroke: {
              color: node.stroke,
              width: Math.max(1, Math.round((node.strokeWidth || 1) * fontScale)),
              opacity: 1,
            },
          }
        : {}),
      aiProvenance: {
        source: 'generated',
        modelId,
      },
    };
    layers.push(shapeLayer);
    shapeCount++;
  }

  return {
    layers,
    detectedBackgroundColor,
    stats: {
      totalLayers: layers.length,
      textCount,
      shapeCount,
      imageCount,
      wcagHealedCount,
      sourceViewBox: { width: srcW, height: srcH },
    },
  };
}
