import React from 'react';
import { AgentVariant } from '../../services/aiService';
import { StaticLayerRenderer } from '../StaticLayerRenderer';
import { Button } from '../Button';
import { Icons as AgentIcons } from '../../constants';
import { lintArtboardDesign } from '../../services/canvasDesignLinter';
import { auditRenderedPixelBalance } from '../../services/visualCriticService';
import { useStore } from '../../store/useStore';
import { NavTab } from '../../types';

interface VariantCardProps {
  variant: AgentVariant;
  onApply: (id: string) => void;
  onBranchDirection?: (id: string) => void;
}

export const VariantCard: React.FC<VariantCardProps> = ({ variant, onApply, onBranchDirection }) => {
  const [showLogic, setShowLogic] = React.useState(false);
  const [pixelScore, setPixelScore] = React.useState<number | null>(null);
  const conceptArtboardMap = useStore((s) => s.conceptArtboardMap);
  const agentStatus = useStore((s) => s.agentStatus);
  const isStagedOnCanvas = Boolean(conceptArtboardMap?.[variant.id]);

  const rawPreviewLayers =
    variant.artboards && variant.artboards.length > 0 ? variant.artboards[0].layers : variant.layers || [];
  const previewW = variant.width || 1080;
  const previewH = variant.height || 1080;
  const previewBg =
    (variant.artboards && variant.artboards.length > 0 && (variant.artboards[0] as any).backgroundColor) ||
    (variant as any).backgroundColor ||
    '#0B0B0D';

  const previewLayers = React.useMemo(
    () =>
      rawPreviewLayers.map((l: any, idx: number) => {
        if (
          l.type === 'image' &&
          (idx === 0 || /background|backdrop|hero bg/i.test(l.name || '')) &&
          (l.width || 0) >= previewW * 0.85 &&
          (l.height || 0) < previewH * 0.95
        ) {
          return { ...l, x: 0, y: 0, width: previewW, height: previewH };
        }
        return l;
      }),
    [rawPreviewLayers, previewW, previewH]
  );
  const quickLint = React.useMemo(
    () =>
      lintArtboardDesign({
        id: variant.id,
        name: variant.themeIdea || 'Draft',
        x: 0,
        y: 0,
        width: previewW,
        height: previewH,
        backgroundColor: previewBg,
        layers: previewLayers,
      }),
    [variant.id, variant.themeIdea, previewW, previewH, previewBg, previewLayers]
  );
  const isFallbackDraft =
    agentStatus === 'error' ||
    Boolean((variant as any).isFallback) ||
    /fallback|offline|placeholder/i.test(`${variant.id || ''} ${variant.performanceReasoning || ''}`);
  const displayScore = isFallbackDraft ? quickLint.score : (pixelScore ?? variant.performanceScore ?? quickLint.score);
  const badgeLabel = isFallbackDraft ? `Fallback · Auto ${displayScore}%` : `Auto Check ${displayScore}%`;

  return (
    <div className="flex flex-col bg-[#101013] border border-white/10 rounded-2xl overflow-hidden shadow-2xl transition-all hover:border-white/30 group">
      {/* Mini Preview Container */}
      <div
        onClick={() => onApply(variant.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onApply(variant.id);
          }
        }}
        className="relative bg-surface-dark-2 w-full overflow-hidden cursor-pointer group/preview"
        style={{ aspectRatio: `${previewW}/${previewH}` }}
      >
        <div className="absolute inset-0 flex items-center justify-center p-2">
          <div
            className="shrink-0 relative overflow-hidden"
            style={{
              width: previewW,
              height: previewH,
              backgroundColor: previewBg,
              transform: `scale(${Math.min(280 / previewW, 280 / previewH)})`,
              transformOrigin: 'center',
            }}
          >
            <StaticLayerRenderer layers={previewLayers} scale={1} width={previewW} height={previewH} />
          </div>
        </div>

        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/preview:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[1px]">
          <Button
            variant="secondary"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onApply(variant.id);
            }}
            className="bg-white/15 hover:bg-white/25 border-white/25 text-white font-black uppercase text-[8px] tracking-widest"
          >
            Apply to Canvas
          </Button>
        </div>

        <div
          data-testid="variant-qa-badge"
          className="absolute top-3 right-3 px-3 py-1 bg-black/80 backdrop-blur-md rounded-full border border-white/10 flex items-center gap-2"
        >
          <div
            className={`w-2 h-2 rounded-full ${
              isFallbackDraft
                ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                : displayScore >= 80
                  ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                  : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
            }`}
          />
          <span className="text-[10px] font-black text-white">{badgeLabel}</span>
        </div>
      </div>

      {/* Info Section */}
      <div className="p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h4 className="text-white text-xs font-bold uppercase tracking-widest truncate">{variant.themeIdea}</h4>
            <p className="text-gray-400 text-[10px] mt-1 line-clamp-2 leading-relaxed">
              “{variant.performanceReasoning}”
            </p>
          </div>
          <button
            onClick={() => setShowLogic(!showLogic)}
            className={`p-1.5 rounded-lg border transition-all ${showLogic ? 'bg-white text-[#0A0A0C] border-white' : 'bg-white/5 text-zinc-400 border-white/10 hover:text-white hover:bg-white/10'}`}
            title={showLogic ? 'Hide Audit Details' : 'View Audit Details'}
            aria-label={showLogic ? 'Hide Audit Details' : 'View Audit Details'}
            aria-expanded={showLogic}
          >
            <AgentIcons.Search className="w-3 h-3" />
          </button>
        </div>

        {/* Expandable Logic Trace */}
        {showLogic && (
          <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
            {/* Critic Feedback */}
            {variant.criticFeedback && variant.criticFeedback.length > 0 && (
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <AgentIcons.Bot className="w-3 h-3 text-zinc-300" />
                  <span className="text-[9px] font-bold text-zinc-300 uppercase tracking-[0.1em]">
                    Critic Audit Log
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {variant.criticFeedback.map((fb: string, i: number) => (
                    <li key={i} className="text-[10px] text-zinc-400 flex gap-2 leading-tight">
                      <span className="text-zinc-500 font-mono">{i + 1}.</span>
                      {fb}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white/5 border border-white/10 rounded-xl p-2 text-center">
                <span className="block text-[9px] font-bold text-zinc-500 uppercase mb-0.5">Readability</span>
                <span className="text-xs font-bold text-white">{displayScore > 80 ? 'High' : 'Optimal'}</span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await auditRenderedPixelBalance(
                    previewLayers,
                    variant.width || 1080,
                    variant.height || 1080,
                    (variant as any).backgroundColor || '#0B0B0D'
                  );
                  setPixelScore(res.score);
                }}
                className="bg-white/5 hover:bg-white/10 border border-white/15 rounded-xl p-2 text-center transition-colors"
                title="Render 512px offscreen snapshot and run pixel balance & negative-space QA"
              >
                <span className="block text-[9px] font-bold text-zinc-300 uppercase mb-0.5">512px Vision QA</span>
                <span className="text-xs font-bold text-white">{pixelScore !== null ? `${pixelScore}%` : 'Run'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            className="flex-1 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[10px] font-bold uppercase tracking-wider py-2.5 active:scale-95 transition-transform"
            onClick={() => onApply(variant.id)}
          >
            {isStagedOnCanvas
              ? 'Keep This Direction'
              : variant.artboards && variant.artboards.length > 1
                ? `+ Add Campaign (${variant.artboards.length} Boards)`
                : '+ Add to Canvas'}
          </Button>
          {onBranchDirection && (
            <button
              type="button"
              onClick={() => onBranchDirection(variant.id)}
              className="px-2.5 py-2 rounded-lg text-[10px] font-semibold text-gray-400 hover:text-white hover:bg-white/5 transition-colors shrink-0"
              title="Generate 3 more variations in this exact aesthetic direction"
            >
              More Like This
            </button>
          )}
        </div>

        {/* Low-contrast Ghost Quick-Remix Row */}
        <div className="flex items-center gap-3 pt-2 opacity-60 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => {
              onApply(variant.id);
              (useStore.getState() as any).setActiveTab?.(NavTab.MOTION);
            }}
            className="text-[10px] font-medium text-gray-400 hover:text-white transition-colors"
          >
            Animate
          </button>
          <span className="text-gray-700 text-[10px]" aria-hidden="true">
            /
          </span>
          <button
            type="button"
            onClick={() => {
              onApply(variant.id);
              (useStore.getState() as any).setActiveTab?.(NavTab.MOCKUP);
            }}
            className="text-[10px] font-medium text-gray-400 hover:text-white transition-colors"
          >
            Hoodie Mockup
          </button>
          <span className="text-gray-700 text-[10px]" aria-hidden="true">
            /
          </span>
          <button
            type="button"
            onClick={() => {
              onApply(variant.id);
              void (useStore.getState() as any).runAgenticWorkflow?.(
                'Design brief: Restyle this design onto a dark obsidian background with crisp high-contrast white typography'
              );
            }}
            className="text-[10px] font-medium text-gray-400 hover:text-white transition-colors"
          >
            Dark Obsidian
          </button>
        </div>
      </div>
    </div>
  );
};
