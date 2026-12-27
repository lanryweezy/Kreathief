import React, { useRef, useState } from 'react';
import type { Artboard } from '../../../types';
import { Icons } from '../../../constants';
import { formatCreditCost, getOpenRouterVideoCreditCost, type VideoResolutionTier } from '../../../config/creditCosts';
import { useStore } from '../../../store/useStore';
import { inferBridgeAspectRatio, renderArtboardKeyframeDataUrl } from '../../../services/artboardBridgeService';
import {
  createVideoJobController,
  type VideoAspectRatio,
  type VideoJobProgress,
} from '../../../services/falVideoService';
import {
  OPENROUTER_EDIT_MODELS,
  OPENROUTER_GENERATE_MODELS,
  OpenRouterVideoError,
  generateOrEditOpenRouterVideo,
  getOpenRouterVideoModelSpec,
  prepareSourceVideoForOpenRouter,
  type OpenRouterVideoModelId,
  type OpenRouterVideoTask,
} from '../../../services/openrouterVideoService';
import { createArtboardVideoBackdrop } from '../../../utils/motion/videoBackdropSync';

interface OpenRouterVideoStudioSectionProps {
  activeArtboard: Artboard | undefined;
}

const GENERATE_PROMPT_CHIPS = [
  {
    label: 'Product Orbit',
    prompt:
      'Smooth 360-degree commercial studio orbit around the hero product with softbox rim light and subtle reflections',
  },
  {
    label: 'Cinematic Reveal',
    prompt: 'Slow cinematic dolly push-in revealing the subject through warm golden backlight and drifting dust motes',
  },
  {
    label: 'Street Lookbook',
    prompt: 'Editorial handheld fashion lookbook shot in warm late-afternoon sunlight with shallow depth of field',
  },
  {
    label: 'Slow-Mo Studio',
    prompt:
      'Crisp high-speed 120fps studio shot with subtle atmospheric motion, sharp focus, and clean editorial lighting',
  },
] as const;

const EDIT_PROMPT_CHIPS = [
  {
    label: 'Golden Hour',
    prompt:
      'Relight the entire scene into warm golden hour cinema sunlight with rich amber highlights and soft film contrast',
  },
  {
    label: 'Studio Clean',
    prompt: 'Clean up lighting into balanced 5600K commercial studio softbox lighting with crisp product reflections',
  },
  {
    label: '35mm Film',
    prompt: 'Apply authentic Kodak Vision3 35mm cinema film color grade, subtle halation, and fine organic grain',
  },
  {
    label: 'Neon Night',
    prompt: 'Transform lighting into moody nighttime editorial neon with cyan and warm amber rim reflections',
  },
] as const;

export const OpenRouterVideoStudioSection: React.FC<OpenRouterVideoStudioSectionProps> = ({ activeArtboard }) => {
  const [studioMode, setStudioMode] = useState<'generate' | 'edit'>('generate');

  // Generate Video state
  const [genSource, setGenSource] = useState<'canvas' | 'prompt'>('canvas');
  const [genModel, setGenModel] = useState<OpenRouterVideoModelId>('alibaba/happywan');
  const [genResolution, setGenResolution] = useState<VideoResolutionTier>('480p');
  const [genDuration, setGenDuration] = useState<number>(5);
  const [genAspect, setGenAspect] = useState<VideoAspectRatio>(() =>
    activeArtboard ? inferBridgeAspectRatio(activeArtboard) : '9:16'
  );
  const [genAudio, setGenAudio] = useState<boolean>(true);
  const [genPrompt, setGenPrompt] = useState<string>('');

  // Edit / Extend / Upscale Video state
  const [editTask, setEditTask] = useState<'edit' | 'extend' | 'upscale'>('edit');
  const [editModel, setEditModel] = useState<OpenRouterVideoModelId>('black-forest-labs/flux-video-edit');
  const [editSourceUrl, setEditSourceUrl] = useState<string>('');
  const [editSourceLabel, setEditSourceLabel] = useState<string>('');
  const [editPrompt, setEditPrompt] = useState<string>('');
  const [upscaleFactor, setUpscaleFactor] = useState<2 | 4>(2);
  const [isUploadingSource, setIsUploadingSource] = useState<boolean>(false);

  // Shared job state & preview
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progress, setProgress] = useState<VideoJobProgress | null>(null);
  const [lastVideoUrl, setLastVideoUrl] = useState<string>('');
  const [lastVideoMeta, setLastVideoMeta] = useState<{ label: string; durationSec: number; hasAudio: boolean } | null>(
    null
  );

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeBackdrop = activeArtboard?.motionSettings?.videoBackdrop || null;
  const activeGenSpec = getOpenRouterVideoModelSpec(genModel);

  const availableEditModels = OPENROUTER_EDIT_MODELS.filter((m) => m.supportedTasks.includes(editTask));
  const activeEditModelId: OpenRouterVideoModelId = availableEditModels.some((m) => m.id === editModel)
    ? editModel
    : availableEditModels[0]?.id || 'black-forest-labs/flux-video-edit';
  const activeEditSpec = getOpenRouterVideoModelSpec(activeEditModelId);

  const activeCost =
    studioMode === 'generate'
      ? getOpenRouterVideoCreditCost(genModel, genResolution, 'generate')
      : getOpenRouterVideoCreditCost(activeEditModelId, activeEditSpec.defaultResolution, editTask);

  const attachVideoToCanvas = (url: string, name: string, durationSec: number, hasAudio: boolean) => {
    if (!activeArtboard || !url) {
      return;
    }
    const st = useStore.getState();
    const backdrop = createArtboardVideoBackdrop({
      videoUrl: url,
      name,
      model: studioMode === 'generate' ? genModel : activeEditModelId,
      duration: durationSec,
      muted: !hasAudio,
      vignetteOverlay: 0.1,
    });
    st.saveToHistory?.();
    st.updateArtboard?.(activeArtboard.id, {
      motionSettings: {
        ...(activeArtboard.motionSettings || {}),
        videoBackdrop: backdrop,
      },
    });
    st.setShowMotionTimeline?.(true);
    st.playMotionFromStart?.(durationSec);
    st.addToast?.('Attached OpenRouter video to canvas — add animated text, captions & export MP4.', 'success');
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setProgress(null);
  };

  const handleUploadSourceVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    setIsUploadingSource(true);
    try {
      const url = await prepareSourceVideoForOpenRouter(file, file.name);
      setEditSourceUrl(url);
      setEditSourceLabel(file.name);
      useStore.getState().addToast?.(`Loaded "${file.name}" for OpenRouter AI video editing.`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not prepare video clip.';
      useStore.getState().addToast?.(msg, 'error');
    } finally {
      setIsUploadingSource(false);
    }
  };

  const handleRunGenerate = async () => {
    if (isRunning) {
      return;
    }
    const prompt = genPrompt.trim();
    const st = useStore.getState();
    if (!prompt) {
      st.addToast?.('Describe the video motion or scene you want to generate.', 'warning');
      return;
    }

    setIsRunning(true);
    const controller = createVideoJobController();
    abortRef.current = controller;

    try {
      let startFrameDataUrl: string | undefined;
      if (genSource === 'canvas' && activeArtboard && activeGenSpec.supportsFirstFrame) {
        setProgress({
          stage: 'submitting',
          percent: 3,
          message: 'Capturing active canvas as start frame...',
          elapsedMs: 0,
        });
        startFrameDataUrl = await renderArtboardKeyframeDataUrl(activeArtboard, { maxDimension: 1280 });
      }

      const result = await generateOrEditOpenRouterVideo({
        model: genModel,
        task: 'generate',
        prompt,
        imageUrl: startFrameDataUrl,
        aspectRatio: activeArtboard ? inferBridgeAspectRatio(activeArtboard) : genAspect,
        resolution: genResolution,
        duration: genDuration,
        generateAudio: activeGenSpec.supportsNativeAudio && genAudio,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      const clipName = `${activeGenSpec.shortLabel}: ${prompt.slice(0, 36)}`;
      setLastVideoUrl(result.videoUrl);
      setLastVideoMeta({ label: clipName, durationSec: result.durationSec, hasAudio: result.hasNativeAudio });
      setEditSourceUrl(result.videoUrl);
      setEditSourceLabel(clipName);

      if (activeArtboard) {
        attachVideoToCanvas(result.videoUrl, clipName, result.durationSec, result.hasNativeAudio);
      } else {
        st.addToast?.(
          `Generated ${result.durationSec}s video via OpenRouter (${activeGenSpec.shortLabel}).`,
          'success'
        );
      }
    } catch (err: unknown) {
      if (err instanceof OpenRouterVideoError && err.code === 'CANCELLED') {
        st.addToast?.('Video generation cancelled.', 'info');
      } else {
        st.addToast?.(err instanceof Error ? err.message : 'OpenRouter video generation failed.', 'error');
      }
    } finally {
      abortRef.current = null;
      setIsRunning(false);
    }
  };

  const handleRunEdit = async () => {
    if (isRunning) {
      return;
    }
    const st = useStore.getState();
    const resolvedSource = editSourceUrl.trim() || activeBackdrop?.src || '';
    if (!resolvedSource) {
      st.addToast?.('Upload a clip, paste a video URL, or attach a canvas video first.', 'warning');
      return;
    }
    if (editTask !== 'upscale' && !editPrompt.trim()) {
      st.addToast?.('Enter instructions describing how to edit or extend the video.', 'warning');
      return;
    }

    setIsRunning(true);
    const controller = createVideoJobController();
    abortRef.current = controller;

    try {
      const result = await generateOrEditOpenRouterVideo({
        model: activeEditModelId,
        task: editTask as OpenRouterVideoTask,
        prompt: editTask === 'upscale' ? undefined : editPrompt.trim(),
        videoUrl: resolvedSource,
        aspectRatio: activeArtboard ? inferBridgeAspectRatio(activeArtboard) : '9:16',
        resolution: activeEditSpec.defaultResolution,
        duration: activeEditSpec.defaultDuration,
        upscaleFactor: editTask === 'upscale' ? upscaleFactor : undefined,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      const clipLabel =
        editTask === 'upscale'
          ? `${activeEditSpec.shortLabel} ${upscaleFactor}x`
          : `${activeEditSpec.shortLabel}: ${editPrompt.trim().slice(0, 32)}`;
      setLastVideoUrl(result.videoUrl);
      setLastVideoMeta({ label: clipLabel, durationSec: result.durationSec, hasAudio: result.hasNativeAudio });
      setEditSourceUrl(result.videoUrl);
      setEditSourceLabel(clipLabel);

      if (activeArtboard) {
        attachVideoToCanvas(result.videoUrl, clipLabel, result.durationSec, result.hasNativeAudio);
      } else {
        st.addToast?.(`Video ${editTask} completed via OpenRouter.`, 'success');
      }
    } catch (err: unknown) {
      if (err instanceof OpenRouterVideoError && err.code === 'CANCELLED') {
        st.addToast?.('Video edit cancelled.', 'info');
      } else {
        st.addToast?.(err instanceof Error ? err.message : 'OpenRouter video edit failed.', 'error');
      }
    } finally {
      abortRef.current = null;
      setIsRunning(false);
    }
  };

  return (
    <div
      data-testid="openrouter-video-studio"
      className="space-y-3 p-4 bg-surface-dark-3/70 rounded-xl border border-white/[0.1]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
          <Icons.Film className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>AI Video Studio</span>
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-[9px] font-medium text-emerald-300 uppercase tracking-wide">
            OpenRouter
          </span>
          <span className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.1] text-[9px] font-mono text-zinc-300">
            {formatCreditCost(activeCost)}
          </span>
        </div>
      </div>

      <p className="text-[10.5px] text-zinc-400 leading-relaxed">
        Generate cinema videos or edit existing clips directly via OpenRouter (no fal.ai credit required). Output loads
        onto your canvas timeline so headlines, captions, and overlays stay editable.
      </p>

      {/* Mode Switcher: Generate Video vs Edit / Extend / Upscale Video */}
      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/45 border border-white/[0.08]">
        <button
          type="button"
          data-testid="openrouter-video-mode-generate"
          onClick={() => setStudioMode('generate')}
          className={`py-1.5 px-2 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
            studioMode === 'generate'
              ? 'bg-white text-zinc-950'
              : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
          }`}
        >
          Generate Video
        </button>
        <button
          type="button"
          data-testid="openrouter-video-mode-edit"
          onClick={() => setStudioMode('edit')}
          className={`py-1.5 px-2 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
            studioMode === 'edit' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
          }`}
        >
          Edit / Extend Video
        </button>
      </div>

      {studioMode === 'generate' ? (
        <div className="space-y-2.5">
          {/* Source Toggle: Animate Canvas vs Prompt Only */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="openrouter-source-canvas"
              onClick={() => setGenSource('canvas')}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer ${
                genSource === 'canvas'
                  ? 'bg-white/[0.12] border-white/30 text-white'
                  : 'bg-black/30 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Animate Current Canvas
            </button>
            <button
              type="button"
              data-testid="openrouter-source-prompt"
              onClick={() => setGenSource('prompt')}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer ${
                genSource === 'prompt'
                  ? 'bg-white/[0.12] border-white/30 text-white'
                  : 'bg-black/30 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Text-to-Video (New)
            </button>
          </div>

          {/* Model & Duration */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="or-gen-model" className="text-[10px] text-zinc-400 font-medium block">
                Video Model
              </label>
              <select
                id="or-gen-model"
                data-testid="openrouter-gen-model-select"
                value={genModel}
                onChange={(e) => {
                  const nextId = e.target.value as OpenRouterVideoModelId;
                  setGenModel(nextId);
                  const nextSpec = getOpenRouterVideoModelSpec(nextId);
                  if (
                    nextSpec.supportedResolutions.length > 0 &&
                    !(nextSpec.supportedResolutions as readonly string[]).includes(genResolution)
                  ) {
                    setGenResolution(nextSpec.defaultResolution);
                  }
                  if (nextSpec.supportedDurations.length > 0 && !nextSpec.supportedDurations.includes(genDuration)) {
                    setGenDuration(nextSpec.defaultDuration);
                  }
                }}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
              >
                {OPENROUTER_GENERATE_MODELS.map((m) => (
                  <option key={m.id} value={m.id} className="bg-[#111113] text-white">
                    {m.shortLabel} ({formatCreditCost(getOpenRouterVideoCreditCost(m.id, genResolution, 'generate'))})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="or-gen-duration" className="text-[10px] text-zinc-400 font-medium block">
                Duration
              </label>
              <select
                id="or-gen-duration"
                value={genDuration}
                onChange={(e) => setGenDuration(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
              >
                {(activeGenSpec.supportedDurations.length > 0 ? activeGenSpec.supportedDurations : [5]).map((sec) => (
                  <option key={sec} value={sec} className="bg-[#111113] text-white">
                    {sec} seconds
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Resolution & Aspect Ratio */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="or-gen-res" className="text-[10px] text-zinc-400 font-medium block">
                Resolution
              </label>
              <select
                id="or-gen-res"
                value={genResolution}
                onChange={(e) => setGenResolution(e.target.value as VideoResolutionTier)}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
              >
                {(activeGenSpec.supportedResolutions.length > 0 ? activeGenSpec.supportedResolutions : ['720p']).map(
                  (res) => (
                    <option key={res} value={res} className="bg-[#111113] text-white">
                      {res === '480p' ? '480p Draft' : res === '720p' ? '720p HD' : '1080p Full HD'}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="or-gen-aspect" className="text-[10px] text-zinc-400 font-medium block">
                Aspect Ratio
              </label>
              <select
                id="or-gen-aspect"
                value={genAspect}
                onChange={(e) => setGenAspect(e.target.value as VideoAspectRatio)}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
              >
                <option value="9:16" className="bg-[#111113] text-white">
                  9:16 Reels / TikTok
                </option>
                <option value="16:9" className="bg-[#111113] text-white">
                  16:9 YouTube / Wide
                </option>
                <option value="1:1" className="bg-[#111113] text-white">
                  1:1 Square Feed
                </option>
                <option value="4:5" className="bg-[#111113] text-white">
                  4:5 Portrait Feed
                </option>
              </select>
            </div>
          </div>

          {/* Prompt + Quick Commercial Presets */}
          <div className="space-y-1.5">
            <textarea
              data-testid="openrouter-gen-prompt"
              rows={3}
              value={genPrompt}
              onChange={(e) => setGenPrompt(e.target.value)}
              placeholder={
                genSource === 'canvas'
                  ? 'Describe how to animate your current design (e.g., slow luxury dolly push-in, floating gold particles)...'
                  : 'Describe the video shot (subject, camera movement, lighting, mood)...'
              }
              className="w-full rounded-lg bg-black/45 border border-white/[0.1] focus:border-white/30 focus:outline-none p-2 text-[10.5px] text-zinc-100 placeholder-zinc-500 resize-none"
            />
            <div className="flex flex-wrap gap-1">
              {GENERATE_PROMPT_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setGenPrompt(chip.prompt)}
                  className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[9.5px] text-zinc-300 hover:text-white cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {activeGenSpec.supportsNativeAudio && (
            <label className="flex items-center gap-2 text-[10px] text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={genAudio}
                onChange={(e) => setGenAudio(e.target.checked)}
                className="accent-white cursor-pointer"
              />
              <span>Include synchronized native AI audio &amp; SFX</span>
            </label>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Edit Mode: Edit / Extend / Upscale */}
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'edit', label: 'AI Edit' },
                { id: 'extend', label: 'Extend' },
                { id: 'upscale', label: 'Upscale' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`openrouter-edit-task-${t.id}`}
                onClick={() => {
                  setEditTask(t.id);
                  const first = OPENROUTER_EDIT_MODELS.find((m) => m.supportedTasks.includes(t.id));
                  if (first) {
                    setEditModel(first.id);
                  }
                }}
                className={`py-1.5 px-1.5 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer ${
                  editTask === t.id
                    ? 'bg-white/[0.14] border-white/35 text-white'
                    : 'bg-black/30 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Source Video Selection */}
          <div className="space-y-1.5 p-2.5 rounded-lg bg-black/35 border border-white/[0.08]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium text-zinc-300">Source Video Clip</span>
              <div className="flex items-center gap-1">
                {activeBackdrop?.src && (
                  <button
                    type="button"
                    data-testid="openrouter-use-canvas-video-btn"
                    onClick={() => {
                      setEditSourceUrl(activeBackdrop.src);
                      setEditSourceLabel(activeBackdrop.name || 'Active Canvas Video');
                    }}
                    className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[9px] font-medium text-zinc-200 cursor-pointer"
                  >
                    Use Canvas Video
                  </button>
                )}
                <button
                  type="button"
                  disabled={isUploadingSource}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-[9px] font-medium text-zinc-100 cursor-pointer disabled:opacity-45"
                >
                  {isUploadingSource ? 'Loading...' : 'Upload MP4'}
                </button>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              data-testid="openrouter-upload-video-input"
              onChange={(e) => void handleUploadSourceVideo(e)}
              className="hidden"
            />
            <input
              type="url"
              data-testid="openrouter-edit-source-url"
              value={editSourceUrl}
              onChange={(e) => {
                setEditSourceUrl(e.target.value);
                setEditSourceLabel('Custom URL');
              }}
              placeholder="Paste HTTPS MP4/WebM URL or upload a clip above..."
              className="w-full rounded-md bg-black/50 border border-white/[0.08] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500"
            />
            {editSourceLabel && <div className="text-[9.5px] text-emerald-300 truncate">Loaded: {editSourceLabel}</div>}
          </div>

          {/* Model Picker */}
          <div className="space-y-1">
            <label htmlFor="or-edit-model" className="text-[10px] text-zinc-400 font-medium block">
              OpenRouter Editor Model
            </label>
            <select
              id="or-edit-model"
              data-testid="openrouter-edit-model-select"
              value={activeEditModelId}
              onChange={(e) => setEditModel(e.target.value as OpenRouterVideoModelId)}
              className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
            >
              {availableEditModels.map((m) => (
                <option key={m.id} value={m.id} className="bg-[#111113] text-white">
                  {m.shortLabel} ({formatCreditCost(getOpenRouterVideoCreditCost(m.id, m.defaultResolution, editTask))})
                </option>
              ))}
            </select>
            <p className="text-[9.5px] text-zinc-500">{activeEditSpec.tagline}</p>
          </div>

          {editTask === 'upscale' ? (
            <div className="grid grid-cols-2 gap-1.5">
              {([2, 4] as const).map((factor) => (
                <button
                  key={factor}
                  type="button"
                  onClick={() => setUpscaleFactor(factor)}
                  className={`py-1.5 rounded-lg text-[10px] font-semibold border cursor-pointer ${
                    upscaleFactor === factor
                      ? 'bg-white text-zinc-950 border-white'
                      : 'bg-black/30 text-zinc-300 border-white/10 hover:bg-white/[0.08]'
                  }`}
                >
                  {factor}x ({factor === 2 ? '1080p HD' : '4K UHD'})
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              <textarea
                data-testid="openrouter-edit-prompt"
                rows={3}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                placeholder={
                  editTask === 'extend'
                    ? 'Describe how the shot continues over the next few seconds...'
                    : 'Describe how to edit, relight, restyle, or transform the video...'
                }
                className="w-full rounded-lg bg-black/45 border border-white/[0.1] focus:border-white/30 focus:outline-none p-2 text-[10.5px] text-zinc-100 placeholder-zinc-500 resize-none"
              />
              {editTask === 'edit' && (
                <div className="flex flex-wrap gap-1">
                  {EDIT_PROMPT_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setEditPrompt(chip.prompt)}
                      className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[9.5px] text-zinc-300 hover:text-white cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Progress / Submit CTA */}
      {isRunning ? (
        <div className="space-y-2 p-2.5 rounded-lg bg-black/45 border border-white/[0.12]">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-zinc-200 font-medium truncate">
              {progress?.message || 'Processing video on OpenRouter...'}
            </span>
            <span className="font-mono text-zinc-300 shrink-0">{progress?.percent ?? 10}%</span>
          </div>
          <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-white transition-all duration-300"
              style={{ width: `${Math.max(6, progress?.percent ?? 10)}%` }}
            />
          </div>
          <button
            type="button"
            data-testid="openrouter-video-cancel-btn"
            onClick={handleCancel}
            className="w-full py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-[10px] font-medium cursor-pointer"
          >
            Cancel Job
          </button>
        </div>
      ) : (
        <button
          type="button"
          data-testid="openrouter-video-submit-btn"
          onClick={() => void (studioMode === 'generate' ? handleRunGenerate() : handleRunEdit())}
          className="w-full py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
        >
          <Icons.Sparkles className="w-3.5 h-3.5" />
          <span>
            {studioMode === 'generate'
              ? `Generate Video (${formatCreditCost(activeCost)})`
              : editTask === 'upscale'
                ? `Upscale Video ${upscaleFactor}x (${formatCreditCost(activeCost)})`
                : editTask === 'extend'
                  ? `Extend Clip (${formatCreditCost(activeCost)})`
                  : `Apply AI Video Edit (${formatCreditCost(activeCost)})`}
          </span>
        </button>
      )}

      {/* Inline Rendered Clip Preview + Canvas Attach / Edit / Download */}
      {lastVideoUrl && (
        <div
          data-testid="openrouter-video-result-card"
          className="space-y-2 p-2.5 rounded-lg bg-black/50 border border-white/[0.1]"
        >
          <video
            src={lastVideoUrl}
            controls
            playsInline
            loop
            className="w-full rounded-md border border-white/10 max-h-48 bg-black"
          />
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() =>
                attachVideoToCanvas(
                  lastVideoUrl,
                  lastVideoMeta?.label || 'OpenRouter Video',
                  lastVideoMeta?.durationSec || 5,
                  Boolean(lastVideoMeta?.hasAudio)
                )
              }
              className="py-1 px-1.5 rounded bg-white/[0.1] hover:bg-white/[0.18] text-[9.5px] font-medium text-white cursor-pointer truncate"
            >
              On Canvas
            </button>
            <button
              type="button"
              onClick={() => {
                setEditSourceUrl(lastVideoUrl);
                setEditSourceLabel(lastVideoMeta?.label || 'Generated Clip');
                setStudioMode('edit');
              }}
              className="py-1 px-1.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-[9.5px] font-medium text-zinc-200 cursor-pointer truncate"
            >
              Edit Clip
            </button>
            <a
              href={lastVideoUrl}
              target="_blank"
              rel="noopener noreferrer"
              download="kreathief-openrouter-video.mp4"
              className="py-1 px-1.5 rounded bg-white/[0.06] hover:bg-white/[0.14] text-[9.5px] font-medium text-zinc-200 text-center truncate"
            >
              Download
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
