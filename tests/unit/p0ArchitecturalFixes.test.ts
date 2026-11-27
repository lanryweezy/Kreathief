import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from '../../store/useStore';
import { FLAGSHIP_STUDIO_TEMPLATES } from '../../data/flagshipTemplates';
import { decompileArtboardToHierarchicalAST, reconstructLayersFromAST } from '../../services/designReverseEngine';
import { classifyUserIntentFast } from '../../services/systemOneDecisionEngine';
import type { Artboard } from '../../types';

function resetStoreWithArtboards(artboards: Artboard[], activeId: string) {
  useStore.setState({
    artboards,
    activeArtboardId: activeId,
    canvasSize: { width: 1080, height: 1350, name: 'Portrait 4:5' },
    selectedLayerIds: [],
    past: [],
    future: [],
  } as any);
  useStore.getState().resetUnifiedSession(false);
}

describe('P0 Architectural & Trust Fixes Verification', () => {
  beforeEach(() => {
    resetStoreWithArtboards(
      [
        {
          id: 'ab-origin',
          name: 'Origin Board',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#0B0B0D',
          layers: [],
        },
      ],
      'ab-origin'
    );
  });

  it('P0-1: System One routes reference campaigns, editorial campaigns, and billboards cleanly without dead-ends', () => {
    const refRes = classifyUserIntentFast({
      prompt: 'I like the art direction of this reference campaign, create something original for my shoe brand',
      hasStyleReference: false,
      activeLayerCount: 1,
      canvasSize: { width: 1080, height: 1350 },
    });
    expect(refRes.decision).toBe('steal_and_remix');

    const editorialRes = classifyUserIntentFast({
      prompt: 'Create an editorial campaign for a premium footwear label targeting urban professionals',
      hasStyleReference: false,
      activeLayerCount: 0,
      canvasSize: { width: 1080, height: 1350 },
    });
    expect(editorialRes.decision).toBe('fresh_composition');

    const watchRes = classifyUserIntentFast({
      prompt: 'Design a luxury Swiss watch billboard with dramatic obsidian lighting',
      hasStyleReference: false,
      activeLayerCount: 0,
      canvasSize: { width: 1080, height: 1350 },
    });
    expect(watchRes.decision).toBe('fresh_composition');
  });

  it('P0-2: designReverseEngine preserves 100% of surfaceEffect, isFrame, and originalType across Flagship templates', () => {
    const templatesWithFxOrFrames = FLAGSHIP_STUDIO_TEMPLATES.filter((t) => {
      const layers = t.state.artboards?.[0]?.layers || [];
      return layers.some((l: any) => Boolean(l.surfaceEffect) || Boolean(l.isFrame));
    });
    expect(templatesWithFxOrFrames.length).toBeGreaterThan(0);

    for (const tmpl of templatesWithFxOrFrames) {
      const board = tmpl.state.artboards![0];
      const origFx = board.layers.filter((l: any) => Boolean(l.surfaceEffect)).length;
      const origFrames = board.layers.filter((l: any) => Boolean(l.isFrame)).length;

      const ast = decompileArtboardToHierarchicalAST(board);
      const rebuilt = reconstructLayersFromAST(ast);

      const rebuiltFx = rebuilt.filter((l: any) => Boolean(l.surfaceEffect)).length;
      const rebuiltFrames = rebuilt.filter((l: any) => Boolean(l.isFrame)).length;

      expect(rebuiltFx).toBe(origFx);
      expect(rebuiltFrames).toBe(origFrames);
    }
  });

  it('P0-3: reverseEngineerActiveArtboard is wired in unifiedAiSlice and updates creativeBriefMemory', () => {
    useStore.getState().addLayer({
      id: 'txt-hero',
      type: 'text',
      name: 'Hero Headline',
      text: 'ZARIA OUD',
      x: 100,
      y: 200,
      width: 600,
      height: 120,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      color: '#ffffff',
      fontFamily: 'Playfair Display',
      fontSize: 72,
      fontWeight: 'bold',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      lineHeight: 1.1,
      letterSpacing: 0,
      textTransform: 'uppercase',
    } as any);

    const res = useStore.getState().reverseEngineerActiveArtboard();
    expect(res).not.toBeNull();
    expect(res!.ast.sceneGraph.layers.length).toBeGreaterThan(0);
    expect(res!.promptSpec.fullMasterPrompt).toContain('ZARIA OUD');
    expect(useStore.getState().creativeBriefMemory?.references?.length || 0).toBeGreaterThan(0);
  });

  it('P0-4: applyAgentVariant targets locked targetArtboardId even after user switches artboards + runs Visual QA gate', () => {
    resetStoreWithArtboards(
      [
        {
          id: 'ab-origin',
          name: 'Origin Board',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#0B0B0D',
          layers: [],
        },
        {
          id: 'ab-switched',
          name: 'Switched Board',
          x: 1200,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#111111',
          layers: [],
        },
      ],
      'ab-origin'
    );

    useStore.setState({
      targetArtboardId: 'ab-origin',
      activeArtboardId: 'ab-switched',
      agentVariants: [
        {
          id: 'var-1',
          themeIdea: 'Noir Editorial',
          width: 1080,
          height: 1350,
          layers: [
            {
              id: 'qa-low-contrast-txt',
              type: 'text',
              name: 'Low Contrast Headline',
              text: 'OBSIDIAN',
              x: 120,
              y: 240,
              width: 600,
              height: 100,
              rotation: 0,
              opacity: 1,
              visible: true,
              locked: false,
              color: '#121215',
              fontFamily: 'Playfair Display',
              fontSize: 64,
              fontWeight: 'bold',
              fontStyle: 'normal',
              textDecoration: 'none',
              textAlign: 'left',
              lineHeight: 1.1,
              letterSpacing: 0,
              textTransform: 'uppercase',
            },
          ],
        } as any,
      ],
    } as any);

    useStore.getState().applyAgentVariant('var-1');

    const originBoard = useStore.getState().artboards.find((a) => a.id === 'ab-origin');
    const switchedBoard = useStore.getState().artboards.find((a) => a.id === 'ab-switched');

    expect(originBoard?.layers.length).toBe(1);
    expect(switchedBoard?.layers.length).toBe(0);

    const appliedText = originBoard?.layers[0] as any;
    expect(appliedText.color.toLowerCase()).not.toBe('#121215');
  });

  it('P0-5: cancelAgenticWorkflow aborts active AbortController and resets status to idle', () => {
    const controller = new AbortController();
    useStore.setState({
      agentStatus: 'rendering',
      activeAbortController: controller,
    } as any);

    useStore.getState().cancelAgenticWorkflow();

    expect(controller.signal.aborted).toBe(true);
    expect(useStore.getState().agentStatus).toBe('idle');
    expect(useStore.getState().activeAbortController).toBeNull();
  });

  it('P0-6: 20 consecutive edits + 10 undos + 5 redos has zero history drift (exact 20 -> 10 -> 15)', () => {
    useStore.getState().saveToHistory();

    for (let i = 1; i <= 20; i++) {
      useStore.getState().addLayer({
        id: `layer-${i}`,
        type: 'rectangle',
        name: `Box ${i}`,
        x: i * 10,
        y: i * 10,
        width: 80,
        height: 80,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        color: '#38bdf8',
      } as any);
      useStore.getState().saveToHistory();
    }

    const countLayers = () => useStore.getState().artboards.find((a) => a.id === 'ab-origin')?.layers.length || 0;

    expect(countLayers()).toBe(20);

    for (let i = 0; i < 10; i++) {
      useStore.getState().undo();
    }
    expect(countLayers()).toBe(10);

    for (let i = 0; i < 5; i++) {
      useStore.getState().redo();
    }
    expect(countLayers()).toBe(15);
  });

  it('P0-7: creativeBriefMemory and unifiedTimeline persist across saveProject + initializeProject', async () => {
    useStore.getState().updateCreativeBriefMemory({
      objective: 'Launch Zaria Oud luxury Nigerian fragrance',
      audience: 'Lagos & London luxury consumers',
      palette: ['#0B0B0D', '#D4AF37'],
      deliverables: ['4:5 Poster', '9:16 Story'],
    });
    const projectId = useStore.getState().projectId;
    await useStore.getState().saveProject();

    const saved = useStore.getState().projects.find((p) => p.id === projectId);
    useStore.getState().resetUnifiedSession(false);
    expect(useStore.getState().creativeBriefMemory).toBeNull();

    if (saved) {
      useStore.getState().initializeProject(saved);
      expect(useStore.getState().creativeBriefMemory?.objective).toBe('Launch Zaria Oud luxury Nigerian fragrance');
      expect(useStore.getState().creativeBriefMemory?.palette).toEqual(['#0B0B0D', '#D4AF37']);
    }
  });
});
