import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockAuthFetch = vi.fn();
vi.mock('../../utils/authFetch', () => ({
  authFetch: (...args: unknown[]) => mockAuthFetch(...args),
}));

vi.mock('../../utils/creditSync', () => ({
  syncCreditsFromResponseHeaders: vi.fn(),
}));

import {
  FRONTIER_VIDEO_MODELS,
  FalVideoError,
  buildFrontierVideoPayload,
  createVideoJobController,
  generateFrontierVideo,
  type VideoJobProgress,
} from '../../services/falVideoService';
import { persistTemporaryMediaUrl } from '../../services/assetPersistenceService';

describe('services/falVideoService.ts — Task 5 Frontier Image-to-Video Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers all 5 frontier video endpoints with margin-safe paid-tier credit costs', () => {
    const byId = new Map(FRONTIER_VIDEO_MODELS.map((m) => [m.id, m]));
    expect(byId.get('fal-ai/kling-video/v3/pro/image-to-video')?.credits).toBe(65);
    expect(byId.get('fal-ai/bytedance/seedance/v1/pro/image-to-video')?.credits).toBe(50);
    expect(byId.get('fal-ai/veo3/fast')?.credits).toBe(55);
    expect(byId.get('fal-ai/veo3.1/image-to-video')?.credits).toBe(80);
    expect(byId.get('fal-ai/kling-video/o1/video-to-video/edit')?.credits).toBe(65);

    // The 5 pro frontier models remain paid-tier gated; Happy Wan & Magi 2 are creator-value tier
    for (const model of FRONTIER_VIDEO_MODELS) {
      if (model.id === 'fal-ai/happy-wan/image-to-video' || model.id === 'fal-ai/magi-2/image-to-video') {
        expect(model.requiresPaidPlan).toBe(false);
      } else {
        expect(model.requiresPaidPlan).toBe(true);
      }
    }
  });

  it('builds exact model-specific payloads for Kling v3, Seedance, Veo 3 Fast, Veo 3.1, and Kling O1 V2V', () => {
    // 1. Kling v3 Pro I2V: tail_image_url + camera_control + generate_audio + cfg_scale clamp
    const klingPayload = buildFrontierVideoPayload({
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      prompt: 'Dramatic gold particles swirling across cathedral stage',
      imageUrl: 'https://cdn.kreathief.com/ab1.png',
      endImageUrl: 'https://cdn.kreathief.com/ab2.png',
      aspectRatio: '9:16',
      duration: '5',
      generateAudio: true,
      cfgScale: 25,
      cameraControl: {
        type: 'simple',
        config: { zoom: 18, pan: -4 },
        promptDirective: 'fast crash zoom into hero',
      },
    });
    expect(klingPayload.image_url).toBe('https://cdn.kreathief.com/ab1.png');
    expect(klingPayload.tail_image_url).toBe('https://cdn.kreathief.com/ab2.png');
    expect(klingPayload.end_image_url).toBeUndefined();
    expect(klingPayload.generate_audio).toBe(true);
    expect(klingPayload.cfg_scale).toBe(20);
    expect(klingPayload.camera_control).toEqual({ type: 'simple', config: { zoom: 10, pan: -4 } });
    expect(String(klingPayload.prompt)).toContain('fast crash zoom into hero');

    // 2. Seedance v1 Pro: uses end_image_url instead of tail_image_url, no unsupported camera_control object
    const seedancePayload = buildFrontierVideoPayload({
      model: 'fal-ai/bytedance/seedance/v1/pro/image-to-video',
      prompt: 'Smooth morph from flyer 1 to flyer 2',
      imageUrl: 'https://cdn.kreathief.com/ab1.png',
      endImageUrl: 'https://cdn.kreathief.com/ab2.png',
      cameraControl: { type: 'simple', config: { zoom: 5 }, promptDirective: '360 orbit camera' },
    });
    expect(seedancePayload.end_image_url).toBe('https://cdn.kreathief.com/ab2.png');
    expect(seedancePayload.tail_image_url).toBeUndefined();
    expect(seedancePayload.camera_control).toBeUndefined();
    expect(String(seedancePayload.prompt)).toContain('360 orbit camera');

    // 3. Veo 3 Fast: allows text-to-video without imageUrl + native audio
    const veoFastPayload = buildFrontierVideoPayload({
      model: 'fal-ai/veo3/fast',
      prompt: 'Neon Lagos nightlife skyline with bass drop',
      generateAudio: true,
      duration: '8',
    });
    expect(veoFastPayload.generate_audio).toBe(true);
    expect(veoFastPayload.duration).toBe('8');

    // 4. Kling O1 V2V Edit: requires videoUrl and maps to video_url
    expect(() =>
      buildFrontierVideoPayload({
        model: 'fal-ai/kling-video/o1/video-to-video/edit',
        prompt: 'Turn lighting into golden hour cinema',
      })
    ).toThrow(FalVideoError);

    const v2vPayload = buildFrontierVideoPayload({
      model: 'fal-ai/kling-video/o1/video-to-video/edit',
      prompt: 'Restyle with cyberpunk neon reflections',
      videoUrl: 'https://cdn.kreathief.com/source.mp4',
    });
    expect(v2vPayload.video_url).toBe('https://cdn.kreathief.com/source.mp4');
  });

  it('polls queue lifecycle with live progress stages and persists final MP4 to Supabase Storage', async () => {
    mockAuthFetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ request_id: 'req_vid_98765432', jobOwnerToken: 'tok_vid_owner' }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'IN_QUEUE', queue_position: 2 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'IN_PROGRESS' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'COMPLETED' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ video: { url: 'https://v3.fal.media/files/cinema-clip.mp4' } }), {
          status: 200,
        })
      );

    const stages: VideoJobProgress['stage'][] = [];
    const persistedUrl = 'https://proj.supabase.co/storage/v1/object/public/assets/users/u1/ai-videos/saved.mp4';

    const result = await generateFrontierVideo({
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      prompt: 'Epic camera push-in on golden stage',
      imageUrl: 'https://cdn.kreathief.com/poster.png',
      generateAudio: true,
      pollIntervalMs: 1,
      persistFn: async () => persistedUrl,
      onProgress: (p) => stages.push(p.stage),
    });

    expect(result.videoUrl).toBe(persistedUrl);
    expect(result.rawProviderUrl).toBe('https://v3.fal.media/files/cinema-clip.mp4');
    expect(result.persisted).toBe(true);
    expect(result.requestId).toBe('req_vid_98765432');
    expect(result.creditsUsed).toBe(65);
    expect(result.hasNativeAudio).toBe(true);
    expect(stages).toEqual(['submitting', 'queued', 'queued', 'generating', 'finalizing', 'persisting', 'completed']);
  });

  it('supports immediate AbortSignal cancellation mid-poll without leaking extra requests', async () => {
    const controller = createVideoJobController();
    let pollCalls = 0;

    mockAuthFetch.mockImplementation(async (_url: string, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body || '{}'));
      if (parsed.mode === 'queue_submit') {
        return new Response(JSON.stringify({ request_id: 'req_cancel_0001', jobOwnerToken: 'tok_c' }), {
          status: 200,
        });
      }
      pollCalls++;
      if (pollCalls === 1) {
        controller.abort();
      }
      return new Response(JSON.stringify({ status: 'IN_PROGRESS' }), { status: 200 });
    });

    await expect(
      generateFrontierVideo({
        model: 'fal-ai/veo3.1/image-to-video',
        prompt: 'Slow cinematic orbit',
        imageUrl: 'https://cdn.kreathief.com/frame.png',
        signal: controller.signal,
        pollIntervalMs: 5,
      })
    ).rejects.toMatchObject({
      name: 'FalVideoError',
      code: 'CANCELLED',
    });

    expect(pollCalls).toBe(1);
  });

  it('surfaces PAID_PLAN_REQUIRED on 403 and creditsRefunded on async GPU failure', async () => {
    mockAuthFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: 'Frontier AI Video models require Pro.',
          code: 'PAID_PLAN_REQUIRED',
          requiredPlan: 'pro',
          creditCost: 65,
        }),
        { status: 403 }
      )
    );

    await expect(
      generateFrontierVideo({
        model: 'fal-ai/kling-video/v3/pro/image-to-video',
        prompt: 'Test prompt',
        imageUrl: 'https://cdn.kreathief.com/frame.png',
      })
    ).rejects.toMatchObject({
      code: 'PAID_PLAN_REQUIRED',
      status: 403,
      requiredPlan: 'pro',
      creditCost: 65,
    });

    // Async FAILED status with automatic credit refund
    mockAuthFetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ request_id: 'req_fail_vid_01', jobOwnerToken: 'tok_f' }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'FAILED', error: 'Worker OOM', creditsRefunded: 55 }), { status: 200 })
      );

    await expect(
      generateFrontierVideo({
        model: 'fal-ai/veo3/fast',
        prompt: 'Test prompt',
        pollIntervalMs: 1,
      })
    ).rejects.toMatchObject({
      code: 'UPSTREAM_FAILED',
      creditsRefunded: 55,
    });
  });

  it('persists fal.media MP4 videos with .mp4 extension and never inlines MP4 blobs as base64 data URIs', async () => {
    const fakeMp4Blob = new Blob([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])], { type: 'video/mp4' });
    let uploadedExt = '';
    let uploadedFolder = '';

    const saved = await persistTemporaryMediaUrl('https://v3.fal.media/files/out.mp4', {
      folder: 'ai-videos',
      allowInlineDataUrl: false,
      fetchFn: (async () => ({ ok: true, blob: async () => fakeMp4Blob })) as unknown as typeof fetch,
      uploadToStorageFn: async (_blob, ext, folder) => {
        uploadedExt = ext;
        uploadedFolder = folder;
        return 'https://proj.supabase.co/storage/v1/object/public/assets/users/u1/ai-videos/out.mp4';
      },
    });

    expect(uploadedExt).toBe('mp4');
    expect(uploadedFolder).toBe('ai-videos');
    expect(saved).toContain('/ai-videos/out.mp4');

    // When storage upload returns null (guest user), keeps original HTTPS URL instead of base64 MP4
    const fallbackUrl = await persistTemporaryMediaUrl('https://v3.fal.media/files/out.mp4', {
      folder: 'ai-videos',
      allowInlineDataUrl: false,
      fetchFn: (async () => ({ ok: true, blob: async () => fakeMp4Blob })) as unknown as typeof fetch,
      uploadToStorageFn: async () => null,
    });
    expect(fallbackUrl).toBe('https://v3.fal.media/files/out.mp4');
  });
});
