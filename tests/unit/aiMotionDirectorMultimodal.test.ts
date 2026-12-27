import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGenerateVoiceoverTrack = vi.fn();
const mockGenerateVoiceoverScript = vi.fn();
const mockTranscribeAudioWithWhisper = vi.fn();
const mockGenerateFrontierVideo = vi.fn();
const mockRenderArtboardKeyframeDataUrl = vi.fn();

vi.mock('../../services/falAudioService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/falAudioService')>();
  return {
    ...actual,
    generateVoiceoverScript: (...args: unknown[]) => mockGenerateVoiceoverScript(...args),
    generateVoiceoverTrack: (...args: unknown[]) => mockGenerateVoiceoverTrack(...args),
    transcribeAudioWithWhisper: (...args: unknown[]) => mockTranscribeAudioWithWhisper(...args),
  };
});

vi.mock('../../services/falVideoService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/falVideoService')>();
  return {
    ...actual,
    generateFrontierVideo: (...args: unknown[]) => mockGenerateFrontierVideo(...args),
  };
});

vi.mock('../../services/artboardBridgeService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/artboardBridgeService')>();
  return {
    ...actual,
    renderArtboardKeyframeDataUrl: (...args: unknown[]) => mockRenderArtboardKeyframeDataUrl(...args),
  };
});

import { useStore } from '../../store/useStore';
import { executeStudioTool, selectOpenRouterToolsForIntent } from '../../services/studioToolRegistry';
import {
  FalVideoError,
  animate_artboard_to_cinema_video,
  detectFlyerVerticalFromArtboard,
  getVerticalReelDefaults,
} from '../../services/aiMotionDirector';
import type { Artboard } from '../../types';

function makeChurchFlyerArtboard(): Artboard {
  return {
    id: 'ab_church_flyer',
    name: 'Night of Fire Flyer',
    x: 0,
    y: 0,
    width: 1080,
    height: 1080,
    backgroundColor: '#0E0720',
    layers: [
      {
        id: 't_hl',
        type: 'text',
        name: 'Headline',
        text: 'NIGHT OF FIRE 2027',
        x: 90,
        y: 120,
        width: 900,
        height: 140,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: 92,
        fontFamily: 'Montserrat',
        fontWeight: '900',
        fontStyle: 'normal',
        textDecoration: 'none',
        textTransform: 'uppercase',
        color: '#FFD700',
        textAlign: 'center',
      } as any,
    ],
  };
}

describe('Task 11 — AI Motion Director & Agent Tools (Voiceover, Auto-Captions, Cinema Video)', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    const flyer = makeChurchFlyerArtboard();
    useStore.setState({
      artboards: [flyer],
      activeArtboardId: flyer.id,
      selectedLayerIds: [],
      showMotionTimeline: false,
      motionIsPlaying: false,
    } as any);

    mockGenerateVoiceoverScript.mockResolvedValue(
      'Step into a supernatural atmosphere at Night of Fire 2027 this Friday at 9 PM!'
    );
    mockGenerateVoiceoverTrack.mockResolvedValue({
      track: {
        id: 'vo_track_01',
        name: 'VO: Pastor / Broadcast Baritone',
        url: 'https://v3.fal.media/files/vo-church-10s.mp3',
        duration: 9.6,
        volume: 1,
        muted: false,
        kind: 'voiceover',
        scriptText: 'Step into a supernatural atmosphere at Night of Fire 2027 this Friday at 9 PM!',
        peaks: [0.3, 0.8, 0.6],
      },
      result: {
        audioUrl: 'https://v3.fal.media/files/vo-church-10s.mp3',
        model: 'fal-ai/minimax/speech-02-turbo',
        voiceLabel: 'Pastor / Broadcast Baritone',
        scriptText: 'Step into a supernatural atmosphere at Night of Fire 2027 this Friday at 9 PM!',
        creditsUsed: 2,
        durationHintSec: 9.6,
      },
    });
    mockTranscribeAudioWithWhisper.mockResolvedValue({
      id: 'cap_track_01',
      fullText: 'Step into a supernatural atmosphere at Night of Fire 2027',
      words: [
        { text: 'Step', start: 0, end: 0.4 },
        { text: 'into', start: 0.4, end: 0.7 },
        { text: 'Night', start: 0.7, end: 1.2 },
        { text: 'of', start: 1.2, end: 1.4 },
        { text: 'Fire', start: 1.4, end: 2.0 },
      ],
      style: 'hormozi-gold',
      enabled: true,
      positionY: 0.74,
      fontSize: 58,
      wordsPerLine: 4,
    });
    mockRenderArtboardKeyframeDataUrl.mockResolvedValue('data:image/jpeg;base64,KEYFRAME_DATA');
    mockGenerateFrontierVideo.mockResolvedValue({
      videoUrl: 'https://proj.supabase.co/storage/v1/object/public/assets/users/u1/ai-videos/church-cinema.mp4',
      rawProviderUrl: 'https://v3.fal.media/files/church-cinema.mp4',
      persisted: true,
      requestId: 'req_cinema_agent_1',
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      creditsUsed: 65,
      durationSec: 5,
      hasNativeAudio: true,
    });
  });

  it('routes natural-language voiced Reel & cinema prompts to all 4 multimodal motion tools', () => {
    const tools = selectOpenRouterToolsForIntent('Turn this church flyer into a 10-second voiced Reel with captions', {
      hasLayers: true,
    });
    const names = tools.map((t) => t.function.name);

    expect(names).toContain('turn_flyer_into_voiced_reel');
    expect(names).toContain('generate_voiceover');
    expect(names).toContain('generate_auto_captions');
    expect(names).toContain('animate_artboard_to_cinema_video');
  });

  it('auto-detects Church, Club, Real Estate, and Product verticals and smart defaults from canvas copy', () => {
    expect(detectFlyerVerticalFromArtboard(makeChurchFlyerArtboard())).toBe('church');
    expect(
      detectFlyerVerticalFromArtboard({
        ...makeChurchFlyerArtboard(),
        name: 'Detty December DJ Night',
        layers: [],
      })
    ).toBe('club');
    expect(
      detectFlyerVerticalFromArtboard({
        ...makeChurchFlyerArtboard(),
        name: '5 Bedroom Waterfront Duplex For Sale',
        layers: [],
      })
    ).toBe('real_estate');
    expect(
      detectFlyerVerticalFromArtboard({
        ...makeChurchFlyerArtboard(),
        name: 'Summer Sneaker Drop',
        layers: [],
      })
    ).toBe('product');

    expect(getVerticalReelDefaults('church')).toMatchObject({
      voicePresetId: 'church-authority',
      captionStyle: 'hormozi-gold',
      bpm: 96,
    });
    expect(getVerticalReelDefaults('club')).toMatchObject({
      voicePresetId: 'club-hype',
      captionStyle: 'neon-pill',
      bpm: 126,
    });
  });

  it('executes atomic 1-shot turn_flyer_into_voiced_reel and degrades cleanly to script-synced captions if Whisper fails', async () => {
    // 1. Happy path with Whisper word alignment
    const res = await executeStudioTool('turn_flyer_into_voiced_reel', {
      targetDurationSec: 10,
      includeCaptions: true,
    });

    expect(res.success).toBe(true);
    expect(res.data?.category).toBe('church');
    expect(res.data?.durationSec).toBeGreaterThanOrEqual(10);
    expect(res.data?.captionSource).toBe('whisper');

    const active = useStore.getState().artboards.find((a) => a.id === useStore.getState().activeArtboardId)!;
    expect(active.width).toBe(1080);
    expect(active.height).toBe(1920);
    expect(active.motionSettings?.voiceoverTrack?.url).toBe('https://v3.fal.media/files/vo-church-10s.mp3');
    expect(active.motionSettings?.captionTrack?.words.length).toBe(5);

    // 2. Resilient fallback path when Whisper throws transient error -> keeps voiceover + generates script-timed captions
    mockTranscribeAudioWithWhisper.mockRejectedValueOnce(new Error('Whisper timeout'));
    const resFallback = await executeStudioTool('turn_flyer_into_voiced_reel', {
      targetDurationSec: 10,
      includeCaptions: true,
    });
    expect(resFallback.success).toBe(true);
    expect(resFallback.data?.captionSource).toBe('script_fallback');
    expect(resFallback.data?.captionWords).toBeGreaterThan(5);
  });

  it('surfaces structured PAID_PLAN_REQUIRED data cleanly in animate_artboard_to_cinema_video without throwing', async () => {
    mockGenerateFrontierVideo.mockRejectedValueOnce(
      new FalVideoError('Frontier AI Video requires Pro.', {
        code: 'PAID_PLAN_REQUIRED',
        status: 403,
        requiredPlan: 'pro',
        creditCost: 65,
      })
    );

    const out = await executeStudioTool('animate_artboard_to_cinema_video', {
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      rigId: 'crash-zoom',
    });

    expect(out.success).toBe(false);
    expect(out.didMutate).toBe(false);
    expect(out.summary).toContain('Pro');
    expect(out.data?.code).toBe('PAID_PLAN_REQUIRED');
    expect(out.data?.requiredPlan).toBe('pro');
    expect(out.data?.creditCost).toBe(65);
  });

  it('chains generate_voiceover (9:16 Reel) -> generate_auto_captions cleanly via executeStudioTool', async () => {
    const voOut = await executeStudioTool('generate_voiceover', {
      category: 'church',
      targetDurationSec: 10,
      convertToVerticalReel: true,
    });

    expect(voOut.success).toBe(true);
    expect(voOut.didMutate).toBe(true);

    const stateAfterVo = useStore.getState();
    const activeReel = stateAfterVo.artboards.find((a) => a.id === stateAfterVo.activeArtboardId)!;
    expect(activeReel.width).toBe(1080);
    expect(activeReel.height).toBe(1920);
    expect(activeReel.motionSettings?.voiceoverTrack?.url).toBe('https://v3.fal.media/files/vo-church-10s.mp3');
    expect(stateAfterVo.showMotionTimeline).toBe(true);

    const capOut = await executeStudioTool('generate_auto_captions', {
      style: 'hormozi-gold',
    });

    expect(capOut.success).toBe(true);
    expect(mockTranscribeAudioWithWhisper).toHaveBeenCalledTimes(1);
    const activeAfterCap = useStore.getState().artboards.find((a) => a.id === activeReel.id)!;
    expect(activeAfterCap.motionSettings?.captionTrack?.enabled).toBe(true);
    expect(activeAfterCap.motionSettings?.captionTrack?.style).toBe('hormozi-gold');
    expect(activeAfterCap.motionSettings?.captionTrack?.words).toHaveLength(5);
  });

  it('executes animate_artboard_to_cinema_video tool and mounts video backdrop behind editable layers', async () => {
    const res = await executeStudioTool('animate_artboard_to_cinema_video', {
      prompt: 'Heavenly golden light rays pulsing behind stage',
      model: 'fal-ai/kling-video/v3/pro/image-to-video',
      rigId: 'crash-zoom',
      opticalId: 'anamorphic-35mm',
      duration: '5',
      generateAudio: true,
    });

    expect(res.success).toBe(true);
    expect(mockRenderArtboardKeyframeDataUrl).toHaveBeenCalledTimes(1);
    expect(mockGenerateFrontierVideo).toHaveBeenCalledTimes(1);

    const callArg = mockGenerateFrontierVideo.mock.calls[0][0];
    expect(callArg.cameraControl?.config).toEqual({ zoom: 8 });
    expect(callArg.prompt).toContain('35mm Kodak Vision3');
    expect(callArg.generateAudio).toBe(true);

    const updatedBoard = useStore.getState().artboards[0];
    expect(updatedBoard.motionSettings?.videoBackdrop?.src).toContain('/ai-videos/church-cinema.mp4');
    expect(updatedBoard.layers).toHaveLength(1); // Editable headline stays intact on top
  });

  it('supports two-artboard Start/End bridging directly through aiMotionDirector.animate_artboard_to_cinema_video', async () => {
    const startAb = makeChurchFlyerArtboard();
    const endAb: Artboard = { ...makeChurchFlyerArtboard(), id: 'ab_end_2', name: 'Offer Scene' };

    const result = await animate_artboard_to_cinema_video(startAb, {
      endArtboard: endAb,
      rigId: 'orbit-360',
      renderKeyframeFn: async (ab) => `data:image/jpeg;base64,FRAME_${ab.id}`,
      generateVideoFn: mockGenerateFrontierVideo,
    });

    const callArg = mockGenerateFrontierVideo.mock.calls[0][0];
    expect(callArg.imageUrl).toBe('data:image/jpeg;base64,FRAME_ab_church_flyer');
    expect(callArg.endImageUrl).toBe('data:image/jpeg;base64,FRAME_ab_end_2');
    expect(result.videoBackdrop.src).toContain('/ai-videos/church-cinema.mp4');
  });
});
