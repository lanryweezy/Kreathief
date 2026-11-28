-- Migration 016: Server-backed Short Share Links, Pinned Review Comments & Approval Events
-- Note: RLS is enabled with no anon policies so sensitive fields (password_hash, notify_email,
-- notify_webhook_url) are never readable directly by clients. All public /r/:slug operations
-- route through Vercel Edge APIs (api/share-link.ts, api/review-feedback.ts) via service_role.

-- ============================================
-- 1. REVIEW SHARES TABLE (/r/:slug)
-- ============================================
CREATE TABLE IF NOT EXISTS public.review_shares (
  slug TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  project_name TEXT NOT NULL DEFAULT 'Untitled Design',
  owner_user_id TEXT,
  owner_email TEXT,
  notify_email TEXT,
  notify_webhook_url TEXT,
  mode TEXT NOT NULL DEFAULT 'comment' CHECK (mode IN ('view', 'comment')),
  snapshot_json JSONB NOT NULL,
  version_hash TEXT NOT NULL,
  password_hash TEXT,
  expires_at TIMESTAMPTZ,
  view_count INTEGER NOT NULL DEFAULT 0,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'changes_requested')),
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  approved_version_hash TEXT,
  approval_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_shares_project_id ON public.review_shares(project_id);
CREATE INDEX IF NOT EXISTS idx_review_shares_owner_user_id ON public.review_shares(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_review_shares_expires_at ON public.review_shares(expires_at);

ALTER TABLE public.review_shares ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can view own review shares" ON public.review_shares;
CREATE POLICY "Owners can view own review shares"
  ON public.review_shares
  FOR SELECT
  TO authenticated
  USING (auth.uid()::text = owner_user_id);

-- ============================================
-- 2. PINNED REVIEW COMMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.review_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id TEXT NOT NULL,
  share_slug TEXT REFERENCES public.review_shares(slug) ON DELETE CASCADE,
  artboard_id TEXT,
  pin_number INTEGER NOT NULL DEFAULT 1,
  x DOUBLE PRECISION NOT NULL DEFAULT 0,
  y DOUBLE PRECISION NOT NULL DEFAULT 0,
  layer_id TEXT,
  author_name TEXT NOT NULL,
  author_id TEXT NOT NULL,
  author_avatar TEXT,
  content TEXT NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_by_ai BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_comments_project_id ON public.review_comments(project_id);
CREATE INDEX IF NOT EXISTS idx_review_comments_share_slug ON public.review_comments(share_slug);
CREATE INDEX IF NOT EXISTS idx_review_comments_resolved ON public.review_comments(resolved);

ALTER TABLE public.review_comments ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 3. REVIEW NOTIFICATION & AUDIT EVENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.review_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  share_slug TEXT REFERENCES public.review_shares(slug) ON DELETE CASCADE,
  project_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('comment_added', 'approved', 'changes_requested')),
  actor_name TEXT NOT NULL,
  version_hash TEXT,
  payload JSONB NOT NULL DEFAULT '{}',
  email_sent BOOLEAN NOT NULL DEFAULT FALSE,
  webhook_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_events_share_slug ON public.review_events(share_slug);
CREATE INDEX IF NOT EXISTS idx_review_events_project_id ON public.review_events(project_id);
CREATE INDEX IF NOT EXISTS idx_review_events_created_at ON public.review_events(created_at DESC);

ALTER TABLE public.review_events ENABLE ROW LEVEL SECURITY;
