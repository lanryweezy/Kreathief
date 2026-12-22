import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useStore } from '../store/useStore';
import { selectedLayerSelector } from '../store/selectors';
import { NavTab, TextLayer, BrushType } from '../types';
import { Icons } from '../constants';
import * as geminiService from '../services/geminiService';
import { log } from '../utils/log';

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
        const newText = await geminiService.generateText((selectedLayer as TextLayer).text, instruction);
        updateLayer(id, { text: newText });
      } catch (error) {
        log.error('[Toolbar] Text rewrite failed', error, { layerId: id });
        useStore.getState().addToast?.('Failed to rewrite text. Please try again.', 'error');
      } finally {
        setIsProcessing(false);
      }
    };

    return (
      <div className="flex items-center gap-4 w-full h-full min-w-0">
        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar py-1 flex-1 min-w-0">
          {isMultiSelect ? (
            <div className="flex items-center gap-4">
              <span className="text-[10px] font-black text-brand-600 uppercase tracking-widest">
                Selected ({(selectedLayerIds || []).length})
              </span>
              <Divider />

              {/* Boolean Operations for Multi-Path Selection */}
              {selectedLayers.length >= 2 &&
                selectedLayers.every((l) => (l as any).type === 'path' || (l as any).vectorPath) && (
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

              <div className="flex bg-black/40 rounded-xl border border-white/5 p-1 gap-1">
                <IconButton onClick={() => onAlignLayers?.('left')} title="Align Left (Alt+1)" aria-label="Align Left">
                  <Icons.AlignLeft className="w-4 h-4" />
                </IconButton>
                <IconButton
                  onClick={() => onAlignLayers?.('center')}
                  title="Align Center H (Alt+2)"
                  aria-label="Align Center H"
                >
                  <Icons.AlignCenter className="w-4 h-4" />
                </IconButton>
                <IconButton
                  onClick={() => onAlignLayers?.('right')}
                  title="Align Right (Alt+3)"
                  aria-label="Align Right"
                >
                  <Icons.AlignRight className="w-4 h-4" />
                </IconButton>
                <Divider />
                <IconButton onClick={() => onAlignLayers?.('top')} title="Align Top (Alt+4)" aria-label="Align Top">
                  <Icons.ArrowUp className="w-4 h-4" />
                </IconButton>
                <IconButton
                  onClick={() => onAlignLayers?.('middle')}
                  title="Align Middle V (Alt+5)"
                  aria-label="Align Middle V"
                >
                  <Icons.Move className="w-4 h-4" />
                </IconButton>
                <IconButton
                  onClick={() => onAlignLayers?.('bottom')}
                  title="Align Bottom (Alt+6)"
                  aria-label="Align Bottom"
                >
                  <Icons.ArrowDown className="w-4 h-4" />
                </IconButton>
                <Divider />
                <IconButton
                  onClick={() => s.layoutLayers?.('row')}
                  title="Distribute Horizontally (Row)"
                  aria-label="Distribute Horizontally"
                >
                  <Icons.LayoutCol className="w-4 h-4" />
                </IconButton>
                <IconButton
                  onClick={() => s.layoutLayers?.('col')}
                  title="Distribute Vertically (Col)"
                  aria-label="Distribute Vertically"
                >
                  <Icons.LayoutRow className="w-4 h-4" />
                </IconButton>
              </div>
              <div className="flex items-center gap-1">
                <IconButton onClick={onGroup} title="Group (Ctrl+G)" shortcut="Ctrl+G" aria-label="Group">
                  <Icons.Group className="w-4 h-4" />
                </IconButton>
                <IconButton
                  onClick={onUngroup}
                  title="Ungroup (Ctrl+Shift+G)"
                  shortcut="Ctrl+Shift+G"
                  aria-label="Ungroup"
                >
                  <Icons.Ungroup className="w-4 h-4" />
                </IconButton>
              </div>
              <Divider />
              <IconButton
                onClick={() => (selectedLayerIds || []).forEach((id) => onDeleteLayer(id))}
                title="Delete All"
                aria-label="Delete All"
              >
                <Icons.Trash className="w-4 h-4 text-red-400" />
              </IconButton>
            </div>
          ) : !selectedLayer ? (
            <CanvasTools documentColors={documentColors} />
          ) : (
            <>
              <div className="flex items-center gap-4">
                {/* Pinned quick-access Select (V) / Vector Pen (P) / Brush (B) mini-dock */}
                <div
                  className="flex items-center gap-0.5 bg-black/35 border border-white/10 rounded-lg p-0.5 shrink-0"
                  data-testid="pinned-vector-dock"
                >
                  <IconButton
                    onClick={() => {
                      const st = useStore.getState();
                      st.setPenMode?.(false);
                    }}
                    active={!useStore.getState().isPenMode}
                    title="Select / Move Tool (V)"
                    aria-label="Select / Move Tool (V)"
                  >
                    <Icons.MousePointer className="w-3.5 h-3.5" />
                  </IconButton>
                  <IconButton
                    onClick={() => {
                      const st = useStore.getState();
                      st.setSelectedLayerIds?.([]);
                      st.setPenMode?.(true);
                      st.setBrushType?.(BrushType.VECTOR_PENCIL);
                      st.setActiveTab?.(NavTab.DRAW);
                    }}
                    title="Vector Pen (P) — Draw custom scalable vector paths"
                    aria-label="Vector Pen (P)"
                  >
                    <Icons.Pen className="w-3.5 h-3.5" />
                  </IconButton>
                  <IconButton
                    onClick={() => {
                      const st = useStore.getState();
                      st.setSelectedLayerIds?.([]);
                      st.setPenMode?.(true);
                      st.setBrushType?.(BrushType.BASIC);
                      st.setActiveTab?.(NavTab.DRAW);
                    }}
                    title="Brush Tool (B) — Freehand brush painting"
                    aria-label="Brush Tool (B)"
                  >
                    <Icons.Brush className="w-3.5 h-3.5" />
                  </IconButton>
                </div>
                <Divider />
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
                    onMagicWrite={(id) => {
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

              <Divider />

              <div className="flex items-center gap-4">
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
              </div>
            </>
          )}
        </div>
      </div>
    );
  }
);

Toolbar.displayName = 'Toolbar';
