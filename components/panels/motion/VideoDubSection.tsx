import React, { useMemo, useRef, useState } from 'react';
import type { Artboard, ArtboardAudioTrack, ImageLayer } from '../../../types';
import { Icons } from '../../../constants';
import { formatCreditCost } from '../../../config/creditCosts';
import { useStore } from '../../../store/useStore';
import { getArtboardMotionDuration } from '../../../utils/motion/motionEngine';
import { isVideoImageLayer } from '../../../utils/motion/videoBackdropSync';
import {
  VOICEOVER_MODELS,
  VOICEOVER_VOICE_PRESETS,
  buildTimedWordsFromScript,
  type VoiceoverModelId,
} from '../../../services/falAudioService';
import { FalAvatarError, createAvatarJobController } from '../../../services/falAvatarService';
import {
  DUB_TARGET_LANGUAGES,
  dubVideoToLanguage,
  estimateVideoDubCredits,
  getDubLanguageSpec,
  type DubTargetLanguageId,
  type VideoDubProgress,
} from '../../../services/videoDubService';

interface VideoDubSectionProps {
  activeArtboard: Artboard | undefined;
}

export const VideoDubSection: React.FC<VideoDubSectionProps> = ({ activeArtboard }) => {
  const [sourceMode, setSourceMode] = useState<'canvas' | 'upload'>('canvas');
  const [selectedLayerId, setSelectedLayerId] = useState<string>('');
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string>('');
  const [uploadedVideoName, setUploadedVideoName] = useState<string>('');

  const [targetLanguage, setTargetLanguage] = useState<DubTargetLanguageId>('fr');
  const [voiceModel, setVoiceModel] = useState<VoiceoverModelId>('fal-ai/elevenlabs/tts/multilingual-v2');
  const [voicePresetId, setVoicePresetId] = useState<string>('luxury-executive');
  const [lipSyncModel, setLipSyncModel] = useState<
    'fal-ai/sync-lipsync/v2' | 'fal-ai/kling-video/lipsync/audio-to-video'
  >('fal-ai/sync-lipsync/v2');
  const [transcriptOverride, setTranscriptOverride] = useState<string>('');
  const [syncCaptions, setSyncCaptions] = useState<boolean>(true);

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [progress, setProgress] = useState<VideoDubProgress | null>(null);
  const [lastTranslatedScript, setLastTranslatedScript] = useState<string>('');
  const [upgradeNotice, setUpgradeNotice] = useState<string>('');

  const abortRef = useRef<AbortController | null>(null);

  const layers = useMemo(() => activeArtboard?.layers || [], [activeArtboard?.layers]);
  const videoLayers = useMemo<Array<ImageLayer & { videoSrc: string }>>(
    () => layers.filter((l): l is ImageLayer & { videoSrc: string } => isVideoImageLayer(l)),
    [layers]
  );
  const backdropVideo = activeArtboard?.motionSettings?.videoBackdrop || null;
  const activeVoiceover = activeArtboard?.motionSettings?.voiceoverTrack || null;

  const resolvedCanvasSource = useMemo(() => {
    if (selectedLayerId === '__backdrop__' && backdropVideo?.src) {
      return {
        id: '__backdrop__',
        label: backdropVideo.name || 'AI Video Backdrop',
        url: backdropVideo.src,
        isBackdrop: true,
      };
    }
    const picked = videoLayers.find((v) => v.id === selectedLayerId) || videoLayers[0];
    if (picked) {
      return {
        id: picked.id,
        label: picked.name || 'Talking Video Layer',
        url: picked.videoSrc,
        isBackdrop: false,
      };
    }
    if (backdropVideo?.src) {
      return {
        id: '__backdrop__',
        label: backdropVideo.name || 'AI Video Backdrop',
        url: backdropVideo.src,
        isBackdrop: true,
      };
    }
    return null;
  }, [selectedLayerId, videoLayers, backdropVideo]);

  const activeSourceUrl = sourceMode === 'upload' ? uploadedVideoUrl : resolvedCanvasSource?.url || '';
  const estimatedCredits = estimateVideoDubCredits({
    voiceModel,
    lipSyncModel,
    skipWhisper: Boolean(transcriptOverride.trim()),
  });

  const handleLanguageChange = (langId: DubTargetLanguageId) => {
    setTargetLanguage(langId);
    const spec = getDubLanguageSpec(langId);
    setVoicePresetId(spec.recommendedVoicePresetId);
  };

  const handleVideoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    const blobUrl = URL.createObjectURL(file);
    setUploadedVideoUrl(blobUrl);
    setUploadedVideoName(file.name.replace(/\.[^.]+$/, ''));
    setSourceMode('upload');
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setProgress(null);
  };

  const handleRunDub = async () => {
    if (!activeArtboard || isRunning) {
      return;
    }
    const st = useStore.getState();
    if (!activeSourceUrl) {
      st.addToast?.('Pick a talking video layer on canvas or upload an MP4 clip first.', 'info');
      return;
    }

    setUpgradeNotice('');
    setIsRunning(true);
    const controller = createAvatarJobController();
    abortRef.current = controller;

    try {
      const result = await dubVideoToLanguage({
        videoUrl: activeSourceUrl,
        sourceAudioUrl: sourceMode === 'canvas' && activeVoiceover?.url ? activeVoiceover.url : undefined,
        targetLanguage,
        transcriptOverride: transcriptOverride.trim() || undefined,
        voiceModel,
        voicePresetId,
        lipSyncModel,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      setLastTranslatedScript(result.translatedScript);
      const langSpec = getDubLanguageSpec(targetLanguage);
      const latestAb = useStore.getState().artboards.find((a) => a.id === activeArtboard.id) || activeArtboard;
      const estimatedDur = Math.max(4, Math.min(30, Math.round(result.translatedScript.split(/\s+/).length / 2.4)));

      const dubbedAudioTrack: ArtboardAudioTrack = {
        id: `dub-vo-${Date.now()}`,
        name: `Dubbed Voiceover (${langSpec.shortLabel})`,
        url: result.dubbedAudioUrl,
        duration: activeVoiceover?.duration || estimatedDur,
        volume: 1,
        muted: false,
        kind: 'voiceover',
        peaks: Array.from({ length: 48 }, (_, i) => Number((0.25 + Math.abs(Math.sin(i * 0.7)) * 0.65).toFixed(2))),
        scriptText: result.translatedScript,
      };

      const nextCaptionTrack = syncCaptions
        ? {
            id: `dub-captions-${Date.now()}`,
            language: langSpec.ttsLanguageCode,
            fullText: result.translatedScript,
            words: buildTimedWordsFromScript(result.translatedScript, dubbedAudioTrack.duration),
            style: latestAb.motionSettings?.captionTrack?.style || ('capcut-pop' as const),
            enabled: true,
            positionY: latestAb.motionSettings?.captionTrack?.positionY ?? 0.74,
            fontSize: latestAb.motionSettings?.captionTrack?.fontSize ?? 58,
            wordsPerLine: latestAb.motionSettings?.captionTrack?.wordsPerLine ?? 4,
            highlightColor: latestAb.motionSettings?.captionTrack?.highlightColor || '#FFD700',
            textColor: latestAb.motionSettings?.captionTrack?.textColor || '#FFFFFF',
            uppercase: true,
            sourceAudioUrl: result.dubbedAudioUrl,
          }
        : latestAb.motionSettings?.captionTrack;

      let nextLayers = latestAb.layers || [];
      let nextBackdrop = latestAb.motionSettings?.videoBackdrop || null;

      if (sourceMode === 'canvas' && resolvedCanvasSource?.isBackdrop && nextBackdrop) {
        nextBackdrop = {
          ...nextBackdrop,
          src: result.dubbedVideoUrl,
          name: `${nextBackdrop.name || 'Video'} (${langSpec.shortLabel} Dub)`,
          muted: true,
        };
      } else if (sourceMode === 'canvas' && resolvedCanvasSource && !resolvedCanvasSource.isBackdrop) {
        nextLayers = nextLayers.map((l) =>
          l.id === resolvedCanvasSource.id && l.type === 'image'
            ? {
                ...l,
                videoSrc: result.dubbedVideoUrl,
                videoMuted: true,
                name: `${(l.name || 'Presenter').replace(/\s*\([A-Za-z]+ Dub\)$/i, '')} (${langSpec.shortLabel} Dub)`,
              }
            : l
        );
      } else {
        const w = latestAb.width || 1080;
        const h = latestAb.height || 1920;
        const boxSize = Math.round(Math.min(w, h) * 0.56);
        const dubbedLayer: ImageLayer = {
          id: `dubbed_video_${Date.now()}`,
          type: 'image',
          name: `${uploadedVideoName || 'Clip'} (${langSpec.shortLabel} Dub)`,
          src: '',
          videoSrc: result.dubbedVideoUrl,
          videoLoop: false,
          videoMuted: true,
          videoVolume: 1,
          videoStartOffset: 0,
          videoDuration: dubbedAudioTrack.duration,
          videoPlaybackRate: 1,
          isVideoBackdrop: false,
          x: Math.round((w - boxSize) / 2),
          y: Math.round((h - boxSize) / 2),
          width: boxSize,
          height: boxSize,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          flipX: false,
          flipY: false,
          cornerRadius: 24,
        };
        nextLayers = [...nextLayers, dubbedLayer];
      }

      st.saveToHistory?.();
      useStore.setState((state) => ({
        artboards: state.artboards.map((ab) =>
          ab.id === latestAb.id
            ? {
                ...ab,
                layers: nextLayers,
                motionSettings: {
                  ...(ab.motionSettings || {}),
                  videoBackdrop: nextBackdrop,
                  voiceoverTrack: dubbedAudioTrack,
                  captionTrack: nextCaptionTrack,
                },
              }
            : ab
        ),
      }));

      st.setShowMotionTimeline?.(true);
      st.playMotionFromStart?.(
        Math.max(getArtboardMotionDuration(nextLayers, 5), Math.ceil(dubbedAudioTrack.duration))
      );
      st.addToast?.(`Video dubbed & lip-synced into ${langSpec.shortLabel} successfully.`, 'success');
    } catch (err: unknown) {
      if (err instanceof FalAvatarError) {
        if (err.code === 'CANCELLED') {
          st.addToast?.('Video dubbing cancelled.', 'info');
        } else if (err.code === 'PAID_PLAN_REQUIRED') {
          setUpgradeNotice(err.message);
          st.addToast?.(err.message, 'error');
        } else {
          st.addToast?.(err.message, 'error');
        }
      } else {
        st.addToast?.(err instanceof Error ? err.message : 'Video dubbing failed.', 'error');
      }
    } finally {
      abortRef.current = null;
      setIsRunning(false);
    }
  };

  return (
    <div
      data-testid="video-dub-section"
      className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/[0.08]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
          <Icons.RefreshCw className="w-3.5 h-3.5 text-zinc-400" /> 1-Click Video Dubbing
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[9px] font-medium text-zinc-300 uppercase tracking-wide whitespace-nowrap">
            Pro
          </span>
          <span
            data-testid="video-dub-credit-badge"
            className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-zinc-400 whitespace-nowrap"
          >
            {formatCreditCost(estimatedCredits)}
          </span>
        </div>
      </div>

      <p className="text-[10.5px] text-zinc-400 leading-relaxed">
        Transcribe with Whisper, translate script, synthesize studio voiceover, and lip-sync via Sync v2 in English,
        Nigerian Pidgin, French, Spanish, or Arabic.
      </p>

      {/* Source Clip Selector */}
      <div className="space-y-1.5 p-2.5 rounded-lg bg-black/30 border border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium text-zinc-300">Source Talking Clip</span>
          <label className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-zinc-200 text-[9px] font-medium cursor-pointer transition-colors">
            <span>{uploadedVideoUrl ? 'Replace MP4' : 'Upload Clip'}</span>
            <input
              type="file"
              data-testid="video-dub-upload-input"
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={handleVideoFileUpload}
            />
          </label>
        </div>

        {sourceMode === 'upload' && uploadedVideoUrl ? (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-white/[0.04] border border-white/[0.08] text-[10px]">
            <span className="text-zinc-200 font-medium truncate">{uploadedVideoName || 'Uploaded Clip'}</span>
            <button
              type="button"
              onClick={() => {
                setUploadedVideoUrl('');
                setUploadedVideoName('');
                setSourceMode('canvas');
              }}
              className="text-zinc-400 hover:text-white cursor-pointer"
            >
              <Icons.X className="w-3 h-3" />
            </button>
          </div>
        ) : videoLayers.length > 0 || backdropVideo?.src ? (
          <select
            aria-label="Canvas Video Clip to Dub"
            data-testid="video-dub-source-select"
            value={resolvedCanvasSource?.id || ''}
            onChange={(e) => {
              setSelectedLayerId(e.target.value);
              setSourceMode('canvas');
            }}
            className="w-full rounded-lg bg-black/50 border border-white/[0.1] px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
          >
            {videoLayers.map((vl) => (
              <option key={vl.id} value={vl.id} className="bg-[#111113] text-white">
                Layer: {vl.name || 'Talking Video'}
              </option>
            ))}
            {backdropVideo?.src && (
              <option value="__backdrop__" className="bg-[#111113] text-white">
                Backdrop: {backdropVideo.name || 'AI Video Backdrop'}
              </option>
            )}
          </select>
        ) : (
          <p className="text-[9px] text-zinc-500">
            Generate a Talking Presenter above or upload an MP4 speaker clip to localize it.
          </p>
        )}
      </div>

      {/* Target Language Picker */}
      <div className="space-y-1">
        <label className="text-[10px] text-zinc-400 font-medium block">Target Language</label>
        <div className="grid grid-cols-5 gap-1">
          {DUB_TARGET_LANGUAGES.map((lang) => (
            <button
              key={lang.id}
              type="button"
              data-testid={`dub-lang-${lang.id}`}
              onClick={() => handleLanguageChange(lang.id)}
              className={`py-1.5 px-1 rounded-lg text-[9px] font-medium border transition-colors cursor-pointer truncate ${
                targetLanguage === lang.id
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
              }`}
            >
              {lang.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Voice + Lip-Sync Engine Controls */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="space-y-0.5">
          <label htmlFor="dub-voice-model" className="text-[9px] text-zinc-400 font-medium block">
            Dub Voice Engine
          </label>
          <select
            id="dub-voice-model"
            value={voiceModel}
            onChange={(e) => setVoiceModel(e.target.value as VoiceoverModelId)}
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1 text-[9px] text-zinc-100 cursor-pointer"
          >
            {VOICEOVER_MODELS.map((m) => (
              <option key={m.id} value={m.id} className="bg-[#111113] text-white">
                {m.shortLabel} ({m.credits} cr)
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-0.5">
          <label htmlFor="dub-lipsync-model" className="text-[9px] text-zinc-400 font-medium block">
            Lip-Sync Engine
          </label>
          <select
            id="dub-lipsync-model"
            value={lipSyncModel}
            onChange={(e) =>
              setLipSyncModel(e.target.value as 'fal-ai/sync-lipsync/v2' | 'fal-ai/kling-video/lipsync/audio-to-video')
            }
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1 text-[9px] text-zinc-100 cursor-pointer"
          >
            <option value="fal-ai/sync-lipsync/v2" className="bg-[#111113] text-white">
              Sync LipSync v2 (50 cr)
            </option>
            <option value="fal-ai/kling-video/lipsync/audio-to-video" className="bg-[#111113] text-white">
              Kling LipSync (50 cr)
            </option>
          </select>
        </div>
      </div>

      <select
        aria-label="Dubbing Voice Preset"
        value={voicePresetId}
        onChange={(e) => setVoicePresetId(e.target.value)}
        className="w-full rounded-lg bg-black/40 border border-white/[0.1] px-2 py-1 text-[9px] text-zinc-100 cursor-pointer"
      >
        {VOICEOVER_VOICE_PRESETS.map((v) => (
          <option key={v.id} value={v.id} className="bg-[#111113] text-white">
            Voice: {v.label}
          </option>
        ))}
      </select>

      <input
        type="text"
        aria-label="Optional Source Transcript Override"
        data-testid="video-dub-transcript-override"
        value={transcriptOverride}
        onChange={(e) => setTranscriptOverride(e.target.value)}
        placeholder="Optional: paste source transcript (skips Whisper 1 cr)..."
        className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2.5 py-1.5 text-[9px] text-zinc-100 placeholder-zinc-500"
      />

      <label className="flex items-center gap-2 text-[10px] text-zinc-300 cursor-pointer">
        <input
          type="checkbox"
          checked={syncCaptions}
          onChange={(e) => setSyncCaptions(e.target.checked)}
          className="accent-white cursor-pointer"
        />
        <span>Auto-update Karaoke Captions in target language</span>
      </label>

      {lastTranslatedScript && (
        <div
          data-testid="video-dub-translated-preview"
          className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[9px] text-zinc-200"
        >
          <span className="font-medium uppercase text-zinc-400 block mb-0.5">Translated Script</span>
          <span>{lastTranslatedScript}</span>
        </div>
      )}

      {upgradeNotice && (
        <div
          data-testid="video-dub-upgrade-notice"
          className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-200"
        >
          {upgradeNotice}
        </div>
      )}

      {isRunning ? (
        <div className="space-y-2 p-2.5 rounded-lg bg-black/40 border border-white/[0.12]">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-zinc-200 font-medium truncate">{progress?.message || 'Dubbing video...'}</span>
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
            data-testid="cancel-dub-btn"
            onClick={handleCancel}
            className="w-full py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-[10px] font-medium cursor-pointer"
          >
            Cancel Dubbing
          </button>
        </div>
      ) : (
        <button
          type="button"
          data-testid="run-video-dub-btn"
          disabled={!activeArtboard || !activeSourceUrl}
          onClick={handleRunDub}
          className="w-full py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <Icons.Sparkles className="w-3.5 h-3.5" />
          <span>
            Dub Video to {getDubLanguageSpec(targetLanguage).shortLabel} ({formatCreditCost(estimatedCredits)})
          </span>
        </button>
      )}
    </div>
  );
};
