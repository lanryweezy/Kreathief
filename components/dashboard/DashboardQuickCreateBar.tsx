import React from 'react';
import { Icons } from '../../constants';
import type { CanvasSize } from '../../types';

interface DashboardQuickCreateBarProps {
  onOpenCustomSize: () => void;
  onQuickCreate: (size: CanvasSize) => void;
}

const QUICK_LAUNCH_PRESETS: Array<{ label: string; meta: string; size: CanvasSize }> = [
  {
    label: 'A4 Print Flyer',
    meta: '210 x 297 mm',
    size: { width: 2480, height: 3508, name: 'A4 Print Flyer', unit: 'mm' },
  },
  { label: 'A3 Poster', meta: '297 x 420 mm', size: { width: 3508, height: 4961, name: 'A3 Poster', unit: 'mm' } },
  {
    label: 'Roll-up Banner',
    meta: '850 x 2000 mm',
    size: { width: 1700, height: 4000, name: 'Roll-up Banner', unit: 'mm' },
  },
  { label: 'Business Card', meta: '3.5 x 2 in', size: { width: 1050, height: 600, name: 'Business Card', unit: 'in' } },
  {
    label: 'WhatsApp / Reel',
    meta: '9:16 Vertical',
    size: { width: 1080, height: 1920, name: 'WhatsApp Status / Reel', unit: 'px' },
  },
  {
    label: 'YouTube Thumb',
    meta: '16:9 HD',
    size: { width: 1280, height: 720, name: 'YouTube Thumbnail', unit: 'px' },
  },
];

export const DashboardQuickCreateBar: React.FC<DashboardQuickCreateBarProps> = React.memo(
  ({ onOpenCustomSize, onQuickCreate }) => {
    return (
      <div
        data-testid="dashboard-quick-create-bar"
        className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/10 mb-5"
      >
        <button
          type="button"
          data-testid="dashboard-custom-size-btn"
          onClick={onOpenCustomSize}
          className="px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Icons.Maximize className="w-3.5 h-3.5" />
          <span>Custom Size (px/mm/cm/in)</span>
        </button>

        <div className="h-5 w-px bg-white/10 hidden sm:block" />

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_LAUNCH_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onQuickCreate(preset.size)}
              className="px-2.5 py-1.5 rounded-lg bg-surface-dark-3 hover:bg-white/10 border border-white/10 hover:border-white/25 text-left transition-colors cursor-pointer flex items-center gap-1.5"
              title={`Create blank ${preset.label} (${preset.size.width} x ${preset.size.height} px)`}
            >
              <span className="text-[11px] font-bold text-zinc-100">{preset.label}</span>
              <span className="text-[9px] font-mono text-zinc-400">{preset.meta}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
);

DashboardQuickCreateBar.displayName = 'DashboardQuickCreateBar';
