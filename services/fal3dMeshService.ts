/**
 * fal3dMeshService.ts
 * Image-to-3D Mesh (.glb) Service via `fal-ai/trellis` & `fal-ai/hunyuan3d/v2` (Task 18)
 *
 * Converts any 2D product photo or cutout into a rotatable, textured `.glb` 3D mesh asset
 * through the async `/api/fal` queue (10 credits), persists permanently to Supabase Storage
 * (`ai-3d-meshes`), and supports direct `.glb` file download + 3D preview capture to canvas.
 */

import { getFalModelCreditCost } from '../config/creditCosts';
import { authFetch } from '../utils/authFetch';
import { syncCreditsFromResponseHeaders } from '../utils/creditSync';
import { log } from '../utils/log';
import { persistTemporaryMediaUrl } from './assetPersistenceService';

export type Mesh3dModelId = 'fal-ai/trellis' | 'fal-ai/hunyuan3d/v2';
export type TrellisTextureSize = 512 | 1024 | 2048;

export interface Mesh3dModelSpec {
  id: Mesh3dModelId;
  label: string;
  shortLabel: string;
  badge: string;
  tagline: string;
  credits: number;
  supportsTextureSize: boolean;
}

export const MESH_3D_MODELS: readonly Mesh3dModelSpec[] = [
  {
    id: 'fal-ai/trellis',
    label: 'Trellis 3D PBR Mesh',
    shortLabel: 'Trellis 3D',
    badge: 'PBR GLB',
    tagline: 'Crisp textured PBR .glb meshes ideal for bottles, boxes, shoes & hardware',
    credits: getFalModelCreditCost('fal-ai/trellis'),
    supportsTextureSize: true,
  },
  {
    id: 'fal-ai/hunyuan3d/v2',
    label: 'Hunyuan3D v2 Studio',
    shortLabel: 'Hunyuan3D v2',
    badge: 'HD MESH',
    tagline: 'High-detail sculpted .glb geometry ideal for organic items, apparel & props',
    credits: getFalModelCreditCost('fal-ai/hunyuan3d/v2'),
    supportsTextureSize: false,
  },
] as const;

export function getMesh3dModelSpec(model: Mesh3dModelId | string): Mesh3dModelSpec {
  return MESH_3D_MODELS.find((m) => m.id === model) || MESH_3D_MODELS[0];
}

export type Mesh3dJobStage =
  | 'preparing'
  | 'submitting'
  | 'queued'
  | 'generating'
  | 'finalizing'
  | 'persisting'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface Mesh3dJobProgress {
  stage: Mesh3dJobStage;
  percent: number;
  message: string;
  requestId?: string;
  elapsedMs: number;
}

export type Fal3dMeshErrorCode = 'INSUFFICIENT_CREDITS' | 'CANCELLED' | 'INVALID_INPUT' | 'UPSTREAM_FAILED' | 'TIMEOUT';

export class Fal3dMeshError extends Error {
  readonly code: Fal3dMeshErrorCode;
  readonly status?: number;
  readonly creditsRefunded: number;

  constructor(
    message: string,
    opts: {
      code: Fal3dMeshErrorCode;
      status?: number;
      creditsRefunded?: number;
    }
  ) {
    super(message);
    this.name = 'Fal3dMeshError';
    this.code = opts.code;
    this.status = opts.status;
    this.creditsRefunded = opts.creditsRefunded ?? 0;
  }
}

export function create3dMeshJobController(): AbortController {
  return new AbortController();
}

export interface Generate3dMeshParams {
  model: Mesh3dModelId;
  imageUrl: string;
  textureSize?: TrellisTextureSize;
  meshSimplify?: number;
  texturedMesh?: boolean;
  signal?: AbortSignal;
  persistToSupabase?: boolean;
  persistFn?: (url: string) => Promise<string>;
  onProgress?: (progress: Mesh3dJobProgress) => void;
  pollIntervalMs?: number;
  maxPolls?: number;
}

export interface Generated3dMeshResult {
  glbUrl: string;
  rawProviderUrl: string;
  persisted: boolean;
  requestId: string;
  model: Mesh3dModelId;
  creditsUsed: number;
  fileSizeBytes?: number;
  sourceImageUrl: string;
}

/**
 * Extracts a `.glb` 3D mesh URL from Trellis or Hunyuan3D v2 response payloads.
 */
export function extractGlbUrlFromFalResponse(data: unknown): { url: string | null; fileSizeBytes?: number } {
  if (!data || typeof data !== 'object') {
    return { url: null };
  }
  const obj = data as Record<string, unknown>;
  const dataObj = (obj.data as Record<string, unknown> | undefined) || {};
  const outputObj = (obj.output as Record<string, unknown> | undefined) || {};

  const meshContainers = [
    obj.model_mesh,
    obj.model_glb,
    obj.mesh,
    dataObj.model_mesh,
    dataObj.model_glb,
    dataObj.mesh,
    outputObj.model_mesh,
    outputObj.model_glb,
    outputObj.mesh,
  ];

  for (const container of meshContainers) {
    if (container && typeof container === 'object') {
      const rec = container as Record<string, unknown>;
      if (typeof rec.url === 'string' && rec.url.trim()) {
        const size = typeof rec.file_size === 'number' && Number.isFinite(rec.file_size) ? rec.file_size : undefined;
        return { url: rec.url.trim(), fileSizeBytes: size };
      }
    }
  }

  const directCandidates = [obj.glb_url, obj.model_url, obj.url, dataObj.glb_url, outputObj.glb_url];
  for (const c of directCandidates) {
    if (typeof c === 'string' && c.trim()) {
      return { url: c.trim() };
    }
  }

  return { url: null };
}

/**
 * Builds the exact model-specific sanitized payload accepted by `/api/fal` for Trellis or Hunyuan3D v2.
 */
export function build3dMeshPayload(params: {
  model: Mesh3dModelId;
  imageUrl: string;
  textureSize?: TrellisTextureSize;
  meshSimplify?: number;
  texturedMesh?: boolean;
}): Record<string, unknown> {
  const imageUrl = params.imageUrl?.trim() || '';
  if (!imageUrl) {
    throw new Fal3dMeshError('Upload or select a 2D product photo or cutout first.', { code: 'INVALID_INPUT' });
  }

  if (params.model === 'fal-ai/hunyuan3d/v2') {
    return {
      input_image_url: imageUrl,
      textured_mesh: params.texturedMesh !== false,
    };
  }

  // Default: fal-ai/trellis
  const safeTex = params.textureSize === 512 || params.textureSize === 2048 ? params.textureSize : 1024;
  const safeSimplify =
    typeof params.meshSimplify === 'number' && Number.isFinite(params.meshSimplify)
      ? Number(Math.max(0.85, Math.min(0.98, params.meshSimplify)).toFixed(3))
      : 0.95;

  return {
    image_url: imageUrl,
    texture_size: safeTex,
    mesh_simplify: safeSimplify,
  };
}

async function resolveImageUrlFor3dFal(rawUrl: string): Promise<string> {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('blob:')) {
    return trimmed;
  }
  const res = await fetch(trimmed);
  if (!res.ok) {
    throw new Fal3dMeshError('Could not read local product image for 3D conversion.', { code: 'INVALID_INPUT' });
  }
  const blob = await res.blob();
  if (blob.size > 8 * 1024 * 1024) {
    throw new Fal3dMeshError('Product photo exceeds the 8MB upload limit for 3D mesh synthesis.', {
      code: 'INVALID_INPUT',
    });
  }
  const mime = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/png';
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

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new Fal3dMeshError('3D mesh conversion cancelled.', { code: 'CANCELLED' }));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new Fal3dMeshError('3D mesh conversion cancelled.', { code: 'CANCELLED' }));
    };
    const cleanup = () => signal?.removeEventListener('abort', onAbort);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new Fal3dMeshError('3D mesh conversion cancelled.', { code: 'CANCELLED' });
  }
}

/**
 * Converts a 2D product image or cutout into a textured `.glb` 3D mesh via `/api/fal`.
 */
export async function generate3dMeshFromImage(params: Generate3dMeshParams): Promise<Generated3dMeshResult> {
  const startedAt = Date.now();
  const spec = getMesh3dModelSpec(params.model);

  const emit = (stage: Mesh3dJobStage, percent: number, message: string, requestId?: string) => {
    params.onProgress?.({
      stage,
      percent: Math.max(0, Math.min(100, Math.round(percent))),
      message,
      requestId,
      elapsedMs: Date.now() - startedAt,
    });
  };

  throwIfAborted(params.signal);

  // Validate inputs before resolving blobs
  build3dMeshPayload({
    model: params.model,
    imageUrl: params.imageUrl,
    textureSize: params.textureSize,
    meshSimplify: params.meshSimplify,
    texturedMesh: params.texturedMesh,
  });

  emit('preparing', 5, 'Preparing 2D product image for 3D reconstruction...');
  const resolvedImageUrl = await resolveImageUrlFor3dFal(params.imageUrl);
  throwIfAborted(params.signal);

  const body = build3dMeshPayload({
    model: params.model,
    imageUrl: resolvedImageUrl,
    textureSize: params.textureSize,
    meshSimplify: params.meshSimplify,
    texturedMesh: params.texturedMesh,
  });

  emit('submitting', 12, `Submitting to ${spec.shortLabel}...`);

  let submitRes: Response;
  try {
    submitRes = await authFetch('/api/fal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'queue_submit', queueModel: params.model, body }),
      signal: params.signal,
    });
  } catch (err) {
    if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      emit('cancelled', 0, '3D mesh conversion cancelled.');
      throw new Fal3dMeshError('3D mesh conversion cancelled.', { code: 'CANCELLED' });
    }
    throw new Fal3dMeshError(err instanceof Error ? err.message : 'Failed to reach /api/fal.', {
      code: 'UPSTREAM_FAILED',
    });
  }

  syncCreditsFromResponseHeaders(submitRes);
  const submitData = (await submitRes.json().catch(() => ({}))) as Record<string, unknown>;

  if (!submitRes.ok) {
    const refunded = Number(submitData.creditsRefunded || 0);
    if (submitRes.status === 402) {
      const msg =
        typeof submitData.error === 'string'
          ? submitData.error
          : `Insufficient AI credits (${spec.credits} cr required for 3D mesh).`;
      emit('failed', 0, msg);
      throw new Fal3dMeshError(msg, { code: 'INSUFFICIENT_CREDITS', status: 402 });
    }
    const baseErr =
      typeof submitData.error === 'string' ? submitData.error : `3D mesh submission failed (${submitRes.status})`;
    const fullMsg = refunded > 0 ? `${baseErr} (${refunded} credits refunded).` : baseErr;
    emit('failed', 0, fullMsg);
    throw new Fal3dMeshError(fullMsg, {
      code: submitRes.status === 400 ? 'INVALID_INPUT' : 'UPSTREAM_FAILED',
      status: submitRes.status,
      creditsRefunded: refunded,
    });
  }

  let extracted = extractGlbUrlFromFalResponse(submitData);
  const requestId = typeof submitData.request_id === 'string' ? submitData.request_id : `mesh_${Date.now()}`;
  const jobOwnerToken = typeof submitData.jobOwnerToken === 'string' ? submitData.jobOwnerToken : undefined;

  if (!extracted.url) {
    if (!submitData.request_id || typeof submitData.request_id !== 'string') {
      throw new Fal3dMeshError('3D mesh queue did not return a request_id.', { code: 'UPSTREAM_FAILED' });
    }

    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    const pollIntervalMs = params.pollIntervalMs ?? (isTest ? 10 : 2500);
    const maxPolls = params.maxPolls ?? 90;

    emit('queued', 18, `Queued on 3D GPU cluster (${spec.shortLabel})...`, requestId);

    for (let i = 0; i < maxPolls; i++) {
      await sleepWithAbort(pollIntervalMs, params.signal);

      let statusRes: Response;
      try {
        statusRes = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'queue_status',
            queueModel: params.model,
            requestId,
            jobOwnerToken,
          }),
          signal: params.signal,
        });
      } catch (err) {
        if (params.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
          emit('cancelled', 0, '3D mesh conversion cancelled.', requestId);
          throw new Fal3dMeshError('3D mesh conversion cancelled.', { code: 'CANCELLED' });
        }
        continue;
      }

      if (!statusRes.ok) {
        continue;
      }

      const statusData = (await statusRes.json().catch(() => ({}))) as Record<string, unknown>;
      syncCreditsFromResponseHeaders(statusRes);
      const st = String(statusData.status || 'IN_PROGRESS').toUpperCase();

      if (st === 'IN_QUEUE') {
        emit('queued', Math.min(30, 18 + i * 2), 'Waiting for 3D reconstruction GPU...', requestId);
        continue;
      }

      if (st === 'IN_PROGRESS') {
        const pct = Math.min(86, 32 + Math.round((i / Math.max(1, Math.min(maxPolls, 30))) * 54));
        emit('generating', pct, 'Sculpting geometry & baking PBR textures (.glb)...', requestId);
        continue;
      }

      if (st === 'COMPLETED') {
        emit('finalizing', 90, 'Downloading generated .glb 3D mesh...', requestId);
        const resultRes = await authFetch('/api/fal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'queue_result',
            queueModel: params.model,
            requestId,
            jobOwnerToken,
          }),
          signal: params.signal,
        });
        syncCreditsFromResponseHeaders(resultRes);
        const resultData = (await resultRes.json().catch(() => ({}))) as Record<string, unknown>;
        if (!resultRes.ok) {
          const refunded = Number(resultData.creditsRefunded || 0);
          const msg =
            refunded > 0
              ? `3D mesh job failed (${refunded} credits refunded).`
              : `Failed to retrieve .glb mesh (${resultRes.status}).`;
          emit('failed', 0, msg, requestId);
          throw new Fal3dMeshError(msg, {
            code: 'UPSTREAM_FAILED',
            status: resultRes.status,
            creditsRefunded: refunded,
          });
        }
        extracted = extractGlbUrlFromFalResponse(resultData);
        if (!extracted.url) {
          emit('failed', 0, '3D reconstruction finished without a .glb asset URL.', requestId);
          throw new Fal3dMeshError('3D reconstruction finished without a .glb asset URL.', {
            code: 'UPSTREAM_FAILED',
          });
        }
        break;
      }

      if (st === 'FAILED' || st === 'CANCELLED' || st === 'ERROR') {
        const refunded = Number(statusData.creditsRefunded || 0);
        const detail = typeof statusData.error === 'string' ? statusData.error : '3D mesh conversion failed';
        const msg = refunded > 0 ? `${detail} (${refunded} credits refunded).` : detail;
        emit('failed', 0, msg, requestId);
        throw new Fal3dMeshError(msg, { code: 'UPSTREAM_FAILED', creditsRefunded: refunded });
      }
    }

    if (!extracted.url) {
      emit('failed', 0, '3D mesh conversion timed out.', requestId);
      throw new Fal3dMeshError('3D mesh conversion timed out.', { code: 'TIMEOUT' });
    }
  }

  throwIfAborted(params.signal);

  const rawProviderUrl = extracted.url;
  let finalGlbUrl = rawProviderUrl;
  let persisted = false;

  if (params.persistToSupabase !== false) {
    emit('persisting', 95, 'Saving .glb 3D mesh to Kreathief Cloud...', requestId);
    try {
      const saved = params.persistFn
        ? await params.persistFn(rawProviderUrl)
        : await persistTemporaryMediaUrl(rawProviderUrl, {
            folder: 'ai-3d-meshes',
            timeoutMs: 30_000,
            allowInlineDataUrl: false,
          });
      if (saved && saved !== rawProviderUrl) {
        finalGlbUrl = saved;
        persisted = true;
      }
    } catch (err) {
      log.warn('[Fal3dMesh] Supabase persistence fallback to provider URL', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  emit('completed', 100, 'Rotatable .glb 3D mesh ready.', requestId);

  return {
    glbUrl: finalGlbUrl,
    rawProviderUrl,
    persisted,
    requestId,
    model: params.model,
    creditsUsed: spec.credits,
    fileSizeBytes: extracted.fileSizeBytes,
    sourceImageUrl: params.imageUrl,
  };
}

/**
 * Triggers a clean browser download of a `.glb` 3D mesh file.
 */
export async function downloadGlbFile(glbUrl: string, filename = 'kreathief-product-3d.glb'): Promise<void> {
  if (!glbUrl || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  const safeName = filename.toLowerCase().endsWith('.glb') ? filename : `${filename}.glb`;
  try {
    const res = await fetch(glbUrl);
    if (res.ok) {
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objUrl), 10_000);
      return;
    }
  } catch {
    // Fallback to direct link navigation if CORS blocks blob fetch
  }

  const a = document.createElement('a');
  a.href = glbUrl;
  a.download = safeName;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
