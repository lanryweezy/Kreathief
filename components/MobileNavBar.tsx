import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { NavTab } from '../types';
import { Icons } from '../constants';
import { haptics } from '../utils/haptics';
import { useStore } from '../store/useStore';
import {
  applyLowMemoryDocumentFlag,
  getMobileCanvasProfile,
  setLowMemoryCanvasPreference,
} from '../utils/mobileCanvasMode';

interface MobileNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onAddText?: () => void;
  onAddShape?: (shape: 'rectangle' | 'circle' | 'triangle' | 'star') => void;
  onAddImage?: () => void;
  onDraw?: () => void;
}

const SPRING_TRANSITION = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.9,
};

/**
 * Unified single-pill smoked-glass morphing mobile studio dock.
 * Replaces the 3-bar top+bottom mobile sandwich with ONE floating anchor
 * that expands smoothly upward into large editorial tool actions and canvas controls.
 */
export const MobileNavBar: React.FC<MobileNavBarProps> = ({
  activeTab,
  onSelectTab,
  onAddText,
  onAddShape,
  onAddImage,
  onDraw,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const sheetId = useId();
  const showAIOverlay = useStore((s) => s.showAIOverlay);
  const setShowAIOverlay = useStore((s) => s.setShowAIOverlay);
  const setCommandPaletteOpen = useStore((s) => s.setCommandPaletteOpen);
  const canUndo = useStore((s) => (s.past || []).length > 0);
  const canRedo = useStore((s) => (s.future || []).length > 0);
  const undo = useStore((s) => s.undo);
  const redo = useStore((s) => s.redo);
  const zoom = useStore((s) => s.zoom);
  const setZoom = useStore((s) => s.setZoom);
  const addToast = useStore((s) => s.addToast);
  const [lowMemoryMode, setLowMemoryMode] = useState<boolean>(() => getMobileCanvasProfile().isLowMemory);

  useEffect(() => {
    applyLowMemoryDocumentFlag(lowMemoryMode);
  }, [lowMemoryMode]);

  useEffect(() => {
    if (!isExpanded) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded]);

  const handleToggleLowMemory = () => {
    haptics.selection();
    const next = !lowMemoryMode;
    setLowMemoryCanvasPreference(next);
    setLowMemoryMode(next);
    addToast?.(
      next
        ? 'Low-Memory Canvas Mode ON (faster & lighter on mobile).'
        : 'Low-Memory Canvas Mode OFF (full visual effects restored).',
      'info'
    );
  };

  const navItems = [
    { id: NavTab.TEMPLATES, label: 'Templates' },
    { id: NavTab.TEXT, label: 'Text' },
    { id: NavTab.ELEMENTS, label: 'Elements' },
    { id: NavTab.MEDIA, label: 'Media' },
    { id: NavTab.BRAND, label: 'Brand' },
    { id: NavTab.MOCKUP, label: 'Mockups' },
    { id: NavTab.LAYERS, label: 'Layers' },
    { id: NavTab.MOTION, label: 'Motion' },
  ];

  const handleTabSelect = (tab: NavTab) => {
    haptics.selection();
    setShowAIOverlay(false);
    setIsExpanded(false);
    onSelectTab(tab);
  };

  const handleToggleAgent = () => {
    haptics.selection();
    setIsExpanded(false);
    setShowAIOverlay(!showAIOverlay, 'assistant');
  };

  const handleFitScreen = () => {
    haptics.light();
    const st = useStore.getState();
    const ab = st.artboards.find((a) => a.id === st.activeArtboardId) || st.artboards[0];
    const vw = typeof window !== 'undefined' ? window.innerWidth : 360;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const fitZoom = ab
      ? Math.max(0.18, Math.min(1, Number(Math.min((vw - 32) / ab.width, (vh - 180) / ab.height).toFixed(2))))
      : 0.3;
    setZoom?.(fitZoom);
    st.setPanOffset?.({ x: 0, y: 0 });
  };

  return (
    <>
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            key="mobile-dock-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setIsExpanded(false)}
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] md:hidden"
          />
        )}
      </AnimatePresence>

      <nav
        role="navigation"
        aria-label="Studio tools"
        data-testid="mobile-toolbar"
        className="fixed inset-x-0 z-50 md:hidden flex justify-center px-3 pointer-events-none"
        style={{ bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
      >
        <motion.div
          layout
          transition={SPRING_TRANSITION}
          style={{ borderRadius: isExpanded ? 26 : 9999 }}
          className={`pointer-events-auto smoked-glass shadow-[0_20px_60px_rgba(0,0,0,0.75)] overflow-hidden ${
            isExpanded ? 'w-full max-w-[380px]' : 'w-auto max-w-[360px]'
          }`}
        >
          <AnimatePresence initial={false}>
            {isExpanded && (
              <motion.div
                id={sheetId}
                key="mobile-dock-sheet"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={SPRING_TRANSITION}
                className="overflow-hidden"
              >
                <div className="px-5 pt-5 pb-3.5 space-y-4">
                  {/* Large editorial tool grid (zero decorative boxes) */}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                    {navItems.map(({ id, label }) => {
                      const isActive = !showAIOverlay && activeTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleTabSelect(id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`text-left py-1.5 text-[26px] leading-tight font-semibold tracking-tight transition-colors ${
                            isActive ? 'text-white' : 'text-zinc-300 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Insert Row (replaces top MobileToolbar) */}
                  <div className="pt-3 border-t border-white/[0.08] flex items-center flex-wrap gap-1.5">
                    {onAddText && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsExpanded(false);
                          onAddText();
                        }}
                        className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs font-medium text-zinc-200 transition-colors"
                      >
                        + Text
                      </button>
                    )}
                    {onAddShape && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsExpanded(false);
                          onAddShape('rectangle');
                        }}
                        className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs font-medium text-zinc-200 transition-colors"
                      >
                        + Shape
                      </button>
                    )}
                    {onAddImage && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsExpanded(false);
                          onAddImage();
                        }}
                        className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs font-medium text-zinc-200 transition-colors"
                      >
                        + Photo
                      </button>
                    )}
                    {onDraw && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsExpanded(false);
                          onDraw();
                        }}
                        className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs font-medium text-zinc-200 transition-colors"
                      >
                        Draw
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsExpanded(false);
                        setCommandPaletteOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs font-medium text-zinc-300 transition-colors ml-auto"
                    >
                      Search
                    </button>
                  </div>

                  {/* Compact Canvas Zoom & Low-Memory Lite Controls */}
                  <div
                    data-testid="mobile-thumb-controls"
                    className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setZoom?.(Math.max(0.2, Number((zoom - 0.15).toFixed(2))))}
                        aria-label="Zoom out"
                        className="w-8 h-8 rounded-full bg-white/[0.07] text-zinc-200 font-bold active:scale-95"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={handleFitScreen}
                        className="px-2.5 h-8 rounded-full bg-white/[0.07] text-zinc-200 font-mono text-[11px] font-semibold active:scale-95"
                        title="Fit artboard to screen"
                      >
                        {Math.round((zoom || 1) * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoom?.(Math.min(4, Number((zoom + 0.15).toFixed(2))))}
                        aria-label="Zoom in"
                        className="w-8 h-8 rounded-full bg-white/[0.07] text-zinc-200 font-bold active:scale-95"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      data-testid="mobile-low-memory-toggle"
                      onClick={handleToggleLowMemory}
                      aria-pressed={lowMemoryMode}
                      className={`px-3 h-8 rounded-full text-[11px] font-semibold border transition-colors ${
                        lowMemoryMode
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                          : 'bg-white/[0.06] text-zinc-300 border-white/10'
                      }`}
                      title="Toggle Low-Memory Canvas Mode for smooth editing on mobile"
                    >
                      {lowMemoryMode ? 'Lite Mode ON' : 'Lite Mode'}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Persistent Bottom Capsule Bar (same container morphs smoothly) */}
          <div className="flex items-center justify-between gap-1.5 px-2 py-1.5">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled={!canUndo}
                onClick={() => {
                  haptics.light();
                  undo?.();
                }}
                aria-label="Undo"
                className="w-9 h-9 rounded-full hover:bg-white/[0.08] disabled:opacity-30 text-zinc-200 flex items-center justify-center active:scale-95 transition-colors"
              >
                <Icons.Undo className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={() => {
                  haptics.light();
                  redo?.();
                }}
                aria-label="Redo"
                className="w-9 h-9 rounded-full hover:bg-white/[0.08] disabled:opacity-30 text-zinc-200 flex items-center justify-center active:scale-95 transition-colors"
              >
                <Icons.Redo className="w-4 h-4" />
              </button>
            </div>

            <div className="w-px h-5 bg-white/10" aria-hidden="true" />

            <button
              type="button"
              onClick={handleToggleAgent}
              data-testid="mobile-agent-btn"
              aria-label="Open Kreathief Agent"
              aria-pressed={showAIOverlay}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors active:scale-95 ${
                showAIOverlay ? 'bg-white text-[#09090B]' : 'text-zinc-200 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <Icons.Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Agent</span>
            </button>

            <button
              type="button"
              aria-expanded={isExpanded}
              aria-controls={sheetId}
              aria-label={isExpanded ? 'Close studio tools' : 'Open studio tools'}
              onClick={() => {
                haptics.selection();
                setIsExpanded((prev) => !prev);
              }}
              className="h-9 min-w-[78px] px-4 rounded-full bg-[#F4F4F5] hover:bg-white text-[#09090B] text-[13px] font-semibold tracking-tight transition-colors overflow-hidden relative flex items-center justify-center active:scale-95"
            >
              <span className="relative block h-[18px] w-full overflow-hidden">
                <motion.span
                  initial={false}
                  animate={{ y: isExpanded ? -20 : 0, opacity: isExpanded ? 0 : 1 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 flex items-center justify-center"
                  aria-hidden={isExpanded}
                >
                  Tools
                </motion.span>
                <motion.span
                  initial={false}
                  animate={{ y: isExpanded ? 0 : 20, opacity: isExpanded ? 1 : 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 flex items-center justify-center"
                  aria-hidden={!isExpanded}
                >
                  Close
                </motion.span>
              </span>
            </button>
          </div>
        </motion.div>
      </nav>
    </>
  );
};

export default MobileNavBar;
