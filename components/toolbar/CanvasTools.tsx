import React from 'react';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { Icons, CANVAS_SIZE_PRESETS } from '../../constants';
import { BrushType, NavTab } from '../../types';
import { IconButton, Divider } from './ToolbarShared';
import { CanvasSizePicker } from '../CanvasSizePicker';
import { ColorPicker } from '../ColorPicker';
import { GenerativeRecolorControl } from './GenerativeRecolorControl';
import { SeamlessPatternControl } from './SeamlessPatternControl';

interface CanvasToolsProps {
  documentColors?: string[];
}

export const MULTI_FORMAT_CAMPAIGN_PACK: Array<{ name: string; width: number; height: number }> = [
  { name: 'WhatsApp Status / Reel (9:16)', width: 1080, height: 1920 },
  { name: 'YouTube Thumbnail (16:9)', width: 1280, height: 720 },
  { name: 'A4 Print Flyer (300 DPI)', width: 2480, height: 3508 },
];

export const CanvasTools = React.memo(({ documentColors }: CanvasToolsProps) => {
  const {
    artboards,
    activeArtboardId,
    canvasBackgroundColor,
    setCanvasBackgroundColor,
    canvasSize,
    setCanvasSize,
    isPenMode,
    brushType,
    brushSize,
    brushColor,
    brushOpacity,
    eraserMode,
    isSpatialPinMode,
  } = useStore(
    useShallow((state) => ({
      artboards: state.artboards,
      activeArtboardId: state.activeArtboardId,
      canvasBackgroundColor: state.canvasBackgroundColor,
      setCanvasBackgroundColor: state.setCanvasBackgroundColor,
      canvasSize: state.canvasSize,
      setCanvasSize: state.setCanvasSize,
      isPenMode: state.isPenMode,
      brushType: state.brushType,
      brushSize: state.brushSize,
      brushColor: state.brushColor,
      brushOpacity: state.brushOpacity,
      eraserMode: state.eraserMode || 'partial',
      isSpatialPinMode: state.isSpatialPinMode,
    }))
  );

  const [showResizeMenu, setShowResizeMenu] = React.useState(false);
  const resizeMenuRef = React.useRef<HTMLDivElement>(null);

  const RESIZE_FORMATS = [
    { name: 'Instagram Post', width: 1080, height: 1080 },
    { name: 'WhatsApp Status / Reel', width: 1080, height: 1920 },
    { name: 'YouTube Thumbnail', width: 1280, height: 720 },
    { name: 'A4 Print Flyer', width: 2480, height: 3508 },
    { name: 'Roll-up Banner', width: 1700, height: 4000 },
    { name: 'Facebook Post', width: 1200, height: 630 },
    { name: 'Presentation', width: 1920, height: 1080 },
  ];

  React.useEffect(() => {
    if (!showResizeMenu) {
      return;
    }
    const handleClick = (e: MouseEvent) => {
      if (resizeMenuRef.current && !resizeMenuRef.current.contains(e.target as Node)) {
        setShowResizeMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showResizeMenu]);

  const activeBoard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
  const boardLayers = activeBoard?.layers || [];
  const unlockedStrokeIds = boardLayers
    .filter(
      (l: any) =>
        l.type === 'path' && l.brushType && l.brushType !== BrushType.ERASER && !l.locked && l.visible !== false
    )
    .map((l) => l.id);
  const topUnlockedImage = [...boardLayers]
    .reverse()
    .find((l) => l.type === 'image' && !l.locked && l.visible !== false);

  const isVectorPenActive = Boolean(isPenMode && brushType === BrushType.VECTOR_PENCIL);
  const isCanvasEraserActive = Boolean(isPenMode && brushType === BrushType.ERASER);
  const isFreehandBrushActive = Boolean(
    isPenMode && brushType !== BrushType.VECTOR_PENCIL && brushType !== BrushType.ERASER
  );

  const exitDrawingMode = () => {
    const st = useStore.getState();
    st.setPenMode?.(false);
    st.setSpatialPinMode?.(false);
  };

  const activateCanvasEraser = () => {
    const st = useStore.getState();
    if (!isCanvasEraserActive) {
      st.setSelectedLayerIds?.([]);
      st.setSpatialPinMode?.(false);
      st.setPenMode?.(true);
      st.setBrushType?.(BrushType.ERASER);
      if ((st.brushSize || 0) < 10) {
        st.setBrushSize?.(28);
      }
    } else {
      st.setPenMode?.(false);
    }
  };

  const handleClearAllStrokes = () => {
    if (unlockedStrokeIds.length === 0 || !activeBoard) {
      return;
    }
    const st = useStore.getState();
    const removeSet = new Set(unlockedStrokeIds);
    st.saveToHistory?.();
    useStore.setState((prev) => ({
      artboards: prev.artboards.map((ab) =>
        ab.id === activeBoard.id ? { ...ab, layers: ab.layers.filter((l) => !removeSet.has(l.id)) } : ab
      ),
    }));
    st.addToast?.(
      `Cleared ${unlockedStrokeIds.length} drawing stroke${unlockedStrokeIds.length === 1 ? '' : 's'}`,
      'info'
    );
  };

  const handleSwitchToPhotoEraser = () => {
    if (!topUnlockedImage) {
      return;
    }
    const st = useStore.getState();
    st.setPenMode?.(false);
    st.setSpatialPinMode?.(false);
    st.setSelectedLayerIds?.([topUnlockedImage.id]);
    st.setRefineBrushMode?.('erase');
  };

  return (
    <div className="flex items-center gap-1.5 flex-nowrap py-0.5">
      {/* Canvas-Only 5-Icon Tool Mode Dock: Select / Pen / Brush / Eraser / Pin */}
      <div
        className="flex items-center gap-0.5 bg-black/35 border border-white/10 rounded-lg p-0.5 shrink-0"
        data-testid="canvas-tool-dock"
      >
        <IconButton
          onClick={exitDrawingMode}
          active={!isPenMode && !isSpatialPinMode}
          title="Select / Move Tool (V)"
          aria-label="Select / Move Tool (V)"
        >
          <Icons.MousePointer className="w-3.5 h-3.5" />
        </IconButton>
        <IconButton
          onClick={() => {
            const st = useStore.getState();
            if (!isVectorPenActive) {
              st.setSelectedLayerIds?.([]);
              st.setSpatialPinMode?.(false);
              st.setPenMode?.(true);
              st.setBrushType?.(BrushType.VECTOR_PENCIL);
              st.setActiveTab?.(NavTab.DRAW);
            } else {
              st.setPenMode?.(false);
            }
          }}
          active={isVectorPenActive}
          title="Vector Pen (P)"
          aria-label="Vector Pen (P)"
        >
          <Icons.Pen className="w-3.5 h-3.5" />
        </IconButton>
        <IconButton
          onClick={() => {
            const st = useStore.getState();
            if (!isFreehandBrushActive) {
              st.setSelectedLayerIds?.([]);
              st.setSpatialPinMode?.(false);
              st.setPenMode?.(true);
              if (brushType === BrushType.VECTOR_PENCIL || brushType === BrushType.ERASER) {
                st.setBrushType?.(BrushType.BASIC);
              }
              st.setActiveTab?.(NavTab.DRAW);
            } else {
              st.setPenMode?.(false);
            }
          }}
          active={isFreehandBrushActive}
          title="Brush Tool (B)"
          aria-label="Brush Tool (B)"
        >
          <Icons.Brush className="w-3.5 h-3.5" />
        </IconButton>
        <IconButton
          onClick={activateCanvasEraser}
          active={isCanvasEraserActive}
          title="Eraser Tool (E) — Precision carve or whole-stroke erase"
          aria-label="Eraser Tool (E)"
        >
          <Icons.Eraser className="w-3.5 h-3.5" />
        </IconButton>
        <IconButton
          onClick={() => {
            const st = useStore.getState();
            const next = !isSpatialPinMode;
            st.setSpatialPinMode?.(next);
            if (next) {
              st.setPenMode?.(false);
            }
          }}
          active={Boolean(isSpatialPinMode)}
          title="Spatial AI Pin (C) — Drop a pin anywhere for surgical AI edits"
          aria-label="Spatial AI Pin (C)"
        >
          <Icons.Pin className={`w-3.5 h-3.5 ${isSpatialPinMode ? 'animate-pulse' : ''}`} />
        </IconButton>
      </div>

      <Divider />

      {/* Active Canvas Eraser Contextual Controls */}
      {isCanvasEraserActive ? (
        <div className="flex items-center gap-1.5" data-testid="canvas-eraser-bar">
          <div
            className="flex items-center bg-black/35 border border-white/10 rounded-lg p-0.5 gap-0.5"
            data-testid="eraser-mode-toggle"
          >
            <button
              type="button"
              onClick={() => useStore.getState().setEraserMode?.('partial')}
              title="Precision Carve — Erase exact portions of brush strokes cleanly"
              className={`px-2 h-7 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                eraserMode === 'partial' ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Precision
            </button>
            <button
              type="button"
              onClick={() => useStore.getState().setEraserMode?.('stroke')}
              title="Whole Stroke — Delete any brush stroke your eraser touches"
              className={`px-2 h-7 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                eraserMode === 'stroke' ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Whole
            </button>
          </div>

          <div
            className="flex items-center gap-1.5 px-2 h-8 bg-black/30 rounded-lg border border-white/10"
            title="Eraser Size ([ / ] keys)"
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Size</span>
            <input
              type="range"
              data-testid="eraser-size-slider"
              aria-label="Eraser size"
              min="4"
              max="200"
              value={Math.min(200, Math.max(4, brushSize || 28))}
              onChange={(e) => useStore.getState().setBrushSize?.(parseInt(e.target.value, 10))}
              className="w-20 h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <span className="text-[10px] text-zinc-200 font-mono w-7 text-right tabular-nums">
              {Math.round(brushSize || 28)}
            </span>
          </div>

          {topUnlockedImage && (
            <button
              type="button"
              onClick={handleSwitchToPhotoEraser}
              title="Erase pixels directly on the photo layer with soft feathering"
              className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[10px] font-bold text-zinc-200 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Icons.Image className="w-3.5 h-3.5" />
              <span>Erase Photo</span>
            </button>
          )}

          <IconButton
            onClick={handleClearAllStrokes}
            disabled={unlockedStrokeIds.length === 0}
            title={
              unlockedStrokeIds.length > 0
                ? `Clear all ${unlockedStrokeIds.length} drawing strokes`
                : 'No drawing strokes on this artboard'
            }
            aria-label="Clear All Drawing Strokes"
          >
            <Icons.Trash2 className="w-3.5 h-3.5 text-zinc-300" />
          </IconButton>

          <button
            type="button"
            onClick={exitDrawingMode}
            title="Exit Eraser (Esc / V)"
            className="h-8 px-2.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Icons.Check className="w-3.5 h-3.5" />
            <span>Done</span>
          </button>
        </div>
      ) : isFreehandBrushActive ? (
        /* Active Freehand Brush Controls */
        <div className="flex items-center gap-1.5" data-testid="canvas-brush-bar">
          <ColorPicker
            value={brushColor}
            onChange={(color) => useStore.getState().setBrushColor?.(color)}
            documentColors={documentColors}
            small
          />
          <div
            className="flex items-center gap-1.5 px-2 h-8 bg-black/30 rounded-lg border border-white/10"
            title="Brush Size ([ / ] keys)"
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Size</span>
            <input
              type="range"
              aria-label="Brush size"
              min="1"
              max="200"
              value={Math.min(200, Math.max(1, brushSize || 5))}
              onChange={(e) => useStore.getState().setBrushSize?.(parseInt(e.target.value, 10))}
              className="w-20 h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <span className="text-[10px] text-zinc-200 font-mono w-7 text-right tabular-nums">
              {Math.round(brushSize || 5)}
            </span>
          </div>
          <div
            className="flex items-center gap-1.5 px-2 h-8 bg-black/30 rounded-lg border border-white/10"
            title="Brush Opacity"
          >
            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Op</span>
            <input
              type="range"
              aria-label="Brush opacity"
              min="10"
              max="100"
              value={Math.round((brushOpacity ?? 1) * 100)}
              onChange={(e) => useStore.getState().setBrushOpacity?.(parseInt(e.target.value, 10) / 100)}
              className="w-14 h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
            />
            <span className="text-[10px] text-zinc-200 font-mono w-7 text-right tabular-nums">
              {Math.round((brushOpacity ?? 1) * 100)}%
            </span>
          </div>
          <button
            type="button"
            onClick={exitDrawingMode}
            title="Finish Drawing (Esc / V)"
            className="h-8 px-2.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Icons.Check className="w-3.5 h-3.5" />
            <span>Done</span>
          </button>
        </div>
      ) : isVectorPenActive ? (
        /* Active Vector Pen Bar */
        <div className="flex items-center gap-2" data-testid="canvas-pen-bar">
          <span className="text-[10px] font-medium text-zinc-400 whitespace-nowrap">
            Click to add nodes · Drag for curves
          </span>
          <button
            type="button"
            onClick={exitDrawingMode}
            title="Finish Vector Path (Esc / V)"
            className="h-8 px-2.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Icons.Check className="w-3.5 h-3.5" />
            <span>Done</span>
          </button>
        </div>
      ) : (
        /* Default Canvas Properties Bar */
        <>
          <CanvasSizePicker
            currentSize={(() => {
              const w = Math.round(activeBoard?.width || canvasSize?.width || 1080);
              const h = Math.round(activeBoard?.height || canvasSize?.height || 1080);
              const matchedPreset = CANVAS_SIZE_PRESETS.find((p) => p.width === w && p.height === h);
              return {
                width: w,
                height: h,
                name:
                  matchedPreset?.name ||
                  (canvasSize?.width === w && canvasSize?.height === h ? canvasSize.name : `${w} x ${h}`),
              };
            })()}
            onSizeChange={setCanvasSize}
          />

          {/* Magic Resize Icon Trigger */}
          <div className="relative" ref={resizeMenuRef}>
            <IconButton
              onClick={() => setShowResizeMenu(!showResizeMenu)}
              active={showResizeMenu}
              title="Magic Resize — Adapt canvas to other formats & multi-format packs"
              aria-label="Magic Resize"
            >
              <Icons.Maximize className="w-3.5 h-3.5" />
            </IconButton>

            {showResizeMenu && (
              <div className="absolute top-full left-0 mt-2 w-60 bg-surface-dark-3 border border-white/10 rounded-xl shadow-2xl overflow-hidden p-1.5 z-[200]">
                <div className="px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-gray-500">
                  Magic Resize
                </div>
                {RESIZE_FORMATS.map((f) => (
                  <button
                    key={f.name}
                    onClick={() => {
                      useStore.getState().magicResizeAll([f]);
                      setShowResizeMenu(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-gray-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                  >
                    <span>{f.name}</span>
                    <span className="text-[10px] text-gray-500 font-medium">
                      {f.width}×{f.height}
                    </span>
                  </button>
                ))}
                <div className="h-px bg-white/5 my-1" />
                <button
                  data-testid="magic-resize-campaign-pack-btn"
                  onClick={() => {
                    const st = useStore.getState();
                    st.magicResizeAll(MULTI_FORMAT_CAMPAIGN_PACK);
                    st.addToast?.(
                      'Generated Multi-Format Campaign Pack (9:16 Reel + 16:9 YouTube + A4 Print Flyer)',
                      'success'
                    );
                    setShowResizeMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors text-left"
                  title="Convert current poster into 9:16 WhatsApp Status/Reel, 16:9 YouTube Thumbnail, and A4 Print Flyer simultaneously"
                >
                  <Icons.Sparkles className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Multi-Format Pack (9:16 + 16:9 + A4)</span>
                </button>
                <button
                  onClick={() => {
                    useStore.getState().recomposeCampaignPack?.();
                    setShowResizeMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors text-left"
                  title="AI-recompose current artboard into 1:1 Feed, 9:16 Story, and 16:9 Banner"
                >
                  <Icons.Sparkles className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>AI Campaign Recompose</span>
                </button>
                <button
                  onClick={() => {
                    useStore.getState().magicResizeAll(RESIZE_FORMATS);
                    setShowResizeMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
                >
                  <Icons.Grid className="w-3.5 h-3.5" />
                  Resize for all formats
                </button>
              </div>
            )}
          </div>

          <Divider />

          <ColorPicker
            value={activeBoard?.backgroundColor || canvasBackgroundColor}
            onChange={(color) => {
              setCanvasBackgroundColor(color);
            }}
            documentColors={documentColors}
            small
          />
          <IconButton
            onClick={() => useStore.getState().shufflePalette?.()}
            title="Shuffle Palette — Randomize document colors harmoniously"
            aria-label="Shuffle Palette"
          >
            <Icons.Shuffle className="w-3.5 h-3.5" />
          </IconButton>
          <GenerativeRecolorControl iconOnly />
          <SeamlessPatternControl iconOnly />
        </>
      )}
    </div>
  );
});

CanvasTools.displayName = 'CanvasTools';
