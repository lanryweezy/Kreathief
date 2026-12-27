/**
 * framePatchService.ts
 * Zero-Credit Video Frame Patch Loop + Pixel-Diff Verification Overlay
 *
 * 1. Extract any frame from an attached/generated video clip deterministically
 *    onto the canvas as a lossless PNG layer ($0 video credits) so typos or
 *    small artifacts can be patched with Kreathief's editable text/inpaint tools.
 * 2. Compute a pixel-diff verification heatmap between original and AI-edited
 *    images to confirm localized edits stayed inside target regions
 *    (inspired by Nano Banana 3's <0.1% background drift benchmark).
 */

export interface PixelDiffResult {
  driftPercent: number; // 0..100 percentage of pixels shifted beyond threshold
  unchangedPercent: number;
  changedPixels: number;
  totalPixels: number;
  passesStrictLock: boolean; // true when unmasked/overall drift <= 0.1% (or custom target)
  heatmapDataUrl: string | null;
  width: number;
  height: number;
}

/**
 * Extracts a single frame from a video URL at `timeSec` locally in the browser ($0 credits).
 */
export async function extractVideoFrameToDataUrl(
  videoUrl: string,
  timeSec = 0,
  opts: { maxDimension?: number; format?: 'png' | 'jpeg'; quality?: number } = {}
): Promise<{ dataUrl: string; width: number; height: number; capturedAtSec: number }> {
  if (!videoUrl?.trim()) {
    throw new Error('Missing video URL for frame extraction.');
  }

  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    if (!videoUrl.startsWith('data:') && !videoUrl.startsWith('blob:')) {
      video.crossOrigin = 'anonymous';
    }

    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
    };

    const fail = (err: unknown) => {
      cleanup();
      reject(err instanceof Error ? err : new Error('Could not extract video frame.'));
    };

    video.onerror = () => fail(new Error('Failed to load video stream for zero-credit frame extraction.'));

    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const target = dur > 0 ? Math.max(0, Math.min(dur - 0.02, timeSec)) : Math.max(0, timeSec);
      video.currentTime = target;
    };

    video.onseeked = () => {
      try {
        const srcW = Math.max(1, video.videoWidth || 1080);
        const srcH = Math.max(1, video.videoHeight || 1920);
        const maxDim = Math.max(256, Math.min(2048, opts.maxDimension ?? 1440));
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const w = Math.max(1, Math.round(srcW * scale));
        const h = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas 2D context unavailable for frame extraction.');
        }
        ctx.drawImage(video, 0, 0, w, h);
        const fmt = opts.format || 'png';
        const dataUrl =
          fmt === 'jpeg' ? canvas.toDataURL('image/jpeg', opts.quality ?? 0.94) : canvas.toDataURL('image/png');
        const capturedAtSec = Number((video.currentTime || 0).toFixed(2));
        cleanup();
        resolve({ dataUrl, width: w, height: h, capturedAtSec });
      } catch (err) {
        fail(err);
      }
    };

    video.src = videoUrl;
  });
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image for pixel-diff verification.'));
    img.src = src;
  });
}

/**
 * Pure pixel-buffer diff scorer (safe for both Node unit tests and browser canvas).
 */
export function scorePixelDriftFromBuffers(
  beforeRgba: Uint8ClampedArray,
  afterRgba: Uint8ClampedArray,
  threshold = 18,
  strictDriftCeilingPct = 0.1
): {
  driftPercent: number;
  unchangedPercent: number;
  changedPixels: number;
  totalPixels: number;
  passesStrictLock: boolean;
} {
  const len = Math.min(beforeRgba.length, afterRgba.length);
  const totalPixels = Math.max(1, Math.floor(len / 4));
  let changedPixels = 0;

  for (let i = 0; i + 3 < len; i += 4) {
    const dr = Math.abs(beforeRgba[i] - afterRgba[i]);
    const dg = Math.abs(beforeRgba[i + 1] - afterRgba[i + 1]);
    const db = Math.abs(beforeRgba[i + 2] - afterRgba[i + 2]);
    if (dr + dg + db > threshold * 3) {
      changedPixels++;
    }
  }

  const driftPercent = Number(((changedPixels / totalPixels) * 100).toFixed(3));
  const unchangedPercent = Number((100 - driftPercent).toFixed(3));
  return {
    driftPercent,
    unchangedPercent,
    changedPixels,
    totalPixels,
    passesStrictLock: driftPercent <= strictDriftCeilingPct,
  };
}

/**
 * Computes a visual pixel-diff heatmap PNG overlay highlighting shifted regions between
 * `beforeSrc` (original) and `afterSrc` (localized AI edit).
 */
export async function computePixelDiffHeatmap(
  beforeSrc: string,
  afterSrc: string,
  opts: { threshold?: number; maxDimension?: number; strictDriftCeilingPct?: number } = {}
): Promise<PixelDiffResult> {
  const threshold = opts.threshold ?? 18;
  const maxDim = Math.max(128, Math.min(1024, opts.maxDimension ?? 640));
  const [beforeImg, afterImg] = await Promise.all([loadImg(beforeSrc), loadImg(afterSrc)]);
  const srcW = Math.max(1, beforeImg.naturalWidth || 512);
  const srcH = Math.max(1, beforeImg.naturalHeight || 512);
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const cA = document.createElement('canvas');
  cA.width = w;
  cA.height = h;
  const ctxA = cA.getContext('2d');
  const cB = document.createElement('canvas');
  cB.width = w;
  cB.height = h;
  const ctxB = cB.getContext('2d');
  const cOut = document.createElement('canvas');
  cOut.width = w;
  cOut.height = h;
  const ctxOut = cOut.getContext('2d');

  if (!ctxA || !ctxB || !ctxOut) {
    throw new Error('Canvas 2D unavailable for pixel-diff heatmap.');
  }

  ctxA.drawImage(beforeImg, 0, 0, w, h);
  ctxB.drawImage(afterImg, 0, 0, w, h);

  const dA = ctxA.getImageData(0, 0, w, h).data;
  const dB = ctxB.getImageData(0, 0, w, h).data;
  const out = ctxOut.createImageData(w, h);
  const oData = out.data;

  for (let i = 0; i + 3 < dA.length; i += 4) {
    const delta = Math.abs(dA[i] - dB[i]) + Math.abs(dA[i + 1] - dB[i + 1]) + Math.abs(dA[i + 2] - dB[i + 2]);
    if (delta > threshold * 3) {
      // High-contrast signal amber-red heat marker on drifted pixels
      const norm = Math.min(1, (delta - threshold * 3) / 320);
      oData[i] = 245;
      oData[i + 1] = Math.round(158 * (1 - norm * 0.65));
      oData[i + 2] = Math.round(35 * (1 - norm * 0.8));
      oData[i + 3] = Math.round(145 + norm * 105);
    } else {
      oData[i] = 0;
      oData[i + 1] = 0;
      oData[i + 2] = 0;
      oData[i + 3] = 0;
    }
  }

  ctxOut.putImageData(out, 0, 0);
  const score = scorePixelDriftFromBuffers(dA, dB, threshold, opts.strictDriftCeilingPct ?? 0.1);

  return {
    ...score,
    heatmapDataUrl: cOut.toDataURL('image/png'),
    width: w,
    height: h,
  };
}
