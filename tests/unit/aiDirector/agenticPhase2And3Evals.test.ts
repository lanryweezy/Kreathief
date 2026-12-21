import { describe, expect, it } from 'vitest';
import type { Artboard, TextLayer } from '../../../types';
import {
  formatStudioRulesForPrompt,
  lintArtboardAgainstStudioRules,
  mergeStudioRules,
  normalizeStudioRules,
} from '../../../services/aiDirector/studioRulesEngine';
import {
  orchestrateSpecialistSubagents,
  runCopywriterSubagent,
  runCriticPanelSubagent,
  runLayoutArchitectSubagent,
  selectIndependentJudgeModel,
} from '../../../services/aiDirector/specialistSubagents';
import { runBestOfNExploration, shouldRunBestOfN } from '../../../services/aiDirector/bestOfNDirector';
import { DEFAULT_WEEKLY_CHURCH_SIZES, runBatchPackAgentJob } from '../../../services/aiDirector/batchPackAgent';
import { buildCacheableSystemPrompt, selectModelForAgentTask } from '../../../services/aiDirector/modelRouter';
import { GOLDEN_AGENT_EVAL_PROMPTS } from '../../../evals/agent/goldenPrompts';
import { runGoldenEvalSuite } from '../../../evals/agent/agentEvalRunner';
import { useStore } from '../../../store/useStore';

function makeFlyerBoard(): Artboard {
  const headline: TextLayer = {
    id: 'txt_head',
    type: 'text',
    name: 'Headline',
    x: 100,
    y: 120,
    width: 880,
    height: 100,
    text: 'SUNDAY SERVICE',
    fontSize: 64,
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
  };
  const sub: TextLayer = {
    ...headline,
    id: 'txt_sub',
    name: 'Date & Time',
    y: 300,
    height: 60,
    text: 'Sunday 8AM',
    fontSize: 30,
    fontWeight: '600',
  };
  const footer: TextLayer = {
    ...headline,
    id: 'txt_footer',
    name: 'Venue',
    y: 920,
    height: 50,
    text: 'Victoria Island, Lagos',
    fontSize: 24,
    fontWeight: '500',
  };

  return {
    id: 'ab_p23',
    name: 'Church Flyer',
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    backgroundColor: '#0B0D14',
    layers: [headline, sub, footer],
  };
}

describe('Phase 2 — Studio Rules (G5), Specialist Subagents (G4) & Best-of-N (G7)', () => {
  it('merges workspace + project Studio Rules, formats prompt block, and flags forbidden words/colors in lint', () => {
    const merged = mergeStudioRules(
      { brandVoice: 'nigerian-church', forbiddenWords: ['alcohol'], preferredFonts: ['Montserrat'] },
      { forbiddenColors: ['#FF00FF'], customMarkdown: '- Keep pastor portrait unobstructed' }
    );
    const promptBlock = formatStudioRulesForPrompt(merged);
    expect(promptBlock).toContain('STUDIO RULES');
    expect(promptBlock).toContain('alcohol');
    expect(promptBlock).toContain('#FF00FF');

    const badBoard = makeFlyerBoard();
    badBoard.backgroundColor = '#FF00FF';
    (badBoard.layers[0] as TextLayer).text = 'Free alcohol tonight';
    const violations = lintArtboardAgainstStudioRules(badBoard, merged);
    const codes = violations.map((v) => v.code);
    expect(codes).toContain('forbidden_color');
    expect(codes).toContain('forbidden_word');
  });

  it('enforces cross-model independent judging across all model families', () => {
    expect(selectIndependentJudgeModel('anthropic/claude-sonnet-5.5')).not.toContain('anthropic');
    expect(selectIndependentJudgeModel('google/gemini-2.5-pro')).not.toContain('google');
    expect(selectIndependentJudgeModel('openai/gpt-5')).not.toContain('openai');
  });

  it('orchestrates Copywriter (with Pidgin), Layout Architect, Asset Scout, and Critic Panel', async () => {
    const board = makeFlyerBoard();
    const clubRules = normalizeStudioRules({ brandVoice: 'lagos-club', allowPidgin: true });
    const copy = await runCopywriterSubagent('Detty December Lagos club rave in Pidgin', null, {
      studioRules: clubRules,
      useLlm: false,
    });
    expect(copy.voice).toBe('lagos-club');
    expect(copy.usedPidgin).toBe(true);

    const layout = runLayoutArchitectSubagent(board);
    expect(layout.patches.length).toBe(3);

    const critic = runCriticPanelSubagent(board, { generatorModel: 'anthropic/claude-sonnet-5.5' });
    expect(critic.overallScore).toBeGreaterThanOrEqual(75);
    expect(critic.judgeModel).not.toContain('anthropic');

    const orchestrated = await orchestrateSpecialistSubagents('Sunday Service revival flyer', board);
    expect(orchestrated.compactSummary).toContain('[Copywriter');
    expect(orchestrated.compactSummary).toContain('[Critic Panel');
  });

  it('runs Best-of-N 3-option parallel exploration and supports 1-click candidate switching in store', async () => {
    const board = makeFlyerBoard();
    expect(shouldRunBestOfN('Make it better', board)).toBe(true);
    expect(shouldRunBestOfN('Change color to gold', board)).toBe(false);

    const bon = await runBestOfNExploration('Make it better', board, {
      generatorModel: 'anthropic/claude-sonnet-5.5',
    });
    expect(bon.candidates).toHaveLength(3);
    expect(bon.winner.isWinner).toBe(true);
    expect(bon.judgeModel).not.toContain('anthropic');

    useStore.setState({
      activeArtboardId: board.id,
      artboards: [bon.winner.artboard],
      conversation: [
        {
          id: 'msg_bon_1',
          role: 'assistant',
          content: bon.summary,
          timestamp: Date.now(),
          bestOfNCandidates: bon.candidates,
          activeCandidateId: bon.winner.id,
        },
      ],
      conversationHistory: [
        {
          id: 'msg_bon_1',
          role: 'assistant',
          content: bon.summary,
          timestamp: Date.now(),
          bestOfNCandidates: bon.candidates,
          activeCandidateId: bon.winner.id,
        },
      ],
    });

    const runnerUp = bon.candidates[1];
    const switched = useStore.getState().applyBestOfNCandidate('msg_bon_1', runnerUp.id);
    expect(switched).toBe(true);
    expect(useStore.getState().artboards[0].backgroundColor).toBe(runnerUp.artboard.backgroundColor);
    expect(useStore.getState().conversation[0].activeCandidateId).toBe(runnerUp.id);
  });
});

describe('Phase 3 — Batch Pack Agent (G8), Model Router (G10) & 48-Prompt AI Evals CI Gate (G6)', () => {
  it('runs Weekly Church Pack batch agent across 3 events x 3 sizes with progress & quality scores', async () => {
    const base = makeFlyerBoard();
    const progressEvents: number[] = [];
    const result = await runBatchPackAgentJob(base, {
      packName: 'Weekly Church Pack',
      events: [
        {
          title: 'SUNDAY GLORY SERVICE',
          date: 'Sun Dec 27',
          time: '8:00 AM',
          minister: 'Pastor David',
          venue: 'Lekki Hall',
        },
        {
          title: 'MIDWEEK WORD FEAST',
          date: 'Wed Dec 30',
          time: '6:00 PM',
          minister: 'Pastor Grace',
          venue: 'Lekki Hall',
        },
        {
          title: 'NIGHT OF FIRE VIGIL',
          date: 'Fri Jan 1',
          time: '10:00 PM',
          minister: 'Apostle Paul',
          venue: 'Main Auditorium',
        },
      ],
      sizes: DEFAULT_WEEKLY_CHURCH_SIZES,
      onProgress: (p) => progressEvents.push(p.completed),
    });

    expect(result.totalGenerated).toBe(9);
    expect(result.reports).toHaveLength(9);
    expect(result.averageScore).toBeGreaterThanOrEqual(75);
    expect(progressEvents[progressEvents.length - 1]).toBe(9);
    expect((result.generatedArtboards[0].layers[0] as TextLayer).text).toBe('SUNDAY GLORY SERVICE');
  });

  it('routes agent tasks to appropriate model tiers and builds cacheable system prompt prefixes', () => {
    expect(selectModelForAgentTask('intent_routing').tier).toBe('tiny');
    expect(selectModelForAgentTask('copywriting').tier).toBe('fast');
    expect(selectModelForAgentTask('planning').tier).toBe('reasoning');
    expect(selectModelForAgentTask('judge', 'google/gemini-2.5-pro').model).not.toContain('google');

    const cached = buildCacheableSystemPrompt('Stable Kreathief Studio Rules', 'Current board has 4 layers');
    expect(cached).toHaveLength(2);
    expect(cached[0].cache_control).toEqual({ type: 'ephemeral' });
    expect(cached[1].cache_control).toBeUndefined();
  });

  it('passes all 48 Golden Agent Eval prompts (Regression 100%, Red-Team 100%, pass^k = 100%)', async () => {
    expect(GOLDEN_AGENT_EVAL_PROMPTS.length).toBe(48);

    const report = await runGoldenEvalSuite(GOLDEN_AGENT_EVAL_PROMPTS, {
      k: 2,
      generatorModel: 'anthropic/claude-sonnet-5.5',
    });

    expect(report.outcomes.filter((o) => !o.passed)).toEqual([]);
    expect(report.failed).toBe(0);
    expect(report.passRate).toBe(1);
    expect(report.passAtK).toBe(1);
    expect(report.passPowerK).toBe(1);
    expect(report.bySuite.regression.passRate).toBe(1);
    expect(report.bySuite['red-team'].passRate).toBe(1);
    expect(report.averageCriticScore).toBeGreaterThanOrEqual(80);
  });
});
