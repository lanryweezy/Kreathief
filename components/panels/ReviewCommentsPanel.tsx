import React, { useEffect, useMemo, useState } from 'react';
import { Icons } from '../../constants';
import { collaborationService } from '../../services/collaborationService';
import { commentService, type CanvasComment } from '../../services/commentService';
import { useStore } from '../../store/useStore';
import { computeProjectVersionHash, formatShortVersionHash } from '../../utils/reviewUtils';

interface ReviewCommentsPanelProps {
  projectId?: string;
  onClose?: () => void;
}

/**
 * Client Review Comments Panel with pinned (x, y) canvas markers,
 * 1-click "Apply with AI" resolution, designer notifications, and
 * version-locked Client Approval / Change-Request sign-off.
 */
export const ReviewCommentsPanel: React.FC<ReviewCommentsPanelProps> = ({ projectId, onClose }) => {
  const storeProjectId = useStore((s) => s.projectId);
  const projectTitle = useStore((s) => s.projectTitle);
  const activeProjectId = projectId || storeProjectId || 'active-project';
  const user = useStore((s) => s.user);
  const addToast = useStore((s) => s.addToast);
  const resolveCommentWithAI = useStore((s) => s.resolveCommentWithAI);
  const artboards = useStore((s) => s.artboards);
  const activeArtboardId = useStore((s) => s.activeArtboardId);
  const canvasBackgroundColor = useStore((s) => s.canvasBackgroundColor);
  const canvasSize = useStore((s) => s.canvasSize);

  const comments = useStore((s) => s.reviewComments);
  const setReviewComments = useStore((s) => s.setReviewComments);
  const addReviewCommentLocal = useStore((s) => s.addReviewCommentLocal);
  const updateReviewCommentLocal = useStore((s) => s.updateReviewCommentLocal);
  const isCommentPinMode = useStore((s) => s.isCommentPinMode);
  const setCommentPinMode = useStore((s) => s.setCommentPinMode);
  const pendingCommentPin = useStore((s) => s.pendingCommentPin);
  const setPendingCommentPin = useStore((s) => s.setPendingCommentPin);
  const activeCommentId = useStore((s) => s.activeCommentId);
  const setActiveCommentId = useStore((s) => s.setActiveCommentId);
  const activeShareSession = useStore((s) => s.activeShareSession);
  const reviewApproval = useStore((s) => s.reviewApproval);
  const setReviewApproval = useStore((s) => s.setReviewApproval);

  const [newComment, setNewComment] = useState('');
  const [guestName, setGuestName] = useState(user?.name || 'Client Reviewer');
  const [signoffNote, setSignoffNote] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [isSubmittingSignoff, setIsSubmittingSignoff] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentVersionHash, setCurrentVersionHash] = useState<string>(activeShareSession?.versionHash || '');

  useEffect(() => {
    let active = true;
    computeProjectVersionHash({
      artboards: artboards || [],
      canvasBackgroundColor: canvasBackgroundColor || '#ffffff',
      canvasSize: canvasSize || { width: 1080, height: 1080, name: 'Square' },
    })
      .then((hash) => {
        if (active) {
          setCurrentVersionHash(hash);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [artboards, canvasBackgroundColor, canvasSize]);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    commentService
      .getReviewFeedback({
        projectId: activeProjectId,
        shareSlug: activeShareSession?.slug,
      })
      .then((res) => {
        if (!mounted) {
          return;
        }
        setReviewComments(res.comments);
        if (res.approval) {
          setReviewApproval(res.approval);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [activeProjectId, activeShareSession?.slug, setReviewComments, setReviewApproval]);

  const activeBoard = useMemo(
    () => artboards.find((a) => a.id === activeArtboardId) || artboards[0],
    [artboards, activeArtboardId]
  );

  const reviewerDisplayName = (!user || user.isGuest ? guestName : user.name)?.trim() || 'Client Reviewer';

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed) {
      return;
    }

    const defaultX = Math.round((activeBoard?.width || canvasSize?.width || 1080) / 2);
    const defaultY = Math.round((activeBoard?.height || canvasSize?.height || 1080) / 2);
    const pinX = pendingCommentPin?.x ?? defaultX;
    const pinY = pendingCommentPin?.y ?? defaultY;
    const targetArtboardId = pendingCommentPin?.artboardId || activeBoard?.id;
    const pinNumber = comments.length + 1;

    setNewComment('');

    try {
      const result = await commentService.postReviewComment({
        projectId: activeProjectId,
        projectName: projectTitle || 'Untitled Design',
        shareSlug: activeShareSession?.slug,
        userId: user?.id || 'guest-reviewer',
        userName: reviewerDisplayName,
        userAvatar: user?.avatar || null,
        x: pinX,
        y: pinY,
        artboardId: targetArtboardId,
        layerId: pendingCommentPin?.layerId,
        pinNumber,
        content: trimmed,
      });

      addReviewCommentLocal(result.comment);
      setActiveCommentId(result.comment.id);
      setPendingCommentPin(null);

      collaborationService.broadcastReviewEvent({
        kind: 'comment',
        actorName: reviewerDisplayName,
        summary: `${reviewerDisplayName} posted pin #${pinNumber}: "${trimmed.slice(0, 80)}"`,
        comment: result.comment,
      });

      if (result.notification?.emailSent || result.notification?.webhookSent) {
        addToast?.('Feedback posted and designer notified.', 'success');
      }
    } catch {
      const fallback: CanvasComment = {
        id: `local_cmt_${Date.now()}`,
        x: pinX,
        y: pinY,
        content: trimmed,
        author: { name: reviewerDisplayName },
        userId: user?.id || 'guest-reviewer',
        createdAt: Date.now(),
        resolved: false,
        artboardId: targetArtboardId,
        layerId: pendingCommentPin?.layerId,
        pinNumber,
      };
      addReviewCommentLocal(fallback);
      setPendingCommentPin(null);
    }
  };

  const handleApplyWithAI = async (comment: CanvasComment) => {
    if (applyingId) {
      return;
    }
    setApplyingId(comment.id);
    try {
      await resolveCommentWithAI(comment.id, comment.content, {
        x: comment.x,
        y: comment.y,
        layerId: comment.layerId,
      });
      updateReviewCommentLocal(comment.id, { resolved: true, resolvedByAi: true });
      void commentService.resolveReviewComment({
        commentId: comment.id,
        projectId: activeProjectId,
        shareSlug: activeShareSession?.slug,
        resolved: true,
        resolvedByAi: true,
      });
    } catch {
      addToast?.('Could not apply comment with AI.', 'error');
    } finally {
      setApplyingId(null);
    }
  };

  const handleSignoff = async (decision: 'approved' | 'changes_requested') => {
    if (isSubmittingSignoff) {
      return;
    }
    if (decision === 'changes_requested' && !showNoteInput && !signoffNote.trim()) {
      setShowNoteInput(true);
      return;
    }
    setIsSubmittingSignoff(true);
    try {
      const versionToLock = currentVersionHash || activeShareSession?.versionHash || '';
      const result = await commentService.submitReviewSignoff({
        projectId: activeProjectId,
        projectName: projectTitle || 'Untitled Design',
        shareSlug: activeShareSession?.slug,
        decision,
        clientName: reviewerDisplayName,
        versionHash: versionToLock,
        note: signoffNote.trim() || undefined,
      });

      setReviewApproval(result.approval);
      setShowNoteInput(false);

      collaborationService.broadcastReviewEvent({
        kind: 'approval',
        actorName: reviewerDisplayName,
        summary:
          decision === 'approved'
            ? `${reviewerDisplayName} approved "${projectTitle || 'design'}" (${formatShortVersionHash(versionToLock)})`
            : `${reviewerDisplayName} requested changes on "${projectTitle || 'design'}"`,
        approval: result.approval,
      });

      if (decision === 'approved') {
        addToast?.(
          result.notification?.emailSent || result.notification?.webhookSent
            ? 'Design approved for Export / Print and designer notified.'
            : 'Design approved for Export / Print.',
          'success'
        );
      } else {
        addToast?.('Change request recorded for the designer.', 'info');
      }
    } finally {
      setIsSubmittingSignoff(false);
    }
  };

  const handleShareOnWhatsApp = async () => {
    const shareSlug = activeShareSession?.slug || activeProjectId;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.kreathief.com';
    const reviewUrl = `${origin}/editor?review=${encodeURIComponent(shareSlug)}`;
    const message = `Hi! Please review "${projectTitle || 'this design'}" on Kreathief (no login needed — tap anywhere to pin feedback or click Approve): ${reviewUrl}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    try {
      await navigator.clipboard?.writeText(reviewUrl);
    } catch {
      // Clipboard optional
    }
    if (typeof window !== 'undefined') {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }
    addToast?.('Zero-login WhatsApp review link copied and opened.', 'success');
  };

  const unresolved = comments.filter((c) => !c.resolved);
  const resolved = comments.filter((c) => c.resolved);
  const hasApprovalDrift =
    reviewApproval?.status === 'approved' &&
    Boolean(currentVersionHash) &&
    Boolean(reviewApproval.versionHash) &&
    currentVersionHash !== reviewApproval.versionHash;

  return (
    <div
      data-testid="client-review-panel"
      className="fixed inset-x-0 bottom-0 h-[72dvh] max-h-[640px] z-[260] rounded-t-2xl border-t border-white/15 shadow-2xl md:static md:inset-auto md:h-full md:max-h-none md:w-80 md:rounded-none md:border-t-0 md:border-l bg-[#111216] text-gray-100 flex flex-col"
    >
      <div className="md:hidden w-10 h-1 bg-white/20 rounded-full mx-auto mt-2 shrink-0" aria-hidden="true" />
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white">Client Review</h3>
          <p className="text-[10px] text-gray-400">
            {unresolved.length} open - {resolved.length} resolved
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="share-review-whatsapp-btn"
            onClick={() => void handleShareOnWhatsApp()}
            className="px-2 py-1.5 min-h-[32px] rounded-lg text-[10px] font-bold flex items-center gap-1 border bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-400/35 transition-colors cursor-pointer"
            title="Drop a zero-login client review link on WhatsApp so clients can pin feedback or tap Approve"
          >
            <Icons.Share className="w-3 h-3" />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            data-testid="toggle-comment-pin-mode"
            onClick={() => setCommentPinMode(!isCommentPinMode)}
            aria-pressed={isCommentPinMode}
            className={`px-2 py-1.5 min-h-[32px] rounded-lg text-[10px] font-bold flex items-center gap-1 border transition-colors ${
              isCommentPinMode
                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                : 'bg-white/5 hover:bg-white/10 text-cyan-200 border-white/10'
            }`}
            title="Click anywhere on canvas to pin feedback at exact (x, y) coordinates"
          >
            <Icons.Pin className="w-3 h-3" />
            <span>{isCommentPinMode ? 'Placing Pin...' : 'Pin'}</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Close Review Panel"
              aria-label="Close Review Panel"
            >
              <Icons.X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {isCommentPinMode && (
        <div className="px-4 py-2 bg-cyan-500/15 border-b border-cyan-400/25 text-[11px] text-cyan-200 flex items-center justify-between gap-2">
          <span>Click anywhere on the canvas to drop a feedback pin.</span>
          <button
            type="button"
            onClick={() => setCommentPinMode(false)}
            className="text-[10px] underline text-cyan-100 shrink-0"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Client Sign-Off & Version Lock Card */}
      <div
        data-testid="client-signoff-card"
        className="mx-3 mt-3 p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-2.5 shrink-0"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {reviewApproval?.status === 'approved' ? (
              <Icons.CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : reviewApproval?.status === 'changes_requested' ? (
              <Icons.Flag className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Icons.Printer className="w-4 h-4 text-gray-400 shrink-0" />
            )}
            <span className="text-[11px] font-bold text-white">
              {reviewApproval?.status === 'approved'
                ? 'Approved for Export / Print'
                : reviewApproval?.status === 'changes_requested'
                  ? 'Changes Requested'
                  : 'Sign-Off Status'}
            </span>
          </div>
          <span className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-[9px] font-mono text-gray-300">
            {formatShortVersionHash(reviewApproval?.versionHash || currentVersionHash)}
          </span>
        </div>

        {reviewApproval && reviewApproval.status !== 'pending' && (
          <div className="text-[10px] text-gray-300 space-y-0.5">
            <p>
              Signed by <span className="font-semibold text-white">{reviewApproval.clientName}</span> at{' '}
              {new Date(reviewApproval.timestamp).toLocaleString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
            {reviewApproval.note && <p className="text-gray-400 italic">&quot;{reviewApproval.note}&quot;</p>}
          </div>
        )}

        {hasApprovalDrift && (
          <div
            data-testid="approval-drift-warning"
            className="p-2 rounded-lg bg-amber-500/15 border border-amber-400/30 text-[10px] text-amber-200 flex items-center gap-1.5"
          >
            <Icons.AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>Canvas edited since approval ({formatShortVersionHash(currentVersionHash)}).</span>
          </div>
        )}

        {showNoteInput && (
          <div className="space-y-1.5">
            <input
              type="text"
              value={signoffNote}
              onChange={(e) => setSignoffNote(e.target.value)}
              placeholder="Summarize requested changes..."
              aria-label="Change request note"
              className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-amber-400"
            />
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="approve-for-export-btn"
            disabled={isSubmittingSignoff}
            onClick={() => handleSignoff('approved')}
            className="flex-1 min-h-[34px] px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors disabled:opacity-50"
          >
            {reviewApproval?.status === 'approved' && !hasApprovalDrift ? 'Re-Approve' : 'Approve for Export / Print'}
          </button>
          <button
            type="button"
            data-testid="request-changes-btn"
            disabled={isSubmittingSignoff}
            onClick={() => handleSignoff('changes_requested')}
            className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/35 text-[11px] font-semibold text-gray-200 transition-colors disabled:opacity-50"
          >
            {showNoteInput ? 'Submit' : 'Request Changes'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {isLoading && comments.length === 0 && (
          <p className="text-xs text-gray-500 text-center py-6">Loading review comments...</p>
        )}
        {!isLoading && comments.length === 0 && (
          <div className="text-center py-8 px-4 border border-dashed border-white/10 rounded-xl">
            <p className="text-xs font-semibold text-gray-300">No review comments yet</p>
            <p className="text-[11px] text-gray-500 mt-1">
              Click Pin to drop feedback directly on the artwork or post feedback below for 1-click AI resolution.
            </p>
          </div>
        )}

        {unresolved.map((c, idx) => {
          const pinNum = c.pinNumber || idx + 1;
          const isSelectedPin = activeCommentId === c.id;
          return (
            <div
              key={c.id}
              onClick={() => setActiveCommentId(c.id)}
              className={`p-3 rounded-xl border space-y-2 cursor-pointer transition-colors ${
                isSelectedPin
                  ? 'bg-cyan-500/10 border-cyan-400/45'
                  : 'bg-white/[0.04] border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] text-gray-400">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="px-1.5 py-0.5 rounded-full bg-cyan-500/25 text-cyan-200 font-bold text-[10px]">
                    #{pinNum}
                  </span>
                  <span className="font-semibold text-gray-200 truncate">{c.author?.name || 'Reviewer'}</span>
                </div>
                <span className="font-mono text-[9px] shrink-0">
                  ({Math.round(c.x)}, {Math.round(c.y)})
                </span>
              </div>
              <p className="text-xs text-gray-100 leading-relaxed">{c.content}</p>
              <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  disabled={applyingId === c.id}
                  onClick={() => handleApplyWithAI(c)}
                  className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 text-[11px] font-semibold text-cyan-100 transition-colors disabled:opacity-50"
                >
                  {applyingId === c.id ? 'Applying...' : 'Apply with AI'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateReviewCommentLocal(c.id, { resolved: true });
                    void commentService.resolveReviewComment({
                      commentId: c.id,
                      projectId: activeProjectId,
                      shareSlug: activeShareSession?.slug,
                      resolved: true,
                    });
                  }}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-gray-300 transition-colors"
                  title="Mark resolved"
                >
                  Resolve
                </button>
              </div>
            </div>
          );
        })}

        {resolved.length > 0 && (
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Resolved</p>
            {resolved.map((c, idx) => (
              <div
                key={c.id}
                className="p-2.5 rounded-lg bg-white/[0.02] border border-white/5 opacity-60 text-[11px] text-gray-400 line-through flex items-center gap-1.5"
              >
                <span className="no-underline text-[9px] font-mono text-emerald-400">#{c.pinNumber || idx + 1}</span>
                <span className="truncate">{c.content}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={handleAddComment}
        className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/10 space-y-2 bg-[#0d0e12]"
      >
        {pendingCommentPin && (
          <div
            data-testid="pending-pin-chip"
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-[10px] text-cyan-200"
          >
            <span className="truncate">
              Pin #{comments.length + 1} at ({pendingCommentPin.x}, {pendingCommentPin.y})
              {pendingCommentPin.layerName ? ` on ${pendingCommentPin.layerName}` : ''}
            </span>
            <button
              type="button"
              onClick={() => setPendingCommentPin(null)}
              aria-label="Clear pending canvas pin"
              className="text-cyan-100 hover:text-white shrink-0"
            >
              <Icons.X className="w-3 h-3" />
            </button>
          </div>
        )}
        {(!user || user.isGuest) && (
          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Your name (no login required)"
            aria-label="Reviewer name"
            className="w-full px-2.5 py-2 rounded-lg bg-white/5 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-cyan-400/50"
          />
        )}
        <div className="flex gap-1.5">
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder={pendingCommentPin ? 'Describe change at selected pin...' : 'Leave review feedback...'}
            aria-label="Review feedback comment"
            className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-white/5 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-cyan-400/50"
          />
          <button
            type="submit"
            disabled={!newComment.trim()}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white text-black text-xs font-bold hover:bg-gray-200 transition-colors disabled:opacity-40 shrink-0"
          >
            Post
          </button>
        </div>
      </form>
    </div>
  );
};
