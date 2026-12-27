import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  DUB_TARGET_LANGUAGES,
  dubVideoToLanguage,
  estimateVideoDubCredits,
  getDubLanguageSpec,
} from '../../services/videoDubService';
import { getNodeDefinition } from '../../data/nodeDefinitions';
import { estimateNodeGraphCredits } from '../../utils/nodePixelOps';
import * as falAudioService from '../../services/falAudioService';
import * as falAvatarService from '../../services/falAvatarService';
import * as videoDubService from '../../services/videoDubService';

describe('Task 15: 1-Click Video Dubbing & Language Localization', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('registers all 5 target dubbing languages (English, Pidgin, French, Spanish, Arabic) and exact credit estimates', () => {
    const ids = DUB_TARGET_LANGUAGES.map((l) => l.id);
    expect(ids).toEqual(['en', 'pcm', 'fr', 'es', 'ar']);
    expect(getDubLanguageSpec('pcm').ttsLanguageCode).toBe('en');
    expect(getDubLanguageSpec('fr').ttsLanguageCode).toBe('fr');
    expect(getDubLanguageSpec('ar').ttsLanguageCode).toBe('ar');

    // Whisper (1) + ElevenLabs Multi (6) + Sync LipSync v2 (50) = 57 cr
    expect(
      estimateVideoDubCredits({
        voiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
        lipSyncModel: 'fal-ai/sync-lipsync/v2',
      })
    ).toBe(57);

    // Skipping Whisper when transcript override is supplied = 56 cr
    expect(
      estimateVideoDubCredits({
        voiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
        lipSyncModel: 'fal-ai/sync-lipsync/v2',
        skipWhisper: true,
      })
    ).toBe(56);

    // Whisper (1) + MiniMax Turbo (2) + Sync v2 (50) = 53 cr
    expect(
      estimateVideoDubCredits({
        voiceModel: 'fal-ai/minimax/speech-02-turbo',
        lipSyncModel: 'fal-ai/sync-lipsync/v2',
      })
    ).toBe(53);
  });

  it('executes full 4-stage pipeline: Whisper -> Translate -> Voiceover -> Sync LipSync v2', async () => {
    const stages: string[] = [];

    const transcribeFn = vi.fn(async () => ({
      id: 'cap-1',
      language: 'en',
      fullText: 'Welcome to Lagos Tech Week 2027.',
      words: [{ text: 'Welcome', start: 0, end: 0.4 }],
      style: 'capcut-pop' as const,
      enabled: true,
      positionY: 0.74,
      fontSize: 58,
      wordsPerLine: 4,
      highlightColor: '#FFD700',
      textColor: '#FFFFFF',
      uppercase: true,
    }));

    const translateFn = vi.fn(async ({ targetLanguage }) => {
      expect(targetLanguage).toBe('pcm');
      return 'Welcome to Lagos Tech Week 2027, make nobody miss am!';
    });

    const voiceoverFn = vi.fn(async ({ text, language }) => {
      expect(text).toContain('make nobody miss am');
      expect(language).toBe('en');
      return {
        audioUrl: 'https://cdn.example.com/dub-pidgin.mp3',
        model: 'fal-ai/elevenlabs/tts/multilingual-v2' as const,
        voiceLabel: 'Detty December Hype MC',
        scriptText: text,
        creditsUsed: 6,
        durationHintSec: 5,
      };
    });

    const lipSyncFn = vi.fn(async ({ model, videoUrl, audioUrl }) => {
      expect(model).toBe('fal-ai/sync-lipsync/v2');
      expect(videoUrl).toBe('https://cdn.example.com/founder-en.mp4');
      expect(audioUrl).toBe('https://cdn.example.com/dub-pidgin.mp3');
      return {
        videoUrl: 'https://supabase.example.com/ai-avatars/dub-pidgin.mp4',
        rawProviderUrl: 'https://fal.media/dub-pidgin.mp4',
        persisted: true,
        requestId: 'req-dub-15',
        model: 'fal-ai/sync-lipsync/v2' as const,
        creditsUsed: 50,
        audioUrl,
      };
    });

    const res = await dubVideoToLanguage({
      videoUrl: 'https://cdn.example.com/founder-en.mp4',
      targetLanguage: 'pcm',
      onProgress: (p) => stages.push(p.stage),
      deps: { transcribeFn, translateFn, voiceoverFn, lipSyncFn },
    });

    expect(transcribeFn).toHaveBeenCalledTimes(1);
    expect(translateFn).toHaveBeenCalledTimes(1);
    expect(voiceoverFn).toHaveBeenCalledTimes(1);
    expect(lipSyncFn).toHaveBeenCalledTimes(1);
    expect(res.dubbedVideoUrl).toBe('https://supabase.example.com/ai-avatars/dub-pidgin.mp4');
    expect(res.translatedScript).toContain('make nobody miss am');
    expect(res.totalCreditsUsed).toBe(57);
    expect(stages).toContain('transcribing');
    expect(stages).toContain('translating');
    expect(stages).toContain('synthesizing');
    expect(stages).toContain('lipsyncing');
    expect(stages[stages.length - 1]).toBe('completed');
  });

  it('aborts cleanly with CANCELLED code when AbortSignal is triggered', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      dubVideoToLanguage({
        videoUrl: 'https://cdn.example.com/clip.mp4',
        targetLanguage: 'fr',
        signal: controller.signal,
      })
    ).rejects.toMatchObject({ code: 'CANCELLED' });
  });
});

describe('Task 16: TalkingPresenterNode & VideoDubNode in /node', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('registers talking-presenter and video-dub in nodeDefinitions with exact port types and credit estimates', () => {
    const presenterDef = getNodeDefinition('talking-presenter');
    const dubDef = getNodeDefinition('video-dub');

    expect(presenterDef).toBeDefined();
    expect(presenterDef!.inputs.map((i) => i.dataType)).toEqual(['image', 'audio', 'text']);
    expect(presenterDef!.outputs.map((o) => o.dataType)).toEqual(['video', 'audio']);

    expect(dubDef).toBeDefined();
    expect(dubDef!.inputs.map((i) => i.dataType)).toEqual(['video', 'audio', 'text']);
    expect(dubDef!.outputs.map((o) => o.dataType)).toEqual(['video', 'audio', 'text']);

    // Dynamic credit estimates:
    // Talking Presenter with connected audio (no script) = 65 cr
    expect(estimateNodeGraphCredits([{ type: 'talking-presenter', settings: { script: '' } }])).toBe(65);
    // Talking Presenter with inline script + MiniMax Turbo (2 cr) = 67 cr
    expect(
      estimateNodeGraphCredits([
        {
          type: 'talking-presenter',
          settings: { script: 'Welcome to Sunday Service!', voiceModel: 'fal-ai/minimax/speech-02-turbo' },
        },
      ])
    ).toBe(67);
    // Video Dubbing with Whisper + ElevenLabs + Sync v2 = 57 cr
    expect(
      estimateNodeGraphCredits([
        {
          type: 'video-dub',
          settings: {
            voiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
            lipSyncModel: 'fal-ai/sync-lipsync/v2',
            sourceScript: '',
          },
        },
      ])
    ).toBe(57);
  });

  it('executes TalkingPresenterNode end-to-end from Portrait + Script -> OmniHuman Video', async () => {
    const presenterDef = getNodeDefinition('talking-presenter')!;
    vi.spyOn(falAudioService, 'generateVoiceoverAudio').mockResolvedValue({
      audioUrl: 'https://cdn.example.com/vo-node.mp3',
      model: 'fal-ai/minimax/speech-02-turbo',
      voiceLabel: 'Pastor Baritone',
      scriptText: 'Join us tonight!',
      creditsUsed: 2,
      durationHintSec: 4,
    });
    vi.spyOn(falAvatarService, 'generateTalkingAvatar').mockResolvedValue({
      videoUrl: 'https://cdn.example.com/node-presenter.mp4',
      rawProviderUrl: 'https://fal.media/node-presenter.mp4',
      persisted: true,
      requestId: 'req-node-16',
      model: 'fal-ai/bytedance/omnihuman',
      creditsUsed: 65,
      posterUrl: 'https://cdn.example.com/pastor.jpg',
      audioUrl: 'https://cdn.example.com/vo-node.mp3',
    });

    const out = await presenterDef.execute(
      { image: { src: 'https://cdn.example.com/pastor.jpg' }, script: 'Join us tonight!' },
      { ...presenterDef.defaults }
    );

    expect(out.video.src).toBe('https://cdn.example.com/node-presenter.mp4');
    expect(out.audio.url).toBe('https://cdn.example.com/vo-node.mp3');
  });

  it('executes VideoDubNode end-to-end from Source Video -> Dubbed French Video + Script', async () => {
    const dubDef = getNodeDefinition('video-dub')!;
    vi.spyOn(videoDubService, 'dubVideoToLanguage').mockResolvedValue({
      dubbedVideoUrl: 'https://cdn.example.com/dub-fr.mp4',
      rawProviderUrl: 'https://fal.media/dub-fr.mp4',
      persisted: true,
      requestId: 'req-dub-node',
      sourceTranscript: 'Hello world',
      translatedScript: 'Bonjour le monde',
      dubbedAudioUrl: 'https://cdn.example.com/dub-fr.mp3',
      targetLanguage: 'fr',
      targetLanguageLabel: 'French (Francais)',
      lipSyncModel: 'fal-ai/sync-lipsync/v2',
      voiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
      totalCreditsUsed: 57,
    });

    const out = await dubDef.execute(
      { video: { src: 'https://cdn.example.com/presenter-en.mp4' } },
      { ...dubDef.defaults, targetLanguage: 'fr' }
    );

    expect(out.video.src).toBe('https://cdn.example.com/dub-fr.mp4');
    expect(out.video.targetLanguage).toBe('fr');
    expect(out.audio.url).toBe('https://cdn.example.com/dub-fr.mp3');
    expect(out.text).toBe('Bonjour le monde');
  });
});
