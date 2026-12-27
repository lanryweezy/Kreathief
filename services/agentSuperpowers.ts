/**
 * Agent Superpowers Engine — Deterministic multi-artboard operations, safe-zone &
 * overlap auto-healing, and structured self-healing tool-error recovery hints.
 */

import { v4 as uuidv4 } from '../utils/uuid';
import type { Artboard, Layer, TextLayer } from '../types';
import { computeAutoFitFontSize } from '../utils/dynamicTextFit';
import { computeGenerativeRecolorUpdates, type RecolorPalette } from './generativeRecolorService';

export type CloneAnchorMode = 'proportional' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';

export interface SafeZoneBounds {
  top: number;
  bottom: number;
  left: number;
  right: number;
  profile: 'vertical-reel-9-16' | 'landscape-16-9' | 'standard-editorial';
}

/**
 * Computes channel-aware safe-zone margins based on artboard aspect ratio.
 * 9:16 Reels/TikTok/Shorts reserve extra top/bottom/right-rail clearance for platform HUD overlays.
 */
export function computeSafeZoneBounds(width: number, height: number): SafeZoneBounds {
  const w = Math.max(100, width || 1080);
  const h = Math.max(100, height || 1080);
  const ratio = w / h;

  if (ratio <= 0.65) {
    // 9:16 Vertical social (TikTok / IG Reels / YouTube Shorts)
    return {
      left: Math.round(w * 0.06),
      right: Math.round(w * 0.86),
      top: Math.round(h * 0.13),
      bottom: Math.round(h * 0.79),
      profile: 'vertical-reel-9-16',
    };
  }
  if (ratio >= 1.5) {
    // 16:9 Presentation / YouTube Thumbnail / Banner
    return {
      left: Math.round(w * 0.05),
      right: Math.round(w * 0.95),
      top: Math.round(h * 0.07),
      bottom: Math.round(h * 0.92),
      profile: 'landscape-16-9',
    };
  }
  // 1:1 / 4:5 / 3:4 Editorial / Print / Feed
  return {
    left: Math.round(w * 0.05),
    right: Math.round(w * 0.95),
    top: Math.round(h * 0.05),
    bottom: Math.round(h * 0.95),
    profile: 'standard-editorial',
  };
}

export interface LayoutRepairResult {
  updates: Record<string, Partial<Layer>>;
  clampedCount: number;
  overlapResolvedCount: number;
  autoFitEnabledCount: number;
  safeZone: SafeZoneBounds;
}

function boxesOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number }
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Audits and fixes out-of-bounds clipping, safe-zone intrusions, overflowing text boxes,
 * and accidental text-on-text collisions on an artboard without touching locked/background layers.
 */
export function computeSafeZoneAndOverlapRepairs(artboard: Artboard): LayoutRepairResult {
  const artW = artboard.width || 1080;
  const artH = artboard.height || 1080;
  const artArea = artW * artH;
  const safe = computeSafeZoneBounds(artW, artH);
  const safeW = Math.max(80, safe.right - safe.left);
  const safeH = Math.max(80, safe.bottom - safe.top);

  const updates: Record<string, Partial<Layer>> = {};
  let clampedCount = 0;
  let overlapResolvedCount = 0;
  let autoFitEnabledCount = 0;

  const workingBoxes = new Map<string, { x: number; y: number; w: number; h: number }>();

  for (const layer of artboard.layers) {
    if (layer.visible === false || layer.locked || layer.lockPosition || layer.isGroup) {
      continue;
    }
    const w = Math.max(1, layer.width || 100);
    const h = Math.max(1, layer.height || 40);
    const areaRatio = (w * h) / Math.max(1, artArea);
    const nameLower = (layer.name || '').toLowerCase();

    // Skip full-bleed backgrounds and decorative backdrops
    if (layer.type !== 'text' && (areaRatio >= 0.55 || nameLower.includes('bg') || nameLower.includes('background'))) {
      continue;
    }

    let nextX = layer.x ?? 0;
    let nextY = layer.y ?? 0;
    let nextW = w;
    let nextH = h;
    const patch: Partial<Layer> = {};

    // Clamp oversized foreground width/height to safe frame
    if (layer.type === 'text' && nextW > safeW) {
      nextW = safeW;
      patch.width = nextW;
    }
    if (layer.type === 'text' && nextH > safeH) {
      nextH = safeH;
      patch.height = nextH;
    }

    // Clamp position inside channel safe zone
    if (nextX < safe.left) {
      nextX = safe.left;
      patch.x = nextX;
    } else if (nextX + nextW > safe.right) {
      nextX = Math.max(safe.left, safe.right - nextW);
      patch.x = nextX;
    }

    if (nextY < safe.top) {
      nextY = safe.top;
      patch.y = nextY;
    } else if (nextY + nextH > safe.bottom) {
      nextY = Math.max(safe.top, safe.bottom - nextH);
      patch.y = nextY;
    }

    if (patch.x !== undefined || patch.y !== undefined || patch.width !== undefined || patch.height !== undefined) {
      clampedCount += 1;
    }

    // Fit overflowing text cleanly inside its box
    if (layer.type === 'text') {
      const tl = layer as TextLayer;
      const fitted = computeAutoFitFontSize(tl.text || '', nextW, nextH, {
        fontFamily: tl.fontFamily,
        fontWeight: tl.fontWeight,
        fontStyle: tl.fontStyle,
        lineHeight: tl.lineHeight,
        letterSpacing: tl.letterSpacing,
        maxFontSize: Math.max(12, Math.round(tl.fontSize || 48)),
      });
      if (fitted < (tl.fontSize || 16) - 1) {
        (patch as Partial<TextLayer>).fontSize = fitted;
        (patch as Partial<TextLayer>).autoFit = true;
        autoFitEnabledCount += 1;
      }
    }

    workingBoxes.set(layer.id, { x: nextX, y: nextY, w: nextW, h: nextH });
    if (Object.keys(patch).length > 0) {
      updates[layer.id] = patch;
    }
  }

  // Pass 2: Separate vertically overlapping editable text blocks (top-to-bottom reading order)
  const textLayers = artboard.layers
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false && !l.locked && !l.lockPosition)
    .sort((a, b) => {
      const ba = workingBoxes.get(a.id);
      const bb = workingBoxes.get(b.id);
      return (ba?.y ?? a.y) - (bb?.y ?? b.y);
    });

  const minGap = 14;
  for (let i = 1; i < textLayers.length; i += 1) {
    const prev = textLayers[i - 1];
    const curr = textLayers[i];
    const prevBox = workingBoxes.get(prev.id);
    const currBox = workingBoxes.get(curr.id);
    if (!prevBox || !currBox) {
      continue;
    }
    if (boxesOverlap(prevBox, currBox)) {
      const pushedY = Math.min(safe.bottom - currBox.h, Math.round(prevBox.y + prevBox.h + minGap));
      if (pushedY > currBox.y) {
        currBox.y = pushedY;
        updates[curr.id] = { ...(updates[curr.id] || {}), y: pushedY };
        overlapResolvedCount += 1;
      }
    }
  }

  return {
    updates,
    clampedCount,
    overlapResolvedCount,
    autoFitEnabledCount,
    safeZone: safe,
  };
}

/**
 * Clones a source layer from `sourceArtboard` onto every target artboard in `targetArtboards`,
 * anchoring cleanly to the requested corner/center or proportional normalized coordinates.
 */
export function cloneLayerAcrossArtboards(
  sourceLayer: Layer,
  sourceArtboard: Artboard,
  allArtboards: Artboard[],
  options?: {
    targetArtboardIds?: string[];
    anchor?: CloneAnchorMode;
    marginPx?: number;
  }
): { artboards: Artboard[]; clonedLayerIds: string[]; updatedArtboardCount: number } {
  const anchor = options?.anchor || 'proportional';
  const margin = Math.max(12, Math.round(options?.marginPx ?? 36));
  const targetSet =
    options?.targetArtboardIds && options.targetArtboardIds.length > 0 ? new Set(options.targetArtboardIds) : null;

  const srcW = Math.max(1, sourceArtboard.width || 1080);
  const srcH = Math.max(1, sourceArtboard.height || 1080);
  const relX = (sourceLayer.x || 0) / srcW;
  const relY = (sourceLayer.y || 0) / srcH;

  const clonedLayerIds: string[] = [];
  let updatedArtboardCount = 0;

  const nextArtboards = allArtboards.map((board) => {
    if (board.id === sourceArtboard.id) {
      return board;
    }
    if (targetSet && !targetSet.has(board.id)) {
      return board;
    }

    const dstW = Math.max(1, board.width || 1080);
    const dstH = Math.max(1, board.height || 1080);
    const scaleFactor = Math.min(dstW / srcW, dstH / srcH);
    const cloned = structuredClone(sourceLayer);
    cloned.id = uuidv4();
    cloned.groupId = undefined;

    const newW = Math.max(24, Math.round((sourceLayer.width || 120) * Math.max(0.45, Math.min(1.5, scaleFactor))));
    const newH = Math.max(24, Math.round((sourceLayer.height || 60) * Math.max(0.45, Math.min(1.5, scaleFactor))));
    cloned.width = newW;
    cloned.height = newH;

    if (cloned.type === 'text') {
      const tl = cloned as TextLayer;
      tl.fontSize = Math.max(12, Math.round((tl.fontSize || 24) * Math.max(0.55, Math.min(1.4, scaleFactor))));
    }

    switch (anchor) {
      case 'top-left':
        cloned.x = margin;
        cloned.y = margin;
        break;
      case 'top-right':
        cloned.x = Math.max(margin, dstW - newW - margin);
        cloned.y = margin;
        break;
      case 'bottom-left':
        cloned.x = margin;
        cloned.y = Math.max(margin, dstH - newH - margin);
        break;
      case 'bottom-right':
        cloned.x = Math.max(margin, dstW - newW - margin);
        cloned.y = Math.max(margin, dstH - newH - margin);
        break;
      case 'center':
        cloned.x = Math.round((dstW - newW) / 2);
        cloned.y = Math.round((dstH - newH) / 2);
        break;
      case 'proportional':
      default:
        cloned.x = Math.max(0, Math.min(dstW - newW, Math.round(relX * dstW)));
        cloned.y = Math.max(0, Math.min(dstH - newH, Math.round(relY * dstH)));
        break;
    }

    clonedLayerIds.push(cloned.id);
    updatedArtboardCount += 1;
    return {
      ...board,
      layers: [...board.layers, cloned],
    };
  });

  return { artboards: nextArtboards, clonedLayerIds, updatedArtboardCount };
}

/**
 * Applies a unified palette and/or typography theme consistently across EVERY artboard in a multi-page campaign.
 */
export function applyCampaignStyleAcrossArtboards(
  artboards: Artboard[],
  options: {
    palette?: RecolorPalette;
    headlineFont?: string;
    bodyFont?: string;
  }
): { artboards: Artboard[]; touchedLayerCount: number; updatedArtboardCount: number } {
  let touchedLayerCount = 0;
  let updatedArtboardCount = 0;

  const nextArtboards = artboards.map((board) => {
    let layers = [...board.layers];
    let boardBg = (board as Artboard & { backgroundColor?: string }).backgroundColor;
    let boardMutated = false;

    if (options.palette) {
      const recolor = computeGenerativeRecolorUpdates(layers, options.palette, {
        artboardWidth: board.width,
        artboardHeight: board.height,
        recolorBackground: true,
      });
      if (recolor.backgroundColor) {
        boardBg = recolor.backgroundColor;
        boardMutated = true;
      }
      if (recolor.recoloredLayerCount > 0) {
        layers = layers.map((l) => (recolor.updates[l.id] ? ({ ...l, ...recolor.updates[l.id] } as Layer) : l));
        touchedLayerCount += recolor.recoloredLayerCount;
        boardMutated = true;
      }
    }

    if (options.headlineFont || options.bodyFont) {
      layers = layers.map((l) => {
        if (l.type !== 'text' || l.locked || l.lockStyle) {
          return l;
        }
        const tl = l as TextLayer;
        const isHeadline = (tl.fontSize || 16) >= 32;
        const nextFont = isHeadline ? options.headlineFont : options.bodyFont;
        if (!nextFont) {
          return l;
        }
        touchedLayerCount += 1;
        boardMutated = true;
        return { ...tl, fontFamily: nextFont };
      });
    }

    if (boardMutated) {
      updatedArtboardCount += 1;
    }

    return {
      ...board,
      ...(boardBg ? { backgroundColor: boardBg } : {}),
      layers,
    };
  });

  return { artboards: nextArtboards, touchedLayerCount, updatedArtboardCount };
}

/**
 * Generates an actionable self-healing recovery hint injected into failed tool responses so
 * the AI Agent can immediately self-correct invalid layer IDs, missing targets, or locked layers.
 */
export function buildToolFailureRecoveryHint(
  toolName: string,
  errorMessage: string,
  activeArtboard: Artboard | null
): string {
  const lowerErr = String(errorMessage || '').toLowerCase();
  const layers = activeArtboard?.layers || [];

  if (lowerErr.includes('locked') || lowerErr.includes('protected')) {
    return `Self-heal hint for ${toolName}: that layer is protected/locked. Do not modify it; target a different unlocked layer or explain the protection to the user.`;
  }

  if (lowerErr.includes('not found') || lowerErr.includes('layer') || lowerErr.includes('missing')) {
    const validSummary = layers
      .slice(0, 12)
      .map((l) => `[${l.id}] ${l.type} "${l.name || l.type}"${l.locked ? ' (LOCKED)' : ''}`)
      .join(', ');
    return `Self-heal hint for ${toolName}: verify the exact layerId from the live artboard (${validSummary || 'canvas is currently empty — create a layer first'}). Retry with a valid unlocked ID.`;
  }

  return `Self-heal hint for ${toolName}: inspect the error "${errorMessage}" and try an alternate studio tool or adjusted parameters if recoverable.`;
}
