/**
 * Canvas Design Linter & Real-Time Health Engine
 *
 * Real-time, deterministic, client-side design audit engine (<5ms execution).
 * Evaluates layered canvas artboards against WCAG contrast, safe-zone margins,
 * optical alignment, typography hierarchy, and readability rules.
 * Generates surgical 1-click auto-fixes for every discovered defect.
 */

import { Artboard, BrandKit, Layer, TextLayer, ShapeLayer } from '../types';
import { getContrastRatio } from '../utils/colorUtils';
import { classifyLayerRole } from './smartResizeEngine';

export type LintRuleId =
  | 'RULE_WCAG_CONTRAST'
  | 'RULE_SAFE_ZONE_BLEED'
  | 'RULE_HIERARCHY_INVERSION'
  | 'RULE_OFF_AXIS_DRIFT'
  | 'RULE_CROWDED_TYPOGRAPHY'
  | 'RULE_EMPTY_PLACEHOLDER'
  | 'RULE_COPY_DENSITY'
  | 'RULE_BRAND_FONT_DRIFT'
  | 'RULE_BRAND_COLOR_DRIFT'
  | 'RULE_BRAND_FORBIDDEN_COPY';

export interface DesignLintIssue {
  id: string;
  rule: LintRuleId;
  severity: 'error' | 'warning' | 'info';
  layerId: string;
  layerName: string;
  message: string;
  category: 'contrast' | 'alignment' | 'hierarchy' | 'geometry' | 'content' | 'brand';
  autoFix?: {
    label: string;
    patch: Partial<Layer>;
  };
}

export interface DesignLintReport {
  score: number; // 0 to 100
  passed: boolean;
  issues: DesignLintIssue[];
  readabilityScore: number; // 0 to 100
  brandComplianceScore: number | null; // 0 to 100 when a BrandKit is opted-in, else null
  metrics: {
    contrastIssues: number;
    alignmentIssues: number;
    safeZoneIssues: number;
    hierarchyIssues: number;
    contentIssues: number;
    brandIssues: number;
  };
}

function parseHexRgb(hex: string): [number, number, number] | null {
  if (!hex || typeof hex !== 'string') {
    return null;
  }
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [parseInt(clean[0] + clean[0], 16), parseInt(clean[1] + clean[1], 16), parseInt(clean[2] + clean[2], 16)];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
  }
  return null;
}

function rgbColorDistance(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function isNeutralGrayscaleHex(hex: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) {
    return true;
  }
  const max = Math.max(rgb[0], rgb[1], rgb[2]);
  const min = Math.min(rgb[0], rgb[1], rgb[2]);
  // Low saturation (white, black, obsidian, chalk, muted grays) is allowed for readability
  return max - min <= 18;
}

function findNearestBrandHex(targetHex: string, palette: string[]): string | null {
  const targetRgb = parseHexRgb(targetHex);
  if (!targetRgb || palette.length === 0) {
    return palette[0] || null;
  }
  let bestHex: string | null = null;
  let bestDist = Infinity;
  for (const candidate of palette) {
    const rgb = parseHexRgb(candidate);
    if (!rgb) {
      continue;
    }
    const dist = rgbColorDistance(targetRgb, rgb);
    if (dist < bestDist) {
      bestDist = dist;
      bestHex = candidate;
    }
  }
  return bestHex;
}

function normalizeFontName(font: string | undefined): string {
  if (!font || typeof font !== 'string') {
    return '';
  }
  return font.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
}

/**
 * Finds the effective background color underneath a specific layer.
 * Looks for overlapping shapes immediately beneath the layer; falls back to canvas background.
 */
export function getEffectiveBackgroundColor(layer: Layer, allLayers: Layer[], canvasBg: string): string {
  const layerIndex = allLayers.findIndex((l) => l.id === layer.id);
  const lx = layer.x;
  const ly = layer.y;
  const lw = (layer as any).width || 100;
  const lh = (layer as any).height || 40;
  const centerX = lx + lw / 2;
  const centerY = ly + lh / 2;

  // Search downwards through layers below this layer
  for (let i = layerIndex - 1; i >= 0; i--) {
    const candidate = allLayers[i];
    if (!candidate || !candidate.visible || candidate.opacity === 0) {
      continue;
    }

    const cx = candidate.x;
    const cy = candidate.y;
    const cw = (candidate as any).width || 0;
    const ch = (candidate as any).height || 0;

    // Check if the center of our layer falls inside the candidate's bounds
    const containsCenter = centerX >= cx && centerX <= cx + cw && centerY >= cy && centerY <= cy + ch;

    if (containsCenter) {
      if (
        candidate.type !== 'text' &&
        candidate.type !== 'image' &&
        candidate.type !== 'group' &&
        candidate.type !== 'adjustment'
      ) {
        const color = (candidate as any).fill || (candidate as ShapeLayer).color;
        if (color && typeof color === 'string' && color.startsWith('#')) {
          return color;
        }
      }
    }
  }

  return canvasBg || '#ffffff';
}

/**
 * Executes a full deterministic lint audit on an Artboard.
 * When `brandKit` is explicitly provided (opt-in), also checks Brand Kit compliance
 * for fonts, palette drift, forbidden colors, and forbidden copy.
 */
export function lintArtboardDesign(
  artboard: Artboard,
  canvasBg: string = '#090a15',
  brandKit?: BrandKit | null
): DesignLintReport {
  const issues: DesignLintIssue[] = [];
  const layers = artboard.layers || [];
  const W = artboard.width || 1080;
  const H = artboard.height || 1080;
  const artboardBg = artboard.backgroundColor || canvasBg;

  const safeMargin = Math.max(16, Math.round(Math.min(W, H) * 0.025)); // 2.5% safe margin
  const textLayers = layers.filter((l) => l.visible !== false && l.type === 'text') as TextLayer[];

  // Determine primary headline
  let maxHeadlineFontSize = 0;
  let headlineLayer: TextLayer | null = null;
  for (const t of textLayers) {
    const role = classifyLayerRole(t, layers, W, H);
    if (role === 'headline' && (t.fontSize || 0) > maxHeadlineFontSize) {
      maxHeadlineFontSize = t.fontSize || 0;
      headlineLayer = t;
    }
  }

  for (const layer of layers) {
    if (layer.visible === false) {
      continue;
    }

    const lw = (layer as any).width || 0;
    const lh = (layer as any).height || 0;
    const name = layer.name || `${layer.type}_${layer.id.slice(0, 4)}`;
    const role = classifyLayerRole(layer, layers, W, H);
    const isBg = role === 'background' || (layer as any).isBackground || (lw >= W * 0.95 && lh >= H * 0.95);

    // ─── 1. SAFE ZONE BLEED CHECK ──────────────────────────────────────────
    if (!isBg) {
      const outLeft = layer.x < safeMargin;
      const outTop = layer.y < safeMargin;
      const outRight = layer.x + lw > W - safeMargin;
      const outBottom = layer.y + lh > H - safeMargin;

      if (outLeft || outTop || outRight || outBottom) {
        const clampedX = Math.max(safeMargin, Math.min(W - safeMargin - lw, layer.x));
        const clampedY = Math.max(safeMargin, Math.min(H - safeMargin - lh, layer.y));

        issues.push({
          id: `bleed_${layer.id}`,
          rule: 'RULE_SAFE_ZONE_BLEED',
          severity: layer.x < 0 || layer.y < 0 || layer.x + lw > W || layer.y + lh > H ? 'error' : 'warning',
          layerId: layer.id,
          layerName: name,
          category: 'geometry',
          message: `Element extends into the ${safeMargin}px canvas edge safe margin.`,
          autoFix: {
            label: 'Snap element inside safe-zone margin',
            patch: { x: clampedX, y: clampedY },
          },
        });
      }
    }

    // ─── 2. OFF-AXIS DRIFT (Almost centered) ─────────────────────────────────
    if (!isBg && lw > 0 && lw < W * 0.9) {
      const idealCenterX = Math.round((W - lw) / 2);
      const deltaCenter = Math.abs(layer.x - idealCenterX);
      if (deltaCenter >= 1 && deltaCenter <= 8) {
        issues.push({
          id: `drift_${layer.id}`,
          rule: 'RULE_OFF_AXIS_DRIFT',
          severity: 'info',
          layerId: layer.id,
          layerName: name,
          category: 'alignment',
          message: `Element is off-center by ${deltaCenter}px.`,
          autoFix: {
            label: 'Align perfectly to horizontal center axis',
            patch: { x: idealCenterX },
          },
        });
      }
    }

    // ─── 3. TEXT-SPECIFIC AUDITS ────────────────────────────────────────────
    if (layer.type === 'text') {
      const txt = layer as TextLayer;
      const textContent = (txt.text || '').trim();
      const lower = textContent.toLowerCase();

      // Placeholder content detection
      if (
        lower === 'lorem ipsum' ||
        lower.startsWith('lorem ipsum dolor') ||
        lower === 'headline here' ||
        lower === 'title here' ||
        lower === 'your text' ||
        textContent === ''
      ) {
        const suggestedCopy =
          role === 'headline'
            ? 'Craft Extraordinary Designs'
            : role === 'subheadline'
              ? 'Empowering modern creators with AI-accelerated workflows'
              : 'Explore Collection';

        issues.push({
          id: `placeholder_${layer.id}`,
          rule: 'RULE_EMPTY_PLACEHOLDER',
          severity: 'warning',
          layerId: layer.id,
          layerName: name,
          category: 'content',
          message: `Placeholder dummy copy detected ("${textContent || 'empty'}").`,
          autoFix: {
            label: `Replace placeholder with "${suggestedCopy}"`,
            patch: { text: suggestedCopy },
          },
        });
      }

      // Negative tracking on small text
      if ((txt.fontSize || 24) < 16 && (txt.letterSpacing || 0) < -0.5) {
        issues.push({
          id: `tracking_${layer.id}`,
          rule: 'RULE_CROWDED_TYPOGRAPHY',
          severity: 'warning',
          layerId: layer.id,
          layerName: name,
          category: 'hierarchy',
          message: `Negative letter spacing (${txt.letterSpacing}px) impairs legibility on small typography.`,
          autoFix: {
            label: 'Reset letter-spacing to 0px',
            patch: { letterSpacing: 0 },
          },
        });
      }

      // Hierarchy Inversion
      if (headlineLayer && txt.id !== headlineLayer.id && role === 'subheadline') {
        if ((txt.fontSize || 0) > (headlineLayer.fontSize || 0)) {
          const suggestedSize = Math.max(14, Math.round((headlineLayer.fontSize || 40) * 0.6));
          issues.push({
            id: `hierarchy_${layer.id}`,
            rule: 'RULE_HIERARCHY_INVERSION',
            severity: 'error',
            layerId: layer.id,
            layerName: name,
            category: 'hierarchy',
            message: `Subheadline (${txt.fontSize}px) is larger than headline (${headlineLayer.fontSize}px).`,
            autoFix: {
              label: `Scale subheadline font to ${suggestedSize}px`,
              patch: { fontSize: suggestedSize },
            },
          });
        }
      }

      // ─── 4. WCAG CONTRAST AUDIT ───────────────────────────────────────────
      const effectiveBg = getEffectiveBackgroundColor(layer, layers, artboardBg);
      const textColor = txt.color || '#ffffff';
      const contrast = getContrastRatio(textColor, effectiveBg);
      const isLargeText = (txt.fontSize || 24) >= 18 || ((txt.fontSize || 24) >= 14 && txt.fontWeight === 'bold');
      const minRequiredContrast = isLargeText ? 3.0 : 4.5;

      if (contrast < minRequiredContrast) {
        // Compute best auto-fix color
        const whiteContrast = getContrastRatio('#ffffff', effectiveBg);
        const blackContrast = getContrastRatio('#000000', effectiveBg);
        const optimalColor = whiteContrast >= blackContrast ? '#ffffff' : '#000000';

        issues.push({
          id: `contrast_${layer.id}`,
          rule: 'RULE_WCAG_CONTRAST',
          severity: contrast < 2.5 ? 'error' : 'warning',
          layerId: layer.id,
          layerName: name,
          category: 'contrast',
          message: `Contrast ratio is ${contrast.toFixed(2)}:1 against background (fails WCAG ${minRequiredContrast}:1 requirement).`,
          autoFix: {
            label: `Switch text color to ${optimalColor === '#ffffff' ? 'White (#ffffff)' : 'Black (#000000)'}`,
            patch: { color: optimalColor },
          },
        });
      }

      // ─── 5. COPY SCANNABILITY / READABILITY DENSITY ───────────────────────
      const words = textContent ? textContent.split(/\s+/).filter(Boolean) : [];
      if (words.length > 45) {
        issues.push({
          id: `copy_density_${layer.id}`,
          rule: 'RULE_COPY_DENSITY',
          severity: 'info',
          layerId: layer.id,
          layerName: name,
          category: 'content',
          message: `Dense copy block (${words.length} words) reduces visual scannability. Aim for under 35 words per block.`,
        });
      }

      // ─── 6. OPT-IN BRAND KIT COMPLIANCE (TEXT) ────────────────────────────
      if (brandKit) {
        const brandFonts = (brandKit.fonts || []).filter(Boolean);
        if (brandFonts.length > 0 && txt.fontFamily) {
          const currentNorm = normalizeFontName(txt.fontFamily);
          const allowedNorms = brandFonts.map(normalizeFontName);
          if (currentNorm && !allowedNorms.includes(currentNorm)) {
            const targetFont =
              role === 'headline' || role === 'subheadline' ? brandFonts[0] : brandFonts[1] || brandFonts[0];
            issues.push({
              id: `brand_font_${layer.id}`,
              rule: 'RULE_BRAND_FONT_DRIFT',
              severity: 'warning',
              layerId: layer.id,
              layerName: name,
              category: 'brand',
              message: `Font "${txt.fontFamily}" is outside ${brandKit.name}'s approved typography (${brandFonts.join(', ')}).`,
              autoFix: {
                label: `Switch font to ${targetFont}`,
                patch: { fontFamily: targetFont } as Partial<Layer>,
              },
            });
          }
        }

        const forbiddenWords = (brandKit.forbiddenWords || []).filter(Boolean);
        if (forbiddenWords.length > 0 && textContent) {
          const lowerText = textContent.toLowerCase();
          const matchedWord = forbiddenWords.find((w) => lowerText.includes(w.toLowerCase()));
          if (matchedWord) {
            issues.push({
              id: `brand_copy_${layer.id}`,
              rule: 'RULE_BRAND_FORBIDDEN_COPY',
              severity: 'error',
              layerId: layer.id,
              layerName: name,
              category: 'brand',
              message: `Contains restricted brand term "${matchedWord}" forbidden by ${brandKit.name}.`,
            });
          }
        }

        const brandColors = (brandKit.colors || []).filter((c) => Boolean(parseHexRgb(c)));
        const forbiddenColors = (brandKit.forbiddenColors || []).filter((c) => Boolean(parseHexRgb(c)));
        const txtRgb = parseHexRgb(textColor);
        if (txtRgb && (brandColors.length > 0 || forbiddenColors.length > 0)) {
          const hitsForbidden = forbiddenColors.some((fc) => {
            const fcRgb = parseHexRgb(fc);
            return fcRgb ? rgbColorDistance(txtRgb, fcRgb) < 35 : false;
          });
          if (hitsForbidden) {
            const fallback = findNearestBrandHex(textColor, brandColors) || '#ffffff';
            issues.push({
              id: `brand_color_${layer.id}`,
              rule: 'RULE_BRAND_COLOR_DRIFT',
              severity: 'error',
              layerId: layer.id,
              layerName: name,
              category: 'brand',
              message: `Text color ${textColor} matches a forbidden color in ${brandKit.name}.`,
              autoFix: {
                label: `Switch to brand color ${fallback}`,
                patch: { color: fallback } as Partial<Layer>,
              },
            });
          } else if (brandColors.length > 0 && !isNeutralGrayscaleHex(textColor)) {
            const nearest = findNearestBrandHex(textColor, brandColors);
            const nearestRgb = nearest ? parseHexRgb(nearest) : null;
            const dist = nearestRgb ? rgbColorDistance(txtRgb, nearestRgb) : 0;
            if (nearest && dist > 42 && getContrastRatio(nearest, effectiveBg) >= minRequiredContrast) {
              issues.push({
                id: `brand_color_${layer.id}`,
                rule: 'RULE_BRAND_COLOR_DRIFT',
                severity: 'warning',
                layerId: layer.id,
                layerName: name,
                category: 'brand',
                message: `Accent text color ${textColor} drifts from ${brandKit.name}'s palette.`,
                autoFix: {
                  label: `Snap to brand color ${nearest}`,
                  patch: { color: nearest } as Partial<Layer>,
                },
              });
            }
          }
        }
      }
    } else if (brandKit && layer.type !== 'image' && layer.type !== 'group' && layer.type !== 'adjustment') {
      // ─── 7. OPT-IN BRAND KIT COMPLIANCE (SHAPES / ACCENTS) ────────────────
      const shapeColor = (layer as ShapeLayer).color || (layer as any).fill;
      const shapeRgb = typeof shapeColor === 'string' ? parseHexRgb(shapeColor) : null;
      const brandColors = (brandKit.colors || []).filter((c) => Boolean(parseHexRgb(c)));
      const forbiddenColors = (brandKit.forbiddenColors || []).filter((c) => Boolean(parseHexRgb(c)));

      if (shapeRgb && (brandColors.length > 0 || forbiddenColors.length > 0)) {
        const hitsForbidden = forbiddenColors.some((fc) => {
          const fcRgb = parseHexRgb(fc);
          return fcRgb ? rgbColorDistance(shapeRgb, fcRgb) < 35 : false;
        });

        if (hitsForbidden) {
          const nearest = findNearestBrandHex(shapeColor, brandColors);
          issues.push({
            id: `brand_color_${layer.id}`,
            rule: 'RULE_BRAND_COLOR_DRIFT',
            severity: 'error',
            layerId: layer.id,
            layerName: name,
            category: 'brand',
            message: `Fill color ${shapeColor} matches a forbidden color in ${brandKit.name}.`,
            ...(nearest
              ? {
                  autoFix: {
                    label: `Snap fill to ${nearest}`,
                    patch: { color: nearest } as Partial<Layer>,
                  },
                }
              : {}),
          });
        } else if (brandColors.length > 0 && !isNeutralGrayscaleHex(shapeColor)) {
          const nearest = findNearestBrandHex(shapeColor, brandColors);
          const nearestRgb = nearest ? parseHexRgb(nearest) : null;
          const dist = nearestRgb ? rgbColorDistance(shapeRgb, nearestRgb) : 0;
          if (nearest && dist > 42) {
            issues.push({
              id: `brand_color_${layer.id}`,
              rule: 'RULE_BRAND_COLOR_DRIFT',
              severity: 'warning',
              layerId: layer.id,
              layerName: name,
              category: 'brand',
              message: `Shape color ${shapeColor} drifts from ${brandKit.name}'s approved palette.`,
              autoFix: {
                label: `Snap fill to ${nearest}`,
                patch: { color: nearest } as Partial<Layer>,
              },
            });
          }
        }
      }
    }
  }

  // Calculate Health Score (100 base, deducted by severity)
  let penalty = 0;
  for (const iss of issues) {
    if (iss.severity === 'error') {
      penalty += 15;
    } else if (iss.severity === 'warning') {
      penalty += 5;
    } else {
      penalty += 2;
    }
  }
  const score = Math.max(0, Math.min(100, 100 - penalty));

  const contrastIssues = issues.filter((i) => i.category === 'contrast').length;
  const alignmentIssues = issues.filter((i) => i.category === 'alignment').length;
  const safeZoneIssues = issues.filter((i) => i.category === 'geometry').length;
  const hierarchyIssues = issues.filter((i) => i.category === 'hierarchy').length;
  const contentIssues = issues.filter((i) => i.category === 'content').length;
  const brandIssues = issues.filter((i) => i.category === 'brand').length;

  const readabilityPenalty =
    contrastIssues * 18 + hierarchyIssues * 10 + issues.filter((i) => i.rule === 'RULE_COPY_DENSITY').length * 10;
  const readabilityScore = Math.max(0, Math.min(100, 100 - readabilityPenalty));

  const brandPenalty = issues
    .filter((i) => i.category === 'brand')
    .reduce((sum, i) => sum + (i.severity === 'error' ? 20 : 10), 0);
  const brandComplianceScore = brandKit ? Math.max(0, Math.min(100, 100 - brandPenalty)) : null;

  return {
    score,
    passed: score >= 85 && issues.every((i) => i.severity !== 'error'),
    issues,
    readabilityScore,
    brandComplianceScore,
    metrics: {
      contrastIssues,
      alignmentIssues,
      safeZoneIssues,
      hierarchyIssues,
      contentIssues,
      brandIssues,
    },
  };
}

/**
 * Applies a single surgical 1-click fix to an Artboard.
 */
export function applyLintAutoFix(artboard: Artboard, issue: DesignLintIssue): Artboard {
  if (!issue.autoFix) {
    return artboard;
  }
  const patch = issue.autoFix.patch;

  return {
    ...artboard,
    layers: artboard.layers.map((l) => (l.id === issue.layerId ? ({ ...l, ...patch } as unknown as Layer) : l)),
  };
}

/**
 * Applies all available deterministic auto-fixes to an Artboard in one pass.
 */
export function applyAllLintAutoFixes(artboard: Artboard, issues: DesignLintIssue[]): Artboard {
  const patchesByLayerId = new Map<string, any>();

  for (const issue of issues) {
    if (issue.autoFix) {
      const existing = patchesByLayerId.get(issue.layerId) || {};
      patchesByLayerId.set(issue.layerId, { ...existing, ...issue.autoFix.patch });
    }
  }

  return {
    ...artboard,
    layers: artboard.layers.map((l) => {
      const patch = patchesByLayerId.get(l.id);
      return patch ? ({ ...l, ...patch } as unknown as Layer) : l;
    }),
  };
}

/** Alias for lintArtboardDesign */
export const lintCanvasDesign = lintArtboardDesign;

export type CanvasQAIssueType = 'bounds_clipping' | 'wcag_contrast' | 'text_overlap' | 'degenerate_size';

export interface CanvasQAIssue {
  id: string;
  layerId: string;
  layerName: string;
  type: CanvasQAIssueType;
  severity: 'error' | 'warning';
  message: string;
  autoFix?: {
    layerId: string;
    patch: Record<string, any>;
    reason: string;
  };
}

export interface CanvasQAReport {
  score: number;
  passed: boolean;
  issues: CanvasQAIssue[];
  autoFixes: Array<{
    layerId: string;
    patch: Record<string, any>;
    reason: string;
  }>;
  checkedLayerCount: number;
  latencyMs: number;
}

function parseHexTriplet(hex?: string | null): [number, number, number] | null {
  if (!hex || typeof hex !== 'string') {
    return null;
  }
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [parseInt(clean[0] + clean[0], 16), parseInt(clean[1] + clean[1], 16), parseInt(clean[2] + clean[2], 16)];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
  }
  return null;
}

function luminanceFromRgb([r, g, b]: [number, number, number]): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

/**
 * Computes WCAG 2.1 contrast ratio between two hex colors (1.0 to 21.0).
 */
export function computeWcagContrastRatio(fgHex: string, bgHex: string): number | null {
  const fg = parseHexTriplet(fgHex);
  const bg = parseHexTriplet(bgHex);
  if (!fg || !bg) {
    return null;
  }
  const l1 = luminanceFromRgb(fg);
  const l2 = luminanceFromRgb(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function chooseAccessibleTextColor(bgHex: string): string {
  const whiteRatio = computeWcagContrastRatio('#ffffff', bgHex) ?? 1;
  const darkRatio = computeWcagContrastRatio('#0f172a', bgHex) ?? 1;
  return whiteRatio >= darkRatio ? '#ffffff' : '#0f172a';
}

function computeLayerOverlapFraction(a: Layer, b: Layer): number {
  const ax1 = a.x || 0;
  const ay1 = a.y || 0;
  const ax2 = ax1 + Math.max(1, a.width || 1);
  const ay2 = ay1 + Math.max(1, a.height || 1);

  const bx1 = b.x || 0;
  const by1 = b.y || 0;
  const bx2 = bx1 + Math.max(1, b.width || 1);
  const by2 = by1 + Math.max(1, b.height || 1);

  const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
  const iy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
  const interArea = ix * iy;
  if (interArea <= 0) {
    return 0;
  }

  const minArea = Math.min((ax2 - ax1) * (ay2 - ay1), (bx2 - bx1) * (by2 - by1));
  return interArea / Math.max(1, minArea);
}

/**
 * Deterministic sub-5ms Closed-Loop QA Linter for post-mutation validation in agenticCopilot.
 * Checks bounds clipping, degenerate dimensions, WCAG text contrast, and text-on-text overlap.
 */
export function lintCanvasMutations(artboard: Artboard, mutatedLayerIds?: string[]): CanvasQAReport {
  const start = performance.now();
  const issues: CanvasQAIssue[] = [];
  const autoFixes: Array<{ layerId: string; patch: Record<string, any>; reason: string }> = [];

  const targetSet = mutatedLayerIds && mutatedLayerIds.length > 0 ? new Set(mutatedLayerIds) : null;
  const visibleLayers = (artboard.layers || []).filter((l) => l.visible !== false);
  const layersToCheck = targetSet ? visibleLayers.filter((l) => targetSet.has(l.id)) : visibleLayers;

  const cw = artboard.width || 1080;
  const ch = artboard.height || 1080;
  const SAFE_MARGIN = 16;

  for (const layer of layersToCheck) {
    const isFullBleedBg = (layer.width || 0) >= cw * 0.9 && (layer.height || 0) >= ch * 0.9 && layer.type !== 'text';

    // 1. Degenerate dimensions check
    if ((layer.width || 0) < 4 || (layer.height || 0) < 4) {
      const patch = {
        width: Math.max(40, layer.width || 40),
        height: Math.max(40, layer.height || 40),
      };
      const fix = { layerId: layer.id, patch, reason: 'Restored non-degenerate layer dimensions' };
      issues.push({
        id: `qa-size-${layer.id}`,
        layerId: layer.id,
        layerName: layer.name || layer.id,
        type: 'degenerate_size',
        severity: 'error',
        message: `Layer "${layer.name || layer.id}" has degenerate dimensions (${layer.width}x${layer.height}).`,
        autoFix: fix,
      });
      autoFixes.push(fix);
    }

    // 2. Bounds clipping check (non-background layers)
    if (!isFullBleedBg) {
      const lx = layer.x ?? 0;
      const ly = layer.y ?? 0;
      const lw = Math.min(layer.width || 100, cw - SAFE_MARGIN * 2);
      const lh = Math.min(layer.height || 40, ch - SAFE_MARGIN * 2);

      if (lx < 0 || ly < 0 || lx + (layer.width || 0) > cw || ly + (layer.height || 0) > ch) {
        const clampedX = Math.max(SAFE_MARGIN, Math.min(lx, Math.max(SAFE_MARGIN, cw - lw - SAFE_MARGIN)));
        const clampedY = Math.max(SAFE_MARGIN, Math.min(ly, Math.max(SAFE_MARGIN, ch - lh - SAFE_MARGIN)));
        const patch: Record<string, any> = { x: Math.round(clampedX), y: Math.round(clampedY) };
        if ((layer.width || 0) > cw - SAFE_MARGIN * 2) {
          patch.width = Math.round(lw);
        }
        const fix = {
          layerId: layer.id,
          patch,
          reason: 'Clamped layer back inside safe artboard bounds',
        };
        issues.push({
          id: `qa-bounds-${layer.id}`,
          layerId: layer.id,
          layerName: layer.name || layer.id,
          type: 'bounds_clipping',
          severity: 'error',
          message: `Layer "${layer.name || layer.id}" overflows artboard boundaries (${cw}x${ch}).`,
          autoFix: fix,
        });
        autoFixes.push(fix);
      }
    }

    // 3. WCAG contrast check for text layers
    if (layer.type === 'text') {
      const textLayer = layer as TextLayer;
      const fgHex = textLayer.color || '#000000';
      const bgHex = getEffectiveBackgroundColor(
        textLayer,
        artboard.layers || [],
        artboard.backgroundColor || '#ffffff'
      );
      const ratio = computeWcagContrastRatio(fgHex, bgHex);
      const minRequired = (textLayer.fontSize || 16) >= 24 ? 3.0 : 4.5;

      if (ratio !== null && ratio < minRequired) {
        const recommendedColor = chooseAccessibleTextColor(bgHex);
        const fix = {
          layerId: textLayer.id,
          patch: { color: recommendedColor },
          reason: `Improved text contrast from ${ratio}:1 to WCAG AA on ${bgHex}`,
        };
        issues.push({
          id: `qa-wcag-${textLayer.id}`,
          layerId: textLayer.id,
          layerName: textLayer.name || textLayer.id,
          type: 'wcag_contrast',
          severity: 'error',
          message: `Text "${textLayer.name || textLayer.id}" has low WCAG contrast (${ratio}:1 < ${minRequired}:1) against ${bgHex}.`,
          autoFix: fix,
        });
        autoFixes.push(fix);
      }
    }
  }

  // 4. Text-on-text overlap check
  const textLayers = visibleLayers.filter((l) => l.type === 'text');
  for (let i = 0; i < textLayers.length; i++) {
    for (let j = i + 1; j < textLayers.length; j++) {
      const a = textLayers[i];
      const b = textLayers[j];
      if (targetSet && !targetSet.has(a.id) && !targetSet.has(b.id)) {
        continue;
      }
      const overlap = computeLayerOverlapFraction(a, b);
      if (overlap > 0.35) {
        const mover = targetSet && targetSet.has(a.id) && !targetSet.has(b.id) ? a : b;
        const anchor = mover.id === a.id ? b : a;
        const proposedY = Math.min(
          Math.max(SAFE_MARGIN, Math.round((anchor.y || 0) + (anchor.height || 40) + 16)),
          Math.max(SAFE_MARGIN, ch - (mover.height || 40) - SAFE_MARGIN)
        );
        const fix = {
          layerId: mover.id,
          patch: { y: proposedY },
          reason: `Resolved ${Math.round(overlap * 100)}% text overlap with "${anchor.name || anchor.id}"`,
        };
        issues.push({
          id: `qa-overlap-${a.id}-${b.id}`,
          layerId: mover.id,
          layerName: mover.name || mover.id,
          type: 'text_overlap',
          severity: 'warning',
          message: `Text layers "${a.name || a.id}" and "${b.name || b.id}" overlap by ${Math.round(overlap * 100)}%.`,
          autoFix: fix,
        });
        autoFixes.push(fix);
      }
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const score = Math.max(0, 100 - errorCount * 20 - warningCount * 10);

  return {
    score,
    passed: errorCount === 0,
    issues,
    autoFixes,
    checkedLayerCount: layersToCheck.length,
    latencyMs: Math.round(performance.now() - start),
  };
}
