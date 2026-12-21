/**
 * Agent Change Set — per-change Accept / Reject diffs (Roadmap Phase 1, Item 2)
 *
 * Computes a human-readable list of what an AI turn changed (added, removed, modified
 * layers and artboard backgrounds) and reverts any single change without undoing the
 * rest of the turn — the design equivalent of an IDE agent's per-hunk accept/reject.
 */

import type { Artboard, Layer } from '../types';

export type AgentChangeKind = 'added' | 'removed' | 'modified' | 'background';

export interface AgentChangeItem {
  id: string;
  kind: AgentChangeKind;
  artboardId: string;
  layerId?: string;
  label: string;
  details: string[];
  before?: Layer;
  after?: Layer;
  beforeIndex?: number;
  beforeBackground?: string;
  afterBackground?: string;
}

const IGNORED_KEYS = new Set(['zIndex', 'lastModified', 'updatedAt', '__version', 'selected']);

function layerDisplayName(layer: Layer): string {
  if (layer.name && layer.name.trim()) {
    return layer.name.trim().slice(0, 40);
  }
  if (layer.type === 'text') {
    const t = String((layer as any).text || '').trim();
    return t ? `"${t.slice(0, 28)}${t.length > 28 ? '...' : ''}"` : 'Text';
  }
  return layer.type.charAt(0).toUpperCase() + layer.type.slice(1);
}

function stableStringify(v: unknown): string {
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

function describeLayerDiff(before: Layer, after: Layer): string[] {
  const b = before as any;
  const a = after as any;
  const details: string[] = [];
  const changedKeys = new Set<string>();
  const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
  for (const k of keys) {
    if (IGNORED_KEYS.has(k)) {
      continue;
    }
    if (b[k] === a[k]) {
      continue;
    }
    if (stableStringify(b[k]) !== stableStringify(a[k])) {
      changedKeys.add(k);
    }
  }
  if (changedKeys.size === 0) {
    return details;
  }

  if (changedKeys.has('text')) {
    details.push(`Text: "${String(b.text || '').slice(0, 30)}" -> "${String(a.text || '').slice(0, 30)}"`);
  }
  if (changedKeys.has('fontFamily')) {
    details.push(`Font: ${b.fontFamily || 'default'} -> ${a.fontFamily}`);
  }
  if (changedKeys.has('fontSize')) {
    details.push(`Size: ${Math.round(b.fontSize || 0)} -> ${Math.round(a.fontSize || 0)}px`);
  }
  if (changedKeys.has('fontWeight')) {
    details.push(`Weight: ${b.fontWeight || 'normal'} -> ${a.fontWeight}`);
  }
  if (changedKeys.has('color')) {
    details.push(`Color: ${b.color || 'none'} -> ${a.color}`);
  }
  if (changedKeys.has('src')) {
    details.push('Image swapped');
  }
  if (changedKeys.has('x') || changedKeys.has('y')) {
    const dx = Math.round((a.x || 0) - (b.x || 0));
    const dy = Math.round((a.y || 0) - (b.y || 0));
    if (dx !== 0 || dy !== 0) {
      details.push(`Moved ${dx >= 0 ? '+' : ''}${dx}, ${dy >= 0 ? '+' : ''}${dy}px`);
    }
  }
  if (changedKeys.has('width') || changedKeys.has('height')) {
    details.push(
      `Resized ${Math.round(b.width || 0)}x${Math.round(b.height || 0)} -> ${Math.round(a.width || 0)}x${Math.round(a.height || 0)}`
    );
  }
  if (changedKeys.has('opacity')) {
    details.push(`Opacity: ${Math.round((b.opacity ?? 1) * 100)}% -> ${Math.round((a.opacity ?? 1) * 100)}%`);
  }
  if (changedKeys.has('rotation')) {
    details.push(`Rotation: ${Math.round(b.rotation || 0)} -> ${Math.round(a.rotation || 0)} deg`);
  }

  const described = new Set([
    'text',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'color',
    'src',
    'x',
    'y',
    'width',
    'height',
    'opacity',
    'rotation',
  ]);
  const rest = [...changedKeys].filter((k) => !described.has(k));
  if (rest.length > 0) {
    details.push(`Style: ${rest.slice(0, 4).join(', ')}${rest.length > 4 ? '...' : ''}`);
  }
  return details;
}

/**
 * Computes all changes between two artboard snapshots (before and after an AI turn).
 */
export function computeAgentChangeSet(beforeArtboards: Artboard[], afterArtboards: Artboard[]): AgentChangeItem[] {
  const changes: AgentChangeItem[] = [];
  const beforeById = new Map((beforeArtboards || []).map((ab) => [ab.id, ab]));

  for (const afterBoard of afterArtboards || []) {
    const beforeBoard = beforeById.get(afterBoard.id);
    if (!beforeBoard) {
      continue;
    }

    if ((beforeBoard.backgroundColor || '') !== (afterBoard.backgroundColor || '')) {
      changes.push({
        id: `bg_${afterBoard.id}`,
        kind: 'background',
        artboardId: afterBoard.id,
        label: `Background of ${afterBoard.name || 'artboard'}`,
        details: [`${beforeBoard.backgroundColor || 'none'} -> ${afterBoard.backgroundColor || 'none'}`],
        beforeBackground: beforeBoard.backgroundColor,
        afterBackground: afterBoard.backgroundColor,
      });
    }

    const beforeLayers = beforeBoard.layers || [];
    const afterLayers = afterBoard.layers || [];
    const beforeLayerMap = new Map(beforeLayers.map((l, i) => [l.id, { layer: l, index: i }]));
    const afterLayerIds = new Set(afterLayers.map((l) => l.id));

    for (const afterLayer of afterLayers) {
      const prev = beforeLayerMap.get(afterLayer.id);
      if (!prev) {
        changes.push({
          id: `add_${afterLayer.id}`,
          kind: 'added',
          artboardId: afterBoard.id,
          layerId: afterLayer.id,
          label: `Added ${layerDisplayName(afterLayer)}`,
          details: [`${afterLayer.type} layer`],
          after: afterLayer,
        });
        continue;
      }
      if (prev.layer === afterLayer) {
        continue;
      }
      const details = describeLayerDiff(prev.layer, afterLayer);
      if (details.length > 0) {
        changes.push({
          id: `mod_${afterLayer.id}`,
          kind: 'modified',
          artboardId: afterBoard.id,
          layerId: afterLayer.id,
          label: `Edited ${layerDisplayName(afterLayer)}`,
          details,
          before: prev.layer,
          after: afterLayer,
          beforeIndex: prev.index,
        });
      }
    }

    beforeLayers.forEach((beforeLayer, index) => {
      if (!afterLayerIds.has(beforeLayer.id)) {
        changes.push({
          id: `del_${beforeLayer.id}`,
          kind: 'removed',
          artboardId: afterBoard.id,
          layerId: beforeLayer.id,
          label: `Removed ${layerDisplayName(beforeLayer)}`,
          details: [`${beforeLayer.type} layer`],
          before: beforeLayer,
          beforeIndex: index,
        });
      }
    });
  }

  return changes;
}

/**
 * Returns new artboards with a single change reverted (pure, never mutates inputs).
 */
export function revertAgentChangeInArtboards(artboards: Artboard[], change: AgentChangeItem): Artboard[] {
  return (artboards || []).map((board) => {
    if (board.id !== change.artboardId) {
      return board;
    }
    if (change.kind === 'background') {
      return { ...board, backgroundColor: change.beforeBackground };
    }
    const layers = [...(board.layers || [])];
    if (change.kind === 'added' && change.layerId) {
      return { ...board, layers: layers.filter((l) => l.id !== change.layerId) };
    }
    if (change.kind === 'modified' && change.layerId && change.before) {
      return { ...board, layers: layers.map((l) => (l.id === change.layerId ? change.before! : l)) };
    }
    if (change.kind === 'removed' && change.before) {
      if (layers.some((l) => l.id === change.before!.id)) {
        return board;
      }
      const idx = Math.max(0, Math.min(layers.length, change.beforeIndex ?? layers.length));
      layers.splice(idx, 0, change.before);
      return { ...board, layers };
    }
    return board;
  });
}
