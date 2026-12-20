import { describe, it, expect } from 'vitest';
import { getSupportedVideoMimeType } from '../../../services/videoExportService';

describe('Video Export Service', () => {
  it('detects or falls back to a supported video mime type', () => {
    const mimeType = getSupportedVideoMimeType();
    expect(typeof mimeType).toBe('string');
    expect(mimeType).toContain('video/');
  });

  it('supports audio-aware MIME type selection for mp4 and webm', () => {
    const mp4Audio = getSupportedVideoMimeType('mp4', true);
    const webmAudio = getSupportedVideoMimeType('webm', true);
    expect(mp4Audio).toContain('video/');
    expect(webmAudio).toContain('video/');
  });
});
