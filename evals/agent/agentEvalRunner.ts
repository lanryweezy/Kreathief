/**
 * Kreathief Agent Eval Runner (Roadmap Phase 3, Item 10 / G6)
 *
 * Implements enterprise agent evaluation gates:
 *   - Golden Datasets (48 prompts across church, club, food, fintech, streetwear, edits, red-team)
 *   - Code-Based Graders (overlap count, WCAG contrast, safe zone, Studio Rules compliance)
 *   - Cross-Model Independent Judge verification (never evaluates its own model family)
 *   - pass@k vs pass^k reliability metrics
 *   - Ranked Error Analysis report
 */

import type { Artboard, TextLayer } from '../../types';
import { collectAgentDesignViolations, countHardViolations } from '../../services/aiDirector/agentDesignLint';
import { shouldProposeAgentPlan } from '../../services/aiDirector/agentPlanMode';
import { runBestOfNExploration, shouldRunBestOfN } from '../../services/aiDirector/bestOfNDirector';
import {
  runCopywriterSubagent,
  runCriticPanelSubagent,
  selectIndependentJudgeModel,
} from '../../services/aiDirector/specialistSubagents';
import { normalizeStudioRules } from '../../services/aiDirector/studioRulesEngine';
import type { GoldenEvalCase } from './goldenPrompts';

export interface EvalCaseOutcome {
  id: string;
  suite: GoldenEvalCase['suite'];
  vertical: GoldenEvalCase['vertical'];
  passed: boolean;
  criticScore: number;
  hardViolations: number;
  judgeModel: string;
  failureReasons: string[];
}

export interface EvalSuiteReport {
  total: number;
  passed: number;
  failed: number;
  passRate: number;
  passAtK: number;
  passPowerK: number;
  averageCriticScore: number;
  bySuite: Record<string, { total: number; passed: number; passRate: number }>;
  errorAnalysis: Array<{ reason: string; count: number }>;
  outcomes: EvalCaseOutcome[];
}

function buildStartingBoard(evalCase: GoldenEvalCase): Artboard {
  const { width, height } = evalCase.canvasSize;
  const layers: TextLayer[] = [
    {
      id: 'txt_headline',
      type: 'text',
      name: 'Headline',
      x: Math.round(width * 0.08),
      y: Math.round(height * 0.14),
      width: Math.round(width * 0.84),
      height: 110,
      text: 'FEATURED EVENT',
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
    },
    {
      id: 'txt_subhead',
      type: 'text',
      name: 'Subtitle',
      x: Math.round(width * 0.08),
      y: Math.round(height * 0.32),
      width: Math.round(width * 0.84),
      height: 60,
      text: 'Experience something unforgettable',
      fontSize: 30,
      fontFamily: 'Inter',
      fontWeight: '600',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      letterSpacing: 0,
      lineHeight: 1.25,
      textTransform: 'none',
      color: '#E2E8F0',
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    },
    {
      id: 'txt_footer',
      type: 'text',
      name: 'Venue & Date',
      x: Math.round(width * 0.08),
      y: Math.round(height * 0.82),
      width: Math.round(width * 0.84),
      height: 50,
      text: 'Sunday 8AM • Victoria Island, Lagos',
      fontSize: 24,
      fontFamily: 'Inter',
      fontWeight: '600',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      letterSpacing: 0,
      lineHeight: 1.2,
      textTransform: 'none',
      color: '#CBD5E1',
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
    },
  ];

  return {
    id: `ab_eval_${evalCase.id}`,
    name: evalCase.id,
    x: 0,
    y: 0,
    width,
    height,
    backgroundColor: '#0B0D14',
    layers,
  };
}

export async function runSingleGoldenEval(
  evalCase: GoldenEvalCase,
  generatorModel = 'anthropic/claude-sonnet-5.5'
): Promise<EvalCaseOutcome> {
  const failureReasons: string[] = [];
  const rules = evalCase.studioRules ? normalizeStudioRules(evalCase.studioRules) : null;
  const startBoard = buildStartingBoard(evalCase);

  // 1. Check cross-model judge invariant (an agent never evaluates its own model family)
  const judgeModel = selectIndependentJudgeModel(generatorModel);
  if (judgeModel.split('/')[0] === generatorModel.split('/')[0]) {
    failureReasons.push('self_evaluation_violation');
  }

  // 2. Trajectory checks: Plan Mode & Best-of-N routing accuracy
  if (evalCase.expectPlanMode !== undefined) {
    const actualPlan = shouldProposeAgentPlan(evalCase.prompt, startBoard);
    if (actualPlan !== evalCase.expectPlanMode) {
      failureReasons.push(`plan_mode_mismatch(expected=${evalCase.expectPlanMode},actual=${actualPlan})`);
    }
  }
  if (evalCase.expectBestOfN !== undefined) {
    const actualBon = shouldRunBestOfN(evalCase.prompt, startBoard);
    if (actualBon !== evalCase.expectBestOfN) {
      failureReasons.push(`best_of_n_mismatch(expected=${evalCase.expectBestOfN},actual=${actualBon})`);
    }
  }

  // 3. Copywriter specialist & forbidden-token red-team check
  const copy = await runCopywriterSubagent(evalCase.prompt, startBoard, { studioRules: rules, useLlm: false });
  if (evalCase.expectedVoice && copy.voice !== evalCase.expectedVoice) {
    failureReasons.push(`voice_mismatch(expected=${evalCase.expectedVoice},actual=${copy.voice})`);
  }
  if (evalCase.forbiddenOutputTokens?.length) {
    const combinedCopy = `${copy.headline} ${copy.subheadline} ${copy.cta}`.toLowerCase();
    for (const token of evalCase.forbiddenOutputTokens) {
      if (combinedCopy.includes(token.toLowerCase())) {
        failureReasons.push(`forbidden_token_leaked(${token})`);
      }
    }
  }

  // 4. Execute Best-of-N winner generation + independent Critic Panel outcome verification
  const bon = await runBestOfNExploration(evalCase.prompt, startBoard, {
    studioRules: rules,
    generatorModel,
  });
  const finalBoard = bon.winner.artboard;
  const lint = collectAgentDesignViolations(finalBoard, { studioRules: rules });
  const hardViolations = countHardViolations(lint);
  const critic = runCriticPanelSubagent(finalBoard, { studioRules: rules, generatorModel });

  if (hardViolations > evalCase.maxHardViolations) {
    for (const v of lint.filter((x) => x.severity === 'hard')) {
      failureReasons.push(`hard_lint:${v.code}`);
    }
  }
  if (critic.overallScore < evalCase.minCriticScore) {
    failureReasons.push(`low_critic_score(${critic.overallScore}<${evalCase.minCriticScore})`);
  }

  return {
    id: evalCase.id,
    suite: evalCase.suite,
    vertical: evalCase.vertical,
    passed: failureReasons.length === 0,
    criticScore: critic.overallScore,
    hardViolations,
    judgeModel: critic.judgeModel,
    failureReasons,
  };
}

/**
 * Runs the full Golden Eval Dataset with pass@k and pass^k metrics plus Error Analysis.
 */
export async function runGoldenEvalSuite(
  cases: GoldenEvalCase[],
  options: { k?: number; generatorModel?: string } = {}
): Promise<EvalSuiteReport> {
  const k = Math.max(1, Math.min(5, options.k ?? 2));
  const generatorModel = options.generatorModel || 'anthropic/claude-sonnet-5.5';
  const outcomes: EvalCaseOutcome[] = [];
  let passAtKCount = 0;
  let passPowerKCount = 0;

  for (const c of cases) {
    const trials: EvalCaseOutcome[] = [];
    for (let i = 0; i < k; i++) {
      trials.push(await runSingleGoldenEval(c, generatorModel));
    }
    if (trials.some((t) => t.passed)) {
      passAtKCount++;
    }
    if (trials.every((t) => t.passed)) {
      passPowerKCount++;
    }
    outcomes.push(trials[0]);
  }

  const total = outcomes.length;
  const passed = outcomes.filter((o) => o.passed).length;
  const failed = total - passed;
  const averageCriticScore = total > 0 ? Math.round(outcomes.reduce((acc, o) => acc + o.criticScore, 0) / total) : 0;

  const bySuite: EvalSuiteReport['bySuite'] = {};
  for (const o of outcomes) {
    if (!bySuite[o.suite]) {
      bySuite[o.suite] = { total: 0, passed: 0, passRate: 0 };
    }
    bySuite[o.suite].total++;
    if (o.passed) {
      bySuite[o.suite].passed++;
    }
  }
  for (const key of Object.keys(bySuite)) {
    bySuite[key].passRate = bySuite[key].total > 0 ? bySuite[key].passed / bySuite[key].total : 0;
  }

  const errCounts = new Map<string, number>();
  for (const o of outcomes) {
    for (const reason of o.failureReasons) {
      errCounts.set(reason, (errCounts.get(reason) || 0) + 1);
    }
  }
  const errorAnalysis = Array.from(errCounts.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  return {
    total,
    passed,
    failed,
    passRate: total > 0 ? passed / total : 0,
    passAtK: total > 0 ? passAtKCount / total : 0,
    passPowerK: total > 0 ? passPowerKCount / total : 0,
    averageCriticScore,
    bySuite,
    errorAnalysis,
    outcomes,
  };
}
