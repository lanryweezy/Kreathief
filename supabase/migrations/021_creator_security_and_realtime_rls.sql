-- Migration 021: Harden creator privileges, protect creators.email PII,
--                fix & deduplicate record_template_remix RPC, and add Realtime RLS.

-- ============================================
-- 1. LOCK CREATOR & PLAN COLUMNS ON public.profiles
-- ============================================
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role'
     AND current_setting('app.plan_sync', true) <> 'on'
     AND current_setting('app.creator_payout', true) <> 'on' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.plan := 'free';
      NEW.is_creator := false;
      NEW.creator_status := CASE
        WHEN NEW.creator_status = 'pending' THEN 'pending'
        ELSE 'none'
      END;
      NEW.creator_credits_earned := 0;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.plan IS DISTINCT FROM OLD.plan THEN
        NEW.plan := OLD.plan;
      END IF;
      IF NEW.is_creator IS DISTINCT FROM OLD.is_creator THEN
        NEW.is_creator := OLD.is_creator;
      END IF;
      IF NEW.creator_credits_earned IS DISTINCT FROM OLD.creator_credits_earned THEN
        NEW.creator_credits_earned := OLD.creator_credits_earned;
      END IF;
      IF NEW.creator_status IS DISTINCT FROM OLD.creator_status THEN
        -- Authenticated users may only transition their own creator application from 'none' -> 'pending'
        IF NOT (COALESCE(OLD.creator_status, 'none') = 'none' AND NEW.creator_status = 'pending') THEN
          NEW.creator_status := OLD.creator_status;
        END IF;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_privileged_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_privileged_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_privileged_columns();

-- ============================================
-- 2. PROTECT public.creators PII (email) & is_verified
-- ============================================
CREATE OR REPLACE FUNCTION public.guard_creators_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_verified := false;
    ELSIF TG_OP = 'UPDATE' AND NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
      NEW.is_verified := OLD.is_verified;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_creators_privileged_columns ON public.creators;
CREATE TRIGGER trg_guard_creators_privileged_columns
  BEFORE INSERT OR UPDATE ON public.creators
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_creators_privileged_columns();

REVOKE SELECT ON public.creators FROM anon, authenticated;
GRANT SELECT (id, user_id, name, portfolio_url, specialization, is_verified, created_at)
  ON public.creators TO anon, authenticated;

CREATE OR REPLACE VIEW public.public_creators AS
SELECT
  id,
  user_id,
  name,
  portfolio_url,
  specialization,
  is_verified,
  created_at
FROM public.creators;

GRANT SELECT ON public.public_creators TO anon, authenticated;

-- ============================================
-- 3. HARDEN & DEDUPLICATE record_template_remix()
-- ============================================
-- Remove any prior duplicate rows per (template_id, remixer_id) before indexing
DELETE FROM public.marketplace_remixes a
USING public.marketplace_remixes b
WHERE a.ctid > b.ctid
  AND a.template_id = b.template_id
  AND a.remixer_id IS NOT NULL
  AND a.remixer_id = b.remixer_id;

CREATE UNIQUE INDEX IF NOT EXISTS idx_marketplace_remixes_unique_user
  ON public.marketplace_remixes (template_id, remixer_id)
  WHERE remixer_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.record_template_remix(
  p_template_id UUID,
  p_remixer_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_author_id UUID;
  v_inserted_credits INTEGER := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('credited', false, 'authorCreditsAwarded', 0, 'reason', 'authentication_required');
  END IF;

  IF p_remixer_id IS NOT NULL AND p_remixer_id <> v_caller_id THEN
    RETURN jsonb_build_object('credited', false, 'authorCreditsAwarded', 0, 'reason', 'forbidden_remixer_spoof');
  END IF;

  UPDATE public.marketplace_templates
  SET downloads = COALESCE(downloads, 0) + 1
  WHERE id = p_template_id
  RETURNING author_id INTO v_author_id;

  IF v_author_id IS NULL THEN
    RETURN jsonb_build_object('credited', false, 'authorCreditsAwarded', 0);
  END IF;

  -- Award +2 AI credits once per distinct authenticated remixer (never on self-remixes)
  IF v_caller_id <> v_author_id THEN
    INSERT INTO public.marketplace_remixes (template_id, author_id, remixer_id, credits_awarded)
    VALUES (p_template_id, v_author_id, v_caller_id, 2)
    ON CONFLICT (template_id, remixer_id) WHERE remixer_id IS NOT NULL DO NOTHING
    RETURNING credits_awarded INTO v_inserted_credits;

    v_inserted_credits := COALESCE(v_inserted_credits, 0);

    IF v_inserted_credits > 0 THEN
      PERFORM set_config('app.creator_payout', 'on', true);

      INSERT INTO public.user_subscriptions (user_id, plan_id, plan, status, ai_credits_balance)
      VALUES (v_author_id, 'free', 'free', 'active', 50 + v_inserted_credits)
      ON CONFLICT (user_id) DO UPDATE
        SET ai_credits_balance = COALESCE(public.user_subscriptions.ai_credits_balance, 0) + v_inserted_credits,
            updated_at = NOW();

      UPDATE public.profiles
      SET creator_credits_earned = COALESCE(creator_credits_earned, 0) + v_inserted_credits
      WHERE id = v_author_id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'credited', v_inserted_credits > 0,
    'authorCreditsAwarded', v_inserted_credits
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_template_remix(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_template_remix(UUID, UUID) TO authenticated, service_role;

-- ============================================
-- 4. PRIVATE REALTIME CHANNEL RLS (project:%)
-- ============================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'realtime'
      AND table_name = 'messages'
  ) THEN
    EXECUTE 'ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY';

    EXECUTE 'DROP POLICY IF EXISTS "Project members can read private realtime messages" ON realtime.messages';
    EXECUTE '
      CREATE POLICY "Project members can read private realtime messages"
        ON realtime.messages
        FOR SELECT
        TO authenticated
        USING (
          realtime.topic() LIKE ''project:%''
          AND EXISTS (
            SELECT 1
            FROM public.projects p
            WHERE p.id::text = split_part(realtime.topic(), '':'', 2)
              AND (p.user_id = auth.uid() OR p.is_public = true)
          )
        )';

    EXECUTE 'DROP POLICY IF EXISTS "Project members can send private realtime messages" ON realtime.messages';
    EXECUTE '
      CREATE POLICY "Project members can send private realtime messages"
        ON realtime.messages
        FOR INSERT
        TO authenticated
        WITH CHECK (
          realtime.topic() LIKE ''project:%''
          AND EXISTS (
            SELECT 1
            FROM public.projects p
            WHERE p.id::text = split_part(realtime.topic(), '':'', 2)
              AND (p.user_id = auth.uid() OR p.is_public = true)
          )
        )';
  END IF;
END;
$$;
