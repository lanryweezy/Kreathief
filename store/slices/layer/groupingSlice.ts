import { StateCreator } from 'zustand';
import type { StoreState } from '../../useStore';
import { v4 as uuidv4 } from '../../../utils/uuid';
import { Layer, Artboard } from '../../../types';
import { LayerSlice } from './baseSlice';
import { ungroupLayerWithSceneGraph } from '../../../utils/sceneGraph';
import { isGroupLayer, isDescendantOf } from '../../../utils/groupSelection';

export const createGroupingSlice: StateCreator<StoreState, [], [], Partial<LayerSlice>> = (set, get) => ({
  groupSelected: () => {
    const { selectedLayerIds, activeArtboardId } = get();
    if (selectedLayerIds.length < 2) {
      return;
    }

    const activeArtboard = get().artboards.find((a: Artboard) => a.id === activeArtboardId);
    if (!activeArtboard) {
      return;
    }

    // Drop any selected layer whose ancestor group is also selected so nested hierarchies stay intact
    const topSelectedIds = selectedLayerIds.filter(
      (id) => !selectedLayerIds.some((other) => other !== id && isDescendantOf(id, other, activeArtboard.layers))
    );
    if (topSelectedIds.length < 2) {
      return;
    }

    get().saveToHistory?.();

    const newGroupId = `group_${uuidv4()}`;
    const existingGroupCount = activeArtboard.layers.filter((l: Layer) => isGroupLayer(l)).length;
    const groupName = `Group ${existingGroupCount + 1}`;
    const selectedIdsSet = new Set(topSelectedIds);

    // If every selected layer shares the exact same parent group, nest the new subgroup inside it
    const selectedObjects = activeArtboard.layers.filter((l: Layer) => selectedIdsSet.has(l.id));
    const firstParentId = selectedObjects[0]?.groupId;
    const commonParentGroupId =
      firstParentId && selectedObjects.every((l: Layer) => l.groupId === firstParentId) ? firstParentId : undefined;

    set((state) => ({
      artboards: state.artboards.map((a: Artboard) => {
        if (a.id !== activeArtboardId) {
          return a;
        }

        let minIndex = Infinity;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        const groupedLayers: Layer[] = [];
        const remainingLayers: Layer[] = [];

        a.layers.forEach((l: Layer, idx: number) => {
          if (selectedIdsSet.has(l.id)) {
            if (idx < minIndex) {
              minIndex = idx;
            }
            groupedLayers.push({ ...l, groupId: newGroupId });

            const lw = l.width || 0;
            const lh = l.height || 0;
            if (l.x < minX) {
              minX = l.x;
            }
            if (l.y < minY) {
              minY = l.y;
            }
            if (l.x + lw > maxX) {
              maxX = l.x + lw;
            }
            if (l.y + lh > maxY) {
              maxY = l.y + lh;
            }
          } else {
            remainingLayers.push(l);
          }
        });

        if (minIndex === Infinity) {
          return a;
        }

        const groupMarker: Layer = {
          id: newGroupId,
          type: 'group',
          name: groupName,
          x: minX,
          y: minY,
          width: Math.max(1, maxX - minX),
          height: Math.max(1, maxY - minY),
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          groupId: commonParentGroupId,
          isGroup: true,
          isExpanded: true,
          color: 'transparent',
        } as any;

        const safeInsert = Math.min(minIndex, remainingLayers.length);
        const newLayers = [
          ...remainingLayers.slice(0, safeInsert),
          groupMarker,
          ...groupedLayers,
          ...remainingLayers.slice(safeInsert),
        ];
        return { ...a, layers: newLayers };
      }),
      selectedLayerIds: [newGroupId],
    }));
  },

  ungroupSelected: () => {
    const { selectedLayerIds, activeArtboardId } = get();
    if (selectedLayerIds.length === 0) {
      return;
    }

    const activeArtboard = get().artboards.find((a: Artboard) => a.id === activeArtboardId);
    if (!activeArtboard) {
      return;
    }

    const selectedIdsSet = new Set(selectedLayerIds);
    const groupIdsToUngroup = new Set<string>();
    activeArtboard.layers.forEach((l: Layer) => {
      if (selectedIdsSet.has(l.id)) {
        if (isGroupLayer(l)) {
          groupIdsToUngroup.add(l.id);
        } else if (l.groupId) {
          groupIdsToUngroup.add(l.groupId);
        }
      }
    });

    if (groupIdsToUngroup.size === 0) {
      return;
    }

    get().saveToHistory?.();

    // Collect direct children of the ungrouped groups so they stay selected afterward (Figma behavior)
    const elevatedChildIds = activeArtboard.layers
      .filter((l: Layer) => l.groupId && groupIdsToUngroup.has(l.groupId) && !groupIdsToUngroup.has(l.id))
      .map((l: Layer) => l.id);

    set((state) => ({
      artboards: state.artboards.map((a: Artboard) => {
        if (a.id !== activeArtboardId) {
          return a;
        }

        let updatedLayers = a.layers;
        for (const gid of groupIdsToUngroup) {
          updatedLayers = ungroupLayerWithSceneGraph(updatedLayers, gid);
        }

        return { ...a, layers: updatedLayers };
      }),
      selectedLayerIds: elevatedChildIds,
    }));
  },
});
