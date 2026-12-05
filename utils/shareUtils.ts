import { ActiveShareSession, Project, ReviewApprovalRecord } from '../types';
import { log } from './log';
import { buildShortReviewUrl, computeProjectVersionHash, generateShortSlug, isShareExpired } from './reviewUtils';

const LOCAL_SHORT_SHARES_KEY = 'kreathief_local_short_shares_v1';

export interface ShortShareOptions {
  password?: string;
  expiresInDays?: number | null;
  mode?: 'view' | 'comment';
  notifyEmail?: string;
  notifyWebhookUrl?: string;
}

export interface ShortShareResult {
  slug: string;
  url: string;
  reviewUrl: string;
  versionHash: string;
  expiresAt: string | null;
  hasPassword: boolean;
  mode: 'view' | 'comment';
  notifyConfigured: boolean;
  isServerBacked: boolean;
  fallbackCompressedUrl?: string;
}

export type ResolvedShortShare =
  | {
      status: 'ok';
      project: Project;
      slug: string;
      versionHash: string;
      mode: 'view' | 'comment';
      expiresAt: string | null;
      hasPassword: boolean;
      notifyConfigured: boolean;
      approval: ReviewApprovalRecord | null;
      session: ActiveShareSession;
    }
  | {
      status: 'password_required';
      slug: string;
      projectName: string;
      mode: 'view' | 'comment';
      expiresAt: string | null;
      approval: ReviewApprovalRecord | null;
    }
  | {
      status: 'invalid_password';
      slug: string;
      error: string;
    }
  | {
      status: 'expired';
      slug: string;
      expiresAt?: string | null;
    }
  | {
      status: 'not_found';
      slug: string;
      error?: string;
    };

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...Array.from(slice));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(encoded: string): Uint8Array<ArrayBuffer> {
  let base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padding = base64.length % 4;
  if (padding) {
    base64 += '='.repeat(4 - padding);
  }
  const binaryString = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binaryString.length));
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function getAccessTokenSafe(): Promise<string | null> {
  try {
    const { supabase } = await import('../lib/supabase/client');
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

function saveLocalShortShare(entry: {
  slug: string;
  project: Project;
  versionHash: string;
  mode: 'view' | 'comment';
  expiresAt: string | null;
}) {
  if (typeof localStorage === 'undefined') {
    return;
  }
  try {
    const raw = localStorage.getItem(LOCAL_SHORT_SHARES_KEY);
    const parsed: Record<string, any> = raw ? JSON.parse(raw) : {};
    const keys = Object.keys(parsed);
    if (keys.length >= 5) {
      const oldest = keys[0];
      delete parsed[oldest];
    }
    parsed[entry.slug] = {
      ...entry,
      createdAt: Date.now(),
    };
    localStorage.setItem(LOCAL_SHORT_SHARES_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore quota errors in local cache fallback
  }
}

function readLocalShortShare(slug: string): any | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  try {
    const raw = localStorage.getItem(LOCAL_SHORT_SHARES_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return parsed?.[slug] || null;
  } catch {
    return null;
  }
}

/**
 * Serializes and compresses a Project into a shareable URL string.
 * Uses CompressionStream (GZIP) when stream APIs are available, falling back to UTF-8 Base64URL.
 */
export const generateShareLink = async (project: Project): Promise<string> => {
  try {
    const stateToShare = {
      id: project.id,
      name: project.name,
      state: project.state,
      v: 2,
    };

    const jsonString = JSON.stringify(stateToShare);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kreathief.com';
    const url = new URL('/editor', origin);

    const rawBlob = typeof Blob !== 'undefined' ? new Blob([jsonString]) : null;
    const canGzip =
      rawBlob !== null &&
      typeof rawBlob.stream === 'function' &&
      typeof CompressionStream !== 'undefined' &&
      typeof Response !== 'undefined';

    if (canGzip && rawBlob) {
      const stream = rawBlob.stream().pipeThrough(new CompressionStream('gzip'));
      const compressedBlob = await new Response(stream).blob();
      const buffer = await compressedBlob.arrayBuffer();
      url.searchParams.set('share', uint8ArrayToBase64Url(new Uint8Array(buffer)));
      url.searchParams.set('v', 'z1');
    } else {
      const utf8 = new TextEncoder().encode(jsonString);
      url.searchParams.set('share', uint8ArrayToBase64Url(utf8));
      url.searchParams.set('v', 'u1');
    }

    return url.toString();
  } catch (err) {
    log.error('Failed to generate share link:', err);
    throw new Error('Could not generate share link.');
  }
};

/**
 * Parses and decompresses a project from a URL share string.
 */
export const parseShareLink = async (currentUrl: string): Promise<Project | null> => {
  try {
    const url = new URL(currentUrl);
    const shareData = url.searchParams.get('share');
    const version = url.searchParams.get('v');

    if (!shareData) {
      return null;
    }

    let jsonString = '';

    if (version === 'z1' && typeof DecompressionStream !== 'undefined') {
      const bytes = base64UrlToUint8Array(shareData);
      const gzBlob = new Blob([bytes]);
      if (typeof gzBlob.stream === 'function') {
        const stream = gzBlob.stream().pipeThrough(new DecompressionStream('gzip'));
        const decompressedBlob = await new Response(stream).blob();
        jsonString = await decompressedBlob.text();
      } else {
        jsonString = await new Response(new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'))).text();
      }
    } else if (version === 'u1') {
      jsonString = new TextDecoder().decode(base64UrlToUint8Array(shareData));
    } else {
      jsonString = atob(shareData);
    }

    const data = JSON.parse(jsonString);

    return {
      id: typeof data.id === 'string' && data.id.trim() ? data.id : `shared_${Date.now()}`,
      name: data.name || 'Shared Design',
      updatedAt: Date.now(),
      state: data.state,
    } as Project;
  } catch (err) {
    log.error('Failed to parse share link:', err);
    return null;
  }
};

/**
 * Creates a server-backed short share link (/r/:slug) with optional password, expiry, and notification config.
 */
export async function createShortShareLink(
  project: Project,
  options: ShortShareOptions = {}
): Promise<ShortShareResult> {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://kreathief.com';
  const mode: 'view' | 'comment' = options.mode === 'view' ? 'view' : 'comment';
  const versionHash = await computeProjectVersionHash({
    artboards: project.state?.artboards || [],
    canvasBackgroundColor: project.state?.canvasBackgroundColor || '#ffffff',
    canvasSize: project.state?.canvasSize || { width: 1080, height: 1080, name: 'Square' },
  });

  const token = await getAccessTokenSafe();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let serverFailedWithFallback = false;
  try {
    const res = await fetch('/api/share-link', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        projectId: project.id,
        projectName: project.name || 'Untitled Design',
        state: project.state,
        versionHash,
        mode,
        password: options.password || undefined,
        expiresInDays: options.expiresInDays ?? undefined,
        notifyEmail: options.notifyEmail?.trim() || undefined,
        notifyWebhookUrl: options.notifyWebhookUrl?.trim() || undefined,
      }),
    });

    const payload = await res.json().catch(() => ({}));
    if (res.ok && payload?.slug) {
      const shortUrl = payload.shortUrl || buildShortReviewUrl(origin, payload.slug, { mode });
      const reviewUrl = payload.reviewUrl || buildShortReviewUrl(origin, payload.slug, { mode: 'comment' });
      return {
        slug: payload.slug,
        url: shortUrl,
        reviewUrl,
        versionHash: payload.versionHash || versionHash,
        expiresAt: payload.expiresAt || null,
        hasPassword: Boolean(payload.hasPassword),
        mode: payload.mode === 'view' ? 'view' : 'comment',
        notifyConfigured: Boolean(payload.notifyConfigured),
        isServerBacked: true,
      };
    }

    if (res.status === 503 || payload?.fallbackRequired) {
      serverFailedWithFallback = true;
    } else {
      throw new Error(payload?.error || `Failed to create short link (HTTP ${res.status}).`);
    }
  } catch (err: any) {
    if (serverFailedWithFallback || err?.name === 'TypeError' || /fetch/i.test(err?.message || '')) {
      serverFailedWithFallback = true;
    } else {
      throw err;
    }
  }

  if (options.password && options.password.trim()) {
    throw new Error('Server storage is required for password-protected links.');
  }

  const fallbackSlug = generateShortSlug(8);
  const expiresAt =
    options.expiresInDays && options.expiresInDays > 0
      ? new Date(Date.now() + options.expiresInDays * 24 * 60 * 60 * 1000).toISOString()
      : null;

  saveLocalShortShare({
    slug: fallbackSlug,
    project,
    versionHash,
    mode,
    expiresAt,
  });

  const fallbackCompressedUrl = await generateShareLink(project).catch(() => undefined);
  return {
    slug: fallbackSlug,
    url: buildShortReviewUrl(origin, fallbackSlug, { mode }),
    reviewUrl: buildShortReviewUrl(origin, fallbackSlug, { mode: 'comment' }),
    versionHash,
    expiresAt,
    hasPassword: false,
    mode,
    notifyConfigured: false,
    isServerBacked: false,
    fallbackCompressedUrl,
  };
}

export function saveReviewSessionToken(slug: string, token: string): void {
  if (typeof sessionStorage === 'undefined' || !slug || !token) {
    return;
  }
  try {
    sessionStorage.setItem(`kreathief_review_token_${slug}`, token);
  } catch {
    // Ignore private-mode storage restrictions
  }
}

export function getReviewSessionToken(slug?: string | null): string | null {
  if (typeof sessionStorage === 'undefined' || !slug) {
    return null;
  }
  try {
    return sessionStorage.getItem(`kreathief_review_token_${slug}`);
  } catch {
    return null;
  }
}

/**
 * Resolves a short share link (/r/:slug), supporting password unlock via POST body and expiry validation.
 */
export async function resolveShortShareLink(slug: string, password?: string): Promise<ResolvedShortShare> {
  const cleanSlug = (slug || '').trim();
  if (!cleanSlug) {
    return { status: 'not_found', slug: cleanSlug, error: 'Missing share link identifier.' };
  }

  let canFallbackToLocal = false;

  try {
    const res =
      typeof password === 'string' && password.length > 0
        ? await fetch('/api/share-link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'unlock', slug: cleanSlug, password }),
          })
        : await fetch(`/api/share-link?slug=${encodeURIComponent(cleanSlug)}`, {
            method: 'GET',
          });

    const payload = await res.json().catch(() => ({}));

    if (res.status === 503 || payload?.fallbackRequired) {
      canFallbackToLocal = true;
    } else if (res.status === 410 || payload?.expired) {
      return { status: 'expired', slug: cleanSlug, expiresAt: payload?.expiresAt || null };
    } else if (res.status === 404) {
      return { status: 'not_found', slug: cleanSlug, error: payload?.error };
    } else if (res.status === 401) {
      return { status: 'invalid_password', slug: cleanSlug, error: payload?.error || 'Incorrect password.' };
    } else if (!res.ok) {
      return { status: 'not_found', slug: cleanSlug, error: payload?.error || 'Could not load shared design.' };
    } else if (payload?.requiresPassword) {
      return {
        status: 'password_required',
        slug: payload.slug || cleanSlug,
        projectName: payload.projectName || 'Shared Design',
        mode: payload.mode === 'view' ? 'view' : 'comment',
        expiresAt: payload.expiresAt || null,
        approval: payload.approval || null,
      };
    } else if (payload?.state) {
      const mode: 'view' | 'comment' = payload.mode === 'view' ? 'view' : 'comment';
      const resolvedSlug = payload.slug || cleanSlug;
      if (typeof payload.reviewToken === 'string' && payload.reviewToken) {
        saveReviewSessionToken(resolvedSlug, payload.reviewToken);
      }
      const versionHash = payload.versionHash || '';
      const project: Project = {
        id: payload.projectId || `shared_${resolvedSlug}`,
        name: payload.projectName || 'Shared Design',
        updatedAt: Date.now(),
        state: payload.state,
      };
      return {
        status: 'ok',
        project,
        slug: resolvedSlug,
        versionHash,
        mode,
        expiresAt: payload.expiresAt || null,
        hasPassword: Boolean(payload.hasPassword),
        notifyConfigured: Boolean(payload.notifyConfigured),
        approval: payload.approval || null,
        session: {
          slug: resolvedSlug,
          versionHash,
          mode,
          expiresAt: payload.expiresAt || null,
          hasPassword: Boolean(payload.hasPassword),
          notifyConfigured: Boolean(payload.notifyConfigured),
        },
      };
    }
  } catch {
    canFallbackToLocal = true;
  }

  if (canFallbackToLocal) {
    const localEntry = readLocalShortShare(cleanSlug);
    if (localEntry?.project?.state) {
      if (isShareExpired(localEntry.expiresAt)) {
        return { status: 'expired', slug: cleanSlug, expiresAt: localEntry.expiresAt };
      }
      const mode: 'view' | 'comment' = localEntry.mode === 'view' ? 'view' : 'comment';
      return {
        status: 'ok',
        project: localEntry.project,
        slug: cleanSlug,
        versionHash: localEntry.versionHash || '',
        mode,
        expiresAt: localEntry.expiresAt || null,
        hasPassword: false,
        notifyConfigured: false,
        approval: null,
        session: {
          slug: cleanSlug,
          versionHash: localEntry.versionHash || '',
          mode,
          expiresAt: localEntry.expiresAt || null,
          hasPassword: false,
          notifyConfigured: false,
        },
      };
    }
  }

  return { status: 'not_found', slug: cleanSlug, error: 'Share link was not found.' };
}
