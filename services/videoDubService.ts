/**
 * videoDubService.ts
 * 1-Click Video Dubbing & Language Localization Pipeline (Task 15)
 *
 * Orchestrates the complete multilingual video dubbing pipeline:
 *   1. Transcribe source clip via `fal-ai/whisper` (1 cr)
 *   2. Translate spoken script with pacing preservation into English, Nigerian Pidgin, French, Spanish, or Arabic
 *   3. Synthesize natural target-language voiceover via ElevenLabs Multilingual v2 / MiniMax Turbo
 *   4. Lip-sync the original speaker video to the dubbed audio via `fal-ai/sync-lipsync/v2` (or Kling LipSync)
 *   5. Persist permanently to Supabase Storage (`ai-avatars`)
 */

import { getFalModelCreditCost } from '../config/creditCosts';
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';
import { log } from '../utils/log';
import { generateVoiceoverAudio, transcribeAudioWithWhisper, type VoiceoverModelId } from './falAudioService';
import { FalAvatarError, generateTalkingAvatar, type AvatarLipSyncModelId } from './falAvatarService';

export type DubTargetLanguageId = 'en' | 'pcm' | 'fr' | 'es' | 'ar';

export interface DubLanguageSpec {
  id: DubTargetLanguageId;
  label: string;
  shortLabel: string;
  ttsLanguageCode: string;
  defaultVoiceModel: VoiceoverModelId;
  recommendedVoicePresetId: string;
  translationGuidance: string;
}

export const DUB_TARGET_LANGUAGES: readonly DubLanguageSpec[] = [
  {
    id: 'en',
    label: 'English (International)',
    shortLabel: 'English',
    ttsLanguageCode: 'en',
    defaultVoiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
    recommendedVoicePresetId: 'promo-commercial',
    translationGuidance:
      'Translate into crisp, natural, broadcast-ready International English suitable for a confident video presenter.',
  },
  {
    id: 'pcm',
    label: 'Nigerian Pidgin',
    shortLabel: 'Pidgin',
    ttsLanguageCode: 'en',
    defaultVoiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
    recommendedVoicePresetId: 'club-hype',
    translationGuidance:
      'Translate into authentic, energetic, modern Nigerian Pidgin English (Lagos broadcast style — warm, clear, punchy, natural spoken rhythm, no awkward literal translations).',
  },
  {
    id: 'fr',
    label: 'French (Francais)',
    shortLabel: 'French',
    ttsLanguageCode: 'fr',
    defaultVoiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
    recommendedVoicePresetId: 'luxury-executive',
    translationGuidance:
      'Translate into natural, fluent spoken French (neutral international/Francophone broadcast tone, matching spoken cadence).',
  },
  {
    id: 'es',
    label: 'Spanish (Espanol)',
    shortLabel: 'Spanish',
    ttsLanguageCode: 'es',
    defaultVoiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
    recommendedVoicePresetId: 'promo-commercial',
    translationGuidance:
      'Translate into natural, engaging neutral Latin American / International Spanish ready for presenter voiceover.',
  },
  {
    id: 'ar',
    label: 'Arabic (Modern Standard)',
    shortLabel: 'Arabic',
    ttsLanguageCode: 'ar',
    defaultVoiceModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
    recommendedVoicePresetId: 'church-authority',
    translationGuidance:
      'Translate into fluent, broadcast-grade Modern Standard Arabic (Fusha) with natural spoken cadence for video dubbing.',
  },
] as const;

export function getDubLanguageSpec(id: DubTargetLanguageId | string): DubLanguageSpec {
  return DUB_TARGET_LANGUAGES.find((l) => l.id === id) || DUB_TARGET_LANGUAGES[0];
}

export type VideoDubStage =
  | 'transcribing'
  | 'translating'
  | 'synthesizing'
  | 'lipsyncing'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface VideoDubProgress {
  stage: VideoDubStage;
  percent: number;
  message: string;
  elapsedMs: number;
}

export interface DubVideoParams {
  videoUrl: string;
  sourceAudioUrl?: string;
  targetLanguage: DubTargetLanguageId;
  transcriptOverride?: string;
  translatedScriptOverride?: string;
  voiceModel?: VoiceoverModelId;
  voicePresetId?: string;
  lipSyncModel?: Extract<AvatarLipSyncModelId, 'fal-ai/sync-lipsync/v2' | 'fal-ai/kling-video/lipsync/audio-to-video'>;
  signal?: AbortSignal;
  persistToSupabase?: boolean;
  persistFn?: (url: string) => Promise<string>;
  onProgress?: (progress: VideoDubProgress) => void;
  /** Optional dependency injection overrides for deterministic testing */
  deps?: {
    transcribeFn?: typeof transcribeAudioWithWhisper;
    translateFn?: typeof translateScriptForDubbing;
    voiceoverFn?: typeof generateVoiceoverAudio;
    lipSyncFn?: typeof generateTalkingAvatar;
  };
}

export interface DubVideoResult {
  dubbedVideoUrl: string;
  rawProviderUrl: string;
  persisted: boolean;
  requestId: string;
  sourceTranscript: string;
  translatedScript: string;
  dubbedAudioUrl: string;
  targetLanguage: DubTargetLanguageId;
  targetLanguageLabel: string;
  lipSyncModel: AvatarLipSyncModelId;
  voiceModel: VoiceoverModelId;
  totalCreditsUsed: number;
}

/**
 * Estimates exact total credits for the full dubbing pipeline:
 * Whisper (1 cr, skipped if transcriptOverride supplied) + Target TTS + LipSync (50 cr).
 */
export function estimateVideoDubCredits(opts: {
  voiceModel?: VoiceoverModelId;
  lipSyncModel?: AvatarLipSyncModelId;
  skipWhisper?: boolean;
}): number {
  const whisperCredits = opts.skipWhisper ? 0 : getFalModelCreditCost('fal-ai/whisper');
  const ttsCredits = getFalModelCreditCost(opts.voiceModel || 'fal-ai/elevenlabs/tts/multilingual-v2');
  const lipSyncCredits = getFalModelCreditCost(opts.lipSyncModel || 'fal-ai/sync-lipsync/v2');
  return whisperCredits + ttsCredits + lipSyncCredits;
}

/**
 * Translates a transcribed spoken script into the target dubbing language while preserving
 * spoken duration/cadence for clean facial lip-sync alignment.
 */
export async function translateScriptForDubbing(params: {
  sourceText: string;
  targetLanguage: DubTargetLanguageId;
  signal?: AbortSignal;
}): Promise<string> {
  const cleanSource = params.sourceText.trim();
  if (!cleanSource) {
    throw new FalAvatarError('No spoken script available to translate for dubbing.', { code: 'INVALID_INPUT' });
  }

  const langSpec = getDubLanguageSpec(params.targetLanguage);

  try {
    const res = await authFetch('/api/openrouter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        model: 'google/gemini-3.8-flash',
        max_tokens: 320,
        temperature: 0.35,
        messages: [
          {
            role: 'system',
            content:
              'You are a senior audiovisual dubbing translator. Preserve the exact meaning, energy, names, dates, and approximate spoken duration (syllable count) of the original clip so facial lip-sync aligns cleanly. Output ONLY the translated spoken script text with zero markdown, zero explanations, zero quotes, and zero emojis.',
          },
          {
            role: 'user',
            content: `${langSpec.translationGuidance}\n\nTarget language: ${langSpec.label}\nOriginal transcript:\n${cleanSource}`,
          },
        ],
      }),
    });

    syncCreditsFromResponseHeaders(res);
    if (!res.ok) {
      log.warn('[VideoDub] OpenRouter translation returned non-OK, keeping source text', { status: res.status });
      return cleanSource;
    }

    const data = (await res.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string } }>;
    } | null;
    const raw = data?.choices?.[0]?.message?.content?.trim() || '';
    const cleaned = raw
      .replace(/^["']|["']$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned.length >= 2 ? cleaned.slice(0, 1200) : cleanSource;
  } catch (err) {
    if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw new FalAvatarError('Video dubbing cancelled.', { code: 'CANCELLED' });
    }
    log.warn('[VideoDub] Translation fallback to source transcript', {
      error: err instanceof Error ? err.message : String(err),
    });
    return cleanSource;
  }
}

function throwIfCancelled(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new FalAvatarError('Video dubbing cancelled.', { code: 'CANCELLED' });
  }
}

/**
 * Executes the complete 4-stage Video Dubbing & Language Localization pipeline:
 * Whisper Transcription -> Script Translation -> Multilingual Voiceover -> Sync LipSync v2.
 */
export async function dubVideoToLanguage(params: DubVideoParams): Promise<DubVideoResult> {
  const startedAt = Date.now();
  const videoUrl = params.videoUrl?.trim() || '';
  if (!videoUrl) {
    throw new FalAvatarError('Select or upload a talking video clip to dub.', { code: 'INVALID_INPUT' });
  }

  const langSpec = getDubLanguageSpec(params.targetLanguage);
  const voiceModel: VoiceoverModelId = params.voiceModel || langSpec.defaultVoiceModel;
  const voicePresetId = params.voicePresetId || langSpec.recommendedVoicePresetId;
  const lipSyncModel: AvatarLipSyncModelId = params.lipSyncModel || 'fal-ai/sync-lipsync/v2';

  const transcribeFn = params.deps?.transcribeFn || transcribeAudioWithWhisper;
  const translateFn = params.deps?.translateFn || translateScriptForDubbing;
  const voiceoverFn = params.deps?.voiceoverFn || generateVoiceoverAudio;
  const lipSyncFn = params.deps?.lipSyncFn || generateTalkingAvatar;

  const emit = (stage: VideoDubStage, percent: number, message: string) => {
    params.onProgress?.({
      stage,
      percent: Math.max(0, Math.min(100, Math.round(percent))),
      message,
      elapsedMs: Date.now() - startedAt,
    });
  };

  throwIfCancelled(params.signal);

  // Stage 1: Transcribe via Whisper (unless user supplied explicit transcript)
  let sourceTranscript = params.transcriptOverride?.trim() || '';
  let whisperUsed = false;
  if (!sourceTranscript) {
    emit('transcribing', 8, 'Transcribing source clip with Whisper...');
    const whisperSource = params.sourceAudioUrl?.trim() || videoUrl;
    const captionTrack = await transcribeFn({
      audioUrl: whisperSource,
      onStatus: (msg) => emit('transcribing', 14, msg),
    });
    sourceTranscript = captionTrack.fullText.trim();
    whisperUsed = true;
    if (!sourceTranscript) {
      throw new FalAvatarError('Whisper could not detect clear speech in this video clip.', {
        code: 'INVALID_INPUT',
      });
    }
  }

  throwIfCancelled(params.signal);

  // Stage 2: Translate script to target language
  let translatedScript = params.translatedScriptOverride?.trim() || '';
  if (!translatedScript) {
    emit('translating', 26, `Translating script into ${langSpec.shortLabel}...`);
    translatedScript = await translateFn({
      sourceText: sourceTranscript,
      targetLanguage: langSpec.id,
      signal: params.signal,
    });
  }

  throwIfCancelled(params.signal);

  // Stage 3: Synthesize target-language voiceover
  emit('synthesizing', 40, `Synthesizing ${langSpec.shortLabel} studio voiceover...`);
  const voiceover = await voiceoverFn({
    text: translatedScript,
    model: voiceModel,
    voicePresetId,
    language: langSpec.ttsLanguageCode,
    onStatus: (msg) => emit('synthesizing', 46, msg),
  });

  throwIfCancelled(params.signal);

  // Stage 4: Lip-sync source video to dubbed audio via sync-lipsync/v2 (or Kling LipSync)
  emit('lipsyncing', 54, `Lip-syncing speaker video in ${langSpec.shortLabel}...`);
  const lipSyncRes = await lipSyncFn({
    model: lipSyncModel,
    videoUrl,
    audioUrl: voiceover.audioUrl,
    signal: params.signal,
    persistToSupabase: params.persistToSupabase,
    persistFn: params.persistFn,
    onProgress: (p) => {
      // Map lip-sync 0..100 into overall 54..99
      const mapped = Math.min(99, 54 + Math.round((p.percent / 100) * 45));
      emit('lipsyncing', mapped, p.message);
    },
  });

  emit('completed', 100, `Video dubbed into ${langSpec.shortLabel} & lip-synced.`);

  const totalCreditsUsed = estimateVideoDubCredits({
    voiceModel,
    lipSyncModel,
    skipWhisper: !whisperUsed,
  });

  return {
    dubbedVideoUrl: lipSyncRes.videoUrl,
    rawProviderUrl: lipSyncRes.rawProviderUrl,
    persisted: lipSyncRes.persisted,
    requestId: lipSyncRes.requestId,
    sourceTranscript,
    translatedScript,
    dubbedAudioUrl: voiceover.audioUrl,
    targetLanguage: langSpec.id,
    targetLanguageLabel: langSpec.label,
    lipSyncModel,
    voiceModel,
    totalCreditsUsed,
  };
}
