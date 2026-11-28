-- Webhook audit log for Stripe and Paystack billing events, enabling
-- inspection of failed credit grants and safe idempotent replay.

CREATE TABLE IF NOT EXISTS public.webhook_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL CHECK (provider IN ('stripe', 'paystack')),
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  reference_id TEXT NULL,
  user_id UUID NULL,
  credits INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('received', 'credited', 'duplicate', 'failed')),
  error_message TEXT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  replay_count INTEGER NOT NULL DEFAULT 0,
  last_replayed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, event_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_audit_logs_status_created
  ON public.webhook_audit_logs (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_webhook_audit_logs_user_id
  ON public.webhook_audit_logs (user_id)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.webhook_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct client access to webhook_audit_logs" ON public.webhook_audit_logs;
CREATE POLICY "No direct client access to webhook_audit_logs"
  ON public.webhook_audit_logs
  FOR ALL
  USING (false)
  WITH CHECK (false);
