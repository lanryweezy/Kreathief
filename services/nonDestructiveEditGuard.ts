/**
 * nonDestructiveEditGuard.ts
 * Single-Pass Branching Guardrail ("Edit from Original")
 *
 * Tracks the clean un-degraded base image URL on AI-edited layers so iterative
 * edits branch cleanly from the original source instead of compounding
 * diffusion blur, JPEG artifacts, or color drift across passes.
 */

import type { Layer } from '../types';

export interface EditBranchEntry {
  id: string;
  src: string;
  promptLabel: string;
  createdAt: number;
  generation: number;
}

export interface NonDestructiveEditMeta {
  originalSrc: string;
  editGeneration: number;
  branches: EditBranchEntry[];
}

function getLayerMeta(layer: Layer): Record<string, any> {
  return (
    (layer as any).metadata && typeof (layer as any).metadata === 'object' ? (layer as any).metadata : {}
  ) as Record<string, any>;
}

/**
 * Returns the clean immutable base URL for a layer if recorded, otherwise its current src.
 */
export function getOriginalBaseSrc(layer: Layer): string | null {
  const anyLayer = layer as any;
  const meta = getLayerMeta(layer);
  const orig = meta.editGuard?.originalSrc || anyLayer.originalSrc || anyLayer.src || anyLayer.url || null;
  return typeof orig === 'string' && orig.trim().length > 0 ? orig.trim() : null;
}

/**
 * Resolves which source URL should feed the next AI edit call.
 * Defaults to the clean original base URL (single-pass branching) unless the user
 * explicitly opts into chained multi-pass editing (`preferOriginal: false`).
 */
export function resolveBaseImageForEdit(
  layer: Layer,
  preferOriginal = true
): {
  sourceUrl: string | null;
  isBranchingFromOriginal: boolean;
  editGeneration: number;
} {
  const anyLayer = layer as any;
  const meta = getLayerMeta(layer);
  const guard = meta.editGuard as NonDestructiveEditMeta | undefined;
  const currentSrc = typeof anyLayer.src === 'string' ? anyLayer.src : null;
  const originalSrc = getOriginalBaseSrc(layer);
  const generation = guard?.editGeneration ?? 0;

  if (preferOriginal && originalSrc) {
    return {
      sourceUrl: originalSrc,
      isBranchingFromOriginal: Boolean(currentSrc && currentSrc !== originalSrc),
      editGeneration: generation,
    };
  }
  return {
    sourceUrl: currentSrc || originalSrc,
    isBranchingFromOriginal: false,
    editGeneration: generation,
  };
}

/**
 * Produces an updated layer patch that records a new AI-edited branch while
 * permanently preserving the first clean `originalSrc`.
 */
export function buildNonDestructiveEditPatch(layer: Layer, nextSrc: string, promptLabel: string): Record<string, any> {
  const anyLayer = layer as any;
  const meta = getLayerMeta(layer);
  const prevGuard = meta.editGuard as NonDestructiveEditMeta | undefined;
  const originalSrc = prevGuard?.originalSrc || anyLayer.originalSrc || anyLayer.src || nextSrc;
  const nextGen = (prevGuard?.editGeneration ?? 0) + 1;

  const branch: EditBranchEntry = {
    id: `br_${nextGen}_${Date.now().toString(36)}`,
    src: nextSrc,
    promptLabel: (promptLabel || 'AI Edit').trim().slice(0, 80),
    createdAt: Date.now(),
    generation: nextGen,
  };

  const nextGuard: NonDestructiveEditMeta = {
    originalSrc,
    editGeneration: nextGen,
    branches: [branch, ...(prevGuard?.branches || [])].slice(0, 12),
  };

  return {
    src: nextSrc,
    metadata: {
      ...meta,
      editGuard: nextGuard,
    },
  };
}

/**
 * Reverts an AI-edited layer cleanly back to its un-degraded original base image ($0 credits).
 */
export function buildResetToOriginalPatch(layer: Layer): Record<string, any> | null {
  const originalSrc = getOriginalBaseSrc(layer);
  if (!originalSrc) {
    return null;
  }
  const meta = getLayerMeta(layer);
  return {
    src: originalSrc,
    metadata: {
      ...meta,
      editGuard: meta.editGuard
        ? {
            ...(meta.editGuard as NonDestructiveEditMeta),
            editGeneration: (meta.editGuard as NonDestructiveEditMeta).editGeneration,
          }
        : { originalSrc, editGeneration: 0, branches: [] },
    },
  };
}
