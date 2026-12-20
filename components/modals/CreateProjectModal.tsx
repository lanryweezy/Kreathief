import React, { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../constants';
import { CanvasSize, CanvasUnit } from '../../types';
import { Button } from '../Button';
import { useDialogA11y } from './ModalWrapper';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (size: CanvasSize, initialState?: any) => void | Promise<void>;
  subtitle?: string;
  confirmLabel?: string;
}

type PresetCategory = 'popular' | 'print' | 'social' | 'web';

interface ProjectPreset extends CanvasSize {
  icon: string;
  category: PresetCategory;
  meta: string;
}

const PRINT_DPI = 300;
const MM_PER_INCH = 25.4;

function unitToPx(value: number, unit: CanvasUnit): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 1080;
  }
  switch (unit) {
    case 'in':
      return Math.round(value * PRINT_DPI);
    case 'cm':
      return Math.round((value / 2.54) * PRINT_DPI);
    case 'mm':
      return Math.round((value / MM_PER_INCH) * PRINT_DPI);
    case 'px':
    default:
      return Math.round(value);
  }
}

function pxToUnitValue(px: number, unit: CanvasUnit): string {
  switch (unit) {
    case 'in':
      return (px / PRINT_DPI).toFixed(2).replace(/\.00$/, '');
    case 'cm':
      return ((px / PRINT_DPI) * 2.54).toFixed(1).replace(/\.0$/, '');
    case 'mm':
      return String(Math.round((px / PRINT_DPI) * MM_PER_INCH));
    case 'px':
    default:
      return String(Math.round(px));
  }
}

const PRESET_SIZES: ProjectPreset[] = [
  // Popular
  { width: 1080, height: 1080, name: 'Instagram Post', icon: 'Instagram', category: 'popular', meta: '1:1 Square' },
  { width: 1080, height: 1920, name: 'Story / Reel', icon: 'Smartphone', category: 'popular', meta: '9:16 Vertical' },
  { width: 2480, height: 3508, name: 'A4 Document', icon: 'FileText', category: 'popular', meta: '210 x 297 mm' },
  { width: 1650, height: 1080, name: 'Wide Banner', icon: 'Monitor', category: 'popular', meta: '1650 x 1080 px' },
  { width: 1920, height: 1080, name: 'Presentation (16:9)', icon: 'Monitor', category: 'popular', meta: 'Full HD' },
  { width: 1280, height: 720, name: 'YouTube Thumbnail', icon: 'Youtube', category: 'popular', meta: '16:9 HD' },

  // Print & Paper
  {
    width: 2480,
    height: 3508,
    name: 'A4 Portrait (300 DPI)',
    icon: 'FileText',
    category: 'print',
    meta: '210 x 297 mm',
  },
  {
    width: 3508,
    height: 2480,
    name: 'A4 Landscape (300 DPI)',
    icon: 'FileText',
    category: 'print',
    meta: '297 x 210 mm',
  },
  { width: 3508, height: 4961, name: 'A3 Poster (300 DPI)', icon: 'FileText', category: 'print', meta: '297 x 420 mm' },
  {
    width: 1700,
    height: 4000,
    name: 'Roll-up Banner',
    icon: 'Layout',
    category: 'print',
    meta: '850 x 2000 mm',
  },
  { width: 1748, height: 2480, name: 'A5 Flyer (300 DPI)', icon: 'FileText', category: 'print', meta: '148 x 210 mm' },
  { width: 2550, height: 3300, name: 'US Letter (300 DPI)', icon: 'FileText', category: 'print', meta: '8.5 x 11 in' },
  { width: 1050, height: 600, name: 'Business Card', icon: 'Layout', category: 'print', meta: '3.5 x 2 in' },

  // Social
  { width: 1080, height: 1080, name: 'Instagram Post', icon: 'Instagram', category: 'social', meta: '1:1' },
  { width: 1080, height: 1350, name: 'Instagram Portrait', icon: 'Instagram', category: 'social', meta: '4:5' },
  { width: 1080, height: 1920, name: 'TikTok / IG Story', icon: 'Smartphone', category: 'social', meta: '9:16' },
  { width: 1200, height: 630, name: 'Facebook / OG Link', icon: 'Facebook', category: 'social', meta: '1.91:1' },
  { width: 1500, height: 500, name: 'X / Twitter Header', icon: 'Twitter', category: 'social', meta: '3:1' },
  { width: 1584, height: 396, name: 'LinkedIn Banner', icon: 'Layout', category: 'social', meta: '4:1' },

  // Web & Video
  { width: 1920, height: 1080, name: '16:9 Widescreen', icon: 'Monitor', category: 'web', meta: '1920 x 1080 px' },
  { width: 1650, height: 1080, name: 'Custom Wide Hero', icon: 'Monitor', category: 'web', meta: '1650 x 1080 px' },
  { width: 1440, height: 900, name: 'Desktop Landing', icon: 'Layout', category: 'web', meta: '1440 x 900 px' },
  { width: 1280, height: 720, name: 'YouTube Thumbnail', icon: 'Youtube', category: 'web', meta: '1280 x 720 px' },
  { width: 1600, height: 1600, name: 'Album / Podcast Cover', icon: 'Image', category: 'web', meta: '1600 x 1600 px' },
  { width: 1080, height: 1080, name: 'App Icon Master', icon: 'Grid', category: 'web', meta: '1080 x 1080 px' },
];

const CATEGORY_TABS: Array<{ id: PresetCategory; label: string }> = [
  { id: 'popular', label: 'Popular' },
  { id: 'print', label: 'Print & Paper' },
  { id: 'social', label: 'Social' },
  { id: 'web', label: 'Web & Video' },
];

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  subtitle,
  confirmLabel = 'Create Blank Canvas',
}) => {
  const [activeCategory, setActiveCategory] = useState<PresetCategory>('popular');
  const [unit, setUnit] = useState<CanvasUnit>('px');
  const [customWidth, setCustomWidth] = useState('1080');
  const [customHeight, setCustomHeight] = useState('1080');
  const [customName, setCustomName] = useState('Untitled Design');
  const [isCreating, setIsCreating] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  useDialogA11y(isOpen, onClose, modalRef);

  const visiblePresets = useMemo(() => PRESET_SIZES.filter((p) => p.category === activeCategory), [activeCategory]);

  const resolvedPxWidth = Math.max(16, Math.min(10000, unitToPx(parseFloat(customWidth), unit)));
  const resolvedPxHeight = Math.max(16, Math.min(10000, unitToPx(parseFloat(customHeight), unit)));

  if (!isOpen) {
    return null;
  }

  const handleUnitChange = (nextUnit: CanvasUnit) => {
    if (nextUnit === unit) {
      return;
    }
    const pxW = unitToPx(parseFloat(customWidth), unit);
    const pxH = unitToPx(parseFloat(customHeight), unit);
    setUnit(nextUnit);
    setCustomWidth(pxToUnitValue(pxW, nextUnit));
    setCustomHeight(pxToUnitValue(pxH, nextUnit));
  };

  const handleSwapDimensions = () => {
    setCustomWidth(customHeight);
    setCustomHeight(customWidth);
  };

  const handleCustomCreate = async () => {
    await onCreate({
      width: resolvedPxWidth,
      height: resolvedPxHeight,
      name: customName.trim() || `Custom ${resolvedPxWidth}x${resolvedPxHeight}`,
      unit,
    });
  };

  const getIcon = (iconName: string) => {
    const Icon = (Icons as any)[iconName] || Icons.Layout;
    return <Icon className="w-4 h-4" />;
  };

  const modalContent = (
    <div
      ref={modalRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      data-testid="create-project-modal"
      className="fixed inset-0 z-modal flex items-center justify-center p-4 outline-none"
    >
      <div className="absolute inset-0 bg-black/90 backdrop-blur-md animate-fadeIn" onClick={onClose} />

      <div className="bg-surface-dark-3 border border-gray-700/50 rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-[0_0_50px_rgba(0,0,0,0.5)] animate-scaleIn relative z-10 border-t-white/10">
        <div className="p-5 md:p-6 border-b border-gray-800 flex justify-between items-center bg-gradient-to-r from-surface-dark-4 to-surface-dark-3">
          <div>
            <h2 className="text-xl font-black tracking-tight text-white">Create New Design</h2>
            {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close modal">
            <Icons.X className="w-6 h-6" />
          </Button>
        </div>

        <div className="p-5 md:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
          {/* Presets */}
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 mb-4 flex-wrap">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`create-preset-tab-${tab.id}`}
                  onClick={() => setActiveCategory(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                    activeCategory === tab.id
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {visiblePresets.map((size) => (
                <button
                  key={`${size.category}-${size.name}`}
                  type="button"
                  disabled={isCreating}
                  onClick={async () => {
                    setIsCreating(true);
                    try {
                      await onCreate({
                        width: size.width,
                        height: size.height,
                        name: customName.trim() && customName !== 'Untitled Design' ? customName.trim() : size.name,
                      });
                    } finally {
                      setIsCreating(false);
                    }
                  }}
                  className="flex items-center justify-between p-3.5 bg-surface-dark-2/50 border border-gray-800 rounded-xl hover:border-white/30 hover:bg-surface-dark-4 transition-all group overflow-hidden relative disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-9 h-9 bg-gray-800/70 rounded-lg flex items-center justify-center text-gray-400 group-hover:text-white group-hover:bg-white/10 transition-all shrink-0">
                      {getIcon(size.icon)}
                    </div>
                    <div className="flex flex-col text-left min-w-0">
                      <span className="text-sm font-bold text-gray-200 group-hover:text-white truncate">
                        {size.name}
                      </span>
                      <span className="text-[10px] text-gray-400 font-medium">
                        {size.width} x {size.height} px · {size.meta}
                      </span>
                    </div>
                  </div>
                  <Icons.Plus className="w-4 h-4 text-gray-500 group-hover:text-white transition-transform group-hover:rotate-90 shrink-0 ml-2" />
                </button>
              ))}
            </div>
          </div>

          {/* Custom Size */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Custom Size</h3>
              <div className="flex p-0.5 bg-black/40 rounded-lg border border-white/10">
                {(['px', 'mm', 'cm', 'in'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleUnitChange(u)}
                    className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded transition-colors ${
                      unit === u ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-between bg-surface-dark-2/50 p-5 rounded-xl border border-gray-800 backdrop-blur-sm shadow-inner">
              <div className="space-y-4">
                <div className="group">
                  <label
                    htmlFor="custom-design-name"
                    className="text-[10px] font-black text-gray-400 uppercase mb-2 block tracking-wider group-focus-within:text-white transition-colors"
                  >
                    Project Name
                  </label>
                  <div className="relative">
                    <Icons.Edit className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-light group-focus-within:text-white" />
                    <input
                      id="custom-design-name"
                      data-testid="custom-project-name-input"
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      className="w-full bg-black/30 border border-gray-700/50 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-white/40 transition-all"
                      placeholder="My New Design"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] gap-2.5 items-end">
                  <div className="group">
                    <label
                      htmlFor="custom-width"
                      className="text-[10px] font-black text-gray-400 uppercase mb-2 block tracking-wider group-focus-within:text-white transition-colors"
                    >
                      Width ({unit})
                    </label>
                    <input
                      id="custom-width"
                      data-testid="custom-width-input"
                      type="number"
                      min={1}
                      max={10000}
                      step={unit === 'px' ? 1 : 0.1}
                      value={customWidth}
                      onChange={(e) => setCustomWidth(e.target.value)}
                      className="w-full bg-black/30 border border-gray-700/50 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/40 transition-all"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSwapDimensions}
                    title="Swap Width and Height (Portrait / Landscape)"
                    aria-label="Swap width and height"
                    className="h-[42px] px-2.5 bg-white/5 hover:bg-white/15 border border-white/10 rounded-xl text-[10px] font-bold text-zinc-300 hover:text-white transition-colors"
                  >
                    W/H
                  </button>

                  <div className="group">
                    <label
                      htmlFor="custom-height"
                      className="text-[10px] font-black text-gray-400 uppercase mb-2 block tracking-wider group-focus-within:text-white transition-colors"
                    >
                      Height ({unit})
                    </label>
                    <input
                      id="custom-height"
                      data-testid="custom-height-input"
                      type="number"
                      min={1}
                      max={10000}
                      step={unit === 'px' ? 1 : 0.1}
                      value={customHeight}
                      onChange={(e) => setCustomHeight(e.target.value)}
                      className="w-full bg-black/30 border border-gray-700/50 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/40 transition-all"
                    />
                  </div>
                </div>

                {/* Quick paper / custom chips */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    { label: 'A4', w: 2480, h: 3508 },
                    { label: 'A3', w: 3508, h: 4961 },
                    { label: 'Roll-up Banner', w: 1700, h: 4000 },
                    { label: 'Business Card', w: 1050, h: 600 },
                    { label: 'US Letter', w: 2550, h: 3300 },
                    { label: '9:16 Reel', w: 1080, h: 1920 },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setCustomWidth(pxToUnitValue(chip.w, unit));
                        setCustomHeight(pxToUnitValue(chip.h, unit));
                      }}
                      className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-semibold text-zinc-300 hover:text-white transition-colors"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/30 border border-white/5 text-[11px]">
                  <span className="text-zinc-400">Canvas Resolution</span>
                  <span className="font-mono font-bold text-white">
                    {resolvedPxWidth} x {resolvedPxHeight} px
                    {unit !== 'px' ? ' (300 DPI)' : ''}
                  </span>
                </div>
              </div>

              <div className="pt-5">
                <Button
                  variant="primary"
                  size="lg"
                  data-testid="create-project-submit-btn"
                  onClick={async () => {
                    setIsCreating(true);
                    try {
                      await handleCustomCreate();
                    } finally {
                      setIsCreating(false);
                    }
                  }}
                  disabled={isCreating}
                  className="w-full group"
                >
                  {isCreating ? (
                    <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                    </svg>
                  ) : (
                    <Icons.Plus className="w-4 h-4" />
                  )}
                  {confirmLabel}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modalContent, document.body) : modalContent;
};
