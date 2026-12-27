import type { PremiumGraphicPack } from '../constants/premiumGraphicPacks';
import { getCachedNb3Catalog, loadNb3Catalog, loadNb3StudioPacks } from './nb3PackCatalogLoader';
import { db as supabase } from '../lib/supabase/client';
import { log } from '../utils/log';

export interface Studio3DAssetHit {
  id: string;
  name: string;
  src: string;
  thumbSrc: string;
  packId: string;
  packTitle: string;
  keywords: string[];
  source: 'local-nb3' | 'cloud-nb3' | 'simready-3d' | 'human-cutouts';
  license?: string;
}

interface CloudAssetsApiResponse {
  items?: Array<{
    id: string;
    packId: string;
    packTitle: string;
    category: string;
    name: string;
    src: string;
    thumbSrc?: string;
    keywords?: string[];
  }>;
  packs?: Array<{
    id: string;
    title: string;
    badge?: string;
    accentColor?: string;
    category?: string;
    items: Array<{
      id: string;
      name: string;
      src: string;
      thumbSrc?: string;
      svgData: '';
      keywords: string[];
    }>;
  }>;
  total?: number;
  storageProvider?: 'r2' | 'supabase' | 'none';
}

let cachedCloudPacks: { data: PremiumGraphicPack[]; expiresAt: number } | null = null;
let inFlightCloudPacksPromise: Promise<PremiumGraphicPack[]> | null = null;
const CLOUD_CACHE_TTL_MS = 5 * 60 * 1000;
const CLOUD_SESSION_CACHE_KEY = 'kreathief_cloud_studio_packs_v6';
const CLOUD_SESSION_TTL_MS = 15 * 60 * 1000;

function readSessionCloudPacks(): { data: PremiumGraphicPack[]; isFresh: boolean } | null {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(CLOUD_SESSION_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as { data?: PremiumGraphicPack[]; savedAt?: number };
    if (!Array.isArray(parsed?.data) || parsed.data.length === 0) {
      return null;
    }
    const age = Date.now() - (parsed.savedAt || 0);
    return { data: parsed.data, isFresh: age < CLOUD_SESSION_TTL_MS };
  } catch {
    return null;
  }
}

function writeSessionCloudPacks(packs: PremiumGraphicPack[]): void {
  if (typeof window === 'undefined' || !window.sessionStorage || packs.length === 0) {
    return;
  }
  try {
    window.sessionStorage.setItem(CLOUD_SESSION_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), data: packs }));
  } catch {
    // Ignore storage quota errors on private/constrained browsers
  }
}

interface DirectSupabaseAssetRow {
  id: string;
  pack_id: string;
  pack_title: string;
  pack_badge?: string | null;
  pack_accent?: string | null;
  name: string;
  thumb_url?: string | null;
  full_url: string;
  keywords?: string[] | null;
}

async function fetchCloudStudioPacksDirectSupabase(): Promise<PremiumGraphicPack[]> {
  const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL || '').replace(/\\n/g, '').trim().replace(/\/+$/, '');
  const supabaseAnonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').replace(/\\n/g, '').trim();
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('placeholder')) {
    return [];
  }

  const headers: Record<string, string> = {
    apikey: supabaseAnonKey,
  };
  if (supabaseAnonKey.split('.').length === 3) {
    headers.Authorization = `Bearer ${supabaseAnonKey}`;
  }

  const rows: DirectSupabaseAssetRow[] = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 15000; offset += pageSize) {
    const params = new URLSearchParams({
      select: 'id,pack_id,pack_title,pack_badge,pack_accent,name,thumb_url,full_url,keywords',
      is_public: 'eq.true',
      order: 'created_at.desc',
      limit: String(pageSize),
      offset: String(offset),
    });
    const res = await fetch(`${supabaseUrl}/rest/v1/studio_assets?${params.toString()}`, { headers });
    if (!res.ok) {
      break;
    }
    const chunk = (await res.json()) as DirectSupabaseAssetRow[];
    if (!Array.isArray(chunk) || chunk.length === 0) {
      break;
    }
    rows.push(...chunk);
    if (chunk.length < pageSize) {
      break;
    }
  }

  const packMap = new Map<string, PremiumGraphicPack>();
  for (const row of rows) {
    if (!row.pack_id || !row.full_url) {
      continue;
    }
    let pack = packMap.get(row.pack_id);
    if (!pack) {
      pack = {
        id: row.pack_id,
        title: row.pack_title || row.pack_id,
        subtitle: 'Cloud-hosted Studio AI 3D transparent cutouts',
        accentColor: row.pack_accent || '#7c3aed',
        badge: row.pack_badge || 'STUDIO 3D',
        items: [],
      };
      packMap.set(row.pack_id, pack);
    }
    pack.items.push({
      id: row.id,
      name: row.name,
      src: row.full_url,
      thumbSrc: row.thumb_url || row.full_url,
      svgData: '',
      keywords: Array.isArray(row.keywords) ? row.keywords : [],
    });
  }

  return Array.from(packMap.values()).map((pack) => ({
    ...pack,
    subtitle: `${pack.items.length} cloud-hosted Studio AI 3D transparent cutouts`,
  }));
}

async function fetchCloudStudioPacksNetwork(): Promise<PremiumGraphicPack[]> {
  if (inFlightCloudPacksPromise) {
    return inFlightCloudPacksPromise;
  }
  inFlightCloudPacksPromise = (async () => {
    try {
      let packs: PremiumGraphicPack[] = [];
      const res = await fetch('/api/assets?limit=15000');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const json = (await res.json()) as CloudAssetsApiResponse;
        packs = (json.packs || [])
          .filter((p) => Array.isArray(p.items) && p.items.length > 0)
          .map((p) => ({
            id: p.id,
            title: p.title,
            subtitle: `${p.items.length} cloud-hosted Studio AI 3D transparent cutouts`,
            accentColor: p.accentColor || '#7c3aed',
            badge: p.badge || 'STUDIO 3D',
            items: p.items.map((item) => ({
              id: item.id,
              name: item.name,
              src: item.src,
              thumbSrc: item.thumbSrc || item.src,
              svgData: '',
              keywords: item.keywords || [],
            })),
          }));
      }

      if (packs.length === 0) {
        packs = await fetchCloudStudioPacksDirectSupabase();
      }

      if (packs.length > 0) {
        cachedCloudPacks = {
          data: packs,
          expiresAt: Date.now() + CLOUD_CACHE_TTL_MS,
        };
        writeSessionCloudPacks(packs);
      }
      return packs;
    } catch (err) {
      log.warn('[cloudAssetsService] Failed to fetch /api/assets, trying Supabase fallback', err);
      try {
        const fallbackPacks = await fetchCloudStudioPacksDirectSupabase();
        if (fallbackPacks.length > 0) {
          cachedCloudPacks = {
            data: fallbackPacks,
            expiresAt: Date.now() + CLOUD_CACHE_TTL_MS,
          };
          writeSessionCloudPacks(fallbackPacks);
        }
        return fallbackPacks;
      } catch {
        return [];
      }
    } finally {
      inFlightCloudPacksPromise = null;
    }
  })();
  return inFlightCloudPacksPromise;
}

/**
 * Fetches public cloud-hosted NB3 studio packs from /api/assets (Cloudflare R2 / Supabase Storage).
 * Uses in-flight request deduplication + stale-while-revalidate sessionStorage caching for instant repeat loads.
 * Fails silently with [] when the cloud catalog has not been populated yet.
 */
export async function fetchCloudStudioPacks(forceRefresh = false): Promise<PremiumGraphicPack[]> {
  if (!forceRefresh && cachedCloudPacks && Date.now() < cachedCloudPacks.expiresAt) {
    return cachedCloudPacks.data;
  }
  if (!forceRefresh) {
    const sessionHit = readSessionCloudPacks();
    if (sessionHit) {
      cachedCloudPacks = {
        data: sessionHit.data,
        expiresAt: Date.now() + CLOUD_CACHE_TTL_MS,
      };
      if (!sessionHit.isFresh) {
        void fetchCloudStudioPacksNetwork();
      }
      return sessionHit.data;
    }
  }
  return fetchCloudStudioPacksNetwork();
}

export interface ScoredStudio3DAssetHit {
  score: number;
  matchedTokens: number;
  hit: Studio3DAssetHit;
}

const GENERIC_3D_STOPWORDS = new Set([
  'the',
  'and',
  'with',
  'for',
  'from',
  'into',
  'this',
  'that',
  'design',
  'poster',
  'flyer',
  'banner',
  'ad',
  'card',
  'image',
  'hero',
  'cutout',
  'prop',
  'object',
  'studio',
  'luxury',
  'modern',
  'editorial',
  'isolated',
  'transparent',
  'background',
  '3d',
  'nb3',
]);

/**
 * Synchronous, zero-latency scored matcher over all 440 genuine local NB3 transparent WebP 3D cutouts.
 * Returns both relevance score and distinct domain-token match count so orchestrators only ground
 * high-confidence object matches and never substitute unrelated subjects.
 */
export function searchLocalNb3CutoutsScored(query: string, limit = 12): ScoredStudio3DAssetHit[] {
  const cleanQuery = query.trim().toLowerCase();
  if (!cleanQuery) {
    return [];
  }
  const tokens = Array.from(
    new Set(
      cleanQuery
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3 && !GENERIC_3D_STOPWORDS.has(t))
    )
  );
  if (tokens.length === 0) {
    return [];
  }

  const scored: ScoredStudio3DAssetHit[] = [];
  const cachedNb3Packs = getCachedNb3Catalog()?.packs || [];
  if (cachedNb3Packs.length === 0) {
    void loadNb3Catalog();
  }

  for (const pack of cachedNb3Packs) {
    const lowerPack = pack.title.toLowerCase();
    for (const item of pack.items) {
      if (!item.src) {
        continue;
      }
      const lowerName = item.name.toLowerCase();
      const lowerKws = item.keywords.map((k) => k.toLowerCase());
      let score = 0;
      let matchedTokens = 0;

      if (lowerName === cleanQuery) {
        score += 100;
      } else if (lowerName.includes(cleanQuery)) {
        score += 55;
      }

      for (const token of tokens) {
        let tokenHit = false;
        if (lowerName.includes(token)) {
          score += 24;
          tokenHit = true;
        }
        if (lowerKws.some((k) => k === token)) {
          score += 22;
          tokenHit = true;
        } else if (lowerKws.some((k) => k.includes(token))) {
          score += 10;
          tokenHit = true;
        }
        if (lowerPack.includes(token)) {
          score += 8;
          tokenHit = true;
        }
        if (tokenHit) {
          matchedTokens += 1;
        }
      }

      if (score > 0) {
        scored.push({
          score,
          matchedTokens,
          hit: {
            id: item.id,
            name: item.name,
            src: item.src,
            thumbSrc: item.src,
            packId: pack.id,
            packTitle: pack.title,
            keywords: item.keywords,
            source: 'local-nb3',
          },
        });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score || b.matchedTokens - a.matchedTokens);
  return scored.slice(0, limit);
}

/**
 * Full-database cloud search against /api/assets?q=... so every tagged asset in Supabase/R2
 * is searchable even when the cloud catalog scales to tens of thousands of cutouts.
 */
export async function searchCloudStudioAssets(query: string, limit = 120): Promise<Studio3DAssetHit[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery || typeof fetch !== 'function') {
    return [];
  }
  try {
    const qs = new URLSearchParams();
    qs.set('q', cleanQuery);
    qs.set('limit', String(Math.min(500, Math.max(1, limit))));
    const res = await fetch(`/api/assets?${qs.toString()}`);
    if (!res.ok) {
      return [];
    }
    const json = (await res.json()) as CloudAssetsApiResponse;
    return (json.items || [])
      .filter((row) => Boolean(row.src))
      .map((row) => ({
        id: row.id,
        name: row.name,
        src: row.src,
        thumbSrc: row.thumbSrc || row.src,
        packId: row.packId,
        packTitle: row.packTitle,
        keywords: row.keywords || [],
        source: 'cloud-nb3' as const,
      }));
  } catch (err) {
    log.warn('[cloudAssetsService] Cloud search failed', err);
    return [];
  }
}

/**
 * Searches all built-in Nano Banana 3 transparent WebP 3D cutouts plus all cloud-hosted
 * studio_assets in R2 / Supabase Storage. Used by both ElementsPanel and the AI Design Agent.
 */
export async function searchStudio3DAssets(query: string, limit = 12): Promise<Studio3DAssetHit[]> {
  const cleanQuery = query.trim().toLowerCase();
  const tokens = cleanQuery.split(/\s+/).filter((t) => t.length >= 2);
  const scored: Array<{ score: number; hit: Studio3DAssetHit }> = [];
  const seenIds = new Set<string>();

  const scoreItem = (name: string, packTitle: string, keywords: string[]): number => {
    if (!cleanQuery) {
      return 1;
    }
    const lowerName = name.toLowerCase();
    const lowerPack = packTitle.toLowerCase();
    const lowerKws = keywords.map((k) => k.toLowerCase());
    let score = 0;

    if (lowerName === cleanQuery) {
      score += 100;
    } else if (lowerName.includes(cleanQuery)) {
      score += 60;
    }
    if (lowerPack.includes(cleanQuery)) {
      score += 30;
    }
    if (lowerKws.some((k) => k === cleanQuery)) {
      score += 50;
    }

    for (const token of tokens) {
      if (lowerName.includes(token)) {
        score += 22;
      }
      if (lowerKws.some((k) => k === token)) {
        score += 18;
      } else if (lowerKws.some((k) => k.includes(token))) {
        score += 10;
      }
      if (lowerPack.includes(token)) {
        score += 8;
      }
    }
    return score;
  };

  const localNb3Packs = await loadNb3StudioPacks();
  for (const pack of localNb3Packs) {
    for (const item of pack.items) {
      if (!item.src) {
        continue;
      }
      const score = scoreItem(item.name, pack.title, item.keywords);
      if (score > 0) {
        seenIds.add(item.id);
        scored.push({
          score,
          hit: {
            id: item.id,
            name: item.name,
            src: item.src,
            thumbSrc: item.src,
            packId: pack.id,
            packTitle: pack.title,
            keywords: item.keywords,
            source: 'local-nb3',
          },
        });
      }
    }
  }

  // Merge cloud-hosted studio_assets when available
  if (typeof fetch === 'function' && typeof window !== 'undefined') {
    try {
      const qs = new URLSearchParams();
      if (cleanQuery) {
        qs.set('q', cleanQuery);
      }
      qs.set('limit', String(Math.min(200, Math.max(60, limit * 3))));
      const res = await fetch(`/api/assets?${qs.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as CloudAssetsApiResponse;
        for (const row of json.items || []) {
          if (seenIds.has(row.id) || !row.src) {
            continue;
          }
          seenIds.add(row.id);
          const score = Math.max(15, scoreItem(row.name, row.packTitle || '', row.keywords || []));
          scored.push({
            score,
            hit: {
              id: row.id,
              name: row.name,
              src: row.src,
              thumbSrc: row.thumbSrc || row.src,
              packId: row.packId,
              packTitle: row.packTitle,
              keywords: row.keywords || [],
              source: 'cloud-nb3',
            },
          });
        }
      }
    } catch {
      // Non-fatal: local 440 NB3 cutouts always work offline
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.hit);
}

/**
 * Looks up a single NB3 3D cutout by exact ID across the built-in 440 NB3 library or cached cloud packs.
 */
export function findStudio3DAssetById(assetId: string): Studio3DAssetHit | null {
  const cachedNb3Packs = getCachedNb3Catalog()?.packs || [];
  if (cachedNb3Packs.length === 0) {
    void loadNb3Catalog();
  }
  for (const pack of cachedNb3Packs) {
    const found = pack.items.find((i) => i.id === assetId);
    if (found && found.src) {
      return {
        id: found.id,
        name: found.name,
        src: found.src,
        thumbSrc: found.src,
        packId: pack.id,
        packTitle: pack.title,
        keywords: found.keywords,
        source: 'local-nb3',
      };
    }
  }
  if (cachedCloudPacks) {
    for (const pack of cachedCloudPacks.data) {
      const found = pack.items.find((i) => i.id === assetId);
      if (found && found.src) {
        return {
          id: found.id,
          name: found.name,
          src: found.src,
          thumbSrc: found.src,
          packId: pack.id,
          packTitle: pack.title,
          keywords: found.keywords,
          source: 'cloud-nb3',
        };
      }
    }
  }
  return null;
}

/**
 * Calls POST /api/assets ("Generate-Once, Serve-Forever") to generate a generic 3D NB3 cutout,
 * store it permanently in Cloudflare R2 / Supabase Storage, and return its CDN URL.
 */
export async function generateAndCacheCloud3DAsset(
  prompt: string,
  options?: { name?: string; category?: string; packId?: string; packTitle?: string; keywords?: string[] }
): Promise<{
  cached: boolean;
  asset: { id: string; name: string; src: string; thumbSrc: string; packId: string };
} | null> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const sessionRes = await supabase?.auth?.getSession?.();
    const token = sessionRes?.data?.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch('/api/assets', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt,
        name: options?.name,
        category: options?.category,
        packId: options?.packId,
        packTitle: options?.packTitle,
        keywords: options?.keywords,
      }),
    });
    if (!res.ok) {
      return null;
    }
    const json = await res.json();
    cachedCloudPacks = null; // Bust cache so new asset appears immediately
    return json;
  } catch (err) {
    log.warn('[cloudAssetsService] Generate-Once cloud factory error', err);
    return null;
  }
}
