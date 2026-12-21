ALTER TABLE users
  ADD COLUMN IF NOT EXISTS privacy_notice_version TEXT;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS privacy_consent_at TIMESTAMPTZ;
