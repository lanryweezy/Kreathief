import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useStore } from '../../store/useStore';
import { Icons } from '../../constants';
import { suggestSpatialActions } from '../../services/spatialContextEngine';
import {
  applyCanvasMarkupAnnotation,
  parseSpatialPropSwapIntent,
} from '../../services/aiDirector/canvasMarkupRefinement';
import { resolveLive3DCutoutIngredients } from '../../services/aiDirector/live3DCutoutIngredientResolver';
import { Artboard, ImageLayer } from '../../types';

interface SpatialPinOverlayProps {
  artboard: Artboard;
  zoom: number;
}

const INSTANT_MARKUP_CHIPS = [
  { id: 'mk_bigger', label: 'Bigger', note: 'bigger' },
  { id: 'mk_smaller', label: 'Smaller', note: 'smaller' },
  { id: 'mk_center', label: 'Center', note: 'center' },
  { id: 'mk_gold', label: 'Gold', note: 'make gold' },
  { id: 'mk_hide', label: 'Hide', note: 'hide' },
];

export const SpatialPinOverlay: React.FC<SpatialPinOverlayProps> = ({ artboard, zoom }) => {
  const spatialPin = useStore((state) => state.spatialPin);
  const clearSpatialPin = useStore((state) => state.clearSpatialPin);
  const submitUnifiedPrompt = useStore((state) => state.submitUnifiedPrompt);
  const isAnalyzing = useStore((state) => state.isAnalyzing);
  const streamingStepStatus = useStore((state) => state.streamingStepStatus);

  const [promptInput, setPromptInput] = useState('');

  useEffect(() => {
    if (!spatialPin) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearSpatialPin();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [spatialPin, clearSpatialPin]);

  const suggestions = useMemo(() => {
    if (!spatialPin || !artboard) {
      return [];
    }
    return suggestSpatialActions(spatialPin, artboard);
  }, [spatialPin, artboard]);

  const handleExecutePrompt = useCallback(
    async (customPrompt?: string) => {
      const textToRun = (customPrompt || promptInput).trim();
      if (!textToRun || isAnalyzing || !spatialPin) {
        return;
      }
      setPromptInput('');

      // Fast-path: Direct Canvas Markup deterministic $0 execution for spatial/style notes
      const markupResult = applyCanvasMarkupAnnotation(artboard, {
        id: `pin_${Date.now()}`,
        kind: 'pin',
        x: spatialPin.x,
        y: spatialPin.y,
        note: textToRun,
      });

      if (markupResult.mode === 'deterministic' && markupResult.applied) {
        const st = useStore.getState();
        st.saveToHistory?.();
        st.updateArtboard?.(artboard.id, { layers: markupResult.layers });
        st.addToast?.(`${markupResult.summary} (Ctrl+Z to undo)`, 'success');
        return;
      }

      // Surgical Spatial Prop Swap ($0): e.g. "swap bottle for matte tin" swaps ONLY the pinned image cutout
      const swapIntent = parseSpatialPropSwapIntent(textToRun);
      if (swapIntent && spatialPin.targetLayerId) {
        const targetLayer = artboard.layers.find((l) => l.id === spatialPin.targetLayerId);
        if (targetLayer && targetLayer.type === 'image') {
          const hits = await resolveLive3DCutoutIngredients(swapIntent.replacementQuery, { limit: 4 });
          const best = hits.find((h) => h.score >= 18 && h.src);
          if (best) {
            const st = useStore.getState();
            st.saveToHistory?.();
            const updatedLayers = artboard.layers.map((l) =>
              l.id === targetLayer.id
                ? ({
                    ...(l as ImageLayer),
                    src: best.src,
                    name: best.name,
                    altText: best.license ? `${best.name} (${best.license})` : best.name,
                  } as ImageLayer)
                : l
            );
            st.updateArtboard?.(artboard.id, { layers: updatedLayers });
            st.addToast?.(`Swapped pinned layer to "${best.name}" ($0 — all other layers untouched).`, 'success');
            return;
          }
        }
      }

      const groundedPrompt = markupResult.generativeDirective?.prompt || textToRun;
      await submitUnifiedPrompt(groundedPrompt, { overridePin: spatialPin });
    },
    [promptInput, isAnalyzing, submitUnifiedPrompt, spatialPin, artboard]
  );

  if (!spatialPin || spatialPin.artboardId !== artboard.id) {
    return null;
  }

  const safeZoom = Math.max(0.2, zoom || 1);
  const posX = (artboard.x ?? 0) + spatialPin.x;
  const posY = (artboard.y ?? 0) + spatialPin.y;

  return (
    <div
      data-testid="spatial-pin-overlay"
      className="absolute pointer-events-auto z-[9999]"
      style={{
        left: `${posX}px`,
        top: `${posY}px`,
        transform: `translate(-50%, -100%) scale(${1 / safeZoom})`,
        transformOrigin: 'bottom center',
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="relative flex flex-col items-center">
        {/* Crisp monochrome pin anchor */}
        <div className="absolute -bottom-1 w-5 h-5 rounded-full bg-white/20 animate-ping pointer-events-none" />
        <div className="absolute -bottom-1 w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.65)] pointer-events-none" />

        <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-[#FAFAFA] text-[#0A0A0C] shadow-[0_8px_28px_rgba(0,0,0,0.65)] border border-black/15 cursor-pointer transition-transform hover:scale-105">
          <Icons.Pin className="w-4 h-4" />
        </div>

        <div className="w-px h-3 bg-gradient-to-b from-white/80 to-transparent" />

        {/* Obsidian & Chalk Floating Spatial Prompt Popover */}
        <div
          className="absolute bottom-full mb-2.5 w-80 max-w-[90vw] bg-[#101013]/95 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-3.5 text-white animate-in fade-in zoom-in-95 duration-150"
          style={{ transformOrigin: 'bottom center' }}
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="flex h-1.5 w-1.5 rounded-full bg-white" />
              <span className="text-[11px] font-semibold tracking-wider uppercase text-zinc-200">Spatial Director</span>
            </div>
            <button
              type="button"
              onClick={() => clearSpatialPin()}
              className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              title="Close Spatial Pin (Esc)"
              aria-label="Close Spatial Pin"
            >
              <Icons.X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mb-2.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] text-zinc-300 flex items-center justify-between gap-2">
            <div className="truncate flex items-center gap-1.5 min-w-0">
              <span className="text-zinc-400 font-medium">Target:</span>
              <span className="font-semibold text-white truncate max-w-[130px]">
                {spatialPin.targetLayerName || 'Canvas Point'}
              </span>
              {spatialPin.targetLayerType && (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-200 uppercase tracking-wider font-mono">
                  {spatialPin.targetLayerType}
                </span>
              )}
            </div>
            <span className="text-zinc-500 text-[10px] font-mono shrink-0">
              {Math.round(spatialPin.x)}, {Math.round(spatialPin.y)}
            </span>
          </div>

          {isAnalyzing && streamingStepStatus && (
            <div className="mb-2.5 px-2.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/15 flex items-center gap-2 text-[11px] text-zinc-200">
              <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
              <span className="truncate">{streamingStepStatus}</span>
            </div>
          )}

          {!isAnalyzing && spatialPin.targetLayerId && (
            <div className="mb-2.5" data-testid="instant-markup-chips">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-medium text-zinc-500 uppercase tracking-wider">Instant Markup</span>
                <span className="text-[9px] font-mono text-emerald-400">0 credits</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {INSTANT_MARKUP_CHIPS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    data-testid={chip.id}
                    onClick={() => void handleExecutePrompt(chip.note)}
                    className="text-[10.5px] px-2 py-0.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 border border-emerald-500/25 transition-colors"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {suggestions.length > 0 && !isAnalyzing && (
            <div className="mb-2.5">
              <div className="text-[10px] font-medium text-zinc-500 uppercase tracking-wider mb-1.5">Quick Actions</div>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((sug) => (
                  <button
                    key={sug.id}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => handleExecutePrompt(sug.prompt)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/15 text-zinc-200 hover:text-white border border-white/10 hover:border-white/25 transition-all text-left disabled:opacity-40"
                  >
                    {sug.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleExecutePrompt();
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Direct Kreathief at this point..."
              disabled={isAnalyzing}
              className="flex-1 bg-[#0A0A0C] border border-white/15 focus:border-white/40 rounded-xl px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none transition-colors"
              autoFocus
            />
            <button
              type="submit"
              disabled={isAnalyzing || !promptInput.trim()}
              aria-label="Send spatial instruction"
              className="px-3 py-1.5 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] font-semibold text-xs disabled:opacity-35 transition-all flex items-center justify-center shrink-0"
            >
              {isAnalyzing ? (
                <div className="w-3.5 h-3.5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              ) : (
                <Icons.Send className="w-3.5 h-3.5" />
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
