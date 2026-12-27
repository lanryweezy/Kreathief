import { Icons } from '../../constants';
import React, { useState, useCallback, useEffect } from 'react';
import { PanelHeader } from './PanelHeader';
import {
  TEXT_EFFECT_STUDIO_CATEGORIES,
  getPresetsByCategory,
  applyTextEffectPreset,
  TextEffectCategory,
  TextEffectPreset,
} from '../../services/textEffectPresets';
import { normalizeHexColor } from '../../utils/editableSvgElement';

const EFFECT_QUICK_SWATCHES = [
  { name: 'Gold', hex: '#D4AF37' },
  { name: 'Crimson', hex: '#EF4444' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Royal Blue', hex: '#2563EB' },
  { name: 'Cyan', hex: '#06B6D4' },
  { name: 'Hot Pink', hex: '#EC4899' },
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Obsidian', hex: '#111827' },
];

function safeHexInputValue(raw: unknown, fallback = '#ffffff'): string {
  if (typeof raw !== 'string') {
    return fallback;
  }
  return normalizeHexColor(raw) || fallback;
}

interface TextEffectsPanelProps {
  effects?: {
    styleType?: 'normal' | 'hollow' | 'lift' | 'echo' | 'emboss' | 'deboss';
    warpStyle?: 'none' | 'arc' | 'circle' | 'flag' | 'rise' | 'wave' | 'fish' | 'bulge' | 'squeeze' | 'perspective';
    curve?: number;
    depth?: number;
    isWarpEditing?: boolean;
    neonGlow?: {
      enabled: boolean;
      color: string;
      intensity: number;
      spread: number;
      flicker: boolean;
    };
    textShadow?: {
      offsetX: number;
      offsetY: number;
      blur: number;
      color: string;
    };
    textStroke?: {
      width: number;
      color: string;
    };
    warpParams?: {
      rotateX: number;
      rotateY: number;
      perspective: number;
      is3dExtrusion?: boolean;
      depth3d?: number;
      lightAngle?: number;
    };
    [key: string]: any;
  };
  onChange: (effects: Record<string, any>) => void;
}

export const TextEffectsPanel: React.FC<TextEffectsPanelProps> = ({ effects = {}, onChange }) => {
  const [presetCategory, setPresetCategory] = useState<TextEffectCategory>('all');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const [styleType, setStyleType] = useState<'normal' | 'hollow' | 'lift' | 'echo' | 'emboss' | 'deboss'>(
    effects.styleType || 'normal'
  );
  const [warpStyle, setWarpStyle] = useState<
    'none' | 'arc' | 'circle' | 'flag' | 'rise' | 'wave' | 'fish' | 'bulge' | 'squeeze' | 'perspective'
  >(effects.warpStyle || 'none');
  const [curve, setCurve] = useState(effects.curve || 0);
  const [depth, setDepth] = useState(effects.depth || 0);
  const [neonEnabled, setNeonEnabled] = useState(effects.neonGlow?.enabled || false);
  const [neonColor, setNeonColor] = useState(effects.neonGlow?.color || '#3b82f6');
  const [neonIntensity, setNeonIntensity] = useState(effects.neonGlow?.intensity || 50);
  const [neonSpread, setNeonSpread] = useState(effects.neonGlow?.spread || 30);
  const [neonFlicker, setNeonFlicker] = useState(effects.neonGlow?.flicker || false);

  const [shadowEnabled, setShadowEnabled] = useState(!!effects.textShadow);
  const [shadowX, setShadowX] = useState(effects.textShadow?.offsetX || 2);
  const [shadowY, setShadowY] = useState(effects.textShadow?.offsetY || 2);
  const [shadowBlur, setShadowBlur] = useState(effects.textShadow?.blur || 4);
  const [shadowColor, setShadowColor] = useState(effects.textShadow?.color || '#000000');

  const [strokeEnabled, setStrokeEnabled] = useState(!!effects.textStroke);
  const [strokeWidth, setStrokeWidth] = useState(effects.textStroke?.width || 1);
  const [strokeColor, setStrokeColor] = useState(effects.textStroke?.color || '#000000');

  const [warpRotateX, setWarpRotateX] = useState(effects.warpParams?.rotateX || 0);
  const [warpRotateY, setWarpRotateY] = useState(effects.warpParams?.rotateY || 0);
  const [warpPerspective, setWarpPerspective] = useState(effects.warpParams?.perspective || 800);

  // 3D extrusion studio — consumed at render by TextWarpControls/LayerItems but
  // previously had no UI, so only AI-generated designs could ever carry these flags.
  const [extrusion3d, setExtrusion3d] = useState(!!effects.warpParams?.is3dExtrusion);
  const [depth3d, setDepth3d] = useState(effects.warpParams?.depth3d ?? 12);
  const [lightAngle, setLightAngle] = useState(effects.warpParams?.lightAngle ?? 45);
  const [warpEditing, setWarpEditing] = useState(!!effects.isWarpEditing);

  // Full color control state for text fill, gradients, 3D depth/echo, and surface FX tinting
  const [fillColor, setFillColor] = useState(() => safeHexInputValue(effects.color, '#ffffff'));
  const [gradEnabled, setGradEnabled] = useState(Boolean(effects.gradient?.enabled));
  const [gradStart, setGradStart] = useState(() =>
    safeHexInputValue(effects.gradient?.startColor || effects.gradient?.colors?.[0]?.color, '#ff007f')
  );
  const [gradEnd, setGradEnd] = useState(() =>
    safeHexInputValue(
      effects.gradient?.endColor || effects.gradient?.colors?.[effects.gradient?.colors?.length - 1]?.color,
      '#38bdf8'
    )
  );
  const [depthColor, setDepthColor] = useState(() => safeHexInputValue(effects.depthColor, '#1f2937'));
  const [surfaceTint, setSurfaceTint] = useState(() =>
    safeHexInputValue(effects.surfaceEffect?.tintColor || effects.color, '#38bdf8')
  );

  // Sync local controls whenever the user selects a different text layer or changes properties externally
  useEffect(() => {
    setStyleType(effects.styleType || 'normal');
    setWarpStyle(effects.warpStyle || 'none');
    setCurve(effects.curve || 0);
    setDepth(effects.depth || 0);
    setNeonEnabled(Boolean(effects.neonGlow?.enabled));
    setNeonColor(safeHexInputValue(effects.neonGlow?.color, '#3b82f6'));
    setNeonIntensity(effects.neonGlow?.intensity ?? 50);
    setNeonSpread(effects.neonGlow?.spread ?? 30);
    setNeonFlicker(Boolean(effects.neonGlow?.flicker));
    setShadowEnabled(Boolean(effects.textShadow));
    setShadowX(effects.textShadow?.offsetX ?? 2);
    setShadowY(effects.textShadow?.offsetY ?? 2);
    setShadowBlur(effects.textShadow?.blur ?? 4);
    setShadowColor(safeHexInputValue(effects.textShadow?.color, '#000000'));
    setStrokeEnabled(Boolean(effects.textStroke));
    setStrokeWidth(effects.textStroke?.width ?? 1);
    setStrokeColor(safeHexInputValue(effects.textStroke?.color, '#000000'));
    setWarpRotateX(effects.warpParams?.rotateX ?? 0);
    setWarpRotateY(effects.warpParams?.rotateY ?? 0);
    setWarpPerspective(effects.warpParams?.perspective ?? 800);
    setExtrusion3d(Boolean(effects.warpParams?.is3dExtrusion));
    setDepth3d(effects.warpParams?.depth3d ?? 12);
    setLightAngle(effects.warpParams?.lightAngle ?? 45);
    setWarpEditing(Boolean(effects.isWarpEditing));
    setFillColor(safeHexInputValue(effects.color, '#ffffff'));
    setGradEnabled(Boolean(effects.gradient?.enabled));
    setGradStart(safeHexInputValue(effects.gradient?.startColor || effects.gradient?.colors?.[0]?.color, '#ff007f'));
    setGradEnd(
      safeHexInputValue(
        effects.gradient?.endColor || effects.gradient?.colors?.[effects.gradient?.colors?.length - 1]?.color,
        '#38bdf8'
      )
    );
    setDepthColor(safeHexInputValue(effects.depthColor, '#1f2937'));
    if (effects.surfaceEffect?.tintColor) {
      setSurfaceTint(safeHexInputValue(effects.surfaceEffect.tintColor, '#38bdf8'));
    }
  }, [effects]);

  const handleStyleTypeChange = useCallback(
    (type: 'normal' | 'hollow' | 'lift' | 'echo' | 'emboss' | 'deboss') => {
      setStyleType(type);
      // Seed a visible default depth so lift/echo/emboss don't start invisible at 0
      let newDepth = depth;
      if (!depth && (type === 'lift' || type === 'echo')) {
        newDepth = 4;
      } else if (!depth && (type === 'emboss' || type === 'deboss')) {
        newDepth = 3;
      }
      if (newDepth !== depth) {
        setDepth(newDepth);
      }
      onChange({ ...effects, styleType: type, depth: newDepth });
    },
    [effects, onChange, depth]
  );

  const handleWarpStyleChange = useCallback(
    (style: 'none' | 'arc' | 'flag' | 'rise' | 'wave' | 'fish' | 'bulge' | 'squeeze' | 'perspective') => {
      setWarpStyle(style);
      onChange({ ...effects, warpStyle: style });
    },
    [effects, onChange]
  );

  const handleCurveChange = useCallback(
    (value: number) => {
      setCurve(value);
      onChange({ ...effects, curve: value });
    },
    [effects, onChange]
  );

  const handleDepthChange = useCallback(
    (value: number) => {
      setDepth(value);
      onChange({ ...effects, depth: value });
    },
    [effects, onChange]
  );

  const handleFillColorChange = useCallback(
    (nextColor: string) => {
      setFillColor(nextColor);
      setGradEnabled(false);
      const nextSurface = effects.surfaceEffect?.enabled
        ? { ...effects.surfaceEffect, tintColor: nextColor }
        : effects.surfaceEffect;
      if (effects.surfaceEffect?.enabled) {
        setSurfaceTint(nextColor);
      }
      const nextStroke =
        styleType === 'hollow' && effects.color === 'transparent'
          ? { width: strokeWidth || 1.5, color: nextColor }
          : effects.textStroke;
      onChange({
        ...effects,
        color: nextColor,
        gradient: { ...(effects.gradient || {}), enabled: false },
        ...(nextSurface !== undefined ? { surfaceEffect: nextSurface } : {}),
        ...(nextStroke !== undefined ? { textStroke: nextStroke } : {}),
      });
    },
    [effects, onChange, styleType, strokeWidth]
  );

  const handleGradientColorChange = useCallback(
    (patch: { enabled?: boolean; startColor?: string; endColor?: string }) => {
      const nextEnabled = patch.enabled !== undefined ? patch.enabled : gradEnabled;
      const nextStart = patch.startColor !== undefined ? patch.startColor : gradStart;
      const nextEnd = patch.endColor !== undefined ? patch.endColor : gradEnd;
      setGradEnabled(nextEnabled);
      setGradStart(nextStart);
      setGradEnd(nextEnd);
      const angle = effects.gradient?.angle ?? 180;
      if (nextEnabled) {
        onChange({
          ...effects,
          color: `linear-gradient(${angle}deg, ${nextStart} 0%, ${nextEnd} 100%)`,
          gradient: {
            enabled: true,
            startColor: nextStart,
            endColor: nextEnd,
            angle,
          },
        });
      } else {
        onChange({
          ...effects,
          color: fillColor,
          gradient: {
            enabled: false,
            startColor: nextStart,
            endColor: nextEnd,
            angle,
          },
        });
      }
    },
    [effects, onChange, gradEnabled, gradStart, gradEnd, fillColor]
  );

  const handleSurfaceTintChange = useCallback(
    (nextTint: string | undefined) => {
      if (nextTint) {
        setSurfaceTint(nextTint);
      }
      if (!effects.surfaceEffect?.enabled) {
        return;
      }
      onChange({
        ...effects,
        surfaceEffect: {
          ...effects.surfaceEffect,
          tintColor: nextTint,
        },
      });
    },
    [effects, onChange]
  );

  const handleDepthColorChange = useCallback(
    (nextColor: string) => {
      setDepthColor(nextColor);
      onChange({ ...effects, depthColor: nextColor });
    },
    [effects, onChange]
  );

  const handleRecolorWholeEffect = useCallback(
    (accentHex: string) => {
      setFillColor(accentHex);
      setGradEnabled(false);
      const patch: Record<string, any> = {
        ...effects,
        color: styleType === 'hollow' && effects.color === 'transparent' ? 'transparent' : accentHex,
        gradient: { ...(effects.gradient || {}), enabled: false },
      };
      if (effects.surfaceEffect?.enabled) {
        setSurfaceTint(accentHex);
        patch.surfaceEffect = { ...effects.surfaceEffect, tintColor: accentHex };
      }
      if (neonEnabled || effects.neonGlow?.enabled) {
        setNeonColor(accentHex);
        patch.neonGlow = {
          enabled: true,
          color: accentHex,
          intensity: neonIntensity,
          spread: neonSpread,
          flicker: neonFlicker,
        };
      }
      if (strokeEnabled || effects.textStroke || styleType === 'hollow') {
        setStrokeEnabled(true);
        setStrokeColor(accentHex);
        patch.textStroke = { width: strokeWidth || 1.5, color: accentHex };
      }
      if (styleType === 'echo' || depth > 0) {
        setDepthColor(accentHex);
        patch.depthColor = accentHex;
      }
      onChange(patch);
    },
    [
      effects,
      onChange,
      styleType,
      neonEnabled,
      neonIntensity,
      neonSpread,
      neonFlicker,
      strokeEnabled,
      strokeWidth,
      depth,
    ]
  );

  const handleNeonChange = useCallback(
    (
      overrides?: Partial<{
        enabled: boolean;
        color: string;
        intensity: number;
        spread: number;
        flicker: boolean;
      }>
    ) => {
      const next = {
        enabled: overrides?.enabled !== undefined ? overrides.enabled : neonEnabled,
        color: overrides?.color !== undefined ? overrides.color : neonColor,
        intensity: overrides?.intensity !== undefined ? overrides.intensity : neonIntensity,
        spread: overrides?.spread !== undefined ? overrides.spread : neonSpread,
        flicker: overrides?.flicker !== undefined ? overrides.flicker : neonFlicker,
      };
      onChange({
        ...effects,
        neonGlow: next,
      });
    },
    [effects, onChange, neonEnabled, neonColor, neonIntensity, neonSpread, neonFlicker]
  );

  const handleShadowChange = useCallback(
    (
      overrides?: Partial<{
        enabled: boolean;
        offsetX: number;
        offsetY: number;
        blur: number;
        color: string;
      }>
    ) => {
      const enabled = overrides?.enabled !== undefined ? overrides.enabled : shadowEnabled;
      if (enabled) {
        onChange({
          ...effects,
          textShadow: {
            offsetX: overrides?.offsetX !== undefined ? overrides.offsetX : shadowX,
            offsetY: overrides?.offsetY !== undefined ? overrides.offsetY : shadowY,
            blur: overrides?.blur !== undefined ? overrides.blur : shadowBlur,
            color: overrides?.color !== undefined ? overrides.color : shadowColor,
          },
        });
      } else {
        // Explicit undefined is required: updateLayer shallow-merges, so omitting the key would keep the old shadow
        onChange({ ...effects, textShadow: undefined });
      }
    },
    [effects, onChange, shadowEnabled, shadowX, shadowY, shadowBlur, shadowColor]
  );

  const handleStrokeChange = useCallback(
    (
      overrides?: Partial<{
        enabled: boolean;
        width: number;
        color: string;
      }>
    ) => {
      const enabled = overrides?.enabled !== undefined ? overrides.enabled : strokeEnabled;
      if (enabled) {
        onChange({
          ...effects,
          textStroke: {
            width: overrides?.width !== undefined ? overrides.width : strokeWidth,
            color: overrides?.color !== undefined ? overrides.color : strokeColor,
          },
        });
      } else {
        // Explicit undefined is required: updateLayer shallow-merges, so omitting the key would keep the old stroke
        onChange({ ...effects, textStroke: undefined });
      }
    },
    [effects, onChange, strokeEnabled, strokeWidth, strokeColor]
  );

  const handleWarpParamsChange = useCallback(
    (updates: Partial<{ rotateX: number; rotateY: number; perspective: number }>) => {
      const newParams = { rotateX: warpRotateX, rotateY: warpRotateY, perspective: warpPerspective, ...updates };
      if (updates.rotateX !== undefined) {
        setWarpRotateX(updates.rotateX);
      }
      if (updates.rotateY !== undefined) {
        setWarpRotateY(updates.rotateY);
      }
      if (updates.perspective !== undefined) {
        setWarpPerspective(updates.perspective);
      }
      onChange({ ...effects, warpParams: newParams });
    },
    [effects, onChange, warpRotateX, warpRotateY, warpPerspective]
  );

  const handleExtrusionChange = useCallback(
    (updates: Partial<{ is3dExtrusion: boolean; depth3d: number; lightAngle: number }>) => {
      const prev = effects.warpParams || { rotateX: warpRotateX, rotateY: warpRotateY, perspective: warpPerspective };
      const newParams = { ...prev, ...updates };
      if (updates.is3dExtrusion !== undefined) {
        setExtrusion3d(updates.is3dExtrusion);
      }
      if (updates.depth3d !== undefined) {
        setDepth3d(updates.depth3d);
      }
      if (updates.lightAngle !== undefined) {
        setLightAngle(updates.lightAngle);
      }
      onChange({ ...effects, warpParams: newParams });
    },
    [effects, warpRotateX, warpRotateY, warpPerspective, onChange]
  );

  const handleWarpEditingToggle = useCallback(() => {
    const next = !warpEditing;
    setWarpEditing(next);
    onChange({ ...effects, isWarpEditing: next });
  }, [warpEditing, effects, onChange]);

  const needsWarpParams = warpStyle === 'bulge' || warpStyle === 'squeeze' || warpStyle === 'perspective';

  const handleApplyPreset = useCallback(
    (preset: TextEffectPreset) => {
      setActivePresetId(preset.id);
      const c = preset.changes;

      if (c.styleType !== undefined) {
        setStyleType(c.styleType);
      }
      if (c.warpStyle !== undefined) {
        setWarpStyle(c.warpStyle);
      }
      if (c.curve !== undefined) {
        setCurve(c.curve);
      }
      if (c.depth !== undefined) {
        setDepth(c.depth);
      }

      if (c.neonGlow) {
        setNeonEnabled(c.neonGlow.enabled);
        setNeonColor(c.neonGlow.color);
        setNeonIntensity(c.neonGlow.intensity);
        setNeonSpread(c.neonGlow.spread);
        setNeonFlicker(c.neonGlow.flicker);
      } else if (c.neonGlow === undefined && preset.id === 'minimalHollow') {
        setNeonEnabled(false);
      }

      if (c.textShadow) {
        setShadowEnabled(true);
        setShadowX(c.textShadow.offsetX);
        setShadowY(c.textShadow.offsetY);
        setShadowBlur(c.textShadow.blur);
        setShadowColor(c.textShadow.color);
      }

      if (c.textStroke) {
        setStrokeEnabled(true);
        setStrokeWidth(c.textStroke.width);
        setStrokeColor(c.textStroke.color);
      }

      if ((c as any).warpParams) {
        const wp = (c as any).warpParams;
        if (wp.rotateX !== undefined) {
          setWarpRotateX(wp.rotateX);
        }
        if (wp.rotateY !== undefined) {
          setWarpRotateY(wp.rotateY);
        }
        if (wp.perspective !== undefined) {
          setWarpPerspective(wp.perspective);
        }
      }

      onChange({
        ...effects,
        ...applyTextEffectPreset({ fontSize: (effects as any)?.fontSize } as any, preset.id),
      });
    },
    [effects, onChange]
  );

  const displayedPresets = getPresetsByCategory(presetCategory);

  return (
    <div className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <PanelHeader
        title="Text Effects"
        action={
          <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[8px] font-black text-zinc-200 uppercase tracking-widest">
            PRO
          </span>
        }
      />
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar space-y-6 flex flex-col">
        {/* Effect & Text Color Controls */}
        <div
          data-testid="text-effect-color-controls"
          className="space-y-3 bg-white/[0.04] p-3.5 rounded-2xl border border-white/10"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Icons.Palette className="w-3.5 h-3.5 text-zinc-200" />
              <label className="text-[10px] font-black text-white uppercase tracking-widest">
                Text &amp; Effect Colors
              </label>
            </div>
            <div className="flex p-0.5 bg-black/40 rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => handleGradientColorChange({ enabled: false })}
                className={`px-2 py-0.5 text-[9px] font-bold rounded transition-colors ${
                  !gradEnabled ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Solid
              </button>
              <button
                type="button"
                onClick={() => handleGradientColorChange({ enabled: true })}
                className={`px-2 py-0.5 text-[9px] font-bold rounded transition-colors ${
                  gradEnabled ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Gradient
              </button>
            </div>
          </div>

          {!gradEnabled ? (
            <div className="flex items-center justify-between bg-black/25 px-2.5 py-2 rounded-xl border border-white/5">
              <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider">Text Fill Color</span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-zinc-300 uppercase">{fillColor}</span>
                <input
                  aria-label="Text Fill Color"
                  data-testid="effect-fill-color-input"
                  type="color"
                  value={fillColor}
                  onChange={(e) => handleFillColorChange(e.target.value)}
                  className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between bg-black/25 px-2.5 py-1.5 rounded-xl border border-white/5 cursor-pointer">
                <span className="text-[9px] font-bold text-zinc-400 uppercase">Start</span>
                <input
                  aria-label="Gradient Start Color"
                  type="color"
                  value={gradStart}
                  onChange={(e) => handleGradientColorChange({ enabled: true, startColor: e.target.value })}
                  className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between bg-black/25 px-2.5 py-1.5 rounded-xl border border-white/5 cursor-pointer">
                <span className="text-[9px] font-bold text-zinc-400 uppercase">End</span>
                <input
                  aria-label="Gradient End Color"
                  type="color"
                  value={gradEnd}
                  onChange={(e) => handleGradientColorChange({ enabled: true, endColor: e.target.value })}
                  className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                />
              </label>
            </div>
          )}

          {effects.surfaceEffect?.enabled && effects.surfaceEffect.preset !== 'none' && (
            <div className="flex items-center justify-between bg-black/25 px-2.5 py-2 rounded-xl border border-white/10">
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-white uppercase tracking-wider">Effect Tint</span>
                <span className="text-[9px] text-zinc-400 capitalize">
                  {String(effects.surfaceEffect.preset).replace(/-/g, ' ')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {effects.surfaceEffect.tintColor && (
                  <button
                    type="button"
                    onClick={() => handleSurfaceTintChange(undefined)}
                    className="text-[9px] text-zinc-400 hover:text-white underline"
                  >
                    Reset
                  </button>
                )}
                <input
                  aria-label="Surface Effect Tint Color"
                  data-testid="surface-effect-tint-input"
                  type="color"
                  value={surfaceTint}
                  onChange={(e) => handleSurfaceTintChange(e.target.value)}
                  className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                />
              </div>
            </div>
          )}

          {(styleType === 'echo' || depth > 0 || extrusion3d) && (
            <div className="flex items-center justify-between bg-black/25 px-2.5 py-2 rounded-xl border border-white/5">
              <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider">3D / Echo Color</span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-zinc-300 uppercase">{depthColor}</span>
                <input
                  aria-label="3D Echo Depth Color"
                  data-testid="effect-depth-color-input"
                  type="color"
                  value={depthColor}
                  onChange={(e) => handleDepthColorChange(e.target.value)}
                  className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block">
              1-Click Recolor Effect
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EFFECT_QUICK_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={`Recolor effect to ${swatch.name}`}
                  aria-label={`Recolor effect to ${swatch.name}`}
                  onClick={() => handleRecolorWholeEffect(swatch.hex)}
                  className="w-5 h-5 rounded-full border border-white/25 hover:scale-110 hover:border-white transition-transform cursor-pointer"
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Signature Style Presets */}
        <div className="space-y-3 bg-white/[0.03] p-3 rounded-2xl border border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Icons.Zap className="w-3.5 h-3.5 text-amber-400" />
              <label className="text-[10px] font-black text-white uppercase tracking-widest">Style Presets</label>
            </div>
            <span className="text-[9px] font-bold text-zinc-400 font-mono">{displayedPresets.length} Styles</span>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar no-scrollbar pb-1 shrink-0 min-h-[30px]">
            {TEXT_EFFECT_STUDIO_CATEGORIES.map(({ id: cat, label }) => (
              <button
                key={cat}
                data-testid={`preset-cat-${cat}`}
                onClick={() => setPresetCategory(cat)}
                className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                  presetCategory === cat
                    ? 'bg-[#FAFAFA] text-[#0A0A0C] shadow-sm'
                    : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Presets Cards Grid */}
          <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto custom-scrollbar pr-0.5">
            {displayedPresets.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  data-testid={`preset-card-${preset.id}`}
                  onClick={() => handleApplyPreset(preset)}
                  className={`group relative flex flex-col p-2 rounded-xl border text-left transition-all duration-200 ${
                    isSelected
                      ? 'bg-white/12 border-white/50 ring-1 ring-white/25'
                      : 'bg-black/30 border-white/10 hover:border-white/30 hover:bg-white/5'
                  }`}
                >
                  {/* Live Typographic Preview Badge */}
                  <div
                    className="w-full h-10 rounded-lg flex items-center justify-center font-black text-xs overflow-hidden select-none mb-1.5 transition-transform group-hover:scale-[1.02]"
                    style={{
                      backgroundColor: preset.previewBg,
                      color: preset.previewColor,
                      textShadow: preset.previewTextShadow,
                      border: preset.previewBorder || '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    {preset.name.split(' ')[0]}
                  </div>

                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-black text-white flex items-center gap-1 truncate">
                      <span>{preset.icon}</span>
                      <span className="truncate">{preset.name}</span>
                    </span>
                  </div>

                  <p className="text-[8px] text-gray-400 mt-0.5 line-clamp-1 leading-tight">{preset.tagline}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Style Type */}
        <div className="space-y-3">
          <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">Core Style</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'normal', label: 'Normal', icon: <Icons.Type className="w-4 h-4" /> },
              { id: 'hollow', label: 'Hollow', icon: <Icons.Circle className="w-4 h-4" /> },
              { id: 'lift', label: 'Lift', icon: <Icons.Square className="w-4 h-4" /> },
              { id: 'echo', label: 'Echo', icon: <Icons.Copy className="w-4 h-4" /> },
              { id: 'emboss', label: 'Emboss', icon: <Icons.ArrowUpCircle className="w-4 h-4" /> },
              { id: 'deboss', label: 'Deboss', icon: <Icons.ArrowDownCircle className="w-4 h-4" /> },
            ].map((type) => (
              <button
                key={type.id}
                onClick={() => handleStyleTypeChange(type.id as any)}
                className={`h-10 rounded-xl text-sm font-black transition-all flex items-center justify-center border ${
                  styleType === type.id
                    ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white shadow-sm'
                    : 'bg-white/5 text-gray-500 border-white/5 hover:border-white/10 hover:text-gray-300'
                }`}
              >
                {type.icon}
              </button>
            ))}
          </div>
        </div>

        {/* Emboss/Deboss Depth */}
        {(styleType === 'emboss' || styleType === 'deboss') && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Emboss Depth</label>
              <span className="text-[9px] font-black text-white font-mono">{depth}px</span>
            </div>
            <input
              aria-label="Emboss Depth"
              type="range"
              min="1"
              max="20"
              value={depth || 3}
              onChange={(e) => handleDepthChange(parseInt(e.target.value))}
              className="w-full accent-white"
            />
          </div>
        )}

        {/* Warp Effects */}
        <div className="space-y-3 bg-white/[0.03] p-3 rounded-xl border border-white/10">
          <label className="text-[10px] font-black text-zinc-200 uppercase tracking-widest block flex items-center gap-2">
            Mesh Warp / Transformation
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'none', label: 'None' },
              { id: 'arc', label: 'Arc' },
              { id: 'flag', label: 'Flag' },
              { id: 'rise', label: 'Rise' },
              { id: 'wave', label: 'Wave' },
              { id: 'fish', label: 'Fish' },
              { id: 'bulge', label: 'Bulge' },
              { id: 'squeeze', label: 'Squeeze' },
              { id: 'perspective', label: 'Persp.' },
            ].map((type) => (
              <button
                key={type.id}
                onClick={() => handleWarpStyleChange(type.id as any)}
                className={`py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border ${
                  warpStyle === type.id
                    ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white shadow-sm'
                    : 'bg-white/5 text-gray-500 border-white/5 hover:border-white/10 hover:text-gray-300'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between pt-1">
            <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">
              On-Canvas Bézier Editing
            </label>
            <button
              data-testid="toggle-canvas-warp-editing"
              onClick={handleWarpEditingToggle}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all ${
                warpEditing
                  ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                  : 'bg-white/5 text-gray-500 border-white/5 hover:border-white/10 hover:text-gray-300'
              }`}
            >
              {warpEditing ? 'Disable' : 'Enable'}
            </button>
          </div>
        </div>

        {/* Curve Control */}
        {(warpStyle === 'arc' || warpStyle === 'circle' || warpStyle === 'wave') && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Curve Intensity</label>
              <span className="text-[9px] font-black text-white font-mono">{curve}%</span>
            </div>
            <input
              aria-label="Curve Intensity"
              type="range"
              min="-100"
              max="100"
              value={curve}
              onChange={(e) => handleCurveChange(parseInt(e.target.value))}
              className="w-full accent-white"
            />
          </div>
        )}

        {/* Depth Control (for Lift/Echo) */}
        {(styleType === 'lift' || styleType === 'echo') && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Effect Depth</label>
              <span className="text-[9px] font-black text-white font-mono">{depth}px</span>
            </div>
            <input
              aria-label="Effect Depth"
              type="range"
              min="0"
              max="20"
              value={depth}
              onChange={(e) => handleDepthChange(parseInt(e.target.value))}
              className="w-full accent-white"
            />
          </div>
        )}

        {/* Warp Params (Bulge/Squeeze/Perspective) */}
        {needsWarpParams && (
          <div className="space-y-3 bg-white/5 p-4 rounded-xl border border-white/5">
            <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest block">
              Warp Parameters
            </label>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Rotate X</label>
                <span className="text-[9px] font-black text-white font-mono">{warpRotateX}deg</span>
              </div>
              <input
                aria-label="Rotate X"
                type="range"
                min="-90"
                max="90"
                value={warpRotateX}
                onChange={(e) => handleWarpParamsChange({ rotateX: parseInt(e.target.value) })}
                className="w-full accent-white"
              />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Rotate Y</label>
                <span className="text-[9px] font-black text-white font-mono">{warpRotateY}deg</span>
              </div>
              <input
                aria-label="Rotate Y"
                type="range"
                min="-90"
                max="90"
                value={warpRotateY}
                onChange={(e) => handleWarpParamsChange({ rotateY: parseInt(e.target.value) })}
                className="w-full accent-white"
              />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Perspective</label>
                <span className="text-[9px] font-black text-white font-mono">{warpPerspective}px</span>
              </div>
              <input
                aria-label="Perspective"
                type="range"
                min="100"
                max="2000"
                value={warpPerspective}
                onChange={(e) => handleWarpParamsChange({ perspective: parseInt(e.target.value) })}
                className="w-full accent-white"
              />
            </div>
          </div>
        )}

        {/* 3D Extrusion Studio */}
        <div className="space-y-3 bg-white/5 p-3 rounded-xl border border-white/5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">3D Extrusion</label>
            <button
              data-testid="toggle-3d-extrusion"
              onClick={() => handleExtrusionChange({ is3dExtrusion: !extrusion3d })}
              className={`w-10 h-5 rounded-full relative transition-colors ${extrusion3d ? 'bg-[#FAFAFA]' : 'bg-white/10'}`}
            >
              <div
                className={`absolute top-1 w-3 h-3 rounded-full transition-all ${extrusion3d ? 'left-6 bg-[#0A0A0C]' : 'left-1 bg-white'}`}
              />
            </button>
          </div>

          {extrusion3d && (
            <>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">
                    Extrusion Depth
                  </label>
                  <span className="text-[9px] font-black text-white font-mono">{depth3d}px</span>
                </div>
                <input
                  id="extrusion-depth-input"
                  aria-label="Extrusion Depth"
                  type="range"
                  min="0"
                  max="60"
                  value={depth3d}
                  onChange={(e) => handleExtrusionChange({ depth3d: parseInt(e.target.value, 10) })}
                  className="w-full accent-white"
                />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Light Angle</label>
                  <span className="text-[9px] font-black text-white font-mono">{lightAngle}°</span>
                </div>
                <input
                  aria-label="Light Angle"
                  type="range"
                  min="0"
                  max="360"
                  value={lightAngle}
                  onChange={(e) => handleExtrusionChange({ lightAngle: parseInt(e.target.value, 10) })}
                  className="w-full accent-white"
                />
              </div>
            </>
          )}
        </div>

        {/* Text Shadow */}
        <div className="border-t border-white/5 pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Text Shadow</label>
            <button
              onClick={() => {
                const next = !shadowEnabled;
                setShadowEnabled(next);
                handleShadowChange({ enabled: next });
              }}
              className={`w-10 h-5 rounded-full relative transition-colors ${shadowEnabled ? 'bg-[#FAFAFA]' : 'bg-white/10'}`}
            >
              <div
                className={`absolute top-1 w-3 h-3 rounded-full transition-all ${shadowEnabled ? 'left-6 bg-[#0A0A0C]' : 'left-1 bg-white'}`}
              />
            </button>
          </div>

          {shadowEnabled && (
            <div className="space-y-4 bg-white/5 p-4 rounded-xl border border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Shadow Color</span>
                <div className="flex items-center gap-3">
                  <span className="text-[9px] font-black text-white font-mono uppercase">{shadowColor}</span>
                  <input
                    aria-label="Shadow Color"
                    type="color"
                    value={shadowColor}
                    onChange={(e) => {
                      const val = e.target.value;
                      setShadowColor(val);
                      handleShadowChange({ color: val });
                    }}
                    className="w-6 h-6 rounded-lg bg-transparent border-none cursor-pointer"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">X Offset</label>
                  <span className="text-[9px] font-black text-white font-mono">{shadowX}px</span>
                </div>
                <input
                  aria-label="Shadow X Offset"
                  type="range"
                  min="-20"
                  max="20"
                  value={shadowX}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setShadowX(val);
                    handleShadowChange({ offsetX: val });
                  }}
                  className="w-full accent-white"
                />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Y Offset</label>
                  <span className="text-[9px] font-black text-white font-mono">{shadowY}px</span>
                </div>
                <input
                  aria-label="Shadow Y Offset"
                  type="range"
                  min="-20"
                  max="20"
                  value={shadowY}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setShadowY(val);
                    handleShadowChange({ offsetY: val });
                  }}
                  className="w-full accent-white"
                />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Blur</label>
                  <span className="text-[9px] font-black text-white font-mono">{shadowBlur}px</span>
                </div>
                <input
                  aria-label="Shadow Blur"
                  type="range"
                  min="0"
                  max="50"
                  value={shadowBlur}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setShadowBlur(val);
                    handleShadowChange({ blur: val });
                  }}
                  className="w-full accent-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Text Stroke */}
        <div className="border-t border-white/5 pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Text Stroke</label>
            <button
              onClick={() => {
                const next = !strokeEnabled;
                setStrokeEnabled(next);
                handleStrokeChange({ enabled: next });
              }}
              className={`w-10 h-5 rounded-full relative transition-colors ${strokeEnabled ? 'bg-[#FAFAFA]' : 'bg-white/10'}`}
            >
              <div
                className={`absolute top-1 w-3 h-3 rounded-full transition-all ${strokeEnabled ? 'left-6 bg-[#0A0A0C]' : 'left-1 bg-white'}`}
              />
            </button>
          </div>

          {strokeEnabled && (
            <div className="space-y-4 bg-white/5 p-4 rounded-xl border border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Stroke Color</span>
                <div className="flex items-center gap-3">
                  <span className="text-[9px] font-black text-white font-mono uppercase">{strokeColor}</span>
                  <input
                    aria-label="Stroke Color"
                    type="color"
                    value={strokeColor}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStrokeColor(val);
                      handleStrokeChange({ color: val });
                    }}
                    className="w-6 h-6 rounded-lg bg-transparent border-none cursor-pointer"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Stroke Width</label>
                  <span className="text-[9px] font-black text-white font-mono">{strokeWidth}px</span>
                </div>
                <input
                  aria-label="Stroke Width"
                  type="range"
                  min="0"
                  max="10"
                  step="0.5"
                  value={strokeWidth}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setStrokeWidth(val);
                    handleStrokeChange({ width: val });
                  }}
                  className="w-full accent-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Neon Glow */}
        <div className="border-t border-white/5 pt-6 space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Neon Aura</label>
            <button
              onClick={() => {
                const next = !neonEnabled;
                setNeonEnabled(next);
                handleNeonChange({ enabled: next });
              }}
              className={`w-10 h-5 rounded-full relative transition-colors ${neonEnabled ? 'bg-[#FAFAFA]' : 'bg-white/10'}`}
            >
              <div
                className={`absolute top-1 w-3 h-3 rounded-full transition-all ${neonEnabled ? 'left-6 bg-[#0A0A0C]' : 'left-1 bg-white'}`}
              />
            </button>
          </div>

          {neonEnabled && (
            <div className="space-y-5 bg-white/5 p-4 rounded-xl border border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Glow Color</span>
                <div className="flex items-center gap-3">
                  <span className="text-[9px] font-black text-white font-mono uppercase">{neonColor}</span>
                  <input
                    aria-label="Glow Color"
                    type="color"
                    value={neonColor}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNeonColor(val);
                      handleNeonChange({ color: val });
                    }}
                    className="w-6 h-6 rounded-lg bg-transparent border-none cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">
                    Glow Intensity
                  </label>
                  <span className="text-[9px] font-black text-white font-mono">{neonIntensity}%</span>
                </div>
                <input
                  aria-label="Glow Intensity"
                  type="range"
                  min="0"
                  max="100"
                  value={neonIntensity}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setNeonIntensity(val);
                    handleNeonChange({ intensity: val });
                  }}
                  className="w-full accent-white"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Aura Spread</label>
                  <span className="text-[9px] font-black text-white font-mono">{neonSpread}px</span>
                </div>
                <input
                  aria-label="Aura Spread"
                  type="range"
                  min="0"
                  max="50"
                  value={neonSpread}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setNeonSpread(val);
                    handleNeonChange({ spread: val });
                  }}
                  className="w-full accent-white"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Dynamic Flicker</label>
                <button
                  onClick={() => {
                    const next = !neonFlicker;
                    setNeonFlicker(next);
                    handleNeonChange({ flicker: next });
                  }}
                  className={`w-8 h-4 rounded-full relative transition-colors ${neonFlicker ? 'bg-[#FAFAFA]' : 'bg-white/10'}`}
                >
                  <div
                    className={`absolute top-0.5 w-3 h-3 rounded-full transition-all ${neonFlicker ? 'left-4.5 bg-[#0A0A0C]' : 'left-0.5 bg-white'}`}
                  />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Preview */}
        <div className="border-t border-white/5 pt-6">
          <div className="bg-surface-dark-2 rounded-xl p-6 border border-white/5 flex items-center justify-center min-h-[100px] overflow-hidden">
            <div
              className="text-3xl font-black text-center transition-all duration-500 uppercase tracking-tighter"
              style={{
                color: neonEnabled ? '#fff' : 'inherit',
                textShadow: neonEnabled
                  ? `0 0 ${neonSpread}px ${neonColor}, 0 0 ${neonSpread * 2}px ${neonColor}, 0 0 ${neonSpread * 3}px ${neonColor}`
                  : shadowEnabled
                    ? `${shadowX}px ${shadowY}px ${shadowBlur}px ${shadowColor}`
                    : styleType === 'emboss'
                      ? '-1px -1px 1px rgba(255,255,255,0.8), 1px 1px 2px rgba(0,0,0,0.6)'
                      : styleType === 'deboss'
                        ? '1px 1px 1px rgba(255,255,255,0.8), -1px -1px 2px rgba(0,0,0,0.6)'
                        : 'none',
                WebkitTextStroke: strokeEnabled
                  ? `${strokeWidth}px ${strokeColor}`
                  : styleType === 'hollow'
                    ? '1px #e4e4e7'
                    : 'none',
                opacity: styleType === 'hollow' ? 0.8 : 1,
                transform:
                  warpStyle === 'arc'
                    ? `rotateX(${curve}deg)`
                    : warpStyle === 'bulge' || warpStyle === 'squeeze' || warpStyle === 'perspective'
                      ? `perspective(${warpPerspective}px) rotateX(${warpRotateX}deg) rotateY(${warpRotateY}deg)`
                      : 'none',
              }}
            >
              {styleType === 'hollow' ? 'HOLLOW' : 'NEON TEXT'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
