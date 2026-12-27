import type { ImageLayer, Layer, ShapeLayer, TextLayer } from '../types';

export interface CopiedLayerStyle {
  sourceType: Layer['type'];
  copiedAt: number;
  opacity?: number;
  blendMode?: Layer['blendMode'];
  shadow?: any;
  // Text style fields
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: TextLayer['fontWeight'];
  fontStyle?: TextLayer['fontStyle'];
  textDecoration?: TextLayer['textDecoration'];
  letterSpacing?: number;
  lineHeight?: number;
  textAlign?: TextLayer['textAlign'];
  color?: string;
  textStroke?: TextLayer['textStroke'];
  gradient?: TextLayer['gradient'];
  surfaceEffect?: TextLayer['surfaceEffect'];
  neonGlow?: TextLayer['neonGlow'];
  depth?: number;
  depthColor?: string;
  // Shape & image style fields
  stroke?: ShapeLayer['stroke'];
  cornerRadius?: number;
  filters?: ImageLayer['filters'];
  colorTint?: ImageLayer['colorTint'];
}

let copiedStyleSlot: CopiedLayerStyle | null = null;

export function copyLayerStyle(layer: Layer): CopiedLayerStyle {
  const base: CopiedLayerStyle = {
    sourceType: layer.type,
    copiedAt: Date.now(),
    opacity: layer.opacity,
    blendMode: layer.blendMode,
    shadow: (layer as any).shadow ? structuredClone((layer as any).shadow) : undefined,
  };

  if (layer.type === 'text') {
    const t = layer as TextLayer;
    Object.assign(base, {
      fontFamily: t.fontFamily,
      fontSize: t.fontSize,
      fontWeight: t.fontWeight,
      fontStyle: t.fontStyle,
      textDecoration: t.textDecoration,
      letterSpacing: t.letterSpacing,
      lineHeight: t.lineHeight,
      textAlign: t.textAlign,
      color: t.color,
      textStroke: t.textStroke ? structuredClone(t.textStroke) : undefined,
      gradient: t.gradient ? structuredClone(t.gradient) : undefined,
      surfaceEffect: t.surfaceEffect ? structuredClone(t.surfaceEffect) : undefined,
      neonGlow: t.neonGlow ? structuredClone(t.neonGlow) : undefined,
      depth: t.depth,
      depthColor: t.depthColor,
    });
  } else if (layer.type === 'image') {
    const img = layer as ImageLayer;
    Object.assign(base, {
      cornerRadius: img.cornerRadius,
      filters: img.filters ? structuredClone(img.filters) : undefined,
      colorTint: img.colorTint ? structuredClone(img.colorTint) : undefined,
    });
  } else {
    const s = layer as ShapeLayer;
    Object.assign(base, {
      color: s.color,
      stroke: s.stroke ? structuredClone(s.stroke) : undefined,
      cornerRadius: s.cornerRadius,
      filters: s.filters ? structuredClone(s.filters) : undefined,
    });
  }

  copiedStyleSlot = base;
  return base;
}

export function getCopiedLayerStyle(): CopiedLayerStyle | null {
  return copiedStyleSlot;
}

export function clearCopiedLayerStyle(): void {
  copiedStyleSlot = null;
}

/**
 * Produces a clean, layer-type-safe update patch for pasting a copied style onto `target`.
 */
export function buildPasteStylePatch(target: Layer, style: CopiedLayerStyle | null): Partial<Layer> | null {
  if (!style) {
    return null;
  }

  const patch: Record<string, any> = {};
  if (typeof style.opacity === 'number') {
    patch.opacity = style.opacity;
  }
  if (style.blendMode) {
    patch.blendMode = style.blendMode;
  }
  if (style.shadow !== undefined) {
    patch.shadow = structuredClone(style.shadow);
  }

  if (target.type === 'text') {
    if (style.color) {
      patch.color = style.color;
    }
    if (style.sourceType === 'text') {
      if (style.fontFamily) {
        patch.fontFamily = style.fontFamily;
      }
      if (typeof style.fontSize === 'number') {
        patch.fontSize = style.fontSize;
      }
      if (style.fontWeight !== undefined) {
        patch.fontWeight = style.fontWeight;
      }
      if (style.fontStyle !== undefined) {
        patch.fontStyle = style.fontStyle;
      }
      if (style.textDecoration !== undefined) {
        patch.textDecoration = style.textDecoration;
      }
      if (typeof style.letterSpacing === 'number') {
        patch.letterSpacing = style.letterSpacing;
      }
      if (typeof style.lineHeight === 'number') {
        patch.lineHeight = style.lineHeight;
      }
      if (style.textAlign !== undefined) {
        patch.textAlign = style.textAlign;
      }
      if (style.textStroke !== undefined) {
        patch.textStroke = structuredClone(style.textStroke);
      }
      if (style.gradient !== undefined) {
        patch.gradient = structuredClone(style.gradient);
      }
      if (style.surfaceEffect !== undefined) {
        patch.surfaceEffect = structuredClone(style.surfaceEffect);
      }
      if (style.neonGlow !== undefined) {
        patch.neonGlow = structuredClone(style.neonGlow);
      }
      if (typeof style.depth === 'number') {
        patch.depth = style.depth;
      }
      if (style.depthColor !== undefined) {
        patch.depthColor = style.depthColor;
      }
    }
  } else if (target.type === 'image') {
    if (typeof style.cornerRadius === 'number') {
      patch.cornerRadius = style.cornerRadius;
    }
    if (style.filters) {
      patch.filters = structuredClone(style.filters);
    }
    if (style.colorTint) {
      patch.colorTint = structuredClone(style.colorTint);
    }
  } else {
    if (style.color) {
      patch.color = style.color;
    }
    if (style.stroke) {
      patch.stroke = structuredClone(style.stroke);
    }
    if (typeof style.cornerRadius === 'number') {
      patch.cornerRadius = style.cornerRadius;
    }
    if (style.filters) {
      patch.filters = structuredClone(style.filters);
    }
  }

  return patch as Partial<Layer>;
}
