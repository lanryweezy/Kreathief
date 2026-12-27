/**
 * Pre-Action AI Credit Cost Registry
 *
 * Mirrors server-side metering rules in `api/_credits.ts`, `api/openrouter.ts`,
 * and `api/fal.ts` so every AI/export CTA displays an honest credit badge and
 * paid-plan requirement before the user commits an action.
 */

export const PAID_PLAN_CREDIT_THRESHOLD = 50;

export type VideoResolutionTier = '480p' | '720p' | '1080p';

export const AI_CREDIT_COSTS = {
  agentChatEdit: 1,
  generateFast: 1,
  generatePro: 3,
  generateMultiLayer: 3,
  magicExpand: 1,
  explodeFull: 3,
  explodeRgbaOnly: 3,
  explodeTextOnly: 1,
  // Legacy / budget local-or-basic reel
  videoReelAi: 5,
  videoReelLocal: 0,
  multiplyCampaign: 1,
  translateCopy: 1,
  exportPsd: 0,

  // Multimodal fal.ai tiers (All-in-One Kreathief Studio)
  whisperCaptions: 1,
  voiceoverFast: 2, // MiniMax Speech-02 / Kokoro
  voiceoverElevenLabs: 6, // ElevenLabs Multilingual v2 / Turbo v2.5
  musicGeneration: 5, // Stable Audio 2.5
  videoSfx: 5, // MMAudio v2
  imageTo3dMesh: 10, // Trellis / Hunyuan3D v2
  videoUpscale: 15, // Fal Video Upscaler

  // Value Long-Shot & Draft Video Tiers (African/Global Creator Unit Economics)
  // Happy Wan on fal.ai: $0.05/s (480p), $0.10/s (720p), $0.20/s (1080p)
  videoHappyWan480p: 8,
  videoHappyWan720p: 16,
  videoHappyWan1080p: 32,
  // Magi 2 (Sand AI) on fal.ai: $0.10/s (1080p + synchronized native audio)
  videoMagi2Audio: 18,
  // Zero-credit local patch / B&W storyboard helpers
  videoFramePatchLocal: 0,
  storyboardBwDraft: 1,

  // High-cost Frontier Video & Talking Avatars (Paid Plan Required at 1080p: 50-80 cr)
  videoSeedancePro: 50, // Seedance v1 Pro / Kling v2.1 Pro I2V
  videoLipSync: 50, // Kling LipSync / Sync LipSync v2
  videoVeo3Fast: 55, // Google Veo 3 Fast
  videoKlingV3Pro: 65, // Kling v3 Pro I2V / Kling O1 V2V Edit
  talkingAvatar: 65, // ByteDance OmniHuman Talking Presenter
  videoVeo3Pro: 80, // Google Veo 3 / Veo 3.1 I2V (cinema + native audio)
} as const;

export function getVideoResolutionMultiplier(resolution?: string): number {
  const r = String(resolution || '')
    .trim()
    .toLowerCase();
  if (r === '480p' || r === 'draft') {
    return 0.4;
  }
  if (r === '720p' || r === 'standard') {
    return 0.7;
  }
  return 1;
}

export function getOpenRouterVideoCreditCost(
  model?: string,
  resolution?: string,
  task?: 'generate' | 'edit' | 'extend' | 'upscale'
): number {
  const lower = String(model || '').toLowerCase();
  const r = String(resolution || '720p')
    .trim()
    .toLowerCase();
  if (task === 'upscale' || lower.includes('video-upscale')) {
    return 10;
  }
  if (lower.includes('flux-video-edit')) {
    return 6;
  }
  if (lower.includes('aleph-2')) {
    return 28;
  }
  if (lower.includes('grok-imagine-video-1.5-lite') || lower.includes('seedance-2.0-mini')) {
    if (r === '480p' || r === 'draft') {
      return 4;
    }
    if (r === '720p' || r === 'standard') {
      return 6;
    }
    return 14;
  }
  if (lower.includes('happywan-prime') || lower.includes('wan-3.0-prime')) {
    if (r === '480p' || r === 'draft') {
      return 12;
    }
    if (r === '720p' || r === 'standard') {
      return 20;
    }
    return 36;
  }
  if (lower.includes('happywan') || lower.includes('wan-3.0') || lower.includes('happyhorse')) {
    if (r === '480p' || r === 'draft') {
      return 8;
    }
    if (r === '720p' || r === 'standard') {
      return 14;
    }
    return 24;
  }
  if (lower.includes('muse-video-2') || lower.includes('seedance-2.5-flash') || lower.includes('seedance-2.0-fast')) {
    return r === '480p' || r === 'draft' ? 8 : 12;
  }
  if (lower.includes('seedance-2.6-flash') || lower.includes('grok-imagine-video')) {
    return r === '1080p' ? 20 : 12;
  }
  if (lower.includes('veo-3.1-lite') || lower.includes('veo-3.1-fast') || lower.includes('gemini-omni')) {
    if (r === '4k') {
      return 42;
    }
    return r === '1080p' ? 26 : 18;
  }
  if (lower.includes('veo-3.1') || lower.includes('seedance-2.6') || lower.includes('flux-3')) {
    return r === '4k' ? 48 : 36;
  }
  return 12;
}

export function getFalModelCreditCost(modelOrEndpoint?: string, resolution?: string): number {
  if (!modelOrEndpoint) {
    return 1;
  }
  const lower = modelOrEndpoint.toLowerCase();

  // 1. Word-Level Auto-Captions (STT): 1 cr
  if (/(?:^|\/)whisper(?:\b|$)/.test(lower)) {
    return AI_CREDIT_COSTS.whisperCaptions;
  }

  // 2. Speech / AI Voiceover (TTS): 2 cr MiniMax/Kokoro, 6 cr ElevenLabs
  if (/elevenlabs\/tts/.test(lower)) {
    return AI_CREDIT_COSTS.voiceoverElevenLabs;
  }
  if (/minimax\/speech|kokoro\//.test(lower)) {
    return AI_CREDIT_COSTS.voiceoverFast;
  }

  // 3. Music & Video-to-SFX: 5 cr
  if (/stable-audio|mmaudio/.test(lower)) {
    return AI_CREDIT_COSTS.musicGeneration;
  }

  // 4. Image-to-3D Mesh: 10 cr
  if (/(?:^|\/)(?:trellis|hunyuan3d)(?:\/|$)/.test(lower)) {
    return AI_CREDIT_COSTS.imageTo3dMesh;
  }

  // 5. Video Upscaler: 15 cr
  if (/video-upscaler/.test(lower)) {
    return AI_CREDIT_COSTS.videoUpscale;
  }

  // 6. Talking Avatars & Lip-Sync (Paid Plan): 50-65 cr
  if (/omnihuman/.test(lower)) {
    return AI_CREDIT_COSTS.talkingAvatar;
  }
  if (/lipsync|sync-lipsync/.test(lower)) {
    return AI_CREDIT_COSTS.videoLipSync;
  }

  // 7. Value Long-Shot & Draft Video Models (Happy Wan & Magi 2)
  if (/happy[-/]wan/.test(lower)) {
    const r = String(resolution || '1080p').toLowerCase();
    if (r === '480p' || r === 'draft') {
      return AI_CREDIT_COSTS.videoHappyWan480p;
    }
    if (r === '720p' || r === 'standard') {
      return AI_CREDIT_COSTS.videoHappyWan720p;
    }
    return AI_CREDIT_COSTS.videoHappyWan1080p;
  }
  if (/magi[-/]2/.test(lower)) {
    const r = String(resolution || '1080p').toLowerCase();
    return r === '480p' || r === 'draft' ? 10 : AI_CREDIT_COSTS.videoMagi2Audio;
  }

  // 8. Frontier Cinema Video (480p Draft = 0.4x, 720p = 0.7x, 1080p Final = 1x)
  const mult = getVideoResolutionMultiplier(resolution);
  if (/veo3\.1|veo3(?![-/]fast)/.test(lower)) {
    return Math.max(8, Math.round(AI_CREDIT_COSTS.videoVeo3Pro * mult));
  }
  if (/kling-video\/(?:v3|o1)/.test(lower)) {
    return Math.max(8, Math.round(AI_CREDIT_COSTS.videoKlingV3Pro * mult));
  }
  if (/veo3\/fast/.test(lower)) {
    return Math.max(8, Math.round(AI_CREDIT_COSTS.videoVeo3Fast * mult));
  }
  if (/seedance|kling-video\/v2\.1/.test(lower)) {
    return Math.max(8, Math.round(AI_CREDIT_COSTS.videoSeedancePro * mult));
  }

  // 8. Legacy / budget video models: 5 cr
  if (/kling|luma[-/]dream|minimax\/video|wan-t2v|video/.test(lower)) {
    return AI_CREDIT_COSTS.videoReelAi;
  }

  // 9. Multi-layer & flagship image models: 3 cr
  if (
    /qwen-image-layered|nano-banana-3\/(?:layer-decomposition|svg-layering)|flux-pro|gpt-image-2|recraft\/v4|seedream\/v5/.test(
      lower
    )
  ) {
    return AI_CREDIT_COSTS.generatePro;
  }

  // 10. Mid-tier image & upscalers: 2 cr
  if (
    /flux-2-pro|flux-3-image|nano-banana-3|nano-banana-pro|ideogram\/v[34]|clarity-upscaler|creative-upscaler/.test(
      lower
    )
  ) {
    return 2;
  }

  return 1;
}

export function requiresPaidPlanForModel(modelOrEndpoint?: string, resolution?: string): boolean {
  return getFalModelCreditCost(modelOrEndpoint, resolution) >= PAID_PLAN_CREDIT_THRESHOLD;
}

export function getGenerationCreditCost(opts: { mode?: string; quality?: string; isCopilotEdit?: boolean }): number {
  if (opts.isCopilotEdit) {
    return AI_CREDIT_COSTS.agentChatEdit;
  }
  const modeLower = String(opts.mode || '').toLowerCase();
  if (modeLower === 'multi-layer' || modeLower === 'multi_layer') {
    return AI_CREDIT_COSTS.generateMultiLayer;
  }
  if (modeLower === 'edit' || modeLower === 'theme') {
    return AI_CREDIT_COSTS.generateFast;
  }
  if (String(opts.quality || '').toLowerCase() === 'hd') {
    return AI_CREDIT_COSTS.generatePro;
  }
  if (modeLower === 'generate' || modeLower === 'imagine') {
    return AI_CREDIT_COSTS.generateFast;
  }
  return AI_CREDIT_COSTS.generatePro;
}

export function formatCreditCost(credits: number): string {
  return credits <= 0 ? 'Free' : `${credits} cr`;
}

export function hasEnoughCredits(balance: number | undefined, cost: number): boolean {
  return cost <= 0 || balance === undefined || balance >= cost;
}
