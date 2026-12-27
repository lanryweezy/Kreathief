/**
 * Predictive Eye-Tracking, Attention Heatmap, Fogmap & AOI Engine
 * (Neurons AI / CreativeX Pattern — 100% Deterministic Client-Side, $0 Credits)
 *
 * Predicts where a human viewer's eyes will fixate during the critical first 1.7-2.0 seconds
 * on any Kreathief artboard using visual saliency physics:
 *   - Center & upper-left human gaze bias
 *   - Typography scale, weight, and luminance contrast against background
 *   - Color saturation & accent contrast pop (CTA buttons, badges, hero props)
 *   - Focal isolation (surrounding negative space amplifies fixation)
 *
 * Outputs:
 *   - Normalized 2D Attention Heatmap grid (`0..1`, directly renderable as Heatmap or Fogmap)
 *   - Per-layer Area-of-Interest (AOI) percentage breakdown (`Headline: 38%`, `CTA: 16%`, ...)
 *   - Cognitive Demand / Clarity score (`0-100`)
 *   - Deterministic 1-click `computeAttentionBoostPatches` to lift under-noticed CTAs or headlines
 */

import type { Artboard, Layer, TextLayer } from '../../types';
import { parseHexToRgb, wcagContrastRatio } from './postGenerationCritic';

export interface LayerAoiAttention {
  layerId: string;
  layerName: string;
  role: 'headline' | 'cta' | 'logo' | 'hero' | 'body' | 'badge' | 'other';
  attentionPct: number;
  peakSaliency: number;
}

export interface AttentionHeatmapReport {
  gridCols: number;
  gridRows: number;
  /** Flattened row-major normalized 0..1 attention intensities (length = gridCols * gridRows). */
  heatmapGrid: number[];
  /** Cognitive clutter score 0-100 (lower = cleaner, higher = cluttered). */
  cognitiveDemandScore: number;
  /** Clarity score 0-100 (inverse of clutter, higher = easier to decode in 1.7s). */
  clarityScore: number;
  clarityGrade: 'Crystal Clear' | 'Balanced' | 'Busy' | 'Overloaded';
  headlineAttentionPct: number;
  ctaAttentionPct: number;
  heroAttentionPct: number;
  logoAttentionPct: number;
  aoiBreakdown: LayerAoiAttention[];
  recommendations: string[];
}

export interface AttentionBoostPatch {
  layerId: string;
  layerName: string;
  reason: string;
  updates: Partial<Layer> & Record<string, unknown>;
}

function classifyAttentionRole(layer: Layer): LayerAoiAttention['role'] {
  const n = (layer.name || '').toLowerCase();
  if (/\blogo\b/.test(n)) {
    return 'logo';
  }
  if (/\b(cta|button|btn)\b/.test(n)) {
    return 'cta';
  }
  if (/\b(badge|pill|tag|chip)\b/.test(n)) {
    return 'badge';
  }
  if (layer.type === 'text') {
    if (/\b(headline|title|hero|h1)\b/.test(n) || (layer.fontSize || 0) >= 40) {
      return 'headline';
    }
    return 'body';
  }
  if (layer.type === 'image') {
    const isFullBg = /\b(bg|background|backdrop|stage)\b/.test(n);
    return isFullBg ? 'other' : 'hero';
  }
  return 'other';
}

function colorSaturation(hex?: string): number {
  const rgb = parseHexToRgb(hex);
  if (!rgb) {
    return 0.25;
  }
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

function computeLayerIntrinsicSaliency(
  layer: Layer,
  bgHex: string,
  canvasSize: { width: number; height: number }
): number {
  const role = classifyAttentionRole(layer);
  const opacity = typeof layer.opacity === 'number' ? layer.opacity : 1;
  if (layer.visible === false || opacity <= 0.05) {
    return 0;
  }

  const W = Math.max(200, canvasSize.width);
  const H = Math.max(200, canvasSize.height);
  const w = Math.max(16, layer.width || 160);
  const h = Math.max(16, layer.height || 40);
  const areaRatio = (w * h) / (W * H);

  // Full-bleed background contributes ambient floor, not a fixation target
  if (areaRatio >= 0.82 && role === 'other') {
    return 0.08;
  }

  if (layer.type === 'text') {
    const tl = layer as TextLayer;
    const fontSize = tl.fontSize || 24;
    const sizeFactor = Math.min(1.6, fontSize / 48);
    const weightNum = Number(tl.fontWeight) || (tl.fontWeight === 'bold' ? 700 : 500);
    const weightFactor = weightNum >= 800 ? 1.25 : weightNum >= 600 ? 1.1 : 0.92;
    const contrast = wcagContrastRatio(tl.color || '#FFFFFF', bgHex);
    const contrastFactor = Math.min(1.35, Math.max(0.35, contrast / 7));
    const roleBoost = role === 'headline' ? 1.35 : role === 'cta' ? 1.2 : 0.85;
    return sizeFactor * weightFactor * contrastFactor * roleBoost * opacity;
  }

  if (layer.type === 'image') {
    const heroBoost = role === 'hero' ? 1.45 : role === 'logo' ? 1.05 : 0.35;
    const sizeFactor = Math.min(1.4, Math.sqrt(Math.max(0.02, areaRatio)) * 2.2);
    return heroBoost * sizeFactor * opacity;
  }

  // Vector / shape layers (CTA buttons, accent cards, badges)
  const fillHex = (layer as { color?: string }).color || '#38BDF8';
  const sat = colorSaturation(fillHex);
  const contrast = wcagContrastRatio(fillHex, bgHex);
  const pop = Math.min(1.5, 0.55 + sat * 0.7 + Math.min(1, contrast / 8) * 0.5);
  const roleBoost = role === 'cta' ? 1.45 : role === 'badge' ? 1.05 : 0.45;
  return pop * roleBoost * opacity;
}

/**
 * Predicts 1.7-second visual attention distribution across an artboard.
 */
export function analyzeArtboardAttention(
  artboard: Pick<Artboard, 'width' | 'height' | 'backgroundColor' | 'layers'>,
  gridCols: number = 24,
  gridRows: number = 30
): AttentionHeatmapReport {
  const W = Math.max(200, artboard.width || 1080);
  const H = Math.max(200, artboard.height || 1350);
  const bgHex = artboard.backgroundColor || '#0B0D14';
  const grid = new Array<number>(gridCols * gridRows).fill(0);

  const visibleLayers = (artboard.layers || []).filter((l) => l.visible !== false && (l.opacity ?? 1) > 0.05);

  // 1. Add natural human gaze prior (slight upper-center / F-pattern left bias)
  for (let r = 0; r < gridRows; r += 1) {
    const ny = (r + 0.5) / gridRows;
    for (let c = 0; c < gridCols; c += 1) {
      const nx = (c + 0.5) / gridCols;
      const distCenter = Math.hypot((nx - 0.46) * 1.15, (ny - 0.42) * 1.1);
      grid[r * gridCols + c] = Math.exp(-distCenter * distCenter * 2.8) * 0.12;
    }
  }

  // 2. Deposit each visible foreground layer's Gaussian saliency kernel onto the 2D grid
  const layerRawEnergy: Array<{ layer: Layer; role: LayerAoiAttention['role']; energy: number; peak: number }> = [];

  for (const layer of visibleLayers) {
    const role = classifyAttentionRole(layer);
    const saliency = computeLayerIntrinsicSaliency(layer, bgHex, { width: W, height: H });
    if (saliency <= 0.1) {
      continue;
    }

    const w = Math.max(24, layer.width || 180);
    const h = Math.max(20, layer.height || 48);
    const cx = (layer.x + w / 2) / W;
    const cy = (layer.y + h / 2) / H;
    const rx = Math.max(0.08, (w / W) * 0.55);
    const ry = Math.max(0.06, (h / H) * 0.55);

    let deposited = 0;
    let peak = 0;

    for (let r = 0; r < gridRows; r += 1) {
      const ny = (r + 0.5) / gridRows;
      const dy = (ny - cy) / ry;
      if (Math.abs(dy) > 2.4) {
        continue;
      }
      for (let c = 0; c < gridCols; c += 1) {
        const nx = (c + 0.5) / gridCols;
        const dx = (nx - cx) / rx;
        if (Math.abs(dx) > 2.4) {
          continue;
        }
        const weight = Math.exp(-0.5 * (dx * dx + dy * dy)) * saliency;
        grid[r * gridCols + c] += weight;
        deposited += weight;
        if (weight > peak) {
          peak = weight;
        }
      }
    }

    layerRawEnergy.push({ layer, role, energy: deposited, peak });
  }

  // 3. Normalize heatmap to 0..1
  let maxCell = 0.0001;
  for (let i = 0; i < grid.length; i += 1) {
    if (grid[i] > maxCell) {
      maxCell = grid[i];
    }
  }
  const heatmapGrid = grid.map((v) => Math.round((v / maxCell) * 1000) / 1000);

  // 4. Compute per-layer Area-of-Interest (AOI) percentages
  const totalEnergy = layerRawEnergy.reduce((sum, item) => sum + item.energy, 0) || 1;
  const aoiBreakdown: LayerAoiAttention[] = layerRawEnergy
    .map((item) => ({
      layerId: item.layer.id,
      layerName: item.layer.name || item.layer.id,
      role: item.role,
      attentionPct: Math.round((item.energy / totalEnergy) * 1000) / 10,
      peakSaliency: Math.round((item.peak / maxCell) * 100) / 100,
    }))
    .sort((a, b) => b.attentionPct - a.attentionPct);

  const sumRole = (role: LayerAoiAttention['role']) =>
    Math.round(aoiBreakdown.filter((a) => a.role === role).reduce((s, a) => s + a.attentionPct, 0) * 10) / 10;

  const headlineAttentionPct = sumRole('headline');
  const ctaAttentionPct = sumRole('cta');
  const heroAttentionPct = sumRole('hero');
  const logoAttentionPct = sumRole('logo');

  // 5. Cognitive Demand / Clutter score (competing hotspots + excessive foreground count)
  const foregroundCount = layerRawEnergy.length;
  const competingHotspots = aoiBreakdown.filter((a) => a.attentionPct >= 8).length;
  const rawDemand = Math.min(100, Math.round(foregroundCount * 4.5 + Math.max(0, competingHotspots - 3) * 9));
  const clarityScore = Math.max(0, 100 - rawDemand);
  const clarityGrade: AttentionHeatmapReport['clarityGrade'] =
    clarityScore >= 75 ? 'Crystal Clear' : clarityScore >= 55 ? 'Balanced' : clarityScore >= 35 ? 'Busy' : 'Overloaded';

  const recommendations: string[] = [];
  if (headlineAttentionPct > 0 && headlineAttentionPct < 20) {
    recommendations.push(
      `Headline captures only ${headlineAttentionPct}% of first-2s attention; increase font scale or contrast.`
    );
  }
  const hasCta = aoiBreakdown.some((a) => a.role === 'cta');
  if (hasCta && ctaAttentionPct < 10) {
    recommendations.push(`CTA captures only ${ctaAttentionPct}% attention; boost CTA accent contrast or button scale.`);
  }
  if (clarityScore < 55) {
    recommendations.push(
      `High cognitive demand (${rawDemand}/100 with ${foregroundCount} competing foreground layers); prune secondary badges.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push('Attention hierarchy is well-balanced for 1.7-second thumb-stop clarity.');
  }

  return {
    gridCols,
    gridRows,
    heatmapGrid,
    cognitiveDemandScore: rawDemand,
    clarityScore,
    clarityGrade,
    headlineAttentionPct,
    ctaAttentionPct,
    heroAttentionPct,
    logoAttentionPct,
    aoiBreakdown,
    recommendations,
  };
}

/**
 * Deterministic 1-click "Boost CTA & Headline Attention" auto-patch generator.
 */
export function computeAttentionBoostPatches(
  artboard: Pick<Artboard, 'width' | 'height' | 'backgroundColor' | 'layers'>
): AttentionBoostPatch[] {
  const report = analyzeArtboardAttention(artboard);
  const patches: AttentionBoostPatch[] = [];
  const bgHex = artboard.backgroundColor || '#0B0D14';
  const layerById = new Map((artboard.layers || []).map((l) => [l.id, l]));

  // Boost underperforming CTA layers
  if (report.ctaAttentionPct > 0 && report.ctaAttentionPct < 12) {
    for (const aoi of report.aoiBreakdown.filter((a) => a.role === 'cta')) {
      const layer = layerById.get(aoi.layerId);
      if (!layer) {
        continue;
      }
      if (layer.type === 'text') {
        patches.push({
          layerId: layer.id,
          layerName: layer.name || layer.id,
          reason: `CTA attention is low (${aoi.attentionPct}%); boosting weight and legibility.`,
          updates: {
            fontWeight: '800',
            fontSize: Math.min(36, Math.round((layer.fontSize || 18) * 1.15)),
          },
        });
      } else if (layer.type !== 'image') {
        const highContrastAccent = wcagContrastRatio('#F59E0B', bgHex) >= 4.5 ? '#F59E0B' : '#2563EB';
        patches.push({
          layerId: layer.id,
          layerName: layer.name || layer.id,
          reason: `CTA button attention is low (${aoi.attentionPct}%); boosting contrast fill and scale.`,
          updates: {
            color: highContrastAccent,
            width: Math.round((layer.width || 220) * 1.1),
            height: Math.round((layer.height || 52) * 1.1),
          },
        });
      }
    }
  }

  // Boost underperforming Headline layers
  if (report.headlineAttentionPct > 0 && report.headlineAttentionPct < 20) {
    const primaryHl = report.aoiBreakdown.find((a) => a.role === 'headline');
    const hlLayer = primaryHl ? layerById.get(primaryHl.layerId) : null;
    if (hlLayer && hlLayer.type === 'text') {
      const brightInk =
        wcagContrastRatio('#FFFFFF', bgHex) >= wcagContrastRatio('#090A0F', bgHex) ? '#FFFFFF' : '#090A0F';
      patches.push({
        layerId: hlLayer.id,
        layerName: hlLayer.name || hlLayer.id,
        reason: `Headline captures only ${primaryHl?.attentionPct}% of first-2s gaze; increasing scale and ink contrast.`,
        updates: {
          fontSize: Math.min(128, Math.round((hlLayer.fontSize || 48) * 1.18)),
          fontWeight: '900',
          color: brightInk,
        },
      });
    }
  }

  return patches;
}
