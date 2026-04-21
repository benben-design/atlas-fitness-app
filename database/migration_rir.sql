-- migration_rir.sql
-- Adds optional RIR (Reps In Reserve) to routine items.
-- When set, the frontend shows RIR instead of reps.
-- reps stays non-null (defaults to 10) so existing rows are unaffected.

ALTER TABLE user_workout_items
  ADD COLUMN IF NOT EXISTS rir INTEGER CHECK (rir >= 0 AND rir <= 20);
