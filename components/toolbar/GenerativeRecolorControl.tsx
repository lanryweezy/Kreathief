import React, { useRef, useState } from 'react';
import { Icons } from '../../constants';
import { Dropdown } from '../Dropdown';
import { useStore } from '../../store/useStore';
import {
  RECOLOR_PRESETS,
  computeGenerativeRecolorUpdates,
  generateRecolorPalette,
  type RecolorPalette,
} from '../../services/generativeRecolorService';

interface GenerativeRecolorControlProps {
  /** When provided, allows scoping the recolor to only the selected layer IDs or whole artboard. */
  selectedLayerIds?: string[];
  compact?: boolean;
  iconOnly?: boolean;
}

export const GenerativeRecolorControl: React.FC<GenerativeRecolorControlProps> = ({
  selectedLayerIds = [],
  compact = false,
  iconOnly = false,
}) => {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [scope, setScope] = useState<'artboard' | 'selection'>(selectedLayerIds.length > 0 ? 'selection' : 'artboard');
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastPalette, setLastPalette] = useState<RecolorPalette | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const applyPalette = (palette: RecolorPalette) => {
    const store = useStore.getState();
    const activeArtboard = store.artboards.find((a) => a.id === store.activeArtboardId);
    if (!activeArtboard) {
      return;
    }

    const useSelectionScope = scope === 'selection' && selectedLayerIds.length > 0;
    const result = computeGenerativeRecolorUpdates(activeArtboard.layers, palette, {
      targetLayerIds: useSelectionScope ? selectedLayerIds : undefined,
      artboardWidth: activeArtboard.width,
      artboardHeight: activeArtboard.height,
      recolorBackground: !useSelectionScope,
    });

    store.saveToHistory?.();
    if (result.backgroundColor) {
      store.setCanvasBackgroundColor(result.backgroundColor);
    }
    if (Object.keys(result.updates).length > 0) {
      store.updateLayers(result.updates);
    }

    setLastPalette(palette);
    const wcagNote = result.wcagFixedCount > 0 ? ` (${result.wcagFixedCount} text contrast auto-healed)` : '';
    store.addToast?.(
      `Recolored ${result.recoloredLayerCount} layer${result.recoloredLayerCount === 1 ? '' : 's'} with "${palette.name}"${wcagNote}.`,
      'success'
    );
  };

  const handlePromptRecolor = async () => {
    const clean = prompt.trim();
    if (!clean || isGenerating) {
      return;
    }
    setIsGenerating(true);
    try {
      const palette = await generateRecolorPalette(clean);
      applyPalette(palette);
    } catch {
      useStore.getState().addToast?.('Failed to generate palette. Try another prompt.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Generative Recolor"
        className={`flex items-center justify-center gap-1.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap ${
          iconOnly ? 'w-8 h-8 p-0' : compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
        } ${
          open
            ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white shadow-lg'
            : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/30 hover:text-white hover:bg-white/[0.06]'
        }`}
        title="Generative Recolor — Remap colors from any mood with WCAG AA contrast"
      >
        <Icons.Palette className={`w-3.5 h-3.5 shrink-0 ${open ? 'text-zinc-950' : 'text-zinc-300'}`} />
        {!iconOnly && <span>Recolor</span>}
      </button>

      <Dropdown anchorRef={buttonRef} isOpen={open} onClose={() => setOpen(false)} align="left">
        <div className="w-80 bg-surface-dark-3 border border-white/15 rounded-xl shadow-2xl p-3 space-y-3 animate-fadeIn">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-white tracking-tight">Generative Recolor</div>
              <div className="text-[9px] text-gray-400">Live vector &amp; text remap with WCAG AA contrast lock</div>
            </div>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-bold text-emerald-300 uppercase">
              WCAG Safe
            </span>
          </div>

          {selectedLayerIds.length > 0 && (
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/30 border border-white/10">
              <button
                type="button"
                onClick={() => setScope('artboard')}
                className={`py-1 rounded text-[10px] font-bold transition-colors ${
                  scope === 'artboard' ? 'bg-white text-black' : 'text-gray-400 hover:text-white'
                }`}
              >
                Whole Artboard
              </button>
              <button
                type="button"
                onClick={() => setScope('selection')}
                className={`py-1 rounded text-[10px] font-bold transition-colors ${
                  scope === 'selection' ? 'bg-white text-black' : 'text-gray-400 hover:text-white'
                }`}
              >
                Selection ({selectedLayerIds.length})
              </button>
            </div>
          )}

          <div className="flex gap-1.5">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handlePromptRecolor();
                }
              }}
              placeholder="e.g. Lagos sunset warm terracotta..."
              className="flex-1 min-w-0 bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/35"
            />
            <button
              type="button"
              disabled={isGenerating || !prompt.trim()}
              onClick={() => void handlePromptRecolor()}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-40 text-[10px] font-semibold text-zinc-950 transition-colors shrink-0"
            >
              {isGenerating ? 'Mapping...' : 'Apply'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-[9px] font-bold uppercase tracking-wider text-gray-500">1-Click Mood Colorways</div>
            <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto custom-scrollbar pr-0.5">
              {RECOLOR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPalette(preset)}
                  className="text-left p-2 rounded-lg bg-black/30 hover:bg-white/10 border border-white/10 hover:border-white/25 transition-all group"
                >
                  <div className="flex items-center gap-1 mb-1.5">
                    {[
                      preset.background,
                      preset.surface,
                      preset.primaryAccent,
                      preset.secondaryAccent,
                      preset.textPrimary,
                    ].map((hex, i) => (
                      <span
                        key={`${preset.id}-${i}`}
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="text-[10px] font-semibold text-gray-200 group-hover:text-white truncate">
                    {preset.name}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {lastPalette && (
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[9px] text-gray-400">
              <span className="truncate">Active: {lastPalette.name}</span>
              <span className="font-mono text-gray-300">{lastPalette.primaryAccent}</span>
            </div>
          )}
        </div>
      </Dropdown>
    </div>
  );
};
