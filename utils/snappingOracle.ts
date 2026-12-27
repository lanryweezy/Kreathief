import { Layer, Artboard, GuideLine } from '../types';

export interface SnapLine {
  type: 'vertical' | 'horizontal';
  value: number;
  origin: number;
  extent: number;
}

export interface SnapResult {
  x: number | null;
  y: number | null;
  lines: SnapLine[];
}

interface SortedTarget {
  value: number;
  origin: number;
  extent: number;
  isArtboard?: boolean;
}

interface CachedLayerSnapshot {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
}

let cachedArtboardId: string | null = null;
let cachedArtboardW = -1;
let cachedArtboardH = -1;
let cachedLayerCount = -1;
let cachedMovingFingerprint = '';
let cachedGuideFingerprint = '';
let cachedLayerSnapshots: CachedLayerSnapshot[] | null = null;
let cachedSortedX: SortedTarget[] = [];
let cachedSortedY: SortedTarget[] = [];

function buildTargets(
  allLayers: Layer[],
  movingIds: Set<string>,
  activeArtboard: Artboard,
  guides: GuideLine[] = []
): { sortedX: SortedTarget[]; sortedY: SortedTarget[] } {
  const targetsX: SortedTarget[] = [
    { value: 0, origin: 0, extent: activeArtboard.height, isArtboard: true },
    { value: activeArtboard.width, origin: 0, extent: activeArtboard.height, isArtboard: true },
    { value: activeArtboard.width / 2, origin: 0, extent: activeArtboard.height, isArtboard: true },
  ];

  const targetsY: SortedTarget[] = [
    { value: 0, origin: 0, extent: activeArtboard.width, isArtboard: true },
    { value: activeArtboard.height, origin: 0, extent: activeArtboard.width, isArtboard: true },
    { value: activeArtboard.height / 2, origin: 0, extent: activeArtboard.width, isArtboard: true },
  ];

  // User Guides
  for (const g of guides) {
    if (g.type === 'vertical') {
      targetsX.push({ value: g.position, origin: 0, extent: activeArtboard.height, isArtboard: true });
    } else {
      targetsY.push({ value: g.position, origin: 0, extent: activeArtboard.width, isArtboard: true });
    }
  }

  // Include locked visible layers as snap targets (designers frequently snap to locked frames/backdrops)
  for (const l of allLayers) {
    if (movingIds.has(l.id) || l.visible === false || l.groupId) {
      continue;
    }
    const w = l.width || 0;
    const h = l.height || 0;

    targetsX.push({ value: l.x, origin: l.y, extent: h });
    targetsX.push({ value: l.x + w, origin: l.y, extent: h });
    targetsX.push({ value: l.x + w / 2, origin: l.y, extent: h });

    targetsY.push({ value: l.y, origin: l.x, extent: w });
    targetsY.push({ value: l.y + h, origin: l.x, extent: w });
    targetsY.push({ value: l.y + h / 2, origin: l.x, extent: w });
  }

  targetsX.sort((a, b) => a.value - b.value);
  targetsY.sort((a, b) => a.value - b.value);

  return { sortedX: targetsX, sortedY: targetsY };
}

function binarySearchLower(arr: SortedTarget[], target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].value < target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

function binarySearchUpper(arr: SortedTarget[], target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].value <= target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

function findBestSnap(
  sorted: SortedTarget[],
  edges: number[],
  threshold: number
): { bestEdge: number; bestTarget: SortedTarget; bestDiff: number } | null {
  let bestDiff = threshold + 1e-6;
  let bestEdgeIdx = -1;
  let bestTargetIdx = -1;

  for (let e = 0; e < edges.length; e++) {
    const edge = edges[e];
    const lo = binarySearchLower(sorted, edge - threshold);
    const hi = binarySearchUpper(sorted, edge + threshold);

    for (let i = lo; i < hi; i++) {
      const diff = Math.abs(edge - sorted[i].value);
      const isBetter =
        diff < bestDiff - 1e-4 ||
        (Math.abs(diff - bestDiff) <= 1e-4 &&
          sorted[i].isArtboard &&
          bestTargetIdx !== -1 &&
          !sorted[bestTargetIdx].isArtboard);
      if (isBetter) {
        bestDiff = diff;
        bestEdgeIdx = e;
        bestTargetIdx = i;
      }
    }
  }

  if (bestEdgeIdx === -1) {
    return null;
  }
  return { bestEdge: bestEdgeIdx, bestTarget: sorted[bestTargetIdx], bestDiff };
}

export class SnappingOracle {
  static calculateSnaps(
    movingLayers: Layer[],
    allLayers: Layer[],
    activeArtboard: Artboard,
    threshold: number = 6,
    zoom: number = 1,
    guides: GuideLine[] = []
  ): SnapResult {
    const result: SnapResult = { x: null, y: null, lines: [] };
    if (movingLayers.length === 0) {
      return result;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const movingIds = new Set<string>();
    const movingIdList: string[] = [];

    for (const l of movingLayers) {
      movingIds.add(l.id);
      movingIdList.push(l.id);
      minX = Math.min(minX, l.x);
      minY = Math.min(minY, l.y);
      const w = l.width || 0;
      const h = l.height || 0;
      maxX = Math.max(maxX, l.x + w);
      maxY = Math.max(maxY, l.y + h);
    }

    const selectionWidth = maxX - minX;
    const selectionHeight = maxY - minY;
    const movingFingerprint = movingIdList.join('|');
    const layerCount = allLayers.length;

    let guideFingerprint = '';
    for (let i = 0; i < guides.length; i++) {
      const g = guides[i];
      guideFingerprint += `${g.id}:${g.type}:${g.position};`;
    }

    let isCacheValid = false;
    if (
      cachedArtboardId === activeArtboard.id &&
      cachedArtboardW === activeArtboard.width &&
      cachedArtboardH === activeArtboard.height &&
      cachedLayerCount === layerCount &&
      cachedMovingFingerprint === movingFingerprint &&
      cachedGuideFingerprint === guideFingerprint &&
      cachedLayerSnapshots !== null &&
      cachedLayerSnapshots.length === allLayers.length
    ) {
      isCacheValid = true;
      for (let i = 0; i < allLayers.length; i++) {
        const snap = cachedLayerSnapshots[i];
        const l = allLayers[i];
        if (
          snap.id !== l.id ||
          snap.x !== l.x ||
          snap.y !== l.y ||
          snap.width !== (l.width || 0) ||
          snap.height !== (l.height || 0) ||
          snap.visible !== (l.visible !== false)
        ) {
          isCacheValid = false;
          break;
        }
      }
    }

    if (!isCacheValid) {
      const targets = buildTargets(allLayers, movingIds, activeArtboard, guides);
      cachedSortedX = targets.sortedX;
      cachedSortedY = targets.sortedY;
      cachedArtboardId = activeArtboard.id;
      cachedArtboardW = activeArtboard.width;
      cachedArtboardH = activeArtboard.height;
      cachedLayerCount = layerCount;
      cachedMovingFingerprint = movingFingerprint;
      cachedGuideFingerprint = guideFingerprint;
      cachedLayerSnapshots = [];
      for (let i = 0; i < allLayers.length; i++) {
        const l = allLayers[i];
        cachedLayerSnapshots.push({
          id: l.id,
          x: l.x,
          y: l.y,
          width: l.width || 0,
          height: l.height || 0,
          visible: l.visible !== false,
        });
      }
    }

    const adjustedThreshold = threshold / Math.max(0.1, zoom);
    const selectionXEdges = [minX, maxX, minX + selectionWidth / 2];
    const selectionYEdges = [minY, maxY, minY + selectionHeight / 2];

    const xSnap = findBestSnap(cachedSortedX, selectionXEdges, adjustedThreshold);
    if (xSnap) {
      result.x = xSnap.bestTarget.value - (selectionXEdges[xSnap.bestEdge] - minX);
      result.lines.push({
        type: 'vertical',
        value: xSnap.bestTarget.value,
        origin: Math.min(minY, xSnap.bestTarget.origin),
        extent:
          Math.max(maxY, xSnap.bestTarget.origin + xSnap.bestTarget.extent) - Math.min(minY, xSnap.bestTarget.origin),
      });
    }

    const ySnap = findBestSnap(cachedSortedY, selectionYEdges, adjustedThreshold);
    if (ySnap) {
      result.y = ySnap.bestTarget.value - (selectionYEdges[ySnap.bestEdge] - minY);
      result.lines.push({
        type: 'horizontal',
        value: ySnap.bestTarget.value,
        origin: Math.min(minX, ySnap.bestTarget.origin),
        extent:
          Math.max(maxX, ySnap.bestTarget.origin + ySnap.bestTarget.extent) - Math.min(minX, ySnap.bestTarget.origin),
      });
    }

    // Check for equal spacing interval snapping between sibling layers
    if (!xSnap && movingLayers.length === 1) {
      const otherLayersX = allLayers
        .filter((l) => !movingIds.has(l.id) && l.visible !== false)
        .map((l) => ({ x: l.x, right: l.x + (l.width || 0), y: l.y, height: l.height || 0 }))
        .sort((a, b) => a.x - b.x);

      for (let i = 0; i < otherLayersX.length - 1; i++) {
        const leftL = otherLayersX[i];
        const rightL = otherLayersX[i + 1];
        if (leftL.right < rightL.x) {
          const gap = rightL.x - leftL.right;
          const targetX = leftL.right + (gap - selectionWidth) / 2;
          if (Math.abs(minX - targetX) <= adjustedThreshold) {
            result.x = targetX;
            result.lines.push({
              type: 'vertical',
              value: targetX,
              origin: Math.min(minY, leftL.y, rightL.y),
              extent:
                Math.max(maxY, leftL.y + leftL.height, rightL.y + rightL.height) - Math.min(minY, leftL.y, rightL.y),
            });
            break;
          }
        }
      }
    }

    if (!ySnap && movingLayers.length === 1) {
      const otherLayersY = allLayers
        .filter((l) => !movingIds.has(l.id) && l.visible !== false)
        .map((l) => ({ y: l.y, bottom: l.y + (l.height || 0), x: l.x, width: l.width || 0 }))
        .sort((a, b) => a.y - b.y);

      for (let i = 0; i < otherLayersY.length - 1; i++) {
        const topL = otherLayersY[i];
        const bottomL = otherLayersY[i + 1];
        if (topL.bottom < bottomL.y) {
          const gap = bottomL.y - topL.bottom;
          const targetY = topL.bottom + (gap - selectionHeight) / 2;
          if (Math.abs(minY - targetY) <= adjustedThreshold) {
            result.y = targetY;
            result.lines.push({
              type: 'horizontal',
              value: targetY,
              origin: Math.min(minX, topL.x, bottomL.x),
              extent:
                Math.max(maxX, topL.x + topL.width, bottomL.x + bottomL.width) - Math.min(minX, topL.x, bottomL.x),
            });
            break;
          }
        }
      }
    }

    return result;
  }

  static invalidateCache(): void {
    cachedArtboardId = null;
    cachedArtboardW = -1;
    cachedArtboardH = -1;
    cachedLayerCount = -1;
    cachedMovingFingerprint = '';
    cachedGuideFingerprint = '';
    cachedLayerSnapshots = null;
  }
}
