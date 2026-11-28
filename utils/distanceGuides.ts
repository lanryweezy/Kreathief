import { Layer } from '../types';

export interface BoundingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DistanceGuide {
  id: string;
  orientation: 'horizontal' | 'vertical';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  distance: number;
  kind: 'artboard' | 'layer';
}

function overlapsRange(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return Math.min(aEnd, bEnd) > Math.max(aStart, bStart);
}

function overlapMidpoint(aStart: number, aEnd: number, bStart: number, bEnd: number, fallbackMid: number): number {
  const lo = Math.max(aStart, bStart);
  const hi = Math.min(aEnd, bEnd);
  return hi > lo ? (lo + hi) / 2 : fallbackMid;
}

export function getUnionBoundingBox(layers: Array<Pick<Layer, 'x' | 'y' | 'width' | 'height'>>): BoundingRect | null {
  if (!layers || layers.length === 0) {
    return null;
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const l of layers) {
    const w = l.width || 0;
    const h = l.height || 0;
    minX = Math.min(minX, l.x);
    minY = Math.min(minY, l.y);
    maxX = Math.max(maxX, l.x + w);
    maxY = Math.max(maxY, l.y + h);
  }

  return {
    x: minX,
    y: minY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
  };
}

/**
 * Computes pixel-accurate measurement guides between the selected bounding box and either
 * a specific hovered target layer (Alt + Hover) or the nearest sibling / artboard edges.
 */
export function computeDistanceGuides(
  selection: BoundingRect,
  hoveredTarget: BoundingRect | null,
  artboardSize: { width: number; height: number },
  siblingLayers: Layer[] = [],
  selectedIds: string[] = []
): DistanceGuide[] {
  const guides: DistanceGuide[] = [];
  const selLeft = selection.x;
  const selRight = selection.x + selection.width;
  const selTop = selection.y;
  const selBottom = selection.y + selection.height;
  const selMidX = selLeft + selection.width / 2;
  const selMidY = selTop + selection.height / 2;

  if (hoveredTarget) {
    const tgtLeft = hoveredTarget.x;
    const tgtRight = hoveredTarget.x + hoveredTarget.width;
    const tgtTop = hoveredTarget.y;
    const tgtBottom = hoveredTarget.y + hoveredTarget.height;
    const midY = overlapMidpoint(selTop, selBottom, tgtTop, tgtBottom, selMidY);
    const midX = overlapMidpoint(selLeft, selRight, tgtLeft, tgtRight, selMidX);

    // Non-overlapping horizontal gap
    if (selRight < tgtLeft) {
      const dist = Math.round(tgtLeft - selRight);
      if (dist > 0) {
        guides.push({
          id: 'hover-h-right',
          orientation: 'horizontal',
          x1: selRight,
          y1: midY,
          x2: tgtLeft,
          y2: midY,
          distance: dist,
          kind: 'layer',
        });
      }
    } else if (tgtRight < selLeft) {
      const dist = Math.round(selLeft - tgtRight);
      if (dist > 0) {
        guides.push({
          id: 'hover-h-left',
          orientation: 'horizontal',
          x1: tgtRight,
          y1: midY,
          x2: selLeft,
          y2: midY,
          distance: dist,
          kind: 'layer',
        });
      }
    } else {
      // Overlapping/nested horizontally -> show left/right inset distance
      const leftDist = Math.round(Math.abs(selLeft - tgtLeft));
      if (leftDist > 0) {
        guides.push({
          id: 'hover-h-inset-left',
          orientation: 'horizontal',
          x1: Math.min(selLeft, tgtLeft),
          y1: selMidY,
          x2: Math.max(selLeft, tgtLeft),
          y2: selMidY,
          distance: leftDist,
          kind: 'layer',
        });
      }
      const rightDist = Math.round(Math.abs(tgtRight - selRight));
      if (rightDist > 0) {
        guides.push({
          id: 'hover-h-inset-right',
          orientation: 'horizontal',
          x1: Math.min(selRight, tgtRight),
          y1: selMidY,
          x2: Math.max(selRight, tgtRight),
          y2: selMidY,
          distance: rightDist,
          kind: 'layer',
        });
      }
    }

    // Non-overlapping vertical gap
    if (selBottom < tgtTop) {
      const dist = Math.round(tgtTop - selBottom);
      if (dist > 0) {
        guides.push({
          id: 'hover-v-bottom',
          orientation: 'vertical',
          x1: midX,
          y1: selBottom,
          x2: midX,
          y2: tgtTop,
          distance: dist,
          kind: 'layer',
        });
      }
    } else if (tgtBottom < selTop) {
      const dist = Math.round(selTop - tgtBottom);
      if (dist > 0) {
        guides.push({
          id: 'hover-v-top',
          orientation: 'vertical',
          x1: midX,
          y1: tgtBottom,
          x2: midX,
          y2: selTop,
          distance: dist,
          kind: 'layer',
        });
      }
    } else {
      const topDist = Math.round(Math.abs(selTop - tgtTop));
      if (topDist > 0) {
        guides.push({
          id: 'hover-v-inset-top',
          orientation: 'vertical',
          x1: selMidX,
          y1: Math.min(selTop, tgtTop),
          x2: selMidX,
          y2: Math.max(selTop, tgtTop),
          distance: topDist,
          kind: 'layer',
        });
      }
      const bottomDist = Math.round(Math.abs(tgtBottom - selBottom));
      if (bottomDist > 0) {
        guides.push({
          id: 'hover-v-inset-bottom',
          orientation: 'vertical',
          x1: selMidX,
          y1: Math.min(selBottom, tgtBottom),
          x2: selMidX,
          y2: Math.max(selBottom, tgtBottom),
          distance: bottomDist,
          kind: 'layer',
        });
      }
    }

    return guides;
  }

  const selectedSet = new Set(selectedIds);
  const candidates = siblingLayers.filter((l) => !selectedSet.has(l.id) && l.visible !== false && !l.groupId);

  let nearestLeftX = 0;
  let nearestLeftKind: 'artboard' | 'layer' = 'artboard';
  let nearestRightX = artboardSize.width;
  let nearestRightKind: 'artboard' | 'layer' = 'artboard';
  let nearestTopY = 0;
  let nearestTopKind: 'artboard' | 'layer' = 'artboard';
  let nearestBottomY = artboardSize.height;
  let nearestBottomKind: 'artboard' | 'layer' = 'artboard';

  for (const s of candidates) {
    const sw = s.width || 0;
    const sh = s.height || 0;
    const sRight = s.x + sw;
    const sBottom = s.y + sh;

    if (overlapsRange(selTop, selBottom, s.y, sBottom)) {
      if (sRight <= selLeft && sRight > nearestLeftX) {
        nearestLeftX = sRight;
        nearestLeftKind = 'layer';
      }
      if (s.x >= selRight && s.x < nearestRightX) {
        nearestRightX = s.x;
        nearestRightKind = 'layer';
      }
    }

    if (overlapsRange(selLeft, selRight, s.x, sRight)) {
      if (sBottom <= selTop && sBottom > nearestTopY) {
        nearestTopY = sBottom;
        nearestTopKind = 'layer';
      }
      if (s.y >= selBottom && s.y < nearestBottomY) {
        nearestBottomY = s.y;
        nearestBottomKind = 'layer';
      }
    }
  }

  const leftDist = Math.round(selLeft - nearestLeftX);
  if (leftDist > 0) {
    guides.push({
      id: 'dist-left',
      orientation: 'horizontal',
      x1: nearestLeftX,
      y1: selMidY,
      x2: selLeft,
      y2: selMidY,
      distance: leftDist,
      kind: nearestLeftKind,
    });
  }

  const rightDist = Math.round(nearestRightX - selRight);
  if (rightDist > 0) {
    guides.push({
      id: 'dist-right',
      orientation: 'horizontal',
      x1: selRight,
      y1: selMidY,
      x2: nearestRightX,
      y2: selMidY,
      distance: rightDist,
      kind: nearestRightKind,
    });
  }

  const topDist = Math.round(selTop - nearestTopY);
  if (topDist > 0) {
    guides.push({
      id: 'dist-top',
      orientation: 'vertical',
      x1: selMidX,
      y1: nearestTopY,
      x2: selMidX,
      y2: selTop,
      distance: topDist,
      kind: nearestTopKind,
    });
  }

  const bottomDist = Math.round(nearestBottomY - selBottom);
  if (bottomDist > 0) {
    guides.push({
      id: 'dist-bottom',
      orientation: 'vertical',
      x1: selMidX,
      y1: selBottom,
      x2: selMidX,
      y2: nearestBottomY,
      distance: bottomDist,
      kind: nearestBottomKind,
    });
  }

  return guides;
}
