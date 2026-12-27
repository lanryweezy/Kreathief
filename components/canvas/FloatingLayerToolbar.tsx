import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { Layer, ImageLayer, TextLayer, NavTab } from '../../types';
import { GeometryOracle } from '../../utils/geometryOracle';
import { extractSvgTextToEditableLayers, parseEditableSvg, updateEditableSvg } from '../../utils/editableSvgElement';
import { isHollowSmartPhotoFrame, slotPhotoIntoHollowFrameLayers } from '../../utils/smartPhotoFrameSlots';

interface FloatingLayerToolbarProps {
  selectedLayerIds: string[];
  selectedLayers: Layer[];
  zoom: number;
  isInteracting?: boolean;
  artboardOffset?: { x: number; y: number };
}

/**
 * Non-intrusive floating contextual toolbar anchored directly above the active
 * selection. Includes an inline Obsidian & Chalk AI Quick-Edit popover for
 * instant layer-scoped agent instructions directly on the canvas.
 */
export const FloatingLayerToolbar: React.FC<FloatingLayerToolbarProps> = React.memo(
  ({ selectedLayerIds, selectedLayers, zoom, isInteracting = false, artboardOffset = { x: 0, y: 0 } }) => {
    const duplicateSelected = useStore((s) => s.duplicateSelected);
    const toggleLockSelected = useStore((s) => s.toggleLockSelected);
    const deleteSelected = useStore((s) => s.deleteSelected);
    const moveLayer = useStore((s) => s.moveLayer);
    const moveLayers = useStore((s) => s.moveLayers);
    const updateLayer = useStore((s) => s.updateLayer);
    const updateLayers = useStore((s) => s.updateLayers);
    const beginBatch = useStore((s) => s.beginBatch);
    const endBatch = useStore((s) => s.endBatch);
    const setShowAIOverlay = useStore((s) => s.setShowAIOverlay);
    const sendMessage = useStore((s) => s.sendMessage);
    const isAnalyzing = useStore((s) => s.isAnalyzing);
    const onRmBg = useStore((s) => s.onRmBg);
    const onUpscale = useStore((s) => s.onUpscale);
    const spatialPin = useStore((s) => s.spatialPin);

    const [showOpacity, setShowOpacity] = useState(false);
    const [showAIPopover, setShowAIPopover] = useState(false);
    const [showInlineSvgPopover, setShowInlineSvgPopover] = useState(false);
    const [aiPrompt, setAiPrompt] = useState('');
    const isOpacityBatchOpenRef = useRef(false);

    const finishOpacityBatch = useCallback(() => {
      if (isOpacityBatchOpenRef.current) {
        isOpacityBatchOpenRef.current = false;
        endBatch?.();
      }
    }, [endBatch]);

    const startOpacityBatch = useCallback(() => {
      if (!isOpacityBatchOpenRef.current) {
        isOpacityBatchOpenRef.current = true;
        beginBatch?.();
      }
    }, [beginBatch]);

    // Close popovers & commit any in-flight slider batch if an interaction begins
    useEffect(() => {
      if (isInteracting) {
        setShowOpacity(false);
        setShowAIPopover(false);
        setShowInlineSvgPopover(false);
        finishOpacityBatch();
      }
    }, [isInteracting, finishOpacityBatch]);

    useEffect(() => {
      if (!showAIPopover) {
        return;
      }
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setShowAIPopover(false);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [showAIPopover]);

    // Global safety net so releasing the mouse outside the slider always closes the Undo batch
    useEffect(() => {
      const handleGlobalUp = () => finishOpacityBatch();
      window.addEventListener('pointerup', handleGlobalUp);
      window.addEventListener('mouseup', handleGlobalUp);
      return () => {
        window.removeEventListener('pointerup', handleGlobalUp);
        window.removeEventListener('mouseup', handleGlobalUp);
        finishOpacityBatch();
      };
    }, [finishOpacityBatch]);

    const applyOpacityToSelection = useCallback(
      (val: number) => {
        const clamped = Math.max(0, Math.min(1, val));
        const openedInline = !isOpacityBatchOpenRef.current;
        if (openedInline) {
          beginBatch?.();
        }
        if (typeof updateLayers === 'function' && selectedLayerIds.length > 1) {
          const patch: Record<string, Partial<Layer>> = {};
          for (const id of selectedLayerIds) {
            patch[id] = { opacity: clamped };
          }
          updateLayers(patch);
        } else {
          for (const id of selectedLayerIds) {
            updateLayer(id, { opacity: clamped });
          }
        }
        if (openedInline) {
          endBatch?.();
        }
      },
      [selectedLayerIds, updateLayer, updateLayers, beginBatch, endBatch]
    );

    const handleZOrder = useCallback(
      (direction: 'forward' | 'backward') => {
        if (!selectedLayerIds || selectedLayerIds.length === 0) {
          return;
        }
        if (selectedLayerIds.length === 1) {
          moveLayer(selectedLayerIds[0]!, direction);
          return;
        }
        if (typeof moveLayers === 'function') {
          moveLayers(selectedLayerIds, direction);
          return;
        }
        beginBatch?.();
        const ordered = direction === 'forward' ? [...selectedLayerIds].reverse() : selectedLayerIds;
        for (const id of ordered) {
          moveLayer(id, direction);
        }
        endBatch?.();
      },
      [selectedLayerIds, moveLayer, moveLayers, beginBatch, endBatch]
    );

    const primary = selectedLayers[0];
    const inlineSvgInfo = useMemo(
      () =>
        selectedLayers.length === 1 && primary?.type === 'image' ? parseEditableSvg((primary as ImageLayer).src) : null,
      [selectedLayers.length, primary]
    );

    const quickAiChips = useMemo(() => {
      if (!primary) {
        return [];
      }
      if (primary.type === 'text') {
        return [
          {
            label: 'Punchier Copy',
            action: () => void sendMessage('Rewrite this selected text to be punchier and higher impact'),
          },
          {
            label: 'Fix Contrast',
            action: () => void sendMessage('Audit and fix the contrast of this selected text against its backdrop'),
          },
          { label: 'Match Brand', action: () => void sendMessage('Apply brand kit to the canvas') },
          { label: 'Larger + Bold', action: () => void sendMessage('Make text bigger and make it bold') },
        ];
      }
      if (primary.type === 'image') {
        return [
          { label: 'Remove BG', action: () => void onRmBg(primary.id) },
          { label: 'Upscale 2x', action: () => void onUpscale(primary.id) },
          { label: 'Explode Layers', action: () => void sendMessage('Explode this image into editable layers') },
          {
            label: 'Pin Product',
            action: () => {
              (useStore.getState() as any).pinSelectedLayerAsProduct?.();
            },
          },
        ];
      }
      return [
        { label: 'Match Brand', action: () => void sendMessage('Apply brand kit to the canvas') },
        { label: 'Center', action: () => void sendMessage('Center on canvas') },
        { label: 'Soften Corners', action: () => void sendMessage('Round corners to 24px') },
        { label: 'Add Shadow', action: () => void sendMessage('Add drop shadow to selected layer') },
      ];
    }, [primary, sendMessage, onRmBg, onUpscale]);

    const handleQuickPromptSubmit = useCallback(
      (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = aiPrompt.trim();
        if (!trimmed || isAnalyzing) {
          return;
        }
        setAiPrompt('');
        setShowAIPopover(false);
        void sendMessage(trimmed);
      },
      [aiPrompt, isAnalyzing, sendMessage]
    );

    if (!selectedLayerIds || selectedLayerIds.length === 0 || selectedLayers.length === 0 || Boolean(spatialPin)) {
      return null;
    }

    const bounds = GeometryOracle.getGroupBounds(selectedLayers);
    const isLocked = selectedLayers.every((l) => Boolean(l.locked));
    const currentOpacity = Math.round(((primary?.opacity ?? 1) as number) * 100);
    const safeZoom = Math.max(0.2, zoom || 1);
    const isSingleUnlockedText = selectedLayerIds.length === 1 && primary?.type === 'text' && !isLocked;
    const offsetAbove = selectedLayerIds.length > 1 ? 86 : isSingleUnlockedText ? 84 : 48;
    const top = artboardOffset.y + bounds.y - offsetAbove / safeZoom;
    const left = artboardOffset.x + bounds.x + bounds.width / 2;

    const stop = (e: React.SyntheticEvent) => {
      e.stopPropagation();
    };

    return (
      <div
        data-testid="floating-layer-toolbar"
        data-interacting={isInteracting ? 'true' : 'false'}
        aria-hidden={isInteracting || undefined}
        onPointerDown={stop}
        onMouseDown={stop}
        onClick={stop}
        className={`absolute z-floating flex items-center gap-0.5 bg-[#101013]/95 backdrop-blur-xl border border-white/15 rounded-xl px-1.5 py-1 shadow-[0_14px_40px_rgba(0,0,0,0.6)] transition-opacity duration-150 ${
          isInteracting ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
        }`}
        style={{
          left,
          top,
          transform: `translateX(-50%) scale(${1 / safeZoom})`,
          transformOrigin: 'top center',
        }}
      >
        <ToolbarBtn
          testId="flt-duplicate"
          label="Duplicate layer"
          onClick={() => duplicateSelected()}
          icon={<Icons.Copy className="w-3.5 h-3.5" />}
        />
        <ToolbarBtn
          testId="flt-lock"
          label={isLocked ? 'Unlock layer' : 'Lock layer'}
          active={isLocked}
          onClick={() => toggleLockSelected()}
          icon={isLocked ? <Icons.Lock className="w-3.5 h-3.5" /> : <Icons.Unlock className="w-3.5 h-3.5" />}
        />
        <div className="relative">
          <ToolbarBtn
            testId="flt-opacity"
            label="Layer opacity"
            active={showOpacity}
            onClick={() => {
              setShowAIPopover(false);
              setShowOpacity((v) => !v);
            }}
            icon={<Icons.Sliders className="w-3.5 h-3.5" />}
          />
          {showOpacity && !isInteracting && (
            <div
              data-testid="flt-opacity-popover"
              className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-40 p-2.5 rounded-xl bg-[#101013] border border-white/15 shadow-[0_16px_44px_rgba(0,0,0,0.7)] flex items-center gap-2"
            >
              <input
                type="range"
                data-testid="flt-opacity-slider"
                min={0}
                max={100}
                value={currentOpacity}
                aria-label="Selection opacity"
                onPointerDown={startOpacityBatch}
                onMouseDown={startOpacityBatch}
                onPointerUp={finishOpacityBatch}
                onMouseUp={finishOpacityBatch}
                onBlur={finishOpacityBatch}
                onChange={(e) => {
                  const val = Number(e.target.value) / 100;
                  applyOpacityToSelection(val);
                }}
                className="flex-1 accent-white"
              />
              <span className="text-micro font-mono text-zinc-300 w-8 text-right">{currentOpacity}%</span>
            </div>
          )}
        </div>
        {/* Vector Anchor & Bezier Node Editing Button for Pen Tool paths & geometric shapes */}
        {selectedLayers.length === 1 &&
          primary &&
          primary.type !== 'text' &&
          primary.type !== 'image' &&
          primary.type !== 'adjustment' &&
          !primary.isGroup && (
            <>
              <button
                type="button"
                data-testid="flt-edit-vector-nodes-btn"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent('open-vector-node-editor', { detail: { layerId: primary.id } }))
                }
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.14] text-zinc-100 text-[10px] font-medium transition-colors cursor-pointer"
                title="Edit vector anchor points and Bezier curve handles on canvas"
              >
                <Icons.Pen className="w-3 h-3" />
                <span>Edit Nodes</span>
              </button>
              <div className="w-px h-4 bg-white/10" />
            </>
          )}
        {/* Smart Photo Mask Slot Upload Trigger for Hollow 3D Frames (Item 20) */}
        {selectedLayers.length === 1 && primary?.type === 'image' && isHollowSmartPhotoFrame(primary) && (
          <>
            <label
              data-testid="flt-smart-frame-upload-btn"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.14] text-zinc-100 text-[10px] font-medium transition-colors cursor-pointer"
              title="Drop or pick a portrait photo to auto-clip inside this hollow 3D frame"
            >
              <Icons.Image className="w-3 h-3" />
              <span>Photo in Frame</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) {
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    const src = ev.target?.result as string;
                    if (!src) {
                      return;
                    }
                    const st = useStore.getState();
                    const ownerArtboard = st.artboards.find((ab) => (ab.layers || []).some((l) => l.id === primary.id));
                    if (!ownerArtboard) {
                      return;
                    }
                    const slotted = slotPhotoIntoHollowFrameLayers(
                      ownerArtboard.layers,
                      primary.id,
                      src,
                      file.name.replace(/\.[^.]+$/, '')
                    );
                    if (slotted) {
                      st.saveToHistory?.();
                      useStore.setState((state) => ({
                        artboards: state.artboards.map((ab) =>
                          ab.id === ownerArtboard.id ? { ...ab, layers: slotted.nextLayers } : ab
                        ),
                        selectedLayerIds: [slotted.photoLayer.id],
                      }));
                      st.addToast?.('Portrait auto-clipped inside 3D frame! Double-click to pan or zoom.', 'success');
                    }
                  };
                  reader.readAsDataURL(file);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              data-testid="flt-smart-frame-talking-pip-btn"
              onClick={() => {
                const st = useStore.getState();
                st.setSelectedLayerIds?.([]);
                st.setActiveTab?.(NavTab.MOTION);
                setTimeout(() => {
                  window.dispatchEvent(new CustomEvent('focus-talking-presenter', { detail: { frameId: primary.id } }));
                }, 60);
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.14] text-zinc-100 text-[10px] font-medium transition-colors cursor-pointer"
              title="Generate an AI Talking Presenter video auto-clipped inside this hollow 3D frame"
            >
              <Icons.Film className="w-3 h-3" />
              <span>Talking PiP</span>
            </button>
            <div className="w-px h-4 bg-white/10" />
          </>
        )}
        {/* Direct Inline SVG Word & Color-Stop Editing + Text Effect Color Stops (Item 14) */}
        {selectedLayers.length === 1 && primary?.type === 'image' && inlineSvgInfo?.isSvg && (
          <>
            <div className="flex items-center gap-1 px-1" data-testid="flt-svg-inline-colors">
              {inlineSvgInfo.paletteColors.slice(0, 4).map((hex) => (
                <label
                  key={hex}
                  className="w-4 h-4 rounded-full border border-white/40 cursor-pointer relative overflow-hidden hover:scale-110 transition-transform"
                  style={{ backgroundColor: hex }}
                  title={`Click to recolor ${hex} directly on canvas`}
                >
                  <input
                    type="color"
                    aria-label={`Recolor SVG swatch ${hex}`}
                    value={hex}
                    onChange={(e) => {
                      const nextSrc = updateEditableSvg((primary as ImageLayer).src, {
                        colorReplacements: { [hex]: e.target.value },
                      });
                      updateLayer(primary.id, { src: nextSrc });
                    }}
                    className="opacity-0 absolute inset-0 cursor-pointer"
                  />
                </label>
              ))}
              {inlineSvgInfo.textSlots.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    data-testid="flt-svg-inline-words-btn"
                    onClick={() => {
                      setShowOpacity(false);
                      setShowAIPopover(false);
                      setShowInlineSvgPopover((v) => !v);
                    }}
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                      showInlineSvgPopover
                        ? 'bg-white text-black border-white'
                        : 'bg-white/10 hover:bg-white/20 text-zinc-100 border-white/15'
                    }`}
                    title="Edit embedded badge words and colors directly on canvas"
                  >
                    Words ({inlineSvgInfo.textSlots.length})
                  </button>

                  {showInlineSvgPopover && !isInteracting && (
                    <div
                      data-testid="flt-svg-inline-words-popover"
                      className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 w-72 p-3 rounded-2xl bg-[#101013]/95 backdrop-blur-2xl border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.75)] space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                          Inline Badge Words
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const extracted = extractSvgTextToEditableLayers(primary as ImageLayer);
                            if (extracted) {
                              const st = useStore.getState();
                              st.saveToHistory?.();
                              updateLayer(primary.id, { src: extracted.cleanedArtworkSrc });
                              st.addLayers(extracted.textLayers);
                              if (extracted.textLayers[0]) {
                                st.setSelectedLayerIds([extracted.textLayers[0].id]);
                              }
                              setShowInlineSvgPopover(false);
                            }
                          }}
                          className="text-[9px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                        >
                          Split to Layers
                        </button>
                      </div>
                      <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar pr-0.5">
                        {inlineSvgInfo.textSlots.map((slot) => (
                          <div key={slot.index} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={slot.text}
                              aria-label={`Edit badge word ${slot.index + 1}`}
                              onChange={(e) => {
                                const nextSrc = updateEditableSvg((primary as ImageLayer).src, {
                                  textUpdates: { [slot.index]: e.target.value },
                                });
                                updateLayer(primary.id, { src: nextSrc });
                              }}
                              className="flex-1 min-w-0 bg-black/50 border border-white/15 focus:border-white/40 rounded-lg px-2 py-1 text-[11px] text-white outline-none"
                            />
                            <input
                              type="color"
                              aria-label={`Color for badge word ${slot.index + 1}`}
                              value={slot.fill && slot.fill.startsWith('#') ? slot.fill.slice(0, 7) : '#ffffff'}
                              onChange={(e) => {
                                const nextSrc = updateEditableSvg((primary as ImageLayer).src, {
                                  textColorUpdates: { [slot.index]: e.target.value },
                                });
                                updateLayer(primary.id, { src: nextSrc });
                              }}
                              className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer shrink-0"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="w-px h-4 bg-white/10 mx-0.5" />
          </>
        )}

        {selectedLayers.length === 1 &&
          primary?.type === 'text' &&
          (() => {
            const tl = primary as TextLayer & { gradient?: any; textStroke?: any; neonGlow?: any };
            const hasGrad = Boolean(tl.gradient?.enabled);
            const hasStroke = Boolean(tl.textStroke?.width && tl.textStroke.width > 0);
            const hasGlow = Boolean(tl.neonGlow?.enabled);
            if (!hasGrad && !hasStroke && !hasGlow) {
              return null;
            }
            return (
              <>
                <div className="flex items-center gap-1 px-1" data-testid="flt-text-effect-stops">
                  {hasGrad && (
                    <>
                      <label
                        className="w-4 h-4 rounded-full border border-white/40 cursor-pointer relative overflow-hidden"
                        style={{ backgroundColor: tl.gradient.startColor || '#facc15' }}
                        title="Recolor gradient start stop"
                      >
                        <input
                          type="color"
                          aria-label="Gradient start stop"
                          value={tl.gradient.startColor || '#facc15'}
                          onChange={(e) =>
                            updateLayer(tl.id, { gradient: { ...tl.gradient, startColor: e.target.value } } as any)
                          }
                          className="opacity-0 absolute inset-0 cursor-pointer"
                        />
                      </label>
                      <label
                        className="w-4 h-4 rounded-full border border-white/40 cursor-pointer relative overflow-hidden"
                        style={{ backgroundColor: tl.gradient.endColor || '#ec4899' }}
                        title="Recolor gradient end stop"
                      >
                        <input
                          type="color"
                          aria-label="Gradient end stop"
                          value={tl.gradient.endColor || '#ec4899'}
                          onChange={(e) =>
                            updateLayer(tl.id, { gradient: { ...tl.gradient, endColor: e.target.value } } as any)
                          }
                          className="opacity-0 absolute inset-0 cursor-pointer"
                        />
                      </label>
                    </>
                  )}
                  {hasStroke && (
                    <label
                      className="w-4 h-4 rounded-full border-2 border-white/60 cursor-pointer relative overflow-hidden"
                      style={{ backgroundColor: tl.textStroke.color || '#000000' }}
                      title="Recolor text stroke"
                    >
                      <input
                        type="color"
                        aria-label="Text stroke color"
                        value={tl.textStroke.color || '#000000'}
                        onChange={(e) =>
                          updateLayer(tl.id, { textStroke: { ...tl.textStroke, color: e.target.value } } as any)
                        }
                        className="opacity-0 absolute inset-0 cursor-pointer"
                      />
                    </label>
                  )}
                  {hasGlow && (
                    <label
                      className="w-4 h-4 rounded-full border border-cyan-300 cursor-pointer relative overflow-hidden"
                      style={{ backgroundColor: tl.neonGlow.color || '#00ffff' }}
                      title="Recolor neon glow"
                    >
                      <input
                        type="color"
                        aria-label="Neon glow color"
                        value={tl.neonGlow.color || '#00ffff'}
                        onChange={(e) =>
                          updateLayer(tl.id, { neonGlow: { ...tl.neonGlow, color: e.target.value } } as any)
                        }
                        className="opacity-0 absolute inset-0 cursor-pointer"
                      />
                    </label>
                  )}
                </div>
                <div className="w-px h-4 bg-white/10 mx-0.5" />
              </>
            );
          })()}

        <ToolbarBtn
          testId="flt-bring-forward"
          label="Bring forward"
          onClick={() => handleZOrder('forward')}
          icon={<Icons.ArrowUp className="w-3.5 h-3.5" />}
        />
        <ToolbarBtn
          testId="flt-send-backward"
          label="Send backward"
          onClick={() => handleZOrder('backward')}
          icon={<Icons.ArrowDown className="w-3.5 h-3.5" />}
        />
        <div className="w-px h-4 bg-white/10 mx-0.5" />
        <div className="relative">
          <button
            type="button"
            data-testid="flt-ai-action"
            onClick={() => {
              setShowOpacity(false);
              setShowAIPopover((v) => !v);
            }}
            aria-label="Open AI quick actions for selection"
            aria-expanded={showAIPopover}
            title="AI Quick Edit"
            className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition-colors ${
              showAIPopover
                ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                : 'bg-white/12 hover:bg-white/20 border-white/20 text-white'
            }`}
          >
            <Icons.Sparkles className="w-3 h-3" />
            <span>AI</span>
          </button>

          {showAIPopover && !isInteracting && (
            <div
              data-testid="flt-ai-popover"
              className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 w-72 p-3 rounded-2xl bg-[#101013]/95 backdrop-blur-2xl border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.75)] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-300 truncate">
                  Edit{' '}
                  {selectedLayers.length === 1 ? primary?.name || primary?.type : `${selectedLayers.length} layers`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowAIPopover(false);
                    setShowAIOverlay(true, 'assistant');
                  }}
                  className="text-[10px] font-medium text-zinc-400 hover:text-white transition-colors shrink-0"
                >
                  Full Agent
                </button>
              </div>

              <div className="flex flex-wrap gap-1">
                {quickAiChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setShowAIPopover(false);
                      chip.action();
                    }}
                    className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[10px] font-medium text-zinc-200 hover:text-white transition-colors disabled:opacity-40"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleQuickPromptSubmit} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Tell AI what to change..."
                  disabled={isAnalyzing}
                  autoFocus
                  className="flex-1 min-w-0 bg-[#0A0A0C] border border-white/15 focus:border-white/40 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isAnalyzing || !aiPrompt.trim()}
                  aria-label="Run AI quick edit"
                  className="px-2.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-semibold disabled:opacity-35 transition-colors shrink-0"
                >
                  Run
                </button>
              </form>
            </div>
          )}
        </div>
        <ToolbarBtn
          testId="flt-delete"
          label="Delete layer"
          danger
          onClick={() => deleteSelected()}
          icon={<Icons.Trash2 className="w-3.5 h-3.5" />}
        />
      </div>
    );
  }
);

FloatingLayerToolbar.displayName = 'FloatingLayerToolbar';

const ToolbarBtn: React.FC<{
  testId: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
}> = ({ testId, label, icon, onClick, active, danger }) => (
  <button
    type="button"
    data-testid={testId}
    aria-label={label}
    title={label}
    onClick={onClick}
    className={`p-1.5 rounded-lg transition-colors ${
      danger
        ? 'text-zinc-300 hover:text-red-300 hover:bg-red-500/15'
        : active
          ? 'bg-white/15 text-white'
          : 'text-zinc-300 hover:text-white hover:bg-white/10'
    }`}
  >
    {icon}
  </button>
);
