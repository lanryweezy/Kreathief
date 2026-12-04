import { Layer } from '../types';

export function isGroupLayer(layer: Layer | null | undefined): boolean {
  return Boolean(layer && (layer.type === 'group' || (layer as any).isGroup === true));
}

/**
 * Returns the full path from top-most ancestor group down to `layer`:
 *   [topMostGroup, ..., directParentGroup, layer]
 * Cycle-safe against malformed groupId references.
 */
export function getGroupPath(layer: Layer, allLayers: Layer[]): Layer[] {
  const byId = new Map<string, Layer>();
  for (const l of allLayers) {
    byId.set(l.id, l);
  }

  const path: Layer[] = [layer];
  const visited = new Set<string>([layer.id]);
  let cursor = layer.groupId;

  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const parent = byId.get(cursor);
    if (!parent) {
      break;
    }
    path.unshift(parent);
    cursor = parent.groupId;
  }

  return path;
}

/**
 * Checks whether `candidateId` is a strict descendant of `ancestorId`.
 */
export function isDescendantOf(candidateId: string, ancestorId: string, allLayers: Layer[]): boolean {
  const byId = new Map<string, Layer>();
  for (const l of allLayers) {
    byId.set(l.id, l);
  }
  const visited = new Set<string>([candidateId]);
  let cursor = byId.get(candidateId)?.groupId;
  while (cursor && !visited.has(cursor)) {
    if (cursor === ancestorId) {
      return true;
    }
    visited.add(cursor);
    cursor = byId.get(cursor)?.groupId;
  }
  return false;
}

/**
 * Figma-style single-click target resolution:
 * - Cmd/Ctrl + Click (`deepSelect: true`): selects `clickedLayer` directly at any nesting depth.
 * - Normal click: finds the deepest ancestor group of `clickedLayer` that is currently "entered"
 *   (i.e. one of its strict descendants is in `selectedLayerIds`) and selects that group's direct
 *   child along the path to `clickedLayer`. If no ancestor group is entered (including when the
 *   top-most group itself is already selected), returns the top-most group so dragging moves the
 *   whole group without accidentally ripping children out.
 */
export function resolveClickTargetLayer(
  clickedLayer: Layer,
  allLayers: Layer[],
  selectedLayerIds: string[],
  options?: { deepSelect?: boolean }
): Layer {
  if (options?.deepSelect) {
    return clickedLayer;
  }

  const path = getGroupPath(clickedLayer, allLayers);
  if (path.length === 1) {
    return clickedLayer;
  }

  // Walk from deepest ancestor group up to top-most group looking for an already-entered scope
  for (let i = path.length - 2; i >= 0; i--) {
    const ancestorGroup = path[i];
    const hasSelectedDescendant = selectedLayerIds.some((sid) => isDescendantOf(sid, ancestorGroup.id, allLayers));
    if (hasSelectedDescendant) {
      return path[i + 1];
    }
  }

  return path[0];
}

export interface DoubleClickResolution {
  action: 'drill' | 'native';
  targetLayer: Layer;
}

/**
 * Figma-style double-click resolution on any layer:
 * - Standalone layer (no ancestor group): runs its native double-click action (text edit, image crop, etc.).
 * - Grouped layer:
 *   - If `clickedLayer` itself is ALREADY selected -> runs native double-click action.
 *   - If an ancestor group along the path is selected -> drills 1 level deeper (`path[idx + 1]`).
 *   - If nothing along the path is selected -> drills straight into the first child level (`path[1]`).
 */
export function resolveDoubleClickTarget(
  clickedLayer: Layer,
  allLayers: Layer[],
  selectedLayerIds: string[]
): DoubleClickResolution {
  const path = getGroupPath(clickedLayer, allLayers);
  if (path.length === 1) {
    return { action: 'native', targetLayer: clickedLayer };
  }

  const selectedSet = new Set(selectedLayerIds);

  // Already drilled all the way into the clicked layer -> trigger native double-click (text edit, crop, etc.)
  if (selectedSet.has(clickedLayer.id)) {
    return { action: 'native', targetLayer: clickedLayer };
  }

  // Find the deepest selected ancestor along the path and step 1 level deeper
  for (let i = path.length - 2; i >= 0; i--) {
    if (selectedSet.has(path[i].id)) {
      return { action: 'drill', targetLayer: path[i + 1] };
    }
  }

  // Nothing in the group hierarchy was selected yet -> enter the group and select its child under cursor
  return { action: 'drill', targetLayer: path[1] };
}

/**
 * If all currently selected layers share a common parent `groupId` (single child or
 * multi-selected siblings inside a group), returns that parent group layer so Escape
 * steps cleanly back out one level.
 */
export function getCommonParentGroup(selectedLayerIds: string[], allLayers: Layer[]): Layer | null {
  if (selectedLayerIds.length === 0) {
    return null;
  }
  const byId = new Map<string, Layer>();
  for (const l of allLayers) {
    byId.set(l.id, l);
  }

  let commonGroupId: string | undefined;
  for (const sid of selectedLayerIds) {
    const layer = byId.get(sid);
    if (!layer?.groupId) {
      return null;
    }
    if (commonGroupId === undefined) {
      commonGroupId = layer.groupId;
    } else if (commonGroupId !== layer.groupId) {
      return null;
    }
  }

  return commonGroupId ? byId.get(commonGroupId) || null : null;
}

/**
 * Recalculates bounding boxes `(x, y, width, height)` bottom-up for ancestor groups whose
 * children were updated directly (while skipping groups that were themselves explicitly
 * transformed in the same update batch).
 */
export function recalculateAncestorGroupBounds(layers: Layer[], updatedIds: Iterable<string>): Layer[] {
  const updatedSet = new Set(updatedIds);
  if (updatedSet.size === 0) {
    return layers;
  }

  const byId = new Map<string, Layer>();
  for (const l of layers) {
    byId.set(l.id, l);
  }

  // Collect ancestor groups in bottom-up order (innermost groups first, then outer groups)
  const groupsToRecalcOrder: string[] = [];
  const seenGroups = new Set<string>();

  for (const id of updatedSet) {
    let cursor = byId.get(id)?.groupId;
    const visited = new Set<string>([id]);
    while (cursor && !visited.has(cursor)) {
      visited.add(cursor);
      if (!updatedSet.has(cursor) && !seenGroups.has(cursor)) {
        seenGroups.add(cursor);
        groupsToRecalcOrder.push(cursor);
      }
      cursor = byId.get(cursor)?.groupId;
    }
  }

  if (groupsToRecalcOrder.length === 0) {
    return layers;
  }

  const result = layers.slice();
  const idxById = new Map<string, number>();
  result.forEach((l, i) => idxById.set(l.id, i));

  for (const groupId of groupsToRecalcOrder) {
    const groupIdx = idxById.get(groupId);
    if (groupIdx === undefined) {
      continue;
    }
    const children = result.filter((c) => c.groupId === groupId && c.visible !== false);
    if (children.length === 0) {
      continue;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of children) {
      const cw = c.width || 0;
      const ch = c.height || 0;
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + cw);
      maxY = Math.max(maxY, c.y + ch);
    }
    if (!Number.isFinite(minX)) {
      continue;
    }
    result[groupIdx] = {
      ...result[groupIdx],
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    };
  }

  return result;
}
