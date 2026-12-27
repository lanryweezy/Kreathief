import React, { useState } from 'react';
import type { Artboard, ArtboardAudioTrack, ArtboardCaptionTrack, KaraokeCaptionStyle, Layer } from '../../../types';
import { Icons } from '../../../constants';
import { AI_CREDIT_COSTS, formatCreditCost } from '../../../config/creditCosts';
import { useStore } from '../../../store/useStore';
import type { MotionChoreographyPreset } from '../../../services/aiMotionDirector';
import {
  generateVoiceoverScript,
  generateVoiceoverTrack,
  transcribeAudioWithWhisper,
  type VoiceoverScriptCategory,
} from '../../../services/falAudioService';
import { buildReelArtboardFromFlyer } from '../../../services/flyerToReelService';
import { KARAOKE_STYLE_PRESETS } from '../../../utils/motion/karaokeCaptions';
import { getArtboardMotionDuration } from '../../../utils/motion/motionEngine';

interface AutoCaptionsAndReelSectionProps {
  activeArtboard: Artboard | undefined;
  timelineLayers: Layer[];
  bpm: number;
}

const REEL_VIBE_OPTIONS: ReadonlyArray<{
  id: MotionChoreographyPreset;
  label: string;
  scriptCat: VoiceoverScriptCategory;
}> = [
  { id: 'ad_hook', label: 'Viral Hook', scriptCat: 'product' },
  { id: 'concert_hype', label: 'Club / Hype', scriptCat: 'club' },
  { id: 'luxury', label: 'Church / Luxury', scriptCat: 'church' },
  { id: 'fintech_clean', label: 'Real Estate / Pro', scriptCat: 'real_estate' },
];

const HIGHLIGHT_SWATCHES = ['#FFD700', '#4ADE80', '#38BDF8', '#A855F7', '#F43F5E', '#FB923C'] as const;

export const AutoCaptionsAndReelSection: React.FC<AutoCaptionsAndReelSectionProps> = ({
  activeArtboard,
  timelineLayers,
  bpm,
}) => {
  const [reelPreset, setReelPreset] = useState<MotionChoreographyPreset>('ad_hook');
  const [includeVoiceover, setIncludeVoiceover] = useState<boolean>(false);
  const [includeCaptions, setIncludeCaptions] = useState<boolean>(false);
  const [isBuildingReel, setIsBuildingReel] = useState<boolean>(false);
  const [reelStatus, setReelStatus] = useState<string>('');

  const [captionStyle, setCaptionStyle] = useState<KaraokeCaptionStyle>(
    () => activeArtboard?.motionSettings?.captionTrack?.style || 'capcut-pop'
  );
  const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
  const [captionStatus, setCaptionStatus] = useState<string>('');

  const voiceoverTrack = activeArtboard?.motionSettings?.voiceoverTrack || null;
  const audioTrack = activeArtboard?.motionSettings?.audioTrack || null;
  const captionTrack = activeArtboard?.motionSettings?.captionTrack || null;
  const transcribableTrack: ArtboardAudioTrack | null = voiceoverTrack || audioTrack;

  const estimatedReelCredits =
    (includeVoiceover && !voiceoverTrack ? AI_CREDIT_COSTS.voiceoverFast : 0) +
    (includeCaptions ? AI_CREDIT_COSTS.whisperCaptions : 0);

  const updateCaptionTrack = (patch: Partial<ArtboardCaptionTrack> | null) => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    const prev = activeArtboard.motionSettings || {};
    if (patch === null) {
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: { ...prev, captionTrack: null },
      });
      return;
    }
    if (!prev.captionTrack) {
      return;
    }
    st.updateArtboard?.(activeArtboard.id, {
      motionSettings: {
        ...prev,
        captionTrack: { ...prev.captionTrack, ...patch },
      },
    });
  };

  const handleGenerateCaptions = async () => {
    if (!activeArtboard || !transcribableTrack || isTranscribing) {
      return;
    }
    setIsTranscribing(true);
    setCaptionStatus('Sending audio to Whisper...');
    const st = useStore.getState();

    try {
      const styleMeta = KARAOKE_STYLE_PRESETS.find((p) => p.id === captionStyle) || KARAOKE_STYLE_PRESETS[0];
      const generated = await transcribeAudioWithWhisper({
        audioUrl: transcribableTrack.url,
        style: styleMeta.id,
        fallbackScript: transcribableTrack.scriptText,
        fallbackDurationSec: transcribableTrack.duration,
        onStatus: (msg) => setCaptionStatus(msg),
      });
      const styledTrack: ArtboardCaptionTrack = {
        ...generated,
        highlightColor: styleMeta.highlightColor,
        textColor: styleMeta.textColor,
        uppercase: styleMeta.uppercase,
      };

      st.saveToHistory?.();
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: {
          ...(activeArtboard.motionSettings || {}),
          captionTrack: styledTrack,
        },
      });
      st.setShowMotionTimeline?.(true);
      const dur = Math.max(getArtboardMotionDuration(timelineLayers, 5), Math.ceil(transcribableTrack.duration || 5));
      st.playMotionFromStart?.(dur);
      st.addToast?.(`Whisper Auto-Captions synced (${styledTrack.words.length} words).`, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Whisper auto-captioning failed.';
      st.addToast?.(msg, 'error');
    } finally {
      setIsTranscribing(false);
      setCaptionStatus('');
    }
  };

  const handleTurnFlyerIntoReel = async () => {
    if (!activeArtboard || isBuildingReel) {
      return;
    }
    setIsBuildingReel(true);
    setReelStatus('Reflowing poster to 1080x1920...');
    const st = useStore.getState();

    try {
      let nextVoiceover: ArtboardAudioTrack | null = voiceoverTrack;
      let nextCaptions: ArtboardCaptionTrack | null = captionTrack;
      const vibeMeta = REEL_VIBE_OPTIONS.find((v) => v.id === reelPreset) || REEL_VIBE_OPTIONS[0];

      if (includeVoiceover && !nextVoiceover) {
        setReelStatus('Writing voiceover script from poster...');
        const script = await generateVoiceoverScript({
          category: vibeMeta.scriptCat,
          artboard: activeArtboard,
          targetDurationSec: 8,
        });
        const { track } = await generateVoiceoverTrack({
          text: script,
          model: 'fal-ai/minimax/speech-02-turbo',
          onStatus: (m) => setReelStatus(m),
        });
        nextVoiceover = track;
      }

      const audioSourceForCaptions = nextVoiceover || audioTrack;
      if (includeCaptions && audioSourceForCaptions) {
        const styleMeta = KARAOKE_STYLE_PRESETS.find((p) => p.id === captionStyle) || KARAOKE_STYLE_PRESETS[0];
        const cap = await transcribeAudioWithWhisper({
          audioUrl: audioSourceForCaptions.url,
          style: styleMeta.id,
          fallbackScript: audioSourceForCaptions.scriptText,
          fallbackDurationSec: audioSourceForCaptions.duration,
          onStatus: (m) => setReelStatus(m),
        });
        nextCaptions = {
          ...cap,
          highlightColor: styleMeta.highlightColor,
          textColor: styleMeta.textColor,
          uppercase: styleMeta.uppercase,
        };
      }

      const existingArtboards = st.artboards || [];
      const lastAb = existingArtboards[existingArtboards.length - 1];
      const nextX = lastAb ? (lastAb.x || 0) + (lastAb.width || 1080) + 120 : 0;

      const { artboard: reelArtboard, durationSec } = buildReelArtboardFromFlyer(activeArtboard, {
        preset: reelPreset,
        bpm,
        targetX: nextX,
        voiceoverTrack: nextVoiceover,
        captionTrack: nextCaptions,
      });

      st.saveToHistory?.();
      st.setArtboards([...existingArtboards, reelArtboard]);
      st.setActiveArtboardId(reelArtboard.id);
      st.setShowMotionTimeline?.(true);
      st.playMotionFromStart?.(durationSec);
      st.addToast?.(
        `9:16 Reel ready (${durationSec}s) with 3-stage choreography${nextVoiceover ? ' + voiceover' : ''}${nextCaptions ? ' + karaoke captions' : ''}.`,
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to build 9:16 Reel.';
      st.addToast?.(msg, 'error');
    } finally {
      setIsBuildingReel(false);
      setReelStatus('');
    }
  };

  return (
    <div className="space-y-4">
      {/* 1-Click "Turn Flyer into 9:16 Reel" Hero Card */}
      <div
        data-testid="flyer-to-reel-section"
        className="space-y-3 p-4 rounded-xl bg-surface-dark-3/60 border border-white/[0.08]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
            <Icons.Zap className="w-3.5 h-3.5 text-zinc-400" /> 1-Click Flyer to 9:16 Reel
          </span>
          <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-zinc-400">
            {formatCreditCost(estimatedReelCredits)}
          </span>
        </div>
        <p className="text-[10.5px] text-zinc-400 leading-relaxed">
          Clones &amp; reflows your poster to 1080x1920 vertical, applies 3-stage choreography + virtual camera, and
          launches Timeline playback instantly.
        </p>

        <div className="grid grid-cols-2 gap-1.5">
          {REEL_VIBE_OPTIONS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setReelPreset(v.id)}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer ${
                reelPreset === v.id
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5 pt-0.5">
          <label className="flex items-center justify-between text-[10px] text-zinc-300 cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeVoiceover}
                onChange={(e) => {
                  setIncludeVoiceover(e.target.checked);
                  if (!e.target.checked && !audioTrack && !voiceoverTrack) {
                    setIncludeCaptions(false);
                  }
                }}
                className="accent-white cursor-pointer"
              />
              <span>Auto-Voiceover from Poster</span>
            </span>
            <span className={`font-mono text-[9px] ${voiceoverTrack ? 'text-emerald-400' : 'text-zinc-500'}`}>
              {voiceoverTrack ? 'Attached' : formatCreditCost(AI_CREDIT_COSTS.voiceoverFast)}
            </span>
          </label>

          <label className="flex items-center justify-between text-[10px] text-zinc-300 cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeCaptions}
                disabled={!includeVoiceover && !transcribableTrack}
                onChange={(e) => setIncludeCaptions(e.target.checked)}
                className="accent-white cursor-pointer disabled:opacity-40"
              />
              <span className={!includeVoiceover && !transcribableTrack ? 'text-zinc-500' : ''}>
                Karaoke Auto-Captions (Whisper)
              </span>
            </span>
            <span className="font-mono text-[9px] text-zinc-500">
              {formatCreditCost(AI_CREDIT_COSTS.whisperCaptions)}
            </span>
          </label>
        </div>

        <button
          type="button"
          data-testid="turn-flyer-into-reel-btn"
          disabled={isBuildingReel || !activeArtboard}
          onClick={handleTurnFlyerIntoReel}
          className="w-full py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <Icons.Play className="w-3.5 h-3.5" />
          <span>{isBuildingReel ? reelStatus || 'Building 9:16 Reel...' : 'Turn Flyer into 9:16 Reel'}</span>
        </button>
      </div>

      {/* Whisper Word-Level Karaoke Auto-Captions Card */}
      <div
        data-testid="whisper-captions-section"
        className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/[0.08]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
            <Icons.Type className="w-3.5 h-3.5 text-zinc-400" /> Whisper Auto-Captions
          </span>
          <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-zinc-400">
            {formatCreditCost(AI_CREDIT_COSTS.whisperCaptions)}
          </span>
        </div>
        <p className="text-[10.5px] text-zinc-400 leading-relaxed">
          Word-level Whisper transcription rendered as CapCut-style karaoke word highlights on live canvas &amp; MP4
          export.
        </p>

        {/* Karaoke Style Presets */}
        <div className="grid grid-cols-2 gap-1.5">
          {KARAOKE_STYLE_PRESETS.map((preset) => {
            const currentStyle = captionTrack?.style || captionStyle;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setCaptionStyle(preset.id);
                  if (captionTrack) {
                    updateCaptionTrack({
                      style: preset.id,
                      highlightColor: preset.highlightColor,
                      textColor: preset.textColor,
                      uppercase: preset.uppercase,
                    });
                  }
                }}
                className={`py-1.5 px-2 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer flex items-center justify-between ${
                  currentStyle === preset.id
                    ? 'bg-white/[0.12] border-white/30 text-white'
                    : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
                }`}
              >
                <span>{preset.label}</span>
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                  style={{ backgroundColor: preset.highlightColor }}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-testid="generate-whisper-captions-btn"
          disabled={isTranscribing || !transcribableTrack || !activeArtboard}
          onClick={handleGenerateCaptions}
          className="w-full py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 text-[10.5px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
        >
          <Icons.Sparkles className="w-3.5 h-3.5" />
          <span>
            {isTranscribing
              ? captionStatus || 'Transcribing with Whisper...'
              : !transcribableTrack
                ? 'Attach Voiceover or Audio First'
                : captionTrack
                  ? `Re-Sync Captions (${formatCreditCost(AI_CREDIT_COSTS.whisperCaptions)})`
                  : `Generate Karaoke Captions (${formatCreditCost(AI_CREDIT_COSTS.whisperCaptions)})`}
          </span>
        </button>

        {/* Active Caption Tuning Controls */}
        {captionTrack && captionTrack.words.length > 0 && (
          <div
            data-testid="active-captions-controls"
            className="space-y-2.5 p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08]"
          >
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="text-zinc-200 font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                {captionTrack.words.length} timed words
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateCaptionTrack({ enabled: !captionTrack.enabled })}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-medium cursor-pointer ${
                    captionTrack.enabled ? 'bg-white/[0.12] text-white' : 'bg-white/[0.05] text-zinc-400'
                  }`}
                >
                  {captionTrack.enabled ? 'Visible' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => updateCaptionTrack(null)}
                  className="p-0.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                  title="Remove captions"
                >
                  <Icons.X className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex justify-between text-[9px] text-zinc-400 mb-0.5">
                  <span>Vertical Pos</span>
                  <span className="font-mono text-zinc-200">{Math.round((captionTrack.positionY ?? 0.74) * 100)}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Caption Vertical Position"
                  min={0.18}
                  max={0.88}
                  step={0.02}
                  value={captionTrack.positionY ?? 0.74}
                  onChange={(e) => updateCaptionTrack({ positionY: parseFloat(e.target.value) })}
                  className="w-full h-1 accent-white cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[9px] text-zinc-400 mb-0.5">
                  <span>Size</span>
                  <span className="font-mono text-zinc-200">{captionTrack.fontSize ?? 58}px</span>
                </div>
                <input
                  type="range"
                  aria-label="Caption Font Size"
                  min={36}
                  max={86}
                  step={2}
                  value={captionTrack.fontSize ?? 58}
                  onChange={(e) => updateCaptionTrack({ fontSize: parseInt(e.target.value, 10) })}
                  className="w-full h-1 accent-white cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] text-zinc-400">Highlight Color</span>
              <div className="flex items-center gap-1">
                {HIGHLIGHT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Highlight ${hex}`}
                    onClick={() => updateCaptionTrack({ highlightColor: hex })}
                    className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                      captionTrack.highlightColor === hex ? 'border-white scale-110' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
