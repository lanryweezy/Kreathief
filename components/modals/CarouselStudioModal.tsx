import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { useDialogA11y } from './ModalWrapper';
import {
  CAROUSEL_AESTHETICS,
  CAROUSEL_EMOTIONS,
  CAROUSEL_FORMATS,
  CAROUSEL_IMAGE_MODELS,
  CAROUSEL_LIGHTING_MOODS,
  CAROUSEL_TEXTURE_OPTIONS,
  analyzeCarouselInspirationImage,
  auditCarouselStoryboard,
  compileCarouselToArtboards,
  expandSingleColorBrandPalette,
  generateCarouselSlideVisual,
  generateScrollStoppingStoryboard,
  resolveMixedCover,
  type CarouselAestheticId,
  type CarouselEmotionId,
  type CarouselFormatId,
  type CarouselLightingMood,
  type CarouselLogoCorner,
  type CarouselSlidePlan,
  type CarouselStoryboard,
  type CarouselSwipeCue,
  type CarouselTexturePresetId,
  type SlideTextZone,
} from '../../services/carouselStudioService';
import type { ExtractedReferenceStyle, StyleReference } from '../../types';
import { CarouselSlidePreview } from './carousel/CarouselSlidePreview';
import { CarouselLightbox } from './carousel/CarouselLightbox';

interface CarouselStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTopic?: string;
}

type StudioStage = 'brief' | 'storyboard' | 'qa';

const LOGO_CORNER_OPTIONS: Array<{ id: CarouselLogoCorner; label: string }> = [
  { id: 'top-right', label: 'Top-Right' },
  { id: 'top-left', label: 'Top-Left' },
  { id: 'bottom-left', label: 'Bottom-Left' },
  { id: 'bottom-center', label: 'Bottom-Center' },
  { id: 'hidden', label: 'Hidden' },
];

const SWIPE_CUE_OPTIONS: Array<{ id: CarouselSwipeCue; label: string }> = [
  { id: 'arrow', label: 'Arrow ->' },
  { id: 'airplane', label: 'Airplane' },
  { id: 'chevron', label: 'Chevron >>>' },
  { id: 'dots', label: 'Progress Dots' },
  { id: 'pill', label: 'Next Pill' },
  { id: 'none', label: 'None' },
];

const TEXT_ZONE_OPTIONS: Array<{ id: SlideTextZone; label: string }> = [
  { id: 'bottom-left', label: 'Bottom-Left' },
  { id: 'top-left', label: 'Top-Left' },
  { id: 'bottom-center', label: 'Bottom-Center' },
  { id: 'top-center', label: 'Top-Center' },
];

const QUICK_TOPIC_STARTERS = [
  {
    label: 'Luxury Travel (10 Cities)',
    topic: '10 Dream Cities Ranked By How Hard It Is To Fly Home',
    aestheticId: 'luxury-travel-magazine' as CarouselAestheticId,
    lighting: 'bright-daytime' as CarouselLightingMood,
    swipeCue: 'airplane' as CarouselSwipeCue,
    emotions: ['expensive-luxury', 'excitement-joy'] as CarouselEmotionId[],
  },
  {
    label: 'Cultures & Joy Editorial',
    topic: '9 Celebrations Around The World That Define Pure Human Joy',
    aestheticId: 'editorial-white-grain' as CarouselAestheticId,
    lighting: 'clean-white-editorial' as CarouselLightingMood,
    swipeCue: 'arrow' as CarouselSwipeCue,
    emotions: ['cultural-vibrant', 'warm-editorial'] as CarouselEmotionId[],
  },
  {
    label: 'Founder Authority Playbook',
    topic: '7 Visual Habits That Make Small Brands Look Worth 10x More',
    aestheticId: 'dark-contrast-authority' as CarouselAestheticId,
    lighting: 'moody-night' as CarouselLightingMood,
    swipeCue: 'chevron' as CarouselSwipeCue,
    emotions: ['bold-authority', 'urgent-shock'] as CarouselEmotionId[],
  },
];

export const CarouselStudioModal: React.FC<CarouselStudioModalProps> = ({ isOpen, onClose, initialTopic = '' }) => {
  const brandKits = useStore((s) => s.brandKits || []);
  const addToast = useStore((s) => s.addToast);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(isOpen, onClose, dialogRef);

  // Stage & Brief State
  const [stage, setStage] = useState<StudioStage>('brief');
  const [topic, setTopic] = useState(initialTopic || '7 Visual Habits That Make Small Brands Look Worth 10x More');
  const [rawNotes, setRawNotes] = useState('');
  const [brandName, setBrandName] = useState('');
  const [audience, setAudience] = useState('Ambitious founders, designers & global social scrollers');
  const [slideCount, setSlideCount] = useState(5);
  const [formatId, setFormatId] = useState<CarouselFormatId>('ig-4-5');
  const [aestheticId, setAestheticId] = useState<CarouselAestheticId>('editorial-white-grain');
  const [emotions, setEmotions] = useState<CarouselEmotionId[]>(['expensive-luxury', 'excitement-joy']);
  const [lightingMood, setLightingMood] = useState<CarouselLightingMood>('bright-daytime');
  const [inclusiveRange, setInclusiveRange] = useState(true);
  const [visualRangeEnforcement, setVisualRangeEnforcement] = useState(true);
  const [useRealPeople, setUseRealPeople] = useState(true);
  const [preferredModelId, setPreferredModelId] = useState('nano-banana-3');
  const [selectedBrandKitId, setSelectedBrandKitId] = useState<string>('');
  const [singleBrandColor, setSingleBrandColor] = useState('');

  // Inspiration Swipe File State
  const [inspirationImage, setInspirationImage] = useState<string | null>(null);
  const [inspirationStyle, setInspirationStyle] = useState<ExtractedReferenceStyle | null>(null);
  const [isAnalyzingInspiration, setIsAnalyzingInspiration] = useState(false);
  const inspirationInputRef = useRef<HTMLInputElement>(null);

  // Storyboard & Generation State
  const [storyboard, setStoryboard] = useState<CarouselStoryboard | null>(null);
  const [isBuildingStoryboard, setIsBuildingStoryboard] = useState(false);
  const [generatingSlideIds, setGeneratingSlideIds] = useState<Record<string, boolean>>({});
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [redoSlideId, setRedoSlideId] = useState<string | null>(null);
  const [redoFeedback, setRedoFeedback] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [grayscaleFlowMode, setGrayscaleFlowMode] = useState(true);

  const selectedBrandKit = useMemo(
    () => brandKits.find((b) => b.id === selectedBrandKitId) || null,
    [brandKits, selectedBrandKitId]
  );

  const qaReport = useMemo(() => (storyboard ? auditCarouselStoryboard(storyboard) : null), [storyboard]);

  if (!isOpen) {
    return null;
  }

  const toggleEmotion = (id: CarouselEmotionId) => {
    setEmotions((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((e) => e !== id) : prev) : [...prev.slice(-2), id]
    );
  };

  const handleApplyStarter = (starter: (typeof QUICK_TOPIC_STARTERS)[number]) => {
    setTopic(starter.topic);
    setAestheticId(starter.aestheticId);
    setLightingMood(starter.lighting);
    setEmotions(starter.emotions);
  };

  const handleInspirationUpload = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) {
        return;
      }
      setInspirationImage(dataUrl);
      setIsAnalyzingInspiration(true);
      try {
        const extracted = await analyzeCarouselInspirationImage(dataUrl);
        setInspirationStyle(extracted);
        addToast?.('Extracted swipe-file palette, lighting & mood (inspiration only, never copied).', 'success');
      } catch {
        addToast?.('Saved swipe screenshot as visual reference.', 'info');
      } finally {
        setIsAnalyzingInspiration(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateStoryboard = async () => {
    if (!topic.trim()) {
      addToast?.('Enter a carousel topic or goal first.', 'warning');
      return;
    }
    setIsBuildingStoryboard(true);
    try {
      const preset = CAROUSEL_AESTHETICS.find((a) => a.id === aestheticId) || CAROUSEL_AESTHETICS[0];
      const next = await generateScrollStoppingStoryboard({
        topic: topic.trim(),
        rawNotes,
        brandName: brandName.trim() || selectedBrandKit?.name || undefined,
        slideCount,
        formatId,
        aestheticId,
        emotions,
        lightingMood,
        audience,
        inclusiveRange,
        visualRangeEnforcement,
        useRealPeople,
        preferredModelId,
        brandKit: selectedBrandKit,
        singleBrandColor: singleBrandColor.trim() || undefined,
        inspirationStyle,
        inspirationImage,
        logoCorner: 'top-right',
        swipeCue: preset.defaultSwipeCue,
        texturePreset: preset.defaultTexture,
        textureOpacity: preset.textureOpacity,
        scrimOpacity: preset.scrimOpacity,
      });
      setStoryboard(next);
      setStage('storyboard');
    } catch (err) {
      addToast?.(err instanceof Error ? err.message : 'Failed to build storyboard.', 'error');
    } finally {
      setIsBuildingStoryboard(false);
    }
  };

  const updateStoryboard = (updater: (prev: CarouselStoryboard) => CarouselStoryboard) => {
    setStoryboard((prev) => (prev ? updater(prev) : prev));
  };

  const updateSlide = (slideId: string, patch: Partial<CarouselSlidePlan>) => {
    updateStoryboard((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => (s.id === slideId ? { ...s, ...patch } : s)),
    }));
  };

  const syncMixedCoverIntoSlide1 = (nextMix: CarouselStoryboard['coverMix']) => {
    updateStoryboard((prev) => {
      const mixed = resolveMixedCover(prev.coverOptions, nextMix);
      return {
        ...prev,
        coverMix: nextMix,
        slides: prev.slides.map((s) =>
          s.role === 'cover'
            ? {
                ...s,
                kicker: mixed.eyebrow,
                headline: mixed.headline,
                body: mixed.subheadline,
                imagePrompt: mixed.imagePrompt,
                imageUrl: mixed.imageUrl ?? s.imageUrl,
                generatedModelLabel: mixed.generatedModelLabel ?? s.generatedModelLabel,
              }
            : s
        ),
      };
    });
  };

  const buildStyleReference = (): StyleReference | null => {
    if (!inspirationImage) {
      return null;
    }
    return {
      id: 'carousel_swipe_ref',
      image: inspirationImage,
      extracted: inspirationStyle || undefined,
      analysisStatus: inspirationStyle ? 'ready' : isAnalyzingInspiration ? 'analyzing' : 'failed',
      aspects: ['palette', 'mood', 'lighting', 'composition'],
      strength: 'balanced',
    };
  };

  const handleGenerateSingleVisual = async (
    target: { kind: 'slide'; slide: CarouselSlidePlan } | { kind: 'cover'; optionId: string; prompt: string },
    feedback?: string
  ) => {
    if (!storyboard) {
      return;
    }
    const key = target.kind === 'slide' ? target.slide.id : target.optionId;
    setGeneratingSlideIds((prev) => ({ ...prev, [key]: true }));
    try {
      const prompt = target.kind === 'slide' ? target.slide.imagePrompt : target.prompt;
      const { imageUrl, modelLabel } = await generateCarouselSlideVisual({
        prompt,
        modelId: storyboard.preferredModelId,
        aspectRatio: storyboard.format.aspectRatio,
        feedbackInstruction: feedback,
        styleReference: buildStyleReference(),
      });

      if (target.kind === 'cover') {
        updateStoryboard((prev) => {
          const nextCovers = prev.coverOptions.map((c) =>
            c.id === target.optionId ? { ...c, imageUrl, generatedModelLabel: modelLabel } : c
          );
          const nextMixed = resolveMixedCover(nextCovers, prev.coverMix);
          return {
            ...prev,
            coverOptions: nextCovers,
            slides: prev.slides.map((s) =>
              s.role === 'cover' && prev.coverMix.visualOptionId === target.optionId
                ? { ...s, imageUrl: nextMixed.imageUrl, generatedModelLabel: modelLabel }
                : s
            ),
          };
        });
      } else {
        updateSlide(target.slide.id, {
          imageUrl,
          isUserPhoto: false,
          generatedModelLabel: modelLabel,
          imagePrompt: feedback ? `${target.slide.imagePrompt} (${feedback})` : target.slide.imagePrompt,
        });
      }
      addToast?.(`Generated slide visual via ${modelLabel}.`, 'success');
    } catch (err) {
      addToast?.(err instanceof Error ? err.message : 'Slide image generation failed.', 'error');
    } finally {
      setGeneratingSlideIds((prev) => ({ ...prev, [key]: false }));
      setRedoSlideId(null);
      setRedoFeedback('');
    }
  };

  const handleGenerateAllVisuals = async () => {
    if (!storyboard || batchProgress) {
      return;
    }
    const targets = storyboard.slides.filter((s) => !s.imageUrl);
    if (targets.length === 0) {
      addToast?.('All slides already have visuals attached.', 'info');
      return;
    }
    setBatchProgress({ current: 0, total: targets.length });
    let completed = 0;
    for (const slide of targets) {
      try {
        await handleGenerateSingleVisual({ kind: 'slide', slide });
      } catch {
        // Individual error already toasted
      }
      completed++;
      setBatchProgress({ current: completed, total: targets.length });
    }
    setBatchProgress(null);
  };

  const handleUploadSlidePhoto = (slideId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl) {
        updateSlide(slideId, {
          imageUrl: dataUrl,
          isUserPhoto: true,
          generatedModelLabel: 'Your Photo',
        });
        addToast?.('Attached your photo directly to the slide.', 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyOneColorPalette = (hex: string) => {
    setSingleBrandColor(hex);
    if (!storyboard) {
      return;
    }
    const expanded = expandSingleColorBrandPalette(hex, storyboard.theme.isLightTheme);
    updateStoryboard((prev) => ({
      ...prev,
      theme: {
        ...prev.theme,
        ...expanded,
      },
    }));
  };

  const handleApplyToCanvas = (openExportAfter = false) => {
    if (!storyboard) {
      return;
    }
    const state = useStore.getState();
    state.saveToHistory?.();
    const existing = state.artboards || [];
    const last = existing[existing.length - 1];
    const startX = last ? (last.x || 0) + (last.width || 1080) + 140 : 0;
    const compiled = compileCarouselToArtboards(storyboard, { startX, startY: 0, gap: 96 });

    // If canvas only has 1 blank starter artboard, replace cleanly so Slide 1 is the active deck
    const isSingleBlankBoard = existing.length === 1 && (!existing[0].layers || existing[0].layers.length === 0);
    const nextArtboards = isSingleBlankBoard
      ? compileCarouselToArtboards(storyboard, { startX: 0, startY: 0, gap: 96 })
      : [...existing, ...compiled];

    const firstNewBoard = isSingleBlankBoard ? nextArtboards[0] : compiled[0];
    useStore.setState({
      artboards: nextArtboards,
      activeArtboardId: firstNewBoard.id,
      canvasSize: {
        width: storyboard.format.width,
        height: storyboard.format.height,
        name: storyboard.format.label,
      },
      selectedLayerIds: [],
    });

    addToast?.(
      `Applied ${compiled.length}-slide Scroll-Stopping Carousel to editable canvas (${storyboard.format.width}x${storyboard.format.height}).`,
      'success'
    );
    window.dispatchEvent(new CustomEvent('kreathief-fit-all-artboards'));
    onClose();
    if (openExportAfter) {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('open-export-modal'));
      }, 150);
    }
  };

  const modalContent = (
    <div
      data-testid="carousel-studio-modal"
      className="fixed inset-0 z-modal bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Scroll-Stopping Carousel Studio"
        className="w-full max-w-6xl max-h-[94vh] rounded-2xl bg-surface-dark-2 border border-white/15 shadow-2xl flex flex-col overflow-hidden text-zinc-100 outline-none"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex flex-col gap-2.5 bg-surface-dark-1/80 shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-200 shrink-0">
                <Icons.Layers className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-white truncate">Scroll-Stopping Carousel Studio</h2>
                <p className="text-[11px] text-zinc-400 truncate">
                  Goal-briefed storyboards, 3-option Cover Mixer, AI Studio visuals, locked branding &amp; editable
                  layers
                </p>
              </div>
            </div>

            {/* 3-Stage Stepper (Desktop) */}
            <div className="hidden md:flex items-center gap-1.5 bg-white/[0.04] p-1 rounded-xl border border-white/10">
              {(
                [
                  { id: 'brief', label: '1. Goal Brief' },
                  { id: 'storyboard', label: '2. Storyboard & Cover Mix' },
                  { id: 'qa', label: '3. QA & Apply' },
                ] as const
              ).map((step) => {
                const disabled = step.id !== 'brief' && !storyboard;
                const active = stage === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setStage(step.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                      active
                        ? 'bg-white text-zinc-950 shadow-sm'
                        : disabled
                          ? 'text-zinc-600 cursor-not-allowed'
                          : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {step.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="carousel-studio-close-btn"
              onClick={onClose}
              aria-label="Close Carousel Studio"
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
            >
              <Icons.X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Stage Stepper (Mobile) */}
          <div className="grid grid-cols-3 md:hidden gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/10">
            {(
              [
                { id: 'brief', label: '1. Brief' },
                { id: 'storyboard', label: '2. Slides' },
                { id: 'qa', label: '3. Apply' },
              ] as const
            ).map((step) => {
              const disabled = step.id !== 'brief' && !storyboard;
              const active = stage === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setStage(step.id)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                    active
                      ? 'bg-white text-zinc-950'
                      : disabled
                        ? 'text-zinc-600 cursor-not-allowed'
                        : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {step.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Stage Content Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6">
          {/* STAGE 1: GOAL BRIEF & SWIPE INSPIRATION */}
          {stage === 'brief' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 cols: Human Goal Brief */}
              <div className="lg:col-span-7 space-y-5">
                {/* Quick Starters */}
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
                    Quick Editorial Presets
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_TOPIC_STARTERS.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => handleApplyStarter(s)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] hover:border-white/25 text-zinc-200 transition-colors"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Topic */}
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-200 mb-1.5">
                      What is this carousel about? (Brief with goals, not technical camera jargon)
                    </label>
                    <textarea
                      data-testid="carousel-topic-input"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      rows={2}
                      placeholder="e.g., 10 African cities ranked by how hard it is to fly home — feel expensive, bright daytime, must-have energy"
                      className="w-full rounded-xl bg-black/40 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-300 mb-1">
                      Target Audience / Reader Goal
                    </label>
                    <input
                      type="text"
                      value={audience}
                      onChange={(e) => setAudience(e.target.value)}
                      placeholder="e.g., International luxury travelers, ambitious founders, Lagos creative directors"
                      className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/40"
                    />
                  </div>
                </div>

                {/* Paste Raw Facts / Notes */}
                <div>
                  <label className="block text-xs font-bold text-zinc-200 mb-1">
                    Optional: Paste Your Own Facts / Document Notes (1 point per line)
                  </label>
                  <textarea
                    data-testid="carousel-notes-input"
                    value={rawNotes}
                    onChange={(e) => setRawNotes(e.target.value)}
                    rows={3}
                    placeholder="Paste your verified bullet points, client brief, or facts here so the AI builds slides from your real material..."
                    className="w-full rounded-xl bg-black/40 border border-white/15 px-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/40"
                  />
                </div>

                {/* Emotional Goal Chips */}
                <div>
                  <div className="text-xs font-bold text-zinc-200 mb-2">Target Feeling & Emotion (Pick up to 3)</div>
                  <div className="flex flex-wrap gap-2">
                    {CAROUSEL_EMOTIONS.map((e) => {
                      const selected = emotions.includes(e.id);
                      return (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => toggleEmotion(e.id)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                            selected
                              ? 'bg-white text-zinc-950 border-white'
                              : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/10'
                          }`}
                        >
                          {e.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Anti-Default Aesthetic Direction */}
                <div>
                  <div className="text-xs font-bold text-zinc-200 mb-2">
                    Editorial Visual Direction (Break out of generic defaults)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {CAROUSEL_AESTHETICS.map((a) => {
                      const active = aestheticId === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setAestheticId(a.id)}
                          className={`text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                            active
                              ? 'bg-white/[0.1] border-white/35'
                              : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
                          }`}
                        >
                          <div
                            className="w-8 h-8 rounded-lg border border-white/20 shrink-0 flex items-center justify-center"
                            style={{ backgroundColor: a.backgroundColor }}
                          >
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: a.accentColor }} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{a.name}</div>
                            <div className="text-[10px] text-zinc-400 leading-snug mt-0.5">{a.tagline}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right 5 cols: Swipe File, Brand Lock, Format & Model */}
              <div className="lg:col-span-5 space-y-4">
                {/* Format + Slide Count */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-200">Format & Slide Count</span>
                    <span className="text-xs font-mono text-zinc-200 font-semibold">{slideCount} Slides</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {CAROUSEL_FORMATS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFormatId(f.id)}
                        className={`px-2.5 py-2 rounded-lg text-left border text-xs transition-all ${
                          formatId === f.id
                            ? 'bg-white/[0.14] border-white/35 text-white font-semibold'
                            : 'bg-black/30 border-white/10 text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{f.label}</span>
                          <span className="font-mono text-[10px] text-zinc-400">{f.ratioLabel}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={12}
                    value={slideCount}
                    onChange={(e) => setSlideCount(Number(e.target.value))}
                    aria-label="Carousel slide count"
                    className="w-full accent-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    {CAROUSEL_LIGHTING_MOODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setLightingMood(m.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                          lightingMood === m.id
                            ? 'bg-white/15 border-white/40 text-white'
                            : 'bg-black/25 border-white/10 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inspiration Swipe File Upload */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-200">
                      Swipe-File Inspiration (Borrow Without Copying)
                    </span>
                    {inspirationImage && (
                      <button
                        type="button"
                        onClick={() => {
                          setInspirationImage(null);
                          setInspirationStyle(null);
                        }}
                        className="text-[10px] text-rose-300 hover:text-rose-200"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    ref={inspirationInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        handleInspirationUpload(f);
                      }
                    }}
                  />
                  {inspirationImage ? (
                    <div className="flex items-center gap-3 p-2 rounded-lg bg-black/40 border border-white/10">
                      <img src={inspirationImage} alt="Swipe inspiration" className="w-14 h-16 rounded object-cover" />
                      <div className="min-w-0 flex-1 text-[11px] text-zinc-300">
                        {isAnalyzingInspiration
                          ? 'Extracting palette, lighting & composition rhythm...'
                          : inspirationStyle?.summary || 'Reference attached — palette & mood will guide visuals.'}
                        {inspirationStyle?.palette && inspirationStyle.palette.length > 0 && (
                          <div className="flex items-center gap-1 mt-1.5">
                            {inspirationStyle.palette.slice(0, 5).map((hex) => (
                              <span
                                key={hex}
                                title={hex}
                                className="w-4 h-4 rounded-full border border-white/30"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => inspirationInputRef.current?.click()}
                      className="w-full py-2.5 px-3 rounded-lg border border-dashed border-white/20 hover:border-white/40 bg-black/25 text-xs text-zinc-300 hover:text-white transition-colors"
                    >
                      Upload Screenshot from Your Design Swipe File
                    </button>
                  )}
                </div>

                {/* Brand Continuity & Client Isolation */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <div className="text-xs font-bold text-zinc-200">Brand Kit Lock & Single-Color Palette Expander</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      placeholder="Brand / Client Name"
                      className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500"
                    />
                    <select
                      value={selectedBrandKitId}
                      onChange={(e) => setSelectedBrandKitId(e.target.value)}
                      aria-label="Select brand kit"
                      className="rounded-lg bg-black/40 border border-white/15 px-2 py-1.5 text-xs text-zinc-200"
                    >
                      <option value="">No Brand Kit (Use Direction)</option>
                      {brandKits.map((bk) => (
                        <option key={bk.id} value={bk.id}>
                          {bk.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-zinc-400">Only have 1 brand color?</span>
                    <input
                      type="color"
                      value={singleBrandColor || '#F59E0B'}
                      onChange={(e) => setSingleBrandColor(e.target.value)}
                      aria-label="Single brand color expander"
                      className="w-7 h-7 rounded cursor-pointer bg-transparent border border-white/20"
                    />
                    <input
                      type="text"
                      value={singleBrandColor}
                      onChange={(e) => setSingleBrandColor(e.target.value)}
                      placeholder="#F59E0B (optional)"
                      className="flex-1 rounded-lg bg-black/40 border border-white/15 px-2.5 py-1 text-xs font-mono text-zinc-200 placeholder:text-zinc-500"
                    />
                  </div>
                </div>

                {/* Image Model + Range Controls */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-200">AI Image Engine</span>
                    <span className="text-[10px] text-zinc-400">Built-in, zero API keys needed</span>
                  </div>
                  <select
                    data-testid="carousel-model-select"
                    value={preferredModelId}
                    onChange={(e) => setPreferredModelId(e.target.value)}
                    aria-label="AI Image Model"
                    className="w-full rounded-lg bg-black/40 border border-white/15 pl-2.5 pr-8 py-2 text-xs text-white truncate"
                  >
                    {CAROUSEL_IMAGE_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} ({m.badge}) — {m.hint}
                      </option>
                    ))}
                  </select>
                  <div className="space-y-1.5 pt-1 text-[11px] text-zinc-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useRealPeople}
                        onChange={(e) => setUseRealPeople(e.target.checked)}
                        className="accent-white"
                      />
                      <span>Feature real people & lived human moments (avoid generic objects)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inclusiveRange}
                        onChange={(e) => setInclusiveRange(e.target.checked)}
                        className="accent-white"
                      />
                      <span>Global inclusivity & cultural diversity across slides</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={visualRangeEnforcement}
                        onChange={(e) => setVisualRangeEnforcement(e.target.checked)}
                        className="accent-white"
                      />
                      <span>Enforce visual range (vary terrain, architecture & lighting)</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STAGE 2: INTERACTIVE STORYBOARD, 3-OPTION COVER MIXER & PER-SLIDE POLISH */}
          {stage === 'storyboard' && storyboard && (
            <div className="space-y-6">
              {/* Global Continuity & Surface Finishing Bar */}
              <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Locked Logo Position
                  </label>
                  <select
                    data-testid="carousel-logo-corner-select"
                    value={storyboard.logoCorner}
                    onChange={(e) =>
                      updateStoryboard((prev) => ({
                        ...prev,
                        logoCorner: e.target.value as CarouselLogoCorner,
                      }))
                    }
                    className="w-full rounded-lg bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  >
                    {LOGO_CORNER_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Swipe Indicator Cue
                  </label>
                  <select
                    data-testid="carousel-swipe-cue-select"
                    value={storyboard.swipeCue}
                    onChange={(e) =>
                      updateStoryboard((prev) => ({
                        ...prev,
                        swipeCue: e.target.value as CarouselSwipeCue,
                      }))
                    }
                    className="w-full rounded-lg bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  >
                    {SWIPE_CUE_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Texture & Film Grain ({Math.round(storyboard.textureOpacity * 100)}%)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      data-testid="carousel-texture-select"
                      value={storyboard.texturePreset}
                      onChange={(e) =>
                        updateStoryboard((prev) => ({
                          ...prev,
                          texturePreset: e.target.value as CarouselTexturePresetId,
                          textureOpacity: e.target.value === 'none' ? 0 : Math.max(0.14, prev.textureOpacity),
                        }))
                      }
                      className="flex-1 rounded-lg bg-black/50 border border-white/15 px-2 py-1.5 text-xs text-white"
                    >
                      {CAROUSEL_TEXTURE_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      value={Math.round(storyboard.textureOpacity * 100)}
                      onChange={(e) =>
                        updateStoryboard((prev) => ({
                          ...prev,
                          textureOpacity: Number(e.target.value) / 100,
                        }))
                      }
                      aria-label="Grain intensity"
                      className="w-16 accent-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Natural Edge Scrim ({Math.round(storyboard.scrimOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={85}
                    value={Math.round(storyboard.scrimOpacity * 100)}
                    onChange={(e) =>
                      updateStoryboard((prev) => ({
                        ...prev,
                        scrimOpacity: Number(e.target.value) / 100,
                      }))
                    }
                    aria-label="Natural edge scrim opacity"
                    className="w-full accent-white mt-1.5"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="carousel-generate-all-visuals-btn"
                    disabled={Boolean(batchProgress)}
                    onClick={handleGenerateAllVisuals}
                    className="flex-1 px-3 py-2 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    {batchProgress
                      ? `Rendering ${batchProgress.current}/${batchProgress.total}...`
                      : 'Generate All Visuals'}
                  </button>
                  <input
                    type="color"
                    title="Quickly re-harmonize palette from 1 brand color"
                    value={storyboard.theme.accentColor}
                    onChange={(e) => handleApplyOneColorPalette(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer bg-transparent border border-white/20 shrink-0"
                  />
                </div>
              </div>

              {/* NEVER TAKE VERSION 1: 3-OPTION COVER LAB & MIX-AND-MATCH COMPOSITOR */}
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.1] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-100">
                      Cover Lab — Compare 3 Options &amp; Mix-and-Match
                    </h3>
                    <p className="text-[11px] text-zinc-300 mt-0.5">
                      Mix the visual from one cover, the hook copy from another, and toggle Hemisphere Mini-Cards on
                      top.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    <label className="flex items-center gap-1.5 cursor-pointer text-zinc-200 font-semibold">
                      <input
                        data-testid="cover-mix-minicards-toggle"
                        type="checkbox"
                        checked={storyboard.coverMix.includeMiniCards}
                        onChange={(e) =>
                          syncMixedCoverIntoSlide1({
                            ...storyboard.coverMix,
                            includeMiniCards: e.target.checked,
                          })
                        }
                        className="accent-white"
                      />
                      <span>Hemisphere Mini-Cards on Cover</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-zinc-200 font-semibold">
                      <input
                        data-testid="cover-mix-hero-number-toggle"
                        type="checkbox"
                        checked={storyboard.coverMix.emphasizeHeroNumber}
                        onChange={(e) =>
                          syncMixedCoverIntoSlide1({
                            ...storyboard.coverMix,
                            emphasizeHeroNumber: e.target.checked,
                          })
                        }
                        className="accent-white"
                      />
                      <span>Bold Hero Number</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {storyboard.coverOptions.map((opt) => {
                    const isVisualPicked = storyboard.coverMix.visualOptionId === opt.id;
                    const isCopyPicked = storyboard.coverMix.copyOptionId === opt.id;
                    const isLayoutPicked = storyboard.coverMix.layoutOptionId === opt.id;
                    const isBusy = Boolean(generatingSlideIds[opt.id]);

                    return (
                      <div
                        key={opt.id}
                        data-testid={`cover-option-card-${opt.id}`}
                        className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-white truncate">{opt.label}</span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleGenerateSingleVisual({
                                kind: 'cover',
                                optionId: opt.id,
                                prompt: opt.imagePrompt,
                              })
                            }
                            className="px-2 py-0.5 rounded bg-white/10 hover:bg-white hover:text-zinc-950 text-[10px] font-medium transition-colors"
                          >
                            {isBusy ? 'Rendering...' : opt.imageUrl ? 'Re-roll Art' : 'Render Art'}
                          </button>
                        </div>

                        <CarouselSlidePreview
                          storyboard={storyboard}
                          slide={storyboard.slides[0]}
                          overrideCover={opt}
                          compact
                          showModelLabel={false}
                        />

                        {/* Mix & Match Pickers */}
                        <div className="grid grid-cols-3 gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              syncMixedCoverIntoSlide1({
                                ...storyboard.coverMix,
                                visualOptionId: opt.id,
                              })
                            }
                            className={`py-1 rounded text-[10px] font-bold border transition-colors ${
                              isVisualPicked
                                ? 'bg-white text-zinc-950 border-white'
                                : 'bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10'
                            }`}
                          >
                            Use Visual
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              syncMixedCoverIntoSlide1({
                                ...storyboard.coverMix,
                                copyOptionId: opt.id,
                              })
                            }
                            className={`py-1 rounded text-[10px] font-bold border transition-colors ${
                              isCopyPicked
                                ? 'bg-white text-zinc-950 border-white'
                                : 'bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10'
                            }`}
                          >
                            Use Copy
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              syncMixedCoverIntoSlide1({
                                ...storyboard.coverMix,
                                layoutOptionId: opt.id,
                              })
                            }
                            className={`py-1 rounded text-[10px] font-bold border transition-colors ${
                              isLayoutPicked
                                ? 'bg-white text-zinc-950 border-white'
                                : 'bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10'
                            }`}
                          >
                            Use Layout
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* STORYBOARD SLIDES GRID (Click any slide to open full-screen arrow-key Lightbox) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Full Storyboard ({storyboard.slides.length} Slides — Click any frame for Full-Screen Swipe Preview)
                  </h3>
                  <button
                    type="button"
                    data-testid="carousel-open-lightbox-btn"
                    onClick={() => setLightboxIndex(0)}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                  >
                    <Icons.Maximize2 className="w-3.5 h-3.5" />
                    <span>Full-Screen Swipe Preview</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {storyboard.slides.map((slide, idx) => {
                    const isBusy = Boolean(generatingSlideIds[slide.id]);
                    const isRedoing = redoSlideId === slide.id;

                    return (
                      <div
                        key={slide.id}
                        data-testid={`storyboard-slide-card-${slide.index}`}
                        className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2.5 flex flex-col"
                      >
                        <CarouselSlidePreview
                          storyboard={storyboard}
                          slide={slide}
                          compact
                          onClick={() => setLightboxIndex(idx)}
                        />

                        {/* Inline Copy Editor */}
                        <input
                          type="text"
                          value={slide.headline}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateSlide(slide.id, { headline: val });
                            if (slide.role === 'cover') {
                              updateStoryboard((prev) => ({
                                ...prev,
                                coverOptions: prev.coverOptions.map((c) =>
                                  c.id === prev.coverMix.copyOptionId ? { ...c, headline: val } : c
                                ),
                              }));
                            }
                          }}
                          aria-label={`Slide ${slide.index} headline`}
                          className="w-full rounded-lg bg-black/45 border border-white/10 px-2.5 py-1 text-xs font-bold text-white"
                        />
                        <textarea
                          rows={2}
                          value={slide.body}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateSlide(slide.id, { body: val });
                            if (slide.role === 'cover') {
                              updateStoryboard((prev) => ({
                                ...prev,
                                coverOptions: prev.coverOptions.map((c) =>
                                  c.id === prev.coverMix.copyOptionId ? { ...c, subheadline: val } : c
                                ),
                              }));
                            }
                          }}
                          aria-label={`Slide ${slide.index} body copy`}
                          className="w-full rounded-lg bg-black/45 border border-white/10 px-2.5 py-1 text-[11px] text-zinc-300 resize-none"
                        />

                        {/* Corner Anchor & Slide Actions */}
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleGenerateSingleVisual({ kind: 'slide', slide })}
                            className="flex-1 py-1.5 px-2 rounded-lg bg-white/10 hover:bg-white hover:text-zinc-950 disabled:opacity-50 text-[10px] font-medium transition-colors"
                          >
                            {isBusy ? 'Generating...' : slide.imageUrl ? 'Regenerate AI' : 'Generate AI'}
                          </button>

                          <label className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-semibold text-zinc-200 cursor-pointer transition-colors">
                            <span>Own Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  handleUploadSlidePhoto(slide.id, f);
                                }
                              }}
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => setRedoSlideId(isRedoing ? null : slide.id)}
                            title="Throw away draft and redirect this slide with plain-English feedback"
                            className="py-1.5 px-2 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 text-[10px] font-semibold text-zinc-300 hover:text-rose-200 transition-colors"
                          >
                            Redirect
                          </button>
                        </div>

                        {slide.role === 'content' && (
                          <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400">
                            <span>Text Corner:</span>
                            <select
                              value={slide.textZone}
                              onChange={(e) => updateSlide(slide.id, { textZone: e.target.value as SlideTextZone })}
                              aria-label={`Slide ${slide.index} text corner`}
                              className="rounded bg-black/40 border border-white/10 px-1.5 py-0.5 text-[10px] text-zinc-200"
                            >
                              {TEXT_ZONE_OPTIONS.map((z) => (
                                <option key={z.id} value={z.id}>
                                  {z.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {/* Throw Away Draft & Redirect Input */}
                        {isRedoing && (
                          <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-400/30 space-y-1.5">
                            <input
                              type="text"
                              value={redoFeedback}
                              onChange={(e) => setRedoFeedback(e.target.value)}
                              placeholder="e.g., use real people instead of objects, add snowy mountains"
                              className="w-full rounded bg-black/50 border border-white/15 px-2 py-1 text-[11px] text-white"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleGenerateSingleVisual({ kind: 'slide', slide }, redoFeedback)}
                              className="w-full py-1 rounded bg-rose-500 hover:bg-rose-400 text-white text-[10px] font-bold"
                            >
                              Throw Away Draft & Re-Generate
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STAGE 3: PRE-EXPORT QA & FACT-CHECK GATE */}
          {stage === 'qa' && storyboard && qaReport && (
            <div className="space-y-6">
              {/* Contra-Inspired Grayscale Story-Flow & Wordiness Strip */}
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                      Grayscale Story-Flow &amp; Wordiness Check
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      Strips colors, photos, and decoration to test whether your narrative, hierarchy, and word count
                      hold up on their own.
                    </div>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-black/50 p-0.5 border border-white/10">
                    <button
                      type="button"
                      data-testid="carousel-flow-grayscale-toggle"
                      onClick={() => setGrayscaleFlowMode(true)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                        grayscaleFlowMode ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Grayscale Flow
                    </button>
                    <button
                      type="button"
                      data-testid="carousel-flow-color-toggle"
                      onClick={() => setGrayscaleFlowMode(false)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                        !grayscaleFlowMode ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Styled Preview
                    </button>
                  </div>
                </div>

                {/* 3-Metric Rubric Bar */}
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 flex items-center justify-between">
                    <span className="text-zinc-400">Hierarchy</span>
                    <span
                      className={`font-mono font-bold ${qaReport.storyFlow.hierarchyPassed ? 'text-emerald-300' : 'text-amber-300'}`}
                    >
                      {qaReport.storyFlow.hierarchyPassed ? 'PASS' : 'REVIEW'}
                    </span>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 flex items-center justify-between">
                    <span className="text-zinc-400">Wordiness ({qaReport.storyFlow.avgWordsPerSlide}w avg)</span>
                    <span
                      className={`font-mono font-bold ${qaReport.storyFlow.wordinessPassed ? 'text-emerald-300' : 'text-amber-300'}`}
                    >
                      {qaReport.storyFlow.wordinessPassed
                        ? 'PASS'
                        : `S${qaReport.storyFlow.maxWordsSlideIndex}: ${qaReport.storyFlow.maxWordsCount}w`}
                    </span>
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 flex items-center justify-between">
                    <span className="text-zinc-400">Story Flow</span>
                    <span
                      className={`font-mono font-bold ${qaReport.storyFlow.storyFlowPassed ? 'text-emerald-300' : 'text-amber-300'}`}
                    >
                      {qaReport.storyFlow.storyFlowPassed ? 'PASS' : 'REVIEW'}
                    </span>
                  </div>
                </div>

                {/* Horizontal Flow Strip */}
                {grayscaleFlowMode ? (
                  <div data-testid="carousel-grayscale-strip" className="flex items-stretch gap-2 overflow-x-auto pb-1">
                    {storyboard.slides.map((slide, idx) => {
                      const metrics = qaReport.storyFlow.perSlideWords[idx];
                      const activeCover =
                        slide.role === 'cover' ? resolveMixedCover(storyboard.coverOptions, storyboard.coverMix) : null;
                      const headline = activeCover ? activeCover.headline : slide.headline;
                      const body = activeCover ? activeCover.subheadline : slide.body;
                      return (
                        <React.Fragment key={slide.id}>
                          <div className="w-[185px] shrink-0 rounded-lg bg-zinc-100 text-zinc-900 border border-zinc-300 p-3 flex flex-col justify-between gap-2 font-sans">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-wider text-zinc-500">
                                <span>
                                  {String(slide.index).padStart(2, '0')} · {slide.role}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded font-bold ${
                                    metrics?.flag === 'heavy'
                                      ? 'bg-zinc-900 text-white'
                                      : metrics?.flag === 'tighten'
                                        ? 'bg-zinc-300 text-zinc-900'
                                        : 'bg-zinc-200 text-zinc-700'
                                  }`}
                                >
                                  {metrics?.totalWords ?? 0}w
                                </span>
                              </div>
                              {/* Gray placeholder box representing visual footprint (no color distraction) */}
                              <div className="h-12 rounded bg-zinc-300/80 border border-zinc-400/40 flex items-center justify-center text-[9px] font-mono text-zinc-600 uppercase">
                                {slide.imageUrl ? 'Photo Frame' : 'Canvas Field'}
                              </div>
                              <div className="text-[12px] font-bold leading-snug text-zinc-950 line-clamp-3">
                                {headline || 'Untitled slide'}
                              </div>
                              {body && <p className="text-[10px] leading-relaxed text-zinc-700 line-clamp-4">{body}</p>}
                            </div>
                            {slide.role === 'cta' && slide.ctaLabel && (
                              <div className="mt-1 px-2 py-1 rounded bg-zinc-900 text-zinc-100 text-[9px] font-bold text-center truncate">
                                {slide.ctaLabel}
                              </div>
                            )}
                          </div>
                          {idx < storyboard.slides.length - 1 && (
                            <div className="flex items-center text-zinc-500 font-mono text-xs shrink-0 select-none">
                              -&gt;
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {storyboard.slides.map((slide, idx) => (
                      <CarouselSlidePreview
                        key={slide.id}
                        storyboard={storyboard}
                        slide={slide}
                        compact
                        onClick={() => setLightboxIndex(idx)}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-4">
                  <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Pre-Publish Carousel QA & Fact-Check Score
                      </div>
                      <div className="text-xs text-zinc-300 mt-0.5">
                        Always fact-check AI-generated claims, dates, and locations before posting to LinkedIn or
                        Instagram.
                      </div>
                    </div>
                    <div
                      data-testid="carousel-qa-score"
                      className={`px-4 py-2 rounded-xl font-mono text-xl font-black border ${
                        qaReport.score >= 85
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                          : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                      }`}
                    >
                      {qaReport.score}/100
                    </div>
                  </div>

                  <div className="space-y-2">
                    {qaReport.issues.map((issue) => (
                      <div
                        key={issue.id}
                        className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                          issue.severity === 'pass'
                            ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                            : issue.severity === 'warning'
                              ? 'bg-amber-500/10 border-amber-400/30 text-amber-100'
                              : 'bg-white/[0.04] border-white/10 text-zinc-300'
                        }`}
                      >
                        <div>
                          <span className="uppercase font-mono text-[10px] font-bold mr-2 opacity-75">
                            [{issue.category}]
                          </span>
                          <span>{issue.message}</span>
                        </div>
                        {issue.category === 'fact-check' && issue.slideIndex && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetSlide = storyboard.slides.find((s) => s.index === issue.slideIndex);
                              if (targetSlide) {
                                updateSlide(targetSlide.id, { factVerified: true });
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 text-[10px] font-bold shrink-0"
                          >
                            Mark Verified
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 space-y-3">
                    <div className="text-xs font-bold text-white">Deck Summary</div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-black/35 border border-white/10">
                        <div className="text-[10px] text-zinc-400">Slides</div>
                        <div className="font-bold text-white">{storyboard.slides.length} Editable Artboards</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-black/35 border border-white/10">
                        <div className="text-[10px] text-zinc-400">Canvas Size</div>
                        <div className="font-bold text-white">
                          {storyboard.format.width} x {storyboard.format.height}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-black/35 border border-white/10">
                        <div className="text-[10px] text-zinc-400">Typography Lock</div>
                        <div className="font-bold text-white truncate">{storyboard.theme.headingFont}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-black/35 border border-white/10">
                        <div className="text-[10px] text-zinc-400">Grain / Texture</div>
                        <div className="font-bold text-white">{storyboard.texturePreset}</div>
                      </div>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      Every slide compiles to real Kreathief artboards with editable typography, natural feathered
                      gradient scrims, locked brand logos, and tactile grain overlays — ready for PNG ZIP, LinkedIn
                      multi-page PDF, or animated Swipe Reel MP4 export.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-surface-dark-1/90 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {stage !== 'brief' && (
              <button
                type="button"
                onClick={() => setStage(stage === 'qa' ? 'storyboard' : 'brief')}
                className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-semibold text-zinc-200 transition-colors"
              >
                Back
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {stage === 'brief' && (
              <button
                type="button"
                data-testid="carousel-build-storyboard-btn"
                disabled={isBuildingStoryboard || !topic.trim()}
                onClick={handleGenerateStoryboard}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold transition-colors flex items-center gap-2"
              >
                <Icons.Sparkles className="w-3.5 h-3.5" />
                <span>
                  {isBuildingStoryboard
                    ? 'Directing Storyboard & 3 Cover Options...'
                    : `Build ${slideCount}-Slide Storyboard & 3 Cover Options`}
                </span>
              </button>
            )}

            {stage === 'storyboard' && storyboard && (
              <>
                <button
                  type="button"
                  data-testid="carousel-goto-qa-btn"
                  onClick={() => setStage('qa')}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
                >
                  Run QA & Fact-Check
                </button>
                <button
                  type="button"
                  data-testid="carousel-apply-canvas-btn"
                  onClick={() => handleApplyToCanvas(false)}
                  className="px-5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors"
                >
                  Apply {storyboard.slides.length} Slides to Canvas
                </button>
              </>
            )}

            {stage === 'qa' && storyboard && (
              <>
                <button
                  type="button"
                  data-testid="carousel-apply-canvas-final-btn"
                  onClick={() => handleApplyToCanvas(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
                >
                  Apply to Editable Canvas
                </button>
                <button
                  type="button"
                  data-testid="carousel-apply-and-export-btn"
                  onClick={() => handleApplyToCanvas(true)}
                  className="px-5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors"
                >
                  Apply & Export (ZIP / LinkedIn PDF / MP4)
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Full-Screen Padded Interactive Lightbox */}
      {storyboard && lightboxIndex !== null && (
        <CarouselLightbox
          storyboard={storyboard}
          activeIndex={lightboxIndex}
          onChangeIndex={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modalContent, document.body) : modalContent;
};

export default CarouselStudioModal;
