import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useStore } from '../store/useStore';
import { selectedLayerSelector } from '../store/selectors';
import { NavTab, TextLayer } from '../types';
import { Icons } from '../constants';
import { log } from '../utils/log';
import { computeTidyUpPositions } from '../utils/tidyUpLayout';
import { isBooleanCapableLayer } from '../utils/booleanOperations';

// Modular Sub-components
import { Divider, IconButton } from './toolbar/ToolbarShared';
import { CanvasTools } from './toolbar/CanvasTools';
import { TransformTools } from './toolbar/TransformTools';
import { TextTools } from './toolbar/TextTools';
import { VectorTools } from './toolbar/VectorTools';
import { ShapeTools } from './toolbar/ShapeTools';
import { ImageTools } from './toolbar/ImageTools';
import { CommonActions } from './toolbar/CommonActions';
import { AutoLayoutTools } from './toolbar/AutoLayoutTools';
import { ComponentTools } from './toolbar/ComponentTools';

interface ToolbarProps {
  uploadedImage: string | null;
  documentColors?: string[];
  onToggleEraser?: () => void;
  isEraserActive?: boolean;
  onCompletePath?: () => void;
  onJoinPaths?: () => void;
  onBooleanOperation?: (operation: 'union' | 'subtract' | 'intersect' | 'exclude') => void;
  onBooleanHover?: (operation: 'union' | 'subtract' | 'intersect' | 'exclude' | null) => void;
  onCrop?: (id: string) => void;
}

const EMPTY_SELECTED_LAYERS: any[] = [];

export const Toolbar = React.memo(
  ({ documentColors = [], onCompletePath, onBooleanOperation, onBooleanHover }: ToolbarProps) => {
    // UI State
    const [showFilters, setShowFilters] = useState(false);
    const [showResize, setShowResize] = useState(false);
    const [showFontPicker, setShowFontPicker] = useState(false);
    const [showRewriteTones, setShowRewriteTones] = useState(false);
    const [showGlyphs, setShowGlyphs] = useState(false);
    const [fontSearch, setFontSearch] = useState('');

    // Refs
    const rewriteRef = useRef<HTMLButtonElement>(null);

    // Actions are stable refs — safe to grab once without triggering re-renders
    const s = useStore.getState();
    const updateLayer = s.updateLayer;
    const onDeleteLayer = s.deleteLayer;
    const onDuplicateLayer = s.duplicateLayer;
    const onMoveLayer = s.moveLayer;
    const onAlignLayers = s.alignLayers;
    const onGroup = s.groupSelected;
    const onUngroup = s.ungroupSelected;
    const onRmBg = s.onRmBg;
    const vectorizeLayer = s.vectorizeLayer;
    const onCropAction = s.onCrop;
    const onEnhance = s.onEnhance;
    const onUpscale = s.onUpscale;
    const onRetouch = s.onRetouch;
    const onRemix = s.onRemix;
    const onMagicExpand = s.onMagicExpand;
    const setIsProcessing = s.setIsProcessing;
    const setActiveTab = s.setActiveTab;
    const setIsLassoMode = s.setIsLassoMode;
    const setRefineBrushMode = s.setRefineBrushMode;
    const setRefineBrushSize = s.setRefineBrushSize;

    // Only subscribe to changing state
    const selectedLayerIds = useStore((state) => state.selectedLayerIds);

    const isRemovingBgStore = useStore((state) => state.isRemovingBg);
    const isExpandingStore = useStore((state) => state.isExpanding);
    const isSmartMaskModeStore = useStore((state) => state.isSmartMaskMode);
    const setIsSmartMaskMode = useStore((state) => state.setIsSmartMaskMode);
    const isLassoModeStore = useStore((state) => state.isLassoMode);
    const refineBrushModeStore = useStore((state) => state.refineBrushMode);
    const refineBrushSizeStore = useStore((state) => state.refineBrushSize);

    // Store actions clear lassoPoints, croppingLayerId and refineBrushMode too
    const doneLasso = s.doneLasso;
    const cancelLasso = s.cancelLasso;

    const selectedLayer = useStore(selectedLayerSelector);
    const isMultiSelect = (selectedLayerIds || []).length > 1;

    const activeArtboardLayers = useStore((state) => {
      if (!Array.isArray(state.artboards)) {
        return EMPTY_SELECTED_LAYERS;
      }
      const artboard = state.artboards.find((a) => a.id === state.activeArtboardId);
      return artboard && Array.isArray(artboard.layers) ? artboard.layers : EMPTY_SELECTED_LAYERS;
    });
    const selectedLayers = React.useMemo(() => {
      if (!Array.isArray(selectedLayerIds) || selectedLayerIds.length === 0 || activeArtboardLayers.length === 0) {
        return EMPTY_SELECTED_LAYERS;
      }
      const selectedIdsSet = new Set(selectedLayerIds);
      const filtered = activeArtboardLayers.filter((l) => selectedIdsSet.has(l.id));
      return filtered.length > 0 ? filtered : EMPTY_SELECTED_LAYERS;
    }, [activeArtboardLayers, selectedLayerIds]);
    const stableSelectedLayers = selectedLayers;

    // Listen for "open effects panel" event
    useEffect(() => {
      const handleOpenEffects = () => {
        setActiveTab(NavTab.TEXT_EFFECTS);
      };
      window.addEventListener('open-effects-panel', handleOpenEffects);
      return () => window.removeEventListener('open-effects-panel', handleOpenEffects);
    }, [setActiveTab]);

    const handleUpdateLayer = useCallback(
      (changes: any) => {
        if (!selectedLayer) {
          return;
        }
        updateLayer(selectedLayer.id, changes);
      },
      [selectedLayer, updateLayer]
    );

    const handleToneRewrite = async (id: string, instruction: string) => {
      setShowRewriteTones(false);
      setIsProcessing(true);
      try {
        const geminiService = await import('../services/geminiService');
        const newText = await geminiService.generateText((selectedLayer as TextLayer).text, instruction);
        updateLayer(id, { text: newText });
      } catch (error) {
        log.error('[Toolbar] Text rewrite failed', error, { layerId: id });
        useStore.getState().addToast?.('Failed to rewrite text. Please try again.', 'error');
      } finally {
        setIsProcessing(false);
      }
    };

    const isImageRefining = Boolean(selectedLayer?.type === 'image' && refineBrushModeStore !== 'none');

    return (
      <div className="flex items-center gap-2.5 w-full h-full min-w-0" data-testid="editor-toolbar">
        {/* Contextual Zone: Canvas tool dock lives ONLY in Canvas mode; layer selections show only layer-relevant controls */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 flex-1 min-w-0">
          {isMultiSelect ? (
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-bold text-zinc-200 tabular-nums shrink-0">
                {(selectedLayerIds || []).length}
              </span>

              {/* Boolean Operations for Multi-Shape & Multi-Path Selection */}
              {selectedLayers.length >= 2 && selectedLayers.every((l) => isBooleanCapableLayer(l as any)) && (
                <>
                  <VectorTools
                    layer={selectedLayer!}
                    handleUpdateLayer={handleUpdateLayer}
                    onCompletePath={onCompletePath}
                    onBooleanOperation={onBooleanOperation}
                    onBooleanHover={onBooleanHover}
                    documentColors={documentColors}
                  />
                  <Divider />
                </>
              )}

              <div className="flex bg-black/35 rounded-lg border border-white/10 p-0.5 gap-0.5">
                <IconButton onClick={() => onAlignLayers?.('left')} title="Align Left (Alt+1)" aria-label="Align Left">
                  <Icons.AlignLeft className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={() => onAlignLayers?.('center')}
                  title="Align Center H (Alt+2)"
                  aria-label="Align Center H"
                >
                  <Icons.AlignCenter className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={() => onAlignLayers?.('right')}
                  title="Align Right (Alt+3)"
                  aria-label="Align Right"
                >
                  <Icons.AlignRight className="w-3.5 h-3.5" />
                </IconButton>
                <div className="w-px h-4 bg-white/10 self-center mx-0.5" />
                <IconButton onClick={() => onAlignLayers?.('top')} title="Align Top (Alt+4)" aria-label="Align Top">
                  <Icons.ArrowUp className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={() => onAlignLayers?.('middle')}
                  title="Align Middle V (Alt+5)"
                  aria-label="Align Middle V"
                >
                  <Icons.Move className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={() => onAlignLayers?.('bottom')}
                  title="Align Bottom (Alt+6)"
                  aria-label="Align Bottom"
                >
                  <Icons.ArrowDown className="w-3.5 h-3.5" />
                </IconButton>
                <div className="w-px h-4 bg-white/10 self-center mx-0.5" />
                <IconButton
                  onClick={() => s.layoutLayers?.('row')}
                  title="Distribute Horizontally"
                  aria-label="Distribute Horizontally"
                >
                  <Icons.LayoutCol className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={() => s.layoutLayers?.('col')}
                  title="Distribute Vertically"
                  aria-label="Distribute Vertically"
                >
                  <Icons.LayoutRow className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  data-testid="multi-select-tidy-up-btn"
                  onClick={() => {
                    const plan = computeTidyUpPositions(selectedLayers, 24);
                    if (!plan) {
                      return;
                    }
                    const st = useStore.getState();
                    st.saveToHistory?.();
                    st.updateLayers?.(plan.updates);
                    st.addToast?.(`Tidied ${plan.count} layers into ${plan.mode} · ${plan.gap}px gap`, 'success');
                  }}
                  title="Tidy Up — Align & evenly space selected layers in 1 click"
                  aria-label="Tidy Up"
                >
                  <Icons.Grid className="w-3.5 h-3.5" />
                </IconButton>
              </div>
              <div className="flex items-center gap-0.5">
                <IconButton onClick={onGroup} title="Group (Ctrl+G)" shortcut="Ctrl+G" aria-label="Group">
                  <Icons.Group className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={onUngroup}
                  title="Ungroup (Ctrl+Shift+G)"
                  shortcut="Ctrl+Shift+G"
                  aria-label="Ungroup"
                >
                  <Icons.Ungroup className="w-3.5 h-3.5" />
                </IconButton>
                <IconButton
                  onClick={() => (selectedLayerIds || []).forEach((id) => onDeleteLayer(id))}
                  title="Delete Selected"
                  aria-label="Delete Selected"
                >
                  <Icons.Trash className="w-3.5 h-3.5 text-red-400" />
                </IconButton>
              </div>
            </div>
          ) : !selectedLayer ? (
            <CanvasTools documentColors={documentColors} />
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              {((selectedLayer as any).type === 'path' || (selectedLayer as any).vectorPath) && (
                <VectorTools
                  layer={selectedLayer}
                  handleUpdateLayer={handleUpdateLayer}
                  onCompletePath={onCompletePath}
                  onBooleanOperation={onBooleanOperation}
                  onBooleanHover={onBooleanHover}
                  documentColors={documentColors}
                />
              )}
              {selectedLayer.type === 'text' && (
                <TextTools
                  layer={selectedLayer as TextLayer}
                  onUpdateTextLayer={(id, changes) => updateLayer(id, changes)}
                  documentColors={documentColors}
                  onMagicWrite={() => {
                    setActiveTab(NavTab.TEXT_AGENT);
                  }}
                  showFontPicker={showFontPicker}
                  setShowFontPicker={setShowFontPicker}
                  fontSearch={fontSearch}
                  setFontSearch={setFontSearch}
                  showRewriteTones={showRewriteTones}
                  setShowRewriteTones={setShowRewriteTones}
                  rewriteRef={rewriteRef}
                  handleToneRewrite={handleToneRewrite}
                  showGlyphs={showGlyphs}
                  setShowGlyphs={setShowGlyphs}
                />
              )}
              {selectedLayer.type !== 'text' && selectedLayer.type !== 'image' && (
                <ShapeTools
                  layer={selectedLayer as any}
                  selectedLayers={selectedLayers as any}
                  handleUpdateLayer={handleUpdateLayer}
                  documentColors={documentColors}
                />
              )}
              {selectedLayer.type === 'image' && (
                <ImageTools
                  layer={selectedLayer as any}
                  isPro={true}
                  isRemovingBg={isRemovingBgStore}
                  isExpanding={isExpandingStore}
                  isSmartMaskMode={!!isSmartMaskModeStore}
                  setIsSmartMaskMode={setIsSmartMaskMode as any}
                  handleRemoveBackground={() => onRmBg(selectedLayer.id)}
                  handleMagicExpand={() => onMagicExpand(selectedLayer.id)}
                  onRemix={onRemix}
                  handleUpdateLayer={handleUpdateLayer}
                  showFilters={showFilters}
                  setShowFilters={setShowFilters}
                  onUpscale={() => onUpscale(selectedLayer.id)}
                  onEnhance={() => onEnhance(selectedLayer.id)}
                  onRetouch={() => onRetouch(selectedLayer.id)}
                  onCrop={() => {
                    onCropAction(selectedLayer.id);
                    setIsLassoMode(false);
                  }}
                  showResize={showResize}
                  setShowResize={setShowResize}
                  setIsLassoMode={(active) => {
                    setIsLassoMode(active);
                    if (active) {
                      useStore.setState({ croppingLayerId: selectedLayer.id } as any);
                    }
                  }}
                  isLassoMode={isLassoModeStore}
                  refineBrushMode={refineBrushModeStore}
                  setRefineBrushMode={setRefineBrushMode}
                  refineBrushSize={refineBrushSizeStore}
                  setRefineBrushSize={setRefineBrushSize}
                  doneLasso={doneLasso}
                  cancelLasso={cancelLasso}
                  _onVectorize={() => vectorizeLayer(selectedLayer.id, {})}
                />
              )}
            </div>
          )}
        </div>

        {/* Right Pinned Utility Zone: Always visible on normal layer selection, hidden while focused in Image Eraser mode */}
        {selectedLayer && !isMultiSelect && !isImageRefining && (
          <div className="flex items-center gap-1.5 pl-2 border-l border-white/10 shrink-0">
            <AutoLayoutTools selectedLayer={selectedLayer} handleUpdateLayer={handleUpdateLayer} />
            <ComponentTools selectedLayer={selectedLayer} handleUpdateLayer={handleUpdateLayer} />
            <TransformTools selectedLayer={selectedLayer} />
            <CommonActions
              selectedLayer={selectedLayer}
              handleUpdateLayer={handleUpdateLayer}
              documentColors={documentColors}
              onMoveLayer={onMoveLayer}
              onDuplicateLayer={onDuplicateLayer}
              onDeleteLayer={onDeleteLayer}
            />
            <button
              type="button"
              data-testid="context-properties-rail-toggle"
              onClick={() => window.dispatchEvent(new CustomEvent('toggle-context-inspector'))}
              title="Inspect layer properties"
              aria-label="Inspect layer properties"
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" />
                <path d="M15 3v18" />
              </svg>
            </button>
          </div>
        )}
      </div>
    );
  }
);

Toolbar.displayName = 'Toolbar';
