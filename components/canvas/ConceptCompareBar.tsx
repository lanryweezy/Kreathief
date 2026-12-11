import React from 'react';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { Icons } from '../../constants';
import { Artboard } from '../../types';

const EMPTY_COMPARE_IDS: string[] = [];
const EMPTY_ARTBOARDS: Artboard[] = [];

interface ConceptCompareBarProps {
  canvasContainerRef?: React.RefObject<HTMLDivElement | null>;
}

/**
 * Obsidian & Chalk floating comparison bar shown above the infinite canvas
 * whenever Kreathief's Creative Director places multiple concept artboards side by side.
 */
export const ConceptCompareBar: React.FC<ConceptCompareBarProps> = React.memo(({ canvasContainerRef }) => {
  const {
    activeConceptCompareIds,
    artboards,
    activeArtboardId,
    focusConceptArtboard,
    keepConceptDirection,
    keepAllConceptDirections,
    fitAllConceptArtboards,
  } = useStore(
    useShallow((s) => ({
      activeConceptCompareIds: Array.isArray(s.activeConceptCompareIds) ? s.activeConceptCompareIds : EMPTY_COMPARE_IDS,
      artboards: Array.isArray(s.artboards) ? s.artboards : EMPTY_ARTBOARDS,
      activeArtboardId: s.activeArtboardId,
      focusConceptArtboard: s.focusConceptArtboard,
      keepConceptDirection: s.keepConceptDirection,
      keepAllConceptDirections: s.keepAllConceptDirections,
      fitAllConceptArtboards: s.fitAllConceptArtboards,
    }))
  );

  const compareBoards = activeConceptCompareIds
    .map((id) => artboards.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  if (compareBoards.length < 2) {
    return null;
  }

  const activeInCompare = compareBoards.some((b) => b.id === activeArtboardId) ? activeArtboardId : compareBoards[0].id;

  const handleFitAll = () => {
    const el =
      (canvasContainerRef?.current?.querySelector('.canvas-container') as HTMLElement | null) ||
      canvasContainerRef?.current;
    fitAllConceptArtboards(el ? { width: el.clientWidth, height: el.clientHeight } : undefined);
  };

  return (
    <div
      role="toolbar"
      aria-label="Compare generated concept directions"
      className="absolute top-4 left-1/2 -translate-x-1/2 z-[95] flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-[#101013]/95 backdrop-blur-2xl border border-white/15 shadow-[0_16px_48px_rgba(0,0,0,0.65)] max-w-[92%]"
    >
      <div className="hidden sm:flex items-center gap-1.5 pl-1.5 pr-2 border-r border-white/10 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-white" />
        <span className="text-[11px] font-semibold tracking-tight text-zinc-200 whitespace-nowrap">
          {compareBoards.length} Directions
        </span>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {compareBoards.map((board, idx) => {
          const isActive = board.id === activeInCompare;
          const shortLabel = (board.name || `Direction ${idx + 1}`).replace(/^Direction\s+\d+:\s*/i, '');
          return (
            <button
              key={board.id}
              type="button"
              onClick={() => focusConceptArtboard(board.id)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-white/15 text-white border border-white/25'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
              title={`Focus ${board.name || `Direction ${idx + 1}`}`}
            >
              <span className="text-zinc-500 mr-1 font-mono">{idx + 1}</span>
              {shortLabel.length > 18 ? `${shortLabel.slice(0, 18)}...` : shortLabel}
            </button>
          );
        })}
      </div>

      <div className="w-px h-4 bg-white/10 mx-0.5 shrink-0" />

      <button
        type="button"
        onClick={() => keepConceptDirection(activeInCompare)}
        className="px-3 py-1 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 flex items-center gap-1"
      >
        <Icons.Check className="w-3 h-3" />
        Keep Selected
      </button>

      <button
        type="button"
        onClick={keepAllConceptDirections}
        className="px-2.5 py-1 rounded-xl text-[11px] font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
        title="Keep all concept artboards side by side in this project"
      >
        Keep All
      </button>

      <button
        type="button"
        onClick={handleFitAll}
        className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
        title="Fit all directions on screen"
        aria-label="Fit all directions on screen"
      >
        <Icons.Maximize className="w-3.5 h-3.5" />
      </button>
    </div>
  );
});

ConceptCompareBar.displayName = 'ConceptCompareBar';
