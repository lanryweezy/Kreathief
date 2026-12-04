import { StateCreator } from 'zustand';
import type { StoreState } from '../../useStore';
import { Artboard } from '../../../types';
import { LayerSlice } from './baseSlice';
import { buildSceneGraph } from '../../../types/sceneGraph';
import { reorderMultipleSiblingNodes, reorderSiblingNode } from '../../../utils/sceneGraph';

export const createOrderingSlice: StateCreator<StoreState, [], [], Partial<LayerSlice>> = (set, get) => ({
  reorderLayer: (id, newIndex) => {
    get().saveToHistory?.();
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) => {
        const graph = buildSceneGraph(a.layers);
        const node = graph.nodeMap.get(id);
        if (!node) {
          return a;
        }

        const siblings = node.parent ? node.parent.children : graph.roots;
        const currentIdx = siblings.indexOf(node);
        if (currentIdx !== -1) {
          const newLayers = reorderSiblingNode(graph, id, newIndex);
          return { ...a, layers: newLayers };
        }

        const idx = a.layers.findIndex((l) => l.id === id);
        if (idx === -1) {
          return a;
        }
        const newLayers = [...a.layers];
        const [removed] = newLayers.splice(idx, 1);
        newLayers.splice(newIndex, 0, removed!);
        return { ...a, layers: newLayers };
      }),
    }));
  },

  moveLayer: (id, direction) => {
    get().moveLayers?.([id], direction);
  },

  moveLayers: (ids, direction) => {
    if (!ids || ids.length === 0) {
      return;
    }

    const currentArtboards = get().artboards;
    let anyChanged = false;
    const nextArtboards = currentArtboards.map((a: Artboard) => {
      const graph = buildSceneGraph(a.layers);
      const { layers: reordered, changed } = reorderMultipleSiblingNodes(graph, ids, direction);
      if (changed) {
        anyChanged = true;
        return { ...a, layers: reordered };
      }
      return a;
    });

    if (!anyChanged) {
      return;
    }

    get().saveToHistory?.();
    set({ artboards: nextArtboards });
  },
});
