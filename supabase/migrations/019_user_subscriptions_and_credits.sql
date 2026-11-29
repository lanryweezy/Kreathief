-- Migration 019: Provision user_subscriptions table, RLS, and atomic deduct_user_credits RPC
-- Ensures Stripe & Paystack billing webhooks and server-side AI credit metering work in production.

CREATE TABLE IF NOT EXISTS public.user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL DEFAULT 'free',
  plan TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'active',
  ai_credits_balance INT NOT NULL DEFAULT 50 CHECK (ai_credits_balance >= 0),
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  paystack_customer_id TEXT,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user_id ON public.user_subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_stripe_customer ON public.user_subscriptions(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_paystack_customer ON public.user_subscriptions(paystack_customer_id);

-- Row-Level Security: authenticated users can only read their own row; mutations happen server-side via service_role.
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own subscription" ON public.user_subscriptions;
DROP POLICY IF EXISTS "Users can update own subscription" ON public.user_subscriptions;
DROP POLICY IF EXISTS "Users can insert own subscription" ON public.user_subscriptions;

CREATE POLICY "Users can view own subscription"
  ON public.user_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Atomic credit deduction RPC (service_role only). Auto-provisions 50 free credits on first call.
CREATE OR REPLACE FUNCTION public.deduct_user_credits(
  p_user_id UUID,
  p_cost INT
)
RETURNS TABLE (allowed BOOLEAN, remaining INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_remaining INT;
BEGIN
  -- Auto-provision free tier row on first AI request if missing
  INSERT INTO public.user_subscriptions (user_id, plan_id, plan, status, ai_credits_balance)
  VALUES (p_user_id, 'free', 'free', 'active', 50)
  ON CONFLICT (user_id) DO NOTHING;

  IF p_cost <= 0 THEN
    SELECT ai_credits_balance INTO v_remaining
    FROM public.user_subscriptions
    WHERE user_id = p_user_id;
    RETURN QUERY SELECT TRUE, COALESCE(v_remaining, 0);
    RETURN;
  END IF;

  UPDATE public.user_subscriptions
  SET ai_credits_balance = ai_credits_balance - p_cost,
      updated_at = NOW()
  WHERE user_id = p_user_id
    AND ai_credits_balance >= p_cost
  RETURNING ai_credits_balance INTO v_remaining;

  IF FOUND THEN
    RETURN QUERY SELECT TRUE, v_remaining;
  ELSE
    SELECT ai_credits_balance INTO v_remaining
    FROM public.user_subscriptions
    WHERE user_id = p_user_id;
    RETURN QUERY SELECT FALSE, COALESCE(v_remaining, 0);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.deduct_user_credits(UUID, INT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.deduct_user_credits(UUID, INT) FROM anon;
REVOKE ALL ON FUNCTION public.deduct_user_credits(UUID, INT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.deduct_user_credits(UUID, INT) TO service_role;

-- Notify PostgREST to reload schema cache immediately
NOTIFY pgrst, 'reload schema';
