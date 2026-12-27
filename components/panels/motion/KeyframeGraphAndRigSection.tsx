import React, { useState } from 'react';
import type { AnimationSettings, CubicBezierTuple, Layer } from '../../../types';
import { CUBIC_BEZIER_PRESETS, formatCubicBezierCss } from '../../../utils/motion/keyframeGraph';
import { buildProceduralDuplicatorLayers } from '../../../utils/motion/proceduralMotion';
import { useStore } from '../../../store/useStore';

interface KeyframeGraphAndRigSectionProps {
  selectedLayer: Layer;
  allLayers: Layer[];
  anim: AnimationSettings;
  onUpdateAnim: (patch: Partial<AnimationSettings>) => void;
}

export const KeyframeGraphAndRigSection: React.FC<KeyframeGraphAndRigSectionProps> = ({
  selectedLayer,
  allLayers,
  anim,
  onUpdateAnim,
}) => {
  const [dupMode, setDupMode] = useState<'grid' | 'radial' | 'linear'>('radial');
  const [dupCount, setDupCount] = useState<number>(6);
  const bezier: CubicBezierTuple = anim.cubicBezier || [0.33, 1, 0.68, 1];
  const [x1, y1, x2, y2] = bezier;

  // Map normalized [0,1]x[0,1] into 140x72 SVG viewport with headroom for overshoot (y > 1 or y < 0)
  const mapX = (vx: number) => 14 + Math.max(0, Math.min(1, vx)) * 112;
  const mapY = (vy: number) => 56 - vy * 40;
  const curveD = `M ${mapX(0)} ${mapY(0)} C ${mapX(x1)} ${mapY(y1)}, ${mapX(x2)} ${mapY(y2)}, ${mapX(1)} ${mapY(1)}`;

  const parentCandidates = allLayers.filter((l) => l.id !== selectedLayer.id);
  const trim = anim.trimPath || { enabled: false, start: 0, end: 100, offset: 0 };

  const handleDuplicate = () => {
    const st = useStore.getState();
    const clones = buildProceduralDuplicatorLayers(selectedLayer, {
      mode: dupMode,
      count: dupCount,
      staggerDelaySec: 0.06,
      rotationStepDeg: dupMode === 'linear' ? 0 : 0,
    });
    if (clones.length > 0) {
      st.saveToHistory?.();
      st.addLayers?.(clones);
      st.addToast?.(`Generated ${clones.length} ${dupMode} procedural clones.`, 'success');
    }
  };

  return (
    <div
      data-testid="keyframe-graph-rig-section"
      className="space-y-3 p-3 rounded-xl bg-surface-dark-3/70 border border-white/[0.08]"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-zinc-100">Curve Graph &amp; Rig</span>
        <span className="text-[9px] font-mono text-zinc-400">{formatCubicBezierCss(bezier)}</span>
      </div>

      {/* Cubic-Bezier Graph Preview */}
      <svg
        viewBox="0 0 140 72"
        className="w-full h-[72px] rounded-lg bg-black/50 border border-white/[0.07]"
        aria-label="Cubic Bezier timing curve preview"
      >
        <line x1={14} y1={56} x2={126} y2={16} stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
        <line x1={mapX(0)} y1={mapY(0)} x2={mapX(x1)} y2={mapY(y1)} stroke="rgba(161,161,170,0.5)" strokeWidth={1} />
        <line x1={mapX(1)} y1={mapY(1)} x2={mapX(x2)} y2={mapY(y2)} stroke="rgba(161,161,170,0.5)" strokeWidth={1} />
        <path d={curveD} fill="none" stroke="#f4f4f5" strokeWidth={2} strokeLinecap="round" />
        <circle cx={mapX(x1)} cy={mapY(y1)} r={3.5} fill="#3b82f6" />
        <circle cx={mapX(x2)} cy={mapY(y2)} r={3.5} fill="#f4f4f5" />
      </svg>

      <div className="grid grid-cols-3 gap-1">
        {CUBIC_BEZIER_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onUpdateAnim({ cubicBezier: preset.tuple })}
            className={`px-1.5 py-1 rounded text-[9.5px] font-medium border transition-colors cursor-pointer ${
              x1 === preset.tuple[0] && y1 === preset.tuple[1] && x2 === preset.tuple[2] && y2 === preset.tuple[3]
                ? 'bg-zinc-100 text-zinc-950 border-white'
                : 'bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:border-white/25'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Handle Sliders */}
      <div className="grid grid-cols-2 gap-2 text-[9px] text-zinc-400">
        <label className="space-y-0.5">
          <div className="flex justify-between">
            <span>Out X / Y</span>
            <span className="font-mono text-zinc-200">
              {x1.toFixed(2)}, {y1.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            aria-label="Bezier handle 1 Y"
            min={-0.4}
            max={1.8}
            step={0.05}
            value={y1}
            onChange={(e) => onUpdateAnim({ cubicBezier: [x1, parseFloat(e.target.value), x2, y2] })}
            className="w-full h-1 accent-white cursor-pointer"
          />
        </label>
        <label className="space-y-0.5">
          <div className="flex justify-between">
            <span>In X / Y</span>
            <span className="font-mono text-zinc-200">
              {x2.toFixed(2)}, {y2.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            aria-label="Bezier handle 2 Y"
            min={-0.4}
            max={1.8}
            step={0.05}
            value={y2}
            onChange={(e) => onUpdateAnim({ cubicBezier: [x1, y1, x2, parseFloat(e.target.value)] })}
            className="w-full h-1 accent-white cursor-pointer"
          />
        </label>
      </div>

      {/* Null / Layer Parenting */}
      <div className="space-y-1 pt-2 border-t border-white/[0.07]">
        <label htmlFor="layer-parent-select" className="text-[10px] font-medium text-zinc-300 block">
          Parent Layer (Rig Follow)
        </label>
        <select
          id="layer-parent-select"
          value={anim.parentLayerId || ''}
          onChange={(e) => onUpdateAnim({ parentLayerId: e.target.value || null })}
          className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1.5 text-[10px] text-zinc-100 focus:outline-none focus:border-white/30"
        >
          <option value="">None (World Space)</option>
          {parentCandidates.map((cand) => (
            <option key={cand.id} value={cand.id}>
              {cand.name || cand.type}
            </option>
          ))}
        </select>
      </div>

      {/* SVG Trim Path Controls */}
      <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
        <label className="flex items-center justify-between text-[10px] font-medium text-zinc-300 cursor-pointer">
          <span>Trim Path (Stroke Reveal)</span>
          <input
            type="checkbox"
            checked={Boolean(trim.enabled)}
            onChange={(e) =>
              onUpdateAnim({
                trimPath: { ...trim, enabled: e.target.checked },
              })
            }
            className="accent-white cursor-pointer"
          />
        </label>
        {trim.enabled && (
          <div className="grid grid-cols-2 gap-2 text-[9px] text-zinc-400">
            <label>
              <div className="flex justify-between">
                <span>Start</span>
                <span className="font-mono text-zinc-200">{Math.round(trim.start)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={trim.start}
                onChange={(e) =>
                  onUpdateAnim({
                    trimPath: { ...trim, start: parseFloat(e.target.value) },
                  })
                }
                className="w-full h-1 accent-white cursor-pointer"
              />
            </label>
            <label>
              <div className="flex justify-between">
                <span>End</span>
                <span className="font-mono text-zinc-200">{Math.round(trim.end)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={trim.end}
                onChange={(e) =>
                  onUpdateAnim({
                    trimPath: { ...trim, end: parseFloat(e.target.value) },
                  })
                }
                className="w-full h-1 accent-white cursor-pointer"
              />
            </label>
          </div>
        )}
      </div>

      {/* Procedural Duplicator (Grid / Radial / Linear) */}
      <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
        <div className="flex items-center justify-between text-[10px] font-medium text-zinc-300">
          <span>Procedural Duplicator</span>
          <span className="text-[9px] font-mono text-zinc-400">{dupCount} clones</span>
        </div>
        <div className="flex gap-1">
          {(['radial', 'grid', 'linear'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDupMode(m)}
              className={`flex-1 py-1 rounded text-[9.5px] capitalize border cursor-pointer ${
                dupMode === m
                  ? 'bg-zinc-100 text-zinc-950 border-white'
                  : 'bg-white/[0.04] text-zinc-300 border-white/[0.08]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="range"
            aria-label="Duplicator clone count"
            min={2}
            max={16}
            value={dupCount}
            onChange={(e) => setDupCount(parseInt(e.target.value, 10))}
            className="flex-1 h-1 accent-white cursor-pointer"
          />
          <button
            type="button"
            data-testid="run-procedural-duplicator-btn"
            onClick={handleDuplicate}
            className="px-2.5 py-1 rounded-md bg-white/[0.1] hover:bg-white/[0.18] text-[9.5px] font-semibold text-white cursor-pointer"
          >
            Generate
          </button>
        </div>
      </div>
    </div>
  );
};
