import type { Layer } from '../types';

export interface TidyUpResult {
  updates: Record<string, Partial<Layer>>;
  mode: 'row' | 'col' | 'grid';
  gap: number;
  count: number;
}

/**
 * Figma-style 1-click Tidy Up for 2+ selected unlocked layers.
 * Automatically infers Row, Column, or 2D Grid arrangement, aligns cross-axis centers,
 * and normalizes inter-item spacing to a clean uniform gap.
 */
export function computeTidyUpPositions(layers: Layer[], defaultGap: number = 24): TidyUpResult | null {
  const unlocked = layers.filter((l) => !l.locked);
  if (unlocked.length < 2) {
    return null;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let avgW = 0;
  let avgH = 0;

  for (const l of unlocked) {
    const w = Math.max(1, l.width || 0);
    const h = Math.max(1, l.height || 0);
    avgW += w;
    avgH += h;
    minX = Math.min(minX, l.x);
    minY = Math.min(minY, l.y);
    maxX = Math.max(maxX, l.x + w);
    maxY = Math.max(maxY, l.y + h);
  }
  avgW /= unlocked.length;
  avgH /= unlocked.length;

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const updates: Record<string, Partial<Layer>> = {};

  // Check for 2D grid arrangement when 4+ layers span significantly on both axes
  const isGridCandidate = unlocked.length >= 4 && spanX > avgW * 1.45 && spanY > avgH * 1.45;

  if (isGridCandidate) {
    const cols = Math.max(2, Math.round(Math.sqrt(unlocked.length)));
    const sortedByRow = [...unlocked].sort((a, b) => {
      const rowA = Math.round((a.y - minY) / Math.max(1, avgH * 0.75));
      const rowB = Math.round((b.y - minY) / Math.max(1, avgH * 0.75));
      if (rowA !== rowB) {
        return rowA - rowB;
      }
      return a.x - b.x;
    });

    const rowCount = Math.ceil(sortedByRow.length / cols);
    const colWidths = new Array(cols).fill(0);
    const rowHeights = new Array(rowCount).fill(0);

    sortedByRow.forEach((layer, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      colWidths[c] = Math.max(colWidths[c], layer.width || 0);
      rowHeights[r] = Math.max(rowHeights[r], layer.height || 0);
    });

    const gap = Math.max(8, Math.round(defaultGap));
    sortedByRow.forEach((layer, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      let cellX = minX;
      for (let i = 0; i < c; i++) {
        cellX += colWidths[i] + gap;
      }
      let cellY = minY;
      for (let i = 0; i < r; i++) {
        cellY += rowHeights[i] + gap;
      }
      const x = Math.round(cellX + (colWidths[c] - (layer.width || 0)) / 2);
      const y = Math.round(cellY + (rowHeights[r] - (layer.height || 0)) / 2);
      updates[layer.id] = { x, y };
    });

    return { updates, mode: 'grid', gap, count: unlocked.length };
  }

  // Decide Row vs Column based on dominant bounding-box spread
  if (spanX >= spanY) {
    const sorted = [...unlocked].sort((a, b) => a.x - b.x);
    const positiveGaps: number[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const g = sorted[i + 1].x - (sorted[i].x + (sorted[i].width || 0));
      if (g > 2) {
        positiveGaps.push(g);
      }
    }
    const avgGap =
      positiveGaps.length > 0
        ? Math.max(8, Math.min(96, Math.round(positiveGaps.reduce((a, b) => a + b, 0) / positiveGaps.length)))
        : defaultGap;
    const centerY = minY + spanY / 2;

    let cursorX = Math.round(sorted[0].x);
    for (const layer of sorted) {
      const lh = layer.height || 0;
      updates[layer.id] = {
        x: Math.round(cursorX),
        y: Math.round(centerY - lh / 2),
      };
      cursorX += (layer.width || 0) + avgGap;
    }

    return { updates, mode: 'row', gap: avgGap, count: unlocked.length };
  }

  // Column arrangement
  const sorted = [...unlocked].sort((a, b) => a.y - b.y);
  const positiveGaps: number[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const g = sorted[i + 1].y - (sorted[i].y + (sorted[i].height || 0));
    if (g > 2) {
      positiveGaps.push(g);
    }
  }
  const avgGap =
    positiveGaps.length > 0
      ? Math.max(8, Math.min(96, Math.round(positiveGaps.reduce((a, b) => a + b, 0) / positiveGaps.length)))
      : defaultGap;
  const centerX = minX + spanX / 2;

  let cursorY = Math.round(sorted[0].y);
  for (const layer of sorted) {
    const lw = layer.width || 0;
    updates[layer.id] = {
      x: Math.round(centerX - lw / 2),
      y: Math.round(cursorY),
    };
    cursorY += (layer.height || 0) + avgGap;
  }

  return { updates, mode: 'col', gap: avgGap, count: unlocked.length };
}
