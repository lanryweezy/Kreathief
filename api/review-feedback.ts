import { requireAuth, type AuthUser } from './_auth';
import { corsHeaders, getOrigin, handleOptions } from './_cors';
import { dispatchDesignerNotification } from './_notifications';
import { checkRateLimitAsync } from './_rateLimit';
import { fetchWithTimeout } from './_fetch';
import { verifyReviewAccessToken } from './_reviewToken';
import { buildShortReviewUrl, isShareExpired, isValidShortSlug, verifySharePassword } from '../utils/reviewUtils';

export const config = {
  runtime: 'edge',
};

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
    /42P01|PGRST205|relation .*review_(?:comments|shares|events).* does not exist|Could not find the table/i.test(
      bodyText
    )
  );
}

function getClientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'anonymous';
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

function mapCommentRow(row: any) {
  return {
    id: row.id,
    x: Number(row.x ?? 0),
    y: Number(row.y ?? 0),
    content: row.content || '',
    author: {
      name: row.author_name || 'Client Reviewer',
      avatar: row.author_avatar || undefined,
    },
    userId: row.author_id || 'guest-reviewer',
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    resolved: Boolean(row.resolved),
    artboardId: row.artboard_id || undefined,
    layerId: row.layer_id || undefined,
    pinNumber: typeof row.pin_number === 'number' ? row.pin_number : undefined,
    resolvedByAi: Boolean(row.resolved_by_ai),
  };
}

function mapApprovalRow(shareRow: any) {
  if (!shareRow || !shareRow.approval_status || shareRow.approval_status === 'pending') {
    return null;
  }
  return {
    status: shareRow.approval_status,
    clientName: shareRow.approved_by || 'Client Reviewer',
    timestamp: shareRow.approved_at ? new Date(shareRow.approved_at).getTime() : Date.now(),
    versionHash: shareRow.approved_version_hash || shareRow.version_hash || '',
    note: shareRow.approval_note || undefined,
    shareSlug: shareRow.slug,
    projectId: shareRow.project_id,
  };
}

async function fetchShareBySlug(admin: { url: string; serviceKey: string }, slug: string) {
  const res = await fetchWithTimeout(
    `${admin.url}/rest/v1/review_shares?slug=eq.${encodeURIComponent(slug)}&select=slug,project_id,project_name,owner_user_id,mode,password_hash,notify_email,notify_webhook_url,version_hash,expires_at,approval_status,approved_by,approved_at,approved_version_hash,approval_note&limit=1`,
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
    return { shareRow: null, status: res.status, errText };
  }
  const rows = await res.json();
  return { shareRow: Array.isArray(rows) ? rows[0] || null : null, status: 200, errText: '' };
}

async function verifyProjectOwner(
  admin: { url: string; serviceKey: string },
  projectId: string,
  userId: string
): Promise<boolean> {
  if (!projectId || !userId) {
    return false;
  }
  try {
    const res = await fetchWithTimeout(
      `${admin.url}/rest/v1/projects?id=eq.${encodeURIComponent(projectId)}&user_id=eq.${encodeURIComponent(userId)}&select=id&limit=1`,
      {
        method: 'GET',
        headers: {
          apikey: admin.serviceKey,
          Authorization: `Bearer ${admin.serviceKey}`,
          Accept: 'application/json',
        },
      },
      6_000
    );
    if (!res.ok) {
      return false;
    }
    const rows = await res.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

async function isAuthorizedForPasswordShare(params: {
  shareRow: any;
  isOwner: boolean;
  reviewToken?: string | null;
  sharePassword?: string | null;
}): Promise<boolean> {
  if (!params.shareRow?.password_hash || params.isOwner) {
    return true;
  }
  if (params.reviewToken) {
    const validToken = await verifyReviewAccessToken(params.reviewToken, {
      slug: params.shareRow.slug,
      passwordHash: params.shareRow.password_hash,
    });
    if (validToken) {
      return true;
    }
  }
  if (params.sharePassword) {
    const validPassword = await verifySharePassword(params.sharePassword, params.shareRow.password_hash);
    if (validPassword) {
      return true;
    }
  }
  return false;
}

async function recordReviewEvent(
  admin: { url: string; serviceKey: string },
  event: {
    shareSlug?: string | null;
    projectId: string;
    eventType: 'comment_added' | 'approved' | 'changes_requested';
    actorName: string;
    versionHash?: string | null;
    payload: Record<string, unknown>;
    emailSent: boolean;
    webhookSent: boolean;
  }
) {
  try {
    await fetchWithTimeout(
      `${admin.url}/rest/v1/review_events`,
      {
        method: 'POST',
        headers: {
          apikey: admin.serviceKey,
          Authorization: `Bearer ${admin.serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          share_slug: event.shareSlug || null,
          project_id: event.projectId,
          event_type: event.eventType,
          actor_name: event.actorName,
          version_hash: event.versionHash || null,
          payload: event.payload,
          email_sent: event.emailSent,
          webhook_sent: event.webhookSent,
        }),
      },
      8_000
    );
  } catch {
    // Non-blocking audit log write
  }
}

export default async function handler(req: Request) {
  const origin = getOrigin(req);

  if (req.method === 'OPTIONS') {
    return handleOptions(origin, 'GET, POST, OPTIONS');
  }

  const clientIp = getClientIp(req);
  if (!(await checkRateLimitAsync(`review_feedback_${clientIp}`, 30, 60000))) {
    return jsonResponse({ error: 'Too many review requests. Please wait a moment.' }, 429, origin);
  }

  const admin = getSupabaseAdminConfig();
  if (!admin) {
    return jsonResponse({ comments: [], approval: null, persisted: false }, 200, origin);
  }

  let authUser: AuthUser | null = null;
  try {
    authUser = await requireAuth(req);
  } catch {
    authUser = null;
  }

  if (req.method === 'GET') {
    const reqUrl = new URL(req.url);
    const slug = (reqUrl.searchParams.get('slug') || '').trim();
    const projectId = (reqUrl.searchParams.get('projectId') || '').trim();

    if (!slug && !projectId) {
      return jsonResponse({ error: 'Provide either slug or projectId.' }, 400, origin);
    }

    let shareRow: any = null;
    if (slug) {
      if (!isValidShortSlug(slug)) {
        return jsonResponse({ error: 'Invalid review slug.' }, 400, origin);
      }
      const shareRes = await fetchShareBySlug(admin, slug);
      if (shareRes.status !== 200) {
        if (isMissingTableStatus(shareRes.status, shareRes.errText)) {
          return jsonResponse({ comments: [], approval: null, persisted: false }, 200, origin);
        }
        return jsonResponse({ error: 'Failed to inspect review share.' }, 502, origin);
      }
      shareRow = shareRes.shareRow;
      if (!shareRow) {
        return jsonResponse({ error: 'Review link not found.' }, 404, origin);
      }
      if (isShareExpired(shareRow.expires_at)) {
        return jsonResponse({ error: 'Review link expired.', expired: true }, 410, origin);
      }

      const isOwner = Boolean(
        authUser &&
        (shareRow.owner_user_id === authUser.id || (await verifyProjectOwner(admin, shareRow.project_id, authUser.id)))
      );
      const reviewToken = req.headers.get('x-review-token') || reqUrl.searchParams.get('reviewToken');
      const sharePassword = req.headers.get('x-review-password');
      const unlocked = await isAuthorizedForPasswordShare({ shareRow, isOwner, reviewToken, sharePassword });
      if (!unlocked) {
        return jsonResponse(
          { error: 'Password verification required to view this review session.', requiresPassword: true },
          401,
          origin
        );
      }
    } else {
      // SECURITY: Accessing comments directly by projectId without a valid share slug
      // requires an authenticated project owner (prevents RLS bypass via service_role).
      if (!authUser) {
        return jsonResponse({ error: 'Authentication required to read project review feedback.' }, 401, origin);
      }
      const ownsProject = await verifyProjectOwner(admin, projectId, authUser.id);
      if (!ownsProject) {
        return jsonResponse({ error: 'You do not have permission to access this project.' }, 403, origin);
      }
    }

    const filterQuery = slug
      ? `share_slug=eq.${encodeURIComponent(slug)}`
      : `project_id=eq.${encodeURIComponent(projectId)}`;

    const res = await fetchWithTimeout(
      `${admin.url}/rest/v1/review_comments?${filterQuery}&order=created_at.asc&select=*`,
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
      if (isMissingTableStatus(res.status, errText)) {
        return jsonResponse({ comments: [], approval: null, persisted: false }, 200, origin);
      }
      return jsonResponse({ error: 'Could not load review comments.' }, 502, origin);
    }

    const rows = await res.json();
    const comments = Array.isArray(rows) ? rows.map(mapCommentRow) : [];
    return jsonResponse(
      {
        comments,
        approval: mapApprovalRow(shareRow),
        ...(shareRow?.mode ? { mode: shareRow.mode } : {}),
        persisted: true,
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

  const action = body?.action;
  const rawShareSlug = typeof body?.shareSlug === 'string' ? body.shareSlug.trim() : '';
  if (rawShareSlug && !isValidShortSlug(rawShareSlug)) {
    return jsonResponse({ error: 'Invalid review slug.' }, 400, origin);
  }
  const shareSlug = rawShareSlug;

  let shareRow: any = null;
  let isOwner = false;

  if (shareSlug) {
    const shareRes = await fetchShareBySlug(admin, shareSlug);
    if (shareRes.status !== 200) {
      if (isMissingTableStatus(shareRes.status, shareRes.errText)) {
        return jsonResponse({ error: 'Review storage not provisioned', fallbackRequired: true }, 503, origin);
      }
      return jsonResponse({ error: 'Failed to look up share session.' }, 502, origin);
    }
    shareRow = shareRes.shareRow;
    if (!shareRow) {
      return jsonResponse({ error: 'Review link not found.' }, 404, origin);
    }
    if (isShareExpired(shareRow.expires_at)) {
      return jsonResponse({ error: 'Review link has expired.', expired: true }, 410, origin);
    }

    isOwner = Boolean(
      authUser &&
      (shareRow.owner_user_id === authUser.id || (await verifyProjectOwner(admin, shareRow.project_id, authUser.id)))
    );

    // Enforce password gate on protected share links
    const reviewToken =
      req.headers.get('x-review-token') || (typeof body?.reviewToken === 'string' ? body.reviewToken : null);
    const sharePassword =
      req.headers.get('x-review-password') || (typeof body?.sharePassword === 'string' ? body.sharePassword : null);
    const unlocked = await isAuthorizedForPasswordShare({ shareRow, isOwner, reviewToken, sharePassword });
    if (!unlocked) {
      return jsonResponse(
        { error: 'Password verification required to interact with this review session.', requiresPassword: true },
        401,
        origin
      );
    }

    // Enforce mode: 'view' share links cannot post comments, resolve threads, or submit sign-offs
    if (shareRow.mode === 'view' && !isOwner) {
      return jsonResponse(
        { error: 'This review link is view-only and does not permit feedback or sign-off.' },
        403,
        origin
      );
    }
  } else {
    // SECURITY: Mutations by raw projectId (without a share link) require an authenticated project owner
    if (!authUser) {
      return jsonResponse({ error: 'Authentication required.' }, 401, origin);
    }
    const rawProjectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
    if (!rawProjectId) {
      return jsonResponse({ error: 'Project ID is required.' }, 400, origin);
    }
    isOwner = await verifyProjectOwner(admin, rawProjectId, authUser.id);
    if (!isOwner) {
      return jsonResponse({ error: 'You do not have permission to modify this project.' }, 403, origin);
    }
  }

  const resolvedProjectId =
    shareRow?.project_id || (typeof body?.projectId === 'string' && body.projectId.trim() ? body.projectId.trim() : '');
  if (!resolvedProjectId) {
    return jsonResponse({ error: 'Project ID is required.' }, 400, origin);
  }

  const requestOrigin = origin !== '*' && origin !== 'null' ? origin : 'https://kreathief.com';
  const reviewUrl = shareSlug ? buildShortReviewUrl(requestOrigin, shareSlug, { mode: 'comment' }) : undefined;

  if (action === 'comment') {
    const content = typeof body?.content === 'string' ? body.content.trim().slice(0, 2000) : '';
    if (!content) {
      return jsonResponse({ error: 'Comment content is required.' }, 400, origin);
    }

    const authorName =
      typeof body?.authorName === 'string' && body.authorName.trim()
        ? body.authorName.trim().slice(0, 80)
        : 'Client Reviewer';
    const authorId = authUser
      ? authUser.id
      : typeof body?.authorId === 'string' && body.authorId.trim()
        ? `guest:${body.authorId.trim().slice(0, 64)}`
        : 'guest-reviewer';
    const x = Number.isFinite(Number(body?.x)) ? Number(body.x) : 0;
    const y = Number.isFinite(Number(body?.y)) ? Number(body.y) : 0;
    const pinNumber = Number.isFinite(Number(body?.pinNumber)) ? Math.max(1, Math.round(Number(body.pinNumber))) : 1;

    const insertRes = await fetchWithTimeout(
      `${admin.url}/rest/v1/review_comments`,
      {
        method: 'POST',
        headers: {
          apikey: admin.serviceKey,
          Authorization: `Bearer ${admin.serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          project_id: resolvedProjectId,
          share_slug: shareSlug || null,
          artboard_id: typeof body?.artboardId === 'string' ? body.artboardId : null,
          pin_number: pinNumber,
          x,
          y,
          layer_id: typeof body?.layerId === 'string' ? body.layerId : null,
          author_name: authorName,
          author_id: authorId,
          author_avatar: typeof body?.authorAvatar === 'string' ? body.authorAvatar : null,
          content,
          resolved: false,
          resolved_by_ai: false,
        }),
      },
      8_000
    );

    if (!insertRes.ok) {
      const errText = await insertRes.text().catch(() => '');
      if (isMissingTableStatus(insertRes.status, errText)) {
        return jsonResponse({ error: 'Review storage not provisioned', fallbackRequired: true }, 503, origin);
      }
      return jsonResponse({ error: 'Could not save review comment.' }, 502, origin);
    }

    const insertedRows = await insertRes.json();
    const savedComment = Array.isArray(insertedRows) && insertedRows[0] ? mapCommentRow(insertedRows[0]) : null;

    // SECURITY: Notification targets come strictly from server-stored share row, never client body
    const notification = await dispatchDesignerNotification({
      event: {
        eventType: 'comment_added',
        projectName: shareRow?.project_name || body?.projectName || 'Shared Design',
        projectId: resolvedProjectId,
        shareSlug: shareSlug || undefined,
        actorName: authorName,
        commentText: content,
        pinNumber,
        coordinates: { x, y },
        versionHash: shareRow?.version_hash || undefined,
        reviewUrl,
      },
      notifyEmail: shareRow?.notify_email,
      notifyWebhookUrl: shareRow?.notify_webhook_url,
    });

    await recordReviewEvent(admin, {
      shareSlug: shareSlug || null,
      projectId: resolvedProjectId,
      eventType: 'comment_added',
      actorName: authorName,
      versionHash: shareRow?.version_hash || null,
      payload: { pinNumber, x, y, content },
      emailSent: notification.emailSent,
      webhookSent: notification.webhookSent,
    });

    return jsonResponse({ ok: true, comment: savedComment, notification }, 201, origin);
  }

  if (action === 'resolve') {
    const commentId = typeof body?.commentId === 'string' ? body.commentId.trim() : '';
    if (!commentId) {
      return jsonResponse({ error: 'commentId is required.' }, 400, origin);
    }

    const scopeQuery = shareSlug
      ? `id=eq.${encodeURIComponent(commentId)}&share_slug=eq.${encodeURIComponent(shareSlug)}`
      : `id=eq.${encodeURIComponent(commentId)}&project_id=eq.${encodeURIComponent(resolvedProjectId)}`;

    const patchRes = await fetchWithTimeout(
      `${admin.url}/rest/v1/review_comments?${scopeQuery}`,
      {
        method: 'PATCH',
        headers: {
          apikey: admin.serviceKey,
          Authorization: `Bearer ${admin.serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          resolved: body?.resolved !== false,
          resolved_by_ai: Boolean(body?.resolvedByAi),
          updated_at: new Date().toISOString(),
        }),
      },
      8_000
    );

    if (!patchRes.ok) {
      const errText = await patchRes.text().catch(() => '');
      if (isMissingTableStatus(patchRes.status, errText)) {
        return jsonResponse({ error: 'Review storage not provisioned', fallbackRequired: true }, 503, origin);
      }
      return jsonResponse({ error: 'Failed to update comment resolution.' }, 502, origin);
    }

    return jsonResponse({ ok: true }, 200, origin);
  }

  if (action === 'signoff') {
    const decision = body?.decision;
    if (decision !== 'approved' && decision !== 'changes_requested') {
      return jsonResponse({ error: 'Invalid sign-off decision.' }, 400, origin);
    }

    const clientName =
      typeof body?.clientName === 'string' && body.clientName.trim()
        ? body.clientName.trim().slice(0, 80)
        : 'Client Reviewer';
    const versionHash =
      typeof body?.versionHash === 'string' && body.versionHash.trim()
        ? body.versionHash.trim().slice(0, 128)
        : shareRow?.version_hash || '';
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 1000) : undefined;
    const nowIso = new Date().toISOString();

    if (shareSlug) {
      const patchRes = await fetchWithTimeout(
        `${admin.url}/rest/v1/review_shares?slug=eq.${encodeURIComponent(shareSlug)}`,
        {
          method: 'PATCH',
          headers: {
            apikey: admin.serviceKey,
            Authorization: `Bearer ${admin.serviceKey}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({
            approval_status: decision,
            approved_by: clientName,
            approved_at: nowIso,
            approved_version_hash: versionHash,
            approval_note: note || null,
            updated_at: nowIso,
          }),
        },
        8_000
      );
      if (!patchRes.ok) {
        const errText = await patchRes.text().catch(() => '');
        if (isMissingTableStatus(patchRes.status, errText)) {
          return jsonResponse({ error: 'Review storage not provisioned', fallbackRequired: true }, 503, origin);
        }
        return jsonResponse({ error: 'Could not save client sign-off.' }, 502, origin);
      }
    }

    const notification = await dispatchDesignerNotification({
      event: {
        eventType: decision,
        projectName: shareRow?.project_name || body?.projectName || 'Shared Design',
        projectId: resolvedProjectId,
        shareSlug: shareSlug || undefined,
        actorName: clientName,
        versionHash,
        note,
        reviewUrl,
      },
      notifyEmail: shareRow?.notify_email,
      notifyWebhookUrl: shareRow?.notify_webhook_url,
    });

    await recordReviewEvent(admin, {
      shareSlug: shareSlug || null,
      projectId: resolvedProjectId,
      eventType: decision,
      actorName: clientName,
      versionHash,
      payload: { note: note || null },
      emailSent: notification.emailSent,
      webhookSent: notification.webhookSent,
    });

    return jsonResponse(
      {
        ok: true,
        approval: {
          status: decision,
          clientName,
          timestamp: Date.parse(nowIso),
          versionHash,
          note,
          shareSlug: shareSlug || undefined,
          projectId: resolvedProjectId,
        },
        notification,
      },
      200,
      origin
    );
  }

  return jsonResponse({ error: 'Unsupported action.' }, 400, origin);
}
