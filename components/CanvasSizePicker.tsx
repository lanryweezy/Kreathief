import React, { useState, useRef } from 'react';
import { Icons, CANVAS_SIZE_PRESETS } from '../constants';
import { CanvasSize } from '../types';
import { useStore } from '../store/useStore';
import { pxToUnit } from '../utils/unitUtils';
import { Dropdown } from './Dropdown';

interface CanvasSizePickerProps {
  currentSize: CanvasSize;
  onSizeChange: (size: CanvasSize) => void;
}

// ⚡ Bolt Optimization: Pre-categorize sizes outside component to avoid recalculation
// and prevent inline O(N) array allocation and .filter().map() chains during render
const categorizedPresets = (() => {
  const dict: Record<string, typeof CANVAS_SIZE_PRESETS> = {};
  for (let i = 0; i < CANVAS_SIZE_PRESETS.length; i++) {
    const preset = CANVAS_SIZE_PRESETS[i];
    if (!dict[preset.category]) {
      dict[preset.category] = [];
    }
    dict[preset.category].push(preset);
  }
  return dict;
})();
const categories = Object.keys(categorizedPresets);

const MULTI_FORMAT_PACK_PRESETS = [
  { id: 'ig-square', name: 'IG Square (1:1)', width: 1080, height: 1080 },
  { id: 'ig-story', name: 'IG Story / TikTok (9:16)', width: 1080, height: 1920 },
  { id: 'ig-portrait', name: 'IG Portrait (4:5)', width: 1080, height: 1350 },
  { id: 'yt-thumb', name: 'YouTube Thumbnail (16:9)', width: 1280, height: 720 },
  { id: 'li-banner', name: 'LinkedIn Banner', width: 1584, height: 396 },
  { id: 'x-header', name: 'X / Twitter Header', width: 1500, height: 500 },
  { id: 'fb-cover', name: 'Facebook Cover', width: 820, height: 312 },
  { id: 'a4-print', name: 'A4 Print (300 DPI)', width: 2480, height: 3508 },
] as const;

export const CanvasSizePicker: React.FC<CanvasSizePickerProps> = ({ currentSize, onSizeChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'resize' | 'pack'>('resize');
  const [smartReflow, setSmartReflow] = useState(true);
  const [customWidth, setCustomWidth] = useState(() => String(Math.round(currentSize?.width || 1080)));
  const [customHeight, setCustomHeight] = useState(() => String(Math.round(currentSize?.height || 1080)));
  const [selectedPackIds, setSelectedPackIds] = useState<string[]>([
    'ig-square',
    'ig-story',
    'ig-portrait',
    'yt-thumb',
  ]);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const unit = useStore((state) => state.unit);
  const setUnit = useStore((state) => state.setUnit);
  const magicResize = useStore((state) => state.magicResize);
  const magicResizeAll = useStore((state) => state.magicResizeAll);
  const addToast = useStore((state) => (state as any).addToast);

  const handleResizeApply = (width: number, height: number, name: string) => {
    const w = Math.max(16, Math.min(8000, Math.round(width)));
    const h = Math.max(16, Math.min(8000, Math.round(height)));
    if (smartReflow && magicResize) {
      magicResize(w, h, name);
      addToast?.(`Smart-resized canvas to ${name} (${w} x ${h})`, 'success');
    } else {
      onSizeChange({ width: w, height: h, name });
    }
    setIsOpen(false);
  };

  const handleToggleOpen = () => {
    const next = !isOpen;
    if (next) {
      setCustomWidth(String(Math.round(currentSize?.width || 1080)));
      setCustomHeight(String(Math.round(currentSize?.height || 1080)));
    }
    setIsOpen(next);
  };

  const togglePackFormat = (id: string) => {
    setSelectedPackIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleGeneratePack = () => {
    const chosen = MULTI_FORMAT_PACK_PRESETS.filter((p) => selectedPackIds.includes(p.id)).map((p) => ({
      width: p.width,
      height: p.height,
      name: p.name,
    }));
    if (chosen.length === 0) {
      addToast?.('Select at least one format to generate.', 'warning');
      return;
    }
    magicResizeAll?.(chosen);
    addToast?.(`Generated ${chosen.length} smart-resized artboard(s) for free.`, 'success');
    setIsOpen(false);
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Social':
        return <Icons.Smartphone className="w-3.5 h-3.5" />;
      case 'Video':
        return <Icons.Play className="w-3.5 h-3.5" />;
      case 'Print':
        return <Icons.FileText className="w-3.5 h-3.5" />;
      default:
        return <Icons.Layout className="w-3.5 h-3.5" />;
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={handleToggleOpen}
        className="flex items-center gap-2 px-3 py-1.5 bg-surface-dark-3 border border-gray-700 rounded hover:border-brand-600 transition-all group"
      >
        <div className="flex flex-col items-start">
          <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider leading-none mb-0.5 flex items-center gap-1.5">
            <span>Magic Resize</span>
            <span className="text-[8px] px-1 py-0.2 bg-emerald-500/20 text-emerald-400 rounded font-black">FREE</span>
          </span>
          <span className="text-xs text-white font-medium truncate max-w-[140px]">
            {currentSize?.name === 'Untitled' || !currentSize?.name
              ? `${Math.round(currentSize?.width || 1080)} x ${Math.round(currentSize?.height || 1080)}`
              : currentSize.name}
          </span>
        </div>
        <Icons.ChevronDown
          className={`w-3.5 h-3.5 text-gray-400 group-hover:text-white transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <Dropdown anchorRef={buttonRef} isOpen={isOpen} onClose={() => setIsOpen(false)} align="left">
        <div className="w-80 bg-surface-dark-2 border border-gray-700 rounded-xl shadow-2xl p-1.5 animate-fadeIn overflow-hidden flex flex-col">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-black/30 rounded-lg mb-2">
            <button
              type="button"
              onClick={() => setActiveTab('resize')}
              className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-all ${
                activeTab === 'resize' ? 'bg-brand-600 text-white shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              Smart Resize
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pack')}
              className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-all flex items-center justify-center gap-1 ${
                activeTab === 'pack' ? 'bg-brand-600 text-white shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              <span>Multi-Format Pack</span>
              <span className="text-[8px] px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-black">FREE</span>
            </button>
          </div>

          {activeTab === 'resize' ? (
            <>
              {/* Smart Reflow Toggle */}
              <div className="px-2.5 py-2 mb-1.5 rounded-lg bg-surface-dark-3/70 border border-white/5 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-white block">Smart Layer Reflow</span>
                  <span className="text-[10px] text-gray-400">Scales &amp; preserves layout on resize</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSmartReflow((prev) => !prev)}
                  aria-pressed={smartReflow}
                  className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wider transition-colors ${
                    smartReflow
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-white/5 text-gray-400 border border-white/10'
                  }`}
                >
                  {smartReflow ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Custom Dimensions + Swap */}
              <div className="px-2 pb-2 mb-1.5 border-b border-gray-800 space-y-1.5">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">
                  Custom Size (px)
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={16}
                    max={8000}
                    value={customWidth}
                    onChange={(e) => setCustomWidth(e.target.value)}
                    aria-label="Custom width"
                    className="w-20 bg-surface-dark-3 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-brand-600 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCustomWidth(customHeight);
                      setCustomHeight(customWidth);
                    }}
                    title="Swap Width and Height"
                    className="px-1.5 py-1 bg-surface-dark-3 border border-gray-700 rounded text-[10px] font-bold text-gray-300 hover:text-white hover:border-brand-500"
                  >
                    W/H
                  </button>
                  <input
                    type="number"
                    min={16}
                    max={8000}
                    value={customHeight}
                    onChange={(e) => setCustomHeight(e.target.value)}
                    aria-label="Custom height"
                    className="w-20 bg-surface-dark-3 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:border-brand-600 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const w = parseInt(customWidth, 10);
                      const h = parseInt(customHeight, 10);
                      if (Number.isFinite(w) && Number.isFinite(h) && w >= 16 && h >= 16) {
                        handleResizeApply(w, h, `Custom ${w}x${h}`);
                      }
                    }}
                    className="flex-1 py-1 bg-brand-600 hover:bg-brand-500 text-white rounded text-[11px] font-bold transition-colors"
                  >
                    Apply
                  </button>
                </div>
              </div>

              {/* Unit Selector */}
              <div className="px-2 py-1.5 border-b border-gray-800 bg-surface-dark-3/30 flex items-center justify-between">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Units</span>
                <div className="flex p-0.5 bg-black/20 rounded-md">
                  {(['px', 'in', 'cm', 'mm'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setUnit(u);
                      }}
                      className={`px-2 py-1 text-[10px] font-bold rounded transition-all ${unit === u ? 'bg-brand-600 text-white shadow-sm' : 'text-gray-500 hover:text-white'}`}
                    >
                      {u.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[44vh] overflow-y-auto custom-scrollbar p-1">
                {categories.map((cat) => (
                  <div key={cat} className="mb-2">
                    <div className="px-3 py-1.5 text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2 bg-surface-dark-3/50 rounded mb-1">
                      {getCategoryIcon(cat)}
                      {cat}
                    </div>
                    <div className="space-y-0.5">
                      {categorizedPresets[cat].map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleResizeApply(preset.width, preset.height, preset.name)}
                          className={`w-full text-left px-3 py-2 rounded flex items-center justify-between group transition-colors ${
                            currentSize.width === preset.width && currentSize.height === preset.height
                              ? 'bg-brand-600/10 text-brand-400'
                              : 'text-gray-300 hover:bg-surface-dark-4 hover:text-white'
                          }`}
                        >
                          <div className="flex flex-col">
                            <span className="text-xs font-medium">{preset.name}</span>
                            <span className="text-[10px] text-gray-500">
                              {pxToUnit(preset.width, unit)} x {pxToUnit(preset.height, unit)} {unit}
                            </span>
                          </div>
                          {currentSize.width === preset.width && currentSize.height === preset.height && (
                            <Icons.Check className="w-4 h-4 text-brand-500" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="p-2 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-white">Clone &amp; Adapt Formats</span>
                <button
                  type="button"
                  onClick={() => setSelectedPackIds(['ig-square', 'ig-story', 'ig-portrait', 'yt-thumb'])}
                  className="text-[10px] font-bold text-brand-400 hover:text-brand-300"
                >
                  Social Pack (4)
                </button>
              </div>
              <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-1">
                {MULTI_FORMAT_PACK_PRESETS.map((preset) => {
                  const checked = selectedPackIds.includes(preset.id);
                  return (
                    <label
                      key={preset.id}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-brand-600/15 border-brand-500/40 text-white'
                          : 'bg-surface-dark-3/50 border-white/5 text-gray-300 hover:border-white/15'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePackFormat(preset.id)}
                          className="w-3.5 h-3.5 accent-brand-600 rounded"
                        />
                        <span className="text-xs font-medium">{preset.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-gray-400">
                        {preset.width}x{preset.height}
                      </span>
                    </label>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleGeneratePack}
                className="w-full py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold transition-colors shadow-lg shadow-brand-600/20"
              >
                Generate {selectedPackIds.length} Artboard{selectedPackIds.length === 1 ? '' : 's'}
              </button>
            </div>
          )}
        </div>
      </Dropdown>
    </div>
  );
};
