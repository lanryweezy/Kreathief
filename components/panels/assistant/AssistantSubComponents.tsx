import React, { useState } from 'react';
import { Icons as AgentIcons } from '../../../constants';
import { useStore } from '../../../store/useStore';
import { generateLayerId } from '../../../utils/layers/layerUtils';
import { parseRichAgentSegments } from '../../../utils/promptEnhancer';
import type { AgentMatchedAsset, AgentToolStep, ChatQuickReply } from '../../../types';

export const RichAgentMessage: React.FC<{ content: string }> = React.memo(({ content }) => {
  const lines = String(content || '').split('\n');
  return (
    <div className="text-[12px] text-zinc-200 leading-relaxed space-y-1 break-words">
      {lines.map((line, lineIdx) => {
        if (!line.trim()) {
          return <div key={lineIdx} className="h-1" />;
        }
        const isBullet = /^\s*[-*]\s+/.test(line);
        const cleanLine = isBullet ? line.replace(/^\s*[-*]\s+/, '') : line;
        const segments = parseRichAgentSegments(cleanLine);

        const rendered = segments.map((seg, segIdx) => {
          if (seg.kind === 'bold') {
            return (
              <strong key={segIdx} className="font-semibold text-white">
                {seg.value}
              </strong>
            );
          }
          if (seg.kind === 'code') {
            return (
              <code
                key={segIdx}
                className="px-1.5 py-0.5 mx-0.5 rounded bg-white/[0.08] border border-white/10 font-mono text-[10.5px] text-zinc-100"
              >
                {seg.value}
              </code>
            );
          }
          if (seg.kind === 'hex') {
            return (
              <span
                key={segIdx}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded bg-white/[0.06] border border-white/10 font-mono text-[10.5px] text-zinc-100 align-baseline"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                  style={{ backgroundColor: seg.value }}
                />
                {seg.value}
              </span>
            );
          }
          return <React.Fragment key={segIdx}>{seg.value}</React.Fragment>;
        });

        if (isBullet) {
          return (
            <div key={lineIdx} className="flex items-start gap-2 pl-1">
              <span className="w-1 h-1 rounded-full bg-zinc-400 mt-2 shrink-0" />
              <span className="flex-1 min-w-0">{rendered}</span>
            </div>
          );
        }
        return <p key={lineIdx}>{rendered}</p>;
      })}
    </div>
  );
});
RichAgentMessage.displayName = 'RichAgentMessage';

export const Studio3DCutoutStrip: React.FC<{
  assets: AgentMatchedAsset[];
  selectedImageLayerId?: string | null;
}> = React.memo(({ assets, selectedImageLayerId }) => {
  if (!assets || assets.length === 0) {
    return null;
  }

  const handleDropAsset = (asset: AgentMatchedAsset, mode: 'add' | 'swap') => {
    const store = useStore.getState();
    const board = store.artboards.find((a) => a.id === store.activeArtboardId) || store.artboards[0];
    const boardW = board?.width || store.canvasSize?.width || 1080;
    const boardH = board?.height || store.canvasSize?.height || 1080;

    if (mode === 'swap' && selectedImageLayerId) {
      store.updateLayer(selectedImageLayerId, {
        src: asset.src,
        name: asset.name,
      } as any);
      store.addToast?.(`Swapped layer with "${asset.name}".`, 'success');
      return;
    }

    const size = Math.min(340, Math.round(Math.min(boardW, boardH) * 0.34));
    store.addLayer({
      id: generateLayerId('img'),
      type: 'image',
      name: asset.name,
      src: asset.src,
      x: Math.round((boardW - size) / 2),
      y: Math.round((boardH - size) / 2),
      width: size,
      height: size,
      opacity: 1,
      rotation: 0,
      locked: false,
      visible: true,
      flipX: false,
      flipY: false,
    } as any);
    store.addToast?.(`Added "${asset.name}" to canvas.`, 'success');
  };

  return (
    <div
      data-testid="agent-3d-cutout-strip"
      className="my-2 rounded-xl bg-[#101013] border border-white/10 p-2.5 space-y-2"
    >
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="font-semibold uppercase tracking-wider text-zinc-300">
          Studio 3D Cutouts ({assets.length})
        </span>
        <span className="text-zinc-500">
          {selectedImageLayerId ? 'Click to swap selected · + to add' : 'Click to drop on canvas'}
        </span>
      </div>
      <div className="flex items-stretch gap-2 overflow-x-auto pb-1 custom-scrollbar">
        {assets.map((asset) => (
          <div
            key={asset.id}
            className="group relative w-[86px] shrink-0 rounded-xl bg-[#16171f] border border-white/10 hover:border-white/30 transition-all overflow-hidden flex flex-col"
          >
            <button
              type="button"
              onClick={() => handleDropAsset(asset, selectedImageLayerId ? 'swap' : 'add')}
              className="w-full aspect-square p-2 flex items-center justify-center bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.06),transparent_70%)] cursor-pointer"
              title={selectedImageLayerId ? `Swap selected image with ${asset.name}` : `Add ${asset.name} onto canvas`}
            >
              <img
                src={asset.src}
                alt={asset.name}
                loading="lazy"
                className="w-full h-full object-contain group-hover:scale-105 transition-transform"
              />
            </button>
            {selectedImageLayerId && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDropAsset(asset, 'add');
                }}
                aria-label={`Add ${asset.name} as new layer`}
                title={`Add ${asset.name} as new layer`}
                className="absolute top-1 right-1 w-5 h-5 rounded-md bg-black/75 hover:bg-white text-white hover:text-black border border-white/20 text-[11px] font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                +
              </button>
            )}
            <div className="px-1.5 py-1 border-t border-white/5 bg-black/30">
              <span className="block text-[9.5px] font-medium text-zinc-200 truncate" title={asset.name}>
                {asset.name}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});
Studio3DCutoutStrip.displayName = 'Studio3DCutoutStrip';

export const ToolStepsFeed: React.FC<{ steps: AgentToolStep[]; defaultExpanded?: boolean }> = React.memo(
  ({ steps, defaultExpanded = false }) => {
    const [expanded, setExpanded] = useState(defaultExpanded);
    if (!steps || steps.length === 0) {
      return null;
    }

    const runningCount = steps.filter((s) => s.status === 'running').length;
    const errorCount = steps.filter((s) => s.status === 'error').length;
    const totalMs = steps.reduce((acc, s) => acc + (s.durationMs || 0), 0);
    const durationLabel = totalMs >= 1000 ? `${(totalMs / 1000).toFixed(1)}s` : `${totalMs}ms`;

    return (
      <div
        data-testid="agent-tool-steps"
        className="my-2 rounded-xl bg-[#101013] border border-white/10 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors"
        >
          <span className="flex items-center gap-2 min-w-0">
            {runningCount > 0 ? (
              <span className="w-2.5 h-2.5 rounded-full border-2 border-white/30 border-t-white animate-spin shrink-0" />
            ) : errorCount > 0 ? (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
            ) : (
              <AgentIcons.Check className="w-3 h-3 text-emerald-400 shrink-0" />
            )}
            <span className="text-[11px] font-medium text-zinc-200 truncate">
              {runningCount > 0
                ? steps[steps.length - 1]?.label || 'Executing studio action...'
                : `${steps.length} studio ${steps.length === 1 ? 'action' : 'actions'}`}
            </span>
          </span>
          <span className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-500 shrink-0">
            {totalMs > 0 && runningCount === 0 && <span>{durationLabel}</span>}
            {expanded ? (
              <AgentIcons.ChevronUp className="w-3 h-3 text-zinc-400" />
            ) : (
              <AgentIcons.ChevronDown className="w-3 h-3 text-zinc-400" />
            )}
          </span>
        </button>

        {expanded && (
          <div className="px-3 pb-2.5 pt-1 border-t border-white/5 space-y-1.5">
            {steps.map((step) => (
              <div key={step.id} className="flex items-start justify-between gap-2 text-[11px]">
                <div className="flex items-start gap-2 min-w-0">
                  <span
                    className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${
                      step.status === 'running'
                        ? 'bg-white animate-pulse'
                        : step.status === 'error'
                          ? 'bg-red-400'
                          : 'bg-emerald-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="font-medium text-zinc-200">{step.label}</span>
                    {step.summary && (
                      <p className="text-[10px] text-zinc-400 leading-snug mt-0.5 break-words">{step.summary}</p>
                    )}
                  </div>
                </div>
                {typeof step.durationMs === 'number' && step.durationMs > 0 && (
                  <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                    {step.durationMs >= 1000 ? `${(step.durationMs / 1000).toFixed(1)}s` : `${step.durationMs}ms`}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
);
ToolStepsFeed.displayName = 'ToolStepsFeed';

export const ClarificationPicker: React.FC<{
  quickReplies?: ChatQuickReply[];
  selectionMode?: 'single' | 'multi';
  needsClarification?: boolean;
  onSubmit: (prompt: string) => void;
}> = React.memo(({ quickReplies = [], selectionMode = 'single', needsClarification, onSubmit }) => {
  const [selectedPrompts, setSelectedPrompts] = useState<string[]>([]);
  const [customText, setCustomText] = useState('');
  const isMulti = selectionMode === 'multi';

  const toggleMulti = (prompt: string) => {
    setSelectedPrompts((prev) => (prev.includes(prompt) ? prev.filter((p) => p !== prompt) : [...prev, prompt]));
  };

  if (!needsClarification && quickReplies.length === 0) {
    return null;
  }

  return (
    <div className="mt-2.5 space-y-2.5">
      {quickReplies.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {quickReplies.map((reply, rIdx) => {
            const isSelected = selectedPrompts.includes(reply.prompt);
            return (
              <button
                key={rIdx}
                type="button"
                role={isMulti ? 'checkbox' : 'radio'}
                aria-checked={isSelected}
                onClick={() => {
                  if (isMulti) {
                    toggleMulti(reply.prompt);
                  } else {
                    setSelectedPrompts([reply.prompt]);
                    onSubmit(reply.prompt);
                  }
                }}
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-micro font-semibold transition-all ${
                  isSelected
                    ? 'bg-white/15 border-white/40 text-white'
                    : 'bg-white/[0.04] hover:bg-white/12 border-white/10 hover:border-white/30 text-zinc-200 hover:text-white'
                }`}
              >
                {needsClarification && (
                  <span
                    className={`w-3.5 h-3.5 flex items-center justify-center shrink-0 border ${
                      isMulti ? 'rounded' : 'rounded-full'
                    } ${isSelected ? 'bg-white border-white text-[#0A0A0C]' : 'border-white/30 bg-black/30'}`}
                  >
                    {isSelected &&
                      (isMulti ? (
                        <AgentIcons.Check className="w-2.5 h-2.5 text-[#0A0A0C]" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0A0A0C]" />
                      ))}
                  </span>
                )}
                <span>{reply.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {isMulti && selectedPrompts.length > 0 && (
        <button
          type="button"
          onClick={() => {
            onSubmit(selectedPrompts.join(' and '));
            setSelectedPrompts([]);
          }}
          className="px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white text-micro font-bold text-[#0A0A0C] uppercase tracking-wider transition-colors"
        >
          Apply Selected ({selectedPrompts.length})
        </button>
      )}

      {needsClarification && (
        <div className="flex gap-1.5 pt-1">
          <input
            type="text"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && customText.trim()) {
                e.preventDefault();
                onSubmit(customText.trim());
                setCustomText('');
              }
            }}
            placeholder="Or type your direction here..."
            aria-label="Reply to agent question"
            className="flex-1 min-w-0 bg-[#101013] border border-white/15 focus:border-white/40 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={!customText.trim()}
            onClick={() => {
              if (customText.trim()) {
                onSubmit(customText.trim());
                setCustomText('');
              }
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-white disabled:opacity-30 text-micro font-bold text-[#0A0A0C] transition-colors"
          >
            Reply
          </button>
        </div>
      )}
    </div>
  );
});
ClarificationPicker.displayName = 'ClarificationPicker';
