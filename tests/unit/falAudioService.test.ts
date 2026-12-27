import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockAuthFetch = vi.fn();
vi.mock('../../utils/authFetch', () => ({
  authFetch: (...args: unknown[]) => mockAuthFetch(...args),
}));

vi.mock('../../utils/creditSync', () => ({
  syncCreditsFromResponseHeaders: vi.fn(),
}));

import {
  VOICEOVER_MODELS,
  VOICEOVER_VOICE_PRESETS,
  buildFalTtsPayload,
  buildVoiceoverScriptFromArtboard,
  estimateVoiceoverDurationSec,
  extractArtboardTextHighlights,
  extractAudioUrlFromFalResponse,
  generateVoiceoverAudio,
  generateVoiceoverScript,
  generateVoiceoverTrack,
} from '../../services/falAudioService';
import type { Artboard } from '../../types';

function makeSampleArtboard(): Artboard {
  return {
    id: 'ab_church_01',
    name: 'Night of Fire',
    x: 0,
    y: 0,
    width: 1080,
    height: 1920,
    backgroundColor: '#0A0714',
    layers: [
      {
        id: 't1',
        type: 'text',
        name: 'Headline',
        text: 'NIGHT OF FIRE 2027',
        x: 80,
        y: 220,
        width: 920,
        height: 160,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: 96,
        fontFamily: 'Montserrat',
        fontWeight: '900',
        color: '#FFD700',
        textAlign: 'center',
      } as any,
      {
        id: 't2',
        type: 'text',
        name: 'Date',
        text: 'Friday May 14 at 9 PM — Lekki Dome',
        x: 80,
        y: 420,
        width: 920,
        height: 60,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: 38,
        fontFamily: 'Inter',
        fontWeight: '600',
        color: '#FFFFFF',
        textAlign: 'center',
      } as any,
      {
        id: 't3',
        type: 'text',
        name: 'Hidden Note',
        text: 'DO NOT READ HIDDEN TEXT',
        x: 0,
        y: 0,
        width: 200,
        height: 40,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: false,
        fontSize: 120,
        fontFamily: 'Inter',
        fontWeight: '700',
        color: '#FFFFFF',
        textAlign: 'left',
      } as any,
    ],
  };
}

describe('services/falAudioService.ts — Task 3 AI Voiceover Studio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('exposes margin-safe credit tiers for MiniMax, Kokoro, and ElevenLabs models', () => {
    const byId = new Map(VOICEOVER_MODELS.map((m) => [m.id, m]));
    expect(byId.get('fal-ai/minimax/speech-02-turbo')?.credits).toBe(2);
    expect(byId.get('fal-ai/minimax/speech-02-hd')?.credits).toBe(2);
    expect(byId.get('fal-ai/kokoro/american-english')?.credits).toBe(2);
    expect(byId.get('fal-ai/elevenlabs/tts/multilingual-v2')?.credits).toBe(6);
    expect(byId.get('fal-ai/elevenlabs/tts/turbo-v2.5')?.credits).toBe(6);
    expect(VOICEOVER_VOICE_PRESETS.length).toBeGreaterThanOrEqual(6);
  });

  it('builds exact model-specific sanitized payloads for MiniMax, ElevenLabs, and Kokoro', () => {
    const minimaxPayload = buildFalTtsPayload({
      text: 'Welcome to Night of Fire.',
      model: 'fal-ai/minimax/speech-02-turbo',
      voicePresetId: 'church-authority',
      speed: 3.5,
    });
    expect(minimaxPayload).toEqual({
      text: 'Welcome to Night of Fire.',
      voice_id: 'Deep_Voice_Man',
      speed: 2,
    });

    const elevenPayload = buildFalTtsPayload({
      text: 'Luxury waterfront homes in Victoria Island.',
      model: 'fal-ai/elevenlabs/tts/multilingual-v2',
      voicePresetId: 'luxury-executive',
      speed: 0.98,
    });
    expect(elevenPayload).toEqual({
      text: 'Luxury waterfront homes in Victoria Island.',
      voice: 'Aria',
      speed: 0.98,
      language: 'en',
    });

    const kokoroPayload = buildFalTtsPayload({
      text: 'Order the limited drop today.',
      model: 'fal-ai/kokoro/american-english',
      voicePresetId: 'promo-commercial',
      speed: 1.05,
    });
    expect(kokoroPayload).toEqual({
      prompt: 'Order the limited drop today.',
      voice: 'af_heart',
      speed: 1.05,
    });
  });

  it('extracts visible artboard text by prominence and drafts scripts for all 4 verticals', async () => {
    const ab = makeSampleArtboard();
    const highlights = extractArtboardTextHighlights(ab);
    expect(highlights).toEqual(['NIGHT OF FIRE 2027', 'Friday May 14 at 9 PM — Lekki Dome']);

    const churchScript = buildVoiceoverScriptFromArtboard('church', highlights, 8);
    expect(churchScript).toContain('NIGHT OF FIRE 2027');
    expect(churchScript).toContain('Friday May 14');

    expect(buildVoiceoverScriptFromArtboard('club', ['DETTY DECEMBER'], 8)).toContain('DETTY DECEMBER');
    expect(buildVoiceoverScriptFromArtboard('real_estate', ['BANANA ISLAND VILLA'], 8)).toContain(
      'BANANA ISLAND VILLA'
    );
    expect(buildVoiceoverScriptFromArtboard('product', ['KREATHIEF PRO'], 6)).toContain('KREATHIEF PRO');

    // Falls back cleanly to deterministic script when /api/openrouter is unreachable
    mockAuthFetch.mockRejectedValueOnce(new Error('offline'));
    const fallbackDraft = await generateVoiceoverScript({ category: 'church', artboard: ab, targetDurationSec: 8 });
    expect(fallbackDraft).toContain('NIGHT OF FIRE 2027');
    expect(estimateVoiceoverDurationSec(fallbackDraft, 1)).toBeGreaterThan(2);
  });

  it('generates voiceover via sync /api/fal endpoint and parses nested audio URLs', async () => {
    mockAuthFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ audio: { url: 'https://v3.fal.media/files/vo-church.mp3' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const res = await generateVoiceoverAudio({
      text: 'Join us this Friday for Night of Fire in Lekki.',
      model: 'fal-ai/minimax/speech-02-turbo',
      voicePresetId: 'church-authority',
    });

    expect(res.audioUrl).toBe('https://v3.fal.media/files/vo-church.mp3');
    expect(res.creditsUsed).toBe(2);
    expect(res.voiceLabel).toBe('Pastor / Broadcast Baritone');
    expect(mockAuthFetch).toHaveBeenCalledTimes(1);
    const reqBody = JSON.parse(String(mockAuthFetch.mock.calls[0][1].body));
    expect(reqBody.endpoint).toBe('https://fal.run/fal-ai/minimax/speech-02-turbo');
    expect(reqBody.body.voice_id).toBe('Deep_Voice_Man');

    expect(extractAudioUrlFromFalResponse({ output: { audio: { url: 'https://cdn.example.com/a.wav' } } })).toBe(
      'https://cdn.example.com/a.wav'
    );
  });

  it('does NOT double-charge via queue fallback when sync /api/fal returns 402 Insufficient Credits', async () => {
    mockAuthFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Insufficient AI credits (6 cr required).' }), { status: 402 })
    );

    await expect(
      generateVoiceoverAudio({
        text: 'Luxury beachfront apartments now selling.',
        model: 'fal-ai/elevenlabs/tts/multilingual-v2',
        voicePresetId: 'luxury-executive',
      })
    ).rejects.toThrow(/Insufficient AI credits/i);

    expect(mockAuthFetch).toHaveBeenCalledTimes(1);
  });

  it('falls back to async queue polling on sync 504 and returns a ready ArtboardAudioTrack with waveform peaks', async () => {
    mockAuthFetch
      // 1. Sync attempt returns 504 gateway timeout
      .mockResolvedValueOnce(new Response('Gateway Timeout', { status: 504 }))
      // 2. Queue submit returns request_id
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ request_id: 'req_vo_12345678', jobOwnerToken: 'tok_vo_owner' }), {
          status: 200,
        })
      )
      // 3. Queue status returns COMPLETED
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'COMPLETED' }), { status: 200 }))
      // 4. Queue result returns generated MP3 URL
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ audio: { url: 'https://v3.fal.media/files/vo-queue.mp3' } }), {
          status: 200,
        })
      );

    const { track, result } = await generateVoiceoverTrack({
      text: 'Turn up the night at Lagos Shutdown Weekend! Lock in your VIP table now.',
      model: 'fal-ai/elevenlabs/tts/turbo-v2.5',
      voicePresetId: 'club-hype',
      speed: 1.08,
    });

    expect(result.audioUrl).toBe('https://v3.fal.media/files/vo-queue.mp3');
    expect(track.kind).toBe('voiceover');
    expect(track.url).toBe('https://v3.fal.media/files/vo-queue.mp3');
    expect(track.name).toContain('Detty December Hype MC');
    expect(track.scriptText).toContain('Lagos Shutdown Weekend');
    expect(track.peaks && track.peaks.length).toBe(96);
    expect(track.duration).toBeGreaterThan(1);
  });
});
