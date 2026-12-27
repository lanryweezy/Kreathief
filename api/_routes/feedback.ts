import { createClient } from '@supabase/supabase-js';
import { log } from '../../utils/log';
import { getOrigin, corsHeaders as buildCorsHeaders, handleOptions } from '../_cors';
import { checkRateLimitAsync, getTrustedClientIp } from '../_rateLimit';
import { requireAuth } from '../_auth';
import { fetchWithTimeout } from '../_fetch';
import { noStoreHeaders } from '../../utils/cacheHeaders';

const VALID_TYPES = new Set(['bug', 'feature', 'other']);
const MAX_BODY_BYTES = 16_384;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;

export default async function handler(req: Request): Promise<Response> {
  const origin = getOrigin(req);
  const corsHeaders = buildCorsHeaders(origin, 'POST, OPTIONS', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return handleOptions(origin, 'POST, OPTIONS', 'Content-Type, Authorization');
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  const clientIp = getTrustedClientIp(req);
  const allowed = await checkRateLimitAsync(`feedback:${clientIp}`, MAX_REQUESTS_PER_WINDOW, RATE_LIMIT_WINDOW_MS);
  if (!allowed) {
    return new Response(JSON.stringify({ error: 'Too many feedback submissions. Please try again shortly.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  let bodyText: string;
  try {
    bodyText = await req.text();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  if (bodyText.length > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ error: 'Payload too large' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  let parsed: any;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    return new Response(JSON.stringify({ error: 'Malformed JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  const type = typeof parsed?.type === 'string' && VALID_TYPES.has(parsed.type) ? parsed.type : null;
  const message = typeof parsed?.message === 'string' ? parsed.message.trim().slice(0, 4000) : '';
  const route = typeof parsed?.route === 'string' ? parsed.route.trim().slice(0, 200) : '/';

  if (!type) {
    return new Response(JSON.stringify({ error: 'Invalid feedback category' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  if (!message) {
    return new Response(JSON.stringify({ error: 'Feedback message is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    });
  }

  // Optional auth enrichment: never reject guest feedback, but bind verified user identity when logged in
  let verifiedUserId: string | null = null;
  let verifiedEmail: string | null = null;
  try {
    const authUser = await requireAuth(req);
    if (authUser?.id) {
      verifiedUserId = authUser.id;
      verifiedEmail = authUser.email || null;
    }
  } catch {
    // Allow anonymous/guest submissions
  }

  const feedbackId = typeof parsed?.id === 'string' && parsed.id.length <= 64 ? parsed.id : crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const userEmail =
    verifiedEmail ||
    (typeof parsed?.userEmail === 'string' && parsed.userEmail.includes('@')
      ? parsed.userEmail.trim().slice(0, 254)
      : null);

  let persisted = false;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && supabaseKey) {
    try {
      const supabase = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await (supabase as any).from('user_feedback').insert({
        id: feedbackId,
        category: type,
        message,
        route,
        user_id: verifiedUserId,
        user_email: userEmail,
        created_at: createdAt,
      });
      if (!error) {
        persisted = true;
      } else {
        log.warn('[api/feedback] Supabase user_feedback insert skipped', { code: error.code, message: error.message });
      }
    } catch (err) {
      log.warn('[api/feedback] Supabase persistence failed, falling back to structured log', err);
    }
  }

  // Optional Resend notification to product team if configured
  const resendApiKey = process.env.RESEND_API_KEY;
  const notifyTo = process.env.FEEDBACK_NOTIFY_EMAIL;
  if (resendApiKey && notifyTo) {
    try {
      const emailRes = await fetchWithTimeout(
        'https://api.resend.com/emails',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL || 'Kreathief <notifications@kreathief.com>',
            to: [notifyTo],
            subject: `[Kreathief ${type.toUpperCase()}] User feedback (${route})`,
            text: `ID: ${feedbackId}\nCategory: ${type}\nRoute: ${route}\nUser: ${verifiedUserId || 'guest'} (${userEmail || 'no email'})\n\n${message}`,
          }),
        },
        4_000
      );
      if (emailRes.ok) {
        persisted = true;
      }
    } catch (err) {
      log.warn('[api/feedback] Notification email dispatch failed', err);
    }
  }

  log.info('[api/feedback] Feedback received', {
    feedbackId,
    type,
    route,
    userId: verifiedUserId || 'guest',
    persisted,
  });

  return new Response(
    JSON.stringify({
      ok: true,
      id: feedbackId,
      persisted,
      createdAt,
    }),
    {
      status: 201,
      headers: { 'Content-Type': 'application/json', ...corsHeaders, ...noStoreHeaders() },
    }
  );
}
