import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Button } from '../Button';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { VariantCard } from '../agent/VariantCard';
import { ClarificationCard } from '../agent/ClarificationCard';
import { A2UISurfaceRenderer } from '../agent/A2UISurfaceRenderer';
import { Icons as AgentIcons } from '../../constants';
import { AgentMatchedAsset, AgentToolStep, ChatQuickReply } from '../../types';
import { generateLayerId } from '../../utils/layers/layerUtils';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { classifyUserIntentFast } from '../../services/systemOneDecisionEngine';
import { resolveUnifiedExecutionRoute } from '../../store/slices/unifiedAiSlice';
import { AI_CREDIT_COSTS, formatCreditCost, getGenerationCreditCost } from '../../config/creditCosts';
import { getAIErrorMessage } from '../../utils/errorMessages';
import { BrandLoader } from '../BrandLoader';
import { getStyleById, getStylesByCategory } from '../../services/designStyleDatabase';
import { AI_MODELS, DEFAULT_MODEL } from '../../config/aiModels';
import {
  enhanceCreativeBrief,
  filterSlashCommands,
  parseRichAgentSegments,
  type StudioSlashCommand,
} from '../../utils/promptEnhancer';
import {
  build2027TrendWorkflowPlan,
  TREND_WORKFLOWS_2027,
  type TrendWorkflow2027Id,
} from '../../services/trendWorkflows2027';

const RichAgentMessage: React.FC<{ content: string }> = ({ content }) => {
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
};

const Studio3DCutoutStrip: React.FC<{
  assets: AgentMatchedAsset[];
  selectedImageLayerId?: string | null;
}> = ({ assets, selectedImageLayerId }) => {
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
};

const ToolStepsFeed: React.FC<{ steps: AgentToolStep[]; defaultExpanded?: boolean }> = ({
  steps,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  if (!steps || steps.length === 0) {
    return null;
  }

  const runningCount = steps.filter((s) => s.status === 'running').length;
  const errorCount = steps.filter((s) => s.status === 'error').length;
  const totalMs = steps.reduce((acc, s) => acc + (s.durationMs || 0), 0);
  const durationLabel = totalMs >= 1000 ? `${(totalMs / 1000).toFixed(1)}s` : `${totalMs}ms`;

  return (
    <div data-testid="agent-tool-steps" className="my-2 rounded-xl bg-[#101013] border border-white/10 overflow-hidden">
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
};

const ClarificationPicker: React.FC<{
  quickReplies?: ChatQuickReply[];
  selectionMode?: 'single' | 'multi';
  needsClarification?: boolean;
  onSubmit: (prompt: string) => void;
}> = ({ quickReplies = [], selectionMode = 'single', needsClarification, onSubmit }) => {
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
};

interface AssistantPanelProps {
  getCanvasSnapshot?: () => Promise<string>;
  onStartDesign?: (prompt: string) => void;
  onClose?: () => void;
}

const EMPTY_TOOL_STEPS: AgentToolStep[] = [];
const EMPTY_BRAND_KITS: any[] = [];
const EMPTY_LASSO_POINTS: any[] = [];
const EMPTY_SNAPSHOTS: any[] = [];
const EMPTY_CONVERSATION: any[] = [];
const EMPTY_ARTBOARDS: any[] = [];
const EMPTY_SELECTED_IDS: string[] = [];
const EMPTY_VARIANTS: any[] = [];
const EMPTY_THINKING_LOG: any[] = [];
const EMPTY_A2UI_SURFACES: any[] = [];

export const AssistantPanel: React.FC<AssistantPanelProps> = ({ onClose }) => {
  const {
    agentStatus,
    agentVariants,
    agentError,
    agentIntent,
    thinkingLog,
    cancelAgenticWorkflow,
    runAgenticRefine,
    applyAgentVariant,
    branchAgentVariantDirection,
    resetAgentState,
    resetUnifiedSession,
    selectedLayerIds,
    styleReference,
    setStyleReference,
    clearStyleReference,

    // AI Assistant (Chat/Critique) state
    conversationHistory,
    isAnalyzing,
    currentCritique,
    enhancedCritique,
    sendMessage,
    clearConversation,
    applySuggestion,
    dismissSuggestion,
    restoreTurnCheckpoint,
    previewTurnCheckpoint,
    previewingCheckpointMessageId,
    streamingToolSteps,
    artboards,
    activeArtboardId,
    spatialPin,
    isSpatialPinMode,
    setSpatialPinMode,
    clearSpatialPin,
    runMotionDirector,
    submitUnifiedPrompt,
    canvasSize,
    remixFacetControls,
    activeA2UISurfaces,
    handleA2UIAction,
    dismissA2UISurface,
    revertA2UISurface,
    runBrandGuardrailA2UIAudit,
    streamingResponseText,
    streamingStepStatus,
    lockedProductReference,
    pinSelectedLayerAsProduct,
    clearLockedProductReference,
    credits,
    brandKits,
    activeBrandKitId,
    useBrandInPrompts,
    setActiveBrandKitId,
    setUseBrandInPrompts,
    lassoPoints,
    cancelLasso,
    snapshots,
    setShowVersionDiff,
    selectedAiModel,
    setSelectedAiModel,
  } = useStore(
    useShallow((state) => ({
      agentStatus: state.agentStatus,
      agentVariants: Array.isArray(state.agentVariants) ? state.agentVariants : EMPTY_VARIANTS,
      agentError: state.agentError,
      agentIntent: state.agentIntent,
      thinkingLog: Array.isArray(state.thinkingLog) ? state.thinkingLog : EMPTY_THINKING_LOG,
      cancelAgenticWorkflow: state.cancelAgenticWorkflow,
      runAgenticRefine: state.runAgenticRefine,
      runMotionDirector: state.runMotionDirector,
      applyAgentVariant: state.applyAgentVariant,
      branchAgentVariantDirection: state.branchAgentVariantDirection,
      resetAgentState: state.resetAgentState,
      resetUnifiedSession: (state as any).resetUnifiedSession,
      selectedLayerIds: Array.isArray(state.selectedLayerIds) ? state.selectedLayerIds : EMPTY_SELECTED_IDS,
      styleReference: state.styleReference,
      setStyleReference: state.setStyleReference,
      clearStyleReference: state.clearStyleReference,
      submitUnifiedPrompt: state.submitUnifiedPrompt,
      canvasSize: state.canvasSize,
      remixFacetControls: state.remixFacetControls,
      activeA2UISurfaces: Array.isArray(state.activeA2UISurfaces) ? state.activeA2UISurfaces : EMPTY_A2UI_SURFACES,
      handleA2UIAction: state.handleA2UIAction,
      dismissA2UISurface: state.dismissA2UISurface,
      revertA2UISurface: (state as any).revertA2UISurface,
      runBrandGuardrailA2UIAudit: state.runBrandGuardrailA2UIAudit,
      streamingResponseText: (state as any).streamingResponseText || '',
      streamingStepStatus: (state as any).streamingStepStatus || null,
      streamingToolSteps: (Array.isArray((state as any).streamingToolSteps)
        ? (state as any).streamingToolSteps
        : EMPTY_TOOL_STEPS) as AgentToolStep[],
      previewingCheckpointMessageId: (state as any).previewingCheckpointMessageId || null,
      restoreTurnCheckpoint: (state as any).restoreTurnCheckpoint,
      previewTurnCheckpoint: (state as any).previewTurnCheckpoint,
      lockedProductReference: (state as any).lockedProductReference || null,
      pinSelectedLayerAsProduct: (state as any).pinSelectedLayerAsProduct,
      clearLockedProductReference: (state as any).clearLockedProductReference,
      credits: (state as any).credits,
      brandKits: Array.isArray((state as any).brandKits) ? (state as any).brandKits : EMPTY_BRAND_KITS,
      activeBrandKitId: (state as any).activeBrandKitId || null,
      useBrandInPrompts: (state as any).useBrandInPrompts !== false,
      setActiveBrandKitId: (state as any).setActiveBrandKitId,
      setUseBrandInPrompts: (state as any).setUseBrandInPrompts,
      lassoPoints: Array.isArray((state as any).lassoPoints) ? (state as any).lassoPoints : EMPTY_LASSO_POINTS,
      cancelLasso: (state as any).cancelLasso,
      snapshots: Array.isArray((state as any).snapshots) ? (state as any).snapshots : EMPTY_SNAPSHOTS,
      setShowVersionDiff: (state as any).setShowVersionDiff,

      conversationHistory: Array.isArray(state.conversationHistory) ? state.conversationHistory : EMPTY_CONVERSATION,
      isAnalyzing: state.isAnalyzing,
      currentCritique: state.currentCritique,
      enhancedCritique: state.enhancedCritique,
      sendMessage: state.sendMessage,
      clearConversation: state.clearConversation,
      applySuggestion: state.applySuggestion,
      dismissSuggestion: state.dismissSuggestion,
      artboards: Array.isArray(state.artboards) ? state.artboards : EMPTY_ARTBOARDS,
      activeArtboardId: state.activeArtboardId,
      spatialPin: state.spatialPin,
      isSpatialPinMode: Boolean((state as any).isSpatialPinMode),
      setSpatialPinMode: (state as any).setSpatialPinMode,
      clearSpatialPin: state.clearSpatialPin,
      selectedAiModel: state.selectedAiModel || DEFAULT_MODEL,
      setSelectedAiModel: state.setSelectedAiModel,
    }))
  );

  const activeArtboard = artboards.find((a: any) => a.id === activeArtboardId);
  const hasLayers = Boolean(activeArtboard && activeArtboard.layers.length > 0);
  const selectedLayers = activeArtboard
    ? activeArtboard.layers.filter((l: any) => (selectedLayerIds || []).includes(l.id))
    : [];
  const isRefining = selectedLayers.length > 0;

  const [input, setInput] = useState(agentIntent || '');
  const [showStudioTools, setShowStudioTools] = useState(false);
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(null);
  const [showStylePicker, setShowStylePicker] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [slashIndex, setSlashIndex] = useState(0);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const activeModelObj = useMemo(
    () =>
      AI_MODELS.find((m) => m.id === selectedAiModel) || AI_MODELS.find((m) => m.id === DEFAULT_MODEL) || AI_MODELS[0],
    [selectedAiModel]
  );

  const slashCandidates = useMemo(() => filterSlashCommands(input), [input]);

  useEffect(() => {
    setSlashIndex(0);
  }, [slashCandidates.length]);

  const applySlashCommand = (cmd: StudioSlashCommand) => {
    setInput(cmd.prompt);
    textareaRef.current?.focus();
  };

  const curatedStyles = useMemo(() => {
    const trending = getStylesByCategory('trending');
    const classics = ['swiss', 'neo-brutalism', 'editorial-luxury', 'japandi', 'y2k']
      .map((id) => getStyleById(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    const seen = new Set<string>();
    return [...trending, ...classics].filter((s) => {
      if (seen.has(s.id)) {
        return false;
      }
      seen.add(s.id);
      return true;
    });
  }, []);

  const selectedStyleEntry = useMemo(
    () => (selectedStyleId ? getStyleById(selectedStyleId) || null : null),
    [selectedStyleId]
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const logEndRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Memoize System 1 preview classification instead of calling it 5x per keystroke
  const isCanvasEdit = useMemo(() => {
    const trimmed = input.trim();
    if (!trimmed) {
      return false;
    }
    const intent = classifyUserIntentFast({
      prompt: trimmed,
      hasStyleReference: Boolean(styleReference),
      activeLayerCount: activeArtboard ? activeArtboard.layers.length : 0,
      canvasSize: canvasSize || { width: 1080, height: 1080 },
    });
    return resolveUnifiedExecutionRoute(intent.decision) === 'copilot_mutation';
  }, [input, styleReference, activeArtboard, canvasSize]);

  // Inline @Layer mention autocomplete query extraction
  const activeMentionMatch = useMemo(() => {
    const match = input.match(/(?:^|\s)@([A-Za-z0-9_-]{0,30})$/);
    if (!match) {
      return null;
    }
    return {
      query: match[1].toLowerCase(),
      startOffset: input.length - match[1].length - 1,
    };
  }, [input]);

  const mentionCandidates = useMemo(() => {
    if (!activeMentionMatch) {
      return [];
    }
    const q = activeMentionMatch.query;
    const items: Array<{ id: string; label: string; kind: string }> = [];

    for (const l of activeArtboard?.layers || []) {
      const name = String(l.name || l.type || '').trim();
      const text = l.type === 'text' ? String((l as any).text || '').toLowerCase() : '';
      if (!q || name.toLowerCase().includes(q) || text.includes(q)) {
        items.push({ id: `layer:${l.id}`, label: name || l.id, kind: l.type });
      }
    }

    for (const bk of brandKits || []) {
      const name = String(bk.name || '').trim();
      if (name && (!q || name.toLowerCase().includes(q) || 'brand'.includes(q))) {
        items.push({ id: `brand:${bk.id}`, label: name, kind: 'brand' });
      }
    }

    if ((artboards || []).length > 1) {
      for (const ab of artboards || []) {
        const name = String(ab.name || ab.id).trim();
        if (!q || name.toLowerCase().includes(q) || 'artboard'.includes(q)) {
          items.push({ id: `board:${ab.id}`, label: name, kind: 'artboard' });
        }
      }
    }

    return items.slice(0, 7);
  }, [activeMentionMatch, activeArtboard, brandKits, artboards]);

  useEffect(() => {
    setMentionIndex(0);
  }, [activeMentionMatch?.query]);

  const insertLayerMention = (candidate: { id: string; label: string; kind: string }) => {
    if (!activeMentionMatch) {
      return;
    }
    const rawName = candidate.label.trim();
    const formatted = /\s/.test(rawName) ? `@"${rawName}" ` : `@${rawName} `;
    const prefix = input.slice(0, activeMentionMatch.startOffset);
    setInput(`${prefix}${formatted}`);
    textareaRef.current?.focus();
  };

  const handleReferenceUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      await setStyleReference(dataUrl, file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleComposerPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) {
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void handleReferenceUpload(file);
          return;
        }
      }
    }
  };

  useEffect(() => {
    if (agentStatus === 'done' && scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [agentStatus]);

  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [thinkingLog]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [conversationHistory.length, isAnalyzing, streamingResponseText, streamingToolSteps.length]);

  useEffect(() => {
    const onInsufficientCredits = (event: Event) => {
      const detail = (event as CustomEvent)?.detail;
      (useStore.getState() as any).emitBillingUpgradeA2UISurface?.(detail);
    };
    window.addEventListener('kreathief:insufficient-credits', onInsufficientCredits);
    return () => {
      window.removeEventListener('kreathief:insufficient-credits', onInsufficientCredits);
    };
  }, []);

  const handleStartWorkflow = () => {
    const trimmed = input.trim();
    if (!trimmed) {
      return;
    }
    void submitUnifiedPrompt(trimmed, { selectedStyleId });
    setInput('');
  };

  const handleNewChat = () => {
    if (typeof resetUnifiedSession === 'function') {
      resetUnifiedSession(true);
    } else {
      clearConversation();
      resetAgentState();
    }
  };

  const activeBrandKit = useMemo(
    () => (brandKits || []).find((bk: any) => bk.id === activeBrandKitId) || null,
    [brandKits, activeBrandKitId]
  );

  const cycleBrandKit = () => {
    if (!brandKits || brandKits.length === 0) {
      return;
    }
    if (!useBrandInPrompts || !activeBrandKitId) {
      setActiveBrandKitId?.(brandKits[0].id);
      setUseBrandInPrompts?.(true);
      return;
    }
    const idx = brandKits.findIndex((bk: any) => bk.id === activeBrandKitId);
    if (idx === brandKits.length - 1) {
      setUseBrandInPrompts?.(false);
    } else {
      setActiveBrandKitId?.(brandKits[idx + 1].id);
      setUseBrandInPrompts?.(true);
    }
  };

  const renderStatus = () => {
    const STAGES: Array<{ id: string; label: string }> = [
      { id: 'strategy', label: 'Researching brief' },
      { id: 'creative', label: 'Art-directing layouts' },
      { id: 'searching', label: 'Sourcing assets' },
      { id: 'rendering', label: 'Compositing layers' },
      { id: 'critic', label: 'Visual critic reviewing' },
      { id: 'performance', label: 'Scoring impact' },
    ];
    const idx = STAGES.findIndex((s) => s.id === agentStatus);
    const current = STAGES[idx];

    return (
      <div className="space-y-4 py-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-micro font-bold text-white uppercase tracking-widest flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            {current ? current.label : 'Working...'}
          </span>
          {idx >= 0 && (
            <span className="text-micro font-mono text-zinc-500">
              {idx + 1}/{STAGES.length}
            </span>
          )}
        </div>
        <div className="flex gap-1">
          {STAGES.map((s, i) => (
            <div
              key={s.id}
              className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                i < idx ? 'bg-emerald-500/80' : i === idx ? 'bg-white animate-pulse' : 'bg-white/10'
              }`}
            />
          ))}
        </div>

        {/* Clean Studio Activity Log */}
        <div className="rounded-2xl overflow-hidden bg-[#101013] border border-white/10 mt-3">
          <div className="px-3.5 py-2 border-b border-white/5 bg-black/40 flex items-center justify-between">
            <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-widest">Activity Log</span>
            <span className="text-[10px] font-mono text-zinc-500">{(thinkingLog || []).length} events</span>
          </div>

          <div className="p-3.5 space-y-2 max-h-[160px] overflow-y-auto custom-scrollbar font-mono text-micro">
            {(thinkingLog || []).slice(-12).map((event: any, i: number, arr: any[]) => (
              <div key={event.id} className="flex gap-2.5 animate-in fade-in slide-in-from-bottom-1 duration-300">
                <span className="text-zinc-600 shrink-0 select-none hidden sm:block">
                  {new Date(event.timestamp || Date.now()).toLocaleTimeString('en-US', {
                    hour12: false,
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
                <div className="min-w-0">
                  <span
                    className={`uppercase tracking-tight mr-2 ${i === arr.length - 1 ? 'text-white font-bold' : 'text-zinc-500'}`}
                  >
                    [{event.agent}]
                  </span>
                  <span className={i === arr.length - 1 ? 'text-zinc-100' : 'text-zinc-400'}>{event.message}</span>
                </div>
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </div>
      </div>
    );
  };

  const isBusyGenerating =
    agentStatus !== 'idle' &&
    agentStatus !== 'done' &&
    agentStatus !== 'clarifying' &&
    agentStatus !== 'planning' &&
    agentStatus !== 'error';

  const handleApply2027Trend = (workflowId: TrendWorkflow2027Id, slashCommand: string) => {
    const state = useStore.getState();
    const board = state.artboards.find((a) => a.id === state.activeArtboardId) || state.artboards[0];
    if (!board || board.layers.length === 0) {
      setInput(`${slashCommand} `);
      return;
    }
    const plan = build2027TrendWorkflowPlan(board, workflowId);
    state.saveToHistory?.();
    state.setCanvasBackgroundColor(plan.backgroundColor);
    for (const upd of plan.layerUpdates) {
      state.updateLayer(upd.id, upd.patch);
    }
    for (const added of plan.addedLayers) {
      state.addLayer(added);
    }
    state.addToast?.(`${plan.workflow.name} applied (undoable with Ctrl+Z)`, 'success');
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A0C] z-[110]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 bg-[#101013]/95 backdrop-blur-xl flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
            <AgentIcons.Sparkles className="w-3.5 h-3.5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-white text-xs tracking-wide leading-none">Kreathief Agent</h3>
            <span className="text-micro text-zinc-400 font-mono flex items-center gap-1.5 mt-1">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isBusyGenerating || isAnalyzing ? 'bg-white animate-pulse' : 'bg-emerald-400'
                }`}
              />
              {isAnalyzing ? 'Editing canvas' : agentStatus === 'idle' ? 'Ready' : agentStatus}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 relative">
          <button
            type="button"
            data-testid="agent-model-switcher"
            onClick={() => setShowModelPicker((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-zinc-200 hover:text-white transition-colors max-w-[120px]"
            title={`Active AI model: ${activeModelObj?.name || 'Claude Sonnet 5.5'} — click to switch`}
            aria-expanded={showModelPicker}
          >
            <span className="px-1 py-0.5 rounded bg-white/10 text-[8.5px] font-mono text-zinc-300 shrink-0">
              {activeModelObj?.icon || 'PRO'}
            </span>
            <span className="truncate">{activeModelObj?.name?.split(' ').slice(0, 2).join(' ') || 'Model'}</span>
          </button>

          {showModelPicker && (
            <div
              data-testid="agent-model-popover"
              className="absolute right-0 top-9 w-56 rounded-xl bg-[#141418] border border-white/15 shadow-2xl p-1.5 z-50 space-y-0.5"
            >
              <div className="px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                Creative Director Model
              </div>
              {AI_MODELS.map((m) => {
                const isSelected = m.id === selectedAiModel;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedAiModel?.(m.id);
                      setShowModelPicker(false);
                    }}
                    className={`w-full px-2 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-white/12 text-white' : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold truncate">{m.name}</div>
                      <div className="text-[9.5px] text-zinc-500">{m.provider}</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono text-zinc-300 shrink-0">
                      {m.icon}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {snapshots.length > 0 && typeof setShowVersionDiff === 'function' && (
            <button
              type="button"
              onClick={() => setShowVersionDiff(true)}
              className="text-micro font-semibold text-zinc-400 hover:text-white transition-colors px-2 py-1 rounded-lg hover:bg-white/10"
              aria-label="Compare Saved Versions"
              title="Open side-by-side Version Comparison"
            >
              Diff
            </button>
          )}
          {(conversationHistory.length > 0 || agentStatus !== 'idle' || agentVariants.length > 0) && (
            <button
              type="button"
              onClick={handleNewChat}
              className="text-micro font-semibold text-zinc-400 hover:text-white transition-colors px-2 py-1 rounded-lg hover:bg-white/10"
              aria-label="New Chat"
            >
              New Chat
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close Agent Panel"
            >
              <AgentIcons.X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
        {/* Prompt-first Splash Screen when idle */}
        {agentStatus === 'idle' && conversationHistory.length === 0 && !isAnalyzing && (
          <div className="space-y-5 pt-1">
            <div className="p-4 rounded-2xl bg-[#101013] border border-white/10">
              <h4 className="text-sm font-semibold text-white tracking-tight">Creative Director</h4>
              <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                Generate multi-direction concepts side by side on the canvas, paste a visual reference, type{' '}
                <span className="text-zinc-200 font-mono">@Layer</span> to target layers, or type{' '}
                <span className="text-zinc-200 font-mono">/</span> for instant studio commands.
              </p>
            </div>

            {/* 1-Click 2027 Trend Workflows */}
            <div className="space-y-2" data-testid="trend-workflows-2027-strip">
              <div className="flex items-center justify-between px-1">
                <span className="text-micro font-semibold text-zinc-400 uppercase tracking-widest">
                  2027 Trend Workflows
                </span>
                <span className="text-[9px] font-mono text-zinc-500">
                  {hasLayers ? '1-click apply' : '1-click prompt'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {TREND_WORKFLOWS_2027.map((wf) => (
                  <button
                    key={wf.id}
                    type="button"
                    data-testid={`trend-wf-btn-${wf.id}`}
                    onClick={() => handleApply2027Trend(wf.id, wf.slashCommand)}
                    className="text-left px-2.5 py-2 bg-[#101013] hover:bg-white/[0.07] border border-white/10 hover:border-white/25 rounded-xl transition-all group"
                    title={wf.tagline}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0 border border-white/25"
                          style={{ backgroundColor: wf.palette.accent }}
                        />
                        <span className="text-[11px] font-semibold text-zinc-200 group-hover:text-white truncate">
                          {wf.name.split(' & ')[0]}
                        </span>
                      </span>
                      <span className="text-[9px] font-mono text-zinc-500 shrink-0">{wf.slashCommand}</span>
                    </div>
                    <span className="text-[9.5px] text-zinc-500 line-clamp-1 mt-0.5 block">{wf.tagline}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-micro font-semibold text-zinc-500 uppercase tracking-widest block px-1">
                Starter Briefs
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  {
                    label: 'Avant-Garde Chrome Poster',
                    prompt:
                      'Avant-garde liquid chrome 3D sculptural lettering poster on obsidian black, metallic reflections, brutalist corner micro-typography with hairline rules',
                  },
                  {
                    label: 'Commercial Beverage Launch',
                    prompt:
                      'High-impact commercial citrus soda ad on warm ivory backdrop, giant vivid forest green block lettering behind an angled condensation-beaded green can with flying lemon slices, lime wedges, mint leaves, and a navy circular price badge',
                  },
                  {
                    label: 'Fintech Product Launch Ad',
                    prompt:
                      'Modern fintech square ad on deep forest green, bold lime-green and white split headline, 3/4 angled smartphone mockup hero-cutout with floating 3D coins, neon pill CTA button and app store badges',
                  },
                  {
                    label: 'Tech Summit Keynote Poster',
                    prompt:
                      'Editorial African AI Summit poster in Lagos, obsidian monochrome with crisp silver grid lines, bold display headline and 3 structured speaker cards',
                  },
                  {
                    label: 'Afrobeats Concert Story',
                    prompt:
                      'High-energy Afrobeats live concert 9:16 Instagram story, bold kinetic display typography, warm amber spotlights, ticket CTA footer',
                  },
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setInput(preset.prompt)}
                    className="text-left px-3 py-2.5 bg-[#101013] hover:bg-white/[0.06] border border-white/10 hover:border-white/25 rounded-xl transition-all group"
                  >
                    <span className="text-micro font-semibold text-zinc-200 group-hover:text-white block">
                      {preset.label}
                    </span>
                    <span className="text-micro text-zinc-500 line-clamp-1 mt-0.5">{preset.prompt}</span>
                  </button>
                ))}
              </div>
            </div>

            {hasLayers && !isRefining && (
              <div className="pt-4 text-left space-y-2 border-t border-white/10">
                <span className="text-micro font-semibold text-zinc-400 uppercase tracking-widest block px-1">
                  Art Direction Restyle
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    {
                      label: 'Swiss Minimalist',
                      prompt:
                        'Redesign with a Swiss Minimalist aesthetic: strict grid, ample negative space, clean sans-serif typography, restrained palette.',
                    },
                    {
                      label: 'Editorial Luxury',
                      prompt:
                        'Redesign with an Editorial Luxury aesthetic: refined serif typography, muted warm tones, magazine hierarchy.',
                    },
                    {
                      label: 'Brutalist Bold',
                      prompt:
                        'Redesign with a Brutalist aesthetic: raw edges, high contrast typography, neo-grotesque scale.',
                    },
                    {
                      label: 'Kinetic Motion',
                      prompt: 'Cinematic staggered entrance choreography for every element.',
                      isMotion: true,
                    },
                  ].map((style, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (style.isMotion) {
                          void runMotionDirector(style.prompt);
                          return;
                        }
                        if (!activeArtboard) {
                          return;
                        }
                        void runAgenticRefine(
                          style.prompt,
                          activeArtboard.layers.map((l: any) => l.id)
                        );
                      }}
                      className="px-2.5 py-2 bg-[#101013] hover:bg-white/10 border border-white/10 hover:border-white/25 rounded-xl transition-all text-center"
                    >
                      <span className="text-micro font-semibold text-zinc-200 hover:text-white">{style.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick Surgical Refinement Chips (shown above chat only when idle & no history) */}
        {isRefining &&
          conversationHistory.length === 0 &&
          !(activeA2UISurfaces || []).some(
            (s) =>
              s.kind === 'live_properties' &&
              !s.dismissed &&
              selectedLayers.some((l: any) => l.id === s.dataModel?.layerId)
          ) && (
            <div className="bg-[#101013] border border-white/10 rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <AgentIcons.Wand className="w-3.5 h-3.5 text-zinc-300" />
                  <span className="text-micro font-semibold text-zinc-300 uppercase tracking-widest">
                    Selection Actions
                  </span>
                </div>
                <span className="text-micro text-zinc-500 truncate max-w-[140px]">
                  {selectedLayers.length === 1
                    ? `${selectedLayers[0].name || selectedLayers[0].type}`
                    : `${selectedLayers.length} layers`}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(selectedLayers[0]?.type === 'text'
                  ? [
                      'Make text bigger',
                      'Make it bold',
                      'Center on canvas',
                      'Audit and fix contrast',
                      'Rewrite punchier',
                    ]
                  : selectedLayers[0]?.type === 'image'
                    ? ['Remove background', 'Upscale image', 'Explode layers', 'Center on canvas']
                    : ['Make bigger', 'Center on canvas', 'Apply brand kit', 'Round corners to 24px']
                ).map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void sendMessage(chip)}
                    className="px-2.5 py-1 bg-white/[0.04] hover:bg-white/12 border border-white/10 hover:border-white/25 rounded-full text-micro font-medium text-zinc-200 hover:text-white transition-all"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

        {/* Chat History Thread */}
        {conversationHistory.length > 0 && (
          <div className="space-y-5 pt-1">
            {conversationHistory.map((msg, idx) => {
              const hasCheckpoint = Boolean(msg.role === 'assistant' && msg.turnCheckpoint);
              const isPreviewing = previewingCheckpointMessageId === msg.id;

              return (
                <div
                  key={msg.id}
                  className="flex gap-3 items-start animate-in fade-in slide-in-from-bottom-2 duration-300"
                >
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border ${
                      msg.role === 'user'
                        ? 'bg-white/[0.06] border-white/10 text-zinc-300'
                        : 'bg-[#FAFAFA] border-white text-[#0A0A0C]'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    ) : (
                      <AgentIcons.Sparkles className="w-3.5 h-3.5" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 mt-0.5">
                    <div className="text-micro font-semibold text-zinc-400 mb-1 flex items-center justify-between gap-2 uppercase tracking-widest">
                      <span className="flex items-center gap-2">
                        <span>{msg.role === 'user' ? 'You' : 'Agent'}</span>
                        {msg.needsClarification && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-micro font-semibold text-amber-300 normal-case tracking-normal">
                            Needs Input
                          </span>
                        )}
                      </span>

                      <div className="flex items-center gap-1 normal-case tracking-normal">
                        {hasCheckpoint && typeof previewTurnCheckpoint === 'function' && (
                          <button
                            type="button"
                            onPointerDown={() => previewTurnCheckpoint(msg.id)}
                            onPointerUp={() => previewTurnCheckpoint(null)}
                            onPointerLeave={() => {
                              if (isPreviewing) {
                                previewTurnCheckpoint(null);
                              }
                            }}
                            onPointerCancel={() => previewTurnCheckpoint(null)}
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold transition-colors select-none ${
                              isPreviewing
                                ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                                : 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-300 hover:text-white'
                            }`}
                            title="Press and hold to compare the canvas before this turn"
                          >
                            {isPreviewing ? 'Before' : 'Compare'}
                          </button>
                        )}

                        {hasCheckpoint && typeof restoreTurnCheckpoint === 'function' ? (
                          <button
                            type="button"
                            onClick={() => restoreTurnCheckpoint(msg.id)}
                            className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-zinc-300 hover:text-white transition-colors"
                            title="Revert canvas to before this turn"
                          >
                            Revert
                          </button>
                        ) : (
                          msg.role === 'assistant' &&
                          idx === conversationHistory.length - 1 &&
                          hasLayers &&
                          msg.didMutate !== false && (
                            <button
                              type="button"
                              onClick={() => useStore.getState().undo()}
                              className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-zinc-300 hover:text-white transition-colors"
                            >
                              Undo
                            </button>
                          )
                        )}
                        {msg.role === 'assistant' && msg.content && (
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(msg.content);
                              setCopiedMsgId(msg.id);
                              setTimeout(() => setCopiedMsgId((cur) => (cur === msg.id ? null : cur)), 1800);
                            }}
                            className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-zinc-400 hover:text-white transition-colors"
                            title="Copy response"
                          >
                            {copiedMsgId === msg.id ? 'Copied' : 'Copy'}
                          </button>
                        )}
                      </div>
                    </div>

                    {msg.role === 'assistant' && Array.isArray(msg.toolSteps) && msg.toolSteps.length > 0 && (
                      <>
                        <ToolStepsFeed steps={msg.toolSteps} />
                        {(() => {
                          const seen = new Set<string>();
                          const matched: AgentMatchedAsset[] = [];
                          for (const step of msg.toolSteps) {
                            for (const asset of step.matchedAssets || []) {
                              if (!seen.has(asset.id)) {
                                seen.add(asset.id);
                                matched.push(asset);
                              }
                            }
                          }
                          const selectedImg =
                            selectedLayers.length === 1 && selectedLayers[0]?.type === 'image'
                              ? selectedLayers[0].id
                              : null;
                          return matched.length > 0 ? (
                            <Studio3DCutoutStrip assets={matched} selectedImageLayerId={selectedImg} />
                          ) : null;
                        })()}
                      </>
                    )}

                    {msg.role === 'assistant' ? (
                      <RichAgentMessage content={msg.content} />
                    ) : (
                      <div className="text-[12px] text-zinc-200 leading-relaxed whitespace-pre-wrap">{msg.content}</div>
                    )}

                    {msg.role === 'assistant' && msg.a2uiSurface && !msg.a2uiSurface.dismissed && (
                      <div className="mt-2.5">
                        <A2UISurfaceRenderer
                          surface={msg.a2uiSurface}
                          onAction={handleA2UIAction}
                          onDismiss={dismissA2UISurface}
                          onRevertSurface={revertA2UISurface}
                        />
                      </div>
                    )}
                    {msg.role === 'assistant' && idx === conversationHistory.length - 1 && (
                      <ClarificationPicker
                        quickReplies={msg.quickReplies}
                        selectionMode={msg.selectionMode}
                        needsClarification={msg.needsClarification}
                        onSubmit={sendMessage}
                      />
                    )}
                  </div>
                </div>
              );
            })}

            {/* Live ReAct / SSE Streaming State */}
            {isAnalyzing && (
              <div className="flex gap-3 items-start animate-in fade-in duration-300">
                <div className="w-7 h-7 rounded-xl bg-white/[0.06] border border-white/15 flex items-center justify-center shrink-0">
                  <BrandLoader size="xs" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5 mt-0.5">
                  <div
                    data-testid="agent-stream-status"
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-micro font-semibold text-zinc-200 uppercase tracking-wider"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    <span>{streamingStepStatus || 'Thinking...'}</span>
                  </div>

                  {streamingToolSteps.length > 0 && <ToolStepsFeed steps={streamingToolSteps} defaultExpanded />}

                  {streamingResponseText && (
                    <div
                      data-testid="agent-stream-tokens"
                      className="text-[12px] text-zinc-200 leading-relaxed whitespace-pre-wrap"
                    >
                      {streamingResponseText}
                      <span className="inline-block w-1.5 h-3.5 bg-white ml-1 align-middle animate-pulse" />
                    </div>
                  )}
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}

        {/* Active Clarification / Plan Approval rendered chronologically at the live end of the thread */}
        {(agentStatus === 'clarifying' || agentStatus === 'planning') && <ClarificationCard />}

        {/* Standalone active A2UI Surfaces (guardrails, billing, post-explode) */}
        {(activeA2UISurfaces || [])
          .filter(
            (s) =>
              !s.dismissed &&
              s.kind !== 'art_direction' &&
              !conversationHistory.some((m) => m.a2uiSurface?.surfaceId === s.surfaceId)
          )
          .map((surf) => (
            <A2UISurfaceRenderer
              key={surf.surfaceId}
              surface={surf}
              onAction={handleA2UIAction}
              onDismiss={dismissA2UISurface}
              onRevertSurface={revertA2UISurface}
            />
          ))}

        {/* Critique Suggestions */}
        {currentCritique && currentCritique.suggestions.length > 0 && (
          <div className="border border-white/10 bg-[#101013] rounded-2xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/5 flex items-center gap-2">
              <AgentIcons.Check className="w-3.5 h-3.5 text-emerald-400" />
              <h4 className="text-micro font-semibold text-zinc-300 uppercase tracking-widest">Design Suggestions</h4>
            </div>
            <div className="p-2 space-y-1">
              {currentCritique.suggestions.slice(0, 4).map((s: any) => (
                <div
                  key={s.id}
                  className="group flex items-start gap-2.5 rounded-xl p-2.5 hover:bg-white/[0.04] transition-all"
                >
                  <p className="flex-1 text-[11px] text-zinc-300 leading-relaxed">{s.message || s.description}</p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {s.autoFix ? (
                      <button
                        type="button"
                        onClick={() => applySuggestion(s.id)}
                        className="px-2.5 py-1 bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] rounded-lg text-[10px] font-semibold transition-colors"
                      >
                        Fix
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void sendMessage(`Fix this on the canvas: ${s.message || s.description}`)}
                        className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[10px] font-semibold transition-colors"
                      >
                        Fix
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => dismissSuggestion(s.id)}
                      aria-label="Dismiss suggestion"
                      className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      <AgentIcons.X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Enhanced Critique Results with 1-Click Fix Buttons */}
        {enhancedCritique && (
          <div className="space-y-3 p-3.5 rounded-2xl bg-[#101013] border border-white/10">
            <div className="flex items-center justify-between">
              <h4 className="text-micro font-semibold text-zinc-400 uppercase tracking-widest">12-Dimension Audit</h4>
              <span
                className={`text-base font-bold font-mono ${
                  enhancedCritique.overallScore >= 80
                    ? 'text-emerald-400'
                    : enhancedCritique.overallScore >= 60
                      ? 'text-amber-300'
                      : 'text-red-400'
                }`}
              >
                {enhancedCritique.letterGrade} ({enhancedCritique.overallScore})
              </span>
            </div>

            {enhancedCritique.criticalIssues.length > 0 && (
              <div className="p-2.5 rounded-xl bg-red-500/5 border border-red-500/20 space-y-1.5">
                <p className="text-micro font-semibold text-red-400 uppercase tracking-wider">Critical Issues</p>
                {enhancedCritique.criticalIssues.map((issue: string, i: number) => (
                  <div key={i} className="flex items-start justify-between gap-2">
                    <p className="text-micro text-zinc-300 leading-snug">{issue}</p>
                    <button
                      type="button"
                      onClick={() => void sendMessage(`Fix this critical issue on the canvas: ${issue}`)}
                      className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white shrink-0 transition-colors"
                    >
                      Fix
                    </button>
                  </div>
                ))}
              </div>
            )}

            {enhancedCritique.quickWins.length > 0 && (
              <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5">
                <p className="text-micro font-semibold text-emerald-400 uppercase tracking-wider">Quick Wins</p>
                {enhancedCritique.quickWins.map((w: string, i: number) => (
                  <div key={i} className="flex items-start justify-between gap-2">
                    <p className="text-micro text-zinc-300 leading-snug">{w}</p>
                    <button
                      type="button"
                      onClick={() => void sendMessage(`Apply this improvement on the canvas: ${w}`)}
                      className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white shrink-0 transition-colors"
                    >
                      Apply
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {enhancedCritique.dimensions.map((dim: any) => (
                <div key={dim.id} className="flex items-center gap-1.5">
                  <div className="w-8 h-1 bg-white/10 rounded-full overflow-hidden shrink-0">
                    <div
                      className={`h-full rounded-full ${dim.score >= 80 ? 'bg-emerald-400' : dim.score >= 60 ? 'bg-amber-300' : 'bg-red-400'}`}
                      style={{ width: `${dim.score}%` }}
                    />
                  </div>
                  <span className="text-micro text-zinc-500 truncate">{dim.name}</span>
                  <span className="text-micro font-mono text-zinc-300 ml-auto">{dim.score}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Workflow Status */}
        {isBusyGenerating && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-micro font-semibold text-zinc-300 uppercase tracking-widest">
                Generating Directions
              </span>
              <button
                type="button"
                onClick={cancelAgenticWorkflow}
                className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-micro font-semibold text-red-300 hover:text-white transition-colors"
              >
                Stop
              </button>
            </div>
            {renderStatus()}
          </div>
        )}

        {(agentStatus === 'done' || agentVariants.length > 0) && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom duration-300">
            <div className="flex items-center justify-between">
              <h3 className="text-micro font-semibold text-zinc-300 uppercase tracking-[0.16em]">
                {agentStatus === 'done' ? 'Canvas Directions' : 'Streaming Live Drafts...'}
              </h3>
              <span className="px-2 py-0.5 bg-white/10 text-zinc-200 text-micro font-mono rounded-md border border-white/15">
                {agentVariants.length} {agentVariants.length === 1 ? 'DIRECTION' : 'DIRECTIONS'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 pb-6" ref={scrollRef}>
              {agentVariants.map((v) => (
                <VariantCard
                  key={v.id}
                  variant={v}
                  onApply={applyAgentVariant}
                  onBranchDirection={branchAgentVariantDirection}
                />
              ))}
            </div>
          </div>
        )}

        {agentStatus === 'error' && (
          <div className="p-5 bg-red-500/10 border border-red-500/20 rounded-2xl text-center space-y-3">
            <p className="text-xs text-red-300 font-medium leading-relaxed">
              {getAIErrorMessage(agentError || 'Generation could not be completed.')}
            </p>
            <Button
              onClick={() => {
                if (agentIntent?.trim()) {
                  void submitUnifiedPrompt(agentIntent, { selectedStyleId });
                } else {
                  handleStartWorkflow();
                }
              }}
              className="w-full bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] font-semibold"
            >
              Try Again
            </Button>
          </div>
        )}
      </div>

      {/* Composer Input Tray */}
      <div className="p-3.5 border-t border-white/10 bg-[#101013]/95 backdrop-blur-xl space-y-2 shrink-0">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) {
              void handleReferenceUpload(file);
            }
          }}
          className="relative group p-1 bg-[#141418] rounded-2xl border border-white/12 focus-within:border-white/35 transition-colors"
        >
          {/* Inline @Layer Mention Autocomplete Menu */}
          {mentionCandidates.length > 0 && (
            <div
              data-testid="layer-mention-menu"
              className="absolute bottom-full left-2 right-2 mb-2 rounded-xl bg-[#101013] border border-white/15 shadow-[0_16px_48px_rgba(0,0,0,0.75)] overflow-hidden z-50"
            >
              <div className="px-2.5 py-1.5 border-b border-white/10 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Mention Layer, Brand Kit, or Artboard
              </div>
              <div className="max-h-40 overflow-y-auto py-1">
                {mentionCandidates.map((item, idx: number) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertLayerMention(item);
                    }}
                    className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                      idx === mentionIndex ? 'bg-white/12 text-white' : 'text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    <span className="truncate font-medium">{item.label}</span>
                    <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/10 text-zinc-400 shrink-0">
                      {item.kind}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void handleReferenceUpload(file);
              }
              e.target.value = '';
            }}
          />

          {styleReference && (
            <div className="flex items-center gap-2 mb-1.5 p-2 bg-black/40 rounded-xl mx-1.5 mt-1.5 border border-white/10">
              <img
                src={styleReference.image}
                alt="Reference"
                className="w-8 h-8 rounded-lg object-cover border border-white/10"
              />
              <div className="flex-1 min-w-0">
                <div className="text-micro font-medium text-white truncate">
                  {styleReference.name || 'Visual Reference'}
                </div>
                <div className="text-micro text-zinc-400">
                  {styleReference.analysisStatus === 'analyzing' ? 'Reverse-engineering layout...' : 'Reference Active'}
                </div>
              </div>
              <button
                type="button"
                disabled={styleReference.analysisStatus === 'analyzing'}
                onClick={() => {
                  const hasExtracted =
                    Boolean(styleReference.extracted?.textBlocks?.length) ||
                    Boolean(styleReference.extracted?.subjectBox);
                  if (hasExtracted) {
                    void submitUnifiedPrompt('clone reference to canvas', { forceRoute: 'copilot_mutation' });
                  } else {
                    void submitUnifiedPrompt(
                      'Reconstruct this uploaded reference design into an editable multi-layer Kreathief canvas matching its layout zones, z-index occlusion, typography hierarchy, palette, and hero cutout.',
                      { forceRoute: 'orchestrator_generate' }
                    );
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-[#FAFAFA] hover:bg-white text-micro font-semibold text-[#0A0A0C] transition-colors disabled:opacity-40 shrink-0"
              >
                Clone
              </button>
              <button
                type="button"
                onClick={clearStyleReference}
                aria-label="Remove visual reference"
                className="p-1 text-zinc-500 hover:text-white rounded-full hover:bg-white/10"
              >
                <AgentIcons.Close className="w-3 h-3" />
              </button>
            </div>
          )}

          {(isRefining || spatialPin || lockedProductReference || (lassoPoints && lassoPoints.length >= 3)) && (
            <div className="px-2.5 pt-2 flex items-center gap-1.5 flex-wrap text-micro">
              {lassoPoints && lassoPoints.length >= 3 && (
                <span
                  data-testid="active-lasso-region-pill"
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/12 border border-white/25 text-white font-medium"
                >
                  <span>Lasso Region Active</span>
                  {typeof cancelLasso === 'function' && (
                    <button
                      type="button"
                      onClick={() => cancelLasso()}
                      aria-label="Clear lasso region"
                      className="ml-0.5 text-zinc-400 hover:text-white"
                    >
                      x
                    </button>
                  )}
                </span>
              )}
              {isRefining && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-zinc-200 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  {selectedLayers.length === 1
                    ? `${selectedLayers[0].name || selectedLayers[0].type}`
                    : `${selectedLayers.length} layers`}
                </span>
              )}
              {selectedLayers.length === 1 &&
                selectedLayers[0]?.type === 'image' &&
                (!lockedProductReference || lockedProductReference.sourceLayerId !== selectedLayers[0].id) && (
                  <button
                    type="button"
                    data-testid="pin-selected-product-btn"
                    onClick={() => pinSelectedLayerAsProduct?.()}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-zinc-200 hover:text-white font-medium transition-colors"
                    title="Lock selected product geometry and packaging labels across formats"
                  >
                    Pin Product Ref
                  </button>
                )}
              {lockedProductReference && (
                <span
                  data-testid="locked-product-pill"
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 font-medium"
                >
                  <img
                    src={lockedProductReference.src}
                    alt={lockedProductReference.name}
                    className="w-3.5 h-3.5 rounded object-contain bg-black/30"
                  />
                  <span>Product Locked: {lockedProductReference.name}</span>
                  <button
                    type="button"
                    onClick={() => clearLockedProductReference?.()}
                    aria-label="Clear locked product reference"
                    className="ml-0.5 text-emerald-300/80 hover:text-white"
                  >
                    x
                  </button>
                </span>
              )}
              {spatialPin && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-zinc-200 font-medium">
                  <AgentIcons.Pin className="w-2.5 h-2.5" />({Math.round(spatialPin.x)}, {Math.round(spatialPin.y)})
                  <button
                    type="button"
                    onClick={clearSpatialPin}
                    aria-label="Clear spatial pin"
                    className="ml-0.5 text-zinc-400 hover:text-white"
                  >
                    x
                  </button>
                </span>
              )}
            </div>
          )}

          {slashCandidates.length > 0 && (
            <div
              data-testid="agent-slash-popover"
              className="mx-2 mt-2 rounded-xl bg-[#16161b] border border-white/15 shadow-2xl overflow-hidden max-h-56 overflow-y-auto custom-scrollbar"
            >
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 border-b border-white/5 flex items-center justify-between">
                <span>Studio Commands</span>
                <span className="font-mono text-[9px] text-zinc-500">Tab / Enter</span>
              </div>
              {slashCandidates.map((cmd, idx) => (
                <button
                  key={cmd.command}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySlashCommand(cmd);
                  }}
                  className={`w-full px-2.5 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                    idx === slashIndex ? 'bg-white/12 text-white' : 'text-zinc-300 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-white">{cmd.command}</span>
                      <span className="text-[11px] font-medium text-zinc-200 truncate">{cmd.label}</span>
                    </div>
                    <p className="text-[10px] text-zinc-400 truncate mt-0.5">{cmd.description}</p>
                  </div>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono text-zinc-300 shrink-0">
                    {cmd.badge}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-start gap-1.5">
            <div className="flex flex-col gap-1 mt-2 ml-1.5 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 bg-white/[0.05] hover:bg-white/12 rounded-lg text-zinc-400 hover:text-white border border-white/10 transition-colors"
                title="Upload Visual Reference (or paste image with Ctrl+V)"
                aria-label="Upload Visual Reference"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
              </button>
              {typeof setSpatialPinMode === 'function' && (
                <button
                  type="button"
                  onClick={() => setSpatialPinMode(!isSpatialPinMode)}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    isSpatialPinMode
                      ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white'
                      : 'bg-white/[0.05] hover:bg-white/12 text-zinc-400 hover:text-white border-white/10'
                  }`}
                  title="Pin a point on the canvas to direct surgical edits"
                  aria-label="Toggle Spatial Pin mode"
                  aria-pressed={isSpatialPinMode}
                >
                  <AgentIcons.Pin className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={handleComposerPaste}
              onKeyDown={(e) => {
                if (slashCandidates.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSlashIndex((i) => (i + 1) % slashCandidates.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSlashIndex((i) => (i - 1 + slashCandidates.length) % slashCandidates.length);
                    return;
                  }
                  if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault();
                    applySlashCommand(slashCandidates[slashIndex] || slashCandidates[0]);
                    return;
                  }
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    setInput('');
                    return;
                  }
                }
                if (mentionCandidates.length > 0) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setMentionIndex((i) => (i + 1) % mentionCandidates.length);
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setMentionIndex((i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length);
                    return;
                  }
                  if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault();
                    insertLayerMention(mentionCandidates[mentionIndex] || mentionCandidates[0]);
                    return;
                  }
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleStartWorkflow();
                }
              }}
              placeholder={
                agentStatus === 'planning'
                  ? 'Type plan adjustments, or tap Looks Good — Build It above...'
                  : agentStatus === 'clarifying'
                    ? 'Type your answer, or tap an option above...'
                    : 'Describe a design, type / for commands, or @Layer to edit...'
              }
              className="w-full h-24 bg-transparent resize-none py-2.5 pr-3 text-sm text-white placeholder-zinc-500 focus:outline-none custom-scrollbar"
              disabled={isBusyGenerating}
            />
          </div>

          {input.trim().length > 0 && !isCanvasEdit && agentStatus !== 'clarifying' && agentStatus !== 'planning' && (
            <div className="flex items-center gap-1.5 px-2 pb-1.5 overflow-x-auto no-scrollbar">
              {[
                { label: '+ 9:16 Story', snippet: '9:16 vertical format', test: /9:16|story|whatsapp/i },
                { label: '+ 3D Type', snippet: 'bold 3D extruded display typography', test: /3d|extrud/i },
                { label: '+ Split Layout', snippet: 'split-screen layout with structured info card', test: /split/i },
                {
                  label: '+ Offer Badge',
                  snippet: 'prominent price pill badge and contact footer',
                  test: /badge|salary|price|offer/i,
                },
                { label: '+ Cutout Hero', snippet: 'isolated studio-lit hero subject cutout', test: /cutout|subject/i },
              ]
                .filter((chip) => !chip.test.test(input))
                .map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setInput((prev) => `${prev.trim().replace(/[,.]+$/, '')}, ${chip.snippet}`)}
                    className="px-2 py-0.5 rounded-full bg-white/[0.04] hover:bg-white/12 border border-white/10 text-micro font-medium text-zinc-300 hover:text-white whitespace-nowrap transition-colors shrink-0"
                  >
                    {chip.label}
                  </button>
                ))}
            </div>
          )}

          {showStudioTools && (
            <div className="px-2.5 pt-2 pb-1.5 border-t border-white/5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-micro text-zinc-400">
                <span className="font-semibold uppercase tracking-wider text-zinc-300">Remix Controls</span>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const cur = useStore.getState().remixFacetControls;
                      useStore.getState().setRemixFacetControls({
                        colorMatch: cur.colorMatch === 'brand' ? 'reference' : 'brand',
                      });
                    }}
                    className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"
                    title="Toggle Color Match between Brand Kit and Reference"
                  >
                    Color: {remixFacetControls?.colorMatch ?? 'brand'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cur = useStore.getState().remixFacetControls;
                      useStore.getState().setRemixFacetControls({
                        typographyMood: cur.typographyMood === 'brand' ? 'reference' : 'brand',
                      });
                    }}
                    className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"
                    title="Toggle Typography between Brand Kit and Reference"
                  >
                    Type: {remixFacetControls?.typographyMood ?? 'brand'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const order = ['flat', 'liquid-chrome', 'gold-chrome', 'bubble-gloss', 'thermal'] as const;
                      const cur = useStore.getState().remixFacetControls.surfaceFX;
                      const next = order[(order.indexOf(cur) + 1) % order.length];
                      useStore.getState().setRemixFacetControls({ surfaceFX: next });
                    }}
                    className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/15 border border-white/15 text-white"
                    title="Cycle Surface FX applied to Remix drafts"
                  >
                    FX: {remixFacetControls?.surfaceFX ?? 'flat'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    const res = useStore.getState().reverseEngineerActiveArtboard?.();
                    if (res?.promptSpec?.fullMasterPrompt) {
                      setInput(`Remix this layout structure with fresh copy: ${res.promptSpec.visualHierarchy}`);
                    }
                  }}
                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-micro font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap"
                >
                  Analyze Layout
                </button>
                <button
                  type="button"
                  onClick={() => useStore.getState().remixActiveCanvasWithBrandKit?.()}
                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-micro font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap"
                >
                  Brand Remix (3x)
                </button>
                <button
                  type="button"
                  aria-label="Multiply Campaign"
                  onClick={() => useStore.getState().multiplyActiveArtboardCampaign?.()}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-micro font-medium text-white transition-colors whitespace-nowrap"
                  title="Multiply hero artboard into IG Carousel, 9:16 Reel, YouTube Thumbnail & A4 Flyer"
                >
                  <span>Multiply Campaign</span>
                  <span
                    data-testid="credit-cost-badge"
                    aria-hidden="true"
                    className="px-1 py-0.5 rounded bg-black/40 text-micro font-mono text-zinc-200"
                  >
                    {formatCreditCost(AI_CREDIT_COSTS.multiplyCampaign)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => runBrandGuardrailA2UIAudit?.()}
                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-micro font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap"
                >
                  Brand Preflight
                </button>
              </div>
            </div>
          )}

          {showStylePicker && (
            <div
              data-testid="agent-style-picker-popover"
              className="px-2.5 pt-2 pb-2 border-t border-white/5 space-y-1.5"
            >
              <div className="flex items-center justify-between text-micro text-zinc-400">
                <span className="font-semibold uppercase tracking-wider text-zinc-300">2027 Art Direction Style</span>
                {selectedStyleEntry && (
                  <button
                    type="button"
                    onClick={() => setSelectedStyleId(null)}
                    className="text-zinc-400 hover:text-white underline underline-offset-2"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto custom-scrollbar">
                {curatedStyles.slice(0, 14).map((style) => {
                  const isActive = selectedStyleId === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => {
                        setSelectedStyleId(isActive ? null : style.id);
                        setShowStylePicker(false);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-micro font-medium transition-colors ${
                        isActive
                          ? 'bg-[#FAFAFA] text-[#0A0A0C] border-white font-semibold'
                          : 'bg-white/[0.04] hover:bg-white/10 border-white/10 text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/30 shrink-0"
                        style={{ backgroundColor: style.palette.accent || style.palette.primary }}
                      />
                      <span className="truncate max-w-[120px]">{style.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between mt-1 pt-2 border-t border-white/5 px-1.5 pb-1 gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setShowStudioTools((prev) => !prev);
                  setShowStylePicker(false);
                }}
                aria-expanded={showStudioTools}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-micro font-medium transition-colors whitespace-nowrap ${
                  showStudioTools
                    ? 'bg-white/15 border-white/30 text-white'
                    : 'bg-white/[0.04] hover:bg-white/10 border-white/10 text-zinc-300 hover:text-white'
                }`}
              >
                <AgentIcons.Sliders className="w-3 h-3" />
                <span>Tools</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowStylePicker((prev) => !prev);
                  setShowStudioTools(false);
                }}
                data-testid="agent-style-picker-pill"
                aria-expanded={showStylePicker}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-micro font-medium transition-colors max-w-[125px] ${
                  selectedStyleEntry
                    ? 'bg-white/12 border-white/25 text-white'
                    : 'bg-white/[0.04] hover:bg-white/10 border-white/10 text-zinc-400 hover:text-white'
                }`}
                title="Choose a 2027 art direction style preset"
              >
                {selectedStyleEntry && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: selectedStyleEntry.palette.accent || selectedStyleEntry.palette.primary }}
                  />
                )}
                <span className="truncate">{selectedStyleEntry ? selectedStyleEntry.name : 'Style'}</span>
              </button>

              {brandKits.length > 0 && (
                <button
                  type="button"
                  onClick={cycleBrandKit}
                  data-testid="agent-brand-kit-pill"
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-micro font-medium transition-colors max-w-[130px] ${
                    useBrandInPrompts && activeBrandKit
                      ? 'bg-white/12 border-white/25 text-white'
                      : 'bg-white/[0.04] hover:bg-white/10 border-white/10 text-zinc-400 hover:text-white'
                  }`}
                  title="Cycle or toggle active Brand Kit for AI prompts"
                >
                  {useBrandInPrompts && activeBrandKit?.colors?.length > 0 && (
                    <span className="flex items-center -space-x-1 shrink-0">
                      {activeBrandKit.colors.slice(0, 2).map((hex: string, i: number) => (
                        <span
                          key={i}
                          className="w-2.5 h-2.5 rounded-full border border-black/40"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  )}
                  <span className="truncate">
                    {useBrandInPrompts && activeBrandKit ? activeBrandKit.name : 'Brand: Off'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isBusyGenerating &&
                input.trim().length >= 4 &&
                input.trim().length < 170 &&
                !input.trimStart().startsWith('/') &&
                agentStatus !== 'clarifying' &&
                agentStatus !== 'planning' && (
                  <button
                    type="button"
                    data-testid="agent-enhance-prompt-btn"
                    onClick={() => setInput((prev) => enhanceCreativeBrief(prev, selectedStyleEntry?.name))}
                    className="px-2.5 py-1.5 bg-white/[0.06] hover:bg-white/12 border border-white/15 rounded-full text-zinc-200 hover:text-white font-semibold text-micro transition-all"
                    title="Expand brief with art direction, typography hierarchy, and contrast guidance (0 credits)"
                  >
                    Enhance
                  </button>
                )}
              {isBusyGenerating && (
                <button
                  type="button"
                  onClick={() => useStore.getState().cancelAgenticWorkflow()}
                  aria-label="Cancel active AI generation"
                  className="px-2.5 py-1.5 bg-red-500/20 hover:bg-red-500/35 border border-red-500/40 rounded-full text-red-200 hover:text-white font-semibold text-micro transition-all"
                >
                  Stop
                </button>
              )}
              <button
                type="button"
                onClick={handleStartWorkflow}
                disabled={!input.trim() || isBusyGenerating}
                aria-label={
                  agentStatus === 'planning'
                    ? 'Adjust art direction plan'
                    : agentStatus === 'clarifying'
                      ? 'Answer the agent'
                      : isCanvasEdit
                        ? 'Apply AI Canvas Edit'
                        : 'Start AI Design Workflow'
                }
                title={
                  typeof credits === 'number' &&
                  agentStatus !== 'clarifying' &&
                  agentStatus !== 'planning' &&
                  credits < getGenerationCreditCost({ isCopilotEdit: isCanvasEdit })
                    ? 'Low AI credit balance — click to view options or upgrade'
                    : undefined
                }
                className="px-3.5 py-1.5 bg-[#FAFAFA] hover:bg-white rounded-full flex items-center justify-center text-[#0A0A0C] font-semibold text-micro gap-1.5 transition-all disabled:opacity-30"
              >
                <span>
                  {agentStatus === 'planning'
                    ? 'Adjust'
                    : agentStatus === 'clarifying'
                      ? 'Reply'
                      : isCanvasEdit
                        ? 'Apply'
                        : 'Send'}
                </span>
                {agentStatus !== 'clarifying' && agentStatus !== 'planning' && (
                  <span
                    data-testid="credit-cost-badge"
                    aria-hidden="true"
                    className="px-1.5 py-0.5 rounded-full bg-black/10 text-micro font-mono text-[#0A0A0C]/80"
                  >
                    {formatCreditCost(getGenerationCreditCost({ isCopilotEdit: isCanvasEdit }))}
                  </span>
                )}
                <AgentIcons.Sparkles className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function AssistantPanelWrapped(props: React.ComponentProps<typeof AssistantPanel>) {
  return (
    <PanelErrorBoundary panelName="Assistant">
      <AssistantPanel {...props} />
    </PanelErrorBoundary>
  );
}
