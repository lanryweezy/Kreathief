import React, { useRef, useState } from 'react';
import { v4 as uuidv4 } from '../../utils/uuid';
import { Icons } from '../../constants';
import { Dropdown } from '../Dropdown';
import { useStore } from '../../store/useStore';
import type { PatternFillConfig, ShapeLayer } from '../../types';
import {
  PATTERN_STYLE_OPTIONS,
  createPatternFillConfig,
  generateSeamlessPattern,
  loadSavedPatternSwatches,
  type PatternStyleId,
  type SavedPatternSwatch,
} from '../../services/seamlessPatternService';

interface SeamlessPatternControlProps {
  /** If provided, applies pattern fill to this shape layer; otherwise creates/updates a full-bleed pattern background layer. */
  targetShape?: ShapeLayer | null;
  onUpdateShape?: (changes: Partial<ShapeLayer>) => void;
  compact?: boolean;
  iconOnly?: boolean;
}

export const SeamlessPatternControl: React.FC<SeamlessPatternControlProps> = ({
  targetShape,
  onUpdateShape,
  compact = false,
  iconOnly = false,
}) => {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState(targetShape?.patternFill?.prompt || '');
  const [styleId, setStyleId] = useState<PatternStyleId>('afrofuturist-gold');
  const [isGenerating, setIsGenerating] = useState(false);
  const [swatches, setSwatches] = useState<SavedPatternSwatch[]>(() => loadSavedPatternSwatches());
  const buttonRef = useRef<HTMLButtonElement>(null);

  const currentPattern: PatternFillConfig | undefined = targetShape?.patternFill;

  const applyPatternToTarget = (src: string, patternPrompt?: string) => {
    const config = createPatternFillConfig(src, {
      scale: currentPattern?.scale ?? 100,
      rotation: currentPattern?.rotation ?? 0,
      opacity: currentPattern?.opacity ?? 1,
      prompt: patternPrompt || prompt.trim() || 'Seamless Pattern',
      enabled: true,
    });

    const store = useStore.getState();
    store.saveToHistory?.();

    if (targetShape && onUpdateShape) {
      onUpdateShape({ patternFill: config });
      store.addToast?.('Applied seamless pattern fill to shape.', 'success');
      return;
    }

    // Canvas-level mode: update existing pattern background or insert a full-bleed pattern rectangle at index 0
    const activeBoard = store.artboards.find((a) => a.id === store.activeArtboardId);
    if (!activeBoard) {
      return;
    }

    const existingBg = activeBoard.layers.find(
      (l) => l.type === 'rectangle' && (l as ShapeLayer).patternFill?.enabled && l.name === 'Pattern Background'
    );
    if (existingBg) {
      store.updateLayer(existingBg.id, { patternFill: config } as Partial<ShapeLayer>);
    } else {
      const bgLayer: ShapeLayer = {
        id: uuidv4(),
        type: 'rectangle',
        name: 'Pattern Background',
        x: 0,
        y: 0,
        width: activeBoard.width || 1080,
        height: activeBoard.height || 1080,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        color: store.canvasBackgroundColor || '#111115',
        cornerRadius: 0,
        patternFill: config,
      };
      store.setLayers([bgLayer, ...activeBoard.layers]);
    }
    store.addToast?.('Applied seamless pattern fill to canvas background.', 'success');
  };

  const handleGenerate = async () => {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || isGenerating) {
      return;
    }
    setIsGenerating(true);
    try {
      const swatch = await generateSeamlessPattern(cleanPrompt, styleId);
      setSwatches(loadSavedPatternSwatches());
      applyPatternToTarget(swatch.src, swatch.prompt);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pattern generation failed.';
      useStore.getState().addToast?.(msg, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePatchPattern = (patch: Partial<PatternFillConfig>) => {
    if (!currentPattern) {
      return;
    }
    const next: PatternFillConfig = { ...currentPattern, ...patch };
    if (targetShape && onUpdateShape) {
      onUpdateShape({ patternFill: next });
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Seamless Pattern Fill"
        onClick={() => {
          setSwatches(loadSavedPatternSwatches());
          setOpen((v) => !v);
        }}
        className={`flex items-center justify-center gap-1.5 rounded-lg text-[10px] font-bold border transition-all whitespace-nowrap ${
          iconOnly ? 'w-8 h-8 p-0' : compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
        } ${
          open || currentPattern?.enabled
            ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white shadow-lg'
            : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/30 hover:text-white hover:bg-white/[0.06]'
        }`}
        title="Seamless Pattern — Generate tileable AI fills & swatches"
      >
        <Icons.Grid
          className={`w-3.5 h-3.5 shrink-0 ${open || currentPattern?.enabled ? 'text-zinc-950' : 'text-zinc-300'}`}
        />
        {!iconOnly && <span>Pattern</span>}
      </button>

      <Dropdown anchorRef={buttonRef} isOpen={open} onClose={() => setOpen(false)} align="left">
        <div className="w-80 bg-surface-dark-3 border border-white/15 rounded-xl shadow-2xl p-3 space-y-3 animate-fadeIn">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-white tracking-tight">Text to Seamless Pattern</div>
              <div className="text-[9px] text-gray-400">Generate tileable AI fills &amp; save to Swatch Library</div>
            </div>
            {currentPattern?.enabled && targetShape && onUpdateShape && (
              <button
                type="button"
                onClick={() => onUpdateShape({ patternFill: undefined })}
                className="text-[9px] font-bold text-rose-400 hover:text-rose-300 px-1.5 py-0.5 rounded bg-rose-500/10"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleGenerate();
                }
              }}
              placeholder="e.g. Afrofuturist gold geometric motif..."
              className="flex-1 min-w-0 bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/35"
            />
            <button
              type="button"
              disabled={isGenerating || !prompt.trim()}
              onClick={() => void handleGenerate()}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-40 text-[10px] font-semibold text-zinc-950 transition-colors shrink-0"
            >
              {isGenerating ? 'Tiling...' : 'Create'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {PATTERN_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStyleId(opt.id)}
                className={`px-2 py-1 rounded text-[9px] font-bold border transition-colors ${
                  styleId === opt.id
                    ? 'bg-white text-black border-white'
                    : 'bg-black/30 text-gray-300 border-white/10 hover:border-white/25'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {currentPattern?.enabled && targetShape && onUpdateShape && (
            <div className="space-y-2 p-2.5 rounded-lg bg-black/30 border border-white/10">
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-bold uppercase text-gray-400">
                  <span>Tile Scale</span>
                  <span className="font-mono text-white">{currentPattern.scale}%</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={300}
                  value={currentPattern.scale}
                  onChange={(e) => handlePatchPattern({ scale: Number(e.target.value) })}
                  className="w-full h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-bold uppercase text-gray-400">
                  <span>Tile Rotation</span>
                  <span className="font-mono text-white">{currentPattern.rotation} deg</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={currentPattern.rotation}
                  onChange={(e) => handlePatchPattern({ rotation: Number(e.target.value) })}
                  className="w-full h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-bold uppercase text-gray-400">
                  <span>Pattern Opacity</span>
                  <span className="font-mono text-white">{Math.round(currentPattern.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={currentPattern.opacity}
                  onChange={(e) => handlePatchPattern({ opacity: Number(e.target.value) })}
                  className="w-full h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>
            </div>
          )}

          {swatches.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[9px] font-bold uppercase tracking-wider text-gray-500">
                Saved Pattern Swatches ({swatches.length})
              </div>
              <div className="grid grid-cols-4 gap-1.5 max-h-32 overflow-y-auto custom-scrollbar">
                {swatches.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => applyPatternToTarget(sw.src, sw.prompt)}
                    title={sw.prompt}
                    className="aspect-square rounded-lg overflow-hidden border border-white/15 hover:border-white transition-all bg-black/40"
                  >
                    <img src={sw.src} alt={sw.prompt} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Dropdown>
    </div>
  );
};
