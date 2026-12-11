import React, { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../../store/useStore';
import { Icons } from '../../constants';
import { BrandLoader } from '../BrandLoader';
import { Artboard } from '../../types';

const EMPTY_ARTBOARDS: Artboard[] = [];
const EMPTY_LAYER_IDS: string[] = [];
const EMPTY_LASSO: { x: number; y: number }[] = [];

interface CanvasQuickAiBarProps {
  onOpenFullPanel?: () => void;
}

/**
 * On-canvas floating Cmd/Ctrl+J AI command bar.
 * Keeps the designer's focus on the artwork for rapid surgical edits,
 * selection tweaks, Spatial Pin instructions, and Lasso region edits.
 */
export const CanvasQuickAiBar: React.FC<CanvasQuickAiBarProps> = React.memo(({ onOpenFullPanel }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    artboards,
    activeArtboardId,
    selectedLayerIds,
    spatialPin,
    lassoPoints,
    isAnalyzing,
    agentStatus,
    streamingStepStatus,
    submitUnifiedPrompt,
    cancelAgenticWorkflow,
  } = useStore(
    useShallow((s) => ({
      artboards: Array.isArray(s.artboards) ? s.artboards : EMPTY_ARTBOARDS,
      activeArtboardId: s.activeArtboardId,
      selectedLayerIds: Array.isArray(s.selectedLayerIds) ? s.selectedLayerIds : EMPTY_LAYER_IDS,
      spatialPin: s.spatialPin,
      lassoPoints: Array.isArray((s as any).lassoPoints) ? (s as any).lassoPoints : EMPTY_LASSO,
      isAnalyzing: s.isAnalyzing,
      agentStatus: s.agentStatus,
      streamingStepStatus: (s as any).streamingStepStatus || null,
      submitUnifiedPrompt: s.submitUnifiedPrompt,
      cancelAgenticWorkflow: s.cancelAgenticWorkflow,
    }))
  );

  const isBusy =
    isAnalyzing ||
    (agentStatus !== 'idle' &&
      agentStatus !== 'done' &&
      agentStatus !== 'clarifying' &&
      agentStatus !== 'planning' &&
      agentStatus !== 'error');

  const activeBoard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
  const selectedLayers = activeBoard ? (activeBoard.layers || []).filter((l) => selectedLayerIds.includes(l.id)) : [];

  const targetLabel =
    lassoPoints && lassoPoints.length >= 3
      ? 'Lasso Region'
      : spatialPin
        ? `Pin (${Math.round(spatialPin.x)}, ${Math.round(spatialPin.y)})`
        : selectedLayers.length === 1
          ? selectedLayers[0].name || selectedLayers[0].type
          : selectedLayers.length > 1
            ? `${selectedLayers.length} layers`
            : activeBoard?.name || 'Active Artboard';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || isBusy) {
      return;
    }
    setPrompt('');
    const decision = await submitUnifiedPrompt(trimmed);
    const nextStatus = useStore.getState().agentStatus;
    if (nextStatus === 'clarifying' || nextStatus === 'planning' || decision?.route === 'orchestrator_generate') {
      onOpenFullPanel?.();
      setIsOpen(false);
    }
  };

  if (!isOpen) {
    return (
      <div className="hidden md:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
        <button
          type="button"
          data-testid="canvas-quick-ai-trigger"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#101013]/95 hover:bg-[#18181D] border border-white/15 hover:border-white/30 text-xs font-medium text-zinc-200 hover:text-white shadow-[0_12px_36px_rgba(0,0,0,0.55)] backdrop-blur-xl transition-all"
          title="Ask AI directly on canvas (Ctrl+J / Cmd+J)"
        >
          {isBusy ? <BrandLoader size="xs" /> : <Icons.Sparkles className="w-3.5 h-3.5 text-white" />}
          <span>{isBusy ? streamingStepStatus || 'Agent working...' : 'Ask AI'}</span>
          <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-zinc-400">Ctrl+J</kbd>
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="canvas-quick-ai-bar"
      className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 w-[min(560px,calc(100vw-2rem))] rounded-2xl bg-[#101013]/98 border border-white/20 shadow-[0_24px_70px_rgba(0,0,0,0.75)] backdrop-blur-2xl p-2.5 animate-in fade-in slide-in-from-bottom-2 duration-150"
    >
      <div className="flex items-center justify-between gap-2 px-1.5 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-semibold text-zinc-200 truncate max-w-[220px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="truncate">{targetLabel}</span>
          </span>
          {isBusy && (
            <span className="inline-flex items-center gap-1.5 text-[10px] text-zinc-400 truncate">
              <BrandLoader size="xs" />
              <span className="truncate">{streamingStepStatus || 'Applying edit...'}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenFullPanel && (
            <button
              type="button"
              onClick={() => {
                onOpenFullPanel();
                setIsOpen(false);
              }}
              className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-zinc-300 hover:text-white transition-colors"
            >
              Open Panel
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close quick AI bar"
            className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Icons.X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-2">
        <input
          ref={inputRef}
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={isBusy}
          placeholder={`Edit ${targetLabel} or describe what to add...`}
          className="flex-1 min-w-0 bg-[#0A0A0C] border border-white/12 focus:border-white/35 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none"
        />
        {isBusy ? (
          <button
            type="button"
            onClick={() => cancelAgenticWorkflow?.()}
            className="px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/35 text-xs font-semibold text-red-200 transition-colors shrink-0"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!prompt.trim()}
            className="px-3.5 py-2 rounded-xl bg-[#FAFAFA] hover:bg-white disabled:opacity-35 text-[#0A0A0C] text-xs font-semibold transition-colors shrink-0"
          >
            Run
          </button>
        )}
      </form>
    </div>
  );
});

CanvasQuickAiBar.displayName = 'CanvasQuickAiBar';

export default CanvasQuickAiBar;
