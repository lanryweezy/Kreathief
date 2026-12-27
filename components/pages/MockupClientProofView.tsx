import React, { useMemo, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Icons } from '../../constants';
import {
  addPinCommentToClientProof,
  loadClientProof,
  setClientProofDecision,
  type MockupClientProof,
} from '../../utils/mockupClientProof';

/**
 * Interactive View-Only Client Proof Route (`/mockup-proof?id=...`) (Pillar 2, Item 16)
 * Clients can inspect Front / Back / Sleeve / Packaging views, click anywhere to leave
 * numbered pinned approval comments, and approve or request revisions — ZERO account required.
 */
export const MockupClientProofView: React.FC = () => {
  const location = useLocation();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const proofId = params.get('id');

  const [proof, setProof] = useState<MockupClientProof | null>(() => loadClientProof(proofId, location.hash));
  const [activeViewId, setActiveViewId] = useState<string>(() => proof?.views[0]?.id || '');
  const [pendingPin, setPendingPin] = useState<{ xPct: number; yPct: number } | null>(null);
  const [reviewerName, setReviewerName] = useState<string>('');
  const [commentText, setCommentText] = useState<string>('');
  const [copiedFeedback, setCopiedFeedback] = useState<boolean>(false);

  const activeView = useMemo(
    () => proof?.views.find((v) => v.id === activeViewId) || proof?.views[0] || null,
    [proof, activeViewId]
  );

  const activeViewComments = useMemo(
    () => (proof?.comments || []).filter((c) => c.viewId === activeView?.id),
    [proof, activeView]
  );

  if (!proof || !activeView) {
    return (
      <div
        data-testid="mockup-client-proof-empty"
        className="min-h-screen bg-[#09090B] text-white flex flex-col items-center justify-center p-6 text-center gap-4"
      >
        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
          <Icons.Eye className="w-6 h-6 text-zinc-200" />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h1 className="text-lg font-bold tracking-tight">Client Proof Link Not Found</h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            This mockup proof link may have expired or was opened on a different browser without an embedded payload.
            Ask your designer to generate a fresh Client Proof Link from Kreathief Mockup Studio.
          </p>
        </div>
        <Link
          to="/"
          className="px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 transition-colors"
        >
          Open Kreathief Studio
        </Link>
      </div>
    );
  }

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    setPendingPin({ xPct, yPct });
  };

  const handleSubmitPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingPin || !commentText.trim()) {
      return;
    }
    const updated = addPinCommentToClientProof(proof.id, {
      viewId: activeView.id,
      xPct: pendingPin.xPct,
      yPct: pendingPin.yPct,
      author: reviewerName.trim() || 'Client Reviewer',
      text: commentText.trim(),
    });
    if (updated) {
      setProof(updated);
      setPendingPin(null);
      setCommentText('');
    }
  };

  const handleDecision = (decision: 'approved' | 'changes_requested') => {
    const updated = setClientProofDecision(proof.id, decision, reviewerName.trim() || 'Client Reviewer');
    if (updated) {
      setProof(updated);
    }
  };

  const handleCopySummary = async () => {
    const lines = [
      `Client Proof: ${proof.title} (${proof.brandName})`,
      `Status: ${proof.status.toUpperCase()}${proof.approvedBy ? ` by ${proof.approvedBy}` : ''}`,
      `Product: ${proof.specs.productName}`,
      `Comments (${proof.comments.length}):`,
      ...proof.comments.map((c, idx) => {
        const viewLabel = proof.views.find((v) => v.id === c.viewId)?.label || c.viewId;
        return `  #${idx + 1} [${viewLabel} @ ${c.xPct}%, ${c.yPct}%] ${c.author}: ${c.text}`;
      }),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedFeedback(true);
      window.setTimeout(() => setCopiedFeedback(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted test/browser contexts
    }
  };

  return (
    <div data-testid="mockup-client-proof-page" className="min-h-screen bg-[#09090B] text-white flex flex-col">
      {/* Top Client Proof Header */}
      <header className="px-6 py-3.5 border-b border-white/10 bg-[#0E0E12] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="px-2.5 py-1 rounded-lg bg-white text-zinc-950 text-[11px] font-black tracking-tight">
            KREATHIEF
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-white truncate">{proof.title}</h1>
            <p className="text-[11px] text-zinc-400 truncate">
              {proof.brandName} · View-Only Client Proof · No account required
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            data-testid="client-proof-status-badge"
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
              proof.status === 'approved'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : proof.status === 'changes_requested'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : 'bg-white/5 text-zinc-300 border-white/15'
            }`}
          >
            {proof.status === 'approved'
              ? 'Approved for Production'
              : proof.status === 'changes_requested'
                ? 'Revisions Requested'
                : 'Awaiting Approval'}
          </span>

          <button
            type="button"
            data-testid="client-proof-request-changes-btn"
            onClick={() => handleDecision('changes_requested')}
            className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 border border-white/15 text-[11px] font-semibold text-zinc-200 cursor-pointer transition-colors"
          >
            Request Revisions
          </button>
          <button
            type="button"
            data-testid="client-proof-approve-btn"
            onClick={() => handleDecision('approved')}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1.5"
          >
            <Icons.Check className="w-3.5 h-3.5" />
            <span>Approve Design</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Interactive Pin Stage + Feedback Sidebar */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_360px] min-h-0">
        {/* Left: Multi-View Inspection Stage */}
        <section className="p-6 flex flex-col items-center justify-center gap-4 bg-[#09090B]">
          {/* Angle Tabs (Front / Back / Sleeve / Detail) */}
          <div className="flex items-center gap-1.5 bg-[#121218] p-1 rounded-xl border border-white/10">
            {proof.views.map((view) => (
              <button
                key={view.id}
                type="button"
                data-testid={`client-proof-view-tab-${view.id}`}
                onClick={() => {
                  setActiveViewId(view.id);
                  setPendingPin(null);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeView.id === view.id ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {view.label}
              </button>
            ))}
          </div>

          {/* Clickable Mockup Image Stage with Numbered Pins */}
          <div
            data-testid="client-proof-stage"
            onClick={handleStageClick}
            className="relative max-w-2xl w-full aspect-square rounded-2xl bg-[#121218] border border-white/15 overflow-hidden cursor-crosshair shadow-2xl flex items-center justify-center"
            title="Click anywhere on the mockup to drop an approval comment pin"
          >
            <img
              src={activeView.imageUrl}
              alt={activeView.label}
              className="w-full h-full object-contain select-none pointer-events-none"
            />

            {/* Existing Pinned Comments */}
            {activeViewComments.map((pin, idx) => (
              <div
                key={pin.id}
                data-testid={`client-proof-pin-${idx + 1}`}
                style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
                className="absolute -ml-3.5 -mt-3.5 w-7 h-7 rounded-full bg-amber-400 text-zinc-950 border-2 border-white font-bold text-xs flex items-center justify-center shadow-lg pointer-events-none"
                title={`${pin.author}: ${pin.text}`}
              >
                {idx + 1}
              </div>
            ))}

            {/* Pending Pin Marker */}
            {pendingPin && (
              <div
                style={{ left: `${pendingPin.xPct}%`, top: `${pendingPin.yPct}%` }}
                className="absolute -ml-3.5 -mt-3.5 w-7 h-7 rounded-full bg-white text-zinc-950 border-2 border-emerald-400 font-bold text-xs flex items-center justify-center shadow-xl animate-pulse pointer-events-none"
              >
                +
              </div>
            )}
          </div>

          <p className="text-[11px] text-zinc-400">
            Click anywhere on the mockup to leave a pinned review note on{' '}
            <strong className="text-zinc-200">{activeView.label}</strong>.
          </p>
        </section>

        {/* Right: Production Specs & Pinned Comments Rail */}
        <aside className="border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0E0E12] p-5 flex flex-col gap-4 overflow-y-auto">
          {/* Spec Summary */}
          <div className="p-3.5 rounded-xl bg-[#14141A] border border-white/10 space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 block">
              Production Specs
            </span>
            <div className="text-xs font-semibold text-white">{proof.specs.productName}</div>
            <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-mono text-zinc-300">
              {proof.specs.garmentColorHex && (
                <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10">
                  Color {proof.specs.garmentColorHex}
                </span>
              )}
              {proof.specs.fabricWash && (
                <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10">{proof.specs.fabricWash}</span>
              )}
              {proof.specs.printFinish && (
                <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10">{proof.specs.printFinish}</span>
              )}
              {proof.specs.dpiSummary && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  {proof.specs.dpiSummary}
                </span>
              )}
            </div>
          </div>

          {/* Reviewer Identity */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 block">
              Your Name (No Login Needed)
            </label>
            <input
              type="text"
              data-testid="client-proof-reviewer-input"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="e.g. Tunde — Brand Director"
              className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 focus:border-white/40 text-xs text-white placeholder:text-zinc-500 outline-none"
            />
          </div>

          {/* Pending Pin Form */}
          {pendingPin && (
            <form
              data-testid="client-proof-pin-form"
              onSubmit={handleSubmitPin}
              className="p-3.5 rounded-xl bg-white/[0.06] border border-white/25 space-y-2.5"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-white">
                  New Pin on {activeView.label} ({Math.round(pendingPin.xPct)}%, {Math.round(pendingPin.yPct)}%)
                </span>
                <button
                  type="button"
                  onClick={() => setPendingPin(null)}
                  className="text-zinc-400 hover:text-white text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <textarea
                data-testid="client-proof-comment-input"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                rows={3}
                placeholder="Write placement, color, or sizing feedback..."
                className="w-full px-2.5 py-2 rounded-lg bg-black/60 border border-white/15 focus:border-white/40 text-xs text-white placeholder:text-zinc-500 outline-none resize-none"
              />
              <button
                type="submit"
                data-testid="client-proof-submit-pin-btn"
                disabled={!commentText.trim()}
                className="w-full py-2 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-40 text-zinc-950 text-xs font-bold cursor-pointer transition-colors"
              >
                Post Pinned Comment
              </button>
            </form>
          )}

          {/* Comments List */}
          <div className="flex-1 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                Pinned Comments ({proof.comments.length})
              </span>
              <button
                type="button"
                onClick={() => void handleCopySummary()}
                className="text-[10px] font-semibold text-zinc-300 hover:text-white underline cursor-pointer"
              >
                {copiedFeedback ? 'Copied Summary' : 'Copy Feedback'}
              </button>
            </div>

            {proof.comments.length === 0 ? (
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 text-center text-[11px] text-zinc-500">
                No comments yet. Click anywhere on the mockup to leave a pinned review note.
              </div>
            ) : (
              <div className="space-y-2">
                {proof.comments.map((c, idx) => {
                  const viewLabel = proof.views.find((v) => v.id === c.viewId)?.label || c.viewId;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setActiveViewId(c.viewId)}
                      className="p-3 rounded-xl bg-[#14141A] border border-white/10 hover:border-white/25 space-y-1 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-amber-300">
                          #{idx + 1} · {c.author}
                        </span>
                        <span className="font-mono text-zinc-500">{viewLabel}</span>
                      </div>
                      <p className="text-xs text-zinc-200 leading-relaxed">{c.text}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
};
