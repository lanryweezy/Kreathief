import { log } from '../utils/log';
import { buildEditableVideoReelArtboard, consumeStagedVideoShotForEditor } from '../services/nodeVideoToCanvasService';

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { selectedLayerSelector } from '../store/selectors';
import { NavTab } from '../types';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { ErrorBoundary } from './ErrorBoundary';
import { SidePanel } from './SidePanel';
const MobileNavBar = React.lazy(() => import('./MobileNavBar').then((m) => ({ default: m.MobileNavBar })));
const BottomSheet = React.lazy(() => import('./BottomSheet').then((m) => ({ default: m.BottomSheet })));
import { Canvas } from './Canvas';
import { User, Project, AnimationSettings, Layer } from '../types';
import { useEditorLogic } from '../hooks/useEditorLogic';
import { useFileHandler } from '../hooks/useFileHandler';
import { createShortShareLink, generateShareLink } from '../utils/shareUtils';
import { storageService } from '../services/storageService';
const ExportModal = React.lazy(() => import('./modals/ExportModal').then((m) => ({ default: m.ExportModal })));
const CarouselStudioModal = React.lazy(() =>
  import('./modals/CarouselStudioModal').then((m) => ({ default: m.CarouselStudioModal }))
);
const LaunchDropModal = React.lazy(() =>
  import('./modals/LaunchDropModal').then((m) => ({ default: m.LaunchDropModal }))
);
const CreateProjectModal = React.lazy(() =>
  import('./modals/CreateProjectModal').then((m) => ({ default: m.CreateProjectModal }))
);
const ShareModal = React.lazy(() => import('./modals/ShareModal').then((m) => ({ default: m.ShareModal })));
const AlbumCoverCheckModal = React.lazy(() =>
  import('./modals/AlbumCoverCheckModal').then((m) => ({ default: m.AlbumCoverCheckModal }))
);
const HumanizeControlPopover = React.lazy(() =>
  import('./modals/HumanizeControlPopover').then((m) => ({ default: m.HumanizeControlPopover }))
);
const ReviewCommentsPanel = React.lazy(() =>
  import('./panels/ReviewCommentsPanel').then((m) => ({ default: m.ReviewCommentsPanel }))
);
const MockupPanel = React.lazy(() => import('./panels/MockupPanel').then((m) => ({ default: m.MockupPanel })));
const CanvasQuickAiBar = React.lazy(() =>
  import('./canvas/CanvasQuickAiBar').then((m) => ({ default: m.CanvasQuickAiBar }))
);
const ComponentPropertiesPanel = React.lazy(() =>
  import('./panels/ComponentPropertiesPanel').then((m) => ({ default: m.ComponentPropertiesPanel }))
);

const AssistantPanel = React.lazy(() => import('./panels/AssistantPanel'));

const CommunityModal = React.lazy(() => import('./modals/CommunityModal'));
const CommandPalette = React.lazy(() =>
  import('./modals/CommandPalette').then((module) => ({ default: module.CommandPalette }))
);
import { Toolbar } from './Toolbar';
const ContextSmartPropertiesRail = React.lazy(() =>
  import('./toolbar/ContextSmartPropertiesRail').then((m) => ({ default: m.ContextSmartPropertiesRail }))
);
const ShortcutOverlay = React.lazy(() => import('./ShortcutOverlay').then((m) => ({ default: m.ShortcutOverlay })));
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { haptics } from '../utils/haptics';
import { buildEditorShortcuts } from './editor/EditorShortcuts';
import { AriaLiveAnnouncer } from './ui/AriaLiveAnnouncer';
import { analyticsService } from '../services/analyticsService';
import { computeAutoLayout } from '../utils/autoLayout';
import { useShakeToUndo } from '../hooks/useShakeToUndo';
const MobileContextMenu = React.lazy(() =>
  import('./MobileContextMenu').then((m) => ({ default: m.MobileContextMenu }))
);
const MobileTransformController = React.lazy(() =>
  import('./MobileTransformController').then((m) => ({ default: m.MobileTransformController }))
);
import { useCollaboration } from '../hooks/useCollaboration';
import { useMcpDeepLinkImport } from '../hooks/useMcpDeepLinkImport';
const MlModelProgressToast = React.lazy(() =>
  import('./ui/MlModelProgressToast').then((m) => ({ default: m.MlModelProgressToast }))
);
import { computeStepZoom, computeZoomAroundPoint, computeFitRectViewport } from '../utils/viewportZoom';
import { getUnionBoundingBox } from '../utils/distanceGuides';
const ConceptCompareBar = React.lazy(() =>
  import('./canvas/ConceptCompareBar').then((m) => ({ default: m.ConceptCompareBar }))
);
import { BrandLoader } from './BrandLoader';
const MotionTimelineBar = React.lazy(() =>
  import('./motion/MotionTimelineBar').then((m) => ({ default: m.MotionTimelineBar }))
);

interface EditorProps {
  initialProject?: Project;
  onBack: () => void;
  user: User;
}

const EMPTY_ARTBOARDS: any[] = [];
const EMPTY_LAYER_IDS: string[] = [];
const DEFAULT_CANVAS_SIZE = { width: 1080, height: 1080, name: 'Square' };

const MOBILE_TAB_TITLES: Partial<Record<NavTab, string>> = {
  [NavTab.TEMPLATES]: 'Templates',
  [NavTab.TEXT]: 'Text & Fonts',
  [NavTab.ELEMENTS]: 'Elements & Shapes',
  [NavTab.MEDIA]: 'Media & Uploads',
  [NavTab.BRAND]: 'Brand Kit',
  [NavTab.LAYERS]: 'Layers',
  [NavTab.MOCKUP]: '3D Mockups',
  [NavTab.MOTION]: 'Motion & Video',
  [NavTab.DRAW]: 'Draw & Vector',
  [NavTab.TEXTURES]: 'Textures & FX',
  [NavTab.COMPONENTS]: 'Saved Assets',
  [NavTab.TEXT_EFFECTS]: 'Text Effects',
  [NavTab.ACCESSIBILITY]: 'Design Linter',
  [NavTab.ASSISTANT]: 'Kreathief Agent',
  [NavTab.TEXT_AGENT]: 'Copy Agent',
};

export const Editor: React.FC<EditorProps> = ({ initialProject, onBack, user }) => {
  const {
    rawSelectedLayerIds,
    rawCanvasSize,
    activeTab,
    rawZoom,
    showShortcuts,
    showRulers,
    showGrid,
    projectId,
    projectTitle,
    showShareModal,
    showReviewPanel,
    rawArtboards,
    showAIOverlay,
    setShowAIOverlay,
  } = useStore(
    useShallow((state) => ({
      rawSelectedLayerIds: state.selectedLayerIds,
      rawCanvasSize: state.canvasSize,
      activeTab: state.activeTab,
      rawZoom: state.zoom,
      showShortcuts: state.showShortcuts,
      showRulers: state.showRulers,
      showGrid: state.showGrid,
      projectId: state.projectId,
      projectTitle: state.projectTitle,
      showShareModal: state.showShareModal,
      showReviewPanel: state.showReviewPanel,
      rawArtboards: state.artboards,
      showAIOverlay: state.showAIOverlay,
      setShowAIOverlay: state.setShowAIOverlay,
    }))
  );

  const artboards = Array.isArray(rawArtboards) ? rawArtboards : EMPTY_ARTBOARDS;
  const selectedLayerIds = Array.isArray(rawSelectedLayerIds) ? rawSelectedLayerIds : EMPTY_LAYER_IDS;
  const canvasSize =
    rawCanvasSize &&
    typeof rawCanvasSize === 'object' &&
    typeof rawCanvasSize.width === 'number' &&
    Number.isFinite(rawCanvasSize.width) &&
    typeof rawCanvasSize.height === 'number' &&
    Number.isFinite(rawCanvasSize.height)
      ? rawCanvasSize
      : DEFAULT_CANVAS_SIZE;
  const zoom = typeof rawZoom === 'number' && Number.isFinite(rawZoom) && rawZoom > 0 ? rawZoom : 1;

  // Responsive "Sidebar Crush" prevention:
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const [isCrushedScreen, setIsCrushedScreen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 1536
  );

  // When the right AI overlay opens on screens <1536px, auto-collapse the left drawer
  // so the central canvas retains full breathing room.
  const isRightPanelOpen = showAIOverlay && !isMobile;
  const shouldAutoCollapse = activeTab === NavTab.MOCKUP || (isRightPanelOpen && isCrushedScreen);
  const selectedLayer = useStore(selectedLayerSelector);

  useCollaboration(projectId, user);
  useMcpDeepLinkImport();

  React.useEffect(() => {
    if (!projectId || typeof window === 'undefined') {
      return;
    }
    const url = new URL(window.location.href);
    if (url.pathname.startsWith('/editor') && url.searchParams.get('id') !== projectId) {
      url.searchParams.set('id', projectId);
      window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}${url.hash}`);
    }
  }, [projectId]);

  // Fast local IndexedDB write-through for offline & unsaved edits (QA-BUG-019):
  // Instead of waiting for the 5-minute periodic autosave interval, persist unsaved changes
  // to local IndexedDB within 1.2s and immediately on reconnect / pagehide so offline edits
  // survive browser reload without data loss.
  React.useEffect(() => {
    if (!projectId) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flushNow = () => {
      const st = useStore.getState();
      if (st.projectId && st.hasUnsavedChanges && !st.isSaving && st.autoSaveEnabled) {
        void st.saveProject();
      }
    };
    const unsub = useStore.subscribe((state, prevState) => {
      if (state.hasUnsavedChanges && (state.artboards !== prevState.artboards || !prevState.hasUnsavedChanges)) {
        if (timer) {
          clearTimeout(timer);
        }
        timer = setTimeout(flushNow, 1200);
      }
    });
    const onOnlineOrHide = () => flushNow();
    window.addEventListener('online', onOnlineOrHide);
    window.addEventListener('pagehide', onOnlineOrHide);
    return () => {
      unsub();
      if (timer) {
        clearTimeout(timer);
      }
      window.removeEventListener('online', onOnlineOrHide);
      window.removeEventListener('pagehide', onOnlineOrHide);
    };
  }, [projectId]);

  React.useEffect(() => {
    if (!import.meta.env.DEV) {
      return;
    }
    (window as any).useStore = useStore;
    return () => {
      delete (window as any).useStore;
    };
  }, []);

  const handleCanvasZoomChange = useCallback((z: number) => {
    useStore.getState().setZoom(z);
  }, []);

  const selectedLayerId = useMemo(() => {
    return selectedLayerIds && Array.isArray(selectedLayerIds) && selectedLayerIds.length > 0
      ? selectedLayerIds[selectedLayerIds.length - 1] || null
      : null;
  }, [selectedLayerIds]);

  const [showExport, setShowExport] = useState(false);
  const [showCoverCheck, setShowCoverCheck] = useState(false);
  const [showHumanize, setShowHumanize] = useState(false);
  const [showViewMenu, setShowViewMenu] = useState(false);
  const viewMenuRef = useRef<HTMLDivElement>(null);
  const previousNonMockupTabRef = useRef<NavTab>(NavTab.TEMPLATES);
  const [showCarouselStudio, setShowCarouselStudio] = useState(false);
  const [showLaunchDrop, setShowLaunchDrop] = useState(false);
  const [launchDropMode, setLaunchDropMode] = useState<'launch-drop' | 'ad-batch'>('launch-drop');
  const [showCreateProjectModal, setShowCreateProjectModal] = useState(false);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [showCommunityModal, setShowCommunityModal] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [previewAnimation, setPreviewAnimation] = useState<AnimationSettings | undefined>();
  const previewTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const [showMobileContextMenu, setShowMobileContextMenu] = useState(false);
  const [contextMenuLayerId, setContextMenuLayerId] = useState<string | null>(null);
  // Undo/redo is handled solely by the store historySlice — the old parallel
  // HistoryManager command stack desynced from it and caused double-undos.
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  const lastAutoLayoutSigRef = useRef<string>('');

  // Remember the last non-mockup tab so closing full-screen Mockups returns to it cleanly
  useEffect(() => {
    if (activeTab !== NavTab.MOCKUP) {
      previousNonMockupTabRef.current = activeTab;
    }
  }, [activeTab]);

  // Dismiss bottom-right View popover on outside click or Escape
  useEffect(() => {
    if (!showViewMenu) {
      return;
    }
    const handlePointerDown = (e: MouseEvent) => {
      if (viewMenuRef.current && !viewMenuRef.current.contains(e.target as Node)) {
        setShowViewMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowViewMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showViewMenu]);

  // Memoize artboards signature to prevent unnecessary re-renders (React #185 fix)
  const artboardsSignature = useMemo(() => {
    if (!Array.isArray(artboards) || artboards.length === 0) {
      return '';
    }

    const groups: string[] = [];
    for (const artboard of artboards) {
      if (!Array.isArray(artboard?.layers)) {
        continue;
      }

      const groupsWithLayout = artboard.layers.filter((l: Layer) => l?.type === 'group' && (l as any).autoLayout);

      for (const group of groupsWithLayout) {
        const children = artboard.layers.filter((l: Layer) => l?.groupId === group.id);
        const childSig = children
          .map(
            (c: Layer) =>
              `${c.id}@${Math.round(c.x)},${Math.round(c.y)},${Math.round(c.width || 0)},${Math.round((c as any).height || 0)}`
          )
          .join('|');
        groups.push(
          `${group.id}:${children.length}:${Math.round(group.x)},${Math.round(group.y)},${Math.round(group.width || 0)},${Math.round((group as any).height || 0)}[${childSig}]`
        );
      }
    }

    return groups.join(';');
  }, [artboards]);

  // Consume any staged /node video shot handoff and mount as editable Reel artboard + Timeline
  React.useEffect(() => {
    const staged = consumeStagedVideoShotForEditor();
    if (!staged) {
      return;
    }
    const st = useStore.getState();
    const activeKit = st.brandKits?.[0];
    const existing = st.artboards || [];
    const lastAb = existing[existing.length - 1];
    const targetX = lastAb ? (lastAb.x || 0) + (lastAb.width || 1080) + 120 : 0;
    const { artboard, durationSec } = buildEditableVideoReelArtboard(
      {
        ...staged,
        brandPrimaryColor: staged.brandPrimaryColor || activeKit?.colors?.[0] || '#F59E0B',
        brandFontFamily: staged.brandFontFamily || activeKit?.fonts?.[0] || 'Montserrat',
      },
      { targetX }
    );
    st.saveToHistory?.();
    st.setArtboards([...existing, artboard]);
    st.setActiveArtboardId(artboard.id);
    st.setShowMotionTimeline?.(true);
    st.playMotionFromStart?.(durationSec);
    st.addToast?.('Video shot composited on editable canvas with safe-zone Headline & CTA.', 'success');
  }, []);

  React.useEffect(() => {
    const startIdlePreloads = () => {
      void import('../services/FontLoader').then((m) => m.initFontLoader?.()).catch(() => {});
      void import('../services/nb3PackCatalogLoader').then((m) => m.loadNb3Catalog?.()).catch(() => {});
    };
    let idleId: number | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleId = (window as any).requestIdleCallback(startIdlePreloads, { timeout: 2500 });
    } else {
      fallbackTimer = setTimeout(startIdlePreloads, 300);
    }
    const handleOpenExport = () => setShowExport(true);
    const handleOpenCarouselStudio = () => setShowCarouselStudio(true);
    const handleOpenLaunchDrop = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: 'launch-drop' | 'ad-batch' }>)?.detail;
      setLaunchDropMode(detail?.mode === 'ad-batch' ? 'ad-batch' : 'launch-drop');
      setShowLaunchDrop(true);
    };
    window.addEventListener('open-export-modal', handleOpenExport);
    window.addEventListener('open-carousel-studio', handleOpenCarouselStudio);
    window.addEventListener('open-launch-drop', handleOpenLaunchDrop);
    return () => {
      window.removeEventListener('open-export-modal', handleOpenExport);
      window.removeEventListener('open-carousel-studio', handleOpenCarouselStudio);
      window.removeEventListener('open-launch-drop', handleOpenLaunchDrop);
      if (idleId !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
        (window as any).cancelIdleCallback(idleId);
      }
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer);
      }
      if (previewTimeoutRef.current) {
        clearTimeout(previewTimeoutRef.current);
      }
    };
  }, []);

  // AutoLayout Reactivity Engine (debounced + signature-guarded to prevent React #185 update loops)
  useEffect(() => {
    let hasAnyAutoLayout = false;
    for (const ab of artboards) {
      if (Array.isArray(ab?.layers) && ab.layers.some((l: Layer) => l?.type === 'group' && (l as any).autoLayout)) {
        hasAnyAutoLayout = true;
        break;
      }
    }
    if (!hasAnyAutoLayout) {
      lastAutoLayoutSigRef.current = '';
      return;
    }

    const timer = setTimeout(() => {
      const latestArtboards = useStore.getState().artboards;
      if (!Array.isArray(latestArtboards) || latestArtboards.length === 0) {
        return;
      }
      const allUpdates: Record<string, any> = {};
      let didFindUpdates = false;
      const sigParts: string[] = [];

      for (const artboard of latestArtboards) {
        if (!Array.isArray(artboard?.layers)) {
          continue;
        }
        const groupsWithLayout = artboard.layers.filter((l: Layer) => l?.type === 'group' && (l as any).autoLayout);
        if (groupsWithLayout.length === 0) {
          continue;
        }

        for (const group of groupsWithLayout) {
          const children = artboard.layers.filter((l: Layer) => l?.groupId === group.id);
          sigParts.push(
            `${group.id}:${children.map((c: Layer) => `${c.id}@${Math.round(c.x)},${Math.round(c.y)},${Math.round(c.width || 0)},${Math.round((c as any).height || 0)}`).join('|')}`
          );
          const updates = computeAutoLayout(group, children, artboard.layers);

          for (const [id, partial] of Object.entries(updates)) {
            const target = artboard.layers.find((l: Layer) => l.id === id);
            if (target) {
              let changed = false;
              for (const key of Object.keys(partial as object)) {
                const t = (target as any)[key];
                const p = (partial as any)[key];
                if (typeof t === 'number' && typeof p === 'number' ? Math.abs(t - p) > 0.01 : t !== p) {
                  changed = true;
                  break;
                }
              }
              if (changed) {
                allUpdates[id] = partial;
                didFindUpdates = true;
              }
            }
          }
        }
      }

      const nextSig = sigParts.join(';');
      if (didFindUpdates && nextSig !== lastAutoLayoutSigRef.current) {
        lastAutoLayoutSigRef.current = nextSig;
        useStore.getState().updateLayers(allUpdates);
      }
    }, 120);

    return () => clearTimeout(timer);
  }, [artboardsSignature]); // Only re-run when artboards signature changes
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
      setIsCrushedScreen(window.innerWidth < 1536);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useShakeToUndo({
    onShake: () => {
      useStore.getState().undo();
      useStore.getState().addToast('Undo', 'info');
    },
    enabled: isMobile,
  });

  const {
    documentColors,
    booleanPreview,
    handleGenerate,
    handleUpdatePath,
    handleJoinPaths,
    handleBooleanOperation,
    handleBooleanHover,
    handleLayerDoubleClick,
  } = useEditorLogic(initialProject);
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id && id !== projectId) {
      storageService.getProject(id).then((project) => {
        if (project) {
          useStore.getState().initializeProject(project);
        } else {
          // Join the shared room ID even when opening in a fresh same-origin tab before IndexedDB sync
          useStore.getState().setProjectId(id);
        }
      });
    }

    if (params.get('review') === '1' || params.get('mode')?.toLowerCase() === 'comment') {
      useStore.getState().setShowReviewPanel(true);
    }

    const tool = params.get('tool')?.toLowerCase();
    if (tool) {
      const store = useStore.getState();
      const toolTabMap: Record<string, NavTab> = {
        templates: NavTab.TEMPLATES,
        styles: NavTab.TEMPLATES,
        resize: NavTab.TEMPLATES,
        text: NavTab.TEXT,
        'text-effects': NavTab.TEXT,
        'font-pairing': NavTab.TEXT,
        elements: NavTab.ELEMENTS,
        shapes: NavTab.ELEMENTS,
        icons: NavTab.ELEMENTS,
        media: NavTab.MEDIA,
        uploads: NavTab.MEDIA,
        photos: NavTab.MEDIA,
        textures: NavTab.TEXTURES,
        texture: NavTab.TEXTURES,
        draw: NavTab.DRAW,
        vector: NavTab.DRAW,
        vectorize: NavTab.DRAW,
        pen: NavTab.DRAW,
        brand: NavTab.BRAND,
        'brand-kit': NavTab.BRAND,
        layers: NavTab.LAYERS,
        mockup: NavTab.MOCKUP,
        mockups: NavTab.MOCKUP,
        motion: NavTab.MOTION,
        animate: NavTab.MOTION,
        accessibility: NavTab.ACCESSIBILITY,
        linter: NavTab.ACCESSIBILITY,
        components: NavTab.COMPONENTS,
        'text-agent': NavTab.TEXT_AGENT,
      };

      const aiGenerateTools = new Set([
        'ai',
        'generate',
        'ai_generate',
        'image-generator',
        'magic_eraser',
        'rmbg',
        'bg_remover',
        'upscale',
        'magic_expand',
      ]);

      if (aiGenerateTools.has(tool)) {
        store.setShowAIOverlay(true, 'generate');
      } else if (tool === 'assistant' || tool === 'agent' || tool === 'explode') {
        store.setShowAIOverlay(true, 'assistant');
      } else if (tool === 'cmyk-pdf' || tool === 'cmyk') {
        store.setCmykSoftProof?.(true);
        store.setActiveTab(NavTab.TEMPLATES);
        store.addToast?.('CMYK Soft-Proof enabled. Click Export to generate a 300 DPI Print PDF.', 'info');
      } else if (tool === 'psd') {
        store.setActiveTab(NavTab.LAYERS);
        store.addToast?.('Drop any .psd file onto the canvas to import editable layers.', 'info');
      } else if (tool === 'poster-maker') {
        store.setActiveTab(NavTab.BRAND);
        store.setShowAIOverlay(true, 'assistant');
      } else if (tool === 'carousel' || tool === 'carousel-studio') {
        setShowCarouselStudio(true);
      } else if (tool === 'launch-drop' || tool === 'launch-kit') {
        setLaunchDropMode('launch-drop');
        setShowLaunchDrop(true);
      } else if (tool === 'ad-batch' || tool === 'static-ads' || tool === 'ad-studio') {
        setLaunchDropMode('ad-batch');
        setShowLaunchDrop(true);
      } else if (toolTabMap[tool]) {
        store.setActiveTab(toolTabMap[tool]);
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          setIsBottomSheetOpen(true);
        }
        if (tool === 'pen') {
          store.setPenMode(true);
        }
      }
    }

    // Programmatic SEO deep-links: ?w=1080&h=1920&name=Instagram+Story, ?style=swissStyle, ?prompt=...
    const store = useStore.getState();
    const rawW = parseInt(params.get('w') || '', 10);
    const rawH = parseInt(params.get('h') || '', 10);
    if (Number.isFinite(rawW) && Number.isFinite(rawH) && rawW >= 16 && rawH >= 16) {
      const clampedW = Math.min(8000, rawW);
      const clampedH = Math.min(8000, rawH);
      const sizeName = params.get('name')?.trim() || `${clampedW} x ${clampedH}`;
      store.setCanvasSize?.({ width: clampedW, height: clampedH, name: sizeName });
    }

    const styleParam = params.get('style')?.trim();
    if (styleParam) {
      store.setSelectedStyleId?.(styleParam);
      if (!tool) {
        store.setActiveTab(NavTab.ASSISTANT);
      }
    }

    const promptParam = params.get('prompt')?.trim();
    if (promptParam) {
      store.setPrompt?.(promptParam);
      store.setShowAIOverlay?.(true, 'assistant');
    }
  }, [projectId]);

  const { handleFileUploads, handleExportDataUrl, handleExportBlob, handleConfirmExport, uploadedImage } =
    useFileHandler();

  const [isNavigating, setIsNavigating] = useState(false);

  const captureProjectThumbnailInBackground = useCallback(
    (targetProjectId: string | null | undefined, artboardSnapshot: any, bgColor: string) => {
      if (!targetProjectId || !artboardSnapshot) {
        return;
      }
      const run = async () => {
        try {
          const { exportDesignToImage } = await import('../services/exportService');
          const srcW = Math.max(1, artboardSnapshot.width || 1080);
          const srcH = Math.max(1, artboardSnapshot.height || 1080);
          const thumbScale = Math.min(1, 420 / Math.max(srcW, srcH));
          const blob = await exportDesignToImage(artboardSnapshot.layers || [], {
            width: Math.max(64, Math.round(srcW * thumbScale)),
            height: Math.max(64, Math.round(srcH * thumbScale)),
            format: 'jpeg',
            quality: 0.72,
            background: true,
            backgroundColor: artboardSnapshot.backgroundColor || bgColor || '#ffffff',
            textureOverlay: artboardSnapshot.textureOverlay || null,
            artboardId: artboardSnapshot.id,
            baseWidth: srcW,
            baseHeight: srcH,
          });
          if (!blob || blob.size === 0) {
            return;
          }
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Thumbnail read failed'));
            reader.readAsDataURL(blob);
          });
          if (dataUrl) {
            await useStore.getState().updateProject(targetProjectId, { thumbnail: dataUrl });
          }
        } catch (err) {
          log.warn('[Editor] Background thumbnail update skipped', { err });
        }
      };
      // Yield so project creation / route transition paints immediately without blocking UI
      setTimeout(() => {
        void run();
      }, 30);
    },
    []
  );

  const handleBack = useCallback(async () => {
    setIsNavigating(true);
    try {
      const store = useStore.getState();
      const prevBoard = store.artboards?.find((a) => a.id === store.activeArtboardId) || store.artboards?.[0];
      const prevBg = store.canvasBackgroundColor || '#ffffff';
      await store.saveProject();
      captureProjectThumbnailInBackground(
        projectId,
        prevBoard ? { ...prevBoard, layers: [...(prevBoard.layers || [])] } : null,
        prevBg
      );
    } catch (err) {
      log.error('Failed to save project on back', err);
    } finally {
      setIsNavigating(false);
    }
    onBack();
  }, [onBack, projectId, captureProjectThumbnailInBackground]);

  const handleSaveAndCreateNewProject = useCallback(
    async (size: { width: number; height: number; name: string }) => {
      try {
        const store = useStore.getState();
        const currentId = store.projectId;
        const prevBoard = store.artboards?.find((a) => a.id === store.activeArtboardId) || store.artboards?.[0];
        const prevBg = store.canvasBackgroundColor || '#ffffff';
        await store.saveProject();
        captureProjectThumbnailInBackground(
          currentId,
          prevBoard ? { ...prevBoard, layers: [...(prevBoard.layers || [])] } : null,
          prevBg
        );
        const projectName = size.name?.trim() || `Untitled (${size.width}x${size.height})`;
        await store.createProject(projectName, size);
        useStore.getState().setSelectedLayerIds([]);
        setShowCreateProjectModal(false);
        useStore
          .getState()
          .addToast?.(`Saved previous project and created new canvas (${size.width} x ${size.height}px)`, 'success');
      } catch (err) {
        log.error('Failed to save and create new project', err);
        useStore.getState().addToast?.('Could not create new project. Please try again.', 'error');
      }
    },
    [captureProjectThumbnailInBackground]
  );

  const handleAddLogoToCanvas = (url: string) => {
    useStore.getState().addImageLayer(url, 'Logo');
  };

  const handleStartDesign = (prompt: string) => {
    useStore.getState().setActiveTab(NavTab.TEMPLATES);
    useStore.getState().setPrompt(prompt);
  };

  const shortcuts = useMemo(() => {
    return buildEditorShortcuts(selectedLayerIds, selectedLayer || undefined, selectedLayerId, setShowExport);
  }, [selectedLayerIds, selectedLayer, selectedLayerId]);

  useKeyboardShortcuts({ shortcuts, enabled: true });

  const handleApplyLayout = (type: any) => useStore.getState().layoutLayers(type);

  useEffect(() => {
    analyticsService.trackFunnelStep('guest_editor_entered');
  }, []);

  return (
    <div id="editor-root" className="flex flex-col h-dvh bg-surface-dark-2 overflow-hidden text-[#e5e7eb] font-sans">
      <AriaLiveAnnouncer />
      <div className="z-dropdown shrink-0">
        <Header
          onDownload={() => setShowExport(true)}
          onBack={handleBack}
          isNavigating={isNavigating}
          onNew={() => setShowCreateProjectModal(true)}
          onOpenCommunity={() => setShowCommunityModal(true)}
          user={user}
          zoom={zoom}
          onZoomChange={(z) => useStore.getState().setZoom(z)}
          showGrid={showGrid}
          onToggleGrid={(v) => useStore.getState().setShowGrid(v)}
          showRulers={showRulers}
          onToggleRulers={(v) => useStore.getState().setShowRulers(v)}
          onAddArtboard={() => useStore.getState().addArtboard()}
          onDeleteArtboard={() => useStore.getState().deleteArtboard(useStore.getState().activeArtboardId)}
          onGenerate={() => useStore.getState().generateImage()}
          onStartDesign={(prompt) => useStore.getState().submitUnifiedPrompt(prompt)}
        />
      </div>

      <div className="flex flex-1 overflow-hidden relative pb-16 md:pb-0">
        {!isMobile && (
          <div
            id="sidebar-container"
            className={`hidden md:flex flex-row h-full shrink-0 z-panel border-r border-white/5 shadow-[4px_0_24px_rgba(0,0,0,0.5)] transition-all duration-300 ${isSidebarCollapsed || shouldAutoCollapse ? 'w-[74px]' : 'w-[394px]'}`}
          >
            <ErrorBoundary componentName="Sidebar" variant="widget">
              <Sidebar
                isCollapsed={isSidebarCollapsed}
                isAutoCollapsed={shouldAutoCollapse}
                onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                onExpand={() => {
                  const st = useStore.getState();
                  if (st.activeTab === NavTab.MOCKUP) {
                    st.setActiveTab(NavTab.TEMPLATES);
                  }
                  if (isCrushedScreen && st.showAIOverlay) {
                    st.setShowAIOverlay(false);
                  }
                  setIsSidebarCollapsed(false);
                }}
              />
              {!(isSidebarCollapsed || shouldAutoCollapse) && (
                <SidePanel
                  onGenerate={handleGenerate}
                  onApplyTheme={(colors) => {
                    const st = useStore.getState();
                    st.applyBrandColors(colors);
                    st.addToast?.('Applied color theme to artboard', 'success', {
                      label: 'Undo (Ctrl+Z)',
                      onClick: () => useStore.getState().undo(),
                    });
                  }}
                  onApplyLayout={handleApplyLayout}
                  getCanvasSnapshot={handleExportDataUrl}
                  uploadedImage={uploadedImage}
                  onStartDesign={handleStartDesign}
                  onPreviewMotion={(settings: AnimationSettings) => {
                    if (previewTimeoutRef.current) {
                      clearTimeout(previewTimeoutRef.current);
                    }
                    setPreviewAnimation(settings);
                    previewTimeoutRef.current = setTimeout(
                      () => {
                        setPreviewAnimation(undefined);
                        previewTimeoutRef.current = null;
                      },
                      settings.duration * 1000 + settings.delay * 1000 + 100
                    );
                  }}
                />
              )}
            </ErrorBoundary>
          </div>
        )}

        <div ref={canvasContainerRef} className="flex-1 relative overflow-hidden bg-surface-dark-0 flex flex-col">
          {activeTab === NavTab.ASSISTANT && !isMobile && (
            <div className="absolute inset-0 z-panel-overlay bg-black/60 backdrop-blur-sm animate-in fade-in duration-300 pointer-events-none" />
          )}

          {activeTab !== NavTab.MOCKUP && (
            <div
              data-testid="toolbar"
              role="toolbar"
              aria-label="Editor toolbar"
              className="hidden md:flex h-11 bg-surface-dark-1/95 border-b border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.3)] items-center z-floating-bar w-full shrink-0 px-4 gap-4 backdrop-blur-xl relative"
            >
              <div className="flex items-center gap-4 w-full h-full">
                <Toolbar
                  documentColors={documentColors}
                  onBooleanOperation={handleBooleanOperation}
                  onJoinPaths={handleJoinPaths}
                  onBooleanHover={handleBooleanHover}
                  uploadedImage={uploadedImage}
                />
              </div>
            </div>
          )}

          <div className="flex-1 relative overflow-hidden flex flex-row">
            <React.Suspense fallback={null}>
              <ConceptCompareBar canvasContainerRef={canvasContainerRef} />
            </React.Suspense>
            <ErrorBoundary componentName="Canvas" variant="widget">
              <Canvas
                onDoubleClickLayer={handleLayerDoubleClick}
                zoom={zoom}
                onZoomChange={handleCanvasZoomChange}
                onFileUpload={handleFileUploads}
                onAddLogoToCanvas={handleAddLogoToCanvas}
                booleanPreview={booleanPreview}
                onUpdatePath={handleUpdatePath}
                previewAnimation={previewAnimation}
              />
            </ErrorBoundary>
            <React.Suspense fallback={null}>
              <ContextSmartPropertiesRail onOpenNewCustomSize={() => setShowCreateProjectModal(true)} />
            </React.Suspense>

            <div
              ref={viewMenuRef}
              className="hidden md:flex absolute bottom-4 right-4 z-floating-bar items-center smoked-glass rounded-full p-1 shadow-2xl"
            >
              <div className="flex items-center px-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    const state = useStore.getState();
                    const viewportEl =
                      (canvasContainerRef.current?.querySelector('.canvas-container') as HTMLElement | null) ||
                      canvasContainerRef.current;
                    const vw = viewportEl?.clientWidth || window.innerWidth;
                    const vh = viewportEl?.clientHeight || window.innerHeight;
                    const currentZoom = state.zoom || zoom || 1;
                    const nextZoom = computeStepZoom(currentZoom, 'out');
                    if (nextZoom === currentZoom) {
                      return;
                    }
                    const nextPan = computeZoomAroundPoint(
                      currentZoom,
                      nextZoom,
                      state.panOffset || { x: 0, y: 0 },
                      vw / 2,
                      vh / 2
                    );
                    state.setZoom(nextZoom);
                    state.setPanOffset(nextPan);
                  }}
                  className="w-7 h-7 hover:bg-white/10 rounded-full text-zinc-400 hover:text-white transition-colors flex items-center justify-center"
                  title="Zoom Out (Ctrl+-)"
                  aria-label="Zoom Out"
                >
                  <Icons.Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  key={zoom}
                  type="text"
                  aria-label="Zoom Level"
                  defaultValue={Math.round(zoom * 100) + '%'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const val = parseInt((e.target as HTMLInputElement).value.replace('%', ''), 10);
                      if (!isNaN(val)) {
                        const state = useStore.getState();
                        const viewportEl =
                          (canvasContainerRef.current?.querySelector('.canvas-container') as HTMLElement | null) ||
                          canvasContainerRef.current;
                        const vw = viewportEl?.clientWidth || window.innerWidth;
                        const vh = viewportEl?.clientHeight || window.innerHeight;
                        const currentZoom = state.zoom || zoom || 1;
                        const nextZoom = Math.max(0.08, Math.min(10, val / 100));
                        const nextPan = computeZoomAroundPoint(
                          currentZoom,
                          nextZoom,
                          state.panOffset || { x: 0, y: 0 },
                          vw / 2,
                          vh / 2
                        );
                        state.setZoom(nextZoom);
                        state.setPanOffset(nextPan);
                      }
                      e.currentTarget.blur();
                    }
                  }}
                  onBlur={(e) => {
                    const val = parseInt(e.target.value.replace('%', ''), 10);
                    if (!isNaN(val)) {
                      const state = useStore.getState();
                      const currentZoom = state.zoom || zoom || 1;
                      const nextZoom = Math.max(0.08, Math.min(10, val / 100));
                      if (Math.abs(nextZoom - currentZoom) > 0.001) {
                        const viewportEl =
                          (canvasContainerRef.current?.querySelector('.canvas-container') as HTMLElement | null) ||
                          canvasContainerRef.current;
                        const vw = viewportEl?.clientWidth || window.innerWidth;
                        const vh = viewportEl?.clientHeight || window.innerHeight;
                        const nextPan = computeZoomAroundPoint(
                          currentZoom,
                          nextZoom,
                          state.panOffset || { x: 0, y: 0 },
                          vw / 2,
                          vh / 2
                        );
                        state.setZoom(nextZoom);
                        state.setPanOffset(nextPan);
                      }
                    }
                  }}
                  className="px-1 py-0.5 w-[46px] text-center text-[11px] font-semibold text-zinc-200 font-mono bg-transparent border border-transparent rounded-md outline-none focus:border-white/30 focus:bg-white/5 hover:bg-white/5 transition-colors"
                  title="Zoom Level (Ctrl+0 for 100%)"
                />
                <button
                  type="button"
                  onClick={() => {
                    const state = useStore.getState();
                    const viewportEl =
                      (canvasContainerRef.current?.querySelector('.canvas-container') as HTMLElement | null) ||
                      canvasContainerRef.current;
                    const vw = viewportEl?.clientWidth || window.innerWidth;
                    const vh = viewportEl?.clientHeight || window.innerHeight;
                    const currentZoom = state.zoom || zoom || 1;
                    const nextZoom = computeStepZoom(currentZoom, 'in');
                    if (nextZoom === currentZoom) {
                      return;
                    }
                    const nextPan = computeZoomAroundPoint(
                      currentZoom,
                      nextZoom,
                      state.panOffset || { x: 0, y: 0 },
                      vw / 2,
                      vh / 2
                    );
                    state.setZoom(nextZoom);
                    state.setPanOffset(nextPan);
                  }}
                  className="w-7 h-7 hover:bg-white/10 rounded-full text-zinc-400 hover:text-white transition-colors flex items-center justify-center"
                  title="Zoom In (Ctrl++)"
                  aria-label="Zoom In"
                >
                  <Icons.Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="w-px h-4 bg-white/10 mx-1" />

              <div className="flex items-center gap-0.5 px-0.5">
                <button
                  type="button"
                  onClick={() => {
                    const state = useStore.getState();
                    const abs = state.artboards || [];
                    if (abs.length === 0) {
                      return;
                    }
                    let minX = Infinity,
                      minY = Infinity,
                      maxX = -Infinity,
                      maxY = -Infinity;
                    abs.forEach((a: any) => {
                      minX = Math.min(minX, a.x);
                      minY = Math.min(minY, a.y);
                      maxX = Math.max(maxX, a.x + a.width);
                      maxY = Math.max(maxY, a.y + a.height);
                    });
                    const viewportEl =
                      (canvasContainerRef.current?.querySelector('.canvas-container') as HTMLElement | null) ||
                      canvasContainerRef.current;
                    const vw = viewportEl?.clientWidth || window.innerWidth;
                    const vh = viewportEl?.clientHeight || window.innerHeight;
                    const { zoom: fitZoom, pan } = computeFitRectViewport(
                      { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) },
                      vw,
                      vh,
                      96,
                      140,
                      0.08,
                      1
                    );
                    state.setZoom(fitZoom);
                    state.setPanOffset(pan);
                  }}
                  className="px-2.5 h-7 text-[11px] font-semibold text-zinc-300 hover:bg-white/10 hover:text-white rounded-full transition-colors"
                  title="Fit All to Screen (Shift+1)"
                >
                  Fit
                </button>
                {selectedLayerIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const state = useStore.getState();
                      const worldSelected: Layer[] = [];
                      for (const ab of state.artboards || []) {
                        for (const l of ab.layers || []) {
                          if (selectedLayerIds.includes(l.id)) {
                            worldSelected.push({ ...l, x: l.x + ab.x, y: l.y + ab.y });
                          }
                        }
                      }
                      const box = getUnionBoundingBox(worldSelected);
                      if (!box) {
                        return;
                      }
                      const viewportEl =
                        (canvasContainerRef.current?.querySelector('.canvas-container') as HTMLElement | null) ||
                        canvasContainerRef.current;
                      const vw = viewportEl?.clientWidth || window.innerWidth;
                      const vh = viewportEl?.clientHeight || window.innerHeight;
                      const padW = Math.max(80, Math.min(140, vw * 0.15));
                      const padH = Math.max(80, Math.min(180, vh * 0.18));
                      const { zoom: fitZoom, pan } = computeFitRectViewport(box, vw, vh, padW, padH, 0.1, 4);
                      state.setZoom(fitZoom);
                      state.setPanOffset(pan);
                    }}
                    className="px-2.5 h-7 text-[11px] font-semibold text-zinc-300 hover:bg-white/10 hover:text-white rounded-full transition-colors"
                    title="Zoom to Selection (Shift+2)"
                  >
                    Sel
                  </button>
                )}
              </div>

              <div className="w-px h-4 bg-white/10 mx-1" />

              {/* Unified View & Studio Checks Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowViewMenu((prev) => !prev)}
                  aria-expanded={showViewMenu}
                  aria-label="Canvas view options and studio checks"
                  className={`h-7 min-w-[68px] px-3 rounded-full text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors overflow-hidden ${
                    showViewMenu || showGrid || showRulers || showHumanize || showCoverCheck
                      ? 'bg-[#F4F4F5] text-[#09090B]'
                      : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="relative block h-[16px] w-[32px] overflow-hidden">
                    <span
                      className={`absolute inset-0 flex items-center justify-center transition-all duration-200 ${
                        showViewMenu ? '-translate-y-4 opacity-0' : 'translate-y-0 opacity-100'
                      }`}
                    >
                      View
                    </span>
                    <span
                      className={`absolute inset-0 flex items-center justify-center transition-all duration-200 ${
                        showViewMenu ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
                      }`}
                    >
                      Done
                    </span>
                  </span>
                </button>

                {showViewMenu && (
                  <div className="absolute bottom-full right-0 mb-2.5 w-60 smoked-glass rounded-2xl p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.7)] space-y-0.5 animate-fade-in">
                    <button
                      type="button"
                      onClick={() => {
                        const state = useStore.getState();
                        state.setShowGrid(!state.showGrid);
                      }}
                      aria-pressed={showGrid}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icons.Grid className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Snap Grid</span>
                      </span>
                      <span
                        className={`text-[11px] font-mono ${showGrid ? 'text-white font-semibold' : 'text-zinc-500'}`}
                      >
                        {showGrid ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const state = useStore.getState();
                        state.setShowRulers(!state.showRulers);
                      }}
                      aria-pressed={showRulers}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icons.Layout className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Rulers &amp; Guides</span>
                      </span>
                      <span
                        className={`text-[11px] font-mono ${showRulers ? 'text-white font-semibold' : 'text-zinc-500'}`}
                      >
                        {showRulers ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const state = useStore.getState();
                        state.setShowMotionTimeline(!state.showMotionTimeline);
                        setShowViewMenu(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icons.Play className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Motion Timeline</span>
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500">Toggle</span>
                    </button>

                    <div className="my-1 border-t border-white/[0.08]" />

                    <button
                      type="button"
                      data-testid="open-album-cover-check"
                      onClick={() => {
                        setShowViewMenu(false);
                        setShowCoverCheck(true);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-zinc-200 hover:bg-white/[0.08] transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icons.Disc className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Streaming Cover Check</span>
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500">64px</span>
                    </button>

                    <button
                      type="button"
                      data-testid="open-humanize-analog"
                      onClick={() => {
                        setShowViewMenu(false);
                        setShowHumanize((prev) => !prev);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-amber-200 hover:bg-white/[0.08] transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icons.Magic className="w-3.5 h-3.5 text-amber-300" />
                        <span>Humanize Analog FX</span>
                      </span>
                      <span className="text-[11px] font-mono text-amber-300/80">{showHumanize ? 'ON' : '2027'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {activeTab === NavTab.MOCKUP && (
              <div className="fixed inset-0 z-modal md:absolute md:inset-0 md:z-panel-overlay bg-surface-dark-2 flex flex-col md:flex-row animate-fade-in">
                <div className="flex-1 relative overflow-hidden flex flex-col md:flex-row">
                  <React.Suspense
                    fallback={
                      <div className="flex-1 flex items-center justify-center text-gray-400 text-xs">
                        Loading mockup studio...
                      </div>
                    }
                  >
                    <MockupPanel
                      onExportForMockup={() => handleExportDataUrl({ transparentForMockup: true })}
                      variant="full"
                      onClose={() =>
                        useStore.getState().setActiveTab(previousNonMockupTabRef.current || NavTab.TEMPLATES)
                      }
                    />
                  </React.Suspense>
                </div>
              </div>
            )}
          </div>
          <React.Suspense fallback={null}>
            <MotionTimelineBar />
          </React.Suspense>
        </div>

        {/* Floating Panels */}
        {!isMobile && (
          <React.Suspense fallback={null}>
            <ComponentPropertiesPanel />
            {!showAIOverlay && <CanvasQuickAiBar onOpenFullPanel={() => setShowAIOverlay(true)} />}
          </React.Suspense>
        )}

        {/* Right Panel (AI Overlay / Agent) */}
        {showAIOverlay && (
          <div
            className={
              isMobile
                ? 'fixed inset-0 z-modal bg-surface-dark-1 flex flex-col'
                : 'flex flex-col w-[380px] bg-surface-dark-1/95 backdrop-blur-2xl border-l border-white/10 shrink-0 z-panel shadow-[-20px_0_50px_rgba(0,0,0,0.45)]'
            }
          >
            {/* Panel content (Unified Agent Interface) */}
            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col relative">
              {typeof navigator !== 'undefined' && navigator.onLine === false ? (
                <div
                  data-testid="agent-offline-fallback"
                  className="p-6 flex flex-col items-center justify-center text-center h-full gap-3 text-zinc-300"
                >
                  <p className="text-sm font-semibold text-white">AI Assistant Unavailable Offline</p>
                  <p className="text-xs text-zinc-400 leading-relaxed max-w-[280px]">
                    Reconnect to the internet to run AI generation or critique. Your local canvas, layers, shapes,
                    typography, and local save remain fully editable offline.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAIOverlay(false)}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
                  >
                    Close Agent Panel
                  </button>
                </div>
              ) : (
                <ErrorBoundary
                  componentName="AssistantPanel"
                  variant="widget"
                  fallback={
                    <div
                      data-testid="agent-offline-fallback"
                      className="p-6 flex flex-col items-center justify-center text-center h-full gap-3 text-zinc-300"
                    >
                      <p className="text-sm font-semibold text-white">Could Not Load AI Assistant</p>
                      <p className="text-xs text-zinc-400 leading-relaxed max-w-[280px]">
                        Check your connection and try again. Local canvas editing remains unaffected.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAIOverlay(false)}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
                      >
                        Close Agent Panel
                      </button>
                    </div>
                  }
                >
                  <React.Suspense
                    fallback={
                      <div className="flex items-center justify-center h-32">
                        <BrandLoader size="sm" />
                      </div>
                    }
                  >
                    <AssistantPanel
                      getCanvasSnapshot={handleExportDataUrl || (async () => '')}
                      onStartDesign={handleStartDesign}
                      onClose={() => setShowAIOverlay(false)}
                    />
                  </React.Suspense>
                </ErrorBoundary>
              )}
            </div>
          </div>
        )}

        {showReviewPanel && (
          <React.Suspense fallback={null}>
            <ReviewCommentsPanel projectId={projectId} onClose={() => useStore.getState().setShowReviewPanel(false)} />
          </React.Suspense>
        )}
      </div>

      {isMobile && (
        <React.Suspense fallback={null}>
          <MobileNavBar
            activeTab={activeTab}
            onSelectTab={(tab) => {
              useStore.getState().setActiveTab(tab);
              if (tab !== NavTab.MOCKUP) {
                setIsBottomSheetOpen(true);
              } else {
                setIsBottomSheetOpen(false);
              }
              haptics.selection();
            }}
            onAddText={() => {
              useStore.getState().addTextLayer();
              haptics.success();
            }}
            onAddShape={(shape) => {
              useStore.getState().addShapeLayer(shape);
              haptics.success();
            }}
            onAddImage={() => {
              useStore.getState().setActiveTab(NavTab.MEDIA);
              setIsBottomSheetOpen(true);
              haptics.light();
            }}
            onDraw={() => {
              useStore.getState().setPenMode(true);
              useStore.getState().setActiveTab(NavTab.DRAW);
              haptics.light();
            }}
          />

          {!showAIOverlay && !isBottomSheetOpen && activeTab !== NavTab.MOCKUP && <MobileTransformController />}

          {contextMenuLayerId && (
            <MobileContextMenu
              isOpen={showMobileContextMenu}
              onClose={() => {
                setShowMobileContextMenu(false);
                setContextMenuLayerId(null);
              }}
              layerId={contextMenuLayerId}
              onDuplicate={() => {
                if (contextMenuLayerId) {
                  useStore.getState().duplicateSelected();
                  haptics.success();
                }
              }}
              onDelete={() => {
                if (contextMenuLayerId) {
                  useStore.getState().deleteSelected();
                  haptics.heavy();
                }
              }}
              onBringToFront={() => {
                if (contextMenuLayerId) {
                  useStore.getState().moveLayer(contextMenuLayerId, 'front');
                  haptics.medium();
                }
              }}
              onSendToBack={() => {
                if (contextMenuLayerId) {
                  useStore.getState().moveLayer(contextMenuLayerId, 'back');
                  haptics.medium();
                }
              }}
            />
          )}

          {isBottomSheetOpen && (
            <BottomSheet
              isOpen={isBottomSheetOpen}
              onClose={() => setIsBottomSheetOpen(false)}
              title={MOBILE_TAB_TITLES[activeTab] || String(activeTab)}
            >
              <SidePanel
                onGenerate={handleGenerate}
                onApplyTheme={(colors) => {
                  const st = useStore.getState();
                  st.applyBrandColors(colors);
                  st.addToast?.('Applied color theme to artboard', 'success', {
                    label: 'Undo (Ctrl+Z)',
                    onClick: () => useStore.getState().undo(),
                  });
                }}
                onApplyLayout={handleApplyLayout}
                getCanvasSnapshot={handleExportDataUrl}
                uploadedImage={uploadedImage}
                onStartDesign={handleStartDesign}
                onPreviewMotion={(settings: AnimationSettings) => {
                  if (previewTimeoutRef.current) {
                    clearTimeout(previewTimeoutRef.current);
                  }
                  setPreviewAnimation(settings);
                  previewTimeoutRef.current = setTimeout(
                    () => {
                      setPreviewAnimation(undefined);
                      previewTimeoutRef.current = null;
                    },
                    settings.duration * 1000 + settings.delay * 1000 + 100
                  );
                }}
              />
            </BottomSheet>
          )}
        </React.Suspense>
      )}

      <ErrorBoundary componentName="Modals" variant="widget">
        <React.Suspense fallback={null}>
          {showCreateProjectModal && (
            <CreateProjectModal
              isOpen={showCreateProjectModal}
              onClose={() => setShowCreateProjectModal(false)}
              onCreate={handleSaveAndCreateNewProject}
              subtitle="Your current project will be saved automatically before opening a brand-new canvas."
              confirmLabel="Save Current & Open New Canvas"
            />
          )}
          {showCarouselStudio && (
            <CarouselStudioModal isOpen={showCarouselStudio} onClose={() => setShowCarouselStudio(false)} />
          )}
          {showLaunchDrop && (
            <LaunchDropModal
              isOpen={showLaunchDrop}
              initialMode={launchDropMode}
              onClose={() => setShowLaunchDrop(false)}
            />
          )}
          {showCoverCheck && (
            <AlbumCoverCheckModal
              isOpen={showCoverCheck}
              onClose={() => setShowCoverCheck(false)}
              onOpenExport={() => setShowExport(true)}
            />
          )}
          {showHumanize && <HumanizeControlPopover isOpen={showHumanize} onClose={() => setShowHumanize(false)} />}
          {showExport && (
            <ExportModal
              onClose={() => setShowExport(false)}
              currentSize={canvasSize}
              onExport={(format, quality, size, transparentBg, customFilename, overrideLayers, printOptions) =>
                handleConfirmExport({
                  format,
                  quality,
                  size,
                  transparentBg,
                  customFilename,
                  onComplete: () => setShowExport(false),
                  overrideLayers,
                  printOptions,
                })
              }
              onGetPngBlob={handleExportBlob}
            />
          )}
          {showShareModal && (
            <ShareModal
              onClose={() => useStore.getState().setShowShareModal(false)}
              designTitle={projectTitle}
              onCreateShortLink={(options) => {
                const s = useStore.getState();
                return createShortShareLink(
                  {
                    id: projectId || 'shared',
                    name: s.projectTitle,
                    updatedAt: Date.now(),
                    state: {
                      artboards: s.artboards,
                      activeArtboardId: s.activeArtboardId,
                      canvasBackgroundColor: s.canvasBackgroundColor,
                      canvasFilters: s.canvasFilters,
                      canvasSize: s.canvasSize,
                      brandKits: s.brandKits,
                      showGrid: s.showGrid,
                      showRulers: s.showRulers,
                    },
                  } as Project,
                  options
                );
              }}
              onGetShareLink={() => {
                const s = useStore.getState();
                return generateShareLink({
                  id: projectId || 'shared',
                  name: s.projectTitle,
                  updatedAt: Date.now(),
                  state: {
                    artboards: s.artboards,
                    activeArtboardId: s.activeArtboardId,
                    canvasBackgroundColor: s.canvasBackgroundColor,
                    canvasFilters: s.canvasFilters,
                    canvasSize: s.canvasSize,
                    brandKits: s.brandKits,
                    showGrid: s.showGrid,
                    showRulers: s.showRulers,
                  },
                } as Project);
              }}
            />
          )}
        </React.Suspense>
      </ErrorBoundary>

      <React.Suspense fallback={null}>
        {showShortcuts && (
          <ShortcutOverlay isOpen={showShortcuts} onClose={() => useStore.getState().setShowShortcuts(false)} />
        )}
      </React.Suspense>

      <React.Suspense fallback={null}>
        {showCommunityModal && <CommunityModal onClose={() => setShowCommunityModal(false)} />}
        <CommandPalette />
      </React.Suspense>

      <React.Suspense fallback={null}>
        <MlModelProgressToast />
      </React.Suspense>
    </div>
  );
};
