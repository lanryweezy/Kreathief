import React, { useState } from 'react';
import type { Artboard, ArtboardAudioTrack, Layer } from '../../../types';
import { Icons } from '../../../constants';
import { formatCreditCost, getFalModelCreditCost } from '../../../config/creditCosts';
import { useStore } from '../../../store/useStore';
import { getArtboardMotionDuration } from '../../../utils/motion/motionEngine';
import { motionAudioEngine } from '../../../utils/motion/motionAudioEngine';
import {
  VOICEOVER_MODELS,
  VOICEOVER_SCRIPT_CATEGORIES,
  VOICEOVER_VOICE_PRESETS,
  estimateVoiceoverDurationSec,
  generateVoiceoverScript,
  generateVoiceoverTrack,
  getVoicePresetById,
  type VoiceoverModelId,
  type VoiceoverScriptCategory,
} from '../../../services/falAudioService';

interface VoiceoverStudioSectionProps {
  activeArtboard: Artboard | undefined;
  timelineLayers: Layer[];
}

export const VoiceoverStudioSection: React.FC<VoiceoverStudioSectionProps> = ({ activeArtboard, timelineLayers }) => {
  const [category, setCategory] = useState<VoiceoverScriptCategory>('church');
  const [script, setScript] = useState<string>(() => activeArtboard?.motionSettings?.voiceoverTrack?.scriptText || '');
  const [voicePresetId, setVoicePresetId] = useState<string>(VOICEOVER_VOICE_PRESETS[0].id);
  const [model, setModel] = useState<VoiceoverModelId>('fal-ai/minimax/speech-02-turbo');
  const [speed, setSpeed] = useState<number>(1.0);
  const [isDrafting, setIsDrafting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const voiceoverTrack: ArtboardAudioTrack | null = activeArtboard?.motionSettings?.voiceoverTrack || null;
  const activePreset = getVoicePresetById(voicePresetId);
  const creditCost = getFalModelCreditCost(model);
  const estDurationSec = estimateVoiceoverDurationSec(script, speed);

  const handleSelectCategory = (nextCat: VoiceoverScriptCategory) => {
    setCategory(nextCat);
    const matchingVoice = VOICEOVER_VOICE_PRESETS.find((v) => v.recommendedCategory === nextCat);
    if (matchingVoice) {
      setVoicePresetId(matchingVoice.id);
      setSpeed(matchingVoice.defaultSpeed);
    }
  };

  const handleAutoWriteScript = async (targetCat: VoiceoverScriptCategory = category) => {
    if (isDrafting) {
      return;
    }
    setIsDrafting(true);
    try {
      const targetDur = Math.max(5, Math.min(15, Math.round(getArtboardMotionDuration(timelineLayers, 8))));
      const drafted = await generateVoiceoverScript({
        category: targetCat,
        artboard: activeArtboard,
        targetDurationSec: targetDur,
      });
      setScript(drafted);
      useStore.getState().addToast?.('Voiceover script drafted from your artboard.', 'success');
    } catch {
      useStore.getState().addToast?.('Could not draft script. Try typing directly.', 'error');
    } finally {
      setIsDrafting(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    if (!activeArtboard || isGenerating) {
      return;
    }
    const cleanScript = script.trim();
    if (!cleanScript) {
      useStore.getState().addToast?.('Type a script or click Auto-Script first.', 'info');
      return;
    }

    setIsGenerating(true);
    setStatusMsg('Starting studio voice synthesis...');
    const st = useStore.getState();

    try {
      const { track } = await generateVoiceoverTrack({
        text: cleanScript,
        model,
        voicePresetId,
        speed,
        onStatus: (msg) => setStatusMsg(msg),
      });

      st.saveToHistory?.();
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: {
          ...(activeArtboard.motionSettings || {}),
          voiceoverTrack: track,
        },
      });
      st.setShowMotionTimeline?.(true);

      const playbackDuration = Math.max(getArtboardMotionDuration(timelineLayers, 5), Math.ceil(track.duration || 5));
      st.playMotionFromStart?.(playbackDuration);
      st.addToast?.(
        `AI Voiceover attached (${track.duration.toFixed(1)}s) — synced to Timeline & MP4 export.`,
        'success'
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Voiceover generation failed.';
      st.addToast?.(message, 'error');
    } finally {
      setIsGenerating(false);
      setStatusMsg('');
    }
  };

  const updateVoiceoverTrack = (patch: Partial<ArtboardAudioTrack> | null) => {
    if (!activeArtboard) {
      return;
    }
    const st = useStore.getState();
    const prev = activeArtboard.motionSettings || {};
    if (patch === null) {
      st.updateArtboard?.(activeArtboard.id, {
        motionSettings: { ...prev, voiceoverTrack: null },
      });
      return;
    }
    if (!prev.voiceoverTrack) {
      return;
    }
    st.updateArtboard?.(activeArtboard.id, {
      motionSettings: {
        ...prev,
        voiceoverTrack: { ...prev.voiceoverTrack, ...patch },
      },
    });
  };

  return (
    <div
      data-testid="ai-voiceover-studio"
      className="space-y-3 p-4 bg-surface-dark-3/60 rounded-xl border border-white/[0.08]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
          <Icons.Mic className="w-3.5 h-3.5 text-zinc-400" /> AI Voiceover Studio
        </span>
        <span className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[9px] font-mono text-zinc-400">
          {formatCreditCost(creditCost)}
        </span>
      </div>
      <p className="text-[10.5px] text-zinc-400 leading-relaxed">
        Generate broadcast narration with MiniMax Turbo, ElevenLabs, or Kokoro and sync straight to Timeline &amp; MP4
        export.
      </p>

      {/* Auto-Script Verticals */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-[10px] text-zinc-400 font-medium">Auto-Script Preset</label>
          <button
            type="button"
            disabled={isDrafting}
            onClick={() => handleAutoWriteScript(category)}
            className="text-[10px] font-medium text-zinc-200 hover:text-white disabled:opacity-50 cursor-pointer flex items-center gap-1"
          >
            <Icons.Sparkles className="w-3 h-3 text-zinc-400" />
            {isDrafting ? 'Drafting...' : 'Auto-Write from Canvas'}
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {VOICEOVER_SCRIPT_CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectCategory(item.id)}
              className={`py-1.5 px-1 rounded-lg text-[9.5px] font-medium border transition-colors cursor-pointer whitespace-nowrap truncate ${
                category === item.id
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Script Input */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px]">
          <label htmlFor="voiceover-script-input" className="text-zinc-400 font-medium">
            Narration Script
          </label>
          <span className="text-zinc-500 font-mono">{script.trim() ? `~${estDurationSec}s` : '0s'}</span>
        </div>
        <textarea
          id="voiceover-script-input"
          rows={3}
          value={script}
          onChange={(e) => setScript(e.target.value)}
          placeholder="Type your voiceover script or click Auto-Write from Canvas..."
          className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2.5 py-2 text-[11px] text-zinc-100 placeholder-zinc-500 resize-y"
        />
      </div>

      {/* Voice / Accent Picker */}
      <div className="space-y-1">
        <label htmlFor="voiceover-voice-select" className="text-[10px] text-zinc-400 font-medium block">
          Voice &amp; Accent
        </label>
        <select
          id="voiceover-voice-select"
          value={voicePresetId}
          onChange={(e) => {
            const preset = getVoicePresetById(e.target.value);
            setVoicePresetId(preset.id);
            setSpeed(preset.defaultSpeed);
          }}
          className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2.5 py-1.5 text-[11px] text-zinc-100 cursor-pointer"
        >
          {VOICEOVER_VOICE_PRESETS.map((v) => (
            <option key={v.id} value={v.id} className="bg-[#111113] text-white">
              {v.label} — {v.accent}
            </option>
          ))}
        </select>
        <div className="text-[9px] text-zinc-500">{activePreset.tone}</div>
      </div>

      {/* Engine & Speed */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label htmlFor="voiceover-model-select" className="text-[10px] text-zinc-400 font-medium block">
            Voice Engine
          </label>
          <select
            id="voiceover-model-select"
            value={model}
            onChange={(e) => setModel(e.target.value as VoiceoverModelId)}
            className="w-full rounded-lg bg-black/40 border border-white/[0.1] focus:border-white/30 focus:outline-none px-2 py-1.5 text-[10px] text-zinc-100 cursor-pointer"
          >
            {VOICEOVER_MODELS.map((m) => (
              <option key={m.id} value={m.id} className="bg-[#111113] text-white">
                {m.shortLabel} ({formatCreditCost(m.credits)})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[10px]">
            <label htmlFor="voiceover-speed-slider" className="text-zinc-400 font-medium">
              Pace
            </label>
            <span className="text-zinc-200 font-mono">{speed.toFixed(2)}x</span>
          </div>
          <input
            id="voiceover-speed-slider"
            type="range"
            min={0.75}
            max={1.35}
            step={0.05}
            value={speed}
            onChange={(e) => setSpeed(parseFloat(e.target.value))}
            className="w-full h-1 mt-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-white"
          />
        </div>
      </div>

      {/* Generate & Attach CTA */}
      <button
        type="button"
        data-testid="generate-voiceover-btn"
        disabled={isGenerating || !script.trim() || !activeArtboard}
        onClick={handleGenerateVoiceover}
        className="w-full py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:bg-white/[0.08] disabled:text-zinc-500 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
      >
        <Icons.Mic className="w-3.5 h-3.5" />
        <span>
          {isGenerating
            ? statusMsg || 'Generating Voiceover...'
            : voiceoverTrack
              ? `Regenerate Voiceover (${formatCreditCost(creditCost)})`
              : `Generate & Attach Voiceover (${formatCreditCost(creditCost)})`}
        </span>
      </button>

      {/* Active Attached Voiceover Controls */}
      {voiceoverTrack && (
        <div
          data-testid="attached-voiceover-card"
          className="space-y-2 p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08]"
        >
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="text-zinc-200 font-medium truncate flex items-center gap-1.5" title={voiceoverTrack.name}>
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${voiceoverTrack.muted ? 'bg-zinc-500' : 'bg-emerald-500'}`}
              />
              {voiceoverTrack.name}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-zinc-400 font-mono">{voiceoverTrack.duration.toFixed(1)}s</span>
              <button
                type="button"
                onClick={() => updateVoiceoverTrack({ muted: !voiceoverTrack.muted })}
                className={`px-1.5 py-0.5 rounded text-[9px] font-medium cursor-pointer ${
                  voiceoverTrack.muted
                    ? 'bg-red-500/15 text-red-300'
                    : 'bg-white/[0.08] text-zinc-200 hover:bg-white/[0.14]'
                }`}
              >
                {voiceoverTrack.muted ? 'Muted' : 'Active'}
              </button>
              <button
                type="button"
                onClick={() => updateVoiceoverTrack(null)}
                className="p-0.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                title="Remove voiceover track"
              >
                <Icons.X className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="flex justify-between text-[9px] text-zinc-400">
              <span>Voiceover Volume</span>
              <span className="font-mono text-zinc-200">{Math.round((voiceoverTrack.volume ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              aria-label="Voiceover Volume"
              min={0}
              max={1}
              step={0.05}
              value={voiceoverTrack.volume ?? 1}
              onChange={(e) => updateVoiceoverTrack({ volume: parseFloat(e.target.value), muted: false })}
              className="w-full h-1 accent-white cursor-pointer"
            />
          </div>

          <button
            type="button"
            data-testid="trim-voiceover-silence-btn"
            onClick={async () => {
              const st = useStore.getState();
              const report = await motionAudioEngine.analyzeSilence(voiceoverTrack.url, {
                minSilenceSec: 0.2,
                paddingSec: 0.05,
              });
              if (!report) {
                st.addToast?.('Could not decode voiceover audio for silence trimming.', 'error');
                return;
              }
              if (report.silentRanges.length === 0) {
                st.addToast?.('No dead-air gaps (0.2s+) detected.', 'info');
                return;
              }
              const firstKeepStart = report.keepRanges[0]?.start ?? 0;
              updateVoiceoverTrack({
                startOffset: Math.max(voiceoverTrack.startOffset || 0, firstKeepStart),
              });
              st.addToast?.(
                `Found ${report.silentRanges.length} silence gap(s) saving ${report.savedSeconds.toFixed(2)}s.`,
                'success'
              );
            }}
            className="w-full py-1 px-2 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[9.5px] font-medium text-zinc-200 transition-colors cursor-pointer"
          >
            Trim Silence (0.2s+)
          </button>
        </div>
      )}
    </div>
  );
};
