-- database/migration_pro.sql
-- Adds is_pro flag to users; defaults false so all existing users are unaffected.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_pro BOOLEAN NOT NULL DEFAULT false;
