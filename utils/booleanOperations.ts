import paper from 'paper/dist/paper-core';
import { VectorPath, VectorPoint } from '../types';
import { VectorUtils } from './vectorUtils';
import { log } from './log';

let paperInitialized = false;

function initPaper() {
  if (!paperInitialized) {
    // FIX: Use a real canvas element for paper.js initialization to avoid
    // "canvas.getContext is not a function" errors in some headless environments
    // or when OffscreenCanvas support is incomplete.
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      paper.setup(canvas);
      paperInitialized = true;
    } else if (typeof OffscreenCanvas !== 'undefined') {
      try {
        const canvas = new OffscreenCanvas(1, 1);
        paper.setup(canvas as any);
        paperInitialized = true;
      } catch (e) {
        log.error('[BooleanOperations] Failed to init paper with OffscreenCanvas', e);
      }
    }
  }
}

export class BooleanOperations {
  /**
   * Converts our internal VectorPath to a Paper.js PathItem
   */
  private static vectorPathToPaper(path: VectorPath): paper.PathItem {
    initPaper();
    const paperPath = new paper.Path();

    path.points.forEach((point, i) => {
      if (i === 0 || point.isMove) {
        paperPath.moveTo(new paper.Point(point.x, point.y));
      } else {
        const prev = path.points[i - 1];
        if (prev && (prev.handleOut || point.handleIn)) {
          const cp1 = prev.handleOut
            ? new paper.Point(prev.x + prev.handleOut.x, prev.y + prev.handleOut.y)
            : new paper.Point(prev.x, prev.y);
          const cp2 = point.handleIn
            ? new paper.Point(point.x + point.handleIn.x, point.y + point.handleIn.y)
            : new paper.Point(point.x, point.y);
          paperPath.cubicCurveTo(cp1, cp2, new paper.Point(point.x, point.y));
        } else {
          paperPath.lineTo(new paper.Point(point.x, point.y));
        }
      }
    });

    if (path.isClosed) {
      paperPath.closed = true;
    }

    return paperPath;
  }

  /**
   * Converts a Paper.js PathItem back to our internal VectorPath
   */
  private static paperToVectorPath(pathItem: paper.PathItem): VectorPath {
    const points: VectorPoint[] = [];

    if (pathItem instanceof paper.Path) {
      pathItem.segments.forEach((segment) => {
        const pt = VectorUtils.createPoint(segment.point.x, segment.point.y);
        if (segment.handleIn.x !== 0 || segment.handleIn.y !== 0) {
          pt.handleIn = { x: segment.handleIn.x, y: segment.handleIn.y };
        }
        if (segment.handleOut.x !== 0 || segment.handleOut.y !== 0) {
          pt.handleOut = { x: segment.handleOut.x, y: segment.handleOut.y };
        }
        points.push(pt);
      });

      return {
        points,
        isClosed: pathItem.closed,
      };
    } else if (pathItem instanceof paper.CompoundPath) {
      // Handle compound paths (e.g. shapes with holes)
      // For now, we flatten or take the first child to maintain compatibility
      // with the single-path layer system, or use isMove for sub-paths.
      pathItem.children.forEach((child: any) => {
        if (child instanceof paper.Path) {
          child.segments.forEach((segment, i) => {
            const pt = VectorUtils.createPoint(segment.point.x, segment.point.y);
            if (i === 0 && points.length > 0) {
              pt.isMove = true;
            }
            if (segment.handleIn.x !== 0 || segment.handleIn.y !== 0) {
              pt.handleIn = { x: segment.handleIn.x, y: segment.handleIn.y };
            }
            if (segment.handleOut.x !== 0 || segment.handleOut.y !== 0) {
              pt.handleOut = { x: segment.handleOut.x, y: segment.handleOut.y };
            }
            points.push(pt);
          });
        }
      });
      return {
        points,
        isClosed: true,
      };
    }

    return { points: [], isClosed: false };
  }

  private static runBoolean(
    pathA: VectorPath,
    pathB: VectorPath,
    operation: 'unite' | 'subtract' | 'intersect' | 'exclude'
  ): VectorPath {
    const itemA = this.vectorPathToPaper(pathA);
    const itemB = this.vectorPathToPaper(pathB);

    // FIX: Use try-finally for guaranteed cleanup
    try {
      const result = itemA[operation](itemB);
      const vectorResult = this.paperToVectorPath(result);

      // FIX: Defer cleanup to avoid race conditions
      setTimeout(() => {
        try {
          itemA.remove();
          itemB.remove();
          result.remove();
        } catch (e) {
          // Items may already be removed
        }
      }, 0);

      return vectorResult;
    } catch (e) {
      // FIX: Ensure cleanup on error too
      setTimeout(() => {
        try {
          itemA.remove();
          itemB.remove();
        } catch (cleanupError) {
          // Ignore cleanup errors
        }
      }, 0);
      return pathA;
    }
  }

  static union(pathA: VectorPath, pathB: VectorPath): VectorPath {
    return this.runBoolean(pathA, pathB, 'unite');
  }

  static subtract(pathA: VectorPath, pathB: VectorPath): VectorPath {
    return this.runBoolean(pathA, pathB, 'subtract');
  }

  static intersect(pathA: VectorPath, pathB: VectorPath): VectorPath {
    return this.runBoolean(pathA, pathB, 'intersect');
  }

  static exclude(pathA: VectorPath, pathB: VectorPath): VectorPath {
    return this.runBoolean(pathA, pathB, 'exclude');
  }

  static flatten(path: VectorPath, _tolerance = 1.0): { x: number; y: number }[] {
    if (path.points.length === 0) {
      return [];
    }
    const flattened: { x: number; y: number }[] = [];

    for (let i = 0; i < path.points.length; i++) {
      const p1 = path.points[i];
      const p2 = path.points[(i + 1) % path.points.length];

      if (i === path.points.length - 1 && !path.isClosed) {
        flattened.push({ x: p1.x, y: p1.y });
        break;
      }

      if (p1.handleOut || p2.handleIn) {
        const cp1 = p1.handleOut ? { x: p1.x + p1.handleOut.x, y: p1.y + p1.handleOut.y } : { x: p1.x, y: p1.y };
        const cp2 = p2.handleIn ? { x: p2.x + p2.handleIn.x, y: p2.y + p2.handleIn.y } : { x: p2.x, y: p2.y };
        const dist = Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
        const steps = Math.max(10, Math.min(50, Math.floor(dist / 5)));

        for (let t = 0; t < steps; t++) {
          const ratio = t / steps;
          const x = this.cubicBezier(p1.x, cp1.x, cp2.x, p2.x, ratio);
          const y = this.cubicBezier(p1.y, cp1.y, cp2.y, p2.y, ratio);
          flattened.push({ x, y });
        }
      } else {
        flattened.push({ x: p1.x, y: p1.y });
      }
    }
    return flattened;
  }

  private static cubicBezier(p0: number, p1: number, p2: number, p3: number, t: number): number {
    const mt = 1 - t;
    return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
  }

  static isPointInPath(point: { x: number; y: number }, path: VectorPath): boolean {
    const poly = this.flatten(path);
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x,
        yi = poly[i].y;
      const xj = poly[j].x,
        yj = poly[j].y;
      const intersect = yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
      if (intersect) {
        inside = !inside;
      }
    }
    return inside;
  }
}

export interface BooleanLayerResult {
  pathData: string;
  vectorPath: VectorPath;
  x: number;
  y: number;
  width: number;
  height: number;
  viewBox: string;
}

export type BooleanOperationType = string;
export type BooleanOperationFn = (path1: VectorPath, path2: VectorPath) => VectorPath;

const booleanOperationStrategies = new Map<BooleanOperationType, BooleanOperationFn>();

export function registerBooleanOperation(type: BooleanOperationType, fn: BooleanOperationFn) {
  booleanOperationStrategies.set(type, fn);
}

export function getBooleanOperation(type: BooleanOperationType): BooleanOperationFn | undefined {
  return booleanOperationStrategies.get(type);
}

const BOOLEAN_GEOMETRIC_TYPES = new Set([
  'path',
  'rectangle',
  'circle',
  'triangle',
  'star',
  'polygon',
  'hexagon',
  'pentagon',
  'diamond',
  'arrow',
]);

export function isBooleanCapableLayer(layer: {
  type?: string;
  pathData?: string;
  vectorPath?: VectorPath;
  width?: number;
  height?: number;
}): boolean {
  if (!layer) {
    return false;
  }
  if (layer.type === 'path' || Boolean(layer.pathData) || Boolean(layer.vectorPath)) {
    return true;
  }
  return Boolean(
    layer.type && BOOLEAN_GEOMETRIC_TYPES.has(layer.type) && (layer.width || 0) > 0 && (layer.height || 0) > 0
  );
}

/**
 * Converts a path or primitive geometric shape layer into a local-space VectorPath
 * so boolean operations work seamlessly on rectangles, circles, polygons, stars, and paths.
 */
export function layerToLocalVectorPath(layer: {
  type?: string;
  width?: number;
  height?: number;
  pathData?: string;
  vectorPath?: VectorPath;
}): VectorPath | null {
  if (layer.pathData) {
    const parsed = VectorUtils.parsePath(layer.pathData);
    if (parsed && parsed.points.length > 0) {
      return parsed;
    }
  }
  if (layer.vectorPath && layer.vectorPath.points.length > 0) {
    return layer.vectorPath;
  }

  const w = Math.max(1, Number(layer.width) || 100);
  const h = Math.max(1, Number(layer.height) || 100);
  const mkPt = (x: number, y: number, idx: number) => ({
    id: `shape_pt_${idx}`,
    x,
    y,
    type: 'corner' as const,
  });

  switch (layer.type) {
    case 'rectangle':
      return {
        isClosed: true,
        points: [mkPt(0, 0, 0), mkPt(w, 0, 1), mkPt(w, h, 2), mkPt(0, h, 3)],
      };
    case 'circle': {
      const steps = 24;
      const rx = w / 2;
      const ry = h / 2;
      const pts = [];
      for (let i = 0; i < steps; i++) {
        const angle = (i / steps) * Math.PI * 2;
        pts.push(mkPt(rx + Math.cos(angle) * rx, ry + Math.sin(angle) * ry, i));
      }
      return { isClosed: true, points: pts };
    }
    case 'triangle':
      return {
        isClosed: true,
        points: [mkPt(w / 2, 0, 0), mkPt(w, h, 1), mkPt(0, h, 2)],
      };
    case 'diamond':
      return {
        isClosed: true,
        points: [mkPt(w / 2, 0, 0), mkPt(w, h / 2, 1), mkPt(w / 2, h, 2), mkPt(0, h / 2, 3)],
      };
    case 'pentagon':
    case 'hexagon':
    case 'polygon': {
      const sides = layer.type === 'pentagon' ? 5 : 6;
      const rx = w / 2;
      const ry = h / 2;
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const angle = -Math.PI / 2 + (i / sides) * Math.PI * 2;
        pts.push(mkPt(rx + Math.cos(angle) * rx, ry + Math.sin(angle) * ry, i));
      }
      return { isClosed: true, points: pts };
    }
    case 'star': {
      const spikes = 5;
      const rx = w / 2;
      const ry = h / 2;
      const pts = [];
      for (let i = 0; i < spikes * 2; i++) {
        const angle = -Math.PI / 2 + (i / (spikes * 2)) * Math.PI * 2;
        const factor = i % 2 === 0 ? 1 : 0.45;
        pts.push(mkPt(rx + Math.cos(angle) * rx * factor, ry + Math.sin(angle) * ry * factor, i));
      }
      return { isClosed: true, points: pts };
    }
    case 'arrow':
      return {
        isClosed: true,
        points: [
          mkPt(0, h * 0.3, 0),
          mkPt(w * 0.6, h * 0.3, 1),
          mkPt(w * 0.6, 0, 2),
          mkPt(w, h * 0.5, 3),
          mkPt(w * 0.6, h, 4),
          mkPt(w * 0.6, h * 0.7, 5),
          mkPt(0, h * 0.7, 6),
        ],
      };
    default:
      return null;
  }
}

/**
 * Canonical boolean operation across path and geometric shape LAYERS.
 * Translates each layer's local path into global canvas coordinates before
 * combining, then rebases the result onto fresh bounds. All boolean call
 * sites (toolbar, vector panel, shape popover) must go through this to get
 * identical results.
 */
export function performBooleanOnLayers(
  layers: Array<{
    type?: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
    pathData?: string;
    vectorPath?: VectorPath;
  }>,
  operation: BooleanOperationType
): BooleanLayerResult | null {
  if (layers.length < 2) {
    return null;
  }

  const globalPaths: VectorPath[] = [];
  for (const layer of layers) {
    const path = layerToLocalVectorPath(layer);
    if (!path || path.points.length === 0) {
      return null;
    }
    globalPaths.push({
      ...path,
      points: path.points.map((p) => ({ ...p, x: p.x + layer.x, y: p.y + layer.y })),
    });
  }

  let resultPath = globalPaths[0]!;
  for (let i = 1; i < globalPaths.length; i++) {
    const opFn = getBooleanOperation(operation);
    if (opFn) {
      resultPath = opFn(resultPath, globalPaths[i]!);
    } else {
      // Unknown operation, do nothing
      return null;
    }
  }

  if (resultPath.points.length === 0) {
    return null;
  }

  const bounds = VectorUtils.getBounds(resultPath);
  const localPath = {
    ...resultPath,
    points: resultPath.points.map((p) => ({ ...p, x: p.x - bounds.x, y: p.y - bounds.y })),
  };
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);

  return {
    pathData: VectorUtils.serializePath(localPath),
    vectorPath: localPath,
    x: bounds.x,
    y: bounds.y,
    width,
    height,
    viewBox: `0 0 ${width} ${height}`,
  };
}

// Register core implementations (wrap in arrow functions to preserve `this` binding in strict ESM)
registerBooleanOperation('union', (a, b) => BooleanOperations.union(a, b));
registerBooleanOperation('subtract', (a, b) => BooleanOperations.subtract(a, b));
registerBooleanOperation('intersect', (a, b) => BooleanOperations.intersect(a, b));
registerBooleanOperation('exclude', (a, b) => BooleanOperations.exclude(a, b));
