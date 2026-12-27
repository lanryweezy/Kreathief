import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGenerateFrontierVideo = vi.fn();
vi.mock('../../services/falVideoService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/falVideoService')>();
  return {
    ...actual,
    generateFrontierVideo: (...args: unknown[]) => mockGenerateFrontierVideo(...args),
  };
});

import { getNodeDefinition } from '../../data/nodeDefinitions';
import { estimateNodeGraphCredits } from '../../utils/nodePixelOps';

describe('data/nodeDefinitions.ts — Task 9 Cinema Video, Start/End Bridge & Kling O1 V2V Nodes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateFrontierVideo.mockImplementation(async (params: any) => {
      params.onProgress?.({ stage: 'generating', percent: 55, message: 'Synthesizing frames...', elapsedMs: 1200 });
      return {
        videoUrl: 'https://proj.supabase.co/storage/v1/object/public/assets/users/u1/ai-videos/node-out.mp4',
        rawProviderUrl: 'https://v3.fal.media/files/node-out.mp4',
        persisted: true,
        requestId: 'req_node_cinema_1',
        model: params.model,
        creditsUsed: 65,
        durationSec: Number(params.duration || 5),
        hasNativeAudio: Boolean(params.generateAudio),
      };
    });
  });

  it('registers cinema-video, start-end-bridge, and video-edit-o1 with typed video ports and accurate credit estimates', () => {
    const cinema = getNodeDefinition('cinema-video');
    const bridge = getNodeDefinition('start-end-bridge');
    const editO1 = getNodeDefinition('video-edit-o1');
    const exportCanvas = getNodeDefinition('export-canvas');

    expect(cinema).toBeDefined();
    expect(cinema?.outputs[0].dataType).toBe('video');

    expect(bridge).toBeDefined();
    expect(bridge?.inputs.map((i) => i.id)).toEqual(['startImage', 'endImage', 'prompt']);
    expect(bridge?.outputs[0].dataType).toBe('video');

    expect(editO1).toBeDefined();
    expect(editO1?.inputs[0].dataType).toBe('video');
    expect(editO1?.outputs[0].dataType).toBe('video');

    expect(exportCanvas?.inputs.some((i) => i.id === 'video' && i.dataType === 'video')).toBe(true);

    // Dynamic per-model credit estimation
    const credits = estimateNodeGraphCredits([
      { type: 'cinema-video', settings: { model: 'fal-ai/bytedance/seedance/v1/pro/image-to-video' } }, // 50
      { type: 'start-end-bridge', settings: { model: 'fal-ai/veo3.1/image-to-video' } }, // 80
      { type: 'video-edit-o1', settings: { model: 'fal-ai/kling-video/o1/video-to-video/edit' } }, // 65
      { type: 'cinema-video', bypassed: true, settings: { model: 'fal-ai/veo3/fast' } }, // 0 (bypassed)
    ]);
    expect(credits).toBe(50 + 80 + 65);
  });

  it('executes cinema-video node with camera rig, optical lens, generate_audio toggle, and live progress streaming', async () => {
    const cinema = getNodeDefinition('cinema-video')!;
    const progressEvents: Array<[number, string]> = [];

    const out = await cinema.execute(
      {
        prompt: { prompt: 'Golden crown hovering over cathedral altar' },
        image: { src: 'https://cdn.kreathief.com/crown.png' },
      },
      {
        ...cinema.defaults,
        model: 'fal-ai/kling-video/v3/pro/image-to-video',
        rigId: 'orbit-360',
        opticalId: 'shallow-f14',
        duration: '5',
        aspectRatio: '9:16',
        generateAudio: true,
      },
      {
        onProgress: (pct, step) => progressEvents.push([pct, step]),
      }
    );

    expect(mockGenerateFrontierVideo).toHaveBeenCalledTimes(1);
    const call = mockGenerateFrontierVideo.mock.calls[0][0];
    expect(call.model).toBe('fal-ai/kling-video/v3/pro/image-to-video');
    expect(call.imageUrl).toBe('https://cdn.kreathief.com/crown.png');
    expect(call.cameraControl?.config).toEqual({ horizontal: 6, pan: -5 });
    expect(call.prompt).toContain('f/1.4');
    expect(call.generateAudio).toBe(true);

    expect(progressEvents).toEqual([[55, 'Synthesizing frames...']]);
    expect(out.video.src).toContain('/ai-videos/node-out.mp4');
    expect(out.video.hasNativeAudio).toBe(true);
  });

  it('executes start-end-bridge node with both keyframes and rejects if either frame is missing', async () => {
    const bridge = getNodeDefinition('start-end-bridge')!;

    await expect(
      bridge.execute({ startImage: { src: 'https://cdn.kreathief.com/s1.png' } }, bridge.defaults)
    ).rejects.toThrow(/requires both a Start Frame and an End Frame/i);

    const out = await bridge.execute(
      {
        startImage: { src: 'https://cdn.kreathief.com/s1.png' },
        endImage: { src: 'https://cdn.kreathief.com/s2.png' },
        prompt: { prompt: 'Morph poster 1 into VIP offer screen' },
      },
      {
        ...bridge.defaults,
        model: 'fal-ai/bytedance/seedance/v1/pro/image-to-video',
        rigId: 'crash-zoom',
      }
    );

    const call = mockGenerateFrontierVideo.mock.calls[0][0];
    expect(call.imageUrl).toBe('https://cdn.kreathief.com/s1.png');
    expect(call.endImageUrl).toBe('https://cdn.kreathief.com/s2.png');
    expect(out.video.posterSrc).toBe('https://cdn.kreathief.com/s1.png');
    expect(out.video.endPosterSrc).toBe('https://cdn.kreathief.com/s2.png');
  });

  it('executes video-edit-o1 node chained from an upstream cinema video node and exports video via export-canvas', async () => {
    const editO1 = getNodeDefinition('video-edit-o1')!;
    const exportCanvas = getNodeDefinition('export-canvas')!;

    const edited = await editO1.execute(
      {
        video: {
          src: 'https://proj.supabase.co/storage/v1/object/public/assets/raw.mp4',
          posterSrc: 'https://cdn.kreathief.com/p.png',
        },
        prompt: { prompt: 'Relight in moody cyan and amber club neon' },
      },
      editO1.defaults
    );

    const call = mockGenerateFrontierVideo.mock.calls[0][0];
    expect(call.model).toBe('fal-ai/kling-video/o1/video-to-video/edit');
    expect(call.videoUrl).toBe('https://proj.supabase.co/storage/v1/object/public/assets/raw.mp4');
    expect(edited.video.src).toContain('/ai-videos/node-out.mp4');

    const exported = await exportCanvas.execute({ video: edited.video }, { layerName: 'Club Neon Backdrop' });
    expect(exported.canvas.isVideo).toBe(true);
    expect(exported.canvas.src).toBe(edited.video.src);
    expect(exported.canvas.name).toBe('Club Neon Backdrop');
  });
});
