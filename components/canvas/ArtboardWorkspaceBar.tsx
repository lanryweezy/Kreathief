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
    const showMotionTimeline = useStore((s) => s.showMotionTimeline);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      if (showMotionTimeline && packsOpen) {
        setPacksOpen(false);
      }
    }, [showMotionTimeline, packsOpen]);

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

    useEffect(() => {
      const handleFitAll = () => {
        setTimeout(() => onFitAllArtboards(), 60);
      };
      window.addEventListener('kreathief-fit-all-artboards', handleFitAll);
      return () => window.removeEventListener('kreathief-fit-all-artboards', handleFitAll);
    }, [onFitAllArtboards]);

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
        className={`${
          artboards.length <= 1 ? 'hidden md:flex' : 'flex'
        } absolute top-3 md:top-auto md:bottom-16 lg:bottom-4 left-1/2 -translate-x-1/2 lg:left-4 lg:translate-x-0 z-floating-bar max-w-[calc(100%-24px)] lg:max-w-[calc(100%-380px)] xl:max-w-[calc(100%-396px)] items-center gap-1.5 px-2 py-1.5 rounded-full smoked-glass shadow-2xl`}
      >
        <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar pr-1">
          {artboards.map((ab, idx) => {
            const isActive = ab.id === activeArtboardId;
            return (
              <button
                key={ab.id}
                type="button"
                onClick={() => handleSelect(ab)}
                title={`${ab.name || 'Page'} (${ab.width}x${ab.height})`}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
                  isActive
                    ? 'bg-[#F4F4F5] text-[#09090B] shadow-sm'
                    : 'bg-white/[0.05] text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="font-mono text-[10px] opacity-65">{String(idx + 1).padStart(2, '0')}</span>
                <span className="max-w-[96px] truncate">{ab.name || `Page ${idx + 1}`}</span>
              </button>
            );
          })}
        </div>

        <div className="h-4 w-px bg-white/10 shrink-0" />

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => useStore.getState().addArtboard()}
            className="w-7 h-7 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-200 hover:text-white flex items-center justify-center shrink-0 transition-colors"
            title="Add New Page"
            aria-label="Add New Page"
          >
            <Icons.Plus className="w-3.5 h-3.5" />
          </button>

          {artboards.length > 1 && (
            <button
              type="button"
              onClick={onFitAllArtboards}
              className="px-2 h-7 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-200 hover:text-white text-[10px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              title="Zoom & pan to view all pages side-by-side"
              aria-label={`Fit all ${artboards.length} pages`}
            >
              <Icons.Maximize2 className="w-3 h-3" />
              <span>{artboards.length}</span>
            </button>
          )}

          {!showMotionTimeline && (
            <button
              type="button"
              data-testid="artboard-carousel-studio-btn"
              onClick={() => window.dispatchEvent(new CustomEvent('open-carousel-studio'))}
              className="w-7 h-7 rounded-xl bg-white/[0.06] hover:bg-white/[0.15] border border-white/[0.12] text-zinc-200 hover:text-white flex items-center justify-center shrink-0 transition-colors"
              title="AI Carousel Studio"
              aria-label="AI Carousel Studio"
            >
              <Icons.Sparkles className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {!showMotionTimeline && (
          <div className="relative shrink-0">
            <button
              type="button"
              data-testid="artboard-packs-btn"
              onClick={() => setPacksOpen((prev) => !prev)}
              aria-expanded={packsOpen}
              className={`px-2 py-1 rounded-xl text-[10px] font-bold flex items-center gap-1 whitespace-nowrap transition-colors ${
                packsOpen
                  ? 'bg-zinc-200 text-zinc-950 border border-white/40'
                  : 'bg-white/5 text-zinc-300 hover:bg-white/15 hover:text-white'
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
                  data-testid="artboard-launch-drop-pack-btn"
                  onClick={() => {
                    setPacksOpen(false);
                    window.dispatchEvent(new CustomEvent('open-launch-drop', { detail: { mode: 'launch-drop' } }));
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-[11px] font-semibold text-zinc-950 bg-zinc-100 hover:bg-white transition-colors flex items-center justify-between mb-1"
                >
                  <span>1-Click Launch Drop</span>
                  <span className="text-[9px] font-mono text-zinc-700">6-Piece</span>
                </button>
                <button
                  type="button"
                  data-testid="artboard-ad-batch-pack-btn"
                  onClick={() => {
                    setPacksOpen(false);
                    window.dispatchEvent(new CustomEvent('open-launch-drop', { detail: { mode: 'ad-batch' } }));
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-[11px] font-semibold text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 transition-colors flex items-center justify-between mb-1"
                >
                  <span>Static Ad Batch Studio</span>
                  <span className="text-[9px] font-mono text-emerald-300">12x Ads</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPacksOpen(false);
                    window.dispatchEvent(new CustomEvent('open-carousel-studio'));
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-[11px] font-medium text-zinc-100 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] transition-colors flex items-center justify-between mb-1"
                >
                  <span>AI Carousel Studio</span>
                  <span className="text-[9px] font-mono text-zinc-400">Pro</span>
                </button>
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
        )}
      </div>
    );
  }
);

ArtboardWorkspaceBar.displayName = 'ArtboardWorkspaceBar';
