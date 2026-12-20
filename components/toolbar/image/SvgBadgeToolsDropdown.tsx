import React, { useRef } from 'react';
import { Icons } from '../../../constants';
import { Dropdown } from '../../Dropdown';
import { useStore } from '../../../store/useStore';
import type { ImageLayer } from '../../../types';
import { extractSvgTextToEditableLayers, parseEditableSvg, updateEditableSvg } from '../../../utils/editableSvgElement';

interface SvgBadgeToolsDropdownProps {
  layer: ImageLayer;
  handleUpdateLayer: (changes: any) => void;
  pillBase: string;
  pillActive: string;
  pillIdle: string;
}

/**
 * Isolated memoized SVG Badge Word & Vector Palette Editor dropdown extracted from ImageTools.tsx.
 */
export const SvgBadgeToolsDropdown: React.FC<SvgBadgeToolsDropdownProps> = React.memo(
  ({ layer, handleUpdateLayer, pillBase, pillActive, pillIdle }) => {
    const svgTextButtonRef = useRef<HTMLButtonElement>(null);
    const [showSvgTextMenu, setShowSvgTextMenu] = React.useState(false);
    const svgColorButtonRef = useRef<HTMLButtonElement>(null);
    const [showSvgColorMenu, setShowSvgColorMenu] = React.useState(false);

    const editableSvg = React.useMemo(() => parseEditableSvg(layer.src), [layer.src]);

    React.useEffect(() => {
      const onOpenSvgText = (ev: Event) => {
        const detail = (ev as CustomEvent<{ layerId?: string }>).detail;
        if (detail?.layerId === layer.id && editableSvg.isSvg && editableSvg.textSlots.length > 0) {
          setShowSvgTextMenu(true);
        }
      };
      window.addEventListener('open-svg-text-editor', onOpenSvgText);
      return () => window.removeEventListener('open-svg-text-editor', onOpenSvgText);
    }, [layer.id, editableSvg.isSvg, editableSvg.textSlots.length]);

    const handleConvertSvgTextToLayers = () => {
      const extracted = extractSvgTextToEditableLayers(layer);
      if (!extracted) {
        return;
      }
      const store = useStore.getState();
      store.saveToHistory?.();
      handleUpdateLayer({ src: extracted.cleanedArtworkSrc });
      store.addLayers(extracted.textLayers);
      if (extracted.textLayers[0]) {
        store.setSelectedLayerIds([extracted.textLayers[0].id]);
      }
      setShowSvgTextMenu(false);
      store.addToast?.(
        `Converted ${extracted.textLayers.length} word element(s) into live editable text layers.`,
        'success'
      );
    };

    if (!editableSvg.isSvg) {
      return null;
    }

    return (
      <>
        {editableSvg.textSlots.length > 0 && (
          <div className="relative">
            <button
              ref={svgTextButtonRef}
              type="button"
              data-testid="svg-edit-text-btn"
              onClick={() => {
                setShowSvgTextMenu((prev) => !prev);
                setShowSvgColorMenu(false);
              }}
              title="Edit words and text colors inside this SVG element, or convert them into independent text layers"
              className={`${pillBase} ${showSvgTextMenu ? pillActive : 'bg-white text-[#0A0A0C] border-white hover:bg-zinc-200 shadow-sm'}`}
            >
              <Icons.Type className="w-3.5 h-3.5" />
              <span>Edit Text ({editableSvg.textSlots.length})</span>
            </button>
            <Dropdown
              anchorRef={svgTextButtonRef}
              isOpen={showSvgTextMenu}
              onClose={() => setShowSvgTextMenu(false)}
              align="left"
            >
              <div className="w-80 bg-[#101013] rounded-xl shadow-2xl border border-white/15 p-3.5 animate-fadeIn backdrop-blur-xl space-y-3 max-h-[65vh] overflow-y-auto custom-scrollbar">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <div>
                    <span className="text-[11px] font-bold text-white uppercase tracking-wider block">
                      Edit Element Text
                    </span>
                    <span className="text-[9px] text-zinc-400">
                      Edit words &amp; colors directly or split into live text layers
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {editableSvg.textSlots.map((slot) => (
                    <div key={slot.index} className="space-y-1">
                      <div className="flex items-center justify-between text-[9px] text-zinc-400 font-bold uppercase tracking-wider">
                        <span>
                          Word {slot.index + 1}
                          {slot.isTextPath ? ' (Curved)' : ''}
                        </span>
                        <span className="font-mono text-zinc-500">{slot.fill.toUpperCase()}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          data-testid={`svg-text-slot-input-${slot.index}`}
                          value={slot.text}
                          onChange={(e) => {
                            const nextSrc = updateEditableSvg(layer.src, {
                              textUpdates: { [slot.index]: e.target.value },
                            });
                            handleUpdateLayer({ src: nextSrc });
                          }}
                          className="flex-1 min-w-0 bg-black/40 border border-white/15 focus:border-white/40 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                        />
                        <input
                          type="color"
                          aria-label={`Color for word ${slot.index + 1}`}
                          data-testid={`svg-text-slot-color-${slot.index}`}
                          value={slot.fill}
                          onChange={(e) => {
                            const nextSrc = updateEditableSvg(layer.src, {
                              textColorUpdates: { [slot.index]: e.target.value },
                            });
                            handleUpdateLayer({ src: nextSrc });
                          }}
                          className="w-8 h-8 rounded-lg border border-white/20 bg-transparent cursor-pointer shrink-0"
                          title="Change word color"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-white/10">
                  <button
                    type="button"
                    data-testid="convert-svg-text-to-layers-btn"
                    onClick={handleConvertSvgTextToLayers}
                    className="w-full py-2 px-3 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Icons.Layers className="w-3.5 h-3.5" />
                    <span>Convert to Live Text Layers</span>
                  </button>
                </div>
              </div>
            </Dropdown>
          </div>
        )}

        {editableSvg.paletteColors.length > 0 && (
          <div className="relative">
            <button
              ref={svgColorButtonRef}
              type="button"
              data-testid="svg-edit-colors-btn"
              onClick={() => {
                setShowSvgColorMenu((prev) => !prev);
                setShowSvgTextMenu(false);
              }}
              title="Recolor any vector fill or stroke inside this SVG element"
              className={`${pillBase} ${showSvgColorMenu ? pillActive : pillIdle}`}
            >
              <span className="flex items-center -space-x-1">
                {editableSvg.paletteColors.slice(0, 3).map((hex) => (
                  <span
                    key={hex}
                    className="w-2.5 h-2.5 rounded-full border border-black/50"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
              <span>Edit Colors</span>
            </button>
            <Dropdown
              anchorRef={svgColorButtonRef}
              isOpen={showSvgColorMenu}
              onClose={() => setShowSvgColorMenu(false)}
              align="left"
            >
              <div className="w-64 bg-[#101013] rounded-xl shadow-2xl border border-white/15 p-3.5 animate-fadeIn backdrop-blur-xl space-y-2.5">
                <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider block">
                  Element Vector Colors
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {editableSvg.paletteColors.map((hex, idx) => (
                    <label
                      key={`${hex}-${idx}`}
                      className="flex items-center gap-2 p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer transition-colors"
                    >
                      <input
                        type="color"
                        aria-label={`Replace element color ${hex}`}
                        value={hex}
                        onChange={(e) => {
                          const nextSrc = updateEditableSvg(layer.src, {
                            colorReplacements: { [hex]: e.target.value },
                          });
                          handleUpdateLayer({ src: nextSrc });
                        }}
                        className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer shrink-0"
                      />
                      <span className="text-[10px] font-mono text-zinc-200 uppercase truncate">{hex}</span>
                    </label>
                  ))}
                </div>
              </div>
            </Dropdown>
          </div>
        )}
      </>
    );
  }
);
SvgBadgeToolsDropdown.displayName = 'SvgBadgeToolsDropdown';
