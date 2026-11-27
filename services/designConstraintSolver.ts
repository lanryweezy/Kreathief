/**
 * Deterministic Design Grammar & Spatial Constraint Solver
 * Models explicit geometric relationships between semantic layers
 * (headline -> subheadline vertical anchor, badge -> hero top-right pin,
 * cta_label -> cta_bg center pin, hero <-> copy non-overlap) so moving a
 * product or hero element automatically re-balances typography.
 */

import type { Layer, SemanticLayerRole } from '../types';
import { classifyLayerRole } from './smartResizeEngine';

export type ConstraintType = 'vertical_stack' | 'top_right_pin' | 'center_inside' | 'avoid_overlap';

export interface DesignConstraint {
  id: string;
  type: ConstraintType;
  anchorId: string;
  dependentId: string;
  gapPx?: number;
  offsetX?: number;
  offsetY?: number;
  description: string;
}

export interface ConstraintSolveResult {
  layers: Layer[];
  adjustedLayerIds: string[];
  appliedConstraints: string[];
}

function getBounds(l: Layer) {
  const w = (l as any).width || 120;
  const h = (l as any).height || 48;
  return { x: l.x || 0, y: l.y || 0, w, h };
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  padding = 12
): boolean {
  return (
    a.x - padding < b.x + b.w && a.x + a.w + padding > b.x && a.y - padding < b.y + b.h && a.y + a.h + padding > b.y
  );
}

/**
 * Infers semantic spatial grammar constraints across an artboard's layers.
 */
export function inferDesignConstraints(
  layers: Layer[],
  canvasSize: { width: number; height: number }
): DesignConstraint[] {
  const W = canvasSize.width || 1080;
  const H = canvasSize.height || 1350;
  const roleMap = new Map<string, SemanticLayerRole>();
  layers.forEach((l) => roleMap.set(l.id, classifyLayerRole(l, layers, W, H)));

  const constraints: DesignConstraint[] = [];
  const headline = layers.find((l) => roleMap.get(l.id) === 'headline');
  const subheadline = layers.find((l) => roleMap.get(l.id) === 'subheadline');
  const hero = layers.find(
    (l) => roleMap.get(l.id) === 'media_focal' || l.type === 'image' || Boolean((l as any).isFrame)
  );
  const badge = layers.find(
    (l) => roleMap.get(l.id) === 'hero_badge' || /badge|starburst|pill|tag|price/i.test(l.name || '')
  );
  const ctaLabel = layers.find((l) => roleMap.get(l.id) === 'cta_label');
  const ctaBg = layers.find((l) => roleMap.get(l.id) === 'cta_button');

  if (headline && subheadline) {
    constraints.push({
      id: `stack-${headline.id}-${subheadline.id}`,
      type: 'vertical_stack',
      anchorId: headline.id,
      dependentId: subheadline.id,
      gapPx: 24,
      description: `Subhead "${subheadline.name}" anchors 24px below headline "${headline.name}"`,
    });
  }

  if (hero && badge && hero.id !== badge.id) {
    constraints.push({
      id: `pin-${hero.id}-${badge.id}`,
      type: 'top_right_pin',
      anchorId: hero.id,
      dependentId: badge.id,
      offsetX: -16,
      offsetY: 16,
      description: `Badge "${badge.name}" stays pinned top-right of hero "${hero.name}"`,
    });
  }

  if (ctaBg && ctaLabel) {
    constraints.push({
      id: `center-${ctaBg.id}-${ctaLabel.id}`,
      type: 'center_inside',
      anchorId: ctaBg.id,
      dependentId: ctaLabel.id,
      description: `CTA label "${ctaLabel.name}" stays centered inside "${ctaBg.name}"`,
    });
  }

  if (hero && headline && hero.id !== headline.id) {
    constraints.push({
      id: `avoid-${hero.id}-${headline.id}`,
      type: 'avoid_overlap',
      anchorId: hero.id,
      dependentId: headline.id,
      gapPx: 28,
      description: `Headline "${headline.name}" re-balances to avoid overlapping hero "${hero.name}"`,
    });
  }

  return constraints;
}

/**
 * Deterministically resolves layout constraints after a layer is moved or resized.
 */
export function solveConstraintsAfterMove(
  layers: Layer[],
  movedLayerId: string,
  canvasSize: { width: number; height: number }
): ConstraintSolveResult {
  const W = canvasSize.width || 1080;
  const H = canvasSize.height || 1350;
  const SAFE = Math.round(Math.min(W, H) * 0.05);

  const constraints = inferDesignConstraints(layers, canvasSize);
  const nextLayers: Layer[] = layers.map((l) => ({ ...l }));
  const byId = new Map<string, Layer>(nextLayers.map((l) => [l.id, l]));
  const adjustedSet = new Set<string>();
  const appliedConstraints: string[] = [];

  const queue: string[] = [movedLayerId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const anchorId = queue.shift()!;
    if (visited.has(anchorId)) {
      continue;
    }
    visited.add(anchorId);

    const anchor = byId.get(anchorId);
    if (!anchor) {
      continue;
    }
    const ab = getBounds(anchor);

    const outgoing = constraints.filter((c) => c.anchorId === anchorId);
    for (const c of outgoing) {
      const dep = byId.get(c.dependentId);
      if (!dep || dep.locked) {
        continue;
      }
      const db = getBounds(dep);

      if (c.type === 'vertical_stack') {
        const targetY = Math.min(H - SAFE - db.h, Math.max(SAFE, Math.round(ab.y + ab.h + (c.gapPx ?? 24))));
        if (Math.abs(dep.y - targetY) > 1) {
          dep.y = targetY;
          adjustedSet.add(dep.id);
          appliedConstraints.push(c.description);
          queue.push(dep.id);
        }
      } else if (c.type === 'top_right_pin') {
        const targetX = Math.min(W - SAFE - db.w, Math.max(SAFE, Math.round(ab.x + ab.w - db.w + (c.offsetX ?? -16))));
        const targetY = Math.min(H - SAFE - db.h, Math.max(SAFE, Math.round(ab.y + (c.offsetY ?? 16))));
        if (Math.abs(dep.x - targetX) > 1 || Math.abs(dep.y - targetY) > 1) {
          dep.x = targetX;
          dep.y = targetY;
          adjustedSet.add(dep.id);
          appliedConstraints.push(c.description);
          queue.push(dep.id);
        }
      } else if (c.type === 'center_inside') {
        const targetX = Math.round(ab.x + (ab.w - db.w) / 2);
        const targetY = Math.round(ab.y + (ab.h - db.h) / 2);
        if (Math.abs(dep.x - targetX) > 1 || Math.abs(dep.y - targetY) > 1) {
          dep.x = targetX;
          dep.y = targetY;
          adjustedSet.add(dep.id);
          appliedConstraints.push(c.description);
          queue.push(dep.id);
        }
      } else if (c.type === 'avoid_overlap') {
        if (rectsOverlap(ab, db, 16)) {
          const gap = c.gapPx ?? 28;
          const aboveY = Math.round(ab.y - db.h - gap);
          const belowY = Math.round(ab.y + ab.h + gap);
          const targetY = aboveY >= SAFE ? aboveY : Math.min(H - SAFE - db.h, Math.max(SAFE, belowY));
          if (Math.abs(dep.y - targetY) > 1) {
            dep.y = targetY;
            adjustedSet.add(dep.id);
            appliedConstraints.push(c.description);
            queue.push(dep.id);
          }
        }
      }
    }
  }

  return {
    layers: nextLayers,
    adjustedLayerIds: Array.from(adjustedSet),
    appliedConstraints,
  };
}
