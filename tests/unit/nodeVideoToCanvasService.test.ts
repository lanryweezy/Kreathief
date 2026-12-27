import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildEditableVideoReelArtboard,
  consumeStagedVideoShotForEditor,
  extractNodeVideoPayload,
  resolveCanvasDimensionsForAspectRatio,
  stageVideoShotForEditor,
} from '../../services/nodeVideoToCanvasService';

describe('services/nodeVideoToCanvasService.ts — Task 10 Send Video Shot to Studio Canvas Bridge', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.clear();
    }
  });

  it('resolves canvas dimensions accurately for 9:16, 16:9, 1:1, and 4:5 video shots', () => {
    expect(resolveCanvasDimensionsForAspectRatio('9:16')).toEqual({ width: 1080, height: 1920 });
    expect(resolveCanvasDimensionsForAspectRatio('16:9')).toEqual({ width: 1920, height: 1080 });
    expect(resolveCanvasDimensionsForAspectRatio('1:1')).toEqual({ width: 1080, height: 1080 });
    expect(resolveCanvasDimensionsForAspectRatio('4:5')).toEqual({ width: 1080, height: 1350 });
  });

  it('places editable headline & brand CTA strictly inside TikTok/Reels safe zones over the synced video backdrop', () => {
    const { artboard, width, height, durationSec } = buildEditableVideoReelArtboard({
      videoUrl: 'https://proj.supabase.co/storage/v1/object/public/assets/users/u1/ai-videos/shot.mp4',
      posterSrc: 'https://cdn.kreathief.com/poster.png',
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      durationSec: 5,
      aspectRatio: '9:16',
      hasNativeAudio: true,
      prompt: 'Detty December rooftop concert fireworks',
      brandPrimaryColor: '#22C55E',
      brandFontFamily: 'Montserrat',
    });

    expect(width).toBe(1080);
    expect(height).toBe(1920);
    expect(durationSec).toBe(5);
    expect(artboard.motionSettings?.socialSafeZone).toBe('reels');
    expect(artboard.motionSettings?.videoBackdrop?.src).toContain('/ai-videos/shot.mp4');
    expect(artboard.motionSettings?.videoBackdrop?.muted).toBe(false);
    expect(artboard.motionSettings?.videoBackdrop?.vignetteOverlay).toBeGreaterThan(0);

    // Every pre-placed text & CTA layer sits cleanly inside 9:16 TikTok/Reels safe zone:
    // Top >= 240px, Bottom <= 1460px, Right edge <= 960px
    expect(artboard.layers.length).toBe(4);
    for (const layer of artboard.layers) {
      expect(layer.y).toBeGreaterThanOrEqual(240);
      expect(layer.y + (layer.height || 0)).toBeLessThanOrEqual(1460);
      expect(layer.x + (layer.width || 0)).toBeLessThanOrEqual(960);
    }

    const headline = artboard.layers.find((l) => l.name === 'Editable Reel Headline') as any;
    expect(headline?.type).toBe('text');
    expect(headline?.text).toBe('DETTY DECEMBER ROOFTOP CONCERT');
    expect(headline?.animation?.textKinetic).toBe('word-pop');

    const ctaPill = artboard.layers.find((l) => l.name === 'Brand CTA Pill') as any;
    expect(ctaPill?.color).toBe('#22C55E');
    expect(ctaPill?.animation?.loop?.type).toBe('pulse');
  });

  it('extracts video payloads from NodeGraph outputs and stages/consumes cross-route /node -> /editor handoff', () => {
    expect(extractNodeVideoPayload({ image: { src: 'https://cdn.kreathief.com/img.png' } })).toBeNull();

    const extracted = extractNodeVideoPayload({
      video: {
        src: 'https://proj.supabase.co/storage/v1/object/public/assets/cinema.mp4',
        posterSrc: 'https://cdn.kreathief.com/frame.png',
        aspectRatio: '9:16',
        durationSec: 8,
        hasNativeAudio: true,
        prompt: 'Luxury Lagos waterfront sunset',
      },
    });
    expect(extracted?.videoUrl).toContain('cinema.mp4');
    expect(extracted?.durationSec).toBe(8);

    expect(stageVideoShotForEditor(extracted!)).toBe(true);
    const consumedOnce = consumeStagedVideoShotForEditor();
    expect(consumedOnce?.videoUrl).toBe(extracted?.videoUrl);
    // Consumed once -> cleared on second read
    expect(consumeStagedVideoShotForEditor()).toBeNull();
  });
});
