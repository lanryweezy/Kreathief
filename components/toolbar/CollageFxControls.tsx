import React from 'react';
import type { ImageLayer, PrintEffectConfig, PrintEffectMode, TornEdgeConfig } from '../../types';
import { useStore } from '../../store/useStore';
import { buildCollageOverlaysForImage } from '../../services/collageFinishingEngine';

interface CollageFxControlsProps {
  layer: ImageLayer;
  handleUpdateLayer: (changes: Partial<ImageLayer>) => void;
}

const PRINT_MODES: Array<{ id: PrintEffectMode | 'off'; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'dither', label: '1-Bit Dither' },
  { id: 'halftone', label: 'Halftone' },
  { id: 'xerox', label: 'Xerox' },
  { id: 'ink', label: 'Ink Rough' },
];

const MODE_DEFAULTS: Record<PrintEffectMode, Partial<PrintEffectConfig>> = {
  dither: { cellSize: 3, contrast: 1.1, levels: 2 },
  halftone: { cellSize: 7, contrast: 1.1, angle: 45 },
  xerox: { contrast: 1.6, noise: 0.45 },
  ink: { contrast: 1.35, noise: 0.55 },
};

const chip = (active: boolean) =>
  `py-1.5 rounded-lg border text-[10px] font-bold transition-all ${
    active
      ? 'border-white bg-[#FAFAFA] text-[#0A0A0C]'
      : 'border-white/10 bg-black/30 text-zinc-300 hover:border-white/25 hover:text-white'
  }`;

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  testId: string;
}> = ({ label, value, min, max, step, onChange, testId }) => (
  <div className="flex flex-col gap-1">
    <div className="flex justify-between text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
      <span>{label}</span>
      <span className="text-zinc-300">{Math.round(value * 100) / 100}</span>
    </div>
    <input
      type="range"
      data-testid={testId}
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-white"
    />
  </div>
);

/** Lo-fi print simulation + torn paper edge controls for image layers (baked, export-safe). */
export const CollageFxControls: React.FC<CollageFxControlsProps> = ({ layer, handleUpdateLayer }) => {
  const addLayer = useStore((s) => s.addLayer);
  const print = layer.printEffect;
  const activeMode: PrintEffectMode | 'off' = print?.enabled ? print.mode : 'off';
  const torn = layer.tornEdge;

  const setPrint = (patch: Partial<PrintEffectConfig>) => {
    if (!print) {
      return;
    }
    handleUpdateLayer({ printEffect: { ...print, ...patch } });
  };

  const selectMode = (mode: PrintEffectMode | 'off') => {
    if (mode === 'off') {
      handleUpdateLayer({ printEffect: print ? { ...print, enabled: false } : undefined });
      return;
    }
    handleUpdateLayer({
      printEffect: {
        ...(print && print.mode === mode ? print : MODE_DEFAULTS[mode]),
        enabled: true,
        mode,
        seed: print?.seed ?? Math.floor(Math.random() * 100000),
      },
    });
  };

  const setTorn = (patch: Partial<TornEdgeConfig>) => {
    handleUpdateLayer({
      tornEdge: {
        roughness: 0.55,
        paperBorder: 6,
        shadow: true,
        seed: Math.floor(Math.random() * 100000),
        ...torn,
        ...patch,
        enabled: true,
      },
    });
  };

  const edges = { top: true, right: true, bottom: true, left: true, ...(torn?.edges || {}) };

  const addOverlays = (kinds: Array<'tape' | 'washi' | 'staple' | 'pin'>) => {
    for (const overlay of buildCollageOverlaysForImage(layer, kinds)) {
      addLayer(overlay);
    }
  };

  return (
    <div className="flex flex-col gap-4" data-testid="collage-fx-controls">
      <div>
        <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">Lo-Fi Print</h4>
        <div className="grid grid-cols-5 gap-1">
          {PRINT_MODES.map((m) => (
            <button
              key={m.id}
              data-testid={`print-mode-${m.id}`}
              onClick={() => selectMode(m.id)}
              className={chip(activeMode === m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        {print?.enabled && (
          <div className="mt-3 flex flex-col gap-3">
            {print.mode !== 'xerox' && (
              <SliderRow
                label={print.mode === 'dither' ? 'Pixel Size' : 'Dot Pitch'}
                testId="print-cell-size"
                value={print.cellSize ?? (print.mode === 'dither' ? 3 : 7)}
                min={print.mode === 'dither' ? 1 : 3}
                max={print.mode === 'dither' ? 10 : 24}
                step={1}
                onChange={(v) => setPrint({ cellSize: v })}
              />
            )}
            <SliderRow
              label="Contrast"
              testId="print-contrast"
              value={print.contrast ?? 1.1}
              min={0.4}
              max={2.6}
              step={0.05}
              onChange={(v) => setPrint({ contrast: v })}
            />
            {(print.mode === 'xerox' || print.mode === 'ink') && (
              <SliderRow
                label={print.mode === 'ink' ? 'Ink Roughness' : 'Toner Noise'}
                testId="print-noise"
                value={print.noise ?? (print.mode === 'ink' ? 0.55 : 0.45)}
                min={0}
                max={1}
                step={0.05}
                onChange={(v) => setPrint({ noise: v })}
              />
            )}
            {print.mode === 'halftone' && (
              <SliderRow
                label="Screen Angle"
                testId="print-angle"
                value={print.angle ?? 45}
                min={0}
                max={90}
                step={1}
                onChange={(v) => setPrint({ angle: v })}
              />
            )}
            {print.mode === 'dither' && (
              <SliderRow
                label="Tones"
                testId="print-levels"
                value={print.levels ?? 2}
                min={2}
                max={4}
                step={1}
                onChange={(v) => setPrint({ levels: v })}
              />
            )}
            <div className="flex items-center gap-3 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
              <label className="flex items-center gap-1.5">
                Ink
                <input
                  type="color"
                  aria-label="Ink color"
                  value={print.inkColor || '#111111'}
                  onChange={(e) => setPrint({ inkColor: e.target.value })}
                  className="w-6 h-6 rounded border border-white/10 bg-transparent"
                />
              </label>
              <label className="flex items-center gap-1.5">
                Paper
                <input
                  type="color"
                  aria-label="Paper color"
                  value={print.paperColor && print.paperColor !== 'transparent' ? print.paperColor : '#f5f1e6'}
                  onChange={(e) => setPrint({ paperColor: e.target.value })}
                  className="w-6 h-6 rounded border border-white/10 bg-transparent"
                />
              </label>
              <button
                onClick={() => setPrint({ paperColor: print.paperColor === 'transparent' ? undefined : 'transparent' })}
                className={`px-2 py-1 rounded-md border ${print.paperColor === 'transparent' ? 'border-white text-white' : 'border-white/10 text-zinc-400'}`}
              >
                Ink Only
              </button>
            </div>
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2 px-1">
          <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Torn Paper Edge</h4>
          <button
            data-testid="torn-edge-toggle"
            onClick={() => (torn?.enabled ? handleUpdateLayer({ tornEdge: { ...torn, enabled: false } }) : setTorn({}))}
            className={`px-2.5 py-1 rounded-md text-[10px] font-bold border ${torn?.enabled ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white' : 'border-white/10 text-zinc-300'}`}
          >
            {torn?.enabled ? 'On' : 'Off'}
          </button>
        </div>
        {torn?.enabled && (
          <div className="flex flex-col gap-3">
            <SliderRow
              label="Rip Roughness"
              testId="torn-roughness"
              value={torn.roughness ?? 0.55}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => setTorn({ roughness: v })}
            />
            <SliderRow
              label="Paper Rim"
              testId="torn-paper-border"
              value={torn.paperBorder ?? 6}
              min={0}
              max={24}
              step={1}
              onChange={(v) => setTorn({ paperBorder: v })}
            />
            <div className="grid grid-cols-5 gap-1">
              {(['top', 'right', 'bottom', 'left'] as const).map((edge) => (
                <button
                  key={edge}
                  data-testid={`torn-edge-${edge}`}
                  onClick={() => setTorn({ edges: { ...edges, [edge]: !edges[edge] } })}
                  className={chip(edges[edge])}
                >
                  {edge.charAt(0).toUpperCase() + edge.slice(1)}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => setTorn({ shadow: !(torn.shadow !== false) })}
                className={chip(torn.shadow !== false)}
              >
                Shadow
              </button>
              <button
                data-testid="torn-reroll"
                onClick={() => setTorn({ seed: Math.floor(Math.random() * 100000) })}
                className={chip(false)}
              >
                Re-rip
              </button>
            </div>
          </div>
        )}
      </div>

      <div>
        <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">Pin It Down</h4>
        <div className="grid grid-cols-5 gap-1">
          <button data-testid="collage-add-tape" onClick={() => addOverlays(['tape'])} className={chip(false)}>
            Tape
          </button>
          <button onClick={() => addOverlays(['washi'])} className={chip(false)}>
            Washi
          </button>
          <button onClick={() => addOverlays(['staple'])} className={chip(false)}>
            Staple
          </button>
          <button onClick={() => addOverlays(['pin'])} className={chip(false)}>
            Pin
          </button>
        </div>
      </div>
    </div>
  );
};
