import { copyLayerToSystemClipboard, readLayerFromSystemClipboard } from '../../../utils/clipboard/systemClipboard';
import { generateLayerId } from '../../../utils/layers/layerUtils';
import { log } from '../../../utils/log';
import { analyticsService } from '../../../services/analyticsService';

import { StateCreator } from 'zustand';
import type { StoreState } from '../../useStore';
import { v4 as uuidv4 } from '../../../utils/uuid';
import { Layer, TextLayer, ShapeLayer, Artboard, ImageLayer, AutoLayoutSettings } from '../../../types';
import { smartResizeArtboard } from '../../../services/smartResizeEngine';
import { LayerSlice } from './baseSlice';
import { DEFAULT_LAYER_FILTERS, findLayerById, applyAutoLayout } from './utils';
import { estimateWrappedTextDimensions } from '../../../layout/autoLayout';
import { computeAutoFitFontSize } from '../../../utils/dynamicTextFit';
import { DEFAULT_CORNER_RADIUS } from '../../../constants';
import { buildSceneGraph } from '../../../types/sceneGraph';
import { duplicateSubtree, collectSubtreeIds } from '../../../utils/sceneGraph';
import {
  cloneLayerSubtrees,
  insertClonedLayers,
  getMatchingDuplicateStep,
  recordDuplicateStep,
} from '../../../utils/layerClone';
import { isLayerSoftLockedByOther } from '../collaborationSlice';
import { hasAiArtboardBaseline, scheduleHumanEditCapture } from '../../../services/aiDirector/evoDesignBrandBrain';

// Constraint-aware layer remap used by Magic Resize (single + all-formats)
const resizeLayersForSize = (currentArtboard: Artboard, newWidth: number, newHeight: number): Layer[] => {
  const oldWidth = currentArtboard.width;
  const oldHeight = currentArtboard.height;

  // Pre-generate new UUIDs for all layers so group/mask/child references remap consistently
  const idMap = new Map<string, string>();
  for (const l of currentArtboard.layers) {
    idMap.set(l.id, uuidv4());
  }

  return currentArtboard.layers.map((l: Layer) => {
    const cloned = structuredClone(l);
    cloned.id = idMap.get(l.id) || uuidv4();

    if (cloned.groupId && idMap.has(cloned.groupId)) {
      cloned.groupId = idMap.get(cloned.groupId);
    }
    if ((cloned as any).maskLayerId && idMap.has((cloned as any).maskLayerId)) {
      (cloned as any).maskLayerId = idMap.get((cloned as any).maskLayerId);
    }
    if ((cloned as any).parentId && idMap.has((cloned as any).parentId)) {
      (cloned as any).parentId = idMap.get((cloned as any).parentId);
    }
    if (Array.isArray((cloned as any).children)) {
      (cloned as any).children = (cloned as any).children.map((cid: string) => idMap.get(cid) || cid);
    }
    if (Array.isArray((cloned as any).layerIds)) {
      (cloned as any).layerIds = (cloned as any).layerIds.map((cid: string) => idMap.get(cid) || cid);
    }

    const constraints = l.constraints || { horizontal: 'scale', vertical: 'scale' };
    let lx = l.x;
    let ly = l.y;
    let lw = l.width || 0;
    let lh = l.height || 0;

    switch (constraints.horizontal) {
      case 'start':
        break;
      case 'end': {
        const rightDist = oldWidth - (lx + lw);
        lx = newWidth - lw - rightDist;
        break;
      }
      case 'center': {
        const centerX = lx + lw / 2;
        const relCenterX = centerX / oldWidth;
        lx = relCenterX * newWidth - lw / 2;
        break;
      }
      case 'both': {
        const leftDistBoth = lx;
        const rightDistBoth = oldWidth - (lx + lw);
        lx = leftDistBoth;
        lw = newWidth - leftDistBoth - rightDistBoth;
        break;
      }
      case 'scale':
      default: {
        const relX = lx / oldWidth;
        const relW = lw / oldWidth;
        lx = relX * newWidth;
        lw = relW * newWidth;
        break;
      }
    }

    switch (constraints.vertical) {
      case 'start':
        break;
      case 'end': {
        const bottomDist = oldHeight - (ly + lh);
        ly = newHeight - lh - bottomDist;
        break;
      }
      case 'center': {
        const centerY = ly + lh / 2;
        const relCenterY = centerY / oldHeight;
        ly = relCenterY * newHeight - lh / 2;
        break;
      }
      case 'both': {
        const topDistBoth = ly;
        const bottomDistBoth = oldHeight - (ly + lh);
        ly = topDistBoth;
        lh = newHeight - topDistBoth - bottomDistBoth;
        break;
      }
      case 'scale':
      default: {
        const relY = ly / oldHeight;
        const relH = lh / oldHeight;
        ly = relY * newHeight;
        lh = relH * newHeight;
        break;
      }
    }

    cloned.x = lx;
    cloned.y = ly;
    if (cloned.width !== undefined) {
      cloned.width = Math.max(1, lw);
    }
    if (cloned.height !== undefined) {
      cloned.height = Math.max(1, lh);
    }

    if (cloned.type === 'text') {
      const textLayer = cloned as TextLayer;
      if (textLayer.autoFit && textLayer.width && textLayer.height) {
        textLayer.fontSize = computeAutoFitFontSize(textLayer.text || '', textLayer.width, textLayer.height, {
          fontFamily: textLayer.fontFamily,
          fontWeight: textLayer.fontWeight,
          fontStyle: textLayer.fontStyle,
          lineHeight: textLayer.lineHeight,
          letterSpacing: textLayer.letterSpacing,
        });
      } else {
        const scale = Math.min(newWidth / oldWidth, newHeight / oldHeight);
        textLayer.fontSize *= scale;
      }
    }
    return cloned;
  });
};

export const createCRUDSlice: StateCreator<StoreState, [], [], Partial<LayerSlice>> = (set, get) => ({
  addArtboard: (nameOrOptions: any = 'Artboard', width = 1080, height = 1080) => {
    const resolvedName =
      typeof nameOrOptions === 'object' && nameOrOptions !== null
        ? String(nameOrOptions.name || 'Artboard')
        : String(nameOrOptions || 'Artboard');
    const resolvedWidth =
      typeof nameOrOptions === 'object' && nameOrOptions !== null && typeof nameOrOptions.width === 'number'
        ? nameOrOptions.width
        : width;
    const resolvedHeight =
      typeof nameOrOptions === 'object' && nameOrOptions !== null && typeof nameOrOptions.height === 'number'
        ? nameOrOptions.height
        : height;
    get().saveToHistory?.();
    const id = uuidv4();
    const lastArtboard = get().artboards[get().artboards.length - 1];
    const x = lastArtboard ? lastArtboard.x + lastArtboard.width + 100 : 0;

    set((state) => {
      const prevGlobalBg = state.canvasBackgroundColor || '#ffffff';
      const normalizedExisting = state.artboards.map((ab) =>
        ab.backgroundColor ? ab : { ...ab, backgroundColor: prevGlobalBg }
      );
      return {
        artboards: [
          ...normalizedExisting,
          {
            id,
            name: resolvedName,
            x,
            y: 0,
            width: resolvedWidth,
            height: resolvedHeight,
            backgroundColor: '#ffffff',
            layers: [],
          },
        ],
        activeArtboardId: id,
        canvasBackgroundColor: '#ffffff',
      };
    });
  },

  magicResize: (newWidth: number, newHeight: number, newName?: string) => {
    if (!isFinite(newWidth) || !isFinite(newHeight) || newWidth < 1 || newHeight < 1) {
      log.warn('magicResize called with invalid dimensions', { newWidth, newHeight });
      return;
    }
    get().saveToHistory?.();
    const state = get();
    const currentArtboard = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);
    if (!currentArtboard) {
      return;
    }

    const id = uuidv4();
    const lastArtboard = state.artboards[state.artboards.length - 1];
    const x = lastArtboard ? lastArtboard.x + lastArtboard.width + 100 : 0;

    const newLayers = resizeLayersForSize(currentArtboard, newWidth, newHeight);

    set((state) => ({
      artboards: [
        ...state.artboards,
        {
          id,
          name: newName || `${currentArtboard.name} (Resized)`,
          x,
          y: 0,
          width: newWidth,
          height: newHeight,
          layers: newLayers,
          backgroundColor: currentArtboard.backgroundColor || state.canvasBackgroundColor || '#ffffff',
        },
      ],
      activeArtboardId: id,
      selectedLayerIds: [],
    }));
  },

  magicResizeAll: (formats: { width: number; height: number; name: string }[]) => {
    const valid = formats.filter((f) => isFinite(f.width) && isFinite(f.height) && f.width >= 1 && f.height >= 1);
    if (valid.length === 0) {
      return;
    }
    get().saveToHistory?.();
    const state = get();
    const currentArtboard = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);
    if (!currentArtboard) {
      return;
    }

    // Skip formats matching the current artboard size — nothing to adapt
    const targets = valid.filter((f) => f.width !== currentArtboard.width || f.height !== currentArtboard.height);
    if (targets.length === 0) {
      return;
    }
    analyticsService.track('magic_resize', { format_count: targets.length });

    const lastArtboard = state.artboards[state.artboards.length - 1];
    let nextX = lastArtboard ? lastArtboard.x + lastArtboard.width + 100 : 0;

    const newArtboards: Artboard[] = targets.map((f) => {
      const adapted = smartResizeArtboard(currentArtboard, f.width, f.height, {
        preserveHierarchy: true,
        reflowMultiColumn: true,
      });
      const artboard: Artboard = {
        ...adapted,
        id: uuidv4(),
        name: f.name,
        x: nextX,
        y: 0,
        width: f.width,
        height: f.height,
        backgroundColor:
          adapted.backgroundColor || currentArtboard.backgroundColor || state.canvasBackgroundColor || '#ffffff',
      };
      nextX += f.width + 100;
      return artboard;
    });

    set((state) => ({
      artboards: [...state.artboards, ...newArtboards],
      activeArtboardId: newArtboards[0].id,
      selectedLayerIds: [],
    }));
  },

  recomposeCampaignPack: async () => {
    const state = get();
    const currentArtboard = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);
    if (!currentArtboard) {
      return;
    }

    get().saveToHistory?.();
    analyticsService.track('magic_resize', { campaign_pack: true, format_count: 4 });

    const { expandHeroToCampaignPack } = await import('../../../services/canvasSurgeryEngine');
    const latest = get();
    const activeKit =
      latest.activeBrandKitId && latest.useBrandInPrompts !== false
        ? (latest.brandKits || []).find((b: any) => b.id === latest.activeBrandKitId) || null
        : null;
    const expanded = expandHeroToCampaignPack(currentArtboard, activeKit, (latest as any).lockedProductReference);
    if (expanded.artboards.length === 0) {
      return;
    }
    set((s) => ({
      artboards: [...s.artboards, ...expanded.artboards],
      activeArtboardId: expanded.artboards[0].id,
      selectedLayerIds: [],
    }));
    latest.addToast?.(expanded.summary, 'success');
  },

  duplicateArtboard: (id: string) => {
    const state = get();
    const index = state.artboards.findIndex((a: Artboard) => a.id === id);
    if (index === -1) {
      return;
    }
    const source = state.artboards[index];
    get().saveToHistory?.();

    const idMap = new Map<string, string>();
    const rawLayers = source.layers || [];
    rawLayers.forEach((l: Layer) => {
      idMap.set(l.id, uuidv4());
    });

    const clonedLayers: Layer[] = rawLayers.map((l: Layer) => {
      const cloned = structuredClone(l);
      cloned.id = idMap.get(l.id) || uuidv4();
      if (cloned.groupId && idMap.has(cloned.groupId)) {
        cloned.groupId = idMap.get(cloned.groupId);
      }
      if (cloned.maskLayerId && idMap.has(cloned.maskLayerId)) {
        cloned.maskLayerId = idMap.get(cloned.maskLayerId);
      }
      return cloned;
    });

    const duplicatedId = uuidv4();
    const duplicated: Artboard = {
      ...structuredClone(source),
      id: duplicatedId,
      name: `${source.name || 'Artboard'} Copy`,
      backgroundColor: source.backgroundColor || state.canvasBackgroundColor || '#ffffff',
      layers: clonedLayers,
    };

    const inserted = [...state.artboards.slice(0, index + 1), duplicated, ...state.artboards.slice(index + 1)];

    let nextX = inserted[0]?.x || 0;
    const gap = 96;
    const arranged = inserted.map((ab) => {
      const aligned = { ...ab, x: nextX, y: 0 };
      nextX += ab.width + gap;
      return aligned;
    });

    set({
      artboards: arranged,
      activeArtboardId: duplicatedId,
      selectedLayerIds: [],
    });
  },

  createArtboardPack: (pack: 'ig-carousel' | 'pitch-deck' | 'campaign-6') => {
    const state = get();
    const current = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId) || state.artboards[0];
    const baseBg = current?.backgroundColor || state.canvasBackgroundColor || '#ffffff';
    get().saveToHistory?.();

    const specs: Array<{ name: string; width: number; height: number }> =
      pack === 'ig-carousel'
        ? [1, 2, 3, 4, 5].map((n) => ({ name: `Slide ${n}`, width: 1080, height: 1350 }))
        : pack === 'pitch-deck'
          ? ['Title', 'Problem', 'Solution', 'Traction', 'CTA'].map((label, i) => ({
              name: `0${i + 1} ${label}`,
              width: 1920,
              height: 1080,
            }))
          : [
              { name: 'IG Post (1:1)', width: 1080, height: 1080 },
              { name: 'IG Story (9:16)', width: 1080, height: 1920 },
              { name: 'IG Portrait (4:5)', width: 1080, height: 1350 },
              { name: 'YouTube (16:9)', width: 1280, height: 720 },
              { name: 'LinkedIn (1:1)', width: 1200, height: 1200 },
              { name: 'X Post (16:9)', width: 1200, height: 675 },
            ];

    const last = state.artboards[state.artboards.length - 1];
    const gap = pack === 'ig-carousel' ? 80 : 96;
    let nextX = last ? last.x + last.width + gap : 0;
    const hasSourceLayers = Boolean(current && (current.layers || []).length > 0);

    const added: Artboard[] = specs.map((spec) => {
      let layers: Layer[] = [];
      let bg = baseBg;
      if (pack === 'campaign-6' && current && hasSourceLayers) {
        const adapted = smartResizeArtboard(current, spec.width, spec.height, {
          preserveHierarchy: true,
          reflowMultiColumn: true,
        });
        layers = (adapted.layers || []).map((l) => ({ ...structuredClone(l), id: uuidv4() }));
        bg = adapted.backgroundColor || baseBg;
      }
      const board: Artboard = {
        id: uuidv4(),
        name: spec.name,
        x: nextX,
        y: 0,
        width: spec.width,
        height: spec.height,
        backgroundColor: bg,
        layers,
      };
      nextX += spec.width + gap;
      return board;
    });

    set((s) => ({
      artboards: [...s.artboards, ...added],
      activeArtboardId: added[0]?.id || s.activeArtboardId,
      selectedLayerIds: [],
    }));
    state.addToast?.(`Added ${added.length} side-by-side pages to workspace.`, 'success');
  },

  arrangeArtboardsSideBySide: (gap = 96) => {
    const state = get();
    if (!state.artboards || state.artboards.length === 0) {
      return;
    }
    get().saveToHistory?.();
    let nextX = 0;
    const arranged = state.artboards.map((ab: Artboard) => {
      const updated = { ...ab, x: nextX, y: 0 };
      nextX += ab.width + gap;
      return updated;
    });
    set({ artboards: arranged });
  },

  setLayerAutoLayout: (id: string, autoLayout: AutoLayoutSettings | undefined) =>
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) => {
        if (a.id !== state.activeArtboardId) {
          return a;
        }
        const updatedLayers = a.layers.map((l: Layer) => (l.id === id ? { ...l, autoLayout } : l));
        return {
          ...a,
          layers: applyAutoLayout(updatedLayers as Layer[]),
        };
      }),
    })),

  deleteArtboard: (id) => {
    if (get().artboards.length <= 1) {
      return;
    }
    get().saveToHistory?.();
    set((state) => {
      const artboards = state.artboards.filter((a: Artboard) => a.id !== id);
      return { artboards, activeArtboardId: state.activeArtboardId === id ? artboards[0].id : state.activeArtboardId };
    });
  },

  addLayer: (layer) => {
    get().saveToHistory?.();
    const newLayer = layer.id ? layer : { ...layer, id: crypto.randomUUID() };
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) =>
        a.id === state.activeArtboardId ? { ...a, layers: applyAutoLayout([...a.layers, newLayer]) } : a
      ),
      selectedLayerIds: [newLayer.id],
    }));
  },

  addLayers: (newLayers) => {
    get().saveToHistory?.();
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) =>
        a.id === state.activeArtboardId ? { ...a, layers: applyAutoLayout([...a.layers, ...newLayers]) } : a
      ),
      selectedLayerIds: newLayers.map((l) => l.id),
    }));
  },

  addTextLayer: (style = {}) => {
    get().saveToHistory?.();
    const state = get();
    const artboard = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);
    if (!artboard) {
      return;
    }

    const textContent = style.text || 'Add your text';
    let autoName = textContent.length > 20 ? textContent.slice(0, 20) + '…' : textContent;
    const fontSize = style.fontSize || 40;
    const estimatedWidth = Math.max(200, textContent.length * (fontSize * 0.6));
    const width = style.width || estimatedWidth;

    let exactMatchCount = 0;
    const existingTextCount = artboard.layers.filter((l: any) => l.type === 'text').length;
    // Check existing layers to prevent exact name overlaps and generate unique names
    artboard.layers.forEach((l: any) => {
      if (l.type === 'text' && l.text === textContent) {
        exactMatchCount++;
      }
    });

    if (exactMatchCount > 0) {
      autoName = `${autoName} ${exactMatchCount + 1}`;
    }

    // True bounding-box collision detection using rendered text line height so sequential additions stack cleanly
    const tHeight = Math.ceil(fontSize * 1.35);
    let targetX = Math.max(20, artboard.width / 2 - width / 2);
    let targetY = Math.max(20, artboard.height / 2 - tHeight / 2);
    const padding = 28;

    let hasCollision = true;
    let attempts = 0;
    while (hasCollision && attempts < 15) {
      hasCollision = artboard.layers.some((l: any) => {
        if (!l.visible) {
          return false;
        }
        const lHeight =
          l.type === 'text' ? Math.max(l.height || 0, Math.ceil((l.fontSize || 40) * 1.35)) : l.height || 50;
        const lRight = l.x + (l.width || 100) + padding;
        const lBottom = l.y + lHeight + padding;
        const tRight = targetX + width + padding;
        const tBottom = targetY + tHeight + padding;
        return !(targetX >= lRight || tRight <= l.x - padding || targetY >= lBottom || tBottom <= l.y - padding);
      });

      if (hasCollision) {
        targetY += tHeight + padding;
        if (targetY + tHeight > artboard.height - 40) {
          targetY = 40;
          targetX += 40;
        }
        attempts++;
      }
    }

    const newLayer: TextLayer = {
      id: uuidv4(),
      type: 'text',
      name: autoName,
      text: textContent,
      x: targetX,
      y: targetY,
      width: width,
      height: fontSize,
      rotation: 0,
      fontSize: fontSize,
      fontWeight: style.fontWeight || '700',
      fontFamily: style.fontFamily || 'Inter',
      fontStyle: style.fontStyle || 'normal',
      textDecoration: style.textDecoration || 'none',
      textAlign: style.textAlign || 'center',
      color: style.color || '#000000',
      opacity: style.opacity ?? 1,
      locked: false,
      visible: true,
      filters: { ...DEFAULT_LAYER_FILTERS },
      blendMode: 'normal',
      skewX: 0,
      skewY: 0,
      perspective: 0,
      rotateX: 0,
      rotateY: 0,
      lineHeight: style.lineHeight || 1.2,
      letterSpacing: style.letterSpacing || 0,
      textTransform: style.textTransform || 'none',
      warpStyle: style.warpStyle || 'none',
      curve: style.curve || 0,
      ...style,
    };

    set((state) => ({
      artboards: state.artboards.map((a: Artboard) =>
        a.id === state.activeArtboardId ? { ...a, layers: applyAutoLayout([...a.layers, newLayer]) } : a
      ),
      selectedLayerIds: [newLayer.id],
    }));
  },

  addAdjustmentLayer: () => {
    get().saveToHistory?.();
    const state = get();
    const artboard = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);
    if (!artboard) {
      return;
    }
    const newLayer = {
      id: generateLayerId('adjustment'),
      type: 'adjustment' as const,
      name: 'Adjustment Layer',
      x: 0,
      y: 0,
      width: artboard.width,
      height: artboard.height,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      adjustmentFilters: {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        blur: 0,
        hueRotate: 0,
        sepia: 0,
        invert: 0,
      },
    };
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) =>
        a.id === state.activeArtboardId ? { ...a, layers: applyAutoLayout([...a.layers, newLayer]) } : a
      ),
      selectedLayerIds: [newLayer.id],
    }));
  },

  addImageLayer: (src, name = 'Image', xOrOptions?: any, y?: number, width = 300, height = 300) => {
    const isOpts = typeof xOrOptions === 'object' && xOrOptions !== null;
    const resolvedX = isOpts ? xOrOptions.x : xOrOptions;
    const resolvedY = isOpts ? xOrOptions.y : y;
    const resolvedW = isOpts && typeof xOrOptions.width === 'number' ? xOrOptions.width : width;
    const resolvedH = isOpts && typeof xOrOptions.height === 'number' ? xOrOptions.height : height;
    const extra = isOpts ? xOrOptions : {};
    get().saveToHistory?.();
    const state = get();
    const artboard = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);
    if (!artboard) {
      return;
    }
    const newLayer: ImageLayer = {
      id: generateLayerId('image'),
      type: 'image',
      name,
      src,
      x: typeof resolvedX === 'number' ? resolvedX : artboard.width / 2 - resolvedW / 2,
      y: typeof resolvedY === 'number' ? resolvedY : artboard.height / 2 - resolvedH / 2,
      width: resolvedW,
      height: resolvedH,
      rotation: typeof extra.rotation === 'number' ? extra.rotation : 0,
      opacity: typeof extra.opacity === 'number' ? extra.opacity : 1,
      locked: false,
      visible: true,
      flipX: Boolean(extra.flipX),
      flipY: Boolean(extra.flipY),
      filters: { ...DEFAULT_LAYER_FILTERS, ...(extra.filters || {}) },
      blendMode: extra.blendMode || 'normal',
      skewX: 0,
      skewY: 0,
      perspective: 0,
      rotateX: 0,
      rotateY: 0,
    };
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) =>
        a.id === state.activeArtboardId ? { ...a, layers: applyAutoLayout([...a.layers, newLayer]) } : a
      ),
      selectedLayerIds: [newLayer.id],
    }));
  },

  addShapeLayer: (type, style = {}) => {
    get().saveToHistory?.();
    const state = get();
    const artboard = state.artboards.find((a: Artboard) => a.id === state.activeArtboardId);
    if (!artboard) {
      return;
    }
    const newLayer: ShapeLayer = {
      id: `${type}_${uuidv4().substring(0, 8)}`,
      type: type as any,
      name: type.charAt(0).toUpperCase() + type.slice(1),
      x: artboard.width / 2 - 50,
      y: artboard.height / 2 - 50,
      width: 100,
      height: 100,
      rotation: 0,
      color: '#334155',
      cornerRadius: DEFAULT_CORNER_RADIUS,
      opacity: 1,
      locked: false,
      visible: true,
      filters: { ...DEFAULT_LAYER_FILTERS },
      blendMode: 'normal',
      skewX: 0,
      skewY: 0,
      perspective: 0,
      rotateX: 0,
      rotateY: 0,
      stroke: { color: '#94a3b8', width: 1 },
      ...style,
    };
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) =>
        a.id === state.activeArtboardId ? { ...a, layers: applyAutoLayout([...a.layers, newLayer]) } : a
      ),
      selectedLayerIds: [newLayer.id],
    }));
  },

  updateLayer: (id, partial, options) => {
    set((state) => {
      if (!options?.remoteUserId && isLayerSoftLockedByOther(state.layerLocks, id, state.user?.id)) {
        return state;
      }
      const MAX_SAFE_VAL = 10000;
      const MIN_SAFE_VAL = -10000;
      const sanitizedPartial = { ...partial };
      if (partial.x !== undefined) {
        sanitizedPartial.x = Number.isFinite(partial.x)
          ? Math.max(MIN_SAFE_VAL, Math.min(MAX_SAFE_VAL, partial.x))
          : undefined;
        if (sanitizedPartial.x === undefined) {
          delete sanitizedPartial.x;
        }
      }
      if (partial.y !== undefined) {
        sanitizedPartial.y = Number.isFinite(partial.y)
          ? Math.max(MIN_SAFE_VAL, Math.min(MAX_SAFE_VAL, partial.y))
          : undefined;
        if (sanitizedPartial.y === undefined) {
          delete sanitizedPartial.y;
        }
      }
      if (partial.width !== undefined) {
        if (Number.isFinite(partial.width)) {
          sanitizedPartial.width = Math.max(1, Math.min(MAX_SAFE_VAL, partial.width));
        } else {
          delete sanitizedPartial.width;
        }
      }
      if (partial.height !== undefined) {
        if (Number.isFinite(partial.height)) {
          sanitizedPartial.height = Math.max(1, Math.min(MAX_SAFE_VAL, partial.height));
        } else {
          delete sanitizedPartial.height;
        }
      }
      if (partial.opacity !== undefined) {
        sanitizedPartial.opacity =
          typeof partial.opacity === 'number' && !isNaN(partial.opacity)
            ? Math.max(0, Math.min(1, partial.opacity))
            : 1;
      }

      const foundInfo = findLayerById(state.artboards, id);
      if (!foundInfo) {
        return state;
      }

      const masterComponentId = foundInfo.layer.componentId || '';

      return {
        artboards: state.artboards.map((a: Artboard) => {
          if (!masterComponentId && a.id !== foundInfo.artboard.id) {
            return a;
          }
          const updatedLayers = a.layers.map((l: Layer) => {
            if (l.id === id) {
              // Handle master lock
              if (
                l.locked &&
                sanitizedPartial.locked !== false &&
                !('locked' in sanitizedPartial && Object.keys(sanitizedPartial).length === 1)
              ) {
                return l;
              }

              // Handle granular locks
              if (l.lockPosition) {
                delete sanitizedPartial.x;
                delete sanitizedPartial.y;
                delete sanitizedPartial.width;
                delete sanitizedPartial.height;
                delete sanitizedPartial.rotation;
              }
              if (l.lockStyle) {
                delete (sanitizedPartial as Partial<TextLayer>).color;
                delete (sanitizedPartial as Partial<TextLayer>).fontFamily;
                delete sanitizedPartial.opacity;
                delete sanitizedPartial.blendMode;
                delete sanitizedPartial.shadow;
              }
              if (l.lockText) {
                delete (sanitizedPartial as Partial<TextLayer>).text;
              }

              // Dynamic text dimension estimation or Dynamic Auto-Fit Text
              let autoWidth = l.width;
              let autoHeight = l.height;
              let autoFitFontSize: number | undefined;
              if (l.type === 'text') {
                const textPatch = sanitizedPartial as Partial<TextLayer>;
                const baseText = l as TextLayer;
                const nextText = textPatch.text ?? baseText.text ?? '';
                const nextAutoFit = textPatch.autoFit ?? baseText.autoFit ?? false;
                const nextFontSize = textPatch.fontSize ?? baseText.fontSize ?? 16;
                const nextLineHeight = textPatch.lineHeight ?? baseText.lineHeight ?? 1.25;
                if (nextAutoFit) {
                  const boxWidth = sanitizedPartial.width ?? l.width ?? 240;
                  const boxHeight = sanitizedPartial.height ?? l.height ?? 80;
                  autoWidth = boxWidth;
                  autoHeight = boxHeight;
                  const geometryOrCopyChanged =
                    textPatch.width !== undefined ||
                    textPatch.height !== undefined ||
                    textPatch.text !== undefined ||
                    textPatch.fontFamily !== undefined ||
                    textPatch.fontWeight !== undefined ||
                    textPatch.fontStyle !== undefined ||
                    textPatch.lineHeight !== undefined ||
                    textPatch.letterSpacing !== undefined ||
                    textPatch.autoFit === true;
                  if (geometryOrCopyChanged && textPatch.fontSize === undefined) {
                    autoFitFontSize = computeAutoFitFontSize(nextText, boxWidth, boxHeight, {
                      fontFamily: textPatch.fontFamily ?? baseText.fontFamily,
                      fontWeight: textPatch.fontWeight ?? baseText.fontWeight,
                      fontStyle: textPatch.fontStyle ?? baseText.fontStyle,
                      lineHeight: nextLineHeight,
                      letterSpacing: textPatch.letterSpacing ?? baseText.letterSpacing,
                    });
                  }
                } else {
                  const dims = estimateWrappedTextDimensions(
                    nextText,
                    nextFontSize,
                    nextLineHeight,
                    sanitizedPartial.width ?? l.width
                  );
                  if (sanitizedPartial.width === undefined && !l.width) {
                    autoWidth = dims.width;
                  }
                  if (sanitizedPartial.height === undefined) {
                    autoHeight = l.groupId ? dims.height : Math.max(l.height || 0, dims.height);
                  }
                }
              }

              const overrides = l.masterId ? [...(l.overrides || []), ...Object.keys(sanitizedPartial)] : l.overrides;
              return {
                ...l,
                ...sanitizedPartial,
                ...(autoFitFontSize !== undefined ? { fontSize: autoFitFontSize } : {}),
                width: sanitizedPartial.width !== undefined ? sanitizedPartial.width : autoWidth,
                height: sanitizedPartial.height !== undefined ? sanitizedPartial.height : autoHeight,
                overrides,
                dirty: true,
              };
            }
            if (masterComponentId && l.masterId === masterComponentId) {
              const overrides = l.overrides || [];
              const syncPartial = { ...sanitizedPartial };
              Object.keys(syncPartial).forEach((key) => {
                if (overrides.includes(key)) {
                  delete syncPartial[key as keyof Partial<Layer>];
                }
              });
              return { ...l, ...syncPartial, dirty: true };
            }
            return l;
          });
          let processedLayers = applyAutoLayout(updatedLayers as Layer[]);

          // --- FIX: GROUP PROPORTIONAL SCALING ---
          const groupMarker = processedLayers.find((l) => l.id === id && l.isGroup);
          if (
            groupMarker &&
            (partial.width !== undefined ||
              partial.height !== undefined ||
              partial.x !== undefined ||
              partial.y !== undefined)
          ) {
            const oldMarker = a.layers.find((l) => l.id === id);
            if (oldMarker) {
              const oldX = oldMarker.x;
              const oldY = oldMarker.y;
              const oldW = oldMarker.width || 1;
              const oldH = oldMarker.height || 1;
              const newX = groupMarker.x;
              const newY = groupMarker.y;
              const newW = groupMarker.width || 1;
              const newH = groupMarker.height || 1;
              const scaleX = newW / oldW;
              const scaleY = newH / oldH;
              const dx = newX - oldX;
              const dy = newY - oldY;

              processedLayers = processedLayers.map((child) => {
                if (child.groupId === id) {
                  const updatedChild = { ...child };
                  if (scaleX !== 1 || scaleY !== 1) {
                    updatedChild.x = newX + (child.x - oldX) * scaleX;
                    updatedChild.y = newY + (child.y - oldY) * scaleY;
                    updatedChild.width = (child.width || 0) * scaleX;
                    updatedChild.height = (child.height || 0) * scaleY;
                    if (child.type === 'text' && (child as any).fontSize) {
                      (updatedChild as any).fontSize *= Math.min(scaleX, scaleY);
                    }
                  } else if (dx !== 0 || dy !== 0) {
                    updatedChild.x = child.x + dx;
                    updatedChild.y = child.y + dy;
                  }
                  return updatedChild;
                }
                return child;
              });
            }
          }
          // ----------------------------------------
          return {
            ...a,
            layers: processedLayers,
          };
        }),
      };
    });
    const afterUpdate = get();
    if (!options?.remoteUserId && !afterUpdate.isAnalyzing) {
      const targetBoard = findLayerById(afterUpdate.artboards, id)?.artboard;
      if (targetBoard && hasAiArtboardBaseline(targetBoard.id)) {
        const boardId = targetBoard.id;
        scheduleHumanEditCapture(
          boardId,
          () => get().artboards.find((ab: Artboard) => ab.id === boardId)?.layers || null,
          { brandKey: afterUpdate.activeBrandKitId || undefined }
        );
      }
    }
  },

  deleteLayer: (id, options) => {
    const currentState = get();
    if (!options?.remoteUserId && isLayerSoftLockedByOther(currentState.layerLocks, id, currentState.user?.id)) {
      return;
    }
    const deletedBoardId = findLayerById(currentState.artboards, id)?.artboard.id || null;
    get().saveToHistory?.();
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) => {
        const graph = buildSceneGraph(a.layers);
        const node = graph.nodeMap.get(id);
        const idsToDelete = new Set(node ? collectSubtreeIds(node) : [id]);
        return {
          ...a,
          layers: applyAutoLayout(
            a.layers
              .filter((l: Layer) => !idsToDelete.has(l.id))
              .map((l: Layer) => {
                const cleaned = { ...l };
                if (cleaned.maskLayerId && idsToDelete.has(cleaned.maskLayerId)) {
                  cleaned.maskLayerId = undefined;
                }
                if (cleaned.groupId && idsToDelete.has(cleaned.groupId)) {
                  cleaned.groupId = undefined;
                }
                if (cleaned.masterId && idsToDelete.has(cleaned.masterId)) {
                  cleaned.masterId = undefined;
                  cleaned.overrides = [];
                }
                return cleaned;
              })
          ),
        };
      }),
      selectedLayerIds: state.selectedLayerIds.filter((sid: string) => sid !== id),
    }));
    if (
      !options?.remoteUserId &&
      !currentState.isAnalyzing &&
      deletedBoardId &&
      hasAiArtboardBaseline(deletedBoardId)
    ) {
      scheduleHumanEditCapture(
        deletedBoardId,
        () => get().artboards.find((ab: Artboard) => ab.id === deletedBoardId)?.layers || null,
        { brandKey: get().activeBrandKitId || undefined }
      );
    }
  },

  deleteSelected: () => {
    get().saveToHistory?.();
    const { selectedLayerIds } = get();
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) => {
        const graph = buildSceneGraph(a.layers);
        const deletedIds = new Set<string>();
        for (const sid of selectedLayerIds) {
          const node = graph.nodeMap.get(sid);
          if (node) {
            collectSubtreeIds(node).forEach((cid) => deletedIds.add(cid));
          } else {
            deletedIds.add(sid);
          }
        }
        return {
          ...a,
          layers: applyAutoLayout(
            a.layers
              .filter((l: Layer) => !deletedIds.has(l.id))
              .map((l: Layer) => {
                const cleaned = { ...l };
                if (cleaned.maskLayerId && deletedIds.has(cleaned.maskLayerId)) {
                  cleaned.maskLayerId = undefined;
                }
                if (cleaned.groupId && deletedIds.has(cleaned.groupId)) {
                  cleaned.groupId = undefined;
                }
                if (cleaned.masterId && deletedIds.has(cleaned.masterId)) {
                  cleaned.masterId = undefined;
                  cleaned.overrides = [];
                }
                return cleaned;
              })
          ),
        };
      }),
      selectedLayerIds: [],
    }));
  },

  clearLayers: () => {
    const currentState = get();
    const activeBoard = currentState.artboards.find((a: Artboard) => a.id === currentState.activeArtboardId);
    if (!activeBoard || activeBoard.layers.length === 0) {
      return;
    }

    const remainingLayers = activeBoard.layers.filter((l: Layer) =>
      isLayerSoftLockedByOther(currentState.layerLocks, l.id, currentState.user?.id)
    );
    if (remainingLayers.length === activeBoard.layers.length) {
      return;
    }

    get().saveToHistory?.();
    const remainingIds = new Set(remainingLayers.map((l: Layer) => l.id));
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) =>
        a.id === state.activeArtboardId ? { ...a, layers: remainingLayers } : a
      ),
      selectedLayerIds: state.selectedLayerIds.filter((sid: string) => remainingIds.has(sid)),
    }));
  },

  duplicateLayer: (id) => {
    get().saveToHistory?.();
    let newLayerId = '';
    set((state) => {
      const artboards = state.artboards.map((a: Artboard) => {
        const graph = buildSceneGraph(a.layers);
        const node = graph.nodeMap.get(id);
        if (node) {
          if (node.children.length > 0) {
            const { newLayers, clonedRootId } = duplicateSubtree(graph, id, { x: 20, y: 20 });
            newLayerId = clonedRootId;
            return { ...a, layers: applyAutoLayout([...a.layers, ...newLayers]) };
          }
          const layer = node.layer;
          const newLayer = {
            ...structuredClone(layer),
            id: uuidv4(),
            x: layer.x + 20,
            y: layer.y + 20,
            name: (layer.name || 'Layer') + ' Copy',
          };
          newLayerId = newLayer.id;
          return { ...a, layers: applyAutoLayout([...a.layers, newLayer]) };
        }
        return a;
      });
      return { artboards, selectedLayerIds: newLayerId ? [newLayerId] : [] };
    });
  },

  toggleLockSelected: () => {
    get().saveToHistory?.();
    set((state: any) => {
      // ⚡ Bolt Optimization: Replace O(N*M) double-array traversal with O(N) Set lookup
      const selectedSet = new Set(state.selectedLayerIds);
      const newArtboards = state.artboards.map((a: Artboard) => {
        if (a.id !== state.activeArtboardId) {
          return a;
        }

        // Determine if we should lock or unlock based on the first selected layer's state
        const firstSelected = a.layers.find((l) => selectedSet.has(l.id));
        const shouldLock = firstSelected ? !firstSelected.locked : true;

        const newLayers = a.layers.map((l) => {
          if (selectedSet.has(l.id)) {
            return { ...l, locked: shouldLock };
          }
          return l;
        });
        return { ...a, layers: newLayers };
      });
      return { artboards: newArtboards };
    });
  },

  toggleVisibilitySelected: () => {
    get().saveToHistory?.();
    set((state: any) => {
      // ⚡ Bolt Optimization: Replace O(N*M) double-array traversal with O(N) Set lookup
      const selectedSet = new Set(state.selectedLayerIds);
      const newArtboards = state.artboards.map((a: Artboard) => {
        if (a.id !== state.activeArtboardId) {
          return a;
        }

        const firstSelected = a.layers.find((l) => selectedSet.has(l.id));
        const shouldBeVisible = firstSelected ? !firstSelected.visible : true;

        const newLayers = a.layers.map((l) => {
          if (selectedSet.has(l.id)) {
            return { ...l, visible: shouldBeVisible };
          }
          return l;
        });
        return { ...a, layers: newLayers };
      });
      return { artboards: newArtboards, selectedLayerIds: [] }; // deselect if hiding
    });
  },

  duplicateSelected: () => {
    const { selectedLayerIds, activeArtboardId } = get();
    if (selectedLayerIds.length === 0) {
      return;
    }
    get().saveToHistory?.();

    // Figma/Illustrator-style power-duplicate: if the current selection matches the
    // layers produced by an immediately preceding Alt+Drag or Ctrl/Cmd+D, repeat that
    // exact (dx, dy) step vector instead of falling back to (+20, +20).
    const stepDelta = getMatchingDuplicateStep(activeArtboardId, selectedLayerIds) || { dx: 20, dy: 20 };

    set((state) => {
      let newLayerIds: string[] = [];
      const artboards = state.artboards.map((a: Artboard) => {
        if (a.id !== activeArtboardId) {
          return a;
        }
        const { clonedLayers, clonedRootIds, sourceSubtreeIds } = cloneLayerSubtrees(
          a.layers,
          selectedLayerIds,
          stepDelta
        );
        if (clonedLayers.length === 0) {
          return a;
        }
        newLayerIds = clonedRootIds;
        const nextLayers = insertClonedLayers(a.layers, clonedLayers, sourceSubtreeIds);
        return { ...a, layers: applyAutoLayout(nextLayers) };
      });
      if (newLayerIds.length > 0) {
        recordDuplicateStep(activeArtboardId, newLayerIds, stepDelta.dx, stepDelta.dy);
      }
      return { artboards, selectedLayerIds: newLayerIds.length > 0 ? newLayerIds : state.selectedLayerIds };
    });
  },

  copyLayer: (id) => {
    const { artboards } = get();
    artboards.forEach((a: Artboard) => {
      const layer = a.layers.find((l) => l.id === id);
      if (layer) {
        const cloned = structuredClone(layer);
        set({ clipboardLayer: cloned });
        copyLayerToSystemClipboard(cloned).catch(() => {});
      }
    });
  },

  pasteLayer: (style = {}) => {
    const { clipboardLayer, activeArtboardId } = get();
    if (!clipboardLayer) {
      return;
    }
    get().saveToHistory?.();
    const newLayer = {
      ...clipboardLayer,
      id: generateLayerId(clipboardLayer.type),
      x: clipboardLayer.x + 20,
      y: clipboardLayer.y + 20,
      name: (clipboardLayer.name || 'Layer') + ' Copy',
      ...style,
    } as Layer;
    set((state) => ({
      artboards: state.artboards.map((a: Artboard) =>
        a.id === activeArtboardId ? { ...a, layers: applyAutoLayout([...a.layers, newLayer]) } : a
      ),
      selectedLayerIds: [newLayer.id],
    }));
  },

  autoNameLayer: async (id: string) => {
    const { artboards, updateLayer } = get();
    let layer: Layer | undefined;
    artboards.forEach((a: Artboard) => {
      const found = a.layers.find((l) => l.id === id);
      if (found) {
        layer = found;
      }
    });
    if (!layer) {
      return;
    }
    const description = `Type: ${layer.type}, Pos: ${layer.x},${layer.y}, Size: ${layer.width}x${layer.height}`;
    try {
      const geminiService = await import('../../../services/geminiService');
      const newName = await geminiService.generateLayerName(description);
      updateLayer(id, { name: newName });
    } catch (error) {
      log.error('Auto-naming failed', error, { layerId: id, description });
    }
  },
});
