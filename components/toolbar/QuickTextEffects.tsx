import React, { useRef } from 'react';
import { Icons } from '../../constants';
import { Dropdown } from '../Dropdown';
import { TextLayer } from '../../types';
import { ScrubbableNumberInput } from '../ScrubbableNumberInput';
import { TEXT_EFFECT_PRESETS, TEXT_EFFECT_PRESET_LIST, applyTextEffectPreset } from '../../services/textEffectPresets';
import { normalizeHexColor } from '../../utils/editableSvgElement';

interface QuickTextEffectsProps {
  layer: TextLayer;
  onUpdateLayer: (id: string, changes: Partial<TextLayer>) => void;
}

export const QuickTextEffects = React.memo(({ layer, onUpdateLayer }: QuickTextEffectsProps) => {
  const [showEffects, setShowEffects] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<'presets' | 'adjust'>('presets');
  const effectsButtonRef = useRef<HTMLButtonElement>(null);

  const hasShadow = !!layer.shadow || (layer.advancedShadows && layer.advancedShadows.length > 0);
  const has3D = !!layer.depth && layer.depth > 0;
  const hasTransform = !!layer.transformType && layer.transformType !== 'none';
  const hasCurve = !!layer.curve && layer.curve !== 0;
  const hasSurfaceFx = !!layer.surfaceEffect?.enabled && layer.surfaceEffect.preset !== 'none';
  const activeSurfacePreset = hasSurfaceFx ? layer.surfaceEffect?.preset : 'none';

  const toggleSurfacePreset = (preset: 'liquid-chrome' | 'bubble-gloss') => {
    if (activeSurfacePreset === preset) {
      onUpdateLayer(layer.id, { surfaceEffect: { enabled: false, preset: 'none' } });
    } else {
      onUpdateLayer(layer.id, { surfaceEffect: { enabled: true, preset, intensity: 1.15 } });
    }
  };

  const toggleShadow = () => {
    if (hasShadow) {
      onUpdateLayer(layer.id, { shadow: undefined, advancedShadows: [] });
    } else {
      onUpdateLayer(layer.id, {
        shadow: { color: '#000000', blur: 5, offsetX: 3, offsetY: 3 },
      });
    }
    setShowEffects(false);
  };

  const toggle3D = () => {
    if (has3D) {
      onUpdateLayer(layer.id, { depth: 0 });
    } else {
      onUpdateLayer(layer.id, { depth: 5, depthColor: '#333333' });
    }
    setShowEffects(false);
  };

  const setTransform = (type: string) => {
    if (layer.transformType === type) {
      onUpdateLayer(layer.id, { transformType: 'none', transformIntensity: 50 });
    } else {
      onUpdateLayer(layer.id, { transformType: type, transformIntensity: 50 });
    }
    setShowEffects(false);
  };

  const setCurve = (value: number) => {
    const activeWarp =
      layer.warpStyle === 'arc' || layer.warpStyle === 'circle' || layer.warpStyle === 'wave' ? layer.warpStyle : 'arc';
    onUpdateLayer(layer.id, {
      curve: value,
      warpStyle: value === 0 && layer.warpStyle !== 'circle' ? 'none' : activeWarp,
    });
  };

  const setWarpShape = (shape: 'none' | 'arc' | 'circle' | 'wave') => {
    if (shape === 'none') {
      onUpdateLayer(layer.id, { warpStyle: 'none', transformType: 'none', curve: 0 });
      return;
    }
    const nextCurve = layer.curve && Math.abs(layer.curve) >= 5 ? layer.curve : shape === 'circle' ? 60 : 45;
    onUpdateLayer(layer.id, {
      warpStyle: shape,
      transformType: shape === 'arc' ? 'arch' : shape,
      curve: nextCurve,
    });
  };

  const applyQuickEffectColor = (hex: string) => {
    const patch: Partial<TextLayer> = {
      color: layer.styleType === 'hollow' && layer.color === 'transparent' ? 'transparent' : hex,
      gradient: { ...(layer.gradient || { startColor: hex, endColor: hex, angle: 180 }), enabled: false },
    };
    if (layer.surfaceEffect?.enabled) {
      patch.surfaceEffect = { ...layer.surfaceEffect, tintColor: hex };
    }
    if (layer.neonGlow?.enabled) {
      patch.neonGlow = { ...layer.neonGlow, color: hex };
    }
    if (layer.textStroke || layer.styleType === 'hollow') {
      patch.textStroke = { width: layer.textStroke?.width || 1.5, color: hex };
    }
    if (layer.depth && layer.depth > 0) {
      patch.depthColor = hex;
    }
    onUpdateLayer(layer.id, patch);
  };

  return (
    <>
      <button
        ref={effectsButtonRef}
        type="button"
        onClick={() => setShowEffects(!showEffects)}
        aria-label="Text Effects"
        className={`relative flex items-center justify-center w-8 h-8 rounded-lg border transition-all cursor-pointer ${
          showEffects
            ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
            : hasShadow || has3D || hasTransform || hasCurve || hasSurfaceFx
              ? 'bg-white/[0.14] border-white/30 text-white'
              : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:text-white hover:bg-white/[0.06]'
        }`}
        title="Text Effects (Chrome, Bubble, 3D & Presets)"
      >
        <Icons.Zap className="w-3.5 h-3.5" />
        {(hasShadow || has3D || hasTransform || hasCurve || hasSurfaceFx) && !showEffects && (
          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-white" />
        )}
      </button>

      <Dropdown anchorRef={effectsButtonRef} isOpen={showEffects} onClose={() => setShowEffects(false)} align="left">
        <div className="w-76 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-3 animate-fadeIn backdrop-blur-xl">
          {/* 1-Click Chrome, Bubble & Bedazzled Quick Actions */}
          <div className="mb-2.5">
            <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 mb-1.5">
              1-Click 2027 Surface FX
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="quick-fx-liquid-chrome"
                onClick={() => {
                  onUpdateLayer(layer.id, {
                    ...TEXT_EFFECT_PRESETS.liquidChrome.changes,
                    surfaceEffect: { enabled: true, preset: 'liquid-chrome', intensity: 1.15 },
                  });
                  setShowEffects(false);
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-[10px] font-bold text-white transition-all cursor-pointer"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/40"
                  style={{ background: 'linear-gradient(135deg,#fff,#71717a,#18181b,#e4e4e7)' }}
                />
                <span className="truncate">Liquid Chrome</span>
              </button>
              <button
                type="button"
                data-testid="quick-fx-bubble-gum"
                onClick={() => {
                  onUpdateLayer(layer.id, TEXT_EFFECT_PRESETS.bubbleGumPop.changes);
                  setShowEffects(false);
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.1] text-[10px] font-medium text-zinc-200 transition-all cursor-pointer"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/50"
                  style={{ background: 'linear-gradient(135deg,#fff,#f472b6,#db2777)' }}
                />
                <span className="truncate">Bubble Text</span>
              </button>
              <button
                type="button"
                data-testid="quick-fx-chrome-balloon"
                onClick={() => {
                  onUpdateLayer(layer.id, TEXT_EFFECT_PRESETS.inflatedChromeBubble.changes);
                  setShowEffects(false);
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-gray-200 transition-all cursor-pointer"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/40"
                  style={{ background: 'linear-gradient(135deg,#f8fafc,#94a3b8,#0f172a)' }}
                />
                <span className="truncate">Chrome Balloon</span>
              </button>
              <button
                type="button"
                data-testid="quick-fx-jelly-bubble"
                onClick={() => {
                  onUpdateLayer(layer.id, TEXT_EFFECT_PRESETS.skyJellyBubble.changes);
                  setShowEffects(false);
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.1] text-[10px] font-medium text-zinc-200 transition-all cursor-pointer"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/50"
                  style={{ background: 'linear-gradient(135deg,#e0f2fe,#38bdf8,#0369a1)' }}
                />
                <span className="truncate">Jelly Bubble</span>
              </button>
              <button
                type="button"
                data-testid="quick-fx-crystal-pave"
                onClick={() => {
                  onUpdateLayer(layer.id, applyTextEffectPreset(layer, 'crystalRhinestone'));
                  setShowEffects(false);
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-200/10 hover:bg-slate-200/20 border border-slate-200/35 text-[10px] font-bold text-slate-100 transition-all cursor-pointer"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/60"
                  style={{ background: 'radial-gradient(circle at 35% 30%, #ffffff, #cbd5e1 55%, #334155)' }}
                />
                <span className="truncate">Crystal Pave</span>
              </button>
              <button
                type="button"
                data-testid="quick-fx-pink-diamante"
                onClick={() => {
                  onUpdateLayer(layer.id, applyTextEffectPreset(layer, 'pinkDiamante'));
                  setShowEffects(false);
                }}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.1] text-[10px] font-medium text-zinc-200 transition-all cursor-pointer"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/60"
                  style={{ background: 'radial-gradient(circle at 35% 30%, #ffffff, #f472b6 50%, #9d174d)' }}
                />
                <span className="truncate">Pink Diamante</span>
              </button>
            </div>
          </div>

          {/* Header Tab Switcher */}
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg mb-3">
            <button
              type="button"
              data-testid="quick-tab-presets"
              onClick={() => setActiveTab('presets')}
              className={`flex-1 py-1 px-2 rounded-md text-[9px] font-semibold uppercase tracking-wider transition-all ${
                activeTab === 'presets' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Presets ({TEXT_EFFECT_PRESET_LIST.length})
            </button>
            <button
              type="button"
              data-testid="quick-tab-adjust"
              onClick={() => setActiveTab('adjust')}
              className={`flex-1 py-1 px-2 rounded-md text-[9px] font-semibold uppercase tracking-wider transition-all ${
                activeTab === 'adjust' ? 'bg-white text-zinc-950 shadow-sm' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Controls
            </button>
          </div>

          {activeTab === 'presets' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto custom-scrollbar pr-0.5">
                {TEXT_EFFECT_PRESET_LIST.map((preset) => (
                  <button
                    key={preset.id}
                    data-testid={`quick-preset-${preset.id}`}
                    onClick={() => {
                      onUpdateLayer(layer.id, applyTextEffectPreset(layer, preset.id));
                      setShowEffects(false);
                    }}
                    className="flex items-center gap-2 p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] hover:border-white/25 text-left transition-all group"
                  >
                    <div
                      className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-black shrink-0"
                      style={{
                        backgroundColor: preset.previewBg,
                        color: preset.previewColor,
                        textShadow: preset.previewTextShadow,
                        border: preset.previewBorder || '1px solid rgba(255,255,255,0.08)',
                      }}
                    >
                      {preset.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold text-white group-hover:text-zinc-200 truncate">
                        {preset.name}
                      </div>
                      <div className="text-[8px] text-gray-400 truncate uppercase">{preset.category}</div>
                    </div>
                  </button>
                ))}
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                <span className="text-[9px] font-bold uppercase tracking-wider text-gray-400">Recolor FX</span>
                <div className="flex items-center gap-1">
                  {['#D4AF37', '#EF4444', '#10B981', '#2563EB', '#EC4899', '#FFFFFF'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      title={`Recolor active effect to ${hex}`}
                      onClick={() => applyQuickEffectColor(hex)}
                      className="w-4 h-4 rounded-full border border-white/30 hover:scale-110 transition-transform cursor-pointer"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom effect color"
                    data-testid="quick-fx-custom-color"
                    value={normalizeHexColor(layer.surfaceEffect?.tintColor || layer.color) || '#ffffff'}
                    onChange={(e) => applyQuickEffectColor(e.target.value)}
                    className="w-5 h-5 rounded border border-white/25 bg-transparent cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'adjust' && (
            <>
              {/* Toggle Effects */}
              <div className="space-y-2 mb-4">
                <button
                  type="button"
                  onClick={() => toggleSurfacePreset('liquid-chrome')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    activeSurfacePreset === 'liquid-chrome'
                      ? 'bg-white/[0.14] text-white border border-white/30'
                      : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.1] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icons.Sparkles className="w-3.5 h-3.5" /> Liquid Chrome Surface
                  </span>
                  {activeSurfacePreset === 'liquid-chrome' && <Icons.Check className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => toggleSurfacePreset('bubble-gloss')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    activeSurfacePreset === 'bubble-gloss'
                      ? 'bg-white/[0.14] text-white border border-white/30'
                      : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.1] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icons.Sparkles className="w-3.5 h-3.5" /> Bubble Gloss Inflate
                  </span>
                  {activeSurfacePreset === 'bubble-gloss' && <Icons.Check className="w-3.5 h-3.5" />}
                </button>

                <button
                  onClick={toggleShadow}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    hasShadow
                      ? 'bg-white/[0.14] text-white border border-white/30'
                      : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.1] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icons.Layers className="w-3.5 h-3.5" /> Shadow
                  </span>
                  {hasShadow && <Icons.Check className="w-3.5 h-3.5" />}
                </button>

                <button
                  onClick={toggle3D}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    has3D
                      ? 'bg-white/[0.14] text-white border border-white/30'
                      : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.1] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icons.Box className="w-3.5 h-3.5" /> 3D Depth
                  </span>
                  {has3D && <Icons.Check className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Effect Color Controls */}
              <div className="border-t border-white/10 pt-3 mb-3 space-y-2">
                <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Effect Colors</h4>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] text-gray-200 cursor-pointer">
                    <span>Fill</span>
                    <input
                      type="color"
                      aria-label="Quick text fill color"
                      value={normalizeHexColor(layer.color) || '#ffffff'}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, {
                          color: e.target.value,
                          gradient: {
                            ...(layer.gradient || { startColor: e.target.value, endColor: e.target.value, angle: 180 }),
                            enabled: false,
                          },
                        })
                      }
                      className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] text-gray-200 cursor-pointer">
                    <span>Stroke</span>
                    <input
                      type="color"
                      aria-label="Quick text stroke color"
                      value={normalizeHexColor(layer.textStroke?.color) || '#000000'}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, {
                          textStroke: { width: layer.textStroke?.width || 2, color: e.target.value },
                        })
                      }
                      className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] text-gray-200 cursor-pointer">
                    <span>Shadow</span>
                    <input
                      type="color"
                      aria-label="Quick text shadow color"
                      value={normalizeHexColor(layer.textShadow?.color || layer.shadow?.color) || '#000000'}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, {
                          textShadow: {
                            offsetX: layer.textShadow?.offsetX ?? 3,
                            offsetY: layer.textShadow?.offsetY ?? 3,
                            blur: layer.textShadow?.blur ?? 6,
                            color: e.target.value,
                          },
                        })
                      }
                      className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] text-gray-200 cursor-pointer">
                    <span>Glow</span>
                    <input
                      type="color"
                      aria-label="Quick neon glow color"
                      value={normalizeHexColor(layer.neonGlow?.color) || '#38bdf8'}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, {
                          neonGlow: {
                            enabled: true,
                            color: e.target.value,
                            intensity: layer.neonGlow?.intensity ?? 55,
                            spread: layer.neonGlow?.spread ?? 20,
                            flicker: Boolean(layer.neonGlow?.flicker),
                          },
                        })
                      }
                      className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                    />
                  </label>
                  {hasSurfaceFx && (
                    <label className="col-span-2 flex items-center justify-between px-2 py-1.5 rounded-lg bg-white/10 border border-white/15 text-[10px] text-white font-semibold cursor-pointer">
                      <span>Surface FX Tint</span>
                      <div className="flex items-center gap-2">
                        {layer.surfaceEffect?.tintColor && (
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.preventDefault();
                              onUpdateLayer(layer.id, {
                                surfaceEffect: { ...layer.surfaceEffect!, tintColor: undefined },
                              });
                            }}
                            className="text-[9px] text-zinc-300 hover:text-white underline"
                          >
                            Reset
                          </button>
                        )}
                        <input
                          type="color"
                          aria-label="Quick surface FX tint color"
                          value={normalizeHexColor(layer.surfaceEffect?.tintColor || layer.color) || '#38bdf8'}
                          onChange={(e) =>
                            onUpdateLayer(layer.id, {
                              surfaceEffect: { ...layer.surfaceEffect!, tintColor: e.target.value },
                            })
                          }
                          className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                        />
                      </div>
                    </label>
                  )}
                  {has3D && (
                    <label className="col-span-2 flex items-center justify-between px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] text-gray-200 cursor-pointer">
                      <span>3D Depth Color</span>
                      <input
                        type="color"
                        aria-label="Quick 3D depth color"
                        value={normalizeHexColor(layer.depthColor) || '#333333'}
                        onChange={(e) => onUpdateLayer(layer.id, { depthColor: e.target.value })}
                        className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Transform Types */}
              <div className="border-t border-white/10 pt-3">
                <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Transform</h4>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'arch', label: 'Arch', icon: Icons.ChevronUp },
                    { id: 'wave', label: 'Wave', icon: Icons.Activity },
                    { id: 'rise', label: 'Rise', icon: Icons.TrendingUp },
                    { id: 'flag', label: 'Flag', icon: Icons.Flag },
                    { id: 'fish', label: 'Fish', icon: Icons.Circle },
                    { id: 'circle', label: 'Circle', icon: Icons.RotateCw },
                  ].map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setTransform(t.id)}
                      className={`flex flex-col items-center justify-center p-2 rounded-lg border transition-all ${
                        layer.transformType === t.id
                          ? 'bg-white/[0.14] border-white/35 text-white'
                          : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                      }`}
                      title={t.label}
                    >
                      <t.icon className="w-4 h-4 mb-0.5" />
                      <span className="text-[9px] font-bold">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Curved Text & Arch Warp Controls */}
              <div className="border-t border-white/10 pt-3 mt-3 space-y-2.5" data-testid="quick-curve-controls">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    Curve &amp; Arch Warp
                  </span>
                  {(layer.warpStyle === 'arc' || layer.warpStyle === 'circle' || layer.warpStyle === 'wave') && (
                    <button
                      type="button"
                      onClick={() => setCurve(-(layer.curve || 45))}
                      title="Flip curve direction (Arch Up / Smile Down)"
                      className="text-[9px] font-bold text-zinc-300 hover:text-white px-1.5 py-0.5 rounded bg-white/10 cursor-pointer"
                    >
                      Flip +/-
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: 'none', label: 'Flat' },
                      { id: 'arc', label: 'Arch' },
                      { id: 'circle', label: 'Circle' },
                      { id: 'wave', label: 'Wave' },
                    ] as const
                  ).map((mode) => {
                    const isActive =
                      mode.id === 'none'
                        ? (!layer.warpStyle || layer.warpStyle === 'none') && !layer.curve
                        : layer.warpStyle === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        data-testid={`quick-warp-${mode.id}`}
                        onClick={() => setWarpShape(mode.id)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                            : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-zinc-400 w-9">Bend</span>
                  <input
                    type="range"
                    data-testid="quick-curve-slider"
                    aria-label="Text curve bend"
                    min={-100}
                    max={100}
                    value={layer.curve || 0}
                    onChange={(e) => setCurve(parseInt(e.target.value, 10))}
                    className="flex-1 h-1 bg-white/15 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                  <span className="text-[10px] font-mono text-zinc-200 w-8 text-right tabular-nums">
                    {layer.curve || 0}
                  </span>
                </div>

                {hasTransform && layer.transformType !== 'circle' && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-gray-400">Transform Intensity</span>
                    <ScrubbableNumberInput
                      value={layer.transformIntensity || 50}
                      onChange={(val) => onUpdateLayer(layer.id, { transformIntensity: val })}
                      min={-100}
                      max={100}
                      snapToZeroRange={5}
                    />
                  </div>
                )}

                {has3D && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-gray-400">3D Depth</span>
                    <ScrubbableNumberInput
                      value={layer.depth || 5}
                      onChange={(val) => onUpdateLayer(layer.id, { depth: val })}
                      min={0}
                      max={100}
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {/* More Effects Link */}
          <div className="border-t border-white/10 pt-3 mt-3">
            <button
              onClick={() => {
                setShowEffects(false);
                // Dispatch event to open Effects panel in sidebar
                window.dispatchEvent(new CustomEvent('open-effects-panel'));
              }}
              className="w-full text-center text-[10px] text-zinc-300 hover:text-white font-bold"
            >
              More Effects & Mesh Warping →
            </button>
          </div>
        </div>
      </Dropdown>
    </>
  );
  QuickTextEffects.displayName = 'QuickTextEffects';
});
