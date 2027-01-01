/**
 * Online Evals — Production Trace, Outcome & Critic Telemetry Flywheel.
 *
 * Tracks:
 *  - Keep / Edit / Export / Delete / Undo signals per generation (#24)
 *  - Prompt version + actual executed model per trace (#25, #8)
 *  - How often the real VLM visual critic actually ran vs rule fallback (#17)
 */

import { getPromptVersion } from '../../config/promptVersions';

export type GenerationOutcome = 'pending' | 'kept' | 'edited' | 'exported' | 'deleted' | 'undone';
export type CriticExecutionSource = 'vlm' | 'rule_fallback' | 'none';

export interface OnlineEvalTrace {
  id: string;
  messageId: string;
  timestamp: number;
  promptSnippet: string;
  promptVersion: string;
  executedModel?: string;
  didMutate: boolean;
  toolCount: number;
  hadLintFailure: boolean;
  changeCount: number;
  rejectedChangeCount: number;
  revertedWholeTurn: boolean;
  outcome: GenerationOutcome;
  criticSource: CriticExecutionSource;
}

export interface CriticTelemetryCounters {
  vlmRuns: number;
  ruleFallbacks: number;
  lastJudgeModel?: string;
  lastUpdatedAt: number;
}

export interface OnlineEvalSummary {
  totalTurns: number;
  mutatingTurns: number;
  changeRejectionRate: number;
  wholeTurnUndoRate: number;
  lintFailureRate: number;
  keepRate: number;
  exportRate: number;
  deleteRate: number;
  vlmCriticRunRate: number;
  vlmCriticRuns: number;
  ruleCriticFallbacks: number;
}

const STORAGE_KEY = 'kreathief_online_eval_traces_v2';
const CRITIC_STORAGE_KEY = 'kreathief_critic_telemetry_v1';
const MAX_TRACES = 150;

function readTraces(): OnlineEvalTrace[] {
  try {
    if (typeof localStorage === 'undefined') {
      return [];
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeTraces(traces: OnlineEvalTrace[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(traces.slice(-MAX_TRACES)));
    }
  } catch {
    // Ignore storage quota issues
  }
}

function readCriticCounters(): CriticTelemetryCounters {
  try {
    if (typeof localStorage === 'undefined') {
      return { vlmRuns: 0, ruleFallbacks: 0, lastUpdatedAt: 0 };
    }
    const raw = localStorage.getItem(CRITIC_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed.vlmRuns === 'number' && typeof parsed.ruleFallbacks === 'number') {
      return parsed;
    }
  } catch {
    // ignore
  }
  return { vlmRuns: 0, ruleFallbacks: 0, lastUpdatedAt: 0 };
}

function writeCriticCounters(counters: CriticTelemetryCounters): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CRITIC_STORAGE_KEY, JSON.stringify(counters));
    }
  } catch {
    // ignore
  }
}

export function clearOnlineEvalTraces(): void {
  writeTraces([]);
  writeCriticCounters({ vlmRuns: 0, ruleFallbacks: 0, lastUpdatedAt: 0 });
}

export function getOnlineEvalTraces(): OnlineEvalTrace[] {
  return readTraces().slice().reverse();
}

export function getCriticTelemetryCounters(): CriticTelemetryCounters {
  return readCriticCounters();
}

export function recordCriticExecution(source: 'vlm' | 'rule_fallback', judgeModel?: string): void {
  const counters = readCriticCounters();
  if (source === 'vlm') {
    counters.vlmRuns += 1;
  } else {
    counters.ruleFallbacks += 1;
  }
  if (judgeModel) {
    counters.lastJudgeModel = judgeModel;
  }
  counters.lastUpdatedAt = Date.now();
  writeCriticCounters(counters);
}

export function recordAgentTurnTrace(
  entry: Omit<
    OnlineEvalTrace,
    'id' | 'timestamp' | 'rejectedChangeCount' | 'revertedWholeTurn' | 'promptVersion' | 'outcome' | 'criticSource'
  > & {
    promptVersion?: string;
    outcome?: GenerationOutcome;
    criticSource?: CriticExecutionSource;
  }
): void {
  const traces = readTraces();
  traces.push({
    ...entry,
    id: `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    promptSnippet: String(entry.promptSnippet || '').slice(0, 140),
    promptVersion: entry.promptVersion || getPromptVersion('studio_agent'),
    rejectedChangeCount: 0,
    revertedWholeTurn: false,
    outcome: entry.outcome || (entry.didMutate ? 'kept' : 'pending'),
    criticSource: entry.criticSource || 'none',
  });
  writeTraces(traces);
}

export function recordGenerationOutcome(messageId: string, outcome: GenerationOutcome): void {
  const traces = readTraces();
  const idx = traces.findIndex((t) => t.messageId === messageId);
  if (idx < 0) {
    return;
  }
  traces[idx].outcome = outcome;
  if (outcome === 'undone') {
    traces[idx].revertedWholeTurn = true;
  }
  writeTraces(traces);
}

/**
 * Records a keep/edit/export/delete lifecycle signal against the most recent
 * mutating AI generation trace within the last 30 minutes (#24).
 */
export function recordLatestGenerationOutcome(outcome: GenerationOutcome, maxAgeMs = 30 * 60 * 1000): boolean {
  const traces = readTraces();
  const now = Date.now();
  for (let i = traces.length - 1; i >= 0; i--) {
    const t = traces[i];
    if (t.didMutate && now - t.timestamp <= maxAgeMs) {
      traces[i].outcome = outcome;
      if (outcome === 'undone') {
        traces[i].revertedWholeTurn = true;
      }
      writeTraces(traces);
      return true;
    }
  }
  return false;
}

export function recordUserChangeRejection(messageId: string, wholeTurn = false): void {
  const traces = readTraces();
  const idx = traces.findIndex((t) => t.messageId === messageId);
  if (idx < 0) {
    return;
  }
  if (wholeTurn) {
    traces[idx].revertedWholeTurn = true;
    traces[idx].outcome = 'undone';
  } else {
    traces[idx].rejectedChangeCount = (traces[idx].rejectedChangeCount || 0) + 1;
  }
  writeTraces(traces);
}

export function getOnlineEvalSummary(): OnlineEvalSummary {
  const traces = readTraces();
  const mutating = traces.filter((t) => t.didMutate);
  const totalChanges = mutating.reduce((acc, t) => acc + Math.max(0, t.changeCount), 0);
  const totalRejected = mutating.reduce((acc, t) => acc + Math.max(0, t.rejectedChangeCount), 0);
  const undoneTurns = mutating.filter((t) => t.revertedWholeTurn || t.outcome === 'undone').length;
  const lintFailedTurns = mutating.filter((t) => t.hadLintFailure).length;
  const keptOrExported = mutating.filter(
    (t) => t.outcome === 'kept' || t.outcome === 'edited' || t.outcome === 'exported'
  ).length;
  const exportedTurns = mutating.filter((t) => t.outcome === 'exported').length;
  const deletedTurns = mutating.filter((t) => t.outcome === 'deleted' || t.outcome === 'undone').length;

  const criticCounters = readCriticCounters();
  const totalCriticRuns = criticCounters.vlmRuns + criticCounters.ruleFallbacks;

  return {
    totalTurns: traces.length,
    mutatingTurns: mutating.length,
    changeRejectionRate: totalChanges > 0 ? totalRejected / totalChanges : 0,
    wholeTurnUndoRate: mutating.length > 0 ? undoneTurns / mutating.length : 0,
    lintFailureRate: mutating.length > 0 ? lintFailedTurns / mutating.length : 0,
    keepRate: mutating.length > 0 ? keptOrExported / mutating.length : 0,
    exportRate: mutating.length > 0 ? exportedTurns / mutating.length : 0,
    deleteRate: mutating.length > 0 ? deletedTurns / mutating.length : 0,
    vlmCriticRunRate: totalCriticRuns > 0 ? criticCounters.vlmRuns / totalCriticRuns : 0,
    vlmCriticRuns: criticCounters.vlmRuns,
    ruleCriticFallbacks: criticCounters.ruleFallbacks,
  };
}

/**
 * Exports traces where users rejected changes or undid the turn as candidate Golden Eval
 * regression cases so production failures continuously strengthen CI.
 */
export function exportRejectedTurnsAsGoldenCases(): Array<{
  id: string;
  suite: 'regression';
  prompt: string;
  promptVersion: string;
  rejectedChangeCount: number;
  revertedWholeTurn: boolean;
}> {
  return readTraces()
    .filter((t) => t.rejectedChangeCount > 0 || t.revertedWholeTurn || t.outcome === 'deleted')
    .map((t, idx) => ({
      id: `prod-reg-${String(idx + 1).padStart(2, '0')}`,
      suite: 'regression' as const,
      prompt: t.promptSnippet,
      promptVersion: t.promptVersion,
      rejectedChangeCount: t.rejectedChangeCount,
      revertedWholeTurn: t.revertedWholeTurn,
    }));
}
