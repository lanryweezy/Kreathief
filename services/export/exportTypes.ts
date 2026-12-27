import type { DesignNode } from '../../types/design';
import { isRegistryPolygonShape } from '../../utils/layers/shapeRegistry';

export type ExportColorProfile = 'srgb' | 'cmyk' | 'display-p3';

export interface ExportOptions {
  format: 'png' | 'jpeg' | 'jpg' | 'webp' | 'svg';
  scale: number;
  selectionOnly: boolean;
  quality: number;
  background: boolean;
  backgroundColor?: string;
  textureOverlay?: {
    svgDataUri: string;
    opacity: number;
    blendMode: string;
    scale?: number;
    invert?: boolean;
  } | null;
  preloadedImageCache?: Map<string, HTMLImageElement>;
  /** Skip PNG/JPEG Blob compression when caller only consumes the drawn canvas buffer (e.g., MP4 frame encoding). */
  skipBlobEncoding?: boolean;
  /** Skip redundant document.fonts preload checks when the caller has already preloaded fonts once. */
  skipFontPreload?: boolean;
}

export interface ExportLayerShape {
  shapeType?: string;
  isGroup?: boolean;
  pathData?: string;
  vectorPath?: string;
}

export function resolveExportNodeType(rawType: string, layer: ExportLayerShape): DesignNode['type'] {
  if (rawType === 'text') {
    return 'text';
  }
  if (rawType === 'adjustment') {
    return 'adjustment';
  }
  if (
    rawType === 'circle' ||
    rawType === 'ellipse' ||
    (rawType === 'shape' && (layer.shapeType === 'circle' || layer.shapeType === 'ellipse'))
  ) {
    return 'ellipse';
  }
  if (rawType === 'line') {
    return 'line';
  }
  if (rawType === 'image') {
    return 'image';
  }
  if (rawType === 'group' || layer.isGroup) {
    return 'group';
  }
  if (rawType === 'frame') {
    return 'frame';
  }
  if (
    rawType === 'path' ||
    layer.pathData ||
    layer.vectorPath ||
    isRegistryPolygonShape(rawType) ||
    isRegistryPolygonShape(layer.shapeType) ||
    (rawType === 'shape' && layer.shapeType && layer.shapeType !== 'rectangle')
  ) {
    return 'path';
  }
  return 'rect';
}
