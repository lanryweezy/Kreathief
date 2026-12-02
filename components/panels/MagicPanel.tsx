import React, { useState, useRef, useEffect } from 'react';
import {
  AppMode,
  AspectRatio,
  ReferenceAspect,
  REFERENCE_ASPECT_LABELS,
  StyleReference,
  ReferenceStrength,
} from '../../types';
import { CURATED_STYLE_PRESETS } from '../../config/stylePresets';
import { AI_CREDIT_COSTS, formatCreditCost, getGenerationCreditCost } from '../../config/creditCosts';
import { Icons } from '../../constants';
import { Button } from '../Button';
import { Toggle } from '../Toggle';
import * as geminiService from '../../services/geminiService';
import { generateMultiLayerDesign } from '../../services/aiDesignDirector';

import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { analyticsService } from '../../services/analyticsService';
import { log } from '../../utils/log';
import { getAIErrorMessage, getErrorDetails } from '../../utils/errorMessages';
import { fuzzyMatch } from '../../utils/search';
import { analyzeDesign, DesignAnalysis } from '../../ai/designEngine';
import { v4 as uuidv4 } from 'uuid';
import { PanelErrorBoundary } from './PanelErrorBoundary';
import { PanelHeader } from './PanelHeader';
import { ModelPicker } from '../ModelPicker';
import { promptArchetypeStrategies } from '../../services/promptArchetypes';

interface MagicPanelProps {
  onGenerate: (negPrompt?: string) => void;
  uploadedImage: string | null;
}

const INSPIRATION_TAGS = [
  'Volumetric Lighting',
  'Dramatic Shadows',
  'Minimalist Clean',
  'Neon Rim Light',
  'Octane 8k',
  'Golden Hour',
  'Macro Detail',
  'Studio Backdrop',
  'Duotone Gradient',
  'Isometric 3D',
];

const NEGATIVE_PROMPT_CHIPS = [
  'blurry',
  'watermark',
  'deformed hands',
  'distorted text',
  'oversaturated',
  'jpeg artifacts',
  'ugly anatomy',
];

// Style presets with inline SVG indicators representing the visual aesthetic
const STYLE_PRESETS = [
  {
    name: 'Photorealistic',
    style: 'highly detailed, photorealistic, 8k, cinematic lighting, depth of field',
    gradient: 'from-sky-800 via-blue-700 to-indigo-900',
    icon: 'Camera',
  },
  {
    name: '3D Render',
    style: '3d render, blender, octane render, vivid colors, smooth textures',
    gradient: 'from-violet-800 via-purple-700 to-fuchsia-900',
    icon: 'Box',
  },
  {
    name: 'Cyberpunk',
    style: 'cyberpunk aesthetic, neon lights, futuristic, high contrast, dark atmosphere',
    gradient: 'from-cyan-900 via-teal-800 to-purple-900',
    icon: 'Zap',
  },
  {
    name: 'Watercolor',
    style: 'watercolor painting, artistic, soft edges, pastel colors, paper texture',
    gradient: 'from-pink-700 via-rose-600 to-orange-700',
    icon: 'Brush',
  },
  {
    name: 'Line Art',
    style: 'minimalist line art, vector style, clean lines, black and white, simple',
    gradient: 'from-gray-700 via-slate-600 to-gray-800',
    icon: 'Edit',
  },
  {
    name: 'Oil Painting',
    style: 'oil painting style, visible brushstrokes, textured, classical art',
    gradient: 'from-amber-800 via-yellow-700 to-orange-800',
    icon: 'Brush',
  },
  {
    name: 'Pixel Art',
    style: 'pixel art, 8-bit, retro game style, limited palette',
    gradient: 'from-green-800 via-emerald-700 to-teal-800',
    icon: 'Code',
  },
  {
    name: 'Anime',
    style: 'anime style, studio ghibli, vibrant colors, detailed background',
    gradient: 'from-red-800 via-pink-700 to-rose-800',
    icon: 'Sparkles',
  },
];

// Extended aspect ratios
const ASPECT_RATIOS = [
  { label: '1:1', value: AspectRatio.SQUARE, icon: 'Square' },
  { label: '16:9', value: AspectRatio.LANDSCAPE, icon: 'LayoutCol' },
  { label: '9:16', value: AspectRatio.PORTRAIT, icon: 'LayoutRow' },
  { label: '4:5', value: '4:5' as any, icon: 'LayoutRow' },
  { label: '4:3', value: '4:3' as any, icon: 'LayoutCol' },
];

interface GenerationHistoryItem {
  id: string;
  imageUrl: string;
  prompt: string;
  timestamp: number;
}

/**
 * Honest one-line status for a reference. Analysis state and how the last generation
 * actually consumed the reference are separate axes, so both are consulted: a failed
 * analysis still works natively, and a successful one can still be ignored by a
 * text-only model. Never claims the reference was applied when it wasn't.
 */
const describeReferenceStatus = (ref: StyleReference): string => {
  if (ref.analysisStatus === 'analyzing') {
    return 'Analyzing reference…';
  }
  switch (ref.appliedMode) {
    case 'native':
      return 'Reference applied directly';
    case 'descriptor':
      return 'Reference style approximated';
    case 'none':
      return 'Reference had no effect on the last render';
  }
  if (ref.analysisStatus === 'failed') {
    return 'Not analyzed — needs a reference-capable model';
  }
  if (ref.aspects.length === 0) {
    return 'Pick at least one aspect to match';
  }
  return ref.extracted?.summary || 'Ready';
};

/** Muted by default; only a genuinely ineffective reference is worth colouring. */
const referenceStatusTone = (ref: StyleReference): string =>
  ref.appliedMode === 'none' || (ref.analysisStatus === 'failed' && !ref.appliedMode)
    ? 'text-amber-500/80'
    : 'text-gray-600';

export const MagicPanel: React.FC<MagicPanelProps> = ({ onGenerate, uploadedImage }) => {
  const localFileInputRef = useRef<HTMLInputElement>(null);
  const {
    mode,
    setMode: onSetMode,
    prompt,
    setPrompt,
    negativePrompt,
    setNegativePrompt,
    aspectRatio,
    setAspectRatio,
    isProcessing,
    isGenerating,
    addToast,
    quality,
    setQuality,
    selectedLayerIds,
    artboards,
    activeArtboardId,
    addImageLayer,
    lastGeneratedImageUrl,
    handleFileUpload,
    selectedImageModel,
    setSelectedImageModel,
    useBrandInPrompts,
    setUseBrandInPrompts,
    brandKits,
    activeBrandKitId,
    styleReference,
    setStyleReference,
    toggleReferenceAspect,
    clearStyleReference,
    referenceStrength,
    setReferenceStrength,
    promptArchetype,
    setPromptArchetype,
    applyPresetStyleReference,
    campaignGoal,
    setCampaignGoal,
  } = useStore(
    useShallow((state) => ({
      mode: state.mode,
      setMode: state.setMode,
      prompt: state.prompt,
      setPrompt: state.setPrompt,
      negativePrompt: state.negativePrompt,
      setNegativePrompt: state.setNegativePrompt,
      aspectRatio: state.aspectRatio,
      setAspectRatio: state.setAspectRatio,
      isProcessing: state.isProcessing,
      isGenerating: state.isGenerating,
      addToast: state.addToast,
      quality: state.quality,
      setQuality: state.setQuality,
      selectedLayerIds: state.selectedLayerIds,
      artboards: state.artboards,
      activeArtboardId: state.activeArtboardId,
      addImageLayer: state.addImageLayer,
      lastGeneratedImageUrl: state.lastGeneratedImageUrl,
      handleFileUpload: state.handleFileUpload,
      selectedImageModel: state.selectedImageModel,
      setSelectedImageModel: state.setSelectedImageModel,
      useBrandInPrompts: state.useBrandInPrompts,
      setUseBrandInPrompts: state.setUseBrandInPrompts,
      brandKits: state.brandKits,
      activeBrandKitId: state.activeBrandKitId,
      styleReference: state.styleReference,
      setStyleReference: state.setStyleReference,
      toggleReferenceAspect: state.toggleReferenceAspect,
      clearStyleReference: state.clearStyleReference,
      referenceStrength: state.referenceStrength,
      setReferenceStrength: state.setReferenceStrength,
      promptArchetype: state.promptArchetype,
      setPromptArchetype: state.setPromptArchetype,
      applyPresetStyleReference: state.applyPresetStyleReference,
      campaignGoal: state.campaignGoal,
      setCampaignGoal: state.setCampaignGoal,
    }))
  );

  const layers = artboards?.find((a) => a.id === activeArtboardId)?.layers || [];
  const selectedLayerId = selectedLayerIds[selectedLayerIds.length - 1] || null;

  const [isEnhancing, setIsEnhancing] = useState(false);
  const [showNegative, setShowNegative] = useState(false);
  const [showCuratedPresets, setShowCuratedPresets] = useState(false);
  const [antiAiSlop, setAntiAiSlop] = useState(true);
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const [showAspects, setShowAspects] = useState(false);
  const [designAnalysis, setDesignAnalysis] = useState<DesignAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [genHistory, setGenHistory] = useState<GenerationHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('kreathief_gen_history');
      return saved ? JSON.parse(saved).slice(0, 6) : [];
    } catch {
      return [];
    }
  });

  // Subscribe to newly generated images and add them to history
  const prevGeneratedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!lastGeneratedImageUrl || lastGeneratedImageUrl === prevGeneratedRef.current) {
      return;
    }
    prevGeneratedRef.current = lastGeneratedImageUrl;
    const item: GenerationHistoryItem = {
      id: uuidv4(),
      imageUrl: lastGeneratedImageUrl,
      prompt: prompt || 'Generated image',
      timestamp: Date.now(),
    };
    setGenHistory((prev) => {
      const next = [item, ...prev].slice(0, 6);
      try {
        localStorage.setItem('kreathief_gen_history', JSON.stringify(next));
      } catch (e) {
        log.error('[MagicPanel] Failed to save generation history to localStorage', e);
      }
      return next;
    });
  }, [lastGeneratedImageUrl, prompt]);

  // Reference upload: the store owns the vision analysis, so this only reads the file.
  const handleReferenceUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      addToast('Reference must be an image file.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      void setStyleReference(String(reader.result), file.name);
      setShowAspects(true);
    };
    reader.onerror = () => addToast('Could not read that image. Please check the file and try again.', 'error');
    reader.readAsDataURL(file);
  };

  const handleEnhancePrompt = async () => {
    if (!prompt.trim()) {
      return;
    }
    setIsEnhancing(true);
    try {
      const enhanced = await geminiService.enhancePrompt(prompt, promptArchetype);
      setPrompt(enhanced);
      analyticsService.track('generate_image', { mode: 'enhance_prompt', archetype: promptArchetype });
    } catch (e: any) {
      log.error('[MagicPanel] Prompt enhancement failed', e, { prompt: prompt.substring(0, 100) });
      addToast(
        getAIErrorMessage(e),
        'error',
        { label: 'Retry', onClick: handleEnhancePrompt },
        'There was an issue connecting to the AI service.'
      );
    } finally {
      setIsEnhancing(false);
    }
  };

  const addInspirationTag = (tag: string) => {
    if (!prompt.trim()) {
      setPrompt(tag);
    } else if (!prompt.includes(tag)) {
      setPrompt(`${prompt.trim()}, ${tag}`);
    }
  };

  const toggleNegativeChip = (chip: string) => {
    const current = negativePrompt
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    // 🌸 Bloom: Match existing chips using fuzzy logic to handle typos
    const existingIndex = current.findIndex((c) => fuzzyMatch(chip, c));
    if (existingIndex >= 0) {
      setNegativePrompt(current.filter((_, i) => i !== existingIndex).join(', '));
    } else {
      setNegativePrompt(current.length > 0 ? `${current.join(', ')}, ${chip}` : chip);
    }
  };

  const selectedImageLayer = layers.find((l) => l.id === selectedLayerId && l.type === 'image');

  // -- Contextual Edit Mode --
  if (selectedImageLayer && mode !== AppMode.THEME) {
    return (
      <div className="flex flex-col h-full bg-surface-dark-1">
        <div className="p-6 border-b border-white/5 space-y-6">
          <div className="bg-purple-600/10 rounded-2xl p-4 border border-purple-500/30 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-purple-600/20 flex items-center justify-center border border-purple-500/20">
                  <Icons.Magic className="w-4 h-4 text-brand-600" />
                </div>
                <h4 className="text-xs font-black text-white uppercase tracking-widest">Generative Edit</h4>
              </div>
              <button
                onClick={() => useStore.getState().selectLayer('')}
                className="text-[9px] font-bold text-gray-400 hover:text-white uppercase tracking-wider bg-white/5 px-2 py-1 rounded-lg border border-white/5"
              >
                Imagine Mode
              </button>
            </div>
            <p className="text-[10px] text-gray-400 font-medium leading-relaxed">
              Transform <span className="text-white font-black">&quot;{selectedImageLayer.name || 'Image'}&quot;</span>{' '}
              with AI commands.
            </p>
          </div>

          <div className="relative group">
            <textarea
              data-testid="magic-prompt-input"
              className="w-full h-40 bg-white/5 border border-white/10 rounded-2xl p-4 text-xs text-white placeholder-muted-light focus:border-brand-600/50 focus:ring-1 focus:ring-brand-600/20 outline-none resize-none custom-scrollbar transition-all font-medium"
              placeholder="E.g., Turn the cat into a dog, Change the background to a beach..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={500}
            />
            <Button
              variant="ghost"
              size="sm"
              className="absolute bottom-3 right-3 text-[9px] font-black uppercase tracking-widest bg-black border border-white/10 text-brand-400 px-3 py-1.5 rounded-xl flex items-center gap-2 hover:bg-brand-600/10 hover:border-brand-500/30 transition-all shadow-xl"
              onClick={handleEnhancePrompt}
              disabled={isEnhancing || !prompt.trim()}
            >
              {isEnhancing ? (
                <div className="animate-spin w-3 h-3 border-2 border-current border-t-transparent rounded-full" />
              ) : (
                <Icons.Sparkles className="w-3 h-3" />
              )}
              Enhance
            </Button>
          </div>

          <Button
            variant="primary"
            className="w-full py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-2xl shadow-purple-900/40"
            onClick={async () => {
              if (selectedImageLayer) {
                await useStore.getState().onRemix(selectedImageLayer.id);
              }
              if (onGenerate) {
                onGenerate(negativePrompt);
              }
              analyticsService.trackGeneration(prompt, 'edit');
            }}
            loading={isProcessing || isGenerating}
            disabled={!prompt.trim()}
          >
            <Icons.Wand className="w-4 h-4 mr-2" />
            Generate Transformation
            <span
              data-testid="credit-cost-badge"
              aria-hidden="true"
              className="ml-2 px-1.5 py-0.5 rounded bg-black/30 border border-white/15 text-[9px] font-mono text-gray-200"
            >
              {formatCreditCost(AI_CREDIT_COSTS.generateFast)}
            </span>
          </Button>
        </div>
      </div>
    );
  }

  // -- Main Generation Mode --

  const getButtonLabel = () => {
    switch (mode) {
      case AppMode.GENERATE:
        return 'Generate Image';
      case AppMode.MULTI_LAYER:
        return 'Generate Multi-Layer Artboard';
      case AppMode.EDIT:
        return 'Generate Edits';
      case AppMode.THEME:
        return 'Apply Theme';
      default:
        return 'Generate';
    }
  };

  return (
    <div className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <PanelHeader
        title="Agent"
        icon={<Icons.Magic className="w-5 h-5" />}
        tabs={[
          { id: AppMode.GENERATE, label: 'Imagine' },
          { id: AppMode.MULTI_LAYER, label: 'Multi-Layer' },
          { id: AppMode.EDIT, label: 'Remix' },
          { id: AppMode.THEME, label: 'Theme' },
        ]}
        activeTabId={mode}
        onTabChange={(id) => onSetMode(id as AppMode)}
      />
      <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col">
        {/* Input Area */}
        <div className="p-4 border-b border-white/5 space-y-4 shrink-0">
          {/* Prompt Archetype Selector */}
          {mode === AppMode.GENERATE && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">
                Prompt Mode
              </label>
              <div className="grid grid-cols-5 gap-1 bg-surface-dark-3 p-1 rounded-xl border border-white/5">
                {Array.from(promptArchetypeStrategies.values()).map((arch) => (
                  <button
                    key={arch.id}
                    onClick={() => setPromptArchetype(arch.id)}
                    className={`py-1.5 px-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all text-center truncate ${
                      promptArchetype === arch.id
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                    title={arch.label}
                  >
                    {arch.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="relative mb-2">
            <textarea
              data-testid="magic-prompt-input"
              className="w-full h-28 bg-surface-dark-3 border border-gray-600 rounded-xl p-3 text-sm text-white placeholder-muted-light focus:border-brand-600 focus:ring-1 focus:ring-brand-600 outline-none resize-none custom-scrollbar shadow-inner"
              placeholder={mode === AppMode.GENERATE ? 'A futuristic city with flying cars...' : 'Describe changes...'}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={500}
            />
            <Button
              variant="ghost"
              size="sm"
              className="absolute bottom-3 right-3 text-[11px] font-black uppercase tracking-widest bg-black/80 backdrop-blur-md border border-white/10 text-brand-400 px-4 py-2 rounded-xl flex items-center gap-2 hover:bg-brand-600/20 hover:border-brand-500/30 transition-all shadow-2xl"
              onClick={handleEnhancePrompt}
              disabled={isEnhancing || !prompt.trim()}
            >
              {isEnhancing ? (
                <div className="animate-spin w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full" />
              ) : (
                <Icons.Sparkles className="w-3.5 h-3.5" />
              )}
              Enhance
            </Button>
          </div>

          {/* Inspiration Keyword Chips */}
          {mode === AppMode.GENERATE && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[9px] font-bold text-gray-500 uppercase tracking-wider">
                <span>Inspiration Tags</span>
              </div>
              <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto custom-scrollbar">
                {INSPIRATION_TAGS.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => addInspirationTag(tag)}
                    className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-brand-600/20 hover:border-brand-500/40 text-[9px] font-medium text-gray-300 border border-white/5 transition-colors"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Negative Prompt Toggle */}
          <button
            onClick={() => setShowNegative(!showNegative)}
            className="flex items-center gap-1.5 text-[10px] text-gray-500 hover:text-gray-300 transition-colors mb-3 uppercase tracking-wider font-bold"
          >
            <Icons.Plus className={`w-3 h-3 transition-transform duration-200 ${showNegative ? 'rotate-45' : ''}`} />
            {showNegative ? 'Hide' : 'Add'} Negative Prompt
          </button>

          {showNegative && (
            <div className="mb-3 space-y-2 animate-fade-in">
              <textarea
                className="w-full h-16 bg-surface-dark-3 border border-red-900/40 rounded-xl p-3 text-xs text-gray-300 placeholder-muted-light focus:border-red-600/50 outline-none resize-none custom-scrollbar"
                placeholder="What to exclude (e.g., blurry, ugly, watermark, text, bad anatomy)..."
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
              />
              <div className="flex flex-wrap gap-1">
                {NEGATIVE_PROMPT_CHIPS.map((chip) => {
                  // 🌸 Bloom: Replaced exact substring matching with fuzzy token matching for typo tolerance
                  const active = negativePrompt
                    .split(',')
                    .map((s) => s.trim())
                    .some((phrase) => phrase && fuzzyMatch(chip, phrase));
                  return (
                    <button
                      key={chip}
                      onClick={() => toggleNegativeChip(chip)}
                      className={`px-2 py-0.5 rounded-md text-[9px] font-medium border transition-colors ${
                        active
                          ? 'bg-red-500/20 border-red-500/50 text-red-300'
                          : 'bg-white/5 border-white/5 text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      {active ? '✓' : '+'} {chip}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Settings Block */}
          <div className="space-y-4 select-none">
            {/* Model Row — same catalog as the Dashboard bootstrapper */}
            {mode === AppMode.GENERATE && (
              <div className="space-y-2">
                <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest block">Model</label>
                <ModelPicker value={selectedImageModel} onChange={setSelectedImageModel} dropDirection="down" />
              </div>
            )}

            {/* Brand Kit Row — opt-in prompt steering with brand colors/fonts */}
            {mode === AppMode.GENERATE && activeBrandKitId && (
              <div className="flex items-center justify-between bg-white/5 p-2 rounded-xl border border-white/5">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest truncate pr-2">
                  Use Brand Kit
                  <span className="block text-[9px] font-bold text-gray-600 normal-case tracking-normal truncate">
                    {brandKits?.find((bk) => bk.id === activeBrandKitId)?.name || 'Active kit'}
                  </span>
                </span>
                <Toggle
                  checked={useBrandInPrompts}
                  onChange={setUseBrandInPrompts}
                  size="sm"
                  ariaLabel="Use brand kit colors and fonts in AI prompts"
                />
              </div>
            )}

            {/* Style Reference — vision-extracted, per-aspect conditioning */}
            {mode === AppMode.GENERATE && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest block">
                    Style Reference
                  </label>
                  <button
                    onClick={() => setShowCuratedPresets(!showCuratedPresets)}
                    className="text-[9px] font-bold text-brand-400 hover:text-brand-300 uppercase tracking-wider"
                  >
                    {showCuratedPresets ? 'Hide Presets' : 'Browse Presets'}
                  </button>
                </div>

                {/* Curated Presets Grid */}
                {showCuratedPresets && (
                  <div className="grid grid-cols-2 gap-1.5 p-2 bg-surface-dark-3 rounded-xl border border-white/10 animate-fade-in">
                    {CURATED_STYLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => {
                          applyPresetStyleReference(preset.id);
                          setShowCuratedPresets(false);
                        }}
                        className="flex flex-col p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 hover:border-brand-500/40 text-left transition-all group"
                      >
                        <div
                          className={`h-8 w-full rounded-md bg-gradient-to-r ${preset.thumbnailGradient} mb-1.5 flex items-center justify-center`}
                        >
                          <span className="text-[8px] font-black uppercase text-white tracking-widest drop-shadow">
                            {preset.category}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-gray-200 group-hover:text-white truncate">
                          {preset.name}
                        </span>
                        <div className="flex gap-1 mt-1">
                          {preset.palette.slice(0, 4).map((c, i) => (
                            <span
                              key={i}
                              className="w-2.5 h-2.5 rounded-full border border-black/40"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <input
                  ref={referenceInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleReferenceUpload}
                />

                {!styleReference ? (
                  <button
                    onClick={() => referenceInputRef.current?.click()}
                    className="w-full py-3 rounded-xl border border-dashed border-white/15 text-[10px] font-black text-gray-500 uppercase tracking-widest hover:border-brand-600/60 hover:text-gray-300 transition-colors"
                  >
                    Upload Custom Image Reference
                  </button>
                ) : (
                  <div className="bg-white/5 rounded-xl border border-white/5 p-2 space-y-2">
                    <div className="flex items-center gap-2">
                      <img
                        src={styleReference.image}
                        alt={styleReference.name || 'Style reference'}
                        className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-black text-gray-300 truncate">
                          {styleReference.name || 'Reference'}
                        </p>
                        <p className={`text-[9px] font-bold truncate ${referenceStatusTone(styleReference)}`}>
                          {describeReferenceStatus(styleReference)}
                        </p>
                      </div>
                      <button
                        onClick={() => setShowAspects((v) => !v)}
                        className="text-[9px] font-black text-gray-500 uppercase tracking-widest hover:text-gray-300 px-1"
                      >
                        {styleReference.aspects.length}
                      </button>
                      <button
                        onClick={clearStyleReference}
                        aria-label="Remove reference image"
                        className="text-gray-600 hover:text-red-400 transition-colors flex-shrink-0"
                      >
                        <Icons.Trash className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Extracted Palette Swatches preview */}
                    {styleReference.extracted?.palette && styleReference.extracted.palette.length > 0 && (
                      <div className="flex items-center gap-1 pt-1 border-t border-white/5">
                        <span className="text-[8px] font-black text-gray-500 uppercase tracking-wider mr-1">
                          Palette:
                        </span>
                        {styleReference.extracted.palette.slice(0, 6).map((col, idx) => (
                          <span
                            key={idx}
                            className="w-3 h-3 rounded-full border border-black/50 shadow-sm"
                            style={{ backgroundColor: col }}
                            title={col}
                          />
                        ))}
                      </div>
                    )}

                    {/* Reference Strength Selector */}
                    <div className="flex items-center justify-between pt-1 border-t border-white/5">
                      <span className="text-[8px] font-black text-gray-500 uppercase tracking-wider">Influence:</span>
                      <div className="flex gap-1 bg-surface-dark-3 p-0.5 rounded-lg border border-white/5">
                        {(['subtle', 'balanced', 'strong'] as ReferenceStrength[]).map((st) => (
                          <button
                            key={st}
                            onClick={() => setReferenceStrength(st)}
                            className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider transition-colors ${
                              (styleReference.strength || referenceStrength) === st
                                ? 'bg-brand-600 text-white'
                                : 'text-gray-400 hover:text-gray-200'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>

                    {showAspects && (
                      <div className="flex flex-wrap gap-1 pt-1 border-t border-white/5">
                        {(Object.keys(REFERENCE_ASPECT_LABELS) as ReferenceAspect[]).map((aspect) => {
                          const active = styleReference.aspects.includes(aspect);
                          return (
                            <button
                              key={aspect}
                              onClick={() => toggleReferenceAspect(aspect)}
                              aria-pressed={active}
                              className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                                active ? 'bg-brand-600 text-white' : 'bg-white/5 text-gray-500 hover:text-gray-300'
                              }`}
                            >
                              {REFERENCE_ASPECT_LABELS[aspect]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Campaign Goal — steers composition toward an outcome, not just a look */}
            {mode === AppMode.GENERATE && (
              <div className="space-y-2">
                <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest block">
                  Campaign Goal
                </label>
                <input
                  type="text"
                  value={campaignGoal}
                  onChange={(e) => setCampaignGoal(e.target.value)}
                  placeholder="e.g., drive signups for a spring sale"
                  className="w-full bg-surface-dark-3 border border-white/5 rounded-xl px-3 py-2 text-xs text-gray-300 placeholder-muted-light focus:border-brand-600/50 outline-none"
                />
              </div>
            )}

            {/* Quality Row */}
            <div className="space-y-2">
              <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest block">
                Quality Engine
              </label>
              <div className="flex bg-white/5 rounded-xl border border-white/5 p-1">
                <button
                  onClick={() => setQuality('standard')}
                  className={`flex-1 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${quality === 'standard' ? 'bg-brand-600 text-white shadow-lg shadow-purple-500/20' : 'text-gray-500 hover:text-gray-300'}`}
                >
                  Turbo
                </button>
                <button
                  onClick={() => setQuality('hd')}
                  className={`flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all ${quality === 'hd' ? 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white shadow-lg' : 'text-gray-500 hover:text-gray-300'}`}
                >
                  HD <Icons.Star className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Aspect Ratio Row */}
            {mode === AppMode.GENERATE && (
              <div className="space-y-2">
                <label className="text-[11px] font-black text-gray-500 uppercase tracking-widest block">
                  AI Generation Ratio
                </label>
                <div className="flex bg-white/5 rounded-xl border border-white/5 p-1 gap-1 overflow-x-auto no-scrollbar select-none">
                  {ASPECT_RATIOS.map((r) => {
                    const AspectIcon = (Icons as any)[r.icon] || Icons.Square;
                    return (
                      <button
                        key={r.label}
                        onClick={() => setAspectRatio(r.value)}
                        className={`flex-1 min-w-[54px] flex-shrink-0 whitespace-nowrap py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all ${aspectRatio === r.value ? 'bg-brand-600 text-white shadow-lg shadow-purple-500/20' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
                      >
                        <AspectIcon className="w-3 h-3" />
                        <span>{r.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Edit Mode Upload */}
          {mode === AppMode.EDIT && (
            <div className="mb-4">
              <label className="text-[9px] font-bold text-gray-500 uppercase mb-1 block">Source Image</label>
              {uploadedImage ? (
                <div className="relative group rounded-xl overflow-hidden border border-gray-600 aspect-[2/1] bg-black/50">
                  <img src={uploadedImage} alt="Uploaded reference image" className="w-full h-full object-contain" />
                  <button
                    className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => localFileInputRef.current?.click()}
                  >
                    <span className="text-xs font-bold text-white bg-black/50 px-3 py-1 rounded-full border border-white/20">
                      Replace
                    </span>
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => localFileInputRef.current?.click()}
                  className="border border-dashed border-gray-700 bg-surface-dark-3 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer hover:border-gray-500 transition-colors"
                >
                  <Icons.Upload className="w-5 h-5 text-gray-500 mb-1" />
                  <span className="text-[10px] text-gray-400">Click to upload reference</span>
                </div>
              )}
            </div>
          )}

          <input
            type="file"
            ref={localFileInputRef}
            className="hidden"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                handleFileUpload([file]);
              }
              // Reset so selecting the same file again re-triggers onChange
              e.target.value = '';
            }}
          />

          <div className="flex items-center justify-between mb-4 bg-white/5 p-2 rounded-xl border border-white/5">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1">
              Quality & Layout Guardrails
            </span>
            <Toggle checked={antiAiSlop} onChange={setAntiAiSlop} size="sm" ariaLabel="Quality and layout guardrails" />
          </div>

          <Button
            variant="ghost"
            className="w-full py-2.5 mb-3 border border-white/10 text-gray-300 hover:text-white hover:border-brand-600/50"
            onClick={async () => {
              setIsAnalyzing(true);
              try {
                // Simulate network/AI processing delay for loading state
                await new Promise((resolve) => setTimeout(resolve, 1500));
                const result = analyzeDesign(artboards, layers);
                setDesignAnalysis(result);
                analyticsService.track('analyze_design', { score: result.score });
              } catch (e) {
                log.error('[MagicPanel] Design analysis failed', e);
                const details = getErrorDetails(e);
                addToast(`Analysis failed: ${details.message}. ${details.suggestion}`, 'error');
              } finally {
                setIsAnalyzing(false);
              }
            }}
            loading={isAnalyzing}
          >
            <Icons.Magic className="w-4 h-4 mr-2" />
            Analyze Design
          </Button>

          {designAnalysis && (
            <div className="mb-4 p-4 bg-surface-dark-3 rounded-xl border border-white/5 space-y-2 animate-fade-in">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Design Score</span>
                <span className="text-lg font-black text-brand-600">{designAnalysis.score}/100</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white/5 rounded-lg p-2">
                  <div className="text-[9px] text-gray-500 uppercase">Layout</div>
                  <div className="text-xs font-bold text-white">{designAnalysis.layout.score}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-2">
                  <div className="text-[9px] text-gray-500 uppercase">Type</div>
                  <div className="text-xs font-bold text-white">{designAnalysis.typography.score}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-2">
                  <div className="text-[9px] text-gray-500 uppercase">Color</div>
                  <div className="text-xs font-bold text-white">{designAnalysis.color.score}</div>
                </div>
              </div>
              {designAnalysis.suggestions.length > 0 && (
                <div className="space-y-1 pt-1">
                  {designAnalysis.suggestions.map((s, i) => (
                    <div key={i} className="text-[10px] text-gray-400 flex items-start gap-1.5">
                      <span className="text-brand-600 mt-0.5">•</span>
                      {s}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <Button
            variant="primary"
            className="w-full py-3 shadow-lg shadow-purple-900/20"
            onClick={async () => {
              const antiSlopSuffix =
                '(Anti-AI-Slop: avoid flat vectors, uncurated purple/blue gradients, generic 3D icons, or generic digital illustrations. Use premium editorial contrast, high-fidelity real-world textures, and high-contrast professional design tokens.)';
              const cleanPrompt = prompt.replace(antiSlopSuffix, '').trim();
              const finalPrompt = antiAiSlop ? `${cleanPrompt} ${antiSlopSuffix}` : cleanPrompt;
              if (mode === AppMode.GENERATE) {
                useStore.getState().setPrompt(finalPrompt);
                await useStore.getState().generateImage();
                useStore.getState().setPrompt(cleanPrompt);
              } else if (mode === AppMode.MULTI_LAYER) {
                try {
                  useStore.setState({ isGenerating: true });
                  const state = useStore.getState();
                  const activeArtboard = state.artboards?.find((a: any) => a.id === state.activeArtboardId);
                  const w = activeArtboard?.width || 1080;
                  const h = activeArtboard?.height || 1080;
                  const design = await generateMultiLayerDesign(finalPrompt, w, h);
                  if (design && design.layers.length > 0) {
                    useStore.getState().saveToHistory?.();
                    useStore.setState((s: any) => ({
                      artboards: s.artboards.map((a: any) =>
                        a.id === s.activeArtboardId
                          ? {
                              ...a,
                              name: design.title || a.name,
                              backgroundColor: design.backgroundColor || a.backgroundColor,
                              backgroundGradient: design.backgroundGradient,
                              width: design.width || a.width,
                              height: design.height || a.height,
                              layers: design.layers,
                            }
                          : a
                      ),
                      selectedLayerIds: [],
                      isGenerating: false,
                    }));
                    addToast(
                      `Multi-Layer Artboard Created: ${design.layers.length} editable layers — fully replaces old design.`,
                      'success'
                    );
                  } else {
                    useStore.setState({ isGenerating: false });
                  }
                } catch (e) {
                  log.error('Multi-layer generation failed', e);
                  useStore.setState({ isGenerating: false });
                  addToast(getAIErrorMessage(e), 'error');
                }
              } else if (mode === AppMode.EDIT && selectedLayerId) {
                await useStore.getState().onRemix(selectedLayerId, finalPrompt);
              } else if (mode === AppMode.THEME) {
                try {
                  const theme = await geminiService.generateDesignTheme(finalPrompt);
                  if (theme) {
                    const colors = [theme.primaryColor, theme.secondaryColor, theme.accentColor].filter(Boolean);
                    if (colors.length > 0) {
                      (useStore.getState() as any).applyBrandColors?.(colors);
                    }
                    addToast(`Applied theme: ${theme.name || 'Custom Palette'}`, 'success');
                  }
                } catch (e) {
                  log.error('Theme generation failed', e);
                  addToast(getAIErrorMessage(e), 'error');
                }
              } else if (onGenerate) {
                onGenerate(negativePrompt);
              }
              analyticsService.trackGeneration(finalPrompt, mode);
            }}
            loading={isProcessing || isGenerating}
            disabled={!prompt.trim() || (mode === AppMode.EDIT && !uploadedImage)}
          >
            <Icons.Magic className="w-4 h-4 mr-2" />
            {getButtonLabel()}
            <span
              data-testid="credit-cost-badge"
              aria-hidden="true"
              className="ml-2 px-1.5 py-0.5 rounded bg-black/30 border border-white/15 text-[9px] font-mono text-gray-200"
            >
              {formatCreditCost(getGenerationCreditCost({ mode, quality }))}
            </span>
          </Button>

          {isGenerating && (
            <div className="space-y-3 pt-4 animate-pulse">
              <div className="h-3 bg-white/5 rounded w-1/4" />
              <div className="aspect-video bg-white/5 rounded-2xl" />
              <div className="flex gap-2">
                <div className="h-8 bg-white/5 rounded-lg flex-1" />
                <div className="h-8 bg-white/5 rounded-lg flex-1" />
                <div className="h-8 bg-white/5 rounded-lg flex-1" />
              </div>
            </div>
          )}
        </div>

        {/* Generation History Strip */}
        {genHistory.length > 0 && (
          <div className="px-4 pt-3 pb-1 border-b border-gray-800/60">
            <h4 className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <Icons.History className="w-3 h-3" />
              Recent
            </h4>
            <div className="flex gap-2 overflow-x-auto pb-2 custom-scrollbar">
              {genHistory.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    if (addImageLayer) {
                      addImageLayer(item.imageUrl, 'Generated Image');
                    }
                    setPrompt(item.prompt);
                    addToast('Image added to canvas', 'success');
                  }}
                  className="relative flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden border border-gray-700 hover:border-brand-600 transition-all group"
                  title={item.prompt}
                >
                  <img src={item.imageUrl} className="w-full h-full object-cover" alt="" />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Icons.Plus className="w-4 h-4 text-white" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Styles Gallery */}
        <div className="p-4 border-t border-white/5">
          <h4 className="text-[9px] font-black text-gray-500 uppercase tracking-widest mb-4 sticky top-0 bg-surface-dark-2 py-2 z-10">
            Curated Styles
          </h4>
          <div className="grid grid-cols-2 gap-3 pb-10">
            {STYLE_PRESETS.map((item) => (
              <button
                key={item.name}
                onClick={() => {
                  setPrompt(prompt ? `${prompt}, ${item.style}` : item.style);
                  analyticsService.track('generate_image', { mode: 'apply_style', style: item.name });
                }}
                className="group relative h-20 rounded-2xl overflow-hidden hover:scale-[1.05] transition-all duration-300 hover:shadow-2xl hover:shadow-purple-500/20 active:scale-95"
                aria-label={`Apply ${item.name} style preset`}
              >
                {/* Gradient background as visual preview */}
                <div className={`absolute inset-0 bg-gradient-to-br ${item.gradient} opacity-80`} />
                {/* Subtle texture overlay */}
                <div
                  className="absolute inset-0 opacity-30 mix-blend-overlay"
                  style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
                  }}
                />
                <div className="absolute inset-0 flex flex-col items-start justify-end p-3 bg-gradient-to-t from-black/80 via-black/20 to-transparent">
                  <div className="flex items-center gap-2">
                    {(() => {
                      const PresetIcon = (Icons as any)[item.icon] || Icons.Magic;
                      return (
                        <PresetIcon className="w-5 h-5 text-white/90 transform group-hover:scale-110 transition-transform" />
                      );
                    })()}
                    <span className="text-[13px] font-black text-white tracking-tight drop-shadow-lg">{item.name}</span>
                  </div>
                </div>
                <div className="absolute inset-0 border border-white/10 group-hover:border-white/20 rounded-2xl transition-colors" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
export default function MagicPanelWrapped(props: React.ComponentProps<typeof MagicPanel>) {
  return (
    <PanelErrorBoundary panelName="Magic">
      <MagicPanel {...props} />
    </PanelErrorBoundary>
  );
}
