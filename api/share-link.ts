import { requireAuth } from './_auth';
import { corsHeaders, getOrigin, handleOptions } from './_cors';
import { fetchWithTimeout } from './_fetch';
import { checkRateLimitAsync } from './_rateLimit';
import { issueReviewAccessToken } from './_reviewToken';
import { assertPublicUrlWithDns } from './_ssrf';
import {
  buildShortReviewUrl,
  computeProjectVersionHash,
  generateShortSlug,
  hashSharePassword,
  isSafeNotificationWebhookUrl,
  isShareExpired,
  isValidShortSlug,
  verifySharePassword,
} from '../utils/reviewUtils';

export const config = {
  runtime: 'edge',
};

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GUEST_MAX_PAYLOAD_BYTES = 1_500_000;
const AUTH_MAX_PAYLOAD_BYTES = 4_000_000;

function getSupabaseAdminConfig(): { url: string; serviceKey: string } | null {
  const url = (
    process.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !serviceKey) {
    return null;
  }
  return { url, serviceKey };
}

function isMissingTableStatus(status: number, bodyText: string): boolean {
  return (
    status === 404 ||
    /42P01|PGRST205|relation .*review_shares.* does not exist|Could not find the table/i.test(bodyText)
  );
}

function getClientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'anonymous';
}

function formatApprovalFromRow(row: any) {
  if (!row || !row.approval_status || row.approval_status === 'pending') {
    return null;
  }
  return {
    status: row.approval_status,
    clientName: row.approved_by || 'Client Reviewer',
    timestamp: row.approved_at ? new Date(row.approved_at).getTime() : Date.now(),
    versionHash: row.approved_version_hash || row.version_hash || '',
    note: row.approval_note || undefined,
    shareSlug: row.slug,
    projectId: row.project_id,
  };
}

function jsonResponse(payload: unknown, status: number, origin: string): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(origin, 'GET, POST, OPTIONS'),
    },
  });
}

async function fetchShareRow(admin: { url: string; serviceKey: string }, slug: string) {
  const res = await fetchWithTimeout(
    `${admin.url}/rest/v1/review_shares?slug=eq.${encodeURIComponent(slug)}&select=*&limit=1`,
    {
      method: 'GET',
      headers: {
        apikey: admin.serviceKey,
        Authorization: `Bearer ${admin.serviceKey}`,
        Accept: 'application/json',
      },
    },
    8_000
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { row: null, status: res.status, errText };
  }
  const rows = await res.json();
  return { row: Array.isArray(rows) ? rows[0] || null : null, status: 200, errText: '' };
}

async function incrementShareViews(admin: { url: string; serviceKey: string }, slug: string, currentCount: number) {
  try {
    await fetchWithTimeout(
      `${admin.url}/rest/v1/review_shares?slug=eq.${encodeURIComponent(slug)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: admin.serviceKey,
          Authorization: `Bearer ${admin.serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ view_count: Math.max(0, Number(currentCount || 0)) + 1 }),
      },
      8_000
    );
  } catch {
    // Non-critical view counter update
  }
}

export default async function handler(req: Request) {
  const origin = getOrigin(req);

  if (req.method === 'OPTIONS') {
    return handleOptions(origin, 'GET, POST, OPTIONS');
  }

  const admin = getSupabaseAdminConfig();
  if (!admin) {
    return jsonResponse({ error: 'Short share storage not configured on server', fallbackRequired: true }, 503, origin);
  }

  const clientIp = getClientIp(req);

  if (req.method === 'GET') {
    if (!(await checkRateLimitAsync(`share_get_${clientIp}`, 60, 60000))) {
      return jsonResponse({ error: 'Too many requests. Please slow down.' }, 429, origin);
    }

    const reqUrl = new URL(req.url);
    const slug = (reqUrl.searchParams.get('slug') || '').trim();
    if (!isValidShortSlug(slug)) {
      return jsonResponse({ error: 'Invalid share link identifier.' }, 400, origin);
    }

    const { row, status, errText } = await fetchShareRow(admin, slug);
    if (status !== 200) {
      if (isMissingTableStatus(status, errText)) {
        return jsonResponse({ error: 'Short share storage not provisioned', fallbackRequired: true }, 503, origin);
      }
      return jsonResponse({ error: 'Failed to resolve share link.' }, 502, origin);
    }

    if (!row) {
      return jsonResponse({ error: 'Share link not found.' }, 404, origin);
    }

    if (isShareExpired(row.expires_at)) {
      return jsonResponse(
        { error: 'This review link has expired.', expired: true, expiresAt: row.expires_at },
        410,
        origin
      );
    }

    if (row.password_hash) {
      return jsonResponse(
        {
          slug: row.slug,
          projectName: row.project_name || 'Shared Design',
          mode: row.mode || 'comment',
          expiresAt: row.expires_at || null,
          requiresPassword: true,
          approval: formatApprovalFromRow(row),
        },
        200,
        origin
      );
    }

    void incrementShareViews(admin, slug, row.view_count);
    const reviewToken = await issueReviewAccessToken({ slug: row.slug, passwordHash: null });

    return jsonResponse(
      {
        slug: row.slug,
        projectId: row.project_id,
        projectName: row.project_name || 'Shared Design',
        mode: row.mode || 'comment',
        state: row.snapshot_json,
        versionHash: row.version_hash,
        expiresAt: row.expires_at || null,
        requiresPassword: false,
        hasPassword: false,
        viewCount: Number(row.view_count || 0) + 1,
        notifyConfigured: Boolean(row.notify_email || row.notify_webhook_url),
        approval: formatApprovalFromRow(row),
        ...(reviewToken ? { reviewToken } : {}),
      },
      200,
      origin
    );
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, origin);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, origin);
  }

  // Action 1: Unlock a password-protected short share link via POST body (never query string)
  if (body?.action === 'unlock') {
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!isValidShortSlug(slug) || !password) {
      return jsonResponse({ error: 'Slug and password are required.' }, 400, origin);
    }

    if (!(await checkRateLimitAsync(`share_unlock_${clientIp}_${slug}`, 10, 60000))) {
      return jsonResponse({ error: 'Too many unlock attempts. Please wait a minute.' }, 429, origin);
    }

    const { row, status, errText } = await fetchShareRow(admin, slug);
    if (status !== 200) {
      if (isMissingTableStatus(status, errText)) {
        return jsonResponse({ error: 'Short share storage not provisioned', fallbackRequired: true }, 503, origin);
      }
      return jsonResponse({ error: 'Failed to verify share link.' }, 502, origin);
    }
    if (!row) {
      return jsonResponse({ error: 'Share link not found.' }, 404, origin);
    }
    if (isShareExpired(row.expires_at)) {
      return jsonResponse(
        { error: 'This review link has expired.', expired: true, expiresAt: row.expires_at },
        410,
        origin
      );
    }

    if (row.password_hash) {
      const ok = await verifySharePassword(password, row.password_hash);
      if (!ok) {
        return jsonResponse({ error: 'Incorrect password.' }, 401, origin);
      }
    }

    void incrementShareViews(admin, slug, row.view_count);
    const reviewToken = await issueReviewAccessToken({
      slug: row.slug,
      passwordHash: row.password_hash || null,
    });

    return jsonResponse(
      {
        slug: row.slug,
        projectId: row.project_id,
        projectName: row.project_name || 'Shared Design',
        mode: row.mode || 'comment',
        state: row.snapshot_json,
        versionHash: row.version_hash,
        expiresAt: row.expires_at || null,
        requiresPassword: false,
        hasPassword: Boolean(row.password_hash),
        viewCount: Number(row.view_count || 0) + 1,
        notifyConfigured: Boolean(row.notify_email || row.notify_webhook_url),
        approval: formatApprovalFromRow(row),
        ...(reviewToken ? { reviewToken } : {}),
      },
      200,
      origin
    );
  }

  // Action 2: Create a new server-backed short share link (/r/:slug)
  let authUser: { id: string; email?: string } | null = null;
  try {
    authUser = await requireAuth(req);
  } catch {
    authUser = null;
  }

  const limit = authUser ? 30 : 8;
  const rateKey = authUser ? `share_create_u_${authUser.id}` : `share_create_ip_${clientIp}`;
  if (!(await checkRateLimitAsync(rateKey, limit, 60000))) {
    return jsonResponse({ error: 'Rate limit exceeded for share link creation.' }, 429, origin);
  }

  const state = body?.state;
  if (!state || typeof state !== 'object') {
    return jsonResponse({ error: 'Project state snapshot is required.' }, 400, origin);
  }

  const serializedBytes = new TextEncoder().encode(JSON.stringify(state)).length;
  const maxBytes = authUser ? AUTH_MAX_PAYLOAD_BYTES : GUEST_MAX_PAYLOAD_BYTES;
  if (serializedBytes > maxBytes) {
    return jsonResponse(
      { error: `Project snapshot exceeds size limit (${Math.round(maxBytes / 1000)} KB).` },
      413,
      origin
    );
  }

  const projectId =
    typeof body?.projectId === 'string' && body.projectId.trim()
      ? body.projectId.trim().slice(0, 128)
      : `shared_${Date.now()}`;
  const projectName =
    typeof body?.projectName === 'string' && body.projectName.trim()
      ? body.projectName.trim().slice(0, 160)
      : 'Untitled Design';
  const mode: 'view' | 'comment' = body?.mode === 'view' ? 'view' : 'comment';

  const rawNotifyWebhook = typeof body?.notifyWebhookUrl === 'string' ? body.notifyWebhookUrl.trim() : '';
  const rawNotifyEmail = typeof body?.notifyEmail === 'string' ? body.notifyEmail.trim() : '';

  // SECURITY: Never allow unauthenticated guests to attach arbitrary email or webhook targets
  // (prevents open email spam relay via Resend and blind SSRF via webhooks).
  if (!authUser && (rawNotifyEmail || rawNotifyWebhook)) {
    return jsonResponse({ error: 'Sign in to configure review email or webhook notifications.' }, 401, origin);
  }

  let normalizedWebhookUrl: string | null = null;
  if (rawNotifyWebhook) {
    const check = isSafeNotificationWebhookUrl(rawNotifyWebhook);
    if (!check.safe || !check.normalizedUrl) {
      return jsonResponse({ error: check.reason || 'Invalid notification webhook URL.' }, 400, origin);
    }
    const dnsCheck = await assertPublicUrlWithDns(check.normalizedUrl, {
      allowedProtocols: new Set(['https:']),
      requireDotInHostname: true,
    });
    if (!dnsCheck.safe) {
      return jsonResponse({ error: dnsCheck.reason || 'Notification webhook host is not permitted.' }, 400, origin);
    }
    normalizedWebhookUrl = check.normalizedUrl;
  }

  let notifyEmail: string | null = null;
  if (rawNotifyEmail) {
    if (!BASIC_EMAIL_REGEX.test(rawNotifyEmail) || rawNotifyEmail.length > 254) {
      return jsonResponse({ error: 'Invalid notification email address.' }, 400, origin);
    }
    // SECURITY: Bind email notifications to the signed-in account's verified email to prevent third-party email relay.
    if (!authUser?.email || rawNotifyEmail.toLowerCase() !== authUser.email.trim().toLowerCase()) {
      return jsonResponse({ error: 'Notification email must match your signed-in account email.' }, 403, origin);
    }
    notifyEmail = authUser.email.trim();
  } else if (authUser?.email && BASIC_EMAIL_REGEX.test(authUser.email)) {
    notifyEmail = authUser.email.trim();
  }

  let passwordHash: string | null = null;
  if (typeof body?.password === 'string' && body.password.trim().length > 0) {
    if (body.password.length > 128) {
      return jsonResponse({ error: 'Password must be 128 characters or fewer.' }, 400, origin);
    }
    passwordHash = await hashSharePassword(body.password);
  }

  let expiresAt: string | null = null;
  const rawExpiryDays = Number(body?.expiresInDays);
  if (Number.isFinite(rawExpiryDays) && rawExpiryDays > 0) {
    const clampedDays = Math.min(authUser ? 365 : 7, Math.max(1, rawExpiryDays));
    const expires = new Date(Date.now() + clampedDays * 24 * 60 * 60 * 1000);
    expiresAt = expires.toISOString();
  } else if (!authUser) {
    // Guest trial links automatically expire in 7 days
    expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  }

  const versionHash =
    typeof body?.versionHash === 'string' && /^[a-f0-9]{64}$/i.test(body.versionHash)
      ? body.versionHash.toLowerCase()
      : await computeProjectVersionHash(state);

  const slug = generateShortSlug(8);
  const insertRes = await fetchWithTimeout(
    `${admin.url}/rest/v1/review_shares`,
    {
      method: 'POST',
      headers: {
        apikey: admin.serviceKey,
        Authorization: `Bearer ${admin.serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        slug,
        project_id: projectId,
        project_name: projectName,
        owner_user_id: authUser?.id || null,
        owner_email: authUser?.email || null,
        notify_email: notifyEmail,
        notify_webhook_url: normalizedWebhookUrl,
        mode,
        snapshot_json: state,
        version_hash: versionHash,
        password_hash: passwordHash,
        expires_at: expiresAt,
      }),
    },
    8_000
  );

  if (!insertRes.ok) {
    const errText = await insertRes.text().catch(() => '');
    if (isMissingTableStatus(insertRes.status, errText)) {
      return jsonResponse({ error: 'Short share storage not provisioned', fallbackRequired: true }, 503, origin);
    }
    return jsonResponse({ error: 'Could not save short share link.' }, 502, origin);
  }

  const requestOrigin = origin !== '*' && origin !== 'null' ? origin : 'https://kreathief.com';
  const shortUrl = buildShortReviewUrl(requestOrigin, slug, { mode: 'view' });
  const reviewUrl = buildShortReviewUrl(requestOrigin, slug, { mode: 'comment' });

  return jsonResponse(
    {
      slug,
      shortUrl,
      reviewUrl,
      versionHash,
      expiresAt,
      hasPassword: Boolean(passwordHash),
      mode,
      notifyConfigured: Boolean(notifyEmail || normalizedWebhookUrl),
      persisted: true,
    },
    201,
    origin
  );
}
