import { StateCreator } from 'zustand';
import { loadPersistedUserSettings } from '../../services/profileService';
import type { StoreState } from '../useStore';
import { NavTab, AppMode, DesignComment, Toast, ToastType, ImageLayer, GeneratedImage, GuideLine } from '../../types';
import { v4 as uuidv4 } from '../../utils/uuid';
import { storageService } from '../../services/storageService';
import { DEFAULT_MODEL } from '../../config/aiModels';
import { computeRotatedAppliedCropGeometry } from '../../utils/cropGeometry';

export interface UISlice {
  activeTab: NavTab;
  mode: AppMode;
  isProcessing: boolean;
  isExporting: boolean;
  isRemovingBg: boolean;
  isExpanding: boolean;
  isEraserActive: boolean;
  isShapeBuilderActive: boolean;
  zoom: number;
  showGrid: boolean;
  showRulers: boolean;
  snapToGrid: boolean;
  snapToObjects: boolean;
  gridSize: number;
  gridColor: string;
  gridStyle: 'lines' | 'dots';
  guides: GuideLine[];
  showShortcuts: boolean;
  fontPreview: string | null;
  customFonts: string[];
  uploads: string[];
  history: GeneratedImage[];
  showShareModal: boolean;
  showReviewPanel: boolean;
  showFeedbackModal: boolean;
  showProfileModal: boolean;
  showPricingModal: boolean;
  credits: number;
  comments: DesignComment[];
  isCropMode: boolean;
  croppingLayerId: string | null;
  cropArea: { x: number; y: number; width: number; height: number };
  cropAspectRatio: number | null;
  maskCropLayerId: string | null;
  cmykSoftProof: boolean;
  isLassoMode: boolean;
  lassoPoints: { x: number; y: number }[];
  refineBrushMode: 'none' | 'erase' | 'restore';
  refineBrushSize: number;
  refineBrushHardness: number;
  refineBrushOpacity: number;
  showGoldenRatio: boolean;
  favoriteTemplates: string[];
  favoriteProjects: string[];
  toasts: Toast[];
  snapshots: any[];
  tags: string[];
  isPublished: boolean;
  isCommandPaletteOpen: boolean;
  showAIOverlay: boolean;
  aiOverlayTab: 'generate' | 'assistant' | 'chat';
  showVersionDiff: boolean;
  versionDiffSnapshotId: string | null;
  user: any | null;
  isSmartMaskMode?: boolean;
  hoveredMaskBoundary?: any;
  aspectLocked?: boolean;
  hoveredLayerId?: string | null;
  selectedAiModel: string;

  // Motion Timeline & Full-Artboard 60fps Playback State
  motionIsPlaying: boolean;
  motionCurrentTime: number;
  motionDuration: number;
  motionLoop: boolean;
  motionPlaybackRate: number;
  showMotionTimeline: boolean;

  setMotionIsPlaying: (playing: boolean) => void;
  setMotionCurrentTime: (timeSec: number) => void;
  setMotionDuration: (durationSec: number) => void;
  setMotionLoop: (loop: boolean) => void;
  setMotionPlaybackRate: (rate: number) => void;
  setShowMotionTimeline: (show: boolean) => void;
  playMotionFromStart: (durationSec?: number) => void;

  setHoveredLayerId?: (id: string | null) => void;

  setIsSmartMaskMode?: (isSmartMaskMode: boolean) => void;
  setHoveredMaskBoundary?: (boundary: any) => void;
  setAspectLocked?: (locked: boolean) => void;
  setMaskCropLayerId: (id: string | null) => void;
  setCmykSoftProof: (enabled: boolean) => void;

  setActiveTab: (tab: NavTab) => void;
  setMode: (mode: AppMode) => void;
  setUser: (user: any | null) => void;
  setIsProcessing: (isProcessing: boolean) => void;
  setIsExporting: (isExporting: boolean) => void;
  setCommandPaletteOpen: (isOpen: boolean) => void;
  setShowAIOverlay: (show: boolean, tab?: 'generate' | 'assistant' | 'chat') => void;
  setAIOverlayTab: (tab: 'generate' | 'assistant' | 'chat') => void;
  setHistory: (history: GeneratedImage[] | ((prev: GeneratedImage[]) => GeneratedImage[])) => void;
  clearHistory: () => void;
  handleFileUpload: (files: File[]) => void;
  deleteUpload: (index: number) => void;
  setIsShapeBuilderActive: (active: boolean) => void;
  setZoom: (zoom: number | ((prev: number) => number)) => void;
  resetZoom: () => void;
  setShowGrid: (show: boolean) => void;
  setShowRulers: (show: boolean) => void;
  setSnapToGrid: (snap: boolean) => void;
  setSnapToObjects: (snap: boolean) => void;
  setGridSize: (size: number) => void;
  setGridColor: (color: string) => void;
  setGridStyle: (style: 'lines' | 'dots') => void;
  addGuide: (type: 'horizontal' | 'vertical', position: number) => void;
  removeGuide: (idOrIndex: string | number) => void;
  updateGuide: (id: string, position: number) => void;
  clearGuides: () => void;
  setShowShortcuts: (show: boolean) => void;
  setShowShareModal: (show: boolean) => void;
  setShowReviewPanel: (show: boolean) => void;
  setShowFeedbackModal: (show: boolean) => void;
  setShowProfileModal: (show: boolean) => void;
  setShowPricingModal: (show: boolean) => void;
  setCredits: (credits: number) => void;
  deductCredit: (amount?: number) => boolean;
  syncCreditsFromServer: () => Promise<void>;
  setShowVersionDiff: (show: boolean, snapshotId?: string | null) => void;
  setPreviewFontFamily: (font: string | null) => void;
  addCustomFont: (font: string) => void;
  setShowGoldenRatio: (show: boolean) => void;
  setTags: (tags: string[]) => void;
  addTag: (tag: string) => void;
  removeTag: (tag: string) => void;
  setIsPublished: (isPublished: boolean) => void;
  addToast: (
    message: string,
    type?: ToastType,
    action?: { label: string; onClick: () => void },
    details?: string
  ) => void;
  removeToast: (id: string) => void;
  onCrop: (id: string) => Promise<void>;
  setIsCropMode: (active: boolean) => void;
  setCropArea: (area: { x: number; y: number; width: number; height: number }) => void;
  applyCrop: () => Promise<void>;
  cancelCrop: () => void;
  setCropAspectRatio: (ratio: number | null) => void;
  setIsLassoMode: (active: boolean) => void;
  setLassoPoints: (points: { x: number; y: number }[]) => void;
  applyLasso: () => Promise<void>;
  cancelLasso: () => void;
  doneLasso: () => void;
  setRefineBrushMode: (mode: 'none' | 'erase' | 'restore') => void;
  setRefineBrushSize: (size: number) => void;
  setRefineBrushHardness: (hardness: number) => void;
  setRefineBrushOpacity: (opacity: number) => void;
  fetchComments: () => Promise<void>;
  addComment: (text: string, user: any) => Promise<void>;
  toggleFavoriteTemplate: (id: string) => void;
  toggleFavoriteProject: (id: string) => void;
  setSelectedAiModel: (model: string) => void;
}

export const createUISlice: StateCreator<StoreState, [], [], UISlice> = (set, get) => ({
  activeTab: NavTab.TEMPLATES,
  mode: AppMode.GENERATE,
  hoveredLayerId: null,
  setHoveredLayerId: (id) => set({ hoveredLayerId: id }),
  isProcessing: false,
  isExporting: false,
  isRemovingBg: false,
  isExpanding: false,
  isEraserActive: false,
  isShapeBuilderActive: false,
  zoom: 0.5,
  showGrid: false,
  showRulers: false,
  snapToGrid: true,
  snapToObjects: true,
  gridSize: 20,
  gridColor: '#7c3aed',
  gridStyle: 'lines',
  guides: [],
  showShortcuts: false,
  fontPreview: null,
  customFonts: [],
  uploads: [],
  history: [],
  showShareModal: false,
  showReviewPanel: false,
  showFeedbackModal: false,
  showProfileModal: false,
  showPricingModal: false,
  credits: typeof window !== 'undefined' ? parseInt(localStorage.getItem('kreathief_credits') || '50', 10) : 50,
  comments: [],
  snapshots: [],
  tags: [],
  isPublished: false,
  showGoldenRatio: false,
  toasts: [],
  selectedAiModel: DEFAULT_MODEL,
  isCropMode: false,
  croppingLayerId: null,
  cropArea: { x: 0, y: 0, width: 0, height: 0 },
  cropAspectRatio: null,
  maskCropLayerId: null,
  cmykSoftProof: false,
  isLassoMode: false,
  lassoPoints: [],
  refineBrushMode: 'none',
  refineBrushSize: 30,
  refineBrushHardness: 80,
  refineBrushOpacity: 100,
  isCommandPaletteOpen: false,
  showAIOverlay: false,
  aiOverlayTab: 'generate' as const,
  showVersionDiff: false,
  versionDiffSnapshotId: null,
  user: null,
  isSmartMaskMode: false,
  hoveredMaskBoundary: null,
  aspectLocked: false,
  favoriteTemplates: [],
  favoriteProjects: [],

  motionIsPlaying: false,
  motionCurrentTime: 0,
  motionDuration: 5,
  motionLoop: true,
  motionPlaybackRate: 1,
  showMotionTimeline: false,

  setMotionIsPlaying: (motionIsPlaying) => set({ motionIsPlaying }),
  setMotionCurrentTime: (motionCurrentTime) => set({ motionCurrentTime: Math.max(0, motionCurrentTime) }),
  setMotionDuration: (motionDuration) =>
    set((state) => {
      const clamped = Math.max(1, Math.min(30, motionDuration));
      return {
        motionDuration: clamped,
        motionCurrentTime: Math.min(state.motionCurrentTime, clamped),
      };
    }),
  setMotionLoop: (motionLoop) => set({ motionLoop }),
  setMotionPlaybackRate: (motionPlaybackRate) => set({ motionPlaybackRate }),
  setShowMotionTimeline: (showMotionTimeline) =>
    set((state) => ({
      showMotionTimeline,
      ...(showMotionTimeline ? {} : { motionIsPlaying: false, motionCurrentTime: 0 }),
    })),
  playMotionFromStart: (durationSec) =>
    set((state) => ({
      showMotionTimeline: true,
      motionDuration: durationSec ? Math.max(2, Math.min(30, durationSec)) : state.motionDuration,
      motionCurrentTime: 0,
      motionIsPlaying: true,
    })),

  setIsSmartMaskMode: (isSmartMaskMode) => set({ isSmartMaskMode }),
  setHoveredMaskBoundary: (hoveredMaskBoundary) => set({ hoveredMaskBoundary }),
  setAspectLocked: (aspectLocked) => set({ aspectLocked }),
  setMaskCropLayerId: (maskCropLayerId) => set({ maskCropLayerId }),
  setCmykSoftProof: (cmykSoftProof) => set({ cmykSoftProof }),
  setUser: (user) => {
    const hydratedUser = (() => {
      if (!user || !user.id) {
        return user;
      }
      const persisted = loadPersistedUserSettings(user.id);
      if (!persisted) {
        return user;
      }
      return {
        ...user,
        role: user.role ?? persisted.role,
        bio: user.bio ?? persisted.bio,
        website: user.website ?? persisted.website,
        location: user.location ?? persisted.location,
        socials: {
          ...(persisted.socials || {}),
          ...(user.socials || {}),
        },
        preferences: {
          ...(persisted.preferences || {}),
          ...(user.preferences || {}),
        },
      };
    })();

    if (hydratedUser && hydratedUser.credits !== undefined) {
      set({ user: hydratedUser, credits: hydratedUser.credits });
    } else if (
      hydratedUser &&
      !hydratedUser.isGuest &&
      hydratedUser.id !== 'guest' &&
      !String(hydratedUser.id).startsWith('guest_') &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(hydratedUser.id))
    ) {
      set({ user: hydratedUser });
      import('../../lib/supabase/client')
        .then(({ db }) => {
          (db as any)
            .from('user_subscriptions')
            .select('ai_credits_balance')
            .eq('user_id', hydratedUser.id)
            .maybeSingle()
            .then(({ data }: any) => {
              if (data && data.ai_credits_balance !== undefined) {
                set({ credits: data.ai_credits_balance });
                try {
                  localStorage.setItem('kreathief_credits', String(data.ai_credits_balance));
                } catch {}
              }
            });
        })
        .catch(() => {});
    } else {
      set({ user: hydratedUser });
    }
  },
  setCommandPaletteOpen: (isCommandPaletteOpen) => set({ isCommandPaletteOpen }),
  setShowAIOverlay: (show, tab) => set(tab ? { showAIOverlay: show, aiOverlayTab: tab } : { showAIOverlay: show }),
  setAIOverlayTab: (aiOverlayTab) => set({ aiOverlayTab }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setMode: (mode) => set({ mode }),
  setIsProcessing: (isProcessing) => set({ isProcessing }),
  setIsExporting: (isExporting) => set({ isExporting }),
  setHistory: (input) =>
    set((state) => ({
      history: typeof input === 'function' ? input(state.history) : input,
    })),
  clearHistory: () => set({ history: [] }),
  handleFileUpload: async (files) => {
    const { compressImage } = await import('../../utils/imageOptimizer');
    const compressed = await Promise.all(
      files.map(async (file) => {
        if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') {
          return URL.createObjectURL(file);
        }
        try {
          const blob = await compressImage(file, 1920, 0.8);
          return URL.createObjectURL(blob);
        } catch {
          return URL.createObjectURL(file);
        }
      })
    );
    set((state) => ({ uploads: [...state.uploads, ...compressed] }));
  },
  deleteUpload: (index) =>
    set((state) => {
      const url = state.uploads[index];
      // Only revoke the blob URL if no layer still uses it as its image source —
      // revoking a live src instantly blanks that image on the canvas.
      if (url?.startsWith('blob:')) {
        const inUse = (state.artboards || []).some((a: any) => (a.layers || []).some((l: any) => l.src === url));
        if (!inUse) {
          URL.revokeObjectURL(url);
        }
      }
      return { uploads: state.uploads.filter((_: any, i: number) => i !== index) };
    }),
  setIsShapeBuilderActive: (isShapeBuilderActive) => set({ isShapeBuilderActive }),
  setZoom: (zoom) => set((state) => ({ zoom: typeof zoom === 'function' ? zoom(state.zoom) : zoom })),
  resetZoom: () => set({ zoom: 0.8 }),
  setShowGrid: (show) => set({ showGrid: show }),
  setShowRulers: (show) => set({ showRulers: show }),
  setSnapToGrid: (snap) => set({ snapToGrid: snap }),
  setSnapToObjects: (snap) => set({ snapToObjects: snap }),
  setGridSize: (size) => set({ gridSize: Math.max(5, Math.min(200, size)) }),
  setGridColor: (color) => set({ gridColor: color }),
  setGridStyle: (style) => set({ gridStyle: style }),
  addGuide: (type, position) =>
    set((state) => ({
      guides: [
        ...state.guides,
        {
          id: `guide-${crypto.randomUUID()}`,
          type,
          position: Math.round(position),
        },
      ],
    })),
  removeGuide: (idOrIndex) =>
    set((state) => ({
      guides:
        typeof idOrIndex === 'number'
          ? state.guides.filter((_, idx) => idx !== idOrIndex)
          : state.guides.filter((g) => g.id !== idOrIndex),
    })),
  updateGuide: (id, position) =>
    set((state) => ({
      guides: state.guides.map((g) => (g.id === id ? { ...g, position: Math.round(position) } : g)),
    })),
  clearGuides: () => set({ guides: [] }),
  setShowShortcuts: (show) => set({ showShortcuts: show }),
  setShowShareModal: (show) => set({ showShareModal: show }),
  setShowReviewPanel: (show) => set({ showReviewPanel: show }),
  setShowFeedbackModal: (show) => set({ showFeedbackModal: show }),
  setShowProfileModal: (show) => set({ showProfileModal: show }),
  setShowPricingModal: (showPricingModal) => set({ showPricingModal }),
  setCredits: (credits) => {
    try {
      localStorage.setItem('kreathief_credits', String(credits));
    } catch {}
    set({ credits });
  },
  deductCredit: (amount = 1) => {
    const current = get().credits ?? 50;
    if (current < amount) {
      set({ showPricingModal: true });
      get().addToast?.('You have run out of AI generation credits! Please upgrade to continue.', 'warning');
      return false;
    }
    const nextCredits = current - amount;
    try {
      localStorage.setItem('kreathief_credits', String(nextCredits));
    } catch {}
    set({ credits: nextCredits });

    // Authoritative credit balance mutations happen server-side via api/_credits.ts
    return true;
  },
  syncCreditsFromServer: async () => {
    const user = get().user;
    if (
      !user ||
      user.isGuest ||
      user.id === 'guest' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(user.id))
    ) {
      return;
    }
    try {
      const { db } = await import('../../lib/supabase/client');
      const { data } = await (db as any)
        .from('user_subscriptions')
        .select('ai_credits_balance')
        .eq('user_id', user.id)
        .maybeSingle();
      if (data && typeof data.ai_credits_balance === 'number') {
        set({ credits: data.ai_credits_balance });
        try {
          localStorage.setItem('kreathief_credits', String(data.ai_credits_balance));
        } catch {}
      }
    } catch {
      /* keep optimistic local credit balance if offline */
    }
  },
  setShowVersionDiff: (show: boolean, snapshotId: string | null = null) =>
    set({ showVersionDiff: show, versionDiffSnapshotId: snapshotId }),
  setPreviewFontFamily: (font) => set({ fontPreview: font }),
  addCustomFont: (font: string) => set((state) => ({ customFonts: [...state.customFonts, font] })),
  setShowGoldenRatio: (show) => set({ showGoldenRatio: show }),
  setTags: (tags) => set({ tags }),
  addTag: (tag) =>
    set((state) => ({
      tags: state.tags.includes(tag) ? state.tags : [...state.tags, tag],
    })),
  removeTag: (tag) =>
    set((state) => ({
      tags: state.tags.filter((t: string) => t !== tag),
    })),
  setIsPublished: (isPublished) => set({ isPublished }),
  addToast: (message, type = 'info', action, details) => {
    const id = uuidv4();
    const safeMessage = typeof message === 'string' ? message : String(message ?? 'Unknown error');
    set((state) => ({
      toasts: [...state.toasts, { id, message: safeMessage, type, action, details }],
    }));
    setTimeout(() => get().removeToast(id), action ? 15000 : 5000);
  },
  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t: Toast) => t.id !== id),
    })),

  onCrop: async (id) => {
    const state = get();
    let layer: any = null;
    for (const ab of state.artboards) {
      const found = ab.layers.find((l: any) => l.id === id);
      if (found) {
        layer = found;
        break;
      }
    }
    if (!layer || layer.type !== 'image' || layer.locked) {
      return;
    }
    const imgLayer = layer as ImageLayer;
    let naturalWidth = imgLayer.naturalWidth || 0;
    let naturalHeight = imgLayer.naturalHeight || 0;

    if (!naturalWidth || !naturalHeight) {
      const img = new Image();
      img.src = imgLayer.src;
      if (!img.complete) {
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 1500);
          img.onload = () => {
            clearTimeout(timer);
            resolve(undefined);
          };
          img.onerror = () => {
            clearTimeout(timer);
            resolve(undefined);
          };
        });
      }
      naturalWidth = img.naturalWidth || img.width || imgLayer.width;
      naturalHeight = img.naturalHeight || img.height || imgLayer.height;
      set((s) => ({
        artboards: s.artboards.map((a: any) => ({
          ...a,
          layers: a.layers.map((l: any) => (l.id === id ? { ...l, naturalWidth, naturalHeight } : l)),
        })),
      }));
    }

    const initialCropArea = imgLayer.crop
      ? { ...imgLayer.crop }
      : { x: 0, y: 0, width: naturalWidth, height: naturalHeight };
    set({ isCropMode: true, croppingLayerId: id, cropArea: initialCropArea, cropAspectRatio: null });
  },

  setIsCropMode: (isCropMode) => set({ isCropMode }),
  setCropArea: (cropArea) => set({ cropArea }),

  applyCrop: async () => {
    const { croppingLayerId, cropArea, artboards, saveToHistory } = get();
    if (!croppingLayerId) {
      return;
    }
    let layer: any = null;
    for (const ab of artboards) {
      const found = ab.layers.find((l: any) => l.id === croppingLayerId);
      if (found) {
        layer = found;
        break;
      }
    }
    if (!layer || layer.type !== 'image') {
      return;
    }
    saveToHistory?.();
    set((state) => ({
      artboards: state.artboards.map((a: any) => ({
        ...a,
        layers: a.layers.map((l: any) => {
          if (l.id !== croppingLayerId || l.type !== 'image') {
            return l;
          }
          const il = l as ImageLayer;
          const applied = computeRotatedAppliedCropGeometry(il, cropArea);
          return {
            ...il,
            crop: applied.crop,
            x: applied.x,
            y: applied.y,
            width: applied.width,
            height: applied.height,
          };
        }),
      })),
      isCropMode: false,
      croppingLayerId: null,
      cropAspectRatio: null,
    }));
  },

  cancelCrop: () => set({ isCropMode: false, croppingLayerId: null, cropAspectRatio: null }),
  setCropAspectRatio: (cropAspectRatio) => set({ cropAspectRatio }),
  setIsLassoMode: (isLassoMode) => set({ isLassoMode, lassoPoints: [] }),
  setLassoPoints: (lassoPoints) => set({ lassoPoints }),
  applyLasso: async () => {
    const { croppingLayerId, lassoPoints, artboards, saveToHistory } = get();
    if (!croppingLayerId || lassoPoints.length < 3) {
      set({ isLassoMode: false, lassoPoints: [] });
      return;
    }
    let layer: any = null;
    for (const ab of artboards) {
      const found = ab.layers.find((l: any) => l.id === croppingLayerId);
      if (found) {
        layer = found;
        break;
      }
    }
    if (!layer || layer.type !== 'image') {
      set({ isLassoMode: false, lassoPoints: [], croppingLayerId: null });
      return;
    }
    saveToHistory?.();
    const pathData =
      `M ${lassoPoints[0].x} ${lassoPoints[0].y} ` +
      lassoPoints
        .slice(1)
        .map((p: { x: number; y: number }) => `L ${p.x} ${p.y}`)
        .join(' ') +
      ' Z';
    set((state) => ({
      artboards: state.artboards.map((a: any) => ({
        ...a,
        layers: a.layers.map((l: any) =>
          l.id === croppingLayerId ? { ...l, maskPath: pathData, maskType: 'lasso' } : l
        ),
      })),
      isLassoMode: false,
      lassoPoints: [],
      croppingLayerId: null,
    }));
  },
  cancelLasso: () => set({ isLassoMode: false, lassoPoints: [], croppingLayerId: null, refineBrushMode: 'none' }),
  doneLasso: () => set({ isLassoMode: false, lassoPoints: [], croppingLayerId: null, refineBrushMode: 'none' }),
  setRefineBrushMode: (refineBrushMode) => set({ refineBrushMode }),
  setRefineBrushSize: (refineBrushSize) =>
    set({ refineBrushSize: Math.max(2, Math.min(200, Math.round(refineBrushSize))) }),
  setRefineBrushHardness: (refineBrushHardness) =>
    set({ refineBrushHardness: Math.max(0, Math.min(100, Math.round(refineBrushHardness))) }),
  setRefineBrushOpacity: (refineBrushOpacity) =>
    set({ refineBrushOpacity: Math.max(10, Math.min(100, Math.round(refineBrushOpacity))) }),

  fetchComments: async () => {
    const { projectId } = get();
    if (!projectId) {
      return;
    }
    const comments = await storageService.getComments(projectId);
    set({ comments });
    import('../../services/commentService').then(({ commentService }) => {
      commentService.getDesignComments(projectId).then((dbComments) => {
        if (dbComments.length > 0) {
          set((state) => {
            const localIds = new Set(state.comments.map((c: any) => c.id));
            const newFromDb = dbComments.filter((c) => !localIds.has(c.id));
            if (newFromDb.length > 0) {
              return { comments: [...state.comments, ...newFromDb] };
            }
            return {};
          });
        }
      });
    });
  },

  addComment: async (text, user) => {
    const { projectId } = get();
    if (!projectId) {
      return;
    }
    const newComment: DesignComment = {
      id: uuidv4(),
      projectId,
      userId: user.id,
      userName: user.name,
      userAvatar: user.avatar,
      text,
      timestamp: Date.now(),
    };
    await storageService.saveComment(newComment);
    set((state) => ({ comments: [...state.comments, newComment] }));
    import('../../services/commentService').then(({ commentService }) => {
      commentService.addDesignComment(projectId, user.id, user.name, user.avatar || null, text);
    });
  },

  toggleFavoriteTemplate: (id: string) =>
    set((state) => ({
      favoriteTemplates: state.favoriteTemplates.includes(id)
        ? state.favoriteTemplates.filter((tid: string) => tid !== id)
        : [...state.favoriteTemplates, id],
    })),

  toggleFavoriteProject: (id: string) =>
    set((state) => ({
      favoriteProjects: state.favoriteProjects.includes(id)
        ? state.favoriteProjects.filter((pid: string) => pid !== id)
        : [...state.favoriteProjects, id],
    })),

  setSelectedAiModel: (model: string) => set({ selectedAiModel: model }),
});
