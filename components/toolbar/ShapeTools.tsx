import React, { useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Icons } from '../../constants';
import { IconButton, Divider } from './ToolbarShared';
import { ColorPicker } from '../ColorPicker';
import { Dropdown } from '../Dropdown';
import { Layer, ShapeLayer } from '../../types';
import { strokeProfileStrategies } from '../../utils/variableStroke';
import { useStore } from '../../store/useStore';
import { GenerativeRecolorControl } from './GenerativeRecolorControl';
import { SeamlessPatternControl } from './SeamlessPatternControl';

interface ShapeToolsProps {
  layer: Layer;
  selectedLayers: Layer[];
  handleUpdateLayer: (changes: any) => void;
  documentColors?: string[];
  isPro?: boolean;
  onOpenPricing?: () => void;
  onConvertToPath?: (id: string) => void;
}

const ShadowControls = ({
  layer,
  documentColors,
  onUpdate,
}: {
  layer: Layer;
  documentColors?: string[];
  onUpdate: (changes: any) => void;
}) => {
  const sliders = [
    { label: 'Blur', key: 'blur', max: 100 },
    { label: 'X', key: 'offsetX', min: -50, max: 50 },
    { label: 'Y', key: 'offsetY', min: -50, max: 50 },
  ];

  return (
    <div className="bg-white/5 rounded-lg p-3 border border-white/5">
      <div className="flex justify-between items-center mb-3">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
          <input
            type="checkbox"
            checked={!!layer.shadow}
            onChange={(e) =>
              onUpdate({
                shadow: e.target.checked ? { color: '#000000', blur: 10, offsetX: 5, offsetY: 5 } : undefined,
              })
            }
            className="accent-accent w-3 h-3"
          />
          Drop Shadow
        </span>
      </div>
      {layer.shadow && (
        <div className="space-y-3 pl-2">
          <div className="flex items-center justify-between">
            <span className="text-[9px] text-gray-500 font-bold uppercase">Color</span>
            <ColorPicker
              value={layer.shadow.color}
              onChange={(color) => onUpdate({ shadow: { ...layer.shadow!, color } })}
              small
              documentColors={documentColors}
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="text-[9px] text-gray-500 font-bold uppercase">Opacity</span>
              <span className="text-[9px] text-white font-mono">{Math.round((layer.shadow.opacity ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={layer.shadow.opacity ?? 1}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                onUpdate({ shadow: { ...layer.shadow!, opacity: isNaN(val) ? 1 : Math.max(0, Math.min(1, val)) } });
              }}
              className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="text-[9px] text-gray-500 font-bold uppercase">Inner Shadow</label>
            <input
              type="checkbox"
              checked={!!layer.shadow.inset}
              onChange={(e) => onUpdate({ shadow: { ...layer.shadow!, inset: e.target.checked } })}
              className="accent-accent w-3 h-3"
            />
          </div>
          {sliders.map((s) => (
            <div key={s.key} className="space-y-1">
              <div className="flex justify-between">
                <span className="text-[9px] text-gray-500 font-bold uppercase">{s.label}</span>
                <span className="text-[9px] text-white font-mono">{(layer.shadow as any)[s.key]}</span>
              </div>
              <input
                type="range"
                min={s.min ?? 0}
                max={s.max}
                value={(layer.shadow as any)[s.key]}
                onChange={(e) => onUpdate({ shadow: { ...layer.shadow!, [s.key]: parseInt(e.target.value) } })}
                className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ShapeTools = React.memo(
  ({
    layer,
    selectedLayers,
    handleUpdateLayer,
    documentColors,
    isPro,
    onOpenPricing,
    onConvertToPath,
  }: ShapeToolsProps) => {
    const [showEffects, setShowEffects] = React.useState(false);
    const [showBooleanOps, setShowBooleanOps] = React.useState(false);
    const effectsButtonRef = useRef<HTMLButtonElement>(null);
    const booleanOpsRef = useRef<HTMLButtonElement>(null);

    const { updateLayer, deleteLayer, saveToHistory } = useStore(
      useShallow((state) => ({
        updateLayer: state.updateLayer,
        deleteLayer: state.deleteLayer,
        saveToHistory: state.saveToHistory,
      }))
    );

    const handleBooleanOp = async (operation: 'union' | 'subtract' | 'intersect' | 'exclude') => {
      if (selectedLayers.length < 2) {
        return;
      }

      const baseLayer = selectedLayers[0] as ShapeLayer;
      const operandLayer = selectedLayers[1] as ShapeLayer;

      if (!baseLayer || !operandLayer) {
        return;
      }

      // Canonical boolean: global-coordinate translation + fresh bounds,
      // shared with the toolbar and vector panel implementations.
      const { performBooleanOnLayers } = await import('../../utils/booleanOperations');
      const result = performBooleanOnLayers([baseLayer, operandLayer] as any, operation);
      if (!result) {
        return;
      }

      saveToHistory();

      updateLayer(baseLayer.id, {
        pathData: result.pathData,
        vectorPath: result.vectorPath,
        x: result.x,
        y: result.y,
        width: result.width,
        height: result.height,
        viewBox: result.viewBox,
      } as any);

      deleteLayer(operandLayer.id);
      setShowBooleanOps(false);
    };

    const updateFilter = (key: string, value: number) => {
      const currentFilters = (layer as any).filters || {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        grayscale: 0,
        blur: 0,
        sepia: 0,
        hueRotate: 0,
        vignette: 0,
        opacity: 1,
      };
      handleUpdateLayer({ filters: { ...currentFilters, [key]: value } });
    };

    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const src = ev.target?.result as string;
          if (src) {
            handleUpdateLayer({
              imageFill: { src, fit: 'cover' },
              backgroundImage: src,
              color: 'transparent',
            });
          }
        };
        reader.readAsDataURL(file);
      }
    };

    return (
      <div className="flex items-center gap-1.5 flex-nowrap">
        {/* Hidden file input for image fill */}
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />

        {/* Single unified Fill Color Picker */}
        <ColorPicker
          small
          value={(layer as any).color}
          onChange={(color, gradient) =>
            handleUpdateLayer({
              color: gradient ? 'none' : color,
              gradient: gradient || { ...((layer as any).gradient || { type: 'linear', colors: [] }), enabled: false },
              backgroundImage: undefined,
            })
          }
          documentColors={documentColors}
        />

        {/* Stroke Swatch + Compact Width */}
        <div className="flex items-center gap-1 bg-white/[0.03] px-1.5 py-0.5 rounded-lg border border-white/10">
          <ColorPicker
            small
            value={(layer as any).stroke?.color || '#ffffff'}
            onChange={(c) =>
              handleUpdateLayer({
                stroke: { ...(layer as any).stroke, color: c, width: (layer as any).stroke?.width || 1 },
              })
            }
            documentColors={documentColors}
          />
          <input
            type="number"
            min="0"
            max="100"
            aria-label="Stroke width"
            value={(layer as any).stroke?.width ?? 0}
            onChange={(e) =>
              handleUpdateLayer({
                stroke: {
                  ...(layer as any).stroke,
                  width: Math.min(100, Math.max(0, parseInt(e.target.value || '0'))),
                  color: (layer as any).stroke?.color || '#ffffff',
                },
              })
            }
            className="w-9 bg-black/40 border border-white/10 rounded text-center text-[10px] font-mono text-white py-0.5 outline-none"
            title="Stroke Width (0-100)"
          />
        </div>

        {/* Corner Radius */}
        <div className="flex items-center gap-1 bg-white/[0.03] px-1.5 py-0.5 rounded-lg border border-white/10">
          <span className="text-[9px] text-zinc-400 font-bold">R</span>
          <input
            type="number"
            min="0"
            max="500"
            aria-label="Corner radius"
            value={(layer as any).cornerRadius || 0}
            onChange={(e) => handleUpdateLayer({ cornerRadius: Math.max(0, parseInt(e.target.value || '0')) })}
            className="w-9 bg-black/40 border border-white/10 rounded text-center text-[10px] font-mono text-white py-0.5 outline-none"
            title="Corner Radius"
          />
        </div>

        <Divider />

        {/* Flip Icons */}
        <div className="flex items-center gap-0.5">
          <IconButton
            onClick={() => handleUpdateLayer({ flipX: !(layer as ShapeLayer).flipX })}
            active={!!(layer as ShapeLayer).flipX}
            title="Flip Horizontal"
            aria-label="Flip Horizontal"
          >
            <Icons.FlipHorizontal className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={() => handleUpdateLayer({ flipY: !(layer as ShapeLayer).flipY })}
            active={!!(layer as ShapeLayer).flipY}
            title="Flip Vertical"
            aria-label="Flip Vertical"
          >
            <Icons.FlipVertical className="w-3.5 h-3.5" />
          </IconButton>
        </div>

        {/* Image Fill (single control — replaces duplicate Image Fill + MaskTools) */}
        {(layer as ShapeLayer).imageFill?.src || (layer as ShapeLayer).backgroundImage ? (
          <div className="flex items-center gap-0.5 bg-white/[0.06] p-0.5 rounded-lg border border-white/15">
            <IconButton onClick={() => fileInputRef.current?.click()} title="Replace Image Fill">
              <Icons.Image className="w-3.5 h-3.5" />
            </IconButton>
            <button
              type="button"
              onClick={() =>
                handleUpdateLayer({
                  imageFill: {
                    src: (layer as ShapeLayer).imageFill?.src || (layer as ShapeLayer).backgroundImage!,
                    fit: (layer as ShapeLayer).imageFill?.fit === 'contain' ? 'cover' : 'contain',
                  },
                })
              }
              className="px-1.5 py-1 hover:bg-white/10 text-zinc-200 rounded text-[10px] font-mono"
              title="Toggle Cover / Contain"
            >
              {(layer as ShapeLayer).imageFill?.fit === 'contain' ? 'Fit' : 'Fill'}
            </button>
            <IconButton
              onClick={() =>
                handleUpdateLayer({
                  imageFill: undefined,
                  backgroundImage: undefined,
                  color: '#3f3f46',
                })
              }
              title="Remove Image Fill"
            >
              <Icons.X className="w-3 h-3 text-red-400" />
            </IconButton>
          </div>
        ) : (
          <IconButton
            onClick={() => fileInputRef.current?.click()}
            title="Fill Shape with Image"
            aria-label="Fill Shape with Image"
          >
            <Icons.Image className="w-3.5 h-3.5" />
          </IconButton>
        )}

        <SeamlessPatternControl
          targetShape={layer as ShapeLayer}
          onUpdateShape={(changes) => handleUpdateLayer(changes)}
          iconOnly
        />
        <GenerativeRecolorControl selectedLayerIds={selectedLayers.map((l) => l.id)} iconOnly />

        <div className="relative">
          <button
            ref={effectsButtonRef}
            type="button"
            onClick={() => setShowEffects(!showEffects)}
            aria-label="Shape Effects, Shadow, Filters and Skew"
            title="Effects — Shadow, Filters, Corner Radius, Stroke & Skew"
            className={`flex items-center justify-center w-8 h-8 rounded-lg border transition-all cursor-pointer ${
              showEffects || Boolean(layer.shadow)
                ? 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                : 'bg-black/25 border-white/10 text-zinc-300 hover:border-white/25 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Icons.Sliders className="w-3.5 h-3.5" />
          </button>
          <Dropdown
            anchorRef={effectsButtonRef}
            isOpen={showEffects}
            onClose={() => setShowEffects(false)}
            align="left"
          >
            <div className="w-64 bg-[#101013] rounded-xl shadow-2xl border border-white/15 p-3.5 animate-fadeIn space-y-3.5 backdrop-blur-xl max-h-[65vh] overflow-y-auto custom-scrollbar">
              <ShadowControls layer={layer} documentColors={documentColors} onUpdate={handleUpdateLayer} />

              {/* Skew moved cleanly inside Effects popover */}
              <div className="bg-white/5 rounded-lg p-3 border border-white/5 space-y-2">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest block">Skew</span>
                <div className="space-y-1">
                  <div className="flex justify-between text-[9px] text-zinc-400">
                    <span>Skew X</span>
                    <span className="font-mono text-white">{(layer as any).skewX ?? 0}°</span>
                  </div>
                  <input
                    type="range"
                    min="-45"
                    max="45"
                    step="1"
                    value={(layer as any).skewX ?? 0}
                    onChange={(e) => handleUpdateLayer({ skewX: parseInt(e.target.value) })}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[9px] text-zinc-400">
                    <span>Skew Y</span>
                    <span className="font-mono text-white">{(layer as any).skewY ?? 0}°</span>
                  </div>
                  <input
                    type="range"
                    min="-45"
                    max="45"
                    step="1"
                    value={(layer as any).skewY ?? 0}
                    onChange={(e) => handleUpdateLayer({ skewY: parseInt(e.target.value) })}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                  />
                </div>
              </div>

              {/* Filters Section */}
              <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 block">
                  Filters
                </span>
                <div className="space-y-3">
                  {[
                    { label: 'Blur', key: 'blur', min: 0, max: 20, default: 0 },
                    { label: 'Brightness', key: 'brightness', min: 0, max: 200, default: 100 },
                    { label: 'Contrast', key: 'contrast', min: 0, max: 200, default: 100 },
                    { label: 'Saturation', key: 'saturation', min: 0, max: 200, default: 100 },
                    { label: 'Sepia', key: 'sepia', min: 0, max: 100, default: 0 },
                    { label: 'Hue Rotate', key: 'hueRotate', min: -180, max: 180, default: 0 },
                  ].map((f) => (
                    <div key={f.key} className="space-y-1">
                      <div className="flex justify-between items-center">
                        <span
                          className="text-[9px] text-gray-500 font-bold uppercase cursor-pointer hover:text-white transition-colors"
                          title="Double-click to reset to default"
                          onDoubleClick={() => updateFilter(f.key, f.default)}
                        >
                          {f.label}
                        </span>
                        <span className="text-[9px] text-white font-mono">
                          {(layer as any).filters?.[f.key] ?? f.default}
                          {f.key === 'hueRotate' ? '°' : f.key === 'blur' ? 'px' : '%'}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={f.min}
                        max={f.max}
                        value={(layer as any).filters?.[f.key] ?? f.default}
                        onChange={(e) => updateFilter(f.key, parseInt(e.target.value))}
                        className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Radius</span>
                  <input
                    type="number"
                    value={(layer as any).cornerRadius || 0}
                    onChange={(e) => handleUpdateLayer({ cornerRadius: parseInt(e.target.value) })}
                    className="w-12 bg-black/40 border border-white/10 rounded text-center text-xs text-white p-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1 mt-2">
                  {[
                    { label: 'TL', key: 'tl' },
                    { label: 'TR', key: 'tr' },
                    { label: 'BR', key: 'br' },
                    { label: 'BL', key: 'bl' },
                  ].map(({ label, key }) => (
                    <div key={key} className="flex items-center gap-1">
                      <span className="text-[8px] text-gray-500 w-4">{label}</span>
                      <input
                        type="number"
                        value={(layer as any).cornerRadiusPerCorner?.[key] ?? (layer as any).cornerRadius ?? 0}
                        onChange={(e) => {
                          const current = (layer as any).cornerRadiusPerCorner || { tl: 0, tr: 0, br: 0, bl: 0 };
                          handleUpdateLayer({ cornerRadiusPerCorner: { ...current, [key]: parseInt(e.target.value) } });
                        }}
                        className="w-full bg-black/40 border border-white/10 rounded text-[10px] text-white p-0.5"
                      />
                    </div>
                  ))}
                </div>
              </div>
              {/* Stroke Section */}
              <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 block">Stroke</span>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-gray-500 font-bold uppercase">Width</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      className="w-14 bg-black/40 border border-white/10 rounded text-center text-xs text-white p-1"
                      value={(layer as any).stroke?.width ?? 0}
                      onChange={(e) =>
                        handleUpdateLayer({
                          stroke: {
                            ...(layer as any).stroke,
                            width: Math.min(100, Math.max(0, parseInt(e.target.value || '0'))),
                            color: (layer as any).stroke?.color || '#ffffff',
                          },
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-gray-500 font-bold uppercase">Color</span>
                    <ColorPicker
                      small
                      value={(layer as any).stroke?.color || '#ffffff'}
                      onChange={(c) =>
                        handleUpdateLayer({
                          stroke: { ...(layer as any).stroke, color: c, width: (layer as any).stroke?.width || 1 },
                        })
                      }
                      documentColors={documentColors}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-gray-500 font-bold uppercase">Pattern</span>
                    <select
                      className="bg-black/40 border border-white/10 rounded text-xs text-white p-1"
                      value={(layer as any).strokeDasharray || ''}
                      onChange={(e) => handleUpdateLayer({ strokeDasharray: e.target.value || undefined })}
                    >
                      <option value="">Solid</option>
                      <option value="8 4">Dashed</option>
                      <option value="2 4">Dotted</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-gray-500 font-bold uppercase">Alignment</span>
                    <select
                      className="bg-black/40 border border-white/10 rounded text-xs text-white p-1"
                      value={(layer as any).stroke?.alignment || 'center'}
                      onChange={(e) =>
                        handleUpdateLayer({ stroke: { ...(layer as any).stroke, alignment: e.target.value as any } })
                      }
                    >
                      <option value="inside">Inside</option>
                      <option value="center">Center</option>
                      <option value="outside">Outside</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <select
                      className="bg-black/40 border border-white/10 rounded text-xs text-white p-1 flex-1"
                      value={(layer as any).stroke?.cap || 'round'}
                      onChange={(e) =>
                        handleUpdateLayer({ stroke: { ...(layer as any).stroke, cap: e.target.value as any } })
                      }
                    >
                      <option value="butt">Cap: Butt</option>
                      <option value="round">Cap: Round</option>
                      <option value="square">Cap: Square</option>
                    </select>
                    <select
                      className="bg-black/40 border border-white/10 rounded text-xs text-white p-1 flex-1"
                      value={(layer as any).stroke?.join || 'miter'}
                      onChange={(e) =>
                        handleUpdateLayer({ stroke: { ...(layer as any).stroke, join: e.target.value as any } })
                      }
                    >
                      <option value="miter">Join: Miter</option>
                      <option value="round">Join: Round</option>
                      <option value="bevel">Join: Bevel</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-gray-500 font-bold uppercase">Profile</span>
                    <select
                      className="bg-black/40 border border-white/10 rounded text-xs text-white p-1"
                      value={(layer as any).strokeProfile || 'uniform'}
                      onChange={(e) => handleUpdateLayer({ strokeProfile: e.target.value })}
                    >
                      {Array.from(strokeProfileStrategies.values()).map((strategy) => (
                        <option key={strategy.id} value={strategy.id}>
                          {strategy.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Path Effects */}
              <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 block">
                  Path Effects
                </span>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[9px] text-gray-500 font-bold uppercase">Roughen</label>
                    <input
                      type="range"
                      min="0"
                      max="20"
                      value={(layer as any).pathEffects?.roughen?.amount || 0}
                      onChange={(e) =>
                        handleUpdateLayer({
                          pathEffects: { ...(layer as any).pathEffects, roughen: { amount: parseInt(e.target.value) } },
                        })
                      }
                      className="w-32 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-[9px] text-gray-500 font-bold uppercase">Zig-Zag Amp</label>
                    <input
                      type="range"
                      min="0"
                      max="20"
                      value={(layer as any).pathEffects?.zigzag?.amplitude || 0}
                      onChange={(e) =>
                        handleUpdateLayer({
                          pathEffects: {
                            ...(layer as any).pathEffects,
                            zigzag: {
                              amplitude: parseInt(e.target.value),
                              frequency: (layer as any).pathEffects?.zigzag?.frequency || 6,
                            },
                          },
                        })
                      }
                      className="w-32 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-[9px] text-gray-500 font-bold uppercase">Zig-Zag Freq</label>
                    <input
                      type="range"
                      min="0"
                      max="20"
                      value={(layer as any).pathEffects?.zigzag?.frequency || 0}
                      onChange={(e) =>
                        handleUpdateLayer({
                          pathEffects: {
                            ...(layer as any).pathEffects,
                            zigzag: {
                              amplitude: (layer as any).pathEffects?.zigzag?.amplitude || 6,
                              frequency: parseInt(e.target.value),
                            },
                          },
                        })
                      }
                      className="w-32 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-[9px] text-gray-500 font-bold uppercase">Offset</label>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      value={(layer as any).pathEffects?.offset?.distance || 0}
                      onChange={(e) =>
                        handleUpdateLayer({
                          pathEffects: {
                            ...(layer as any).pathEffects,
                            offset: { distance: parseInt(e.target.value) },
                          },
                        })
                      }
                      className="w-32 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent"
                    />
                  </div>
                </div>
              </div>
            </div>
          </Dropdown>
        </div>

        {onConvertToPath && layer.type !== 'path' && (
          <IconButton onClick={() => onConvertToPath(layer.id)} title="Convert to Path">
            <Icons.ExternalLink className="w-3.5 h-3.5" />
          </IconButton>
        )}

        {/* Boolean Operations - Show when 2+ layers selected */}
        {selectedLayers.length >= 2 && (
          <div className="relative">
            <button
              ref={booleanOpsRef}
              onClick={() => setShowBooleanOps(!showBooleanOps)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${showBooleanOps ? 'bg-white border-white text-zinc-950 shadow-lg shadow-black/30' : 'bg-black/20 border-white/10 text-gray-300 hover:border-white/20 hover:bg-black/30'}`}
            >
              <Icons.Scissors className="w-3.5 h-3.5" /> Boolean
            </button>
            <Dropdown
              anchorRef={booleanOpsRef}
              isOpen={showBooleanOps}
              onClose={() => setShowBooleanOps(false)}
              align="left"
            >
              <div className="w-48 bg-surface-dark-3 rounded-xl shadow-2xl border border-white/10 p-2 animate-fadeIn">
                <div className="space-y-1">
                  <button
                    onClick={() => handleBooleanOp('union')}
                    className="w-full px-3 py-2 rounded-lg text-xs font-bold text-gray-300 hover:bg-white/10 hover:text-white transition-colors flex items-center gap-2"
                  >
                    <span className="text-brand-500">∪</span> Union
                  </button>
                  <button
                    onClick={() => handleBooleanOp('subtract')}
                    className="w-full px-3 py-2 rounded-lg text-xs font-bold text-gray-300 hover:bg-white/10 hover:text-white transition-colors flex items-center gap-2"
                  >
                    <span className="text-red-500">−</span> Subtract
                  </button>
                  <button
                    onClick={() => handleBooleanOp('intersect')}
                    className="w-full px-3 py-2 rounded-lg text-xs font-bold text-gray-300 hover:bg-white/10 hover:text-white transition-colors flex items-center gap-2"
                  >
                    <span className="text-green-500">∩</span> Intersect
                  </button>
                  <button
                    onClick={() => handleBooleanOp('exclude')}
                    className="w-full px-3 py-2 rounded-lg text-xs font-bold text-gray-300 hover:bg-white/10 hover:text-white transition-colors flex items-center gap-2"
                  >
                    <span className="text-yellow-500">⊕</span> Exclude
                  </button>
                </div>
                <div className="mt-2 px-3 py-1 text-[9px] text-gray-500">
                  First selected layer = base, second = operand
                </div>
              </div>
            </Dropdown>
          </div>
        )}
      </div>
    );
  }
);

ShapeTools.displayName = 'ShapeTools';
