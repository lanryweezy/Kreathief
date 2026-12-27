import React, { useEffect, useState } from 'react';
import { Icons } from '../constants';
import { haptics } from '../utils/haptics';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../store/useStore';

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
  const moveLayer = useStore((state) => state.moveLayer);
  const isPenMode = useStore((state) => state.isPenMode);
  const canUndo = useStore((state) => state.past.length > 0);
  const undo = useStore((state) => state.undo);

  const hasSelection = selectedLayerIds.length > 0;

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

  const activeToolId = isPenMode ? 'draw' : activeCategory;

  const shapes = [
    { type: 'rectangle' as const, icon: Icons.Square, label: 'Square' },
    { type: 'circle' as const, icon: Icons.Circle, label: 'Circle' },
    { type: 'triangle' as const, icon: Icons.Triangle, label: 'Triangle' },
    { type: 'star' as const, icon: Icons.Star, label: 'Star' },
  ];

  return (
    <div className="fixed top-[60px] left-0 right-0 z-30 md:hidden px-3">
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
            title="Undo"
            className="flex items-center justify-center shrink-0 w-10 h-10 rounded-lg text-zinc-300 hover:text-white hover:bg-white/5 disabled:opacity-30 active:scale-95 transition-all"
          >
            <Icons.Undo className="w-4 h-4" />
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
  );
};
