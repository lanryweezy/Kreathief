/**
 * Direct Canvas Markup Refinement Engine
 * (Park et al., 2026, arXiv:2602.08830 — "Enhancing Generative AI Image Refinement with Scribbles and Annotations")
 *
 * Translates quick spatial canvas markups (circle, box, arrow, pin + 2-5 word note) into:
 *   1. Exact target layer identification via geometric containment & arrow tail/head proximity.
 *   2. Instant deterministic spatial/styling execution ($0 credits) for direct directives
 *      ("move here", "bigger", "smaller", "center", "make gold", "hide", "delete").
 *   3. Unambiguous normalized-region VLM/NB3 edit prompts when the note requests generative visual edits.
 */

import type { Artboard, Layer, TextLayer } from '../../types';
import { rectifyLayoutGrid } from '../typographyFittingEngine';

export type MarkupStrokeKind = 'circle' | 'box' | 'arrow' | 'pin';

export interface CanvasMarkupAnnotation {
  id: string;
  kind: MarkupStrokeKind;
  /** Primary region or start point (arrow tail / circle center / box top-left). */
  x: number;
  y: number;
  /** Bounding width/height for circle or box. */
  width?: number;
  height?: number;
  /** Arrow destination point (where the user points). */
  toX?: number;
  toY?: number;
  /** Short natural-language note attached to the stroke (e.g., "move here", "make gold", "swap bottle"). */
  note: string;
}

export interface MarkupExecutionResult {
  mode: 'deterministic' | 'generative-prompt';
  applied: boolean;
  targetLayerIds: string[];
  layers: Layer[];
  summary: string;
  generativeDirective?: {
    prompt: string;
    regionPct: { xPct: number; yPct: number; wPct: number; hPct: number };
    targetLayerId?: string;
  };
}

const COLOR_NAME_MAP: Record<string, string> = {
  gold: '#D4AF37',
  champagne: '#E5C687',
  white: '#FFFFFF',
  black: '#090A0F',
  'matte black': '#141418',
  dark: '#0F172A',
  red: '#EF4444',
  crimson: '#DC2626',
  vermilion: '#E04F33',
  orange: '#F97316',
  amber: '#F59E0B',
  emerald: '#10B981',
  green: '#16A34A',
  blue: '#2563EB',
  sky: '#38BDF8',
  cyan: '#06B6D4',
  cream: '#F5F1E8',
  silver: '#CBD5E1',
  bronze: '#B47B44',
};

/**
 * Parses surgical prop/image swap intents like "swap bottle for matte tin" or "replace shoe with coffee cup"
 * so Spatial Pin Director can swap ONLY that target cutout layer using Kreathief's $0 3D library.
 */
export function parseSpatialPropSwapIntent(
  note: string
): { originalSubject?: string; replacementQuery: string } | null {
  const clean = (note || '').trim();
  const swapMatch = clean.match(
    /\b(?:swap|replace|change|switch|turn)\s+(?:this\s+|the\s+)?(.+?)\s+(?:for|with|to|into)\s+(?:a\s+|an\s+|the\s+)?(.+)$/i
  );
  if (swapMatch) {
    const replacement = swapMatch[2].replace(/[.!?]+$/, '').trim();
    // Ignore pure color changes ("turn badge to gold") — those are handled deterministically as style edits
    if (replacement && !COLOR_NAME_MAP[replacement.toLowerCase()] && !/^#[0-9a-fA-F]{6}$/.test(replacement)) {
      return {
        originalSubject: swapMatch[1].trim(),
        replacementQuery: replacement,
      };
    }
  }
  return null;
}

function layerBox(l: Layer): { x: number; y: number; w: number; h: number } {
  return {
    x: l.x,
    y: l.y,
    w: Math.max(20, l.width || 180),
    h: Math.max(16, l.height || 48),
  };
}

function pointInsideOrNearBox(
  px: number,
  py: number,
  box: { x: number; y: number; w: number; h: number },
  pad = 28
): boolean {
  return px >= box.x - pad && px <= box.x + box.w + pad && py >= box.y - pad && py <= box.y + box.h + pad;
}

function boxesOverlapArea(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number }
): number {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ix * iy;
}

/**
 * Resolves which foreground layer(s) a canvas markup stroke is referring to.
 * Background full-bleed layers are skipped unless no foreground layer matches.
 */
export function resolveMarkupTargetLayers(
  layers: Layer[],
  markup: CanvasMarkupAnnotation,
  canvasSize: { width: number; height: number }
): Layer[] {
  const W = Math.max(200, canvasSize.width || 1080);
  const H = Math.max(200, canvasSize.height || 1350);

  const foreground = layers.filter((l) => {
    if (l.visible === false || l.locked) {
      return false;
    }
    const b = layerBox(l);
    const isFullBg = b.w >= W * 0.9 && b.h >= H * 0.9 && /\b(bg|background|stage)\b/i.test(l.name || '');
    return !isFullBg;
  });

  if (markup.kind === 'arrow' || markup.kind === 'pin') {
    const candidates = foreground
      .map((l) => {
        const b = layerBox(l);
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        const hit = pointInsideOrNearBox(markup.x, markup.y, b, 36);
        const dist = Math.hypot(cx - markup.x, cy - markup.y);
        return { layer: l, hit, dist };
      })
      .filter((c) => c.hit || c.dist <= 180)
      .sort((a, b) => Number(b.hit) - Number(a.hit) || a.dist - b.dist);

    return candidates.length > 0 ? [candidates[0].layer] : [];
  }

  // Circle or Box selection
  const w = Math.max(40, markup.width || 160);
  const h = Math.max(40, markup.height || 120);
  const region =
    markup.kind === 'circle' ? { x: markup.x - w / 2, y: markup.y - h / 2, w, h } : { x: markup.x, y: markup.y, w, h };

  const scored = foreground
    .map((l) => {
      const b = layerBox(l);
      const area = boxesOverlapArea(region, b);
      const ratio = area / Math.max(1, Math.min(region.w * region.h, b.w * b.h));
      return { layer: l, ratio };
    })
    .filter((s) => s.ratio >= 0.15)
    .sort((a, b) => b.ratio - a.ratio);

  return scored.map((s) => s.layer);
}

/**
 * Executes a Direct Canvas Markup annotation deterministically whenever possible,
 * or compiles an unambiguous region-grounded prompt for generative visual edits.
 */
export function applyCanvasMarkupAnnotation(
  artboard: Pick<Artboard, 'width' | 'height' | 'layers'>,
  markup: CanvasMarkupAnnotation
): MarkupExecutionResult {
  const W = Math.max(200, artboard.width || 1080);
  const H = Math.max(200, artboard.height || 1350);
  const note = String(markup.note || '').trim();
  const lower = note.toLowerCase();

  const targets = resolveMarkupTargetLayers(artboard.layers || [], markup, { width: W, height: H });
  const targetIds = targets.map((t) => t.id);
  const targetSet = new Set(targetIds);

  if (targets.length === 0) {
    const rw = Math.max(60, markup.width || 220);
    const rh = Math.max(60, markup.height || 220);
    return {
      mode: 'generative-prompt',
      applied: false,
      targetLayerIds: [],
      layers: artboard.layers,
      summary: `No foreground layer matched markup; prepared region-grounded generative prompt for "${note}".`,
      generativeDirective: {
        prompt: `In the marked region (${Math.round((markup.x / W) * 100)}%, ${Math.round((markup.y / H) * 100)}%), apply edit: "${note}". Keep everything outside this region strictly unchanged.`,
        regionPct: {
          xPct: Math.max(0, Math.min(0.95, markup.x / W)),
          yPct: Math.max(0, Math.min(0.95, markup.y / H)),
          wPct: Math.max(0.05, Math.min(1, rw / W)),
          hPct: Math.max(0.05, Math.min(1, rh / H)),
        },
      },
    };
  }

  let nextLayers: Layer[] = (artboard.layers || []).map((l) => ({ ...l }));
  const actions: string[] = [];

  // 1. Delete / remove / hide
  if (/\b(delete|remove|drop|erase)\b/i.test(lower)) {
    nextLayers = nextLayers.filter((l) => !targetSet.has(l.id));
    actions.push(`Removed ${targets.map((t) => `"${t.name || t.id}"`).join(', ')}`);
  } else if (/\b(hide|mute)\b/i.test(lower)) {
    nextLayers = nextLayers.map((l) => (targetSet.has(l.id) ? { ...l, visible: false } : l));
    actions.push(`Hid ${targets.length} layer(s)`);
  }

  // 2. Arrow move ("move here", "shift here", "put here", "drag here")
  if (
    markup.kind === 'arrow' &&
    typeof markup.toX === 'number' &&
    typeof markup.toY === 'number' &&
    (/\b(move|shift|put|place|drag|here)\b/i.test(lower) || lower === '')
  ) {
    const toX = markup.toX;
    const toY = markup.toY;
    nextLayers = nextLayers.map((l) => {
      if (!targetSet.has(l.id)) {
        return l;
      }
      const b = layerBox(l);
      const nextX = Math.max(20, Math.min(W - b.w - 20, Math.round(toX - b.w / 2)));
      const nextY = Math.max(20, Math.min(H - b.h - 20, Math.round(toY - b.h / 2)));
      return { ...l, x: nextX, y: nextY };
    });
    actions.push(`Moved target to (${Math.round(toX)}, ${Math.round(toY)})`);
  }

  // 3. Scale up / down ("bigger", "larger", "smaller", "shrink")
  if (/\b(bigger|larger|grow|scale\s+up|punchier|bolder)\b/i.test(lower)) {
    nextLayers = nextLayers.map((l) => {
      if (!targetSet.has(l.id)) {
        return l;
      }
      if (l.type === 'text') {
        const tl = l as TextLayer;
        const nextFs = Math.min(180, Math.round((tl.fontSize || 36) * 1.22));
        return {
          ...tl,
          fontSize: nextFs,
          fontWeight: '900',
          height: Math.round((tl.height || nextFs * 1.3) * 1.18),
        };
      }
      return {
        ...l,
        width: Math.min(W - 40, Math.round((l.width || 200) * 1.18)),
        height: Math.min(H - 40, Math.round((l.height || 200) * 1.18)),
      };
    });
    actions.push('Scaled up marked layer(s)');
  } else if (/\b(smaller|shrink|tighter|reduce|compact)\b/i.test(lower)) {
    nextLayers = nextLayers.map((l) => {
      if (!targetSet.has(l.id)) {
        return l;
      }
      if (l.type === 'text') {
        const tl = l as TextLayer;
        const nextFs = Math.max(12, Math.round((tl.fontSize || 36) * 0.84));
        return { ...tl, fontSize: nextFs, height: Math.max(20, Math.round((tl.height || 40) * 0.86)) };
      }
      return {
        ...l,
        width: Math.max(24, Math.round((l.width || 200) * 0.84)),
        height: Math.max(24, Math.round((l.height || 200) * 0.84)),
      };
    });
    actions.push('Scaled down marked layer(s)');
  }

  // 4. Alignment ("center", "align left", "align right")
  const alignMatch = lower.match(/\b(left|center|right)\b/);
  if (alignMatch && /\b(align|center|left|right)\b/.test(lower)) {
    const nextAlign = alignMatch[1] as 'left' | 'center' | 'right';
    nextLayers = nextLayers.map((l) => {
      if (!targetSet.has(l.id)) {
        return l;
      }
      if (l.type === 'text') {
        const nextX =
          nextAlign === 'center'
            ? Math.round((W - (l.width || 300)) / 2)
            : nextAlign === 'left'
              ? Math.round(W * 0.06)
              : Math.round(W * 0.94 - (l.width || 300));
        return { ...l, textAlign: nextAlign, x: Math.max(20, nextX) };
      }
      return l;
    });
    actions.push(`Aligned marked layer(s) to ${nextAlign}`);
  }

  // 5. Color change ("make gold", "change to #FF4D2E", "white")
  const hexMatch = note.match(/#[0-9a-fA-F]{6}\b/);
  let nextColor: string | null = hexMatch ? hexMatch[0].toUpperCase() : null;
  if (!nextColor) {
    for (const [name, hex] of Object.entries(COLOR_NAME_MAP)) {
      if (new RegExp(`\\b${name}\\b`, 'i').test(lower)) {
        nextColor = hex;
        break;
      }
    }
  }
  if (nextColor && !/\b(swap|replace|bottle|photo|subject|background)\b/i.test(lower)) {
    nextLayers = nextLayers.map((l) => {
      if (!targetSet.has(l.id) || l.type === 'image') {
        return l;
      }
      return { ...l, color: nextColor! } as Layer;
    });
    actions.push(`Recolored marked layer(s) to ${nextColor}`);
  }

  if (actions.length > 0) {
    const rectified = rectifyLayoutGrid(nextLayers, { width: W, height: H });
    return {
      mode: 'deterministic',
      applied: true,
      targetLayerIds: targetIds,
      layers: rectified.layers,
      summary: `Direct Canvas Markup applied ($0): ${actions.join('; ')}.`,
    };
  }

  // Fallback to generative directive anchored precisely to the target layer
  const primary = targets[0];
  const pb = layerBox(primary);
  return {
    mode: 'generative-prompt',
    applied: false,
    targetLayerIds: targetIds,
    layers: artboard.layers,
    summary: `Resolved target "${primary.name || primary.id}" for generative edit: "${note}".`,
    generativeDirective: {
      targetLayerId: primary.id,
      prompt: `Modify ONLY the layer "${primary.name || primary.id}" at region (${Math.round((pb.x / W) * 100)}%, ${Math.round((pb.y / H) * 100)}%, ${Math.round((pb.w / W) * 100)}%x${Math.round((pb.h / H) * 100)}%): "${note}". Preserve all other layers verbatim.`,
      regionPct: {
        xPct: Math.max(0, Math.min(0.95, pb.x / W)),
        yPct: Math.max(0, Math.min(0.95, pb.y / H)),
        wPct: Math.max(0.05, Math.min(1, pb.w / W)),
        hPct: Math.max(0.05, Math.min(1, pb.h / H)),
      },
    },
  };
}
