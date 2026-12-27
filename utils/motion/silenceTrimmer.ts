/**
 * 0.2s Silence Trimmer (RMS Envelope Detector)
 * Identifies dead-air gaps inside voiceovers/recordings and outputs tight jump-cut keep-ranges.
 */

export interface TimeRange {
  start: number;
  end: number;
}

export interface SilenceTrimOptions {
  thresholdDb?: number; // default -38 dBFS
  minSilenceSec?: number; // default 0.2s
  paddingSec?: number; // default 0.05s kept around speech edges
  windowSec?: number; // default 0.02s RMS bucket
}

export interface SilenceTrimReport {
  originalDuration: number;
  trimmedDuration: number;
  savedSeconds: number;
  silentRanges: TimeRange[];
  keepRanges: TimeRange[];
}

export function detectSilenceSegments(
  samples: Float32Array | number[],
  sampleRate: number,
  options: SilenceTrimOptions = {}
): SilenceTrimReport {
  const safeRate = Math.max(1, sampleRate);
  const originalDuration = samples.length / safeRate;
  if (samples.length === 0) {
    return {
      originalDuration: 0,
      trimmedDuration: 0,
      savedSeconds: 0,
      silentRanges: [],
      keepRanges: [],
    };
  }

  const thresholdDb = options.thresholdDb ?? -38;
  const thresholdAmp = Math.pow(10, thresholdDb / 20);
  const minSilenceSec = Math.max(0.05, options.minSilenceSec ?? 0.2);
  const paddingSec = Math.max(0, options.paddingSec ?? 0.05);
  const windowSize = Math.max(1, Math.floor(safeRate * (options.windowSec ?? 0.02)));
  const totalWindows = Math.ceil(samples.length / windowSize);

  const rawSilent: TimeRange[] = [];
  let silenceStart: number | null = null;

  for (let w = 0; w < totalWindows; w++) {
    const startIdx = w * windowSize;
    const endIdx = Math.min(samples.length, startIdx + windowSize);
    let sumSq = 0;
    for (let i = startIdx; i < endIdx; i++) {
      const s = samples[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, endIdx - startIdx));
    const isSilent = rms < thresholdAmp;
    const tStart = startIdx / safeRate;
    const tEnd = endIdx / safeRate;

    if (isSilent && silenceStart === null) {
      silenceStart = tStart;
    } else if (!isSilent && silenceStart !== null) {
      if (tStart - silenceStart >= minSilenceSec) {
        const paddedStart = Math.min(tStart, silenceStart + paddingSec);
        const paddedEnd = Math.max(paddedStart, tStart - paddingSec);
        if (paddedEnd - paddedStart > 0.02) {
          rawSilent.push({ start: Number(paddedStart.toFixed(3)), end: Number(paddedEnd.toFixed(3)) });
        }
      }
      silenceStart = null;
    }

    if (w === totalWindows - 1 && silenceStart !== null && tEnd - silenceStart >= minSilenceSec) {
      const paddedStart = Math.min(tEnd, silenceStart + paddingSec);
      if (tEnd - paddedStart > 0.02) {
        rawSilent.push({ start: Number(paddedStart.toFixed(3)), end: Number(tEnd.toFixed(3)) });
      }
    }
  }

  // Invert silent ranges into contiguous keep-ranges
  const keepRanges: TimeRange[] = [];
  let cursor = 0;
  for (const s of rawSilent) {
    if (s.start > cursor + 0.01) {
      keepRanges.push({ start: Number(cursor.toFixed(3)), end: Number(s.start.toFixed(3)) });
    }
    cursor = Math.max(cursor, s.end);
  }
  if (cursor < originalDuration - 0.01) {
    keepRanges.push({ start: Number(cursor.toFixed(3)), end: Number(originalDuration.toFixed(3)) });
  }

  const trimmedDuration = keepRanges.reduce((acc, r) => acc + (r.end - r.start), 0);
  return {
    originalDuration: Number(originalDuration.toFixed(3)),
    trimmedDuration: Number(trimmedDuration.toFixed(3)),
    savedSeconds: Number(Math.max(0, originalDuration - trimmedDuration).toFixed(3)),
    silentRanges: rawSilent,
    keepRanges,
  };
}
