import { StateCreator } from 'zustand';
import { HistoryState, DesignSnapshot, Artboard } from '../../types';
import { storageService } from '../../services/storageService';
import { v4 as uuidv4 } from 'uuid';
import { analyticsService } from '../../services/analyticsService';
import { log } from '../../utils/log';
import { clearDuplicateStep } from '../../utils/layerClone';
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
  __lastStateSnapshot: HistoryState | null;

  undo: () => void;
  redo: () => void;
  saveToHistory: () => void;
  captureGroupedSnapshot: (groupTag: string) => void;
  revertGroupedSnapshot: (groupTag: string) => boolean;
  beginBatch: () => void;
  endBatch: () => void;
  fetchSnapshots: () => Promise<void>;
  createSnapshot: (name: string, thumbnail?: string) => Promise<void>;
  restoreSnapshot: (snapshotId: string) => Promise<void>;
  deleteSnapshot: (snapshotId: string) => Promise<void>;
}

// Fast, memory-efficient layer cloning that preserves immutable string references (e.g. image URLs/pathData)
// to eliminate GC thrashing and memory bloat across undo/redo stacks.
function cloneLayer(l: any): any {
  if (!l) {
    return l;
  }
  return {
    ...l,
    filters: l.filters ? { ...l.filters } : undefined,
    stroke: l.stroke ? { ...l.stroke } : undefined,
    shadow: l.shadow ? { ...l.shadow } : undefined,
    crop: l.crop ? { ...l.crop } : undefined,
    animation: l.animation ? { ...l.animation } : undefined,
    neonGlow: l.neonGlow ? { ...l.neonGlow } : undefined,
    stickerEffect: l.stickerEffect ? { ...l.stickerEffect } : undefined,
    surfaceEffect: l.surfaceEffect ? { ...l.surfaceEffect } : undefined,
    textStroke: l.textStroke ? { ...l.textStroke } : undefined,
    textShadow: l.textShadow ? { ...l.textShadow } : undefined,
    pathEffects: l.pathEffects ? { ...l.pathEffects } : undefined,
    interactions: l.interactions ? [...l.interactions] : undefined,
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

export const createHistorySlice: StateCreator<StoreState, [], [], HistorySlice> = (set, get) => ({
  past: [],
  future: [],
  __batchDepth: 0,
  __hasPendingBatchChange: false,
  __lastStateSnapshot: null,

  saveToHistory: (() => {
    let lastSavedTimestamp = 0;
    let mirrorTimer: ReturnType<typeof setTimeout> | null = null;
    const DEBOUNCE_MS = process.env.NODE_ENV === 'test' ? 0 : 250;
    const MIRROR_DEBOUNCE_MS = process.env.NODE_ENV === 'test' ? 0 : 2000;
    const MAX_HISTORY = 50;
    const SNAPSHOT_INTERVAL = 10;

    return () => {
      // If batching, mark pending change and exit
      if (get().__batchDepth > 0) {
        set({ __hasPendingBatchChange: true });
        return;
      }
      const now = Date.now();
      if (now - lastSavedTimestamp < DEBOUNCE_MS) {
        return;
      }
      lastSavedTimestamp = now;

      const stateNow = get();
      const currentState: HistoryState = {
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

      set((state: any) => {
        const lastEntry = state.past[state.past.length - 1];
        if (
          lastEntry &&
          lastEntry.state.activeArtboardId === currentState.activeArtboardId &&
          lastEntry.state.canvasBackgroundColor === currentState.canvasBackgroundColor &&
          JSON.stringify(lastEntry.state.artboards) === JSON.stringify(currentState.artboards)
        ) {
          return state;
        }
        const entry: HistoryEntry = { timestamp: now, type: 'snapshot', state: currentState };
        const newPast = state.past.length >= MAX_HISTORY ? [...state.past.slice(1), entry] : [...state.past, entry];
        return { past: newPast, future: [], __lastStateSnapshot: currentState, hasUnsavedChanges: true };
      });

      // Mirror to IndexedDB outside the set() updater (updaters must stay pure),
      // including the updated undo/redo stacks so they survive reloads.
      const flushMirror = () => {
        const { projectId, past, future } = get();
        const currentName =
          (get() as any).projectTitle || (get() as any).currentProjectName || (get() as any).projectName;
        if (projectId) {
          storageService
            .saveSessionMirror(projectId, currentState, past, future, currentName)
            .catch((err) => log.error('[Resilience] Session mirror failed', err, { projectId }));
        }
      };
      if (MIRROR_DEBOUNCE_MS === 0) {
        flushMirror();
      } else {
        if (mirrorTimer) {
          clearTimeout(mirrorTimer);
        }
        mirrorTimer = setTimeout(() => {
          mirrorTimer = null;
          flushMirror();
        }, MIRROR_DEBOUNCE_MS);
      }
    };
  })(),

  beginBatch: () => {
    const depth = (get().__batchDepth || 0) + 1;
    set({ __batchDepth: depth });
  },

  captureGroupedSnapshot: (groupTag: string) => {
    if (!groupTag) {
      return;
    }
    const stateNow = get();
    if (stateNow.past.some((entry) => entry.groupTag === groupTag)) {
      return;
    }
    const snapshotState: HistoryState = {
      artboards: cloneArtboards(stateNow.artboards),
      activeArtboardId: stateNow.activeArtboardId,
      canvasBackgroundColor: stateNow.canvasBackgroundColor,
      canvasFilters: stateNow.canvasFilters ? { ...stateNow.canvasFilters } : (undefined as any),
      canvasSize: stateNow.canvasSize ? { ...stateNow.canvasSize } : undefined,
      selectedLayerIds: [...(stateNow.selectedLayerIds || [])],
    };
    const MAX_HISTORY = 50;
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

    const currentFullState: HistoryState = {
      artboards: cloneArtboards(stateNow.artboards),
      activeArtboardId: stateNow.activeArtboardId,
      canvasBackgroundColor: stateNow.canvasBackgroundColor,
      canvasFilters: stateNow.canvasFilters ? { ...stateNow.canvasFilters } : (undefined as any),
      canvasSize: stateNow.canvasSize ? { ...stateNow.canvasSize } : undefined,
      selectedLayerIds: [...(stateNow.selectedLayerIds || [])],
    };

    const targetState: HistoryState = structuredClone(stateNow.past[targetIdx].state);
    const remainingPast = stateNow.past.slice(0, targetIdx);

    set({
      ...targetState,
      past: remainingPast,
      future: [{ timestamp: Date.now(), type: 'snapshot' as const, state: currentFullState }, ...stateNow.future].slice(
        0,
        50
      ),
      __lastStateSnapshot: targetState,
      hasUnsavedChanges: true,
    });
    stateNow.addToast?.('Reverted A2UI card changes.', 'info');
    return true;
  },

  endBatch: () => {
    const depth = Math.max(0, (get().__batchDepth || 0) - 1);
    const hadPending = get().__hasPendingBatchChange;
    set({ __batchDepth: depth });
    if (depth === 0 && hadPending) {
      const now = Date.now();
      set((state: any) => {
        const currentState: HistoryState = {
          artboards: cloneArtboards(state.artboards),
          activeArtboardId: state.activeArtboardId,
          canvasBackgroundColor: state.canvasBackgroundColor,
          canvasFilters: state.canvasFilters
            ? state.canvasFilters
              ? { ...state.canvasFilters }
              : (undefined as any)
            : (undefined as any),
          canvasSize: state.canvasSize ? (state.canvasSize ? { ...state.canvasSize } : undefined) : undefined,
          selectedLayerIds: [...(state.selectedLayerIds || [])],
        };
        const entry: HistoryEntry = { timestamp: now, type: 'snapshot', state: currentState };
        const MAX_HISTORY = 50;
        const newPast = state.past.length >= MAX_HISTORY ? [...state.past.slice(1), entry] : [...state.past, entry];
        return { past: newPast, future: [], __hasPendingBatchChange: false, __lastStateSnapshot: currentState };
      });
    }
  },

  undo: () => {
    clearDuplicateStep();
    const { past, artboards, activeArtboardId, canvasBackgroundColor, canvasFilters, canvasSize, selectedLayerIds } =
      get();
    if (past.length === 0) {
      return;
    }

    const currentFullState: HistoryState = {
      artboards: cloneArtboards(artboards),
      activeArtboardId,
      canvasBackgroundColor,
      canvasFilters: (canvasFilters ? (canvasFilters ? { ...canvasFilters } : (undefined as any)) : undefined) as any,
      canvasSize: canvasSize ? (canvasSize ? { ...canvasSize } : undefined) : undefined,
      selectedLayerIds: [...(selectedLayerIds || [])],
    };

    const lastEntry = past[past.length - 1];
    const newPast = past.slice(0, -1);

    const topMatchesCurrent =
      newPast.length > 0 &&
      JSON.stringify(lastEntry.state.artboards) === JSON.stringify(currentFullState.artboards) &&
      lastEntry.state.canvasBackgroundColor === currentFullState.canvasBackgroundColor &&
      lastEntry.state.activeArtboardId === currentFullState.activeArtboardId;

    const targetState: HistoryState = structuredClone(
      topMatchesCurrent ? newPast[newPast.length - 1].state : lastEntry.state
    );
    const remainingPast = topMatchesCurrent ? newPast.slice(0, -1) : newPast;

    set({
      ...targetState,
      past: remainingPast,
      future: [{ timestamp: Date.now(), type: 'snapshot' as const, state: currentFullState }, ...get().future].slice(
        0,
        50
      ),
      __lastStateSnapshot: targetState,
    });
    get().addToast?.('Action Undone', 'info');
  },

  redo: () => {
    const { future, artboards, activeArtboardId, canvasBackgroundColor, canvasFilters, canvasSize, selectedLayerIds } =
      get();
    if (future.length === 0) {
      return;
    }

    const currentFullState: HistoryState = {
      artboards: cloneArtboards(artboards),
      activeArtboardId,
      canvasBackgroundColor,
      canvasFilters: canvasFilters ? { ...canvasFilters } : (undefined as any),
      canvasSize: canvasSize ? { ...canvasSize } : undefined,
      selectedLayerIds: [...(selectedLayerIds || [])],
    };

    const nextEntry = future[0];
    const newFuture = future.slice(1);

    const targetState: HistoryState = structuredClone(nextEntry.state);

    set({
      ...targetState,
      past: [...get().past, { timestamp: Date.now(), type: 'snapshot' as const, state: currentFullState }],
      future: newFuture,
      __lastStateSnapshot: targetState,
    });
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
    analyticsService.track('apply_template', { method: 'snapshot', id: snapshotId });
  },

  deleteSnapshot: async (snapshotId) => {
    await storageService.deleteSnapshot(snapshotId);
    set((state: any) => ({ snapshots: state.snapshots.filter((s: DesignSnapshot) => s.id !== snapshotId) }));
  },
});
