-- Kreathief Studio Assets Catalog (Tier 2 + Tier 3 Zero-Bloat Asset Engine)
-- Supports Supabase Storage on Day 1 and automatic zero-rewrite switch to Cloudflare R2 (assets.kreathief.com).

CREATE TABLE IF NOT EXISTS public.studio_assets (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  pack_title TEXT NOT NULL,
  pack_badge TEXT NOT NULL DEFAULT 'NB3 3D',
  pack_accent TEXT NOT NULL DEFAULT '#7c3aed',
  category TEXT NOT NULL DEFAULT 'nb3-3d',
  name TEXT NOT NULL,
  prompt TEXT,
  thumb_url TEXT NOT NULL,
  full_url TEXT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'supabase' CHECK (storage_provider IN ('r2', 'supabase', 'local')),
  storage_key TEXT NOT NULL,
  width INTEGER NOT NULL DEFAULT 512,
  height INTEGER NOT NULL DEFAULT 512,
  keywords TEXT[] NOT NULL DEFAULT '{}',
  source_model TEXT NOT NULL DEFAULT 'fal-ai/nano-banana-3',
  is_public BOOLEAN NOT NULL DEFAULT true,
  downloads INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_studio_assets_category ON public.studio_assets (category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_studio_assets_pack_id ON public.studio_assets (pack_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_studio_assets_keywords_gin ON public.studio_assets USING GIN (keywords);
CREATE INDEX IF NOT EXISTS idx_studio_assets_search_gin ON public.studio_assets USING GIN (
  to_tsvector('english', coalesce(name, '') || ' ' || coalesce(pack_title, '') || ' ' || coalesce(prompt, ''))
);

ALTER TABLE public.studio_assets ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'studio_assets' AND policyname = 'Public studio assets are readable by everyone'
  ) THEN
    CREATE POLICY "Public studio assets are readable by everyone"
      ON public.studio_assets
      FOR SELECT
      USING (is_public = true);
  END IF;
END
$$;

-- Provision public Supabase Storage bucket for Day-1 zero-card asset hosting
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'studio-assets',
  'studio-assets',
  true,
  5242880,
  ARRAY['image/webp', 'image/png', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read access for studio-assets'
  ) THEN
    CREATE POLICY "Public read access for studio-assets"
      ON storage.objects
      FOR SELECT
      USING (bucket_id = 'studio-assets');
  END IF;
END
$$;
