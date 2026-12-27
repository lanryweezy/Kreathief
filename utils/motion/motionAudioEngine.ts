import type { ArtboardAudioTrack } from '../../types';
import { log } from '../log';
import { connectAudioMasteringChain, type MasteringChainHandle, type MasteringChainOptions } from './audioMastering';
import { detectSilenceSegments, type SilenceTrimOptions, type SilenceTrimReport } from './silenceTrimmer';

/**
 * Kreathief Motion Audio & Waveform Engine (Phase 3)
 * Adapted from TIMEFRAME's AudioEngine & Waveform analyzer for zero-dependency Web Audio sync:
 * - Decodes uploaded MP3/WAV/M4A/OGG tracks into cached AudioBuffers
 * - Extracts normalized amplitude peaks, energy-flux beat transients, and auto-detected BPM
 * - Drives live timeline-synced playback with fade-in/fade-out ramps & real-time VU metering
 * - Provides Web Audio MediaStream audio muxing nodes for deterministic MP4/WebM export
 */

export interface AudioAnalysisResult {
  duration: number;
  peaks: number[];
  transients: number[];
  detectedBpm: number;
}

/**
 * Broadcast voiceover ducking multiplier:
 * When an unmuted voiceover track is active, music ducks cleanly to 0.55x and
 * synced SFX ducks gently to 0.78x so hits/whooshes stay punchy without drowning speech.
 */
export function computeVoiceoverDuckFactor(
  track: Pick<ArtboardAudioTrack, 'kind'>,
  hasActiveVoiceover: boolean
): number {
  if (!hasActiveVoiceover || track.kind === 'voiceover') {
    return 1.0;
  }
  if (track.kind === 'sfx') {
    return 0.78;
  }
  return 0.55;
}

/**
 * Pure deterministic envelope gain calculator for live preview and video export parity.
 */
export function computeAudioEnvelopeGain(
  localTimeSec: number,
  clipDurationSec: number,
  volume = 0.85,
  fadeIn = 0.3,
  fadeOut = 0.6,
  muted = false
): number {
  if (muted || volume <= 0 || clipDurationSec <= 0) {
    return 0;
  }
  const baseVol = Math.max(0, Math.min(1, volume));
  const t = Math.max(0, Math.min(clipDurationSec, localTimeSec));

  let env = 1;
  const safeFadeIn = Math.max(0, Math.min(fadeIn, clipDurationSec * 0.5));
  const safeFadeOut = Math.max(0, Math.min(fadeOut, clipDurationSec * 0.5));

  if (safeFadeIn > 0.001 && t < safeFadeIn) {
    env *= t / safeFadeIn;
  }
  if (safeFadeOut > 0.001 && t > clipDurationSec - safeFadeOut) {
    env *= Math.max(0, (clipDurationSec - t) / safeFadeOut);
  }

  return Math.max(0, Math.min(1, baseVol * env));
}

/**
 * Pure PCM analyzer: computes normalized waveform bars, beat/transient timestamps,
 * and estimated BPM from raw mono audio samples.
 */
export function extractPeaksAndTransientsFromSamples(
  samples: Float32Array,
  sampleRate: number,
  barCount = 96
): AudioAnalysisResult {
  const safeRate = Math.max(8000, sampleRate || 44100);
  const duration = samples.length > 0 ? samples.length / safeRate : 0;
  const safeBars = Math.max(16, Math.min(256, Math.round(barCount)));

  if (samples.length === 0) {
    return {
      duration: 0,
      peaks: new Array(safeBars).fill(0.1),
      transients: [],
      detectedBpm: 120,
    };
  }

  // 1. Waveform peaks
  const blockSize = Math.max(1, Math.floor(samples.length / safeBars));
  const rawPeaks: number[] = [];
  let globalMax = 0.0001;

  for (let i = 0; i < safeBars; i++) {
    const start = i * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let maxAmp = 0;
    // Stride for very long tracks to stay under 10ms on main thread
    const stride = Math.max(1, Math.floor((end - start) / 1024));
    for (let j = start; j < end; j += stride) {
      const v = Math.abs(samples[j]);
      if (v > maxAmp) {
        maxAmp = v;
      }
    }
    rawPeaks.push(maxAmp);
    if (maxAmp > globalMax) {
      globalMax = maxAmp;
    }
  }

  const peaks = rawPeaks.map((p) => Number(Math.max(0.04, Math.min(1, p / globalMax)).toFixed(3)));

  // 2. Beat / transient onset detection via short-window RMS energy flux
  const hopSec = 0.025; // 25ms windows (40 Hz envelope)
  const hopSamples = Math.max(64, Math.floor(safeRate * hopSec));
  const numFrames = Math.floor(samples.length / hopSamples);
  const energies = new Float32Array(numFrames);

  for (let f = 0; f < numFrames; f++) {
    const base = f * hopSamples;
    let sumSq = 0;
    const stride = Math.max(1, Math.floor(hopSamples / 128));
    let count = 0;
    for (let k = 0; k < hopSamples; k += stride) {
      const s = samples[base + k];
      sumSq += s * s;
      count++;
    }
    energies[f] = count > 0 ? Math.sqrt(sumSq / count) : 0;
  }

  // Positive first-order energy flux + adaptive local threshold
  const transients: number[] = [];
  const minGapSec = 0.28; // up to ~214 BPM max beat density
  let lastTransientSec = -minGapSec;
  const winRadius = 12; // +/- 300ms local average

  for (let f = 2; f < numFrames - 1; f++) {
    const flux = Math.max(0, energies[f] - energies[f - 1]);
    if (flux <= 0.015) {
      continue;
    }
    const wStart = Math.max(0, f - winRadius);
    const wEnd = Math.min(numFrames - 1, f + winRadius);
    let localSum = 0;
    for (let w = wStart; w <= wEnd; w++) {
      localSum += energies[w];
    }
    const localMean = localSum / Math.max(1, wEnd - wStart + 1);
    const isPeak = energies[f] >= energies[f - 1] && energies[f] >= energies[f + 1];
    const timeSec = f * hopSec;

    if (
      isPeak &&
      energies[f] > localMean * 1.42 &&
      flux > localMean * 0.25 &&
      timeSec - lastTransientSec >= minGapSec
    ) {
      transients.push(Number(timeSec.toFixed(2)));
      lastTransientSec = timeSec;
    }
  }

  // 3. Tempo estimation from median inter-onset interval (IOI)
  let detectedBpm = 120;
  if (transients.length >= 3) {
    const intervals: number[] = [];
    for (let i = 1; i < transients.length; i++) {
      const dt = transients[i] - transients[i - 1];
      if (dt >= 0.28 && dt <= 1.2) {
        intervals.push(dt);
      }
    }
    if (intervals.length >= 2) {
      intervals.sort((a, b) => a - b);
      const medianDt = intervals[Math.floor(intervals.length / 2)];
      let bpm = 60 / medianDt;
      while (bpm < 78) {
        bpm *= 2;
      }
      while (bpm > 170) {
        bpm /= 2;
      }
      detectedBpm = Math.round(bpm);
    }
  }

  return {
    duration: Number(duration.toFixed(2)),
    peaks,
    transients,
    detectedBpm,
  };
}

class MotionAudioEngine {
  private ctx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private activeSources: Array<{ source: AudioBufferSourceNode; gain: GainNode; trackKind?: string }> = [];
  private activeSource: AudioBufferSourceNode | null = null;
  private activeMasteringChain: MasteringChainHandle | null = null;
  private activeGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private meterBuffer: Uint8Array<ArrayBuffer> | null = null;
  private isPlaying = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Browser may require user gesture before resuming
      });
    }
    return this.ctx;
  }

  async loadBuffer(url: string): Promise<AudioBuffer | null> {
    if (!url) {
      return null;
    }
    const cached = this.bufferCache.get(url);
    if (cached) {
      return cached;
    }
    const ctx = this.ensureContext();
    if (!ctx) {
      return null;
    }
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to fetch audio track (${res.status})`);
    }
    const arrayBuffer = await res.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    this.bufferCache.set(url, decoded);
    return decoded;
  }

  async decodeAndAnalyzeFile(file: File, barCount = 96): Promise<{ track: ArtboardAudioTrack; buffer: AudioBuffer }> {
    const url = URL.createObjectURL(file);
    const buffer = await this.loadBuffer(url);
    if (!buffer) {
      throw new Error('Web Audio API is unavailable in this environment');
    }
    const mono = buffer.getChannelData(0);
    const analysis = extractPeaksAndTransientsFromSamples(mono, buffer.sampleRate, barCount);

    const track: ArtboardAudioTrack = {
      id: `audio-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name.replace(/\.[^/.]+$/, ''),
      url,
      duration: analysis.duration || buffer.duration,
      startOffset: 0,
      volume: 0.85,
      muted: false,
      fadeIn: 0.3,
      fadeOut: 0.6,
      peaks: analysis.peaks,
      transients: analysis.transients,
      detectedBpm: analysis.detectedBpm,
      kind: 'music',
    };

    return { track, buffer };
  }

  /**
   * Decodes and analyzes a remote audio URL (e.g. fal.ai AI Voiceover / Stable Audio)
   * into an ArtboardAudioTrack with normalized waveform peaks and cached AudioBuffer.
   * Gracefully falls back to synthetic waveform peaks if Web Audio is unavailable.
   */
  async decodeAndAnalyzeUrl(
    url: string,
    meta: {
      name: string;
      kind?: 'music' | 'voiceover' | 'sfx';
      scriptText?: string;
      voiceLabel?: string;
      providerModel?: string;
      durationFallbackSec?: number;
      volume?: number;
      fadeIn?: number;
      fadeOut?: number;
    },
    barCount = 96
  ): Promise<ArtboardAudioTrack> {
    let duration = meta.durationFallbackSec && meta.durationFallbackSec > 0 ? meta.durationFallbackSec : 6;
    let peaks: number[] = [];
    let transients: number[] = [];
    let detectedBpm = 120;

    try {
      const buffer = await this.loadBuffer(url);
      if (buffer) {
        const mono = buffer.getChannelData(0);
        const analysis = extractPeaksAndTransientsFromSamples(mono, buffer.sampleRate, barCount);
        duration = analysis.duration || buffer.duration || duration;
        peaks = analysis.peaks;
        transients = analysis.transients;
        detectedBpm = analysis.detectedBpm;
      }
    } catch {
      // Fallback to deterministic speech-like waveform contour when remote decode or Web Audio is unavailable
    }

    if (peaks.length === 0) {
      const safeBars = Math.max(16, Math.min(256, Math.round(barCount)));
      peaks = Array.from({ length: safeBars }, (_, i) => {
        const env = Math.sin((i / Math.max(1, safeBars - 1)) * Math.PI);
        const mod = 0.35 + 0.55 * Math.abs(Math.sin(i * 0.63 + 0.4) * Math.cos(i * 0.29));
        return Number(Math.max(0.08, Math.min(1, env * mod + 0.12)).toFixed(3));
      });
    }

    return {
      id: `${meta.kind || 'audio'}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: meta.name,
      url,
      duration: Number(duration.toFixed(2)),
      startOffset: 0,
      volume: meta.volume ?? (meta.kind === 'voiceover' ? 1.0 : 0.85),
      muted: false,
      fadeIn: meta.fadeIn ?? (meta.kind === 'voiceover' ? 0.05 : 0.3),
      fadeOut: meta.fadeOut ?? (meta.kind === 'voiceover' ? 0.15 : 0.6),
      peaks,
      transients,
      detectedBpm,
      kind: meta.kind || 'music',
      scriptText: meta.scriptText,
      voiceLabel: meta.voiceLabel,
      providerModel: meta.providerModel,
    };
  }

  /**
   * Starts synchronized multi-track timeline playback (e.g., background music + AI voiceover).
   * Automatically applies subtle music ducking (0.55x) when an unmuted voiceover track is active.
   */
  async startMultiTrackPlayback(
    tracks: Array<ArtboardAudioTrack | null | undefined>,
    timelineTimeSec: number,
    totalDurationSec: number,
    playbackRate = 1,
    mastering?: MasteringChainOptions
  ): Promise<void> {
    this.stopPlayback();
    const playable = tracks.filter((t): t is ArtboardAudioTrack => Boolean(t?.url && !t.muted));
    if (playable.length === 0) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      return;
    }

    const remainingTimeline = Math.max(0, totalDurationSec - timelineTimeSec);
    if (remainingTimeline <= 0.02) {
      return;
    }

    const hasVoiceover = playable.some((t) => t.kind === 'voiceover');
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;
    if (mastering && typeof ctx.createBiquadFilter === 'function') {
      const chain = connectAudioMasteringChain(ctx, analyser, mastering);
      chain.outputNode.connect(ctx.destination);
      this.activeMasteringChain = chain;
    } else {
      analyser.connect(ctx.destination);
    }

    const loaded = await Promise.all(
      playable.map(async (track) => {
        try {
          const buffer = await this.loadBuffer(track.url);
          return buffer ? { track, buffer } : null;
        } catch {
          return null;
        }
      })
    );

    const valid = loaded.filter((x): x is { track: ArtboardAudioTrack; buffer: AudioBuffer } => Boolean(x));
    if (valid.length === 0) {
      return;
    }

    const now = ctx.currentTime;
    const rate = Math.max(0.25, Math.min(4, playbackRate || 1));

    for (const { track, buffer } of valid) {
      const sourceOffset = Math.max(0, (track.startOffset || 0) + timelineTimeSec);
      if (sourceOffset >= buffer.duration - 0.02) {
        continue;
      }

      const playableDur = Math.min(remainingTimeline, buffer.duration - sourceOffset);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;

      const gain = ctx.createGain();
      const duckFactor = computeVoiceoverDuckFactor(track, hasVoiceover);
      const targetVol = Math.max(0, Math.min(1, (track.volume ?? 0.85) * duckFactor));
      const fadeIn = Math.max(0, track.fadeIn ?? (track.kind === 'voiceover' ? 0.05 : 0.3));
      const fadeOut = Math.max(0, track.fadeOut ?? (track.kind === 'voiceover' ? 0.15 : 0.6));

      const initialGain = computeAudioEnvelopeGain(
        timelineTimeSec,
        totalDurationSec,
        targetVol,
        fadeIn,
        fadeOut,
        false
      );
      gain.gain.setValueAtTime(Math.max(0.0001, initialGain), now);

      if (fadeIn > 0.01 && timelineTimeSec < fadeIn) {
        const fadeInRem = (fadeIn - timelineTimeSec) / rate;
        gain.gain.linearRampToValueAtTime(targetVol, now + Math.max(0.01, fadeInRem));
      }

      const fadeOutStartTimeline = Math.max(timelineTimeSec, totalDurationSec - fadeOut);
      if (fadeOut > 0.01 && fadeOutStartTimeline < totalDurationSec) {
        const delayToFadeOut = Math.max(0, (fadeOutStartTimeline - timelineTimeSec) / rate);
        const fadeOutDurWall = Math.max(0.02, (totalDurationSec - fadeOutStartTimeline) / rate);
        gain.gain.setValueAtTime(targetVol, now + delayToFadeOut);
        gain.gain.linearRampToValueAtTime(0.0001, now + delayToFadeOut + fadeOutDurWall);
      }

      source.connect(gain);
      gain.connect(analyser);

      const entry = { source, gain, trackKind: track.kind };
      source.onended = () => {
        this.activeSources = this.activeSources.filter((s) => s.source !== source);
        if (this.activeSources.length === 0) {
          this.isPlaying = false;
          this.activeSource = null;
          this.activeGain = null;
        }
      };

      source.start(now, sourceOffset, playableDur);
      this.activeSources.push(entry);
    }

    if (this.activeSources.length > 0) {
      this.activeSource = this.activeSources[0].source;
      this.activeGain = this.activeSources[0].gain;
      this.analyser = analyser;
      this.meterBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.isPlaying = true;
    }
  }

  async startPlayback(
    track: ArtboardAudioTrack,
    timelineTimeSec: number,
    totalDurationSec: number,
    playbackRate = 1
  ): Promise<void> {
    this.stopPlayback();
    if (!track?.url || track.muted) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      return;
    }

    let buffer: AudioBuffer | null = null;
    try {
      buffer = await this.loadBuffer(track.url);
    } catch {
      return;
    }
    if (!buffer) {
      return;
    }

    const remainingTimeline = Math.max(0, totalDurationSec - timelineTimeSec);
    if (remainingTimeline <= 0.02) {
      return;
    }

    const sourceOffset = Math.max(0, (track.startOffset || 0) + timelineTimeSec);
    if (sourceOffset >= buffer.duration - 0.02) {
      return;
    }

    const playableDur = Math.min(remainingTimeline, buffer.duration - sourceOffset);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = Math.max(0.25, Math.min(4, playbackRate || 1));

    const gain = ctx.createGain();
    const targetVol = track.muted ? 0 : Math.max(0, Math.min(1, track.volume ?? 0.85));
    const now = ctx.currentTime;
    const rate = source.playbackRate.value;
    const fadeIn = Math.max(0, track.fadeIn ?? 0.3);
    const fadeOut = Math.max(0, track.fadeOut ?? 0.6);

    const initialGain = computeAudioEnvelopeGain(timelineTimeSec, totalDurationSec, targetVol, fadeIn, fadeOut, false);
    gain.gain.setValueAtTime(Math.max(0.0001, initialGain), now);

    // Finish fade-in if playback started within fade-in window
    if (fadeIn > 0.01 && timelineTimeSec < fadeIn) {
      const fadeInRem = (fadeIn - timelineTimeSec) / rate;
      gain.gain.linearRampToValueAtTime(targetVol, now + Math.max(0.01, fadeInRem));
    }

    // Schedule fade-out envelope toward timeline end
    const fadeOutStartTimeline = Math.max(timelineTimeSec, totalDurationSec - fadeOut);
    if (fadeOut > 0.01 && fadeOutStartTimeline < totalDurationSec) {
      const delayToFadeOut = Math.max(0, (fadeOutStartTimeline - timelineTimeSec) / rate);
      const fadeOutDurWall = Math.max(0.02, (totalDurationSec - fadeOutStartTimeline) / rate);
      gain.gain.setValueAtTime(targetVol, now + delayToFadeOut);
      gain.gain.linearRampToValueAtTime(0.0001, now + delayToFadeOut + fadeOutDurWall);
    }

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;

    source.connect(gain);
    gain.connect(analyser);
    analyser.connect(ctx.destination);

    source.onended = () => {
      if (this.activeSource === source) {
        this.isPlaying = false;
        this.activeSource = null;
      }
    };

    source.start(now, sourceOffset, playableDur);
    this.activeSource = source;
    this.activeGain = gain;
    this.analyser = analyser;
    this.meterBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    this.isPlaying = true;
  }

  stopPlayback(): void {
    this.isPlaying = false;
    for (const item of this.activeSources) {
      try {
        item.source.onended = null;
        item.source.stop();
        item.source.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      try {
        item.gain.disconnect();
      } catch {
        // Ignore
      }
    }
    this.activeSources = [];
    if (this.activeMasteringChain) {
      this.activeMasteringChain.dispose();
      this.activeMasteringChain = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already-stopped AudioBufferSourceNode
      }
      this.activeSource = null;
    }
    if (this.activeGain) {
      try {
        this.activeGain.disconnect();
      } catch {
        // Ignore
      }
      this.activeGain = null;
    }
  }

  setVolume(volume: number, muted = false): void {
    if (!this.activeGain || !this.ctx) {
      return;
    }
    const target = muted ? 0 : Math.max(0, Math.min(1, volume));
    this.activeGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  /**
   * Returns normalized 0..1 live audio energy level for the timeline VU meter.
   */
  getMeterLevel(): number {
    if (!this.isPlaying || !this.analyser || !this.meterBuffer) {
      return 0;
    }
    this.analyser.getByteFrequencyData(this.meterBuffer);
    let sum = 0;
    for (let i = 0; i < this.meterBuffer.length; i++) {
      sum += this.meterBuffer[i];
    }
    return Math.min(1, sum / (this.meterBuffer.length * 180));
  }

  /**
   * Creates an isolated Web Audio MediaStreamAudioDestinationNode + scheduled AudioBufferSourceNode
   * with exact fade-in/fade-out gain envelopes for muxing into MediaRecorder MP4/WebM exports.
   */
  async analyzeSilence(url: string, options?: SilenceTrimOptions): Promise<SilenceTrimReport | null> {
    try {
      const buffer = await this.loadBuffer(url);
      if (!buffer || buffer.numberOfChannels === 0) {
        return null;
      }
      return detectSilenceSegments(buffer.getChannelData(0), buffer.sampleRate, options);
    } catch {
      return null;
    }
  }

  async createExportAudioTrack(
    track: ArtboardAudioTrack,
    durationSec: number,
    mastering?: MasteringChainOptions
  ): Promise<{
    stream: MediaStream;
    start: () => void;
    cleanup: () => void;
  } | null> {
    if (!track?.url || track.muted || durationSec <= 0) {
      return null;
    }
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!AudioCtx) {
      return null;
    }

    let exportCtx: AudioContext | null = null;
    try {
      const sourceBuffer = await this.loadBuffer(track.url);
      if (!sourceBuffer) {
        return null;
      }

      exportCtx = new AudioCtx();
      if (exportCtx.state === 'suspended') {
        await exportCtx.resume();
      }
      const dest = exportCtx.createMediaStreamDestination();
      const source = exportCtx.createBufferSource();
      source.buffer = sourceBuffer;

      const gain = exportCtx.createGain();
      const targetVol = Math.max(0, Math.min(1, track.volume ?? 0.85));
      const fadeIn = Math.max(0, Math.min(track.fadeIn ?? 0.3, durationSec * 0.5));
      const fadeOut = Math.max(0, Math.min(track.fadeOut ?? 0.6, durationSec * 0.5));
      const offset = Math.max(0, Math.min(sourceBuffer.duration - 0.05, track.startOffset || 0));
      const clipPlayable = Math.min(durationSec, Math.max(0.05, sourceBuffer.duration - offset));

      let exportMastering: MasteringChainHandle | null = null;
      source.connect(gain);
      if (mastering && typeof exportCtx.createBiquadFilter === 'function') {
        exportMastering = connectAudioMasteringChain(exportCtx, gain, mastering);
        exportMastering.outputNode.connect(dest);
      } else {
        gain.connect(dest);
      }

      let started = false;
      const start = () => {
        if (!exportCtx || started) {
          return;
        }
        started = true;
        const t0 = exportCtx.currentTime;
        if (fadeIn > 0.01) {
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(targetVol, t0 + fadeIn);
        } else {
          gain.gain.setValueAtTime(targetVol, t0);
        }
        if (fadeOut > 0.01 && clipPlayable > fadeOut) {
          gain.gain.setValueAtTime(targetVol, t0 + clipPlayable - fadeOut);
          gain.gain.linearRampToValueAtTime(0.0001, t0 + clipPlayable);
        }
        source.start(t0, offset, clipPlayable);
      };

      const cleanup = () => {
        try {
          if (started) {
            source.stop();
          }
        } catch {
          // Ignore
        }
        try {
          source.disconnect();
          gain.disconnect();
          exportMastering?.dispose();
        } catch {
          // Ignore
        }
        if (exportCtx && exportCtx.state !== 'closed') {
          exportCtx.close().catch(() => {
            // Ignore close errors
          });
        }
      };

      return { stream: dest.stream, start, cleanup };
    } catch (err) {
      log.warn('[MotionAudio] Failed to build live export audio track', { error: err });
      if (exportCtx && exportCtx.state !== 'closed') {
        exportCtx.close().catch(() => {});
      }
      return null;
    }
  }

  /**
   * Renders the trimmed, volume-scaled, fade-in/fade-out stereo AudioBuffer offline
   * via OfflineAudioContext for deterministic WebCodecs AAC-LC MP4 audio muxing.
   */
  async renderExportAudioBuffer(
    track: ArtboardAudioTrack,
    durationSec: number,
    targetSampleRate = 48000
  ): Promise<AudioBuffer | null> {
    if (!track?.url || track.muted || durationSec <= 0) {
      return null;
    }
    const OfflineCtx =
      typeof window !== 'undefined'
        ? window.OfflineAudioContext ||
          (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext
        : undefined;
    if (!OfflineCtx) {
      return null;
    }

    try {
      const sourceBuffer = await this.loadBuffer(track.url);
      if (!sourceBuffer) {
        return null;
      }

      const sampleRate = Math.max(16000, targetSampleRate || 48000);
      const totalSamples = Math.max(1024, Math.ceil(durationSec * sampleRate));
      const offline = new OfflineCtx(2, totalSamples, sampleRate);

      const src = offline.createBufferSource();
      src.buffer = sourceBuffer;

      const gain = offline.createGain();
      const targetVol = Math.max(0, Math.min(1, track.volume ?? 0.85));
      const fadeIn = Math.max(0, Math.min(track.fadeIn ?? 0.3, durationSec * 0.5));
      const fadeOut = Math.max(0, Math.min(track.fadeOut ?? 0.6, durationSec * 0.5));
      const offset = Math.max(0, Math.min(sourceBuffer.duration - 0.05, track.startOffset || 0));
      const clipPlayable = Math.min(durationSec, Math.max(0.05, sourceBuffer.duration - offset));

      if (fadeIn > 0.01) {
        gain.gain.setValueAtTime(0.0001, 0);
        gain.gain.linearRampToValueAtTime(targetVol, fadeIn);
      } else {
        gain.gain.setValueAtTime(targetVol, 0);
      }
      if (fadeOut > 0.01 && clipPlayable > fadeOut) {
        gain.gain.setValueAtTime(targetVol, clipPlayable - fadeOut);
        gain.gain.linearRampToValueAtTime(0.0001, clipPlayable);
      }

      src.connect(gain);
      gain.connect(offline.destination);
      src.start(0, offset, clipPlayable);

      return await offline.startRendering();
    } catch (err) {
      log.warn('[MotionAudio] Offline audio buffer render failed', { error: err });
      return null;
    }
  }

  /**
   * Mixes multiple active audio tracks (e.g., music soundtrack + AI voiceover) into one
   * deterministic offline stereo AudioBuffer for WebCodecs AAC-LC MP4 export.
   */
  async renderExportAudioTracks(
    tracks: Array<ArtboardAudioTrack | null | undefined>,
    durationSec: number,
    targetSampleRate = 48000
  ): Promise<AudioBuffer | null> {
    const playable = tracks.filter((t): t is ArtboardAudioTrack => Boolean(t?.url && !t.muted));
    if (playable.length === 0 || durationSec <= 0) {
      return null;
    }
    if (playable.length === 1) {
      return this.renderExportAudioBuffer(playable[0], durationSec, targetSampleRate);
    }

    const OfflineCtx =
      typeof window !== 'undefined'
        ? window.OfflineAudioContext ||
          (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext
        : undefined;
    if (!OfflineCtx) {
      return null;
    }

    try {
      const loaded = await Promise.all(
        playable.map(async (track) => {
          try {
            const buffer = await this.loadBuffer(track.url);
            return buffer ? { track, buffer } : null;
          } catch {
            return null;
          }
        })
      );
      const valid = loaded.filter((x): x is { track: ArtboardAudioTrack; buffer: AudioBuffer } => Boolean(x));
      if (valid.length === 0) {
        return null;
      }

      const sampleRate = Math.max(16000, targetSampleRate || 48000);
      const totalSamples = Math.max(1024, Math.ceil(durationSec * sampleRate));
      const offline = new OfflineCtx(2, totalSamples, sampleRate);
      const hasVoiceover = valid.some((v) => v.track.kind === 'voiceover');

      for (const { track, buffer } of valid) {
        const src = offline.createBufferSource();
        src.buffer = buffer;

        const gain = offline.createGain();
        const duckFactor = computeVoiceoverDuckFactor(track, hasVoiceover);
        const targetVol = Math.max(0, Math.min(1, (track.volume ?? 0.85) * duckFactor));
        const fadeIn = Math.max(
          0,
          Math.min(track.fadeIn ?? (track.kind === 'voiceover' ? 0.05 : 0.3), durationSec * 0.5)
        );
        const fadeOut = Math.max(
          0,
          Math.min(track.fadeOut ?? (track.kind === 'voiceover' ? 0.15 : 0.6), durationSec * 0.5)
        );
        const offset = Math.max(0, Math.min(buffer.duration - 0.05, track.startOffset || 0));
        const clipPlayable = Math.min(durationSec, Math.max(0.05, buffer.duration - offset));

        if (fadeIn > 0.01) {
          gain.gain.setValueAtTime(0.0001, 0);
          gain.gain.linearRampToValueAtTime(targetVol, fadeIn);
        } else {
          gain.gain.setValueAtTime(targetVol, 0);
        }
        if (fadeOut > 0.01 && clipPlayable > fadeOut) {
          gain.gain.setValueAtTime(targetVol, clipPlayable - fadeOut);
          gain.gain.linearRampToValueAtTime(0.0001, clipPlayable);
        }

        src.connect(gain);
        gain.connect(offline.destination);
        src.start(0, offset, clipPlayable);
      }

      return await offline.startRendering();
    } catch (err) {
      log.warn('[MotionAudio] Offline multi-track audio mix failed', { error: err });
      return null;
    }
  }

  /**
   * Mixes multiple active audio tracks into a single live MediaStreamAudioDestinationNode
   * for MediaRecorder WebM/MP4 fallback exports.
   */
  async createExportAudioTracks(
    tracks: Array<ArtboardAudioTrack | null | undefined>,
    durationSec: number
  ): Promise<{
    stream: MediaStream;
    start: () => void;
    cleanup: () => void;
  } | null> {
    const playable = tracks.filter((t): t is ArtboardAudioTrack => Boolean(t?.url && !t.muted));
    if (playable.length === 0 || durationSec <= 0) {
      return null;
    }
    if (playable.length === 1) {
      return this.createExportAudioTrack(playable[0], durationSec);
    }

    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!AudioCtx) {
      return null;
    }

    let exportCtx: AudioContext | null = null;
    try {
      const loaded = await Promise.all(
        playable.map(async (track) => {
          try {
            const buffer = await this.loadBuffer(track.url);
            return buffer ? { track, buffer } : null;
          } catch {
            return null;
          }
        })
      );
      const valid = loaded.filter((x): x is { track: ArtboardAudioTrack; buffer: AudioBuffer } => Boolean(x));
      if (valid.length === 0) {
        return null;
      }

      exportCtx = new AudioCtx();
      if (exportCtx.state === 'suspended') {
        await exportCtx.resume();
      }
      const dest = exportCtx.createMediaStreamDestination();
      const hasVoiceover = valid.some((v) => v.track.kind === 'voiceover');

      const nodes = valid.map(({ track, buffer }) => {
        const source = exportCtx!.createBufferSource();
        source.buffer = buffer;
        const gain = exportCtx!.createGain();
        const duckFactor = computeVoiceoverDuckFactor(track, hasVoiceover);
        const targetVol = Math.max(0, Math.min(1, (track.volume ?? 0.85) * duckFactor));
        const fadeIn = Math.max(
          0,
          Math.min(track.fadeIn ?? (track.kind === 'voiceover' ? 0.05 : 0.3), durationSec * 0.5)
        );
        const fadeOut = Math.max(
          0,
          Math.min(track.fadeOut ?? (track.kind === 'voiceover' ? 0.15 : 0.6), durationSec * 0.5)
        );
        const offset = Math.max(0, Math.min(buffer.duration - 0.05, track.startOffset || 0));
        const clipPlayable = Math.min(durationSec, Math.max(0.05, buffer.duration - offset));
        source.connect(gain);
        gain.connect(dest);
        return { source, gain, targetVol, fadeIn, fadeOut, offset, clipPlayable };
      });

      let started = false;
      const start = () => {
        if (!exportCtx || started) {
          return;
        }
        started = true;
        const t0 = exportCtx.currentTime;
        for (const n of nodes) {
          if (n.fadeIn > 0.01) {
            n.gain.gain.setValueAtTime(0.0001, t0);
            n.gain.gain.linearRampToValueAtTime(n.targetVol, t0 + n.fadeIn);
          } else {
            n.gain.gain.setValueAtTime(n.targetVol, t0);
          }
          if (n.fadeOut > 0.01 && n.clipPlayable > n.fadeOut) {
            n.gain.gain.setValueAtTime(n.targetVol, t0 + n.clipPlayable - n.fadeOut);
            n.gain.gain.linearRampToValueAtTime(0.0001, t0 + n.clipPlayable);
          }
          n.source.start(t0, n.offset, n.clipPlayable);
        }
      };

      const cleanup = () => {
        for (const n of nodes) {
          try {
            if (started) {
              n.source.stop();
            }
          } catch {
            // Ignore
          }
          try {
            n.source.disconnect();
            n.gain.disconnect();
          } catch {
            // Ignore
          }
        }
        if (exportCtx && exportCtx.state !== 'closed') {
          exportCtx.close().catch(() => {});
        }
      };

      return { stream: dest.stream, start, cleanup };
    } catch (err) {
      log.warn('[MotionAudio] Failed to build live export audio track', { error: err });
      if (exportCtx && exportCtx.state !== 'closed') {
        exportCtx.close().catch(() => {});
      }
      return null;
    }
  }
}

export const motionAudioEngine = new MotionAudioEngine();
