import React, { useRef, useState } from 'react';
import { Icons } from '../../../constants';
import { BlurMode, ImageLayer } from '../../../types';
import { normalizeImageFilters } from '../../../utils/blurEngine';
import { Dropdown } from '../../Dropdown';

interface ImagePhotoGradeMenusProps {
  layer: ImageLayer;
  handleUpdateLayer: (changes: any) => void;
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
  { label: 'Temperature (Tint)', prop: 'hueRotate', min: -180, max: 180 },
  { label: 'Warmth (Sepia)', prop: 'sepia', min: 0, max: 100 },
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

export const ImagePhotoGradeMenus: React.FC<ImagePhotoGradeMenusProps> = React.memo(({ layer, handleUpdateLayer }) => {
  const blurButtonRef = useRef<HTMLButtonElement>(null);
  const adjustmentsButtonRef = useRef<HTMLButtonElement>(null);
  const tintButtonRef = useRef<HTMLButtonElement>(null);

  const [showBlurMenu, setShowBlurMenu] = useState(false);
  const [showAdjustments, setShowAdjustments] = useState(false);
  const [showTint, setShowTint] = useState(false);

  const nf = normalizeImageFilters(layer.filters);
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
    <>
      <div className="relative">
        <button
          ref={blurButtonRef}
          type="button"
          data-testid="image-blur-btn"
          onClick={() => setShowBlurMenu(!showBlurMenu)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${
            showBlurMenu
              ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
              : (layer.filters?.blur ?? 0) > 0
                ? 'bg-white/12 border-white/30 text-white'
                : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06]'
          }`}
          title="Blur Studio (Gaussian, Motion, Spin, Zoom, Tilt-Shift)"
        >
          <Icons.Droplet className="w-3.5 h-3.5" />
          <span>Blur</span>
          {(layer.filters?.blur ?? 0) > 0 && (
            <span className="text-[9px] font-mono opacity-80">{layer.filters?.blur}px</span>
          )}
        </button>
        <Dropdown anchorRef={blurButtonRef} isOpen={showBlurMenu} onClose={() => setShowBlurMenu(false)} align="left">
          <div className="w-72 bg-[#101013] rounded-xl shadow-2xl border border-white/10 p-3.5 animate-fadeIn backdrop-blur-xl flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-[11px] font-bold text-white uppercase tracking-wider">Blur Studio</span>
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
                  className="text-[10px] text-red-400 hover:text-red-300 font-bold px-2 py-0.5 rounded hover:bg-red-500/10 transition-colors"
                >
                  Reset
                </button>
              )}
            </div>

            <div>
              <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block mb-1.5">
                Blur Type
              </span>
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
                <div className="grid grid-cols-4 gap-1">
                  {[0, 45, 90, 135].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => updateBlurFilter({ blurAngle: deg })}
                      className={`py-1 rounded text-[9px] font-mono font-bold border transition-colors ${
                        nf.blurAngle === deg
                          ? 'bg-white/20 border-white/40 text-white'
                          : 'bg-black/25 border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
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
        </Dropdown>
      </div>

      <div className="relative">
        <button
          ref={adjustmentsButtonRef}
          onClick={() => setShowAdjustments(!showAdjustments)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${showAdjustments ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]' : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06]'}`}
        >
          <Icons.Sliders className="w-3.5 h-3.5" /> Adjust
        </button>
        <Dropdown
          anchorRef={adjustmentsButtonRef}
          isOpen={showAdjustments}
          onClose={() => setShowAdjustments(false)}
          align="left"
        >
          <div className="w-64 bg-[#101013] rounded-xl shadow-2xl border border-white/10 p-4 animate-fadeIn backdrop-blur-xl flex flex-col gap-4 max-h-[65vh] overflow-y-auto custom-scrollbar">
            <div className="text-[9px] text-zinc-500 text-center uppercase tracking-widest font-bold mb-1">
              Double-click sliders to reset
            </div>
            {ADJUSTMENT_SLIDERS.map((adj) => {
              const defaultValue =
                adj.prop === 'brightness' || adj.prop === 'contrast' || adj.prop === 'saturation' ? 100 : 0;
              return (
                <div key={adj.prop} className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{adj.label}</label>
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
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white transition-all"
                    title="Double-click to reset"
                  />
                </div>
              );
            })}
          </div>
        </Dropdown>
      </div>

      {/* Color Tint / Photo Filter */}
      <div className="relative">
        <button
          ref={tintButtonRef}
          onClick={() => setShowTint(!showTint)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${
            showTint
              ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
              : layer.colorTint?.enabled && layer.colorTint.color
                ? 'bg-white/12 border-white/30 text-white'
                : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:bg-white/[0.06]'
          }`}
          title="Photo Filter / Color Tint"
        >
          <Icons.Palette className={`w-3.5 h-3.5 ${showTint ? 'text-[#0A0A0C]' : 'text-zinc-300'}`} />
          <span>Tint</span>
          {layer.colorTint?.enabled && layer.colorTint.color && (
            <span
              className="w-2 h-2 rounded-full border border-white/40 ml-0.5"
              style={{ backgroundColor: layer.colorTint.color }}
            />
          )}
        </button>
        <Dropdown anchorRef={tintButtonRef} isOpen={showTint} onClose={() => setShowTint(false)} align="left">
          <div className="w-72 bg-[#101013] rounded-xl shadow-2xl border border-white/10 p-3.5 animate-fadeIn backdrop-blur-xl flex flex-col gap-3">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Icons.Palette className="w-4 h-4 text-zinc-200" />
                <span className="text-[11px] font-bold text-white uppercase tracking-wider">Photo Filter / Tint</span>
              </div>
              {layer.colorTint?.enabled && (
                <button
                  onClick={() => handleUpdateLayer({ colorTint: undefined })}
                  className="text-[10px] text-red-400 hover:text-red-300 font-bold px-2 py-0.5 rounded hover:bg-red-500/10 transition-colors"
                >
                  Clear
                </button>
              )}
            </div>

            <div>
              <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block mb-1.5">
                Palette Presets
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {TINT_PRESETS.map((p) => {
                  const isActive =
                    layer.colorTint?.enabled && layer.colorTint.color.toLowerCase() === p.color.toLowerCase();
                  return (
                    <button
                      key={p.name}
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
                        className="w-5 h-5 rounded-full border border-white/20 shadow-inner"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="text-[9px] text-zinc-300 font-medium truncate w-full text-center">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 bg-black/25 p-2 rounded-lg border border-white/5">
              <span className="text-[10px] text-zinc-300 font-bold uppercase tracking-wider">Custom Color</span>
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

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest">Blend Mode</label>
                <span className="text-[9px] font-mono text-zinc-200 capitalize">
                  {layer.colorTint?.blendMode || 'color'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['color', 'multiply', 'overlay', 'screen', 'soft-light', 'hard-light'] as const).map((mode) => (
                  <button
                    key={mode}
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
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest">
                  Intensity / Opacity
                </label>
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
                className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white transition-all"
              />
            </div>
          </div>
        </Dropdown>
      </div>
    </>
  );
});
ImagePhotoGradeMenus.displayName = 'ImagePhotoGradeMenus';
