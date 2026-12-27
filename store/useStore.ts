import { create } from 'zustand';
import { registerSelectedAiModelGetter, registerUserPlanGetter } from '../services/aiModelRegistry';
import { createUISlice, UISlice } from './slices/uiSlice';
import { createCanvasSlice, CanvasSlice } from './slices/canvasSlice';
import { createDrawingSlice, DrawingSlice } from './slices/drawingSlice';
import { createLayerSlice, LayerSlice } from './slices/layerSlice';
import { createProjectSlice, ProjectSlice } from './slices/projectSlice';
import { createHistorySlice, HistorySlice } from './slices/historySlice';
import { createAISlice, AISlice } from './slices/aiSlice';
import { createBrandSlice, BrandSlice } from './slices/brandSlice';
import { createAgentSlice } from './slices/agentSlice';
import { createUnifiedAISlice, UnifiedAISlice } from './slices/unifiedAiSlice';
import { createCollaborationSlice, CollaborationSlice } from './slices/collaborationSlice';
import { createIntentSlice, IntentSlice } from './slices/intentSlice';
import { DEFAULT_CANVAS_FILTERS, DEFAULT_CANVAS_SIZE } from './slices/canvasSlice';
import { DEFAULT_BRAND_KITS } from '../config/defaultBrandKits';
import { v4 as uuidv4 } from '../utils/uuid';
import type { Artboard, NavTab } from '../types';
import { collaborationService } from '../services/collaborationService';
import { storageService } from '../services/storageService';
import { ArtboardSyncEngine, mergeArtboardsThreeWay } from '../services/collaborationSync';

// Merged type for the full store state
export type StoreState = UISlice &
  CanvasSlice &
  DrawingSlice &
  LayerSlice &
  ProjectSlice &
  HistorySlice &
  AISlice &
  BrandSlice &
  UnifiedAISlice &
  CollaborationSlice &
  IntentSlice & {
    reset: () => void;
  };

// Combine all slices into a single store with full type safety
export const useStore = create<StoreState>()((set, get, store) => ({
  ...createUISlice(set, get, store),
  ...createCanvasSlice(set, get, store),
  ...createDrawingSlice(set, get, store),
  ...createLayerSlice(set, get, store),
  ...createProjectSlice(set, get, store),
  ...createHistorySlice(set, get, store),
  ...createAISlice(set, get, store),
  ...createBrandSlice(set, get, store),
  ...createUnifiedAISlice(set, get, createAgentSlice(set, get, store)),
  ...createCollaborationSlice(set, get, store),
  ...createIntentSlice(set, get, store),

  // Common action to reset the store completely
  reset: () => {
    get().stopAutoSave?.();
    get().cancelPendingSessionMirror?.();
    const existingUploads = get().uploads || [];
    for (const url of existingUploads) {
      if (typeof url === 'string' && url.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore invalid blob URL
        }
      }
    }
    set({
      // UI Slice
      activeTab: 'TEMPLATES' as NavTab,
      showGrid: false,
      showRulers: false,
      isCommandPaletteOpen: false,
      showFeedbackModal: false,
      showProfileModal: false,
      showShortcuts: false,
      showShareModal: false,
      zoom: 1,
      snapToGrid: false,
      snapToObjects: true,
      gridSize: 20,
      gridColor: '#7c3aed',
      gridStyle: 'lines',
      guides: [],
      fontPreview: null,
      customFonts: [],
      isCropMode: false,
      croppingLayerId: null,
      cropArea: { x: 0, y: 0, width: 0, height: 0 },
      showGoldenRatio: false,
      isEraserActive: false,
      isExpanding: false,
      isRemovingBg: false,
      toasts: [],
      comments: [],
      snapshots: [],
      tags: [],
      isPublished: false,
      favoriteProjects: [],
      isLassoMode: false,
      lassoPoints: [],
      showVersionDiff: false,

      // Canvas Slice
      canvasBackgroundColor: '#ffffff',
      canvasFilters: DEFAULT_CANVAS_FILTERS,
      canvasSize: DEFAULT_CANVAS_SIZE,
      isExporting: false,

      // Drawing Slice
      isPenMode: false,
      brushColor: '#000000',
      brushSize: 2,
      brushOpacity: 1,
      textureIntensity: 50,

      // Layer/Base Slice
      artboards: [],
      activeArtboardId: undefined,
      selectedLayerIds: [],
      clipboardLayer: null,
      editingPathId: null,

      // Project Slice
      projectId: uuidv4(),
      projectTitle: 'Untitled Design',
      isSaving: false,
      syncStatus: 'synced',
      lastSaved: null,
      hasUnsavedChanges: false,
      projects: [],

      // History Slice
      past: [],
      future: [],
      __batchDepth: 0,
      __hasPendingBatchChange: false,
      __lastStateSnapshot: null,

      // Brand Slice
      brandKits: DEFAULT_BRAND_KITS,
      activeBrandKitId: null,

      // Agent Slice
      agentStatus: 'idle',
      agentVariants: [],
      agentError: null,
      agentIntent: '',
      thinkingLog: [],

      // AI Assistant Slice
      isActive: false,
      isAnalyzing: false,
      currentCritique: undefined,
      conversationHistory: [],
      autoSuggest: true,

      // AI Slice
      uploads: [],
      prompt: '',
      isGenerating: false,

      // Collaboration & Review Slice
      onlineUsers: [],
      cursors: {},
      activeLayerByUser: {},
      remoteSelections: {},
      layerLocks: {},
      reviewComments: [],
      isCommentPinMode: false,
      pendingCommentPin: null,
      activeCommentId: null,
      activeShareSession: null,
      reviewApproval: null,
    });
  },
}));

export const useKreathiefStore = useStore;

registerSelectedAiModelGetter(() => useStore.getState().selectedAiModel);
registerUserPlanGetter(() => useStore.getState().user?.plan);

// ---------------------------------------------------------------------------
// Collaboration sync middleware (Stage 1 integrity bridge)
//
// Every local `artboards` mutation -- inspector edits, deletes, grouping, reordering, Auto Layout,
// undo/redo and AI Agent output -- is observed here at the store level, coalesced, diffed against
// the last synced baseline and broadcast as minimal per-artboard / per-layer ops. Remote ops are
// committed through the engine so they are never echoed back into the room.
// ---------------------------------------------------------------------------

function commitRemoteArtboards(artboards: Artboard[]): void {
  useStore.setState((state) => {
    const liveLayerIds = new Set<string>();
    for (const board of artboards) {
      for (const layer of board.layers || []) {
        liveLayerIds.add(layer.id);
      }
    }
    const selectedLayerIds = (state.selectedLayerIds || []).filter((id) => liveLayerIds.has(id));
    const activeStillExists = artboards.some((board) => board.id === state.activeArtboardId);
    return {
      artboards,
      ...(selectedLayerIds.length !== (state.selectedLayerIds || []).length ? { selectedLayerIds } : {}),
      ...(!activeStillExists && artboards.length > 0 ? { activeArtboardId: artboards[0]!.id } : {}),
    };
  });
}

export const collaborationSyncEngine = new ArtboardSyncEngine({
  getArtboards: () => useStore.getState().artboards || [],
  commitRemoteArtboards,
  isLive: () => collaborationService?.isLiveSyncReady?.(useStore.getState().projectId) === true,
  broadcast: (ops) => collaborationService?.broadcastSyncOps?.(ops),
});

useStore.subscribe((state, prev) => {
  if (state.artboards !== prev.artboards) {
    collaborationSyncEngine.notifyLocalChange();
  }
});

// Concurrent cloud saves are merged per layer instead of overwritten. When the merge pulled in
// another writer's changes, fold them into the open document (keeping edits made mid-save).
try {
  storageService?.onProjectMerged?.(({ projectId, sentArtboards, mergedArtboards }) => {
    const state = useStore.getState();
    if (state.projectId !== projectId) {
      return;
    }
    const next = mergeArtboardsThreeWay(sentArtboards, state.artboards || [], mergedArtboards);
    useStore.setState({ artboards: next });
  });
  storageService?.onSyncConflictResolved?.((cloudProject) => {
    const state = useStore.getState();
    if (state.projectId !== cloudProject.id) {
      return;
    }
    state.initializeProject(cloudProject);
  });
} catch {
  // Storage may be mocked without merge support in isolated tests
}

if (typeof window !== 'undefined' && (import.meta.env.DEV || import.meta.env.VITE_QA_BYPASS === 'true')) {
  (window as any).__KREATHIEF_STORE__ = useStore;
}
