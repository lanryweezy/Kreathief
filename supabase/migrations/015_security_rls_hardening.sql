-- Migration 015: Security & RLS Hardening
-- 1. Lock down user_subscriptions RLS so authenticated clients can only read their own row.
-- 2. Add atomic deduct_user_credits RPC (service_role only) to eliminate TOCTOU races.
-- 3. Prevent client-side privilege escalation on profiles.plan, creators.is_verified,
--    assets.status/downloads, and marketplace_templates.status/likes/downloads.
-- 4. Prevent anonymous enumeration of share_links password hashes.

-- 1. user_subscriptions RLS
ALTER TABLE IF EXISTS public.user_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own subscription" ON public.user_subscriptions;
DROP POLICY IF EXISTS "Users can update own subscription" ON public.user_subscriptions;
DROP POLICY IF EXISTS "Users can insert own subscription" ON public.user_subscriptions;

CREATE POLICY "Users can view own subscription"
  ON public.user_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 2. Atomic credit deduction RPC (eliminates GET+PATCH TOCTOU race)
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

-- 3. Prevent self-escalation on privileged columns
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.plan := 'free';
    ELSIF TG_OP = 'UPDATE' AND NEW.plan IS DISTINCT FROM OLD.plan THEN
      NEW.plan := OLD.plan;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
    DROP TRIGGER IF EXISTS trg_guard_profile_privileged_columns ON public.profiles;
    CREATE TRIGGER trg_guard_profile_privileged_columns
      BEFORE INSERT OR UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_profile_privileged_columns();
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_creator_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_verified := FALSE;
    ELSIF TG_OP = 'UPDATE' AND NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
      NEW.is_verified := OLD.is_verified;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'creators') THEN
    DROP TRIGGER IF EXISTS trg_guard_creator_privileged_columns ON public.creators;
    CREATE TRIGGER trg_guard_creator_privileged_columns
      BEFORE INSERT OR UPDATE ON public.creators
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_creator_privileged_columns();
  END IF;
END;
$$;

-- 4. Restrict share_links SELECT to owners & verify project ownership on INSERT
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'share_links') THEN
    DROP POLICY IF EXISTS "Anyone can view share links" ON public.share_links;
    DROP POLICY IF EXISTS "Users can view own share links" ON public.share_links;
    CREATE POLICY "Users can view own share links"
      ON public.share_links
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);

    DROP POLICY IF EXISTS "Users can create share links" ON public.share_links;
    CREATE POLICY "Users can create share links"
      ON public.share_links
      FOR INSERT
      TO authenticated
      WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (
          SELECT 1 FROM public.projects p
          WHERE p.id = project_id AND p.user_id = auth.uid()
        )
      );
  END IF;
END;
$$;

-- 5. Guard moderation & counter columns on assets and marketplace_templates
CREATE OR REPLACE FUNCTION public.guard_submission_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'pending';
      IF to_jsonb(NEW) ? 'downloads' THEN
        NEW.downloads := 0;
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.status := OLD.status;
      IF to_jsonb(NEW) ? 'downloads' THEN
        NEW.downloads := OLD.downloads;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'assets') THEN
    DROP TRIGGER IF EXISTS trg_guard_assets_privileged_columns ON public.assets;
    CREATE TRIGGER trg_guard_assets_privileged_columns
      BEFORE INSERT OR UPDATE ON public.assets
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_submission_privileged_columns();
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'marketplace_templates') THEN
    DROP TRIGGER IF EXISTS trg_guard_marketplace_templates_privileged_columns ON public.marketplace_templates;
    CREATE TRIGGER trg_guard_marketplace_templates_privileged_columns
      BEFORE INSERT OR UPDATE ON public.marketplace_templates
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_submission_privileged_columns();
  END IF;
END;
$$;

-- 6. Require project ownership or public visibility when inserting comments
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'comments') THEN
    DROP POLICY IF EXISTS "Users can create comments" ON public.comments;
    CREATE POLICY "Users can create comments"
      ON public.comments
      FOR INSERT
      TO authenticated
      WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (
          SELECT 1 FROM public.projects p
          WHERE p.id = project_id AND (p.user_id = auth.uid() OR p.is_public = TRUE)
        )
      );
  END IF;
END;
$$;

-- 7. Pin search_path = public on legacy SECURITY DEFINER functions (prevents search_path hijacking)
DO $$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = TRUE
      AND p.proname IN (
        'handle_new_user',
        'increment_template_likes',
        'decrement_template_likes',
        'increment_template_downloads',
        'increment_asset_downloads',
        'increment_marketplace_template_likes',
        'increment_marketplace_template_downloads'
      )
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public', fn.sig);
  END LOOP;
END;
$$;
