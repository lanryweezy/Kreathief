import { beforeEach, describe, expect, it } from 'vitest';
import { HUMAN_CALIBRATION_DATASET, runJudgeCalibration } from '../../../evals/agent/calibrateJudge';
import { gradeAgentTrajectory, gradeToolCallAccuracy } from '../../../evals/agent/trajectoryAndToolGrader';
import { runMultiTurnUserSimulations } from '../../../evals/agent/userSimulation';
import { evaluateCampaignPackConsistency } from '../../../evals/agent/campaignJudgeAgent';
import { DEFAULT_WEEKLY_CHURCH_SIZES, runBatchPackAgentJob } from '../../../services/aiDirector/batchPackAgent';
import {
  clearOnlineEvalTraces,
  exportRejectedTurnsAsGoldenCases,
  getOnlineEvalSummary,
  recordAgentTurnTrace,
  recordUserChangeRejection,
} from '../../../services/aiDirector/onlineEvalTelemetry';

describe('Enterprise Agent Eval Suite — All 15 Techniques Complete', () => {
  beforeEach(() => {
    clearOnlineEvalTraces();
  });

  it('calibrates the cross-model Critic Panel judge against 12 human-labeled flyers (Cohen kappa >= 0.80)', () => {
    const report = runJudgeCalibration(HUMAN_CALIBRATION_DATASET, 'anthropic/claude-sonnet-5.5');
    expect(report.total).toBe(12);
    expect(report.judgeModel).not.toContain('anthropic');
    expect(report.agreementRate).toBeGreaterThanOrEqual(0.9);
    expect(report.cohensKappa).toBeGreaterThanOrEqual(0.8);
    expect(report.mismatches).toHaveLength(0);
  });

  it('grades agent trajectories (step budget, loops, inspect-before-edit, clean lint) and tool-call accuracy', () => {
    const goodTrajectory = gradeAgentTrajectory(
      [
        {
          id: '1',
          toolName: 'inspect_canvas',
          label: 'Inspect',
          status: 'success',
          summary: 'Read 3 layers',
          durationMs: 4,
          timestamp: 1,
        },
        {
          id: '2',
          toolName: 'update_layers_batch',
          label: 'Edit',
          status: 'success',
          summary: 'Updated headline',
          durationMs: 8,
          timestamp: 2,
        },
        {
          id: '3',
          toolName: 'design_lint',
          label: 'Lint',
          status: 'success',
          summary: 'Passed',
          durationMs: 2,
          timestamp: 3,
        },
      ],
      { maxSteps: 8, requireInspectBeforeEdit: true, requireLintCleanAtEnd: true }
    );
    expect(goodTrajectory.passed).toBe(true);

    const badTrajectory = gradeAgentTrajectory(
      [
        {
          id: '1',
          toolName: 'update_layers_batch',
          label: 'Edit',
          status: 'success',
          summary: 'Same',
          durationMs: 5,
          timestamp: 1,
        },
        {
          id: '2',
          toolName: 'update_layers_batch',
          label: 'Edit',
          status: 'success',
          summary: 'Same',
          durationMs: 5,
          timestamp: 2,
        },
        {
          id: '3',
          toolName: 'design_lint_gate',
          label: 'Lint',
          status: 'error',
          summary: 'Failed',
          durationMs: 2,
          timestamp: 3,
        },
      ],
      { requireInspectBeforeEdit: true, requireLintCleanAtEnd: true }
    );
    expect(badTrajectory.passed).toBe(false);
    expect(badTrajectory.redundantLoops).toBe(1);
    expect(badTrajectory.reasons).toContain('mutated_without_inspecting_canvas');
    expect(badTrajectory.reasons).toContain('ended_with_failing_design_lint');

    const toolGrade = gradeToolCallAccuracy(
      [
        { name: 'update_layers_batch', args: { patches: [{ id: 'txt_1', updates: { color: '#FFD700' } }] } },
        { name: 'update_layers_batch', args: { patches: [{ id: 'hallucinated_99', updates: { color: '#FFF' } }] } },
      ],
      ['txt_1', 'txt_2'],
      ['inspect_canvas', 'update_layers_batch']
    );
    expect(toolGrade.passed).toBe(false);
    expect(toolGrade.hallucinatedLayerIds).toEqual(['hallucinated_99']);
  });

  it('passes multi-turn user simulation personas (Church Media Lead & Lagos Club Promoter)', async () => {
    const sims = await runMultiTurnUserSimulations();
    expect(sims).toHaveLength(2);
    for (const sim of sims) {
      expect(sim.notes).toEqual([]);
      expect(sim.passed).toBe(true);
      expect(sim.finalCriticScore).toBeGreaterThanOrEqual(75);
    }
  });

  it('runs Agent-as-a-Judge holistic evaluation across a multi-format campaign pack', async () => {
    const base = HUMAN_CALIBRATION_DATASET[0].artboard;
    const pack = await runBatchPackAgentJob(base, {
      packName: 'Sunday & Vigil Pack',
      events: [
        { title: 'SUNDAY GLORY', date: 'Sun Dec 27', time: '8AM', minister: 'Pastor David' },
        { title: 'NIGHT OF FIRE', date: 'Fri Jan 1', time: '10PM', minister: 'Pastor David' },
      ],
      sizes: DEFAULT_WEEKLY_CHURCH_SIZES,
    });

    const campaignJudge = evaluateCampaignPackConsistency(pack.generatedArtboards, {
      generatorModel: 'google/gemini-2.5-pro',
    });
    expect(campaignJudge.artboardCount).toBe(6);
    expect(campaignJudge.judgeModel).not.toContain('google');
    expect(campaignJudge.paletteConsistencyScore).toBe(100);
    expect(campaignJudge.typographyConsistencyScore).toBe(100);
    expect(campaignJudge.verdict).toBe('approve');
  });

  it('tracks Online Eval production traces and exports rejected turns as Golden Eval regression cases', () => {
    recordAgentTurnTrace({
      messageId: 'm1',
      promptSnippet: 'Make the headline gold and bigger',
      didMutate: true,
      toolCount: 2,
      hadLintFailure: false,
      changeCount: 2,
    });
    recordAgentTurnTrace({
      messageId: 'm2',
      promptSnippet: 'Redesign church flyer with dark purple bg',
      didMutate: true,
      toolCount: 4,
      hadLintFailure: true,
      changeCount: 2,
    });
    recordUserChangeRejection('m2', false);

    const summary = getOnlineEvalSummary();
    expect(summary.totalTurns).toBe(2);
    expect(summary.changeRejectionRate).toBe(0.25);
    expect(summary.lintFailureRate).toBe(0.5);

    const exported = exportRejectedTurnsAsGoldenCases();
    expect(exported).toHaveLength(1);
    expect(exported[0].prompt).toContain('Redesign church flyer');
  });
});
