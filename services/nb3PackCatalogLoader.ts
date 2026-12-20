import type { PremiumGraphicAsset, PremiumGraphicPack } from '../constants/premiumGraphicPacks';
import type { Studio3DProp } from '../constants/studioAssetsLibrary';
import { log } from '../utils/log';

export interface Nb3CatalogPayload {
  version: number;
  packs: PremiumGraphicPack[];
  christmasAssets: PremiumGraphicAsset[];
  studioProps: Studio3DProp[];
}

const NB3_CATALOG_URL = '/data/nb3-studio-packs.json';
const SESSION_CACHE_KEY = 'kreathief_nb3_catalog_v1';

let cachedCatalog: Nb3CatalogPayload | null = null;
let inFlightPromise: Promise<Nb3CatalogPayload> | null = null;

function readSessionCatalog(): Nb3CatalogPayload | null {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Nb3CatalogPayload;
    if (Array.isArray(parsed?.packs) && parsed.packs.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeSessionCatalog(payload: Nb3CatalogPayload): void {
  if (typeof window === 'undefined' || !window.sessionStorage || !payload.packs.length) {
    return;
  }
  try {
    window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore sessionStorage quota limits
  }
}

/**
 * Synchronous accessor returning the already-loaded NB3 pack catalog (or null if still loading).
 */
export function getCachedNb3Catalog(): Nb3CatalogPayload | null {
  if (cachedCatalog) {
    return cachedCatalog;
  }
  const fromSession = readSessionCatalog();
  if (fromSession) {
    cachedCatalog = fromSession;
    return cachedCatalog;
  }
  return null;
}

/**
 * Lazy-loads the 42-pack Studio 3D cutout catalog from /data/nb3-studio-packs.json so
 * the 4,870-line metadata array stays out of the initial JS bundle. Falls back gracefully
 * to dynamic module import in Node/Vitest or offline environments.
 */
export async function loadNb3Catalog(): Promise<Nb3CatalogPayload> {
  const existing = getCachedNb3Catalog();
  if (existing) {
    return existing;
  }
  if (inFlightPromise) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    try {
      if (typeof window !== 'undefined' && typeof fetch === 'function') {
        const res = await fetch(NB3_CATALOG_URL, { cache: 'force-cache' });
        if (res.ok) {
          const json = (await res.json()) as Nb3CatalogPayload;
          if (Array.isArray(json?.packs) && json.packs.length > 0) {
            cachedCatalog = {
              version: json.version || 1,
              packs: json.packs,
              christmasAssets: Array.isArray(json.christmasAssets) ? json.christmasAssets : [],
              studioProps: Array.isArray(json.studioProps) ? json.studioProps : [],
            };
            writeSessionCatalog(cachedCatalog);
            return cachedCatalog;
          }
        }
      }
    } catch (err) {
      log.warn('[nb3PackCatalogLoader] JSON fetch failed, falling back to dynamic chunk', err);
    }

    try {
      const mod = await import('../constants/nb3Studio2026Packs');
      cachedCatalog = {
        version: 1,
        packs: mod.NB3_2026_TREND_PACKS || [],
        christmasAssets: mod.NB3_CHRISTMAS_3D_ASSETS || [],
        studioProps: mod.NB3_STUDIO_3D_PROPS || [],
      };
      writeSessionCatalog(cachedCatalog);
      return cachedCatalog;
    } catch (err) {
      log.warn('[nb3PackCatalogLoader] Dynamic fallback failed', err);
      return { version: 1, packs: [], christmasAssets: [], studioProps: [] };
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

export async function loadNb3StudioPacks(): Promise<PremiumGraphicPack[]> {
  const catalog = await loadNb3Catalog();
  return catalog.packs;
}

export async function loadNb3ChristmasAssets(): Promise<PremiumGraphicAsset[]> {
  const catalog = await loadNb3Catalog();
  return catalog.christmasAssets;
}

export async function loadNb3StudioProps(): Promise<Studio3DProp[]> {
  const catalog = await loadNb3Catalog();
  return catalog.studioProps;
}
