import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Artboard } from '../../types';
import { computeVoiceoverDuckFactor } from '../../utils/motion/motionAudioEngine';
import {
  AI_MUSIC_PRESETS,
  VIDEO_SFX_PRESETS,
  extractAudioOrMediaUrlFromFalResponse,
  generateAiMusicTrack,
  generateVideoSfxTrack,
} from '../../services/falMusicSfxService';
import * as falMusicSfxService from '../../services/falMusicSfxService';
import { SoundtrackAndSfxSection } from '../../components/panels/motion/SoundtrackAndSfxSection';
import { useStore } from '../../store/useStore';
import * as authFetchMod from '../../utils/authFetch';

describe('Task 17: AI Music (stable-audio-25), Video-to-SFX (mmaudio-v2) & Voiceover Ducking', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('registers all 4 AI Music genres & 4 Video-to-SFX presets and exact broadcast voiceover ducking multipliers', () => {
    expect(AI_MUSIC_PRESETS.map((p) => p.id)).toEqual(['afrobeats', 'gospel-pad', 'club-bass', 'cinematic']);
    expect(VIDEO_SFX_PRESETS.map((p) => p.id)).toEqual(['whooshes-hits', 'church-glory', 'club-hype', 'luxury-foley']);

    // When Voiceover is active: Voiceover = 1.0, Music ducks to 0.55, SFX ducks gently to 0.78
    expect(computeVoiceoverDuckFactor({ kind: 'voiceover' }, true)).toBe(1.0);
    expect(computeVoiceoverDuckFactor({ kind: 'music' }, true)).toBe(0.55);
    expect(computeVoiceoverDuckFactor({ kind: 'sfx' }, true)).toBe(0.78);

    // When no Voiceover is active: all tracks play at 1.0
    expect(computeVoiceoverDuckFactor({ kind: 'music' }, false)).toBe(1.0);
    expect(computeVoiceoverDuckFactor({ kind: 'sfx' }, false)).toBe(1.0);

    expect(extractAudioOrMediaUrlFromFalResponse({ audio_file: { url: 'https://fal.media/beat.wav' } })).toBe(
      'https://fal.media/beat.wav'
    );
    expect(extractAudioOrMediaUrlFromFalResponse({ video: { url: 'https://fal.media/sfx.mp4' } })).toBe(
      'https://fal.media/sfx.mp4'
    );
  });

  it('generates duration-matched royalty-free beat via fal-ai/stable-audio-25 (5 cr) with Supabase persistence', async () => {
    vi.spyOn(authFetchMod, 'authFetch').mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ audio_file: { url: 'https://fal.media/afrobeats-10s.wav' } }),
    } as unknown as Response);

    const res = await generateAiMusicTrack({
      presetId: 'afrobeats',
      durationSec: 10,
      persistFn: async () => 'https://supabase.example.com/ai-audio/afrobeats-10s.wav',
    });

    expect(res.creditsUsed).toBe(5);
    expect(res.persisted).toBe(true);
    expect(res.audioUrl).toBe('https://supabase.example.com/ai-audio/afrobeats-10s.wav');
    expect(res.track.kind).toBe('music');
    expect(res.track.detectedBpm).toBe(108);
    expect(res.track.peaks && res.track.peaks.length).toBeGreaterThan(0);

    const callBody = JSON.parse(String((authFetchMod.authFetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body));
    expect(callBody.endpoint).toBe('https://fal.run/fal-ai/stable-audio-25');
    expect(callBody.body.seconds_total).toBe(10);
  });

  it('generates synced SFX track via fal-ai/mmaudio-v2 (5 cr) from either video backdrop or rendered 2D preview', async () => {
    vi.spyOn(authFetchMod, 'authFetch').mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ video: { url: 'https://fal.media/mmaudio-whoosh.mp4' } }),
    } as unknown as Response);

    const artboard2D: Artboard = {
      id: 'ab-sfx-2d',
      name: '2D Motion Flyer',
      x: 0,
      y: 0,
      width: 1080,
      height: 1920,
      backgroundColor: '#000000',
      layers: [],
    };

    const mockBlob = {
      size: 16,
      type: 'video/webm',
      arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
    } as unknown as Blob;

    const renderPreviewSpy = vi.fn(async () => mockBlob);

    const res = await generateVideoSfxTrack({
      artboard: artboard2D,
      stylePresetId: 'whooshes-hits',
      durationSec: 6,
      renderPreviewVideoFn: renderPreviewSpy,
      persistFn: async () => 'https://supabase.example.com/ai-sfx/whooshes.mp4',
    });

    expect(renderPreviewSpy).toHaveBeenCalledTimes(1);
    expect(res.creditsUsed).toBe(5);
    expect(res.persisted).toBe(true);
    expect(res.track.kind).toBe('sfx');
    expect(res.track.url).toBe('https://supabase.example.com/ai-sfx/whooshes.mp4');

    const callBody = JSON.parse(String((authFetchMod.authFetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body));
    expect(callBody.endpoint).toBe('https://fal.run/fal-ai/mmaudio-v2');
    expect(callBody.body.video_url).toMatch(/^data:video\/webm;base64,/);
    expect(callBody.body.duration).toBe(6);
  });

  it('SoundtrackAndSfxSection attaches AI Music and Auto-SFX tracks to artboard with Voiceover Ducking active', async () => {
    const baseAb: Artboard = {
      id: 'ab-soundtrack-ui',
      name: 'Church Reel',
      x: 0,
      y: 0,
      width: 1080,
      height: 1920,
      backgroundColor: '#09090B',
      layers: [],
      motionSettings: {
        voiceoverTrack: {
          id: 'vo-active',
          name: 'Pastor VO',
          url: 'https://cdn.example.com/vo.mp3',
          duration: 8,
          volume: 1,
          muted: false,
          kind: 'voiceover',
        },
      },
    };
    useStore.setState({ artboards: [baseAb], activeArtboardId: baseAb.id });

    vi.spyOn(falMusicSfxService, 'generateAiMusicTrack').mockResolvedValue({
      track: {
        id: 'music-gospel',
        name: 'Gospel Worship Pad (8s)',
        url: 'https://cdn.example.com/gospel-pad.wav',
        duration: 8,
        volume: 0.78,
        muted: false,
        detectedBpm: 76,
        kind: 'music',
      },
      audioUrl: 'https://cdn.example.com/gospel-pad.wav',
      rawProviderUrl: 'https://fal.media/gospel-pad.wav',
      persisted: true,
      presetId: 'gospel-pad',
      prompt: 'gospel pad',
      creditsUsed: 5,
    });

    vi.spyOn(falMusicSfxService, 'generateVideoSfxTrack').mockResolvedValue({
      track: {
        id: 'sfx-glory',
        name: 'Auto-SFX: Heavenly FX',
        url: 'https://cdn.example.com/glory-sfx.mp4',
        duration: 8,
        volume: 0.9,
        muted: false,
        kind: 'sfx',
      },
      audioUrl: 'https://cdn.example.com/glory-sfx.mp4',
      rawProviderUrl: 'https://fal.media/glory-sfx.mp4',
      persisted: true,
      stylePresetId: 'church-glory',
      prompt: 'heavenly shimmer',
      creditsUsed: 5,
    });

    const onBpmChange = vi.fn();
    const Harness: React.FC = () => {
      const ab = useStore((s) => s.artboards.find((a) => a.id === s.activeArtboardId));
      return (
        <SoundtrackAndSfxSection
          activeArtboard={ab}
          timelineLayers={ab?.layers || []}
          bpm={120}
          onBpmChange={onBpmChange}
        />
      );
    };

    render(<Harness />);

    // Voiceover ducking notice should be visible because voiceoverTrack is active
    expect(screen.getByText(/Voiceover Ducking Active/i)).toBeTruthy();

    // 1. Select Gospel Pad & generate AI Music
    fireEvent.click(screen.getByTestId('music-preset-gospel-pad'));
    fireEvent.click(screen.getByTestId('generate-ai-music-btn'));

    await waitFor(() => {
      expect(useStore.getState().artboards[0].motionSettings?.audioTrack?.name).toBe('Gospel Worship Pad (8s)');
      expect(onBpmChange).toHaveBeenCalledWith(76);
    });

    // 2. Switch to Auto-SFX tab & generate MMAudio v2 SFX
    fireEvent.click(screen.getByTestId('soundtrack-tab-sfx'));
    fireEvent.click(screen.getByTestId('sfx-preset-church-glory'));
    fireEvent.click(screen.getByTestId('generate-auto-sfx-btn'));

    await waitFor(() => {
      expect(useStore.getState().artboards[0].motionSettings?.sfxTrack?.name).toBe('Auto-SFX: Heavenly FX');
      expect(screen.getByTestId('active-sfx-track-card')).toBeTruthy();
    });
  });
});
