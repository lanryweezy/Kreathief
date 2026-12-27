import { noStoreHeaders } from '../utils/cacheHeaders.js';
import { isPrivateOrBlockedHostname } from '../utils/ssrfGuard.js';
import { requireAuth } from './_auth.js';
import { corsHeaders, getOrigin } from './_cors.js';
import {
  checkAndDeductCredits,
  getOpenRouterCreditCost,
  getOpenRouterVideoCreditCost,
  refundCredits,
} from './_credits.js';
import { claimAsyncJobRefund, registerJobOwnership, verifyJobOwnershipWithMeta } from './_jobOwnership.js';
import { checkRateLimitAsync, getTrustedClientIp } from './_rateLimit.js';

export const config = {
  runtime: 'nodejs',
  maxDuration: 60,
};

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 60;
const MAX_VIDEO_SUBMIT_PER_WINDOW = 25;
const MAX_VIDEO_POLL_PER_WINDOW = 120;
const ALLOWED_REASONING_EFFORTS = new Set(['minimal', 'low', 'medium']);

export const ALLOWED_OPENROUTER_VIDEO_MODELS: readonly string[] = [
  'x-ai/grok-imagine-video-1.5-lite',
  'x-ai/grok-imagine-video-1.5',
  'x-ai/grok-imagine-video',
  'alibaba/happywan',
  'alibaba/happywan-prime',
  'alibaba/wan-3.0',
  'alibaba/wan-3.0-prime',
  'alibaba/happyhorse-1.1',
  'bytedance/seedance-2.6-flash',
  'bytedance/seedance-2.6',
  'bytedance/seedance-2.5-flash',
  'bytedance/seedance-2.5',
  'bytedance/seedance-2.0-mini',
  'bytedance/seedance-2.0-fast',
  'bytedance/seedance-2.0',
  'google/veo-3.1-lite',
  'google/veo-3.1-fast',
  'google/veo-3.1',
  'google/gemini-omni-1.2-flash',
  'meta/muse-video-2',
  'black-forest-labs/flux-3-1-video',
  'black-forest-labs/flux-3-video',
  'black-forest-labs/flux-video-edit',
  'black-forest-labs/flux-video-upscale',
  'runway/aleph-2',
  'runway/gen-4.5',
  'minimax/hailuo-3',
  'minimax/hailuo-3-max',
];

const ALLOWED_VIDEO_ASPECT_RATIOS = new Set([
  '16:9',
  '9:16',
  '1:1',
  '4:3',
  '3:4',
  '3:2',
  '2:3',
  '21:9',
  '9:21',
  '2:1',
  '5:2',
]);
const ALLOWED_VIDEO_RESOLUTIONS = new Set(['360p', '480p', '720p', '768p', '1080p', '2K', '4K']);
const ALLOWED_VIDEO_TASKS = new Set(['generate', 'edit', 'extend']);

function isSafeOpenRouterJobId(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[a-zA-Z0-9._:-]{3,180}$/.test(raw.trim());
}

function isSafeOpenRouterMediaUrl(raw: unknown, kind: 'image' | 'video' | 'audio'): boolean {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return false;
  }
  const dataPrefix = `data:${kind}/`;
  if (trimmed.startsWith(dataPrefix)) {
    const cap = kind === 'image' ? 10 * 1024 * 1024 : 4_200_000;
    return trimmed.length <= cap;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return false;
    }
    return !isPrivateOrBlockedHostname(parsed.hostname);
  } catch {
    return false;
  }
}

function sanitizeFrameImages(
  raw: unknown
): Array<{ type: 'image_url'; image_url: { url: string }; frame_type: 'first_frame' | 'last_frame' }> | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const seenTypes = new Set<string>();
  const out: Array<{ type: 'image_url'; image_url: { url: string }; frame_type: 'first_frame' | 'last_frame' }> = [];
  for (const item of raw.slice(0, 2)) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const obj = item as Record<string, unknown>;
    const frameType = obj.frame_type === 'last_frame' ? 'last_frame' : 'first_frame';
    if (seenTypes.has(frameType)) {
      continue;
    }
    const imgObj = obj.image_url as Record<string, unknown> | undefined;
    const url = typeof imgObj?.url === 'string' ? imgObj.url.trim() : '';
    if (!isSafeOpenRouterMediaUrl(url, 'image')) {
      continue;
    }
    seenTypes.add(frameType);
    out.push({
      type: 'image_url',
      image_url: { url },
      frame_type: frameType,
    });
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeInputReferences(raw: unknown): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const out: Array<Record<string, unknown>> = [];
  for (const item of raw.slice(0, 4)) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const obj = item as Record<string, unknown>;
    if (obj.type === 'video_url') {
      const url =
        typeof (obj.video_url as Record<string, unknown> | undefined)?.url === 'string'
          ? String((obj.video_url as Record<string, unknown>).url).trim()
          : '';
      if (isSafeOpenRouterMediaUrl(url, 'video')) {
        out.push({ type: 'video_url', video_url: { url } });
      }
    } else if (obj.type === 'image_url') {
      const url =
        typeof (obj.image_url as Record<string, unknown> | undefined)?.url === 'string'
          ? String((obj.image_url as Record<string, unknown>).url).trim()
          : '';
      if (isSafeOpenRouterMediaUrl(url, 'image')) {
        out.push({ type: 'image_url', image_url: { url } });
      }
    } else if (obj.type === 'audio_url') {
      const url =
        typeof (obj.audio_url as Record<string, unknown> | undefined)?.url === 'string'
          ? String((obj.audio_url as Record<string, unknown>).url).trim()
          : '';
      if (isSafeOpenRouterMediaUrl(url, 'audio')) {
        out.push({ type: 'audio_url', audio_url: { url } });
      }
    }
  }
  return out.length > 0 ? out : undefined;
}

function isOpenRouterAuthenticatedContentUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.hostname.endsWith('openrouter.ai') && parsed.pathname.includes('/api/v1/videos/');
  } catch {
    return false;
  }
}

async function uploadVideoToSupabaseStorage(
  userId: string | undefined,
  bytes: ArrayBuffer,
  contentType = 'video/mp4'
): Promise<string | null> {
  const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceKey || !userId || userId.startsWith('guest:')) {
    return null;
  }
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!safeUser) {
    return null;
  }
  const ext = contentType.includes('webm') ? 'webm' : 'mp4';
  const fileId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const objectPath = `users/${safeUser}/ai-videos/${fileId}.${ext}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const uploadRes = await fetch(`${supabaseUrl}/storage/v1/object/assets/${objectPath}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': contentType || 'video/mp4',
        'x-upsert': 'false',
      },
      body: Buffer.from(bytes),
      signal: controller.signal,
    });
    if (!uploadRes.ok) {
      return null;
    }
    return `${supabaseUrl}/storage/v1/object/public/assets/${objectPath}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function handleOpenRouterVideoRequest(
  req: any,
  res: any,
  body: Record<string, unknown>,
  authUser: { id: string; email?: string; role?: string },
  origin: string,
  clientIp: string
) {
  const mode = String(body.mode || '');

  if (mode === 'video_models') {
    applyHeaders(res, noStoreHeaders());
    return res.status(200).json({ models: ALLOWED_OPENROUTER_VIDEO_MODELS });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    applyHeaders(res, noStoreHeaders());
    return res.status(401).json({ error: 'OpenRouter API key not configured' });
  }

  // 1. Submit async OpenRouter video generation / editing / extension / upscaling job
  if (mode === 'video_submit') {
    const submitLimitKey = `openrouter_video_submit:${authUser?.id || clientIp}`;
    if (!(await checkRateLimitAsync(submitLimitKey, MAX_VIDEO_SUBMIT_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
      applyHeaders(res, noStoreHeaders());
      return res.status(429).json({ error: 'Video generation rate limit exceeded. Try again shortly.' });
    }

    const model = typeof body.model === 'string' ? body.model.trim() : '';
    if (!ALLOWED_OPENROUTER_VIDEO_MODELS.includes(model)) {
      applyHeaders(res, noStoreHeaders());
      return res.status(403).json({ error: `Video model not allowed: ${model || 'missing'}` });
    }

    const isUpscaleModel = model.includes('video-upscale');
    const isEditOnlyModel = model === 'black-forest-labs/flux-video-edit' || model === 'runway/aleph-2';
    const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 2000) : '';
    if (!isUpscaleModel && !rawPrompt) {
      applyHeaders(res, noStoreHeaders());
      return res.status(400).json({ error: 'A prompt is required to generate or edit video.' });
    }

    const frameImages = sanitizeFrameImages(body.frame_images);
    const inputReferences = sanitizeInputReferences(body.input_references);
    const hasVideoRef = Boolean(inputReferences?.some((ref) => ref.type === 'video_url'));
    if ((isUpscaleModel || isEditOnlyModel) && !hasVideoRef) {
      applyHeaders(res, noStoreHeaders());
      return res.status(400).json({ error: `${model} requires a valid HTTPS source video clip.` });
    }

    const rawTask = typeof body.task === 'string' && ALLOWED_VIDEO_TASKS.has(body.task) ? body.task : undefined;
    const resolution =
      typeof body.resolution === 'string' && ALLOWED_VIDEO_RESOLUTIONS.has(body.resolution)
        ? body.resolution
        : undefined;
    const aspectRatio =
      typeof body.aspect_ratio === 'string' && ALLOWED_VIDEO_ASPECT_RATIOS.has(body.aspect_ratio)
        ? body.aspect_ratio
        : undefined;
    const rawDuration = Number(body.duration);
    const duration =
      Number.isFinite(rawDuration) && (rawDuration === -1 || (rawDuration >= 1 && rawDuration <= 45))
        ? Math.round(rawDuration)
        : undefined;
    const generateAudio = typeof body.generate_audio === 'boolean' ? body.generate_audio : undefined;
    const rawUpscale = Number(body.upscale_factor);
    const upscaleFactor =
      isUpscaleModel && Number.isFinite(rawUpscale) ? Math.max(1, Math.min(5, Math.round(rawUpscale))) : undefined;
    const creativity = isUpscaleModel && (body.creativity === 0 || body.creativity === 1) ? body.creativity : undefined;
    const rawSeed = Number(body.seed);
    const seed = Number.isFinite(rawSeed) && body.seed !== undefined ? Math.floor(rawSeed) : undefined;

    const creditCost = getOpenRouterVideoCreditCost(
      model,
      resolution || '720p',
      isUpscaleModel ? 'upscale' : (rawTask as 'generate' | 'edit' | 'extend' | undefined)
    );
    const creditCheck = await checkAndDeductCredits(authUser?.id, creditCost);
    if (!creditCheck.allowed) {
      applyHeaders(res, {
        'Access-Control-Expose-Headers': 'X-Credits-Remaining',
        'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
        ...noStoreHeaders(),
      });
      return res.status(402).json({
        error: `Insufficient AI credits (${creditCost} cr required). Please upgrade or purchase a credit pack.`,
        remaining: creditCheck.remaining ?? 0,
      });
    }

    const upstreamPayload: Record<string, unknown> = {
      model,
      ...(rawPrompt && !isUpscaleModel ? { prompt: rawPrompt } : {}),
      ...(rawTask ? { task: rawTask } : {}),
      ...(duration !== undefined ? { duration } : {}),
      ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
      ...(resolution ? { resolution } : {}),
      ...(generateAudio !== undefined ? { generate_audio: generateAudio } : {}),
      ...(frameImages ? { frame_images: frameImages } : {}),
      ...(inputReferences ? { input_references: inputReferences } : {}),
      ...(upscaleFactor !== undefined ? { upscale_factor: upscaleFactor } : {}),
      ...(creativity !== undefined ? { creativity } : {}),
      ...(seed !== undefined ? { seed } : {}),
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 50_000);
    let upstreamRes: Response;
    try {
      upstreamRes = await fetch('https://openrouter.ai/api/v1/videos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': origin,
          'X-Title': 'Kreathief',
        },
        body: JSON.stringify(upstreamPayload),
        signal: controller.signal,
      });
    } catch (fetchErr) {
      clearTimeout(timeout);
      await refundCredits(authUser?.id, creditCost, 'openrouter_video_submit_exception');
      throw fetchErr;
    }
    clearTimeout(timeout);

    const rawText = await upstreamRes.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }

    if (!upstreamRes.ok) {
      await refundCredits(authUser?.id, creditCost, `openrouter_video_http_${upstreamRes.status}`);
      const nestedErr = parsed.error as Record<string, unknown> | string | undefined;
      const errMsg =
        (typeof nestedErr === 'object' && typeof nestedErr?.message === 'string' && nestedErr.message) ||
        (typeof nestedErr === 'string' && nestedErr) ||
        (typeof parsed.message === 'string' && parsed.message) ||
        `OpenRouter video submission failed (${upstreamRes.status})`;
      console.error('[OpenRouter Video API] Submit error', { status: upstreamRes.status, model, errMsg });
      applyHeaders(res, noStoreHeaders());
      return res.status(upstreamRes.status).json({
        error: errMsg,
        creditsRefunded: creditCost,
      });
    }

    const jobId = String(parsed.id || parsed.job_id || parsed.generation_id || '').trim();
    if (!jobId) {
      await refundCredits(authUser?.id, creditCost, 'openrouter_video_missing_id');
      applyHeaders(res, noStoreHeaders());
      return res.status(502).json({
        error: 'OpenRouter video API did not return a job ID.',
        creditsRefunded: creditCost,
      });
    }

    const jobOwnerToken = await registerJobOwnership('openrouter', jobId, authUser.id, creditCost);
    applyHeaders(res, {
      'Access-Control-Expose-Headers': 'X-Credits-Remaining',
      ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
      ...noStoreHeaders(),
    });
    return res.status(200).json({
      id: jobId,
      jobId,
      status: typeof parsed.status === 'string' ? parsed.status : 'processing',
      polling_url: typeof parsed.polling_url === 'string' ? parsed.polling_url : undefined,
      jobOwnerToken,
      model,
      creditsUsed: creditCost,
    });
  }

  // 2. Poll OpenRouter video job status
  if (mode === 'video_status') {
    const pollLimitKey = `openrouter_video_poll:${authUser?.id || clientIp}`;
    if (!(await checkRateLimitAsync(pollLimitKey, MAX_VIDEO_POLL_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
      applyHeaders(res, noStoreHeaders());
      return res.status(429).json({ error: 'Polling rate limit exceeded.' });
    }

    const jobId = typeof body.jobId === 'string' ? body.jobId.trim() : '';
    if (!isSafeOpenRouterJobId(jobId)) {
      applyHeaders(res, noStoreHeaders());
      return res.status(400).json({ error: 'Invalid video jobId.' });
    }

    const ownership = await verifyJobOwnershipWithMeta(
      'openrouter',
      jobId,
      authUser.id,
      typeof body.jobOwnerToken === 'string' ? body.jobOwnerToken : undefined
    );
    if (!ownership.authorized) {
      applyHeaders(res, noStoreHeaders());
      return res.status(403).json({ error: 'Not authorized to inspect this video job.' });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    let statusRes: Response;
    try {
      statusRes = await fetch(`https://openrouter.ai/api/v1/videos/${encodeURIComponent(jobId)}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': origin,
          'X-Title': 'Kreathief',
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const statusData = (await statusRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (!statusRes.ok) {
      applyHeaders(res, noStoreHeaders());
      return res.status(statusRes.status).json({
        error: typeof statusData.error === 'string' ? statusData.error : `Status check failed (${statusRes.status})`,
      });
    }

    const rawStatus = String(statusData.status || 'processing').toLowerCase();
    if (rawStatus === 'failed' || rawStatus === 'error' || rawStatus === 'cancelled' || rawStatus === 'canceled') {
      let creditsRefunded = 0;
      if (ownership.creditCost && ownership.creditCost > 0) {
        const canRefund = await claimAsyncJobRefund('openrouter', jobId);
        if (canRefund) {
          await refundCredits(authUser?.id, ownership.creditCost, `openrouter_video_${rawStatus}`);
          creditsRefunded = ownership.creditCost;
        }
      }
      const errObj = statusData.error as Record<string, unknown> | string | undefined;
      const errMsg =
        (typeof errObj === 'object' && typeof errObj?.message === 'string' && errObj.message) ||
        (typeof errObj === 'string' && errObj) ||
        'OpenRouter video generation failed.';
      applyHeaders(res, noStoreHeaders());
      return res.status(200).json({
        jobId,
        status: 'failed',
        error: errMsg,
        creditsRefunded,
      });
    }

    if (rawStatus === 'completed' || rawStatus === 'succeeded') {
      const signedList = Array.isArray(statusData.urls)
        ? (statusData.urls as unknown[]).filter((u): u is string => typeof u === 'string' && u.startsWith('https://'))
        : [];
      const unsignedList = Array.isArray(statusData.unsigned_urls)
        ? (statusData.unsigned_urls as unknown[]).filter(
            (u): u is string => typeof u === 'string' && u.startsWith('https://')
          )
        : [];
      const directPublicUrl =
        signedList.find((u) => !isOpenRouterAuthenticatedContentUrl(u)) ||
        (typeof statusData.video_url === 'string' &&
        statusData.video_url.startsWith('https://') &&
        !isOpenRouterAuthenticatedContentUrl(statusData.video_url)
          ? statusData.video_url
          : null);

      applyHeaders(res, noStoreHeaders());
      return res.status(200).json({
        jobId,
        status: 'completed',
        videoUrl: directPublicUrl,
        unsignedUrlsCount: unsignedList.length,
        requiresContentProxy: !directPublicUrl,
        usage: statusData.usage,
      });
    }

    applyHeaders(res, noStoreHeaders());
    return res.status(200).json({
      jobId,
      status: rawStatus === 'queued' || rawStatus === 'pending' ? 'queued' : 'processing',
      progress: typeof statusData.progress === 'number' ? statusData.progress : undefined,
    });
  }

  // 3. Retrieve/persist completed MP4 content safely without leaking OPENROUTER_API_KEY
  if (mode === 'video_content') {
    const jobId = typeof body.jobId === 'string' ? body.jobId.trim() : '';
    if (!isSafeOpenRouterJobId(jobId)) {
      applyHeaders(res, noStoreHeaders());
      return res.status(400).json({ error: 'Invalid video jobId.' });
    }

    const ownership = await verifyJobOwnershipWithMeta(
      'openrouter',
      jobId,
      authUser.id,
      typeof body.jobOwnerToken === 'string' ? body.jobOwnerToken : undefined
    );
    if (!ownership.authorized) {
      applyHeaders(res, noStoreHeaders());
      return res.status(403).json({ error: 'Not authorized to download this video.' });
    }

    const idx = Math.max(0, Math.min(3, Math.floor(Number(body.index) || 0)));
    const contentUrl = `https://openrouter.ai/api/v1/videos/${encodeURIComponent(jobId)}/content?index=${idx}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45_000);
    let contentRes: Response;
    try {
      // Do NOT auto-follow redirects with the OpenRouter Authorization header attached
      contentRes = await fetch(contentUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': origin,
          'X-Title': 'Kreathief',
        },
        redirect: 'manual',
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    // Handle 3xx redirect to pre-signed CDN URL cleanly
    if (contentRes.status >= 300 && contentRes.status < 400) {
      const location = contentRes.headers.get('location') || '';
      if (!isSafeOpenRouterMediaUrl(location, 'video')) {
        applyHeaders(res, noStoreHeaders());
        return res.status(502).json({ error: 'Unsafe redirect URL returned by video provider.' });
      }
      // Best-effort server-side persistence to permanent Supabase Storage (without Authorization header!)
      if (body.persistToSupabase !== false) {
        try {
          const cdnRes = await fetch(location, { method: 'GET' });
          if (cdnRes.ok) {
            const len = Number(cdnRes.headers.get('content-length') || 0);
            if (!len || len <= 25 * 1024 * 1024) {
              const buf = await cdnRes.arrayBuffer();
              if (buf.byteLength <= 25 * 1024 * 1024) {
                const publicUrl = await uploadVideoToSupabaseStorage(
                  authUser.id,
                  buf,
                  cdnRes.headers.get('content-type') || 'video/mp4'
                );
                if (publicUrl) {
                  applyHeaders(res, noStoreHeaders());
                  return res.status(200).json({ videoUrl: publicUrl, signedUrl: location, persisted: true });
                }
              }
            }
          }
        } catch {
          // Fall through cleanly to returning the pre-signed CDN URL
        }
      }
      applyHeaders(res, noStoreHeaders());
      return res.status(200).json({ videoUrl: location, signedUrl: location, persisted: false });
    }

    if (!contentRes.ok) {
      const errText = await contentRes.text().catch(() => '');
      applyHeaders(res, noStoreHeaders());
      return res.status(contentRes.status).json({
        error: `Failed to retrieve rendered video content (${contentRes.status}): ${errText.slice(0, 180)}`,
      });
    }

    const contentType = contentRes.headers.get('content-type') || 'video/mp4';
    const bytes = await contentRes.arrayBuffer();

    // Persist directly into Supabase Storage when available so multi-MB HD clips bypass serverless body caps
    if (body.persistToSupabase !== false && bytes.byteLength <= 25 * 1024 * 1024) {
      const publicUrl = await uploadVideoToSupabaseStorage(authUser.id, bytes, contentType);
      if (publicUrl) {
        applyHeaders(res, noStoreHeaders());
        return res.status(200).json({ videoUrl: publicUrl, persisted: true });
      }
    }

    // Stream raw video bytes directly back for local Blob playback when <= 4.2MB
    if (bytes.byteLength <= 4_200_000) {
      applyHeaders(res, {
        'Content-Type': contentType,
        ...noStoreHeaders(),
      });
      return res.status(200).send(Buffer.from(bytes));
    }

    applyHeaders(res, noStoreHeaders());
    return res.status(413).json({
      error: 'Rendered video exceeded direct proxy size limit. Sign in to enable permanent cloud video storage.',
    });
  }

  applyHeaders(res, noStoreHeaders());
  return res.status(400).json({ error: `Unsupported OpenRouter video mode: ${mode}` });
}

function sanitizeReasoning(raw: unknown): { effort?: string; exclude?: boolean } | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const out: { effort?: string; exclude?: boolean } = {};
  if (typeof obj.effort === 'string' && ALLOWED_REASONING_EFFORTS.has(obj.effort)) {
    out.effort = obj.effort;
  }
  if (typeof obj.exclude === 'boolean') {
    out.exclude = obj.exclude;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeTools(raw: unknown): any[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const clean: any[] = [];
  for (const item of raw.slice(0, 40)) {
    if (
      item &&
      typeof item === 'object' &&
      item.type === 'function' &&
      item.function &&
      typeof item.function.name === 'string' &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(item.function.name)
    ) {
      clean.push({
        type: 'function',
        function: {
          name: item.function.name,
          description: typeof item.function.description === 'string' ? item.function.description.slice(0, 1000) : '',
          parameters:
            item.function.parameters && typeof item.function.parameters === 'object'
              ? item.function.parameters
              : { type: 'object', properties: {} },
        },
      });
    }
  }
  return clean.length > 0 ? clean : undefined;
}

function sanitizeToolChoice(raw: unknown): unknown {
  if (raw === 'auto' || raw === 'none' || raw === 'required') {
    return raw;
  }
  if (
    raw &&
    typeof raw === 'object' &&
    (raw as any).type === 'function' &&
    typeof (raw as any).function?.name === 'string' &&
    /^[a-zA-Z0-9_-]{1,64}$/.test((raw as any).function.name)
  ) {
    return { type: 'function', function: { name: (raw as any).function.name } };
  }
  return undefined;
}

function applyHeaders(res: any, headers: Record<string, string>) {
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
}

export default async function handler(req: any, res: any) {
  const origin = getOrigin(req);
  applyHeaders(res, corsHeaders(origin, 'POST, OPTIONS', 'Content-Type, Authorization, X-Kreathief-Guest'));

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  let authUser: { id: string; email?: string; role?: string };
  try {
    authUser = await requireAuth(req);
  } catch (error) {
    if (error instanceof Response) {
      const text = await error.text();
      res.setHeader('Content-Type', error.headers.get('Content-Type') || 'application/json');
      return res.status(error.status).send(text);
    }
    return res.status(500).json({ error: 'Internal server error' });
  }

  if (req.method !== 'POST') {
    applyHeaders(res, noStoreHeaders());
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const clientIp = getTrustedClientIp(req);
  const rateLimitKey = `openrouter:${authUser?.id || clientIp}`;

  if (!(await checkRateLimitAsync(rateLimitKey, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS))) {
    applyHeaders(res, noStoreHeaders());
    return res.status(429).json({ error: 'Rate limit exceeded. Try again later.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

    // Route dedicated OpenRouter Video Generation / Editing / Upscaling API modes
    if (typeof body.mode === 'string' && body.mode.startsWith('video_')) {
      return await handleOpenRouterVideoRequest(req, res, body, authUser, origin, clientIp);
    }

    const {
      model,
      messages,
      max_tokens: rawMaxTokens = 4096,
      temperature,
      stream = false,
      reasoning,
      tools,
      tool_choice,
    } = body;
    const max_tokens = Math.min(Math.max(1, Number(rawMaxTokens) || 4096), 8192);

    if (!model || !Array.isArray(messages) || messages.length === 0 || messages.length > 80) {
      applyHeaders(res, noStoreHeaders());
      return res.status(400).json({ error: 'Missing or invalid required fields: model, messages' });
    }

    const ALLOWED_MODELS = [
      'google/gemini-4-neon',
      'google/gemini-4-hydrogen',
      'google/gemini-4-carbon',
      'google/gemini-4-argon',
      'google/gemini-3.8-flash',
      'google/gemini-3.7-flash',
      'google/gemini-3.6-flash',
      'google/gemini-3.5-flash',
      'google/gemini-3.5-flash-lite',
      'google/gemini-3.1-pro-preview',
      'google/gemini-3-flash-preview',
      'google/gemini-2.5-flash',
      'google/gemini-2.5-flash-lite',
      'google/gemini-2.5-pro',
      'google/gemini-2.5-pro-preview',
      'openai/gpt-4o',
      'openai/gpt-4o-mini',
      'openai/o3',
      'openai/gpt-6-sol',
      'openai/gpt-6.2-astra',
      'openai/gpt-6.3-astra',
      'anthropic/claude-sonnet-4',
      'anthropic/claude-opus-4',
      'anthropic/claude-sonnet-5.5',
      'anthropic/claude-sonnet-5.6',
      'anthropic/claude-opus-5.5',
      'anthropic/claude-opus-5.6',
      'anthropic/claude-haiku-5.5',
      'deepseek/deepseek-v4.1-flash',
      'qwen/qwen-4-max',
      'meta-llama/llama-4-scout',
      'nvidia/llama-3.3-nemotron-super-49b-v1.5',
      'nvidia/nemotron-4-mini',
      'mistralai/mistral-5-flash',
      'mistralai/mistral-5-nano',
    ];

    if (!ALLOWED_MODELS.includes(model)) {
      applyHeaders(res, noStoreHeaders());
      return res.status(403).json({ error: 'Model not allowed' });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      applyHeaders(res, noStoreHeaders());
      return res.status(401).json({ error: 'OpenRouter API key not configured' });
    }

    const creditCost = getOpenRouterCreditCost(model);
    const creditCheck = await checkAndDeductCredits(authUser?.id, creditCost);
    if (!creditCheck.allowed) {
      applyHeaders(res, {
        'Access-Control-Expose-Headers': 'X-Credits-Remaining',
        'X-Credits-Remaining': String(creditCheck.remaining ?? 0),
        ...noStoreHeaders(),
      });
      return res.status(402).json({
        error: 'Insufficient AI generation credits. Please upgrade your plan or purchase a credit pack.',
        remaining: creditCheck.remaining ?? 0,
      });
    }

    const isGemini3 = typeof model === 'string' && model.startsWith('google/gemini-3');
    const isGemini4 = typeof model === 'string' && model.startsWith('google/gemini-4');
    const isFrontierReasoning = typeof model === 'string' && /claude-(?:opus|sonnet|haiku)-5\.|gpt-6\./i.test(model);
    const resolvedReasoning =
      sanitizeReasoning(reasoning) ??
      (isGemini3
        ? { effort: 'minimal', exclude: true }
        : isGemini4 || isFrontierReasoning
          ? { effort: 'low', exclude: true }
          : undefined);
    const safeTools = sanitizeTools(tools);
    const safeToolChoice = safeTools ? sanitizeToolChoice(tool_choice) : undefined;

    const VERIFIED_MODEL_FALLBACKS: Record<string, string> = {
      'anthropic/claude-sonnet-5.6': 'anthropic/claude-sonnet-5.5',
      'anthropic/claude-opus-5.6': 'anthropic/claude-opus-5.5',
      'anthropic/claude-sonnet-5.5': 'anthropic/claude-sonnet-4',
      'anthropic/claude-opus-5.5': 'anthropic/claude-opus-4',
      'anthropic/claude-haiku-5.5': 'google/gemini-2.5-flash',
      'google/gemini-4-neon': 'google/gemini-2.5-pro',
      'google/gemini-4-hydrogen': 'google/gemini-2.5-pro',
      'google/gemini-4-carbon': 'google/gemini-2.5-flash',
      'google/gemini-4-argon': 'google/gemini-2.5-flash',
      'google/gemini-3.8-flash': 'google/gemini-2.5-flash',
      'google/gemini-3.7-flash': 'google/gemini-2.5-flash',
      'google/gemini-3.6-flash': 'google/gemini-2.5-flash',
      'google/gemini-3.5-flash': 'google/gemini-2.5-flash',
      'google/gemini-3.5-flash-lite': 'google/gemini-2.5-flash-lite',
      'openai/gpt-6-sol': 'openai/gpt-4o',
      'openai/gpt-6.2-astra': 'openai/gpt-4o',
      'openai/gpt-6.3-astra': 'openai/gpt-6.2-astra',
      'deepseek/deepseek-v4.1-flash': 'google/gemini-2.5-flash',
      'qwen/qwen-4-max': 'anthropic/claude-sonnet-4',
      'nvidia/llama-3.3-nemotron-super-49b-v1.5': 'google/gemini-2.5-flash-lite',
      'nvidia/nemotron-4-mini': 'google/gemini-2.5-flash-lite',
      'mistralai/mistral-5-flash': 'google/gemini-2.5-flash-lite',
      'mistralai/mistral-5-nano': 'google/gemini-2.5-flash-lite',
    };

    const supportsTemperature = (targetModel: string) =>
      !/claude-(?:opus|sonnet|haiku)-5\.|gpt-6\.|\/o3\b/i.test(targetModel);

    const callUpstream = (targetModel: string) =>
      fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': origin,
          'X-Title': 'Kreathief',
        },
        body: JSON.stringify({
          model: targetModel,
          messages,
          max_tokens,
          ...(stream ? { stream: true } : {}),
          ...(supportsTemperature(targetModel) &&
            typeof temperature === 'number' &&
            temperature >= 0 &&
            temperature <= 2 && { temperature }),
          ...(body.response_format &&
            typeof body.response_format === 'object' && { response_format: body.response_format }),
          ...(resolvedReasoning && { reasoning: resolvedReasoning }),
          ...(safeTools && { tools: safeTools }),
          ...(safeToolChoice !== undefined && { tool_choice: safeToolChoice }),
        }),
        signal: controller.signal,
      });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55_000);
    let response: Response;
    try {
      response = await callUpstream(model);
      // Automatic 1-hop failover when an upstream OpenRouter model slug is unavailable (400/404)
      const fallbackModel = VERIFIED_MODEL_FALLBACKS[model];
      if (
        !response.ok &&
        (response.status === 400 || response.status === 404) &&
        fallbackModel &&
        fallbackModel !== model
      ) {
        console.warn('[OpenRouter API] Retrying with verified fallback model', {
          requested: model,
          fallback: fallbackModel,
          status: response.status,
        });
        response = await callUpstream(fallbackModel);
      }
    } catch (fetchErr) {
      clearTimeout(timeout);
      await refundCredits(authUser?.id, creditCost, 'openrouter_fetch_exception');
      throw fetchErr;
    }

    if (!response.ok) {
      clearTimeout(timeout);
      await refundCredits(authUser?.id, creditCost, `openrouter_http_${response.status}`);
      const errorText = await response.text();
      console.error('[OpenRouter API] Error', { status: response.status, error: errorText });
      applyHeaders(res, noStoreHeaders());
      return res.status(response.status).json({ error: `AI model error: ${response.status}` });
    }

    if (stream && response.body) {
      applyHeaders(res, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Access-Control-Expose-Headers': 'X-Credits-Remaining',
        ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
      });
      res.status(200);
      const reader = response.body.getReader();
      let emittedBytes = 0;
      try {
        let chunk = await reader.read();
        while (!chunk.done) {
          if (chunk.value && chunk.value.length > 0) {
            emittedBytes += chunk.value.length;
            res.write(Buffer.from(chunk.value));
          }
          chunk = await reader.read();
        }
      } catch (streamErr) {
        if (emittedBytes === 0) {
          await refundCredits(authUser?.id, creditCost, 'openrouter_stream_abort');
        }
        console.error('[OpenRouter API] Stream read failed', streamErr);
      } finally {
        clearTimeout(timeout);
        res.end();
      }
      return;
    }

    clearTimeout(timeout);
    const data = await response.json();
    applyHeaders(res, {
      'Access-Control-Expose-Headers': 'X-Credits-Remaining',
      ...(creditCheck.remaining !== null ? { 'X-Credits-Remaining': String(creditCheck.remaining) } : {}),
      ...noStoreHeaders(),
    });
    return res.status(200).json(data);
  } catch (error: unknown) {
    console.error('[OpenRouter API] Handler failed', error);
    applyHeaders(res, noStoreHeaders());
    return res.status(500).json({ error: 'Internal server error' });
  }
}
