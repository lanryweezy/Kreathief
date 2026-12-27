import { StateCreator } from 'zustand';
import { HistoryState, DesignSnapshot, Artboard } from '../../types';
import { storageService } from '../../services/storageService';
import { v4 as uuidv4 } from '../../utils/uuid';
import { analyticsService } from '../../services/analyticsService';
import { log } from '../../utils/log';
import { clearDuplicateStep } from '../../utils/layerClone';
import { areHistoryStatesEqual } from '../../utils/historyDiff';
import type { StoreState } from '../useStore';

export interface HistoryEntry {
  timestamp: number;
  type: 'snapshot';
  state: HistoryState; // Full state for reliable, instantaneous zero-drift undo/redo
  groupTag?: string;
}

export interface HistorySlice {
  past: HistoryEntry[];
  future: HistoryEntry[];
  __batchDepth: number;
  __hasPendingBatchChange: boolean;
  __batchPreSnapshot: HistoryState | null;
  __lastStateSnapshot: HistoryState | null;

  undo: () => void;
  redo: () => void;
  saveToHistory: () => void;
  captureGroupedSnapshot: (groupTag: string) => void;
  revertGroupedSnapshot: (groupTag: string) => boolean;
  beginBatch: () => void;
  endBatch: () => void;
  cancelPendingSessionMirror: () => void;
  fetchSnapshots: () => Promise<void>;
  createSnapshot: (name: string, thumbnail?: string) => Promise<void>;
  restoreSnapshot: (snapshotId: string) => Promise<void>;
  deleteSnapshot: (snapshotId: string) => Promise<void>;
}

const MAX_HISTORY = 50;

// Fast, memory-efficient layer cloning that preserves immutable string references (e.g. image URLs/pathData)
// while deep-cloning every mutable nested object and array across undo/redo snapshots.
export function cloneLayer(l: any): any {
  if (!l) {
    return l;
  }
  return {
    ...l,
    filters: l.filters ? { ...l.filters } : undefined,
    stroke: l.stroke && typeof l.stroke === 'object' ? { ...l.stroke } : l.stroke,
    shadow: l.shadow ? { ...l.shadow } : undefined,
    crop: l.crop ? { ...l.crop } : undefined,
    animation: l.animation ? { ...l.animation } : undefined,
    neonGlow: l.neonGlow ? { ...l.neonGlow } : undefined,
    stickerEffect: l.stickerEffect ? { ...l.stickerEffect } : undefined,
    surfaceEffect: l.surfaceEffect ? { ...l.surfaceEffect } : undefined,
    textStroke: l.textStroke ? { ...l.textStroke } : undefined,
    textShadow: l.textShadow ? { ...l.textShadow } : undefined,
    pathEffects: l.pathEffects ? { ...l.pathEffects } : undefined,
    gradient: l.gradient
      ? {
          ...l.gradient,
          colors: Array.isArray(l.gradient.colors) ? l.gradient.colors.map((c: any) => ({ ...c })) : l.gradient.colors,
          stops: Array.isArray(l.gradient.stops) ? l.gradient.stops.map((s: any) => ({ ...s })) : l.gradient.stops,
        }
      : undefined,
    fill:
      l.fill && typeof l.fill === 'object'
        ? {
            ...l.fill,
            stops: Array.isArray(l.fill.stops) ? l.fill.stops.map((s: any) => ({ ...s })) : l.fill.stops,
            colors: Array.isArray(l.fill.colors) ? l.fill.colors.map((c: any) => ({ ...c })) : l.fill.colors,
          }
        : l.fill,
    autoLayout: l.autoLayout
      ? {
          ...l.autoLayout,
          padding: l.autoLayout.padding ? { ...l.autoLayout.padding } : undefined,
        }
      : undefined,
    imageFill: l.imageFill ? { ...l.imageFill } : undefined,
    cornerRadiusPerCorner: l.cornerRadiusPerCorner ? { ...l.cornerRadiusPerCorner } : undefined,
    children: Array.isArray(l.children) ? [...l.children] : undefined,
    layerIds: Array.isArray(l.layerIds) ? [...l.layerIds] : undefined,
    colorTint: l.colorTint ? { ...l.colorTint } : undefined,
    inpaintNodes: Array.isArray(l.inpaintNodes) ? l.inpaintNodes.map((n: any) => ({ ...n })) : undefined,
    constraints: l.constraints ? { ...l.constraints } : undefined,
    effects: Array.isArray(l.effects)
      ? l.effects.map((e: any) => ({
          ...e,
          params: e?.params && typeof e.params === 'object' ? { ...e.params } : e?.params,
        }))
      : undefined,
    vectorPath: l.vectorPath
      ? {
          ...l.vectorPath,
          points: Array.isArray(l.vectorPath.points)
            ? l.vectorPath.points.map((p: any) => ({
                ...p,
                handleIn: p.handleIn ? { ...p.handleIn } : undefined,
                handleOut: p.handleOut ? { ...p.handleOut } : undefined,
              }))
            : [],
        }
      : undefined,
    interactions: Array.isArray(l.interactions) ? l.interactions.map((i: any) => ({ ...i })) : undefined,
  };
}

function cloneArtboards(artboards: Artboard[]): Artboard[] {
  if (!artboards) {
    return [];
  }
  return artboards.map((a: Artboard) => ({
    ...a,
    layers: a.layers ? a.layers.map(cloneLayer) : [],
  }));
}

function captureHistoryState(stateNow: StoreState): HistoryState {
  return {
    artboards: cloneArtboards(stateNow.artboards),
    activeArtboardId: stateNow.activeArtboardId,
    canvasBackgroundColor: stateNow.canvasBackgroundColor,
    canvasFilters: stateNow.canvasFilters ? { ...stateNow.canvasFilters } : (undefined as any),
    canvasSize: stateNow.canvasSize ? { ...stateNow.canvasSize } : undefined,
    selectedLayerIds: [...(stateNow.selectedLayerIds || [])],
    creativeBriefMemory: (stateNow as any).creativeBriefMemory || null,
    unifiedTimeline: Array.isArray((stateNow as any).unifiedTimeline)
      ? (stateNow as any).unifiedTimeline.slice(-150)
      : [],
    agentBrief: (stateNow as any).agentBrief || null,
  } as any;
}

export const createHistorySlice: StateCreator<StoreState, [], [], HistorySlice> = (set, get) => {
  let lastSavedTimestamp = 0;
  let mirrorTimer: ReturnType<typeof setTimeout> | null = null;
  const DEBOUNCE_MS = process.env.NODE_ENV === 'test' ? 0 : 250;
  const MIRROR_DEBOUNCE_MS = process.env.NODE_ENV === 'test' ? 0 : 2000;

  // Shared session-mirror scheduler so saveToHistory, endBatch, undo, redo, and revertGroupedSnapshot
  // never race with stale timers and always persist current state + past/future stacks to IndexedDB.
  const syncSessionMirror = (immediate: boolean = false, explicitState?: HistoryState) => {
    const flushMirror = () => {
      const stateNow = get();
      const { projectId, past, future } = stateNow;
      if (!projectId) {
        return;
      }
      const snapshotToPersist = explicitState || captureHistoryState(stateNow);
      const currentName =
        (stateNow as any).projectTitle || (stateNow as any).currentProjectName || (stateNow as any).projectName;
      storageService
        .saveSessionMirror(projectId, snapshotToPersist, past, future, currentName)
        .catch((err) => log.error('[Resilience] Session mirror failed', err, { projectId }));
    };

    if (mirrorTimer) {
      clearTimeout(mirrorTimer);
      mirrorTimer = null;
    }

    if (immediate || MIRROR_DEBOUNCE_MS === 0) {
      flushMirror();
      return;
    }

    mirrorTimer = setTimeout(() => {
      mirrorTimer = null;
      flushMirror();
    }, MIRROR_DEBOUNCE_MS);
  };

  return {
    past: [],
    future: [],
    __batchDepth: 0,
    __hasPendingBatchChange: false,
    __batchPreSnapshot: null,
    __lastStateSnapshot: null,

    saveToHistory: () => {
      // If batching, mark pending change and exit without creating intermediate snapshots
      if (get().__batchDepth > 0) {
        set({ __hasPendingBatchChange: true });
        return;
      }
      const now = Date.now();
      if (now - lastSavedTimestamp < DEBOUNCE_MS) {
        return;
      }
      lastSavedTimestamp = now;

      const currentState = captureHistoryState(get());

      set((state: any) => {
        const lastEntry = state.past[state.past.length - 1];
        if (lastEntry && areHistoryStatesEqual(lastEntry.state, currentState)) {
          return state;
        }
        const entry: HistoryEntry = { timestamp: now, type: 'snapshot', state: currentState };
        const newPast = state.past.length >= MAX_HISTORY ? [...state.past.slice(1), entry] : [...state.past, entry];
        return { past: newPast, future: [], __lastStateSnapshot: currentState, hasUnsavedChanges: true };
      });

      syncSessionMirror(false);
    },

    beginBatch: () => {
      const currentDepth = get().__batchDepth || 0;
      if (currentDepth === 0) {
        // Capture exact pre-mutation state once at outermost batch entry
        const preSnapshot = captureHistoryState(get());
        set({
          __batchDepth: 1,
          __hasPendingBatchChange: false,
          __batchPreSnapshot: preSnapshot,
        });
      } else {
        set({ __batchDepth: currentDepth + 1 });
      }
    },

    captureGroupedSnapshot: (groupTag: string) => {
      if (!groupTag) {
        return;
      }
      const stateNow = get();
      if (stateNow.past.some((entry) => entry.groupTag === groupTag)) {
        return;
      }
      const snapshotState = captureHistoryState(stateNow);
      const entry: HistoryEntry = {
        timestamp: Date.now(),
        type: 'snapshot',
        state: snapshotState,
        groupTag,
      };
      set((state: any) => ({
        past: state.past.length >= MAX_HISTORY ? [...state.past.slice(1), entry] : [...state.past, entry],
        future: [],
        __lastStateSnapshot: snapshotState,
        hasUnsavedChanges: true,
      }));
    },

    revertGroupedSnapshot: (groupTag: string) => {
      if (!groupTag) {
        return false;
      }
      const stateNow = get();
      let targetIdx = -1;
      for (let i = stateNow.past.length - 1; i >= 0; i--) {
        if (stateNow.past[i].groupTag === groupTag) {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx === -1) {
        return false;
      }

      const currentFullState = captureHistoryState(stateNow);
      const targetState: HistoryState = structuredClone(stateNow.past[targetIdx].state);
      const remainingPast = stateNow.past.slice(0, targetIdx);

      set({
        ...targetState,
        past: remainingPast,
        future: [
          { timestamp: Date.now(), type: 'snapshot' as const, state: currentFullState },
          ...stateNow.future,
        ].slice(0, MAX_HISTORY),
        __lastStateSnapshot: targetState,
        hasUnsavedChanges: true,
      });
      syncSessionMirror(true, targetState);
      stateNow.addToast?.('Reverted A2UI card changes.', 'info');
      return true;
    },

    endBatch: () => {
      const stateNow = get();
      const depth = Math.max(0, (stateNow.__batchDepth || 0) - 1);
      if (depth > 0) {
        set({ __batchDepth: depth });
        return;
      }

      const preSnapshot = stateNow.__batchPreSnapshot;
      const currentState = captureHistoryState(stateNow);
      const didMutate = Boolean(preSnapshot && !areHistoryStatesEqual(preSnapshot, currentState));

      if (!didMutate || !preSnapshot) {
        set({
          __batchDepth: 0,
          __hasPendingBatchChange: false,
          __batchPreSnapshot: null,
        });
        return;
      }

      const now = Date.now();
      set((state: any) => {
        const lastEntry = state.past[state.past.length - 1];
        const isDuplicateTop = Boolean(lastEntry && areHistoryStatesEqual(lastEntry.state, preSnapshot));
        const entry: HistoryEntry = { timestamp: now, type: 'snapshot', state: preSnapshot };
        const newPast = isDuplicateTop
          ? state.past
          : state.past.length >= MAX_HISTORY
            ? [...state.past.slice(1), entry]
            : [...state.past, entry];
        return {
          past: newPast,
          future: [],
          __batchDepth: 0,
          __hasPendingBatchChange: false,
          __batchPreSnapshot: null,
          __lastStateSnapshot: currentState,
          hasUnsavedChanges: true,
        };
      });

      syncSessionMirror(false, currentState);
    },

    undo: () => {
      clearDuplicateStep();
      const stateNow = get();
      const { past } = stateNow;
      if (past.length === 0) {
        return;
      }

      const currentFullState = captureHistoryState(stateNow);
      const lastEntry = past[past.length - 1]!;
      const newPast = past.slice(0, -1);

      const topMatchesCurrent = newPast.length > 0 && areHistoryStatesEqual(lastEntry.state, currentFullState);

      const targetState: HistoryState = structuredClone(
        topMatchesCurrent ? newPast[newPast.length - 1]!.state : lastEntry.state
      );
      const remainingPast = topMatchesCurrent ? newPast.slice(0, -1) : newPast;

      set({
        ...targetState,
        past: remainingPast,
        future: [{ timestamp: Date.now(), type: 'snapshot' as const, state: currentFullState }, ...get().future].slice(
          0,
          MAX_HISTORY
        ),
        __lastStateSnapshot: targetState,
        hasUnsavedChanges: true,
      });

      // Immediately persist undone state + updated stacks to IndexedDB so refresh never reverts Undo
      syncSessionMirror(true, targetState);
      get().addToast?.('Action Undone', 'info');
    },

    redo: () => {
      clearDuplicateStep();
      const stateNow = get();
      const { future } = stateNow;
      if (future.length === 0) {
        return;
      }

      const currentFullState = captureHistoryState(stateNow);
      const nextEntry = future[0]!;
      const newFuture = future.slice(1);
      const targetState: HistoryState = structuredClone(nextEntry.state);

      set({
        ...targetState,
        past: [...get().past, { timestamp: Date.now(), type: 'snapshot' as const, state: currentFullState }].slice(
          -MAX_HISTORY
        ),
        future: newFuture,
        __lastStateSnapshot: targetState,
        hasUnsavedChanges: true,
      });

      // Immediately persist redone state + updated stacks to IndexedDB so refresh never reverts Redo
      syncSessionMirror(true, targetState);
      get().addToast?.('Action Redone', 'info');
    },

    fetchSnapshots: async () => {
      const { projectId } = get();
      if (!projectId) {
        return;
      }
      const snapshots = await storageService.getSnapshots(projectId);
      set({ snapshots });
    },

    createSnapshot: async (name, thumbnail) => {
      const { projectId, artboards, activeArtboardId, canvasBackgroundColor, canvasFilters, canvasSize } = get();
      if (!projectId) {
        return;
      }

      const snapshot: DesignSnapshot = {
        id: uuidv4(),
        projectId,
        name,
        timestamp: Date.now(),
        state: {
          artboards: cloneArtboards(artboards),
          activeArtboardId,
          canvasBackgroundColor,
          canvasFilters: { ...canvasFilters },
          canvasSize: canvasSize ? { ...canvasSize } : undefined,
        },
        thumbnail,
      };

      await storageService.saveSnapshot(snapshot);
      set((state: any) => ({ snapshots: [snapshot, ...state.snapshots] }));
      analyticsService.track('export_design', { method: 'snapshot', name });
    },

    restoreSnapshot: async (snapshotId) => {
      const { snapshots } = get();
      const snapshot = snapshots.find((s: DesignSnapshot) => s.id === snapshotId);
      if (!snapshot) {
        return;
      }

      get().saveToHistory();

      set({
        artboards: cloneArtboards(snapshot.state.artboards),
        activeArtboardId: snapshot.state.activeArtboardId,
        canvasBackgroundColor: snapshot.state.canvasBackgroundColor,
        canvasFilters: snapshot.state.canvasFilters || {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          sepia: 0,
          grayscale: 0,
          blur: 0,
          opacity: 1,
          vignette: 0,
          hueRotate: 0,
        },
        canvasSize: snapshot.state.canvasSize || { width: 1080, height: 1080 },
        selectedLayerIds: [],
      });
      syncSessionMirror(true);
      analyticsService.track('apply_template', { method: 'snapshot', id: snapshotId });
    },

    deleteSnapshot: async (snapshotId) => {
      await storageService.deleteSnapshot(snapshotId);
      set((state: any) => ({ snapshots: state.snapshots.filter((s: DesignSnapshot) => s.id !== snapshotId) }));
    },

    cancelPendingSessionMirror: () => {
      if (mirrorTimer) {
        clearTimeout(mirrorTimer);
        mirrorTimer = null;
      }
    },
  };
};
