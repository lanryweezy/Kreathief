import React, { useRef } from 'react';
import { Icons } from '../../constants';
import { IconButton } from './ToolbarShared';
import { Dropdown } from '../Dropdown';
import { Layer } from '../../types';

interface CommonActionsProps {
  selectedLayer: Layer;
  handleUpdateLayer: (changes: any) => void;
  documentColors?: string[];
  onMoveLayer: (id: string, direction: 'forward' | 'backward') => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
}

export const CommonActions = React.memo(({ selectedLayer, handleUpdateLayer }: CommonActionsProps) => {
  const [showEffects, setShowEffects] = React.useState(false);
  const [showLockDropdown, setShowLockDropdown] = React.useState(false);
  const appearanceButtonRef = useRef<HTMLButtonElement>(null);
  const lockButtonRef = useRef<HTMLButtonElement>(null);

  const hasCustomBlend = selectedLayer.blendMode && selectedLayer.blendMode !== 'normal';
  const hasCustomOpacity = (selectedLayer.opacity ?? 1) < 1;
  const activeSurfacePreset = selectedLayer.surfaceEffect?.enabled ? selectedLayer.surfaceEffect.preset : 'none';
  const hasSurfaceEffect = activeSurfacePreset !== 'none';

  const applySurfacePreset = (preset: NonNullable<Layer['surfaceEffect']>['preset']) => {
    if (preset === 'none') {
      handleUpdateLayer({ surfaceEffect: { enabled: false, preset: 'none' } });
    } else {
      handleUpdateLayer({ surfaceEffect: { enabled: true, preset, intensity: 1.1 } });
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <div className="relative">
        <button
          ref={appearanceButtonRef}
          type="button"
          onClick={() => setShowEffects(!showEffects)}
          aria-label="Surface FX, Blend Mode and Opacity"
          className={`flex items-center gap-1.5 h-8 px-2 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
            showEffects
              ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
              : hasCustomBlend || hasCustomOpacity || hasSurfaceEffect
                ? 'bg-white/[0.12] border-white/25 text-white'
                : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:text-white hover:bg-white/[0.06]'
          }`}
          title="Surface FX (Chrome / Bubble), Blend Mode & Opacity"
        >
          <Icons.Blend
            className={`w-3.5 h-3.5 ${showEffects ? 'text-zinc-950' : hasCustomBlend || hasSurfaceEffect ? 'text-white' : 'text-zinc-300'}`}
          />
          <span className="text-[10px] font-mono tabular-nums">{Math.round((selectedLayer.opacity ?? 1) * 100)}%</span>
        </button>
        <Dropdown
          anchorRef={appearanceButtonRef}
          isOpen={showEffects}
          onClose={() => setShowEffects(false)}
          align="right"
        >
          <div className="w-72 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-4 animate-fadeIn space-y-3.5 backdrop-blur-xl">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-[11px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Icons.Blend className="w-4 h-4 text-zinc-400" />
                Surface FX & Blend
              </span>
              {(hasCustomBlend || hasCustomOpacity || hasSurfaceEffect) && (
                <button
                  onClick={() =>
                    handleUpdateLayer({
                      blendMode: 'normal',
                      opacity: 1,
                      surfaceEffect: { enabled: false, preset: 'none' },
                    })
                  }
                  className="text-[9px] text-gray-400 hover:text-white font-bold px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 transition-colors"
                >
                  Reset
                </button>
              )}
            </div>

            {/* 1-Click Surface Finish (Works on Any Shape, Icon, Logo, or Text) */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">
                1-Click Surface Finish
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    {
                      id: 'liquid-chrome',
                      label: 'Liquid Chrome',
                      chip: 'linear-gradient(135deg,#fff,#71717a,#18181b,#e4e4e7)',
                    },
                    {
                      id: 'gold-chrome',
                      label: 'Gold Chrome',
                      chip: 'linear-gradient(135deg,#fef08a,#d97706,#78350f,#fde047)',
                    },
                    {
                      id: 'rose-chrome',
                      label: 'Rose Chrome',
                      chip: 'linear-gradient(135deg,#fbcfe8,#ec4899,#831843,#f9a8d4)',
                    },
                    {
                      id: 'bubble-gloss',
                      label: 'Bubble Gloss',
                      chip: 'linear-gradient(135deg,#ffffff,#f472b6,#db2777)',
                    },
                  ] as const
                ).map((fx) => {
                  const isActive = activeSurfacePreset === fx.id;
                  return (
                    <button
                      key={fx.id}
                      type="button"
                      data-testid={`surface-fx-${fx.id}`}
                      onClick={() => applySurfacePreset(isActive ? 'none' : fx.id)}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white/[0.14] border-white/35 text-white'
                          : 'bg-black/25 border-white/10 text-zinc-300 hover:text-white hover:border-white/25'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30"
                        style={{ background: fx.chip }}
                      />
                      <span className="truncate">{fx.label}</span>
                    </button>
                  );
                })}
              </div>
              {hasSurfaceEffect && (
                <div className="pt-1.5 space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Shine & Depth</span>
                    <span className="text-[9px] text-zinc-200 font-mono font-semibold bg-white/[0.08] px-1.5 py-0.5 rounded">
                      {Math.round((selectedLayer.surfaceEffect?.intensity ?? 1.1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.4"
                    max="1.6"
                    step="0.05"
                    value={selectedLayer.surfaceEffect?.intensity ?? 1.1}
                    onChange={(e) =>
                      handleUpdateLayer({
                        surfaceEffect: {
                          enabled: true,
                          preset: activeSurfacePreset,
                          intensity: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white transition-all"
                  />
                </div>
              )}
            </div>

            {/* 1-Click Gradient Maps & Heatmaps */}
            <div className="space-y-1.5 pt-1 border-t border-white/5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">
                Gradient Maps & Heatmaps
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    {
                      id: 'thermal-heatmap',
                      label: 'Heatmap',
                      chip: 'linear-gradient(90deg,#1e1b4b,#06b6d4,#facc15,#ef4444)',
                    },
                    {
                      id: 'infrared-cyber',
                      label: 'Infrared',
                      chip: 'linear-gradient(90deg,#09090b,#7c3aed,#ec4899,#ffffff)',
                    },
                    {
                      id: 'acid-duotone',
                      label: 'Acid',
                      chip: 'linear-gradient(90deg,#09090b,#365314,#c4f135,#ffffff)',
                    },
                    {
                      id: 'cobalt-chrome',
                      label: 'Cobalt',
                      chip: 'linear-gradient(90deg,#0f172a,#2563eb,#38bdf8,#ffffff)',
                    },
                    {
                      id: 'sunset-vapor',
                      label: 'Vapor',
                      chip: 'linear-gradient(90deg,#3b0764,#e11d48,#f97316,#fde047)',
                    },
                    {
                      id: 'xerox-noir',
                      label: 'Xerox',
                      chip: 'linear-gradient(90deg,#09090b,#09090b,#f5f5f4,#ffffff)',
                    },
                  ] as const
                ).map((gm) => {
                  const isActive = activeSurfacePreset === gm.id;
                  return (
                    <button
                      key={gm.id}
                      type="button"
                      data-testid={`gradient-map-${gm.id}`}
                      onClick={() => applySurfacePreset(isActive ? 'none' : gm.id)}
                      className={`flex flex-col gap-1 p-1.5 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white/[0.14] border-white/35 text-white'
                          : 'bg-black/25 border-white/10 text-zinc-300 hover:text-white hover:border-white/25'
                      }`}
                    >
                      <span className="w-full h-2 rounded-sm" style={{ background: gm.chip }} />
                      <span className="truncate">{gm.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Opacity slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Opacity</span>
                <span className="text-[10px] text-zinc-200 font-mono font-semibold bg-white/[0.08] px-1.5 py-0.5 rounded">
                  {Math.round((selectedLayer.opacity ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={selectedLayer.opacity ?? 1}
                onChange={(e) => handleUpdateLayer({ opacity: parseFloat(e.target.value) })}
                className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white transition-all"
              />
            </div>

            {/* Quick Blend Presets */}
            <div className="pt-2 border-t border-white/5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1.5 block">
                Quick Blend Modes
              </span>
              <div className="grid grid-cols-4 gap-1 mb-2.5">
                {(
                  ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'soft-light', 'color-dodge'] as const
                ).map((bm) => {
                  const isActive = (selectedLayer.blendMode || 'normal') === bm;
                  return (
                    <button
                      key={bm}
                      onClick={() => handleUpdateLayer({ blendMode: bm })}
                      className={`px-1.5 py-1 text-[9px] font-bold rounded border capitalize transition-all truncate ${
                        isActive
                          ? 'bg-white border-white text-zinc-950'
                          : 'bg-black/20 border-white/5 text-zinc-300 hover:text-white hover:border-white/15'
                      }`}
                    >
                      {bm.replace('-', ' ')}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[9px] text-gray-500 font-bold uppercase tracking-wider">All Modes</span>
                <select
                  value={selectedLayer.blendMode || 'normal'}
                  onChange={(e) => handleUpdateLayer({ blendMode: e.target.value })}
                  className="flex-1 bg-black/40 border border-white/10 rounded-lg text-xs text-white p-1.5 outline-none focus:border-white/35 transition-all cursor-pointer capitalize"
                >
                  <optgroup label="Normal">
                    <option value="normal">Normal</option>
                  </optgroup>
                  <optgroup label="Darken">
                    <option value="darken">Darken</option>
                    <option value="multiply">Multiply</option>
                    <option value="color-burn">Color Burn</option>
                  </optgroup>
                  <optgroup label="Lighten">
                    <option value="lighten">Lighten</option>
                    <option value="screen">Screen</option>
                    <option value="color-dodge">Color Dodge</option>
                  </optgroup>
                  <optgroup label="Contrast">
                    <option value="overlay">Overlay</option>
                    <option value="soft-light">Soft Light</option>
                    <option value="hard-light">Hard Light</option>
                  </optgroup>
                  <optgroup label="Inversion">
                    <option value="difference">Difference</option>
                    <option value="exclusion">Exclusion</option>
                  </optgroup>
                  <optgroup label="Component">
                    <option value="hue">Hue</option>
                    <option value="saturation">Saturation</option>
                    <option value="color">Color</option>
                    <option value="luminosity">Luminosity</option>
                  </optgroup>
                </select>
              </div>
            </div>
          </div>
        </Dropdown>
      </div>

      <div className="relative">
        <IconButton
          ref={lockButtonRef}
          onClick={() => setShowLockDropdown(!showLockDropdown)}
          active={
            selectedLayer.locked || selectedLayer.lockPosition || selectedLayer.lockStyle || selectedLayer.lockText
          }
          title="Locking & Permissions"
          className={
            selectedLayer.locked || selectedLayer.lockPosition || selectedLayer.lockStyle || selectedLayer.lockText
              ? 'text-red-400'
              : ''
          }
        >
          {selectedLayer.locked || selectedLayer.lockPosition || selectedLayer.lockStyle || selectedLayer.lockText ? (
            <Icons.Lock className="w-3.5 h-3.5" />
          ) : (
            <Icons.Unlock className="w-3.5 h-3.5" />
          )}
        </IconButton>

        <Dropdown
          anchorRef={lockButtonRef}
          isOpen={showLockDropdown}
          onClose={() => setShowLockDropdown(false)}
          align="right"
        >
          <div className="w-56 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-3 flex flex-col gap-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-2 pb-1 block">
              Enterprise Locks
            </span>
            <button
              onClick={() => handleUpdateLayer({ locked: !selectedLayer.locked })}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedLayer.locked ? 'bg-red-500/20 text-red-400' : 'hover:bg-white/5 text-gray-300 hover:text-white'}`}
            >
              <Icons.Lock className="w-3.5 h-3.5 shrink-0" />
              <div className="flex-1 text-left">Master Lock (Read-only)</div>
            </button>

            <div className="h-px bg-white/10 my-1 mx-2" />

            <button
              onClick={() => handleUpdateLayer({ lockPosition: !selectedLayer.lockPosition })}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedLayer.lockPosition ? 'bg-white/[0.12] text-white' : 'hover:bg-white/5 text-gray-300 hover:text-white'}`}
            >
              <Icons.Layout className="w-3.5 h-3.5 shrink-0" />
              <div className="flex-1 text-left">Lock Position / Scale</div>
            </button>

            <button
              onClick={() => handleUpdateLayer({ lockStyle: !selectedLayer.lockStyle })}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedLayer.lockStyle ? 'bg-white/[0.12] text-white' : 'hover:bg-white/5 text-gray-300 hover:text-white'}`}
            >
              <Icons.Blend className="w-3.5 h-3.5 shrink-0" />
              <div className="flex-1 text-left">Lock Style (Colors/Fonts)</div>
            </button>

            {selectedLayer.type === 'text' && (
              <button
                onClick={() => handleUpdateLayer({ lockText: !selectedLayer.lockText })}
                className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedLayer.lockText ? 'bg-white/[0.12] text-white' : 'hover:bg-white/5 text-gray-300 hover:text-white'}`}
              >
                <Icons.Text className="w-3.5 h-3.5 shrink-0" />
                <div className="flex-1 text-left">Lock Text Content</div>
              </button>
            )}
          </div>
        </Dropdown>
      </div>
    </div>
  );
});

CommonActions.displayName = 'CommonActions';
