-- database/migration_onboarding.sql
-- Adds goal, experience, equipment, and onboarding_completed to users.
-- Existing users are marked complete so they bypass the flow.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS goal                VARCHAR(50),
  ADD COLUMN IF NOT EXISTS experience          VARCHAR(50),
  ADD COLUMN IF NOT EXISTS equipment           VARCHAR(50),
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;

-- Retroactively mark existing users as having completed onboarding
UPDATE users SET onboarding_completed = TRUE;
