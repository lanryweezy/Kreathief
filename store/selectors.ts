import { createSelector } from 'reselect';
import { StoreState } from './useStore';
import { Artboard, Layer } from '../types';

const EMPTY_ARTBOARDS: Artboard[] = [];
const EMPTY_LAYER_IDS: string[] = [];
const EMPTY_LAYERS: Layer[] = [];

const getArtboards = (state: StoreState) => (Array.isArray(state.artboards) ? state.artboards : EMPTY_ARTBOARDS);
const getActiveArtboardId = (state: StoreState) => state.activeArtboardId;
const getSelectedLayerIds = (state: StoreState) =>
  Array.isArray(state.selectedLayerIds) ? state.selectedLayerIds : EMPTY_LAYER_IDS;

export const activeArtboardSelector = createSelector(
  [getArtboards, getActiveArtboardId],
  (artboards, activeArtboardId) => {
    if (!Array.isArray(artboards) || artboards.length === 0) {
      return undefined;
    }
    return artboards.find((a: Artboard) => a.id === activeArtboardId) || artboards[0];
  }
);

export const selectedLayerIdSelector = createSelector([getSelectedLayerIds], (ids) => {
  if (!ids || ids.length === 0) {
    return null;
  }
  return ids[ids.length - 1] || null;
});

export const selectedLayerSelector = createSelector(
  [activeArtboardSelector, selectedLayerIdSelector],
  (artboard, id) => {
    if (!artboard || !id || !Array.isArray(artboard.layers)) {
      return null;
    }
    return artboard.layers.find((l: Layer) => l.id === id) || null;
  }
);

export const selectedLayersSelector = createSelector([activeArtboardSelector, getSelectedLayerIds], (artboard, ids) => {
  if (!artboard || ids.length === 0 || !Array.isArray(artboard.layers)) {
    return EMPTY_LAYERS;
  }
  const idSet = new Set(ids);
  const filtered = artboard.layers.filter((l: Layer) => idSet.has(l.id));
  return filtered.length > 0 ? filtered : EMPTY_LAYERS;
});
