import React, { useEffect, useState } from 'react';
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
}

/**
 * Thumb-first Mobile bottom navigation bar with quick Undo/Redo/Fit/Low-Memory Android controls
 * and a first-class Agent trigger so mobile creators can edit effortlessly with one hand.
 */
export const MobileNavBar: React.FC<MobileNavBarProps> = ({ activeTab, onSelectTab }) => {
  const showAIOverlay = useStore((s) => s.showAIOverlay);
  const setShowAIOverlay = useStore((s) => s.setShowAIOverlay);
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

  const handleToggleLowMemory = () => {
    haptics.selection();
    const next = !lowMemoryMode;
    setLowMemoryCanvasPreference(next);
    setLowMemoryMode(next);
    addToast?.(
      next
        ? 'Low-Memory Canvas Mode ON (faster & lighter on Android).'
        : 'Low-Memory Canvas Mode OFF (full visual effects restored).',
      'info'
    );
  };

  const navItems = [
    { id: NavTab.TEMPLATES, icon: Icons.Templates, label: 'Templates' },
    { id: NavTab.TEXT, icon: Icons.Text, label: 'Text' },
    { id: NavTab.ELEMENTS, icon: Icons.Shapes, label: 'Elements' },
    { id: NavTab.MEDIA, icon: Icons.Image, label: 'Media' },
    { id: NavTab.BRAND, icon: Icons.Palette, label: 'Brand' },
    { id: NavTab.MOCKUP, icon: Icons.Box, label: 'Mockup' },
    { id: NavTab.LAYERS, icon: Icons.Layers, label: 'Layers' },
  ];

  const handleTabSelect = (tab: NavTab) => {
    haptics.selection();
    setShowAIOverlay(false);
    onSelectTab(tab);
  };

  const handleToggleAgent = () => {
    haptics.selection();
    setShowAIOverlay(!showAIOverlay, 'assistant');
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden" role="navigation" aria-label="Main navigation">
      {/* Thumb-First Quick Action Bar (Undo, Redo, Zoom, Lite Android Mode) */}
      <div
        data-testid="mobile-thumb-controls"
        className="relative flex items-center justify-between px-3 py-1.5 bg-[#0D0E12]/95 border-t border-white/10 text-[11px]"
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={() => {
              haptics.light();
              undo?.();
            }}
            aria-label="Undo"
            className="px-2.5 py-1 min-h-[32px] rounded-lg bg-white/5 disabled:opacity-35 text-zinc-200 active:scale-95 flex items-center gap-1"
          >
            <Icons.Undo className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={() => {
              haptics.light();
              redo?.();
            }}
            aria-label="Redo"
            className="px-2.5 py-1 min-h-[32px] rounded-lg bg-white/5 disabled:opacity-35 text-zinc-200 active:scale-95 flex items-center gap-1"
          >
            <Icons.Redo className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom?.(Math.max(0.2, Number((zoom - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="w-8 h-8 rounded-lg bg-white/5 text-zinc-200 font-bold active:scale-95"
          >
            -
          </button>
          <button
            type="button"
            onClick={() => {
              haptics.light();
              const st = useStore.getState();
              const ab = st.artboards.find((a) => a.id === st.activeArtboardId) || st.artboards[0];
              const vw = typeof window !== 'undefined' ? window.innerWidth : 360;
              const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
              const fitZoom = ab
                ? Math.max(0.18, Math.min(1, Number(Math.min((vw - 32) / ab.width, (vh - 230) / ab.height).toFixed(2))))
                : 0.3;
              setZoom?.(fitZoom);
              st.setPanOffset?.({ x: 0, y: 0 });
            }}
            className="px-2 h-8 rounded-lg bg-white/5 text-zinc-200 font-mono text-[10px] font-bold active:scale-95"
            title="Fit artboard to screen"
          >
            {Math.round((zoom || 1) * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom?.(Math.min(4, Number((zoom + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="w-8 h-8 rounded-lg bg-white/5 text-zinc-200 font-bold active:scale-95"
          >
            +
          </button>
          <button
            type="button"
            data-testid="mobile-low-memory-toggle"
            onClick={handleToggleLowMemory}
            aria-pressed={lowMemoryMode}
            className={`px-2 h-8 rounded-lg text-[10px] font-bold border transition-colors ${
              lowMemoryMode
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                : 'bg-white/5 text-zinc-400 border-white/10'
            }`}
            title="Toggle Low-Memory Canvas Mode for smooth editing on Android"
          >
            {lowMemoryMode ? 'Lite ON' : 'Lite'}
          </button>
        </div>
      </div>

      <div className="relative bg-[#0A0A0C]/95 backdrop-blur-2xl border-t border-white/10">
        <div className="relative flex items-center h-16 px-2 gap-1 pb-safe">
          <button
            type="button"
            onClick={handleToggleAgent}
            data-testid="mobile-agent-btn"
            className={`shrink-0 flex flex-col items-center justify-center gap-1 min-w-[58px] min-h-[46px] px-2.5 py-1 rounded-xl transition-all duration-200 active:scale-95 border ${
              showAIOverlay
                ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
            }`}
            aria-label="Open Kreathief Agent"
            aria-pressed={showAIOverlay}
          >
            <Icons.Sparkles className="w-4 h-4" aria-hidden="true" />
            <span className="text-[10px] font-semibold tracking-tight">Agent</span>
          </button>

          <div className="w-px h-7 bg-white/10 shrink-0 mx-0.5" />

          <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navItems.map(({ id, icon: Icon, label }) => {
              const isActive = !showAIOverlay && activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTabSelect(id)}
                  className={`shrink-0 flex flex-col items-center justify-center gap-1 min-w-[54px] min-h-[46px] px-2 py-1 rounded-xl transition-all duration-200 active:scale-95 ${
                    isActive ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
                  }`}
                  aria-label={label}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span className="text-[10px] font-semibold tracking-tight">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default MobileNavBar;
