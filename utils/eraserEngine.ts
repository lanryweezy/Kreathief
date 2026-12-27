import type { ShapeLayer } from '../types';

export interface EraserPoint {
  x: number;
  y: number;
}

export type StrokeEraserMode = 'partial' | 'stroke';

export interface StrokeErasePlan {
  /** IDs of drawing layers completely erased (or replaced by split segments) */
  deleteIds: string[];
  /** New surviving sub-stroke layers produced by partial path carving */
  replacementLayers: ShapeLayer[];
  /** Per-source-layer replacements so callers can preserve exact z-order in place */
  replacementsById: Record<string, ShapeLayer[]>;
}

/**
 * Shortest Euclidean distance from point (px, py) to finite line segment (ax, ay)-(bx, by).
 */
export function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-9) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

/**
 * Shortest distance between two line segments (a1-a2) and (b1-b2).
 * Prevents fast eraser drags from jumping over thin brush strokes.
 */
export function segmentToSegmentDistance(a1: EraserPoint, a2: EraserPoint, b1: EraserPoint, b2: EraserPoint): number {
  // Check proper intersection first
  const orient = (p: EraserPoint, q: EraserPoint, r: EraserPoint) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

  const o1 = orient(a1, a2, b1);
  const o2 = orient(a1, a2, b2);
  const o3 = orient(b1, b2, a1);
  const o4 = orient(b1, b2, a2);

  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) {
    return 0;
  }

  return Math.min(
    distanceToSegment(a1.x, a1.y, b1.x, b1.y, b2.x, b2.y),
    distanceToSegment(a2.x, a2.y, b1.x, b1.y, b2.x, b2.y),
    distanceToSegment(b1.x, b1.y, a1.x, a1.y, a2.x, a2.y),
    distanceToSegment(b2.x, b2.y, a1.x, a1.y, a2.x, a2.y)
  );
}

/**
 * Computes minimum distance from a point to an entire eraser polyline trail.
 */
export function distancePointToTrail(pt: EraserPoint, trail: EraserPoint[]): number {
  if (trail.length === 0) {
    return Infinity;
  }
  if (trail.length === 1) {
    return Math.hypot(pt.x - trail[0].x, pt.y - trail[0].y);
  }
  let minD = Infinity;
  for (let i = 0; i < trail.length - 1; i++) {
    const d = distanceToSegment(pt.x, pt.y, trail[i].x, trail[i].y, trail[i + 1].x, trail[i + 1].y);
    if (d < minD) {
      minD = d;
    }
  }
  return minD;
}

/**
 * Mirrors an eraser trail using the active artboard symmetry settings so
 * erasing respects Horizontal, Vertical, and Radial symmetry.
 */
export function expandSymmetryTrail(
  trail: EraserPoint[],
  symmetryMode: 'none' | 'horizontal' | 'vertical' | 'radial',
  symmetryCount: number,
  centerX: number,
  centerY: number
): EraserPoint[][] {
  if (trail.length === 0 || symmetryMode === 'none') {
    return [trail];
  }
  const count = symmetryMode === 'radial' ? Math.max(2, symmetryCount || 8) : 2;
  const trails: EraserPoint[][] = [trail];
  for (let s = 1; s < count; s++) {
    trails.push(
      trail.map((p) => {
        if (symmetryMode === 'radial') {
          const angle = (((s * 360) / count) * Math.PI) / 180;
          const dx = p.x - centerX;
          const dy = p.y - centerY;
          return {
            x: centerX + dx * Math.cos(angle) - dy * Math.sin(angle),
            y: centerY + dx * Math.sin(angle) + dy * Math.cos(angle),
          };
        }
        if (symmetryMode === 'horizontal') {
          return { x: centerX * 2 - p.x, y: p.y };
        }
        return { x: p.x, y: centerY * 2 - p.y };
      })
    );
  }
  return trails;
}

/**
 * Samples an SVG path string (supporting M, L, H, V, Q, C, A, Z and lowercase relative variants)
 * into dense local-coordinate polylines at roughly `stepPx` spacing for exact hit-testing and carving.
 */
export function sampleSvgPathPolylines(pathData: string, stepPx: number = 4): EraserPoint[][] {
  if (!pathData || typeof pathData !== 'string') {
    return [];
  }

  const tokens = pathData.match(/[a-zA-Z]|-?\d*\.?\d+(?:[eE][+-]?\d+)?/g);
  if (!tokens || tokens.length === 0) {
    return [];
  }

  const polylines: EraserPoint[][] = [];
  let current: EraserPoint[] = [];
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;
  let cmd = '';
  let i = 0;

  const isCommand = (t: string) => /^[a-zA-Z]$/.test(t);
  const readNum = () => {
    const val = parseFloat(tokens[i++]);
    return Number.isFinite(val) ? val : 0;
  };

  const pushPoint = (x: number, y: number) => {
    if (current.length === 0) {
      current.push({ x, y });
      return;
    }
    const prev = current[current.length - 1];
    const dist = Math.hypot(x - prev.x, y - prev.y);
    if (dist < 0.25) {
      return;
    }
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, stepPx)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      current.push({
        x: prev.x + (x - prev.x) * t,
        y: prev.y + (y - prev.y) * t,
      });
    }
  };

  const flushCurrent = () => {
    if (current.length > 0) {
      polylines.push(current);
      current = [];
    }
  };

  while (i < tokens.length) {
    if (isCommand(tokens[i])) {
      cmd = tokens[i++];
    } else if (!cmd) {
      i++;
      continue;
    }

    switch (cmd) {
      case 'M':
      case 'm': {
        flushCurrent();
        const nx = readNum() + (cmd === 'm' ? cx : 0);
        const ny = readNum() + (cmd === 'm' ? cy : 0);
        cx = nx;
        cy = ny;
        startX = nx;
        startY = ny;
        current.push({ x: cx, y: cy });
        // Subsequent coordinate pairs after M/m are treated as implicit L/l
        cmd = cmd === 'M' ? 'L' : 'l';
        break;
      }
      case 'L':
      case 'l': {
        const nx = readNum() + (cmd === 'l' ? cx : 0);
        const ny = readNum() + (cmd === 'l' ? cy : 0);
        pushPoint(nx, ny);
        cx = nx;
        cy = ny;
        break;
      }
      case 'H':
      case 'h': {
        const nx = readNum() + (cmd === 'h' ? cx : 0);
        pushPoint(nx, cy);
        cx = nx;
        break;
      }
      case 'V':
      case 'v': {
        const ny = readNum() + (cmd === 'v' ? cy : 0);
        pushPoint(cx, ny);
        cy = ny;
        break;
      }
      case 'Q':
      case 'q': {
        const qx = readNum() + (cmd === 'q' ? cx : 0);
        const qy = readNum() + (cmd === 'q' ? cy : 0);
        const ex = readNum() + (cmd === 'q' ? cx : 0);
        const ey = readNum() + (cmd === 'q' ? cy : 0);
        const chord = Math.hypot(qx - cx, qy - cy) + Math.hypot(ex - qx, ey - qy);
        const steps = Math.max(3, Math.ceil(chord / Math.max(1, stepPx)));
        const sx = cx;
        const sy = cy;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const u = 1 - t;
          const px = u * u * sx + 2 * u * t * qx + t * t * ex;
          const py = u * u * sy + 2 * u * t * qy + t * t * ey;
          current.push({ x: px, y: py });
        }
        cx = ex;
        cy = ey;
        break;
      }
      case 'C':
      case 'c': {
        const c1x = readNum() + (cmd === 'c' ? cx : 0);
        const c1y = readNum() + (cmd === 'c' ? cy : 0);
        const c2x = readNum() + (cmd === 'c' ? cx : 0);
        const c2y = readNum() + (cmd === 'c' ? cy : 0);
        const ex = readNum() + (cmd === 'c' ? cx : 0);
        const ey = readNum() + (cmd === 'c' ? cy : 0);
        const chord =
          Math.hypot(c1x - cx, c1y - cy) + Math.hypot(c2x - c1x, c2y - c1y) + Math.hypot(ex - c2x, ey - c2y);
        const steps = Math.max(4, Math.ceil(chord / Math.max(1, stepPx)));
        const sx = cx;
        const sy = cy;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const u = 1 - t;
          const px = u * u * u * sx + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * ex;
          const py = u * u * u * sy + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * ey;
          current.push({ x: px, y: py });
        }
        cx = ex;
        cy = ey;
        break;
      }
      case 'A':
      case 'a': {
        // Consume 7 arc params (rx, ry, rot, largeArc, sweep, x, y) — used by splatter droplets
        readNum();
        readNum();
        readNum();
        readNum();
        readNum();
        const ex = readNum() + (cmd === 'a' ? cx : 0);
        const ey = readNum() + (cmd === 'a' ? cy : 0);
        pushPoint(ex, ey);
        cx = ex;
        cy = ey;
        break;
      }
      case 'Z':
      case 'z': {
        pushPoint(startX, startY);
        cx = startX;
        cy = startY;
        flushCurrent();
        cmd = '';
        break;
      }
      default: {
        // Skip unsupported command token gracefully
        cmd = '';
        break;
      }
    }
  }

  flushCurrent();
  return polylines;
}

/**
 * Transforms a layer-local SVG point into artboard-local coordinates, accounting for
 * layer position, viewBox scaling, flipX/flipY, and rotation.
 */
function localPointToArtboard(pt: EraserPoint, layer: ShapeLayer): EraserPoint {
  const w = Math.max(1, layer.width || 1);
  const h = Math.max(1, layer.height || 1);

  let vbX = 0;
  let vbY = 0;
  let vbW = w;
  let vbH = h;
  if (layer.viewBox) {
    const parts = layer.viewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
      [vbX, vbY, vbW, vbH] = parts;
    }
  }

  let lx = ((pt.x - vbX) / vbW) * w;
  let ly = ((pt.y - vbY) / vbH) * h;
  if (layer.flipX) {
    lx = w - lx;
  }
  if (layer.flipY) {
    ly = h - ly;
  }

  const cx = w / 2;
  const cy = h / 2;
  const rad = ((layer.rotation || 0) * Math.PI) / 180;
  const dx = lx - cx;
  const dy = ly - cy;
  const rx = dx * Math.cos(rad) - dy * Math.sin(rad) + cx;
  const ry = dx * Math.sin(rad) + dy * Math.cos(rad) + cy;

  return {
    x: (layer.x || 0) + rx,
    y: (layer.y || 0) + ry,
  };
}

/**
 * Builds a smooth Catmull-Rom cubic Bezier SVG path string from a polyline.
 */
export function buildSmoothPathFromPoints(points: EraserPoint[]): string {
  if (points.length < 2) {
    return '';
  }
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)} L ${points[1].x.toFixed(2)} ${points[1].y.toFixed(2)}`;
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = i > 0 ? points[i - 1] : { x: 2 * points[i].x - points[i + 1].x, y: 2 * points[i].y - points[i + 1].y };
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = i + 2 < points.length ? points[i + 2] : { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y };

    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

function rdpSimplifyPolyline(points: EraserPoint[], epsilon: number): EraserPoint[] {
  if (points.length <= 2) {
    return points;
  }
  let maxDist = 0;
  let maxIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const dist = distanceToSegment(points[i].x, points[i].y, first.x, first.y, last.x, last.y);
    if (dist > maxDist) {
      maxDist = dist;
      maxIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplifyPolyline(points.slice(0, maxIdx + 1), epsilon);
    const right = rdpSimplifyPolyline(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function isErasableDrawingStroke(layer: any): layer is ShapeLayer {
  return Boolean(
    layer &&
    layer.type === 'path' &&
    layer.brushType &&
    layer.brushType !== 'eraser' &&
    layer.pathData &&
    !layer.locked &&
    layer.visible !== false
  );
}

/**
 * Checks whether a single drawing stroke intersects any of the eraser trails
 * using exact segment-to-segment distance (never misses mid-segment crossings).
 */
export function doesStrokeHitEraserTrails(layer: ShapeLayer, trails: EraserPoint[][], eraserRadius: number): boolean {
  if (!isErasableDrawingStroke(layer) || trails.length === 0) {
    return false;
  }
  const strokeHalf = (layer.stroke?.width || 4) / 2;
  const hitThreshold = Math.max(2, eraserRadius + strokeHalf);

  const localPolylines = sampleSvgPathPolylines(layer.pathData || '', 6);
  for (const poly of localPolylines) {
    const worldPoly = poly.map((pt) => localPointToArtboard(pt, layer));
    for (const trail of trails) {
      if (trail.length === 0) {
        continue;
      }
      if (worldPoly.length === 1) {
        if (distancePointToTrail(worldPoly[0], trail) <= hitThreshold) {
          return true;
        }
        continue;
      }
      for (let i = 0; i < worldPoly.length - 1; i++) {
        const a1 = worldPoly[i];
        const a2 = worldPoly[i + 1];
        if (trail.length === 1) {
          if (distanceToSegment(trail[0].x, trail[0].y, a1.x, a1.y, a2.x, a2.y) <= hitThreshold) {
            return true;
          }
        } else {
          for (let j = 0; j < trail.length - 1; j++) {
            if (segmentToSegmentDistance(a1, a2, trail[j], trail[j + 1]) <= hitThreshold) {
              return true;
            }
          }
        }
      }
    }
  }
  return false;
}

/**
 * Computes which drawing layers are erased or carved into smooth surviving sub-strokes.
 * - `mode === 'stroke'`: deletes any touched drawing stroke cleanly.
 * - `mode === 'partial'`: carves out ONLY the erased portion of touched strokes and
 *   emits smooth Catmull-Rom replacement sub-strokes with identical style & padded bounds.
 */
export function computeStrokeErasePlan(
  layers: any[],
  trails: EraserPoint[][],
  eraserSize: number,
  mode: StrokeEraserMode,
  generateId: (prefix: string) => string
): StrokeErasePlan {
  const eraserRadius = Math.max(2, eraserSize / 2);
  const deleteIds: string[] = [];
  const replacementLayers: ShapeLayer[] = [];
  const replacementsById: Record<string, ShapeLayer[]> = {};

  for (const raw of layers) {
    if (!isErasableDrawingStroke(raw)) {
      continue;
    }
    const layer = raw as ShapeLayer;
    if (!doesStrokeHitEraserTrails(layer, trails, eraserRadius)) {
      continue;
    }

    deleteIds.push(layer.id);
    replacementsById[layer.id] = [];

    // Whole-stroke mode or splatter dot clouds delete cleanly as a unit
    const isSplatterArcs = layer.brushType === 'splatter' && /\sA\s/.test(layer.pathData || '');
    if (mode === 'stroke' || isSplatterArcs) {
      continue;
    }

    // Partial precision carving: sample at fine 3px steps and drop points inside eraser radius
    const strokeWidth = layer.stroke?.width || 4;
    const carveThreshold = Math.max(2, eraserRadius + strokeWidth * 0.35);
    const localPolylines = sampleSvgPathPolylines(layer.pathData || '', 3);
    const survivingWorldSegments: EraserPoint[][] = [];

    for (const poly of localPolylines) {
      const worldPoly = poly.map((pt) => localPointToArtboard(pt, layer));
      let currentRun: EraserPoint[] = [];

      for (const pt of worldPoly) {
        let insideEraser = false;
        for (const trail of trails) {
          if (distancePointToTrail(pt, trail) <= carveThreshold) {
            insideEraser = true;
            break;
          }
        }
        if (!insideEraser) {
          currentRun.push(pt);
        } else {
          if (currentRun.length >= 2) {
            survivingWorldSegments.push(currentRun);
          }
          currentRun = [];
        }
      }
      if (currentRun.length >= 2) {
        survivingWorldSegments.push(currentRun);
      }
    }

    // Filter out tiny dust specks (< 3px total arc length) and emit clean replacement sub-layers
    const pad = Math.max(8, Math.ceil(strokeWidth * 0.9));
    for (const seg of survivingWorldSegments) {
      let segLen = 0;
      for (let i = 0; i < seg.length - 1; i++) {
        segLen += Math.hypot(seg[i + 1].x - seg[i].x, seg[i + 1].y - seg[i].y);
      }
      if (segLen < 3) {
        continue;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of seg) {
        if (p.x < minX) {
          minX = p.x;
        }
        if (p.y < minY) {
          minY = p.y;
        }
        if (p.x > maxX) {
          maxX = p.x;
        }
        if (p.y > maxY) {
          maxY = p.y;
        }
      }
      minX -= pad;
      minY -= pad;
      maxX += pad;
      maxY += pad;

      const width = Math.max(1, maxX - minX);
      const height = Math.max(1, maxY - minY);
      const relative = seg.map((p) => ({ x: p.x - minX, y: p.y - minY }));
      const simplified = rdpSimplifyPolyline(relative, 1.2);
      const pathData = buildSmoothPathFromPoints(simplified);
      if (!pathData) {
        continue;
      }

      const subLayer: ShapeLayer = {
        ...layer,
        id: generateId('draw'),
        x: minX,
        y: minY,
        width,
        height,
        viewBox: `0 0 ${width} ${height}`,
        rotation: 0,
        flipX: false,
        flipY: false,
        pathData,
      };
      replacementLayers.push(subLayer);
      replacementsById[layer.id].push(subLayer);
    }
  }

  return { deleteIds, replacementLayers, replacementsById };
}

/**
 * Stamps a soft-feathered or crisp circular dab along a line from (fromX, fromY) to (toX, toY)
 * on an image workCanvas with true radial hardness falloff and opacity control for both
 * `erase` (destination-out) and `restore` (feathered clone from original image).
 */
export function stampFeatheredImageEraserStroke(params: {
  workCtx: CanvasRenderingContext2D;
  workWidth: number;
  workHeight: number;
  origImg: CanvasImageSource;
  scratchCanvas: HTMLCanvasElement;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  radiusPx: number;
  hardnessPct: number;
  opacityPct: number;
  mode: 'erase' | 'restore';
}): void {
  const {
    workCtx,
    workWidth,
    workHeight,
    origImg,
    scratchCanvas,
    fromX,
    fromY,
    toX,
    toY,
    radiusPx,
    hardnessPct,
    opacityPct,
    mode,
  } = params;

  const r = Math.max(1.5, radiusPx);
  const hardness = Math.max(0, Math.min(1, hardnessPct / 100));
  const opacity = Math.max(0.05, Math.min(1, opacityPct / 100));
  const dist = Math.hypot(toX - fromX, toY - fromY);
  // Normalize dab spacing so soft brushes paint evenly without blobbing or skipping
  const spacing = Math.max(1.5, r * (hardness >= 0.9 ? 0.16 : 0.22));
  const steps = Math.max(1, Math.ceil(dist / spacing));
  // Attenuate per-dab alpha slightly when opacity < 1 so overlapping dabs build up smoothly
  const dabAlpha = opacity >= 0.99 ? 1 : Math.max(0.04, 1 - Math.pow(1 - opacity, 0.35));

  const dabSize = Math.max(4, Math.ceil(r * 2 + 4));
  let sctx: CanvasRenderingContext2D | null = null;
  if (mode === 'restore') {
    if (scratchCanvas.width !== dabSize || scratchCanvas.height !== dabSize) {
      scratchCanvas.width = dabSize;
      scratchCanvas.height = dabSize;
    }
    sctx = scratchCanvas.getContext('2d');
  }

  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const px = fromX + (toX - fromX) * t;
    const py = fromY + (toY - fromY) * t;

    if (mode === 'erase') {
      workCtx.save();
      workCtx.globalCompositeOperation = 'destination-out';
      if (hardness >= 0.98) {
        workCtx.fillStyle = `rgba(0,0,0,${dabAlpha})`;
      } else {
        const innerR = r * hardness * 0.92;
        const grad = workCtx.createRadialGradient(px, py, innerR, px, py, r);
        grad.addColorStop(0, `rgba(0,0,0,${dabAlpha})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        workCtx.fillStyle = grad;
      }
      workCtx.beginPath();
      workCtx.arc(px, py, r, 0, Math.PI * 2);
      workCtx.fill();
      workCtx.restore();
    } else if (sctx) {
      // Feathered restore: copy corresponding patch from origImg, mask with radial feather, composite onto workCtx
      const half = dabSize / 2;
      const sx = px - half;
      const sy = py - half;

      sctx.save();
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.globalCompositeOperation = 'source-over';
      sctx.clearRect(0, 0, dabSize, dabSize);
      sctx.drawImage(origImg, -sx, -sy, workWidth, workHeight);

      sctx.globalCompositeOperation = 'destination-in';
      if (hardness >= 0.98) {
        sctx.fillStyle = `rgba(0,0,0,${dabAlpha})`;
      } else {
        const innerR = r * hardness * 0.92;
        const grad = sctx.createRadialGradient(half, half, innerR, half, half, r);
        grad.addColorStop(0, `rgba(0,0,0,${dabAlpha})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        sctx.fillStyle = grad;
      }
      sctx.beginPath();
      sctx.arc(half, half, r, 0, Math.PI * 2);
      sctx.fill();
      sctx.restore();

      workCtx.save();
      workCtx.globalCompositeOperation = 'source-over';
      workCtx.drawImage(scratchCanvas, sx, sy);
      workCtx.restore();
    }
  }
}
