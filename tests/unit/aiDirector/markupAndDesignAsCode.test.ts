import { describe, it, expect, beforeEach } from 'vitest';
import type { Artboard, TextLayer, ImageLayer } from '../../../types';
import { applyCanvasMarkupAnnotation } from '../../../services/aiDirector/canvasMarkupRefinement';
import { compileDesignAsCodeArtboard } from '../../../services/aiDirector/designAsCodeCompiler';
import { executeStudioTool, selectOpenRouterToolsForIntent } from '../../../services/studioToolRegistry';
import { useStore } from '../../../store/useStore';

function buildSampleArtboard(): Artboard {
  const headline: TextLayer = {
    id: 'hl_1',
    type: 'text',
    name: 'Headline',
    text: 'LAGOS FINTECH SUMMIT',
    x: 80,
    y: 120,
    width: 680,
    height: 110,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 64,
    fontFamily: 'Syne',
    fontWeight: '800',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#FFFFFF',
    letterSpacing: -1,
    lineHeight: 1.05,
    textTransform: 'uppercase',
  };

  const hero: ImageLayer = {
    id: 'hero_1',
    type: 'image',
    name: 'Hero Bottle',
    src: 'https://example.com/bottle.png',
    x: 640,
    y: 420,
    width: 340,
    height: 520,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    cornerRadius: 0,
  };

  const badge: TextLayer = {
    id: 'badge_1',
    type: 'text',
    name: 'Promo Badge',
    text: 'EARLY BIRD',
    x: 80,
    y: 300,
    width: 240,
    height: 44,
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    fontSize: 22,
    fontFamily: 'Inter',
    fontWeight: '700',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#CBD5E1',
    letterSpacing: 1,
    lineHeight: 1.2,
    textTransform: 'uppercase',
  };

  return {
    id: 'ab_markup_1',
    name: 'Test Flyer',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    backgroundColor: '#0A0D14',
    layers: [headline, hero, badge],
  };
}

describe('Direct Canvas Markup Refinement & DesignAsCode Compiler', () => {
  beforeEach(() => {
    const board = buildSampleArtboard();
    useStore.setState({
      artboards: [board],
      activeArtboardId: board.id,
      selectedLayerIds: [],
    });
  });

  it('executes deterministic arrow move, circle scale + gold recolor, and box delete at $0', () => {
    const board = buildSampleArtboard();

    // 1. Arrow move ("move here") from Headline to y=560
    const moved = applyCanvasMarkupAnnotation(board, {
      id: 'm_move',
      kind: 'arrow',
      x: 200,
      y: 160,
      toX: 480,
      toY: 620,
      note: 'move here',
    });
    expect(moved.mode).toBe('deterministic');
    expect(moved.applied).toBe(true);
    expect(moved.targetLayerIds).toContain('hl_1');
    const movedHeadline = moved.layers.find((l) => l.id === 'hl_1')!;
    expect(movedHeadline.y).toBeGreaterThan(450);

    // 2. Circle ("bigger gold") on Promo Badge
    const styled = applyCanvasMarkupAnnotation(board, {
      id: 'm_style',
      kind: 'circle',
      x: 200,
      y: 320,
      width: 260,
      height: 80,
      note: 'bigger gold',
    });
    expect(styled.mode).toBe('deterministic');
    expect(styled.applied).toBe(true);
    const updatedBadge = styled.layers.find((l) => l.id === 'badge_1') as TextLayer;
    expect(updatedBadge.fontSize).toBeGreaterThan(22);
    expect(updatedBadge.color).toBe('#D4AF37');

    // 3. Box ("delete") on Promo Badge
    const deleted = applyCanvasMarkupAnnotation(board, {
      id: 'm_del',
      kind: 'box',
      x: 70,
      y: 290,
      width: 260,
      height: 70,
      note: 'delete',
    });
    expect(deleted.mode).toBe('deterministic');
    expect(deleted.applied).toBe(true);
    expect(deleted.layers.find((l) => l.id === 'badge_1')).toBeUndefined();
  });

  it('produces an unambiguous region-anchored generative directive for visual swaps', () => {
    const board = buildSampleArtboard();
    const res = applyCanvasMarkupAnnotation(board, {
      id: 'm_gen',
      kind: 'circle',
      x: 810,
      y: 680,
      width: 320,
      height: 460,
      note: 'swap bottle for frosted crystal decanter',
    });
    expect(res.mode).toBe('generative-prompt');
    expect(res.applied).toBe(false);
    expect(res.generativeDirective).toBeDefined();
    expect(res.generativeDirective?.targetLayerId).toBe('hero_1');
    expect(res.generativeDirective?.regionPct.xPct).toBeGreaterThan(0.5);
    expect(res.generativeDirective?.prompt).toContain('frosted crystal decanter');
  });

  it('compiles structured menu, pricing, and KPI-grid artboards deterministically with clean editable layers', () => {
    const menu = compileDesignAsCodeArtboard({
      kind: 'menu',
      eyebrow: 'VICTORIA ISLAND FLAGSHIP',
      title: 'NIGHT MARKET MENU',
      subtitle: 'Wood-fired Lagos plates served from 7 PM',
      footer: 'RESERVATIONS: +234 800 555 0199',
      themeId: 'afro-luxury-noir',
      items: [
        {
          label: 'Smoky Party Jollof',
          detail: 'Charred plum tomato, grilled tiger prawns',
          value: 'N14,500',
          highlight: true,
        },
        { label: 'Suya Glazed Short Rib', detail: 'Yaji spice crust, pickled red onion', value: 'N22,000' },
        { label: 'Plantain Mille-Feuille', detail: 'Caramelized dodo, whipped coconut creme', value: 'N9,500' },
      ],
    });
    expect(menu.artboard.layers.length).toBeGreaterThanOrEqual(10);
    expect(menu.summary).toContain('menu');

    const kpi = compileDesignAsCodeArtboard({
      kind: 'kpi-grid',
      eyebrow: 'Q4 IMPACT REPORT',
      title: 'STUDIO VELOCITY',
      themeId: 'swiss-gallery',
      items: [
        { label: 'Campaigns Shipped', value: '14,200+', detail: 'Editable multi-ratio packs', highlight: true },
        { label: 'Export Render Time', value: '1.8s', detail: 'WebCodecs H.264 native' },
        { label: 'Contrast Pass Rate', value: '99.4%', detail: 'WCAG AA enforced' },
        { label: 'Zero-Credit Tools', value: '42', detail: 'Deterministic client engines' },
      ],
    });
    expect(kpi.artboard.layers.length).toBeGreaterThanOrEqual(12);
    expect(kpi.summary).toContain('kpi-grid');
  });

  it('executes both new native studio tools and routes all 6 frontier tools by user intent', async () => {
    const markupOutcome = await executeStudioTool('apply_canvas_markup_note', {
      kind: 'circle',
      x: 200,
      y: 320,
      width: 260,
      height: 80,
      note: 'make gold',
    });
    expect(markupOutcome.success).toBe(true);
    expect(markupOutcome.didMutate).toBe(true);
    const updatedBoard = useStore.getState().artboards[0];
    expect((updatedBoard.layers.find((l) => l.id === 'badge_1') as TextLayer).color).toBe('#D4AF37');

    const compileOutcome = await executeStudioTool('compile_structured_editorial_layout', {
      kind: 'pricing',
      title: 'AGENCY PLANS',
      items: [
        { label: 'Starter', detail: 'Solo creators', value: '$19/mo' },
        { label: 'Studio Pro', detail: 'Unlimited brand kits', value: '$49/mo', highlight: true },
      ],
    });
    expect(compileOutcome.success).toBe(true);
    expect(compileOutcome.didMutate).toBe(true);
    expect(useStore.getState().artboards.length).toBe(2);

    // Verify intent router surfaces all 6 frontier tools for matching prompts
    const menuTools = selectOpenRouterToolsForIntent('create a restaurant menu and pricing sheet').map(
      (t) => t.function.name
    );
    expect(menuTools).toContain('compile_structured_editorial_layout');

    const attentionTools = selectOpenRouterToolsForIntent('run attention heatmap and boost cta clarity').map(
      (t) => t.function.name
    );
    expect(attentionTools).toContain('audit_and_boost_attention');

    const reframeTools = selectOpenRouterToolsForIntent('reframe this flyer to 9:16 story and 16:9 banner').map(
      (t) => t.function.name
    );
    expect(reframeTools).toContain('intelligent_reframe_artboard');

    const matrixTools = selectOpenRouterToolsForIntent('explore directions with a 2x2 taste matrix').map(
      (t) => t.function.name
    );
    expect(matrixTools).toContain('explore_2d_taste_matrix');

    const markupTools = selectOpenRouterToolsForIntent('apply my canvas markup arrow annotation').map(
      (t) => t.function.name
    );
    expect(markupTools).toContain('apply_canvas_markup_note');

    const themeTools = selectOpenRouterToolsForIntent('switch the theme palette to dark luxury').map(
      (t) => t.function.name
    );
    expect(themeTools).toContain('apply_theme_switch');
  });
});
