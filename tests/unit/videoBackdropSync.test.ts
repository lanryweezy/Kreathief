import { describe, it, expect, vi } from 'vitest';
import {
  collectArtboardVideoUrls,
  computeSyncedVideoTime,
  computeVideoDrawRect,
  createArtboardVideoBackdrop,
  createVideoBackdropLayer,
  drawVideoFrameToCanvas,
  hasArtboardVideoContent,
  isVideoImageLayer,
  seekVideoDeterministically,
} from '../../utils/motion/videoBackdropSync';
import { hasArtboardMotion } from '../../utils/motion/motionEngine';
import type { Artboard } from '../../types';

describe('utils/motion/videoBackdropSync.ts — Task 7 Video Backdrop Layer & MP4 Frame-Sync', () => {
  it('computes deterministic synced video timestamps with startOffset, playbackRate, looping, and clamping', () => {
    // Looping 5s clip at timeline t=7.2s -> 2.2s
    expect(computeSyncedVideoTime(7.2, { videoDuration: 5, loop: true })).toBe(2.2);

    // Non-looping 5s clip at timeline t=7.2s -> clamped near end (4.98s)
    expect(computeSyncedVideoTime(7.2, { videoDuration: 5, loop: false })).toBe(4.98);

    // Start offset + 1.5x playback rate
    expect(computeSyncedVideoTime(2.0, { startOffset: 1.0, playbackRate: 1.5, videoDuration: 10, loop: true })).toBe(4);
  });

  it('computes distortion-free cover, contain, and fill source/destination rects', () => {
    // 16:9 landscape video (1920x1080) covering 9:16 vertical reel (1080x1920)
    const coverRect = computeVideoDrawRect(1920, 1080, 0, 0, 1080, 1920, 'cover');
    expect(coverRect.sh).toBe(1080);
    expect(Math.round(coverRect.sw)).toBe(608); // 1080 * (9/16) = 607.5 -> centered crop
    expect(Math.round(coverRect.sx)).toBe(656);
    expect(coverRect.dw).toBe(1080);
    expect(coverRect.dh).toBe(1920);

    // Contain centers vertically inside 9:16
    const containRect = computeVideoDrawRect(1920, 1080, 0, 0, 1080, 1920, 'contain');
    expect(containRect.dw).toBe(1080);
    expect(Math.round(containRect.dh)).toBe(608);
    expect(containRect.dy).toBeGreaterThan(600);

    // Fill stretches full frame
    const fillRect = computeVideoDrawRect(1920, 1080, 10, 20, 500, 500, 'fill');
    expect(fillRect).toEqual({ sx: 0, sy: 0, sw: 1920, sh: 1080, dx: 10, dy: 20, dw: 500, dh: 500 });
  });

  it('creates video backdrop layers & artboard backdrops and detects video motion for export', () => {
    const videoLayer = createVideoBackdropLayer({
      videoUrl: 'https://proj.supabase.co/storage/v1/object/public/assets/cinema.mp4',
      posterUrl: 'https://proj.supabase.co/storage/v1/object/public/assets/poster.png',
      width: 1080,
      height: 1920,
      duration: 5,
    });
    const backdrop = createArtboardVideoBackdrop({
      videoUrl: 'https://proj.supabase.co/storage/v1/object/public/assets/bg-loop.mp4',
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      vignetteOverlay: 0.25,
    });

    const artboard: Artboard = {
      id: 'ab_vid_1',
      name: 'Cinema Reel',
      x: 0,
      y: 0,
      width: 1080,
      height: 1920,
      backgroundColor: '#000000',
      layers: [videoLayer],
      motionSettings: {
        videoBackdrop: backdrop,
      },
    };

    expect(isVideoImageLayer(videoLayer)).toBe(true);
    expect(hasArtboardVideoContent(artboard)).toBe(true);
    expect(hasArtboardMotion(artboard.motionSettings)).toBe(true);
    expect(collectArtboardVideoUrls(artboard)).toEqual([
      'https://proj.supabase.co/storage/v1/object/public/assets/bg-loop.mp4',
      'https://proj.supabase.co/storage/v1/object/public/assets/cinema.mp4',
    ]);
  });

  it('seeks deterministically on seeked event and draws video frame with vignette scrim onto Canvas2D', async () => {
    const listeners = new Map<string, () => void>();
    const fakeVideo: any = {
      readyState: 4,
      videoWidth: 1920,
      videoHeight: 1080,
      duration: 5,
      _currentTime: 0,
      get currentTime() {
        return this._currentTime;
      },
      set currentTime(val: number) {
        this._currentTime = val;
        const cb = listeners.get('seeked');
        if (cb) {
          queueMicrotask(cb);
        }
      },
      addEventListener: vi.fn((ev: string, cb: () => void) => listeners.set(ev, cb)),
      removeEventListener: vi.fn((ev: string) => listeners.delete(ev)),
    };

    await seekVideoDeterministically(fakeVideo, 2.5);
    expect(fakeVideo.currentTime).toBe(2.5);

    const mockCtx: any = {
      globalAlpha: 1,
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      clip: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      drawImage: vi.fn(),
      fillRect: vi.fn(),
    };

    const drew = drawVideoFrameToCanvas(mockCtx, fakeVideo, 0, 0, 1080, 1920, {
      fit: 'cover',
      opacity: 0.9,
      cornerRadius: 24,
      flipX: true,
      vignetteOverlay: 0.3,
    });

    expect(drew).toBe(true);
    expect(mockCtx.clip).toHaveBeenCalledTimes(1);
    expect(mockCtx.scale).toHaveBeenCalledWith(-1, 1);
    expect(mockCtx.drawImage).toHaveBeenCalledTimes(1);
    expect(mockCtx.fillRect).toHaveBeenCalledWith(0, 0, 1080, 1920);
  });
});
