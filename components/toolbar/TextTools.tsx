import React, { useRef } from 'react';
import { Icons } from '../../constants';
import { IconButton, Divider, CompactInput, NumberInput } from './ToolbarShared';
import { ColorPicker } from '../ColorPicker';
import { FontPicker } from '../FontPicker';
import { GlyphPalette } from '../GlyphPalette';
import { MaskTools } from './MaskTools';
import { Dropdown } from '../Dropdown';
import { QuickTextEffects } from './QuickTextEffects';
import { loadFont } from '../../services/FontLoader';
import { TextLayer } from '../../types';
import { computeAutoFitFontSize } from '../../utils/dynamicTextFit';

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
    const originalFontRef = React.useRef<string | null>(null);

    const handleHoverFont = (font: string | null) => {
      if (font) {
        if (!originalFontRef.current) {
          originalFontRef.current = layer.fontFamily;
        }
        loadFont(font);
        onUpdateTextLayer(layer.id, { fontFamily: font });
      } else if (originalFontRef.current) {
        onUpdateTextLayer(layer.id, { fontFamily: originalFontRef.current });
        originalFontRef.current = null;
      }
    };

    return (
      <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
        {/* Font & Color Segment */}
        <div className="flex items-center gap-1 bg-white/[0.03] p-0.5 rounded-lg border border-white/5">
          <div className="relative">
            <button
              ref={fontButtonRef}
              onClick={() => setShowFontPicker(!showFontPicker)}
              className="w-28 bg-black/20 border border-white/10 rounded px-2 py-1 text-xs text-white text-left flex justify-between items-center hover:border-brand-600/50 hover:bg-black/30 transition-all group"
              title="Font Family"
            >
              <span className="truncate mr-1.5 font-medium text-[11px]">{layer.fontFamily}</span>
              <Icons.ChevronDown className="w-3 h-3 text-gray-500 group-hover:text-brand-600 transition-colors shrink-0" />
            </button>
            <Dropdown
              anchorRef={fontButtonRef}
              isOpen={showFontPicker}
              onClose={() => setShowFontPicker(false)}
              align="left"
            >
              <div className="bg-surface-dark-3 border border-gray-700 rounded-xl shadow-2xl p-1 animate-fadeIn min-w-[280px] max-h-[70vh] overflow-y-auto custom-scrollbar">
                <FontPicker
                  currentFont={layer.fontFamily}
                  onSelectFont={(font: string) => {
                    loadFont(font);
                    originalFontRef.current = null;
                    onUpdateTextLayer(layer.id, { fontFamily: font });
                    setShowFontPicker(false);
                  }}
                  onHoverFont={handleHoverFont}
                  onClose={() => {
                    if (originalFontRef.current) {
                      onUpdateTextLayer(layer.id, { fontFamily: originalFontRef.current });
                      originalFontRef.current = null;
                    }
                    setShowFontPicker(false);
                  }}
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
          <div className="w-[1px] h-3 bg-white/10 mx-0.5" />
          <IconButton
            onClick={() => onUpdateTextLayer(layer.id, { textAlign: 'left' })}
            active={layer.textAlign === 'left'}
            title="Align Left"
          >
            <Icons.AlignLeft className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={() => onUpdateTextLayer(layer.id, { textAlign: 'center' })}
            active={layer.textAlign === 'center'}
            title="Align Center"
          >
            <Icons.AlignCenter className="w-3.5 h-3.5" />
          </IconButton>
          <IconButton
            onClick={() => onUpdateTextLayer(layer.id, { textAlign: 'right' })}
            active={layer.textAlign === 'right'}
            title="Align Right"
          >
            <Icons.AlignRight className="w-3.5 h-3.5" />
          </IconButton>
        </div>

        {/* Spacing & Typography Segment */}
        <div className="flex items-center gap-1 bg-white/[0.03] p-0.5 rounded-lg border border-white/5">
          <CompactInput
            label="AV"
            value={typeof layer.letterSpacing === 'number' && !isNaN(layer.letterSpacing) ? layer.letterSpacing : 0}
            onChange={(e: any) => {
              const val = typeof e === 'number' ? e : parseFloat(e?.target?.value);
              if (!isNaN(val)) {
                onUpdateTextLayer(layer.id, { letterSpacing: val });
              }
            }}
            step={1}
            width="w-7"
            title="Tracking"
          />
          <CompactInput
            label="LH"
            value={typeof layer.lineHeight === 'number' && !isNaN(layer.lineHeight) ? layer.lineHeight : 1.2}
            onChange={(e: any) => {
              const val = typeof e === 'number' ? e : parseFloat(e?.target?.value);
              if (!isNaN(val) && val > 0) {
                onUpdateTextLayer(layer.id, { lineHeight: Math.max(0.5, Math.min(5, val)) });
              }
            }}
            step={0.1}
            width="w-7"
            title="Line Height"
          />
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
            className={`px-2 py-1 rounded text-[10px] font-bold transition-colors whitespace-nowrap ${
              layer.autoFit ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'text-gray-300 hover:text-white hover:bg-white/10'
            }`}
            title="Dynamic Auto-Fit Text: automatically scales font size to fill the text box as you resize"
          >
            Auto-Fit
          </button>

          {/* Vertical Type Toggle */}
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
            className={`px-2 py-1 rounded text-[10px] font-bold transition-colors whitespace-nowrap ${
              layer.writingMode === 'vertical-rl'
                ? 'bg-[#FAFAFA] text-[#0A0A0C]'
                : 'text-gray-300 hover:text-white hover:bg-white/10'
            }`}
            title="Vertical Type Mode: switch between horizontal and vertical editorial column text"
          >
            {layer.writingMode === 'vertical-rl' ? 'Vertical' : 'Horiz'}
          </button>
        </div>

        <div className="relative">
          <IconButton
            ref={rewriteRef as React.RefObject<HTMLButtonElement>}
            onClick={() => onMagicWrite(layer.id)}
            title="Magic Write"
            className="text-brand-600 hover:text-[#9d4edd] hover:bg-brand-600/10"
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
          </IconButton>

          <Dropdown
            anchorRef={rewriteRef as React.RefObject<HTMLButtonElement>}
            isOpen={showRewriteTones}
            onClose={() => setShowRewriteTones(false)}
            align="center"
          >
            <div className="bg-surface-dark-3 border border-gray-700 rounded-xl shadow-2xl p-2 animate-fadeIn w-48 flex flex-col gap-1">
              <div className="px-2 py-1.5 border-b border-gray-700 mb-1">
                <span className="text-xs font-semibold text-gray-300 uppercase tracking-wider">Rewrite as...</span>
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
                  onClick={() =>
                    handleToneRewrite(
                      layer.id,
                      `Rewrite the following text to be ${tone.id}. Output only the rewritten text without any quotes or explanations.`
                    )
                  }
                  className="w-full text-left px-3 py-2 text-sm text-gray-200 hover:text-white hover:bg-brand-600 rounded-lg transition-colors flex items-center gap-2"
                >
                  {tone.icon && <tone.icon className="w-4 h-4 opacity-70" />}
                  {tone.label}
                </button>
              ))}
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
