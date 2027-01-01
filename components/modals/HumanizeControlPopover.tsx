import React, { useState } from 'react';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import {
  applyHumanizeAnalogPass,
  hasHumanizeSnapshot,
  resetHumanizeAnalogPass,
  type HumanizeIntensity,
  type HumanizePresetId,
} from '../../utils/humanizeAnalogEngine';

interface HumanizeControlPopoverProps {
  isOpen: boolean;
  onClose: () => void;
}

const INTENSITIES: Array<{ id: HumanizeIntensity; label: string }> = [
  { id: 'subtle', label: 'Subtle' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'raw', label: 'Zine Raw' },
];

const INK_PLATES = [
  { id: 'auto', label: 'Auto Riso', color: undefined, swatch: 'linear-gradient(135deg,#EF4444 50%,#2563EB 50%)' },
  { id: 'vermilion', label: 'Vermilion', color: 'rgba(239, 68, 68, 0.8)', swatch: '#EF4444' },
  { id: 'cobalt', label: 'Cobalt', color: 'rgba(37, 99, 235, 0.8)', swatch: '#2563EB' },
  { id: 'fluo-pink', label: 'Fluo Pink', color: 'rgba(236, 72, 153, 0.8)', swatch: '#EC4899' },
  { id: 'acid-lime', label: 'Acid Lime', color: 'rgba(138, 206, 0, 0.85)', swatch: '#8ACE00' },
];

export const HumanizeControlPopover: React.FC<HumanizeControlPopoverProps> = ({ isOpen, onClose }) => {
  const [intensity, setIntensity] = useState<HumanizeIntensity>('balanced');
  const [inkPlateId, setInkPlateId] = useState<string>('auto');
  const [seedCounter, setSeedCounter] = useState<number>(2027);

  const artboards = useStore((s) => s.artboards);
  const activeArtboardId = useStore((s) => s.activeArtboardId);
  const activeArtboard = artboards?.find((a) => a.id === activeArtboardId) || artboards?.[0];
  const isHumanized = Boolean(
    activeArtboard &&
    (hasHumanizeSnapshot(activeArtboard.layers || []) || activeArtboard.textureOverlay?.id?.startsWith('humanize-'))
  );

  if (!isOpen) {
    return null;
  }

  const runPreset = (preset: HumanizePresetId, bumpSeed = false) => {
    const state = useStore.getState();
    const targetAb = state.artboards?.find((a) => a.id === state.activeArtboardId) || state.artboards?.[0];
    if (!targetAb) {
      return;
    }

    const nextSeed = bumpSeed ? seedCounter + 1 : seedCounter;
    if (bumpSeed) {
      setSeedCounter(nextSeed);
    }

    const chosenPlate = INK_PLATES.find((p) => p.id === inkPlateId);
    state.saveToHistory?.();

    const result = applyHumanizeAnalogPass(
      targetAb.layers || [],
      targetAb.width || state.canvasSize?.width || 1080,
      targetAb.height || state.canvasSize?.height || 1080,
      {
        preset,
        intensity,
        seed: nextSeed,
        inkPlateColor: chosenPlate?.color,
      }
    );

    const artboardPatch: any = { layers: result.layers };
    if (result.textureOverlay) {
      artboardPatch.textureOverlay = result.textureOverlay;
    }
    state.updateArtboard?.(targetAb.id, artboardPatch);

    if (result.canvasFiltersPatch) {
      state.setCanvasFilters?.((prev) => ({
        ...prev,
        ...result.canvasFiltersPatch,
      }));
    }

    useStore.setState({ hasUnsavedChanges: true });
    state.addToast?.(result.summary, 'success', {
      label: 'Undo (Ctrl+Z)',
      onClick: () => useStore.getState().undo(),
    });
  };

  const handleReset = () => {
    const state = useStore.getState();
    const targetAb = state.artboards?.find((a) => a.id === state.activeArtboardId) || state.artboards?.[0];
    if (!targetAb) {
      return;
    }

    state.saveToHistory?.();
    const { layers: restoredLayers } = resetHumanizeAnalogPass(targetAb.layers || []);
    const shouldClearTexture = Boolean(targetAb.textureOverlay?.id?.startsWith('humanize-'));

    state.updateArtboard?.(targetAb.id, {
      layers: restoredLayers,
      ...(shouldClearTexture ? { textureOverlay: undefined } : {}),
    });

    state.setCanvasFilters?.((prev) => ({
      ...prev,
      contrast: 100,
      saturation: 100,
      noise: 0,
    }));

    useStore.setState({ hasUnsavedChanges: true });
    state.addToast?.('Reset canvas back to clean digital alignment', 'info');
  };

  return (
    <div
      className="fixed bottom-20 right-4 z-[115] w-[320px] rounded-2xl bg-[#111218]/98 backdrop-blur-xl border border-white/15 shadow-2xl p-4 text-white"
      data-testid="humanize-analog-popover"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <h3 className="text-xs font-bold tracking-tight text-white flex items-center gap-1.5">
            <Icons.Magic className="w-3.5 h-3.5 text-amber-300" />
            <span>Humanize / Anti-Slop 2027</span>
          </h3>
          <p className="text-[10.5px] text-zinc-400 mt-0.5">
            Rule-based tactile micro-jitter, riso ink offset & paper grain. 100% editable.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Close Humanize Controls"
        >
          <Icons.X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-3 pt-3">
        {/* Intensity */}
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
            Imperfection Intensity
          </span>
          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-black/40 border border-white/10">
            {INTENSITIES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setIntensity(opt.id)}
                className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                  intensity === opt.id ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Riso Ink Plate Swatches */}
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
            Riso Spot-Ink Offset Color
          </span>
          <div className="flex items-center gap-1.5">
            {INK_PLATES.map((plate) => (
              <button
                key={plate.id}
                type="button"
                onClick={() => setInkPlateId(plate.id)}
                title={plate.label}
                className={`w-7 h-7 rounded-lg border transition-transform ${
                  inkPlateId === plate.id
                    ? 'border-white scale-110 ring-2 ring-white/30'
                    : 'border-white/20 opacity-80 hover:opacity-100'
                }`}
                style={{ background: plate.swatch }}
              />
            ))}
          </div>
        </div>

        {/* 1-Click Full Anti-Slop Pass */}
        <button
          type="button"
          onClick={() => runPreset('full-anti-slop', true)}
          data-testid="humanize-full-pass-btn"
          className="w-full py-2.5 px-3 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-black tracking-wide transition-colors flex items-center justify-center gap-2"
        >
          <Icons.Sparkles className="w-3.5 h-3.5" />
          <span>1-Click Full Anti-Slop Pass</span>
        </button>

        {/* Individual Tactile Controls */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => runPreset('micro-jitter', true)}
            data-testid="humanize-jitter-btn"
            className="py-2 px-2 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[10.5px] font-bold text-zinc-200 transition-colors"
          >
            Micro-Jitter
          </button>
          <button
            type="button"
            onClick={() => runPreset('riso-misregistration', false)}
            data-testid="humanize-riso-btn"
            className="py-2 px-2 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[10.5px] font-bold text-zinc-200 transition-colors"
          >
            Riso Offset
          </button>
          <button
            type="button"
            onClick={() => runPreset('xerox-grain', false)}
            data-testid="humanize-xerox-btn"
            className="py-2 px-2 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[10.5px] font-bold text-zinc-200 transition-colors"
          >
            Xerox Grain
          </button>
        </div>

        {/* Reset */}
        {isHumanized && (
          <button
            type="button"
            onClick={handleReset}
            data-testid="humanize-reset-btn"
            className="w-full py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[11px] font-semibold text-amber-200 transition-colors"
          >
            Reset to Clean Digital Alignment
          </button>
        )}
      </div>
    </div>
  );
};

export default HumanizeControlPopover;
