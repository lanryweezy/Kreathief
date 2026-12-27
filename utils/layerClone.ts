import { v4 as uuidv4 } from './uuid';
import { Layer } from '../types';

export interface CloneSubtreesResult {
  clonedLayers: Layer[];
  clonedRootIds: string[];
  sourceSubtreeIds: Set<string>;
  idMap: Map<string, string>;
}

export interface DuplicateStepState {
  artboardId: string;
  layerIds: string[];
  dx: number;
  dy: number;
}

let lastDuplicateStep: DuplicateStepState | null = null;

/**
 * Records the exact placement vector from a recent Alt+Drag or Ctrl/Cmd+D duplicate
 * so subsequent Ctrl/Cmd+D presses perform Figma/Illustrator-style step-and-repeat.
 */
export function recordDuplicateStep(artboardId: string, layerIds: string[], dx: number, dy: number): void {
  if (!artboardId || layerIds.length === 0 || (!Number.isFinite(dx) && !Number.isFinite(dy))) {
    lastDuplicateStep = null;
    return;
  }
  lastDuplicateStep = {
    artboardId,
    layerIds: [...layerIds],
    dx,
    dy,
  };
}

/**
 * Returns the recorded step-and-repeat delta if the current selection matches the
 * exact layers produced by the immediately preceding duplicate operation.
 */
export function getMatchingDuplicateStep(
  artboardId: string,
  selectedLayerIds: string[]
): { dx: number; dy: number } | null {
  if (!lastDuplicateStep || lastDuplicateStep.artboardId !== artboardId) {
    return null;
  }
  if (lastDuplicateStep.layerIds.length !== selectedLayerIds.length || selectedLayerIds.length === 0) {
    return null;
  }
  const recordedSet = new Set(lastDuplicateStep.layerIds);
  for (const id of selectedLayerIds) {
    if (!recordedSet.has(id)) {
      return null;
    }
  }
  return { dx: lastDuplicateStep.dx, dy: lastDuplicateStep.dy };
}

/**
 * Adjusts an active duplicate step vector when the user drags the freshly duplicated
 * layer(s) before pressing Ctrl/Cmd+D again (supports Ctrl+D -> Move -> Ctrl+D workflows).
 */
export function accumulateDuplicateStepMove(artboardId: string, movedLayerIds: string[], dx: number, dy: number): void {
  if (!lastDuplicateStep || lastDuplicateStep.artboardId !== artboardId) {
    lastDuplicateStep = null;
    return;
  }
  const movedSet = new Set(movedLayerIds);
  const allRecordedMoved = lastDuplicateStep.layerIds.every((id) => movedSet.has(id));
  if (allRecordedMoved) {
    lastDuplicateStep = {
      ...lastDuplicateStep,
      dx: lastDuplicateStep.dx + dx,
      dy: lastDuplicateStep.dy + dy,
    };
  } else {
    lastDuplicateStep = null;
  }
}

export function clearDuplicateStep(): void {
  lastDuplicateStep = null;
}

/**
 * Produces clean copy names without repeating "Copy Copy Copy":
 *   "Card" -> "Card Copy"
 *   "Card Copy" -> "Card Copy 2"
 *   "Card Copy 2" -> "Card Copy 3"
 * Automatically avoids collisions with existing names on the target artboard.
 */
export function formatSmartCopyName(rawName: string | undefined, existingNames: Set<string>): string {
  const trimmed = (rawName || 'Layer').trim() || 'Layer';
  const match = trimmed.match(/^(.*?)\s+Copy(?:\s+(\d+))?$/);
  const baseName = match ? match[1].trim() || 'Layer' : trimmed;
  let counter = match ? (match[2] ? parseInt(match[2], 10) + 1 : 2) : 1;

  let candidate = counter === 1 ? `${baseName} Copy` : `${baseName} Copy ${counter}`;
  while (existingNames.has(candidate)) {
    counter += 1;
    candidate = `${baseName} Copy ${counter}`;
  }
  existingNames.add(candidate);
  return candidate;
}

/**
 * Deduplicates root IDs (dropping any ID that is already a descendant of another
 * selected root), sorts roots by original artboard z-order so multi-selections never
 * invert stacking order, recursively deep-clones each root and all nested group descendants,
 * assigns fresh UUIDs, remaps internal `groupId` and `maskLayerId` references, converts
 * cloned master components into clean instances, and shifts every cloned layer by `(dx, dy)`.
 */
export function cloneLayerSubtrees(
  artboardLayers: Layer[],
  rootIds: string[],
  delta: { dx: number; dy: number },
  options?: {
    targetExistingNames?: Iterable<string>;
    detachExternalGroup?: boolean;
  }
): CloneSubtreesResult {
  if (!artboardLayers.length || !rootIds.length) {
    return { clonedLayers: [], clonedRootIds: [], sourceSubtreeIds: new Set(), idMap: new Map() };
  }

  const layerById = new Map<string, Layer>();
  const indexById = new Map<string, number>();
  const childrenByParentId = new Map<string, Layer[]>();

  artboardLayers.forEach((layer, idx) => {
    layerById.set(layer.id, layer);
    indexById.set(layer.id, idx);
    if (layer.groupId) {
      const siblings = childrenByParentId.get(layer.groupId);
      if (siblings) {
        siblings.push(layer);
      } else {
        childrenByParentId.set(layer.groupId, [layer]);
      }
    }
  });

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
    return { clonedLayers: [], clonedRootIds: [], sourceSubtreeIds: new Set(), idMap: new Map() };
  }

  // Sort roots in original artboard stacking order so multi-selection clones preserve exact z-order
  topLevelRootIds.sort((a, b) => (indexById.get(a) ?? 0) - (indexById.get(b) ?? 0));

  const existingNames = new Set<string>(
    options?.targetExistingNames ? options.targetExistingNames : artboardLayers.map((l) => l.name || '').filter(Boolean)
  );

  // Collect full subtrees in deterministic stacking order and allocate fresh UUIDs first
  const orderedNodes: Array<{ layer: Layer; isRoot: boolean }> = [];
  const idMap = new Map<string, string>();
  const sourceSubtreeIds = new Set<string>();

  const collectNode = (layer: Layer, isRoot: boolean) => {
    if (sourceSubtreeIds.has(layer.id)) {
      return;
    }
    sourceSubtreeIds.add(layer.id);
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

    // Cloning a master component produces a linked component instance rather than a colliding master
    if (layer.componentId) {
      cloned.masterId = layer.componentId;
      cloned.componentId = undefined;
      cloned.overrides = [];
    }

    if (isRoot) {
      cloned.name = formatSmartCopyName(layer.name, existingNames);
      clonedRootIds.push(newId);
      if (options?.detachExternalGroup) {
        cloned.groupId = undefined;
      } else if (layer.groupId && idMap.has(layer.groupId)) {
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

  return { clonedLayers, clonedRootIds, sourceSubtreeIds, idMap };
}

/**
 * Inserts cloned layers directly above the highest original source layer index (preserving
 * visual z-stack context underneath higher foreground layers) and expands any external
 * parent group bounds when an individual child was cloned inside an existing group.
 */
export function insertClonedLayers(
  artboardLayers: Layer[],
  clonedLayers: Layer[],
  sourceSubtreeIds?: Set<string>
): Layer[] {
  if (clonedLayers.length === 0) {
    return artboardLayers;
  }

  let insertIndex = artboardLayers.length;
  if (sourceSubtreeIds && sourceSubtreeIds.size > 0) {
    let highestSourceIndex = -1;
    for (let i = 0; i < artboardLayers.length; i++) {
      if (sourceSubtreeIds.has(artboardLayers[i].id)) {
        highestSourceIndex = i;
      }
    }
    if (highestSourceIndex >= 0) {
      insertIndex = highestSourceIndex + 1;
    }
  }

  const nextLayers = [...artboardLayers.slice(0, insertIndex), ...clonedLayers, ...artboardLayers.slice(insertIndex)];

  // Expand any existing external parent group whose children just gained a cloned sibling
  const clonedIdSet = new Set(clonedLayers.map((l) => l.id));
  const touchedExternalGroups = new Set<string>();
  for (const cloned of clonedLayers) {
    if (cloned.groupId && !clonedIdSet.has(cloned.groupId)) {
      touchedExternalGroups.add(cloned.groupId);
    }
  }

  if (touchedExternalGroups.size === 0) {
    return nextLayers;
  }

  return nextLayers.map((layer) => {
    if (!touchedExternalGroups.has(layer.id)) {
      return layer;
    }
    const directChildren = nextLayers.filter((c) => c.groupId === layer.id);
    if (directChildren.length === 0) {
      return layer;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const child of directChildren) {
      const cw = child.width || 0;
      const ch = child.height || 0;
      minX = Math.min(minX, child.x);
      minY = Math.min(minY, child.y);
      maxX = Math.max(maxX, child.x + cw);
      maxY = Math.max(maxY, child.y + ch);
    }
    if (!Number.isFinite(minX)) {
      return layer;
    }
    return {
      ...layer,
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    };
  });
}
