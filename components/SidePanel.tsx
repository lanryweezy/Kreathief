import React from 'react';
import { motion } from 'framer-motion';
import { NavTab, TextLayer, AnimationSettings } from '../types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { ErrorBoundary } from './ErrorBoundary';
import { Icons } from '../constants';

const TextEffectsPanel = React.lazy(() =>
  import('./panels/TextEffectsPanel').then((m) => ({ default: m.TextEffectsPanel }))
);
const TemplatesPanel = React.lazy(() => import('./panels/TemplatesPanel'));
const BrandPanel = React.lazy(() => import('./panels/BrandPanel'));
const ElementsPanel = React.lazy(() => import('./panels/ElementsPanel').then((m) => ({ default: m.ElementsPanel })));

const LayersPanel = React.lazy(() => import('./panels/LayersPanel'));
const DrawPanel = React.lazy(() => import('./panels/DrawPanel'));
const MediaPanel = React.lazy(() => import('./panels/MediaPanel'));
const TextPanel = React.lazy(() => import('./panels/TextPanel'));
const UploadsPanel = React.lazy(() => import('./panels/UploadsPanel'));
const AssetsPanel = React.lazy(() => import('./panels/AssetsPanel'));
const ComponentsPanel = React.lazy(() => import('./panels/ComponentsPanel'));
const TexturesPanel = React.lazy(() => import('./panels/TexturesPanel').then((m) => ({ default: m.TexturesPanel })));
const MotionPanel = React.lazy(() => import('./panels/MotionPanel').then((m) => ({ default: m.MotionPanel })));
const AccessibilityPanel = React.lazy(() =>
  import('./panels/AccessibilityPanel').then((m) => ({ default: m.AccessibilityPanel }))
);
const MockupPanel = React.lazy(() => import('./panels/MockupPanel').then((m) => ({ default: m.MockupPanel })));
const TextAgentPanel = React.lazy(() => import('./panels/TextAgentPanel').then((m) => ({ default: m.TextAgentPanel })));

import { ListSkeleton, GridSkeleton, CardSkeleton, BrandKitSkeleton } from './Skeleton';

const EMPTY_LAYER_IDS: string[] = [];
const EMPTY_LAYERS: any[] = [];

const PanelLoading = ({ tab }: { tab: NavTab }) => {
  switch (tab) {
    case NavTab.BRAND:
      return <BrandKitSkeleton items={4} />;
    case NavTab.LAYERS:
    case NavTab.TEXT:
    case NavTab.MOTION:
      return <ListSkeleton items={8} />;
    case NavTab.TEMPLATES:
    case NavTab.ELEMENTS:
    case NavTab.MEDIA:
    case NavTab.PHOTOS:
    case NavTab.UPLOADS:
    case NavTab.TEXTURES:
      return (
        <div className="p-3 space-y-3">
          <div className="h-9 w-full rounded-lg bg-white/[0.06] animate-pulse" />
          <div className="flex gap-1.5">
            <div className="h-6 w-14 rounded-full bg-white/[0.05] animate-pulse" />
            <div className="h-6 w-16 rounded-full bg-white/[0.05] animate-pulse" />
            <div className="h-6 w-14 rounded-full bg-white/[0.05] animate-pulse" />
          </div>
          <GridSkeleton items={8} />
        </div>
      );
    case NavTab.MOCKUP:
    case NavTab.ASSISTANT:
      return (
        <div className="space-y-4 pt-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      );
    default:
      return <GridSkeleton items={6} />;
  }
};

interface SidePanelProps {
  onGenerate: () => void;
  onApplyTheme: (colors: string[]) => void;
  onApplyLayout: (typeOrShapes: any) => void;
  getCanvasSnapshot?: () => Promise<string>;
  uploadedImage: string | null;
  onStartDesign?: (prompt: string) => void;
  onPreviewMotion: (settings: AnimationSettings) => void;
}

export const SidePanel = React.memo(
  ({
    onGenerate,
    onApplyTheme,
    onApplyLayout,
    getCanvasSnapshot,
    uploadedImage,
    onStartDesign,
    onPreviewMotion,
  }: SidePanelProps) => {
    const {
      activeArtboardId,
      activeTab,
      updateLayer,
      setPenMode,
      brushColor,
      setBrushColor,
      brushSize,
      setBrushSize,
      isPenMode,
      brushOpacity,
      setBrushOpacity,
      brushType,
      setBrushType,
      brushSmoothing,
      setBrushSmoothing,
      brushJitter,
      setBrushJitter,
      setPrompt,
      setAspectRatio,
      setMode,
      handleApplyTemplate,
    } = useStore(
      useShallow((state) => ({
        activeArtboardId: state.activeArtboardId,
        activeTab: state.activeTab,
        updateLayer: state.updateLayer,
        setPenMode: state.setPenMode,
        brushColor: state.brushColor,
        setBrushColor: state.setBrushColor,
        brushSize: state.brushSize,
        setBrushSize: state.setBrushSize,
        isPenMode: state.isPenMode,
        brushOpacity: state.brushOpacity,
        setBrushOpacity: state.setBrushOpacity,
        brushType: state.brushType,
        setBrushType: state.setBrushType,
        brushSmoothing: state.brushSmoothing,
        setBrushSmoothing: state.setBrushSmoothing,
        brushJitter: state.brushJitter,
        setBrushJitter: state.setBrushJitter,
        setPrompt: state.setPrompt,
        setAspectRatio: state.setAspectRatio,
        setMode: state.setMode,
        handleApplyTemplate: state.handleApplyTemplate,
      }))
    );

    const rawSelectedLayerIds = useStore((state) => state.selectedLayerIds);
    const selectedLayerIds = Array.isArray(rawSelectedLayerIds) ? rawSelectedLayerIds : EMPTY_LAYER_IDS;

    const activeArtboard = useStore((state) =>
      Array.isArray(state.artboards) ? state.artboards.find((a: any) => a.id === activeArtboardId) : undefined
    );
    const layers = Array.isArray(activeArtboard?.layers) ? activeArtboard.layers : EMPTY_LAYERS;

    const selectedLayerId = selectedLayerIds.length > 0 ? selectedLayerIds[selectedLayerIds.length - 1] : null;
    const selectedLayer = React.useMemo(
      () => (selectedLayerId ? layers.find((l: any) => l?.id === selectedLayerId) || null : null),
      [layers, selectedLayerId]
    );
    const selectedTextLayer = selectedLayer?.type === 'text' ? (selectedLayer as TextLayer) : null;

    React.useEffect(() => {
      const handleOpenTextAgent = () => useStore.getState().setActiveTab(NavTab.TEXT_AGENT);
      document.addEventListener('open-text-agent', handleOpenTextAgent);
      return () => {
        document.removeEventListener('open-text-agent', handleOpenTextAgent);
      };
    }, []);

    return (
      <ErrorBoundary componentName="SidePanel" variant="widget">
        <motion.div
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ type: 'spring', damping: 25, stiffness: 120 }}
          id="side-panel"
          data-testid="side-panel"
          className="w-full md:w-[320px] bg-transparent md:bg-surface-dark-2/95 md:backdrop-blur-xl border-r border-white/5 flex flex-col z-dropdown shrink-0 shadow-2xl relative overflow-y-auto overflow-x-hidden custom-scrollbar"
        >
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="min-h-full flex flex-col"
          >
            <ErrorBoundary key={`tab-boundary-${activeTab}`} componentName={`Panel:${activeTab}`} variant="widget">
              <React.Suspense fallback={<PanelLoading tab={activeTab} />}>
                {activeTab === NavTab.LAYERS && <LayersPanel />}

                {activeTab === NavTab.TEXT && <TextPanel />}

                {activeTab === NavTab.MEDIA && <MediaPanel />}
                {activeTab === NavTab.ELEMENTS && <ElementsPanel />}

                {activeTab === NavTab.UPLOADS && <UploadsPanel />}

                {activeTab === NavTab.PHOTOS && <AssetsPanel />}
                {activeTab === NavTab.TEXTURES && <TexturesPanel />}

                {activeTab === NavTab.TEXT_EFFECTS && selectedTextLayer && (
                  <TextEffectsPanel
                    effects={{
                      color: selectedTextLayer.color,
                      gradient: selectedTextLayer.gradient,
                      depthColor: selectedTextLayer.depthColor,
                      surfaceEffect: selectedTextLayer.surfaceEffect,
                      fontSize: selectedTextLayer.fontSize,
                      styleType: selectedTextLayer.styleType,
                      warpStyle: selectedTextLayer.warpStyle,
                      curve: selectedTextLayer.curve,
                      depth: selectedTextLayer.depth,
                      neonGlow: selectedTextLayer.neonGlow,
                      textShadow: selectedTextLayer.textShadow,
                      textStroke: selectedTextLayer.textStroke,
                      warpParams: (selectedTextLayer as any).warpParams,
                    }}
                    onChange={(newEffects) => {
                      updateLayer(selectedTextLayer.id, newEffects as Partial<TextLayer>);
                    }}
                  />
                )}

                {activeTab === NavTab.TEXT_EFFECTS && !selectedTextLayer && (
                  <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                    <Icons.Zap className="w-12 h-12 text-gray-600 mb-4" />
                    <h3 className="text-lg font-bold text-white mb-2">Text Effects</h3>
                    <p className="text-sm text-gray-400">
                      Select a text layer to unlock amazing text effects like transformations, shadows, 3D depth, and
                      textures.
                    </p>
                  </div>
                )}

                {activeTab === NavTab.TEMPLATES && (
                  <TemplatesPanel
                    onApplyTemplate={handleApplyTemplate}
                    setPrompt={setPrompt}
                    setAspectRatio={setAspectRatio}
                    onSetMode={setMode}
                    onApplyLayout={onApplyLayout}
                    onApplyTheme={onApplyTheme}
                  />
                )}

                {activeTab === NavTab.BRAND && <BrandPanel />}
                {activeTab === NavTab.COMPONENTS && <ComponentsPanel />}

                {activeTab === NavTab.DRAW && (
                  <DrawPanel
                    brushColor={brushColor}
                    setBrushColor={setBrushColor}
                    brushSize={brushSize}
                    setBrushSize={setBrushSize}
                    isDrawing={isPenMode}
                    setIsDrawing={setPenMode}
                    brushOpacity={brushOpacity}
                    setBrushOpacity={setBrushOpacity}
                    brushType={brushType}
                    setBrushType={setBrushType}
                    brushSmoothing={brushSmoothing}
                    setBrushSmoothing={setBrushSmoothing}
                    brushJitter={brushJitter}
                    onFinishDrawing={() => {
                      if (useStore.getState().autoSelectAfterDraw) {
                        setPenMode(false);
                        useStore.getState().setActiveTab(NavTab.LAYERS);
                      }
                    }}
                  />
                )}

                {activeTab === NavTab.MOCKUP && (
                  <MockupPanel onExportForMockup={getCanvasSnapshot || (async () => '')} />
                )}

                {activeTab === NavTab.MOTION && <MotionPanel onPreviewMotion={onPreviewMotion} />}

                {activeTab === NavTab.ACCESSIBILITY && <AccessibilityPanel />}

                {activeTab === NavTab.TEXT_AGENT && (
                  <TextAgentPanel selectedLayer={selectedLayer?.type === 'text' ? (selectedLayer as any) : undefined} />
                )}
              </React.Suspense>
            </ErrorBoundary>
          </motion.div>
        </motion.div>
      </ErrorBoundary>
    );
  }
);

SidePanel.displayName = 'SidePanel';
