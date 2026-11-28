import React, { useEffect, useState } from 'react';
import { Icons } from '../../constants';
import { useStore } from '../../store/useStore';
import { commentService, type CanvasComment } from '../../services/commentService';

interface ReviewCommentsPanelProps {
  projectId?: string;
  onClose?: () => void;
}

/**
 * Client Review Comments Panel with 1-Click "Apply with AI" resolution.
 * Supports both signed-in team members and no-login guest review links.
 */
export const ReviewCommentsPanel: React.FC<ReviewCommentsPanelProps> = ({ projectId, onClose }) => {
  const storeProjectId = useStore((s) => (s as any).projectId) as string | undefined;
  const activeProjectId = projectId || storeProjectId || 'active-project';
  const user = useStore((s) => s.user);
  const addToast = useStore((s) => s.addToast);
  const resolveCommentWithAI = useStore((s) => s.resolveCommentWithAI);

  const [comments, setComments] = useState<CanvasComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [guestName, setGuestName] = useState(user?.name || 'Client Reviewer');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    commentService
      .getCanvasComments(activeProjectId)
      .then((rows) => {
        if (mounted && Array.isArray(rows)) {
          setComments(rows);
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
  }, [activeProjectId]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed) {
      return;
    }

    const optimistic: CanvasComment = {
      id: `local_cmt_${Date.now()}`,
      x: 540,
      y: 540,
      content: trimmed,
      author: { name: user?.name || guestName || 'Client Reviewer' },
      userId: user?.id || 'guest-reviewer',
      createdAt: Date.now(),
      resolved: false,
    };

    setComments((prev) => [...prev, optimistic]);
    setNewComment('');

    try {
      const saved = await commentService.addCanvasComment(
        activeProjectId,
        optimistic.userId,
        optimistic.author.name,
        user?.avatar || null,
        optimistic.x,
        optimistic.y,
        optimistic.content
      );
      if (saved) {
        setComments((prev) => prev.map((c) => (c.id === optimistic.id ? saved : c)));
      }
    } catch {
      // Keep local comment visible in guest/offline mode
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
      });
      setComments((prev) => prev.map((c) => (c.id === comment.id ? { ...c, resolved: true } : c)));
    } catch {
      addToast?.('Could not apply comment with AI.', 'error');
    } finally {
      setApplyingId(null);
    }
  };

  const unresolved = comments.filter((c) => !c.resolved);
  const resolved = comments.filter((c) => c.resolved);

  return (
    <div
      data-testid="client-review-panel"
      className="fixed inset-x-0 bottom-0 h-[72dvh] max-h-[640px] z-[260] rounded-t-2xl border-t border-white/15 shadow-2xl md:static md:inset-auto md:h-full md:max-h-none md:w-80 md:rounded-none md:border-t-0 md:border-l bg-[#111216] text-gray-100 flex flex-col"
    >
      <div className="md:hidden w-10 h-1 bg-white/20 rounded-full mx-auto mt-2 shrink-0" aria-hidden="true" />
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-white">Client Review</h3>
          <p className="text-[10px] text-gray-400">
            {unresolved.length} open - {resolved.length} resolved
          </p>
        </div>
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

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {isLoading && comments.length === 0 && (
          <p className="text-xs text-gray-500 text-center py-6">Loading review comments...</p>
        )}
        {!isLoading && comments.length === 0 && (
          <div className="text-center py-8 px-4 border border-dashed border-white/10 rounded-xl">
            <p className="text-xs font-semibold text-gray-300">No review comments yet</p>
            <p className="text-[11px] text-gray-500 mt-1">
              Pin feedback like &quot;Make the headline Playfair Display&quot; and click Apply with AI.
            </p>
          </div>
        )}

        {unresolved.map((c) => (
          <div key={c.id} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
            <div className="flex items-center justify-between text-[10px] text-gray-400">
              <span className="font-semibold text-gray-200">{c.author?.name || 'Reviewer'}</span>
              <span>{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <p className="text-xs text-gray-100 leading-relaxed">{c.content}</p>
            <div className="flex items-center gap-2 pt-1">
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
                  setComments((prev) => prev.map((item) => (item.id === c.id ? { ...item, resolved: true } : item)));
                  void commentService.resolveCanvasComment(c.id).catch(() => {});
                }}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-gray-300 transition-colors"
                title="Mark resolved"
              >
                Resolve
              </button>
            </div>
          </div>
        ))}

        {resolved.length > 0 && (
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">Resolved</p>
            {resolved.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-lg bg-white/[0.02] border border-white/5 opacity-60 text-[11px] text-gray-400 line-through"
              >
                {c.content}
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={handleAddComment}
        className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/10 space-y-2 bg-[#0d0e12]"
      >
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
            placeholder="Leave review feedback..."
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
