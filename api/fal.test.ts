import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockCheckAndDeductCredits = vi.fn();
const mockCheckUserPaidPlan = vi.fn();
const mockRefundCredits = vi.fn();
const mockFetchWithTimeout = vi.fn();
const mockRegisterJobOwnership = vi.fn();
const mockClaimedRefunds = new Set<string>();

vi.mock('./_auth.js', () => ({
  requireAuth: vi.fn().mockResolvedValue({ id: 'user_test_123', email: 'founder@kreathief.com' }),
}));

vi.mock('./_rateLimit.js', () => ({
  checkRateLimitAsync: vi.fn().mockResolvedValue(true),
  getTrustedClientIp: vi.fn().mockReturnValue('203.0.113.10'),
}));

vi.mock('./_credits.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./_credits')>();
  return {
    ...actual,
    checkAndDeductCredits: (...args: unknown[]) => mockCheckAndDeductCredits(...args),
    checkUserPaidPlan: (...args: unknown[]) => mockCheckUserPaidPlan(...args),
    refundCredits: (...args: unknown[]) => mockRefundCredits(...args),
  };
});

vi.mock('./_fetch.js', () => ({
  fetchWithTimeout: (...args: any[]) => mockFetchWithTimeout(...args),
}));

vi.mock('./_jobOwnership.js', () => ({
  registerJobOwnership: (...args: any[]) => mockRegisterJobOwnership(...args),
  verifyJobOwnership: vi.fn().mockResolvedValue(true),
  verifyJobOwnershipWithMeta: vi.fn().mockResolvedValue({ owned: true }),
  claimAsyncJobRefund: vi.fn().mockImplementation(async (provider: string, jobId: string) => {
    const k = `${provider}:${jobId}`;
    if (mockClaimedRefunds.has(k)) {
      return false;
    }
    mockClaimedRefunds.add(k);
    return true;
  }),
}));

import handler, {
  ALLOWED_FAL_QUEUE_MODELS,
  ALLOWED_FAL_SYNC_ENDPOINTS,
  getFalCreditCost,
  isSafeMediaInput,
  requiresPaidPlanForFalModel,
  sanitizeFalPayload,
} from './fal';
import { AI_CREDIT_COSTS, getFalModelCreditCost, requiresPaidPlanForModel } from '../config/creditCosts';

function createMockRes() {
  const headers: Record<string, string> = {};
  const res: any = {
    statusCode: 200,
    body: null as any,
    headers,
    setHeader(k: string, v: string) {
      headers[k] = v;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this.body = data;
      return this;
    },
    send(data: any) {
      this.body = data;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
}

describe('api/fal.ts — Task 1 Multimodal Allowlist & Safe Payload Schema', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.FAL_KEY = 'test-fal-key';
    mockCheckAndDeductCredits.mockResolvedValue({ allowed: true, remaining: 95 });
    mockCheckUserPaidPlan.mockResolvedValue({ isPaid: true, plan: 'pro', status: 'active' });
    mockRefundCredits.mockResolvedValue({ refunded: true, remaining: 160 });
    mockRegisterJobOwnership.mockResolvedValue({ token: 'tok_test_owner' });
    mockFetchWithTimeout.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ request_id: 'req_1234567890' }),
    });
  });

  it('includes all 6 multimodal categories in ALLOWED_FAL_QUEUE_MODELS', () => {
    const requiredQueueModels = [
      // 1. Frontier Video
      'fal-ai/kling-video/v3/pro/image-to-video',
      'fal-ai/veo3/fast',
      'fal-ai/veo3.1/image-to-video',
      'fal-ai/bytedance/seedance/v1/pro/image-to-video',
      'fal-ai/kling-video/o1/video-to-video/edit',
      // 2. Speech / TTS
      'fal-ai/elevenlabs/tts/multilingual-v2',
      'fal-ai/elevenlabs/tts/turbo-v2.5',
      'fal-ai/minimax/speech-02-turbo',
      'fal-ai/kokoro/american-english',
      // 3. Whisper Auto-Captions
      'fal-ai/whisper',
      // 4. Talking Avatars & Lip-Sync
      'fal-ai/bytedance/omnihuman',
      'fal-ai/kling-video/lipsync/audio-to-video',
      'fal-ai/sync-lipsync/v2',
      // 5. Music & Video-to-SFX
      'fal-ai/stable-audio-25',
      'fal-ai/mmaudio-v2',
      // 6. 3D Mesh & Video Upscale
      'fal-ai/trellis',
      'fal-ai/hunyuan3d/v2',
      'fal-ai/video-upscaler',
    ];
    for (const model of requiredQueueModels) {
      expect(ALLOWED_FAL_QUEUE_MODELS).toContain(model);
    }
  });

  it('allows fast audio, TTS, Whisper, and SFX endpoints in ALLOWED_FAL_SYNC_ENDPOINTS', () => {
    expect(ALLOWED_FAL_SYNC_ENDPOINTS).toContain('https://fal.run/fal-ai/whisper');
    expect(ALLOWED_FAL_SYNC_ENDPOINTS).toContain('https://fal.run/fal-ai/elevenlabs/tts/multilingual-v2');
    expect(ALLOWED_FAL_SYNC_ENDPOINTS).toContain('https://fal.run/fal-ai/minimax/speech-02-turbo');
    expect(ALLOWED_FAL_SYNC_ENDPOINTS).toContain('https://fal.run/fal-ai/kokoro/american-english');
    expect(ALLOWED_FAL_SYNC_ENDPOINTS).toContain('https://fal.run/fal-ai/stable-audio-25');
    expect(ALLOWED_FAL_SYNC_ENDPOINTS).toContain('https://fal.run/fal-ai/mmaudio-v2');
  });

  it('validates media inputs by kind and blocks SSRF / private / non-https URLs', () => {
    expect(isSafeMediaInput('https://cdn.kreathief.com/frame.png', 'image')).toBe(true);
    expect(isSafeMediaInput('data:image/png;base64,AAAA', 'image')).toBe(true);
    expect(isSafeMediaInput('data:audio/wav;base64,AAAA', 'audio')).toBe(true);
    expect(isSafeMediaInput('data:video/mp4;base64,AAAA', 'video')).toBe(true);

    // Kind mismatch blocked
    expect(isSafeMediaInput('data:image/png;base64,AAAA', 'audio')).toBe(false);

    // SSRF & unsafe protocols blocked
    expect(isSafeMediaInput('http://127.0.0.1/secret.png', 'image')).toBe(false);
    expect(isSafeMediaInput('https://169.254.169.254/latest/meta-data/', 'audio')).toBe(false);
    expect(isSafeMediaInput('https://localhost:8080/internal.mp4', 'video')).toBe(false);
    expect(isSafeMediaInput('file:///etc/passwd', 'audio')).toBe(false);
    expect(isSafeMediaInput('https://user:pass@cdn.example.com/a.mp3', 'audio')).toBe(false);
  });

  it('sanitizes and forwards Start/End frame, audio, caption, voice, and cinema camera_control fields', async () => {
    const req: any = {
      method: 'POST',
      headers: {},
      body: {
        mode: 'queue_submit',
        queueModel: 'fal-ai/kling-video/v3/pro/image-to-video',
        body: {
          prompt: 'Cinematic crash zoom into glowing church flyer',
          image_url: 'https://cdn.kreathief.com/start-frame.png',
          tail_image_url: 'https://cdn.kreathief.com/end-frame.png',
          generate_audio: true,
          cfg_scale: 99,
          camera_control: {
            type: 'simple',
            config: { zoom: 25, pan: -3, unknownKey: 999 },
          },
          webhook_url: 'https://evil.example.com/exfil',
        },
      },
    };
    const res = createMockRes();
    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockFetchWithTimeout).toHaveBeenCalledTimes(1);
    const forwardedBody = JSON.parse(mockFetchWithTimeout.mock.calls[0][1].body);
    expect(forwardedBody.image_url).toBe('https://cdn.kreathief.com/start-frame.png');
    expect(forwardedBody.tail_image_url).toBe('https://cdn.kreathief.com/end-frame.png');
    expect(forwardedBody.generate_audio).toBe(true);
    expect(forwardedBody.cfg_scale).toBe(20);
    expect(forwardedBody.camera_control).toEqual({ type: 'simple', config: { zoom: 10, pan: -3 } });
    expect(forwardedBody.webhook_url).toBeUndefined();
  });

  it('rejects SSRF audio_url / video_url / tail_image_url with 400 BEFORE deducting credits', async () => {
    for (const [field, badUrl] of [
      ['tail_image_url', 'https://169.254.169.254/metadata'],
      ['end_image_url', 'http://localhost:3000/a.png'],
      ['audio_url', 'https://127.0.0.1/voice.mp3'],
      ['video_url', 'https://10.0.0.1/clip.mp4'],
    ] as const) {
      vi.clearAllMocks();
      const req: any = {
        method: 'POST',
        headers: {},
        body: {
          mode: 'queue_submit',
          queueModel: 'fal-ai/bytedance/omnihuman',
          body: { [field]: badUrl },
        },
      };
      const res = createMockRes();
      await handler(req, res);
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain(field);
      expect(mockCheckAndDeductCredits).not.toHaveBeenCalled();
      expect(mockFetchWithTimeout).not.toHaveBeenCalled();
    }
  });

  it('validates Whisper chunk_level and clamps TTS text length cleanly', () => {
    const allowed = new Set(['text', 'voice', 'voice_id', 'language', 'chunk_level', 'audio_url']);
    const badChunk = sanitizeFalPayload({ chunk_level: 'invalid_mode' }, allowed);
    expect(badChunk.ok).toBe(false);

    const goodTts = sanitizeFalPayload(
      {
        text: 'A'.repeat(5000),
        voice: 'Rachel',
        voice_id: 'voice_ng_01',
        language: 'en-NG',
        chunk_level: 'word',
        audio_url: 'data:audio/mpeg;base64,SUQz',
      },
      allowed
    );
    expect(goodTts.ok).toBe(true);
    if (goodTts.ok) {
      expect((goodTts.data.text as string).length).toBe(4000);
      expect(goodTts.data.voice).toBe('Rachel');
      expect(goodTts.data.voice_id).toBe('voice_ng_01');
      expect(goodTts.data.language).toBe('en-NG');
      expect(goodTts.data.chunk_level).toBe('word');
    }
  });

  it('rejects unlisted queue models with 403', async () => {
    const req: any = {
      method: 'POST',
      headers: {},
      body: {
        mode: 'queue_submit',
        queueModel: 'fal-ai/unlisted-random-model',
        body: { prompt: 'hello' },
      },
    };
    const res = createMockRes();
    await handler(req, res);
    expect(res.statusCode).toBe(403);
    expect(mockCheckAndDeductCredits).not.toHaveBeenCalled();
  });
});

describe('api/fal.ts — Task 2 Margin-Safe Credit Metering, Paid-Plan Gate & Auto-Refunds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.FAL_KEY = 'test-fal-key';
    mockCheckAndDeductCredits.mockResolvedValue({ allowed: true, remaining: 200 });
    mockCheckUserPaidPlan.mockResolvedValue({ isPaid: true, plan: 'pro', status: 'active' });
    mockRefundCredits.mockResolvedValue({ refunded: true, remaining: 265 });
    mockRegisterJobOwnership.mockResolvedValue({ token: 'tok_task2_owner' });
    mockFetchWithTimeout.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ request_id: 'req_task2_0001' }),
    });
  });

  it('matches exact per-model credit tiers across api/fal.ts and config/creditCosts.ts', () => {
    const cases: Array<[string, number, boolean]> = [
      // 1 cr Whisper
      ['fal-ai/whisper', 1, false],
      ['https://fal.run/fal-ai/whisper', 1, false],
      // 2 cr MiniMax / Kokoro TTS
      ['fal-ai/minimax/speech-02-turbo', 2, false],
      ['fal-ai/minimax/speech-02-hd', 2, false],
      ['fal-ai/kokoro/american-english', 2, false],
      // 6 cr ElevenLabs TTS
      ['fal-ai/elevenlabs/tts/multilingual-v2', 6, false],
      ['fal-ai/elevenlabs/tts/turbo-v2.5', 6, false],
      // 5 cr Music / Video-to-SFX
      ['fal-ai/stable-audio-25', 5, false],
      ['fal-ai/mmaudio-v2', 5, false],
      // 10 cr Image-to-3D Mesh
      ['fal-ai/trellis', 10, false],
      ['fal-ai/hunyuan3d/v2', 10, false],
      // 15 cr Video Upscaler
      ['fal-ai/video-upscaler', 15, false],
      // 50-80 cr Frontier Video & Talking Avatars (Paid Plan Required)
      ['fal-ai/bytedance/seedance/v1/pro/image-to-video', 50, true],
      ['fal-ai/kling-video/v2.1/pro/image-to-video', 50, true],
      ['fal-ai/kling-video/lipsync/audio-to-video', 50, true],
      ['fal-ai/sync-lipsync/v2', 50, true],
      ['fal-ai/veo3/fast', 55, true],
      ['fal-ai/kling-video/v3/pro/image-to-video', 65, true],
      ['fal-ai/kling-video/o1/video-to-video/edit', 65, true],
      ['fal-ai/bytedance/omnihuman', 65, true],
      ['fal-ai/veo3', 80, true],
      ['fal-ai/veo3.1/image-to-video', 80, true],
    ];

    expect(AI_CREDIT_COSTS.whisperCaptions).toBe(1);
    expect(AI_CREDIT_COSTS.voiceoverFast).toBe(2);
    expect(AI_CREDIT_COSTS.voiceoverElevenLabs).toBe(6);
    expect(AI_CREDIT_COSTS.musicGeneration).toBe(5);
    expect(AI_CREDIT_COSTS.videoSfx).toBe(5);
    expect(AI_CREDIT_COSTS.imageTo3dMesh).toBe(10);
    expect(AI_CREDIT_COSTS.videoVeo3Pro).toBe(80);
    expect(AI_CREDIT_COSTS.talkingAvatar).toBe(65);

    for (const [model, expectedCost, expectedPaidOnly] of cases) {
      expect(getFalCreditCost(model)).toBe(expectedCost);
      expect(getFalModelCreditCost(model)).toBe(expectedCost);
      expect(requiresPaidPlanForFalModel(model)).toBe(expectedPaidOnly);
      expect(requiresPaidPlanForModel(model)).toBe(expectedPaidOnly);
    }
  });

  it('blocks free-plan users from high-cost Frontier Video & Avatar models with 403 BEFORE deducting credits', async () => {
    mockCheckUserPaidPlan.mockResolvedValue({ isPaid: false, plan: 'free', status: 'active' });

    for (const model of [
      'fal-ai/kling-video/v3/pro/image-to-video',
      'fal-ai/bytedance/omnihuman',
      'fal-ai/veo3/fast',
    ]) {
      vi.clearAllMocks();
      mockCheckUserPaidPlan.mockResolvedValue({ isPaid: false, plan: 'free', status: 'active' });
      const req: any = {
        method: 'POST',
        headers: {},
        body: {
          mode: 'queue_submit',
          queueModel: model,
          body: { prompt: 'Cinematic Lagos skyline reveal' },
        },
      };
      const res = createMockRes();
      await handler(req, res);

      expect(res.statusCode).toBe(403);
      expect(res.body.code).toBe('PAID_PLAN_REQUIRED');
      expect(res.body.requiredPlan).toBe('pro');
      expect(res.body.creditCost).toBeGreaterThanOrEqual(50);
      expect(mockCheckAndDeductCredits).not.toHaveBeenCalled();
      expect(mockFetchWithTimeout).not.toHaveBeenCalled();
    }
  });

  it('allows free-plan users on Whisper, MiniMax TTS, Stable Audio, and 3D Mesh without paid-plan block', async () => {
    mockCheckUserPaidPlan.mockResolvedValue({ isPaid: false, plan: 'free', status: 'active' });

    const req: any = {
      method: 'POST',
      headers: {},
      body: {
        mode: 'queue_submit',
        queueModel: 'fal-ai/minimax/speech-02-turbo',
        body: { text: 'Join us this Sunday for Night of Fire.' },
      },
    };
    const res = createMockRes();
    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(mockCheckUserPaidPlan).not.toHaveBeenCalled();
    expect(mockCheckAndDeductCredits).toHaveBeenCalledWith('user_test_123', 2);
  });

  it('automatically refunds exact credits when queue_submit fails upstream with HTTP 500 or network error', async () => {
    mockFetchWithTimeout.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({ detail: 'GPU worker OOM' }),
    });

    const req: any = {
      method: 'POST',
      headers: {},
      body: {
        mode: 'queue_submit',
        queueModel: 'fal-ai/kling-video/v3/pro/image-to-video',
        body: { prompt: 'Gold particles around flyer' },
      },
    };
    const res = createMockRes();
    await handler(req, res);

    expect(res.statusCode).toBe(502);
    expect(mockCheckAndDeductCredits).toHaveBeenCalledWith('user_test_123', 65);
    expect(mockRefundCredits).toHaveBeenCalledWith('user_test_123', 65, 'fal_queue_submit_http_500');
    expect(res.body.creditsRefunded).toBe(65);
    expect(res.headers['X-Credits-Refunded']).toBe('65');

    // Network exception path also refunds
    vi.clearAllMocks();
    mockCheckUserPaidPlan.mockResolvedValue({ isPaid: true, plan: 'pro', status: 'active' });
    mockCheckAndDeductCredits.mockResolvedValue({ allowed: true, remaining: 120 });
    mockRefundCredits.mockResolvedValue({ refunded: true, remaining: 200 });
    mockFetchWithTimeout.mockRejectedValueOnce(new Error('ECONNRESET'));

    const reqErr: any = {
      method: 'POST',
      headers: {},
      body: {
        mode: 'queue_submit',
        queueModel: 'fal-ai/veo3',
        body: { prompt: 'Studio spotlight pan' },
      },
    };
    const resErr = createMockRes();
    await handler(reqErr, resErr);

    expect(resErr.statusCode).toBe(502);
    expect(mockCheckAndDeductCredits).toHaveBeenCalledWith('user_test_123', 80);
    expect(mockRefundCredits).toHaveBeenCalledWith('user_test_123', 80, 'fal_queue_submit_exception');
    expect(resErr.body.creditsRefunded).toBe(80);
  });

  it('idempotently auto-refunds once on async queue_status FAILED and queue_result 422/500 failures', async () => {
    mockFetchWithTimeout.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 'FAILED', error: 'Generation failed' }),
    });

    const makePollReq = (requestId: string, mode: 'queue_status' | 'queue_result' = 'queue_status') => ({
      method: 'POST',
      headers: {},
      body: {
        mode,
        queueModel: 'fal-ai/bytedance/omnihuman',
        requestId,
        jobOwnerToken: 'tok_task2_owner',
      },
    });

    // First FAILED poll -> refunds 65 cr
    const res1 = createMockRes();
    await handler(makePollReq('req_fail_idem_01'), res1);
    expect(res1.statusCode).toBe(200);
    expect(mockRefundCredits).toHaveBeenCalledTimes(1);
    expect(mockRefundCredits).toHaveBeenCalledWith('user_test_123', 65, 'fal_async_job_failed');
    expect(res1.body.creditsRefunded).toBe(65);
    expect(res1.headers['X-Credits-Refunded']).toBe('65');

    // Second FAILED poll for same requestId -> NO double refund
    const res2 = createMockRes();
    await handler(makePollReq('req_fail_idem_01'), res2);
    expect(mockRefundCredits).toHaveBeenCalledTimes(1);

    // queue_result HTTP 422 without status field -> still auto-refunds once
    mockFetchWithTimeout.mockResolvedValueOnce({
      ok: false,
      status: 422,
      json: async () => ({ detail: 'Unprocessable portrait frame' }),
    });
    const res3 = createMockRes();
    await handler(makePollReq('req_fail_http422_02', 'queue_result'), res3);
    expect(res3.statusCode).toBe(422);
    expect(mockRefundCredits).toHaveBeenCalledTimes(2);
    expect(mockRefundCredits).toHaveBeenLastCalledWith('user_test_123', 65, 'fal_async_result_http_422');
    expect(res3.body.creditsRefunded).toBe(65);
  });
});
