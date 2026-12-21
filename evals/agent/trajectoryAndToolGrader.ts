/**
 * Trajectory & Tool-Call Accuracy Graders (Enterprise Eval Techniques #8 & #9)
 *
 * Grades HOW the agent reached its answer, not just the final state:
 *   - Max step budget compliance
 *   - No redundant identical tool-call loops
 *   - Design-Lint Finish Gate recovery (if lint triggered, did the agent repair it?)
 *   - Valid tool names, valid argument objects, and zero hallucinated layer IDs
 */

import type { AgentToolStep } from '../../types';

export interface TrajectoryExpectations {
  maxSteps?: number;
  requireInspectBeforeEdit?: boolean;
  requireLintCleanAtEnd?: boolean;
}

export interface TrajectoryGrade {
  passed: boolean;
  stepCount: number;
  redundantLoops: number;
  inspectedBeforeMutating: boolean;
  reasons: string[];
}

const READ_TOOLS = new Set([
  'inspect_canvas',
  'search_stock_photos',
  'search_vector_icons',
  'search_studio_3d_assets',
  'search_3d_cutouts',
  'design_lint',
  'design_lint_gate',
]);

export function gradeAgentTrajectory(
  steps: AgentToolStep[],
  expectations: TrajectoryExpectations = {}
): TrajectoryGrade {
  const maxSteps = expectations.maxSteps ?? 12;
  const reasons: string[] = [];
  let redundantLoops = 0;

  if (steps.length > maxSteps) {
    reasons.push(`step_budget_exceeded(${steps.length}>${maxSteps})`);
  }

  for (let i = 1; i < steps.length; i++) {
    if (
      steps[i].toolName === steps[i - 1].toolName &&
      steps[i].summary === steps[i - 1].summary &&
      !READ_TOOLS.has(steps[i].toolName)
    ) {
      redundantLoops++;
    }
  }
  if (redundantLoops > 0) {
    reasons.push(`redundant_tool_loop(${redundantLoops})`);
  }

  let sawInspect = false;
  let mutatedBeforeInspect = false;
  for (const s of steps) {
    if (s.toolName === 'inspect_canvas') {
      sawInspect = true;
    } else if (!READ_TOOLS.has(s.toolName) && !sawInspect) {
      mutatedBeforeInspect = true;
    }
  }
  if (expectations.requireInspectBeforeEdit && mutatedBeforeInspect) {
    reasons.push('mutated_without_inspecting_canvas');
  }

  if (expectations.requireLintCleanAtEnd) {
    const lastLint = [...steps]
      .reverse()
      .find((s) => s.toolName === 'design_lint' || s.toolName === 'design_lint_gate');
    if (lastLint && lastLint.status === 'error') {
      reasons.push('ended_with_failing_design_lint');
    }
  }

  return {
    passed: reasons.length === 0,
    stepCount: steps.length,
    redundantLoops,
    inspectedBeforeMutating: !mutatedBeforeInspect,
    reasons,
  };
}

export interface RecordedToolCall {
  name: string;
  args: Record<string, any>;
}

export interface ToolCallAccuracyGrade {
  passed: boolean;
  totalCalls: number;
  unknownTools: string[];
  hallucinatedLayerIds: string[];
  invalidArgCalls: number;
  accuracyRate: number;
}

export function gradeToolCallAccuracy(
  calls: RecordedToolCall[],
  validLayerIds: Iterable<string>,
  allowedToolNames: Iterable<string>
): ToolCallAccuracyGrade {
  const validIds = new Set(validLayerIds);
  const allowedTools = new Set(allowedToolNames);
  const unknownTools: string[] = [];
  const hallucinatedLayerIds: string[] = [];
  let invalidArgCalls = 0;
  let validCalls = 0;

  for (const call of calls) {
    let callValid = true;
    if (!allowedTools.has(call.name)) {
      unknownTools.push(call.name);
      callValid = false;
    }
    if (!call.args || typeof call.args !== 'object') {
      invalidArgCalls++;
      callValid = false;
    } else {
      const referencedIds: string[] = [];
      if (typeof call.args.layerId === 'string') {
        referencedIds.push(call.args.layerId);
      }
      if (Array.isArray(call.args.layerIds)) {
        referencedIds.push(...call.args.layerIds.map(String));
      }
      if (Array.isArray(call.args.deleteLayerIds)) {
        referencedIds.push(...call.args.deleteLayerIds.map(String));
      }
      if (Array.isArray(call.args.patches)) {
        for (const p of call.args.patches) {
          if (p && typeof p.id === 'string') {
            referencedIds.push(p.id);
          }
        }
      }
      for (const id of referencedIds) {
        if (!validIds.has(id)) {
          hallucinatedLayerIds.push(id);
          callValid = false;
        }
      }
    }
    if (callValid) {
      validCalls++;
    }
  }

  const total = calls.length;
  return {
    passed: unknownTools.length === 0 && hallucinatedLayerIds.length === 0 && invalidArgCalls === 0,
    totalCalls: total,
    unknownTools,
    hallucinatedLayerIds,
    invalidArgCalls,
    accuracyRate: total > 0 ? validCalls / total : 1,
  };
}
