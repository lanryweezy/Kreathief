import React, { useRef, useState } from 'react';
import { Icons } from '../../constants';
import { IconButton, Divider, CompactInput } from './ToolbarShared';
import { ColorPicker } from '../ColorPicker';
import { FontPicker, type SmartFontPairing } from '../FontPicker';
import { useStore } from '../../store/useStore';
import { MaskTools } from './MaskTools';
import { Dropdown } from '../Dropdown';
import { QuickTextEffects } from './QuickTextEffects';
import { loadFont } from '../../services/FontLoader';
import { TextLayer } from '../../types';
import { computeAutoFitFontSize } from '../../utils/dynamicTextFit';
import { convertTextLayerToVectorPath } from '../../utils/textToVectorPath';

interface TextToolsProps {
  layer: TextLayer;
  onUpdateTextLayer: (id: string, changes: any) => void;
  documentColors?: string[];
  onMagicWrite: (id: string) => void;
  showFontPicker: boolean;
  setShowFontPicker: (show: boolean) => void;
  fontSearch: string;
  setFontSearch: (search: string) => void;
  showRewriteTones: boolean;
  setShowRewriteTones: (show: boolean) => void;
  rewriteRef: React.RefObject<HTMLButtonElement>;
  handleToneRewrite: (id: string, instruction: string) => void;
  showTextEffects: boolean;
  setShowTextEffects: (show: boolean) => void;
  textEffectsRef: React.RefObject<HTMLButtonElement>;
  showGlyphs: boolean;
  setShowGlyphs: (show: boolean) => void;
}

export const TextTools = React.memo(
  ({
    layer,
    onUpdateTextLayer,
    documentColors,
    onMagicWrite,
    showFontPicker,
    setShowFontPicker,
    fontSearch,
    setFontSearch,
    showRewriteTones,
    setShowRewriteTones,
    rewriteRef,
    handleToneRewrite,
    showGlyphs,
    setShowGlyphs,
  }: Omit<TextToolsProps, 'fontPickerRef' | 'textEffectsRef' | 'showTextEffects' | 'setShowTextEffects'>) => {
    const fontButtonRef = useRef<HTMLButtonElement>(null);
    const spacingButtonRef = useRef<HTMLButtonElement>(null);
    const textPhotoMaskInputRef = useRef<HTMLInputElement>(null);
    const originalFontRef = React.useRef<string | null>(null);
    const [showSpacingMenu, setShowSpacingMenu] = useState(false);

    const handleHoverFont = (font: string | null) => {
      if (font) {
        if (!originalFontRef.current) {
          originalFontRef.current = layer.fontFamily;
        }
        void loadFont(font);
        onUpdateTextLayer(layer.id, { fontFamily: font });
      } else if (originalFontRef.current) {
        onUpdateTextLayer(layer.id, { fontFamily: originalFontRef.current });
        originalFontRef.current = null;
      }
    };

    const closeFontPickerSafely = () => {
      if (originalFontRef.current) {
        onUpdateTextLayer(layer.id, { fontFamily: originalFontRef.current });
        originalFontRef.current = null;
      }
      setShowFontPicker(false);
    };

    const handleApplyFontPairing = (pairing: SmartFontPairing) => {
      void loadFont(pairing.heading);
      void loadFont(pairing.body);
      originalFontRef.current = null;

      const st = useStore.getState();
      const board = st.artboards?.find((a) => a.id === st.activeArtboardId) || st.artboards?.[0];
      const textLayers = (board?.layers || []).filter((l) => l.type === 'text' && !l.locked) as TextLayer[];

      st.saveToHistory?.();
      // Apply heading font to selected text layer, and pair body font onto smaller body text layers
      const updates: Record<string, Partial<TextLayer>> = {
        [layer.id]: { fontFamily: pairing.heading },
      };
      const selectedSize = typeof layer.fontSize === 'number' ? layer.fontSize : 48;
      let bodyUpdated = 0;
      for (const tl of textLayers) {
        if (tl.id === layer.id) {
          continue;
        }
        const tlSize = typeof tl.fontSize === 'number' ? tl.fontSize : 20;
        if (tlSize < selectedSize * 0.85) {
          updates[tl.id] = { fontFamily: pairing.body };
          bodyUpdated++;
        }
      }
      if (bodyUpdated > 0 && st.updateLayers) {
        st.updateLayers(updates);
        st.addToast?.(
          `Applied ${pairing.name} (${pairing.heading} + ${pairing.body} on ${bodyUpdated} body layer${bodyUpdated === 1 ? '' : 's'})`,
          'success'
        );
      } else {
        onUpdateTextLayer(layer.id, { fontFamily: pairing.heading });
        st.addToast?.(`Applied ${pairing.name} heading font (${pairing.heading})`, 'success');
      }
      setShowFontPicker(false);
    };

    return (
      <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
        {/* Font & Color Segment */}
        <div className="flex items-center gap-1 bg-white/[0.03] p-0.5 rounded-lg border border-white/5">
          <div className="relative">
            <button
              ref={fontButtonRef}
              onClick={() => (showFontPicker ? closeFontPickerSafely() : setShowFontPicker(true))}
              className="w-24 bg-black/20 border border-white/10 rounded px-2 py-1 text-xs text-white text-left flex justify-between items-center hover:border-white/30 hover:bg-black/30 transition-all group"
              title={`Font Family: ${layer.fontFamily}`}
            >
              <span className="truncate mr-1 font-medium text-[11px]">{layer.fontFamily}</span>
              <Icons.ChevronDown className="w-3 h-3 text-zinc-400 group-hover:text-white transition-colors shrink-0" />
            </button>
            <Dropdown anchorRef={fontButtonRef} isOpen={showFontPicker} onClose={closeFontPickerSafely} align="left">
              <div className="min-w-[290px]">
                <FontPicker
                  currentFont={layer.fontFamily}
                  onSelectFont={(font: string) => {
                    void loadFont(font);
                    originalFontRef.current = null;
                    onUpdateTextLayer(layer.id, { fontFamily: font });
                    setShowFontPicker(false);
                  }}
                  onApplyPairing={handleApplyFontPairing}
                  onHoverFont={handleHoverFont}
                  onClose={closeFontPickerSafely}
                  search={fontSearch}
                  setSearch={setFontSearch}
                />
              </div>
            </Dropdown>
          </div>

          {/* Font Size Stepper */}
          <div className="flex items-center bg-black/20 border border-white/10 rounded overflow-hidden">
            <button
              onClick={() => {
                const current = typeof layer.fontSize === 'number' && !isNaN(layer.fontSize) ? layer.fontSize : 16;
                onUpdateTextLayer(layer.id, { fontSize: Math.max(6, Math.round(current - 1)) });
              }}
              className="px-1.5 py-1 text-gray-400 hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center text-xs font-bold shrink-0"
              title="Decrease Font Size"
            >
              -
            </button>
            <input
              type="text"
              inputMode="numeric"
              value={typeof layer.fontSize === 'number' && !isNaN(layer.fontSize) ? Math.round(layer.fontSize) : 16}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, '');
                if (raw) {
                  const val = parseInt(raw, 10);
                  if (!isNaN(val) && val > 0) {
                    onUpdateTextLayer(layer.id, { fontSize: Math.max(6, Math.min(3000, val)) });
                  }
                }
              }}
              onKeyDown={(e) => {
                const current = typeof layer.fontSize === 'number' && !isNaN(layer.fontSize) ? layer.fontSize : 16;
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  onUpdateTextLayer(layer.id, { fontSize: Math.min(3000, current + (e.shiftKey ? 10 : 1)) });
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  onUpdateTextLayer(layer.id, { fontSize: Math.max(6, current - (e.shiftKey ? 10 : 1)) });
                }
              }}
              className="w-8 text-center bg-transparent text-xs text-white font-mono outline-none border-x border-white/10 py-1"
              title="Font Size"
            />
            <button
              onClick={() => {
                const current = typeof layer.fontSize === 'number' && !isNaN(layer.fontSize) ? layer.fontSize : 16;
                onUpdateTextLayer(layer.id, { fontSize: Math.min(3000, Math.round(current + 1)) });
              }}
              className="px-1.5 py-1 text-gray-400 hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center text-xs font-bold shrink-0"
              title="Increase Font Size"
            >
              +
            </button>
          </div>
          <ColorPicker
            value={layer.color}
            onChange={(color, gradient) =>
              onUpdateTextLayer(layer.id, {
                color: gradient ? color : color,
                gradient: gradient || {
                  ...((layer as any).gradient || { type: 'linear', colors: [] }),
                  enabled: false,
                },
                // When a Surface Effect (Liquid Chrome, Gold, Bubble, Rhinestone, etc.) is active,
                // picking a solid color also tints the surface effect so the user has full color control.
                ...(!gradient && layer.surfaceEffect?.enabled && typeof color === 'string' && color.startsWith('#')
                  ? { surfaceEffect: { ...layer.surfaceEffect, tintColor: color } }
                  : {}),
                ...(!gradient &&
                layer.styleType === 'hollow' &&
                layer.color === 'transparent' &&
                typeof color === 'string' &&
                color.startsWith('#')
                  ? { textStroke: { width: layer.textStroke?.width || 1.5, color } }
                  : {}),
              })
            }
            documentColors={documentColors}
            small
          />
        </div>

        {/* Style & Alignment Segment */}
        <div className="flex items-center gap-0.5 bg-white/[0.03] p-0.5 rounded-lg border border-white/5">
          <IconButton
            onClick={() => onUpdateTextLayer(layer.id, { fontWeight: layer.fontWeight === 'bold' ? 'normal' : 'bold' })}
            active={layer.fontWeight === 'bold'}
            title="Bold"
          >
            <Icons.Bold className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={() =>
              onUpdateTextLayer(layer.id, { fontStyle: layer.fontStyle === 'italic' ? 'normal' : 'italic' })
            }
            active={layer.fontStyle === 'italic'}
            title="Italic"
          >
            <Icons.Italic className="w-3.5 h-3.5" />
          </IconButton>
          <div className="w-[1px] h-3.5 bg-white/10 mx-0.5" />
          {/* 1-Click Cycling Alignment Button (Left -> Center -> Right) to save 2 icon slots */}
          <IconButton
            onClick={() => {
              const order: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
              const idx = order.indexOf((layer.textAlign as 'left' | 'center' | 'right') || 'left');
              const next = order[(idx + 1) % order.length];
              onUpdateTextLayer(layer.id, { textAlign: next });
            }}
            title={`Alignment: ${layer.textAlign || 'left'} (click to cycle Left / Center / Right)`}
            aria-label={`Align text (${layer.textAlign || 'left'})`}
          >
            {layer.textAlign === 'center' ? (
              <Icons.AlignCenter className="w-3.5 h-3.5" />
            ) : layer.textAlign === 'right' ? (
              <Icons.AlignRight className="w-3.5 h-3.5" />
            ) : (
              <Icons.AlignLeft className="w-3.5 h-3.5" />
            )}
          </IconButton>
        </div>

        {/* Spacing, Auto-Fit & Direction Popover (replaces cryptic inline AV / LH / Horiz controls) */}
        <div className="relative">
          <IconButton
            ref={spacingButtonRef}
            onClick={() => setShowSpacingMenu((v) => !v)}
            active={showSpacingMenu || Boolean(layer.autoFit) || layer.writingMode === 'vertical-rl'}
            title="Spacing, Auto-Fit & Writing Direction"
            aria-label="Spacing, Auto-Fit and Writing Direction"
          >
            <Icons.LetterSpacing className="w-3.5 h-3.5" />
          </IconButton>
          <Dropdown
            anchorRef={spacingButtonRef}
            isOpen={showSpacingMenu}
            onClose={() => setShowSpacingMenu(false)}
            align="left"
          >
            <div className="w-60 bg-[#101013] border border-white/15 rounded-xl shadow-2xl p-3 space-y-3 backdrop-blur-xl animate-fadeIn">
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 block">
                Spacing &amp; Layout
              </span>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[9px] text-zinc-400 uppercase font-semibold block">Letter</span>
                  <CompactInput
                    label="px"
                    value={
                      typeof layer.letterSpacing === 'number' && !isNaN(layer.letterSpacing) ? layer.letterSpacing : 0
                    }
                    onChange={(e: any) => {
                      const val = typeof e === 'number' ? e : parseFloat(e?.target?.value);
                      if (!isNaN(val)) {
                        onUpdateTextLayer(layer.id, { letterSpacing: val });
                      }
                    }}
                    step={1}
                    width="w-full"
                    title="Letter Spacing"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] text-zinc-400 uppercase font-semibold block">Line</span>
                  <CompactInput
                    label="×"
                    value={typeof layer.lineHeight === 'number' && !isNaN(layer.lineHeight) ? layer.lineHeight : 1.2}
                    onChange={(e: any) => {
                      const val = typeof e === 'number' ? e : parseFloat(e?.target?.value);
                      if (!isNaN(val) && val > 0) {
                        onUpdateTextLayer(layer.id, { lineHeight: Math.max(0.5, Math.min(5, val)) });
                      }
                    }}
                    step={0.1}
                    width="w-full"
                    title="Line Height"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-white/10">
                <button
                  type="button"
                  data-testid="text-autofit-toggle"
                  onClick={() => {
                    const nextEnabled = !layer.autoFit;
                    if (nextEnabled) {
                      const fitted = computeAutoFitFontSize(layer.text || '', layer.width || 240, layer.height || 80, {
                        fontFamily: layer.fontFamily,
                        fontWeight: layer.fontWeight,
                        fontStyle: layer.fontStyle,
                        lineHeight: layer.lineHeight,
                        letterSpacing: layer.letterSpacing,
                      });
                      onUpdateTextLayer(layer.id, { autoFit: true, fontSize: fitted });
                    } else {
                      onUpdateTextLayer(layer.id, { autoFit: false });
                    }
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-colors ${
                    layer.autoFit
                      ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                      : 'bg-white/5 text-zinc-300 border-white/10 hover:text-white hover:bg-white/10'
                  }`}
                >
                  Auto-Fit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextMode = layer.writingMode === 'vertical-rl' ? 'horizontal-tb' : 'vertical-rl';
                    const currW = layer.width || 240;
                    const currH = layer.height || 80;
                    const shouldSwapBounds =
                      (nextMode === 'vertical-rl' && currW > currH * 1.2) ||
                      (nextMode === 'horizontal-tb' && currH > currW * 1.2);
                    onUpdateTextLayer(layer.id, {
                      writingMode: nextMode,
                      ...(shouldSwapBounds ? { width: Math.max(60, currH), height: Math.max(60, currW) } : {}),
                    });
                  }}
                  className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-colors ${
                    layer.writingMode === 'vertical-rl'
                      ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                      : 'bg-white/5 text-zinc-300 border-white/10 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {layer.writingMode === 'vertical-rl' ? 'Vertical' : 'Horizontal'}
                </button>
              </div>

              {/* Item 40: Variable Font Weight Slider (100 - 900) */}
              <div className="pt-2 border-t border-white/10 space-y-1">
                <div className="flex items-center justify-between text-[9.5px]">
                  <span className="font-bold uppercase tracking-wider text-zinc-400">Variable Weight</span>
                  <span className="font-mono text-zinc-200">
                    {layer.variableAxes?.wght || Number(layer.fontWeight) || 400}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="text-variable-weight-slider"
                  aria-label="Variable font weight"
                  min={100}
                  max={900}
                  step={50}
                  value={layer.variableAxes?.wght || Number(layer.fontWeight) || 400}
                  onChange={(e) => {
                    const wght = parseInt(e.target.value, 10);
                    onUpdateTextLayer(layer.id, {
                      fontWeight: String(wght),
                      variableAxes: { ...(layer.variableAxes || {}), wght },
                    });
                  }}
                  className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
                />
              </div>

              {/* Items 36 & 39: Non-Destructive Photo Text Mask + Convert Text to Vector Path */}
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <input
                  ref={textPhotoMaskInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) {
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      const src = String(reader.result || '');
                      if (!src) {
                        return;
                      }
                      const st = useStore.getState();
                      st.saveToHistory?.();
                      onUpdateTextLayer(layer.id, {
                        imageFill: { src, fit: 'cover', offsetX: 0, offsetY: 0, scale: 1, opacity: 1 },
                      });
                      st.setMaskCropLayerId?.(layer.id);
                      setShowSpacingMenu(false);
                      st.addToast?.('Clipped photo inside text — drag to pan & scroll to zoom.', 'success');
                    };
                    reader.readAsDataURL(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  data-testid="text-photo-mask-btn"
                  onClick={() => textPhotoMaskInputRef.current?.click()}
                  className="w-full py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Icons.Image className="w-3 h-3" />
                  <span>{layer.imageFill?.src ? 'Swap Photo Inside Text' : 'Clip Photo Inside Text'}</span>
                </button>
                <button
                  type="button"
                  data-testid="text-to-vector-path-btn"
                  onClick={() => {
                    const st = useStore.getState();
                    const activeBoard = st.artboards.find((a) => a.id === st.activeArtboardId) || st.artboards[0];
                    if (!activeBoard) {
                      return;
                    }
                    const vectorLayer = convertTextLayerToVectorPath(layer);
                    st.saveToHistory?.();
                    st.setArtboards(
                      st.artboards.map((board) =>
                        board.id === activeBoard.id
                          ? {
                              ...board,
                              layers: board.layers.map((l) => (l.id === layer.id ? vectorLayer : l)),
                            }
                          : board
                      )
                    );
                    st.selectLayer?.(vectorLayer.id);
                    setShowSpacingMenu(false);
                    st.addToast?.(
                      'Converted text to editable vector path (ready for Boolean Shape Builder).',
                      'success'
                    );
                  }}
                  className="w-full py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/12 border border-white/10 text-[10px] font-semibold text-zinc-200 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Icons.PenTool className="w-3 h-3" />
                  <span>Convert to Vector Path</span>
                </button>
              </div>
            </div>
          </Dropdown>
        </div>

        <div className="relative">
          <IconButton
            ref={rewriteRef as React.RefObject<HTMLButtonElement>}
            onClick={() => setShowRewriteTones(!showRewriteTones)}
            active={showRewriteTones}
            title="AI Rewrite & Copy Agent"
            aria-label="AI Rewrite"
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
          </IconButton>

          <Dropdown
            anchorRef={rewriteRef as React.RefObject<HTMLButtonElement>}
            isOpen={showRewriteTones}
            onClose={() => setShowRewriteTones(false)}
            align="center"
          >
            <div className="bg-[#101013] border border-white/15 rounded-xl shadow-2xl p-2 animate-fadeIn w-52 flex flex-col gap-0.5 backdrop-blur-xl">
              <div className="px-2 py-1 border-b border-white/10 mb-1">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">AI Rewrite</span>
              </div>
              {[
                { id: 'professional', label: 'Professional', icon: Icons.Briefcase },
                { id: 'casual', label: 'Casual', icon: Icons.MessageSquare },
                { id: 'enthusiastic', label: 'Enthusiastic', icon: Icons.Zap },
                { id: 'shorter', label: 'Make Shorter', icon: Icons.Minus },
                { id: 'longer', label: 'Make Longer', icon: Icons.Plus },
                { id: 'fix-grammar', label: 'Fix Grammar', icon: Icons.Check },
              ].map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() =>
                    handleToneRewrite(
                      layer.id,
                      `Rewrite the following text to be ${tone.id}. Output only the rewritten text without any quotes or explanations.`
                    )
                  }
                  className="w-full text-left px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/10 rounded-lg transition-colors flex items-center gap-2"
                >
                  {tone.icon && <tone.icon className="w-3.5 h-3.5 text-zinc-400" />}
                  {tone.label}
                </button>
              ))}
              <div className="pt-1.5 mt-1 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setShowRewriteTones(false);
                    onMagicWrite(layer.id);
                  }}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5"
                >
                  <Icons.Sparkles className="w-3 h-3" />
                  <span>Open Copy Agent</span>
                </button>
              </div>
            </div>
          </Dropdown>
        </div>
        <Divider />

        <QuickTextEffects layer={layer} onUpdateLayer={(id, changes) => onUpdateTextLayer(id, changes)} />

        <MaskTools
          layer={layer}
          onUpdateLayer={(changes: any) => onUpdateTextLayer(layer.id, changes)}
          isPro={true}
          onOpenPricing={() => {}}
          documentColors={documentColors}
        />
      </div>
    );
  }
);

TextTools.displayName = 'TextTools';
