/**
 * Phase 2: Art Direction & Visual Taste Engine (Planning Before Pixels)
 *
 * Pure, deterministic studio art-direction module implementing 10 craft systems:
 *  1. Intentional Depth Sandwiching (4 explicit Z-depth planes)
 *  2. Negative Space Budget Enforcement (30-40% breathing room on editorial/luxury)
 *  3. Subject Gaze & Focal-Point Alignment (opposite clean quadrant placement)
 *  4. True Optical Typography Hierarchy (1x / 1.2x / 1.8x / 4.5x-6x + optical tracking)
 *  5. Palette Role Assignment (60-30-10 Rule)
 *  6. Dynamic Color Grading from Hero Photo (sampled dominant + accent pigments)
 *  7. 3 Genuinely Divergent Concepts (Swiss Grid, Full-Bleed Editorial, Kinetic Poster)
 *  8. Micro-Detail Finishing Pass (film grain, 1px hairline rules, metadata stamps, contact shadow)
 *  9. Typography Pairing Intelligence (contrast-by-era pairings via typographyPairingEngine)
 * 10. Safe-Zone & Platform Overlay Awareness (9:16 Reels/Stories/TikTok bottom 20% + right rail)
 */

import type { BrandKit, Layer, ShapeLayer, TextLayer } from '../types';
import {
  rectIntersectionArea,
  rgbToRelativeLuminance,
  wcagContrastFromLuminance,
  type Rect,
  type SampledPhotoPalette,
  type VisualAssetInspection,
} from './visualAssetInspector';
import { selectContrastTypographyPairing, type TypographyPairing } from './typographyPairingEngine';

export type ArtDirectionArchetypeId = 'swiss-grid' | 'editorial-photo' | 'kinetic-poster';

export type DepthPlaneName =
  | 'background-atmosphere'
  | 'oversized-display-type'
  | 'hero-cutout'
  | 'foreground-micro-cta';

export interface PaletteRoles603010 {
  /** 60% canvas ground */
  ground60: string;
  /** 30% structural surface / card / imagery support tone */
  surface30: string;
  /** 10% single high-energy accent for CTA / focal highlight */
  accent10: string;
  /** WCAG AA+ ink color on ground60 */
  inkOnGround: string;
  /** WCAG AA+ ink color on accent10 */
  inkOnAccent: string;
  /** Whether palette was dynamically graded from a hero photograph */
  gradedFromHeroPhoto?: boolean;
}

export interface DivergentArtDirection {
  id: ArtDirectionArchetypeId;
  summary: string;
  archetypeLabel: string;
  macroGrid: string;
  readingOrder: 'F-pattern' | 'Z-pattern' | 'focal-radial';
  needsDepthSandwich: boolean;
  typographyPairing: TypographyPairing;
  paletteRoles: PaletteRoles603010;
  minBreathingRoomRatio: number;
  brief: string;
  imagePrompt: string;
}

export interface DepthSandwichResult {
  layers: Layer[];
  planesUsed: DepthPlaneName[];
  depthSandwichApplied: boolean;
  planeAssignments: Record<string, { plane: DepthPlaneName; zIndex: number }>;
  adjustments: string[];
}

export interface NegativeSpaceBudgetResult {
  layers: Layer[];
  targetMinBreathingRoom: number;
  breathingRoomRatioBefore: number;
  breathingRoomRatioAfter: number;
  adjusted: boolean;
  adjustments: string[];
}

export interface SubjectAlignmentResult {
  layers: Layer[];
  subjectQuadrant: 'upper-left' | 'upper-right' | 'lower-left' | 'lower-right';
  targetQuadrant: 'upper-left' | 'upper-right' | 'lower-left' | 'lower-right';
  movedLayerIds: string[];
  adjustments: string[];
}

export interface OpticalTypographyResult {
  layers: Layer[];
  pairing: TypographyPairing;
  rolesAssigned: Record<string, 'display_hero' | 'subhead' | 'body' | 'eyebrow'>;
  ratios: { eyebrow: number; body: number; subhead: number; displayHero: number };
  adjustments: string[];
}

export interface MicroDetailFinishingResult {
  layers: Layer[];
  addedDetails: string[];
  textureOverlay?: {
    type: 'film-grain';
    opacity: number;
    blendMode: 'overlay';
  };
}

export interface PlatformSafeZoneResult {
  layers: Layer[];
  isVerticalSocialFormat: boolean;
  safeZoneRect: Rect;
  adjustedLayerIds: string[];
  adjustments: string[];
}

export interface Phase2ArtDirectionResult {
  layers: Layer[];
  backgroundColor: string;
  paletteRoles: PaletteRoles603010;
  typographyPairing: TypographyPairing;
  depthSandwich: DepthSandwichResult;
  negativeSpace: NegativeSpaceBudgetResult;
  subjectAlignment?: SubjectAlignmentResult;
  microDetails: MicroDetailFinishingResult;
  safeZone: PlatformSafeZoneResult;
  feedback: string[];
}

// ─── Color Math Utilities ─────────────────────────────────────────────────────

function parseHexRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!hex || typeof hex !== 'string') {
    return null;
  }
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
      return null;
    }
    return { r, g, b };
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
      return null;
    }
    return { r, g, b };
  }
  return null;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function toHex(r: number, g: number, b: number): string {
  const h = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) {
    return hexA;
  }
  const w = Math.max(0, Math.min(1, weightB));
  return toHex(a.r + (b.r - a.r) * w, a.g + (b.g - a.g) * w, a.b + (b.b - a.b) * w);
}

function hexLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) {
    return 0.08;
  }
  return rgbToRelativeLuminance(rgb.r, rgb.g, rgb.b);
}

function hexContrast(hexA: string, hexB: string): number {
  return wcagContrastFromLuminance(hexLuminance(hexA), hexLuminance(hexB));
}

function hexSaturation(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) {
    return 0;
  }
  const max = Math.max(rgb.r, rgb.g, rgb.b) / 255;
  const min = Math.min(rgb.r, rgb.g, rgb.b) / 255;
  return max === 0 ? 0 : (max - min) / max;
}

function bestInkForBackground(bgHex: string): string {
  const lightInk = '#F6F5F0';
  const darkInk = '#0D0E12';
  return hexContrast(lightInk, bgHex) >= hexContrast(darkInk, bgHex) ? lightInk : darkInk;
}

// ─── Layer Classifiers ────────────────────────────────────────────────────────

function isBackgroundLayer(layer: Layer, canvasSize: { width: number; height: number }): boolean {
  const role = layer.aiProvenance?.role;
  if (role === 'background') {
    return true;
  }
  const name = (layer.name || '').toLowerCase();
  const coversCanvas = (layer.width || 0) >= canvasSize.width * 0.88 && (layer.height || 0) >= canvasSize.height * 0.88;
  if (coversCanvas && (layer.type === 'image' || layer.type === 'rectangle')) {
    if (/(background|backdrop|stage|canvas|ground|wash|overlay|scrim|gradient)/.test(name)) {
      return true;
    }
    if (layer.type === 'rectangle' && (layer.x || 0) <= 12 && (layer.y || 0) <= 12) {
      return true;
    }
  }
  return false;
}

function isHeroCutoutLayer(layer: Layer, canvasSize: { width: number; height: number }): boolean {
  if (layer.type !== 'image') {
    return false;
  }
  if (layer.aiProvenance?.role === 'hero-cutout') {
    return true;
  }
  const name = (layer.name || '').toLowerCase();
  if (/(cutout|hero|subject|product|portrait|model|bottle|sneaker|watch|car|dish)/.test(name)) {
    return !isBackgroundLayer(layer, canvasSize);
  }
  // Non-background prominent image
  return !isBackgroundLayer(layer, canvasSize) && (layer.width || 0) >= canvasSize.width * 0.22;
}

function isCtaOrBadgeLayer(layer: Layer): boolean {
  const role = layer.aiProvenance?.role;
  if (role === 'cta') {
    return true;
  }
  const name = (layer.name || '').toLowerCase();
  return /(cta|button|pill|badge|tag|price|offer|stamp|sticker|chip)/.test(name);
}

function isDecorativeHairlineOrShadow(layer: Layer): boolean {
  const name = (layer.name || '').toLowerCase();
  if (/(hairline|divider|rule|contact shadow|micro metadata|editorial stamp)/.test(name)) {
    return true;
  }
  if (layer.type === 'rectangle' && (layer.height || 0) <= 3 && (layer.width || 0) >= 40) {
    return true;
  }
  return false;
}

function isEditorialOrLuxuryBrief(prompt: string, mode?: ArtDirectionArchetypeId): boolean {
  if (mode === 'editorial-photo' || mode === 'swiss-grid') {
    return true;
  }
  return /\b(editorial|luxury|minimal|minimalist|fashion|perfume|oud|watch|jewelry|architecture|gallery|museum|boutique|hotel|real estate|villa|wine|coffee|magazine|swiss|clean)\b/i.test(
    prompt
  );
}

// ─── #5 Palette Role Assignment (60-30-10 Rule) ───────────────────────────────

export function assignPaletteRoles603010(
  groundHex: string = '#0E1015',
  accentHex?: string,
  surfaceHex?: string,
  gradedFromHeroPhoto: boolean = false
): PaletteRoles603010 {
  const ground = parseHexRgb(groundHex) ? groundHex : '#0E1015';
  const isDark = hexLuminance(ground) < 0.34;

  const surface =
    surfaceHex && parseHexRgb(surfaceHex)
      ? surfaceHex
      : isDark
        ? mixHex(ground, '#FFFFFF', 0.08)
        : mixHex(ground, '#000000', 0.07);

  let accent = accentHex && parseHexRgb(accentHex) ? accentHex : isDark ? '#E07A5F' : '#1E3A5F';
  // Ensure the 10% accent visibly separates from the 60% ground (at least 2.4:1 contrast)
  if (hexContrast(accent, ground) < 2.4) {
    accent = isDark ? mixHex(accent, '#FFF3D6', 0.45) : mixHex(accent, '#0F172A', 0.45);
  }

  return {
    ground60: ground,
    surface30: surface,
    accent10: accent,
    inkOnGround: bestInkForBackground(ground),
    inkOnAccent: bestInkForBackground(accent),
    gradedFromHeroPhoto,
  };
}

/**
 * Enforces the 60-30-10 palette rule across non-image layers:
 * - Harmonizes rainbow clutter (> 3 saturated hues) onto the single cohesive accent10 + surface30 system.
 * - Ensures CTA buttons/badges carry accent10 with WCAG-verified inkOnAccent.
 * - Ensures text layers on ground maintain AA contrast.
 */
export function enforcePaletteRoles603010(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  roles: PaletteRoles603010
): { layers: Layer[]; harmonizedCount: number; adjustments: string[] } {
  const saturatedShapeColors = new Set<string>();
  for (const l of layers) {
    if (l.type === 'rectangle' || l.type === 'circle' || l.type === 'triangle') {
      const col = (l as ShapeLayer).color;
      if (col && parseHexRgb(col) && hexSaturation(col) > 0.32 && !isBackgroundLayer(l, canvasSize)) {
        saturatedShapeColors.add(col.toLowerCase());
      }
    }
  }
  const hasRainbowClutter = saturatedShapeColors.size > 2;
  let harmonizedCount = 0;
  const adjustments: string[] = [];

  // Locate CTA/badge shape boxes so text inside them gets inkOnAccent
  const ctaRects: Rect[] = [];

  const updatedShapes = layers.map((layer) => {
    if (layer.type !== 'rectangle' && layer.type !== 'circle' && layer.type !== 'triangle') {
      return layer;
    }
    const shape = layer as ShapeLayer;
    if (isBackgroundLayer(layer, canvasSize)) {
      if (shape.type === 'rectangle' && (shape.opacity ?? 1) >= 0.85 && !shape.gradient) {
        return { ...shape, color: roles.ground60 };
      }
      return shape;
    }
    if (isDecorativeHairlineOrShadow(layer)) {
      return shape;
    }

    if (isCtaOrBadgeLayer(layer)) {
      ctaRects.push({
        x: shape.x || 0,
        y: shape.y || 0,
        width: shape.width || 0,
        height: shape.height || 0,
      });
      if ((shape.color || '').toLowerCase() !== roles.accent10.toLowerCase()) {
        harmonizedCount++;
        return { ...shape, color: roles.accent10 };
      }
      return shape;
    }

    // Structural card/surface shapes -> 30% surface role when rainbow clutter or photo grading is active
    if (hasRainbowClutter || roles.gradedFromHeroPhoto) {
      const col = shape.color || '';
      if (parseHexRgb(col) && hexSaturation(col) > 0.25 && col.toLowerCase() !== roles.surface30.toLowerCase()) {
        harmonizedCount++;
        return { ...shape, color: roles.surface30 };
      }
    }
    return shape;
  });

  const finalLayers = updatedShapes.map((layer) => {
    if (layer.type !== 'text') {
      return layer;
    }
    const txt = layer as TextLayer;
    const tRect: Rect = {
      x: txt.x || 0,
      y: txt.y || 0,
      width: txt.width || 100,
      height: txt.height || 30,
    };

    const insideCta =
      isCtaOrBadgeLayer(layer) ||
      ctaRects.some((r) => {
        const overlap = rectIntersectionArea(tRect, r);
        return overlap / Math.max(1, tRect.width * tRect.height) > 0.45;
      });

    if (insideCta) {
      if (hexContrast(txt.color || '#ffffff', roles.accent10) < 4.5) {
        harmonizedCount++;
        return { ...txt, color: roles.inkOnAccent };
      }
      return txt;
    }

    // Check eyebrow accent color or main ground contrast
    const name = (txt.name || '').toLowerCase();
    if (/(eyebrow|kicker|label|category)/.test(name) && hexContrast(roles.accent10, roles.ground60) >= 3.2) {
      return { ...txt, color: roles.accent10 };
    }

    if (txt.color && parseHexRgb(txt.color) && hexContrast(txt.color, roles.ground60) < 4.2) {
      harmonizedCount++;
      return { ...txt, color: roles.inkOnGround };
    }
    return txt;
  });

  if (harmonizedCount > 0) {
    adjustments.push(
      `60-30-10 palette enforced (ground ${roles.ground60}, surface ${roles.surface30}, accent ${roles.accent10}; harmonized ${harmonizedCount} layer(s))`
    );
  }
  return { layers: finalLayers, harmonizedCount, adjustments };
}

// ─── #6 Dynamic Color Grading from Hero Photo ─────────────────────────────────

export function gradePaletteFromHeroPhoto(
  sampledPalette: SampledPhotoPalette,
  fallbackGroundHex?: string
): PaletteRoles603010 {
  // Deepen or brighten dominant pigment slightly so canvas ground frames the photo cleanly
  const ground60 = sampledPalette.isDark
    ? mixHex(sampledPalette.dominantHex, '#0A0B0E', 0.35)
    : mixHex(sampledPalette.dominantHex, '#FAF8F4', 0.35);

  return assignPaletteRoles603010(
    parseHexRgb(ground60) ? ground60 : fallbackGroundHex || '#0E1015',
    sampledPalette.accentHex,
    sampledPalette.surfaceHex,
    true
  );
}

// ─── #1 Intentional Depth Sandwiching (4 Z-Depth Planes) ──────────────────────

export function applyDepthSandwiching(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  options: { allowDepthSandwich?: boolean } = {}
): DepthSandwichResult {
  const allow = options.allowDepthSandwich !== false;
  const heroCutout = layers.find((l) => isHeroCutoutLayer(l, canvasSize));

  const planeAssignments: Record<string, { plane: DepthPlaneName; zIndex: number }> = {};
  const adjustments: string[] = [];

  // Identify primary display headline (largest text layer)
  const textLayers = layers
    .filter((l): l is TextLayer => l.type === 'text')
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));
  const displayHeadlineId = textLayers[0]?.id;

  const canSandwich = allow && Boolean(heroCutout) && Boolean(displayHeadlineId);

  let bgCounter = 1;
  let fgCounter = 8;

  const nextLayers = layers.map((layer) => {
    const cloned: any = { ...layer };

    // Plane 1: Background Atmosphere (zIndex 1..3)
    if (isBackgroundLayer(layer, canvasSize)) {
      const z = Math.min(3, bgCounter++);
      cloned.zIndex = z;
      planeAssignments[layer.id] = { plane: 'background-atmosphere', zIndex: z };
      return cloned as Layer;
    }

    // Contact shadow stays directly beneath hero cutout (zIndex 5)
    if (/(contact shadow)/i.test(layer.name || '')) {
      cloned.zIndex = 5;
      planeAssignments[layer.id] = { plane: 'background-atmosphere', zIndex: 5 };
      return cloned as Layer;
    }

    // Plane 3: Transparent Hero Cutout (zIndex 6)
    if (heroCutout && layer.id === heroCutout.id) {
      cloned.zIndex = 6;
      planeAssignments[layer.id] = { plane: 'hero-cutout', zIndex: 6 };
      return cloned as Layer;
    }

    // Plane 2: Oversized Display Type behind Hero Cutout (zIndex 4)
    if (canSandwich && layer.id === displayHeadlineId) {
      cloned.zIndex = 4;
      cloned.aiProvenance = {
        ...(cloned.aiProvenance || { source: 'blueprint' }),
        role: 'depth-display-type',
      };
      planeAssignments[layer.id] = { plane: 'oversized-display-type', zIndex: 4 };
      return cloned as Layer;
    }

    // Plane 4: Foreground Micro-Copy / Subhead / Badges / CTA (zIndex 8..11)
    const isCta = isCtaOrBadgeLayer(layer);
    const z = isCta ? Math.min(11, Math.max(10, fgCounter++)) : Math.min(10, fgCounter++);
    cloned.zIndex = z;
    planeAssignments[layer.id] = { plane: 'foreground-micro-cta', zIndex: z };
    return cloned as Layer;
  });

  // Sort array by zIndex so render order matches 4-plane depth sandwich exactly
  nextLayers.sort((a: any, b: any) => (a.zIndex ?? 5) - (b.zIndex ?? 5));

  const planesUsed = Array.from(new Set(Object.values(planeAssignments).map((p) => p.plane)));

  if (canSandwich) {
    adjustments.push(
      `Depth sandwich active across ${planesUsed.length} planes: background(1-3) -> display type(4) -> hero cutout(6) -> micro-copy/CTA(8-11)`
    );
  }

  return {
    layers: nextLayers,
    planesUsed,
    depthSandwichApplied: canSandwich,
    planeAssignments,
    adjustments,
  };
}

// ─── #3 Subject Gaze & Focal-Point Alignment ──────────────────────────────────

function detectQuadrant(
  cx: number,
  cy: number,
  canvasWidth: number,
  canvasHeight: number
): 'upper-left' | 'upper-right' | 'lower-left' | 'lower-right' {
  const horizontal = cx < canvasWidth / 2 ? 'left' : 'right';
  const vertical = cy < canvasHeight / 2 ? 'upper' : 'lower';
  return `${vertical}-${horizontal}` as 'upper-left' | 'upper-right' | 'lower-left' | 'lower-right';
}

function oppositeQuadrantOf(
  q: 'upper-left' | 'upper-right' | 'lower-left' | 'lower-right'
): 'upper-left' | 'upper-right' | 'lower-left' | 'lower-right' {
  const map: Record<
    'upper-left' | 'upper-right' | 'lower-left' | 'lower-right',
    'upper-left' | 'upper-right' | 'lower-left' | 'lower-right'
  > = {
    'upper-left': 'lower-right',
    'upper-right': 'lower-left',
    'lower-left': 'upper-right',
    'lower-right': 'upper-left',
  };
  return map[q];
}

export function alignHeadlinesAwayFromSubject(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  inspection: VisualAssetInspection,
  options: { allowDepthSandwichOverlap?: boolean } = {}
): SubjectAlignmentResult {
  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1080;
  const marginX = Math.round(cw * 0.06);
  const marginY = Math.round(ch * 0.07);

  const subject = inspection.subjectBounds;
  const subjectQuadrant = detectQuadrant(subject.centerX, subject.centerY, cw, ch);
  const preferredOpposite = oppositeQuadrantOf(subjectQuadrant);

  // Pick the cleanest non-overlapping quadrant from inspection.negativeSpaceRegions
  const quadrantCandidates = inspection.negativeSpaceRegions.filter((r) =>
    ['upper-left', 'upper-right', 'lower-left', 'lower-right'].includes(r.id)
  );
  const oppositeRegion =
    quadrantCandidates.find((r) => r.id === preferredOpposite && r.subjectOverlapRatio < 0.2) ||
    quadrantCandidates.slice().sort((a, b) => a.subjectOverlapRatio - b.subjectOverlapRatio || b.score - a.score)[0];

  const targetQuadrant =
    (oppositeRegion?.id as 'upper-left' | 'upper-right' | 'lower-left' | 'lower-right') || preferredOpposite;

  const targetRect: Rect = oppositeRegion?.rect || {
    x: targetQuadrant.endsWith('right') ? Math.round(cw * 0.52) : marginX,
    y: targetQuadrant.startsWith('lower') ? Math.round(ch * 0.55) : marginY,
    width: Math.round(cw * 0.42),
    height: Math.round(ch * 0.36),
  };

  const movedLayerIds: string[] = [];
  const adjustments: string[] = [];
  let cursorY = Math.max(marginY, targetRect.y);

  const nextLayers = layers.map((layer) => {
    if (layer.type !== 'text') {
      return layer;
    }
    const txt = layer as TextLayer;
    // Preserve intentional depth-sandwiched masthead behind transparent cutout
    if (options.allowDepthSandwichOverlap && txt.aiProvenance?.role === 'depth-display-type') {
      return txt;
    }
    if (isCtaOrBadgeLayer(layer) || /(micro metadata|editorial stamp)/i.test(layer.name || '')) {
      return txt;
    }

    const tRect: Rect = {
      x: txt.x || 0,
      y: txt.y || 0,
      width: Math.max(1, txt.width || cw * 0.5),
      height: Math.max(1, txt.height || (txt.fontSize || 32) * 1.4),
    };
    const overlapArea = rectIntersectionArea(tRect, subject);
    const overlapRatio = overlapArea / Math.max(1, tRect.width * tRect.height);

    if (overlapRatio <= 0.18) {
      return txt;
    }

    const newWidth = Math.min(tRect.width, Math.max(Math.round(cw * 0.36), targetRect.width));
    const newX = targetQuadrant.endsWith('right')
      ? Math.min(cw - marginX - newWidth, Math.max(Math.round(cw * 0.52), targetRect.x))
      : Math.max(marginX, targetRect.x);
    const newY = Math.min(ch - marginY - tRect.height, cursorY);
    cursorY = newY + tRect.height + Math.round(ch * 0.02);

    movedLayerIds.push(txt.id);
    adjustments.push(
      `Shifted "${txt.name || txt.id}" out of subject focal zone (${subjectQuadrant}) into clean ${targetQuadrant} quadrant`
    );

    return {
      ...txt,
      x: Math.round(newX),
      y: Math.round(newY),
      width: Math.round(newWidth),
      textAlign: (targetQuadrant.endsWith('right') ? 'right' : 'left') as TextLayer['textAlign'],
    };
  });

  return {
    layers: nextLayers,
    subjectQuadrant,
    targetQuadrant,
    movedLayerIds,
    adjustments,
  };
}

// ─── #4 True Optical Typography Hierarchy & #9 Contrast Pairing ───────────────

export function enforceOpticalTypographyHierarchy(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  pairing: TypographyPairing
): OpticalTypographyResult {
  const minDim = Math.min(canvasSize.width || 1080, canvasSize.height || 1080);
  // Base unit "1x" for eyebrow micro-labels (~15-17px on 1080px canvas)
  const eyebrowBase = Math.max(12, Math.min(20, Math.round(minDim * 0.015)));
  const bodySize = Math.round(eyebrowBase * 1.2);
  const subheadSize = Math.round(eyebrowBase * 1.8);
  const displayTarget = Math.round(eyebrowBase * 5.0); // squarely inside 4.5x-6x ratio

  // Guarantee heading !== body
  const safeBodyFont =
    pairing.body.toLowerCase() === pairing.heading.toLowerCase() ? 'Plus Jakarta Sans' : pairing.body;
  const safeAccentFont = pairing.accent || 'JetBrains Mono';

  const textLayers = layers
    .filter((l): l is TextLayer => l.type === 'text')
    .slice()
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0));

  const rolesAssigned: Record<string, 'display_hero' | 'subhead' | 'body' | 'eyebrow'> = {};
  const adjustments: string[] = [];

  textLayers.forEach((txt, idx) => {
    const name = (txt.name || '').toLowerCase();
    const content = (txt.text || '').trim();
    if (/(eyebrow|kicker|stamp|edition|meta|tag|footnote|caption|label)/.test(name)) {
      rolesAssigned[txt.id] = 'eyebrow';
    } else if (idx === 0 || /(headline|masthead|title|hero)/.test(name)) {
      rolesAssigned[txt.id] = 'display_hero';
    } else if (idx === 1 && !/(cta|button)/.test(name) && content.length <= 90) {
      rolesAssigned[txt.id] = 'subhead';
    } else if (/(cta|button)/.test(name)) {
      rolesAssigned[txt.id] = 'eyebrow';
    } else {
      rolesAssigned[txt.id] = 'body';
    }
  });

  const nextLayers = layers.map((layer) => {
    if (layer.type !== 'text') {
      return layer;
    }
    const txt = layer as TextLayer;
    const role = rolesAssigned[txt.id] || 'body';

    if (role === 'display_hero') {
      const wordCount = (txt.text || '').trim().split(/\s+/).filter(Boolean).length;
      // Short 1-3 word display titles reach up to 5.6x; longer titles sit cleanly at 4.6x
      const multiplier = wordCount <= 3 ? 5.5 : wordCount <= 6 ? 5.0 : 4.6;
      const computedSize = Math.round(eyebrowBase * multiplier);
      const finalSize = Math.max(Math.round(eyebrowBase * 4.5), Math.min(Math.round(eyebrowBase * 6.0), computedSize));
      const tightTracking = -Math.max(1.5, Math.round(finalSize * Math.abs(pairing.displayTrackingRatio ?? 0.035)));
      return {
        ...txt,
        fontFamily: pairing.heading,
        fontSize: finalSize,
        fontWeight: txt.fontWeight && Number(txt.fontWeight) >= 700 ? txt.fontWeight : '800',
        letterSpacing: tightTracking,
        lineHeight: 0.96,
      };
    }

    if (role === 'subhead') {
      return {
        ...txt,
        fontFamily: safeBodyFont,
        fontSize: subheadSize,
        fontWeight: '500',
        letterSpacing: -0.2,
        lineHeight: 1.25,
      };
    }

    if (role === 'eyebrow') {
      const wideTracking = Math.max(2.5, Math.round(eyebrowBase * (pairing.microTrackingRatio ?? 0.16) * 10) / 10);
      return {
        ...txt,
        fontFamily: safeAccentFont,
        fontSize: eyebrowBase,
        fontWeight: '700',
        textTransform: 'uppercase' as const,
        letterSpacing: wideTracking,
        lineHeight: 1.2,
      };
    }

    return {
      ...txt,
      fontFamily: safeBodyFont,
      fontSize: bodySize,
      fontWeight: '400',
      letterSpacing: 0,
      lineHeight: 1.45,
    };
  });

  if (textLayers.length > 0) {
    adjustments.push(
      `Optical typography hierarchy applied (${pairing.heading} / ${safeBodyFont} / ${safeAccentFont}; 1x=${eyebrowBase}px, 1.2x=${bodySize}px, 1.8x=${subheadSize}px, display=${displayTarget}px)`
    );
  }

  return {
    layers: nextLayers,
    pairing: { ...pairing, body: safeBodyFont, accent: safeAccentFont },
    rolesAssigned,
    ratios: {
      eyebrow: 1.0,
      body: Number((bodySize / eyebrowBase).toFixed(2)),
      subhead: Number((subheadSize / eyebrowBase).toFixed(2)),
      displayHero: Number((displayTarget / eyebrowBase).toFixed(2)),
    },
    adjustments,
  };
}

// ─── #2 Negative Space Budget Enforcement (30-40% Breathing Room) ─────────────

export function measureBreathingRoomRatio(layers: Layer[], canvasSize: { width: number; height: number }): number {
  const GRID = 20;
  const cw = Math.max(1, canvasSize.width || 1080);
  const ch = Math.max(1, canvasSize.height || 1080);
  const cellW = cw / GRID;
  const cellH = ch / GRID;

  const foregroundRects: Rect[] = layers
    .filter((l) => l.visible !== false && !isBackgroundLayer(l, canvasSize) && !isDecorativeHairlineOrShadow(l))
    .map((l) => ({
      x: l.x || 0,
      y: l.y || 0,
      width: Math.max(0, l.width || 0),
      height: Math.max(0, l.height || 0),
    }))
    .filter((r) => r.width > 0 && r.height > 0);

  let occupied = 0;
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const cell: Rect = {
        x: c * cellW,
        y: r * cellH,
        width: cellW,
        height: cellH,
      };
      const hit = foregroundRects.some((rect) => rectIntersectionArea(cell, rect) > cellW * cellH * 0.25);
      if (hit) {
        occupied++;
      }
    }
  }

  return Math.round((1 - occupied / (GRID * GRID)) * 1000) / 1000;
}

export function enforceNegativeSpaceBudget(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  options: { prompt?: string; mode?: ArtDirectionArchetypeId; minBreathingRoom?: number } = {}
): NegativeSpaceBudgetResult {
  const isEditorial = isEditorialOrLuxuryBrief(options.prompt || '', options.mode);
  const targetMinBreathingRoom = options.minBreathingRoom ?? (isEditorial ? 0.34 : 0.25);

  const before = measureBreathingRoomRatio(layers, canvasSize);
  if (before >= targetMinBreathingRoom) {
    return {
      layers,
      targetMinBreathingRoom,
      breathingRoomRatioBefore: before,
      breathingRoomRatioAfter: before,
      adjusted: false,
      adjustments: [],
    };
  }

  let working = layers.map((l) => ({ ...l }));
  const adjustments: string[] = [];

  for (let iter = 0; iter < 3; iter++) {
    const currentRatio = measureBreathingRoomRatio(working, canvasSize);
    if (currentRatio >= targetMinBreathingRoom) {
      break;
    }

    const shrinkFactor = 0.84;
    working = working.map((layer) => {
      if (isBackgroundLayer(layer, canvasSize) || isDecorativeHairlineOrShadow(layer)) {
        return layer;
      }

      // Shrink oversized non-CTA shapes/cards first to reclaim editorial breathing room
      if (layer.type === 'rectangle' || layer.type === 'circle' || layer.type === 'triangle') {
        if (!isCtaOrBadgeLayer(layer)) {
          const w = layer.width || 0;
          const h = layer.height || 0;
          const nw = Math.round(w * shrinkFactor);
          const nh = Math.round(h * shrinkFactor);
          return {
            ...layer,
            x: Math.round((layer.x || 0) + (w - nw) / 2),
            y: Math.round((layer.y || 0) + (h - nh) / 2),
            width: nw,
            height: nh,
          };
        }
      }

      // Gently tighten oversized non-background hero images or wide text containers
      if (layer.type === 'image') {
        const w = layer.width || 0;
        const h = layer.height || 0;
        if (w > canvasSize.width * 0.62 || h > canvasSize.height * 0.62) {
          const nw = Math.round(w * 0.88);
          const nh = Math.round(h * 0.88);
          return {
            ...layer,
            x: Math.round((layer.x || 0) + (w - nw) / 2),
            y: Math.round((layer.y || 0) + (h - nh) / 2),
            width: nw,
            height: nh,
          };
        }
      }

      if (layer.type === 'text') {
        const w = layer.width || 0;
        const h = layer.height || 0;
        if (w > canvasSize.width * 0.72 || h > canvasSize.height * 0.24) {
          const nw = Math.round(w * 0.9);
          const nh = Math.round(h * 0.88);
          return {
            ...layer,
            x: Math.round((layer.x || 0) + (w - nw) / 2),
            width: nw,
            height: nh,
          };
        }
      }

      return layer;
    });
  }

  const after = measureBreathingRoomRatio(working, canvasSize);
  if (after > before) {
    adjustments.push(
      `Negative space budget enforced: breathing room expanded from ${Math.round(before * 100)}% to ${Math.round(after * 100)}% (target >= ${Math.round(targetMinBreathingRoom * 100)}%)`
    );
  }

  return {
    layers: working,
    targetMinBreathingRoom,
    breathingRoomRatioBefore: before,
    breathingRoomRatioAfter: after,
    adjusted: after > before,
    adjustments,
  };
}

// ─── #8 Micro-Detail Finishing Pass ───────────────────────────────────────────

export function applyMicroDetailFinishingPass(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  options: {
    prompt?: string;
    mode?: ArtDirectionArchetypeId;
    roles: PaletteRoles603010;
    pairing: TypographyPairing;
  }
): MicroDetailFinishingResult {
  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1080;
  const addedDetails: string[] = [];
  const nextLayers: Layer[] = [...layers];

  // 1. Soft directional contact shadow beneath any transparent hero cutout
  const heroCutout = nextLayers.find((l) => isHeroCutoutLayer(l, canvasSize));
  const hasContactShadow = nextLayers.some((l) => /contact shadow/i.test(l.name || ''));
  if (heroCutout && !hasContactShadow) {
    const shadowW = Math.round((heroCutout.width || cw * 0.4) * 0.72);
    const shadowH = Math.max(16, Math.round((heroCutout.height || ch * 0.4) * 0.08));
    const shadowX = Math.round((heroCutout.x || 0) + ((heroCutout.width || 0) - shadowW) / 2);
    const shadowY = Math.min(
      ch - shadowH - 8,
      Math.round((heroCutout.y || 0) + (heroCutout.height || 0) - shadowH * 0.6)
    );
    const heroZ = (heroCutout as any).zIndex ?? 6;
    const contactShadow: ShapeLayer & { zIndex?: number } = {
      id: `micro_contact_shadow_${heroCutout.id}`,
      type: 'circle',
      name: 'Contact Shadow',
      x: shadowX,
      y: shadowY,
      width: shadowW,
      height: shadowH,
      rotation: 0,
      opacity: 0.34,
      visible: true,
      locked: false,
      color: '#050608',
      cornerRadius: 0,
      filters: {
        brightness: 100,
        contrast: 100,
        saturation: 100,
        grayscale: 0,
        blur: 18,
        sepia: 0,
        hueRotate: 0,
        vignette: 0,
        opacity: 1,
      },
      aiProvenance: { source: 'procedural', role: 'decorative' },
      zIndex: Math.max(2, heroZ - 1),
    };
    nextLayers.push(contactShadow);
    addedDetails.push('soft directional contact shadow under hero cutout');
  }

  // 2. Hairline 1px editorial divider rule
  const hasHairline = nextLayers.some(
    (l) => /hairline|editorial divider|rule/i.test(l.name || '') || (l.type === 'rectangle' && (l.height || 0) <= 2)
  );
  const headline = nextLayers
    .filter((l): l is TextLayer => l.type === 'text')
    .sort((a, b) => (b.fontSize || 0) - (a.fontSize || 0))[0];

  if (!hasHairline && headline) {
    const ruleY = Math.max(Math.round(ch * 0.06), Math.round((headline.y || 80) - 18));
    const ruleW = Math.min(Math.round(cw * 0.34), Math.max(120, Math.round((headline.width || 300) * 0.45)));
    const ruleX = Math.max(Math.round(cw * 0.06), Math.min(cw - ruleW - Math.round(cw * 0.06), headline.x || 64));
    const hairline: ShapeLayer & { zIndex?: number } = {
      id: 'micro_editorial_hairline',
      type: 'rectangle',
      name: 'Editorial Hairline Divider',
      x: ruleX,
      y: ruleY,
      width: ruleW,
      height: 1,
      rotation: 0,
      opacity: 0.35,
      visible: true,
      locked: false,
      color: options.roles.inkOnGround,
      cornerRadius: 0,
      aiProvenance: { source: 'procedural', role: 'decorative' },
      zIndex: 9,
    };
    nextLayers.push(hairline);
    addedDetails.push('hairline 1px editorial divider');
  }

  // 3. Corner metadata stamp (only for explicit magazine/fashion/poster/streetwear/editorial briefs,
  // never injecting unrequested text onto birthday invites, church flyers, real estate, or corporate docs)
  const hasMetadataStamp = nextLayers.some((l) => /micro metadata|editorial stamp|edition/i.test(l.name || ''));
  const promptExplicitlyFitsStamp =
    /\b(editorial|magazine|fashion|perfume|oud|streetwear|poster|exhibition|gallery|lookbook|drop|atelier|swiss)\b/i.test(
      options.prompt || ''
    );
  const promptExcludesStamp =
    /\b(birthday|wedding|church|funeral|invoice|resume|menu|real estate|hiring|job|medical|school)\b/i.test(
      options.prompt || ''
    );
  if (!hasMetadataStamp && !promptExcludesStamp && (promptExplicitlyFitsStamp || options.mode === 'swiss-grid')) {
    const stampW = Math.round(cw * 0.24);
    const stampH = 22;
    const isTall = ch / cw >= 1.5;
    const stampY = isTall ? Math.round(ch * 0.13) : Math.round(ch * 0.045);
    const stampX = Math.round(cw - stampW - cw * 0.06);
    const stamp: TextLayer & { zIndex?: number } = {
      id: 'micro_corner_metadata_stamp',
      type: 'text',
      name: 'Micro Metadata Stamp',
      text: 'NO. 01 // 2026',
      x: stampX,
      y: stampY,
      width: stampW,
      height: stampH,
      rotation: 0,
      opacity: 0.62,
      visible: true,
      locked: false,
      fontSize: 11,
      fontWeight: '600',
      fontStyle: 'normal',
      textDecoration: 'none',
      color: options.roles.inkOnGround,
      fontFamily: options.pairing.accent || 'JetBrains Mono',
      textAlign: 'right',
      letterSpacing: 2.6,
      lineHeight: 1.2,
      textTransform: 'uppercase',
      aiProvenance: { source: 'procedural', role: 'decorative' },
      zIndex: 9,
    };
    nextLayers.push(stamp);
    addedDetails.push('corner metadata stamp');
  }

  // 4. Fine film grain texture overlay flag when editorial/luxury/poster/vintage mood fits
  const promptLower = (options.prompt || '').toLowerCase();
  const fitsFilmGrain =
    options.mode === 'editorial-photo' ||
    options.mode === 'kinetic-poster' ||
    /\b(editorial|luxury|film|analog|vintage|streetwear|concert|poster|fashion|perfume|coffee|music)\b/.test(
      promptLower
    );

  const textureOverlay = fitsFilmGrain
    ? {
        type: 'film-grain' as const,
        opacity: 0.06,
        blendMode: 'overlay' as const,
      }
    : undefined;
  if (textureOverlay) {
    addedDetails.push('fine film grain overlay (6% overlay)');
  }

  // Keep zIndex order intact after appending micro-details
  nextLayers.sort((a: any, b: any) => (a.zIndex ?? 5) - (b.zIndex ?? 5));

  return {
    layers: nextLayers,
    addedDetails,
    textureOverlay,
  };
}

// ─── #10 Safe-Zone & Platform Overlay Awareness (9:16 Reels / Stories / TikTok)

export function isVerticalSocialPlatformFormat(
  canvasSize: { width: number; height: number },
  prompt: string = ''
): boolean {
  const aspect = (canvasSize.height || 1080) / Math.max(1, canvasSize.width || 1080);
  if (aspect >= 1.5) {
    return true;
  }
  return /\b(9:16|reel|reels|ig story|instagram story|stories|tiktok|youtube shorts|shorts|whatsapp status)\b/i.test(
    prompt
  );
}

export function enforcePlatformSafeZones(
  layers: Layer[],
  canvasSize: { width: number; height: number },
  prompt: string = ''
): PlatformSafeZoneResult {
  const cw = canvasSize.width || 1080;
  const ch = canvasSize.height || 1920;
  const isVertical = isVerticalSocialPlatformFormat(canvasSize, prompt);

  // Platform UI danger boundaries for 9:16 Reels / Stories / TikTok:
  // Top 12% header/progress bar, Bottom 20% caption/reply chrome, Right 16% icon action rail
  const safeLeft = Math.round(cw * 0.06);
  const safeRight = Math.round(cw * 0.84); // keeps out of right 16% UI icons
  const safeTop = Math.round(ch * 0.12);
  const safeBottom = Math.round(ch * 0.8); // keeps strictly out of bottom 20%

  const safeZoneRect: Rect = {
    x: safeLeft,
    y: safeTop,
    width: safeRight - safeLeft,
    height: safeBottom - safeTop,
  };

  if (!isVertical) {
    return {
      layers,
      isVerticalSocialFormat: false,
      safeZoneRect: { x: 0, y: 0, width: cw, height: ch },
      adjustedLayerIds: [],
      adjustments: [],
    };
  }

  const adjustedLayerIds: string[] = [];
  const adjustments: string[] = [];

  const nextLayers = layers.map((layer) => {
    if (isBackgroundLayer(layer, canvasSize) || layer.type === 'image') {
      return layer;
    }
    const isProtectedForeground = layer.type === 'text' || isCtaOrBadgeLayer(layer);
    if (!isProtectedForeground) {
      return layer;
    }

    let x = layer.x || 0;
    let y = layer.y || 0;
    let width = layer.width || 100;
    const height = layer.height || 40;
    let moved = false;

    // 1. Keep out of top 12% header bar
    if (y < safeTop) {
      y = safeTop;
      moved = true;
    }

    // 2. Keep strictly out of bottom 20% Reels/TikTok/Story overlay zone
    if (y + height > safeBottom) {
      y = Math.max(safeTop, safeBottom - height);
      moved = true;
    }

    // 3. Keep out of right-edge 16% action-button rail (especially in lower 58% of frame)
    const inRightRailVerticalBand = y + height > ch * 0.42;
    const maxAllowedRight = inRightRailVerticalBand ? safeRight : Math.round(cw * 0.94);
    if (x + width > maxAllowedRight) {
      if (width > maxAllowedRight - safeLeft) {
        width = maxAllowedRight - safeLeft;
        x = safeLeft;
      } else {
        x = Math.max(safeLeft, maxAllowedRight - width);
      }
      moved = true;
    }

    if (x < safeLeft) {
      x = safeLeft;
      moved = true;
    }

    if (moved) {
      adjustedLayerIds.push(layer.id);
      return {
        ...layer,
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(width),
      };
    }
    return layer;
  });

  if (adjustedLayerIds.length > 0) {
    adjustments.push(
      `9:16 platform safe-zone enforced: shifted ${adjustedLayerIds.length} foreground layer(s) clear of top 12%, bottom 20%, and right 16% UI overlay zones`
    );
  }

  return {
    layers: nextLayers,
    isVerticalSocialFormat: true,
    safeZoneRect,
    adjustedLayerIds,
    adjustments,
  };
}

// ─── #7 3 Genuinely Divergent Concepts (Not Just Color Swaps) ─────────────────

export function buildThreeDivergentDirections(
  intent: string,
  canvasSize: { width: number; height: number } = { width: 1080, height: 1080 }
): DivergentArtDirection[] {
  const isVertical = isVerticalSocialPlatformFormat(canvasSize, intent);
  const safeZoneClause = isVertical
    ? ' Keep ALL key text, headlines, and CTAs strictly inside the 9:16 safe zone (y between 12% and 78%, x <= 84% to stay clear of bottom 20% captions and right-edge platform icons).'
    : '';

  const swissPairing = selectContrastTypographyPairing(intent, 'swiss-grid');
  const editorialPairing = selectContrastTypographyPairing(intent, 'editorial-photo');
  const kineticPairing = selectContrastTypographyPairing(intent, 'kinetic-poster');

  const swissPalette = assignPaletteRoles603010('#F4F2EC', '#D9381E', '#E7E3D8');
  const editorialPalette = assignPaletteRoles603010('#0D0F14', '#D4A373', '#191D26');
  const kineticPalette = assignPaletteRoles603010('#0B0B0D', '#E8FF3B', '#18191F');

  return [
    {
      id: 'swiss-grid',
      summary: 'Swiss Typographic Grid',
      archetypeLabel: 'Swiss Typographic Grid',
      macroGrid: 'asymmetric-12-col-swiss-grid',
      readingOrder: 'F-pattern',
      needsDepthSandwich: false,
      typographyPairing: swissPairing,
      paletteRoles: swissPalette,
      minBreathingRoomRatio: 0.38,
      brief: [
        'Creative Direction 1 — Swiss Typographic Grid (International Typographic Style)',
        `- Layout grammar: Asymmetric 12-column Swiss grid, crisp 1px horizontal hairline dividers, strict F-pattern reading order, >= 38% negative space breathing room.${safeZoneClause}`,
        '- Depth posture (flat-stage): Clean architectural graphic plane with cropped photographic insert — NO floating cutout overlap.',
        `- Typography pairing (${swissPairing.era}): Display "${swissPairing.heading}" (tight negative tracking), Body "${swissPairing.body}", Micro/Eyebrow "${swissPairing.accent}" (uppercase wide tracking).`,
        `- 60-30-10 Palette Roles: 60% ground ${swissPalette.ground60}, 30% surface ${swissPalette.surface30}, 10% accent ${swissPalette.accent10}.`,
        '- Micro-details: 1px hairline rules and corner edition metadata stamp.',
      ].join('\n'),
      imagePrompt: `${intent}. Clean architectural studio photography, crisp daylight, geometric framing, minimal uncluttered backdrop, Swiss gallery aesthetic, no text or watermarks.`,
    },
    {
      id: 'editorial-photo',
      summary: 'Full-Bleed Editorial Photo',
      archetypeLabel: 'Full-Bleed Editorial Photo',
      macroGrid: 'full-bleed-editorial-depth-sandwich',
      readingOrder: 'focal-radial',
      needsDepthSandwich: true,
      typographyPairing: editorialPairing,
      paletteRoles: editorialPalette,
      minBreathingRoomRatio: 0.35,
      brief: [
        'Creative Direction 2 — Full-Bleed Editorial Photo (4-Plane Depth Sandwich)',
        `- Layout grammar: Cinematic full-bleed photography with 4-plane depth sandwiching: Plane 1 Background Atmosphere (z 1-3) -> Plane 2 Oversized Display Type (z 4) -> Plane 3 Transparent Hero Cutout overlapping the display type (z 6) -> Plane 4 Foreground Micro-Copy & CTA (z 8-11). Reserve >= 35% open breathing room.${safeZoneClause}`,
        '- Subject alignment: Keep subheads and supporting copy in the clean quadrant opposite the hero subject focal point.',
        `- Typography pairing (${editorialPairing.era}): Display "${editorialPairing.heading}" (4.5x-6x scale, tight tracking), Body "${editorialPairing.body}", Micro "${editorialPairing.accent}" (wide uppercase tracking).`,
        `- 60-30-10 Palette Roles: Dynamically graded to harmonize with hero photography (fallback: ground ${editorialPalette.ground60}, surface ${editorialPalette.surface30}, accent ${editorialPalette.accent10}).`,
        '- Micro-details: Fine film grain overlay, soft directional contact shadow under cutout, hairline 1px editorial rule.',
      ].join('\n'),
      imagePrompt: `${intent}. High-fashion editorial photography, dramatic sculptural rim light, shallow depth of field, rich tonal atmosphere, magazine cover craft, no text or watermarks.`,
    },
    {
      id: 'kinetic-poster',
      summary: 'Bold Kinetic Poster',
      archetypeLabel: 'Bold Kinetic Poster',
      macroGrid: 'diagonal-kinetic-poster',
      readingOrder: 'Z-pattern',
      needsDepthSandwich: true,
      typographyPairing: kineticPairing,
      paletteRoles: kineticPalette,
      minBreathingRoomRatio: 0.3,
      brief: [
        'Creative Direction 3 — Bold Kinetic Poster (High-Energy Graphic Impact)',
        `- Layout grammar: Monumental condensed poster typography driving a dynamic Z-pattern diagonal flow, tilted high-energy accent badge (-4 to +5 deg), dramatic focal contrast, >= 30% clean negative space.${safeZoneClause}`,
        '- Depth posture: Bold kinetic subject overlapping oversized poster masthead with sharp high-contrast CTA anchor.',
        `- Typography pairing (${kineticPairing.era}): Display "${kineticPairing.heading}" (monumental condensed display), Body "${kineticPairing.body}", Accent "${kineticPairing.accent}".`,
        `- 60-30-10 Palette Roles: 60% ground ${kineticPalette.ground60}, 30% surface ${kineticPalette.surface30}, 10% single high-voltage accent ${kineticPalette.accent10}.`,
        '- Micro-details: Subtle film grain overlay, technical monospace corner stamp, contact shadow grounding the subject.',
      ].join('\n'),
      imagePrompt: `${intent}. High-contrast dynamic studio campaign photography, dramatic wide-angle perspective, bold graphic lighting, kinetic energy, poster-ready composition, no text or watermarks.`,
    },
  ];
}

// ─── Unified Phase 2 Art Direction Pipeline ───────────────────────────────────

export function applyPhase2ArtDirection(params: {
  layers: Layer[];
  canvasSize: { width: number; height: number };
  prompt: string;
  backgroundColor?: string;
  mode?: ArtDirectionArchetypeId;
  assetInspection?: VisualAssetInspection;
  allowDepthSandwich?: boolean;
  activeBrandKit?: BrandKit | null;
  /** When true (LLM-authored blueprints without an opt-in Brand Kit), preserve curated blueprint fonts and palette colors. */
  preserveBlueprintTokens?: boolean;
}): Phase2ArtDirectionResult {
  const { canvasSize, prompt, assetInspection, activeBrandKit, preserveBlueprintTokens } = params;
  const mode = params.mode;
  const feedback: string[] = [];

  // 1. #9 Typography Pairing Intelligence (respect explicit opt-in Brand Kit fonts when active)
  const basePairing = selectContrastTypographyPairing(prompt, mode);
  const pairing =
    activeBrandKit && activeBrandKit.fonts?.length
      ? {
          ...basePairing,
          heading: activeBrandKit.fonts[0] || basePairing.heading,
          body: activeBrandKit.fonts[1] || basePairing.body,
          accent: activeBrandKit.fonts[2] || basePairing.accent,
        }
      : basePairing;

  // 2. #6 Dynamic Color Grading from Hero Photo + #5 Palette Role Assignment (60-30-10)
  // When an opt-in Brand Kit is explicitly active, honor its primary color as the 10% accent.
  let paletteRoles = assetInspection?.sampledPalette
    ? gradePaletteFromHeroPhoto(assetInspection.sampledPalette, params.backgroundColor)
    : assignPaletteRoles603010(params.backgroundColor || '#0E1015');

  if (activeBrandKit?.colors?.length) {
    paletteRoles = assignPaletteRoles603010(
      activeBrandKit.colors[1] || paletteRoles.ground60,
      activeBrandKit.colors[0],
      paletteRoles.surface30,
      paletteRoles.gradedFromHeroPhoto
    );
    feedback.push(`Opt-in Brand Kit "${activeBrandKit.name}" tokens applied to 60-30-10 palette`);
  }

  if (paletteRoles.gradedFromHeroPhoto) {
    feedback.push(
      `Dynamic hero photo color grading applied (60% ${paletteRoles.ground60} / 30% ${paletteRoles.surface30} / 10% ${paletteRoles.accent10})`
    );
  }

  let layers = params.layers.map((l) => ({ ...l }));

  // 3. #1 Intentional Depth Sandwiching (4 Z-depth planes)
  const allowDepth = params.allowDepthSandwich ?? mode !== 'swiss-grid';
  const depthSandwich = applyDepthSandwiching(layers, canvasSize, { allowDepthSandwich: allowDepth });
  layers = depthSandwich.layers;
  feedback.push(...depthSandwich.adjustments);

  // 4. #3 Subject Gaze & Focal-Point Alignment (keep non-sandwiched text off faces/products)
  let subjectAlignment: SubjectAlignmentResult | undefined;
  if (assetInspection) {
    subjectAlignment = alignHeadlinesAwayFromSubject(layers, canvasSize, assetInspection, {
      allowDepthSandwichOverlap: depthSandwich.depthSandwichApplied,
    });
    layers = subjectAlignment.layers;
    feedback.push(...subjectAlignment.adjustments);
  }

  // 5. #4 True Optical Typography Hierarchy (preserve curated LLM blueprint fonts when preserveBlueprintTokens is set)
  const typography = preserveBlueprintTokens
    ? { layers, pairing, adjustments: [] as string[] }
    : enforceOpticalTypographyHierarchy(layers, canvasSize, pairing);
  layers = typography.layers;
  feedback.push(...typography.adjustments);

  // 6. #5 Enforce 60-30-10 Palette Roles (skip overwriting intentional blueprint palette unless Brand Kit is active)
  const palettePass = preserveBlueprintTokens
    ? { layers, adjustments: [] as string[] }
    : enforcePaletteRoles603010(layers, canvasSize, paletteRoles);
  layers = palettePass.layers;
  feedback.push(...palettePass.adjustments);

  // 7. #2 Negative Space Budget Enforcement (30-40% breathing room on editorial/luxury)
  const negativeSpace = enforceNegativeSpaceBudget(layers, canvasSize, { prompt, mode });
  layers = negativeSpace.layers;
  feedback.push(...negativeSpace.adjustments);

  // 8. #8 Micro-Detail Finishing Pass (contact shadow, 1px hairline rule, corner metadata stamp, film grain)
  const microDetails = applyMicroDetailFinishingPass(layers, canvasSize, {
    prompt,
    mode,
    roles: paletteRoles,
    pairing: typography.pairing,
  });
  layers = microDetails.layers;
  if (microDetails.addedDetails.length > 0) {
    feedback.push(`Micro-detail finishing pass: ${microDetails.addedDetails.join(', ')}`);
  }

  // 9. #10 Safe-Zone & Platform Overlay Awareness (9:16 Reels / Stories / TikTok)
  const safeZone = enforcePlatformSafeZones(layers, canvasSize, prompt);
  layers = safeZone.layers;
  feedback.push(...safeZone.adjustments);

  return {
    layers,
    backgroundColor: preserveBlueprintTokens && params.backgroundColor ? params.backgroundColor : paletteRoles.ground60,
    paletteRoles,
    typographyPairing: typography.pairing,
    depthSandwich,
    negativeSpace,
    subjectAlignment,
    microDetails,
    safeZone,
    feedback,
  };
}

/**
 * Formats concise Phase 2 Art Direction Directives for injection into LLM blueprint prompts.
 */
export function formatPhase2ArtDirectionDirective(
  prompt: string,
  canvasSize: { width: number; height: number },
  mode?: ArtDirectionArchetypeId
): string {
  const pairing = selectContrastTypographyPairing(prompt, mode);
  const isVertical = isVerticalSocialPlatformFormat(canvasSize, prompt);
  const editorial = isEditorialOrLuxuryBrief(prompt, mode);

  const lines = [
    'PHASE 2 ART DIRECTION & VISUAL TASTE RULES (MANDATORY):',
    '1. 4-PLANE DEPTH SANDWICHING: Plan 4 Z-depth planes — Plane 1 Background Atmosphere (zIndex 1-3) -> Plane 2 Oversized Display Type (zIndex 4-5) -> Plane 3 Transparent Hero Cutout overlapping the type (zIndex 6-7) -> Plane 4 Foreground Micro-Copy/CTA (zIndex 8-11).',
    `2. NEGATIVE SPACE BUDGET: Preserve at least ${editorial ? '35-40%' : '25-35%'} open breathing room on the canvas; never pack every quadrant with boxes.`,
    '3. SUBJECT GAZE & FOCAL ALIGNMENT: Keep supporting headlines/subheads in the clean quadrant opposite the hero subject/face so copy never collides with focal details.',
    `4. OPTICAL TYPOGRAPHY HIERARCHY & PAIRING (${pairing.era || 'Editorial Contrast'}): Use Display "${pairing.heading}" (4.5x-6x scale, tight negative tracking -2 to -5), Subhead "${pairing.body}" (1.8x), Body "${pairing.body}" (1.2x), Eyebrow "${pairing.accent || 'JetBrains Mono'}" (1x, uppercase, wide tracking +2.5 to +4). NEVER default to Inter/Montserrat.`,
    '5. 60-30-10 PALETTE DISCIPLINE: Assign 60% canvas ground, 30% tonal surface/imagery support, and 10% single high-energy accent harmonized with the hero photograph.',
    '6. MICRO-DETAIL CRAFT: Include clean hairline 1px dividers, understated corner metadata stamps, and grounded contact shadows under cutouts when fitting.',
  ];

  if (isVertical) {
    lines.push(
      '7. 9:16 PLATFORM SAFE ZONES (REELS / STORIES / TIKTOK): Keep ALL key text, headlines, badges, and CTAs clear of the top 12%, bottom 20% (captions/reply bar), and right-edge 16% icon rail (x <= 84% in lower half).'
    );
  }

  return lines.join('\n');
}
