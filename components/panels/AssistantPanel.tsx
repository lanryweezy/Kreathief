import React, { useState, useRef, useEffect } from 'react';
import { Button } from '../Button';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { VariantCard } from '../agent/VariantCard';
import { ClarificationCard } from '../agent/ClarificationCard';
import { A2UISurfaceRenderer } from '../agent/A2UISurfaceRenderer';

import { Icons as AgentIcons } from '../../constants';
import { NavTab, ChatQuickReply } from '../../types';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import {
  GRAPHIC_DESIGN_STYLE_LIST,
  GraphicDesignStyleId,
  GraphicDesignStyleCategory,
  GRAPHIC_DESIGN_STYLES,
} from '../../services/graphicDesignStyles';
import { classifyUserIntentFast } from '../../services/systemOneDecisionEngine';
import { resolveUnifiedExecutionRoute } from '../../store/slices/unifiedAiSlice';
import { AI_CREDIT_COSTS, formatCreditCost, getGenerationCreditCost } from '../../config/creditCosts';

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
                    ? 'bg-brand-500/30 border-brand-400 text-white'
                    : 'bg-brand-500/10 hover:bg-brand-500/25 border-brand-500/30 hover:border-brand-400 text-brand-200 hover:text-white'
                }`}
              >
                {needsClarification && (
                  <span
                    className={`w-3.5 h-3.5 flex items-center justify-center shrink-0 border ${
                      isMulti ? 'rounded' : 'rounded-full'
                    } ${isSelected ? 'bg-brand-500 border-brand-400' : 'border-white/35 bg-black/20'}`}
                  >
                    {isSelected &&
                      (isMulti ? (
                        <AgentIcons.Check className="w-2.5 h-2.5 text-white" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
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
          className="px-3 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-400 text-micro font-bold text-white uppercase tracking-wider transition-colors"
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
            className="flex-1 min-w-0 bg-black/35 border border-white/15 focus:border-brand-400 rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-gray-500 focus:outline-none"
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
            className="px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 disabled:opacity-30 text-micro font-bold text-white transition-colors"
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

export const AssistantPanel: React.FC<AssistantPanelProps> = ({ onClose }) => {
  const {
    agentStatus,
    agentVariants,
    agentError,
    agentIntent,
    thinkingLog,
    runAgenticWorkflow,
    cancelAgenticWorkflow,
    runAgenticRefine,
    applyAgentVariant,
    branchAgentVariantDirection,
    resetAgentState,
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
    analyzeCurrentDesign,
    analyzeDesignEnhanced,
    clearConversation,
    applySuggestion,
    dismissSuggestion,
    artboards,
    activeArtboardId,
    spatialPin,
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
  } = useStore(
    useShallow((state) => ({
      agentStatus: state.agentStatus,
      agentVariants: state.agentVariants,
      agentError: state.agentError,
      agentIntent: state.agentIntent,
      thinkingLog: state.thinkingLog,
      runAgenticWorkflow: state.runAgenticWorkflow,
      cancelAgenticWorkflow: state.cancelAgenticWorkflow,
      runAgenticRefine: state.runAgenticRefine,
      runMotionDirector: state.runMotionDirector,
      applyAgentVariant: state.applyAgentVariant,
      branchAgentVariantDirection: state.branchAgentVariantDirection,
      resetAgentState: state.resetAgentState,
      selectedLayerIds: state.selectedLayerIds,
      styleReference: state.styleReference,
      setStyleReference: state.setStyleReference,
      clearStyleReference: state.clearStyleReference,
      submitUnifiedPrompt: state.submitUnifiedPrompt,
      canvasSize: state.canvasSize,
      remixFacetControls: state.remixFacetControls,
      activeA2UISurfaces: state.activeA2UISurfaces,
      handleA2UIAction: state.handleA2UIAction,
      dismissA2UISurface: state.dismissA2UISurface,
      revertA2UISurface: (state as any).revertA2UISurface,
      runBrandGuardrailA2UIAudit: state.runBrandGuardrailA2UIAudit,
      streamingResponseText: (state as any).streamingResponseText || '',
      streamingStepStatus: (state as any).streamingStepStatus || null,
      lockedProductReference: (state as any).lockedProductReference || null,
      pinSelectedLayerAsProduct: (state as any).pinSelectedLayerAsProduct,
      clearLockedProductReference: (state as any).clearLockedProductReference,
      credits: (state as any).credits,

      conversationHistory: state.conversationHistory,
      isAnalyzing: state.isAnalyzing,
      currentCritique: state.currentCritique,
      enhancedCritique: state.enhancedCritique,
      sendMessage: state.sendMessage,
      analyzeCurrentDesign: state.analyzeCurrentDesign,
      analyzeDesignEnhanced: state.analyzeDesignEnhanced,
      clearConversation: state.clearConversation,
      applySuggestion: state.applySuggestion,
      dismissSuggestion: state.dismissSuggestion,
      artboards: state.artboards,
      activeArtboardId: state.activeArtboardId,
      spatialPin: state.spatialPin,
      clearSpatialPin: state.clearSpatialPin,
    }))
  );

  const activeArtboard = artboards.find((a: any) => a.id === activeArtboardId);
  const hasLayers = Boolean(activeArtboard && activeArtboard.layers.length > 0);
  const selectedLayers = activeArtboard
    ? activeArtboard.layers.filter((l: any) => (selectedLayerIds || []).includes(l.id))
    : [];
  const isRefining = selectedLayers.length > 0;

  const isCanvasEditPreview = (raw: string): boolean => {
    const trimmed = raw.trim();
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
  };

  const [input, setInput] = useState(agentIntent || '');
  const [showStudioTools, setShowStudioTools] = useState(false);
  const [selectedStyleId, setSelectedStyleId] = useState<GraphicDesignStyleId | null>(null);
  const [activeCategory, setActiveCategory] = useState<GraphicDesignStyleCategory | 'all'>('trends2026');
  const scrollRef = useRef<HTMLDivElement>(null);
  const logEndRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
  }, [conversationHistory.length, isAnalyzing, streamingResponseText]);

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

  const handleSendChat = () => {
    const message = input.trim();
    if (!message || isAnalyzing) {
      return;
    }
    sendMessage(message);
    setInput('');
  };

  const renderStatus = () => {
    // Compact pipeline readout: one line + progress segments. The old
    // six-row animated staircase said the same thing with 6× the pixels.
    const STAGES: Array<{ id: string; label: string }> = [
      { id: 'strategy', label: 'Researching brief' },
      { id: 'creative', label: 'Art-directing layouts' },
      { id: 'searching', label: 'Sourcing assets' },
      { id: 'rendering', label: 'Compositing layers' },
      { id: 'critic', label: 'Visual critics reviewing' },
      { id: 'performance', label: 'Scoring impact' },
    ];
    const idx = STAGES.findIndex((s) => s.id === agentStatus);
    const current = STAGES[idx];

    return (
      <div className="space-y-4 py-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-micro font-black text-white uppercase tracking-widest flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
            {current ? current.label : 'Working…'}
          </span>
          {idx >= 0 && (
            <span className="text-micro font-mono text-gray-500">
              {idx + 1}/{STAGES.length}
            </span>
          )}
        </div>
        <div className="flex gap-1">
          {STAGES.map((s, i) => (
            <div
              key={s.id}
              className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                i < idx ? 'bg-emerald-500/70' : i === idx ? 'bg-brand-500 animate-pulse' : 'bg-white/5'
              }`}
            />
          ))}
        </div>

        {/* Premium Logic Trace */}
        <div className="relative rounded-2xl overflow-hidden bg-[#0A0A0A] border border-white/10 shadow-2xl group mt-4">
          <div className="absolute inset-0 bg-gradient-to-br from-brand-600/10 via-transparent to-purple-800/10 opacity-50" />

          <div className="px-4 py-2 border-b border-white/5 bg-black/60 flex items-center justify-between z-10 relative">
            <span className="text-micro font-medium text-gray-400 flex items-center gap-1.5 uppercase tracking-widest">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-brand-400"
              >
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
              Neural Trace
            </span>
            <div className="flex gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-red-500/50" />
              <div className="w-1.5 h-1.5 rounded-full bg-yellow-500/50" />
              <div className="w-1.5 h-1.5 rounded-full bg-green-500/50" />
            </div>
          </div>

          <div className="p-4 space-y-2.5 max-h-[160px] overflow-y-auto custom-scrollbar relative z-10 font-mono text-micro">
            {(thinkingLog || []).slice(-12).map((event: any, i: number, arr: any[]) => (
              <div key={event.id} className="flex gap-3 animate-in fade-in slide-in-from-bottom-1 duration-300">
                <span className="text-gray-600 shrink-0 select-none hidden sm:block">
                  {new Date().toLocaleTimeString('en-US', { hour12: false, minute: '2-digit', second: '2-digit' })}
                </span>
                <div>
                  <span
                    className={`uppercase tracking-tighter mr-2 ${i === arr.length - 1 ? 'text-brand-400 font-bold' : 'text-gray-500'}`}
                  >
                    [{event.agent}]
                  </span>
                  <span className={i === arr.length - 1 ? 'text-white' : 'text-gray-400'}>{event.message}</span>
                </div>
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#0d0d14] z-[110]">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-white/10 bg-[#11111a]/90 backdrop-blur-xl flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-brand-500/25 to-purple-500/25 border border-brand-500/35 flex items-center justify-center">
            <AgentIcons.Sparkles className="w-3.5 h-3.5 text-brand-400" />
          </div>
          <div>
            <h3 className="font-bold text-white text-xs tracking-wide leading-none">Kreathief Agent</h3>
            <span className="text-micro text-emerald-400/90 font-mono flex items-center gap-1 mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {agentStatus === 'idle' ? 'Ready' : agentStatus}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {conversationHistory.length > 0 && (
            <button
              onClick={clearConversation}
              className="text-micro font-bold text-gray-400 hover:text-white transition-colors uppercase tracking-widest px-2 py-1 rounded-lg hover:bg-white/5"
              aria-label="Clear Chat"
            >
              Clear
            </button>
          )}
          {agentStatus !== 'idle' && (
            <button
              onClick={resetAgentState}
              className="text-micro font-bold text-gray-400 hover:text-white transition-colors uppercase tracking-widest px-2 py-1 rounded-lg hover:bg-white/5"
            >
              Reset
            </button>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close Agent Panel"
            >
              <AgentIcons.X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar">
        {/* Prompt-first Splash Screen when idle */}
        {agentStatus === 'idle' && conversationHistory.length === 0 && !isAnalyzing && (
          <div className="space-y-5 pt-2">
            {/* Hero Intro */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-brand-600/15 via-purple-600/10 to-transparent border border-brand-500/20">
              <h4 className="text-sm font-bold text-white tracking-tight">Design anything with AI</h4>
              <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">
                Describe a design, upload a reference to match or clone, or tell me how to edit your canvas.
              </p>
            </div>

            {/* Quick Inspiration Pills */}
            <div className="space-y-2">
              <span className="text-micro font-bold text-gray-500 uppercase tracking-widest block px-1">
                Try a Prompt
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  {
                    label: 'Avant-Garde Chrome Poster',
                    prompt:
                      'Avant-garde liquid chrome 3D sculptural lettering poster on obsidian black, metallic reflections, brutalist corner micro-typography with hairline rules',
                  },
                  {
                    label: 'Acid Pixel Rave Flyer',
                    prompt:
                      'Cyber rave acid pixel graphics poster, electric lime and hyper-magenta over pitch black, Y2K holographic pill badges and bold kinetic display title',
                  },
                  {
                    label: 'Commercial Beverage Splash',
                    prompt:
                      'High-impact commercial citrus soda ad on warm ivory backdrop, giant vivid forest green block lettering behind an angled condensation-beaded green can with flying lemon slices, lime wedges, mint leaves, and a navy circular price badge',
                  },
                  {
                    label: 'Fintech App & 3D Promo',
                    prompt:
                      'Modern fintech square ad on deep forest green, bold lime-green and white split headline, 3/4 angled smartphone mockup hero-cutout with floating 3D coins, neon pill CTA button and app store badges',
                  },
                  {
                    label: 'Podcast Cover Art',
                    prompt:
                      'Playful 1:1 editorial podcast cover on textured periwinkle blue, arched retro serif title with soft white drop shadow, tracked host sub-line, dual smiling host portrait cutouts and floating paper-cut doodles',
                  },
                  {
                    label: 'Tech Summit Launch Poster',
                    prompt:
                      'Futuristic African AI Summit poster in Lagos, deep violet with electric cyan nodes, gigantic bold headline and 3 feature cards',
                  },
                  {
                    label: 'Afrobeats Concert Story',
                    prompt:
                      'High-energy Afrobeats live concert Instagram story, bold typography, warm neon orange highlights, ticket CTA',
                  },
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    onClick={() => setInput(preset.prompt)}
                    className="text-left px-3 py-2 bg-white/5 hover:bg-brand-500/15 border border-white/5 hover:border-brand-500/30 rounded-xl transition-all group"
                  >
                    <span className="text-micro font-bold text-gray-300 group-hover:text-brand-300 block">
                      {preset.label}
                    </span>
                    <span className="text-micro text-gray-500 line-clamp-1 mt-0.5">{preset.prompt}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Global Style Transfer Pills */}
            {hasLayers && !isRefining && (
              <div className="pt-4 text-left space-y-2 border-t border-white/5 mt-4">
                <span className="text-micro font-bold text-purple-400 uppercase tracking-widest block px-1">
                  Visual Style Transfer
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    {
                      label: 'Brutalist',
                      prompt:
                        'Redesign with a Brutalist aesthetic: raw edges, bold typography, high contrast, neo-grotesque fonts.',
                    },
                    {
                      label: 'Swiss Minimalist',
                      prompt:
                        'Redesign with a Swiss Minimalist aesthetic: strict grid, ample negative space, clean sans-serif typography, restrained palette.',
                    },
                    {
                      label: 'Cyberpunk',
                      prompt:
                        'Redesign with a Neon Cyberpunk style: dark mode, glowing neon accents, futuristic glitch effects, tech typography.',
                    },
                    {
                      label: 'Editorial',
                      prompt:
                        'Redesign with an Elegant Editorial style: refined serif fonts, muted warm tones, sophisticated magazine layout, classic hierarchy.',
                    },
                  ].map((style, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        if (!activeArtboard) {
                          return;
                        }
                        runAgenticRefine(
                          style.prompt,
                          activeArtboard.layers.map((l: any) => l.id)
                        );
                      }}
                      className="text-left px-2 py-1.5 bg-brand-500/10 hover:bg-brand-500/25 border border-brand-500/20 hover:border-brand-500/40 rounded-xl transition-all group flex flex-col justify-center"
                    >
                      <span className="text-micro font-bold text-gray-300 group-hover:text-white block text-center w-full">
                        {style.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Motion Director AI Pills */}
            {hasLayers && !isRefining && (
              <div className="pt-4 text-left space-y-2 border-t border-white/5 mt-4">
                <span className="text-micro font-bold text-amber-400 uppercase tracking-widest block px-1">
                  Motion Presets
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: 'Staggered Pop', prompt: 'Staggered pop and bounce animations for a playful entry.' },
                    { label: 'Cinematic Reveal', prompt: 'Slow cinematic fade-ins and subtle zooms.' },
                    { label: 'Aggressive Glitch', prompt: 'Fast, sharp slide-ins with chaotic delays.' },
                    { label: 'Smooth Slide', prompt: 'Elegant directional slides from the bottom and sides.' },
                  ].map((style, idx) => (
                    <button
                      key={idx}
                      onClick={() => runMotionDirector(style.prompt)}
                      className="text-left px-2 py-1.5 bg-amber-500/10 hover:bg-amber-500/25 border border-amber-500/20 hover:border-amber-500/40 rounded-xl transition-all group flex flex-col justify-center"
                    >
                      <span className="text-micro font-bold text-amber-300 group-hover:text-amber-200 block text-center w-full">
                        {style.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Unified Clarification Round: show A2UI Art Direction surface OR legacy ClarificationCard (never both stacked) */}
        {(() => {
          if (agentStatus !== 'clarifying') {
            return null;
          }
          const artDirectionSurf = (activeA2UISurfaces || []).find((s) => s.kind === 'art_direction' && !s.dismissed);
          if (artDirectionSurf) {
            return (
              <A2UISurfaceRenderer
                key={artDirectionSurf.surfaceId}
                surface={artDirectionSurf}
                onAction={handleA2UIAction}
                onDismiss={dismissA2UISurface}
                onRevertSurface={revertA2UISurface}
              />
            );
          }
          return <ClarificationCard />;
        })()}

        {/* Standalone active A2UI Surfaces not attached to a chat message */}
        {(activeA2UISurfaces || [])
          .filter(
            (s) =>
              !s.dismissed &&
              !(agentStatus === 'clarifying' && s.kind === 'art_direction') &&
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

        {/* Quick Surgical Refinement Chips (hidden when live A2UI property sliders are already shown for the selection) */}
        {isRefining &&
          !(activeA2UISurfaces || []).some(
            (s) =>
              s.kind === 'live_properties' &&
              !s.dismissed &&
              selectedLayers.some((l: any) => l.id === s.dataModel?.layerId)
          ) && (
            <div className="bg-gradient-to-br from-brand-900/20 to-transparent border border-brand-500/20 rounded-2xl p-4 shadow-xl backdrop-blur-md">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <AgentIcons.Wand className="w-4 h-4 text-brand-400" />
                  <span className="text-micro font-medium text-brand-300 uppercase tracking-widest">Quick Actions</span>
                </div>
                <span className="text-micro text-gray-400 truncate max-w-[140px]">
                  {selectedLayers.length === 1
                    ? `${selectedLayers[0].name || selectedLayers[0].type}`
                    : `${selectedLayers.length} layers`}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(selectedLayers[0]?.type === 'text'
                  ? [
                      'Make text bigger',
                      'Make it bold',
                      'Center on canvas',
                      'Change color to gold',
                      'Make text smaller',
                    ]
                  : selectedLayers[0]?.type === 'image'
                    ? ['Remove background', 'Upscale image', 'Vectorize this', 'Center on canvas', '50% opacity']
                    : ['Make bigger', 'Center on canvas', '50% opacity', 'Change color to gold', 'Delete selected']
                ).map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => sendMessage(chip)}
                    className="px-3 py-1.5 bg-white/5 hover:bg-brand-500/20 border border-white/5 hover:border-brand-500/40 rounded-full text-micro font-medium text-gray-300 hover:text-white transition-all transform hover:-translate-y-0.5"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

        {/* Chat History - Premium Feed Format */}
        {conversationHistory.length > 0 && (
          <div className="space-y-6 pt-2">
            {conversationHistory.map((msg, idx) => (
              <div
                key={msg.id}
                className="flex gap-4 items-start animate-in fade-in slide-in-from-bottom-2 duration-500"
              >
                {/* Avatar */}
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-br from-gray-700 to-gray-900 border border-white/10'
                      : 'bg-gradient-to-br from-brand-600 to-brand-400 border border-brand-500/30 shadow-[0_0_15px_rgba(168,85,247,0.2)]'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-gray-300"
                    >
                      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  ) : (
                    <AgentIcons.Sparkles className="w-4 h-4 text-white" />
                  )}
                </div>

                {/* Message Content */}
                <div className="flex-1 min-w-0 mt-0.5">
                  <div className="text-micro font-bold text-gray-400 mb-1 flex items-center justify-between gap-2 uppercase tracking-widest">
                    <span className="flex items-center gap-2">
                      <span>{msg.role === 'user' ? 'You' : 'Agent'}</span>
                      {msg.needsClarification && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-micro font-semibold text-amber-300 normal-case tracking-normal">
                          Needs Input
                        </span>
                      )}
                    </span>
                    {msg.role === 'assistant' &&
                      idx === conversationHistory.length - 1 &&
                      hasLayers &&
                      msg.didMutate !== false && (
                        <button
                          type="button"
                          onClick={() => useStore.getState().undo()}
                          className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-micro font-semibold text-gray-300 hover:text-white normal-case tracking-normal transition-colors"
                        >
                          Undo
                        </button>
                      )}
                  </div>
                  <div className="text-[12px] text-gray-200 leading-relaxed whitespace-pre-wrap">{msg.content}</div>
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
            ))}

            {/* Live SSE Streaming State */}
            {isAnalyzing && (
              <div className="flex gap-4 items-start animate-in fade-in duration-300">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-600/50 to-brand-400/50 border border-brand-500/20 flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(168,85,247,0.3)]">
                  <AgentIcons.Sparkles className="w-4 h-4 text-brand-300 animate-pulse" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5 mt-1">
                  <div
                    data-testid="agent-stream-status"
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-brand-500/15 border border-brand-400/30 text-micro font-semibold text-brand-200 uppercase tracking-wider"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-pulse" />
                    <span>{streamingStepStatus || 'Thinking...'}</span>
                  </div>
                  {streamingResponseText ? (
                    <div
                      data-testid="agent-stream-tokens"
                      className="text-[12px] text-gray-200 leading-relaxed whitespace-pre-wrap"
                    >
                      {streamingResponseText}
                      <span className="inline-block w-1.5 h-3.5 bg-brand-400 ml-1 align-middle animate-pulse" />
                    </div>
                  ) : (
                    <div className="flex gap-1.5 items-center pt-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce [animation-delay:-0.3s]" />
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce [animation-delay:-0.15s]" />
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce" />
                    </div>
                  )}
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}

        {/* Premium Critique Suggestions */}
        {currentCritique && currentCritique.suggestions.length > 0 && (
          <div className="mt-6 border border-white/5 bg-gradient-to-br from-white/[0.02] to-transparent rounded-2xl overflow-hidden backdrop-blur-md shadow-2xl">
            <div className="px-4 py-3 border-b border-white/5 bg-black/20 flex items-center gap-2">
              <AgentIcons.Check className="w-4 h-4 text-emerald-400" />
              <h4 className="text-micro font-bold text-gray-300 uppercase tracking-widest">Intelligent Suggestions</h4>
            </div>
            <div className="p-2 space-y-1">
              {currentCritique.suggestions.slice(0, 4).map((s: any) => (
                <div
                  key={s.id}
                  className="group flex items-start gap-3 rounded-xl p-3 hover:bg-white/5 transition-all duration-300"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-brand-400 mt-0.5 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                  <p className="flex-1 text-[11px] text-gray-300 leading-relaxed font-medium">
                    {s.message || s.description}
                  </p>
                  <div className="flex items-center gap-2 shrink-0 opacity-50 group-hover:opacity-100 transition-opacity">
                    {s.autoFix && (
                      <button
                        onClick={() => applySuggestion(s.id)}
                        className="px-3 py-1.5 bg-brand-500 hover:bg-brand-400 text-white rounded-lg text-micro font-bold uppercase tracking-wider shadow-[0_0_10px_rgba(168,85,247,0.3)] transition-all transform hover:scale-105"
                      >
                        Auto-Fix
                      </button>
                    )}
                    <button
                      onClick={() => dismissSuggestion(s.id)}
                      aria-label="Dismiss suggestion"
                      className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      <AgentIcons.X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Enhanced Critique Results */}
        {enhancedCritique && (
          <div className="space-y-3 mt-4">
            <div className="flex items-center justify-between">
              <h4 className="text-micro font-black text-gray-400 uppercase tracking-widest">12-Dimension Analysis</h4>
              <span
                className={`text-lg font-black ${
                  enhancedCritique.overallScore >= 80
                    ? 'text-green-400'
                    : enhancedCritique.overallScore >= 60
                      ? 'text-yellow-400'
                      : enhancedCritique.overallScore >= 40
                        ? 'text-orange-400'
                        : 'text-red-400'
                }`}
              >
                {enhancedCritique.letterGrade}
              </span>
            </div>

            {/* Quick wins */}
            {enhancedCritique.quickWins.length > 0 && (
              <div className="p-2.5 rounded-lg bg-green-500/5 border border-green-500/20">
                <p className="text-micro font-bold text-green-400 mb-1.5 uppercase tracking-wider">Quick Wins</p>
                {enhancedCritique.quickWins.map((w, i) => (
                  <p key={i} className="text-micro text-gray-300 leading-tight mb-1">
                    → {w}
                  </p>
                ))}
              </div>
            )}

            {/* Critical issues */}
            {enhancedCritique.criticalIssues.length > 0 && (
              <div className="p-2.5 rounded-lg bg-red-500/5 border border-red-500/20">
                <p className="text-micro font-bold text-red-400 mb-1.5 uppercase tracking-wider">Critical Issues</p>
                {enhancedCritique.criticalIssues.map((issue, i) => (
                  <p key={i} className="text-micro text-gray-300 leading-tight mb-1">
                    ! {issue}
                  </p>
                ))}
              </div>
            )}

            {/* Dimension scores (compact) */}
            <div className="grid grid-cols-2 gap-1.5">
              {enhancedCritique.dimensions.map((dim) => (
                <div key={dim.id} className="flex items-center gap-1.5">
                  <div className="w-8 h-1 bg-white/5 rounded-full overflow-hidden shrink-0">
                    <div
                      className={`h-full rounded-full ${dim.score >= 80 ? 'bg-green-500' : dim.score >= 60 ? 'bg-yellow-500' : dim.score >= 40 ? 'bg-orange-500' : 'bg-red-500'}`}
                      style={{ width: `${dim.score}%` }}
                    />
                  </div>
                  <span className="text-micro text-gray-500 truncate">{dim.name}</span>
                  <span className="text-micro font-bold text-gray-400 ml-auto">{dim.score}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Workflow Status */}
        {(agentStatus === 'strategy' ||
          agentStatus === 'creative' ||
          agentStatus === 'searching' ||
          agentStatus === 'rendering' ||
          agentStatus === 'critic' ||
          agentStatus === 'performance') && (
          <div className="space-y-2">
            <div className="flex items-center justify-between mb-4">
              <span className="text-micro font-black text-purple-400 uppercase">Orchestration in progress</span>
              <button
                type="button"
                onClick={cancelAgenticWorkflow}
                className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-micro font-bold text-red-300 hover:text-white transition-colors"
              >
                Stop Generating
              </button>
            </div>
            {renderStatus()}
          </div>
        )}

        {(agentStatus === 'done' || agentVariants.length > 0) && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom duration-500">
            <div className="flex items-center justify-between">
              <h3 className="text-micro font-black text-white uppercase tracking-[0.2em]">
                {agentStatus === 'done' ? 'Curation Complete' : 'Streaming Live Drafts...'}
              </h3>
              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-500 text-micro font-black rounded border border-emerald-500/20">
                {agentVariants.length} {agentVariants.length === 1 ? 'DIRECTION' : 'DIRECTIONS'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-6 pb-8" ref={scrollRef}>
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
          <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-red-500/20 rounded-xl mx-auto flex items-center justify-center">
              <span className="text-red-500 font-bold text-xl">!</span>
            </div>
            <p className="text-xs text-red-400 font-bold uppercase">{agentError || 'Neural Link Severed'}</p>
            <Button
              onClick={() => {
                if (agentIntent?.trim()) {
                  submitUnifiedPrompt(agentIntent, { selectedStyleId });
                } else {
                  handleStartWorkflow();
                }
              }}
              className="w-full bg-red-500 text-white"
            >
              Retry Loop
            </Button>
          </div>
        )}
      </div>

      {/* Input Tray */}
      <div className="p-4 border-t border-white/10 bg-[#11111a]/95 backdrop-blur-xl space-y-2 shrink-0">
        <div
          onDragOver={(e) => {
            e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) {
              handleReferenceUpload(file);
            }
          }}
          className="relative group p-1 bg-surface-dark-2 rounded-xl border border-white/10 shadow-2xl overflow-hidden focus-within:border-brand-500 transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                handleReferenceUpload(file);
              }
              e.target.value = '';
            }}
          />
          {styleReference && (
            <div className="flex items-center gap-2 mb-2 p-2 bg-black/40 rounded-lg mx-2 mt-2">
              <img
                src={styleReference.image}
                alt="Reference"
                className="w-8 h-8 rounded-md object-cover border border-white/10"
              />
              <div className="flex-1 min-w-0">
                <div className="text-micro font-medium text-white truncate">
                  {styleReference.name || 'Visual Reference'}
                </div>
                <div className="text-micro text-brand-400">
                  {styleReference.analysisStatus === 'analyzing'
                    ? 'Reverse-engineering layout...'
                    : 'Remix Mode Active'}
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
                    submitUnifiedPrompt('clone reference to canvas', { forceRoute: 'copilot_mutation' });
                  } else {
                    submitUnifiedPrompt(
                      'Reconstruct this uploaded reference design into an editable multi-layer Kreathief canvas matching its layout zones, z-index occlusion, typography hierarchy, palette, and hero cutout.',
                      { forceRoute: 'orchestrator_generate' }
                    );
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-brand-500/20 hover:bg-brand-500/35 border border-brand-500/40 text-micro font-bold text-brand-200 hover:text-white transition-colors disabled:opacity-40 shrink-0"
              >
                Clone to Canvas
              </button>
              <button
                onClick={clearStyleReference}
                className="p-1 text-gray-500 hover:text-white rounded-full hover:bg-white/10"
              >
                <AgentIcons.Close className="w-3 h-3" />
              </button>
            </div>
          )}

          {(isRefining || spatialPin || lockedProductReference) && (
            <div className="px-3 pt-2 flex items-center gap-1.5 flex-wrap text-micro">
              {isRefining && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-brand-500/15 border border-brand-500/30 text-brand-300 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-400" />
                  Targeting:{' '}
                  {selectedLayers.length === 1
                    ? `${selectedLayers[0].name || selectedLayers[0].type} (${selectedLayers[0].type})`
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
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 hover:text-white font-semibold transition-colors"
                    title="Lock selected product geometry and packaging labels across formats"
                  >
                    Pin Product Ref
                  </button>
                )}
              {lockedProductReference && (
                <span
                  data-testid="locked-product-pill"
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 font-medium"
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
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Pinned: ({Math.round(spatialPin.x)}, {Math.round(spatialPin.y)})
                  <button
                    type="button"
                    onClick={clearSpatialPin}
                    aria-label="Clear spatial pin"
                    className="ml-0.5 text-emerald-300/70 hover:text-white"
                  >
                    x
                  </button>
                </span>
              )}
            </div>
          )}

          <div className="flex items-start gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-2 ml-2 p-2 bg-white/5 hover:bg-brand-500/20 rounded-xl text-gray-400 hover:text-brand-400 border border-white/5 hover:border-brand-500/50 transition-all shrink-0 group"
              title="Add Visual Reference or Brand Asset"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 group-hover:scale-110 transition-transform"
              >
                <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleStartWorkflow();
                }
              }}
              placeholder={
                agentStatus === 'clarifying'
                  ? 'Type your answer, or tap an option above…'
                  : 'Ask AI to design something, drop a reference flyer, or edit the canvas...'
              }
              className="w-full h-24 bg-transparent resize-none py-3 pr-3 text-sm text-white placeholder-gray-500 focus:outline-none custom-scrollbar"
              disabled={
                agentStatus !== 'idle' &&
                agentStatus !== 'done' &&
                agentStatus !== 'clarifying' &&
                agentStatus !== 'error'
              }
            />
          </div>
          {input.trim().length > 0 && !isCanvasEditPreview(input) && agentStatus !== 'clarifying' && (
            <div className="flex items-center gap-1.5 px-2 pb-1.5 overflow-x-auto no-scrollbar">
              {[
                {
                  label: '+ 9:16 Story',
                  snippet: '9:16 vertical WhatsApp Status format',
                  test: /9:16|story|whatsapp/i,
                },
                { label: '+ 3D Type', snippet: 'bold 3D extruded display typography', test: /3d|extrud/i },
                { label: '+ Split Layout', snippet: 'split-screen layout with structured info card', test: /split/i },
                {
                  label: '+ Offer/Salary Badge',
                  snippet: 'prominent price/salary pill badge and contact footer',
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
                    className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-brand-500/20 border border-white/10 hover:border-brand-400/50 text-micro font-semibold text-gray-300 hover:text-white whitespace-nowrap transition-colors shrink-0"
                  >
                    {chip.label}
                  </button>
                ))}
            </div>
          )}
          {showStudioTools && (
            <div className="px-2.5 pt-2 pb-1.5 border-t border-white/5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-micro text-gray-400">
                <span className="font-semibold uppercase tracking-wider text-gray-300">Remix Style</span>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const cur = useStore.getState().remixFacetControls;
                      useStore.getState().setRemixFacetControls({
                        colorMatch: cur.colorMatch === 'brand' ? 'reference' : 'brand',
                      });
                    }}
                    className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200"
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
                    className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200"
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
                    className="px-1.5 py-0.5 rounded bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/30 text-brand-200"
                    title="Cycle Surface FX applied to Remix drafts"
                  >
                    FX: {remixFacetControls?.surfaceFX ?? 'flat'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { label: 'Darker', cmd: 'Make the background deeper obsidian dark mode' },
                  { label: 'Liquid Chrome', cmd: 'Apply liquid chrome surface FX to the headline' },
                  { label: '9:16 Vertical', cmd: 'Resize and recompose for 9:16 vertical story' },
                ].map((pill) => (
                  <button
                    key={pill.label}
                    type="button"
                    onClick={() => useStore.getState().submitUnifiedPrompt(pill.cmd)}
                    className="px-2 py-0.5 rounded-full bg-white/5 hover:bg-brand-500/20 border border-white/10 text-micro font-medium text-gray-300 hover:text-white whitespace-nowrap shrink-0"
                  >
                    {pill.label}
                  </button>
                ))}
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
                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-micro font-semibold text-gray-300 hover:text-white transition-colors whitespace-nowrap"
                  title="Analyze active artboard structure into an editable remix brief"
                >
                  Analyze Layout
                </button>
                <button
                  type="button"
                  onClick={() => useStore.getState().remixActiveCanvasWithBrandKit?.()}
                  className="px-2 py-1 rounded-lg bg-brand-500/15 hover:bg-brand-500/30 border border-brand-500/30 text-micro font-semibold text-brand-200 hover:text-white transition-colors whitespace-nowrap"
                  title="Restyle active canvas into 3 editable Brand Kit variants"
                >
                  Brand Remix (3x)
                </button>
                <button
                  type="button"
                  aria-label="Multiply Campaign"
                  onClick={() => useStore.getState().multiplyActiveArtboardCampaign?.()}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-micro font-semibold text-emerald-200 hover:text-white transition-colors whitespace-nowrap"
                  title="Multiply hero artboard into IG 3-Slide Carousel, 9:16 Reel, YouTube Thumbnail & A4 Flyer"
                >
                  <span>Multiply Campaign</span>
                  <span
                    data-testid="credit-cost-badge"
                    aria-hidden="true"
                    className="px-1 py-0.5 rounded bg-black/30 text-micro font-mono text-emerald-100"
                  >
                    {formatCreditCost(AI_CREDIT_COSTS.multiplyCampaign)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => runBrandGuardrailA2UIAudit?.()}
                  className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/30 text-micro font-semibold text-amber-200 hover:text-white transition-colors whitespace-nowrap"
                  title="Run interactive Brand Guardrails and 300 DPI Print Preflight check"
                >
                  Brand Preflight
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between mt-1 pt-2 border-t border-white/5 px-2 pb-1 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setShowStudioTools((prev) => !prev)}
                aria-expanded={showStudioTools}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-micro font-semibold transition-colors whitespace-nowrap ${
                  showStudioTools
                    ? 'bg-brand-500/20 border-brand-400/50 text-white'
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300 hover:text-white'
                }`}
              >
                <AgentIcons.Sliders className="w-3 h-3" />
                <span>Studio Tools</span>
                {showStudioTools ? (
                  <AgentIcons.ChevronUp className="w-2.5 h-2.5 opacity-75" />
                ) : (
                  <AgentIcons.ChevronDown className="w-2.5 h-2.5 opacity-75" />
                )}
              </button>
              <span className="text-micro text-gray-500 truncate hidden sm:inline">Enter to send</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {agentStatus !== 'idle' &&
                agentStatus !== 'done' &&
                agentStatus !== 'error' &&
                agentStatus !== 'clarifying' && (
                  <button
                    type="button"
                    onClick={() => useStore.getState().cancelAgenticWorkflow()}
                    aria-label="Cancel active AI generation"
                    className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/35 border border-red-500/40 rounded-full text-red-200 hover:text-white font-bold text-micro transition-all"
                  >
                    Stop
                  </button>
                )}
              <button
                onClick={handleStartWorkflow}
                disabled={
                  !input.trim() ||
                  (agentStatus !== 'idle' &&
                    agentStatus !== 'done' &&
                    agentStatus !== 'error' &&
                    agentStatus !== 'clarifying')
                }
                aria-label={
                  agentStatus === 'clarifying'
                    ? 'Answer the agent'
                    : isCanvasEditPreview(input)
                      ? 'Apply AI Canvas Edit'
                      : 'Start AI Design Workflow'
                }
                title={
                  typeof credits === 'number' &&
                  agentStatus !== 'clarifying' &&
                  credits < getGenerationCreditCost({ isCopilotEdit: isCanvasEditPreview(input) })
                    ? 'Low AI credit balance — click to view options or upgrade'
                    : undefined
                }
                className="px-4 py-1.5 bg-brand-500 hover:bg-brand-400 rounded-full flex items-center justify-center text-white shadow-[0_0_15px_rgba(168,85,247,0.4)] hover:shadow-[0_0_20px_rgba(168,85,247,0.6)] font-bold text-micro gap-1.5 transition-all disabled:opacity-30 disabled:grayscale"
              >
                <span>{agentStatus === 'clarifying' ? 'Reply' : isCanvasEditPreview(input) ? 'Apply' : 'Send'}</span>
                {agentStatus !== 'clarifying' && (
                  <span
                    data-testid="credit-cost-badge"
                    aria-hidden="true"
                    className="px-1.5 py-0.5 rounded-full bg-black/25 border border-white/15 text-micro font-mono text-white/90"
                  >
                    {formatCreditCost(getGenerationCreditCost({ isCopilotEdit: isCanvasEditPreview(input) }))}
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
