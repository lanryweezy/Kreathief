/**
 * Canvas Checkpoint Rollback & DIoU/Balance Geometry Scorer
 * (CanvasAgent arXiv:2607.05465 + PosterCopilot RL-VRA arXiv:2512.04082)
 *
 * Provides:
 *   1. Deterministic 0-100 geometry, DIoU/overlap, whitespace balance, and typographic
 *      hierarchy scoring (`scoreLayoutGeometryAndBalance`).
 *   2. Explicit short intermediate asset handles (`$master_1`, `$rgba_0`, `$cutout_1`)
 *      and pre-mutation canvas checkpoints with automatic rollback when an edit degrades
 *      quality by more than `maxAllowedDrop` points or breaks the Requirement Ledger.
 */

import type { Layer, TextLayer } from '../../types';
import { verifyLayersAgainstLedger, type RequirementLedger } from './requirementLedger';

export interface LayoutGeometryScore {
  overall: number;
  overlapPenalty: number;
  safeZonePenalty: number;
  hierarchyScore: number;
  whitespaceScore: number;
  alignmentScore: number;
  issues: string[];
}

export interface CanvasCheckpoint {
  id: string;
  label: string;
  timestamp: number;
  geometryScore: number;
  ledgerScore: number;
  layers: Layer[];
}

export interface RollbackEvaluation {
  accepted: boolean;
  rolledBackTo?: string;
  previousComposite: number;
  candidateComposite: number;
  reason: string;
  layers: Layer[];
}

function boxIntersectionArea(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number }
): number {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ix * iy;
}

/**
 * Computes a deterministic 0-100 layout geometry & balance score combining:
 *  - Text-on-text overlap penalty (IoU-weighted)
 *  - Safe-zone edge clipping penalty
 *  - Typographic scale hierarchy (H1 / body ratio >= 1.8)
 *  - Foreground coverage / negative-space balance (ideal 12%-58%)
 *  - Shared vertical alignment rail coherence
 */
export function scoreLayoutGeometryAndBalance(
  layers: Layer[],
  canvasSize: { width: number; height: number }
): LayoutGeometryScore {
  const W = Math.max(200, canvasSize.width || 1080);
  const H = Math.max(200, canvasSize.height || 1080);
  const marginX = Math.round(W * 0.035);
  const marginY = Math.round(H * 0.035);
  const issues: string[] = [];

  const pillContainers = layers.filter(
    (l) =>
      l.type !== 'text' &&
      l.type !== 'image' &&
      l.visible !== false &&
      /\b(cta|button|btn|badge|pill|tag|chip)\b/i.test(l.name || '')
  );

  const isInsidePill = (tl: TextLayer): boolean =>
    pillContainers.some(
      (c) =>
        tl.x >= c.x - 6 &&
        tl.y >= c.y - 6 &&
        tl.x + (tl.width || 0) <= c.x + (c.width || 0) + 10 &&
        tl.y + (tl.height || 0) <= c.y + (c.height || 0) + 10
    );

  const textLayers = layers.filter((l): l is TextLayer => l.type === 'text' && l.visible !== false);
  const freeText = textLayers.filter((l) => !isInsidePill(l));

  // 1. Pairwise text-on-text overlap penalty
  let overlapPenalty = 0;
  for (let i = 0; i < freeText.length; i += 1) {
    const a = freeText[i];
    const ab = {
      x: a.x,
      y: a.y,
      w: Math.max(20, a.width || 200),
      h: Math.max(16, a.height || Math.round((a.fontSize || 24) * (a.lineHeight || 1.2))),
    };
    for (let j = i + 1; j < freeText.length; j += 1) {
      const b = freeText[j];
      const bb = {
        x: b.x,
        y: b.y,
        w: Math.max(20, b.width || 200),
        h: Math.max(16, b.height || Math.round((b.fontSize || 24) * (b.lineHeight || 1.2))),
      };
      const inter = boxIntersectionArea(ab, bb);
      if (inter > 0) {
        const minArea = Math.max(1, Math.min(ab.w * ab.h, bb.w * bb.h));
        const ratio = inter / minArea;
        if (ratio > 0.02) {
          overlapPenalty += Math.min(28, Math.round(ratio * 45) + 8);
          issues.push(`Text overlap between "${a.name || a.id}" and "${b.name || b.id}" (${Math.round(ratio * 100)}%)`);
        }
      }
    }
  }
  overlapPenalty = Math.min(50, overlapPenalty);

  // 2. Safe-zone clipping penalty
  let safeZonePenalty = 0;
  for (const tl of textLayers) {
    const w = Math.max(20, tl.width || 200);
    const h = Math.max(16, tl.height || Math.round((tl.fontSize || 24) * 1.2));
    if (tl.x < marginX - 4 || tl.y < marginY - 4 || tl.x + w > W - marginX + 4 || tl.y + h > H - marginY + 4) {
      safeZonePenalty += 10;
      issues.push(`Safe-zone violation on "${tl.name || tl.id}"`);
    }
  }
  safeZonePenalty = Math.min(30, safeZonePenalty);

  // 3. Typographic scale hierarchy (H1 / body ratio)
  let hierarchyScore = 20;
  if (textLayers.length >= 2) {
    const sizes = textLayers.map((t) => t.fontSize || 24).sort((a, b) => b - a);
    const ratio = sizes[0] / Math.max(1, sizes[sizes.length - 1]);
    if (ratio >= 1.8) {
      hierarchyScore = 25;
    } else if (ratio >= 1.35) {
      hierarchyScore = 18;
    } else {
      hierarchyScore = 8;
      issues.push(`Weak typographic hierarchy ratio (${ratio.toFixed(2)}x; target >= 1.8x)`);
    }
  }

  // 4. Foreground text coverage / negative-space balance
  const totalCanvasArea = W * H;
  const textArea = textLayers.reduce(
    (sum, t) => sum + Math.max(20, t.width || 200) * Math.max(16, t.height || (t.fontSize || 24) * 1.2),
    0
  );
  const coverage = textArea / totalCanvasArea;
  let whitespaceScore = 25;
  if (coverage > 0.62) {
    whitespaceScore = 10;
    issues.push(`Overcrowded text coverage (${Math.round(coverage * 100)}%)`);
  } else if (coverage < 0.03 && textLayers.length > 0) {
    whitespaceScore = 14;
    issues.push(`Undersized typography (${Math.round(coverage * 100)}% canvas coverage)`);
  }

  // 5. Left-rail alignment coherence
  let alignmentScore = 20;
  const leftAligned = freeText.filter((t) => (t.textAlign || 'left') === 'left');
  if (leftAligned.length >= 2) {
    const uniqueRails = new Set(leftAligned.map((t) => Math.round(t.x / 12) * 12));
    alignmentScore = uniqueRails.size <= 2 ? 25 : uniqueRails.size === 3 ? 18 : 10;
  }

  const base = 25 + hierarchyScore + whitespaceScore + alignmentScore; // max 100
  const overall = Math.max(0, Math.min(100, base - overlapPenalty - safeZonePenalty));

  return {
    overall,
    overlapPenalty,
    safeZonePenalty,
    hierarchyScore,
    whitespaceScore,
    alignmentScore,
    issues,
  };
}

/**
 * Stateful checkpoint + short asset-handle registry (`CanvasAgent` protocol).
 * Allows multi-step creative pipelines to reference generated assets as `$master_1`, `$rgba_0`
 * and automatically roll back any edit that regresses layout geometry or breaks locked facts.
 */
export class CanvasCheckpointManager {
  private checkpoints: CanvasCheckpoint[] = [];
  private assetHandles = new Map<string, string>();
  private handleCounter = 0;

  registerAssetHandle(prefix: 'master' | 'rgba' | 'bg' | 'cutout' | 'mask', url: string): string {
    this.handleCounter += 1;
    const handle = `$${prefix}_${this.handleCounter}`;
    this.assetHandles.set(handle, url);
    return handle;
  }

  resolveAssetHandle(handleOrUrl: string): string {
    return this.assetHandles.get(handleOrUrl) || handleOrUrl;
  }

  listAssetHandles(): Record<string, string> {
    return Object.fromEntries(this.assetHandles.entries());
  }

  saveCheckpoint(
    label: string,
    layers: Layer[],
    canvasSize: { width: number; height: number },
    ledger?: RequirementLedger | null
  ): CanvasCheckpoint {
    const geom = scoreLayoutGeometryAndBalance(layers, canvasSize);
    const ledgerRes = ledger ? verifyLayersAgainstLedger(layers, ledger) : { score: 100 };
    const cp: CanvasCheckpoint = {
      id: `cp_${this.checkpoints.length + 1}`,
      label,
      timestamp: Date.now(),
      geometryScore: geom.overall,
      ledgerScore: ledgerRes.score,
      layers: layers.map((l) => ({ ...l })),
    };
    this.checkpoints.push(cp);
    return cp;
  }

  getLatestCheckpoint(): CanvasCheckpoint | null {
    return this.checkpoints.length > 0 ? this.checkpoints[this.checkpoints.length - 1] : null;
  }

  /**
   * Evaluates a post-mutation candidate layer stack against the latest saved checkpoint.
   * Automatically rolls back if composite quality drops by > `maxAllowedDrop` or a locked fact breaks.
   */
  evaluateOrRollback(
    candidateLayers: Layer[],
    canvasSize: { width: number; height: number },
    ledger?: RequirementLedger | null,
    maxAllowedDrop: number = 6
  ): RollbackEvaluation {
    const latest = this.getLatestCheckpoint();
    const geom = scoreLayoutGeometryAndBalance(candidateLayers, canvasSize);
    const ledgerRes = ledger ? verifyLayersAgainstLedger(candidateLayers, ledger) : { passed: true, score: 100 };
    const candidateComposite = Math.round(geom.overall * 0.6 + ledgerRes.score * 0.4);

    if (!latest) {
      return {
        accepted: true,
        previousComposite: candidateComposite,
        candidateComposite,
        reason: 'Initial baseline accepted.',
        layers: candidateLayers,
      };
    }

    const previousComposite = Math.round(latest.geometryScore * 0.6 + latest.ledgerScore * 0.4);
    const ledgerRegressed = Boolean(ledger && latest.ledgerScore >= 100 && !ledgerRes.passed);
    const qualityDropped = previousComposite - candidateComposite > maxAllowedDrop;

    if (ledgerRegressed || qualityDropped) {
      return {
        accepted: false,
        rolledBackTo: latest.id,
        previousComposite,
        candidateComposite,
        reason: ledgerRegressed
          ? `Rolled back to ${latest.id} (${latest.label}): edit violated Requirement Ledger.`
          : `Rolled back to ${latest.id} (${latest.label}): composite quality dropped from ${previousComposite} to ${candidateComposite}.`,
        layers: latest.layers.map((l) => ({ ...l })),
      };
    }

    return {
      accepted: true,
      previousComposite,
      candidateComposite,
      reason: `Mutation accepted (score ${previousComposite} -> ${candidateComposite}).`,
      layers: candidateLayers,
    };
  }
}
