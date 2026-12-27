import React, { useState } from 'react';
import type { Artboard } from '../../../types';
import { buildAnimatedChartLayers, parseMotionDataset } from '../../../utils/motion/proceduralMotion';
import { useStore } from '../../../store/useStore';

const SAMPLE_CSV = `label,value\nQ1,42\nQ2,68\nQ3,55\nQ4,94`;

interface DataMotionSectionProps {
  activeArtboard: Artboard | undefined;
}

export const DataMotionSection: React.FC<DataMotionSectionProps> = ({ activeArtboard }) => {
  const [title, setTitle] = useState('Quarterly Growth');
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal');
  const [rawData, setRawData] = useState(SAMPLE_CSV);

  const handleGenerateChart = () => {
    if (!activeArtboard) {
      return;
    }
    const parsed = parseMotionDataset(rawData);
    const st = useStore.getState();
    if (parsed.length === 0) {
      st.addToast?.('Paste valid CSV (label,value) or JSON array rows first.', 'error');
      return;
    }
    const layers = buildAnimatedChartLayers(parsed, {
      artboardWidth: activeArtboard.width || 1080,
      artboardHeight: activeArtboard.height || 1080,
      title,
      orientation,
    });
    st.saveToHistory?.();
    st.addLayers?.(layers);
    st.playMotionFromStart?.(4);
    st.addToast?.(`Added ${parsed.length}-row animated ${orientation} chart.`, 'success');
  };

  return (
    <div
      data-testid="data-motion-section"
      className="space-y-2.5 p-3.5 bg-surface-dark-3/60 rounded-xl border border-white/[0.06]"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-100">Data-Driven Motion</span>
        <div className="flex gap-1">
          {(['horizontal', 'vertical'] as const).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOrientation(o)}
              className={`px-1.5 py-0.5 rounded text-[9px] capitalize border cursor-pointer ${
                orientation === o
                  ? 'bg-zinc-100 text-zinc-950 border-white'
                  : 'bg-white/[0.04] text-zinc-400 border-white/[0.08]'
              }`}
            >
              {o === 'horizontal' ? 'H-Bar' : 'V-Bar'}
            </button>
          ))}
        </div>
      </div>

      <input
        type="text"
        aria-label="Animated chart title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Chart headline..."
        className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2.5 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30"
      />

      <textarea
        aria-label="CSV or JSON chart dataset"
        rows={4}
        value={rawData}
        onChange={(e) => setRawData(e.target.value)}
        className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2.5 py-1.5 text-[10px] font-mono text-zinc-200 focus:outline-none focus:border-white/30 resize-none"
      />

      <button
        type="button"
        data-testid="generate-data-chart-btn"
        disabled={!activeArtboard}
        onClick={handleGenerateChart}
        className="w-full py-2 px-3 rounded-lg bg-zinc-100 hover:bg-white disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 text-[10.5px] font-semibold transition-colors cursor-pointer"
      >
        Generate Animated Chart
      </button>
    </div>
  );
};
