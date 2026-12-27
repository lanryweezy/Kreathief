/**
 * falAudioService.ts
 * AI Voiceover Studio (MiniMax Speech-02 Turbo/HD, ElevenLabs Multilingual v2 / Turbo v2.5, Kokoro)
 * + Script Auto-Generator tailored to Church, Club/Nightlife, Real Estate, and Product Reels.
 *
 * All provider calls proxy securely through `/api/fal` (and `/api/openrouter` for optional LLM script polish),
 * syncing server-side credits automatically via `syncCreditsFromResponseHeaders`.
 */

import type {
  Artboard,
  ArtboardAudioTrack,
  ArtboardCaptionTrack,
  CaptionWordChunk,
  KaraokeCaptionStyle,
  Layer,
} from '../types';
import { getFalModelCreditCost } from '../config/creditCosts';
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';
import { motionAudioEngine } from '../utils/motion/motionAudioEngine';
import { log } from '../utils/log';

export type VoiceoverModelId =
  | 'fal-ai/minimax/speech-02-turbo'
  | 'fal-ai/minimax/speech-02-hd'
  | 'fal-ai/elevenlabs/tts/multilingual-v2'
  | 'fal-ai/elevenlabs/tts/turbo-v2.5'
  | 'fal-ai/kokoro/american-english';

export type VoiceoverScriptCategory = 'church' | 'club' | 'real_estate' | 'product';

export interface VoiceoverModelOption {
  id: VoiceoverModelId;
  label: string;
  shortLabel: string;
  credits: number;
  tagline: string;
}

export interface VoiceoverVoicePreset {
  id: string;
  label: string;
  accent: string;
  tone: string;
  recommendedCategory: VoiceoverScriptCategory;
  defaultModel: VoiceoverModelId;
  minimaxVoiceId: string;
  elevenlabsVoice: string;
  kokoroVoice: string;
  language: string;
  defaultSpeed: number;
}

export interface GenerateVoiceoverParams {
  text: string;
  model: VoiceoverModelId;
  voicePresetId?: string;
  voiceOverride?: string;
  speed?: number;
  language?: string;
  onStatus?: (status: string) => void;
}

export interface GeneratedVoiceoverResult {
  audioUrl: string;
  model: VoiceoverModelId;
  voiceLabel: string;
  scriptText: string;
  creditsUsed: number;
  durationHintSec: number;
}

export const VOICEOVER_MODELS: readonly VoiceoverModelOption[] = [
  {
    id: 'fal-ai/minimax/speech-02-turbo',
    label: 'MiniMax Speech-02 Turbo',
    shortLabel: 'MiniMax Turbo',
    credits: getFalModelCreditCost('fal-ai/minimax/speech-02-turbo'),
    tagline: 'Fast expressive voices, best value',
  },
  {
    id: 'fal-ai/elevenlabs/tts/multilingual-v2',
    label: 'ElevenLabs Multilingual v2',
    shortLabel: 'ElevenLabs Multi',
    credits: getFalModelCreditCost('fal-ai/elevenlabs/tts/multilingual-v2'),
    tagline: 'Flagship natural accents & African/global delivery',
  },
  {
    id: 'fal-ai/elevenlabs/tts/turbo-v2.5',
    label: 'ElevenLabs Turbo v2.5',
    shortLabel: 'ElevenLabs Turbo',
    credits: getFalModelCreditCost('fal-ai/elevenlabs/tts/turbo-v2.5'),
    tagline: 'Low-latency flagship narration',
  },
  {
    id: 'fal-ai/kokoro/american-english',
    label: 'Kokoro English Fast',
    shortLabel: 'Kokoro Fast',
    credits: getFalModelCreditCost('fal-ai/kokoro/american-english'),
    tagline: 'Crisp studio English, instant turnaround',
  },
  {
    id: 'fal-ai/minimax/speech-02-hd',
    label: 'MiniMax Speech-02 HD',
    shortLabel: 'MiniMax HD',
    credits: getFalModelCreditCost('fal-ai/minimax/speech-02-hd'),
    tagline: 'Studio broadcast fidelity',
  },
] as const;

export const VOICEOVER_VOICE_PRESETS: readonly VoiceoverVoicePreset[] = [
  {
    id: 'church-authority',
    label: 'Pastor / Broadcast Baritone',
    accent: 'Warm Pan-African / Deep English',
    tone: 'Reverent, authoritative, inspiring',
    recommendedCategory: 'church',
    defaultModel: 'fal-ai/minimax/speech-02-turbo',
    minimaxVoiceId: 'Deep_Voice_Man',
    elevenlabsVoice: 'George',
    kokoroVoice: 'am_adam',
    language: 'en',
    defaultSpeed: 0.96,
  },
  {
    id: 'club-hype',
    label: 'Detty December Hype MC',
    accent: 'High-Energy Global / Afro-Urban',
    tone: 'Punchy, fast, nightlife hype',
    recommendedCategory: 'club',
    defaultModel: 'fal-ai/minimax/speech-02-turbo',
    minimaxVoiceId: 'Casual_Guy',
    elevenlabsVoice: 'Callum',
    kokoroVoice: 'am_michael',
    language: 'en',
    defaultSpeed: 1.08,
  },
  {
    id: 'luxury-executive',
    label: 'Luxury Estate Presenter',
    accent: 'Polished British / Global Executive',
    tone: 'Sophisticated, confident, cinematic',
    recommendedCategory: 'real_estate',
    defaultModel: 'fal-ai/elevenlabs/tts/multilingual-v2',
    minimaxVoiceId: 'Calm_Woman',
    elevenlabsVoice: 'Aria',
    kokoroVoice: 'bf_emma',
    language: 'en',
    defaultSpeed: 0.98,
  },
  {
    id: 'promo-commercial',
    label: 'Bright Commercial Announcer',
    accent: 'Crisp American / Studio Commercial',
    tone: 'Upbeat, crisp, conversion-focused',
    recommendedCategory: 'product',
    defaultModel: 'fal-ai/kokoro/american-english',
    minimaxVoiceId: 'Lively_Girl',
    elevenlabsVoice: 'Rachel',
    kokoroVoice: 'af_heart',
    language: 'en',
    defaultSpeed: 1.05,
  },
  {
    id: 'warm-storyteller',
    label: 'Warm Female Host',
    accent: 'Natural Multilingual / Friendly',
    tone: 'Welcoming, clear, conversational',
    recommendedCategory: 'church',
    defaultModel: 'fal-ai/elevenlabs/tts/turbo-v2.5',
    minimaxVoiceId: 'Friendly_Person',
    elevenlabsVoice: 'Sarah',
    kokoroVoice: 'af_bella',
    language: 'en',
    defaultSpeed: 1.0,
  },
  {
    id: 'cinematic-trailer',
    label: 'Cinematic Trailer Voice',
    accent: 'Deep Studio Bass',
    tone: 'Dramatic, epic, high-impact',
    recommendedCategory: 'product',
    defaultModel: 'fal-ai/minimax/speech-02-hd',
    minimaxVoiceId: 'Patient_Man',
    elevenlabsVoice: 'Daniel',
    kokoroVoice: 'bm_george',
    language: 'en',
    defaultSpeed: 0.94,
  },
] as const;

export const VOICEOVER_SCRIPT_CATEGORIES: ReadonlyArray<{
  id: VoiceoverScriptCategory;
  label: string;
}> = [
  { id: 'church', label: 'Church' },
  { id: 'club', label: 'Club / DJ' },
  { id: 'real_estate', label: 'Real Estate' },
  { id: 'product', label: 'Product' },
];

export function getVoicePresetById(id?: string): VoiceoverVoicePreset {
  return VOICEOVER_VOICE_PRESETS.find((v) => v.id === id) || VOICEOVER_VOICE_PRESETS[0];
}

export function estimateVoiceoverDurationSec(text: string, speed = 1): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) {
    return 0;
  }
  const safeSpeed = Math.max(0.5, Math.min(2, speed || 1));
  // Average broadcast voiceover pace is ~2.5 words per second at 1.0x
  const seconds = words / (2.5 * safeSpeed);
  return Number(Math.max(1.5, Math.min(60, seconds)).toFixed(1));
}

/**
 * Extracts visible text snippets from an artboard sorted by visual prominence (fontSize descending)
 * so auto-generated voiceover scripts read the user's real headline, date, venue, or price.
 */
export function extractArtboardTextHighlights(artboard?: Artboard | null): string[] {
  if (!artboard || !Array.isArray(artboard.layers)) {
    return [];
  }
  const textLayers = artboard.layers
    .filter((l): l is Extract<Layer, { type: 'text' }> => l.type === 'text' && l.visible !== false)
    .map((l) => ({
      text: String(l.text || '')
        .replace(/\s+/g, ' ')
        .trim(),
      fontSize: Number(l.fontSize || 24),
    }))
    .filter((item) => item.text.length >= 2 && item.text.length <= 140)
    .sort((a, b) => b.fontSize - a.fontSize);

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const item of textLayers) {
    const key = item.text.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item.text);
    }
    if (unique.length >= 6) {
      break;
    }
  }
  return unique;
}

/**
 * Deterministic instant script builder for Church, Club, Real Estate, and Product Reels.
 * Uses real copy from the active artboard when available, or crisp studio defaults.
 */
export function buildVoiceoverScriptFromArtboard(
  category: VoiceoverScriptCategory,
  artboardTexts: string[] = [],
  targetDurationSec = 8
): string {
  const headline = artboardTexts[0] || '';
  const detailA = artboardTexts[1] || '';
  const detailB = artboardTexts[2] || '';
  const isShort = targetDurationSec <= 6;

  switch (category) {
    case 'church': {
      const title = headline || 'Night of Fire and Miracles';
      const sub = detailA || 'This Friday at 9 PM';
      const cta = detailB || 'Invite your family and come expectant for a supernatural encounter.';
      return isShort
        ? `Get ready for ${title}. ${sub}. Come expectant and do not miss this move of God.`
        : `Step into a life-changing atmosphere at ${title}. Happening ${sub}. ${cta} Save your seat today.`;
    }
    case 'club': {
      const title = headline || 'Lagos Shutdown Weekend';
      const sub = detailA || 'Live DJs, VIP tables, and nonstop energy all night';
      const cta = detailB || 'Lock in your table now before doors close.';
      return isShort
        ? `Lagos, are you ready? ${title} is taking over! ${cta}`
        : `Turn up the night at ${title}! ${sub}. Pull up with your crew — ${cta}`;
    }
    case 'real_estate': {
      const title = headline || 'Luxury Waterfront Residences';
      const sub = detailA || 'Modern architecture, 24/7 security, and high rental yield';
      const cta = detailB || 'Schedule your private inspection today.';
      return isShort
        ? `Discover ${title}. ${sub}. ${cta}`
        : `Step inside ${title}. Featuring ${sub}. Limited residences available — ${cta}`;
    }
    case 'product':
    default: {
      const title = headline || 'The New Limited Drop';
      const sub = detailA || 'Crafted for standout style and everyday performance';
      const cta = detailB || 'Tap the link and order yours today.';
      return isShort ? `Meet ${title}. ${sub}. ${cta}` : `Built to stand out: ${title}. ${sub}. Limited stock — ${cta}`;
    }
  }
}

/**
 * Generates a natural Reel voiceover script using the active artboard's text layers.
 * Calls `/api/openrouter` for punchy broadcast copy when available, with instant deterministic fallback.
 */
export async function generateVoiceoverScript(opts: {
  category: VoiceoverScriptCategory;
  artboard?: Artboard | null;
  targetDurationSec?: number;
  useAiPolish?: boolean;
}): Promise<string> {
  const targetSec = Math.max(4, Math.min(30, opts.targetDurationSec || 8));
  const highlights = extractArtboardTextHighlights(opts.artboard);
  const fallback = buildVoiceoverScriptFromArtboard(opts.category, highlights, targetSec);

  if (opts.useAiPolish === false) {
    return fallback;
  }

  try {
    const wordBudget = Math.max(12, Math.min(55, Math.round(targetSec * 2.4)));
    const contextText =
      highlights.length > 0 ? `Poster text on canvas: ${highlights.join(' | ')}` : `Category: ${opts.category}`;
    const res = await authFetch('/api/openrouter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        max_tokens: 160,
        temperature: 0.75,
        messages: [
          {
            role: 'system',
            content:
              'You are a top commercial voiceover scriptwriter for short-form Reels and WhatsApp Status videos. Output ONLY the spoken script text with zero stage directions, zero quotes, zero markdown, and zero emojis. Never use AI buzzword cliches ("Elevate", "Unleash", "Unlock", "Seamless", "Game-changer", "Experience the future", "Next-level").',
          },
          {
            role: 'user',
            content: `Write a punchy ${targetSec}-second (~${wordBudget} words) ${opts.category.replace('_', ' ')} voiceover script. ${contextText}. Keep it natural to read aloud with a strong opening hook and clear call to action.`,
          },
        ],
      }),
    });
    syncCreditsFromResponseHeaders(res);
    if (!res.ok) {
      return fallback;
    }
    const data = (await res.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string } }>;
    } | null;
    const raw = data?.choices?.[0]?.message?.content?.trim() || '';
    const cleaned = raw
      .replace(/^["']|["']$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned.length >= 12 ? cleaned.slice(0, 600) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Builds the exact model-specific sanitized payload accepted by `/api/fal`.
 */
export function buildFalTtsPayload(params: GenerateVoiceoverParams): Record<string, unknown> {
  const cleanText = params.text.trim().slice(0, 4000);
  const preset = getVoicePresetById(params.voicePresetId);
  const speed = Number(Math.max(0.5, Math.min(2.0, params.speed ?? preset.defaultSpeed)).toFixed(2));
  const language = (params.language || preset.language || 'en').trim().slice(0, 16);

  if (params.model === 'fal-ai/kokoro/american-english') {
    return {
      prompt: cleanText,
      voice: params.voiceOverride || preset.kokoroVoice,
      speed,
    };
  }

  if (params.model === 'fal-ai/elevenlabs/tts/multilingual-v2' || params.model === 'fal-ai/elevenlabs/tts/turbo-v2.5') {
    return {
      text: cleanText,
      voice: params.voiceOverride || preset.elevenlabsVoice,
      speed,
      language,
    };
  }

  // MiniMax Speech-02 Turbo / HD
  return {
    text: cleanText,
    voice_id: params.voiceOverride || preset.minimaxVoiceId,
    speed,
  };
}

export function extractAudioUrlFromFalResponse(data: unknown): string | null {
  if (!data || typeof data !== 'object') {
    return null;
  }
  const obj = data as Record<string, unknown>;
  const audioObj = obj.audio as Record<string, unknown> | undefined;
  const outputObj = obj.output as Record<string, unknown> | undefined;
  const outputAudioObj = outputObj?.audio as Record<string, unknown> | undefined;

  const candidates = [audioObj?.url, obj.audio_url, obj.url, outputAudioObj?.url, outputObj?.audio_url, outputObj?.url];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      return c.trim();
    }
  }
  return null;
}

async function pollFalAudioQueue(
  queueModel: VoiceoverModelId,
  body: Record<string, unknown>,
  onStatus?: (status: string) => void
): Promise<string> {
  onStatus?.('Submitting voiceover job...');
  const submitRes = await authFetch('/api/fal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'queue_submit', queueModel, body }),
  });
  syncCreditsFromResponseHeaders(submitRes);

  const submitData = (await submitRes.json().catch(() => ({}))) as Record<string, unknown>;
  if (!submitRes.ok) {
    const errMsg =
      typeof submitData.error === 'string' ? submitData.error : `Voiceover generation failed (${submitRes.status})`;
    throw new Error(errMsg);
  }

  const immediateUrl = extractAudioUrlFromFalResponse(submitData);
  if (immediateUrl) {
    return immediateUrl;
  }

  const requestId = typeof submitData.request_id === 'string' ? submitData.request_id : '';
  const jobOwnerToken = typeof submitData.jobOwnerToken === 'string' ? submitData.jobOwnerToken : undefined;
  if (!requestId) {
    throw new Error('Voiceover queue did not return a request_id');
  }

  const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  const pollIntervalMs = isTest ? 10 : 1500;
  const maxPolls = 40;

  for (let i = 0; i < maxPolls; i++) {
    await new Promise((r) => setTimeout(r, pollIntervalMs));
    const statusRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'queue_status', queueModel, requestId, jobOwnerToken }),
    });
    if (!statusRes.ok) {
      continue;
    }
    const statusData = (await statusRes.json().catch(() => ({}))) as Record<string, unknown>;
    const st = String(statusData.status || '').toUpperCase();
    if (st === 'IN_QUEUE') {
      onStatus?.('Queued for voice synthesis...');
    } else if (st === 'IN_PROGRESS') {
      onStatus?.('Synthesizing studio voiceover...');
    } else if (st === 'COMPLETED') {
      onStatus?.('Downloading voiceover audio...');
      const resultRes = await authFetch('/api/fal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'queue_result', queueModel, requestId, jobOwnerToken }),
      });
      syncCreditsFromResponseHeaders(resultRes);
      const resultData = (await resultRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!resultRes.ok) {
        const refunded = Number(resultData.creditsRefunded || 0);
        throw new Error(
          refunded > 0
            ? `Voiceover synthesis failed (${refunded} credits refunded).`
            : `Failed to fetch voiceover result (${resultRes.status})`
        );
      }
      const audioUrl = extractAudioUrlFromFalResponse(resultData);
      if (!audioUrl) {
        throw new Error('Voiceover finished without an audio URL');
      }
      return audioUrl;
    } else if (st === 'FAILED' || st === 'CANCELLED' || st === 'ERROR') {
      const refunded = Number(statusData.creditsRefunded || 0);
      throw new Error(
        refunded > 0
          ? `Voiceover generation failed (${refunded} credits automatically refunded).`
          : 'Voiceover generation failed on GPU worker.'
      );
    }
  }

  throw new Error('Voiceover synthesis timed out. Please try again.');
}

/**
 * Generates an AI voiceover via `/api/fal` (sync first for instant turnaround, queue fallback if needed).
 */
export async function generateVoiceoverAudio(params: GenerateVoiceoverParams): Promise<GeneratedVoiceoverResult> {
  const cleanText = params.text.trim();
  if (!cleanText) {
    throw new Error('Please enter or generate a voiceover script first.');
  }

  const preset = getVoicePresetById(params.voicePresetId);
  const payload = buildFalTtsPayload(params);
  const creditsUsed = getFalModelCreditCost(params.model);
  const syncEndpoint = `https://fal.run/${params.model}`;

  params.onStatus?.(`Synthesizing voice with ${preset.label}...`);

  let audioUrl: string | null = null;

  try {
    const syncRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: syncEndpoint, body: payload }),
    });
    syncCreditsFromResponseHeaders(syncRes);

    if (syncRes.ok) {
      const data = await syncRes.json().catch(() => ({}));
      audioUrl = extractAudioUrlFromFalResponse(data);
    } else if (syncRes.status === 401 || syncRes.status === 402 || syncRes.status === 403 || syncRes.status === 400) {
      const errData = (await syncRes.json().catch(() => ({}))) as Record<string, unknown>;
      const msg =
        typeof errData.error === 'string'
          ? errData.error
          : syncRes.status === 402
            ? `Insufficient AI credits (${creditsUsed} cr required).`
            : `Voiceover request rejected (${syncRes.status}).`;
      throw new Error(msg);
    } else {
      log.warn('[FalAudio] Sync TTS non-OK, falling back to async queue', {
        model: params.model,
        status: syncRes.status,
      });
    }
  } catch (err) {
    // Re-throw deterministic client/auth/credit errors immediately without double-charging on queue fallback
    const msg = err instanceof Error ? err.message : String(err);
    if (/Insufficient|Authentication|rejected|script|401|402|403/i.test(msg)) {
      throw err;
    }
    log.warn('[FalAudio] Sync TTS request failed, falling back to async queue', {
      model: params.model,
      error: msg,
    });
  }

  if (!audioUrl) {
    audioUrl = await pollFalAudioQueue(params.model, payload, params.onStatus);
  }

  return {
    audioUrl,
    model: params.model,
    voiceLabel: preset.label,
    scriptText: cleanText,
    creditsUsed,
    durationHintSec: estimateVoiceoverDurationSec(cleanText, params.speed ?? preset.defaultSpeed),
  };
}

/**
 * Generates AI voiceover audio AND decodes it into an `ArtboardAudioTrack` with waveform peaks
 * ready to attach directly to `MotionTimelineBar` and `videoExportService`.
 */
export async function generateVoiceoverTrack(params: GenerateVoiceoverParams): Promise<{
  track: ArtboardAudioTrack;
  result: GeneratedVoiceoverResult;
}> {
  const result = await generateVoiceoverAudio(params);
  params.onStatus?.('Analyzing voiceover waveform...');

  const track = await motionAudioEngine.decodeAndAnalyzeUrl(
    result.audioUrl,
    {
      name: `VO: ${result.voiceLabel}`,
      kind: 'voiceover',
      scriptText: result.scriptText,
      voiceLabel: result.voiceLabel,
      providerModel: result.model,
      durationFallbackSec: result.durationHintSec,
      volume: 1.0,
      fadeIn: 0.05,
      fadeOut: 0.15,
    },
    96
  );

  return { track, result };
}

export interface TranscribeWhisperParams {
  audioUrl: string;
  language?: string;
  style?: KaraokeCaptionStyle;
  wordsPerLine?: number;
  fallbackScript?: string;
  fallbackDurationSec?: number;
  onStatus?: (status: string) => void;
}

/**
 * Converts a local browser `blob:` URL into a base64 `data:audio/...` URI so
 * `/api/fal` (which SSRF-validates remote URLs and allows <=15MB audio data URIs)
 * can transcribe locally uploaded MP3/WAV soundtracks with fal-ai/whisper.
 */
async function resolveAudioUrlForFal(rawUrl: string): Promise<string> {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('blob:')) {
    return trimmed;
  }
  const res = await fetch(trimmed);
  if (!res.ok) {
    throw new Error('Could not read local audio blob for Whisper transcription.');
  }
  const blob = await res.blob();
  if (blob.size > 11 * 1024 * 1024) {
    throw new Error('Local audio file exceeds 11MB limit for direct Whisper transcription.');
  }
  const mime = blob.type && blob.type.startsWith('audio/') ? blob.type : 'audio/mpeg';
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const base64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(buf).toString('base64');
  return `data:${mime};base64,${base64}`;
}

/**
 * Parses fal-ai/whisper response (`chunks` with `timestamp: [start, end]` or `words` array)
 * into clean, strictly monotonic word-level `CaptionWordChunk[]`.
 */
export function parseWhisperWordChunks(
  data: unknown,
  fallbackDurationSec = 6
): {
  fullText: string;
  words: CaptionWordChunk[];
} {
  if (!data || typeof data !== 'object') {
    return { fullText: '', words: [] };
  }
  const obj = data as Record<string, unknown>;
  const fullText = typeof obj.text === 'string' ? obj.text.trim() : '';
  const rawList = Array.isArray(obj.chunks) ? obj.chunks : Array.isArray(obj.words) ? obj.words : [];

  const parsed: CaptionWordChunk[] = [];
  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') {
      continue;
    }
    const rawWord = String(item.text ?? item.word ?? '').trim();
    if (!rawWord) {
      continue;
    }
    let start = 0;
    let end = 0;
    if (Array.isArray(item.timestamp)) {
      start = Number(item.timestamp[0]);
      const rawEnd = item.timestamp[1];
      end = rawEnd === null || rawEnd === undefined ? NaN : Number(rawEnd);
    } else {
      start = Number(item.start ?? item.start_time ?? 0);
      end = Number(item.end ?? item.end_time ?? NaN);
    }
    if (!Number.isFinite(start) || start < 0) {
      start = parsed.length > 0 ? parsed[parsed.length - 1].end : 0;
    }
    if (!Number.isFinite(end) || end <= start) {
      end = start + 0.32;
    }
    // Split multi-word chunks evenly if Whisper returned a short phrase chunk
    const tokens = rawWord.split(/\s+/).filter(Boolean);
    if (tokens.length === 1) {
      parsed.push({
        text: tokens[0],
        start: Number(start.toFixed(3)),
        end: Number(end.toFixed(3)),
      });
    } else {
      const span = Math.max(0.15, end - start);
      const step = span / tokens.length;
      for (let t = 0; t < tokens.length; t++) {
        parsed.push({
          text: tokens[t],
          start: Number((start + t * step).toFixed(3)),
          end: Number((start + (t + 1) * step).toFixed(3)),
        });
      }
    }
  }

  // Clamp monotonic continuity so no word ends before it starts
  for (let i = 0; i < parsed.length; i++) {
    const prev = parsed[i - 1];
    if (prev && parsed[i].start < prev.start) {
      parsed[i].start = prev.end;
    }
    if (parsed[i].end <= parsed[i].start + 0.04) {
      parsed[i].end = Number((parsed[i].start + 0.24).toFixed(3));
    }
  }

  if (parsed.length === 0 && fullText) {
    return {
      fullText,
      words: buildTimedWordsFromScript(fullText, fallbackDurationSec),
    };
  }

  const resolvedFull = fullText || parsed.map((w) => w.text).join(' ');
  return { fullText: resolvedFull, words: parsed };
}

/**
 * Deterministic word-timing generator from a script + duration (weighted by character length
 * so longer words hold slightly longer on screen). Useful both as fallback and for instant preview.
 */
export function buildTimedWordsFromScript(scriptText: string, durationSec = 6): CaptionWordChunk[] {
  const words = scriptText.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  const safeDur = Math.max(1.5, durationSec || 6);
  const weights = words.map((w) => Math.max(2, w.replace(/[^a-zA-Z0-9]/g, '').length + 1));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const leadIn = Math.min(0.15, safeDur * 0.03);
  const usableDur = Math.max(1, safeDur - leadIn - 0.1);

  let cursor = leadIn;
  return words.map((word, idx) => {
    const slice = (weights[idx] / totalWeight) * usableDur;
    const start = Number(cursor.toFixed(3));
    const end = Number((cursor + Math.max(0.12, slice)).toFixed(3));
    cursor = end;
    return { text: word, start, end };
  });
}

async function pollWhisperQueue(body: Record<string, unknown>, onStatus?: (status: string) => void): Promise<unknown> {
  const queueModel = 'fal-ai/whisper';
  onStatus?.('Submitting Whisper caption job...');
  const submitRes = await authFetch('/api/fal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'queue_submit', queueModel, body }),
  });
  syncCreditsFromResponseHeaders(submitRes);

  const submitData = (await submitRes.json().catch(() => ({}))) as Record<string, unknown>;
  if (!submitRes.ok) {
    const errMsg =
      typeof submitData.error === 'string' ? submitData.error : `Whisper transcription failed (${submitRes.status})`;
    throw new Error(errMsg);
  }

  if (Array.isArray(submitData.chunks) || typeof submitData.text === 'string') {
    return submitData;
  }

  const requestId = typeof submitData.request_id === 'string' ? submitData.request_id : '';
  const jobOwnerToken = typeof submitData.jobOwnerToken === 'string' ? submitData.jobOwnerToken : undefined;
  if (!requestId) {
    throw new Error('Whisper queue did not return a request_id');
  }

  const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
  const pollIntervalMs = isTest ? 10 : 1200;

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, pollIntervalMs));
    const statusRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'queue_status', queueModel, requestId, jobOwnerToken }),
    });
    if (!statusRes.ok) {
      continue;
    }
    const statusData = (await statusRes.json().catch(() => ({}))) as Record<string, unknown>;
    const st = String(statusData.status || '').toUpperCase();
    if (st === 'IN_QUEUE') {
      onStatus?.('Queued for Whisper transcription...');
    } else if (st === 'IN_PROGRESS') {
      onStatus?.('Aligning word-level timestamps...');
    } else if (st === 'COMPLETED') {
      const resultRes = await authFetch('/api/fal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'queue_result', queueModel, requestId, jobOwnerToken }),
      });
      syncCreditsFromResponseHeaders(resultRes);
      const resultData = (await resultRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!resultRes.ok) {
        throw new Error(`Failed to fetch Whisper captions (${resultRes.status})`);
      }
      return resultData;
    } else if (st === 'FAILED' || st === 'CANCELLED' || st === 'ERROR') {
      const refunded = Number(statusData.creditsRefunded || 0);
      throw new Error(
        refunded > 0
          ? `Whisper transcription failed (${refunded} credit refunded).`
          : 'Whisper transcription failed on worker.'
      );
    }
  }
  throw new Error('Whisper transcription timed out.');
}

/**
 * Transcribes any remote HTTPS or local blob audio track via `fal-ai/whisper` (`chunk_level: 'word'`)
 * and returns a CapCut-style word-timestamped `ArtboardCaptionTrack`.
 */
export async function transcribeAudioWithWhisper(params: TranscribeWhisperParams): Promise<ArtboardCaptionTrack> {
  if (!params.audioUrl || !params.audioUrl.trim()) {
    throw new Error('Attach a voiceover or audio track first before generating captions.');
  }

  params.onStatus?.('Preparing audio for Whisper word-level alignment...');
  const resolvedAudioUrl = await resolveAudioUrlForFal(params.audioUrl);
  const body: Record<string, unknown> = {
    audio_url: resolvedAudioUrl,
    chunk_level: 'word',
    task: 'transcribe',
    ...(params.language ? { language: params.language } : {}),
  };

  params.onStatus?.('Transcribing word timestamps with Whisper...');
  let rawData: unknown = null;

  try {
    const syncRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: 'https://fal.run/fal-ai/whisper', body }),
    });
    syncCreditsFromResponseHeaders(syncRes);

    if (syncRes.ok) {
      rawData = await syncRes.json().catch(() => null);
    } else if (syncRes.status === 400 || syncRes.status === 401 || syncRes.status === 402 || syncRes.status === 403) {
      const errData = (await syncRes.json().catch(() => ({}))) as Record<string, unknown>;
      const msg =
        typeof errData.error === 'string'
          ? errData.error
          : syncRes.status === 402
            ? 'Insufficient AI credits (1 cr required for Whisper captions).'
            : `Whisper request rejected (${syncRes.status}).`;
      throw new Error(msg);
    } else {
      log.warn('[FalAudio] Sync Whisper non-OK, falling back to queue', { status: syncRes.status });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/Insufficient|Authentication|rejected|11MB|400|401|402|403/i.test(msg)) {
      throw err;
    }
    log.warn('[FalAudio] Sync Whisper failed, falling back to queue', { error: msg });
  }

  if (!rawData) {
    rawData = await pollWhisperQueue(body, params.onStatus);
  }

  const parsed = parseWhisperWordChunks(rawData, params.fallbackDurationSec || 6);
  const finalWords =
    parsed.words.length > 0
      ? parsed.words
      : params.fallbackScript
        ? buildTimedWordsFromScript(params.fallbackScript, params.fallbackDurationSec || 6)
        : [];
  const finalFullText = parsed.fullText || params.fallbackScript || '';

  if (finalWords.length === 0) {
    throw new Error('No speech detected in the audio track.');
  }

  return {
    id: `captions-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    language: params.language || 'en',
    fullText: finalFullText,
    words: finalWords,
    style: params.style || 'capcut-pop',
    enabled: true,
    positionY: 0.74,
    fontSize: 58,
    wordsPerLine: params.wordsPerLine || 4,
    highlightColor: '#FFD700',
    textColor: '#FFFFFF',
    uppercase: true,
    sourceAudioUrl: params.audioUrl,
  };
}
