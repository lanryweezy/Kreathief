import { Layer, CanvasFilters } from '../../types';

/**
 * Builds a CSS/Canvas filter string from a CanvasFilters or partial filter object.
 * Single source of truth shared across CanvasRenderer, LayerItems, exportWorker, and exportService.
 */
export const buildFilterString = (filters: Partial<CanvasFilters> | undefined | null): string => {
  if (!filters || typeof filters !== 'object') {
    return 'none';
  }
  const parts: string[] = [];
  const ext = filters as Record<string, unknown>;

  if (typeof filters.brightness === 'number' && filters.brightness !== 100) {
    parts.push(`brightness(${filters.brightness}%)`);
  }
  if (typeof filters.contrast === 'number' && filters.contrast !== 100) {
    parts.push(`contrast(${filters.contrast}%)`);
  }
  if (typeof filters.saturation === 'number' && filters.saturation !== 100) {
    parts.push(`saturate(${filters.saturation}%)`);
  }
  if (typeof filters.grayscale === 'number' && filters.grayscale > 0) {
    parts.push(`grayscale(${filters.grayscale}%)`);
  }
  if (typeof filters.sepia === 'number' && filters.sepia > 0) {
    parts.push(`sepia(${filters.sepia}%)`);
  }
  if (typeof filters.blur === 'number' && filters.blur > 0) {
    parts.push(`blur(${filters.blur}px)`);
  }
  if (typeof filters.hueRotate === 'number' && filters.hueRotate !== 0) {
    parts.push(`hue-rotate(${filters.hueRotate}deg)`);
  }
  if (typeof ext.invert === 'number' && ext.invert > 0) {
    parts.push(`invert(${ext.invert}%)`);
  }

  return parts.join(' ') || 'none';
};

/**
 * Builds inline styles for a layer element
 */
export const getLayerStyle = (layer: Layer, zoom: number = 1): React.CSSProperties => {
  const baseStyle: React.CSSProperties = {
    position: 'absolute',
    left: layer.x * zoom,
    top: layer.y * zoom,
    width: 'width' in layer ? layer.width * zoom : undefined,
    height: 'height' in layer ? layer.height * zoom : undefined,
    transform: `rotate(${layer.rotation}deg)`,
    opacity: typeof layer.opacity === 'number' && !isNaN(layer.opacity) ? Math.max(0, Math.min(1, layer.opacity)) : 1,
    // Filters are deliberately excluded here because they often need to be applied to inner elements
    // rather than the container (which might hold selection handles that shouldn't be blurred)
    mixBlendMode: layer.blendMode as React.CSSProperties['mixBlendMode'],
    pointerEvents: layer.locked ? 'none' : 'auto',
    zIndex: typeof (layer as any).zIndex === 'number' ? (layer as any).zIndex : layer.locked ? 1 : 2,
    // Hardware acceleration & layout containment for 60fps silky smooth rendering with 1000+ layers
    backfaceVisibility: 'hidden',
    contain: 'layout style',
    willChange: layer.rotation !== 0 ? 'transform' : undefined,
  };

  return baseStyle;
};
