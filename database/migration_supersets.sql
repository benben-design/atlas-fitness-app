-- migration_supersets.sql
-- Run after migration_routines.sql.
-- Adds superset group support to saved workout routines.
--
-- A superset_group belongs to one workout. Items in the same group
-- are performed back-to-back with no rest between them.
-- Items with superset_group_id = NULL are plain exercises (unaffected).
-- ─────────────────────────────────────────────────────────────────────

-- One row per superset within a workout
CREATE TABLE IF NOT EXISTS superset_groups (
  id          SERIAL      PRIMARY KEY,
  workout_id  INTEGER     NOT NULL REFERENCES user_workouts(id) ON DELETE CASCADE,
  rest_secs   INTEGER     NOT NULL DEFAULT 60,
  created_at  TIMESTAMP   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS superset_groups_workout_id_idx ON superset_groups(workout_id);

-- Link each item to its superset group (NULL = regular exercise)
ALTER TABLE user_workout_items
  ADD COLUMN IF NOT EXISTS superset_group_id INTEGER
    REFERENCES superset_groups(id) ON DELETE SET NULL;
