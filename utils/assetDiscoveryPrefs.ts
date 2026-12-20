/**
 * Persistent Favorites (Starred), Recently Used history, and Style/Color/Angle
 * discovery filter helpers for Kreathief's 2,000+ asset library in ElementsPanel.
 */

export interface DiscoverableAsset {
  id: string;
  name: string;
  src: string;
  thumbSrc?: string;
  packTitle?: string;
  keywords: string[];
  assetKind: '3d' | 'vector';
}

export type AssetDiscoveryFilter =
  | 'all'
  | '3d-cutout'
  | '2d-vector'
  | 'gold-warm'
  | 'neon-cyber'
  | 'monochrome'
  | 'front-angle'
  | 'three-quarter'
  | 'hollow-frame';

export const ASSET_DISCOVERY_CHIPS: Array<{ id: AssetDiscoveryFilter; label: string }> = [
  { id: 'all', label: 'All Styles' },
  { id: '3d-cutout', label: '3D Cutout' },
  { id: '2d-vector', label: '2D Vector' },
  { id: 'gold-warm', label: 'Gold & Warm' },
  { id: 'neon-cyber', label: 'Neon & Cyber' },
  { id: 'monochrome', label: 'Chrome & Mono' },
  { id: 'front-angle', label: 'Front View' },
  { id: 'three-quarter', label: '3/4 Angle' },
  { id: 'hollow-frame', label: 'Smart Frames' },
];

const STARRED_STORAGE_KEY = 'kreathief_starred_assets_v1';
const RECENT_STORAGE_KEY = 'kreathief_recent_assets_v1';
const MAX_STARRED_ASSETS = 120;
const MAX_RECENT_ASSETS = 16;

function safeReadArray<T>(key: string): T[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function safeWriteArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore quota errors in constrained/private browsers
  }
}

export function loadStarredAssets(): DiscoverableAsset[] {
  return safeReadArray<DiscoverableAsset>(STARRED_STORAGE_KEY);
}

export function isAssetStarred(starred: DiscoverableAsset[], assetId: string): boolean {
  return starred.some((item) => item.id === assetId);
}

export function toggleStarredAsset(asset: DiscoverableAsset, current?: DiscoverableAsset[]): DiscoverableAsset[] {
  const list = current ?? loadStarredAssets();
  const exists = list.some((item) => item.id === asset.id);
  const next = exists ? list.filter((item) => item.id !== asset.id) : [asset, ...list].slice(0, MAX_STARRED_ASSETS);
  safeWriteArray(STARRED_STORAGE_KEY, next);
  return next;
}

export function loadRecentAssets(): DiscoverableAsset[] {
  return safeReadArray<DiscoverableAsset>(RECENT_STORAGE_KEY);
}

export function recordRecentAsset(asset: DiscoverableAsset, current?: DiscoverableAsset[]): DiscoverableAsset[] {
  const list = current ?? loadRecentAssets();
  const deduped = list.filter((item) => item.id !== asset.id && item.src !== asset.src);
  const next = [asset, ...deduped].slice(0, MAX_RECENT_ASSETS);
  safeWriteArray(RECENT_STORAGE_KEY, next);
  return next;
}

export interface FilterableAssetLike {
  id: string;
  name: string;
  src?: string;
  svgData?: string;
  keywords?: string[];
  packTitle?: string;
}

const GOLD_WARM_RE =
  /\b(gold|golden|amber|warm|fire|flame|sunset|orange|red|crimson|brass|luxury|royal|jollof|suya|crown)\b/i;
const NEON_CYBER_RE =
  /\b(neon|cyber|laser|holo|holographic|y2k|glow|purple|violet|cyan|magenta|rave|club|dj|acid|futuristic)\b/i;
const MONO_CHROME_RE =
  /\b(chrome|silver|white|black|mono|monochrome|metal|metallic|steel|glass|crystal|obsidian|concrete|smoke)\b/i;
const FRONT_ANGLE_RE =
  /\b(front|flat|badge|stamp|emblem|frame|ring|arch|crest|logo|ticket|card|poster|backdrop|overlay|rays|light)\b/i;
const THREE_QUARTER_RE =
  /\b(3d|isometric|cutout|angle|sneaker|hoodie|jacket|car|bus|chair|villa|tower|bottle|burger|bowl|mic|drum|trophy|phone|robot|drone)\b/i;
const HOLLOW_FRAME_RE =
  /\b(frame|ring|arch|portrait frame|photo frame|border|shield frame|rave frame|minister frame)\b/i;

export function matchesAssetDiscoveryFilter(item: FilterableAssetLike, filter: AssetDiscoveryFilter): boolean {
  if (filter === 'all') {
    return true;
  }
  const is3dRaster = Boolean(item.src && !item.src.startsWith('data:image/svg'));
  if (filter === '3d-cutout') {
    return is3dRaster;
  }
  if (filter === '2d-vector') {
    return !is3dRaster || Boolean(item.svgData);
  }

  const haystack = `${item.id} ${item.name} ${(item.keywords || []).join(' ')} ${item.packTitle || ''}`;
  switch (filter) {
    case 'gold-warm':
      return GOLD_WARM_RE.test(haystack);
    case 'neon-cyber':
      return NEON_CYBER_RE.test(haystack);
    case 'monochrome':
      return MONO_CHROME_RE.test(haystack);
    case 'front-angle':
      return FRONT_ANGLE_RE.test(haystack);
    case 'three-quarter':
      return is3dRaster || THREE_QUARTER_RE.test(haystack);
    case 'hollow-frame':
      return HOLLOW_FRAME_RE.test(haystack);
    default:
      return true;
  }
}
