import { StoreState } from './useStore';
import { Artboard, Layer } from '../types';

const EMPTY_ARTBOARDS: Artboard[] = [];
const EMPTY_LAYER_IDS: string[] = [];
const EMPTY_LAYERS: Layer[] = [];

type Selector<T> = (state: StoreState) => T;

function createMemo2<A, B, R>(selA: Selector<A>, selB: Selector<B>, combiner: (a: A, b: B) => R): Selector<R> {
  let hasCache = false;
  let lastA: A;
  let lastB: B;
  let lastResult: R;
  return (state: StoreState) => {
    const a = selA(state);
    const b = selB(state);
    if (hasCache && Object.is(a, lastA) && Object.is(b, lastB)) {
      return lastResult;
    }
    hasCache = true;
    lastA = a;
    lastB = b;
    lastResult = combiner(a, b);
    return lastResult;
  };
}

const getArtboards = (state: StoreState) => (Array.isArray(state.artboards) ? state.artboards : EMPTY_ARTBOARDS);
const getActiveArtboardId = (state: StoreState) => state.activeArtboardId;
const getSelectedLayerIds = (state: StoreState) =>
  Array.isArray(state.selectedLayerIds) ? state.selectedLayerIds : EMPTY_LAYER_IDS;

export const activeArtboardSelector = createMemo2(getArtboards, getActiveArtboardId, (artboards, activeArtboardId) => {
  if (!Array.isArray(artboards) || artboards.length === 0) {
    return undefined;
  }
  return artboards.find((a: Artboard) => a.id === activeArtboardId) || artboards[0];
});

export const selectedLayerIdSelector: Selector<string | null> = (state: StoreState) => {
  const ids = getSelectedLayerIds(state);
  if (!ids || ids.length === 0) {
    return null;
  }
  return ids[ids.length - 1] || null;
};

export const selectedLayerSelector = createMemo2(activeArtboardSelector, selectedLayerIdSelector, (artboard, id) => {
  if (!artboard || !id || !Array.isArray(artboard.layers)) {
    return null;
  }
  return artboard.layers.find((l: Layer) => l.id === id) || null;
});

export const selectedLayersSelector = createMemo2(activeArtboardSelector, getSelectedLayerIds, (artboard, ids) => {
  if (!artboard || ids.length === 0 || !Array.isArray(artboard.layers)) {
    return EMPTY_LAYERS;
  }
  const idSet = new Set(ids);
  const filtered = artboard.layers.filter((l: Layer) => idSet.has(l.id));
  return filtered.length > 0 ? filtered : EMPTY_LAYERS;
});
