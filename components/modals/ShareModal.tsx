import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icons } from '../../constants';
import { useDialogA11y } from './ModalWrapper';
import { useStore } from '../../store/useStore';
import { getErrorDetails } from '../../utils/errorMessages';
import { log } from '../../utils/log';
import { formatShortVersionHash, isSafeNotificationWebhookUrl } from '../../utils/reviewUtils';
import { buildRemixShareUrl } from '../../utils/remixLinkEngine';
import type { ShortShareOptions, ShortShareResult } from '../../utils/shareUtils';
import { Button } from '../Button';

interface ShareModalProps {
  onClose: () => void;
  designTitle: string;
  onGetShareLink: () => Promise<string>;
  onCreateShortLink?: (options: ShortShareOptions) => Promise<ShortShareResult>;
}

export const ShareModal: React.FC<ShareModalProps> = ({ onClose, designTitle, onGetShareLink, onCreateShortLink }) => {
  const user = useStore((s) => s.user);
  const onlineUsers = useStore((s) => s.onlineUsers);
  const addToast = useStore((s) => s.addToast);

  const [shareLink, setShareLink] = useState('');
  const [shortMeta, setShortMeta] = useState<ShortShareResult | null>(null);
  const [mode, setMode] = useState<'comment' | 'view'>('comment');
  const [password, setPassword] = useState('');
  const [expiryDays, setExpiryDays] = useState<string>('never');
  const [notifyEmail, setNotifyEmail] = useState(() => (user?.email && !user?.isGuest ? user.email : ''));
  const [notifyWebhookUrl, setNotifyWebhookUrl] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reviewCopied, setReviewCopied] = useState(false);
  const [remixCopied, setRemixCopied] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteSent, setInviteSent] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  useDialogA11y(true, onClose, modalRef);

  const handleGenerateLink = async () => {
    const trimmedWebhook = notifyWebhookUrl.trim();
    if (trimmedWebhook) {
      const webhookCheck = isSafeNotificationWebhookUrl(trimmedWebhook);
      if (!webhookCheck.safe) {
        addToast(webhookCheck.reason || 'Invalid webhook URL.', 'error');
        return;
      }
    }

    setIsGenerating(true);
    try {
      if (onCreateShortLink) {
        const parsedDays = expiryDays === 'never' ? null : Number(expiryDays);
        const result = await onCreateShortLink({
          mode,
          password: password.trim() || undefined,
          expiresInDays: parsedDays,
          notifyEmail: notifyEmail.trim() || undefined,
          notifyWebhookUrl: trimmedWebhook || undefined,
        });
        setShortMeta(result);
        setShareLink(mode === 'comment' ? result.reviewUrl : result.url);
      } else {
        const link = await onGetShareLink();
        setShortMeta(null);
        setShareLink(link);
      }
    } catch (e) {
      log.error('[ShareModal] Failed to generate share link', e);
      const details = getErrorDetails(e);
      addToast(`Failed to generate share link: ${details.message}. ${details.suggestion}`, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleInvite = () => {
    if (!inviteEmail.trim()) {
      return;
    }
    const inviteLink = shareLink || '';
    if (!inviteLink) {
      addToast('Generate a share link first', 'warning');
      return;
    }
    const subject = `Review my design "${designTitle}" on Kreathief`;
    const body = `Hey!\n\nPlease review "${designTitle}" on Kreathief and leave pinned comments or approve for print/export:\n\n${inviteLink}`;
    const trimmedEmail = inviteEmail.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      addToast('Please enter a valid email address', 'error');
      return;
    }

    const mailtoUrl = `mailto:${encodeURIComponent(trimmedEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    if (!mailtoUrl.toLowerCase().startsWith('mailto:')) {
      addToast('Invalid email URL generated', 'error');
      return;
    }

    if (mailtoUrl.length <= 2000) {
      window.location.href = mailtoUrl;
      setInviteSent(true);
      setInviteEmail('');
      addToast(`Opening your email app to invite ${trimmedEmail}`, 'success');
      setTimeout(() => setInviteSent(false), 3000);
    } else {
      const message = `Hey! Check out my design "${designTitle}" on Kreathief: ${inviteLink}`;
      navigator.clipboard
        .writeText(message)
        .then(() => {
          setInviteSent(true);
          setInviteEmail('');
          addToast(`Link too long for email apps — invite message copied. Paste it to ${trimmedEmail}`, 'info');
          setTimeout(() => setInviteSent(false), 3000);
        })
        .catch((e) => {
          const details = getErrorDetails(e);
          addToast(`Failed to copy invite link: ${details.message}. ${details.suggestion}`, 'error');
        });
    }
  };

  const modalContent = (
    <div
      ref={modalRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Share and Client Review"
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 outline-none"
      onClick={onClose}
    >
      <div
        className="bg-surface-dark-1 border border-white/[0.08] rounded-2xl shadow-elevated-lg max-w-lg w-full max-h-[90vh] overflow-y-auto flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-white/[0.06] flex items-center justify-between shrink-0">
          <h3 className="text-lg font-bold text-white flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center">
              <Icons.Send className="w-4 h-4 text-zinc-200" />
            </span>
            Share & Client Review
          </h3>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close share modal">
            <div className="text-2xl leading-none" aria-hidden="true">
              &times;
            </div>
          </Button>
        </div>

        <div className="p-6 space-y-5">
          {onlineUsers.length > 1 && (
            <div className="p-3 bg-green-900/20 border border-green-500/20 rounded-lg">
              <p className="text-xs text-green-400 font-bold mb-2">{onlineUsers.length} people currently viewing</p>
              <div className="flex -space-x-1">
                {onlineUsers.slice(0, 8).map((u) => (
                  <div
                    key={u.userId}
                    className="w-6 h-6 rounded-full border border-surface-dark-3 flex items-center justify-center text-[9px] font-bold text-white"
                    style={{ backgroundColor: u.color }}
                    title={u.userName}
                  >
                    {u.userName.charAt(0).toUpperCase()}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Access Mode & Security Controls */}
          <div className="space-y-3 rounded-xl bg-black/25 border border-white/10 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-200">Short Link Settings (/r/:slug)</span>
              <div className="flex items-center bg-surface-dark-2 rounded-lg p-0.5 border border-white/10 text-[11px]">
                <button
                  type="button"
                  onClick={() => setMode('comment')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    mode === 'comment' ? 'bg-white text-zinc-950' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Client Review
                </button>
                <button
                  type="button"
                  onClick={() => setMode('view')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    mode === 'view' ? 'bg-white/15 text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  View Only
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 mb-1">Optional Password</label>
                <input
                  data-testid="share-password-input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Leave blank for open link"
                  className="w-full bg-surface-dark-2 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 mb-1">Link Expiry</label>
                <select
                  data-testid="share-expiry-select"
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(e.target.value)}
                  aria-label="Share link expiry"
                  className="w-full bg-surface-dark-2 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-accent"
                >
                  <option value="never">Never expires</option>
                  <option value="1">24 hours</option>
                  <option value="7">7 days</option>
                  <option value="30">30 days</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 mb-1">Notify Email on Feedback</label>
                <input
                  data-testid="share-notify-email"
                  type="email"
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="designer@studio.com"
                  className="w-full bg-surface-dark-2 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-gray-400 mb-1">
                  Webhook URL (Slack / Discord)
                </label>
                <input
                  data-testid="share-notify-webhook"
                  type="url"
                  value={notifyWebhookUrl}
                  onChange={(e) => setNotifyWebhookUrl(e.target.value)}
                  placeholder="https://hooks.slack.com/..."
                  className="w-full bg-surface-dark-2 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 outline-none focus:border-accent"
                />
              </div>
            </div>
          </div>

          {/* Generate / Copy Short Share Link */}
          <div>
            {!shareLink ? (
              <Button
                variant="primary"
                onClick={handleGenerateLink}
                disabled={isGenerating}
                className="w-full"
                loading={isGenerating}
              >
                {!isGenerating && (
                  <span className="inline-flex items-center justify-center gap-2">
                    <span>Generate Short Link</span>
                    <Icons.Zap className="w-4 h-4 shrink-0" />
                  </span>
                )}
              </Button>
            ) : (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={shareLink}
                    aria-label="Share link"
                    className="flex-1 bg-surface-dark-2 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-accent"
                  />
                  <Button
                    variant="secondary"
                    onClick={copyToClipboard}
                    className={copied ? '!bg-green-600 !text-white' : ''}
                  >
                    {copied ? <Icons.Check className="w-4 h-4" /> : <Icons.Copy className="w-4 h-4" />}
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>

                {shortMeta && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded-full bg-brand-600/20 border border-brand-500/35 text-brand-200 font-semibold">
                      {shortMeta.isServerBacked ? 'Server Short Link' : 'Local Short Link'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-gray-300 font-mono">
                      {formatShortVersionHash(shortMeta.versionHash)}
                    </span>
                    {shortMeta.hasPassword && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-200">
                        Password Protected
                      </span>
                    )}
                    {shortMeta.expiresAt && (
                      <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-gray-300">
                        Expires {new Date(shortMeta.expiresAt).toLocaleDateString()}
                      </span>
                    )}
                    {shortMeta.notifyConfigured && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200">
                        Feedback Alerts Active
                      </span>
                    )}
                  </div>
                )}

                <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-cyan-100">Client Review Link (No Login Required)</p>
                    <p className="text-[11px] text-gray-400">
                      Clients can drop (x, y) pins, approve for export/print, and trigger 1-click AI edits.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        let targetReviewUrl = shortMeta?.reviewUrl;
                        if (!targetReviewUrl) {
                          const u = new URL(shareLink);
                          u.searchParams.set('review', '1');
                          u.searchParams.set('mode', 'comment');
                          targetReviewUrl = u.toString();
                        }
                        await navigator.clipboard.writeText(targetReviewUrl);
                        setReviewCopied(true);
                        addToast('Client Review Link copied to clipboard.', 'success');
                        setTimeout(() => setReviewCopied(false), 2000);
                      } catch {
                        addToast('Could not copy review link.', 'error');
                      }
                    }}
                  >
                    {reviewCopied ? 'Copied Review Link' : 'Copy Review Link'}
                  </Button>
                </div>

                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-100">Viral Remix Link (1-Click Editable Clone)</p>
                    <p className="text-[11px] text-gray-400">
                      Anyone with this link sees a live preview and clicks Remix in Kreathief to clone every layer.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    data-testid="copy-remix-link-btn"
                    onClick={async () => {
                      try {
                        const origin =
                          typeof window !== 'undefined' ? window.location.origin : 'https://www.kreathief.com';
                        const remixUrl = shortMeta
                          ? buildRemixShareUrl(origin, shortMeta)
                          : buildRemixShareUrl(origin, shareLink);
                        await navigator.clipboard.writeText(remixUrl);
                        setRemixCopied(true);
                        addToast('Viral Remix Link copied to clipboard.', 'success');
                        setTimeout(() => setRemixCopied(false), 2000);
                      } catch {
                        addToast('Could not copy remix link.', 'error');
                      }
                    }}
                  >
                    {remixCopied ? 'Copied Remix Link' : 'Copy Remix Link'}
                  </Button>
                </div>

                {shortMeta && (
                  <button
                    type="button"
                    onClick={handleGenerateLink}
                    className="text-[11px] text-gray-400 hover:text-white underline"
                  >
                    Regenerate link with updated settings
                  </button>
                )}
              </div>
            )}
          </div>

          {shareLink && (
            <div>
              <p className="text-muted-light text-sm mb-2">Or invite someone by email:</p>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@email.com"
                  className="flex-1 bg-surface-dark-2 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-brand-600 placeholder-gray-600"
                  onKeyDown={(e) => e.key === 'Enter' && handleInvite()}
                />
                <Button
                  variant={inviteSent ? 'primary' : inviteEmail.trim() ? 'accent' : 'secondary'}
                  onClick={handleInvite}
                  disabled={!inviteEmail.trim()}
                  className={inviteSent ? '!bg-green-600 !text-white' : ''}
                >
                  {inviteSent ? <Icons.Check className="w-4 h-4" /> : <Icons.Send className="w-4 h-4" />}
                  {inviteSent ? 'Invite Ready!' : 'Send Invite'}
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="p-5 bg-surface-dark-1 border-t border-white/[0.06] flex justify-end shrink-0">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' && document.body ? createPortal(modalContent, document.body) : modalContent;
};
