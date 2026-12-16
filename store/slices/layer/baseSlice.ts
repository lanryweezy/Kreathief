import { StateCreator } from 'zustand';

import type { StoreState } from '../../useStore';

import { Layer, TextLayer, ShapeLayer, Artboard, AutoLayoutSettings } from '../../../types';
import { computeAutoFitFontSize } from '../../../utils/dynamicTextFit';

import { applyAutoLayout } from './utils';
import { recalculateAncestorGroupBounds } from '../../../utils/groupSelection';

import { isLayerSoftLockedByOther } from '../collaborationSlice';

import { ComponentDefinition } from './componentSlice';

export interface LayerSlice {
  componentDefinitions?: Map<string, ComponentDefinition>;

  artboards: Artboard[];

  activeArtboardId: string;

  selectedLayerIds: string[];

  clipboardLayer: Layer | null;

  editingPathId: string | null;

  setArtboards: (artboards: Artboard[]) => void;

  setActiveArtboardId: (id: string) => void;

  addArtboard: (name?: string, width?: number, height?: number) => void;

  duplicateArtboard: (id: string) => void;

  createArtboardPack: (pack: 'ig-carousel' | 'pitch-deck' | 'campaign-6') => void;

  arrangeArtboardsSideBySide: (gap?: number) => void;

  deleteArtboard: (id: string) => void;

  updateArtboard: (id: string, partial: Partial<Artboard>) => void;

  magicResize: (newWidth: number, newHeight: number, newName?: string) => void;

  magicResizeAll: (formats: { width: number; height: number; name: string }[]) => void;
  recomposeCampaignPack: () => Promise<void> | void;
  setLayerAutoLayout: (id: string, autoLayout: AutoLayoutSettings | undefined) => void;

  setLayers: (layers: Layer[] | ((prev: Layer[]) => Layer[])) => void;

  addLayer: (layer: Layer) => void;

  addLayers: (layers: Layer[]) => void;

  addTextLayer: (style?: Partial<TextLayer>) => void;

  addAdjustmentLayer: () => void;

  updateLayer: (id: string, partial: Partial<Layer>, options?: { remoteUserId?: string }) => void;

  updateLayers: (updates: Record<string, Partial<Layer>>, options?: { remoteUserId?: string }) => void;

  applyLayerPatches: (patches: Array<{ id: string; changes: Partial<Layer> }>) => void;

  deleteLayer: (id: string, options?: { remoteUserId?: string }) => void;

  deleteSelected: () => void;

  clearLayers: () => void;

  duplicateLayer: (id: string) => void;

  toggleLockSelected: () => void;

  toggleVisibilitySelected: () => void;

  duplicateSelected: () => void;

  selectLayer: (id: string | null) => void;

  multiSelectLayer: (id: string, shiftKey: boolean) => void;

  setSelectedLayerIds: (ids: string[]) => void;

  reorderLayer: (id: string, newIndex: number) => void;

  moveLayer: (id: string, direction: 'front' | 'back' | 'forward' | 'backward') => void;

  moveLayers: (ids: string[], direction: 'front' | 'back' | 'forward' | 'backward') => void;

  groupSelected: () => void;

  ungroupSelected: () => void;

  nudgeLayer: (id: string, dx: number, dy: number) => void;

  alignLayers: (type: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;

  distributeLayers: (type: 'horizontal' | 'vertical') => void;

  layoutLayers: (
    typeOrShapes: 'grid' | 'row' | 'col' | 'golden_v' | 'golden_h' | 'golden_grid' | Partial<ShapeLayer>[]
  ) => void;

  addImageLayer: (src: string, name?: string, x?: number, y?: number, width?: number, height?: number) => void;

  addShapeLayer: (type: ShapeLayer['type'], style?: Partial<ShapeLayer>) => void;

  copyLayer: (id: string) => void;

  pasteLayer: (style?: Partial<Layer>) => void;

  applyTexture: (textureUrl: string, intensity?: number) => void;

  removeTexture: () => void;

  shufflePalette: () => void;

  setEditingPathId: (id: string | null) => void;

  onUpdatePath: (id: string, updates: Partial<ShapeLayer>) => void;

  applyMask: (targetId: string, maskId: string | null) => void;

  convertToComponent: (id: string) => void;

  instantiateComponent: (masterId: string) => void;

  detachInstance: (id: string) => void;

  resetOverrides: (id: string) => void;

  syncComponentInstances: (masterId: string) => void;

  syncTextStyleAcrossProject: (sourceLayerId: string) => void;

  markOverride: (instanceId: string, propertyName: string) => void;

  updateInstanceLayer: (id: string, partial: Partial<Layer>) => void;

  swapInstance: (instanceId: string, newMasterId: string) => void;

  getComponentInstances: (componentId: string) => Layer[];

  getComponentDefinition: (componentId: string) => any;

  addVariant: (componentId: string, variantName: string, properties: Record<string, any>) => void;

  applyVariant: (instanceId: string, variantId: string) => void;

  autoNameLayer: (id: string) => Promise<void>;
}

export const initialLayerState = {
  artboards: [
    {
      id: 'default',

      name: 'Artboard 1',

      x: 0,

      y: 0,

      width: 1080,

      height: 1080,

      backgroundColor: '#ffffff',

      layers: [],
    },
  ],

  activeArtboardId: 'default',

  selectedLayerIds: [],

  clipboardLayer: null,

  editingPathId: null,
};

function applyDynamicAutoFitIfEnabled(merged: Layer, patch: Partial<Layer>): Layer {
  if (merged.type !== 'text' || !(merged as TextLayer).autoFit) {
    return merged;
  }
  const textPatch = patch as Partial<TextLayer>;
  const geometryOrCopyChanged =
    textPatch.width !== undefined ||
    textPatch.height !== undefined ||
    textPatch.text !== undefined ||
    textPatch.fontFamily !== undefined ||
    textPatch.lineHeight !== undefined ||
    textPatch.letterSpacing !== undefined ||
    textPatch.autoFit === true;
  if (!geometryOrCopyChanged || textPatch.fontSize !== undefined) {
    return merged;
  }
  const tl = merged as TextLayer;
  const fitted = computeAutoFitFontSize(tl.text || '', tl.width || 240, tl.height || 80, {
    fontFamily: tl.fontFamily,
    fontWeight: tl.fontWeight,
    fontStyle: tl.fontStyle,
    lineHeight: tl.lineHeight,
    letterSpacing: tl.letterSpacing,
  });
  return { ...tl, fontSize: fitted } as Layer;
}

export const createBaseLayerSlice: StateCreator<StoreState, [], [], Partial<LayerSlice>> = (set, _get) => ({
  ...initialLayerState,

  setArtboards: (artboards) => {
    set({ artboards });
  },

  setActiveArtboardId: (id) =>
    set((state) => {
      const target = state.artboards.find((a: Artboard) => a.id === id);
      const nextBg = target?.backgroundColor || state.canvasBackgroundColor;
      if (state.activeArtboardId === id) {
        return { activeArtboardId: id, canvasBackgroundColor: nextBg };
      }

      return { activeArtboardId: id, selectedLayerIds: [], canvasBackgroundColor: nextBg };
    }),

  updateArtboard: (id, partial) =>
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) => (a.id === id ? { ...a, ...partial } : a)),
    })),

  setLayers: (layersOrFn) =>
    set((state) => {
      const artboard = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);

      if (!artboard) {
        return {};
      }

      const newLayers = typeof layersOrFn === 'function' ? layersOrFn(artboard.layers) : layersOrFn;

      return {
        artboards: state.artboards.map((a: Artboard) =>
          a.id === state.activeArtboardId ? { ...a, layers: newLayers } : a
        ),
      };
    }),

  updateLayers: (updates, options) =>
    set((state) => {
      const artboard = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);

      if (!artboard) {
        return {};
      }

      const rawLayers = artboard.layers.map((l: Layer) => {
        if (updates[l.id]) {
          if (!options?.remoteUserId && isLayerSoftLockedByOther(state.layerLocks, l.id, state.user?.id)) {
            return l;
          }
          const merged = { ...l, ...updates[l.id], dirty: true } as Layer;
          return applyDynamicAutoFitIfEnabled(merged, updates[l.id]);
        }

        return l;
      });

      const autoLayoutLayers = applyAutoLayout(rawLayers);
      const newLayers = recalculateAncestorGroupBounds(autoLayoutLayers, Object.keys(updates));

      return {
        artboards: state.artboards.map((a: Artboard) =>
          a.id === state.activeArtboardId ? { ...a, layers: newLayers } : a
        ),
      };
    }),

  applyLayerPatches: (patches) =>
    set((state) => {
      if (!Array.isArray(patches) || patches.length === 0) {
        return {};
      }

      const patchMap = new Map(patches.map((p) => [String(p.id), p.changes]));

      return {
        artboards: state.artboards.map((artboard: Artboard) => {
          let hasChanges = false;

          const updated = artboard.layers.map((layer: Layer) => {
            const changes = patchMap.get(layer.id);

            if (changes) {
              hasChanges = true;

              const merged = { ...layer, ...changes, dirty: true } as Layer;
              return applyDynamicAutoFitIfEnabled(merged, changes);
            }

            return layer;
          });

          if (!hasChanges) {
            return artboard;
          }

          return {
            ...artboard,

            layers: applyAutoLayout(updated),
          };
        }),
      };
    }),
});
