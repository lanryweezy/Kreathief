-- Kreathief Viral Referral Credit Loop (?ref=CODE -> +25 AI credits for both inviter and new user)
-- Atomic, self-referral-proof, idempotent Postgres RPCs tied directly to public.user_subscriptions.

CREATE TABLE IF NOT EXISTS public.user_referrals (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL UNIQUE,
  referred_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  referrals_count INTEGER NOT NULL DEFAULT 0,
  bonus_credits_earned INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_referrals_code_lower ON public.user_referrals (lower(referral_code));

CREATE TABLE IF NOT EXISTS public.referral_claims (
  referred_user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  referrer_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL,
  bonus_credits INTEGER NOT NULL DEFAULT 25,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT no_self_referral CHECK (referred_user_id <> referrer_user_id)
);

CREATE INDEX IF NOT EXISTS idx_referral_claims_referrer ON public.referral_claims (referrer_user_id, created_at DESC);

ALTER TABLE public.user_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_claims ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_referrals' AND policyname = 'Users can read own referral profile'
  ) THEN
    CREATE POLICY "Users can read own referral profile"
      ON public.user_referrals
      FOR SELECT
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'referral_claims' AND policyname = 'Users can read own referral claims'
  ) THEN
    CREATE POLICY "Users can read own referral claims"
      ON public.referral_claims
      FOR SELECT
      USING (auth.uid() = referred_user_id OR auth.uid() = referrer_user_id);
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_referral_code()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row public.user_referrals%ROWTYPE;
  v_candidate TEXT;
  v_attempts INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('error', 'not_authenticated');
  END IF;

  SELECT * INTO v_row FROM public.user_referrals WHERE user_id = v_uid;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'referral_code', v_row.referral_code,
      'referrals_count', v_row.referrals_count,
      'bonus_credits_earned', v_row.bonus_credits_earned
    );
  END IF;

  LOOP
    v_attempts := v_attempts + 1;
    v_candidate := 'KR' || upper(substr(md5(v_uid::TEXT || '-' || v_attempts::TEXT || '-' || clock_timestamp()::TEXT), 1, 6));
    BEGIN
      INSERT INTO public.user_referrals (user_id, referral_code)
      VALUES (v_uid, v_candidate)
      RETURNING * INTO v_row;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempts >= 8 THEN
        RAISE EXCEPTION 'Unable to generate unique referral code';
      END IF;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'referral_code', v_row.referral_code,
    'referrals_count', v_row.referrals_count,
    'bonus_credits_earned', v_row.bonus_credits_earned
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_referral_bonus(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clean_code TEXT := upper(trim(coalesce(p_code, '')));
  v_referrer UUID;
  v_bonus INTEGER := 25;
  v_inserted BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('claimed', FALSE, 'reason', 'not_authenticated');
  END IF;

  IF length(v_clean_code) < 4 OR length(v_clean_code) > 24 THEN
    RETURN jsonb_build_object('claimed', FALSE, 'reason', 'invalid_code');
  END IF;

  SELECT user_id INTO v_referrer
  FROM public.user_referrals
  WHERE upper(referral_code) = v_clean_code
  LIMIT 1;

  IF v_referrer IS NULL THEN
    RETURN jsonb_build_object('claimed', FALSE, 'reason', 'code_not_found');
  END IF;

  IF v_referrer = v_uid THEN
    RETURN jsonb_build_object('claimed', FALSE, 'reason', 'self_referral_not_allowed');
  END IF;

  INSERT INTO public.referral_claims (referred_user_id, referrer_user_id, referral_code, bonus_credits)
  VALUES (v_uid, v_referrer, v_clean_code, v_bonus)
  ON CONFLICT (referred_user_id) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF NOT v_inserted THEN
    RETURN jsonb_build_object('claimed', FALSE, 'reason', 'already_claimed');
  END IF;

  -- Record attribution on new user's referral row
  INSERT INTO public.user_referrals (user_id, referral_code, referred_by)
  VALUES (v_uid, 'KR' || upper(substr(md5(v_uid::TEXT), 1, 6)), v_referrer)
  ON CONFLICT (user_id) DO UPDATE
    SET referred_by = COALESCE(public.user_referrals.referred_by, EXCLUDED.referred_by),
        updated_at = NOW();

  -- Increment inviter metrics
  UPDATE public.user_referrals
  SET referrals_count = referrals_count + 1,
      bonus_credits_earned = bonus_credits_earned + v_bonus,
      updated_at = NOW()
  WHERE user_id = v_referrer;

  -- Credit BOTH new user (+25) and inviter (+25) atomically on user_subscriptions
  INSERT INTO public.user_subscriptions (user_id, plan_id, plan, status, ai_credits_balance, updated_at)
  VALUES (v_uid, 'free', 'free', 'active', 50 + v_bonus, NOW())
  ON CONFLICT (user_id) DO UPDATE
    SET ai_credits_balance = COALESCE(public.user_subscriptions.ai_credits_balance, 0) + v_bonus,
        updated_at = NOW();

  INSERT INTO public.user_subscriptions (user_id, plan_id, plan, status, ai_credits_balance, updated_at)
  VALUES (v_referrer, 'free', 'free', 'active', 50 + v_bonus, NOW())
  ON CONFLICT (user_id) DO UPDATE
    SET ai_credits_balance = COALESCE(public.user_subscriptions.ai_credits_balance, 0) + v_bonus,
        updated_at = NOW();

  RETURN jsonb_build_object(
    'claimed', TRUE,
    'bonus_credits', v_bonus,
    'referrer_id', v_referrer
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_or_create_referral_code() TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_referral_bonus(TEXT) TO authenticated;
