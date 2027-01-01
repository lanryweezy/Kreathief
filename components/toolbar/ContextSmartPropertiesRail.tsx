import React, { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { selectedLayerSelector } from '../../store/selectors';
import type { ImageLayer, ShapeLayer, TextLayer } from '../../types';
import { parseEditableSvg, updateEditableSvg } from '../../utils/editableSvgElement';
import { MULTI_FORMAT_CAMPAIGN_PACK } from './CanvasTools';

interface ContextSmartPropertiesRailProps {
  onOpenNewCustomSize?: () => void;
}

const BLEND_MODES = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'soft-light', 'color-dodge'];

/**
 * Context-Smart Properties Rail (Item 13)
 * Surfaces only the essential top controls for the active selection (Text / Image / Shape / Artboard)
 * while cleanly collapsing advanced settings so beginners are never overwhelmed.
 */
export const ContextSmartPropertiesRail: React.FC<ContextSmartPropertiesRailProps> = React.memo(
  ({ onOpenNewCustomSize }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(false);

    useEffect(() => {
      const handleToggle = () => setIsOpen((prev) => !prev);
      const handleClose = () => setIsOpen(false);
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && isOpen) {
          setIsOpen(false);
        }
      };
      window.addEventListener('toggle-context-inspector', handleToggle);
      window.addEventListener('close-context-inspector', handleClose);
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('toggle-context-inspector', handleToggle);
        window.removeEventListener('close-context-inspector', handleClose);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }, [isOpen]);

    const selectedLayer = useStore(selectedLayerSelector);
    const {
      artboards,
      activeArtboardId,
      canvasBackgroundColor,
      setCanvasBackgroundColor,
      updateLayer,
      updateArtboard,
      onRmBg,
      onCrop,
    } = useStore(
      useShallow((s) => ({
        artboards: s.artboards,
        activeArtboardId: s.activeArtboardId,
        canvasBackgroundColor: s.canvasBackgroundColor,
        setCanvasBackgroundColor: s.setCanvasBackgroundColor,
        updateLayer: s.updateLayer,
        updateArtboard: s.updateArtboard,
        onRmBg: s.onRmBg,
        onCrop: s.onCrop,
      }))
    );

    const activeArtboard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];

    const objectContext: 'text' | 'image' | 'shape' | 'artboard' = !selectedLayer
      ? 'artboard'
      : selectedLayer.type === 'text'
        ? 'text'
        : selectedLayer.type === 'image'
          ? 'image'
          : 'shape';

    const svgInfo = React.useMemo(
      () => (selectedLayer?.type === 'image' ? parseEditableSvg((selectedLayer as ImageLayer).src) : null),
      [selectedLayer]
    );

    if (!isOpen) {
      return (
        <button
          type="button"
          data-testid="context-properties-rail-open-btn"
          onClick={() => setIsOpen(true)}
          title="Open Inspector Rail (Artboard & Layer Properties)"
          aria-label="Open Inspector Rail"
          className="hidden lg:flex items-center gap-1.5 fixed right-4 top-[116px] z-20 px-2.5 py-1.5 rounded-full smoked-glass text-[11px] font-semibold text-zinc-300 hover:text-white transition-colors shadow-lg cursor-pointer"
        >
          <Icons.Sliders className="w-3.5 h-3.5" />
          <span>Inspector</span>
        </button>
      );
    }

    const contextLabel =
      objectContext === 'text'
        ? 'Text Essentials'
        : objectContext === 'image'
          ? svgInfo?.isSvg
            ? 'Vector Badge'
            : 'Image Essentials'
          : objectContext === 'shape'
            ? 'Shape Essentials'
            : 'Artboard Essentials';

    return (
      <aside
        data-testid="context-properties-rail"
        aria-label="Context-Smart Properties Rail"
        className="hidden lg:flex flex-col w-64 shrink-0 bg-surface-dark-2/95 border-l border-white/10 z-30 overflow-hidden select-none"
      >
        <div className="h-11 px-3.5 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Icons.Sliders className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
            <span className="text-[11px] font-black uppercase tracking-wider text-white truncate">{contextLabel}</span>
          </div>
          <button
            type="button"
            data-testid="context-properties-rail-toggle"
            onClick={() => setIsOpen(false)}
            aria-label="Collapse Properties Rail"
            className="p-1 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
          >
            <Icons.X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-4">
          {/* ESSENTIALS SECTION */}
          {objectContext === 'text' &&
            selectedLayer &&
            (() => {
              const tl = selectedLayer as TextLayer;
              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-zinc-400 block mb-1">Size (px)</label>
                      <input
                        type="number"
                        min={8}
                        max={400}
                        value={Math.round(tl.fontSize || 32)}
                        onChange={(e) => updateLayer(tl.id, { fontSize: Math.max(8, Number(e.target.value) || 32) })}
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-zinc-400 block mb-1">Weight</label>
                      <select
                        value={String(tl.fontWeight || '700')}
                        onChange={(e) => updateLayer(tl.id, { fontWeight: e.target.value })}
                        className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white"
                      >
                        <option value="400">Regular</option>
                        <option value="600">SemiBold</option>
                        <option value="700">Bold</option>
                        <option value="800">ExtraBold</option>
                        <option value="900">Black</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-zinc-400 block mb-1.5">Color &amp; Effect Stops</label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                        <input
                          type="color"
                          value={
                            typeof tl.color === 'string' && tl.color.startsWith('#') ? tl.color.slice(0, 7) : '#ffffff'
                          }
                          onChange={(e) => updateLayer(tl.id, { color: e.target.value })}
                          className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                        />
                        <span className="text-[10px] text-zinc-200 font-semibold">Fill</span>
                      </label>
                      {(tl as any).gradient?.enabled && (
                        <>
                          <label className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                            <input
                              type="color"
                              value={(tl as any).gradient.startColor || '#facc15'}
                              onChange={(e) =>
                                updateLayer(tl.id, {
                                  gradient: { ...(tl as any).gradient, startColor: e.target.value },
                                } as any)
                              }
                              className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                            />
                            <span className="text-[10px] text-zinc-200">Start</span>
                          </label>
                          <label className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                            <input
                              type="color"
                              value={(tl as any).gradient.endColor || '#ec4899'}
                              onChange={(e) =>
                                updateLayer(tl.id, {
                                  gradient: { ...(tl as any).gradient, endColor: e.target.value },
                                } as any)
                              }
                              className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                            />
                            <span className="text-[10px] text-zinc-200">End</span>
                          </label>
                        </>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] text-zinc-400 block mb-1">Alignment</label>
                    <div className="grid grid-cols-3 gap-1">
                      {(['left', 'center', 'right'] as const).map((align) => (
                        <button
                          key={align}
                          type="button"
                          onClick={() => updateLayer(tl.id, { textAlign: align })}
                          className={`py-1.5 rounded-lg text-[10px] font-bold capitalize border cursor-pointer ${
                            (tl.textAlign || 'left') === align
                              ? 'bg-white text-black border-white'
                              : 'bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10'
                          }`}
                        >
                          {align}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

          {objectContext === 'image' &&
            selectedLayer &&
            (() => {
              const il = selectedLayer as ImageLayer;
              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRmBg(il.id)}
                      className="py-2 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold border border-white/15 cursor-pointer"
                    >
                      Remove BG
                    </button>
                    <button
                      type="button"
                      onClick={() => onCrop(il.id)}
                      className="py-2 px-2.5 rounded-lg bg-white/5 hover:bg-white/15 text-zinc-200 text-[11px] font-bold border border-white/10 cursor-pointer"
                    >
                      Crop Image
                    </button>
                  </div>

                  {svgInfo?.isSvg && svgInfo.paletteColors.length > 0 && (
                    <div className="space-y-1.5 p-2.5 rounded-xl bg-black/30 border border-white/10">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300 block">
                        Inline Badge Colors
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {svgInfo.paletteColors.slice(0, 8).map((hex) => (
                          <label
                            key={hex}
                            className="w-6 h-6 rounded-full border border-white/30 overflow-hidden cursor-pointer relative"
                            style={{ backgroundColor: hex }}
                            title={`Recolor ${hex}`}
                          >
                            <input
                              type="color"
                              value={hex}
                              onChange={(e) => {
                                const nextSrc = updateEditableSvg(il.src, {
                                  colorReplacements: { [hex]: e.target.value },
                                });
                                updateLayer(il.id, { src: nextSrc });
                              }}
                              className="opacity-0 absolute inset-0 cursor-pointer"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-zinc-400">Opacity</span>
                      <span className="font-mono text-white">{Math.round((il.opacity ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((il.opacity ?? 1) * 100)}
                      onChange={(e) => updateLayer(il.id, { opacity: Number(e.target.value) / 100 })}
                      className="w-full h-1 accent-white cursor-pointer"
                    />
                  </div>
                </div>
              );
            })()}

          {objectContext === 'shape' &&
            selectedLayer &&
            (() => {
              const sl = selectedLayer as ShapeLayer;
              return (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <label className="flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                      <input
                        type="color"
                        value={
                          typeof sl.color === 'string' && sl.color.startsWith('#') ? sl.color.slice(0, 7) : '#7c3aed'
                        }
                        onChange={(e) => updateLayer(sl.id, { color: e.target.value })}
                        className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                      />
                      <span className="text-[11px] font-semibold text-white">Fill Color</span>
                    </label>
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-zinc-400">Corner Radius</span>
                      <span className="font-mono text-white">{sl.cornerRadius || 0}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={160}
                      value={sl.cornerRadius || 0}
                      onChange={(e) => updateLayer(sl.id, { cornerRadius: Number(e.target.value) })}
                      className="w-full h-1 accent-white cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-zinc-400">Opacity</span>
                      <span className="font-mono text-white">{Math.round((sl.opacity ?? 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round((sl.opacity ?? 1) * 100)}
                      onChange={(e) => updateLayer(sl.id, { opacity: Number(e.target.value) / 100 })}
                      className="w-full h-1 accent-white cursor-pointer"
                    />
                  </div>
                </div>
              );
            })()}

          {objectContext === 'artboard' && activeArtboard && (
            <div className="space-y-3">
              <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 flex items-center justify-between text-[11px]">
                <span className="text-zinc-400">Dimensions</span>
                <span className="font-mono font-bold text-white">
                  {activeArtboard.width} x {activeArtboard.height} px
                </span>
              </div>

              <label className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-black/30 border border-white/10 cursor-pointer">
                <span className="text-[11px] font-semibold text-zinc-200">Artboard Background</span>
                <input
                  type="color"
                  value={
                    typeof (activeArtboard.backgroundColor || canvasBackgroundColor) === 'string' &&
                    (activeArtboard.backgroundColor || canvasBackgroundColor).startsWith('#')
                      ? (activeArtboard.backgroundColor || canvasBackgroundColor).slice(0, 7)
                      : '#ffffff'
                  }
                  onChange={(e) => setCanvasBackgroundColor(e.target.value)}
                  className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  const st = useStore.getState();
                  st.magicResizeAll(MULTI_FORMAT_CAMPAIGN_PACK);
                  st.addToast?.('Generated Multi-Format Pack (9:16 Reel + 16:9 YouTube + A4 Print)', 'success');
                }}
                className="w-full py-2 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-[11px] font-bold cursor-pointer"
              >
                1-Click Multi-Format Pack
              </button>

              {onOpenNewCustomSize && (
                <button
                  type="button"
                  onClick={onOpenNewCustomSize}
                  className="w-full py-2 px-3 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-zinc-200 text-[11px] font-bold cursor-pointer"
                >
                  New Custom Size Workspace
                </button>
              )}
            </div>
          )}

          {/* COLLAPSIBLE ADVANCED SECTION */}
          <div className="pt-2 border-t border-white/10">
            <button
              type="button"
              data-testid="context-rail-advanced-toggle"
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full flex items-center justify-between py-1.5 text-[10px] font-black uppercase tracking-wider text-zinc-400 hover:text-white cursor-pointer"
            >
              <span>Advanced Controls</span>
              <Icons.ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
            </button>

            {showAdvanced && selectedLayer && (
              <div className="mt-2.5 space-y-3">
                <div>
                  <label className="text-[10px] text-zinc-400 block mb-1">Blend Mode</label>
                  <select
                    value={selectedLayer.blendMode || 'normal'}
                    onChange={(e) => updateLayer(selectedLayer.id, { blendMode: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white capitalize"
                  >
                    {BLEND_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className="text-zinc-400">Rotation</span>
                    <span className="font-mono text-white">{Math.round(selectedLayer.rotation || 0)} deg</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={Math.round(selectedLayer.rotation || 0)}
                    onChange={(e) => updateLayer(selectedLayer.id, { rotation: Number(e.target.value) })}
                    className="w-full h-1 accent-white cursor-pointer"
                  />
                </div>
              </div>
            )}

            {showAdvanced && !selectedLayer && activeArtboard && (
              <div className="mt-2.5 space-y-2">
                <label className="text-[10px] text-zinc-400 block">Social Safe-Zone Guide</label>
                <div className="grid grid-cols-2 gap-1">
                  {(['none', 'tiktok', 'reels', 'shorts'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() =>
                        updateArtboard(activeArtboard.id, {
                          motionSettings: { ...(activeArtboard.motionSettings || {}), socialSafeZone: sz },
                        })
                      }
                      className={`py-1 rounded text-[10px] font-bold uppercase border cursor-pointer ${
                        (activeArtboard.motionSettings?.socialSafeZone || 'none') === sz
                          ? 'bg-white text-black border-white'
                          : 'bg-white/5 text-zinc-300 border-white/10'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  }
);

ContextSmartPropertiesRail.displayName = 'ContextSmartPropertiesRail';
