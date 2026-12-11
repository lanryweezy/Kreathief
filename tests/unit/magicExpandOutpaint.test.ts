import { describe, it, expect, vi, beforeEach } from 'vitest';
import { computeOutpaintPlan, buildOutpaintPrompt, type ExpandAspectPreset } from '../../utils/outpaintGeometry';
import { AI_CREDIT_COSTS, formatCreditCost } from '../../config/creditCosts';
import { useStore } from '../../store/useStore';
import { aiModelsService } from '../../services/aiModelsService';

describe('AI Magic Expand (Outpainting 2.0)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('registers magicExpand credit cost consistently', () => {
    expect(AI_CREDIT_COSTS.magicExpand).toBe(1);
    expect(formatCreditCost(AI_CREDIT_COSTS.magicExpand)).toBe('1 cr');
  });

  it('computes non-shrinking aspect ratio dimensions across all presets', () => {
    const presets: ExpandAspectPreset[] = ['artboard', '16:9', '9:16', '4:5', '1:1', '3:2', '21:9', 'auto'];

    for (const preset of presets) {
      const plan = computeOutpaintPlan({
        layerX: 140,
        layerY: 140,
        layerW: 500,
        layerH: 500,
        artboardW: 1080,
        artboardH: 1350,
        preset,
        anchor: 'center',
      });

      expect(plan.targetW).toBeGreaterThanOrEqual(500);
      expect(plan.targetH).toBeGreaterThanOrEqual(500);
      expect(plan.drawnW).toBeLessThanOrEqual(plan.genW);
      expect(plan.drawnH).toBeLessThanOrEqual(plan.genH);
    }

    // 1:1 -> 16:9 expands width cleanly without shrinking height
    const landscape = computeOutpaintPlan({
      layerX: 100,
      layerY: 100,
      layerW: 540,
      layerH: 540,
      artboardW: 1080,
      artboardH: 1080,
      preset: '16:9',
      anchor: 'center',
    });
    expect(landscape.targetH).toBe(540);
    expect(landscape.targetW).toBe(960);
    expect(landscape.useCleanSourceForNb3).toBe(true);
    expect(landscape.nb3AspectRatio).toBe('16:9');

    // Same-ratio 1:1 on a 1:1 source triggers 1.25x zoom-out extension
    const zoomOut = computeOutpaintPlan({
      layerX: 100,
      layerY: 100,
      layerW: 400,
      layerH: 400,
      artboardW: 1080,
      artboardH: 1080,
      preset: '1:1',
      anchor: 'center',
    });
    expect(zoomOut.targetW).toBe(500);
    expect(zoomOut.targetH).toBe(500);
  });

  it('locks subject placement on Fill Artboard and computes directional anchors accurately', () => {
    // artboard preset preserves (120, 180) position in canvas
    const artboardPlan = computeOutpaintPlan({
      layerX: 120,
      layerY: 180,
      layerW: 400,
      layerH: 400,
      artboardW: 1080,
      artboardH: 1350,
      preset: 'artboard',
      anchor: 'center',
    });
    expect(artboardPlan.targetW).toBe(1080);
    expect(artboardPlan.targetH).toBe(1350);
    expect(artboardPlan.offsetX).toBe(120);
    expect(artboardPlan.offsetY).toBe(180);
    expect(artboardPlan.nextX).toBe(0);
    expect(artboardPlan.nextY).toBe(0);
    expect(artboardPlan.useCleanSourceForNb3).toBe(false);

    // left anchor pins original pixels at offsetX = 0 so only the right side expands
    const leftPlan = computeOutpaintPlan({
      layerX: 100,
      layerY: 200,
      layerW: 540,
      layerH: 540,
      artboardW: 1080,
      artboardH: 1080,
      preset: '16:9',
      anchor: 'left',
    });
    expect(leftPlan.offsetX).toBe(0);
    expect(leftPlan.nextX).toBe(100);
    expect(leftPlan.expansionDirections).toContain('right');
    expect(leftPlan.useCleanSourceForNb3).toBe(false);

    // right anchor pins original pixels on the right so only the left side expands
    const rightPlan = computeOutpaintPlan({
      layerX: 500,
      layerY: 200,
      layerW: 540,
      layerH: 540,
      artboardW: 1080,
      artboardH: 1080,
      preset: '16:9',
      anchor: 'right',
    });
    expect(rightPlan.offsetX).toBe(rightPlan.targetW - 540);
    expect(rightPlan.nextX).toBe(500 - (rightPlan.targetW - 540));
    expect(rightPlan.expansionDirections).toContain('left');

    // top & bottom anchors
    const topPlan = computeOutpaintPlan({
      layerX: 100,
      layerY: 100,
      layerW: 540,
      layerH: 540,
      artboardW: 1080,
      artboardH: 1920,
      preset: '9:16',
      anchor: 'top',
    });
    expect(topPlan.offsetY).toBe(0);
    expect(topPlan.expansionDirections).toContain('bottom');

    const bottomPlan = computeOutpaintPlan({
      layerX: 100,
      layerY: 100,
      layerW: 540,
      layerH: 540,
      artboardW: 1080,
      artboardH: 1920,
      preset: '9:16',
      anchor: 'bottom',
    });
    expect(bottomPlan.offsetY).toBe(bottomPlan.targetH - 540);
    expect(bottomPlan.expansionDirections).toContain('top');
  });

  it('builds border-aware outpaint prompts with user scene continuation hint', () => {
    const paddedPrompt = buildOutpaintPrompt({
      promptHint: 'Warm limestone wall and soft window shadows',
      expansionDirections: 'the right edge',
      hasDarkPadBorder: true,
    });
    expect(paddedPrompt).toContain('right edge');
    expect(paddedPrompt).toContain('#090a0f');
    expect(paddedPrompt).toContain('Warm limestone wall and soft window shadows');

    const cleanPrompt = buildOutpaintPrompt({
      expansionDirections: 'the left and right edges',
      hasDarkPadBorder: false,
    });
    expect(cleanPrompt).not.toContain('#090a0f');
    expect(cleanPrompt).toContain('left and right edges');
  });

  it('executes onMagicExpand in store, passing clean NB3 source when centered on standard ratio and updating bounds', async () => {
    vi.spyOn(aiModelsService, 'isConfigured').mockReturnValue(true);
    const editSpy = vi
      .spyOn(aiModelsService, 'editImageWithNB3')
      .mockResolvedValue('https://example.com/expanded-hero.png');

    useStore.setState({
      artboards: [
        {
          id: 'ab-expand',
          name: 'Main',
          x: 0,
          y: 0,
          width: 1080,
          height: 1080,
          backgroundColor: '#0A0A0C',
          layers: [
            {
              id: 'img-hero',
              type: 'image',
              name: 'Bottle Photo',
              src: 'https://example.com/bottle.png',
              x: 270,
              y: 270,
              width: 540,
              height: 540,
              rotation: 0,
              opacity: 1,
              locked: false,
              visible: true,
            } as any,
          ],
        },
      ],
      activeArtboardId: 'ab-expand',
    } as any);

    await useStore.getState().onMagicExpand('img-hero', '16:9', 'Marble studio table', 'center');

    expect(editSpy).toHaveBeenCalledTimes(1);
    expect(editSpy.mock.calls[0][0]).toBe('https://example.com/bottle.png');
    expect(editSpy.mock.calls[0][1]).toContain('Marble studio table');
    expect(editSpy.mock.calls[0][2]).toEqual({ aspectRatio: '16:9' });

    const updated = useStore
      .getState()
      .artboards.find((a) => a.id === 'ab-expand')!
      .layers.find((l) => l.id === 'img-hero') as any;

    expect(updated.src).toBe('https://example.com/expanded-hero.png');
    expect(updated.width).toBe(960);
    expect(updated.height).toBe(540);
    expect(updated.x).toBe(60);
    expect(updated.y).toBe(270);
    expect(updated.isProcessing).toBe(false);
  });
});
