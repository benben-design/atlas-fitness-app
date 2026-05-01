-- migration_performance.sql
-- ─────────────────────────────────────────────────────────────
-- Compound and partial indexes that keep analytics + history
-- queries fast as row counts grow to 10k+ users.
--
-- All use IF NOT EXISTS so this script is safe to re-run.
-- CONCURRENTLY means no table lock — safe on a live database.
-- ─────────────────────────────────────────────────────────────

-- Progress stats: filters on (user_id, finished_at IS NOT NULL, started_at range)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sessions_user_finished
  ON workout_sessions(user_id, finished_at)
  WHERE finished_at IS NOT NULL;

-- Date-range queries (volume, heatmap, weekly charts)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sessions_user_started
  ON workout_sessions(user_id, started_at);

-- Strength history: JOIN workout_sets on (user_id, exercise_id)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sets_user_exercise
  ON workout_sets(user_id, exercise_id);

-- "Continue workout" lookup — active sessions only (tiny subset)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_sessions_active
  ON workout_sessions(user_id)
  WHERE finished_at IS NULL;

-- Routine detail: JOIN exercises ON exercises.id = user_workout_items.exercise_id
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_workout_items_exercise
  ON user_workout_items(exercise_id);
