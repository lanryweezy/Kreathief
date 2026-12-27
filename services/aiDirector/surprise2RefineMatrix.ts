/**
 * Surprise2Refine: Interactive 2x2 Axis-Centered Exploration-to-Refinement Matrix
 * (Adobe Research, arXiv:2608.12605)
 *
 * Replaces flat linear variation lists with a 2D semantic coordinate matrix (X-axis x Y-axis),
 * supporting:
 *   - `buildSurprise2RefineMatrix`: generates 4 structurally distinct artboard cells across
 *     two semantic creative axes (e.g., Minimalist <-> Maximalist, Editorial <-> Kinetic).
 *   - `zoomAroundMatrixCell`: generates 4 tighter refinements around a winning cell while
 *     optionally anchoring typography or palette (`anchorMode`).
 *   - `decomposeMatrixCellStyle`: extracts reusable prompt/style chips explaining WHY a cell works.
 */

import type { Artboard, Layer, TextLayer } from '../../types';
import { rectifyLayoutGrid } from '../typographyFittingEngine';
import { analyzeArtboardAttention } from './attentionHeatmapEngine';
import { scoreLayoutGeometryAndBalance } from './canvasCheckpointRollback';
import { applyThemeSwitchToArtboard, STUDIO_THEME_PRESETS, type StudioThemePreset } from './themeSwitchAndReframe';

export interface MatrixSemanticAxis {
  id: string;
  label: string;
  lowLabel: string;
  highLabel: string;
}

export interface Surprise2RefineCell {
  id: string;
  row: 0 | 1;
  col: 0 | 1;
  xPos: number; // 0..1 along X axis
  yPos: number; // 0..1 along Y axis
  title: string;
  themeId: string;
  artboard: Artboard;
  geometryScore: number;
  clarityScore: number;
  compositeScore: number;
  styleChips: string[];
}

export interface Surprise2RefineMatrix {
  xAxis: MatrixSemanticAxis;
  yAxis: MatrixSemanticAxis;
  anchorMode: 'none' | 'typography' | 'palette';
  cells: Surprise2RefineCell[];
  recommendedCellId: string;
}

export const DEFAULT_MATRIX_AXES: { xAxis: MatrixSemanticAxis; yAxis: MatrixSemanticAxis } = {
  xAxis: {
    id: 'tone',
    label: 'Visual Tone',
    lowLabel: 'Light Editorial',
    highLabel: 'Dark Luxury',
  },
  yAxis: {
    id: 'energy',
    label: 'Typographic Energy',
    lowLabel: 'Restrained Swiss',
    highLabel: 'Bold Kinetic',
  },
};

function applyEnergyScale(layers: Layer[], energyPos: number, anchorTypography: boolean): Layer[] {
  if (anchorTypography) {
    return layers.map((l) => ({ ...l }));
  }
  const scaleFactor = 0.92 + energyPos * 0.24; // 0.92x (restrained) -> 1.16x (bold kinetic)
  const trackingDelta = energyPos >= 0.5 ? -1.2 : 0.6;
  return layers.map((l) => {
    if (l.type !== 'text') {
      return { ...l };
    }
    const tl = l as TextLayer;
    const isHeadline = /\b(headline|title|hero|h1)\b/i.test(tl.name || '') || (tl.fontSize || 0) >= 40;
    if (!isHeadline) {
      return { ...tl };
    }
    const nextSize = Math.max(24, Math.min(148, Math.round((tl.fontSize || 56) * scaleFactor)));
    return {
      ...tl,
      fontSize: nextSize,
      fontWeight: energyPos >= 0.5 ? '900' : '700',
      letterSpacing: Math.round(((tl.letterSpacing ?? 0) + trackingDelta) * 10) / 10,
      height: Math.max(tl.height || 80, Math.round(nextSize * 1.45)),
    };
  });
}

function selectThemeForQuadrant(row: 0 | 1, col: 0 | 1): StudioThemePreset {
  const byId = new Map(STUDIO_THEME_PRESETS.map((t) => [t.id, t]));
  if (row === 0 && col === 0) {
    return byId.get('swiss-bone') || STUDIO_THEME_PRESETS[0];
  }
  if (row === 0 && col === 1) {
    return byId.get('obsidian-luxury') || STUDIO_THEME_PRESETS[0];
  }
  if (row === 1 && col === 0) {
    return byId.get('paper-fintech') || STUDIO_THEME_PRESETS[0];
  }
  return byId.get('lagos-kinetic') || STUDIO_THEME_PRESETS[0];
}

export function decomposeMatrixCellStyle(cell: Pick<Surprise2RefineCell, 'artboard' | 'themeId'>): string[] {
  const chips: string[] = [`theme:${cell.themeId}`, `bg:${cell.artboard.backgroundColor || '#090A0F'}`];
  const texts = (cell.artboard.layers || []).filter((l): l is TextLayer => l.type === 'text');
  const hl = texts.find((t) => /\b(headline|title|hero)\b/i.test(t.name || '')) || texts[0];
  if (hl?.fontFamily) {
    chips.push(`display:${hl.fontFamily}`);
  }
  if (hl?.textAlign) {
    chips.push(`align:${hl.textAlign}`);
  }
  if (hl?.fontSize) {
    chips.push(`scale:${hl.fontSize}px`);
  }
  return chips;
}

/**
 * Generates a 2x2 Axis-Centered Surprise2Refine Matrix from any source artboard.
 */
export function buildSurprise2RefineMatrix(
  sourceArtboard: Artboard,
  options: {
    xAxis?: MatrixSemanticAxis;
    yAxis?: MatrixSemanticAxis;
    anchorMode?: 'none' | 'typography' | 'palette';
  } = {}
): Surprise2RefineMatrix {
  const xAxis = options.xAxis || DEFAULT_MATRIX_AXES.xAxis;
  const yAxis = options.yAxis || DEFAULT_MATRIX_AXES.yAxis;
  const anchorMode = options.anchorMode || 'none';
  const canvasSize = { width: sourceArtboard.width || 1080, height: sourceArtboard.height || 1350 };

  const coords: Array<{ row: 0 | 1; col: 0 | 1; xPos: number; yPos: number }> = [
    { row: 0, col: 0, xPos: 0.15, yPos: 0.15 },
    { row: 0, col: 1, xPos: 0.85, yPos: 0.15 },
    { row: 1, col: 0, xPos: 0.15, yPos: 0.85 },
    { row: 1, col: 1, xPos: 0.85, yPos: 0.85 },
  ];

  const cells: Surprise2RefineCell[] = coords.map(({ row, col, xPos, yPos }) => {
    const theme = selectThemeForQuadrant(row, col);
    let workingBoard: Artboard = {
      ...sourceArtboard,
      id: `${sourceArtboard.id}_m_${row}_${col}`,
      layers: (sourceArtboard.layers || []).map((l) => ({ ...l })),
    };

    if (anchorMode !== 'palette') {
      const switched = applyThemeSwitchToArtboard(workingBoard, theme);
      workingBoard = switched.artboard;
    }

    const scaledLayers = applyEnergyScale(workingBoard.layers, yPos, anchorMode === 'typography');
    const rectified = rectifyLayoutGrid(scaledLayers, canvasSize);
    workingBoard = {
      ...workingBoard,
      layers: rectified.layers,
    };

    const geom = scoreLayoutGeometryAndBalance(workingBoard.layers, canvasSize);
    const attn = analyzeArtboardAttention(workingBoard);
    const compositeScore = Math.round(geom.overall * 0.6 + attn.clarityScore * 0.4);
    const xTag = col === 0 ? xAxis.lowLabel : xAxis.highLabel;
    const yTag = row === 0 ? yAxis.lowLabel : yAxis.highLabel;

    const cell: Surprise2RefineCell = {
      id: `cell_${row}_${col}`,
      row,
      col,
      xPos,
      yPos,
      title: `${xTag} + ${yTag}`,
      themeId: anchorMode === 'palette' ? 'anchored-palette' : theme.id,
      artboard: workingBoard,
      geometryScore: geom.overall,
      clarityScore: attn.clarityScore,
      compositeScore,
      styleChips: [],
    };
    cell.styleChips = decomposeMatrixCellStyle(cell);
    return cell;
  });

  const best = [...cells].sort((a, b) => b.compositeScore - a.compositeScore)[0];

  return {
    xAxis,
    yAxis,
    anchorMode,
    cells,
    recommendedCellId: best?.id || 'cell_0_0',
  };
}

/**
 * Zooms around a chosen winning cell by generating 4 tighter micro-refinements
 * centered on that cell's palette/typography while varying contrast & headline rhythm.
 */
export function zoomAroundMatrixCell(
  winningCell: Surprise2RefineCell,
  anchorMode: 'none' | 'typography' | 'palette' = 'palette'
): Surprise2RefineMatrix {
  return buildSurprise2RefineMatrix(winningCell.artboard, {
    xAxis: {
      id: 'zoom-contrast',
      label: 'Contrast Refinement',
      lowLabel: 'Soft Editorial',
      highLabel: 'Crisp High-Contrast',
    },
    yAxis: {
      id: 'zoom-scale',
      label: 'Display Scale',
      lowLabel: 'Compact',
      highLabel: 'Hero Oversized',
    },
    anchorMode,
  });
}
