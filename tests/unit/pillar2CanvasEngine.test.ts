import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../store/useStore';
import { formatFontVariationSettings, getVariableFontAxisSpecs } from '../../services/FontLoader';
import { computeDistanceGuides, getUnionBoundingBox } from '../../utils/distanceGuides';
import { auditArtboardCmykGamut, buildCmykSafeLayerPatches } from '../../utils/cmykSoftProof';
import type { Artboard, ShapeLayer, TextLayer } from '../../types';

function makeRect(overrides: Partial<ShapeLayer> = {}): ShapeLayer {
  return {
    id: 'shape-1',
    type: 'rectangle',
    name: 'Box',
    x: 100,
    y: 200,
    width: 200,
    height: 180,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    color: '#445566',
    cornerRadius: 0,
    ...overrides,
  };
}

function makeText(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    id: 'text-1',
    type: 'text',
    name: 'Headline',
    text: 'Studio Preview',
    x: 80,
    y: 80,
    width: 400,
    height: 60,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontFamily: 'Inter',
    fontSize: 48,
    fontWeight: '700',
    fontStyle: 'normal',
    textAlign: 'left',
    letterSpacing: 0,
    color: '#111827',
    ...overrides,
  };
}

function resetStoreWithSingleArtboard(layers: Array<ShapeLayer | TextLayer> = []) {
  const initialBoard: Artboard = {
    id: 'ab-1',
    name: 'Page 1',
    x: 0,
    y: 0,
    width: 1080,
    height: 1080,
    backgroundColor: '#ffffff',
    layers,
  };
  useStore.setState({
    artboards: [initialBoard],
    activeArtboardId: 'ab-1',
    selectedLayerIds: [],
    past: [],
    future: [],
    canvasBackgroundColor: '#ffffff',
    maskCropLayerId: null,
    cmykSoftProof: false,
  } as any);
}

describe('Pillar 2 Core Canvas & Pro Design Engine', () => {
  beforeEach(() => {
    resetStoreWithSingleArtboard([]);
  });

  describe('Multi-Page / Multi-Artboard Infinite Workspace', () => {
    it('duplicateArtboard remaps layer IDs, groupId, and maskLayerId and aligns side-by-side', () => {
      const maskRect = makeRect({ id: 'mask-1', name: 'Mask Shape' });
      const groupBox = makeRect({ id: 'grp-1', type: 'group', isGroup: true, name: 'Card Group' });
      const maskedText = makeText({
        id: 'txt-1',
        groupId: 'grp-1',
        maskLayerId: 'mask-1',
      });
      resetStoreWithSingleArtboard([groupBox, maskRect, maskedText]);

      useStore.getState().duplicateArtboard('ab-1');

      const { artboards, activeArtboardId } = useStore.getState();
      expect(artboards).toHaveLength(2);
      expect(artboards[0].x).toBe(0);
      expect(artboards[1].x).toBe(1080 + 96);
      expect(artboards[1].y).toBe(0);
      expect(activeArtboardId).toBe(artboards[1].id);
      expect(artboards[1].name).toBe('Page 1 Copy');

      const clonedGroup = artboards[1].layers[0];
      const clonedMask = artboards[1].layers[1];
      const clonedText = artboards[1].layers[2];

      expect(clonedGroup.id).not.toBe('grp-1');
      expect(clonedMask.id).not.toBe('mask-1');
      expect(clonedText.id).not.toBe('txt-1');
      expect(clonedText.groupId).toBe(clonedGroup.id);
      expect(clonedText.maskLayerId).toBe(clonedMask.id);
    });

    it('createArtboardPack creates 5-slide IG carousel, 5-slide pitch deck, and 6-format campaign packs', () => {
      useStore.getState().createArtboardPack('ig-carousel');
      let boards = useStore.getState().artboards;
      expect(boards).toHaveLength(6);
      expect(boards.slice(1).every((b) => b.width === 1080 && b.height === 1350)).toBe(true);
      expect(boards[2].x).toBe(boards[1].x + 1080 + 80);

      resetStoreWithSingleArtboard([]);
      useStore.getState().createArtboardPack('pitch-deck');
      boards = useStore.getState().artboards;
      expect(boards).toHaveLength(6);
      expect(boards.slice(1).every((b) => b.width === 1920 && b.height === 1080)).toBe(true);

      resetStoreWithSingleArtboard([makeText({ id: 'hero-title', text: 'Autumn Launch' })]);
      useStore.getState().createArtboardPack('campaign-6');
      boards = useStore.getState().artboards;
      expect(boards).toHaveLength(7);
      const campaignBoards = boards.slice(1);
      expect(campaignBoards.map((b) => `${b.width}x${b.height}`)).toEqual([
        '1080x1080',
        '1080x1920',
        '1080x1350',
        '1280x720',
        '1200x1200',
        '1200x675',
      ]);
      expect(campaignBoards.every((b) => b.layers.length > 0)).toBe(true);
      expect(campaignBoards[0].layers[0].id).not.toBe('hero-title');
    });

    it('arrangeArtboardsSideBySide lays out all pages with custom horizontal gap at y=0', () => {
      useStore.setState({
        artboards: [
          { id: 'a1', name: 'A1', x: 500, y: 200, width: 800, height: 600, layers: [] },
          { id: 'a2', name: 'A2', x: 100, y: 900, width: 1080, height: 1080, layers: [] },
        ],
      } as any);

      useStore.getState().arrangeArtboardsSideBySide(120);
      const arranged = useStore.getState().artboards;
      expect(arranged[0]).toMatchObject({ x: 0, y: 0 });
      expect(arranged[1]).toMatchObject({ x: 920, y: 0 });
    });
  });

  describe('Live Variable Font Axes', () => {
    it('reports native axes for variable fonts and formats font-variation-settings CSV', () => {
      const robotoSpecs = getVariableFontAxisSpecs('Roboto Flex');
      expect(robotoSpecs.map((s) => s.tag)).toEqual(['wght', 'wdth', 'opsz', 'slnt']);
      expect(robotoSpecs.every((s) => s.nativeSupported)).toBe(true);

      const interSpecs = getVariableFontAxisSpecs('Inter, sans-serif');
      const interMap = new Map(interSpecs.map((s) => [s.tag, s.nativeSupported]));
      expect(interMap.get('wght')).toBe(true);
      expect(interMap.get('opsz')).toBe(true);
      expect(interMap.get('wdth')).toBe(false);
      expect(interMap.get('slnt')).toBe(false);

      const fallbackSpecs = getVariableFontAxisSpecs('UnknownDisplayFont');
      expect(fallbackSpecs.find((s) => s.tag === 'wght')?.nativeSupported).toBe(true);
      expect(fallbackSpecs.find((s) => s.tag === 'wdth')?.nativeSupported).toBe(false);

      expect(formatFontVariationSettings(undefined)).toBeUndefined();
      expect(formatFontVariationSettings({})).toBeUndefined();
      expect(formatFontVariationSettings({ wght: 650, wdth: 110, slnt: -6 })).toBe('"wght" 650, "wdth" 110, "slnt" -6');
    });
  });

  describe('Interactive Pixel-Distance Smart Guides', () => {
    it('computes union bounding box and artboard/sibling distance guides accurately', () => {
      expect(getUnionBoundingBox([])).toBeNull();
      const box = getUnionBoundingBox([
        { x: 100, y: 120, width: 80, height: 40 },
        { x: 220, y: 80, width: 100, height: 150 },
      ]);
      expect(box).toEqual({ x: 100, y: 80, width: 220, height: 150 });

      const selected = makeRect({ id: 'sel', x: 100, y: 200, width: 200, height: 180 });
      const sibling = makeRect({ id: 'sib', x: 348, y: 220, width: 120, height: 120 });

      const guides = computeDistanceGuides(
        { x: selected.x, y: selected.y, width: selected.width, height: selected.height },
        null,
        { width: 1080, height: 1080 },
        [selected, sibling],
        ['sel']
      );

      const byId = new Map(guides.map((g) => [g.id, g]));
      expect(byId.get('dist-left')).toMatchObject({ distance: 100, kind: 'artboard' });
      expect(byId.get('dist-right')).toMatchObject({ distance: 48, kind: 'layer' });
      expect(byId.get('dist-top')).toMatchObject({ distance: 200, kind: 'artboard' });
      expect(byId.get('dist-bottom')).toMatchObject({ distance: 700, kind: 'artboard' });

      const hoverGuides = computeDistanceGuides(
        { x: selected.x, y: selected.y, width: selected.width, height: selected.height },
        { x: sibling.x, y: sibling.y, width: sibling.width, height: sibling.height },
        { width: 1080, height: 1080 },
        [selected, sibling],
        ['sel']
      );
      expect(hoverGuides.find((g) => g.id === 'hover-h-right')).toMatchObject({ distance: 48, kind: 'layer' });

      const nestedGuides = computeDistanceGuides(
        { x: 120, y: 140, width: 100, height: 100 },
        { x: 100, y: 100, width: 200, height: 200 },
        { width: 1080, height: 1080 }
      );
      expect(nestedGuides.find((g) => g.id === 'hover-h-inset-left')?.distance).toBe(20);
      expect(nestedGuides.find((g) => g.id === 'hover-h-inset-right')?.distance).toBe(80);
    });
  });

  describe('CMYK Soft-Proofing Audit & UI Toggles', () => {
    it('flags neon RGB layers/strokes and generates printable CMYK-safe patches', () => {
      const neonShape = makeRect({
        id: 'neon-box',
        color: '#00ffff',
        stroke: { width: 4, color: '#ff00ff', style: 'solid' } as any,
      });
      const neonText = makeText({
        id: 'neon-txt',
        color: '#00ff00',
      });
      const safeShape = makeRect({
        id: 'safe-box',
        color: '#445566',
      });

      const board: Artboard = {
        id: 'ab-cmyk',
        name: 'Print Flyer',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        backgroundColor: '#ffffff',
        layers: [neonShape, neonText, safeShape],
      };

      const report = auditArtboardCmykGamut(board, '#ffffff');
      expect(report.outOfGamutLayerIds).toContain('neon-box');
      expect(report.outOfGamutLayerIds).toContain('neon-txt');
      expect(report.outOfGamutLayerIds).not.toContain('safe-box');
      expect(report.criticalCount + report.warningCount).toBe(report.findings.length);

      const patches = buildCmykSafeLayerPatches(report, board.layers);
      expect(patches).toHaveLength(2);

      resetStoreWithSingleArtboard(board.layers);
      useStore.getState().applyLayerPatches(patches);
      const updatedBoard = useStore.getState().artboards[0];
      const postReport = auditArtboardCmykGamut(updatedBoard, '#ffffff');
      expect(postReport.findings).toHaveLength(0);
    });

    it('toggles maskCropLayerId and cmykSoftProof in the UI store', () => {
      expect(useStore.getState().maskCropLayerId).toBeNull();
      expect(useStore.getState().cmykSoftProof).toBe(false);

      useStore.getState().setMaskCropLayerId('shape-99');
      useStore.getState().setCmykSoftProof(true);

      expect(useStore.getState().maskCropLayerId).toBe('shape-99');
      expect(useStore.getState().cmykSoftProof).toBe(true);
    });
  });
});
