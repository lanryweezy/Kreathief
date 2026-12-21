import React from 'react';
import type { ChatMessage } from '../../../types';
import { useStore } from '../../../store/useStore';

interface AgentPlanCardProps {
  message: ChatMessage;
  isBusy: boolean;
  onRunAll: () => void;
  onRunStep: (index: number) => void;
  onCancel: () => void;
}

/**
 * Plan Mode checklist card: shows the proposed plan BEFORE any canvas edit.
 * Users can Run all, run a single step, or Cancel (IDE-agent style plan approval).
 */
export const AgentPlanCard: React.FC<AgentPlanCardProps> = React.memo(
  ({ message, isBusy, onRunAll, onRunStep, onCancel }) => {
    const plan = message.agentPlan;
    if (!plan) {
      return null;
    }
    const awaiting = Boolean(message.awaitingPlanApproval);
    const doneCount = plan.steps.filter((s) => s.status === 'done').length;

    return (
      <div
        data-testid="agent-plan-card"
        className="mt-2.5 rounded-2xl border border-white/12 bg-white/[0.03] p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">
            Plan {doneCount > 0 ? `(${doneCount}/${plan.steps.length} done)` : `(${plan.steps.length} steps)`}
          </span>
          {message.planResolved === 'cancelled' && (
            <span className="text-[10px] font-semibold text-zinc-500">Cancelled</span>
          )}
          {message.planResolved === 'approved' && (
            <span className="text-[10px] font-semibold text-emerald-300">Completed</span>
          )}
        </div>

        <ol className="space-y-1.5">
          {plan.steps.map((step, i) => {
            const isDone = step.status === 'done';
            return (
              <li
                key={step.id}
                className={`flex items-start gap-2 rounded-xl px-2.5 py-2 border ${
                  isDone ? 'border-emerald-500/25 bg-emerald-500/[0.06]' : 'border-white/10 bg-black/20'
                }`}
              >
                <span
                  className={`mt-0.5 w-4 h-4 shrink-0 rounded-full text-[9px] font-black flex items-center justify-center ${
                    isDone ? 'bg-emerald-400 text-zinc-950' : 'bg-white/10 text-zinc-300'
                  }`}
                >
                  {isDone ? 'OK' : i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div
                    className={`text-[11.5px] leading-snug ${isDone ? 'text-zinc-400 line-through' : 'text-zinc-100'}`}
                  >
                    {step.title}
                  </div>
                  {step.detail && <div className="text-[10px] text-zinc-500 mt-0.5">{step.detail}</div>}
                </div>
                {awaiting && !isDone && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onRunStep(i)}
                    data-testid={`agent-plan-run-step-${i}`}
                    className="shrink-0 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-white transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    Run
                  </button>
                )}
              </li>
            );
          })}
        </ol>

        {awaiting && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={onRunAll}
              data-testid="agent-plan-run-all"
              className="flex-1 py-1.5 rounded-xl bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-[11px] font-bold transition-colors disabled:opacity-40 cursor-pointer"
            >
              {doneCount > 0 ? 'Run remaining steps' : 'Run all steps'}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={onCancel}
              data-testid="agent-plan-cancel"
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-300 transition-colors disabled:opacity-40 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    );
  }
);
AgentPlanCard.displayName = 'AgentPlanCard';

interface AgentChangeSetCardProps {
  message: ChatMessage;
  onReject: (changeId: string) => void;
  onAcceptAll: () => void;
}

const KIND_BADGE: Record<string, string> = {
  added: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  removed: 'bg-red-500/15 text-red-300 border-red-400/30',
  modified: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  background: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
};

/**
 * Per-change Accept / Reject list for an AI turn. Hovering an item highlights the layer on canvas;
 * Reject reverts only that change while keeping every other edit from the turn.
 */
export const AgentChangeSetCard: React.FC<AgentChangeSetCardProps> = React.memo(
  ({ message, onReject, onAcceptAll }) => {
    const changes = message.changeSet || [];
    const [expanded, setExpanded] = React.useState(changes.length <= 4);
    if (changes.length === 0) {
      return null;
    }
    const rejected = new Set(message.rejectedChangeIds || []);
    const keptCount = changes.filter((c) => !rejected.has(c.id)).length;
    const visible = expanded ? changes : changes.slice(0, 4);

    const highlight = (layerId?: string) => {
      useStore.getState().setHoveredLayerId?.(layerId || null);
    };

    return (
      <div
        data-testid="agent-changeset-card"
        className="mt-2.5 rounded-2xl border border-white/12 bg-white/[0.03] p-3 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">
            {changes.length} change{changes.length === 1 ? '' : 's'} {'\u00b7'} {keptCount} kept
          </span>
          {!message.changesAccepted ? (
            <button
              type="button"
              onClick={onAcceptAll}
              data-testid="agent-changes-accept-all"
              className="px-2 py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[10px] font-bold text-emerald-200 transition-colors cursor-pointer"
            >
              Keep all
            </button>
          ) : (
            <span className="text-[10px] font-semibold text-emerald-300">Accepted</span>
          )}
        </div>

        <ul className="space-y-1">
          {visible.map((change) => {
            const isRejected = rejected.has(change.id);
            return (
              <li
                key={change.id}
                onMouseEnter={() => highlight(change.kind === 'removed' ? undefined : change.layerId)}
                onMouseLeave={() => highlight(undefined)}
                className={`flex items-start gap-2 rounded-xl px-2.5 py-1.5 border ${
                  isRejected ? 'border-white/5 bg-black/10 opacity-50' : 'border-white/10 bg-black/20'
                }`}
              >
                <span
                  className={`mt-0.5 shrink-0 px-1.5 py-0.5 rounded border text-[8.5px] font-black uppercase tracking-wider ${
                    KIND_BADGE[change.kind] || KIND_BADGE.modified
                  }`}
                >
                  {change.kind === 'modified' ? 'edit' : change.kind === 'background' ? 'bg' : change.kind}
                </span>
                <div className="flex-1 min-w-0">
                  <div
                    className={`text-[11px] font-semibold truncate ${isRejected ? 'line-through text-zinc-500' : 'text-zinc-100'}`}
                  >
                    {change.label}
                  </div>
                  {change.details.length > 0 && (
                    <div className="text-[10px] text-zinc-500 truncate">{change.details.join(' \u00b7 ')}</div>
                  )}
                </div>
                {!isRejected && !message.changesAccepted ? (
                  <button
                    type="button"
                    onClick={() => onReject(change.id)}
                    data-testid={`agent-change-reject-${change.id}`}
                    className="shrink-0 px-2 py-0.5 rounded-lg bg-white/5 hover:bg-red-500/20 border border-white/10 hover:border-red-400/40 text-[10px] font-bold text-zinc-300 hover:text-red-200 transition-colors cursor-pointer"
                    title="Undo only this change"
                  >
                    Reject
                  </button>
                ) : isRejected ? (
                  <span className="shrink-0 text-[9.5px] font-semibold text-zinc-500">Reverted</span>
                ) : null}
              </li>
            );
          })}
        </ul>

        {changes.length > 4 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[10px] font-semibold text-zinc-400 hover:text-white cursor-pointer"
          >
            {expanded ? 'Show fewer' : `Show all ${changes.length} changes`}
          </button>
        )}
      </div>
    );
  }
);
AgentChangeSetCard.displayName = 'AgentChangeSetCard';
