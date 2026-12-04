import { log } from '../utils/log';

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Icons } from '../constants';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { motion, AnimatePresence } from 'framer-motion';
import { selectedLayerSelector } from '../store/selectors';
import { NavTab } from '../types';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { ErrorBoundary } from './ErrorBoundary';
import { SidePanel } from './SidePanel';
import { MobileNavBar } from './MobileNavBar';
import { BottomSheet } from './BottomSheet';
import { Canvas } from './Canvas';
import { User, Project, AnimationSettings, Layer } from '../types';
import { useEditorLogic } from '../hooks/useEditorLogic';
import { useFileHandler } from '../hooks/useFileHandler';
import { createShortShareLink, generateShareLink } from '../utils/shareUtils';
import { storageService } from '../services/storageService';
const ExportModal = React.lazy(() => import('./modals/ExportModal').then((m) => ({ default: m.ExportModal })));
const ShareModal = React.lazy(() => import('./modals/ShareModal').then((m) => ({ default: m.ShareModal })));
const ReviewCommentsPanel = React.lazy(() =>
  import('./panels/ReviewCommentsPanel').then((m) => ({ default: m.ReviewCommentsPanel }))
);
const MockupPanel = React.lazy(() => import('./panels/MockupPanel').then((m) => ({ default: m.MockupPanel })));
const ComponentPropertiesPanel = React.lazy(() =>
  import('./panels/ComponentPropertiesPanel').then((m) => ({ default: m.ComponentPropertiesPanel }))
);

const AssistantPanel = React.lazy(() => import('./panels/AssistantPanel'));

const CommunityModal = React.lazy(() => import('./modals/CommunityModal'));
const CommandPalette = React.lazy(() =>
  import('./modals/CommandPalette').then((module) => ({ default: module.CommandPalette }))
);
import { Toolbar } from './Toolbar';
const ShortcutOverlay = React.lazy(() => import('./ShortcutOverlay').then((m) => ({ default: m.ShortcutOverlay })));
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { haptics } from '../utils/haptics';
import { buildEditorShortcuts } from './editor/EditorShortcuts';
import { AriaLiveAnnouncer } from './ui/AriaLiveAnnouncer';
import { analyticsService } from '../services/analyticsService';
import { computeAutoLayout } from '../utils/autoLayout';
import { MobileQuickActions } from './MobileQuickActions';
import { useShakeToUndo } from '../hooks/useShakeToUndo';
import { MobileToolbar } from './MobileToolbar';
import { MobileContextMenu } from './MobileContextMenu';
import { MobileTransformController } from './MobileTransformController';
import { useCollaboration } from '../hooks/useCollaboration';
import { MlModelProgressToast } from './ui/MlModelProgressToast';
import { computeStepZoom, computeZoomAroundPoint, computeFitRectViewport } from '../utils/viewportZoom';
import { getUnionBoundingBox } from '../utils/distanceGuides';

interface EditorProps {
  initialProject?: Project;
  onBack: () => void;
  user: User;
}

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

  const artboards = rawArtboards || [];
  const selectedLayerIds = rawSelectedLayerIds || [];
  const canvasSize = rawCanvasSize || { width: 1080, height: 1080, name: 'Square' };
  const zoom = rawZoom || 1;

  // Responsive "Sidebar Crush" prevention:
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);

  // When the right AI overlay opens on screens <1536px, auto-collapse the left drawer
  // so the central canvas retains full breathing room.
  const isRightPanelOpen = showAIOverlay && !isMobile;
  const isCrushedScreen = typeof window !== 'undefined' && window.innerWidth < 1536;
  const shouldAutoCollapse = activeTab === NavTab.MOCKUP || (isRightPanelOpen && isCrushedScreen);
  const selectedLayer = useStore(selectedLayerSelector);

  useCollaboration(projectId, user);

  React.useEffect(() => {
    if (!import.meta.env.DEV) {
      return;
    }
    (window as any).useStore = useStore;
    return () => {
      delete (window as any).useStore;
    };
  }, []);

  const selectedLayerId = useMemo(() => {
    return selectedLayerIds && Array.isArray(selectedLayerIds) && selectedLayerIds.length > 0
      ? selectedLayerIds[selectedLayerIds.length - 1] || null
      : null;
  }, [selectedLayerIds]);

  const [showExport, setShowExport] = useState(false);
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

  React.useEffect(() => {
    import('../services/FontLoader').then((m) => m.initFontLoader?.());
    const handleOpenExport = () => setShowExport(true);
    window.addEventListener('open-export-modal', handleOpenExport);
    return () => {
      window.removeEventListener('open-export-modal', handleOpenExport);
      if (previewTimeoutRef.current) {
        clearTimeout(previewTimeoutRef.current);
      }
    };
  }, []);

  // AutoLayout Reactivity Engine
  useEffect(() => {
    const allUpdates: Record<string, any> = {};
    let didFindUpdates = false;

    for (const artboard of artboards) {
      const groupsWithLayout = artboard.layers.filter((l: Layer) => l.type === 'group' && (l as any).autoLayout);
      if (groupsWithLayout.length === 0) {
        continue;
      }

      for (const group of groupsWithLayout) {
        const children = artboard.layers.filter((l: Layer) => l.groupId === group.id);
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

    if (didFindUpdates) {
      // updateLayers is stable, safe to call
      useStore.getState().updateLayers(allUpdates);
    }
  }, [artboards]);
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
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
      } else if (toolTabMap[tool]) {
        store.setActiveTab(toolTabMap[tool]);
        if (tool === 'pen') {
          store.setPenMode(true);
        }
      }
    }
  }, [projectId]);

  const { handleFileUploads, handleExportDataUrl, handleExportBlob, handleConfirmExport, uploadedImage } =
    useFileHandler();

  const [isNavigating, setIsNavigating] = useState(false);

  const handleBack = useCallback(async () => {
    setIsNavigating(true);
    try {
      await useStore.getState().saveProject();
      const thumb = await handleExportDataUrl();
      if (projectId) {
        await useStore.getState().updateProject(projectId, { thumbnail: thumb });
      }
    } catch (err) {
      log.error('Failed to capture thumbnail on back', err);
    } finally {
      setIsNavigating(false);
    }
    onBack();
  }, [onBack, handleExportDataUrl, projectId]);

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

  const hideHeaderOnMobile = isMobile && selectedLayerIds.length > 0;

  return (
    <div id="editor-root" className="flex flex-col h-dvh bg-surface-dark-2 overflow-hidden text-[#e5e7eb] font-sans">
      <AriaLiveAnnouncer />
      <AnimatePresence>
        {!hideHeaderOnMobile && (
          <motion.div
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="z-50 shrink-0"
          >
            <Header
              onDownload={() => setShowExport(true)}
              onBack={handleBack}
              isNavigating={isNavigating}
              onNew={() => useStore.getState().createProject('New Project')}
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
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`flex flex-1 overflow-hidden relative ${hideHeaderOnMobile ? 'pb-0' : 'pb-16 md:pb-0'}`}>
        <div
          id="sidebar-container"
          className={`hidden md:flex flex-row h-full shrink-0 z-40 border-r border-white/5 shadow-[4px_0_24px_rgba(0,0,0,0.5)] transition-all duration-300 ${isSidebarCollapsed || shouldAutoCollapse ? 'w-[72px]' : 'w-[392px]'}`}
        >
          <ErrorBoundary componentName="Sidebar" variant="widget">
            <Sidebar
              isCollapsed={isSidebarCollapsed}
              isAutoCollapsed={activeTab === NavTab.MOCKUP}
              onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              onExpand={() => {
                if (useStore.getState().activeTab === NavTab.MOCKUP) {
                  useStore.getState().setActiveTab(NavTab.TEMPLATES);
                }
                setIsSidebarCollapsed(false);
              }}
            />
            {!(isSidebarCollapsed || shouldAutoCollapse) && (
              <SidePanel
                onGenerate={handleGenerate}
                onApplyTheme={(colors) => useStore.getState().applyBrandColors(colors)}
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

        <div ref={canvasContainerRef} className="flex-1 relative overflow-hidden bg-surface-dark-0 flex flex-col">
          {activeTab === NavTab.ASSISTANT && !isMobile && (
            <div className="absolute inset-0 z-[100] bg-black/60 backdrop-blur-sm animate-in fade-in duration-300 pointer-events-none" />
          )}

          <div
            data-testid="toolbar"
            role="toolbar"
            aria-label="Editor toolbar"
            className="h-11 bg-surface-dark-1/95 border-b border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.3)] flex items-center z-30 w-full shrink-0 px-4 gap-4 backdrop-blur-xl relative"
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

          <div className="flex-1 relative overflow-hidden flex flex-row">
            <ErrorBoundary componentName="Canvas" variant="widget">
              <Canvas
                onDoubleClickLayer={handleLayerDoubleClick}
                zoom={zoom}
                onZoomChange={(z) => useStore.getState().setZoom(z)}
                onFileUpload={handleFileUploads}
                onAddLogoToCanvas={handleAddLogoToCanvas}
                booleanPreview={booleanPreview}
                onUpdatePath={handleUpdatePath}
                previewAnimation={previewAnimation}
              />
            </ErrorBoundary>

            <div className="hidden md:flex absolute bottom-4 right-4 z-[90] items-center bg-surface-dark-3/90 backdrop-blur-md rounded-xl p-1 border border-white/10 shadow-2xl">
              <div className="flex items-center px-1 gap-0.5">
                <button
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
                  className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors flex items-center justify-center"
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
                  className="px-1 py-1 w-[46px] text-center text-[11px] font-bold text-gray-300 font-mono bg-transparent border border-transparent rounded outline-none focus:border-brand-500 focus:bg-white/5 focus-visible:ring-2 focus-visible:ring-brand-500 hover:bg-white/5 transition-colors"
                  title="Zoom Level (Ctrl+0 for 100%)"
                />
                <button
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
                  className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-white transition-colors flex items-center justify-center"
                  title="Zoom In (Ctrl++)"
                  aria-label="Zoom In"
                >
                  <Icons.Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="w-px h-5 bg-white/10 mx-1.5" />

              <div className="flex items-center gap-1 px-1">
                <button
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
                  className="px-2.5 py-1.5 text-[10px] font-bold text-gray-400 hover:bg-white/10 hover:text-white rounded-lg transition-colors"
                  title="Fit All to Screen (Shift+1)"
                >
                  Fit
                </button>
                {selectedLayerIds.length > 0 && (
                  <button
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
                    className="px-2.5 py-1.5 text-[10px] font-bold text-gray-400 hover:bg-white/10 hover:text-white rounded-lg transition-colors"
                    title="Zoom to Selection (Shift+2)"
                  >
                    Sel
                  </button>
                )}
              </div>

              <div className="w-px h-5 bg-white/10 mx-1.5" />

              <div className="flex items-center gap-1.5 px-1">
                <button
                  onClick={() => {
                    const state = useStore.getState();
                    state.setShowGrid(!state.showGrid);
                  }}
                  className={`p-2 rounded-lg transition-all flex items-center justify-center ${showGrid ? 'bg-brand-600 text-white shadow-glow-brand' : 'text-gray-400 hover:bg-white/10 hover:text-white'}`}
                  title={showGrid ? 'Hide Grid' : 'Show Grid'}
                  aria-pressed={showGrid}
                >
                  <Icons.Grid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const state = useStore.getState();
                    state.setShowRulers(!state.showRulers);
                  }}
                  className={`p-2 rounded-lg transition-all flex items-center justify-center ${showRulers ? 'bg-brand-600 text-white shadow-glow-brand' : 'text-gray-400 hover:bg-white/10 hover:text-white'}`}
                  title="Toggle Rulers"
                  aria-pressed={showRulers}
                >
                  <Icons.Layout className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!isMobile && !showAIOverlay && activeTab !== NavTab.MOCKUP && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const inputEl = form.elements.namedItem('floatingAgentPrompt') as HTMLInputElement | null;
                  const prompt = inputEl?.value.trim() || '';
                  setShowAIOverlay(true, 'assistant');
                  if (prompt) {
                    useStore.getState().submitUnifiedPrompt(prompt);
                    if (inputEl) {
                      inputEl.value = '';
                    }
                  }
                }}
                className="hidden md:flex absolute bottom-4 left-4 z-[45] items-center gap-2 px-3 py-1.5 bg-[#12121b]/90 backdrop-blur-2xl border border-white/15 hover:border-brand-500/40 focus-within:border-brand-500 rounded-2xl shadow-[0_16px_44px_rgba(0,0,0,0.65)] w-[min(400px,calc(100%-340px))] min-w-[200px] transition-all"
              >
                <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-brand-500/25 to-purple-500/25 border border-brand-500/30 flex items-center justify-center shrink-0">
                  <Icons.Sparkles className="w-3.5 h-3.5 text-brand-400" />
                </div>
                <input
                  name="floatingAgentPrompt"
                  type="text"
                  placeholder="Ask Kreathief Agent to design anything..."
                  className="flex-1 bg-transparent text-xs text-white placeholder-gray-400 focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-[11px] font-bold transition-colors shrink-0 shadow-[0_0_12px_rgba(125,42,232,0.35)]"
                >
                  Ask AI
                </button>
              </form>
            )}

            {activeTab === NavTab.MOCKUP && !isMobile && (
              <div className="absolute inset-0 z-[100] bg-surface-dark-2 flex animate-in fade-in slide-in-from-right duration-300">
                <div className="flex-1 relative overflow-hidden flex flex-row">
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
                      onClose={() => useStore.getState().setActiveTab(NavTab.TEMPLATES)}
                    />
                  </React.Suspense>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Floating Panels */}
        {!isMobile && (
          <React.Suspense fallback={null}>
            <ComponentPropertiesPanel />
          </React.Suspense>
        )}

        {/* Right Panel (AI Overlay / Agent) */}
        {showAIOverlay && (
          <div
            className={
              isMobile
                ? 'fixed inset-0 z-[150] bg-[#0d0d14] flex flex-col'
                : 'flex flex-col w-[380px] bg-[#0d0d14]/95 backdrop-blur-2xl border-l border-white/10 shrink-0 z-30 shadow-[-20px_0_50px_rgba(0,0,0,0.45)]'
            }
          >
            {/* Panel content (Unified Agent Interface) */}
            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col relative">
              <React.Suspense
                fallback={
                  <div className="flex items-center justify-center h-32">
                    <div className="w-5 h-5 rounded-full border-2 border-brand-600 border-t-transparent animate-spin" />
                  </div>
                }
              >
                <AssistantPanel
                  getCanvasSnapshot={handleExportDataUrl || (async () => '')}
                  onStartDesign={handleStartDesign}
                  onClose={() => setShowAIOverlay(false)}
                />
              </React.Suspense>
            </div>
          </div>
        )}

        {showReviewPanel && (
          <React.Suspense fallback={null}>
            <ReviewCommentsPanel projectId={projectId} onClose={() => useStore.getState().setShowReviewPanel(false)} />
          </React.Suspense>
        )}
      </div>

      <MobileNavBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          useStore.getState().setActiveTab(tab);
          setIsBottomSheetOpen(true);
          haptics.selection();
        }}
      />

      {isMobile && <MobileTransformController />}

      <MobileQuickActions />

      {isMobile && (
        <MobileToolbar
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
      )}

      {isMobile && contextMenuLayerId && (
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

      <BottomSheet isOpen={isBottomSheetOpen} onClose={() => setIsBottomSheetOpen(false)} title={activeTab}>
        <SidePanel
          onGenerate={handleGenerate}
          onApplyTheme={(colors) => useStore.getState().applyBrandColors(colors)}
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

      <ErrorBoundary componentName="Modals" variant="widget">
        <React.Suspense fallback={null}>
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

      <MlModelProgressToast />
    </div>
  );
};
