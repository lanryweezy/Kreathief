-- ============================================================================
-- Migration 022: Permanent 'assets' Storage Bucket & Owner-Scoped RLS
-- Ensures AI-generated images migrated from temporary provider CDNs (fal.media,
-- replicate.delivery) are stored permanently under users/<auth.uid()>/...
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'assets',
  'assets',
  true,
  20971520, -- 20 MB per asset
  ARRAY[
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/svg+xml',
    'image/gif',
    'image/avif'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read access so rendered canvases, shared review links, and exports load cleanly
DROP POLICY IF EXISTS "Public read access for studio assets" ON storage.objects;
CREATE POLICY "Public read access for studio assets"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'assets');

-- Authenticated users may upload strictly inside their own users/<uid>/... prefix
DROP POLICY IF EXISTS "Users can upload own studio assets" ON storage.objects;
CREATE POLICY "Users can upload own studio assets"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'assets'
    AND (storage.foldername(name))[1] = 'users'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

-- Authenticated users may update/delete only their own assets
DROP POLICY IF EXISTS "Users can update own studio assets" ON storage.objects;
CREATE POLICY "Users can update own studio assets"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'assets'
    AND (storage.foldername(name))[1] = 'users'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete own studio assets" ON storage.objects;
CREATE POLICY "Users can delete own studio assets"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'assets'
    AND (storage.foldername(name))[1] = 'users'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );
