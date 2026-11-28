-- Creator Template Marketplace revenue-share & remix tracking

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_creator BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS creator_status TEXT NOT NULL DEFAULT 'none' CHECK (creator_status IN ('none', 'pending', 'approved')),
  ADD COLUMN IF NOT EXISTS creator_specialization TEXT NULL,
  ADD COLUMN IF NOT EXISTS creator_credits_earned INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.marketplace_remixes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL,
  author_id UUID NOT NULL,
  remixer_id UUID NULL,
  credits_awarded INTEGER NOT NULL DEFAULT 2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_marketplace_remixes_author
  ON public.marketplace_remixes (author_id, created_at DESC);

ALTER TABLE public.marketplace_remixes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Creators can view own remix payouts" ON public.marketplace_remixes;
CREATE POLICY "Creators can view own remix payouts"
  ON public.marketplace_remixes
  FOR SELECT
  USING (auth.uid() = author_id OR auth.uid() = remixer_id);

CREATE OR REPLACE FUNCTION public.record_template_remix(
  p_template_id UUID,
  p_remixer_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_author_id UUID;
  v_awarded INTEGER := 0;
BEGIN
  UPDATE public.marketplace_templates
  SET downloads = COALESCE(downloads, 0) + 1
  WHERE id = p_template_id
  RETURNING author_id INTO v_author_id;

  IF v_author_id IS NULL THEN
    RETURN jsonb_build_object('credited', false, 'authorCreditsAwarded', 0);
  END IF;

  -- Award +2 AI credits to the template author when a different user remixes their template
  IF p_remixer_id IS NULL OR p_remixer_id <> v_author_id THEN
    v_awarded := 2;
    INSERT INTO public.marketplace_remixes (template_id, author_id, remixer_id, credits_awarded)
    VALUES (p_template_id, v_author_id, p_remixer_id, v_awarded);

    UPDATE public.profiles
    SET
      ai_credits = COALESCE(ai_credits, 0) + v_awarded,
      creator_credits_earned = COALESCE(creator_credits_earned, 0) + v_awarded
    WHERE id = v_author_id;
  END IF;

  RETURN jsonb_build_object('credited', v_awarded > 0, 'authorCreditsAwarded', v_awarded);
END;
$$;
