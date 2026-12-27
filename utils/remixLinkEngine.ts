import type { Artboard, Layer, Project } from '../types';
import type { ShortShareResult } from './shareUtils';

const PENDING_REMIX_KEY = 'kreathief_pending_remix_v1';

export interface RemixDesignSummary {
  width: number;
  height: number;
  artboardCount: number;
  layerCount: number;
  textCount: number;
  imageCount: number;
  shapeCount: number;
  fonts: string[];
  swatches: string[];
  backgroundColor: string;
}

export interface RemixedProject extends Project {
  remixMetadata?: {
    sourceSlug?: string;
    originalName: string;
    remixedAt: number;
  };
}

function makeFreshId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/**
 * Builds a clean viral Remix URL (/remix/:slug for server short links or /remix?share=... fallback).
 */
export function buildRemixShareUrl(
  origin: string,
  source: Pick<ShortShareResult, 'slug' | 'isServerBacked' | 'fallbackCompressedUrl' | 'url'> | string,
  refCode?: string
): string {
  const cleanOrigin = origin.replace(/\/$/, '');
  let targetUrl: URL;

  if (typeof source === 'string') {
    const parsed = new URL(source, cleanOrigin);
    const shortMatch = parsed.pathname.match(/^\/r\/([A-Za-z0-9_-]+)$/);
    if (shortMatch) {
      targetUrl = new URL(`/remix/${shortMatch[1]}`, cleanOrigin);
    } else if (parsed.searchParams.get('share')) {
      targetUrl = new URL('/remix', cleanOrigin);
      targetUrl.searchParams.set('share', parsed.searchParams.get('share')!);
      const v = parsed.searchParams.get('v');
      if (v) {
        targetUrl.searchParams.set('v', v);
      }
    } else {
      targetUrl = new URL('/remix', cleanOrigin);
    }
  } else if (source.isServerBacked && source.slug) {
    targetUrl = new URL(`/remix/${encodeURIComponent(source.slug)}`, cleanOrigin);
  } else if (source.fallbackCompressedUrl) {
    const parsed = new URL(source.fallbackCompressedUrl, cleanOrigin);
    targetUrl = new URL('/remix', cleanOrigin);
    const shareParam = parsed.searchParams.get('share');
    const vParam = parsed.searchParams.get('v');
    if (shareParam) {
      targetUrl.searchParams.set('share', shareParam);
    }
    if (vParam) {
      targetUrl.searchParams.set('v', vParam);
    }
  } else if (source.slug) {
    targetUrl = new URL(`/remix/${encodeURIComponent(source.slug)}`, cleanOrigin);
  } else {
    targetUrl = new URL('/remix', cleanOrigin);
  }

  if (refCode && refCode.trim()) {
    targetUrl.searchParams.set('ref', refCode.trim());
  }

  return targetUrl.toString();
}

/**
 * Deep-clones a shared Kreathief project into a brand-new editable project with fresh IDs.
 */
export function cloneProjectForRemix(source: Project, sourceSlug?: string): RemixedProject {
  const clonedState = JSON.parse(JSON.stringify(source.state || {}));
  const idMap = new Map<string, string>();

  const rawArtboards: Artboard[] = Array.isArray(clonedState.artboards) ? clonedState.artboards : [];
  const artboards: Artboard[] = rawArtboards.map((ab, abIdx) => {
    const nextAbId = makeFreshId(`ab${abIdx + 1}`);
    idMap.set(ab.id, nextAbId);
    const layers: Layer[] = (Array.isArray(ab.layers) ? ab.layers : []).map((layer) => {
      const nextLayerId = makeFreshId('lyr');
      idMap.set(layer.id, nextLayerId);
      return {
        ...layer,
        id: nextLayerId,
        locked: false,
      };
    });
    return {
      ...ab,
      id: nextAbId,
      layers,
    };
  });

  const nextActiveArtboardId =
    (clonedState.activeArtboardId && idMap.get(clonedState.activeArtboardId)) || artboards[0]?.id || 'default';

  const originalName = (source.name || 'Shared Design').replace(/\s+\(Remix\)$/i, '').trim() || 'Shared Design';

  return {
    id: makeFreshId('remix'),
    name: `${originalName} (Remix)`,
    updatedAt: Date.now(),
    thumbnail: source.thumbnail,
    state: {
      ...clonedState,
      artboards,
      activeArtboardId: nextActiveArtboardId,
    },
    remixMetadata: {
      sourceSlug,
      originalName,
      remixedAt: Date.now(),
    },
  };
}

/**
 * Computes human-readable metadata (dimensions, fonts, color swatches, layer counts) for the Remix preview card.
 */
export function extractDesignSummary(project: Project): RemixDesignSummary {
  const state: any = project.state || {};
  const artboards: Artboard[] = Array.isArray(state.artboards) ? state.artboards : [];
  const primary = artboards[0];
  const allLayers: Layer[] = artboards.flatMap((ab) => (Array.isArray(ab.layers) ? ab.layers : []));

  const fontSet = new Set<string>();
  const swatchSet = new Set<string>();
  const bg = typeof state.canvasBackgroundColor === 'string' ? state.canvasBackgroundColor : '#09090b';
  if (/^#[0-9a-f]{3,8}$/i.test(bg)) {
    swatchSet.add(bg.toUpperCase());
  }

  let textCount = 0;
  let imageCount = 0;
  let shapeCount = 0;

  for (const layer of allLayers) {
    if (layer.type === 'text') {
      textCount += 1;
      if (layer.fontFamily) {
        fontSet.add(layer.fontFamily.split(',')[0].replace(/['"]/g, '').trim());
      }
      if (typeof layer.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(layer.color)) {
        swatchSet.add(layer.color.toUpperCase());
      }
    } else if (layer.type === 'image') {
      imageCount += 1;
    } else {
      shapeCount += 1;
      const color = (layer as any).color || (layer as any).fill;
      if (typeof color === 'string' && /^#[0-9a-f]{3,8}$/i.test(color)) {
        swatchSet.add(color.toUpperCase());
      }
    }
  }

  return {
    width: Math.round(primary?.width || state.canvasSize?.width || 1080),
    height: Math.round(primary?.height || state.canvasSize?.height || 1080),
    artboardCount: Math.max(1, artboards.length),
    layerCount: allLayers.length,
    textCount,
    imageCount,
    shapeCount,
    fonts: Array.from(fontSet).slice(0, 5),
    swatches: Array.from(swatchSet).slice(0, 6),
    backgroundColor: bg,
  };
}

export function stagePendingRemixProject(project: RemixedProject): boolean {
  if (typeof sessionStorage === 'undefined') {
    return false;
  }
  try {
    sessionStorage.setItem(PENDING_REMIX_KEY, JSON.stringify(project));
    return true;
  } catch {
    return false;
  }
}

export function consumePendingRemixProject(): RemixedProject | null {
  if (typeof sessionStorage === 'undefined') {
    return null;
  }
  try {
    const raw = sessionStorage.getItem(PENDING_REMIX_KEY);
    if (!raw) {
      return null;
    }
    sessionStorage.removeItem(PENDING_REMIX_KEY);
    return JSON.parse(raw) as RemixedProject;
  } catch {
    return null;
  }
}
