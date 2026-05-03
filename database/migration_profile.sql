-- migration_profile.sql
-- Adds user profile fields: gender, body weight, height, DOB, unit pref, avatar colour.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS gender           VARCHAR(20),
  ADD COLUMN IF NOT EXISTS body_weight_kg   DECIMAL(5,1),
  ADD COLUMN IF NOT EXISTS height_cm        DECIMAL(5,1),
  ADD COLUMN IF NOT EXISTS date_of_birth    DATE,
  ADD COLUMN IF NOT EXISTS weight_unit      VARCHAR(3)  NOT NULL DEFAULT 'kg',
  ADD COLUMN IF NOT EXISTS avatar_color     VARCHAR(7)  NOT NULL DEFAULT '#e8ff47';
