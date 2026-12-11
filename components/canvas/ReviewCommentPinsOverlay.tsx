import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Icons } from '../../constants';
import { collaborationService } from '../../services/collaborationService';
import { commentService } from '../../services/commentService';
import { useStore } from '../../store/useStore';
import { Artboard } from '../../types';

interface ReviewCommentPinsOverlayProps {
  artboards: Artboard[];
  activeArtboardId: string | null;
  zoom: number;
}

export const ReviewCommentPinsOverlay: React.FC<ReviewCommentPinsOverlayProps> = React.memo(
  ({ artboards, activeArtboardId, zoom }) => {
    const {
      showReviewPanel,
      reviewComments,
      pendingCommentPin,
      activeCommentId,
      activeShareSession,
      projectId,
      projectTitle,
      user,
      setActiveCommentId,
      setShowReviewPanel,
      setPendingCommentPin,
      addReviewCommentLocal,
      updateReviewCommentLocal,
      resolveCommentWithAI,
      addToast,
    } = useStore(
      useShallow((s) => ({
        showReviewPanel: s.showReviewPanel,
        reviewComments: s.reviewComments,
        pendingCommentPin: s.pendingCommentPin,
        activeCommentId: s.activeCommentId,
        activeShareSession: s.activeShareSession,
        projectId: s.projectId,
        projectTitle: s.projectTitle,
        user: s.user,
        setActiveCommentId: s.setActiveCommentId,
        setShowReviewPanel: s.setShowReviewPanel,
        setPendingCommentPin: s.setPendingCommentPin,
        addReviewCommentLocal: s.addReviewCommentLocal,
        updateReviewCommentLocal: s.updateReviewCommentLocal,
        resolveCommentWithAI: s.resolveCommentWithAI,
        addToast: s.addToast,
      }))
    );

    const [inlineDraft, setInlineDraft] = useState('');
    const [submittingDraft, setSubmittingDraft] = useState(false);
    const [applyingId, setApplyingId] = useState<string | null>(null);

    const artboardMap = useMemo(() => {
      const map = new Map<string, Artboard>();
      for (const ab of artboards || []) {
        map.set(ab.id, ab);
      }
      return map;
    }, [artboards]);

    const fallbackArtboard = useMemo(() => {
      return artboardMap.get(activeArtboardId || '') || artboards[0] || null;
    }, [artboardMap, activeArtboardId, artboards]);

    const visibleComments = useMemo(() => {
      if (!showReviewPanel && reviewComments.length === 0) {
        return [];
      }
      return reviewComments;
    }, [showReviewPanel, reviewComments]);

    if (!showReviewPanel && !pendingCommentPin && visibleComments.length === 0) {
      return null;
    }

    const inverseScale = Math.max(0.55, Math.min(2.2, 1 / Math.max(zoom || 1, 0.25)));

    const handleCreatePinnedComment = async (e: React.FormEvent) => {
      e.preventDefault();
      const content = inlineDraft.trim();
      if (!pendingCommentPin || !content || submittingDraft) {
        return;
      }

      setSubmittingDraft(true);
      const nextPinNumber = reviewComments.length + 1;
      const authorName = user?.name || 'Client Reviewer';
      const userId = user?.id || 'guest-reviewer';

      try {
        const result = await commentService.postReviewComment({
          projectId: projectId || 'active-project',
          projectName: projectTitle || 'Untitled Design',
          shareSlug: activeShareSession?.slug,
          userId,
          userName: authorName,
          userAvatar: user?.avatar || null,
          x: pendingCommentPin.x,
          y: pendingCommentPin.y,
          artboardId: pendingCommentPin.artboardId,
          layerId: pendingCommentPin.layerId,
          pinNumber: nextPinNumber,
          content,
        });

        addReviewCommentLocal(result.comment);
        setActiveCommentId(result.comment.id);
        setPendingCommentPin(null);
        setInlineDraft('');
        setShowReviewPanel(true);

        collaborationService.broadcastReviewEvent({
          kind: 'comment',
          actorName: authorName,
          summary: `${authorName} pinned comment #${nextPinNumber}: "${content.slice(0, 80)}"`,
          comment: result.comment,
        });

        if (result.notification?.emailSent || result.notification?.webhookSent) {
          addToast('Pinned comment posted and designer notified.', 'success');
        } else {
          addToast(`Pinned comment #${nextPinNumber} added.`, 'success');
        }
      } finally {
        setSubmittingDraft(false);
      }
    };

    return (
      <div className="pointer-events-none">
        {visibleComments.map((comment, idx) => {
          const board = (comment.artboardId ? artboardMap.get(comment.artboardId) : undefined) || fallbackArtboard;
          if (!board) {
            return null;
          }
          const pinNum = comment.pinNumber || idx + 1;
          const posX = (board.x || 0) + (comment.x || 0);
          const posY = (board.y || 0) + (comment.y || 0);
          const isActive = activeCommentId === comment.id;

          return (
            <div
              key={comment.id}
              data-testid={`canvas-comment-pin-${pinNum}`}
              className="absolute pointer-events-auto"
              style={{
                left: `${posX}px`,
                top: `${posY}px`,
                transform: `translate(-50%, -100%) scale(${inverseScale})`,
                transformOrigin: 'bottom center',
                zIndex: isActive ? 9800 : 9400,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setActiveCommentId(isActive ? null : comment.id);
                  setShowReviewPanel(true);
                }}
                aria-label={`Review comment pin ${pinNum}: ${comment.content}`}
                className={`min-w-[28px] h-7 px-1.5 rounded-full rounded-bl-sm flex items-center justify-center text-[11px] font-bold shadow-lg border transition-transform hover:scale-110 ${
                  comment.resolved
                    ? 'bg-emerald-600/90 text-white border-emerald-300/60 opacity-75'
                    : isActive
                      ? 'bg-cyan-500 text-slate-950 border-white ring-2 ring-cyan-300/60'
                      : 'bg-[#151722] text-cyan-200 border-cyan-400/60 hover:bg-cyan-500 hover:text-slate-950'
                }`}
              >
                {comment.resolved ? <Icons.Check className="w-3.5 h-3.5" /> : `#${pinNum}`}
              </button>

              {isActive && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 rounded-2xl bg-[#11131a]/95 backdrop-blur-xl border border-white/15 p-3 shadow-2xl text-left text-white space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[10px] text-gray-400">
                    <span className="font-bold text-cyan-300">
                      Pin #{pinNum} - {comment.author?.name || 'Reviewer'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveCommentId(null)}
                      aria-label="Close pin popover"
                      className="p-0.5 text-gray-400 hover:text-white"
                    >
                      <Icons.X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-gray-100 leading-relaxed">{comment.content}</p>
                  <div className="text-[10px] font-mono text-gray-500">
                    ({Math.round(comment.x)}, {Math.round(comment.y)})
                  </div>
                  {!comment.resolved && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={applyingId === comment.id}
                        onClick={async () => {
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
                              projectId: projectId || 'active-project',
                              shareSlug: activeShareSession?.slug,
                              resolved: true,
                              resolvedByAi: true,
                            });
                          } finally {
                            setApplyingId(null);
                          }
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-[11px] font-semibold text-cyan-100 disabled:opacity-50"
                      >
                        {applyingId === comment.id ? 'Applying...' : 'Apply with AI'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateReviewCommentLocal(comment.id, { resolved: true });
                          void commentService.resolveReviewComment({
                            commentId: comment.id,
                            projectId: projectId || 'active-project',
                            shareSlug: activeShareSession?.slug,
                            resolved: true,
                          });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-gray-300"
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {pendingCommentPin &&
          (() => {
            const board = artboardMap.get(pendingCommentPin.artboardId) || fallbackArtboard;
            if (!board) {
              return null;
            }
            const posX = (board.x || 0) + pendingCommentPin.x;
            const posY = (board.y || 0) + pendingCommentPin.y;

            return (
              <div
                data-testid="pending-comment-pin"
                className="absolute pointer-events-auto"
                style={{
                  left: `${posX}px`,
                  top: `${posY}px`,
                  transform: `translate(-50%, -100%) scale(${inverseScale})`,
                  transformOrigin: 'bottom center',
                  zIndex: 9950,
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="relative flex flex-col items-center">
                  <div className="absolute -bottom-1 w-5 h-5 rounded-full bg-cyan-400/35 animate-ping pointer-events-none" />
                  <div className="w-7 h-7 rounded-full rounded-bl-sm bg-cyan-400 text-slate-950 font-black text-sm flex items-center justify-center shadow-xl border-2 border-white">
                    +
                  </div>
                </div>

                <form
                  onSubmit={handleCreatePinnedComment}
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 rounded-2xl bg-[#11131a]/95 backdrop-blur-xl border border-cyan-400/40 p-3 shadow-2xl text-white space-y-2"
                >
                  <div className="flex items-center justify-between text-[10px] text-gray-400">
                    <span className="font-semibold text-cyan-300 uppercase tracking-wider">
                      Pin #{reviewComments.length + 1} ({pendingCommentPin.x}, {pendingCommentPin.y})
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingCommentPin(null)}
                      aria-label="Dismiss pin draft"
                      className="p-0.5 text-gray-400 hover:text-white"
                    >
                      <Icons.X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {pendingCommentPin.layerName && (
                    <p className="text-[10px] text-gray-300 truncate">Target layer: {pendingCommentPin.layerName}</p>
                  )}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={inlineDraft}
                      onChange={(e) => setInlineDraft(e.target.value)}
                      placeholder="Add feedback at this spot..."
                      aria-label="Pinned feedback note"
                      autoFocus
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      type="submit"
                      disabled={!inlineDraft.trim() || submittingDraft}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold disabled:opacity-40 shrink-0"
                    >
                      {submittingDraft ? '...' : 'Pin'}
                    </button>
                  </div>
                </form>
              </div>
            );
          })()}
      </div>
    );
  }
);

ReviewCommentPinsOverlay.displayName = 'ReviewCommentPinsOverlay';
