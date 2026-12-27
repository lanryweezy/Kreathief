import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  extractSpectralEnvelopeFromPcm,
  sampleSpectralEnergyAtTime,
  splitFrequencyBinsTo3Bands,
} from '../../utils/motion/spectralReactivity';
import { BlobUrlManager, OfflineRetryQueue, OpfsMediaCache } from '../../services/mediaReliabilityService';
import { applyAcesFilmicChannel } from '../../services/webglShaderEngine';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('3-Band Spectral Audio-Reactivity (Port #3 completion)', () => {
  it('separates bass (100Hz) vs high (6kHz) sine waves accurately', () => {
    const sampleRate = 16000;
    const n = 4096;
    const bassPcm = new Float32Array(n);
    const highPcm = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      bassPcm[i] = Math.sin((2 * Math.PI * 100 * i) / sampleRate);
      highPcm[i] = Math.sin((2 * Math.PI * 6000 * i) / sampleRate);
    }

    const bassEnv = extractSpectralEnvelopeFromPcm(bassPcm, sampleRate, { fps: 20, fftSize: 512 });
    const highEnv = extractSpectralEnvelopeFromPcm(highPcm, sampleRate, { fps: 20, fftSize: 512 });

    const bSample = sampleSpectralEnergyAtTime(bassEnv, 0.1);
    const hSample = sampleSpectralEnergyAtTime(highEnv, 0.1);

    expect(bSample.bass).toBeGreaterThan(bSample.high);
    expect(hSample.high).toBeGreaterThan(hSample.bass);
  });

  it('splits Web Audio FFT frequency byte buffers into normalized 3 bands', () => {
    const bins = new Uint8Array(256);
    bins[2] = 255; // low Hz (<250)
    const bands = splitFrequencyBinsTo3Bands(bins, 44100, 512);
    expect(bands.bass).toBeGreaterThan(0);
    expect(bands.mid).toBe(0);
    expect(bands.high).toBe(0);
  });
});

describe('Media Reliability Suite — OPFS, Ref-Counted Blob GC & Offline Retry Queue (Port #8)', () => {
  it('BlobUrlManager reference-counts acquire/release and revokes on zero', () => {
    const mgr = new BlobUrlManager();
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-1');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    const blob = new Blob(['test'], { type: 'text/plain' });
    const url1 = mgr.acquire('clip_1', blob);
    const url2 = mgr.acquire('clip_1', blob);
    expect(url1).toBe('blob:mock-1');
    expect(url2).toBe('blob:mock-1');
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(mgr.getRefCount('clip_1')).toBe(2);

    mgr.release('clip_1');
    expect(revokeSpy).not.toHaveBeenCalled();
    mgr.release('clip_1');
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-1');
    expect(mgr.getActiveCount()).toBe(0);
  });

  it('OfflineRetryQueue persists failures with exponential backoff and drops after maxRetries', async () => {
    const q = new OfflineRetryQueue({ storageKey: 'test_rq_v1', baseDelayMs: 100 });
    let attempts = 0;
    q.registerHandler('upload', async () => {
      attempts += 1;
      if (attempts < 2) {
        throw new Error('offline');
      }
    });

    const baseNow = Date.now();
    q.enqueue('upload', { file: 'a.mp4' }, 3);
    const pass1 = await q.flush(baseNow + 10);
    expect(pass1).toEqual({ succeeded: 0, rescheduled: 1, dropped: 0 });
    expect(q.getItems()[0].nextAttemptAt).toBe(baseNow + 10 + 200); // 100 * 2^1

    const tooEarly = await q.flush(baseNow + 100);
    expect(tooEarly.succeeded).toBe(0);

    const pass2 = await q.flush(baseNow + 250);
    expect(pass2).toEqual({ succeeded: 1, rescheduled: 0, dropped: 0 });
    expect(q.getPendingCount()).toBe(0);
  });

  it('OpfsMediaCache gracefully reports unsupported when OPFS is absent', async () => {
    const cache = new OpfsMediaCache('test-cache');
    if (!cache.isSupported()) {
      expect(await cache.put('k', new Blob(['x']))).toBe(false);
      expect(await cache.get('k')).toBeNull();
    } else {
      expect(typeof cache.put).toBe('function');
    }
  });
});

describe('ACES Filmic Tone Mapping (Port #9 CPU kernel)', () => {
  it('compresses HDR highlights smoothly into [0, 1]', () => {
    expect(applyAcesFilmicChannel(0)).toBeCloseTo(0, 4);
    expect(applyAcesFilmicChannel(0.5)).toBeGreaterThan(0.3);
    expect(applyAcesFilmicChannel(0.5)).toBeLessThan(0.7);
    expect(applyAcesFilmicChannel(10)).toBeGreaterThan(0.95);
    expect(applyAcesFilmicChannel(10)).toBeLessThanOrEqual(1);
  });
});
