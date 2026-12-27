import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  VIDEO_UPSCALE_MODEL_ID,
  VIDEO_UPSCALE_OPTIONS,
  buildVideoUpscalePayload,
  computeVideoUpscaleDimensions,
  createVideoUpscaleController,
  getVideoUpscaleCreditCost,
  upscaleExportedVideo,
} from '../../services/falVideoUpscaleService';
import * as falVideoUpscaleService from '../../services/falVideoUpscaleService';
import * as videoExportService from '../../services/videoExportService';
import * as exportService from '../../services/exportService';
import { ExportModal } from '../../components/modals/ExportModal';
import { useStore } from '../../store/useStore';
import * as authFetchMod from '../../utils/authFetch';

describe('Task 19: AI Video Upscaler (fal-ai/video-upscaler) & ExportModal Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    try {
      localStorage.setItem('kreathief_export_format', 'mp4');
    } catch {
      // Ignore storage errors
    }
  });

  it('computes exact 1080p/4K target dimensions, 15 cr cost, and sanitized fal-ai/video-upscaler payload', () => {
    expect(VIDEO_UPSCALE_MODEL_ID).toBe('fal-ai/video-upscaler');
    expect(getVideoUpscaleCreditCost()).toBe(15);
    expect(VIDEO_UPSCALE_OPTIONS.map((o) => o.id)).toEqual(['1080p', '4k']);

    expect(computeVideoUpscaleDimensions(1080, 1920, '1080p')).toEqual({
      width: 1080,
      height: 1920,
      scaleFactor: 2,
    });
    expect(computeVideoUpscaleDimensions(1080, 1920, '4k')).toEqual({
      width: 2160,
      height: 3840,
      scaleFactor: 4,
    });
    expect(computeVideoUpscaleDimensions(1920, 1080, '4k')).toEqual({
      width: 3840,
      height: 2160,
      scaleFactor: 4,
    });

    const payload = buildVideoUpscalePayload({
      videoUrl: 'https://cdn.example.com/reel-720p.mp4',
      target: '4k',
    });
    expect(payload).toEqual({
      video_url: 'https://cdn.example.com/reel-720p.mp4',
      scale_factor: 4,
      upscale_factor: 4,
    });
  });

  it('executes async /api/fal video-upscaler queue lifecycle and downloads upscaled MP4 blob', async () => {
    const mockAuthFetch = vi
      .spyOn(authFetchMod, 'authFetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ 'X-Credits-Remaining': '85' }),
        json: async () => ({ request_id: 'req-up-19', jobOwnerToken: 'tok-up-19' }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ status: 'IN_PROGRESS' }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ status: 'COMPLETED' }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        json: async () => ({ video: { url: 'https://fal.media/upscaled-4k.mp4' } }),
      } as unknown as Response);

    const fakeInputBlob = {
      size: 1024,
      type: 'video/mp4',
      arrayBuffer: async () => new Uint8Array([0, 0, 0, 24]).buffer,
    } as unknown as Blob;
    const fakeUpscaledBlob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'video/mp4' });

    const stages: string[] = [];
    const res = await upscaleExportedVideo({
      videoBlob: fakeInputBlob,
      target: '4k',
      pollIntervalMs: 5,
      fetchUpscaledBlobFn: async () => fakeUpscaledBlob,
      onProgress: (p) => stages.push(p.stage),
    });

    expect(mockAuthFetch).toHaveBeenCalledTimes(4);
    expect(res.upscaledUrl).toBe('https://fal.media/upscaled-4k.mp4');
    expect(res.blob).toBe(fakeUpscaledBlob);
    expect(res.creditsUsed).toBe(15);
    expect(res.scaleFactor).toBe(4);
    expect(stages).toContain('encoding');
    expect(stages).toContain('upscaling');
    expect(stages[stages.length - 1]).toBe('completed');
  });

  it('rejects cleanly with CANCELLED when aborted and PAYLOAD_TOO_LARGE when >18MB', async () => {
    const controller = createVideoUpscaleController();
    controller.abort();
    await expect(
      upscaleExportedVideo({
        videoUrl: 'https://cdn.example.com/clip.mp4',
        target: '1080p',
        signal: controller.signal,
      })
    ).rejects.toMatchObject({ code: 'CANCELLED' });

    const hugeBlob = { size: 20 * 1024 * 1024, type: 'video/mp4' } as unknown as Blob;
    await expect(
      upscaleExportedVideo({
        videoBlob: hugeBlob,
        target: '1080p',
      })
    ).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
  });

  it('ExportModal shows AI Upscale toggle with 15 cr credit preview, 4K dimensions, and runs upscaler on download', async () => {
    useStore.setState({
      artboards: [
        {
          id: 'ab-export-up',
          name: 'Night of Fire Reel',
          x: 0,
          y: 0,
          width: 1080,
          height: 1920,
          backgroundColor: '#09090B',
          layers: [],
        },
      ],
      activeArtboardId: 'ab-export-up',
      credits: 100,
    });

    const rawBlob = new Blob([new Uint8Array([1, 2, 3])], { type: 'video/mp4' });
    const upscaledBlob = new Blob([new Uint8Array([9, 8, 7, 6])], { type: 'video/mp4' });

    vi.spyOn(videoExportService, 'exportArtboardToVideo').mockResolvedValue(rawBlob);
    const upscaleSpy = vi.spyOn(falVideoUpscaleService, 'upscaleExportedVideo').mockResolvedValue({
      upscaledUrl: 'https://fal.media/night-of-fire-4k.mp4',
      blob: upscaledBlob,
      target: '4k',
      scaleFactor: 4,
      creditsUsed: 15,
      requestId: 'req-modal-19',
    });
    const downloadSpy = vi.spyOn(exportService, 'downloadBlob').mockImplementation(() => {});

    render(
      <ExportModal
        onClose={vi.fn()}
        onExport={vi.fn(async () => {})}
        currentSize={{ name: 'Reel 9:16', width: 1080, height: 1920 }}
      />
    );

    // Cost preview badge should be visible before toggling
    expect(screen.getByTestId('export-video-upscale-cost-badge').textContent).toContain('15 cr');

    // Toggle AI Upscale ON & select 4K Ultra HD
    const toggleBtn = screen.getByLabelText('Toggle AI Upscale to 1080p or 4K');
    fireEvent.click(toggleBtn);
    fireEvent.click(screen.getByTestId('export-upscale-target-4k'));

    expect(screen.getByTestId('export-video-upscale-preview').textContent).toContain('2160 x 3840 (4K)');
    expect(screen.getByTestId('download-btn').textContent).toContain('Download 4K MP4 (15 cr)');

    // Trigger export -> renders locally then upscales via fal-ai/video-upscaler -> downloads _4k.mp4
    fireEvent.click(screen.getByTestId('download-btn'));

    await waitFor(() => {
      expect(upscaleSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          videoBlob: rawBlob,
          target: '4k',
        })
      );
      expect(downloadSpy).toHaveBeenCalledWith(upscaledBlob, expect.stringMatching(/_4k\.mp4$/));
    });
  });
});
