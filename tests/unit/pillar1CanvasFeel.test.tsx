import { describe, expect, it, beforeEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { SnappingOracle } from '../../utils/snappingOracle';
import { computeTidyUpPositions } from '../../utils/tidyUpLayout';
import {
  buildPasteStylePatch,
  clearCopiedLayerStyle,
  copyLayerStyle,
  getCopiedLayerStyle,
} from '../../utils/styleClipboard';
import { buildCurvedTextGeometry, resolveCurvedTextMode } from '../../utils/curvedTextPath';
import { computeArtboardFingerprint } from '../../utils/checkpointThumbnail';
import { LayersPanel } from '../../components/panels/LayersPanel';
import { ContextMenu } from '../../components/ContextMenu';
import { FontPicker, SMART_FONT_PAIRINGS } from '../../components/FontPicker';
import { QuickTextEffects } from '../../components/toolbar/QuickTextEffects';
import {
  deleteLocalRestorePoint,
  readLocalRestorePoints,
  saveLocalRestorePoint,
} from '../../components/header/SaveStatusAndHistoryMenu';
import { useStore } from '../../store/useStore';
import type { Artboard, ImageLayer, ShapeLayer, TextLayer } from '../../types';

const makeSquare = (id: string, x: number, y: number, extra: Partial<ShapeLayer> = {}): ShapeLayer => ({
  id,
  type: 'rectangle',
  name: `Square ${id}`,
  x,
  y,
  width: 200,
  height: 200,
  color: '#FFFFFF',
  cornerRadius: 0,
  opacity: 1,
  rotation: 0,
  locked: false,
  visible: true,
  ...extra,
});

const makeText = (id: string, text: string, x: number, y: number, extra: Partial<TextLayer> = {}): TextLayer => ({
  id,
  type: 'text',
  name: `Text ${id}`,
  text,
  x,
  y,
  width: 320,
  height: 70,
  fontFamily: 'Inter',
  fontSize: 48,
  fontWeight: '700',
  fontStyle: 'normal',
  textDecoration: 'none',
  color: '#FFFFFF',
  textAlign: 'left',
  letterSpacing: 0,
  lineHeight: 1.2,
  opacity: 1,
  rotation: 0,
  locked: false,
  visible: true,
  ...extra,
});

const makeImage = (id: string): ImageLayer => ({
  id,
  type: 'image',
  name: 'Hero Photo',
  src: 'data:image/png;base64,iVBORw0KGgo=',
  x: 100,
  y: 100,
  width: 300,
  height: 300,
  flipX: false,
  flipY: false,
  opacity: 1,
  rotation: 0,
  locked: false,
  visible: true,
});

const ARTBOARD: Artboard = {
  id: 'ab-p1',
  name: 'Main',
  x: 0,
  y: 0,
  width: 1080,
  height: 1080,
  backgroundColor: '#0A0A0C',
  layers: [],
};

describe('Pillar 1 — Core Canvas Feel & Production Hardening (Items 2-8)', () => {
  beforeEach(() => {
    SnappingOracle.invalidateCache();
    clearCopiedLayerStyle();
    localStorage.clear();
  });

  it('Item #2: magnetically snaps squares to artboard borders, centers, and locked layers without stale movingIds cache corruption', () => {
    const sqA = makeSquare('a', 4, 5, { locked: false });
    const sqB = makeSquare('b', 438, 439, { locked: false });
    const lockedBackdrop = makeSquare('bg', 80, 80, { width: 920, height: 920, locked: true });
    const allLayers = [lockedBackdrop, sqA, sqB];

    // Drag sqA near left/top artboard border (0, 0) -> snaps cleanly to 0, 0
    const snapBorder = SnappingOracle.calculateSnaps([sqA], allLayers, ARTBOARD, 6, 1);
    expect(snapBorder.x).toBe(0);
    expect(snapBorder.y).toBe(0);
    expect(snapBorder.lines.length).toBeGreaterThanOrEqual(2);

    // Immediately switch to dragging sqB near artboard center (centerX = 540 -> x = 440)
    // Must invalidate cache for new movingIds so sqB does NOT self-snap to 438!
    const snapCenter = SnappingOracle.calculateSnaps([sqB], allLayers, ARTBOARD, 6, 1);
    expect(snapCenter.x).toBe(440);
    expect(snapCenter.y).toBe(440);

    // Drag sqA near lockedBackdrop left edge (x = 80) -> snaps to locked visible layer!
    const sqANearLocked = { ...sqA, x: 77, y: 300 };
    const snapLocked = SnappingOracle.calculateSnaps([sqANearLocked], allLayers, ARTBOARD, 6, 1);
    expect(snapLocked.x).toBe(80);
  });

  it('Item #3: 1-click Tidy Up evenly spaces uneven rows, columns, and 2D grids', () => {
    const rowLayers = [
      makeSquare('r1', 100, 200, { width: 100, height: 100 }),
      makeSquare('r2', 215, 218, { width: 100, height: 100 }),
      makeSquare('r3', 390, 190, { width: 100, height: 100 }),
    ];
    const rowPlan = computeTidyUpPositions(rowLayers, 24);
    expect(rowPlan?.mode).toBe('row');
    expect(rowPlan?.updates.r1.y).toBe(rowPlan?.updates.r2.y);
    expect(rowPlan?.updates.r2.y).toBe(rowPlan?.updates.r3.y);
    const gap1 = (rowPlan!.updates.r2.x as number) - ((rowPlan!.updates.r1.x as number) + 100);
    const gap2 = (rowPlan!.updates.r3.x as number) - ((rowPlan!.updates.r2.x as number) + 100);
    expect(gap1).toBe(gap2);

    // 4 scattered items in 2D space tidy into a crisp 2x2 grid
    const gridLayers = [
      makeSquare('g1', 0, 0, { width: 100, height: 100 }),
      makeSquare('g2', 220, 15, { width: 100, height: 100 }),
      makeSquare('g3', 10, 240, { width: 100, height: 100 }),
      makeSquare('g4', 250, 260, { width: 100, height: 100 }),
    ];
    const gridPlan = computeTidyUpPositions(gridLayers, 20);
    expect(gridPlan?.mode).toBe('grid');
    expect(gridPlan?.updates.g1.y).toBe(gridPlan?.updates.g2.y);
    expect(gridPlan?.updates.g3.y).toBe(gridPlan?.updates.g4.y);
    expect(gridPlan?.updates.g1.x).toBe(gridPlan?.updates.g3.x);
  });

  it('Item #4: LayersPanel filters by Text/Image/Vector, shows group nesting guides, and supports inline double-click rename', () => {
    const grp = makeSquare('grp1', 0, 0, { name: 'Hero Group', isGroup: true, isExpanded: true });
    const txt = makeText('t1', 'MAIN HEADLINE', 40, 40, { name: 'Headline', groupId: 'grp1' });
    const img = makeImage('img1');
    const shp = makeSquare('s1', 200, 200, { name: 'Badge Rect' });

    useStore.setState({
      artboards: [{ ...ARTBOARD, layers: [grp, txt, img, shp] }],
      activeArtboardId: ARTBOARD.id,
      selectedLayerIds: [],
    });

    render(<LayersPanel />);

    // Type filter pills work accurately
    expect(screen.getAllByTestId('layer-item')).toHaveLength(4);
    expect(screen.getAllByTestId('layer-nesting-guide')).toHaveLength(1);

    fireEvent.click(screen.getByTestId('layer-filter-text'));
    expect(screen.getAllByTestId('layer-item')).toHaveLength(1);
    expect(screen.getByText('Headline')).toBeTruthy();

    fireEvent.click(screen.getByTestId('layer-filter-image'));
    expect(screen.getAllByTestId('layer-item')).toHaveLength(1);
    expect(screen.getByText('Hero Photo')).toBeTruthy();

    fireEvent.click(screen.getByTestId('layer-filter-all'));
    // Double-click inline rename updates store cleanly
    fireEvent.doubleClick(screen.getByText('Badge Rect'));
    const input = screen.getByTestId('layer-inline-rename-input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Renamed Card' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const updated = useStore.getState().artboards[0].layers.find((l) => l.id === 's1');
    expect(updated?.name).toBe('Renamed Card');
  });

  it('Item #5: ContextMenu supports Copy Style, Paste Style, Mask with Shape, and Ask AI to Edit This Layer', () => {
    const srcText = makeText('t-src', 'GOLD', 0, 0, {
      fontFamily: 'Playfair Display',
      fontSize: 72,
      color: '#D4AF37',
    });
    const dstText = makeText('t-dst', 'PLAIN', 0, 100);
    const img = makeImage('img-ctx');

    // Pure style copy/paste test
    copyLayerStyle(srcText);
    expect(getCopiedLayerStyle()?.fontFamily).toBe('Playfair Display');
    const patch = buildPasteStylePatch(dstText, getCopiedLayerStyle()) as Partial<TextLayer>;
    expect(patch.fontFamily).toBe('Playfair Display');
    expect(patch.color).toBe('#D4AF37');
    expect(patch.fontSize).toBe(72);

    // ContextMenu UI actions test
    useStore.setState({
      artboards: [{ ...ARTBOARD, layers: [srcText, dstText, img] }],
      activeArtboardId: ARTBOARD.id,
      selectedLayerIds: [img.id],
    });

    const onOpenAiSpy = vi.fn();
    window.addEventListener('open-quick-ai-bar', onOpenAiSpy);
    const onClose = vi.fn();
    render(<ContextMenu x={120} y={120} layerId={img.id} onClose={onClose} />);

    expect(screen.getByTestId('ctx-copy-style')).toBeTruthy();
    expect(screen.getByTestId('ctx-paste-style')).toBeTruthy();
    expect(screen.getByTestId('ctx-mask-with-shape')).toBeTruthy();

    fireEvent.click(screen.getByTestId('ctx-ask-ai-layer'));
    expect(onOpenAiSpy).toHaveBeenCalledTimes(1);
    window.removeEventListener('open-quick-ai-bar', onOpenAiSpy);
  });

  it('Item #6: FontPicker provides live hover preview and curated Smart Font Pairings', () => {
    const onHover = vi.fn();
    const onApplyPairing = vi.fn();
    const onSelect = vi.fn();
    const onClose = vi.fn();

    render(
      <FontPicker
        currentFont="Inter"
        onSelectFont={onSelect}
        onApplyPairing={onApplyPairing}
        onHoverFont={onHover}
        onClose={onClose}
        search=""
        setSearch={() => {}}
      />
    );

    fireEvent.click(screen.getByTestId('font-picker-tab-pairings'));
    expect(screen.getByTestId('smart-font-pairings-list')).toBeTruthy();
    expect(SMART_FONT_PAIRINGS.length).toBeGreaterThanOrEqual(8);

    const streetwearCard = screen.getByTestId('font-pairing-bold-streetwear');
    fireEvent.mouseEnter(streetwearCard);
    expect(onHover).toHaveBeenCalledWith('Syne');

    fireEvent.click(streetwearCard);
    expect(onApplyPairing).toHaveBeenCalledWith(expect.objectContaining({ heading: 'Syne', body: 'Space Grotesk' }));
  });

  it('Item #7: Curved Text engine generates Arch, Circular Seal, and Wave paths and exposes QuickTextEffects controls', () => {
    expect(resolveCurvedTextMode({ curve: 40 })).toBe('arc');
    expect(resolveCurvedTextMode({ warpStyle: 'circle', curve: 60 })).toBe('circle');
    expect(resolveCurvedTextMode({ warpStyle: 'wave', curve: 30 })).toBe('wave');
    expect(resolveCurvedTextMode({ warpStyle: 'none', curve: 0 })).toBeNull();

    const arch = buildCurvedTextGeometry({ width: 400, fontSize: 48, mode: 'arc', curve: 50 });
    expect(arch.pathD).toContain('Q ');

    const circle = buildCurvedTextGeometry({ width: 400, fontSize: 48, mode: 'circle', curve: 60 });
    expect(circle.pathD).toContain('A ');

    const onUpdate = vi.fn();
    const txt = makeText('t-curve', 'STREET HEART', 100, 100);
    render(<QuickTextEffects layer={txt} onUpdateLayer={onUpdate} />);

    fireEvent.click(screen.getByRole('button', { name: 'Text Effects' }));
    fireEvent.click(screen.getByTestId('quick-tab-adjust'));
    expect(screen.getByTestId('quick-curve-controls')).toBeTruthy();

    fireEvent.click(screen.getByTestId('quick-warp-circle'));
    expect(onUpdate).toHaveBeenCalledWith('t-curve', expect.objectContaining({ warpStyle: 'circle', curve: 60 }));
  });

  it('Item #8: Crash-proof local auto-save persists checkpoints with layer count, fingerprint dedupe, and deletion', () => {
    const board: Artboard = { ...ARTBOARD, layers: [makeSquare('c1', 20, 20), makeText('c2', 'HELLO', 40, 40)] };
    const fp1 = computeArtboardFingerprint([board]);
    const fp2 = computeArtboardFingerprint([{ ...board, layers: [makeSquare('c1', 80, 20)] }]);
    expect(fp1).not.toBe(fp2);

    const saved = saveLocalRestorePoint(
      'proj-p1',
      {
        artboards: [board],
        activeArtboardId: board.id,
        canvasBackgroundColor: '#0A0A0C',
        canvasFilters: {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          sepia: 0,
          grayscale: 0,
          blur: 0,
          hueRotate: 0,
          vignette: 0,
          opacity: 1,
        },
        canvasSize: { width: 1080, height: 1080, name: 'Instagram Post' },
      },
      'Auto-Save',
      'autosave'
    );

    expect(saved.source).toBe('autosave');
    expect(saved.layerCount).toBe(2);
    expect(readLocalRestorePoints('proj-p1')).toHaveLength(1);

    deleteLocalRestorePoint('proj-p1', saved.id);
    expect(readLocalRestorePoints('proj-p1')).toHaveLength(0);
  });
});
