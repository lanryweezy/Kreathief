-- Email Campaign Tracking Tables

-- Campaigns table
CREATE TABLE IF NOT EXISTS email_campaigns (
  id TEXT PRIMARY KEY,
  target_audience TEXT NOT NULL,
  emails_sent INTEGER DEFAULT 0,
  opens_tracked INTEGER DEFAULT 0,
  replies_received INTEGER DEFAULT 0,
  conversions INTEGER DEFAULT 0,
  profiles JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tracking events table
CREATE TABLE IF NOT EXISTS email_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id TEXT REFERENCES email_campaigns(id),
  profile_url TEXT NOT NULL,
  opened_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  user_agent TEXT,
  ip_address TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_email_tracking_campaign ON email_tracking(campaign_id);
CREATE INDEX IF NOT EXISTS idx_email_tracking_profile ON email_tracking(profile_url);
CREATE INDEX IF NOT EXISTS idx_campaigns_created ON email_campaigns(created_at DESC);

-- Enable Row Level Security
ALTER TABLE email_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_tracking ENABLE ROW LEVEL SECURITY;

-- Allow public reads for tracking pixel (no auth required)
CREATE POLICY "Allow public tracking pixel" ON email_tracking
  FOR INSERT TO anon
  WITH CHECK (true);

-- Only authenticated users can view campaigns
CREATE POLICY "Authenticated users can view campaigns" ON email_campaigns
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert campaigns" ON email_campaigns
  FOR INSERT TO authenticated
  WITH CHECK (true);
