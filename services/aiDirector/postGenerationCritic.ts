/**
 * Automatic Post-Generation Overlap, Safe-Zone & Contrast Critic
 * Audits and auto-repairs AI-generated artboards before they are presented to the user:
 * 1. Safe-Zone Clamping — prevents foreground text/badges from clipping off canvas edges or HUD zones.
 * 2. Text-on-Text Collision Resolution — separates overlapping headlines, subheads, body, and CTA blocks.
 * 3. WCAG AA Contrast Enforcement — ensures legible ink over underlying cards/artboard backgrounds and adds
 *    legibility text-shadows when text floats directly over photography.
 */

import type { Artboard, Layer, ShapeLayer, TextLayer } from '../../types';
import { computeSafeZoneAndOverlapRepairs, computeSafeZoneBounds } from '../agentSuperpowers';

export interface DesignCriticReport {
  passed: boolean;
  overlapsFixed: number;
  safeZonesFixed: number;
  contrastFixed: number;
  autoFitCount: number;
  issuesBefore: number;
  issuesAfter: number;
  notes: string[];
}

export interface DesignCriticOptions {
  minBodyContrast?: number;
  minHeadingContrast?: number;
  minTextGapPx?: number;
}

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function parseHexToRgb(color?: string): [number, number, number] | null {
  if (!color || typeof color !== 'string') {
    return null;
  }
  const trimmed = color.trim();
  const hexMatch = trimmed.match(HEX_COLOR_RE);
  if (hexMatch) {
    const raw = hexMatch[1];
    const full =
      raw.length === 3
        ? raw
            .split('')
            .map((c) => c + c)
            .join('')
        : raw;
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
  }
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [
      Math.min(255, Math.max(0, Number(rgbMatch[1]))),
      Math.min(255, Math.max(0, Number(rgbMatch[2]))),
      Math.min(255, Math.max(0, Number(rgbMatch[3]))),
    ];
  }
  return null;
}

export function relativeLuminance(color: string): number {
  const rgb = parseHexToRgb(color);
  if (!rgb) {
    return 0.08;
  }
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
}

export function wcagContrastRatio(fgColor: string, bgColor: string): number {
  const l1 = relativeLuminance(fgColor);
  const l2 = relativeLuminance(bgColor);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function pickAccessibleInkColor(bgColor: string, preferredColor?: string, minRatio = 4.5): string {
  if (preferredColor && parseHexToRgb(preferredColor) && wcagContrastRatio(preferredColor, bgColor) >= minRatio) {
    return preferredColor;
  }
  const lightInk = '#F8FAFC';
  const darkInk = '#090A0F';
  return wcagContrastRatio(lightInk, bgColor) >= wcagContrastRatio(darkInk, bgColor) ? lightInk : darkInk;
}

function rectContainsPoint(rect: { x: number; y: number; w: number; h: number }, px: number, py: number): boolean {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

function rectsOverlapWithGap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  gap = 0
): boolean {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

export function estimateTextHeight(layer: TextLayer): number {
  const fontSize = Math.max(12, layer.fontSize || 24);
  const lineHeight = layer.lineHeight || 1.15;
  const text = String(layer.text || '');
  const boxW = Math.max(60, layer.width || 300);
  const charsPerLine = Math.max(4, Math.floor(boxW / Math.max(6, fontSize * 0.56)));
  const explicitLines = text.split('\n');
  let totalLines = 0;
  for (const line of explicitLines) {
    totalLines += Math.max(1, Math.ceil(line.length / charsPerLine));
  }
  const estimated = Math.ceil(totalLines * fontSize * lineHeight);
  return Math.max(layer.height || 0, estimated);
}

export function resolveBackdropForText(
  textLayer: TextLayer,
  textIdx: number,
  allLayers: Layer[],
  artboardBg: string
): { color: string; sitsOverImage: boolean } {
  const cx = (textLayer.x || 0) + (textLayer.width || 200) / 2;
  const cy = (textLayer.y || 0) + estimateTextHeight(textLayer) / 2;
  let sitsOverImage = false;

  // Walk downward through layers visually behind this text layer
  for (let i = textIdx - 1; i >= 0; i--) {
    const candidate = allLayers[i];
    if (!candidate || candidate.visible === false || candidate.isGroup) {
      continue;
    }
    const box = {
      x: candidate.x || 0,
      y: candidate.y || 0,
      w: candidate.width || 100,
      h: candidate.height || 40,
    };
    if (!rectContainsPoint(box, cx, cy)) {
      continue;
    }
    if (candidate.type === 'image') {
      sitsOverImage = true;
      continue;
    }
    if (candidate.type !== 'text' && candidate.type !== 'adjustment') {
      const shape = candidate as ShapeLayer;
      const opacity = shape.opacity ?? 1;
      const fill = shape.color;
      if (opacity >= 0.45 && fill && fill !== 'transparent' && parseHexToRgb(fill)) {
        return { color: fill, sitsOverImage: false };
      }
    }
  }

  return {
    color: parseHexToRgb(artboardBg) ? artboardBg : '#0B0D14',
    sitsOverImage,
  };
}

/**
 * Runs an automatic post-generation Overlap, Safe-Zone, and WCAG Contrast Critic on an artboard.
 * Returns a new repaired Artboard (never mutating the input) along with a structured report.
 */
export function runPostGenerationDesignCritic(
  artboard: Artboard,
  options: DesignCriticOptions = {}
): { artboard: Artboard; report: DesignCriticReport } {
  const minBodyContrast = options.minBodyContrast ?? 4.5;
  const minHeadingContrast = options.minHeadingContrast ?? 3.0;
  const minTextGapPx = options.minTextGapPx ?? 12;

  const artW = artboard.width || 1080;
  const artH = artboard.height || 1080;
  const safe = computeSafeZoneBounds(artW, artH);
  const artboardBg = artboard.backgroundColor || '#0B0D14';
  const notes: string[] = [];

  // Deep-clone layers so input is never mutated
  let layers: Layer[] = (artboard.layers || []).map((l) => ({ ...l }));

  // Pass 1: Run deterministic safe-zone + auto-fit repairs
  const baseRepairs = computeSafeZoneAndOverlapRepairs({ ...artboard, layers });
  if (Object.keys(baseRepairs.updates).length > 0) {
    layers = layers.map((l) => (baseRepairs.updates[l.id] ? ({ ...l, ...baseRepairs.updates[l.id] } as Layer) : l));
  }

  let safeZonesFixed = baseRepairs.clampedCount;
  let overlapsFixed = baseRepairs.overlapResolvedCount;
  const autoFitCount = baseRepairs.autoFitEnabledCount;
  let contrastFixed = 0;

  // Pass 2: Enforce guaranteed vertical separation between any still-colliding foreground text layers
  const textEntries = layers
    .map((layer, index) => ({ layer, index }))
    .filter(({ layer }) => layer.type === 'text' && layer.visible !== false && !layer.locked)
    .sort((a, b) => (a.layer.y || 0) - (b.layer.y || 0) || (a.layer.x || 0) - (b.layer.x || 0));

  const placedTextBoxes: Array<{ id: string; x: number; y: number; w: number; h: number }> = [];
  for (const entry of textEntries) {
    const tl = { ...(layers[entry.index] as TextLayer) };
    const nextX = Math.max(
      safe.left,
      Math.min(safe.right - Math.min(tl.width || 200, safe.right - safe.left), tl.x || 0)
    );
    let nextY = Math.max(safe.top, tl.y || 0);
    const nextW = Math.min(tl.width || 200, safe.right - safe.left);
    let nextH = estimateTextHeight({ ...tl, width: nextW });
    const moved = nextX !== (tl.x || 0) || nextY !== (tl.y || 0) || nextW !== (tl.width || 200);
    if (moved) {
      safeZonesFixed += 1;
    }

    let box = { id: tl.id, x: nextX, y: nextY, w: nextW, h: nextH };
    let collided = false;
    for (const prev of placedTextBoxes) {
      if (rectsOverlapWithGap(box, prev, 2)) {
        collided = true;
        nextY = Math.round(prev.y + prev.h + minTextGapPx);
        box = { ...box, y: nextY };
      }
    }

    // Keep pushed box inside safe bottom bound; gently scale fontSize down if needed
    if (box.y + box.h > safe.bottom) {
      const availableH = Math.max(24, safe.bottom - box.y);
      if (availableH < box.h && (tl.fontSize || 24) > 16) {
        const scale = Math.max(0.68, availableH / Math.max(1, box.h));
        tl.fontSize = Math.max(14, Math.round((tl.fontSize || 24) * scale));
        nextH = estimateTextHeight({ ...tl, width: nextW });
        box = { ...box, h: nextH };
      }
      if (box.y + box.h > safe.bottom) {
        nextY = Math.max(safe.top, safe.bottom - box.h);
        box = { ...box, y: nextY };
      }
    }

    if (collided) {
      overlapsFixed += 1;
    }

    if (moved || collided) {
      layers[entry.index] = {
        ...tl,
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.w),
        height: Math.max(tl.height || 0, Math.round(box.h)),
      };
    }

    placedTextBoxes.push(box);
  }

  // Pass 3: WCAG AA Contrast check & auto-repair on every visible TextLayer
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    if (layer.type !== 'text' || layer.visible === false || layer.locked) {
      continue;
    }
    const tl = layer as TextLayer;
    const isLargeDisplay = (tl.fontSize || 24) >= 36;
    const threshold = isLargeDisplay ? minHeadingContrast : minBodyContrast;
    const { color: effectiveBg, sitsOverImage } = resolveBackdropForText(tl, i, layers, artboardBg);
    const currentColor = tl.color || '#FFFFFF';
    const ratio = wcagContrastRatio(currentColor, effectiveBg);

    let updated: TextLayer | null = null;
    if (ratio < threshold) {
      const fixedColor = pickAccessibleInkColor(effectiveBg, undefined, threshold);
      updated = { ...tl, color: fixedColor };
      contrastFixed += 1;
    }

    // If text sits over photography/imagery without an opaque card behind it, ensure a subtle legibility shadow
    if (sitsOverImage && !tl.textShadow) {
      const target = updated || { ...tl };
      const inkLum = relativeLuminance(target.color || '#FFFFFF');
      updated = {
        ...target,
        textShadow: {
          offsetX: 0,
          offsetY: 3,
          blur: 14,
          color: inkLum > 0.4 ? 'rgba(0, 0, 0, 0.72)' : 'rgba(255, 255, 255, 0.65)',
        },
      };
    }

    if (updated) {
      layers[i] = updated;
    }
  }

  if (overlapsFixed > 0) {
    notes.push(`Resolved ${overlapsFixed} text overlap collision(s).`);
  }
  if (safeZonesFixed > 0) {
    notes.push(`Clamped ${safeZonesFixed} element(s) inside channel safe zones.`);
  }
  if (contrastFixed > 0) {
    notes.push(`Upgraded ${contrastFixed} low-contrast text layer(s) to WCAG AA legibility.`);
  }

  // Verify remaining contrast issues after repair
  let remainingIssues = 0;
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    if (layer.type !== 'text' || layer.visible === false || layer.locked) {
      continue;
    }
    const tl = layer as TextLayer;
    const threshold = (tl.fontSize || 24) >= 36 ? minHeadingContrast : minBodyContrast;
    const { color: effectiveBg } = resolveBackdropForText(tl, i, layers, artboardBg);
    if (wcagContrastRatio(tl.color || '#FFFFFF', effectiveBg) < threshold) {
      remainingIssues += 1;
    }
  }

  const issuesBefore = overlapsFixed + safeZonesFixed + contrastFixed + remainingIssues;

  return {
    artboard: {
      ...artboard,
      layers,
    },
    report: {
      passed: remainingIssues === 0,
      overlapsFixed,
      safeZonesFixed,
      contrastFixed,
      autoFitCount,
      issuesBefore,
      issuesAfter: remainingIssues,
      notes,
    },
  };
}
