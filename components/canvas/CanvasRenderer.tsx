import React from 'react';
import { useStore } from '../../store/useStore';
import { Artboard, Layer, AnimationSettings, CanvasFilters, ResizeHandle } from '../../types';
import { CanvasLayerRenderer } from '../CanvasLayerRenderer';
import { ArtisticFilters } from '../ArtisticFilters';
import { buildFilterString } from '../../utils/layers';
import { SmartSuggestions } from './SmartSuggestions';
import { SmartSnap } from './SmartSnap';
import { SmartSuggestion } from '../../hooks/useSmartInteraction';
import { ErrorBoundary } from '../ErrorBoundary';
import { CropOverlay } from './CropOverlay';
import { useBitmapCache } from '../../hooks/canvas/useBitmapCache';
import { Icons } from '../../constants';
import { MaskPanCropOverlay } from './MaskPanCropOverlay';
import { auditArtboardCmykGamut } from '../../utils/cmykSoftProof';
import { colorManagement } from '../../services/colorManagement';
import { ArtboardMotionOverlayCanvas } from '../motion/ArtboardMotionOverlayCanvas';
import { SocialSafeZonesOverlay } from '../motion/SocialSafeZonesOverlay';
import { SyncedVideoElement } from '../motion/SyncedVideoElement';
import { evaluateCameraAtTime } from '../../utils/motion/motionEngine';
import type { ArtboardMotionSettings } from '../../types';

const ArtboardCameraStage: React.FC<{
  motionSettings?: ArtboardMotionSettings;
  children: React.ReactNode;
}> = React.memo(({ motionSettings, children }) => {
  const hasCamera = Boolean(motionSettings?.camera && motionSettings.camera !== 'static');
  const isTimelineActive = useStore((s) =>
    hasCamera ? Boolean(s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0) : false
  );
  const motionTime = useStore((s) =>
    hasCamera && (s.motionIsPlaying || s.showMotionTimeline || (s.motionCurrentTime ?? 0) > 0) ? s.motionCurrentTime : 0
  );
  const motionDuration = useStore((s) => (hasCamera ? s.motionDuration || 5 : 5));

  if (!hasCamera || !isTimelineActive) {
    return <>{children}</>;
  }

  const cam = evaluateCameraAtTime(motionSettings, motionTime, motionDuration);
  return (
    <div
      className="absolute inset-0 w-full h-full"
      style={{
        transform: `translate3d(${cam.tx.toFixed(2)}px, ${cam.ty.toFixed(2)}px, 0) scale(${cam.scale.toFixed(4)}) rotate(${cam.rotateDeg.toFixed(3)}deg)`,
        transformOrigin: 'center center',
        willChange: 'transform',
      }}
    >
      {children}
    </div>
  );
});
ArtboardCameraStage.displayName = 'ArtboardCameraStage';

const noop = () => {};
const EMPTY_SUGGESTIONS: SmartSuggestion[] = [];
const EMPTY_LAYERS: Layer[] = [];
const ZERO_OFFSET = { x: 0, y: 0 };

interface CanvasRendererProps {
  artboards: Artboard[];
  activeArtboardId: string | null;
  canvasBackgroundColor: string;
  canvasFilters: CanvasFilters;
  zoom: number;
  getEffectiveLayer: (layer: Layer) => Layer;
  onLayerRef: (id: string, el: HTMLDivElement | null) => void;
  handleMouseDownLayer: (e: React.MouseEvent | React.PointerEvent, layer: Layer) => void;
  handleResizeStart: (e: React.MouseEvent, layer: Layer, handle: ResizeHandle) => void;
  handleRotateStart: (e: React.MouseEvent, layer: Layer) => void;
  handleContextMenu: (e: React.MouseEvent, layerId: string) => void;
  handleTextDoubleClick: (e: React.MouseEvent, layer: any) => boolean | void;
  handleDropShape: (e: React.DragEvent, layerId: string) => void;
  onDoubleClickLayer?: (layer: Layer) => void;
  editingTextId: string | null;
  textEditRef: React.RefObject<HTMLDivElement>;
  finishEditingText: () => void;
  editingPathId: string | null;
  onUpdatePath?: (id: string, updates: any) => void;
  previewAnimation?: AnimationSettings;
  selectedLayerId: string | null;
  selectedLayerIds: string[];
  hoveredLayerId: string | null;
  setHoveredLayerId: (id: string | null) => void;
  setActiveArtboardId: (id: string) => void;
  showGrid: boolean;
  gridSize?: number;
  gridColor?: string;
  gridStyle?: 'lines' | 'dots';
  isDrawing: boolean;
  isRefining: boolean;
  isVectorPenMode?: boolean;
  isInteracting?: boolean;
  drawingCanvasRef: React.RefObject<HTMLCanvasElement>;
  refineCanvasRef: React.RefObject<HTMLCanvasElement>;
  handleDrawingMouseDown: (e: React.PointerEvent | React.MouseEvent) => void;
  handleDrawingMouseMove: (e: React.PointerEvent | React.MouseEvent) => void;
  handleDrawingMouseUp: (e?: React.PointerEvent | React.MouseEvent) => void;
  handleRefineMouseDown?: (e: React.PointerEvent | React.MouseEvent) => void;
  handleRefineMouseMove?: (e: React.PointerEvent | React.MouseEvent) => void;
  handleRefineMouseUp?: (e?: React.PointerEvent | React.MouseEvent) => void;
  isLassoMode: boolean;
  localLassoPoints: { x: number; y: number }[];
  booleanPreview: { path: string; operation: string } | null;
  viewportBounds: { x: number; y: number; width: number; height: number } | null;
  suggestions?: SmartSuggestion[];
  onDismissSuggestion?: (id: string) => void;
  onApplySuggestion?: (suggestion: SmartSuggestion) => void;
  allLayers?: Layer[];
  interactionPreviewUpdates?: Record<string, Partial<Layer>>;
  isAltCloneDragging?: boolean;
}

interface ArtboardItemProps {
  artboard: Artboard;
  artboardIndex: number;
  totalArtboards: number;
  activeArtboardId: string | null;
  canvasBackgroundColor: string;
  canvasFilters: CanvasFilters;
  zoom: number;
  getEffectiveLayer: (layer: Layer) => Layer;
  onLayerRef: (id: string, el: HTMLDivElement | null) => void;
  handleMouseDownLayer: (e: React.MouseEvent | React.PointerEvent, layer: Layer) => void;
  handleResizeStart: (e: React.MouseEvent, layer: Layer, handle: ResizeHandle) => void;
  handleRotateStart: (e: React.MouseEvent, layer: Layer) => void;
  handleContextMenu: (e: React.MouseEvent, layerId: string) => void;
  handleTextDoubleClick: (e: React.MouseEvent, layer: any) => boolean | void;
  handleDropShape: (e: React.DragEvent, layerId: string) => void;
  onDoubleClickLayer?: (layer: Layer) => void;
  editingTextId: string | null;
  textEditRef: React.RefObject<HTMLDivElement>;
  finishEditingText: () => void;
  editingPathId: string | null;
  onUpdatePath?: (id: string, updates: any) => void;
  previewAnimation?: AnimationSettings;
  selectedLayerId: string | null;
  selectedLayerIds: string[];
  hoveredLayerId: string | null;
  setHoveredLayerId: (id: string | null) => void;
  setActiveArtboardId: (id: string) => void;
  showGrid: boolean;
  gridSize?: number;
  gridColor?: string;
  gridStyle?: 'lines' | 'dots';
  isDrawing: boolean;
  isRefining: boolean;
  isInteracting?: boolean;
  isVectorPenMode?: boolean;
  drawingCanvasRef: React.RefObject<HTMLCanvasElement>;
  refineCanvasRef: React.RefObject<HTMLCanvasElement>;
  handleDrawingMouseDown: (e: React.PointerEvent | React.MouseEvent) => void;
  handleDrawingMouseMove: (e: React.PointerEvent | React.MouseEvent) => void;
  handleDrawingMouseUp: (e?: React.PointerEvent | React.MouseEvent) => void;
  handleRefineMouseDown?: (e: React.PointerEvent | React.MouseEvent) => void;
  handleRefineMouseMove?: (e: React.PointerEvent | React.MouseEvent) => void;
  handleRefineMouseUp?: (e?: React.PointerEvent | React.MouseEvent) => void;
  isLassoMode: boolean;
  localLassoPoints: { x: number; y: number }[];
  booleanPreview: { path: string; operation: string } | null;
  viewportBounds: { x: number; y: number; width: number; height: number } | null;
  interactionPreviewUpdates?: Record<string, Partial<Layer>>;
  isAltCloneDragging?: boolean;
}

const ArtboardItem = React.memo(
  ({
    artboard,
    artboardIndex,
    totalArtboards,
    activeArtboardId,
    canvasBackgroundColor,
    canvasFilters,
    zoom,
    getEffectiveLayer,
    onLayerRef,
    handleMouseDownLayer,
    handleResizeStart,
    handleRotateStart,
    handleContextMenu,
    handleTextDoubleClick,
    handleDropShape,
    onDoubleClickLayer,
    editingTextId,
    textEditRef,
    finishEditingText,
    editingPathId,
    onUpdatePath,
    previewAnimation,
    selectedLayerId,
    selectedLayerIds,
    hoveredLayerId,
    setHoveredLayerId,
    setActiveArtboardId,
    showGrid,
    gridSize = 20,
    gridColor = '#7c3aed',
    gridStyle = 'lines',
    isDrawing,
    isRefining,
    isVectorPenMode = false,
    drawingCanvasRef,
    refineCanvasRef,
    handleDrawingMouseDown,
    handleDrawingMouseMove,
    handleDrawingMouseUp,
    handleRefineMouseDown,
    handleRefineMouseMove,
    handleRefineMouseUp,
    isLassoMode,
    localLassoPoints,
    booleanPreview,
    viewportBounds,
    isInteracting,
    interactionPreviewUpdates,
    isAltCloneDragging = false,
  }: ArtboardItemProps) => {
    const isExporting = useStore((state) => state.isExporting);
    const hoveredMaskBoundary = useStore((state) => state.hoveredMaskBoundary);
    const cmykSoftProof = useStore((state) => state.cmykSoftProof);
    const [cmykEngineVersion, setCmykEngineVersion] = React.useState(0);
    React.useEffect(() => {
      if (!cmykSoftProof) {
        return;
      }
      return colorManagement.subscribe(() => setCmykEngineVersion((v) => v + 1));
    }, [cmykSoftProof]);
    const maskCropLayerId = useStore((state) => state.maskCropLayerId);
    const duplicateArtboard = useStore((state) => state.duplicateArtboard);
    const deleteArtboard = useStore((state) => state.deleteArtboard);
    const isCropMode = useStore((state) => state.isCropMode);
    const croppingLayerId = useStore((state) => state.croppingLayerId);
    const croppingLayer = React.useMemo(() => {
      if (!isCropMode || !croppingLayerId) {
        return null;
      }
      const found = artboard.layers.find((l) => l.id === croppingLayerId);
      return found && found.type === 'image' ? found : null;
    }, [isCropMode, croppingLayerId, artboard.layers]);
    const maskCropLayer = React.useMemo(() => {
      if (!maskCropLayerId) {
        return null;
      }
      return artboard.layers.find((l) => l.id === maskCropLayerId) || null;
    }, [artboard.layers, maskCropLayerId]);
    const gamutLayerWarnings = React.useMemo(() => {
      if (!cmykSoftProof || isExporting) {
        return [];
      }
      const report = auditArtboardCmykGamut(artboard, canvasBackgroundColor);
      const byLayer = new Map<string, (typeof report.findings)[number]>();
      for (const f of report.findings) {
        if (f.property === 'background') {
          continue;
        }
        const prev = byLayer.get(f.layerId);
        if (!prev || (f.severity === 'critical' && prev.severity !== 'critical')) {
          byLayer.set(f.layerId, f);
        }
      }
      return Array.from(byLayer.values());
    }, [cmykSoftProof, isExporting, artboard, canvasBackgroundColor, cmykEngineVersion]);

    const { cachedSegments, cachedLayerIds } = useBitmapCache(artboard.layers, selectedLayerIds, zoom, isInteracting);

    const effectiveLayers = React.useMemo(() => {
      const layers = artboard.layers || [];
      // Skip map if getEffectiveLayer is basically an identity function and we don't have cached layers
      const isIdentity =
        (!getEffectiveLayer || (layers.length > 0 && getEffectiveLayer(layers[0]) === layers[0])) &&
        cachedLayerIds.size === 0;
      if (isIdentity) {
        return layers;
      }
      // Map to effective layers (e.g. groups) and remove duplicates and nulls
      // Bolt: Use a single pass to map, filter, and unique to avoid O(N) intermediate allocations
      const uniqueMap = new Map<string, Layer>();
      for (const l of layers) {
        if (cachedLayerIds.has(l.id)) {
          continue;
        }
        const effective = getEffectiveLayer(l);
        if (effective) {
          uniqueMap.set(effective.id, effective as Layer);
        }
      }
      return Array.from(uniqueMap.values());
    }, [artboard.layers, getEffectiveLayer, cachedLayerIds]);

    const handleArtboardClick = React.useCallback(() => {
      setActiveArtboardId(artboard.id);
    }, [setActiveArtboardId, artboard.id]);

    const handleAddArtboardClick = React.useCallback((e: React.MouseEvent) => {
      e.stopPropagation();
      useStore.getState().addArtboard();
    }, []);

    // Viewport virtualization: skip deep DOM layer evaluation for off-screen inactive artboards
    const isOffscreen = React.useMemo(() => {
      if (isExporting || !viewportBounds || activeArtboardId === artboard.id || artboard.layers.length <= 5) {
        return false;
      }
      const buffer = 200;
      const abRight = artboard.x + artboard.width;
      const abBottom = artboard.y + artboard.height;
      const vpRight = viewportBounds.x + viewportBounds.width;
      const vpBottom = viewportBounds.y + viewportBounds.height;
      return (
        abRight < viewportBounds.x - buffer ||
        artboard.x > vpRight + buffer ||
        abBottom < viewportBounds.y - buffer ||
        artboard.y > vpBottom + buffer
      );
    }, [
      isExporting,
      viewportBounds,
      activeArtboardId,
      artboard.id,
      artboard.x,
      artboard.y,
      artboard.width,
      artboard.height,
      artboard.layers.length,
    ]);

    return (
      <div
        key={artboard.id}
        data-artboard-id={artboard.id}
        className="absolute pointer-events-auto design-artboard"
        style={{
          left: artboard.x,
          top: artboard.y,
          width: artboard.width,
          height: artboard.height,
        }}
        onClick={handleArtboardClick}
      >
        {/* Artboard Header — inverse-scale below 70% zoom so labels stay legible at overview framing */}
        <div
          className="absolute bottom-full mb-2.5 left-0 flex items-center gap-3 pointer-events-auto"
          style={
            zoom < 0.7
              ? {
                  transform: `scale(${Math.min(2.6, 0.7 / Math.max(zoom, 0.12)).toFixed(3)})`,
                  transformOrigin: 'left bottom',
                }
              : undefined
          }
        >
          <div className="flex flex-col shadow-lg">
            <span className="text-[16px] font-black text-white uppercase tracking-wider whitespace-nowrap bg-surface-dark-3 px-3.5 py-2 rounded-t-xl border-x border-t border-white/15 flex items-center gap-2.5">
              <span className="text-gray-400 font-mono">{String(artboardIndex + 1).padStart(2, '0')}</span>
              <span>{String(artboard.name || 'Untitled')}</span>
              <button
                onClick={handleAddArtboardClick}
                className="w-8 h-8 flex items-center justify-center bg-green-500/20 text-green-400 border border-green-500/40 rounded-md hover:bg-green-500 hover:text-white transition-all cursor-pointer text-xl font-black leading-none"
                title="Add Page"
                aria-label="Add Page"
                type="button"
              >
                +
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  duplicateArtboard(artboard.id);
                }}
                data-testid={`duplicate-artboard-${artboard.id}`}
                className="w-8 h-8 flex items-center justify-center bg-white/10 text-gray-200 border border-white/20 rounded-md hover:bg-brand-500 hover:text-white hover:border-brand-400 transition-all cursor-pointer"
                title="Duplicate Page"
                aria-label="Duplicate Page"
                type="button"
              >
                <Icons.Copy className="w-5 h-5" />
              </button>
              {totalArtboards > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteArtboard(artboard.id);
                  }}
                  data-testid={`delete-artboard-${artboard.id}`}
                  className="w-8 h-8 flex items-center justify-center bg-white/10 text-gray-300 border border-white/20 rounded-md hover:bg-rose-500 hover:text-white hover:border-rose-400 transition-all cursor-pointer"
                  title="Delete Page"
                  aria-label="Delete Page"
                  type="button"
                >
                  <Icons.Trash className="w-5 h-5" />
                </button>
              )}
            </span>
            <span className="text-[13px] font-bold text-gray-400 bg-black/50 px-3.5 py-1 rounded-b-xl border-x border-b border-white/10">
              {artboard.width} × {artboard.height}
            </span>
          </div>
        </div>

        <div
          data-artboard-content={artboard.id}
          onScroll={(e) => {
            if (e.currentTarget.scrollTop !== 0 || e.currentTarget.scrollLeft !== 0) {
              e.currentTarget.scrollTop = 0;
              e.currentTarget.scrollLeft = 0;
            }
          }}
          className={`relative shadow-2xl bg-white overflow-hidden ${
            activeArtboardId === artboard.id && !isExporting ? 'ring-2 ring-brand-600/50' : 'ring-1 ring-white/10'
          }`}
          style={{
            width: artboard.width,
            height: artboard.height,
            backgroundColor: artboard.backgroundColor || canvasBackgroundColor,
            filter: (() => {
              const baseFilter = activeArtboardId === artboard.id ? buildFilterString(canvasFilters) : 'none';
              if (!cmykSoftProof || isExporting) {
                return baseFilter;
              }
              return !baseFilter || baseFilter === 'none'
                ? 'url(#cmyk-soft-proof-filter)'
                : `${baseFilter} url(#cmyk-soft-proof-filter)`;
            })(),
            opacity: activeArtboardId === artboard.id ? canvasFilters.opacity : 1,
          }}
        >
          <ArtboardCameraStage motionSettings={artboard.motionSettings}>
            {/* Render Cached Bitmap Segments at their exact padded bounds and z-order */}
            {cachedSegments.map((seg) => (
              <img
                key={seg.id}
                src={seg.url}
                alt="Cached static brush strokes"
                data-testid="bitmap-cache-segment"
                className="absolute pointer-events-none select-none"
                style={{
                  left: seg.x,
                  top: seg.y,
                  width: seg.width,
                  height: seg.height,
                  zIndex: seg.zIndex,
                }}
              />
            ))}

            {/* Artboard Texture Overlay Layer */}
            {artboard.textureOverlay &&
              (() => {
                const cat = artboard.textureOverlay.category;
                const isFullBleed =
                  cat === 'light-leak' ||
                  cat === 'gradient' ||
                  cat === 'liquid' ||
                  cat === 'holographic' ||
                  cat === 'foil';
                return (
                  <div
                    data-testid={`artboard-texture-overlay-${artboard.textureOverlay.id}`}
                    className="absolute inset-0 w-full h-full pointer-events-none z-[999]"
                    style={{
                      backgroundImage: `url("${artboard.textureOverlay.svgDataUri}")`,
                      backgroundRepeat: isFullBleed ? 'no-repeat' : 'repeat',
                      backgroundSize: isFullBleed
                        ? '100% 100%'
                        : artboard.textureOverlay.scale && artboard.textureOverlay.scale !== 1
                          ? `${artboard.textureOverlay.scale * 100}%`
                          : 'auto',
                      opacity: artboard.textureOverlay.opacity,
                      mixBlendMode: artboard.textureOverlay.blendMode as any,
                      filter: artboard.textureOverlay.invert ? 'invert(1)' : undefined,
                    }}
                  />
                );
              })()}

            {artboard.motionSettings?.videoBackdrop?.src && (
              <div
                data-testid={`artboard-video-backdrop-${artboard.id}`}
                className="absolute inset-0 w-full h-full pointer-events-none z-0 overflow-hidden"
                style={{ opacity: artboard.motionSettings.videoBackdrop.opacity ?? 1 }}
              >
                <SyncedVideoElement
                  src={artboard.motionSettings.videoBackdrop.src}
                  poster={artboard.motionSettings.videoBackdrop.posterSrc}
                  loop={artboard.motionSettings.videoBackdrop.loop !== false}
                  muted={artboard.motionSettings.videoBackdrop.muted !== false}
                  volume={artboard.motionSettings.videoBackdrop.volume ?? 0.85}
                  startOffset={artboard.motionSettings.videoBackdrop.startOffset ?? 0}
                  playbackRate={artboard.motionSettings.videoBackdrop.playbackRate ?? 1}
                  fit={artboard.motionSettings.videoBackdrop.fit || 'cover'}
                  className="w-full h-full"
                  testId={`artboard-video-backdrop-el-${artboard.id}`}
                />
                {(artboard.motionSettings.videoBackdrop.vignetteOverlay ?? 0) > 0.01 && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundColor: `rgba(0, 0, 0, ${Math.min(0.75, artboard.motionSettings.videoBackdrop.vignetteOverlay ?? 0)})`,
                    }}
                  />
                )}
              </div>
            )}

            {isOffscreen ? (
              <div
                data-testid={`virtualized-artboard-${artboard.id}`}
                className="absolute inset-0 flex flex-col items-center justify-center bg-black/5 pointer-events-none select-none"
              >
                {cachedSegments.length === 0 && (
                  <span className="text-xs font-bold text-gray-500/70 uppercase tracking-widest">
                    {artboard.layers.length} layers (offscreen)
                  </span>
                )}
              </div>
            ) : (
              <CanvasLayerRenderer
                layers={artboard.layers}
                effectiveLayers={effectiveLayers}
                selectedLayerId={selectedLayerId}
                selectedLayerIds={selectedLayerIds}
                hoveredLayerId={hoveredLayerId}
                setHoveredLayerId={setHoveredLayerId}
                setLayerRef={onLayerRef}
                handleMouseDownLayer={handleMouseDownLayer}
                handleResizeStart={handleResizeStart}
                handleRotateStart={handleRotateStart}
                handleContextMenu={handleContextMenu}
                handleTextDoubleClick={handleTextDoubleClick}
                handleDropShape={handleDropShape}
                onDoubleClickLayer={onDoubleClickLayer}
                editingTextId={editingTextId}
                textEditRef={textEditRef}
                finishEditingText={finishEditingText}
                editingPathId={editingPathId}
                onUpdatePath={onUpdatePath || noop}
                zoom={zoom}
                previewAnimation={previewAnimation}
                interactionPreviewUpdates={interactionPreviewUpdates}
                isAltCloneDragging={isAltCloneDragging && activeArtboardId === artboard.id}
                viewportBounds={
                  viewportBounds
                    ? {
                        ...viewportBounds,
                        x: viewportBounds.x - artboard.x,
                        y: viewportBounds.y - artboard.y,
                      }
                    : null
                }
              />
            )}
          </ArtboardCameraStage>

          {/* Animated Procedural FX Overlay (Gold Dust, Confetti, Club Lasers, Light Leak) */}
          <ArtboardMotionOverlayCanvas
            width={artboard.width}
            height={artboard.height}
            motionSettings={artboard.motionSettings}
          />

          {/* Global Texture/Grain Overlay */}
          {(canvasFilters.overlayTexture || (canvasFilters as any).overlayTexture) && (
            <div
              className="absolute inset-0 pointer-events-none z-[100]"
              style={{
                backgroundImage: `url(${canvasFilters.overlayTexture || (canvasFilters as any).overlayTexture})`,
                backgroundSize: 'cover',
                backgroundRepeat: 'no-repeat',
                mixBlendMode: (canvasFilters.textureBlendMode || 'overlay') as any,
                opacity: canvasFilters.opacity,
              }}
            />
          )}

          {activeArtboardId === artboard.id && !isExporting && (
            <>
              <SocialSafeZonesOverlay preset={artboard.motionSettings?.socialSafeZone} />

              {showGrid && (
                <div
                  className="absolute inset-0 pointer-events-none z-[60]"
                  style={{
                    opacity: 0.25,
                    backgroundImage:
                      gridStyle === 'dots'
                        ? `radial-gradient(${gridColor} 1.5px, transparent 1.5px)`
                        : `linear-gradient(${gridColor} 1px, transparent 1px), linear-gradient(90deg, ${gridColor} 1px, transparent 1px)`,
                    backgroundSize: `${gridSize}px ${gridSize}px`,
                  }}
                />
              )}

              {isRefining &&
                (() => {
                  const refiningLayer = artboard.layers.find((l) => l.id === selectedLayerId && l.type === 'image');
                  if (!refiningLayer) {
                    return null;
                  }
                  return (
                    <div
                      data-testid="image-eraser-checkerboard"
                      className="absolute pointer-events-none z-[1] border border-dashed border-white/35 rounded-sm"
                      style={{
                        left: refiningLayer.x,
                        top: refiningLayer.y,
                        width: refiningLayer.width,
                        height: refiningLayer.height,
                        transform: refiningLayer.rotation ? `rotate(${refiningLayer.rotation}deg)` : undefined,
                        backgroundImage:
                          'repeating-conic-gradient(rgba(255,255,255,0.14) 0% 25%, rgba(24,24,27,0.72) 0% 50%)',
                        backgroundSize: '16px 16px',
                      }}
                    />
                  );
                })()}

              {(isDrawing || isRefining) && !isVectorPenMode && (
                <canvas
                  ref={isRefining ? refineCanvasRef : drawingCanvasRef}
                  data-testid={isRefining ? 'refine-canvas' : 'drawing-canvas'}
                  className="absolute inset-0 z-[70] cursor-none touch-none"
                  width={artboard.width}
                  height={artboard.height}
                  onPointerDown={isRefining ? handleRefineMouseDown : handleDrawingMouseDown}
                  onPointerMove={isRefining ? handleRefineMouseMove : handleDrawingMouseMove}
                  onPointerUp={isRefining ? handleRefineMouseUp : handleDrawingMouseUp}
                />
              )}

              {isLassoMode && (
                <svg className="absolute inset-0 z-[70] pointer-events-none w-full h-full">
                  {localLassoPoints.length > 1 && (
                    <polyline
                      points={localLassoPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="rgba(59, 130, 246, 0.16)"
                      stroke="#3b82f6"
                      strokeWidth={2 / zoom}
                      strokeDasharray="5,5"
                    />
                  )}
                </svg>
              )}

              {booleanPreview && (
                <svg className="absolute inset-0 z-[75] pointer-events-none w-full h-full">
                  <path
                    d={booleanPreview.path}
                    fill="rgba(59, 130, 246, 0.14)"
                    stroke="#3b82f6"
                    strokeWidth={3 / zoom}
                    strokeDasharray={`${6 / zoom},${4 / zoom}`}
                    className="animate-pulse"
                  />
                </svg>
              )}

              {hoveredMaskBoundary && (
                <svg className="absolute inset-0 z-[80] pointer-events-none w-full h-full">
                  <path
                    d={hoveredMaskBoundary.path}
                    fill="rgba(236, 72, 153, 0.2)"
                    stroke="#ec4899"
                    strokeWidth={2 / zoom}
                    className="animate-pulse"
                  />
                </svg>
              )}
            </>
          )}
        </div>

        {/* Crop mode overlay (outside overflow-hidden so controls stay visible) */}
        {croppingLayer && <CropOverlay layer={croppingLayer as any} zoom={zoom} />}

        {/* CMYK out-of-gamut bounding overlays */}
        {cmykSoftProof &&
          !isExporting &&
          gamutLayerWarnings.map((finding) => {
            const flaggedLayer = artboard.layers.find((l) => l.id === finding.layerId);
            if (!flaggedLayer || flaggedLayer.visible === false) {
              return null;
            }
            const isCritical = finding.severity === 'critical';
            return (
              <div
                key={`${finding.layerId}-${finding.property}`}
                data-testid="cmyk-gamut-overlay"
                title={`${finding.reason} (Safe: ${finding.safeHex})`}
                className={`absolute pointer-events-none z-[135] border-2 border-dashed rounded-sm ${
                  isCritical ? 'border-rose-400 bg-rose-500/10' : 'border-amber-400 bg-amber-500/10'
                }`}
                style={{
                  left: flaggedLayer.x,
                  top: flaggedLayer.y,
                  width: flaggedLayer.width || 60,
                  height: flaggedLayer.height || 30,
                  transform: flaggedLayer.rotation ? `rotate(${flaggedLayer.rotation}deg)` : undefined,
                }}
              >
                <span
                  className={`absolute -top-5 left-0 px-1.5 py-0.5 rounded text-[9px] font-bold whitespace-nowrap shadow ${
                    isCritical ? 'bg-rose-500 text-white' : 'bg-amber-400 text-gray-950'
                  }`}
                  style={{
                    transform: `scale(${1 / Math.max(zoom, 0.25)})`,
                    transformOrigin: 'bottom left',
                  }}
                >
                  CMYK Gamut ({finding.hex} -&gt; {finding.safeHex})
                </span>
              </div>
            );
          })}

        {/* Interactive photo pan & zoom inside clipped mask */}
        {maskCropLayer && <MaskPanCropOverlay layer={maskCropLayer as any} zoom={zoom} />}
      </div>
    );
  }
);
ArtboardItem.displayName = 'ArtboardItem';

export const CanvasRenderer: React.FC<CanvasRendererProps> = React.memo(
  ({
    artboards,
    activeArtboardId,
    canvasBackgroundColor,
    canvasFilters,
    zoom,
    getEffectiveLayer,
    onLayerRef,
    handleMouseDownLayer,
    handleResizeStart,
    handleRotateStart,
    handleContextMenu,
    handleTextDoubleClick,
    handleDropShape,
    onDoubleClickLayer,
    editingTextId,
    textEditRef,
    finishEditingText,
    editingPathId,
    onUpdatePath,
    previewAnimation,
    selectedLayerId,
    selectedLayerIds,
    hoveredLayerId,
    setHoveredLayerId,
    setActiveArtboardId,
    showGrid,
    gridSize,
    gridColor,
    gridStyle,
    isDrawing,
    isRefining,
    isVectorPenMode,
    drawingCanvasRef,
    refineCanvasRef,
    handleDrawingMouseDown,
    handleDrawingMouseMove,
    handleDrawingMouseUp,
    handleRefineMouseDown,
    handleRefineMouseMove,
    handleRefineMouseUp,
    isLassoMode,
    localLassoPoints,
    booleanPreview,
    viewportBounds,
    isInteracting,
    interactionPreviewUpdates,
    isAltCloneDragging = false,
    suggestions = EMPTY_SUGGESTIONS,
    onDismissSuggestion = noop,
    onApplySuggestion = noop,
    allLayers = EMPTY_LAYERS,
  }) => {
    const cmykSoftProof = useStore((state) => state.cmykSoftProof);
    const [softProofMatrix, setSoftProofMatrix] = React.useState(() => colorManagement.getSoftProofColorMatrix());

    const activeBoard = React.useMemo(
      () => artboards.find((a) => a.id === activeArtboardId) || artboards[0],
      [artboards, activeArtboardId]
    );
    const activeBoardOffset = React.useMemo(() => {
      const x = activeBoard?.x || 0;
      const y = activeBoard?.y || 0;
      return x === 0 && y === 0 ? ZERO_OFFSET : { x, y };
    }, [activeBoard?.x, activeBoard?.y]);

    React.useEffect(() => {
      if (!cmykSoftProof) {
        return;
      }
      setSoftProofMatrix(colorManagement.getSoftProofColorMatrix());
      return colorManagement.subscribe(() => {
        setSoftProofMatrix(colorManagement.getSoftProofColorMatrix());
      });
    }, [cmykSoftProof]);

    return (
      <>
        <ArtisticFilters />
        <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
          <defs>
            <filter id="cmyk-soft-proof-filter" colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values={softProofMatrix} />
            </filter>
          </defs>
        </svg>
        {artboards.map((artboard, idx) => (
          <ArtboardItem
            key={artboard.id}
            artboard={artboard}
            artboardIndex={idx}
            totalArtboards={artboards.length}
            activeArtboardId={activeArtboardId}
            canvasBackgroundColor={canvasBackgroundColor}
            canvasFilters={canvasFilters}
            zoom={zoom}
            getEffectiveLayer={getEffectiveLayer}
            onLayerRef={onLayerRef}
            handleMouseDownLayer={handleMouseDownLayer}
            handleResizeStart={handleResizeStart}
            handleRotateStart={handleRotateStart}
            handleContextMenu={handleContextMenu}
            handleTextDoubleClick={handleTextDoubleClick}
            handleDropShape={handleDropShape}
            onDoubleClickLayer={onDoubleClickLayer}
            editingTextId={editingTextId}
            textEditRef={textEditRef}
            finishEditingText={finishEditingText}
            editingPathId={editingPathId}
            onUpdatePath={onUpdatePath}
            previewAnimation={previewAnimation}
            selectedLayerId={selectedLayerId}
            selectedLayerIds={selectedLayerIds}
            hoveredLayerId={hoveredLayerId}
            setHoveredLayerId={setHoveredLayerId}
            setActiveArtboardId={setActiveArtboardId}
            showGrid={showGrid}
            gridSize={gridSize}
            gridColor={gridColor}
            gridStyle={gridStyle}
            isDrawing={isDrawing}
            isRefining={isRefining}
            isVectorPenMode={isVectorPenMode}
            isInteracting={isInteracting}
            drawingCanvasRef={drawingCanvasRef}
            refineCanvasRef={refineCanvasRef}
            handleDrawingMouseDown={handleDrawingMouseDown}
            handleDrawingMouseMove={handleDrawingMouseMove}
            handleDrawingMouseUp={handleDrawingMouseUp}
            handleRefineMouseDown={handleRefineMouseDown}
            handleRefineMouseMove={handleRefineMouseMove}
            handleRefineMouseUp={handleRefineMouseUp}
            isLassoMode={isLassoMode}
            localLassoPoints={localLassoPoints}
            booleanPreview={booleanPreview}
            viewportBounds={viewportBounds}
            interactionPreviewUpdates={interactionPreviewUpdates}
            isAltCloneDragging={isAltCloneDragging}
          />
        ))}

        <ErrorBoundary componentName="SmartSuggestions" variant="widget">
          <SmartSuggestions
            suggestions={suggestions}
            onDismiss={onDismissSuggestion}
            onApply={onApplySuggestion}
            selectedIds={selectedLayerIds}
            layers={allLayers}
            zoom={zoom}
          />
        </ErrorBoundary>

        <ErrorBoundary componentName="SmartSnap" variant="widget">
          <SmartSnap
            layers={activeBoard?.layers || allLayers}
            selectedIds={selectedLayerIds}
            zoom={zoom}
            interactionPreviewUpdates={interactionPreviewUpdates}
            artboardOffset={activeBoardOffset}
          />
        </ErrorBoundary>
      </>
    );
  }
);

CanvasRenderer.displayName = 'CanvasRenderer';
