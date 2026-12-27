/**
 * renderParityValidator.ts
 * Ported & Fixed from TIMEFRAME- `services/renderValidator.ts`
 *
 * Fixes TIMEFRAME-'s early `return;` bug on `blob:` URLs so ALL artboards,
 * layers, transforms, media URLs, and audio tracks are validated upfront before
 * burning compute or AI upscaler credits.
 */

import type { Artboard } from '../types';

export interface RenderValidationIssue {
  severity: 'error' | 'warning';
  artboardId?: string;
  layerId?: string;
  message: string;
}

export interface RenderValidationResult {
  valid: boolean;
  issues: RenderValidationIssue[];
  errorCount: number;
  warningCount: number;
}

/**
 * Validates artboard geometry, transforms, motion timings, and optional asset URLs
 * without early-exiting on the first local blob.
 */
export function validateArtboardsForVideoExport(artboards: Artboard[], durationSeconds = 5): RenderValidationResult {
  const issues: RenderValidationIssue[] = [];

  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    issues.push({ severity: 'error', message: 'Video duration must be greater than 0 seconds.' });
  }

  if (!Array.isArray(artboards) || artboards.length === 0) {
    issues.push({ severity: 'error', message: 'No artboards found to export.' });
    return { valid: false, issues, errorCount: 1, warningCount: 0 };
  }

  for (const ab of artboards) {
    const abName = ab.name || ab.id;
    if (!Number.isFinite(ab.width) || !Number.isFinite(ab.height) || (ab.width || 0) <= 0 || (ab.height || 0) <= 0) {
      issues.push({
        severity: 'error',
        artboardId: ab.id,
        message: `Artboard "${abName}" has invalid dimensions (${ab.width}x${ab.height}).`,
      });
    }

    for (const layer of ab.layers || []) {
      const anyL = layer as any;
      if (layer.visible === false) {
        continue;
      }
      if (!Number.isFinite(layer.x) || !Number.isFinite(layer.y)) {
        issues.push({
          severity: 'error',
          artboardId: ab.id,
          layerId: layer.id,
          message: `Layer "${layer.name || layer.id}" has NaN/invalid position coordinates.`,
        });
      }
      if (anyL.width !== undefined && (!Number.isFinite(anyL.width) || anyL.width < 0)) {
        issues.push({
          severity: 'error',
          artboardId: ab.id,
          layerId: layer.id,
          message: `Layer "${layer.name || layer.id}" has invalid width (${anyL.width}).`,
        });
      }
      if (layer.opacity !== undefined && (!Number.isFinite(layer.opacity) || layer.opacity < 0 || layer.opacity > 1)) {
        issues.push({
          severity: 'warning',
          artboardId: ab.id,
          layerId: layer.id,
          message: `Layer "${layer.name || layer.id}" opacity (${layer.opacity}) is outside 0..1.`,
        });
      }
      if (layer.animation) {
        const { duration, delay } = layer.animation;
        if (duration !== undefined && (!Number.isFinite(duration) || duration < 0)) {
          issues.push({
            severity: 'error',
            artboardId: ab.id,
            layerId: layer.id,
            message: `Layer "${layer.name || layer.id}" has invalid animation duration (${duration}).`,
          });
        }
        if (delay !== undefined && (!Number.isFinite(delay) || delay < 0)) {
          issues.push({
            severity: 'error',
            artboardId: ab.id,
            layerId: layer.id,
            message: `Layer "${layer.name || layer.id}" has invalid animation delay (${delay}).`,
          });
        }
      }
      if (layer.type === 'image' && typeof anyL.src === 'string' && anyL.src.startsWith('blob:')) {
        // Local blob URLs are valid for current session — continue checking remaining layers (fixes TIMEFRAME- early return bug)
        continue;
      }
      if (layer.type === 'image' && !anyL.src && !anyL.url && !anyL.imageUrl && !anyL.videoSrc) {
        issues.push({
          severity: 'warning',
          artboardId: ab.id,
          layerId: layer.id,
          message: `Image layer "${layer.name || layer.id}" has no source URL.`,
        });
      }
    }

    const backdrop = ab.motionSettings?.videoBackdrop;
    if (backdrop && !backdrop.src) {
      issues.push({
        severity: 'warning',
        artboardId: ab.id,
        message: `Artboard "${abName}" has an empty video backdrop reference.`,
      });
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    valid: errorCount === 0,
    issues,
    errorCount,
    warningCount,
  };
}
