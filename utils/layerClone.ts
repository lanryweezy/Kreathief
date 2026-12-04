import { v4 as uuidv4 } from 'uuid';
import { Layer } from '../types';

export interface CloneSubtreesResult {
  clonedLayers: Layer[];
  clonedRootIds: string[];
  idMap: Map<string, string>;
}

/**
 * Deduplicates root IDs (dropping any ID that is already a descendant of another
 * selected root), recursively deep-clones each root and all nested group descendants,
 * assigns fresh UUIDs, remaps internal `groupId` and `maskLayerId` references, and
 * shifts every cloned layer by `(delta.dx, delta.dy)`.
 *
 * Preserves a cloned root's existing external `groupId` when the user clones an
 * individual child inside a group without cloning the parent group itself.
 */
export function cloneLayerSubtrees(
  artboardLayers: Layer[],
  rootIds: string[],
  delta: { dx: number; dy: number }
): CloneSubtreesResult {
  if (!artboardLayers.length || !rootIds.length) {
    return { clonedLayers: [], clonedRootIds: [], idMap: new Map() };
  }

  const layerById = new Map<string, Layer>();
  const childrenByParentId = new Map<string, Layer[]>();

  for (const layer of artboardLayers) {
    layerById.set(layer.id, layer);
    if (layer.groupId) {
      const siblings = childrenByParentId.get(layer.groupId);
      if (siblings) {
        siblings.push(layer);
      } else {
        childrenByParentId.set(layer.groupId, [layer]);
      }
    }
  }

  const rootSet = new Set(rootIds);
  const topLevelRootIds: string[] = [];
  const seenRoots = new Set<string>();

  for (const rawId of rootIds) {
    if (seenRoots.has(rawId) || !layerById.has(rawId)) {
      continue;
    }
    let hasSelectedAncestor = false;
    let cursor = layerById.get(rawId)?.groupId;
    const visitedAncestors = new Set<string>();
    while (cursor && !visitedAncestors.has(cursor)) {
      visitedAncestors.add(cursor);
      if (rootSet.has(cursor)) {
        hasSelectedAncestor = true;
        break;
      }
      cursor = layerById.get(cursor)?.groupId;
    }
    if (!hasSelectedAncestor) {
      seenRoots.add(rawId);
      topLevelRootIds.push(rawId);
    }
  }

  if (topLevelRootIds.length === 0) {
    return { clonedLayers: [], clonedRootIds: [], idMap: new Map() };
  }

  // Collect full subtrees in deterministic order and allocate fresh UUIDs first
  const orderedNodes: Array<{ layer: Layer; isRoot: boolean }> = [];
  const idMap = new Map<string, string>();
  const visitedNodes = new Set<string>();

  const collectNode = (layer: Layer, isRoot: boolean) => {
    if (visitedNodes.has(layer.id)) {
      return;
    }
    visitedNodes.add(layer.id);
    const newId = (layer as any).isGroup || layer.type === 'group' ? `group_${uuidv4()}` : uuidv4();
    idMap.set(layer.id, newId);
    orderedNodes.push({ layer, isRoot });

    const children = childrenByParentId.get(layer.id);
    if (children) {
      for (const child of children) {
        collectNode(child, false);
      }
    }
  };

  for (const rootId of topLevelRootIds) {
    const rootLayer = layerById.get(rootId);
    if (rootLayer) {
      collectNode(rootLayer, true);
    }
  }

  const clonedRootIds: string[] = [];
  const clonedLayers: Layer[] = orderedNodes.map(({ layer, isRoot }) => {
    const cloned = structuredClone(layer);
    const newId = idMap.get(layer.id)!;
    cloned.id = newId;
    cloned.x = (cloned.x ?? 0) + delta.dx;
    cloned.y = (cloned.y ?? 0) + delta.dy;
    cloned.dirty = true;

    if (isRoot) {
      cloned.name = `${layer.name || 'Layer'} Copy`;
      clonedRootIds.push(newId);
      // If root's parent was also cloned (shouldn't happen due to dedup), remap; otherwise keep external groupId
      if (layer.groupId && idMap.has(layer.groupId)) {
        cloned.groupId = idMap.get(layer.groupId);
      }
    } else if (layer.groupId && idMap.has(layer.groupId)) {
      cloned.groupId = idMap.get(layer.groupId);
    }

    if (cloned.maskLayerId && idMap.has(cloned.maskLayerId)) {
      cloned.maskLayerId = idMap.get(cloned.maskLayerId);
    }

    return cloned;
  });

  return { clonedLayers, clonedRootIds, idMap };
}
