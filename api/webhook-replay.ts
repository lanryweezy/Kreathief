import crypto from 'crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isAuthorizedReplayRequest(authHeader: string | undefined, adminSecret: string | undefined): boolean {
  if (!adminSecret || !authHeader) {
    return false;
  }
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return false;
  }
  return timingSafeEqualStr(token, adminSecret);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const adminSecret = process.env.WEBHOOK_ADMIN_SECRET;
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;

  if (!isAuthorizedReplayRequest(authHeader, adminSecret)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseServiceKey) {
    return res.status(500).json({ error: 'Database not configured' });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  if (req.method === 'GET') {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'failed';
    const { data, error } = await supabase
      .from('webhook_audit_logs')
      .select(
        'id, provider, event_id, event_type, reference_id, user_id, credits, status, error_message, replay_count, last_replayed_at, created_at'
      )
      .eq('status', statusFilter)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.status(200).json({ logs: data || [] });
  }

  if (req.method === 'POST') {
    const { provider, eventId } = (req.body || {}) as { provider?: string; eventId?: string };
    if (!provider || !eventId) {
      return res.status(400).json({ error: 'provider and eventId are required' });
    }

    const { data: row, error: fetchError } = await supabase
      .from('webhook_audit_logs')
      .select('*')
      .eq('provider', provider)
      .eq('event_id', eventId)
      .maybeSingle();

    if (fetchError || !row) {
      return res.status(404).json({ error: 'Audit log entry not found' });
    }

    if (!row.user_id || !row.credits || row.credits <= 0) {
      return res.status(400).json({ error: 'Audit log entry has no valid user_id or credit grant to replay' });
    }

    const idempotencyKey =
      row.provider === 'paystack'
        ? `paystack:${row.event_type}:${row.reference_id || row.event_id}`
        : `stripe:${row.event_id}`;

    const { data: result, error: rpcError } = await supabase.rpc('apply_paid_event_credits', {
      p_idempotency_key: idempotencyKey,
      p_provider: row.provider,
      p_event_type: row.event_type,
      p_reference_id: row.reference_id || row.event_id,
      p_user_id: row.user_id,
      p_credits: row.credits,
    });

    if (rpcError) {
      await supabase
        .from('webhook_audit_logs')
        .update({
          status: 'failed',
          error_message: rpcError.message,
          replay_count: (row.replay_count || 0) + 1,
          last_replayed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      return res.status(500).json({ error: rpcError.message });
    }

    const finalStatus = result === 'duplicate' ? 'duplicate' : 'credited';

    const payloadObj = row.payload && typeof row.payload === 'object' ? (row.payload as Record<string, unknown>) : {};
    const tierHint = String(
      payloadObj.tierType || payloadObj.tierId || payloadObj.plan || payloadObj.targetPlan || ''
    ).toLowerCase();
    const replayedPlan: 'pro' | 'team' | null =
      tierHint === 'pro' || tierHint === 'pro_monthly' || tierHint === 'pro_annual'
        ? 'pro'
        : tierHint === 'team' || tierHint === 'team_monthly' || tierHint === 'team_annual'
          ? 'team'
          : null;

    if (replayedPlan) {
      await supabase.from('user_subscriptions').upsert(
        {
          user_id: row.user_id,
          plan_id: replayedPlan,
          plan: replayedPlan,
          status: 'active',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      await supabase.from('profiles').update({ plan: replayedPlan }).eq('id', row.user_id);
    }

    await supabase
      .from('webhook_audit_logs')
      .update({
        status: finalStatus,
        error_message: null,
        replay_count: (row.replay_count || 0) + 1,
        last_replayed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', row.id);

    return res.status(200).json({ replayed: true, result: finalStatus, plan: replayedPlan });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
