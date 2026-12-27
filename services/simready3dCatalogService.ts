/**
 * NVIDIA SimReady 3D & Anti-Slop Human Cutouts Runtime Catalog Service
 *
 * Lazily loads:
 *  - `/data/nvidia-simready-3d-catalog.json` (500 curated CC-BY-4.0 objects -> 1,500 multi-angle WebPs + 300 interactive GLBs)
 *  - `/data/human-cutouts-index.json` (3,000 multiracial Anti-Slop Human Cutouts across 25 commercial domains)
 */

export const SIMREADY_LICENSE_INFO = {
  id: 'CC-BY-4.0',
  name: 'Creative Commons Attribution 4.0 International (CC-BY-4.0)',
  url: 'https://creativecommons.org/licenses/by/4.0/',
  sourceRepo: 'nvidia/simready-assets',
  sourceUrl: 'https://huggingface.co/datasets/nvidia/simready-assets',
  attributionText: '3D assets adapted from NVIDIA SimReady Assets (CC-BY-4.0).',
  commercialAllowed: true,
} as const;

export interface SimReady3DAngle {
  angleId: 'hero_3q' | 'front' | 'top_flatlay' | string;
  label: string;
  assetId: string;
  fullKey: string;
  thumbKey: string;
}

export interface SimReady3DObject {
  id: string;
  hfDir: string;
  name: string;
  packId: string;
  packTitle: string;
  domainLabel: string;
  category: string;
  hasGlb: boolean;
  glbStorageKey: string | null;
  hfThumbUrl: string;
  keywords: string[];
  license: string;
  angles: SimReady3DAngle[];
}

export interface SimReady3DDomainSummary {
  id: string;
  title: string;
  shortLabel: string;
  badge: string;
  accentColor: string;
  category: string;
  objectCount: number;
  cutoutCount: number;
  glbCount: number;
}

export interface SimReady3DCatalog {
  sourceDataset: string;
  sourceTotalDirs: number;
  curatedObjects: number;
  totalWebpCutouts: number;
  totalInteractiveGlbs: number;
  verifiedRootUsdCount: number;
  license: string;
  licenseUrl: string;
  attribution: string;
  generatedAt: string;
  domains: SimReady3DDomainSummary[];
  objects: SimReady3DObject[];
}

export interface HumanCutoutIndexPack {
  id: string;
  title: string;
  badge: string;
  accentColor: string;
  category: string;
  count: number;
}

export interface HumanCutoutIndexEntry {
  id: string;
  packId: string;
  packTitle: string;
  name: string;
  track: string;
  regionGroup: string;
  framing: string;
  keywords: string[];
  fullKey: string;
  thumbKey: string;
}

export interface HumanCutoutsIndex {
  version: string;
  generatedAt: string;
  totalItems: number;
  totalPacks: number;
  license: string;
  packs: HumanCutoutIndexPack[];
  items: HumanCutoutIndexEntry[];
}

let cachedSimReadyCatalog: SimReady3DCatalog | null = null;
let inFlightSimReadyPromise: Promise<SimReady3DCatalog | null> | null = null;

let cachedHumanIndex: HumanCutoutsIndex | null = null;
let inFlightHumanIndexPromise: Promise<HumanCutoutsIndex | null> | null = null;

export function getPublicStudioAssetUrl(storageKey: string): string {
  const cleanKey = (storageKey || '').replace(/^\/+/, '');
  if (!cleanKey) {
    return '';
  }
  const r2Base = ((typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_R2_PUBLIC_URL) || '')
    .toString()
    .replace(/\\n/g, '')
    .trim()
    .replace(/\/+$/, '');
  if (r2Base) {
    return `${r2Base}/${cleanKey}`;
  }

  const supabaseUrl = ((typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_URL) || '')
    .toString()
    .replace(/\\n/g, '')
    .trim()
    .replace(/\/+$/, '');
  const bucket = (
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_ASSETS_BUCKET) ||
    'studio-assets'
  )
    .toString()
    .trim();

  if (supabaseUrl && !supabaseUrl.includes('placeholder')) {
    return `${supabaseUrl}/storage/v1/object/public/${bucket}/${cleanKey}`;
  }
  return '';
}

export function resolveSimReadyGlbUrl(obj: SimReady3DObject): string {
  if (!obj.hasGlb || !obj.glbStorageKey) {
    return '';
  }
  return getPublicStudioAssetUrl(obj.glbStorageKey);
}

/**
 * Resolves the best display/stamp image URL for a SimReady object angle:
 * 1) Live uploaded Supabase/R2 CDN cutout URL if present in `liveCloudUrlsById`
 * 2) Official live Hugging Face SimReady preview thumbnail (guaranteed HTTP 200 fallback before Colab upload completes)
 */
export function resolveSimReadyPreviewUrl(
  obj: SimReady3DObject,
  angleId: string = 'hero_3q',
  liveCloudUrlsById?: Map<string, { full: string; thumb: string }>
): { fullUrl: string; thumbUrl: string; isLiveCutout: boolean } {
  const angle = obj.angles.find((a) => a.angleId === angleId) || obj.angles[0];
  if (angle && liveCloudUrlsById) {
    const live = liveCloudUrlsById.get(angle.assetId);
    if (live?.full) {
      return {
        fullUrl: live.full,
        thumbUrl: live.thumb || live.full,
        isLiveCutout: true,
      };
    }
  }
  return {
    fullUrl: obj.hfThumbUrl,
    thumbUrl: obj.hfThumbUrl,
    isLiveCutout: false,
  };
}

export function getCachedSimReady3DCatalog(): SimReady3DCatalog | null {
  return cachedSimReadyCatalog;
}

export function setSimReady3DCatalogForTest(catalog: SimReady3DCatalog | null): void {
  cachedSimReadyCatalog = catalog;
}

export function setHumanCutoutsIndexForTest(index: HumanCutoutsIndex | null): void {
  cachedHumanIndex = index;
}

export async function loadSimReady3DCatalog(): Promise<SimReady3DCatalog | null> {
  if (cachedSimReadyCatalog) {
    return cachedSimReadyCatalog;
  }
  if (inFlightSimReadyPromise) {
    return inFlightSimReadyPromise;
  }
  inFlightSimReadyPromise = (async () => {
    try {
      const res = await fetch('/data/nvidia-simready-3d-catalog.json');
      if (!res.ok) {
        return null;
      }
      const data = (await res.json()) as SimReady3DCatalog;
      if (data && Array.isArray(data.objects)) {
        cachedSimReadyCatalog = data;
        return data;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightSimReadyPromise = null;
    }
  })();
  return inFlightSimReadyPromise;
}

export async function loadHumanCutoutsIndex(): Promise<HumanCutoutsIndex | null> {
  if (cachedHumanIndex) {
    return cachedHumanIndex;
  }
  if (inFlightHumanIndexPromise) {
    return inFlightHumanIndexPromise;
  }
  inFlightHumanIndexPromise = (async () => {
    try {
      const res = await fetch('/data/human-cutouts-index.json');
      if (!res.ok) {
        return null;
      }
      const data = (await res.json()) as HumanCutoutsIndex;
      if (data && Array.isArray(data.items)) {
        cachedHumanIndex = data;
        return data;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightHumanIndexPromise = null;
    }
  })();
  return inFlightHumanIndexPromise;
}

export function searchSimReadyObjects(
  objects: SimReady3DObject[],
  options: { query?: string; domainId?: string; glbOnly?: boolean } = {}
): SimReady3DObject[] {
  const q = (options.query || '').trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const domainId = options.domainId && options.domainId !== 'all' ? options.domainId : null;
  const glbOnly = Boolean(options.glbOnly);

  const filtered: Array<{ obj: SimReady3DObject; score: number }> = [];

  for (const obj of objects) {
    if (domainId && obj.packId !== domainId) {
      continue;
    }
    if (glbOnly && !obj.hasGlb) {
      continue;
    }
    if (tokens.length === 0) {
      filtered.push({ obj, score: obj.hasGlb ? 10 : 5 });
      continue;
    }
    const lowerName = obj.name.toLowerCase();
    const lowerDir = obj.hfDir.toLowerCase();
    const lowerDomain = obj.domainLabel.toLowerCase();
    let score = 0;
    let matchedAll = true;
    for (const t of tokens) {
      let hit = false;
      if (lowerName === t) {
        score += 50;
        hit = true;
      } else if (lowerName.includes(t)) {
        score += 28;
        hit = true;
      }
      if (obj.keywords.some((kw) => kw === t)) {
        score += 22;
        hit = true;
      } else if (obj.keywords.some((kw) => kw.includes(t)) || lowerDir.includes(t) || lowerDomain.includes(t)) {
        score += 12;
        hit = true;
      }
      if (!hit) {
        matchedAll = false;
      }
    }
    if (score > 0 && (matchedAll || tokens.length > 1)) {
      if (obj.hasGlb) {
        score += 4;
      }
      filtered.push({ obj, score });
    }
  }

  filtered.sort((a, b) => b.score - a.score || a.obj.name.localeCompare(b.obj.name));
  return filtered.map((x) => x.obj);
}

/**
 * Inspects layers on an artboard and returns all detected CC-BY-4.0 / SimReady assets
 * so the Asset License Drawer can show a live commercial compliance audit.
 */
export function detectSimReadyLayersOnArtboard(
  layers: Array<{ id: string; name?: string; src?: string; altText?: string }>
): Array<{ id: string; name: string; license: string; attribution: string; source: string }> {
  const results: Array<{ id: string; name: string; license: string; attribution: string; source: string }> = [];
  for (const layer of layers) {
    const src = (layer.src || '').toLowerCase();
    const alt = (layer.altText || '').toLowerCase();
    const name = layer.name || 'Untitled Layer';
    const isSimReady =
      src.includes('simready') ||
      src.includes('nvidia/simready-assets') ||
      alt.includes('cc-by-4.0') ||
      alt.includes('simready') ||
      name.toLowerCase().includes('simready');

    if (isSimReady) {
      results.push({
        id: layer.id,
        name,
        license: SIMREADY_LICENSE_INFO.id,
        attribution: SIMREADY_LICENSE_INFO.attributionText,
        source: SIMREADY_LICENSE_INFO.sourceRepo,
      });
    }
  }
  return results;
}
