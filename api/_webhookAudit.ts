import type { SupabaseClient } from '@supabase/supabase-js';

export interface WebhookAuditEntry {
  provider: 'stripe' | 'paystack';
  eventId: string;
  eventType: string;
  referenceId?: string | null;
  userId?: string | null;
  credits?: number;
  status: 'received' | 'credited' | 'duplicate' | 'failed';
  errorMessage?: string | null;
  payload?: Record<string, unknown>;
}

/**
 * Persist webhook event audit status into public.webhook_audit_logs.
 * Best-effort: never throws so webhook acknowledgment is not blocked by audit logging.
 */
export async function recordWebhookAudit(supabase: SupabaseClient, entry: WebhookAuditEntry): Promise<void> {
  try {
    const table = (
      supabase as unknown as { from?: (t: string) => { upsert?: (...args: unknown[]) => Promise<unknown> } }
    )?.from?.('webhook_audit_logs');
    if (typeof table?.upsert !== 'function') {
      return;
    }
    await table.upsert(
      {
        provider: entry.provider,
        event_id: entry.eventId,
        event_type: entry.eventType,
        reference_id: entry.referenceId || null,
        user_id: entry.userId || null,
        credits: entry.credits ?? 0,
        status: entry.status,
        error_message: entry.errorMessage || null,
        payload: entry.payload || {},
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'provider,event_id' }
    );
  } catch (err) {
    console.error('[WebhookAudit] Failed to persist audit entry:', err);
  }
}
