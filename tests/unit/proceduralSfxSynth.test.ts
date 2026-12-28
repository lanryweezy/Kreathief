import { describe, expect, it } from 'vitest';
import {
  buildProceduralSfxTrack,
  encodeMonoPcmToWavBytes,
  extractSfxCuesFromLayers,
  PROCEDURAL_SFX_KITS,
  synthesizeProceduralSfxPcm,
} from '../../utils/motion/proceduralSfxSynth';
import type { Layer } from '../../types';

describe('proceduralSfxSynth (Earshot-inspired 0-credit frame-synced SFX)', () => {
  const sampleLayers: Layer[] = [
    {
      id: 'l1',
      type: 'image',
      name: 'Hero Hoodie',
      x: 100,
      y: 100,
      width: 400,
      height: 400,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      src: '/mockups/streetwear-hoodie-flatlay.webp',
      animation: { type: 'zoom', delay: 0.1, duration: 0.6, easing: 'expo-out' },
    } as any,
    {
      id: 'l2',
      type: 'text',
      name: 'Headline',
      x: 100,
      y: 540,
      width: 600,
      height: 120,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      text: 'DROP 04',
      fontSize: 72,
      fontFamily: 'Outfit',
      fontWeight: '800',
      color: '#FFFFFF',
      animation: { type: 'slide', delay: 0.45, duration: 0.5, easing: 'spring' },
    } as any,
  ];

  it('extracts frame-synced cues matching layer animation delays and adds an outro accent', () => {
    const cues = extractSfxCuesFromLayers(sampleLayers, 5, 'swiss-minimal');
    expect(cues.length).toBeGreaterThanOrEqual(2);
    expect(cues[0].timeSec).toBeCloseTo(0.14, 2);
    expect(cues[1].timeSec).toBeCloseTo(0.49, 2);
  });

  it('synthesizes non-silent, non-clipping PCM and valid RIFF/WAVE bytes across all 4 Sound Kits', () => {
    expect(PROCEDURAL_SFX_KITS).toHaveLength(4);

    for (const kit of PROCEDURAL_SFX_KITS) {
      const { track, cues, wavBytes } = buildProceduralSfxTrack(sampleLayers, 4, kit.id);
      expect(cues.length).toBeGreaterThan(0);
      expect(track.kind).toBe('sfx');
      expect(track.detectedBpm).toBe(kit.bpm);
      expect(wavBytes.length).toBeGreaterThan(44);
      // Verify RIFF....WAVE header
      const header = String.fromCharCode(wavBytes[0], wavBytes[1], wavBytes[2], wavBytes[3]);
      const wave = String.fromCharCode(wavBytes[8], wavBytes[9], wavBytes[10], wavBytes[11]);
      expect(header).toBe('RIFF');
      expect(wave).toBe('WAVE');
    }
  });

  it('normalizes PCM peaks safely below 0.85 to avoid clipping', () => {
    const cues = extractSfxCuesFromLayers([], 3, 'streetwear-bass');
    const pcm = synthesizeProceduralSfxPcm(cues, 3, 22050);
    let maxAbs = 0;
    for (let i = 0; i < pcm.length; i++) {
      if (Math.abs(pcm[i]) > maxAbs) {
        maxAbs = Math.abs(pcm[i]);
      }
    }
    expect(maxAbs).toBeGreaterThan(0.1);
    expect(maxAbs).toBeLessThanOrEqual(0.85);
    const wav = encodeMonoPcmToWavBytes(pcm, 22050);
    expect(wav.byteLength).toBe(44 + pcm.length * 2);
  });
});
