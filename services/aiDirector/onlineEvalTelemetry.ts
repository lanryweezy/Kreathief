/**
 * Online Evals — Production Trace & User-Rejection Flywheel (Enterprise Eval Technique #15)
 *
 * Logs lightweight, anonymized agent turn traces (tool count, lint violations, per-change
 * rejections, full-turn undos) into a bounded local ring buffer so real production
 * rejections automatically surface reject rates and export ready-to-add Golden Eval cases.
 */

export interface OnlineEvalTrace {
  id: string;
  messageId: string;
  timestamp: number;
  promptSnippet: string;
  didMutate: boolean;
  toolCount: number;
  hadLintFailure: boolean;
  changeCount: number;
  rejectedChangeCount: number;
  revertedWholeTurn: boolean;
}

export interface OnlineEvalSummary {
  totalTurns: number;
  mutatingTurns: number;
  changeRejectionRate: number;
  wholeTurnUndoRate: number;
  lintFailureRate: number;
}

const STORAGE_KEY = 'kreathief_online_eval_traces_v1';
const MAX_TRACES = 100;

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

export function clearOnlineEvalTraces(): void {
  writeTraces([]);
}

export function getOnlineEvalTraces(): OnlineEvalTrace[] {
  return readTraces().slice().reverse();
}

export function recordAgentTurnTrace(
  entry: Omit<OnlineEvalTrace, 'id' | 'timestamp' | 'rejectedChangeCount' | 'revertedWholeTurn'>
): void {
  const traces = readTraces();
  traces.push({
    ...entry,
    id: `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    promptSnippet: String(entry.promptSnippet || '').slice(0, 140),
    rejectedChangeCount: 0,
    revertedWholeTurn: false,
  });
  writeTraces(traces);
}

export function recordUserChangeRejection(messageId: string, wholeTurn = false): void {
  const traces = readTraces();
  const idx = traces.findIndex((t) => t.messageId === messageId);
  if (idx < 0) {
    return;
  }
  if (wholeTurn) {
    traces[idx].revertedWholeTurn = true;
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
  const undoneTurns = mutating.filter((t) => t.revertedWholeTurn).length;
  const lintFailedTurns = mutating.filter((t) => t.hadLintFailure).length;

  return {
    totalTurns: traces.length,
    mutatingTurns: mutating.length,
    changeRejectionRate: totalChanges > 0 ? totalRejected / totalChanges : 0,
    wholeTurnUndoRate: mutating.length > 0 ? undoneTurns / mutating.length : 0,
    lintFailureRate: mutating.length > 0 ? lintFailedTurns / mutating.length : 0,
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
  rejectedChangeCount: number;
  revertedWholeTurn: boolean;
}> {
  return readTraces()
    .filter((t) => t.rejectedChangeCount > 0 || t.revertedWholeTurn)
    .map((t, idx) => ({
      id: `prod-reg-${String(idx + 1).padStart(2, '0')}`,
      suite: 'regression' as const,
      prompt: t.promptSnippet,
      rejectedChangeCount: t.rejectedChangeCount,
      revertedWholeTurn: t.revertedWholeTurn,
    }));
}
