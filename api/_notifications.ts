import { formatShortVersionHash, isSafeNotificationWebhookUrl } from '../utils/reviewUtils.js';
import { assertPublicUrlWithDns, type DnsLookupFn } from './_ssrf.js';

export type FeedbackNotificationEventType = 'comment_added' | 'approved' | 'changes_requested';

export interface FeedbackNotificationEvent {
  eventType: FeedbackNotificationEventType;
  projectName: string;
  projectId: string;
  shareSlug?: string;
  actorName: string;
  commentText?: string;
  pinNumber?: number;
  coordinates?: { x: number; y: number };
  versionHash?: string;
  note?: string;
  reviewUrl?: string;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildFeedbackNotificationPayload(event: FeedbackNotificationEvent): {
  subject: string;
  summary: string;
  html: string;
  webhookPayload: Record<string, unknown>;
} {
  const safeProject = (event.projectName || 'Untitled Design').trim() || 'Untitled Design';
  const safeActor = (event.actorName || 'Client Reviewer').trim() || 'Client Reviewer';
  const shortVersion = event.versionHash ? formatShortVersionHash(event.versionHash) : null;
  const coordLabel =
    event.coordinates && Number.isFinite(event.coordinates.x) && Number.isFinite(event.coordinates.y)
      ? `(${Math.round(event.coordinates.x)}, ${Math.round(event.coordinates.y)})`
      : null;

  let subject = `[Kreathief] Client feedback on "${safeProject}"`;
  let headline = 'New Client Review Feedback';
  let summary = `${safeActor} commented on "${safeProject}"`;
  const detailLines: string[] = [];

  if (event.eventType === 'approved') {
    subject = `[Kreathief] Approved for Export/Print: "${safeProject}"`;
    headline = 'Client Approved Design for Export / Print';
    summary = `${safeActor} approved "${safeProject}"${shortVersion ? ` (${shortVersion})` : ''}`;
    if (event.note) {
      detailLines.push(`Note: ${event.note}`);
    }
  } else if (event.eventType === 'changes_requested') {
    subject = `[Kreathief] Changes requested on "${safeProject}"`;
    headline = 'Client Requested Changes';
    summary = `${safeActor} requested changes on "${safeProject}"${shortVersion ? ` (${shortVersion})` : ''}`;
    if (event.note) {
      detailLines.push(`Requested changes: ${event.note}`);
    }
  } else {
    const pinPrefix = typeof event.pinNumber === 'number' ? `Pin #${event.pinNumber}` : 'Pinned comment';
    summary = `${safeActor} dropped ${pinPrefix}${coordLabel ? ` at ${coordLabel}` : ''} on "${safeProject}": "${(event.commentText || '').slice(0, 140)}"`;
    detailLines.push(`${pinPrefix}${coordLabel ? ` at ${coordLabel}` : ''}`);
    if (event.commentText) {
      detailLines.push(`Comment: ${event.commentText}`);
    }
  }

  if (shortVersion) {
    detailLines.push(`Version Hash: ${shortVersion}`);
  }
  if (event.reviewUrl) {
    detailLines.push(`Review Link: ${event.reviewUrl}`);
  }

  const fullText = [summary, ...detailLines].join('\n');

  const htmlDetails = detailLines
    .map((line) => `<li style="margin:6px 0;color:#cbd5e1;font-size:13px;">${escapeHtml(line)}</li>`)
    .join('');

  const html = `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0b0c10;color:#f8fafc;padding:24px;border-radius:12px;max-width:560px;">
  <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#22d3ee;">Kreathief Client Review</p>
  <h2 style="margin:0 0 12px 0;font-size:18px;color:#ffffff;">${escapeHtml(headline)}</h2>
  <p style="margin:0 0 14px 0;font-size:14px;line-height:1.5;color:#e2e8f0;">${escapeHtml(summary)}</p>
  ${htmlDetails ? `<ul style="margin:0 0 16px 0;padding-left:18px;">${htmlDetails}</ul>` : ''}
  ${
    event.reviewUrl
      ? `<a href="${escapeHtml(event.reviewUrl)}" style="display:inline-block;padding:10px 16px;background:#7d2ae8;color:#ffffff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:700;">Open Review Studio</a>`
      : ''
  }
</div>`.trim();

  const webhookPayload: Record<string, unknown> = {
    event: `review.${event.eventType}`,
    project: {
      id: event.projectId,
      name: safeProject,
    },
    shareSlug: event.shareSlug || null,
    actor: safeActor,
    versionHash: event.versionHash || null,
    shortVersionHash: shortVersion,
    details: {
      commentText: event.commentText || null,
      pinNumber: event.pinNumber ?? null,
      coordinates: event.coordinates || null,
      note: event.note || null,
    },
    reviewUrl: event.reviewUrl || null,
    timestamp: new Date().toISOString(),
    text: fullText,
    content: fullText,
  };

  return { subject, summary, html, webhookPayload };
}

export interface NotificationDispatchResult {
  emailSent: boolean;
  webhookSent: boolean;
  errors: string[];
}

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function dispatchDesignerNotification(opts: {
  event: FeedbackNotificationEvent;
  notifyEmail?: string | null;
  notifyWebhookUrl?: string | null;
  fetchImpl?: typeof fetch;
  dnsLookupImpl?: DnsLookupFn;
}): Promise<NotificationDispatchResult> {
  const fetcher = opts.fetchImpl || fetch;
  const built = buildFeedbackNotificationPayload(opts.event);
  let emailSent = false;
  let webhookSent = false;
  const errors: string[] = [];

  const tasks: Array<Promise<void>> = [];

  const webhookUrl = (opts.notifyWebhookUrl || '').trim();
  if (webhookUrl) {
    const check = isSafeNotificationWebhookUrl(webhookUrl);
    if (!check.safe || !check.normalizedUrl) {
      errors.push(check.reason || 'Unsafe webhook URL blocked');
    } else {
      const dnsCheck = await assertPublicUrlWithDns(check.normalizedUrl, {
        allowedProtocols: new Set(['https:']),
        requireDotInHostname: true,
        dnsLookup: opts.dnsLookupImpl,
      });
      if (!dnsCheck.safe) {
        errors.push(dnsCheck.reason || 'Unsafe webhook URL blocked after DNS resolution');
      } else {
        const targetUrl = check.normalizedUrl;
        tasks.push(
          (async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 4000);
            try {
              const res = await fetcher(targetUrl, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-Kreathief-Event': `review.${opts.event.eventType}`,
                },
                body: JSON.stringify(built.webhookPayload),
                redirect: 'error',
                signal: controller.signal,
              });
              if (res.ok) {
                webhookSent = true;
              } else {
                errors.push(`Webhook returned HTTP ${res.status}`);
              }
            } catch (err) {
              errors.push(err instanceof Error ? err.message : 'Webhook request failed');
            } finally {
              clearTimeout(timer);
            }
          })()
        );
      }
    }
  }

  const email = (opts.notifyEmail || '').trim();
  const resendKey = typeof process !== 'undefined' ? process.env.RESEND_API_KEY : undefined;
  if (email && BASIC_EMAIL_REGEX.test(email) && resendKey) {
    const fromAddr = process.env.RESEND_FROM_EMAIL || 'Kreathief <notifications@kreathief.com>';
    tasks.push(
      (async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        try {
          const res = await fetcher('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromAddr,
              to: [email],
              subject: built.subject,
              html: built.html,
              text: built.summary,
            }),
            signal: controller.signal,
          });
          if (res.ok) {
            emailSent = true;
          } else {
            errors.push(`Resend returned HTTP ${res.status}`);
          }
        } catch (err) {
          errors.push(err instanceof Error ? err.message : 'Email notification failed');
        } finally {
          clearTimeout(timer);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return { emailSent, webhookSent, errors };
}

/**
 * Lightweight transactional email helper (receipts, failed-payment dunning) via Resend.
 * Fail-open: never throws or blocks webhook responses.
 */
export async function sendTransactionalBillingEmail(opts: {
  to?: string | null;
  subject: string;
  headline: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): Promise<boolean> {
  const to = (opts.to || '').trim();
  const resendKey = typeof process !== 'undefined' ? process.env.RESEND_API_KEY : undefined;
  if (!to || !BASIC_EMAIL_REGEX.test(to) || !resendKey) {
    return false;
  }
  const fromAddr = process.env.RESEND_FROM_EMAIL || 'Kreathief <notifications@kreathief.com>';
  const ctaHtml =
    opts.ctaLabel && opts.ctaUrl
      ? `<p style="margin-top:20px;"><a href="${opts.ctaUrl}" style="display:inline-block;padding:10px 18px;background:#111113;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:13px;">${opts.ctaLabel}</a></p>`
      : '';
  const html = `<div style="font-family:Inter,system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#111113;"><h2 style="margin:0 0 12px;font-size:18px;">${opts.headline}</h2><p style="margin:0;line-height:1.6;color:#3f3f46;font-size:14px;">${opts.body}</p>${ctaHtml}<p style="margin-top:24px;font-size:12px;color:#71717a;">Street Heart Technologies (Kreathief) — support@kreathief.com</p></div>`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [to],
        subject: opts.subject,
        html,
        text: `${opts.headline}\n\n${opts.body}${opts.ctaUrl ? `\n\n${opts.ctaUrl}` : ''}`,
      }),
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
