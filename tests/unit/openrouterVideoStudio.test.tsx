import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const mockAuthFetch = vi.fn();
vi.mock('../../utils/authFetch', () => ({
  authFetch: (...args: unknown[]) => mockAuthFetch(...args),
}));

vi.mock('../../utils/creditSync', () => ({
  syncCreditsFromResponseHeaders: vi.fn(),
}));

import {
  OPENROUTER_VIDEO_MODELS,
  OpenRouterVideoError,
  buildOpenRouterVideoPayload,
  generateOrEditOpenRouterVideo,
  mapFalModelToOpenRouterVideoModel,
} from '../../services/openrouterVideoService';
import { OpenRouterVideoStudioSection } from '../../components/panels/motion/OpenRouterVideoStudioSection';
import { useStore } from '../../store/useStore';
import type { Artboard } from '../../types';

describe('OpenRouter Video Generation, Editing & Upscaling Studio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('builds OpenRouter /api/v1/videos compliant payloads for T2V, Start/End Bridge, V2V Edit, Extend, and Upscale', () => {
    expect(OPENROUTER_VIDEO_MODELS.length).toBeGreaterThanOrEqual(8);

    // 1. Start/End frame bridging via Happy Wan
    const bridgePayload = buildOpenRouterVideoPayload({
      model: 'alibaba/happywan',
      task: 'generate',
      prompt: 'Smooth studio orbit from poster 1 to poster 2',
      imageUrl: 'https://cdn.kreathief.com/start.jpg',
      endImageUrl: 'https://cdn.kreathief.com/end.jpg',
      aspectRatio: '4:5', // auto-mapped to 3:4 for OpenRouter
      resolution: '720p',
      duration: 5,
      generateAudio: true,
    });
    expect(bridgePayload.mode).toBe('video_submit');
    expect(bridgePayload.model).toBe('alibaba/happywan');
    expect(bridgePayload.task).toBe('generate');
    expect(bridgePayload.aspect_ratio).toBe('3:4');
    expect(bridgePayload.resolution).toBe('720p');
    expect(bridgePayload.duration).toBe(5);
    expect(bridgePayload.generate_audio).toBe(true);
    expect(bridgePayload.frame_images).toEqual([
      { type: 'image_url', image_url: { url: 'https://cdn.kreathief.com/start.jpg' }, frame_type: 'first_frame' },
      { type: 'image_url', image_url: { url: 'https://cdn.kreathief.com/end.jpg' }, frame_type: 'last_frame' },
    ]);

    // 2. FLUX Video Edit (V2V) puts source video in input_references and omits unsupported aspect_ratio/resolution
    const editPayload = buildOpenRouterVideoPayload({
      model: 'black-forest-labs/flux-video-edit',
      task: 'edit',
      prompt: 'Relight into golden hour cinema sunlight',
      videoUrl: 'https://cdn.kreathief.com/clip.mp4',
      aspectRatio: '9:16',
      resolution: '1080p',
    });
    expect(editPayload.model).toBe('black-forest-labs/flux-video-edit');
    expect(editPayload.task).toBe('edit');
    expect(editPayload.input_references).toEqual([
      { type: 'video_url', video_url: { url: 'https://cdn.kreathief.com/clip.mp4' } },
    ]);
    expect(editPayload.aspect_ratio).toBeUndefined();
    expect(editPayload.resolution).toBeUndefined();

    // 3. FLUX Video Upscale omits prompt and sets upscale_factor
    const upscalePayload = buildOpenRouterVideoPayload({
      model: 'black-forest-labs/flux-video-upscale',
      task: 'upscale',
      videoUrl: 'https://cdn.kreathief.com/clip.mp4',
      upscaleFactor: 4,
    });
    expect(upscalePayload.prompt).toBeUndefined();
    expect(upscalePayload.upscale_factor).toBe(4);
    expect(upscalePayload.input_references).toEqual([
      { type: 'video_url', video_url: { url: 'https://cdn.kreathief.com/clip.mp4' } },
    ]);

    // 4. Veo 3.1 Fast clamps unsupported 5s duration to nearest supported (4 or 6) and maps 4:5 -> 9:16
    const veoPayload = buildOpenRouterVideoPayload({
      model: 'google/veo-3.1-fast',
      prompt: 'Luxury bottle reveal in mist',
      aspectRatio: '4:5',
      duration: 5,
    });
    expect([4, 6]).toContain(veoPayload.duration);
    expect(veoPayload.aspect_ratio).toBe('9:16');

    // 5. Missing videoUrl for V2V edit throws INVALID_INPUT
    expect(() =>
      buildOpenRouterVideoPayload({
        model: 'black-forest-labs/flux-video-edit',
        task: 'edit',
        prompt: 'Make it neon',
      })
    ).toThrow(OpenRouterVideoError);
  });

  it('maps legacy fal.ai video model IDs cleanly to live OpenRouter video models', () => {
    expect(mapFalModelToOpenRouterVideoModel('fal-ai/happy-wan/image-to-video')).toBe('alibaba/happywan');
    expect(mapFalModelToOpenRouterVideoModel('fal-ai/bytedance/seedance/v1/pro/image-to-video')).toBe(
      'bytedance/seedance-2.6-flash'
    );
    expect(mapFalModelToOpenRouterVideoModel('fal-ai/veo3.1/image-to-video')).toBe('google/veo-3.1-fast');
    expect(mapFalModelToOpenRouterVideoModel('fal-ai/kling-video/o1/video-to-video/edit')).toBe(
      'black-forest-labs/flux-video-edit'
    );
    expect(mapFalModelToOpenRouterVideoModel('fal-ai/video-upscaler')).toBe('black-forest-labs/flux-video-upscale');
  });

  it('runs async submit -> poll -> video_content proxy lifecycle and returns permanent MP4 URL', async () => {
    mockAuthFetch
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            jobId: 'vid_or_12345',
            status: 'processing',
            jobOwnerToken: 'tok_or_owner',
            creditsUsed: 6,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ jobId: 'vid_or_12345', status: 'queued' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ jobId: 'vid_or_12345', status: 'processing', progress: 65 }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            jobId: 'vid_or_12345',
            status: 'completed',
            videoUrl: null,
            requiresContentProxy: true,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            videoUrl: 'https://proj.supabase.co/storage/v1/object/public/assets/users/u1/ai-videos/or-edit.mp4',
            persisted: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const stages: string[] = [];
    const result = await generateOrEditOpenRouterVideo({
      model: 'black-forest-labs/flux-video-edit',
      task: 'edit',
      prompt: 'Transform lighting to studio editorial gold',
      videoUrl: 'https://cdn.kreathief.com/raw.mp4',
      pollIntervalMs: 1,
      onProgress: (p) => stages.push(p.stage),
    });

    expect(result.jobId).toBe('vid_or_12345');
    expect(result.persisted).toBe(true);
    expect(result.videoUrl).toContain('/ai-videos/or-edit.mp4');
    expect(result.creditsUsed).toBe(6);
    expect(stages).toEqual(['submitting', 'queued', 'queued', 'generating', 'finalizing', 'completed']);
  });

  it('renders OpenRouterVideoStudioSection Generate & Edit modes and attaches edited video to active artboard', async () => {
    const board: Artboard = {
      id: 'ab-video-test',
      name: 'Launch Reel',
      x: 0,
      y: 0,
      width: 1080,
      height: 1920,
      backgroundColor: '#0A0A0C',
      layers: [],
    };
    useStore.setState({ artboards: [board], activeArtboardId: board.id });

    mockAuthFetch
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ jobId: 'vid_edit_ui_1', status: 'processing', jobOwnerToken: 'tok_ui', creditsUsed: 6 }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            jobId: 'vid_edit_ui_1',
            status: 'completed',
            videoUrl: 'https://cdn.kreathief.com/edited-out.mp4',
            requiresContentProxy: false,
          }),
          { status: 200 }
        )
      );

    render(<OpenRouterVideoStudioSection activeArtboard={board} />);

    // Switch to Edit / Extend Video tab
    fireEvent.click(screen.getByTestId('openrouter-video-mode-edit'));
    fireEvent.change(screen.getByTestId('openrouter-edit-source-url'), {
      target: { value: 'https://cdn.kreathief.com/input.mp4' },
    });
    fireEvent.change(screen.getByTestId('openrouter-edit-prompt'), {
      target: { value: 'Apply warm golden hour cinema lighting' },
    });
    fireEvent.click(screen.getByTestId('openrouter-video-submit-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('openrouter-video-result-card')).toBeTruthy();
    });

    const updatedBoard = useStore.getState().artboards.find((a) => a.id === board.id);
    expect(updatedBoard?.motionSettings?.videoBackdrop?.src).toBe('https://cdn.kreathief.com/edited-out.mp4');
  });
});
