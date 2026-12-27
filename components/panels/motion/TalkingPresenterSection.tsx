import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Artboard, ArtboardAudioTrack, ImageLayer, Layer } from '../../../types';
import { Icons } from '../../../constants';
import { formatCreditCost, getFalModelCreditCost } from '../../../config/creditCosts';
import { useStore } from '../../../store/useStore';
import { getArtboardMotionDuration } from '../../../utils/motion/motionEngine';
import { motionAudioEngine } from '../../../utils/motion/motionAudioEngine';
import { isVideoImageLayer } from '../../../utils/motion/videoBackdropSync';
import {
  VOICEOVER_MODELS,
  VOICEOVER_VOICE_PRESETS,
  estimateVoiceoverDurationSec,
  generateVoiceoverScript,
  generateVoiceoverTrack,
  type VoiceoverModelId,
  type VoiceoverScriptCategory,
} from '../../../services/falAudioService';
import {
  AVATAR_LIPSYNC_MODELS,
  FalAvatarError,
  createAvatarJobController,
  generateTalkingAvatar,
  getAvatarModelSpec,
  type AvatarJobProgress,
  type AvatarLipSyncModelId,
} from '../../../services/falAvatarService';
import {
  SMART_3D_PRESENTER_FRAMES,
  createSmart3DPhotoFrameLayer,
  getHollowSmartPhotoFrames,
  isHollowSmartPhotoFrame,
  placeTalkingPresenterOnArtboard,
  slotVideoIntoHollowFrameLayers,
  type Smart3DPresenterFrameId,
} from '../../../utils/smartPhotoFrameSlots';

export type PresenterPersonaId = 'pastor' | 'dj' | 'founder' | 'realtor';

interface PresenterPersonaPreset {
  id: PresenterPersonaId;
  label: string;
  roleTitle: string;
  scriptCategory: VoiceoverScriptCategory;
  recommendedFrameId: Smart3DPresenterFrameId;
  sampleHint: string;
}

export const PRESENTER_PERSONAS: readonly PresenterPersonaPreset[] = [
  {
    id: 'pastor',
    label: 'Pastor',
    roleTitle: 'Minister / Church Host',
    scriptCategory: 'church',
    recommendedFrameId: 'gold-minister-ring',
    sampleHint: 'Sunday Service, Revival Vigil, Shiloh, or Harvest invite',
  },
  {
    id: 'dj',
    label: 'DJ',
    roleTitle: 'DJ / Club Promoter',
    scriptCategory: 'club',
    recommendedFrameId: 'neon-dj-ring',
    sampleHint: 'Detty December party, Afrobeats rave, VIP table promo',
  },
  {
    id: 'founder',
    label: 'Founder',
    roleTitle: 'Founder / Brand CEO',
    scriptCategory: 'product',
    recommendedFrameId: 'chrome-street-frame',
    sampleHint: 'Product launch, SaaS pitch, brand drop announcement',
  },
  {
    id: 'realtor',
    label: 'Realtor',
    roleTitle: 'Luxury Property Advisor',
    scriptCategory: 'real_estate',
    recommendedFrameId: 'gold-cathedral-arch',
    sampleHint: 'Lekki duplex tour, off-plan investment, estate open house',
  },
] as const;

type AudioSourceMode = 'script' | 'artboard-voiceover' | 'upload-audio';

interface TalkingPresenterSectionProps {
  activeArtboard: Artboard | undefined;
  timelineLayers: Layer[];
}

export const TalkingPresenterSection: React.FC<TalkingPresenterSectionProps> = ({ activeArtboard, timelineLayers }) => {
  const [persona, setPersona] = useState<PresenterPersonaId>('pastor');
  const [model, setModel] = useState<AvatarLipSyncModelId>('fal-ai/bytedance/omnihuman');

  // Portrait (OmniHuman) or source speaker video (LipSync)
  const [portraitSrc, setPortraitSrc] = useState<string>('');
  const [portraitLabel, setPortraitLabel] = useState<string>('');
  const [sourceVideoSrc, setSourceVideoSrc] = useState<string>('');
  const [sourceVideoLabel, setSourceVideoLabel] = useState<string>('');

  // Audio pairing
  const [audioMode, setAudioMode] = useState<AudioSourceMode>('script');
  const [script, setScript] = useState<string>(() => activeArtboard?.motionSettings?.voiceoverTrack?.scriptText || '');
  const [voicePresetId, setVoicePresetId] = useState<string>(VOICEOVER_VOICE_PRESETS[0].id);
  const [voiceModel, setVoiceModel] = useState<VoiceoverModelId>('fal-ai/minimax/speech-02-turbo');
  const [uploadedAudioTrack, setUploadedAudioTrack] = useState<ArtboardAudioTrack | null>(null);
  const [isDrafting, setIsDrafting] = useState<boolean>(false);
  const [isDecodingAudio, setIsDecodingAudio] = useState<boolean>(false);

  // Smart 3D Photo Frame Auto-Clip & Fallback PiP
  const [autoClipToFrame, setAutoClipToFrame] = useState<boolean>(true);
  const [selectedFrameId, setSelectedFrameId] = useState<string>('');
  const [fallbackShape, setFallbackShape] = useState<'circle' | 'rounded' | 'rect'>('circle');
  const [fallbackPlacement, setFallbackPlacement] = useState<'bottom-right' | 'bottom-left' | 'center-hero'>(
    'bottom-right'
  );

  // Job state
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progress, setProgress] = useState<AvatarJobProgress | null>(null);
  const [upgradeNotice, setUpgradeNotice] = useState<string>('');
  const abortRef = useRef<AbortController | null>(null);
  const sectionRef = useRef<HTMLDivElement | null>(null);

  const layers = useMemo(() => activeArtboard?.layers || [], [activeArtboard?.layers]);
  const existingVoiceover = activeArtboard?.motionSettings?.voiceoverTrack || null;
  const activePersonaSpec = PRESENTER_PERSONAS.find((p) => p.id === persona) || PRESENTER_PERSONAS[0];
  const modelSpec = getAvatarModelSpec(model);
  const isPortraitMode = modelSpec.mode === 'portrait_to_video';

  // Detect hollow 3D Gold / Neon / Chrome Photo Frames on the current artboard
  const hollowFrames = useMemo(() => getHollowSmartPhotoFrames(layers), [layers]);

  // Detect candidate portrait image layers already on the canvas (excluding hollow frames & backgrounds)
  const canvasPortraitLayers = useMemo<ImageLayer[]>(() => {
    const abW = activeArtboard?.width || 1080;
    const abH = activeArtboard?.height || 1080;
    return layers.filter((l): l is ImageLayer => {
      if (l.type !== 'image' || l.visible === false || !l.src || l.videoSrc) {
        return false;
      }
      if (isHollowSmartPhotoFrame(l)) {
        return false;
      }
      if (l.aiProvenance?.role === 'background') {
        return false;
      }
      const isFullBg =
        l.width >= abW * 0.94 &&
        l.height >= abH * 0.94 &&
        /bg|background|backdrop|rays|bokeh|border/i.test(l.name || '');
      return !isFullBg;
    });
  }, [layers, activeArtboard?.width, activeArtboard?.height]);

  // Existing video layers (for LipSync input OR active presenter management)
  const canvasVideoLayers = useMemo<Array<ImageLayer & { videoSrc: string }>>(
    () => layers.filter((l): l is ImageLayer & { videoSrc: string } => isVideoImageLayer(l)),
    [layers]
  );

  // Keep selectedFrameId synchronized with detected hollow 3D frames
  useEffect(() => {
    if (hollowFrames.length === 0) {
      if (selectedFrameId) {
        setSelectedFrameId('');
      }
      return;
    }
    if (!hollowFrames.some((f) => f.id === selectedFrameId)) {
      setSelectedFrameId(hollowFrames[0].id);
    }
  }, [hollowFrames, selectedFrameId]);

  // Listen for FloatingLayerToolbar "Talking PiP" shortcut targeting a specific 3D frame
  useEffect(() => {
    const handleFocusPresenter = (ev: Event) => {
      const detail = (ev as CustomEvent<{ frameId?: string }>).detail;
      if (detail?.frameId) {
        setSelectedFrameId(detail.frameId);
        setAutoClipToFrame(true);
      }
      sectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    };
    window.addEventListener('focus-talking-presenter', handleFocusPresenter);
    return () => window.removeEventListener('focus-talking-presenter', handleFocusPresenter);
  }, []);

  // Switch off 'artboard-voiceover' mode if track gets removed
  useEffect(() => {
    if (audioMode === 'artboard-voiceover' && !existingVoiceover) {
      setAudioMode('script');
    }
  }, [audioMode, existingVoiceover]);

  const combinedCreditCost = modelSpec.credits + (audioMode === 'script' ? getFalModelCreditCost(voiceModel) : 0);

  const handleSelectPersona = (nextPersona: PresenterPersonaId) => {
    setPersona(nextPersona);
    const spec = PRESENTER_PERSONAS.find((p) => p.id === nextPersona) || PRESENTER_PERSONAS[0];
    const matchingVoice = VOICEOVER_VOICE_PRESETS.find((v) => v.recommendedCategory === spec.scriptCategory);
    if (matchingVoice) {
      setVoicePresetId(matchingVoice.id);
    }
  };

  const handlePortraitFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (dataUrl) {
        setPortraitSrc(dataUrl);
        setPortraitLabel(file.name.replace(/\.[^.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSourceVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    const url = URL.createObjectURL(file);
    setSourceVideoSrc(url);
    setSourceVideoLabel(file.name.replace(/\.[^.]+$/, ''));
  };

  const handleUploadSpeechAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    setIsDecodingAudio(true);
    try {
      const { track } = await motionAudioEngine.decodeAndAnalyzeFile(file, 96);
      setUploadedAudioTrack(track);
      setAudioMode('upload-audio');
      useStore.getState().addToast?.(`Loaded speech audio "${file.name}" (${track.duration.toFixed(1)}s).`, 'success');
    } catch {
      useStore.getState().addToast?.('Could not read audio file. Upload a valid MP3 or WAV track.', 'error');
    } finally {
      setIsDecodingAudio(false);
    }
  };

  const handleAutoWriteScript = async () => {
    if (isDrafting) {
      return;
    }
    setIsDrafting(true);
    try {
      const targetDur = Math.max(5, Math.min(12, Math.round(getArtboardMotionDuration(timelineLayers, 8))));
      const drafted = await generateVoiceoverScript({
        category: activePersonaSpec.scriptCategory,
        artboard: activeArtboard,
        targetDurationSec: targetDur,
      });
      setScript(drafted);
      setAudioMode('script');
      useStore
        .getState()
        .addToast?.(`${activePersonaSpec.label} presenter script drafted from your canvas.`, 'success');
    } catch {
      useStore.getState().addToast?.('Could not draft script. Type your presenter lines directly.', 'error');
    } finally {
      setIsDrafting(false);
    }
  };

  const handleAdd3DFrameToCanvas = (presetId: Smart3DPresenterFrameId) => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    const frameLayer = createSmart3DPhotoFrameLayer({
      presetId,
      artboardWidth: activeArtboard.width || 1080,
      artboardHeight: activeArtboard.height || 1920,
      placement: fallbackPlacement,
    });
    st.saveToHistory?.();
    useStore.setState((state) => ({
      artboards: state.artboards.map((ab) =>
        ab.id === activeArtboard.id ? { ...ab, layers: [...(ab.layers || []), frameLayer] } : ab
      ),
    }));
    setSelectedFrameId(frameLayer.id);
    setAutoClipToFrame(true);
    st.addToast?.(`Added "${frameLayer.name}" — ready for auto-clipping your talking presenter.`, 'success');
  };

  const handleReclipExistingVideoIntoFrame = (videoLayer: ImageLayer & { videoSrc: string }, frameId: string) => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    // Remove standalone copy if it is not already the slot for this frame, then slot cleanly behind frame
    const filteredLayers = (activeArtboard.layers || []).filter((l) => l.id !== videoLayer.id);
    const slotted = slotVideoIntoHollowFrameLayers(filteredLayers, frameId, {
      videoUrl: videoLayer.videoSrc,
      posterUrl: videoLayer.src,
      name: (videoLayer.name || 'Talking Presenter').replace(/\s*\(In 3D Frame\)$/i, ''),
      durationSec: videoLayer.videoDuration,
      muted: videoLayer.videoMuted,
      loop: videoLayer.videoLoop,
    });
    if (!slotted) {
      st.addToast?.('Could not find target hollow 3D frame on this artboard.', 'error');
      return;
    }
    st.saveToHistory?.();
    useStore.setState((state) => ({
      artboards: state.artboards.map((ab) =>
        ab.id === activeArtboard.id ? { ...ab, layers: slotted.nextLayers } : ab
      ),
      selectedLayerIds: [slotted.presenterLayer.id],
    }));
    st.addToast?.(`Auto-clipped "${videoLayer.name}" inside "${slotted.frameLayer.name}".`, 'success');
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setProgress(null);
  };

  const handleGeneratePresenter = async () => {
    if (!activeArtboard || isRunning) {
      return;
    }
    const st = useStore.getState();

    if (isPortraitMode && !portraitSrc.trim()) {
      st.addToast?.('Upload or pick a presenter portrait photo first.', 'info');
      return;
    }
    if (!isPortraitMode && !sourceVideoSrc.trim()) {
      st.addToast?.('Upload or select a source speaker video for lip-sync first.', 'info');
      return;
    }

    if (audioMode === 'script' && !script.trim()) {
      st.addToast?.('Type a presenter script or click Auto-Write first.', 'info');
      return;
    }
    if (audioMode === 'artboard-voiceover' && !existingVoiceover?.url) {
      st.addToast?.('No existing artboard voiceover found. Switch to Script or Upload Audio.', 'info');
      return;
    }
    if (audioMode === 'upload-audio' && !uploadedAudioTrack?.url) {
      st.addToast?.('Upload an MP3 or WAV speech track first.', 'info');
      return;
    }

    setUpgradeNotice('');
    setIsRunning(true);
    const controller = createAvatarJobController();
    abortRef.current = controller;

    try {
      let resolvedTrack: ArtboardAudioTrack;
      if (audioMode === 'script') {
        setProgress({
          stage: 'preparing',
          percent: 3,
          message: `Synthesizing ${activePersonaSpec.label} voiceover...`,
          elapsedMs: 0,
        });
        const { track } = await generateVoiceoverTrack({
          text: script.trim(),
          model: voiceModel,
          voicePresetId,
          onStatus: (msg) =>
            setProgress({
              stage: 'preparing',
              percent: 6,
              message: msg,
              elapsedMs: 0,
            }),
        });
        resolvedTrack = track;
      } else if (audioMode === 'artboard-voiceover' && existingVoiceover) {
        resolvedTrack = existingVoiceover;
      } else {
        resolvedTrack = uploadedAudioTrack!;
      }

      const avatarResult = await generateTalkingAvatar({
        model,
        audioUrl: resolvedTrack.url,
        imageUrl: isPortraitMode ? portraitSrc : undefined,
        videoUrl: !isPortraitMode ? sourceVideoSrc : undefined,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      const latestAb = useStore.getState().artboards.find((a) => a.id === activeArtboard.id) || activeArtboard;
      const presenterName = portraitLabel
        ? `${portraitLabel} (${activePersonaSpec.label} Presenter)`
        : `${activePersonaSpec.label} Talking Presenter`;

      // Mute <video> element when we attach the exact synced studio audio as voiceoverTrack
      // so live preview & MP4 export never double-play audio with echo.
      const placementResult = placeTalkingPresenterOnArtboard(latestAb.layers || [], {
        artboardWidth: latestAb.width || 1080,
        artboardHeight: latestAb.height || 1920,
        videoUrl: avatarResult.videoUrl,
        posterUrl: isPortraitMode ? portraitSrc : undefined,
        name: presenterName,
        durationSec: Math.max(4, Math.ceil(resolvedTrack.duration || 8)),
        muted: true,
        autoClipToFrame,
        targetFrameId: selectedFrameId || null,
        fallbackShape,
        fallbackPlacement,
      });

      st.saveToHistory?.();
      useStore.setState((state) => ({
        artboards: state.artboards.map((ab) =>
          ab.id === latestAb.id
            ? {
                ...ab,
                layers: placementResult.nextLayers,
                motionSettings: {
                  ...(ab.motionSettings || {}),
                  voiceoverTrack: resolvedTrack,
                },
              }
            : ab
        ),
        selectedLayerIds: [placementResult.presenterLayer.id],
      }));

      st.setShowMotionTimeline?.(true);
      const playbackDur = Math.max(
        getArtboardMotionDuration(placementResult.nextLayers, 5),
        Math.ceil(resolvedTrack.duration || 8)
      );
      st.playMotionFromStart?.(playbackDur);

      st.addToast?.(
        placementResult.clippedToFrame
          ? `Talking ${activePersonaSpec.label} auto-clipped inside "${placementResult.clippedToFrame.name}" & synced to Timeline.`
          : `Talking ${activePersonaSpec.label} PiP added & synced to Timeline.`,
        'success'
      );
    } catch (err: unknown) {
      if (err instanceof FalAvatarError) {
        if (err.code === 'CANCELLED') {
          st.addToast?.('Talking presenter generation cancelled.', 'info');
        } else if (err.code === 'PAID_PLAN_REQUIRED') {
          setUpgradeNotice(err.message);
          st.addToast?.(err.message, 'error');
        } else {
          st.addToast?.(err.message, 'error');
        }
      } else {
        st.addToast?.(err instanceof Error ? err.message : 'Talking presenter generation failed.', 'error');
      }
    } finally {
      abortRef.current = null;
      setIsRunning(false);
    }
  };

  const canGenerate =
    Boolean(activeArtboard) &&
    (isPortraitMode ? Boolean(portraitSrc.trim()) : Boolean(sourceVideoSrc.trim())) &&
    ((audioMode === 'script' && Boolean(script.trim())) ||
      (audioMode === 'artboard-voiceover' && Boolean(existingVoiceover?.url)) ||
      (audioMode === 'upload-audio' && Boolean(uploadedAudioTrack?.url)));

  return (
    <div
      ref={sectionRef}
      data-testid="talking-presenter-section"
      className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/[0.08]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
          <Icons.Film className="w-3.5 h-3.5 text-zinc-400" /> Talking Presenter PiP
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[9px] font-medium text-zinc-300 uppercase tracking-wide whitespace-nowrap">
            Pro
          </span>
          <span
            data-testid="presenter-credit-badge"
            className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-zinc-400 whitespace-nowrap"
          >
            {formatCreditCost(combinedCreditCost)}
          </span>
        </div>
      </div>

      <p className="text-[10.5px] text-zinc-400 leading-relaxed">
        Upload or pick a portrait (Pastor, DJ, Founder, Realtor), pair with a voiceover script or speech audio, and
        auto-clip the talking presenter inside any hollow 3D Gold or Neon Photo Frame.
      </p>

      {/* Presenter Persona Presets */}
      <div className="space-y-1">
        <label className="text-[10px] text-zinc-400 font-medium block">Presenter Role Preset</label>
        <div className="grid grid-cols-4 gap-1">
          {PRESENTER_PERSONAS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`presenter-persona-${item.id}`}
              onClick={() => handleSelectPersona(item.id)}
              className={`py-1.5 px-1.5 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer ${
                persona === item.id
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="text-[9px] text-zinc-500 block">{activePersonaSpec.sampleHint}</span>
      </div>

      {/* Avatar / Lip-Sync Engine Selector */}
      <div className="space-y-1">
        <label htmlFor="presenter-engine-select" className="text-[10px] text-zinc-400 font-medium block">
          Avatar &amp; Lip-Sync Engine
        </label>
        <select
          id="presenter-engine-select"
          value={model}
          onChange={(e) => setModel(e.target.value as AvatarLipSyncModelId)}
          className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
        >
          {AVATAR_LIPSYNC_MODELS.map((m) => (
            <option key={m.id} value={m.id} className="bg-[#111113] text-white">
              {m.shortLabel} ({formatCreditCost(m.credits)}) - {m.mode === 'portrait_to_video' ? 'Photo' : 'Video Dub'}
            </option>
          ))}
        </select>
      </div>

      {/* Step 1: Portrait Photo (OmniHuman) OR Source Speaker Video (LipSync) */}
      {isPortraitMode ? (
        <div className="space-y-2 p-2.5 rounded-lg bg-black/30 border border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-medium text-zinc-300">1. Presenter Portrait</span>
            <label className="px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-zinc-200 text-[9px] font-medium cursor-pointer transition-colors">
              <span>{portraitSrc ? 'Replace Photo' : 'Upload Portrait'}</span>
              <input
                type="file"
                data-testid="presenter-portrait-upload"
                accept="image/*"
                className="hidden"
                onChange={handlePortraitFileUpload}
              />
            </label>
          </div>

          {portraitSrc && (
            <div className="flex items-center gap-2 p-1.5 rounded bg-white/[0.04] border border-white/[0.08]">
              <img
                src={portraitSrc}
                alt={portraitLabel || 'Selected presenter portrait'}
                className="w-10 h-10 rounded-full object-cover border border-white/25 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-medium text-zinc-100 truncate">
                  {portraitLabel || `${activePersonaSpec.label} Portrait`}
                </div>
                <div className="text-[9px] text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Ready for synthesis
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPortraitSrc('');
                  setPortraitLabel('');
                }}
                className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                title="Clear portrait"
              >
                <Icons.X className="w-3 h-3" />
              </button>
            </div>
          )}

          {canvasPortraitLayers.length > 0 && (
            <div className="space-y-1">
              <span className="text-[9px] text-zinc-500 block">Or pick an image from canvas:</span>
              <div className="flex flex-wrap gap-1.5">
                {canvasPortraitLayers.slice(0, 6).map((layer) => {
                  const isPicked = portraitSrc === layer.src;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      data-testid={`pick-canvas-portrait-${layer.id}`}
                      onClick={() => {
                        setPortraitSrc(layer.src);
                        setPortraitLabel(layer.name || 'Canvas Portrait');
                      }}
                      className={`flex items-center gap-1.5 pr-2 pl-1 py-1 rounded-lg border text-[9px] font-medium transition-colors cursor-pointer max-w-[140px] ${
                        isPicked
                          ? 'bg-white/[0.12] border-white/30 text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <img src={layer.src} alt="" className="w-5 h-5 rounded-full object-cover shrink-0" />
                      <span className="truncate">{layer.name || 'Portrait'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2 p-2.5 rounded-lg bg-black/30 border border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-medium text-zinc-300">1. Source Video Clip</span>
            <label className="px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-zinc-200 text-[9px] font-medium cursor-pointer transition-colors">
              <span>{sourceVideoSrc ? 'Replace Video' : 'Upload MP4'}</span>
              <input
                type="file"
                data-testid="presenter-video-upload"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={handleSourceVideoUpload}
              />
            </label>
          </div>
          {sourceVideoSrc && (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-white/[0.04] border border-white/[0.08] text-[10px]">
              <span className="text-zinc-200 font-medium truncate">{sourceVideoLabel || 'Uploaded video clip'}</span>
              <button
                type="button"
                onClick={() => {
                  setSourceVideoSrc('');
                  setSourceVideoLabel('');
                }}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <Icons.X className="w-3 h-3" />
              </button>
            </div>
          )}
          {canvasVideoLayers.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {canvasVideoLayers.map((vl) => (
                <button
                  key={vl.id}
                  type="button"
                  onClick={() => {
                    setSourceVideoSrc(vl.videoSrc);
                    setSourceVideoLabel(vl.name || 'Canvas Video');
                  }}
                  className={`px-2 py-1 rounded border text-[9px] font-medium cursor-pointer ${
                    sourceVideoSrc === vl.videoSrc
                      ? 'bg-white/[0.12] border-white/30 text-white'
                      : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
                  }`}
                >
                  {vl.name || 'Canvas Video'}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Audio / Voiceover Pairing */}
      <div className="space-y-2 p-2.5 rounded-lg bg-black/30 border border-white/[0.08]">
        <span className="text-[10px] font-medium text-zinc-300 block">2. Voiceover Script or Audio</span>
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setAudioMode('script')}
            className={`py-1 px-1.5 rounded-lg text-[9px] font-medium border transition-colors cursor-pointer ${
              audioMode === 'script'
                ? 'bg-white text-zinc-950 border-white'
                : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
            }`}
          >
            AI Script
          </button>
          <button
            type="button"
            disabled={!existingVoiceover}
            onClick={() => setAudioMode('artboard-voiceover')}
            className={`py-1 px-1.5 rounded-lg text-[9px] font-medium border transition-colors cursor-pointer disabled:opacity-40 ${
              audioMode === 'artboard-voiceover'
                ? 'bg-white text-zinc-950 border-white'
                : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
            }`}
          >
            Artboard VO
          </button>
          <button
            type="button"
            onClick={() => setAudioMode('upload-audio')}
            className={`py-1 px-1.5 rounded-lg text-[9px] font-medium border transition-colors cursor-pointer ${
              audioMode === 'upload-audio'
                ? 'bg-white text-zinc-950 border-white'
                : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
            }`}
          >
            Upload Audio
          </button>
        </div>

        {audioMode === 'script' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[9px] text-zinc-500">Est. ~{estimateVoiceoverDurationSec(script, 1)}s speech</span>
              <button
                type="button"
                data-testid="presenter-auto-script-btn"
                disabled={isDrafting}
                onClick={handleAutoWriteScript}
                className="text-[9px] font-medium text-zinc-200 hover:text-white disabled:opacity-50 cursor-pointer flex items-center gap-1"
              >
                <Icons.Sparkles className="w-3 h-3 text-zinc-400" />
                {isDrafting ? 'Writing...' : `Auto-Write for ${activePersonaSpec.label}`}
              </button>
            </div>
            <textarea
              aria-label="Talking Presenter Voiceover Script"
              data-testid="presenter-script-input"
              rows={3}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder={`Type what your ${activePersonaSpec.label.toLowerCase()} presenter should say...`}
              className="w-full rounded-lg bg-black/50 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2.5 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500 resize-none"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Presenter Voice"
                value={voicePresetId}
                onChange={(e) => setVoicePresetId(e.target.value)}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1 text-[9px] text-zinc-100 cursor-pointer"
              >
                {VOICEOVER_VOICE_PRESETS.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#111113] text-white">
                    {v.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Voiceover TTS Engine"
                value={voiceModel}
                onChange={(e) => setVoiceModel(e.target.value as VoiceoverModelId)}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1 text-[9px] text-zinc-100 cursor-pointer"
              >
                {VOICEOVER_MODELS.map((m) => (
                  <option key={m.id} value={m.id} className="bg-[#111113] text-white">
                    {m.shortLabel} ({formatCreditCost(getFalModelCreditCost(m.id))})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {audioMode === 'artboard-voiceover' && existingVoiceover && (
          <div className="px-2.5 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[10px] text-zinc-200 flex items-center justify-between">
            <span className="truncate font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              {existingVoiceover.name}
            </span>
            <span className="font-mono text-[9px] text-zinc-400 shrink-0">
              {existingVoiceover.duration.toFixed(1)}s
            </span>
          </div>
        )}

        {audioMode === 'upload-audio' && (
          <div className="space-y-1.5">
            <label className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-200 text-[10px] font-medium cursor-pointer transition-colors">
              <Icons.Mic className="w-3 h-3 text-zinc-400" />
              <span>
                {isDecodingAudio
                  ? 'Reading audio...'
                  : uploadedAudioTrack
                    ? `Replace: ${uploadedAudioTrack.name} (${uploadedAudioTrack.duration.toFixed(1)}s)`
                    : 'Upload MP3 / WAV Speech Track'}
              </span>
              <input
                type="file"
                data-testid="presenter-audio-upload"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
                className="hidden"
                onChange={handleUploadSpeechAudio}
              />
            </label>
          </div>
        )}
      </div>

      {/* Step 3: Smart 3D Photo Frame Auto-Clip */}
      <div className="space-y-2 p-2.5 rounded-lg bg-black/30 border border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium text-zinc-300">3. Smart 3D Frame Auto-Clip</span>
          {hollowFrames.length > 0 && (
            <span
              data-testid="detected-3d-frame-badge"
              className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[8.5px] font-medium text-emerald-300"
            >
              {hollowFrames.length} Frame{hollowFrames.length > 1 ? 's' : ''} Found
            </span>
          )}
        </div>

        {hollowFrames.length > 0 ? (
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-[10px] text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                data-testid="presenter-autoclip-toggle"
                checked={autoClipToFrame}
                onChange={(e) => setAutoClipToFrame(e.target.checked)}
                className="accent-white cursor-pointer"
              />
              <span>Auto-clip presenter behind hollow 3D Photo Frame</span>
            </label>
            {autoClipToFrame && (
              <select
                aria-label="Target Hollow 3D Photo Frame"
                data-testid="presenter-target-frame-select"
                value={selectedFrameId}
                onChange={(e) => setSelectedFrameId(e.target.value)}
                className="w-full rounded-lg bg-black/50 border border-white/[0.12] px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
              >
                {hollowFrames.map((frame) => (
                  <option key={frame.id} value={frame.id} className="bg-[#111113] text-white">
                    {frame.name || 'Hollow 3D Photo Frame'}
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="text-[9px] text-zinc-500">
              No hollow 3D frame on canvas yet. Drop one in 1 click to auto-clip your presenter inside its 3D rim:
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {SMART_3D_PRESENTER_FRAMES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`add-3d-frame-${preset.id}`}
                  onClick={() => handleAdd3DFrameToCanvas(preset.id)}
                  className={`py-1.5 px-2 rounded-lg text-[9px] font-medium border transition-colors cursor-pointer flex items-center justify-between ${
                    preset.id === activePersonaSpec.recommendedFrameId
                      ? 'bg-white/[0.12] border-white/30 text-white hover:bg-white/[0.18]'
                      : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
                  }`}
                >
                  <span>+ {preset.shortLabel}</span>
                  {preset.id === activePersonaSpec.recommendedFrameId && (
                    <span className="text-[7.5px] uppercase text-zinc-400 font-semibold">Match</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Standalone PiP fallback layout when no frame or auto-clip unchecked */}
        {(hollowFrames.length === 0 || !autoClipToFrame) && (
          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/[0.06]">
            <div>
              <label className="text-[9px] text-zinc-500 block mb-0.5">PiP Shape</label>
              <select
                aria-label="Fallback PiP Shape"
                value={fallbackShape}
                onChange={(e) => setFallbackShape(e.target.value as 'circle' | 'rounded' | 'rect')}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1 text-[9px] text-zinc-100 cursor-pointer"
              >
                <option value="circle" className="bg-[#111113] text-white">
                  Circle Badge
                </option>
                <option value="rounded" className="bg-[#111113] text-white">
                  Rounded Card
                </option>
                <option value="rect" className="bg-[#111113] text-white">
                  Square PiP
                </option>
              </select>
            </div>
            <div>
              <label className="text-[9px] text-zinc-500 block mb-0.5">PiP Position</label>
              <select
                aria-label="Fallback PiP Position"
                value={fallbackPlacement}
                onChange={(e) => setFallbackPlacement(e.target.value as 'bottom-right' | 'bottom-left' | 'center-hero')}
                className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1 text-[9px] text-zinc-100 cursor-pointer"
              >
                <option value="bottom-right" className="bg-[#111113] text-white">
                  Bottom Right
                </option>
                <option value="bottom-left" className="bg-[#111113] text-white">
                  Bottom Left
                </option>
                <option value="center-hero" className="bg-[#111113] text-white">
                  Center Hero
                </option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Paid Plan Notice */}
      {upgradeNotice && (
        <div
          data-testid="presenter-upgrade-notice"
          className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-200"
        >
          {upgradeNotice}
        </div>
      )}

      {/* Progress & Cancel OR Generate Button */}
      {isRunning ? (
        <div className="space-y-2 p-2.5 rounded-lg bg-black/40 border border-white/[0.12]">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-zinc-200 font-medium truncate">
              {progress?.message || 'Synthesizing talking presenter...'}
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
            data-testid="cancel-presenter-btn"
            onClick={handleCancel}
            className="w-full py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-[10px] font-medium cursor-pointer"
          >
            Cancel Job
          </button>
        </div>
      ) : (
        <button
          type="button"
          data-testid="generate-talking-presenter-btn"
          disabled={!canGenerate}
          onClick={handleGeneratePresenter}
          className="w-full py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <Icons.Sparkles className="w-3.5 h-3.5" />
          <span>
            {autoClipToFrame && hollowFrames.length > 0
              ? `Generate & Clip in 3D Frame (${formatCreditCost(combinedCreditCost)})`
              : `Generate Talking Presenter (${formatCreditCost(combinedCreditCost)})`}
          </span>
        </button>
      )}

      {/* Active Presenter Video Layers Quick Controls */}
      {canvasVideoLayers.length > 0 && (
        <div className="space-y-1.5 p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08]">
          <span className="text-[9px] font-medium uppercase tracking-wider text-zinc-400 block">
            Active Video Layers ({canvasVideoLayers.length})
          </span>
          {canvasVideoLayers.map((vl) => (
            <div
              key={vl.id}
              className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded bg-black/40 border border-white/[0.06] text-[9px]"
            >
              <button
                type="button"
                onClick={() => useStore.getState().setSelectedLayerIds?.([vl.id])}
                className="text-left text-zinc-200 hover:text-white font-medium truncate flex-1 cursor-pointer"
              >
                {vl.name || 'Talking Presenter'}
              </button>
              <div className="flex items-center gap-1 shrink-0">
                {hollowFrames.length > 0 && selectedFrameId && !vl.id.startsWith('smart_slot_photo_') && (
                  <button
                    type="button"
                    onClick={() => handleReclipExistingVideoIntoFrame(vl, selectedFrameId)}
                    className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-zinc-200 font-medium cursor-pointer"
                    title="Auto-clip this video layer inside the selected hollow 3D frame"
                  >
                    Clip 3D
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    useStore.getState().updateLayer?.(vl.id, {
                      videoMuted: !(vl.videoMuted !== false),
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.15] text-zinc-200 font-medium cursor-pointer"
                >
                  {vl.videoMuted !== false ? 'Muted' : 'Audio'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
