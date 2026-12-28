import type { ArtboardAudioTrack, Layer } from '../../types';
import { extractPeaksAndTransientsFromSamples } from './motionAudioEngine';

/**
 * Procedural Frame-Synced SFX Synthesizer (Earshot / Cinetic Pattern — 0 Credits)
 *
 * Synthesizes studio-grade motion sound effects 100% in code (44.1 kHz 16-bit PCM WAV):
 *   - Whooshes (band-swept filtered noise with smooth envelope)
 *   - Sub-bass drops & kicks (exponential pitch-drop sine + subtle punch click)
 *   - Crisp UI ticks & tactile snaps (short high-frequency sine/triangle transients)
 *   - Warm glass chimes (harmonic major-9th bell decay)
 *   - Tension risers (rising filtered noise + pitch sweep)
 *
 * Automatically reads layer entrance delays from the active artboard so every cue lands
 * on the exact animation frame, then encodes a playable/muxable WAV Blob for live preview
 * and MP4/WebM export at $0 API cost.
 */

export type ProceduralSfxKitId = 'swiss-minimal' | 'streetwear-bass' | 'saas-crisp' | 'cinematic-riser';

export type ProceduralSfxEventKind = 'whoosh' | 'hit' | 'tick' | 'chime' | 'riser';

export interface ProceduralSfxCue {
  timeSec: number;
  kind: ProceduralSfxEventKind;
  gain: number;
  layerName?: string;
}

export interface ProceduralSfxKitPreset {
  id: ProceduralSfxKitId;
  label: string;
  tagline: string;
  bpm: number;
  primaryCue: ProceduralSfxEventKind;
  secondaryCue: ProceduralSfxEventKind;
  accentCue: ProceduralSfxEventKind;
}

export const PROCEDURAL_SFX_KITS: ReadonlyArray<ProceduralSfxKitPreset> = [
  {
    id: 'swiss-minimal',
    label: 'Swiss Minimal',
    tagline: 'Airy whooshes, micro UI ticks & warm bell chimes',
    bpm: 112,
    primaryCue: 'whoosh',
    secondaryCue: 'tick',
    accentCue: 'chime',
  },
  {
    id: 'streetwear-bass',
    label: 'Streetwear Bass',
    tagline: 'Punchy 808 drops, crisp snaps & fast whip sweeps',
    bpm: 128,
    primaryCue: 'hit',
    secondaryCue: 'whoosh',
    accentCue: 'hit',
  },
  {
    id: 'saas-crisp',
    label: 'SaaS Crisp',
    tagline: 'Tactile key clicks, subtle swooshes & clean pops',
    bpm: 118,
    primaryCue: 'tick',
    secondaryCue: 'whoosh',
    accentCue: 'chime',
  },
  {
    id: 'cinematic-riser',
    label: 'Cinematic Riser',
    tagline: 'Deep tension risers, impact drops & harmonic tail',
    bpm: 100,
    primaryCue: 'riser',
    secondaryCue: 'hit',
    accentCue: 'chime',
  },
];

// Deterministic PRNG (Mulberry32) so synthesized noise is 100% reproducible across renders & tests
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Extracts exact frame-synced SFX cues from animated layers on an artboard.
 * Falls back to rhythmic beat cues when layers have no explicit delays.
 */
export function extractSfxCuesFromLayers(
  layers: Layer[],
  durationSec: number,
  kitId: ProceduralSfxKitId = 'swiss-minimal'
): ProceduralSfxCue[] {
  const kit = PROCEDURAL_SFX_KITS.find((k) => k.id === kitId) || PROCEDURAL_SFX_KITS[0];
  const safeDur = Math.max(2, Math.min(30, durationSec || 6));

  const animated = (layers || [])
    .filter((l) => l.visible !== false && l.animation && l.animation.type && l.animation.type !== 'none')
    .map((l) => ({
      timeSec: Math.max(0.05, Math.min(safeDur - 0.35, Number(l.animation?.delay ?? 0) + 0.04)),
      layerType: l.type,
      layerName: l.name || l.type,
    }))
    .sort((a, b) => a.timeSec - b.timeSec);

  // Deduplicate cues closer than 140ms so dense layer staggers sound tight, not muddy
  const cues: ProceduralSfxCue[] = [];
  let lastTime = -1;
  for (let i = 0; i < animated.length; i++) {
    const item = animated[i];
    if (item.timeSec - lastTime < 0.14) {
      continue;
    }
    const kind: ProceduralSfxEventKind =
      i === 0
        ? kit.primaryCue
        : item.layerType === 'image'
          ? kit.primaryCue
          : item.layerType === 'text'
            ? kit.secondaryCue
            : kit.accentCue;
    cues.push({
      timeSec: Number(item.timeSec.toFixed(3)),
      kind,
      gain: i === 0 ? 0.85 : 0.65,
      layerName: item.layerName,
    });
    lastTime = item.timeSec;
  }

  // Fallback rhythmic cues if canvas layers have no motion delays yet
  if (cues.length === 0) {
    const step = Math.max(0.8, safeDur / 5);
    for (let idx = 0; idx < 5; idx++) {
      const t = Number(Math.min(safeDur - 0.4, 0.12 + idx * step).toFixed(3));
      const kind: ProceduralSfxEventKind =
        idx === 0 ? kit.primaryCue : idx === 4 ? kit.accentCue : idx % 2 === 1 ? kit.secondaryCue : kit.primaryCue;
      cues.push({ timeSec: t, kind, gain: idx === 0 || idx === 4 ? 0.82 : 0.62 });
    }
  } else {
    // Always add a subtle finishing chime near the end CTA if space remains
    const endCueTime = Number(Math.max(0.5, safeDur - 0.85).toFixed(3));
    if (endCueTime - cues[cues.length - 1].timeSec > 0.45) {
      cues.push({ timeSec: endCueTime, kind: kit.accentCue, gain: 0.72, layerName: 'Outro Accent' });
    }
  }

  return cues;
}

function mixCueIntoBuffer(buf: Float32Array, sampleRate: number, cue: ProceduralSfxCue, rng: () => number): void {
  const startIdx = Math.max(0, Math.floor(cue.timeSec * sampleRate));
  const maxLen = buf.length - startIdx;
  if (maxLen <= 16) {
    return;
  }

  const g = Math.max(0.1, Math.min(1, cue.gain));

  if (cue.kind === 'tick') {
    const len = Math.min(maxLen, Math.floor(sampleRate * 0.065));
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * 68);
      const freq = 1480 + 720 * Math.exp(-t * 90);
      const sample = (Math.sin(2 * Math.PI * freq * t) * 0.7 + (rng() * 2 - 1) * 0.18 * Math.exp(-t * 140)) * env;
      buf[startIdx + i] += sample * g * 0.55;
    }
    return;
  }

  if (cue.kind === 'hit') {
    const len = Math.min(maxLen, Math.floor(sampleRate * 0.42));
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const freq = 48 + 140 * Math.exp(-t * 28);
      phase += (2 * Math.PI * freq) / sampleRate;
      const subEnv = Math.exp(-t * 7.5);
      const transient = (rng() * 2 - 1) * Math.exp(-t * 110) * 0.35;
      const sample = Math.tanh((Math.sin(phase) * subEnv * 1.35 + transient) * 1.15);
      buf[startIdx + i] += sample * g * 0.72;
    }
    return;
  }

  if (cue.kind === 'whoosh') {
    const len = Math.min(maxLen, Math.floor(sampleRate * 0.34));
    let lp = 0;
    let lp2 = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const env = Math.sin(Math.PI * u) ** 1.4;
      const cutoff = 0.04 + 0.32 * Math.sin(Math.PI * u);
      const noise = rng() * 2 - 1;
      lp += cutoff * (noise - lp);
      lp2 += cutoff * (lp - lp2);
      const air = (lp - lp2) * 2.4;
      buf[startIdx + i] += air * env * g * 0.65;
    }
    return;
  }

  if (cue.kind === 'riser') {
    const len = Math.min(maxLen, Math.floor(sampleRate * 0.65));
    let lp = 0;
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const env = u < 0.88 ? (u / 0.88) ** 2 : Math.max(0, 1 - (u - 0.88) / 0.12);
      const freq = 110 + 380 * u * u;
      phase += (2 * Math.PI * freq) / sampleRate;
      const noise = rng() * 2 - 1;
      lp += (0.03 + 0.36 * u) * (noise - lp);
      const sample = lp * 0.55 + Math.sin(phase) * 0.35;
      buf[startIdx + i] += sample * env * g * 0.62;
    }
    return;
  }

  // 'chime' — warm studio harmonic bell chord (C5 + G5 + D6)
  const len = Math.min(maxLen, Math.floor(sampleRate * 0.72));
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const attack = Math.min(1, t / 0.008);
    const env = attack * Math.exp(-t * 5.2);
    const bell =
      Math.sin(2 * Math.PI * 523.25 * t) * 0.5 +
      Math.sin(2 * Math.PI * 783.99 * t) * 0.3 +
      Math.sin(2 * Math.PI * 1174.66 * t) * 0.2 * Math.exp(-t * 4);
    buf[startIdx + i] += bell * env * g * 0.5;
  }
}

/**
 * Renders all cues into a normalized mono Float32Array PCM buffer.
 */
export function synthesizeProceduralSfxPcm(
  cues: ProceduralSfxCue[],
  durationSec: number,
  sampleRate = 44100
): Float32Array {
  const safeDur = Math.max(2, Math.min(30, durationSec || 6));
  const totalSamples = Math.floor(safeDur * sampleRate);
  const buffer = new Float32Array(totalSamples);
  const rng = createRng(20270101 + cues.length * 97);

  for (const cue of cues) {
    mixCueIntoBuffer(buffer, sampleRate, cue, rng);
  }

  // Soft-limit & normalize peak to -1.5 dBFS (0.84) so SFX never clips
  let peak = 0;
  for (let i = 0; i < buffer.length; i++) {
    const v = Math.abs(buffer[i]);
    if (v > peak) {
      peak = v;
    }
  }
  if (peak > 0.84) {
    const scale = 0.84 / peak;
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] *= scale;
    }
  }
  return buffer;
}

/**
 * Encodes a mono Float32Array PCM buffer into a standard 16-bit PCM RIFF/WAVE Uint8Array.
 */
export function encodeMonoPcmToWavBytes(samples: Float32Array, sampleRate = 44100): Uint8Array {
  const dataSize = samples.length * 2;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(out);
}

/**
 * Generates a complete, ready-to-attach `ArtboardAudioTrack` (with Object URL WAV,
 * extracted waveform peaks, and beat transients) at 0 credits.
 */
export function buildProceduralSfxTrack(
  layers: Layer[],
  durationSec: number,
  kitId: ProceduralSfxKitId = 'swiss-minimal'
): { track: ArtboardAudioTrack; cues: ProceduralSfxCue[]; wavBytes: Uint8Array } {
  const sampleRate = 44100;
  const kit = PROCEDURAL_SFX_KITS.find((k) => k.id === kitId) || PROCEDURAL_SFX_KITS[0];
  const safeDur = Math.max(2, Math.min(30, durationSec || 6));
  const cues = extractSfxCuesFromLayers(layers, safeDur, kitId);
  const pcm = synthesizeProceduralSfxPcm(cues, safeDur, sampleRate);
  const wavBytes = encodeMonoPcmToWavBytes(pcm, sampleRate);
  const analysis = extractPeaksAndTransientsFromSamples(pcm, sampleRate, 96);

  let url = '';
  if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const blob = new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
    url = URL.createObjectURL(blob);
  }

  const track: ArtboardAudioTrack = {
    id: `proc_sfx_${kitId}_${Date.now().toString(36)}`,
    name: `${kit.label} SFX (${cues.length} cues · 0 cr)`,
    url,
    duration: safeDur,
    volume: 0.82,
    muted: false,
    startOffset: 0,
    fadeIn: 0.02,
    fadeOut: 0.25,
    peaks: analysis.peaks,
    transients: cues.map((c) => c.timeSec),
    detectedBpm: kit.bpm,
    kind: 'sfx',
  };

  return { track, cues, wavBytes };
}
