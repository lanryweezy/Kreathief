import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockAuthFetch = vi.fn();
vi.mock('../../utils/authFetch', () => ({
  authFetch: (...args: unknown[]) => mockAuthFetch(...args),
}));

vi.mock('../../utils/creditSync', () => ({
  syncCreditsFromResponseHeaders: vi.fn(),
}));

import {
  AVATAR_LIPSYNC_MODELS,
  FalAvatarError,
  buildAvatarLipSyncPayload,
  createAvatarJobController,
  createTalkingPresenterPipLayer,
  generateScriptedTalkingAvatar,
  generateTalkingAvatar,
  type AvatarJobProgress,
} from '../../services/falAvatarService';

describe('services/falAvatarService.ts — Task 13 Talking Avatar & Lip-Sync Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers OmniHuman (65 cr), Kling LipSync (50 cr), and Sync LipSync v2 (50 cr) as paid-plan models', () => {
    const byId = new Map(AVATAR_LIPSYNC_MODELS.map((m) => [m.id, m]));
    expect(byId.get('fal-ai/bytedance/omnihuman')?.credits).toBe(65);
    expect(byId.get('fal-ai/kling-video/lipsync/audio-to-video')?.credits).toBe(50);
    expect(byId.get('fal-ai/sync-lipsync/v2')?.credits).toBe(50);

    for (const m of AVATAR_LIPSYNC_MODELS) {
      expect(m.requiresPaidPlan).toBe(true);
    }
  });

  it('validates and builds exact payloads for OmniHuman, Kling LipSync, and Sync LipSync v2', () => {
    // OmniHuman requires portrait imageUrl + audioUrl
    expect(() =>
      buildAvatarLipSyncPayload({
        model: 'fal-ai/bytedance/omnihuman',
        audioUrl: 'https://v3.fal.media/files/vo.mp3',
      })
    ).toThrow(FalAvatarError);

    expect(
      buildAvatarLipSyncPayload({
        model: 'fal-ai/bytedance/omnihuman',
        imageUrl: 'https://cdn.kreathief.com/pastor.png',
        audioUrl: 'https://v3.fal.media/files/vo.mp3',
      })
    ).toEqual({
      image_url: 'https://cdn.kreathief.com/pastor.png',
      audio_url: 'https://v3.fal.media/files/vo.mp3',
    });

    // Kling LipSync & Sync LipSync v2 require videoUrl + audioUrl
    expect(() =>
      buildAvatarLipSyncPayload({
        model: 'fal-ai/sync-lipsync/v2',
        audioUrl: 'https://v3.fal.media/files/dub-fr.mp3',
      })
    ).toThrow(FalAvatarError);

    expect(
      buildAvatarLipSyncPayload({
        model: 'fal-ai/kling-video/lipsync/audio-to-video',
        videoUrl: 'https://cdn.kreathief.com/host.mp4',
        audioUrl: 'https://v3.fal.media/files/vo.mp3',
      })
    ).toEqual({
      video_url: 'https://cdn.kreathief.com/host.mp4',
      audio_url: 'https://v3.fal.media/files/vo.mp3',
    });
  });

  it('executes full async OmniHuman queue lifecycle with progress stages and Supabase persistence', async () => {
    mockAuthFetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ request_id: 'req_omni_001', jobOwnerToken: 'tok_omni' }), { status: 200 })
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'IN_QUEUE', queue_position: 1 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'IN_PROGRESS' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'COMPLETED' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ video: { url: 'https://v3.fal.media/files/omnihuman-out.mp4' } }), {
          status: 200,
        })
      );

    const stages: AvatarJobProgress['stage'][] = [];
    const savedUrl = 'https://proj.supabase.co/storage/v1/object/public/assets/users/u1/ai-avatars/presenter.mp4';

    const res = await generateTalkingAvatar({
      model: 'fal-ai/bytedance/omnihuman',
      imageUrl: 'https://cdn.kreathief.com/pastor-portrait.png',
      audioUrl: 'https://v3.fal.media/files/sermon-invite.mp3',
      pollIntervalMs: 1,
      persistFn: async () => savedUrl,
      onProgress: (p) => stages.push(p.stage),
    });

    expect(res.videoUrl).toBe(savedUrl);
    expect(res.rawProviderUrl).toBe('https://v3.fal.media/files/omnihuman-out.mp4');
    expect(res.persisted).toBe(true);
    expect(res.creditsUsed).toBe(65);
    expect(stages).toEqual([
      'preparing',
      'submitting',
      'queued',
      'queued',
      'generating',
      'finalizing',
      'persisting',
      'completed',
    ]);
  });

  it('supports AbortSignal cancellation and surfaces PAID_PLAN_REQUIRED + creditsRefunded errors cleanly', async () => {
    const ctrl = createAvatarJobController();
    ctrl.abort();

    await expect(
      generateTalkingAvatar({
        model: 'fal-ai/sync-lipsync/v2',
        videoUrl: 'https://cdn.kreathief.com/speaker.mp4',
        audioUrl: 'https://v3.fal.media/files/dub.mp3',
        signal: ctrl.signal,
      })
    ).rejects.toMatchObject({ name: 'FalAvatarError', code: 'CANCELLED' });

    // Paid plan gate 403
    mockAuthFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: 'Talking Avatars require Pro.',
          code: 'PAID_PLAN_REQUIRED',
          requiredPlan: 'pro',
          creditCost: 65,
        }),
        { status: 403 }
      )
    );
    await expect(
      generateTalkingAvatar({
        model: 'fal-ai/bytedance/omnihuman',
        imageUrl: 'https://cdn.kreathief.com/p.png',
        audioUrl: 'https://v3.fal.media/files/vo.mp3',
      })
    ).rejects.toMatchObject({ code: 'PAID_PLAN_REQUIRED', status: 403, creditCost: 65 });

    // Async FAILED refund
    mockAuthFetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ request_id: 'req_lip_fail_01', jobOwnerToken: 'tok_lf' }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'FAILED', error: 'No face detected', creditsRefunded: 50 }), {
          status: 200,
        })
      );
    await expect(
      generateTalkingAvatar({
        model: 'fal-ai/kling-video/lipsync/audio-to-video',
        videoUrl: 'https://cdn.kreathief.com/speaker.mp4',
        audioUrl: 'https://v3.fal.media/files/vo.mp3',
        pollIntervalMs: 1,
      })
    ).rejects.toMatchObject({ code: 'UPSTREAM_FAILED', creditsRefunded: 50 });
  });

  it('chains TTS voiceover -> OmniHuman via generateScriptedTalkingAvatar and builds circular PiP layers cleanly', async () => {
    mockAuthFetch
      // 1. MiniMax TTS sync call
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ audio: { url: 'https://v3.fal.media/files/vo-script.mp3' } }), { status: 200 })
      )
      // 2. OmniHuman queue submit returning immediate video url
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            request_id: 'req_scripted_01',
            video: { url: 'https://v3.fal.media/files/talking-host.mp4' },
          }),
          { status: 200 }
        )
      );

    const out = await generateScriptedTalkingAvatar({
      imageUrl: 'https://cdn.kreathief.com/realtor.png',
      script: 'Welcome to Lekki Phase 1 waterfront luxury residences.',
      voicePresetId: 'luxury-executive',
      persistFn: async (u) => u,
    });

    expect(out.videoUrl).toBe('https://v3.fal.media/files/talking-host.mp4');
    expect(out.audioUrl).toBe('https://v3.fal.media/files/vo-script.mp3');
    expect(out.voiceLabel).toBe('Luxury Estate Presenter');

    const pipLayer = createTalkingPresenterPipLayer({
      videoUrl: out.videoUrl,
      posterUrl: 'https://cdn.kreathief.com/realtor.png',
      artboardWidth: 1080,
      artboardHeight: 1920,
      shape: 'circle',
      placement: 'bottom-right',
    });

    expect(pipLayer.type).toBe('image');
    expect(pipLayer.videoSrc).toBe('https://v3.fal.media/files/talking-host.mp4');
    expect(pipLayer.cornerRadius).toBe(Math.round(pipLayer.width / 2));
    // Safe above Reels bottom bar (1920 - bottomMargin > 0, y + height <= 1520)
    expect(pipLayer.y + pipLayer.height).toBeLessThanOrEqual(1520);
  });
});
