import React, { useState, useCallback } from 'react';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { Icons } from '../../constants';
import { analyticsService } from '../../services/analyticsService';
import { authFetch } from '../../utils/authFetch';
import { log } from '../../utils/log';

import { ModalWrapper } from './ModalWrapper';

const FEEDBACK_TYPES = [
  { id: 'bug', label: 'Bug' },
  { id: 'feature', label: 'Feature' },
  { id: 'other', label: 'Other' },
] as const;

export const FeedbackModal: React.FC = () => {
  const { showFeedbackModal, setShowFeedbackModal, addToast, user } = useStore(
    useShallow((state) => ({
      showFeedbackModal: state.showFeedbackModal,
      setShowFeedbackModal: state.setShowFeedbackModal,
      addToast: state.addToast,
      user: state.user,
    }))
  );
  const [type, setType] = useState<'bug' | 'feature' | 'other'>('feature');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = useCallback(() => {
    setShowFeedbackModal(false);
  }, [setShowFeedbackModal]);

  const submitFeedback = useCallback(async () => {
    const trimmed = message.trim();
    if (!trimmed || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      const entry = {
        id: crypto.randomUUID(),
        type,
        message: trimmed,
        userId: user?.id || 'anonymous',
        userEmail: user?.email || null,
        route: window.location.pathname,
        createdAt: new Date().toISOString(),
      };

      const response = await authFetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      });

      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload?.error || `Feedback submission failed (${response.status})`);
      }

      try {
        const existing = JSON.parse(localStorage.getItem('kreathief_feedback_log') || '[]');
        localStorage.setItem(
          'kreathief_feedback_log',
          JSON.stringify([{ ...entry, synced: true }, ...existing].slice(0, 100))
        );
      } catch {
        // Ignore storage quota errors
      }

      analyticsService.track('feedback_submitted', { type, message_length: trimmed.length, route: entry.route });
      addToast('Feedback sent. Thank you.', 'success');
      setMessage('');
      setShowFeedbackModal(false);
    } catch (err: any) {
      log.warn('[FeedbackModal] Failed to submit feedback to backend', err);
      addToast(err?.message || 'Could not deliver feedback right now. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [addToast, isSubmitting, message, setShowFeedbackModal, type, user]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitFeedback();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void submitFeedback();
    }
  };

  const activeRoute = typeof window !== 'undefined' ? window.location.pathname : '/';

  return (
    <ModalWrapper
      isOpen={showFeedbackModal}
      onClose={handleClose}
      maxWidth="max-w-[440px]"
      showCloseButton={false}
      ariaLabel="Feedback"
    >
      <div className="bg-[#111114] rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.07]">
          <h2 className="text-[14px] font-semibold text-zinc-100 tracking-[-0.01em]">Feedback</h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Modal"
            className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div
              role="radiogroup"
              aria-label="Feedback type"
              className="inline-flex p-0.5 rounded-lg bg-[#0A0A0C] border border-white/[0.07]"
            >
              {FEEDBACK_TYPES.map((item) => {
                const active = type === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setType(item.id)}
                    className={`px-3 py-1 rounded-[6px] text-xs font-medium transition-colors cursor-pointer ${
                      active ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <span
              className="text-[11px] font-mono text-zinc-500 truncate max-w-[140px]"
              title={`Included route: ${activeRoute}`}
            >
              {activeRoute}
            </span>
          </div>

          <textarea
            autoFocus
            aria-label="Feedback details"
            className="w-full h-32 bg-[#0A0A0C] border border-white/[0.08] focus:border-white/25 rounded-lg p-3 text-[13px] text-zinc-100 placeholder-zinc-500 outline-none transition-colors resize-none leading-relaxed"
            placeholder={
              type === 'bug'
                ? 'What broke and how can we reproduce it?'
                : type === 'feature'
                  ? 'Describe the workflow or tool you want to see...'
                  : 'What is on your mind?'
            }
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
          />

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] text-zinc-500">
              <kbd className="font-mono text-zinc-400">Ctrl</kbd> + <kbd className="font-mono text-zinc-400">Enter</kbd>{' '}
              to send
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!message.trim() || isSubmitting}
                className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSubmitting ? 'Sending...' : 'Submit feedback'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </ModalWrapper>
  );
};
