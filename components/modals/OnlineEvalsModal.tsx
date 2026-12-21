import React, { useState, useEffect } from 'react';
import { Icons } from '../../constants';
import {
  clearOnlineEvalTraces,
  exportRejectedTurnsAsGoldenCases,
  getOnlineEvalSummary,
  getOnlineEvalTraces,
  type OnlineEvalSummary,
  type OnlineEvalTrace,
} from '../../services/aiDirector/onlineEvalTelemetry';
import { useStore } from '../../store/useStore';

interface OnlineEvalsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatPct(rate: number): string {
  return `${Math.round(Math.max(0, rate) * 1000) / 10}%`;
}

export const OnlineEvalsModal: React.FC<OnlineEvalsModalProps> = ({ isOpen, onClose }) => {
  const [summary, setSummary] = useState<OnlineEvalSummary>(() => getOnlineEvalSummary());
  const [traces, setTraces] = useState<OnlineEvalTrace[]>(() => getOnlineEvalTraces());

  const refresh = () => {
    setSummary(getOnlineEvalSummary());
    setTraces(getOnlineEvalTraces());
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    refresh();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const rejectedCases = exportRejectedTurnsAsGoldenCases();

  const handleExportGoldenEvals = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: 'kreathief-online-eval-telemetry',
      summary,
      cases: rejectedCases,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kreathief-golden-evals-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    useStore.getState().addToast(`Exported ${rejectedCases.length} rejected turn(s) as Golden Eval JSON.`, 'success');
  };

  const handleClear = () => {
    clearOnlineEvalTraces();
    refresh();
    useStore.getState().addToast('Cleared local Online Eval traces.', 'info');
  };

  return (
    <div
      data-testid="online-evals-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111216] border border-white/10 shadow-2xl overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
          <div>
            <div className="flex items-center gap-2">
              <Icons.Sparkles className="w-4 h-4 text-emerald-400" />
              <h2 className="text-base font-bold tracking-tight">Online Agent Evals Dashboard</h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Admin / Dev
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Live production telemetry from user rejections, full-turn undos, and Design-Lint gate failures.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Online Evals Dashboard"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-6 pt-5">
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Agent Turns</span>
            <div data-testid="eval-kpi-turns" className="text-2xl font-black mt-1 text-white">
              {summary.totalTurns}
            </div>
            <span className="text-[10px] text-zinc-500">{summary.mutatingTurns} mutating</span>
          </div>
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Rejection Rate</span>
            <div
              data-testid="eval-kpi-rejection"
              className={`text-2xl font-black mt-1 ${summary.changeRejectionRate > 0.15 ? 'text-rose-400' : 'text-emerald-400'}`}
            >
              {formatPct(summary.changeRejectionRate)}
            </div>
            <span className="text-[10px] text-zinc-500">Per-change reject</span>
          </div>
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Undo Rate</span>
            <div
              data-testid="eval-kpi-undo"
              className={`text-2xl font-black mt-1 ${summary.wholeTurnUndoRate > 0.15 ? 'text-amber-400' : 'text-emerald-400'}`}
            >
              {formatPct(summary.wholeTurnUndoRate)}
            </div>
            <span className="text-[10px] text-zinc-500">Whole-turn reverts</span>
          </div>
          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Lint Failure Rate</span>
            <div
              data-testid="eval-kpi-lint"
              className={`text-2xl font-black mt-1 ${summary.lintFailureRate > 0.1 ? 'text-amber-400' : 'text-emerald-400'}`}
            >
              {formatPct(summary.lintFailureRate)}
            </div>
            <span className="text-[10px] text-zinc-500">Design-Lint gate</span>
          </div>
        </div>

        {/* Trace Table */}
        <div className="flex-1 overflow-y-auto px-6 py-4 custom-scrollbar">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Recent Production Traces ({traces.length})
            </h3>
            <button
              type="button"
              onClick={refresh}
              className="text-[11px] font-semibold text-zinc-400 hover:text-white transition-colors"
            >
              Refresh
            </button>
          </div>

          {traces.length === 0 ? (
            <div className="p-8 rounded-xl border border-dashed border-white/10 text-center text-xs text-zinc-400">
              No agent turns recorded yet. Run an AI Copilot command on the canvas to populate live traces.
            </div>
          ) : (
            <div className="space-y-2">
              {traces.slice(0, 30).map((t) => {
                const isFlagged = t.rejectedChangeCount > 0 || t.revertedWholeTurn || t.hadLintFailure;
                return (
                  <div
                    key={t.id}
                    className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isFlagged ? 'bg-rose-500/[0.06] border-rose-500/30' : 'bg-white/[0.02] border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-100 truncate">{t.promptSnippet || '(untitled turn)'}</p>
                      <span className="text-[10px] text-zinc-500">
                        {new Date(t.timestamp).toLocaleString()} · {t.toolCount} tool(s) · {t.changeCount} change(s)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {t.hadLintFailure && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300">
                          Lint Fail
                        </span>
                      )}
                      {t.rejectedChangeCount > 0 && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300">
                          {t.rejectedChangeCount} Rejected
                        </span>
                      )}
                      {t.revertedWholeTurn && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600/30 text-rose-200">
                          Undone
                        </span>
                      )}
                      {!isFlagged && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-300">
                          Accepted
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-white/10 bg-black/30">
          <button
            type="button"
            onClick={handleClear}
            disabled={traces.length === 0}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-400 hover:text-rose-300 hover:bg-white/5 disabled:opacity-40 transition-colors"
          >
            Clear Traces
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 text-zinc-300 transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              data-testid="export-golden-evals-btn"
              onClick={handleExportGoldenEvals}
              disabled={rejectedCases.length === 0}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5"
            >
              <Icons.Download className="w-3.5 h-3.5" />
              Export Rejected Turns as Golden Evals ({rejectedCases.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnlineEvalsModal;
