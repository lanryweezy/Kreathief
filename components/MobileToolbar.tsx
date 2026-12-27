import React, { useEffect, useState } from 'react';
import { Icons } from '../constants';
import { haptics } from '../utils/haptics';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../store/useStore';
import { selectedLayerSelector } from '../store/selectors';
import { BrushType, NavTab } from '../types';

interface MobileToolbarProps {
  onAddText: () => void;
  onAddShape: (shape: 'rectangle' | 'circle' | 'triangle' | 'star') => void;
  onAddImage: () => void;
  onDraw: () => void;
}

export const MobileToolbar: React.FC<MobileToolbarProps> = ({ onAddText, onAddShape, onAddImage, onDraw }) => {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const setCommandPaletteOpen = useStore((state) => state.setCommandPaletteOpen);
  const selectedLayerIds = useStore((state) => state.selectedLayerIds) || [];
  const selectedLayer = useStore(selectedLayerSelector);
  const moveLayer = useStore((state) => state.moveLayer);
  const isPenMode = useStore((state) => state.isPenMode);
  const brushType = useStore((state) => state.brushType);
  const brushSize = useStore((state) => state.brushSize ?? 24);
  const eraserMode = useStore((state) => state.eraserMode || 'partial');
  const refineBrushMode = useStore((state) => state.refineBrushMode || 'none');
  const refineBrushSize = useStore((state) => state.refineBrushSize ?? 32);
  const refineBrushHardness = useStore((state) => state.refineBrushHardness ?? 80);
  const refineBrushOpacity = useStore((state) => state.refineBrushOpacity ?? 100);
  const canUndo = useStore((state) => state.past.length > 0);
  const canRedo = useStore((state) => state.future.length > 0);
  const undo = useStore((state) => state.undo);
  const redo = useStore((state) => state.redo);

  const hasSelection = selectedLayerIds.length > 0;
  const isImageSelected = selectedLayer?.type === 'image';
  const isStrokeEraserActive = Boolean(isPenMode && brushType === BrushType.ERASER);
  const isImageEraserActive = Boolean(isImageSelected && refineBrushMode !== 'none');
  const isEraserSheetOpen = activeCategory === 'eraser' || isImageEraserActive || isStrokeEraserActive;

  useEffect(() => {
    if (!activeCategory) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveCategory(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCategory]);

  const handleToggleEraser = () => {
    haptics.selection();
    const st = useStore.getState();
    if (isEraserSheetOpen) {
      st.setRefineBrushMode?.('none');
      if (st.brushType === BrushType.ERASER) {
        st.setPenMode?.(false);
        st.setBrushType?.(BrushType.BASIC);
      }
      setActiveCategory(null);
      return;
    }

    if (isImageSelected) {
      st.setPenMode?.(false);
      st.setRefineBrushMode?.('erase');
      setActiveCategory('eraser');
    } else {
      st.setRefineBrushMode?.('none');
      st.setBrushType?.(BrushType.ERASER);
      st.setPenMode?.(true);
      setActiveCategory('eraser');
    }
  };

  const handleCloseEraserSheet = () => {
    const st = useStore.getState();
    st.setRefineBrushMode?.('none');
    if (st.brushType === BrushType.ERASER) {
      st.setPenMode?.(false);
      st.setBrushType?.(BrushType.BASIC);
    }
    setActiveCategory(null);
    haptics.light();
  };

  const handleToolClick = (action: () => void, category?: string) => {
    haptics.selection();
    if (category) {
      setActiveCategory(activeCategory === category ? null : category);
    } else {
      action();
      setActiveCategory(null);
    }
  };

  const tools = [
    {
      id: 'search',
      icon: Icons.Search,
      label: 'Search',
      action: () => setCommandPaletteOpen(true),
    },
    {
      id: 'text',
      icon: Icons.Text,
      label: 'Text',
      action: onAddText,
    },
    {
      id: 'shapes',
      icon: Icons.Shapes,
      label: 'Shapes',
      category: 'shapes',
    },
    {
      id: 'image',
      icon: Icons.Image,
      label: 'Image',
      action: onAddImage,
    },
    {
      id: 'draw',
      icon: Icons.Brush,
      label: 'Draw',
      action: onDraw,
    },
  ];

  const activeToolId = isEraserSheetOpen ? 'eraser' : isPenMode ? 'draw' : activeCategory;

  const shapes = [
    { type: 'rectangle' as const, icon: Icons.Square, label: 'Square' },
    { type: 'circle' as const, icon: Icons.Circle, label: 'Circle' },
    { type: 'triangle' as const, icon: Icons.Triangle, label: 'Triangle' },
    { type: 'star' as const, icon: Icons.Star, label: 'Star' },
  ];

  return (
    <>
      <div className="fixed top-[60px] left-0 right-0 z-30 md:hidden px-3" data-testid="mobile-toolbar">
        {/* Main Toolbar Container */}
        <div className="bg-[#0A0A0C]/92 backdrop-blur-2xl border border-white/10 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.45)] overflow-hidden">
          <div className="flex items-center p-1 gap-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              disabled={!canUndo}
              onClick={() => {
                haptics.light();
                undo();
              }}
              aria-label="Undo"
              title="Undo (2-finger tap)"
              className="flex items-center justify-center shrink-0 w-10 h-10 rounded-lg text-zinc-300 hover:text-white hover:bg-white/5 disabled:opacity-30 active:scale-95 transition-all"
            >
              <Icons.Undo className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!canRedo}
              onClick={() => {
                haptics.light();
                redo();
              }}
              aria-label="Redo"
              title="Redo (3-finger tap)"
              className="flex items-center justify-center shrink-0 w-10 h-10 rounded-lg text-zinc-300 hover:text-white hover:bg-white/5 disabled:opacity-30 active:scale-95 transition-all"
            >
              <Icons.Redo className="w-4 h-4" />
            </button>

            <div className="w-px h-6 bg-white/10 mx-0.5 shrink-0" />

            {tools.map((tool) => {
              const isActive = activeToolId === tool.id || activeToolId === tool.category;
              return (
                <button
                  key={tool.label}
                  type="button"
                  onClick={() => handleToolClick(tool.action || (() => {}), tool.category)}
                  aria-label={tool.label}
                  aria-pressed={isActive}
                  title={tool.label}
                  className={`
                    flex items-center justify-center shrink-0
                    w-10 h-10 rounded-lg
                    transition-all duration-150
                    active:scale-95
                    ${
                      isActive
                        ? 'bg-white text-black shadow-sm font-bold'
                        : 'text-zinc-300 hover:text-white hover:bg-white/5'
                    }
                  `}
                >
                  <tool.icon className="w-4 h-4" />
                </button>
              );
            })}

            {/* Dedicated Precision Eraser Toggle */}
            <button
              type="button"
              data-testid="mobile-eraser-btn"
              onClick={handleToggleEraser}
              aria-label="Eraser"
              aria-pressed={isEraserSheetOpen}
              title={isImageSelected ? 'Image Alpha Eraser' : 'Canvas Stroke Eraser'}
              className={`flex items-center justify-center shrink-0 w-10 h-10 rounded-lg transition-all active:scale-95 ${
                isEraserSheetOpen
                  ? 'bg-white text-black shadow-sm font-bold'
                  : 'text-zinc-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icons.Eraser className="w-4 h-4" />
            </button>

            {/* 1-Tap Mobile Mockup Studio Launcher */}
            <button
              type="button"
              data-testid="mobile-mockup-btn"
              onClick={() => {
                haptics.selection();
                useStore.getState().setActiveTab(NavTab.MOCKUP);
                setActiveCategory(null);
              }}
              aria-label="Mockup Studio"
              title="Open 3D Mockup Studio"
              className="flex items-center justify-center shrink-0 w-10 h-10 rounded-lg text-zinc-300 hover:text-white hover:bg-white/5 active:scale-95 transition-all"
            >
              <Icons.Box className="w-4 h-4" />
            </button>

            {hasSelection && (
              <>
                <div className="w-px h-6 bg-white/10 mx-0.5 shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    moveLayer(selectedLayerIds[0], 'front');
                  }}
                  aria-label="Bring to front"
                  title="Bring to front"
                  className="flex items-center justify-center shrink-0 w-10 h-10 rounded-lg text-zinc-200 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
                >
                  <Icons.ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    moveLayer(selectedLayerIds[0], 'back');
                  }}
                  aria-label="Send to back"
                  title="Send to back"
                  className="flex items-center justify-center shrink-0 w-10 h-10 rounded-lg text-zinc-200 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
                >
                  <Icons.ArrowDown className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Expanded Category Submenu */}
        <AnimatePresence>
          {activeCategory === 'shapes' && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className="mt-2"
            >
              <div className="bg-surface-dark-2/95 backdrop-blur-2xl border border-white/10 rounded-2xl p-2 grid grid-cols-4 gap-2 shadow-2xl">
                {shapes.map((shape) => (
                  <button
                    key={shape.type}
                    type="button"
                    onClick={() => {
                      haptics.success();
                      onAddShape(shape.type);
                      setActiveCategory(null);
                    }}
                    className="flex flex-col items-center justify-center gap-1.5 h-16 rounded-xl bg-white/5 border border-white/10 active:bg-white active:text-black transition-all group"
                  >
                    <shape.icon className="w-5 h-5 text-zinc-300 group-active:text-black transition-colors" />
                    <span className="text-[9px] font-bold text-zinc-400 group-active:text-black uppercase">
                      {shape.label}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Thumb-First Bottom-Sheet Eraser Sliders (Mobile) */}
      <AnimatePresence>
        {isEraserSheetOpen && (
          <motion.div
            data-testid="mobile-eraser-sheet"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            className="fixed bottom-[74px] inset-x-3 z-40 md:hidden rounded-2xl bg-[#0C0C10]/96 backdrop-blur-2xl border border-white/15 shadow-[0_-12px_40px_rgba(0,0,0,0.7)] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icons.Eraser className="w-4 h-4 text-white" />
                <span className="text-xs font-bold text-white tracking-tight">
                  {isImageSelected ? 'Image Alpha Eraser' : 'Canvas Stroke Eraser'}
                </span>
              </div>
              <button
                type="button"
                data-testid="mobile-eraser-done-btn"
                onClick={handleCloseEraserSheet}
                className="px-3 py-1 rounded-full bg-white text-black text-[11px] font-black uppercase tracking-wide"
              >
                Done
              </button>
            </div>

            {isImageSelected ? (
              <>
                <div className="grid grid-cols-2 gap-1.5 bg-white/[0.05] p-1 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => useStore.getState().setRefineBrushMode?.('erase')}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      refineBrushMode !== 'restore' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Erase Alpha
                  </button>
                  <button
                    type="button"
                    onClick={() => useStore.getState().setRefineBrushMode?.('restore')}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      refineBrushMode === 'restore' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Restore Pixels
                  </button>
                </div>

                <div className="space-y-2.5">
                  <label className="block">
                    <div className="flex items-center justify-between text-[11px] text-zinc-300 mb-1">
                      <span>Brush Size</span>
                      <span className="font-mono text-white">{refineBrushSize}px</span>
                    </div>
                    <input
                      data-testid="mobile-eraser-size-slider"
                      type="range"
                      min={4}
                      max={160}
                      value={refineBrushSize}
                      onChange={(e) => useStore.getState().setRefineBrushSize?.(Number(e.target.value))}
                      className="w-full h-2 rounded-lg accent-white cursor-pointer"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <div className="flex items-center justify-between text-[11px] text-zinc-300 mb-1">
                        <span>Softness</span>
                        <span className="font-mono text-white">{100 - refineBrushHardness}%</span>
                      </div>
                      <input
                        data-testid="mobile-eraser-softness-slider"
                        type="range"
                        min={0}
                        max={100}
                        value={100 - refineBrushHardness}
                        onChange={(e) => useStore.getState().setRefineBrushHardness?.(100 - Number(e.target.value))}
                        className="w-full h-2 rounded-lg accent-white cursor-pointer"
                      />
                    </label>
                    <label className="block">
                      <div className="flex items-center justify-between text-[11px] text-zinc-300 mb-1">
                        <span>Opacity</span>
                        <span className="font-mono text-white">{refineBrushOpacity}%</span>
                      </div>
                      <input
                        data-testid="mobile-eraser-opacity-slider"
                        type="range"
                        min={10}
                        max={100}
                        value={refineBrushOpacity}
                        onChange={(e) => useStore.getState().setRefineBrushOpacity?.(Number(e.target.value))}
                        className="w-full h-2 rounded-lg accent-white cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1.5 bg-white/[0.05] p-1 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => useStore.getState().setEraserMode?.('partial')}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      eraserMode === 'partial' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Partial Carve
                  </button>
                  <button
                    type="button"
                    onClick={() => useStore.getState().setEraserMode?.('stroke')}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      eraserMode === 'stroke' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Whole Stroke
                  </button>
                </div>

                <label className="block">
                  <div className="flex items-center justify-between text-[11px] text-zinc-300 mb-1">
                    <span>Eraser Size</span>
                    <span className="font-mono text-white">{brushSize}px</span>
                  </div>
                  <input
                    data-testid="mobile-stroke-eraser-size-slider"
                    type="range"
                    min={6}
                    max={120}
                    value={brushSize}
                    onChange={(e) => useStore.getState().setBrushSize?.(Number(e.target.value))}
                    className="w-full h-2 rounded-lg accent-white cursor-pointer"
                  />
                </label>
              </>
            )}

            <p className="text-[10px] font-mono text-zinc-500 text-center">
              Tip: Pinch to zoom · 2-finger tap Undo · 3-finger tap Redo
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
