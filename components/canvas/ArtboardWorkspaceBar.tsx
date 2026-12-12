import React, { useState, useRef, useEffect } from 'react';
import { Artboard } from '../../types';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';

interface ArtboardWorkspaceBarProps {
  artboards: Artboard[];
  activeArtboardId: string | null;
  onFocusArtboard: (artboard: Artboard) => void;
  onFitAllArtboards: () => void;
}

export const ArtboardWorkspaceBar: React.FC<ArtboardWorkspaceBarProps> = React.memo(
  ({ artboards, activeArtboardId, onFocusArtboard, onFitAllArtboards }) => {
    const [packsOpen, setPacksOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      if (!packsOpen) {
        return;
      }
      const onDown = (e: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
          setPacksOpen(false);
        }
      };
      document.addEventListener('mousedown', onDown);
      return () => document.removeEventListener('mousedown', onDown);
    }, [packsOpen]);

    if (!artboards || artboards.length === 0) {
      return null;
    }

    const handleSelect = (board: Artboard) => {
      useStore.getState().setActiveArtboardId(board.id);
      onFocusArtboard(board);
    };

    const handlePack = (pack: 'ig-carousel' | 'pitch-deck' | 'campaign-6') => {
      setPacksOpen(false);
      useStore.getState().createArtboardPack(pack);
      onFitAllArtboards();
    };

    return (
      <div
        ref={menuRef}
        data-testid="artboard-workspace-bar"
        className="absolute bottom-16 md:bottom-4 left-1/2 -translate-x-1/2 md:left-4 md:translate-x-0 z-[85] max-w-[calc(100vw-24px)] md:max-w-[calc(100%-260px)] flex items-center gap-1.5 px-2 py-1.5 rounded-2xl bg-surface-dark-2/92 backdrop-blur-xl border border-white/15 shadow-2xl"
      >
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-[220px] sm:max-w-[380px]">
          {artboards.map((ab, idx) => {
            const isActive = ab.id === activeArtboardId;
            return (
              <button
                key={ab.id}
                type="button"
                onClick={() => handleSelect(ab)}
                title={`${ab.name || 'Page'} (${ab.width}x${ab.height})`}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
                  isActive
                    ? 'bg-brand-600 text-white border border-white/20 shadow-glow-brand'
                    : 'bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="font-mono text-[9px] opacity-75">{String(idx + 1).padStart(2, '0')}</span>
                <span className="max-w-[96px] truncate">{ab.name || `Page ${idx + 1}`}</span>
              </button>
            );
          })}
        </div>

        <div className="h-4 w-px bg-white/10 shrink-0" />

        <button
          type="button"
          onClick={() => useStore.getState().addArtboard()}
          className="px-2 py-1 rounded-xl bg-white/5 hover:bg-white/15 text-gray-200 hover:text-white text-[10px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
          title="Add New Page"
        >
          <Icons.Plus className="w-3 h-3" />
          <span>Page</span>
        </button>

        {artboards.length > 1 && (
          <button
            type="button"
            onClick={onFitAllArtboards}
            className="px-2 py-1 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-200 hover:text-white text-[10px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            title="Zoom & pan to view all pages side-by-side"
          >
            <Icons.Maximize2 className="w-3 h-3" />
            <span>Fit All ({artboards.length})</span>
          </button>
        )}

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setPacksOpen((prev) => !prev)}
            aria-expanded={packsOpen}
            className={`px-2 py-1 rounded-xl text-[10px] font-bold flex items-center gap-1 whitespace-nowrap transition-colors ${
              packsOpen
                ? 'bg-brand-600/30 text-brand-200 border border-brand-500/40'
                : 'bg-white/5 text-gray-300 hover:bg-white/15 hover:text-white'
            }`}
            title="Create multi-page sets side-by-side"
          >
            <Icons.Layers className="w-3 h-3" />
            <span>Packs</span>
          </button>

          {packsOpen && (
            <div className="absolute bottom-full right-0 mb-2 w-56 rounded-2xl bg-surface-dark-2/98 backdrop-blur-xl border border-white/15 p-1.5 shadow-2xl space-y-0.5">
              <button
                type="button"
                onClick={() => handlePack('ig-carousel')}
                className="w-full text-left px-3 py-2 rounded-xl text-[11px] font-semibold text-gray-200 hover:bg-white/10 hover:text-white transition-colors flex items-center justify-between"
              >
                <span>5-Slide IG Carousel</span>
                <span className="text-[9px] font-mono text-gray-400">4:5</span>
              </button>
              <button
                type="button"
                onClick={() => handlePack('pitch-deck')}
                className="w-full text-left px-3 py-2 rounded-xl text-[11px] font-semibold text-gray-200 hover:bg-white/10 hover:text-white transition-colors flex items-center justify-between"
              >
                <span>5-Slide Pitch Deck</span>
                <span className="text-[9px] font-mono text-gray-400">16:9</span>
              </button>
              <button
                type="button"
                onClick={() => handlePack('campaign-6')}
                className="w-full text-left px-3 py-2 rounded-xl text-[11px] font-semibold text-gray-200 hover:bg-white/10 hover:text-white transition-colors flex items-center justify-between"
              >
                <span>6-Format Campaign Pack</span>
                <span className="text-[9px] font-mono text-gray-400">6x</span>
              </button>
              {artboards.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setPacksOpen(false);
                    useStore.getState().arrangeArtboardsSideBySide(96);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-[11px] font-semibold text-zinc-200 hover:bg-white/10 hover:text-white transition-colors border-t border-white/10 mt-1 pt-2"
                >
                  Arrange Side-by-Side
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);

ArtboardWorkspaceBar.displayName = 'ArtboardWorkspaceBar';
