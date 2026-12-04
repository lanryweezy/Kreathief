import { Layer, ShapeLayer } from '../types';
import { getBrushConfig } from '../services/brushEngine';

export interface LiveBrushCanvasStyle {
  strokeStyle: string;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  globalAlpha: number;
  lineDash: number[];
  shadowBlur: number;
  shadowColor: string;
}

export interface BitmapSegmentPlan {
  id: string;
  layers: ShapeLayer[];
  layerIds: string[];
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

/**
 * Converts pointer client coordinates into exact artboard-local canvas pixel coordinates
 * `(0..canvasWidth, 0..canvasHeight)`. Because the drawing `<canvas>` is rendered inside
 * the already-panned and already-zoomed artboard DOM container, `rect` from
 * `canvas.getBoundingClientRect()` ALREADY encodes panOffset, artboard world (x, y), and zoom —
 * so panOffset must NEVER be subtracted a second time.
 */
export function clientToArtboardCanvasPoint(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  canvasWidth: number,
  canvasHeight: number,
  fallbackZoom: number = 1
): { x: number; y: number } {
  const safeZoom = Math.max(0.01, Number.isFinite(fallbackZoom) ? fallbackZoom : 1);
  const scaleX = rect.width > 0 ? canvasWidth / rect.width : 1 / safeZoom;
  const scaleY = rect.height > 0 ? canvasHeight / rect.height : 1 / safeZoom;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

/**
 * Computes Photoshop/Procreate-style intuitive `[` and `]` brush size steps.
 */
export function stepBrushSize(
  currentSize: number,
  direction: 'increase' | 'decrease',
  minSize: number = 1,
  maxSize: number = 300
): number {
  const safe = Math.max(minSize, Math.min(maxSize, Math.round(currentSize || 1)));
  if (direction === 'increase') {
    const step = safe < 10 ? 1 : safe < 50 ? 5 : safe < 150 ? 10 : 25;
    return Math.min(maxSize, safe + step);
  }
  const step = safe <= 10 ? 1 : safe <= 50 ? 5 : safe <= 150 ? 10 : 25;
  return Math.max(minSize, safe - step);
}

/**
 * Computes Canvas 2D live preview stroke styling matched cleanly to `BrushRegistry` so
 * ink under the cursor matches the committed `BrushStrokeRenderer` output.
 */
export function getLiveBrushStrokeStyle(params: {
  brushType: string;
  brushColor: string;
  brushSize: number;
  brushOpacity: number;
}): LiveBrushCanvasStyle {
  const { brushType, brushColor, brushSize, brushOpacity } = params;
  const safeSize = Math.max(1, brushSize || 1);
  const safeOpacity = Math.max(0.05, Math.min(1, brushOpacity ?? 1));

  if (brushType === 'eraser') {
    return {
      strokeStyle: 'rgba(244, 63, 94, 0.55)',
      lineWidth: safeSize,
      lineCap: 'round',
      lineJoin: 'round',
      globalAlpha: 0.75,
      lineDash: [4, 4],
      shadowBlur: 0,
      shadowColor: 'transparent',
    };
  }

  const config = getBrushConfig(brushType || 'basic');
  const lineDash = config.dashArray
    ? config.dashArray
        .split(',')
        .map((n) => parseFloat(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0)
    : [];

  let shadowBlur = 0;
  let shadowColor = 'transparent';
  if (brushType === 'neon') {
    shadowBlur = Math.max(8, safeSize * 1.4);
    shadowColor = brushColor;
  } else if (brushType === 'watercolor') {
    shadowBlur = Math.max(6, safeSize * 0.6);
    shadowColor = brushColor;
  } else if (brushType === 'oil' || brushType === 'texture') {
    shadowBlur = 4;
    shadowColor = brushColor;
  }

  return {
    strokeStyle: brushColor,
    lineWidth: Math.max(1, safeSize * config.strokeWidthMultiplier),
    lineCap: config.lineCap,
    lineJoin: config.lineJoin,
    globalAlpha: Math.max(0.05, Math.min(1, safeOpacity * config.opacity)),
    lineDash,
    shadowBlur,
    shadowColor,
  };
}

/**
 * Determines whether a stroke layer can be safely rasterized into a static bitmap cache band
 * without losing procedural SVG filters, blend modes, tapered variable outlines, rotation,
 * or group hierarchy.
 */
export function isCacheableFlatStrokeLayer(layer: Layer, selectedSet: Set<string>): layer is ShapeLayer {
  if (layer.type !== 'path') {
    return false;
  }
  const shape = layer as ShapeLayer;
  if (!shape.brushType || !shape.pathData) {
    return false;
  }
  if (selectedSet.has(shape.id) || shape.visible === false || shape.groupId) {
    return false;
  }
  if ((shape.rotation || 0) !== 0) {
    return false;
  }
  if (shape.animation && (shape.animation as any).type !== 'none' && (shape.animation as any).enabled !== false) {
    return false;
  }
  const config = getBrushConfig(shape.brushType);
  // Keep filtered, blended, or variable-tapered brushes as crisp vector DOM layers
  if (config.filterId || (config.blendMode && config.blendMode !== 'normal')) {
    return false;
  }
  if (config.strokeProfile && config.strokeProfile !== 'uniform') {
    return false;
  }
  return true;
}

/**
 * Groups cacheable static brush strokes into contiguous z-order bands so cached bitmaps:
 * 1) Never drop below background photos/shapes or jump above foreground headlines;
 * 2) Position at their exact stroke-padded artboard rect `(x, y, width, height)` instead of
 *    stretching across the entire artboard.
 */
export function computeContiguousBitmapSegments(
  layers: Layer[],
  selectedLayerIds: string[],
  minStrokesPerSegment: number = 1
): BitmapSegmentPlan[] {
  if (!layers || layers.length === 0) {
    return [];
  }
  const selectedSet = new Set(selectedLayerIds);
  const segments: BitmapSegmentPlan[] = [];
  let currentBand: Array<{ layer: ShapeLayer; zIndex: number }> = [];

  const flushBand = () => {
    if (currentBand.length < minStrokesPerSegment) {
      currentBand = [];
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxPad = 4;

    for (const { layer } of currentBand) {
      const config = getBrushConfig(layer.brushType || 'basic');
      const effectiveStrokeW = (layer.stroke?.width ?? 1) * config.strokeWidthMultiplier;
      maxPad = Math.max(maxPad, Math.ceil(effectiveStrokeW / 2) + 4);

      const lx = layer.x ?? 0;
      const ly = layer.y ?? 0;
      const lw = Math.max(1, layer.width ?? 1);
      const lh = Math.max(1, layer.height ?? 1);
      minX = Math.min(minX, lx);
      minY = Math.min(minY, ly);
      maxX = Math.max(maxX, lx + lw);
      maxY = Math.max(maxY, ly + lh);
    }

    if (Number.isFinite(minX)) {
      const x = minX - maxPad;
      const y = minY - maxPad;
      const width = Math.max(1, Math.ceil(maxX - minX + maxPad * 2));
      const height = Math.max(1, Math.ceil(maxY - minY + maxPad * 2));
      const bandLayers = currentBand.map((b) => b.layer);
      segments.push({
        id: bandLayers.map((l) => l.id).join('|'),
        layers: bandLayers,
        layerIds: bandLayers.map((l) => l.id),
        x,
        y,
        width,
        height,
        zIndex: currentBand[0].zIndex,
      });
    }
    currentBand = [];
  };

  layers.forEach((layer, idx) => {
    if (layer.visible === false) {
      return;
    }
    if (isCacheableFlatStrokeLayer(layer, selectedSet)) {
      const zIndex = typeof (layer as any).zIndex === 'number' ? (layer as any).zIndex : idx + 1;
      currentBand.push({ layer, zIndex });
    } else {
      // Non-cacheable layer breaks z-order contiguity — flush current band so ordering is strictly preserved
      flushBand();
    }
  });
  flushBand();

  return segments;
}
