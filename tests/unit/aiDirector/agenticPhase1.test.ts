import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Artboard, Layer, TextLayer } from '../../../types';
import {
  collectAgentDesignViolations,
  countHardViolations,
  formatDesignLintFeedback,
} from '../../../services/aiDirector/agentDesignLint';
import {
  buildDeterministicAgentPlan,
  formatApprovedPlanDirective,
  normalizeAgentPlanArgs,
  shouldProposeAgentPlan,
} from '../../../services/aiDirector/agentPlanMode';
import { computeAgentChangeSet, revertAgentChangeInArtboards } from '../../../utils/agentChangeSet';
import { useStore } from '../../../store/useStore';

const mockCallOpenRouterWithTools = vi.fn();

vi.mock('../../../services/geminiService', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    callOpenRouterWithTools: (...args: unknown[]) => mockCallOpenRouterWithTools(...args),
  };
});

import { runStudioAgentTurn } from '../../../services/studioAgentRuntime';

function makeTextLayer(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    id: 'txt_1',
    type: 'text',
    name: 'Headline',
    x: 100,
    y: 140,
    width: 600,
    height: 80,
    text: 'SUNDAY SERVICE',
    fontSize: 54,
    fontFamily: 'Montserrat',
    fontWeight: '800',
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.15,
    textTransform: 'none',
    color: '#FFFFFF',
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    ...overrides,
  };
}

function makeBoard(layers: Layer[], overrides: Partial<Artboard> = {}): Artboard {
  return {
    id: 'ab_phase1',
    name: 'Main Flyer',
    x: 0,
    y: 0,
    width: 1080,
    height: 1080,
    backgroundColor: '#0B0D14',
    layers,
    ...overrides,
  };
}

describe('Agentic AI Phase 1 — Design-Lint Hook', () => {
  it('detects text overlap, off-canvas clipping, safe-zone intrusion, and low contrast', () => {
    const t1 = makeTextLayer({ id: 't1', name: 'Title', x: 120, y: 160, width: 500, height: 70, color: '#FFFFFF' });
    const t2 = makeTextLayer({
      id: 't2',
      name: 'Subtitle',
      x: 140,
      y: 175,
      width: 500,
      height: 50,
      fontSize: 28,
      color: '#1A1C24', // low contrast on #0B0D14
    });
    const t3 = makeTextLayer({
      id: 't3',
      name: 'Clipped CTA',
      x: 920,
      y: 500,
      width: 400,
      height: 60,
      color: '#FFFFFF',
    });
    const t4 = makeTextLayer({
      id: 't4',
      name: 'Edge Tag',
      x: 8,
      y: 8,
      width: 240,
      height: 40,
      fontSize: 24,
      color: '#FFFFFF',
    });

    const board = makeBoard([t1, t2, t3, t4]);
    const violations = collectAgentDesignViolations(board);
    const codes = violations.map((v) => v.code);

    expect(codes).toContain('text_overlap');
    expect(codes).toContain('low_contrast');
    expect(codes).toContain('off_canvas');
    expect(codes).toContain('safe_zone');
    expect(countHardViolations(violations)).toBeGreaterThanOrEqual(3);

    const feedback = formatDesignLintFeedback(violations);
    expect(feedback).toContain('DESIGN LINT FAILED');
    expect(feedback).toContain('HARD');
  });

  it('scopes violations to focusLayerIds so untouched user layers do not block the agent', () => {
    const untouchedBad = makeTextLayer({
      id: 'user_bad',
      name: 'User Low Contrast',
      x: 100,
      y: 120,
      color: '#111111',
    });
    const touchedGood = makeTextLayer({
      id: 'agent_good',
      name: 'Agent Headline',
      x: 100,
      y: 420,
      color: '#FFFFFF',
    });

    const board = makeBoard([untouchedBad, touchedGood]);
    const scoped = collectAgentDesignViolations(board, { focusLayerIds: ['agent_good'] });
    expect(scoped).toHaveLength(0);
    expect(formatDesignLintFeedback(scoped)).toContain('passed');
  });
});

describe('Agentic AI Phase 1 — Plan Mode', () => {
  const busyBoard = makeBoard([
    makeTextLayer({ id: 'l1' }),
    makeTextLayer({ id: 'l2', y: 300 }),
    makeTextLayer({ id: 'l3', y: 500 }),
  ]);

  it('triggers on big redesign or multi-clause requests and stays instant on small edits', () => {
    expect(shouldProposeAgentPlan('Redesign this church flyer for a luxury gold aesthetic', busyBoard)).toBe(true);
    expect(
      shouldProposeAgentPlan(
        'Swap the headline font to Bebas Neue, update the background to deep navy, then add a gold CTA badge',
        busyBoard
      )
    ).toBe(true);

    expect(shouldProposeAgentPlan('Make headline bold', busyBoard)).toBe(false);
    expect(shouldProposeAgentPlan('Change color to gold', busyBoard)).toBe(false);
    expect(shouldProposeAgentPlan('skip plan: redesign the entire flyer', busyBoard)).toBe(false);
  });

  it('builds deterministic plans, normalizes model plan args, and formats directives', () => {
    const fallback = buildDeterministicAgentPlan('Update background to navy, swap headline font, add gold badge');
    expect(fallback.steps.length).toBeGreaterThanOrEqual(3);
    expect(fallback.steps[fallback.steps.length - 1].title.toLowerCase()).toContain('contrast');

    const normalized = normalizeAgentPlanArgs(
      {
        summary: 'Refresh hierarchy and palette',
        steps: [
          { title: 'Set dark navy background', detail: '#0B132B' },
          { title: 'Upgrade headline typography', detail: 'Bebas Neue 72px' },
        ],
      },
      'Redesign flyer'
    );
    expect(normalized).not.toBeNull();
    expect(normalized!.steps).toHaveLength(2);

    const allDirective = formatApprovedPlanDirective(normalized!);
    expect(allDirective).toContain('Execute every step in order');
    expect(allDirective).toContain('1. Set dark navy background');

    const singleDirective = formatApprovedPlanDirective(normalized!, 1);
    expect(singleDirective).toContain('EXECUTE ONLY STEP 2 of 2');
    expect(singleDirective).toContain('Upgrade headline typography');
  });
});

describe('Agentic AI Phase 1 — Per-Change Accept / Reject Diffs', () => {
  it('computes added, removed, modified, and background diffs and reverts one change cleanly', () => {
    const keepLayer = makeTextLayer({ id: 'keep_1', name: 'Headline', text: 'OLD', color: '#FFFFFF' });
    const removeLayer = makeTextLayer({ id: 'del_1', name: 'Old Footer', y: 900, text: 'Footer' });
    const before = [makeBoard([keepLayer, removeLayer], { backgroundColor: '#0B0D14' })];

    const editedLayer = { ...keepLayer, text: 'NEW HEADLINE', color: '#FFD700' };
    const addedLayer = makeTextLayer({ id: 'add_1', name: 'Date Badge', y: 320, text: 'DEC 25' });
    const after = [makeBoard([editedLayer, addedLayer], { backgroundColor: '#1B1035' })];

    const diff = computeAgentChangeSet(before, after);
    expect(diff.map((d) => d.kind).sort()).toEqual(['added', 'background', 'modified', 'removed']);

    // Reject only the background change -> editedLayer and addedLayer stay intact
    const bgChange = diff.find((d) => d.kind === 'background')!;
    const afterBgRevert = revertAgentChangeInArtboards(after, bgChange);
    expect(afterBgRevert[0].backgroundColor).toBe('#0B0D14');
    expect((afterBgRevert[0].layers.find((l) => l.id === 'keep_1') as TextLayer).text).toBe('NEW HEADLINE');
    expect(afterBgRevert[0].layers.some((l) => l.id === 'add_1')).toBe(true);

    // Reject only the added layer -> editedLayer still intact
    const addChange = diff.find((d) => d.kind === 'added')!;
    const afterAddRevert = revertAgentChangeInArtboards(afterBgRevert, addChange);
    expect(afterAddRevert[0].layers.some((l) => l.id === 'add_1')).toBe(false);
    expect((afterAddRevert[0].layers.find((l) => l.id === 'keep_1') as TextLayer).text).toBe('NEW HEADLINE');

    // Reject only the removed layer -> restored at original position
    const delChange = diff.find((d) => d.kind === 'removed')!;
    const afterDelRevert = revertAgentChangeInArtboards(afterAddRevert, delChange);
    expect(afterDelRevert[0].layers.some((l) => l.id === 'del_1')).toBe(true);
  });

  it('reverts a single change via store rejectAgentChange action without touching sibling edits', () => {
    const beforeText = makeTextLayer({ id: 't_keep', name: 'Title', text: 'Before' });
    const afterText = { ...beforeText, text: 'After' };
    const addedBadge = makeTextLayer({ id: 't_added', name: 'Badge', y: 400, text: 'VIP' });
    const beforeBoard = makeBoard([beforeText], { backgroundColor: '#0B0D14' });
    const afterBoard = makeBoard([afterText, addedBadge], { backgroundColor: '#0B0D14' });
    const changeSet = computeAgentChangeSet([beforeBoard], [afterBoard]);
    const addedChange = changeSet.find((c) => c.kind === 'added')!;

    useStore.setState({
      activeArtboardId: afterBoard.id,
      artboards: [afterBoard],
      conversation: [
        {
          id: 'msg_ai_1',
          role: 'assistant',
          content: 'Updated title and added VIP badge.',
          timestamp: Date.now(),
          changeSet,
        },
      ],
      conversationHistory: [
        {
          id: 'msg_ai_1',
          role: 'assistant',
          content: 'Updated title and added VIP badge.',
          timestamp: Date.now(),
          changeSet,
        },
      ],
    });

    useStore.getState().rejectAgentChange('msg_ai_1', addedChange.id);

    const state = useStore.getState();
    const layers = state.artboards[0].layers;
    expect(layers.some((l) => l.id === 't_added')).toBe(false);
    expect((layers.find((l) => l.id === 't_keep') as TextLayer).text).toBe('After');
    expect(state.conversation[0].rejectedChangeIds).toContain(addedChange.id);
  });
});

describe('Agentic AI Phase 1 — Runtime Plan Mode & Design-Lint Finish Gate', () => {
  beforeEach(() => {
    mockCallOpenRouterWithTools.mockReset();
    const board = makeBoard([
      makeTextLayer({ id: 'txt_1', name: 'Headline', x: 120, y: 160, color: '#FFFFFF' }),
      makeTextLayer({ id: 'txt_2', name: 'Subhead', x: 120, y: 320, fontSize: 28, color: '#E2E8F0' }),
      makeTextLayer({ id: 'txt_3', name: 'Footer', x: 120, y: 920, fontSize: 22, color: '#CBD5E1' }),
    ]);
    useStore.setState({
      activeArtboardId: board.id,
      selectedLayerIds: ['txt_1'],
      artboards: [board],
      agentPlanModeEnabled: true,
    });
  });

  it('returns awaitingPlanApproval without mutating canvas when forcePlanMode is enabled', async () => {
    mockCallOpenRouterWithTools.mockResolvedValueOnce({
      content: '',
      tool_calls: [
        {
          id: 'tc_plan_1',
          type: 'function',
          function: {
            name: 'propose_plan',
            arguments: JSON.stringify({
              summary: 'Restyle the flyer with high-contrast gold typography.',
              steps: [
                { title: 'Update headline color to warm gold', detail: 'txt_1 -> #F5C542' },
                { title: 'Tighten subtitle spacing below headline', detail: 'txt_2 y=260' },
              ],
            }),
          },
        },
      ],
    });

    const res = await runStudioAgentTurn('Redesign this flyer with gold accents', {
      forcePlanMode: true,
    });

    expect(res.awaitingPlanApproval).toBe(true);
    expect(res.didMutate).toBe(false);
    expect(res.agentPlan?.steps).toHaveLength(2);
    expect((useStore.getState().artboards[0].layers[0] as TextLayer).color).toBe('#FFFFFF');
  });

  it('enforces Design-Lint Finish Gate when an edit introduces a HARD contrast failure and records changeSet', async () => {
    // Turn 1: agent sets Headline color to near-black on #0B0D14 (HARD contrast violation)
    mockCallOpenRouterWithTools.mockResolvedValueOnce({
      content: '',
      tool_calls: [
        {
          id: 'tc_bad_color',
          type: 'function',
          function: {
            name: 'update_layers_batch',
            arguments: JSON.stringify({
              patches: [{ id: 'txt_1', updates: { color: '#11131A' } }],
            }),
          },
        },
      ],
    });
    // Turn 2: agent tries to exit without fixing -> Finish Gate blocks it and forces repair
    mockCallOpenRouterWithTools.mockResolvedValueOnce({
      content: 'Done updating the headline color.',
      tool_calls: [],
    });
    // Turn 3: agent repairs the color to high-contrast gold
    mockCallOpenRouterWithTools.mockResolvedValueOnce({
      content: '',
      tool_calls: [
        {
          id: 'tc_fix_color',
          type: 'function',
          function: {
            name: 'update_layers_batch',
            arguments: JSON.stringify({
              patches: [{ id: 'txt_1', updates: { color: '#FFD700' } }],
            }),
          },
        },
      ],
    });
    // Turn 4: clean exit
    mockCallOpenRouterWithTools.mockResolvedValueOnce({
      content: 'Updated the headline to high-contrast gold.',
      tool_calls: [],
    });

    const res = await runStudioAgentTurn('Update headline color', {
      skipPlanMode: true,
    });

    expect(res.didMutate).toBe(true);
    expect(mockCallOpenRouterWithTools).toHaveBeenCalledTimes(4);
    expect((useStore.getState().artboards[0].layers[0] as TextLayer).color).toBe('#FFD700');
    expect(res.changeSet?.some((c) => c.kind === 'modified' && c.layerId === 'txt_1')).toBe(true);
    expect(res.toolSteps?.some((s) => s.toolName === 'design_lint')).toBe(true);
    expect(res.toolSteps?.some((s) => s.toolName === 'design_lint_gate')).toBe(true);
  });
});
