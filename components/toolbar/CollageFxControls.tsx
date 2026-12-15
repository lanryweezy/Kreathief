import React from 'react';
import type { DitherAlgorithm, ImageLayer, PrintEffectConfig, PrintEffectMode, TornEdgeConfig } from '../../types';
import { useStore } from '../../store/useStore';
import { buildCollageOverlaysForImage } from '../../services/collageFinishingEngine';
import { DITHER_DUOTONE_PRESETS } from '../../utils/collageFx';
import { isRhinestonePreset, type RhinestoneVariant } from '../../utils/rhinestoneFilter';
import { generateLayerId } from '../../utils/layers/layerUtils';

const DITHER_ALGORITHMS: Array<{ id: DitherAlgorithm; label: string }> = [
  { id: 'atkinson', label: 'Atkinson' },
  { id: 'floyd-steinberg', label: 'Floyd' },
  { id: 'bayer', label: 'Bayer' },
];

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
  dither: { ditherAlgorithm: 'atkinson', cellSize: 2, contrast: 1.2, levels: 2 },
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

  const activeCrystalPreset: RhinestoneVariant | 'off' =
    layer.surfaceEffect?.enabled && isRhinestonePreset(layer.surfaceEffect.preset) ? layer.surfaceEffect.preset : 'off';

  const setCrystalCoat = (preset: RhinestoneVariant | 'off') => {
    if (preset === 'off') {
      handleUpdateLayer({
        surfaceEffect: layer.surfaceEffect ? { ...layer.surfaceEffect, enabled: false, preset: 'none' } : undefined,
      });
      return;
    }
    const defaultScale = Math.max(
      8,
      Math.min(20, Math.round(Math.min(layer.width || 300, layer.height || 300) * 0.032))
    );
    handleUpdateLayer({
      surfaceEffect: {
        enabled: true,
        preset,
        scale: layer.surfaceEffect?.scale ?? defaultScale,
        intensity: layer.surfaceEffect?.intensity ?? 1.15,
      },
    });
  };

  const addSparkleFlare = () => {
    const flareSize = Math.round(Math.max(84, Math.min(180, Math.min(layer.width || 240, layer.height || 240) * 0.36)));
    addLayer({
      id: generateLayerId('image'),
      type: 'image',
      name: 'Optical Sparkle Flare',
      src: '/images/studio-2026/nb3-27-bedaz-sparkle-star-cluster.webp',
      x: Math.round(layer.x + (layer.width || 240) - flareSize * 0.65),
      y: Math.round(layer.y - flareSize * 0.25),
      width: flareSize,
      height: flareSize,
      rotation: 8,
      opacity: 1,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
    });
  };

  return (
    <div className="flex flex-col gap-4" data-testid="collage-fx-controls">
      <div>
        <div className="flex items-center justify-between mb-2 px-1">
          <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Bedazzled Crystal Coat</h4>
          <button
            type="button"
            data-testid="bedazzled-add-sparkle"
            onClick={addSparkleFlare}
            className="px-2 py-0.5 rounded-md border border-fuchsia-400/35 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-[9.5px] font-bold text-fuchsia-200 transition-all"
            title="Drop an optical chrome-diamond sparkle flare on this layer"
          >
            + Sparkle Flare
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'off', label: 'Off' },
              { id: 'rhinestone', label: 'Rhinestone' },
              { id: 'crystal-pave', label: 'Crystal Pave' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              data-testid={`crystal-coat-${mode.id}`}
              onClick={() => setCrystalCoat(mode.id)}
              className={chip(activeCrystalPreset === mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </div>
        {activeCrystalPreset !== 'off' && (
          <div className="mt-2.5 flex flex-col gap-2.5">
            <SliderRow
              label="Gem Size"
              testId="crystal-gem-size"
              value={layer.surfaceEffect?.scale ?? 12}
              min={5}
              max={28}
              step={1}
              onChange={(v) =>
                handleUpdateLayer({
                  surfaceEffect: {
                    enabled: true,
                    preset: activeCrystalPreset,
                    scale: v,
                    intensity: layer.surfaceEffect?.intensity ?? 1.15,
                  },
                })
              }
            />
            <SliderRow
              label="Glint Intensity"
              testId="crystal-glint-intensity"
              value={layer.surfaceEffect?.intensity ?? 1.15}
              min={0.5}
              max={1.6}
              step={0.05}
              onChange={(v) =>
                handleUpdateLayer({
                  surfaceEffect: {
                    enabled: true,
                    preset: activeCrystalPreset,
                    scale: layer.surfaceEffect?.scale ?? 12,
                    intensity: v,
                  },
                })
              }
            />
          </div>
        )}
      </div>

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
            {print.mode === 'dither' && (
              <>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest px-0.5">
                    Algorithm
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {DITHER_ALGORITHMS.map((algo) => (
                      <button
                        key={algo.id}
                        data-testid={`dither-algo-${algo.id}`}
                        onClick={() => setPrint({ ditherAlgorithm: algo.id })}
                        className={chip((print.ditherAlgorithm ?? 'bayer') === algo.id)}
                      >
                        {algo.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest px-0.5">
                    2027 Duotone Presets
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {DITHER_DUOTONE_PRESETS.map((preset) => {
                      const isActive =
                        print.inkColor?.toLowerCase() === preset.inkColor.toLowerCase() &&
                        print.paperColor?.toLowerCase() === preset.paperColor.toLowerCase() &&
                        (print.ditherAlgorithm ?? 'bayer') === preset.algorithm;
                      return (
                        <button
                          key={preset.id}
                          data-testid={`dither-preset-${preset.id}`}
                          onClick={() =>
                            setPrint({
                              ditherAlgorithm: preset.algorithm,
                              inkColor: preset.inkColor,
                              paperColor: preset.paperColor,
                              cellSize: preset.cellSize,
                              contrast: preset.contrast,
                              levels: preset.levels,
                            })
                          }
                          className={`px-1.5 py-1.5 rounded-lg border text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                            isActive
                              ? 'border-white bg-[#FAFAFA] text-[#0A0A0C]'
                              : 'border-white/10 bg-black/30 text-zinc-300 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <span
                            className="inline-flex w-3 h-3 rounded-full overflow-hidden border border-white/25 shrink-0"
                            aria-hidden="true"
                          >
                            <span className="w-1.5 h-3" style={{ backgroundColor: preset.inkColor }} />
                            <span className="w-1.5 h-3" style={{ backgroundColor: preset.paperColor }} />
                          </span>
                          <span className="truncate">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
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
