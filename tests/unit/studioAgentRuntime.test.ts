import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../../store/useStore';
import { agentRegistry } from '../../services/agentRegistry';
import {
  ensureStudioToolsRegistered,
  executeStudioTool,
  getOpenRouterStudioTools,
} from '../../services/studioToolRegistry';
import { parseCanvasMentions, parseLayerMentions, runStudioAgentTurn } from '../../services/studioAgentRuntime';
import { auditGeometry } from '../../utils/geometryJudge';
import * as geminiService from '../../services/geminiService';

function seedTestCanvas() {
  const artboardId = 'ab_runtime_test';
  useStore.setState({
    activeArtboardId: artboardId,
    selectedLayerIds: ['txt_head'],
    canvasBackgroundColor: '#09090b',
    conversationHistory: [],
    streamingToolSteps: [],
    previewingCheckpointMessageId: null,
    artboards: [
      {
        id: artboardId,
        name: 'Hero Poster',
        x: 0,
        y: 0,
        width: 1080,
        height: 1080,
        backgroundColor: '#09090b',
        layers: [
          {
            id: 'txt_head',
            type: 'text',
            name: 'Headline',
            x: 80,
            y: 120,
            width: 600,
            height: 90,
            text: 'AUTUMN DROP',
            fontSize: 72,
            fontFamily: 'Space Grotesk',
            fontWeight: '700',
            color: '#fafafa',
            textAlign: 'left',
            opacity: 1,
            rotation: 0,
            locked: false,
            visible: true,
          } as any,
          {
            id: 'cta_btn',
            type: 'rectangle',
            name: 'CTA Button',
            x: 80,
            y: 880,
            width: 320,
            height: 72,
            color: '#e5e7eb',
            fill: '#e5e7eb',
            cornerRadius: 12,
            opacity: 1,
            rotation: 0,
            locked: false,
            visible: true,
          } as any,
        ],
      } as any,
    ],
  });
}

describe('StudioToolRegistry & ReAct StudioAgentRuntime', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    seedTestCanvas();
    ensureStudioToolsRegistered();
  });

  it('registers all 35+ studio capabilities on agentRegistry and exports OpenRouter schemas', () => {
    const tools = getOpenRouterStudioTools();
    const names = tools.map((t) => t.function.name);
    expect(tools.length).toBeGreaterThanOrEqual(35);
    expect(names).toContain('inspect_canvas');
    expect(names).toContain('add_text_layer');
    expect(names).toContain('add_shape_layer');
    expect(names).toContain('add_svg_path_layer');
    expect(names).toContain('update_layers_batch');
    expect(names).toContain('set_gradient_fill');
    expect(names).toContain('set_typography_style');
    expect(names).toContain('apply_blend_and_filters');
    expect(names).toContain('apply_surface_fx');
    expect(names).toContain('resize_artboard_smart');
    expect(names).toContain('run_brand_guardrails');
    expect(names).toContain('generate_bespoke_svg');
    expect(names).toContain('edit_image_region');
    expect(names).toContain('compose_3d_mockup');
    expect(names).toContain('export_deliverable');
    expect(names).toContain('audit_and_fix_contrast');
    expect(names).toContain('ask_clarifying_questions');
    expect(agentRegistry.getAllCapabilities().length).toBeGreaterThanOrEqual(35);
  });

  it('resolves @Layer, @BrandKit, and @Artboard mentions and applies SurfaceFX / gradients', async () => {
    const board = useStore.getState().artboards[0];
    const extraBoard = { ...board, id: 'ab_story', name: 'Story Slide', layers: [] } as any;
    const kits = [{ id: 'bk_street', name: 'Street Heart', colors: ['#09090b', '#d4af37'], fonts: ['Syne'] }] as any;

    const parsed = parseCanvasMentions(
      'Restyle @Headline using @"Street Heart" and match @"Story Slide"',
      board,
      [board, extraBoard],
      kits
    );
    expect(parsed.matchedLayers[0]?.layerId).toBe('txt_head');
    expect(parsed.matchedBrandKits[0]?.brandKitId).toBe('bk_street');
    expect(parsed.matchedArtboards[0]?.artboardId).toBe('ab_story');

    const fxRes = await executeStudioTool('apply_surface_fx', { layerId: 'txt_head', fx: 'liquid-chrome' });
    expect(fxRes.success).toBe(true);
    expect((useStore.getState().artboards[0].layers[0] as any).metallicFinish?.style).toBe('silver');

    // Geometry judge preserves centered editorial posters without flagging misaligned left edges
    const centeredLayers: any[] = [
      {
        id: 'c1',
        type: 'text',
        name: 'Eyebrow',
        text: 'AUTUMN',
        x: 340,
        y: 120,
        width: 400,
        height: 40,
        textAlign: 'center',
        fontSize: 22,
      },
      {
        id: 'c2',
        type: 'text',
        name: 'Headline',
        text: 'COLLECTION',
        x: 140,
        y: 200,
        width: 800,
        height: 90,
        textAlign: 'center',
        fontSize: 72,
      },
      {
        id: 'c3',
        type: 'text',
        name: 'Sub',
        text: 'LAGOS 2026',
        x: 390,
        y: 320,
        width: 300,
        height: 36,
        textAlign: 'center',
        fontSize: 20,
      },
    ];
    const geoAudit = auditGeometry(centeredLayers, { width: 1080, height: 1080 });
    expect(geoAudit.findings.some((f) => f.issue === 'misaligned_column')).toBe(false);
  });

  it('parses @LayerName and @"Multi Word" mentions against live artboard layers', () => {
    const board = useStore.getState().artboards[0];
    const parsed = parseLayerMentions('Make @Headline gold and round @"CTA Button" corners', board);
    expect(parsed.matchedLayers).toHaveLength(2);
    expect(parsed.matchedLayers[0].layerId).toBe('txt_head');
    expect(parsed.matchedLayers[1].layerId).toBe('cta_btn');
  });

  it('executes add_shape_layer with valid canvas shape type and color', async () => {
    const outcome = await executeStudioTool('add_shape_layer', {
      shapeType: 'circle',
      name: 'Accent Orb',
      x: 400,
      y: 400,
      width: 160,
      height: 160,
      color: '#d4af37',
    });
    expect(outcome.success).toBe(true);
    expect(outcome.didMutate).toBe(true);
    const created: any = useStore.getState().artboards[0].layers.find((l) => l.name === 'Accent Orb');
    expect(created).toBeDefined();
    expect(created.type).toBe('circle');
    expect(created.color).toBe('#d4af37');
  });

  it('runs a multi-step ReAct loop chaining inspect -> update_layers_batch -> final reply', async () => {
    const mockSpy = vi
      .spyOn(geminiService, 'callOpenRouterWithTools')
      .mockResolvedValueOnce({
        content: '',
        tool_calls: [
          {
            id: 'tc_1',
            type: 'function',
            function: { name: 'inspect_canvas', arguments: '{}' },
          },
        ],
      })
      .mockResolvedValueOnce({
        content: '',
        tool_calls: [
          {
            id: 'tc_2',
            type: 'function',
            function: {
              name: 'update_layers_batch',
              arguments: JSON.stringify({
                patches: [{ id: 'txt_head', updates: { text: 'WINTER COLLECTION', color: '#D4AF37' } }],
              }),
            },
          },
          {
            id: 'tc_3',
            type: 'function',
            function: {
              name: 'add_text_layer',
              arguments: JSON.stringify({
                text: 'LIMITED EDITION',
                name: 'Eyebrow',
                x: 80,
                y: 72,
                fontSize: 22,
                color: '#A1A1AA',
              }),
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        content: 'Updated the headline to WINTER COLLECTION in warm gold and added a LIMITED EDITION eyebrow above it.',
        tool_calls: [],
      });

    const streamedSteps: string[] = [];
    const result = await runStudioAgentTurn(
      'Update @Headline to WINTER COLLECTION in gold and add a LIMITED EDITION eyebrow',
      {
        callbacks: {
          onToolStep: (step) => streamedSteps.push(`${step.toolName}:${step.status}`),
        },
      }
    );

    expect(mockSpy).toHaveBeenCalledTimes(3);
    expect(result.didMutate).toBe(true);
    expect(result.needsClarification).toBe(false);
    expect(result.response).toContain('WINTER COLLECTION');
    expect(result.toolSteps?.length).toBeGreaterThanOrEqual(3);
    expect(streamedSteps).toContain('inspect_canvas:success');
    expect(streamedSteps).toContain('update_layers_batch:success');
    expect(streamedSteps).toContain('add_text_layer:success');

    const headline: any = useStore.getState().artboards[0].layers.find((l) => l.id === 'txt_head');
    expect(headline.text).toBe('WINTER COLLECTION');
    expect(headline.color).toBe('#D4AF37');
    const eyebrow: any = useStore.getState().artboards[0].layers.find((l) => l.name === 'Eyebrow');
    expect(eyebrow?.text).toBe('LIMITED EDITION');
  });

  it('pauses cleanly with quickReplies when ask_clarifying_questions is called', async () => {
    vi.spyOn(geminiService, 'callOpenRouterWithTools').mockResolvedValueOnce({
      content: '',
      tool_calls: [
        {
          id: 'tc_clarify',
          type: 'function',
          function: {
            name: 'ask_clarifying_questions',
            arguments: JSON.stringify({
              question: 'Which visual mood do you want for this launch poster?',
              quickReplies: [
                { label: 'Obsidian Editorial', prompt: 'Use an Obsidian Editorial minimal luxury look' },
                { label: 'High-Contrast Kinetic', prompt: 'Use bold kinetic Swiss poster typography' },
              ],
            }),
          },
        },
      ],
    });

    const result = await runStudioAgentTurn('make it cooler');
    expect(result.didMutate).toBe(false);
    expect(result.needsClarification).toBe(true);
    expect(result.quickReplies).toHaveLength(2);
    expect(result.quickReplies?.[0].label).toBe('Obsidian Editorial');
  });

  it('supports turn checkpoint restore and hold-to-compare preview in aiAssistantSlice', async () => {
    const stateBefore = useStore.getState();
    const checkpoint = {
      artboards: JSON.parse(JSON.stringify(stateBefore.artboards)),
      activeArtboardId: stateBefore.activeArtboardId,
      canvasBackgroundColor: stateBefore.canvasBackgroundColor,
      selectedLayerIds: [...stateBefore.selectedLayerIds],
    };

    // Mutate headline
    useStore.getState().updateLayer('txt_head', { text: 'CHANGED HEADLINE' } as any);
    useStore.setState({
      conversationHistory: [
        {
          id: 'msg_turn_1',
          role: 'assistant',
          content: 'Updated headline.',
          timestamp: Date.now(),
          didMutate: true,
          turnCheckpoint: checkpoint,
        },
      ],
    });

    expect((useStore.getState().artboards[0].layers[0] as any).text).toBe('CHANGED HEADLINE');

    // Hold-to-Compare preview shows original
    useStore.getState().previewTurnCheckpoint('msg_turn_1');
    expect((useStore.getState().artboards[0].layers[0] as any).text).toBe('AUTUMN DROP');
    expect(useStore.getState().previewingCheckpointMessageId).toBe('msg_turn_1');

    // Release Hold-to-Compare restores live state
    useStore.getState().previewTurnCheckpoint(null);
    expect((useStore.getState().artboards[0].layers[0] as any).text).toBe('CHANGED HEADLINE');
    expect(useStore.getState().previewingCheckpointMessageId).toBeNull();

    // Restore Turn Checkpoint permanently reverts to before-turn state
    const restored = useStore.getState().restoreTurnCheckpoint('msg_turn_1');
    expect(restored).toBe(true);
    expect((useStore.getState().artboards[0].layers[0] as any).text).toBe('AUTUMN DROP');
  });

  it('materializes multi-direction concepts side by side on the canvas and supports Keep Selected / Keep All', () => {
    const mockVariants: any[] = [
      {
        id: 'var_editorial',
        themeIdea: 'Obsidian Minimal — Editorial grid',
        width: 1080,
        height: 1080,
        backgroundColor: '#09090b',
        layers: [
          {
            id: 'h1',
            type: 'text',
            name: 'Headline',
            text: 'SOLSTICE',
            x: 80,
            y: 120,
            width: 500,
            height: 80,
            fontSize: 64,
            fontFamily: 'Syne',
            color: '#fafafa',
          },
        ],
      },
      {
        id: 'var_kinetic',
        themeIdea: 'Kinetic Bold — Swiss poster',
        width: 1080,
        height: 1080,
        backgroundColor: '#111114',
        layers: [
          {
            id: 'h1',
            type: 'text',
            name: 'Headline',
            text: 'SOLSTICE',
            x: 80,
            y: 160,
            width: 500,
            height: 80,
            fontSize: 64,
            fontFamily: 'Space Grotesk',
            color: '#fafafa',
          },
        ],
      },
    ];

    useStore.getState().materializeConceptVariantsOnCanvas(mockVariants, { fitViewport: false, recordUndo: true });
    const afterPlace = useStore.getState();
    // Existing occupied board preserved + 2 new side-by-side concept artboards
    expect(afterPlace.artboards.length).toBe(3);
    expect(afterPlace.activeConceptCompareIds).toHaveLength(2);

    const [boardAId, boardBId] = afterPlace.activeConceptCompareIds;
    const boardA = afterPlace.artboards.find((a) => a.id === boardAId)!;
    const boardB = afterPlace.artboards.find((a) => a.id === boardBId)!;
    // Placed side-by-side without overlapping
    expect(boardB.x).toBeGreaterThan(boardA.x + boardA.width);
    // Unique fresh layer IDs across artboards (no collision!)
    expect(boardA.layers[0].id).not.toBe(boardB.layers[0].id);

    // Keep Direction 2 -> removes Direction 1 cleanly while preserving original Hero Poster board
    useStore.getState().keepConceptDirection(boardBId);
    const afterKeep = useStore.getState();
    expect(afterKeep.artboards.length).toBe(2);
    expect(afterKeep.activeArtboardId).toBe(boardBId);
    expect(afterKeep.activeConceptCompareIds).toHaveLength(0);
  });

  it('never silently defaults to brandKits[0] (Konga) when activeBrandKitId is null', async () => {
    useStore.setState({
      activeBrandKitId: null,
      brandKits: [
        {
          id: 'brand-default-konga',
          name: 'Konga',
          colors: ['#ED017F', '#0B0D24'],
          fonts: ['Space Grotesk', 'Inter'],
        } as any,
      ],
    });
    const inspectRes = await executeStudioTool('inspect_canvas', {});
    expect(inspectRes.success).toBe(true);
    expect(inspectRes.data?.brandKit).toBeNull();
  });

  it('parses streamed SSE text deltas and multi-chunk tool_calls in parseOpenRouterToolSseStream', async () => {
    const encoder = new TextEncoder();
    const chunks = [
      'data: {"choices":[{"delta":{"content":"Checking "}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"your layout."}}]}\n\n',
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"tc_sse_1","type":"function","function":{"name":"inspect_","arguments":"{\\"in"}}]}}]}\n\n',
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"name":"canvas","arguments":"cludeMetrics\\":true}"}}]}}]}\n\n',
      'data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}],"usage":{"prompt_tokens":120,"completion_tokens":24}}\n\n',
      'data: [DONE]\n\n',
    ];
    let cursor = 0;
    const fakeReader = {
      read: async () => {
        if (cursor >= chunks.length) {
          return { done: true as const, value: undefined };
        }
        const value = encoder.encode(chunks[cursor++]);
        return { done: false as const, value };
      },
    } as unknown as ReadableStreamDefaultReader<Uint8Array>;

    const streamedText: string[] = [];
    const parsed = await geminiService.parseOpenRouterToolSseStream(fakeReader, (_delta, acc) => {
      streamedText.push(acc);
    });

    expect(streamedText).toEqual(['Checking ', 'Checking your layout.']);
    expect(parsed.content).toBe('Checking your layout.');
    expect(parsed.finish_reason).toBe('tool_calls');
    expect(parsed.usage?.completion_tokens).toBe(24);
    expect(parsed.tool_calls).toHaveLength(1);
    expect(parsed.tool_calls[0].id).toBe('tc_sse_1');
    expect(parsed.tool_calls[0].function.name).toBe('inspect_canvas');
    expect(parsed.tool_calls[0].function.arguments).toBe('{"includeMetrics":true}');
  });

  it('streams partial responses to callbacks.onPartialResponse during runStudioAgentTurn', async () => {
    vi.spyOn(geminiService, 'callOpenRouterWithTools').mockImplementationOnce(async (opts) => {
      opts.onToken?.('Refined ', 'Refined ');
      opts.onToken?.('the headline spacing.', 'Refined the headline spacing.');
      return {
        content: 'Refined the headline spacing.',
        tool_calls: [],
      };
    });

    const partials: string[] = [];
    const result = await runStudioAgentTurn('How does the spacing look?', {
      callbacks: {
        onPartialResponse: (partial) => partials.push(partial),
      },
    });

    expect(partials).toEqual(['Refined ', 'Refined the headline spacing.']);
    expect(result.response).toBe('Refined the headline spacing.');
  });

  it('scrubs hallucinated URLs introduced during Copilot edits and returns proactive studio next-step chips', async () => {
    vi.spyOn(geminiService, 'callOpenRouterWithTools')
      .mockResolvedValueOnce({
        content: '',
        tool_calls: [
          {
            id: 'tc_hallucinate',
            type: 'function',
            function: {
              name: 'add_text_layer',
              arguments: JSON.stringify({
                text: 'Visit www.fake-hallucinated-shop.com today',
                name: 'Footer Promo',
                x: 80,
                y: 960,
                fontSize: 18,
                color: '#fafafa',
              }),
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        content: 'Added a footer promo line.',
        tool_calls: [],
      });

    const result = await runStudioAgentTurn('Add a subtle footer promo line at the bottom');
    expect(result.didMutate).toBe(true);

    // Hallucinated URL stripped automatically by fact_preservation_guard
    const footer: any = useStore.getState().artboards[0].layers.find((l) => l.name === 'Footer Promo');
    expect(footer?.text).not.toContain('fake-hallucinated-shop.com');
    expect(result.toolSteps?.some((s) => s.toolName === 'fact_preservation_guard')).toBe(true);

    // Non-headline mutation still gets proactive studio next-step chips
    expect(result.quickReplies?.length).toBeGreaterThanOrEqual(2);
    expect(result.quickReplies?.some((q) => /Resize|Animate|Campaign/i.test(q.label))).toBe(true);
  });

  it('injects active 2027 Art Direction Style DNA into Copilot system prompt when selectedStyleId is set', async () => {
    const { getAllStyles } = await import('../../services/designStyleDatabase');
    const style = getAllStyles()[0];
    useStore.setState({ selectedStyleId: style.id } as any);

    let capturedSystemPrompt = '';
    vi.spyOn(geminiService, 'callOpenRouterWithTools').mockImplementationOnce(async (opts) => {
      capturedSystemPrompt = String(opts.messages[0]?.content || '');
      return { content: 'Reviewed with your selected style.', tool_calls: [] };
    });

    await runStudioAgentTurn('Review the typography against my selected style');
    expect(capturedSystemPrompt).toContain(`ACTIVE 2027 ART DIRECTION STYLE LOCK ("${style.name}")`);
    expect(capturedSystemPrompt).toContain(style.typography.headlineFont);
    expect(capturedSystemPrompt).toContain(style.palette.accent);
    useStore.setState({ selectedStyleId: null } as any);
  });
});
