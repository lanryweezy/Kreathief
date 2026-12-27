/**
 * 3-Band Spectral Audio-Reactivity Engine (Bass / Mid / High)
 * Pure zero-dependency Cooley-Tukey radix-2 FFT + windowed RMS envelope extractor.
 * Works identically during live Web Audio preview and offline MP4 export.
 */

export interface SpectralFrame {
  timeSec: number;
  /** Normalized 0..1 sub-bass / kick energy (0-250 Hz). */
  bass: number;
  /** Normalized 0..1 vocal / snare body energy (250 Hz-4 kHz). */
  mid: number;
  /** Normalized 0..1 hi-hat / air energy (4 kHz+). */
  high: number;
}

export interface SpectralEnvelope {
  sampleRate: number;
  fps: number;
  durationSec: number;
  frames: SpectralFrame[];
}

function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) {
    p <<= 1;
  }
  return p;
}

/** In-place iterative radix-2 Cooley-Tukey FFT. `re` and `im` lengths must be a power of 2. */
function fftInPlace(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wStepR = Math.cos(angle);
    const wStepI = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wr = 1;
      let wi = 0;
      for (let j = 0; j < half; j++) {
        const uIdx = i + j;
        const vIdx = uIdx + half;
        const vr = re[vIdx] * wr - im[vIdx] * wi;
        const vi = re[vIdx] * wi + im[vIdx] * wr;
        re[vIdx] = re[uIdx] - vr;
        im[vIdx] = im[uIdx] - vi;
        re[uIdx] += vr;
        im[uIdx] += vi;
        const nextWr = wr * wStepR - wi * wStepI;
        wi = wr * wStepI + wi * wStepR;
        wr = nextWr;
      }
    }
  }
}

/**
 * Extracts a normalized 3-band (bass / mid / high) spectral envelope from mono PCM samples.
 */
export function extractSpectralEnvelopeFromPcm(
  samples: Float32Array,
  sampleRate: number,
  options: { fps?: number; fftSize?: number } = {}
): SpectralEnvelope {
  const safeRate = Math.max(8000, sampleRate || 44100);
  const fps = Math.max(10, Math.min(60, Math.round(options.fps ?? 30)));
  const fftSize = Math.max(128, Math.min(2048, nextPowerOfTwo(options.fftSize ?? 512)));
  const durationSec = samples.length / safeRate;
  if (samples.length === 0) {
    return { sampleRate: safeRate, fps, durationSec: 0, frames: [] };
  }

  const hopSize = Math.max(1, Math.round(safeRate / fps));
  const re = new Float32Array(fftSize);
  const im = new Float32Array(fftSize);
  const hann = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  const freqPerBin = safeRate / fftSize;
  const halfBins = fftSize >> 1;
  const bassMaxBin = Math.max(1, Math.floor(250 / freqPerBin));
  const midMaxBin = Math.max(bassMaxBin + 1, Math.floor(4000 / freqPerBin));

  const rawFrames: SpectralFrame[] = [];
  let maxBass = 1e-6;
  let maxMid = 1e-6;
  let maxHigh = 1e-6;

  for (let offset = 0; offset < samples.length; offset += hopSize) {
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < fftSize && offset + i < samples.length; i++) {
      re[i] = samples[offset + i] * hann[i];
    }
    fftInPlace(re, im);

    let bassSum = 0;
    let bassCount = 0;
    let midSum = 0;
    let midCount = 0;
    let highSum = 0;
    let highCount = 0;

    for (let b = 1; b < halfBins; b++) {
      const mag = Math.hypot(re[b], im[b]);
      if (b <= bassMaxBin) {
        bassSum += mag;
        bassCount += 1;
      } else if (b <= midMaxBin) {
        midSum += mag;
        midCount += 1;
      } else {
        highSum += mag;
        highCount += 1;
      }
    }

    const bass = bassCount > 0 ? bassSum / bassCount : 0;
    const mid = midCount > 0 ? midSum / midCount : 0;
    const high = highCount > 0 ? highSum / highCount : 0;
    if (bass > maxBass) {
      maxBass = bass;
    }
    if (mid > maxMid) {
      maxMid = mid;
    }
    if (high > maxHigh) {
      maxHigh = high;
    }

    rawFrames.push({
      timeSec: Number((offset / safeRate).toFixed(4)),
      bass,
      mid,
      high,
    });
  }

  const frames = rawFrames.map((f) => ({
    timeSec: f.timeSec,
    bass: Number(Math.min(1, f.bass / maxBass).toFixed(4)),
    mid: Number(Math.min(1, f.mid / maxMid).toFixed(4)),
    high: Number(Math.min(1, f.high / maxHigh).toFixed(4)),
  }));

  return { sampleRate: safeRate, fps, durationSec, frames };
}

/**
 * Computes normalized 3-band spectral energy directly from a Web Audio frequency byte buffer.
 */
export function splitFrequencyBinsTo3Bands(
  frequencyData: Uint8Array,
  sampleRate: number,
  fftSize: number
): { bass: number; mid: number; high: number } {
  if (!frequencyData || frequencyData.length === 0) {
    return { bass: 0, mid: 0, high: 0 };
  }
  const freqPerBin = Math.max(1, sampleRate) / Math.max(2, fftSize);
  let bass = 0;
  let mid = 0;
  let high = 0;
  let bassN = 0;
  let midN = 0;
  let highN = 0;

  for (let i = 1; i < frequencyData.length; i++) {
    const hz = i * freqPerBin;
    const norm = frequencyData[i] / 255;
    if (hz < 250) {
      bass += norm;
      bassN += 1;
    } else if (hz < 4000) {
      mid += norm;
      midN += 1;
    } else {
      high += norm;
      highN += 1;
    }
  }

  return {
    bass: bassN > 0 ? Number((bass / bassN).toFixed(4)) : 0,
    mid: midN > 0 ? Number((mid / midN).toFixed(4)) : 0,
    high: highN > 0 ? Number((high / highN).toFixed(4)) : 0,
  };
}

/**
 * Linearly interpolates spectral energy at any playback timestamp (seconds).
 */
export function sampleSpectralEnergyAtTime(
  envelope: SpectralEnvelope,
  timeSec: number
): { bass: number; mid: number; high: number } {
  const frames = envelope?.frames || [];
  if (frames.length === 0) {
    return { bass: 0, mid: 0, high: 0 };
  }
  if (timeSec <= 0) {
    return { bass: frames[0].bass, mid: frames[0].mid, high: frames[0].high };
  }
  const idxFloat = timeSec * envelope.fps;
  const idx0 = Math.min(frames.length - 1, Math.max(0, Math.floor(idxFloat)));
  const idx1 = Math.min(frames.length - 1, idx0 + 1);
  const alpha = Math.max(0, Math.min(1, idxFloat - idx0));
  const f0 = frames[idx0];
  const f1 = frames[idx1];
  return {
    bass: Number((f0.bass + (f1.bass - f0.bass) * alpha).toFixed(4)),
    mid: Number((f0.mid + (f1.mid - f0.mid) * alpha).toFixed(4)),
    high: Number((f0.high + (f1.high - f0.high) * alpha).toFixed(4)),
  };
}
