import React, { useRef, useState } from 'react';
import { Icons } from '../../../constants';
import { BlurMode, ImageLayer } from '../../../types';
import { normalizeImageFilters } from '../../../utils/blurEngine';
import { FILTER_PRESETS } from '../ToolbarConstants';
import { CollageFxControls } from '../CollageFxControls';
import { Dropdown } from '../../Dropdown';

interface ImagePhotoGradeMenusProps {
  layer: ImageLayer;
  handleUpdateLayer: (changes: any) => void;
  externalOpen?: boolean;
  onExternalOpenChange?: (open: boolean) => void;
}

const BLUR_MODES: Array<{ id: BlurMode; label: string; desc: string }> = [
  { id: 'gaussian', label: 'Gaussian', desc: 'Smooth uniform lens blur' },
  { id: 'motion', label: 'Motion', desc: 'Directional speed smear' },
  { id: 'spin', label: 'Spin', desc: 'Rotational vortex blur' },
  { id: 'zoom', label: 'Zoom', desc: 'Radial burst from center' },
  { id: 'tilt-shift', label: 'Tilt-Shift', desc: 'Sharp focus band + bokeh' },
];

const ADJUSTMENT_SLIDERS = [
  { label: 'Exposure', prop: 'brightness', min: 0, max: 200 },
  { label: 'Contrast', prop: 'contrast', min: 0, max: 200 },
  { label: 'Saturation', prop: 'saturation', min: 0, max: 200 },
  { label: 'Temperature', prop: 'hueRotate', min: -180, max: 180 },
  { label: 'Warmth', prop: 'sepia', min: 0, max: 100 },
  { label: 'Grayscale', prop: 'grayscale', min: 0, max: 100 },
  { label: 'Vignette', prop: 'vignette', min: 0, max: 100 },
  { label: 'Blur', prop: 'blur', min: 0, max: 50 },
] as const;

const TINT_PRESETS = [
  { name: 'Rose', color: '#EC4899', blendMode: 'color' },
  { name: 'Violet', color: '#8B5CF6', blendMode: 'color' },
  { name: 'Purple', color: '#A855F7', blendMode: 'overlay' },
  { name: 'Cyan', color: '#06B6D4', blendMode: 'color' },
  { name: 'Blue', color: '#3B82F6', blendMode: 'color' },
  { name: 'Teal', color: '#14B8A6', blendMode: 'color' },
  { name: 'Warm', color: '#F59E0B', blendMode: 'multiply' },
  { name: 'Noir', color: '#1F2937', blendMode: 'color' },
] as const;

type GradeTab = 'presets' | 'adjust' | 'blur' | 'tint';

/**
 * Unified single-button photo grading popover consolidating Presets, Collage FX,
 * Adjustments, Blur Studio, and Color Tint into one clean tabbed dropdown.
 */
export const ImagePhotoGradeMenus: React.FC<ImagePhotoGradeMenusProps> = React.memo(
  ({ layer, handleUpdateLayer, externalOpen, onExternalOpenChange }) => {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const [internalOpen, setInternalOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<GradeTab>('presets');

    const isOpen = externalOpen !== undefined ? externalOpen : internalOpen;
    const setOpen = (next: boolean) => {
      if (onExternalOpenChange) {
        onExternalOpenChange(next);
      } else {
        setInternalOpen(next);
      }
    };

    const nf = normalizeImageFilters(layer.filters);
    const hasActiveGrade =
      Boolean(layer.filters?.artisticFilter) ||
      Boolean(layer.colorTint?.enabled) ||
      nf.blur > 0 ||
      nf.brightness !== 100 ||
      nf.contrast !== 100 ||
      nf.saturation !== 100 ||
      nf.sepia > 0 ||
      nf.grayscale > 0 ||
      nf.vignette > 0 ||
      nf.hueRotate !== 0;

    const updateBlurFilter = (patch: Partial<typeof nf>) => {
      handleUpdateLayer({
        filters: {
          ...nf,
          artisticFilter: layer.filters?.artisticFilter,
          backdropBlur: layer.filters?.backdropBlur,
          ...patch,
        },
      });
    };

    return (
      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          data-testid="image-blur-btn"
          onClick={() => setOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label="Filters, Adjustments, Blur and Color Tint"
          title="Filters, Adjustments, Blur & Color Tint"
          className={`relative flex items-center justify-center w-8 h-8 rounded-lg border transition-all cursor-pointer ${
            isOpen
              ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
              : hasActiveGrade
                ? 'bg-white/[0.14] border-white/30 text-white'
                : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Icons.Filter className="w-3.5 h-3.5" />
          {hasActiveGrade && !isOpen && <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-white" />}
        </button>

        <Dropdown anchorRef={triggerRef} isOpen={isOpen} onClose={() => setOpen(false)} align="left">
          <div className="w-80 bg-[#101013] rounded-xl shadow-2xl border border-white/15 p-3 animate-fadeIn backdrop-blur-xl space-y-3 max-h-[68vh] overflow-y-auto custom-scrollbar">
            {/* Compact Tab Bar */}
            <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-black/40 border border-white/10">
              {(
                [
                  { id: 'presets', label: 'Presets' },
                  { id: 'adjust', label: 'Adjust' },
                  { id: 'blur', label: 'Blur' },
                  { id: 'tint', label: 'Tint' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1 rounded-md text-[10px] font-bold transition-colors ${
                    activeTab === tab.id ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'presets' && (
              <div className="space-y-3.5">
                <div>
                  <h4 className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest mb-2">Filter Presets</h4>
                  <div className="grid grid-cols-3 gap-1.5">
                    {FILTER_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          handleUpdateLayer({
                            filters: { ...layer.filters, ...preset.filters, artisticFilter: undefined },
                          });
                        }}
                        className={`aspect-video rounded-lg border flex items-center justify-center text-[10px] transition-all font-bold uppercase tracking-tighter ${
                          !layer.filters?.artisticFilter &&
                          Object.keys(preset.filters || {}).every(
                            (k) => (layer.filters as any)?.[k] === (preset.filters as any)[k]
                          )
                            ? 'border-white bg-white/15 text-white'
                            : 'border-white/10 hover:border-white/25 bg-black/30 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest mb-2">
                    Artistic Effects
                  </h4>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'artistic-watercolor', name: 'Watercolor' },
                      { id: 'artistic-sketch', name: 'Pencil Sketch' },
                      { id: 'artistic-cartoon', name: 'Cartoon / Halftone' },
                      { id: 'artistic-glitch', name: 'Vintage Glitch' },
                    ].map((effect) => (
                      <button
                        key={effect.id}
                        type="button"
                        onClick={() => {
                          handleUpdateLayer({ filters: { ...layer.filters, artisticFilter: effect.id } });
                        }}
                        className={`py-2 rounded-lg border flex items-center justify-center text-[10px] transition-all font-bold tracking-tight ${
                          layer.filters?.artisticFilter === effect.id
                            ? 'border-white bg-[#FAFAFA] text-[#0A0A0C]'
                            : 'border-white/10 hover:border-white/25 bg-black/30 text-zinc-300 hover:text-white hover:bg-white/[0.06]'
                        }`}
                      >
                        {effect.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10">
                  <CollageFxControls layer={layer} handleUpdateLayer={handleUpdateLayer} />
                </div>
              </div>
            )}

            {activeTab === 'adjust' && (
              <div className="flex flex-col gap-3">
                <div className="text-[9px] text-zinc-500 text-center uppercase tracking-widest font-bold">
                  Double-click sliders to reset
                </div>
                {ADJUSTMENT_SLIDERS.map((adj) => {
                  const defaultValue =
                    adj.prop === 'brightness' || adj.prop === 'contrast' || adj.prop === 'saturation' ? 100 : 0;
                  return (
                    <div key={adj.prop} className="flex flex-col gap-1">
                      <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                          {adj.label}
                        </label>
                        <span className="text-[10px] font-mono text-zinc-200 font-bold bg-white/10 px-1.5 rounded">
                          {(nf as any)[adj.prop] ?? defaultValue}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={adj.min}
                        max={adj.max}
                        value={(nf as any)[adj.prop] ?? defaultValue}
                        onDoubleClick={() => {
                          handleUpdateLayer({
                            filters: {
                              ...nf,
                              artisticFilter: layer.filters?.artisticFilter,
                              backdropBlur: layer.filters?.backdropBlur,
                              [adj.prop]: defaultValue,
                            },
                          });
                        }}
                        onChange={(e) => {
                          handleUpdateLayer({
                            filters: {
                              ...nf,
                              artisticFilter: layer.filters?.artisticFilter,
                              backdropBlur: layer.filters?.backdropBlur,
                              [adj.prop]: parseInt(e.target.value, 10),
                            },
                          });
                        }}
                        className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                        title="Double-click to reset"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'blur' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Blur Mode</span>
                  {nf.blur > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateBlurFilter({
                          blur: 0,
                          blurType: 'gaussian',
                          blurAngle: 0,
                          blurCenterX: 50,
                          blurCenterY: 50,
                        })
                      }
                      className="text-[10px] text-red-400 hover:text-red-300 font-bold px-2 py-0.5 rounded hover:bg-red-500/10"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {BLUR_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      data-testid={`blur-mode-${mode.id}`}
                      title={mode.desc}
                      onClick={() =>
                        updateBlurFilter({
                          blurType: mode.id,
                          blur: nf.blur > 0 ? nf.blur : 10,
                        })
                      }
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${
                        nf.blurType === mode.id
                          ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                          : 'bg-black/30 border-white/10 text-zinc-300 hover:text-white hover:border-white/25'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Strength</label>
                    <span className="text-[10px] font-mono text-zinc-200 font-bold bg-white/10 px-1.5 rounded">
                      {nf.blur}px
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Blur strength"
                    min={0}
                    max={50}
                    value={nf.blur}
                    onDoubleClick={() => updateBlurFilter({ blur: 0 })}
                    onChange={(e) => updateBlurFilter({ blur: parseInt(e.target.value, 10) })}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>

                {(nf.blurType === 'motion' || nf.blurType === 'tilt-shift') && (
                  <div className="flex flex-col gap-1.5 pt-1 border-t border-white/10">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                        Direction Angle
                      </label>
                      <span className="text-[10px] font-mono text-zinc-200 font-bold bg-white/10 px-1.5 rounded">
                        {nf.blurAngle}°
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Blur angle"
                      min={0}
                      max={360}
                      value={nf.blurAngle}
                      onDoubleClick={() => updateBlurFilter({ blurAngle: 0 })}
                      onChange={(e) => updateBlurFilter({ blurAngle: parseInt(e.target.value, 10) })}
                      className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                    />
                  </div>
                )}

                {(nf.blurType === 'spin' || nf.blurType === 'zoom' || nf.blurType === 'tilt-shift') && (
                  <div className="flex flex-col gap-2 pt-1 border-t border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest">Focal Center</span>
                      <button
                        type="button"
                        onClick={() => updateBlurFilter({ blurCenterX: 50, blurCenterY: 50 })}
                        className="text-[9px] text-zinc-400 hover:text-white underline"
                      >
                        Center
                      </button>
                    </div>
                    {nf.blurType !== 'tilt-shift' && (
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-[9px] text-zinc-400">
                          <span>Horizontal (X)</span>
                          <span className="font-mono text-zinc-200">{nf.blurCenterX}%</span>
                        </div>
                        <input
                          type="range"
                          aria-label="Blur focal center X"
                          min={0}
                          max={100}
                          value={nf.blurCenterX}
                          onChange={(e) => updateBlurFilter({ blurCenterX: parseInt(e.target.value, 10) })}
                          className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                        />
                      </div>
                    )}
                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-[9px] text-zinc-400">
                        <span>Vertical (Y)</span>
                        <span className="font-mono text-zinc-200">{nf.blurCenterY}%</span>
                      </div>
                      <input
                        type="range"
                        aria-label="Blur focal center Y"
                        min={0}
                        max={100}
                        value={nf.blurCenterY}
                        onChange={(e) => updateBlurFilter({ blurCenterY: parseInt(e.target.value, 10) })}
                        className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'tint' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Color Tint</span>
                  {layer.colorTint?.enabled && (
                    <button
                      type="button"
                      onClick={() => handleUpdateLayer({ colorTint: undefined })}
                      className="text-[10px] text-red-400 hover:text-red-300 font-bold px-2 py-0.5 rounded hover:bg-red-500/10"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {TINT_PRESETS.map((p) => {
                    const isActive =
                      layer.colorTint?.enabled && layer.colorTint.color.toLowerCase() === p.color.toLowerCase();
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          handleUpdateLayer({
                            colorTint: {
                              enabled: true,
                              color: p.color,
                              opacity: layer.colorTint?.opacity ?? 0.5,
                              blendMode: (layer.colorTint?.blendMode as any) || (p.blendMode as any),
                            },
                          });
                        }}
                        className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border transition-all ${
                          isActive
                            ? 'border-white bg-white/15'
                            : 'border-white/5 hover:border-white/20 bg-black/25 hover:bg-black/40'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full border border-white/20"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="text-[9px] text-zinc-300 font-medium truncate w-full text-center">
                          {p.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 bg-black/25 p-2 rounded-lg border border-white/5">
                  <span className="text-[10px] text-zinc-300 font-bold uppercase tracking-wider">Custom</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={layer.colorTint?.color || '#EC4899'}
                      onChange={(e) => {
                        handleUpdateLayer({
                          colorTint: {
                            enabled: true,
                            color: e.target.value,
                            opacity: layer.colorTint?.opacity ?? 0.5,
                            blendMode: layer.colorTint?.blendMode || 'color',
                          },
                        });
                      }}
                      className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                    />
                    <span className="text-[10px] font-mono text-zinc-400 uppercase">
                      {layer.colorTint?.color || '#EC4899'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {(['color', 'multiply', 'overlay', 'screen', 'soft-light', 'hard-light'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        handleUpdateLayer({
                          colorTint: {
                            enabled: true,
                            color: layer.colorTint?.color || '#EC4899',
                            opacity: layer.colorTint?.opacity ?? 0.5,
                            blendMode: mode,
                          },
                        });
                      }}
                      className={`px-2 py-1 text-[9px] font-bold rounded border capitalize transition-all ${
                        (layer.colorTint?.blendMode || 'color') === mode
                          ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                          : 'bg-black/25 border-white/5 text-zinc-400 hover:text-white hover:border-white/15'
                      }`}
                    >
                      {mode.replace('-', ' ')}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest">Intensity</label>
                    <span className="text-[9px] font-mono text-zinc-200 font-bold bg-white/10 px-1.5 rounded">
                      {Math.round((layer.colorTint?.opacity ?? 0.5) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="100"
                    value={Math.round((layer.colorTint?.opacity ?? 0.5) * 100)}
                    onChange={(e) => {
                      handleUpdateLayer({
                        colorTint: {
                          enabled: true,
                          color: layer.colorTint?.color || '#EC4899',
                          opacity: parseInt(e.target.value, 10) / 100,
                          blendMode: layer.colorTint?.blendMode || 'color',
                        },
                      });
                    }}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>
              </div>
            )}
          </div>
        </Dropdown>
      </div>
    );
  }
);
ImagePhotoGradeMenus.displayName = 'ImagePhotoGradeMenus';
