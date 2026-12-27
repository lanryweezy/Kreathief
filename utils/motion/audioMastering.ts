import type { AudioMasteringPresetId } from '../../types';

/**
 * 5-Band Parametric EQ & Brickwall Limiter Web Audio Mastering Chain
 * Works identically inside live AudioContext preview and OfflineAudioContext MP4 export.
 */

export interface EqBandSpec {
  id: string;
  label: string;
  frequency: number;
  type: BiquadFilterType;
  q: number;
}

export const EQ_BAND_SPECS: EqBandSpec[] = [
  { id: 'sub', label: '80Hz', frequency: 80, type: 'lowshelf', q: 0.7 },
  { id: 'low-mid', label: '250Hz', frequency: 250, type: 'peaking', q: 1.0 },
  { id: 'mid', label: '1kHz', frequency: 1000, type: 'peaking', q: 1.0 },
  { id: 'presence', label: '4kHz', frequency: 4000, type: 'peaking', q: 1.1 },
  { id: 'air', label: '12kHz', frequency: 12000, type: 'highshelf', q: 0.7 },
];

export interface AudioMasteringPreset {
  id: AudioMasteringPresetId;
  label: string;
  description: string;
  gainsDb: [number, number, number, number, number];
  limiterEnabled: boolean;
}

export const AUDIO_MASTERING_PRESETS: AudioMasteringPreset[] = [
  {
    id: 'flat',
    label: 'Flat',
    description: 'Neutral pass-through with optional peak protection',
    gainsDb: [0, 0, 0, 0, 0],
    limiterEnabled: true,
  },
  {
    id: 'broadcast-voice',
    label: 'Broadcast Voice',
    description: 'Cuts mud at 250Hz and boosts speech presence at 4kHz',
    gainsDb: [-2, -3.5, 1, 3.5, 2],
    limiterEnabled: true,
  },
  {
    id: 'warm-podcast',
    label: 'Warm Podcast',
    description: 'Adds gentle low warmth with smooth upper air',
    gainsDb: [2, -1.5, 0, 2, 1.5],
    limiterEnabled: true,
  },
  {
    id: 'club-bass',
    label: 'Club Bass',
    description: 'Punches 80Hz sub-bass and crisp 12kHz hi-hats',
    gainsDb: [4, -1.5, -1, 1.5, 3],
    limiterEnabled: true,
  },
  {
    id: 'crisp-social',
    label: 'Crisp Social',
    description: 'Phone-speaker clarity for Reels, TikTok, and Shorts',
    gainsDb: [-1, -2, 1.5, 3, 2.5],
    limiterEnabled: true,
  },
];

export function getMasteringPreset(id?: AudioMasteringPresetId): AudioMasteringPreset {
  return AUDIO_MASTERING_PRESETS.find((p) => p.id === id) || AUDIO_MASTERING_PRESETS[0];
}

export interface MasteringChainHandle {
  outputNode: AudioNode;
  bands: BiquadFilterNode[];
  limiter: DynamicsCompressorNode | null;
  setGains: (gainsDb: [number, number, number, number, number]) => void;
  dispose: () => void;
}

export interface MasteringChainOptions {
  presetId?: AudioMasteringPresetId;
  gainsDb?: [number, number, number, number, number];
  limiterEnabled?: boolean;
}

/**
 * Connects a source node through a 5-band parametric EQ and an optional -1.5 dBFS brickwall limiter.
 */
export function connectAudioMasteringChain(
  ctx: BaseAudioContext,
  source: AudioNode,
  options: MasteringChainOptions = {}
): MasteringChainHandle {
  const preset = getMasteringPreset(options.presetId);
  const gains = options.gainsDb || preset.gainsDb;
  const useLimiter = options.limiterEnabled !== undefined ? options.limiterEnabled : preset.limiterEnabled;

  const bands: BiquadFilterNode[] = [];
  let current: AudioNode = source;

  EQ_BAND_SPECS.forEach((spec, idx) => {
    const filter = ctx.createBiquadFilter();
    filter.type = spec.type;
    filter.frequency.value = spec.frequency;
    filter.Q.value = spec.q;
    filter.gain.value = Math.max(-12, Math.min(12, gains[idx] ?? 0));
    current.connect(filter);
    current = filter;
    bands.push(filter);
  });

  let limiter: DynamicsCompressorNode | null = null;
  if (useLimiter && typeof ctx.createDynamicsCompressor === 'function') {
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.08;
    current.connect(limiter);
    current = limiter;
  }

  return {
    outputNode: current,
    bands,
    limiter,
    setGains: (nextGains) => {
      bands.forEach((band, idx) => {
        band.gain.value = Math.max(-12, Math.min(12, nextGains[idx] ?? 0));
      });
    },
    dispose: () => {
      bands.forEach((band) => {
        try {
          band.disconnect();
        } catch {
          // Already disconnected
        }
      });
      if (limiter) {
        try {
          limiter.disconnect();
        } catch {
          // Already disconnected
        }
      }
    },
  };
}
