import React, { useState } from 'react';
import type { Artboard, ArtboardAudioTrack, Layer } from '../../../types';
import { Icons } from '../../../constants';
import { formatCreditCost, getFalModelCreditCost } from '../../../config/creditCosts';
import { useStore } from '../../../store/useStore';
import { getArtboardMotionDuration } from '../../../utils/motion/motionEngine';
import { motionAudioEngine } from '../../../utils/motion/motionAudioEngine';
import { AUDIO_MASTERING_PRESETS, type AudioMasteringPreset } from '../../../utils/motion/audioMastering';
import {
  AI_MUSIC_PRESETS,
  VIDEO_SFX_PRESETS,
  generateAiMusicTrack,
  generateVideoSfxTrack,
  getAiMusicPreset,
  type AiMusicPresetId,
  type VideoSfxPresetId,
} from '../../../services/falMusicSfxService';
import {
  buildProceduralSfxTrack,
  PROCEDURAL_SFX_KITS,
  type ProceduralSfxKitId,
} from '../../../utils/motion/proceduralSfxSynth';

interface SoundtrackAndSfxSectionProps {
  activeArtboard: Artboard | undefined;
  timelineLayers: Layer[];
  bpm: number;
  onBpmChange: (bpm: number) => void;
}

export const SoundtrackAndSfxSection: React.FC<SoundtrackAndSfxSectionProps> = ({
  activeArtboard,
  timelineLayers,
  bpm,
  onBpmChange,
}) => {
  const [subTab, setSubTab] = useState<'music' | 'sfx'>('music');
  const [musicPresetId, setMusicPresetId] = useState<AiMusicPresetId>('afrobeats');
  const [musicPrompt, setMusicPrompt] = useState<string>('');
  const [isGeneratingMusic, setIsGeneratingMusic] = useState<boolean>(false);
  const [musicStatus, setMusicStatus] = useState<string>('');

  const [sfxPresetId, setSfxPresetId] = useState<VideoSfxPresetId>('whooshes-hits');
  const [sfxPrompt, setSfxPrompt] = useState<string>('');
  const [isGeneratingSfx, setIsGeneratingSfx] = useState<boolean>(false);
  const [sfxStatus, setSfxStatus] = useState<string>('');
  const [proceduralKitId, setProceduralKitId] = useState<ProceduralSfxKitId>('swiss-minimal');

  const audioTrack: ArtboardAudioTrack | null = activeArtboard?.motionSettings?.audioTrack || null;
  const sfxTrack: ArtboardAudioTrack | null = activeArtboard?.motionSettings?.sfxTrack || null;
  const voiceoverTrack: ArtboardAudioTrack | null = activeArtboard?.motionSettings?.voiceoverTrack || null;
  const hasActiveVoiceover = Boolean(voiceoverTrack && !voiceoverTrack.muted);

  const naturalDur = Math.max(4, Math.min(30, Math.round(getArtboardMotionDuration(timelineLayers, 8))));
  const targetDurationSec = Math.max(naturalDur, voiceoverTrack ? Math.ceil(voiceoverTrack.duration || 0) : 0);

  const musicCredits = getFalModelCreditCost('fal-ai/stable-audio-25');
  const sfxCredits = getFalModelCreditCost('fal-ai/mmaudio-v2');

  const updateTrackField = (key: 'audioTrack' | 'sfxTrack', patch: Partial<ArtboardAudioTrack> | null) => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    const prev = activeArtboard.motionSettings || {};
    if (patch === null) {
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: { ...prev, [key]: null },
      });
      return;
    }
    const existing = prev[key];
    if (!existing) {
      return;
    }
    st.updateArtboard?.(activeArtboard.id, {
      motionSettings: {
        ...prev,
        [key]: { ...existing, ...patch },
      },
    });
  };

  const handleGenerateMusic = async () => {
    if (!activeArtboard || isGeneratingMusic) {
      return;
    }
    const st = useStore.getState();
    setIsGeneratingMusic(true);
    setMusicStatus('Starting Stable Audio 2.5...');
    try {
      const result = await generateAiMusicTrack({
        presetId: musicPresetId,
        customPrompt: musicPrompt,
        durationSec: targetDurationSec,
        onStatus: (msg) => setMusicStatus(msg),
      });

      const resolvedBpm = result.track.detectedBpm || getAiMusicPreset(musicPresetId).bpm;
      onBpmChange(resolvedBpm);
      st.saveToHistory?.();
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: {
          ...(activeArtboard.motionSettings || {}),
          bpm: resolvedBpm,
          audioTrack: result.track,
        },
      });
      st.setShowMotionTimeline?.(true);
      st.playMotionFromStart?.(Math.max(targetDurationSec, Math.ceil(result.track.duration || targetDurationSec)));
      st.addToast?.(`AI Music "${result.track.name}" (${resolvedBpm} BPM) synced to Timeline & MP4 mix.`, 'success');
    } catch (err: unknown) {
      st.addToast?.(err instanceof Error ? err.message : 'AI Music generation failed.', 'error');
    } finally {
      setIsGeneratingMusic(false);
      setMusicStatus('');
    }
  };

  const handleGenerateSfx = async () => {
    if (!activeArtboard || isGeneratingSfx) {
      return;
    }
    const st = useStore.getState();
    setIsGeneratingSfx(true);
    setSfxStatus('Preparing video for MMAudio v2...');
    try {
      const result = await generateVideoSfxTrack({
        artboard: activeArtboard,
        stylePresetId: sfxPresetId,
        customPrompt: sfxPrompt,
        durationSec: Math.min(16, targetDurationSec),
        onStatus: (msg) => setSfxStatus(msg),
      });

      st.saveToHistory?.();
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: {
          ...(activeArtboard.motionSettings || {}),
          sfxTrack: result.track,
        },
      });
      st.setShowMotionTimeline?.(true);
      st.playMotionFromStart?.(Math.max(targetDurationSec, Math.ceil(result.track.duration || targetDurationSec)));
      st.addToast?.(`Auto-SFX "${result.track.name}" synced to Timeline with voiceover ducking.`, 'success');
    } catch (err: unknown) {
      st.addToast?.(err instanceof Error ? err.message : 'Video-to-SFX generation failed.', 'error');
    } finally {
      setIsGeneratingSfx(false);
      setSfxStatus('');
    }
  };

  const handleApplyProceduralSfx = (kitOverride?: ProceduralSfxKitId) => {
    if (!activeArtboard) {
      return;
    }
    const chosenKit = kitOverride || proceduralKitId;
    if (kitOverride) {
      setProceduralKitId(kitOverride);
    }
    const st = useStore.getState();
    const { track, cues } = buildProceduralSfxTrack(timelineLayers, targetDurationSec, chosenKit);
    onBpmChange(track.detectedBpm || bpm);
    st.saveToHistory?.();
    st.updateArtboard?.(activeArtboard.id, {
      motionSettings: {
        ...(activeArtboard.motionSettings || {}),
        bpm: track.detectedBpm || bpm,
        sfxTrack: track,
      },
    });
    st.setShowMotionTimeline?.(true);
    st.playMotionFromStart?.(targetDurationSec);
    st.addToast?.(`Synced ${cues.length} frame-accurate ${track.name} cues to Timeline & MP4 export.`, 'success');
  };

  const handleUploadSoundtrack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeArtboard) {
      return;
    }
    const st = useStore.getState();
    try {
      const { track: decoded } = await motionAudioEngine.decodeAndAnalyzeFile(file, 96);
      onBpmChange(decoded.detectedBpm || 124);
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: {
          ...(activeArtboard.motionSettings || {}),
          bpm: decoded.detectedBpm || bpm,
          audioTrack: decoded,
        },
      });
      st.setShowMotionTimeline?.(true);
      st.addToast?.(`Audio ready: ${decoded.detectedBpm} BPM (${decoded.transients?.length || 0} beats)`, 'success');
    } catch {
      st.addToast?.('Failed to decode audio file.', 'error');
    }
  };

  return (
    <div
      data-testid="soundtrack-sfx-section"
      className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/[0.08]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
          <Icons.Activity className="w-3.5 h-3.5 text-zinc-400" /> Soundtrack &amp; Auto-SFX
        </span>
        <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-zinc-400">
          {formatCreditCost(subTab === 'music' ? musicCredits : sfxCredits)}
        </span>
      </div>

      {/* Mode Switcher Tabs: AI Music (Stable Audio 2.5) vs Video-to-SFX (MMAudio v2) */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-black/40 border border-white/[0.08]">
        <button
          type="button"
          data-testid="soundtrack-tab-music"
          onClick={() => setSubTab('music')}
          className={`py-1.5 px-2 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
            subTab === 'music' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
          }`}
        >
          AI Music ({formatCreditCost(musicCredits)})
        </button>
        <button
          type="button"
          data-testid="soundtrack-tab-sfx"
          onClick={() => setSubTab('sfx')}
          className={`py-1.5 px-2 rounded-md text-[10px] font-medium transition-colors cursor-pointer ${
            subTab === 'sfx' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Auto-SFX ({formatCreditCost(sfxCredits)})
        </button>
      </div>

      {hasActiveVoiceover && (
        <div className="px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[9.5px] text-zinc-300 flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span>Voiceover ducking active: music at 55% and SFX at 78% behind speech.</span>
        </div>
      )}

      {subTab === 'music' ? (
        <div className="space-y-2.5">
          <p className="text-[10.5px] text-zinc-400 leading-relaxed">
            Generate a duration-matched ({targetDurationSec}s) royalty-free instrumental beat with Stable Audio 2.5, or
            upload your own MP3/WAV track.
          </p>

          <div className="grid grid-cols-2 gap-1.5">
            {AI_MUSIC_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`music-preset-${preset.id}`}
                onClick={() => setMusicPresetId(preset.id)}
                className={`p-2 rounded-lg text-left border transition-colors cursor-pointer ${
                  musicPresetId === preset.id
                    ? 'bg-white/[0.12] border-white/30 text-white'
                    : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-medium">
                  <span>{preset.shortLabel}</span>
                  <span className="font-mono text-[8.5px] text-zinc-400">{preset.bpm} BPM</span>
                </div>
                <div className="text-[8.5px] text-zinc-500 truncate mt-0.5">{preset.tagline}</div>
              </button>
            ))}
          </div>

          <input
            type="text"
            aria-label="Custom AI Music Direction"
            value={musicPrompt}
            onChange={(e) => setMusicPrompt(e.target.value)}
            placeholder="Optional vibe tweak (e.g., extra brass swell, softer drums)..."
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2.5 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500"
          />

          <button
            type="button"
            data-testid="generate-ai-music-btn"
            disabled={!activeArtboard || isGeneratingMusic}
            onClick={handleGenerateMusic}
            className="w-full py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <Icons.Sparkles className="w-3.5 h-3.5" />
            <span>
              {isGeneratingMusic
                ? musicStatus || 'Composing AI Beat...'
                : `Generate ${targetDurationSec}s ${getAiMusicPreset(musicPresetId).shortLabel} Beat`}
            </span>
          </button>

          <label className="w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-300 text-[10px] font-medium cursor-pointer transition-colors">
            <span>{audioTrack ? `Replace Track: ${audioTrack.name}` : 'Or Upload MP3 / WAV Soundtrack'}</span>
            <input
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac"
              className="hidden"
              onChange={handleUploadSoundtrack}
            />
          </label>

          {audioTrack && (
            <div className="space-y-2 p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08]">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="text-zinc-200 font-medium truncate flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${audioTrack.muted ? 'bg-zinc-500' : 'bg-emerald-500'}`}
                  />
                  {audioTrack.name}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-zinc-400 font-mono text-[9px]">{audioTrack.detectedBpm || 120} BPM</span>
                  <button
                    type="button"
                    onClick={() => updateTrackField('audioTrack', { muted: !audioTrack.muted })}
                    className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.14] text-[8.5px] font-medium text-zinc-200 cursor-pointer"
                  >
                    {audioTrack.muted ? 'Muted' : 'On'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTrackField('audioTrack', null)}
                    className="text-zinc-400 hover:text-white cursor-pointer"
                    title="Remove music track"
                  >
                    <Icons.X className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[9px] text-zinc-400 mb-0.5">
                    <span>Fade In</span>
                    <span className="font-mono text-zinc-200">{(audioTrack.fadeIn ?? 0.3).toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Audio Fade In"
                    min={0}
                    max={2}
                    step={0.1}
                    value={audioTrack.fadeIn ?? 0.3}
                    onChange={(e) => updateTrackField('audioTrack', { fadeIn: parseFloat(e.target.value) })}
                    className="w-full h-1 accent-white cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[9px] text-zinc-400 mb-0.5">
                    <span>Fade Out</span>
                    <span className="font-mono text-zinc-200">{(audioTrack.fadeOut ?? 0.6).toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Audio Fade Out"
                    min={0}
                    max={2.5}
                    step={0.1}
                    value={audioTrack.fadeOut ?? 0.6}
                    onChange={(e) => updateTrackField('audioTrack', { fadeOut: parseFloat(e.target.value) })}
                    className="w-full h-1 accent-white cursor-pointer"
                  />
                </div>
              </div>

              {audioTrack.duration > 3 && (
                <div>
                  <div className="flex justify-between text-[9px] text-zinc-400 mb-0.5">
                    <span>Audio Trim Start</span>
                    <span className="font-mono text-zinc-200">{(audioTrack.startOffset ?? 0).toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Audio Trim Start"
                    min={0}
                    max={Math.max(0.5, Number((audioTrack.duration - 2).toFixed(1)))}
                    step={0.2}
                    value={audioTrack.startOffset ?? 0}
                    onChange={(e) => updateTrackField('audioTrack', { startOffset: parseFloat(e.target.value) })}
                    className="w-full h-1 accent-white cursor-pointer"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Free 0-Credit Procedural Frame-Synced Sound Kits (Earshot Pattern) */}
          <div className="p-2.5 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/25 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-emerald-200">Procedural Sound Kits (Frame-Synced)</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[8.5px] font-mono font-bold text-emerald-300">
                0 CREDITS
              </span>
            </div>
            <p className="text-[10px] text-zinc-400 leading-relaxed">
              Synthesized 100% in code and locked to every layer entrance frame. Plays live and muxes directly into MP4
              exports with zero API spend.
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {PROCEDURAL_SFX_KITS.map((kit) => (
                <button
                  key={kit.id}
                  type="button"
                  data-testid={`procedural-sfx-kit-${kit.id}`}
                  onClick={() => setProceduralKitId(kit.id)}
                  className={`p-2 rounded-lg text-left border transition-colors cursor-pointer ${
                    proceduralKitId === kit.id
                      ? 'bg-zinc-100 border-white text-zinc-950'
                      : 'bg-black/40 border-white/[0.08] text-zinc-200 hover:border-white/25'
                  }`}
                >
                  <div className="text-[10px] font-semibold truncate">{kit.label}</div>
                  <div
                    className={`text-[8.5px] truncate mt-0.5 ${
                      proceduralKitId === kit.id ? 'text-zinc-600' : 'text-zinc-500'
                    }`}
                  >
                    {kit.tagline}
                  </div>
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="apply-procedural-sfx-btn"
              disabled={!activeArtboard}
              onClick={() => handleApplyProceduralSfx()}
              className="w-full py-2 px-3 rounded-lg bg-zinc-100 hover:bg-white disabled:opacity-45 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Icons.Zap className="w-3.5 h-3.5" />
              <span>Sync Free Sound Kit to Timeline (0 Credits)</span>
            </button>
          </div>

          <div className="border-t border-white/[0.07] pt-2.5 space-y-2">
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-zinc-500 block">
              AI Video-to-Foley (MMAudio v2)
            </span>
            <p className="text-[10px] text-zinc-400 leading-relaxed">
              Optional cloud foley pass against rendered video frames.
            </p>

            <div className="grid grid-cols-2 gap-1.5">
              {VIDEO_SFX_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`sfx-preset-${preset.id}`}
                  onClick={() => setSfxPresetId(preset.id)}
                  className={`p-2 rounded-lg text-left border transition-colors cursor-pointer ${
                    sfxPresetId === preset.id
                      ? 'bg-white/[0.12] border-white/30 text-white'
                      : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-[10px] font-medium truncate">{preset.shortLabel}</div>
                  <div className="text-[8.5px] text-zinc-500 truncate mt-0.5">{preset.tagline}</div>
                </button>
              ))}
            </div>

            <input
              type="text"
              aria-label="Custom SFX Direction"
              value={sfxPrompt}
              onChange={(e) => setSfxPrompt(e.target.value)}
              placeholder="Optional foley cue (e.g., camera shutter flash, crowd cheer)..."
              className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2.5 py-1.5 text-[10px] text-zinc-100 placeholder-zinc-500"
            />

            <button
              type="button"
              data-testid="generate-auto-sfx-btn"
              disabled={!activeArtboard || isGeneratingSfx}
              onClick={handleGenerateSfx}
              className="w-full py-2 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 disabled:opacity-45 text-zinc-100 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Icons.Sparkles className="w-3.5 h-3.5" />
              <span>
                {isGeneratingSfx ? sfxStatus || 'Synthesizing Synced SFX...' : 'Generate Video-to-SFX (MMAudio v2)'}
              </span>
            </button>
          </div>

          {sfxTrack && (
            <div
              data-testid="active-sfx-track-card"
              className="space-y-2 p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08]"
            >
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="text-zinc-200 font-medium truncate flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${sfxTrack.muted ? 'bg-zinc-500' : 'bg-emerald-500'}`}
                  />
                  {sfxTrack.name}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateTrackField('sfxTrack', { muted: !sfxTrack.muted })}
                    className="px-1.5 py-0.5 rounded bg-white/[0.08] hover:bg-white/[0.14] text-[8.5px] font-medium text-zinc-200 cursor-pointer"
                  >
                    {sfxTrack.muted ? 'Muted' : 'SFX On'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTrackField('sfxTrack', null)}
                    className="text-zinc-400 hover:text-white cursor-pointer"
                    title="Remove SFX track"
                  >
                    <Icons.X className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[9px] text-zinc-400 mb-0.5">
                  <span>SFX Mix Level</span>
                  <span className="font-mono text-zinc-200">{Math.round((sfxTrack.volume ?? 0.9) * 100)}%</span>
                </div>
                <input
                  type="range"
                  aria-label="SFX Volume"
                  min={0}
                  max={1}
                  step={0.05}
                  value={sfxTrack.volume ?? 0.9}
                  onChange={(e) => updateTrackField('sfxTrack', { volume: parseFloat(e.target.value), muted: false })}
                  className="w-full h-1 accent-white cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5-Band EQ Mastering & Brickwall Peak Limiter */}
      <div data-testid="audio-mastering-controls" className="pt-2.5 mt-2 border-t border-white/[0.08] space-y-2">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold text-zinc-200">5-Band EQ Mastering</span>
          <label className="flex items-center gap-1.5 text-[9px] text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={activeArtboard?.motionSettings?.limiterEnabled !== false}
              onChange={(e) => {
                if (!activeArtboard) {
                  return;
                }
                useStore.getState().updateArtboard?.(activeArtboard.id, {
                  motionSettings: {
                    ...(activeArtboard.motionSettings || {}),
                    limiterEnabled: e.target.checked,
                  },
                });
              }}
              className="accent-white cursor-pointer"
            />
            <span>Limiter (-1.5dB)</span>
          </label>
        </div>
        <div className="flex flex-wrap gap-1">
          {AUDIO_MASTERING_PRESETS.map((preset: AudioMasteringPreset) => {
            const active = (activeArtboard?.motionSettings?.masteringPreset || 'flat') === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`mastering-preset-${preset.id}`}
                title={preset.description}
                onClick={() => {
                  if (!activeArtboard) {
                    return;
                  }
                  const st = useStore.getState();
                  st.updateArtboard?.(activeArtboard.id, {
                    motionSettings: {
                      ...(activeArtboard.motionSettings || {}),
                      masteringPreset: preset.id,
                      eqGainsDb: preset.gainsDb,
                      limiterEnabled: preset.limiterEnabled,
                    },
                  });
                  st.addToast?.(`Audio mastering set to "${preset.label}"`, 'info');
                }}
                className={`px-2 py-1 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-100 text-zinc-950 border-white'
                    : 'bg-white/[0.03] text-zinc-300 border-white/[0.08] hover:border-white/25'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
