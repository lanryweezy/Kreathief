import { beforeEach, describe, expect, it } from 'vitest';
import { buildSurprise2RefineMatrix, zoomAroundMatrixCell } from '../../../services/aiDirector/surprise2RefineMatrix';
import { executeStudioTool } from '../../../services/studioToolRegistry';
import { useStore } from '../../../store/useStore';
import type { Artboard, TextLayer } from '../../../types';

function makeBoard(): Artboard {
  const hl: TextLayer = {
    id: 'txt_hl',
    type: 'text',
    name: 'Hero Headline',
    text: 'THE FUTURE IS EDITABLE',
    x: 80,
    y: 140,
    width: 780,
    height: 120,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 72,
    fontFamily: 'Space Grotesk',
    fontWeight: '800',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#FFFFFF',
    letterSpacing: -1,
    lineHeight: 1.05,
    textTransform: 'uppercase',
  };
  const body: TextLayer = {
    id: 'txt_body',
    type: 'text',
    name: 'Subheadline',
    text: 'Editable vectors, 3D cutouts, and motion in one tab.',
    x: 80,
    y: 300,
    width: 640,
    height: 54,
    rotation: 0,
    opacity: 0.9,
    locked: false,
    visible: true,
    fontSize: 26,
    fontFamily: 'Inter',
    fontWeight: '500',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#CBD5E1',
    letterSpacing: 0,
    lineHeight: 1.3,
    textTransform: 'none',
  };
  return {
    id: 'ab_test_1',
    name: 'Main Poster',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    backgroundColor: '#090A0F',
    layers: [hl, body],
  };
}

describe('Sprint 7: Surprise2Refine 2x2 Matrix & Frontier Agent Tools', () => {
  beforeEach(() => {
    const board = makeBoard();
    useStore.setState({
      artboards: [board],
      activeArtboardId: board.id,
      canvasSize: { width: board.width, height: board.height, name: board.name },
      selectedLayerIds: [],
    });
  });

  it('generates 4 distinct Surprise2Refine cells with style chips and supports Zoom with palette anchoring', () => {
    const matrix = buildSurprise2RefineMatrix(makeBoard());
    expect(matrix.cells.length).toBe(4);
    expect(matrix.recommendedCellId).toMatch(/^cell_[01]_[01]$/);
    expect(new Set(matrix.cells.map((c) => c.themeId)).size).toBe(4);
    expect(matrix.cells[0].styleChips.length).toBeGreaterThanOrEqual(4);

    const zoomed = zoomAroundMatrixCell(matrix.cells[1], 'palette');
    expect(zoomed.anchorMode).toBe('palette');
    expect(zoomed.cells.every((c) => c.themeId === 'anchored-palette')).toBe(true);
  });

  it('executes all 4 newly registered frontier studio tools end-to-end against Zustand store', async () => {
    const themeRes = await executeStudioTool('apply_theme_switch', { themeId: 'swiss-bone' });
    expect(themeRes.success).toBe(true);
    expect(useStore.getState().artboards[0].backgroundColor).toBe('#F5F1E8');

    const attnRes = await executeStudioTool('audit_and_boost_attention', { autoBoost: false });
    expect(attnRes.success).toBe(true);
    expect(attnRes.summary).toContain('1.7s Attention Audit');

    const reframeRes = await executeStudioTool('intelligent_reframe_artboard', {
      preset: '9:16',
      addAsNewArtboard: true,
    });
    expect(reframeRes.success).toBe(true);
    expect(useStore.getState().artboards.length).toBe(2);
    expect(useStore.getState().artboards[1].height).toBe(1920);

    const matrixRes = await executeStudioTool('explore_2d_taste_matrix', {
      anchorMode: 'none',
      stageOnCanvas: true,
    });
    expect(matrixRes.success).toBe(true);
    expect(useStore.getState().artboards.length).toBe(6);
  });
});
