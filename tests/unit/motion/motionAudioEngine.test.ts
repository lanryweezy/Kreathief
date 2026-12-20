import { describe, it, expect } from 'vitest';
import {
  computeAudioEnvelopeGain,
  extractPeaksAndTransientsFromSamples,
} from '../../../utils/motion/motionAudioEngine';

describe('Phase 3 Motion Audio Engine (Waveform, Transients, BPM & Fade Envelopes)', () => {
  it('computes deterministic fade-in, sustain, fade-out, and muted audio gain envelopes', () => {
    expect(computeAudioEnvelopeGain(0, 5, 0.8, 0.5, 1.0, false)).toBeCloseTo(0, 4);
    expect(computeAudioEnvelopeGain(0.25, 5, 0.8, 0.5, 1.0, false)).toBeCloseTo(0.4, 3);
    expect(computeAudioEnvelopeGain(2.0, 5, 0.8, 0.5, 1.0, false)).toBeCloseTo(0.8, 4);
    expect(computeAudioEnvelopeGain(4.5, 5, 0.8, 0.5, 1.0, false)).toBeCloseTo(0.4, 3);
    expect(computeAudioEnvelopeGain(5.0, 5, 0.8, 0.5, 1.0, false)).toBeCloseTo(0, 4);
    expect(computeAudioEnvelopeGain(2.0, 5, 0.8, 0.5, 1.0, true)).toBe(0);
  });

  it('extracts normalized peaks, detects rhythmic beat transients, and estimates 120 BPM accurately', () => {
    const sampleRate = 8000;
    const durationSec = 4.0;
    const totalSamples = Math.floor(sampleRate * durationSec);
    const samples = new Float32Array(totalSamples);

    // Synthesize sharp 120 BPM kick pulses (every 0.5s: 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5)
    for (let beat = 1; beat <= 7; beat++) {
      const startIdx = Math.floor(beat * 0.5 * sampleRate);
      const pulseLen = Math.floor(0.06 * sampleRate);
      for (let i = 0; i < pulseLen && startIdx + i < totalSamples; i++) {
        const decay = Math.exp((-i / pulseLen) * 5);
        samples[startIdx + i] = Math.sin((i / sampleRate) * Math.PI * 2 * 90) * decay;
      }
    }

    const result = extractPeaksAndTransientsFromSamples(samples, sampleRate, 64);

    expect(result.duration).toBeCloseTo(4.0, 1);
    expect(result.peaks).toHaveLength(64);
    expect(Math.max(...result.peaks)).toBeCloseTo(1, 2);
    expect(Math.min(...result.peaks)).toBeGreaterThanOrEqual(0.04);
    expect(result.transients.length).toBeGreaterThanOrEqual(5);
    // 120 BPM within +/- 8 BPM tolerance
    expect(result.detectedBpm).toBeGreaterThanOrEqual(112);
    expect(result.detectedBpm).toBeLessThanOrEqual(128);
  });

  it('handles empty audio buffers safely without throwing', () => {
    const res = extractPeaksAndTransientsFromSamples(new Float32Array(0), 44100, 32);
    expect(res.duration).toBe(0);
    expect(res.peaks).toHaveLength(32);
    expect(res.transients).toEqual([]);
    expect(res.detectedBpm).toBe(120);
  });
});
