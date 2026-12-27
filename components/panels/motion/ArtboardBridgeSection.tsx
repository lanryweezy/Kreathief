import React, { useEffect, useRef, useState } from 'react';
import type { Artboard, ArtboardVideoBackdrop } from '../../../types';
import { Icons } from '../../../constants';
import { formatCreditCost, getFalModelCreditCost, requiresPaidPlanForModel } from '../../../config/creditCosts';
import { useStore } from '../../../store/useStore';
import {
  CINEMA_CAMERA_RIG_SELECT_OPTIONS,
  CINEMA_OPTICAL_SELECT_OPTIONS,
  type CinemaCameraRigId,
  type CinemaOpticalPresetId,
} from '../../../constants/cinemaCameraRigs';
import {
  FalVideoError,
  createVideoJobController,
  getFrontierVideoModelSpec,
  type FrontierVideoModelId,
  type VideoDurationOption,
  type VideoJobProgress,
  type VideoResolutionTier,
} from '../../../services/falVideoService';
import { BRIDGE_CAPABLE_VIDEO_MODELS, animateBetweenArtboards } from '../../../services/artboardBridgeService';
import { generateBwStoryboardSheet } from '../../../services/bwStoryboardService';
import { extractVideoFrameToDataUrl } from '../../../services/framePatchService';
import { runPreDeliveryQcGate, type PreDeliveryQcResult } from '../../../services/seriesStyleLockAndQc';

interface ArtboardBridgeSectionProps {
  artboards: Artboard[];
  activeArtboard: Artboard | undefined;
}

const LAST_VIDEO_RECIPE_KEY = 'kreathief_last_video_recipe';

interface SavedVideoRecipe {
  startArtboardId: string;
  endArtboardId: string;
  model: FrontierVideoModelId;
  rigId: CinemaCameraRigId;
  opticalId: CinemaOpticalPresetId;
  duration: VideoDurationOption;
  resolution: VideoResolutionTier;
  generateAudio: boolean;
  prompt: string;
}

function loadSavedVideoRecipe(): SavedVideoRecipe | null {
  try {
    const raw = window.localStorage.getItem(LAST_VIDEO_RECIPE_KEY);
    return raw ? (JSON.parse(raw) as SavedVideoRecipe) : null;
  } catch {
    return null;
  }
}

export const ArtboardBridgeSection: React.FC<ArtboardBridgeSectionProps> = ({ artboards, activeArtboard }) => {
  const [startArtboardId, setStartArtboardId] = useState<string>(() => activeArtboard?.id || artboards[0]?.id || '');
  const [endArtboardId, setEndArtboardId] = useState<string>(() => {
    const second = artboards.find((a) => a.id !== (activeArtboard?.id || artboards[0]?.id));
    return second?.id || artboards[0]?.id || '';
  });
  const [model, setModel] = useState<FrontierVideoModelId>('fal-ai/happy-wan/image-to-video');
  const [rigId, setRigId] = useState<CinemaCameraRigId>('dolly-push-in');
  const [opticalId, setOpticalId] = useState<CinemaOpticalPresetId>('none');
  const [resolution, setResolution] = useState<VideoResolutionTier>('480p');
  const [duration, setDuration] = useState<VideoDurationOption>('5');
  const [generateAudio, setGenerateAudio] = useState<boolean>(false);
  const [transitionPrompt, setTransitionPrompt] = useState<string>('');
  const [lastRecipe, setLastRecipe] = useState<SavedVideoRecipe | null>(() => loadSavedVideoRecipe());
  const [storyboardPreview, setStoryboardPreview] = useState<string | null>(null);
  const [isBuildingStoryboard, setIsBuildingStoryboard] = useState<boolean>(false);
  const [isPatchingFrame, setIsPatchingFrame] = useState<boolean>(false);
  const [qcResult, setQcResult] = useState<PreDeliveryQcResult | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progress, setProgress] = useState<VideoJobProgress | null>(null);
  const [upgradeNotice, setUpgradeNotice] = useState<string>('');

  const abortRef = useRef<AbortController | null>(null);

  // Keep selected artboard IDs valid when project artboards change
  useEffect(() => {
    if (artboards.length === 0) {
      return;
    }
    if (!artboards.some((a) => a.id === startArtboardId)) {
      setStartArtboardId(activeArtboard?.id || artboards[0].id);
    }
    if (!artboards.some((a) => a.id === endArtboardId) || (artboards.length > 1 && endArtboardId === startArtboardId)) {
      const other = artboards.find((a) => a.id !== startArtboardId);
      setEndArtboardId(other ? other.id : artboards[0].id);
    }
  }, [artboards, activeArtboard?.id, startArtboardId, endArtboardId]);

  const modelSpec = getFrontierVideoModelSpec(model);
  const activeCreditCost = getFalModelCreditCost(model, resolution);
  const needsPaidPlan = requiresPaidPlanForModel(model, resolution);
  const full1080Cost = getFalModelCreditCost(model, '1080p');
  const draftSavingsPct =
    full1080Cost > activeCreditCost ? Math.round(((full1080Cost - activeCreditCost) / full1080Cost) * 100) : 0;
  const activeBackdrop: ArtboardVideoBackdrop | null = activeArtboard?.motionSettings?.videoBackdrop || null;
  const startAb = artboards.find((a) => a.id === startArtboardId) || artboards[0];
  const endAb = artboards.find((a) => a.id === endArtboardId) || artboards[1] || artboards[0];
  const hasTwoArtboards = artboards.length >= 2 && Boolean(startAb && endAb && startAb.id !== endAb.id);

  const handleDuplicateAsEndFrame = () => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    st.duplicateArtboard?.(activeArtboard.id);
    const updated = useStore.getState().artboards;
    const newest = updated[updated.length - 1];
    if (newest && newest.id !== activeArtboard.id) {
      setStartArtboardId(activeArtboard.id);
      setEndArtboardId(newest.id);
      st.addToast?.('Duplicated End Frame artboard. Edit it, then click Bridge Artboards.', 'info');
    }
  };

  const handleSwapFrames = () => {
    setStartArtboardId(endArtboardId);
    setEndArtboardId(startArtboardId);
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setProgress(null);
  };

  const handleGenerateStoryboard = async () => {
    const boards = artboards.length > 0 ? artboards : activeArtboard ? [activeArtboard] : [];
    if (boards.length === 0 || isBuildingStoryboard) {
      return;
    }
    setIsBuildingStoryboard(true);
    try {
      const rigLabel = CINEMA_CAMERA_RIG_SELECT_OPTIONS.find((r) => r.value === rigId)?.label || rigId;
      const result = await generateBwStoryboardSheet(boards, {
        cameraRigLabel: rigLabel,
        shotDurationSec: Number(duration) || 5,
      });
      setStoryboardPreview(result.sheetDataUrl);
      useStore
        .getState()
        .addToast?.(
          `B&W storyboard ready (${result.shotCount} shot${result.shotCount === 1 ? '' : 's'}, 0 cr).`,
          'success'
        );
    } catch (err) {
      useStore.getState().addToast?.(err instanceof Error ? err.message : 'Storyboard generation failed.', 'error');
    } finally {
      setIsBuildingStoryboard(false);
    }
  };

  const handlePatchCurrentFrame = async () => {
    if (!activeBackdrop?.src || !activeArtboard || isPatchingFrame) {
      return;
    }
    setIsPatchingFrame(true);
    const st = useStore.getState();
    try {
      const currentTime = st.motionCurrentTime || 0;
      const extracted = await extractVideoFrameToDataUrl(activeBackdrop.src, currentTime, { format: 'png' });
      st.saveToHistory?.();
      st.addLayer?.({
        id: `patch_frame_${Date.now().toString(36)}`,
        name: `Patched Frame @ ${extracted.capturedAtSec}s`,
        type: 'image',
        src: extracted.dataUrl,
        x: 0,
        y: 0,
        width: activeArtboard.width || 1080,
        height: activeArtboard.height || 1920,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any);
      st.addToast?.(`Extracted frame at ${extracted.capturedAtSec}s ($0 video credits) for local patching.`, 'success');
    } catch (err) {
      st.addToast?.(err instanceof Error ? err.message : 'Could not extract video frame.', 'error');
    } finally {
      setIsPatchingFrame(false);
    }
  };

  const handleRunQc = () => {
    if (!activeArtboard) {
      return;
    }
    const state = useStore.getState();
    const brandKit = state.brandKits?.find((bk) => bk.id === state.activeBrandKitId) || null;
    const res = runPreDeliveryQcGate(activeArtboard, brandKit);
    setQcResult(res);
    state.addToast?.(res.summary, res.passed ? 'success' : 'error');
  };

  const handleRecreateLast = () => {
    if (!lastRecipe) {
      return;
    }
    if (artboards.some((a) => a.id === lastRecipe.startArtboardId)) {
      setStartArtboardId(lastRecipe.startArtboardId);
    }
    if (artboards.some((a) => a.id === lastRecipe.endArtboardId)) {
      setEndArtboardId(lastRecipe.endArtboardId);
    }
    setModel(lastRecipe.model);
    setRigId(lastRecipe.rigId);
    setOpticalId(lastRecipe.opticalId);
    setDuration(lastRecipe.duration);
    setResolution(lastRecipe.resolution);
    setGenerateAudio(lastRecipe.generateAudio);
    setTransitionPrompt(lastRecipe.prompt);
    useStore.getState().addToast?.('Restored previous video prompt, camera rig & resolution recipe.', 'info');
  };

  const handleRunBridge = async () => {
    if (!startAb || !endAb || isRunning) {
      return;
    }
    setUpgradeNotice('');
    setIsRunning(true);
    const controller = createVideoJobController();
    abortRef.current = controller;
    const st = useStore.getState();

    const recipe: SavedVideoRecipe = {
      startArtboardId: startAb.id,
      endArtboardId: endAb.id,
      model,
      rigId,
      opticalId,
      duration,
      resolution,
      generateAudio: modelSpec.supportsNativeAudio && generateAudio,
      prompt: transitionPrompt,
    };
    setLastRecipe(recipe);
    try {
      window.localStorage.setItem(LAST_VIDEO_RECIPE_KEY, JSON.stringify(recipe));
    } catch {
      // Ignore storage quota errors
    }

    try {
      const result = await animateBetweenArtboards({
        startArtboard: startAb,
        endArtboard: endAb,
        provider: 'openrouter',
        model,
        prompt: transitionPrompt,
        rigId,
        opticalId,
        resolution,
        duration,
        generateAudio: modelSpec.supportsNativeAudio && generateAudio,
        preserveTypographySafeZone: true,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      const targetId = activeArtboard?.id || startAb.id;
      const targetAb = useStore.getState().artboards.find((a) => a.id === targetId) || startAb;

      st.saveToHistory?.();
      st.updateArtboard?.(targetAb.id, {
        motionSettings: {
          ...(targetAb.motionSettings || {}),
          videoBackdrop: result.videoBackdrop,
        },
      });
      st.setShowMotionTimeline?.(true);
      st.playMotionFromStart?.(result.video.durationSec);
      st.addToast?.(
        `Cinema transition attached (${result.video.durationSec}s) — typography & cutouts stay editable on top.`,
        'success'
      );
    } catch (err: unknown) {
      if (err instanceof FalVideoError) {
        if (err.code === 'CANCELLED') {
          st.addToast?.('Artboard transition cancelled.', 'info');
        } else if (err.code === 'PAID_PLAN_REQUIRED') {
          setUpgradeNotice(err.message);
          st.addToast?.(err.message, 'error');
        } else {
          st.addToast?.(err.message, 'error');
        }
      } else {
        st.addToast?.(err instanceof Error ? err.message : 'Artboard bridge generation failed.', 'error');
      }
    } finally {
      abortRef.current = null;
      setIsRunning(false);
    }
  };

  const updateActiveBackdrop = (patch: Partial<ArtboardVideoBackdrop> | null) => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    const prev = activeArtboard.motionSettings || {};
    if (patch === null) {
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: { ...prev, videoBackdrop: null },
      });
      return;
    }
    if (!prev.videoBackdrop) {
      return;
    }
    st.updateArtboard?.(activeArtboard.id, {
      motionSettings: {
        ...prev,
        videoBackdrop: { ...prev.videoBackdrop, ...patch },
      },
    });
  };

  return (
    <div
      data-testid="artboard-bridge-section"
      className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/[0.08]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5 whitespace-nowrap">
          <Icons.Film className="w-3.5 h-3.5 text-zinc-400 shrink-0" /> Artboard Bridge
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {needsPaidPlan ? (
            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[9px] font-medium text-zinc-300 uppercase tracking-wide whitespace-nowrap">
              Pro
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-[9px] font-medium text-emerald-300 uppercase tracking-wide whitespace-nowrap">
              Value
            </span>
          )}
          <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-zinc-400 whitespace-nowrap">
            {formatCreditCost(activeCreditCost)}
          </span>
        </div>
      </div>

      <p className="text-[10.5px] text-zinc-400 leading-relaxed">
        Render Artboard 1 as the Start Frame and Artboard 2 as the End Frame, then bridge them via OpenRouter (Happy
        Wan, Seedance 2.6, or Veo 3.1) while keeping Kreathief typography editable on top.
      </p>

      {/* Start / End Artboard Keyframe Pickers */}
      {!hasTwoArtboards ? (
        <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08] space-y-2">
          <p className="text-[10px] text-zinc-400">
            Add a second artboard to set your End Frame keyframe for seamless Artboard 1 to Artboard 2 morphing.
          </p>
          <button
            type="button"
            data-testid="duplicate-end-frame-btn"
            onClick={handleDuplicateAsEndFrame}
            className="w-full py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-zinc-100 text-[10.5px] font-medium cursor-pointer transition-colors"
          >
            + Duplicate Current Artboard as End Frame
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1.5">
            <div className="space-y-1">
              <label
                htmlFor="bridge-start-artboard"
                className="text-[9px] font-medium text-zinc-500 uppercase tracking-wider block"
              >
                Start Frame
              </label>
              <select
                id="bridge-start-artboard"
                value={startArtboardId}
                onChange={(e) => setStartArtboardId(e.target.value)}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
              >
                {artboards.map((ab, idx) => (
                  <option key={ab.id} value={ab.id} className="bg-[#111113] text-white">
                    {idx + 1}. {ab.name || `Artboard ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSwapFrames}
              title="Swap Start and End Frames"
              className="p-1.5 mb-0.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-300 hover:text-white cursor-pointer"
            >
              <Icons.RefreshCw className="w-3 h-3" />
            </button>

            <div className="space-y-1">
              <label
                htmlFor="bridge-end-artboard"
                className="text-[9px] font-medium text-zinc-500 uppercase tracking-wider block"
              >
                End Frame
              </label>
              <select
                id="bridge-end-artboard"
                value={endArtboardId}
                onChange={(e) => setEndArtboardId(e.target.value)}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
              >
                {artboards.map((ab, idx) => (
                  <option key={ab.id} value={ab.id} className="bg-[#111113] text-white">
                    {idx + 1}. {ab.name || `Artboard ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Cinema Model & Duration */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label htmlFor="bridge-model-select" className="text-[10px] text-zinc-400 font-medium block">
            Cinema Engine
          </label>
          <select
            id="bridge-model-select"
            value={model}
            onChange={(e) => {
              const nextModel = e.target.value as FrontierVideoModelId;
              setModel(nextModel);
              const nextSpec = getFrontierVideoModelSpec(nextModel);
              if (!nextSpec.supportedDurations.includes(duration)) {
                setDuration(nextSpec.defaultDuration);
              }
            }}
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
          >
            {BRIDGE_CAPABLE_VIDEO_MODELS.map((m) => (
              <option key={m.id} value={m.id} className="bg-[#111113] text-white">
                {m.shortLabel} ({formatCreditCost(getFalModelCreditCost(m.id, resolution))})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="bridge-duration-select" className="text-[10px] text-zinc-400 font-medium block">
            Clip Length
          </label>
          <select
            id="bridge-duration-select"
            value={duration}
            onChange={(e) => setDuration(e.target.value as VideoDurationOption)}
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
          >
            {modelSpec.supportedDurations.map((d) => (
              <option key={d} value={d} className="bg-[#111113] text-white">
                {d} seconds
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cinema Camera Rig + Optical Lens */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label htmlFor="bridge-camera-rig" className="text-[10px] text-zinc-400 font-medium block">
            Camera Rig
          </label>
          <select
            id="bridge-camera-rig"
            value={rigId}
            onChange={(e) => setRigId(e.target.value as CinemaCameraRigId)}
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
          >
            {CINEMA_CAMERA_RIG_SELECT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#111113] text-white">
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="bridge-optical-lens" className="text-[10px] text-zinc-400 font-medium block">
            Optical Lens
          </label>
          <select
            id="bridge-optical-lens"
            value={opticalId}
            onChange={(e) => setOpticalId(e.target.value as CinemaOpticalPresetId)}
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
          >
            {CINEMA_OPTICAL_SELECT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#111113] text-white">
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 480p Draft -> 720p -> 1080p Final Quality Tier Selector */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-zinc-400 font-medium">Render Tier</span>
          {draftSavingsPct > 0 && (
            <span className="text-[9px] font-mono text-emerald-400">Draft saves {draftSavingsPct}%</span>
          )}
        </div>
        <div
          data-testid="bridge-resolution-toggle"
          className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-black/40 border border-white/[0.08]"
        >
          {(
            [
              { id: '480p', label: '480p Draft' },
              { id: '720p', label: '720p Std' },
              { id: '1080p', label: '1080p Final' },
            ] as const
          ).map((tier) => (
            <button
              key={tier.id}
              type="button"
              data-testid={`bridge-res-${tier.id}`}
              onClick={() => setResolution(tier.id)}
              className={`py-1 px-1.5 rounded-md text-[9.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                resolution === tier.id
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05]'
              }`}
            >
              {tier.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transition Prompt */}
      <input
        type="text"
        aria-label="Transition Direction Prompt"
        value={transitionPrompt}
        onChange={(e) => setTransitionPrompt(e.target.value)}
        placeholder="Optional motion prompt (e.g., golden particles burst between scenes)..."
        className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2.5 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500"
      />

      {modelSpec.supportsNativeAudio && (
        <label className="flex items-center gap-2 text-[10px] text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={generateAudio}
            onChange={(e) => setGenerateAudio(e.target.checked)}
            className="accent-white cursor-pointer"
          />
          <span>Generate synchronized native cinema audio</span>
        </label>
      )}

      {upgradeNotice && (
        <div
          data-testid="bridge-upgrade-notice"
          className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-200"
        >
          {upgradeNotice}
        </div>
      )}

      {/* Zero-Credit Pre-Flight Actions: B&W Storyboard + Pre-Delivery QC */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="bw-storyboard-btn"
          disabled={isBuildingStoryboard || artboards.length === 0}
          onClick={handleGenerateStoryboard}
          className="py-1.5 px-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-[10px] font-medium cursor-pointer transition-colors disabled:opacity-50"
        >
          {isBuildingStoryboard ? 'Building...' : 'Storyboard (0 cr)'}
        </button>
        <button
          type="button"
          data-testid="pre-delivery-qc-btn"
          disabled={!activeArtboard}
          onClick={handleRunQc}
          className="py-1.5 px-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-200 text-[10px] font-medium cursor-pointer transition-colors disabled:opacity-50"
        >
          Pre-Delivery QC
        </button>
      </div>

      {storyboardPreview && (
        <div
          data-testid="bw-storyboard-preview"
          className="p-2 rounded-lg bg-black/50 border border-white/[0.1] space-y-1.5"
        >
          <div className="flex items-center justify-between text-[9.5px] text-zinc-300">
            <span className="font-medium">Monochrome Shot Check</span>
            <button
              type="button"
              onClick={() => setStoryboardPreview(null)}
              className="text-zinc-500 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          <img
            src={storyboardPreview}
            alt="B&W Storyboard Validation Sheet"
            className="w-full rounded border border-white/[0.08]"
          />
        </div>
      )}

      {qcResult && (
        <div
          data-testid="pre-delivery-qc-result"
          className={`p-2 rounded-lg border text-[10px] space-y-1 ${
            qcResult.passed
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-red-500/10 border-red-500/30 text-red-200'
          }`}
        >
          <div className="flex items-center justify-between font-medium">
            <span>{qcResult.summary}</span>
            <button
              type="button"
              onClick={() => setQcResult(null)}
              className="text-zinc-400 hover:text-white cursor-pointer ml-2 shrink-0"
            >
              Dismiss
            </button>
          </div>
          {[...qcResult.blockers, ...qcResult.warnings].slice(0, 3).map((item) => (
            <div key={item.id} className="text-[9.5px] opacity-90">
              - {item.message}
            </div>
          ))}
        </div>
      )}

      {/* Progress Bar & Cancel or Run CTA */}
      {isRunning ? (
        <div className="space-y-2 p-2.5 rounded-lg bg-black/40 border border-white/[0.12]">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-zinc-200 font-medium truncate">
              {progress?.message || 'Synthesizing cinema clip...'}
            </span>
            <span className="font-mono text-zinc-300 shrink-0">{progress?.percent ?? 10}%</span>
          </div>
          <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-white transition-all duration-300"
              style={{ width: `${Math.max(5, progress?.percent ?? 10)}%` }}
            />
          </div>
          <button
            type="button"
            data-testid="cancel-bridge-btn"
            onClick={handleCancel}
            className="w-full py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-[10px] font-medium cursor-pointer"
          >
            Cancel Job
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="animate-between-artboards-btn"
            disabled={!hasTwoArtboards}
            onClick={handleRunBridge}
            className="flex-1 py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
            <span>
              {resolution === '480p' ? 'Draft' : 'Bridge'} ({formatCreditCost(activeCreditCost)})
            </span>
          </button>
          {lastRecipe && (
            <button
              type="button"
              data-testid="bridge-recreate-btn"
              onClick={handleRecreateLast}
              title="Restore last video prompt, rig, duration & resolution"
              className="py-2 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 hover:text-white text-[10.5px] font-medium transition-colors cursor-pointer shrink-0 flex items-center gap-1"
            >
              <Icons.RefreshCw className="w-3 h-3" />
              <span>Recreate</span>
            </button>
          )}
        </div>
      )}

      {/* Active Video Backdrop Controls */}
      {activeBackdrop && (
        <div
          data-testid="active-video-backdrop-controls"
          className="space-y-2 p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08]"
        >
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="text-zinc-200 font-medium truncate flex items-center gap-1.5" title={activeBackdrop.name}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              {activeBackdrop.name || 'AI Cinema Backdrop'}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="patch-frame-btn"
                disabled={isPatchingFrame}
                onClick={handlePatchCurrentFrame}
                title="Extract current video frame onto canvas ($0 credits) to patch typos locally"
                className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.14] text-[9px] font-medium text-zinc-200 cursor-pointer disabled:opacity-50"
              >
                {isPatchingFrame ? 'Extracting...' : 'Patch Frame'}
              </button>
              <button
                type="button"
                onClick={() => updateActiveBackdrop({ muted: !activeBackdrop.muted })}
                className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.14] text-[9px] font-medium text-zinc-200 cursor-pointer"
              >
                {activeBackdrop.muted ? 'Muted' : 'Sound'}
              </button>
              <button
                type="button"
                onClick={() => updateActiveBackdrop(null)}
                className="p-0.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                title="Remove video backdrop"
              >
                <Icons.X className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[9px] text-zinc-400 mb-0.5">
                <span>Video Opacity</span>
                <span className="font-mono text-zinc-200">{Math.round((activeBackdrop.opacity ?? 1) * 100)}%</span>
              </div>
              <input
                type="range"
                aria-label="Video Backdrop Opacity"
                min={0.1}
                max={1}
                step={0.05}
                value={activeBackdrop.opacity ?? 1}
                onChange={(e) => updateActiveBackdrop({ opacity: parseFloat(e.target.value) })}
                className="w-full h-1 accent-white cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[9px] text-zinc-400 mb-0.5">
                <span>Text Scrim</span>
                <span className="font-mono text-zinc-200">
                  {Math.round((activeBackdrop.vignetteOverlay ?? 0) * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Video Backdrop Contrast Scrim"
                min={0}
                max={0.7}
                step={0.05}
                value={activeBackdrop.vignetteOverlay ?? 0}
                onChange={(e) => updateActiveBackdrop({ vignetteOverlay: parseFloat(e.target.value) })}
                className="w-full h-1 accent-white cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
