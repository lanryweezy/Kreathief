-- Migration 020: Provision user_subscriptions on signup, atomic upsert credits,
--                profiles.plan sync trigger, and atomic AI credit refunds.
--
-- Fixes:
-- 1. handle_new_user() now creates a default user_subscriptions row on signup so first-time
--    checkouts and webhooks never hit 0-row UPDATEs.
-- 2. Backfills missing user_subscriptions rows for existing users.
-- 3. apply_paid_event_credits() now performs INSERT ... ON CONFLICT (user_id) DO UPDATE so
--    first-time paying customers never lose credits while the idempotency ledger records the event.
-- 4. Adds atomic refund_user_credits(p_user_id, p_cost) RPC (service_role only) for AI proxy error refunds.
-- 5. Keeps profiles.plan automatically synchronized whenever user_subscriptions.plan_id/plan/status changes.

-- ============================================
-- 1. WIDEN profiles.plan CHECK FOR 'team' / 'enterprise'
-- ============================================
DO $$
DECLARE
  v_constraint TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
    SELECT con.conname INTO v_constraint
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'profiles'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) LIKE '%plan%';

    IF v_constraint IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', v_constraint);
    END IF;

    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_plan_check
      CHECK (plan IN ('free', 'pro', 'team', 'enterprise'));
  END IF;
END;
$$;

-- ============================================
-- 2. ALLOW INTERNAL PLAN-SYNC TRIGGER THROUGH PROFILE GUARD
-- ============================================
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role'
     AND current_setting('app.plan_sync', true) <> 'on' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.plan := 'free';
    ELSIF TG_OP = 'UPDATE' AND NEW.plan IS DISTINCT FROM OLD.plan THEN
      NEW.plan := OLD.plan;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================
-- 3. PROVISION user_subscriptions IN handle_new_user()
-- ============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, plan)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'name',
    'free'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_subscriptions (user_id, plan_id, plan, status, ai_credits_balance)
  VALUES (
    NEW.id,
    'free',
    'free',
    'active',
    50
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Backfill missing user_subscriptions rows for existing users
INSERT INTO public.user_subscriptions (user_id, plan_id, plan, status, ai_credits_balance)
SELECT
  u.id,
  COALESCE(NULLIF(p.plan, ''), 'free'),
  COALESCE(NULLIF(p.plan, ''), 'free'),
  'active',
  50
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
ON CONFLICT (user_id) DO NOTHING;

-- ============================================
-- 4. SYNC user_subscriptions PLAN -> profiles.plan
-- ============================================
CREATE OR REPLACE FUNCTION public.sync_subscription_plan_to_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_plan TEXT;
  v_effective_plan TEXT;
BEGIN
  IF NEW.status IN ('canceled', 'cancelled', 'unpaid') THEN
    v_effective_plan := 'free';
  ELSE
    v_raw_plan := LOWER(COALESCE(NULLIF(TRIM(NEW.plan_id), ''), NULLIF(TRIM(NEW.plan), ''), 'free'));
    IF v_raw_plan IN ('pro', 'team', 'enterprise') THEN
      v_effective_plan := v_raw_plan;
    ELSE
      v_effective_plan := 'free';
    END IF;
  END IF;

  PERFORM set_config('app.plan_sync', 'on', true);

  UPDATE public.profiles
  SET plan = v_effective_plan,
      updated_at = NOW()
  WHERE id = NEW.user_id
    AND plan IS DISTINCT FROM v_effective_plan;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_subscription_plan_to_profile ON public.user_subscriptions;
CREATE TRIGGER trg_sync_subscription_plan_to_profile
  AFTER INSERT OR UPDATE OF plan_id, plan, status ON public.user_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_subscription_plan_to_profile();

-- Backfill existing profiles.plan from active user_subscriptions rows
DO $$
BEGIN
  PERFORM set_config('app.plan_sync', 'on', true);
  UPDATE public.profiles p
  SET plan = CASE
      WHEN s.status IN ('canceled', 'cancelled', 'unpaid') THEN 'free'
      WHEN LOWER(COALESCE(NULLIF(TRIM(s.plan_id), ''), NULLIF(TRIM(s.plan), ''), 'free')) IN ('pro', 'team', 'enterprise')
        THEN LOWER(COALESCE(NULLIF(TRIM(s.plan_id), ''), NULLIF(TRIM(s.plan), ''), 'free'))
      ELSE 'free'
    END,
    updated_at = NOW()
  FROM public.user_subscriptions s
  WHERE s.user_id = p.id
    AND p.plan IS DISTINCT FROM (
      CASE
        WHEN s.status IN ('canceled', 'cancelled', 'unpaid') THEN 'free'
        WHEN LOWER(COALESCE(NULLIF(TRIM(s.plan_id), ''), NULLIF(TRIM(s.plan), ''), 'free')) IN ('pro', 'team', 'enterprise')
          THEN LOWER(COALESCE(NULLIF(TRIM(s.plan_id), ''), NULLIF(TRIM(s.plan), ''), 'free'))
        ELSE 'free'
      END
    );
END;
$$;

-- ============================================
-- 5. ATOMIC UPSERT IN apply_paid_event_credits()
-- ============================================
CREATE OR REPLACE FUNCTION public.apply_paid_event_credits(
  p_idempotency_key TEXT,
  p_provider TEXT,
  p_event_type TEXT,
  p_reference_id TEXT,
  p_user_id UUID,
  p_credits INTEGER
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted INTEGER;
  v_delta    INTEGER;
BEGIN
  v_delta := GREATEST(COALESCE(p_credits, 0), 0);

  INSERT INTO public.processed_webhook_events
    (idempotency_key, provider, event_type, reference_id, user_id, credits)
  VALUES
    (p_idempotency_key, p_provider, p_event_type, p_reference_id, p_user_id, v_delta)
  ON CONFLICT (idempotency_key) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  IF v_inserted = 0 THEN
    RETURN 'duplicate';
  END IF;

  -- Upsert atomically so first-time payers without a pre-existing subscription row
  -- receive their starter 50 credits + purchased credits instead of updating 0 rows.
  INSERT INTO public.user_subscriptions (user_id, plan_id, plan, status, ai_credits_balance, updated_at)
  VALUES (p_user_id, 'free', 'free', 'active', 50 + v_delta, NOW())
  ON CONFLICT (user_id) DO UPDATE
  SET ai_credits_balance = public.user_subscriptions.ai_credits_balance + v_delta,
      updated_at = NOW();

  RETURN 'credited';
END;
$$;

REVOKE ALL ON FUNCTION public.apply_paid_event_credits(TEXT, TEXT, TEXT, TEXT, UUID, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_paid_event_credits(TEXT, TEXT, TEXT, TEXT, UUID, INTEGER) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_paid_event_credits(TEXT, TEXT, TEXT, TEXT, UUID, INTEGER) TO service_role;

-- ============================================
-- 6. ATOMIC CREDIT REFUND RPC (service_role only)
-- ============================================
CREATE OR REPLACE FUNCTION public.refund_user_credits(
  p_user_id UUID,
  p_cost INT
)
RETURNS TABLE (refunded BOOLEAN, remaining INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_remaining INT;
BEGIN
  IF p_cost IS NULL OR p_cost <= 0 THEN
    SELECT ai_credits_balance INTO v_remaining
    FROM public.user_subscriptions
    WHERE user_id = p_user_id;
    RETURN QUERY SELECT FALSE, COALESCE(v_remaining, 0);
    RETURN;
  END IF;

  INSERT INTO public.user_subscriptions (user_id, plan_id, plan, status, ai_credits_balance, updated_at)
  VALUES (p_user_id, 'free', 'free', 'active', 50 + p_cost, NOW())
  ON CONFLICT (user_id) DO UPDATE
  SET ai_credits_balance = public.user_subscriptions.ai_credits_balance + p_cost,
      updated_at = NOW()
  RETURNING ai_credits_balance INTO v_remaining;

  RETURN QUERY SELECT TRUE, v_remaining;
END;
$$;

REVOKE ALL ON FUNCTION public.refund_user_credits(UUID, INT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.refund_user_credits(UUID, INT) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_user_credits(UUID, INT) TO service_role;

NOTIFY pgrst, 'reload schema';
