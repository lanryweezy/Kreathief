/**
 * Permanent Media Persistence Service
 * Migrates temporary AI provider CDN URLs (fal.media, replicate.delivery, OpenAI blobs)
 * to permanent Supabase Storage URLs (when signed in) or durable inline data URIs (for
 * guest/local projects) so saved Kreathief projects never suffer broken image links.
 */

import { v4 as uuidv4 } from '../utils/uuid';
import { supabase } from '../lib/supabase/client';
import { log } from '../utils/log';

const TEMPORARY_MEDIA_HOST_PATTERN =
  /^https?:\/\/([^/]*\.)?(fal\.media|fal\.run|replicate\.delivery|oaidalleapiprodscus\.blob\.core\.windows\.net)\//i;

const MAX_INLINE_FALLBACK_BYTES = 1.5 * 1024 * 1024; // 1.5 MB
const FETCH_TIMEOUT_MS = 8000;

export function isTemporaryMediaUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') {
    return false;
  }
  return TEMPORARY_MEDIA_HOST_PATTERN.test(url.trim());
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert blob to data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

export interface PersistMediaOptions {
  folder?: string;
  fetchFn?: typeof fetch;
  uploadToStorageFn?: (blob: Blob, ext: string, folder: string) => Promise<string | null>;
  timeoutMs?: number;
  allowInlineDataUrl?: boolean;
}

function inferExtensionFromMimeOrUrl(mime: string, url: string): string {
  const lowerMime = (mime || '').toLowerCase();
  if (lowerMime.includes('video/mp4')) {
    return 'mp4';
  }
  if (lowerMime.includes('video/webm')) {
    return 'webm';
  }
  if (lowerMime.includes('video/quicktime')) {
    return 'mov';
  }
  if (lowerMime.includes('audio/mpeg') || lowerMime.includes('audio/mp3')) {
    return 'mp3';
  }
  if (lowerMime.includes('audio/wav') || lowerMime.includes('audio/x-wav')) {
    return 'wav';
  }
  if (lowerMime.includes('model/gltf-binary')) {
    return 'glb';
  }
  if (lowerMime.includes('jpeg') || lowerMime.includes('jpg')) {
    return 'jpg';
  }
  if (lowerMime.includes('webp')) {
    return 'webp';
  }
  const cleanUrl = url.split('?')[0].toLowerCase();
  if (cleanUrl.endsWith('.mp4')) {
    return 'mp4';
  }
  if (cleanUrl.endsWith('.webm')) {
    return 'webm';
  }
  if (cleanUrl.endsWith('.mp3')) {
    return 'mp3';
  }
  if (cleanUrl.endsWith('.wav')) {
    return 'wav';
  }
  if (cleanUrl.endsWith('.glb')) {
    return 'glb';
  }
  return 'png';
}

async function defaultUploadToSupabaseStorage(blob: Blob, ext: string, folder: string): Promise<string | null> {
  try {
    if (!supabase) {
      return null;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData?.session?.user?.id;
    if (!userId) {
      return null;
    }

    const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'exploded';
    const filePath = `users/${userId}/${safeFolder}/${uuidv4()}.${ext}`;
    const fallbackMime =
      ext === 'mp4'
        ? 'video/mp4'
        : ext === 'webm'
          ? 'video/webm'
          : ext === 'mp3'
            ? 'audio/mpeg'
            : ext === 'wav'
              ? 'audio/wav'
              : ext === 'glb'
                ? 'model/gltf-binary'
                : `image/${ext}`;
    const { error } = await supabase.storage.from('assets').upload(filePath, blob, {
      contentType: blob.type || fallbackMime,
      upsert: false,
    });
    if (error) {
      return null;
    }
    const { data: publicData } = supabase.storage.from('assets').getPublicUrl(filePath);
    return publicData?.publicUrl || null;
  } catch {
    return null;
  }
}

/**
 * Persists a temporary AI-generated media URL into permanent storage or a durable data URI.
 * Always resolves cleanly (falls back to the original URL on error).
 */
export async function persistTemporaryMediaUrl(url: string, options: PersistMediaOptions = {}): Promise<string> {
  if (!isTemporaryMediaUrl(url)) {
    return url;
  }

  const folder = options.folder || 'exploded';
  const fetchImpl = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
  if (!fetchImpl) {
    return url;
  }

  const timeoutMs = options.timeoutMs && options.timeoutMs > 0 ? options.timeoutMs : FETCH_TIMEOUT_MS;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetchImpl(url, controller ? { signal: controller.signal } : undefined);
    if (!response.ok) {
      return url;
    }

    const blob = await response.blob();
    const mime = (blob.type || '').toLowerCase();
    const ext = inferExtensionFromMimeOrUrl(mime, url);

    const uploader = options.uploadToStorageFn || defaultUploadToSupabaseStorage;
    const permanentUrl = await uploader(blob, ext, folder);
    if (permanentUrl) {
      return permanentUrl;
    }

    const allowInline =
      options.allowInlineDataUrl !== false &&
      !mime.startsWith('video/') &&
      ext !== 'mp4' &&
      ext !== 'webm' &&
      ext !== 'glb';
    if (allowInline && blob.size > 0 && blob.size <= MAX_INLINE_FALLBACK_BYTES && typeof FileReader !== 'undefined') {
      return await blobToDataUrl(blob);
    }

    return url;
  } catch (err) {
    log.warn('[AssetPersistence] Could not persist temporary media URL, keeping original', {
      error: err instanceof Error ? err.message : String(err),
    });
    return url;
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
