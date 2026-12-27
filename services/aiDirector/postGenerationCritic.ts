/**
 * Automatic Post-Generation Overlap, Safe-Zone & Contrast Critic
 * Audits and auto-repairs AI-generated artboards before they are presented to the user:
 * 1. Safe-Zone Clamping — prevents foreground text/badges from clipping off canvas edges or HUD zones.
 * 2. Text-on-Text Collision Resolution — separates overlapping headlines, subheads, body, and CTA blocks.
 * 3. WCAG AA Contrast Enforcement — ensures legible ink over underlying cards/artboard backgrounds and adds
 *    legibility text-shadows when text floats directly over photography.
 */

import type { Artboard, ImageLayer, Layer, ShapeLayer, TextLayer } from '../../types';
import { computeSafeZoneAndOverlapRepairs, computeSafeZoneBounds } from '../agentSuperpowers';

export interface DesignCriticReport {
  passed: boolean;
  overlapsFixed: number;
  safeZonesFixed: number;
  contrastFixed: number;
  autoFitCount: number;
  ctaCoupledCount?: number;
  dividersFixed?: number;
  duplicatesRemoved?: number;
  deadPlaceholdersRemoved?: number;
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

const CTA_NAME_RE = /\b(cta|button|btn)\b/i;
const CTA_TEXT_ACTION_RE =
  /^(?:shop|buy|open|get|order|start|sign\s*up|book|learn\s*more|join|reserve|claim|discover|explore|visit|register|apply|download|try)\b/i;

function normalizeCopyTokens(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9%+.]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function isLikelyCtaButtonShape(layer: Layer, artW: number, artH: number): layer is ShapeLayer {
  if (layer.type !== 'rectangle' || layer.visible === false || layer.locked) {
    return false;
  }
  const w = layer.width || 0;
  const h = layer.height || 0;
  if (w < 110 || w > Math.min(580, artW * 0.65) || h < 34 || h > Math.min(125, artH * 0.22)) {
    return false;
  }
  if (CTA_NAME_RE.test(layer.name || '')) {
    return true;
  }
  const shape = layer as ShapeLayer;
  const fill = shape.color;
  const opacity = shape.opacity ?? 1;
  // Solid opaque accent/button pill or rounded rect (not a thin divider, not a full-width card)
  return Boolean(
    opacity >= 0.7 && fill && fill !== 'transparent' && parseHexToRgb(fill) && (shape.cornerRadius ?? 0) >= 4
  );
}

function isThinHorizontalDivider(layer: Layer, artW: number): layer is ShapeLayer {
  if (layer.type !== 'rectangle' || layer.visible === false || layer.locked) {
    return false;
  }
  const w = layer.width || 0;
  const h = layer.height || 0;
  return h > 0 && h <= 8 && w >= Math.max(80, artW * 0.12);
}

function isUnstyledLargeFillerSquare(layer: Layer, allLayers: Layer[], artW: number, artH: number): boolean {
  if (layer.type !== 'rectangle' || layer.visible === false || layer.locked) {
    return false;
  }
  const w = layer.width || 0;
  const h = layer.height || 0;
  // Exclude full-bleed backgrounds, edge scrims, thin dividers, and button-sized pills
  if (w < 150 || h < 150) {
    return false;
  }
  if (w >= artW * 0.8 || h >= artH * 0.8) {
    return false;
  }
  if (/\b(background|bg|scrim|overlay|gradient|vignette|shadow|frame|border)\b/i.test(layer.name || '')) {
    return false;
  }
  const shape = layer as ShapeLayer;
  if (shape.gradient || (shape.opacity ?? 1) < 0.35) {
    return false;
  }
  // If it has a stroke and transparent fill, it is an intentional frame
  if (shape.color === 'transparent' || !parseHexToRgb(shape.color)) {
    return false;
  }
  // Check whether ANY visible text or image layer overlaps inside this rectangle
  const rectBox = { x: layer.x || 0, y: layer.y || 0, w, h };
  const containsContent = allLayers.some((other) => {
    if (other.id === layer.id || other.visible === false) {
      return false;
    }
    if (other.type !== 'text' && other.type !== 'image') {
      return false;
    }
    const ow = other.width || 80;
    const oh = other.type === 'text' ? estimateTextHeight(other as TextLayer) : other.height || 80;
    return rectsOverlapWithGap(rectBox, { x: other.x || 0, y: other.y || 0, w: ow, h: oh }, -4);
  });
  return !containsContent;
}

/**
 * Runs an automatic post-generation Overlap, Safe-Zone, CTA-Coupling, Divider-Reflow,
 * Duplicate-Copy, Dead-Placeholder, and WCAG Contrast Critic on an artboard.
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

  let deadPlaceholdersRemoved = 0;
  let duplicatesRemoved = 0;
  let ctaCoupledCount = 0;
  let dividersFixed = 0;

  // Pass 0A: Strip dead/empty image placeholders (e.g. failed asset generations that left empty boxes)
  layers = layers.filter((layer) => {
    if (layer.type === 'image') {
      const img = layer as ImageLayer;
      const src = typeof img.src === 'string' ? img.src.trim() : '';
      if (!src) {
        deadPlaceholdersRemoved += 1;
        return false;
      }
    }
    return true;
  });

  // Pass 0B: Strip duplicate/redundant text layers (e.g. subtitle echoing the exact headline or duplicate stat pills)
  const visibleTextsByImportance = layers
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false && !l.locked)
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));

  const keptTextSignatures: Array<{ id: string; norm: string; tokens: Set<string>; fontSize: number }> = [];
  const duplicateTextIds = new Set<string>();

  for (const tl of visibleTextsByImportance) {
    const tokens = normalizeCopyTokens(tl.text || '');
    const norm = tokens.join(' ');
    if (!norm) {
      continue;
    }
    const isCtaLabel = CTA_NAME_RE.test(tl.name || '') || CTA_TEXT_ACTION_RE.test((tl.text || '').trim());
    let isDuplicate = false;

    for (const kept of keptTextSignatures) {
      if (kept.norm === norm) {
        isDuplicate = true;
        break;
      }
      if (!isCtaLabel && tokens.length >= 2 && kept.tokens.size >= tokens.length) {
        const overlapCount = tokens.filter((t) => kept.tokens.has(t)).length;
        if (overlapCount / tokens.length >= 0.8) {
          isDuplicate = true;
          break;
        }
      }
    }

    if (isDuplicate) {
      duplicateTextIds.add(tl.id);
      duplicatesRemoved += 1;
    } else {
      keptTextSignatures.push({ id: tl.id, norm, tokens: new Set(tokens), fontSize: tl.fontSize || 24 });
    }
  }

  if (duplicateTextIds.size > 0) {
    layers = layers.filter((l) => !duplicateTextIds.has(l.id));
  }

  // Pass 0C: Identify CTA button <-> CTA label pairs BEFORE safe-zone/overlap reflow so they stay coupled
  const ctaButtonToTextId = new Map<string, string>();
  const ctaTextToButtonId = new Map<string, string>();
  const candidateCtaButtons = layers.filter((l) => isLikelyCtaButtonShape(l, artW, artH)) as ShapeLayer[];
  const candidateCtaTexts = layers.filter((l): l is TextLayer => l.type === 'text' && l.visible !== false && !l.locked);

  // First match by spatial overlap
  for (const btn of candidateCtaButtons) {
    const btnBox = { x: btn.x || 0, y: btn.y || 0, w: btn.width || 180, h: btn.height || 52 };
    const overlappingText = candidateCtaTexts.find((tl) => {
      if (ctaTextToButtonId.has(tl.id)) {
        return false;
      }
      if ((tl.text || '').trim().length > 48) {
        return false;
      }
      const tlH = estimateTextHeight(tl);
      const cx = (tl.x || 0) + (tl.width || 120) / 2;
      const cy = (tl.y || 0) + tlH / 2;
      return rectContainsPoint({ x: btnBox.x - 18, y: btnBox.y - 18, w: btnBox.w + 36, h: btnBox.h + 36 }, cx, cy);
    });
    if (overlappingText) {
      ctaButtonToTextId.set(btn.id, overlappingText.id);
      ctaTextToButtonId.set(overlappingText.id, btn.id);
    }
  }

  // Second: pair any remaining explicit CTA button with an unpaired CTA text layer (re-unites orphaned lime CTA buttons)
  for (const btn of candidateCtaButtons) {
    if (ctaButtonToTextId.has(btn.id)) {
      continue;
    }
    const isExplicitCtaBtn = CTA_NAME_RE.test(btn.name || '');
    const orphanCtaText = candidateCtaTexts.find(
      (tl) =>
        !ctaTextToButtonId.has(tl.id) &&
        (tl.text || '').trim().length <= 40 &&
        (CTA_NAME_RE.test(tl.name || '') || CTA_TEXT_ACTION_RE.test((tl.text || '').trim()))
    );
    if (orphanCtaText && (isExplicitCtaBtn || (btn.y || 0) >= artH * 0.45)) {
      ctaButtonToTextId.set(btn.id, orphanCtaText.id);
      ctaTextToButtonId.set(orphanCtaText.id, btn.id);
      ctaCoupledCount += 1;
    }
  }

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
    const pairedBtnId = ctaTextToButtonId.get(tl.id);
    const pairedBtnIdx = pairedBtnId ? layers.findIndex((l) => l.id === pairedBtnId) : -1;
    const pairedBtn = pairedBtnIdx >= 0 ? ({ ...(layers[pairedBtnIdx] as ShapeLayer) } as ShapeLayer) : null;

    if (pairedBtn) {
      // Treat CTA button + text as a single atomic unit so label never drifts outside its button
      let btnW = Math.min(safe.right - safe.left, Math.max(pairedBtn.width || 220, 160));
      let btnH = Math.max(pairedBtn.height || 52, 46);
      const labelText = (tl.text || '').trim();
      const maxFitFont = Math.min(26, Math.max(16, Math.round(btnH * 0.42)));
      let nextFont = Math.max(16, Math.min(maxFitFont, tl.fontSize || 18));
      const estSingleLineW = labelText.length * nextFont * 0.62;
      if (estSingleLineW > btnW - 28) {
        const grownW = Math.min(safe.right - safe.left, Math.ceil(estSingleLineW + 44));
        if (grownW <= Math.min(540, artW * 0.62)) {
          btnW = grownW;
        } else {
          nextFont = Math.max(14, Math.floor((btnW - 32) / Math.max(1, labelText.length) / 0.62));
        }
      }
      const nextTextH = Math.ceil(nextFont * 1.25);
      btnH = Math.max(btnH, nextTextH + 18);

      const btnX = Math.max(safe.left, Math.min(safe.right - btnW, pairedBtn.x || safe.left));
      let btnY = Math.max(safe.top, Math.min(safe.bottom - btnH, pairedBtn.y || safe.bottom - btnH));

      let btnBox = { id: tl.id, x: btnX, y: btnY, w: btnW, h: btnH };
      let collided = false;
      for (const prev of placedTextBoxes) {
        if (rectsOverlapWithGap(btnBox, prev, 4)) {
          collided = true;
          btnY = Math.round(prev.y + prev.h + minTextGapPx);
          btnBox = { ...btnBox, y: btnY };
        }
      }
      if (btnBox.y + btnBox.h > safe.bottom) {
        btnY = Math.max(safe.top, safe.bottom - btnBox.h);
        btnBox = { ...btnBox, y: btnY };
      }

      layers[pairedBtnIdx] = {
        ...pairedBtn,
        x: Math.round(btnBox.x),
        y: Math.round(btnBox.y),
        width: Math.round(btnBox.w),
        height: Math.round(btnBox.h),
      };
      layers[entry.index] = {
        ...tl,
        fontSize: nextFont,
        x: Math.round(btnBox.x + 12),
        y: Math.round(btnBox.y + (btnBox.h - nextTextH) / 2),
        width: Math.round(btnBox.w - 24),
        height: nextTextH,
        textAlign: 'center',
      };
      if (collided) {
        overlapsFixed += 1;
      }
      ctaCoupledCount += 1;
      placedTextBoxes.push(btnBox);
      continue;
    }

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
    let fontResized = false;
    let clampedBottom = false;
    if (box.y + box.h > safe.bottom) {
      const availableH = Math.max(24, safe.bottom - box.y);
      if (availableH < box.h && (tl.fontSize || 24) > 16) {
        const scale = Math.max(0.68, availableH / Math.max(1, box.h));
        const nextFontSize = Math.max(14, Math.round((tl.fontSize || 24) * scale));
        if (nextFontSize !== (tl.fontSize || 24)) {
          tl.fontSize = nextFontSize;
          fontResized = true;
        }
        nextH = estimateTextHeight({ ...tl, width: nextW });
        box = { ...box, h: nextH };
      }
      if (box.y + box.h > safe.bottom) {
        nextY = Math.max(safe.top, safe.bottom - box.h);
        if (nextY !== box.y) {
          clampedBottom = true;
          safeZonesFixed += 1;
        }
        box = { ...box, y: nextY };
      }
    }

    if (collided) {
      overlapsFixed += 1;
    }

    if (moved || collided || fontResized || clampedBottom) {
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

  // Pass 2.5A: Remove truly orphaned empty CTA button rectangles (zero text paired/inside) & unstyled large filler squares
  const emptyDecorativeIds = new Set<string>();
  for (const layer of layers) {
    if (CTA_NAME_RE.test(layer.name || '') && layer.type === 'rectangle' && !ctaButtonToTextId.has(layer.id)) {
      const btnBox = { x: layer.x || 0, y: layer.y || 0, w: layer.width || 100, h: layer.height || 40 };
      const hasAnyTextInside = layers.some(
        (other) =>
          other.type === 'text' &&
          other.visible !== false &&
          rectsOverlapWithGap(
            btnBox,
            { x: other.x || 0, y: other.y || 0, w: other.width || 100, h: estimateTextHeight(other as TextLayer) },
            -2
          )
      );
      if (!hasAnyTextInside) {
        emptyDecorativeIds.add(layer.id);
        deadPlaceholdersRemoved += 1;
      }
    } else if (isUnstyledLargeFillerSquare(layer, layers, artW, artH)) {
      emptyDecorativeIds.add(layer.id);
      deadPlaceholdersRemoved += 1;
    }
  }
  if (emptyDecorativeIds.size > 0) {
    layers = layers.filter((l) => !emptyDecorativeIds.has(l.id));
  }

  // Pass 2.5B: Text-to-Horizontal-Divider Collision Reflow
  const finalTextBoxes = layers
    .filter((l): l is TextLayer => l.type === 'text' && l.visible !== false)
    .map((tl) => ({
      id: tl.id,
      x: tl.x || 0,
      y: tl.y || 0,
      w: tl.width || 200,
      h: estimateTextHeight(tl),
    }));

  const dividerIdsToRemove = new Set<string>();
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    if (!isThinHorizontalDivider(layer, artW)) {
      continue;
    }
    const divX = layer.x || 0;
    const divW = layer.width || 100;
    const divH = layer.height || 2;
    let divY = layer.y || 0;

    const collidesWithText = (yCandidate: number): { hit: boolean; maxBottom: number } => {
      let hit = false;
      let maxBottom = yCandidate;
      for (const tb of finalTextBoxes) {
        const horizOverlap = Math.min(divX + divW, tb.x + tb.w) - Math.max(divX, tb.x);
        if (horizOverlap < 12) {
          continue;
        }
        if (yCandidate + divH >= tb.y - 10 && yCandidate <= tb.y + tb.h + 10) {
          hit = true;
          maxBottom = Math.max(maxBottom, tb.y + tb.h);
        }
      }
      return { hit, maxBottom };
    };

    const initialCheck = collidesWithText(divY);
    if (initialCheck.hit) {
      const shiftedY = Math.round(initialCheck.maxBottom + 16);
      const afterShift = collidesWithText(shiftedY);
      if (shiftedY + divH <= safe.bottom && !afterShift.hit) {
        divY = shiftedY;
        layers[i] = { ...layer, y: divY };
        dividersFixed += 1;
      } else {
        dividerIdsToRemove.add(layer.id);
        dividersFixed += 1;
      }
    }
  }
  if (dividerIdsToRemove.size > 0) {
    layers = layers.filter((l) => !dividerIdsToRemove.has(l.id));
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
  if (ctaCoupledCount > 0) {
    notes.push(`Locked and centered ${ctaCoupledCount} CTA button-label pair(s).`);
  }
  if (dividersFixed > 0) {
    notes.push(`Reflowed ${dividersFixed} horizontal divider collision(s).`);
  }
  if (duplicatesRemoved > 0) {
    notes.push(`Removed ${duplicatesRemoved} duplicate copy layer(s).`);
  }
  if (deadPlaceholdersRemoved > 0) {
    notes.push(`Removed ${deadPlaceholdersRemoved} empty placeholder or unstyled filler layer(s).`);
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

  const issuesBefore =
    overlapsFixed +
    safeZonesFixed +
    contrastFixed +
    dividersFixed +
    duplicatesRemoved +
    deadPlaceholdersRemoved +
    remainingIssues;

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
      ctaCoupledCount,
      dividersFixed,
      duplicatesRemoved,
      deadPlaceholdersRemoved,
      issuesBefore,
      issuesAfter: remainingIssues,
      notes,
    },
  };
}
