import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockAuthFetch = vi.fn();
vi.mock('../../utils/authFetch', () => ({
  authFetch: (...args: unknown[]) => mockAuthFetch(...args),
}));

vi.mock('../../utils/creditSync', () => ({
  syncCreditsFromResponseHeaders: vi.fn(),
}));

import {
  buildTimedWordsFromScript,
  parseWhisperWordChunks,
  transcribeAudioWithWhisper,
} from '../../services/falAudioService';
import {
  evaluateKaraokeCaptionAtTime,
  groupCaptionWordsIntoPhrases,
  renderKaraokeCaptionsToCanvas,
} from '../../utils/motion/karaokeCaptions';
import { buildReelArtboardFromFlyer } from '../../services/flyerToReelService';
import { hasArtboardMotion } from '../../utils/motion/motionEngine';
import type { Artboard, ArtboardCaptionTrack } from '../../types';

function makePosterArtboard(): Artboard {
  return {
    id: 'poster_square_1',
    name: 'Sunday Service Poster',
    x: 0,
    y: 0,
    width: 1080,
    height: 1080,
    backgroundColor: '#120826',
    layers: [
      {
        id: 'bg1',
        type: 'shape',
        name: 'Backdrop',
        shapeType: 'rectangle',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        color: '#120826',
      } as any,
      {
        id: 'hero1',
        type: 'image',
        name: 'Pastor Cutout',
        src: 'https://cdn.kreathief.com/pastor.webp',
        x: 240,
        y: 260,
        width: 600,
        height: 680,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
      } as any,
      {
        id: 'hl1',
        type: 'text',
        name: 'Headline',
        text: 'SUPERNATURAL SHIFT',
        x: 90,
        y: 80,
        width: 900,
        height: 140,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: 88,
        fontFamily: 'Montserrat',
        fontWeight: '900',
        color: '#FFD700',
        textAlign: 'center',
      } as any,
      {
        id: 'cta1',
        type: 'text',
        name: 'CTA',
        text: 'REGISTER NOW — LEKKI',
        x: 240,
        y: 940,
        width: 600,
        height: 70,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        fontSize: 32,
        fontFamily: 'Inter',
        fontWeight: '800',
        color: '#FFFFFF',
        textAlign: 'center',
      } as any,
    ],
  };
}

describe('Task 4 — Whisper Word-Level Auto-Captions, Karaoke Canvas Renderer & 1-Click Flyer-to-9:16 Reel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('parses fal-ai/whisper word-level chunks cleanly and splits multi-word chunks monotonically', () => {
    const parsed = parseWhisperWordChunks({
      text: 'Welcome to Night of Fire!',
      chunks: [
        { text: ' Welcome', timestamp: [0.0, 0.42] },
        { text: ' to Night', timestamp: [0.42, 1.02] },
        { text: ' of', timestamp: [1.02, 1.25] },
        { text: ' Fire!', timestamp: [1.25, null] },
      ],
    });

    expect(parsed.fullText).toBe('Welcome to Night of Fire!');
    expect(parsed.words).toHaveLength(5);
    expect(parsed.words[0]).toEqual({ text: 'Welcome', start: 0, end: 0.42 });
    expect(parsed.words[1].text).toBe('to');
    expect(parsed.words[2].text).toBe('Night');
    expect(parsed.words[4].text).toBe('Fire!');
    expect(parsed.words[4].end).toBeGreaterThan(parsed.words[4].start);
  });

  it('calls /api/fal fal-ai/whisper with chunk_level=word and returns an enabled ArtboardCaptionTrack', async () => {
    mockAuthFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          text: 'Step into glory this Sunday.',
          chunks: [
            { text: 'Step', timestamp: [0.0, 0.35] },
            { text: 'into', timestamp: [0.35, 0.62] },
            { text: 'glory', timestamp: [0.62, 1.05] },
            { text: 'this', timestamp: [1.05, 1.3] },
            { text: 'Sunday.', timestamp: [1.3, 1.9] },
          ],
        }),
        { status: 200 }
      )
    );

    const track = await transcribeAudioWithWhisper({
      audioUrl: 'https://v3.fal.media/files/vo-sunday.mp3',
      style: 'hormozi-gold',
    });

    expect(mockAuthFetch).toHaveBeenCalledTimes(1);
    const reqBody = JSON.parse(String(mockAuthFetch.mock.calls[0][1].body));
    expect(reqBody.endpoint).toBe('https://fal.run/fal-ai/whisper');
    expect(reqBody.body.chunk_level).toBe('word');
    expect(reqBody.body.audio_url).toBe('https://v3.fal.media/files/vo-sunday.mp3');

    expect(track.enabled).toBe(true);
    expect(track.style).toBe('hormozi-gold');
    expect(track.words).toHaveLength(5);
    expect(hasArtboardMotion({ captionTrack: track })).toBe(true);
  });

  it('groups words into phrases, evaluates active karaoke word at timeSec, and draws to Canvas2D without errors', () => {
    const words = buildTimedWordsFromScript('Lagos are you ready? Detty December is live tonight!', 5);
    const phrases = groupCaptionWordsIntoPhrases(words, 4);
    expect(phrases.length).toBeGreaterThanOrEqual(2);
    // Splits cleanly after question mark sentence punctuation
    expect(phrases[0].words.map((w) => w.text).join(' ')).toBe('Lagos are you ready?');

    const track: ArtboardCaptionTrack = {
      id: 'cap_test',
      fullText: 'Lagos are you ready? Detty December is live tonight!',
      words,
      style: 'capcut-pop',
      enabled: true,
      wordsPerLine: 4,
    };

    const evalAtStart = evaluateKaraokeCaptionAtTime(track, words[1].start + 0.05);
    expect(evalAtStart).not.toBeNull();
    expect(evalAtStart?.activeWordIndex).toBe(1);

    const fillTextCalls: string[] = [];
    const mockCtx: any = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      strokeText: vi.fn(),
      fillText: vi.fn((txt: string) => fillTextCalls.push(txt)),
      measureText: vi.fn((txt: string) => ({ width: txt.length * 28 })),
    };

    const drew = renderKaraokeCaptionsToCanvas(mockCtx, 1080, 1920, track, words[1].start + 0.05);
    expect(drew).toBe(true);
    expect(fillTextCalls).toEqual(['LAGOS', 'ARE', 'YOU', 'READY?']);
    expect(mockCtx.fill).toHaveBeenCalled();
  });

  it('1-Click Flyer-to-9:16 Reel reflows square poster to 1080x1920 with 3-stage choreography, camera, and captions', () => {
    const poster = makePosterArtboard();
    const captionTrack: ArtboardCaptionTrack = {
      id: 'cap_reel',
      fullText: 'Supernatural Shift is here!',
      words: buildTimedWordsFromScript('Supernatural Shift is here!', 4),
      style: 'capcut-pop',
      enabled: true,
    };

    const { artboard: reel, durationSec } = buildReelArtboardFromFlyer(poster, {
      preset: 'ad_hook',
      bpm: 128,
      captionTrack,
    });

    expect(reel.id).not.toBe(poster.id);
    expect(reel.width).toBe(1080);
    expect(reel.height).toBe(1920);
    expect(reel.name).toBe('Sunday Service Poster (9:16 Reel)');
    expect(reel.motionSettings?.camera).not.toBe('static');
    expect(reel.motionSettings?.overlay).not.toBe('none');
    expect(reel.motionSettings?.socialSafeZone).toBe('reels');
    expect(reel.motionSettings?.captionTrack?.id).toBe('cap_reel');
    expect(durationSec).toBeGreaterThanOrEqual(5);

    // Every non-background layer has staggered entrance + exit, and hero gets a living idle loop
    const animatedLayers = reel.layers.filter((l) => l.animation && l.animation.type !== 'none');
    expect(animatedLayers.length).toBeGreaterThanOrEqual(3);
    const hasIdleLoop = reel.layers.some((l) => l.animation?.loop && l.animation.loop.type !== 'none');
    const hasExit = reel.layers.some((l) => l.animation?.exit && l.animation.exit.type !== 'none');
    expect(hasIdleLoop).toBe(true);
    expect(hasExit).toBe(true);
  });
});
