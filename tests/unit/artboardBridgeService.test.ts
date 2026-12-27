import { describe, it, expect, vi } from 'vitest';
import {
  BRIDGE_CAPABLE_VIDEO_MODELS,
  animateBetweenArtboards,
  inferBridgeAspectRatio,
  renderArtboardKeyframeDataUrl,
} from '../../services/artboardBridgeService';
import type { Artboard } from '../../types';

function makeArtboard(id: string, name: string, width = 1080, height = 1920): Artboard {
  return {
    id,
    name,
    x: 0,
    y: 0,
    width,
    height,
    backgroundColor: '#0D0B18',
    layers: [],
  };
}

describe('services/artboardBridgeService.ts — Task 8 Start/End Artboard Keyframe Bridging', () => {
  it('filters bridge-capable models to start/end-frame frontier models (Kling v3 Pro, Seedance Pro, Veo 3.1)', () => {
    const ids = BRIDGE_CAPABLE_VIDEO_MODELS.map((m) => m.id);
    expect(ids).toContain('fal-ai/kling-video/v3/pro/image-to-video');
    expect(ids).toContain('fal-ai/bytedance/seedance/v1/pro/image-to-video');
    expect(ids).toContain('fal-ai/veo3.1/image-to-video');
    expect(ids).not.toContain('fal-ai/kling-video/o1/video-to-video/edit');
  });

  it('infers clean video aspect ratios from artboard dimensions', () => {
    expect(inferBridgeAspectRatio(makeArtboard('a', 'Reel', 1080, 1920))).toBe('9:16');
    expect(inferBridgeAspectRatio(makeArtboard('b', 'YouTube', 1920, 1080))).toBe('16:9');
    expect(inferBridgeAspectRatio(makeArtboard('c', 'Square', 1080, 1080))).toBe('1:1');
    expect(inferBridgeAspectRatio(makeArtboard('d', 'Portrait', 1080, 1350))).toBe('4:5');
  });

  it('renders deterministic WYSIWYG keyframes capped to maxDimension=1280 and encodes data URI', async () => {
    const ab = makeArtboard('ab_4k', '4K Poster', 2160, 3840);
    const mockRender = vi.fn().mockResolvedValue(new Blob(['fake-jpeg-bytes'], { type: 'image/jpeg' }));

    const dataUrl = await renderArtboardKeyframeDataUrl(ab, {
      maxDimension: 1280,
      renderFn: mockRender,
    });

    expect(mockRender).toHaveBeenCalledTimes(1);
    const opts = mockRender.mock.calls[0][1];
    expect(opts.width).toBe(720);
    expect(opts.height).toBe(1280);
    expect(opts.format).toBe('jpeg');
    expect(opts.artboardId).toBe('ab_4k');
    expect(dataUrl.startsWith('data:image/jpeg;base64,')).toBe(true);
  });

  it('bridges Artboard 1 (Start Frame) -> Artboard 2 (End Frame) with camera rig and returns ready ArtboardVideoBackdrop', async () => {
    const ab1 = makeArtboard('ab_start', 'Hero Reveal', 1080, 1920);
    const ab2 = makeArtboard('ab_end', 'CTA Offer', 1080, 1920);

    const capturedIds: string[] = [];
    const mockRenderKeyframe = vi.fn(async (ab: Artboard) => {
      capturedIds.push(ab.id);
      return `data:image/jpeg;base64,FRAME_${ab.id}`;
    });

    const mockGenerateVideo = vi.fn(async (req: any) => ({
      videoUrl: 'https://proj.supabase.co/storage/v1/object/public/assets/users/u1/ai-videos/bridge.mp4',
      rawProviderUrl: 'https://v3.fal.media/files/bridge.mp4',
      persisted: true,
      requestId: 'req_bridge_01',
      model: req.model,
      creditsUsed: 65,
      durationSec: Number(req.duration || 5),
      hasNativeAudio: Boolean(req.generateAudio),
    }));

    const res = await animateBetweenArtboards({
      startArtboard: ab1,
      endArtboard: ab2,
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      rigId: 'crash-zoom',
      opticalId: 'anamorphic-35mm',
      duration: '5',
      generateAudio: true,
      renderKeyframeFn: mockRenderKeyframe,
      generateVideoFn: mockGenerateVideo,
    });

    expect(capturedIds).toEqual(['ab_start', 'ab_end']);
    expect(mockGenerateVideo).toHaveBeenCalledTimes(1);
    const callArg = mockGenerateVideo.mock.calls[0][0];
    expect(callArg.imageUrl).toBe('data:image/jpeg;base64,FRAME_ab_start');
    expect(callArg.endImageUrl).toBe('data:image/jpeg;base64,FRAME_ab_end');
    expect(callArg.aspectRatio).toBe('9:16');
    expect(callArg.cameraControl?.config).toEqual({ zoom: 8 });
    expect(callArg.prompt).toContain('35mm Kodak Vision3');
    expect(callArg.generateAudio).toBe(true);

    expect(res.videoBackdrop.src).toContain('/ai-videos/bridge.mp4');
    expect(res.videoBackdrop.posterSrc).toBe('data:image/jpeg;base64,FRAME_ab_start');
    expect(res.videoBackdrop.name).toBe('Hero Reveal -> CTA Offer');
    expect(res.videoBackdrop.muted).toBe(false);
    expect(res.aspectRatio).toBe('9:16');
  });
});
