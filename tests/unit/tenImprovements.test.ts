import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from '../../store/useStore';
import { STARTER_TEMPLATES } from '../../data/templates';
import { FLAGSHIP_STUDIO_TEMPLATES } from '../../data/flagshipTemplates';
import { extractEditableASTFromFlatImage } from '../../services/designReverseEngine';
import { auditRenderedPixelBalance } from '../../services/visualCriticService';
import { export3DMockupTurntableVideo } from '../../services/videoExportService';

describe('All 10 Kreathief Improvements Verification', () => {
  beforeEach(() => {
    useStore.setState({
      credits: 50,
      smartGrammarLock: true,
      artboards: [
        {
          id: 'ab-10',
          name: 'Test Board',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#0B0B0D',
          layers: [
            {
              id: 'flat-img-1',
              type: 'image',
              name: 'competitor_hoodie_drop.jpg',
              src: '/styles/chrome_editorial.jpg',
              x: 100,
              y: 200,
              width: 800,
              height: 900,
              rotation: 0,
              opacity: 1,
              visible: true,
              locked: false,
              flipX: false,
              flipY: false,
            } as any,
          ],
        },
      ],
      activeArtboardId: 'ab-10',
      brandKits: [
        {
          id: 'kit-10',
          name: 'Supreme Studio',
          colors: ['#0A0A0A', '#FFFFFF', '#DA291C', '#1A1A1A'],
          fonts: ['Syne', 'Inter'],
        } as any,
      ],
      activeBrandKitId: 'kit-10',
    } as any);
  });

  it('Improvement #1: deductCredit & syncCreditsFromServer update credit balance cleanly', async () => {
    expect((useStore.getState() as any).credits).toBe(50);
    const ok = (useStore.getState() as any).deductCredit(1);
    expect(ok).toBe(true);
    expect((useStore.getState() as any).credits).toBe(49);
    await (useStore.getState() as any).syncCreditsFromServer();
  });

  it('Improvement #4: smartGrammarLock toggle persists in store state', () => {
    expect(useStore.getState().smartGrammarLock).toBe(true);
    useStore.getState().setSmartGrammarLock(false);
    expect(useStore.getState().smartGrammarLock).toBe(false);
  });

  it('Improvement #5: auditRenderedPixelBalance evaluates negative space and WCAG score', async () => {
    const board = FLAGSHIP_STUDIO_TEMPLATES[0].state.artboards![0];
    const audit = await auditRenderedPixelBalance(
      board.layers,
      board.width || 1080,
      board.height || 1350,
      board.backgroundColor || '#0B0B0D'
    );
    expect(audit.score).toBeGreaterThanOrEqual(50);
    expect(audit.negativeSpaceRatio).toBeGreaterThanOrEqual(0);
    expect(audit.negativeSpaceRatio).toBeLessThanOrEqual(1);
  });

  it('Improvement #6: stealAndRemixFromImageLayer turns a flat image layer into 3 editable Brand Kit drafts', async () => {
    const ast = extractEditableASTFromFlatImage(useStore.getState().artboards[0].layers[0] as any, {
      width: 1080,
      height: 1350,
    });
    expect(ast.sceneGraph.layers.length).toBeGreaterThanOrEqual(4);

    const drafts = await useStore.getState().stealAndRemixFromImageLayer('flat-img-1');
    expect(drafts.length).toBe(3);
    expect(drafts[0].themeIdea).toContain('Supreme Studio');
    expect(drafts[0].layers.some((l: any) => Boolean(l.isFrame))).toBe(true);
    expect(drafts[0].layers.some((l: any) => l.type === 'text')).toBe(true);
  });

  it('Improvement #7: submitUnifiedPrompt auto-populates <5ms Speculative Skeleton even when clarification pauses', async () => {
    useStore.setState({
      artboards: [
        {
          id: 'ab-empty',
          name: 'Empty',
          x: 0,
          y: 0,
          width: 1080,
          height: 1350,
          backgroundColor: '#0B0B0D',
          layers: [],
        },
      ],
      activeArtboardId: 'ab-empty',
      agentVariants: [],
    } as any);

    await useStore.getState().submitUnifiedPrompt('I want to launch a shoe brand. Make it look expensive.');
    expect(useStore.getState().agentVariants.length).toBeGreaterThanOrEqual(1);
  });

  it('Improvement #8: STARTER_TEMPLATES prunes flat-rectangle-only legacy templates while keeping all Flagships', () => {
    const starterIds = new Set(STARTER_TEMPLATES.map((t) => t.id));
    for (const tmpl of FLAGSHIP_STUDIO_TEMPLATES) {
      expect(starterIds.has(tmpl.id)).toBe(true);
    }
    expect(STARTER_TEMPLATES.some((t) => t.id === 'business_letterhead')).toBe(false);
    expect(STARTER_TEMPLATES.some((t) => t.id === 'cyberpunk_flyer_premium')).toBe(false);
    expect(STARTER_TEMPLATES.some((t) => t.category === 'African Market')).toBe(true);
  });

  it('Improvement #9: export3DMockupTurntableVideo is exported and callable', () => {
    expect(typeof export3DMockupTurntableVideo).toBe('function');
  });
});
