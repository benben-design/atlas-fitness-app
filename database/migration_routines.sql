-- database/migration_routines.sql
-- ─────────────────────────────────────────────────────────────
-- Phase 3 — My Workouts
-- Creates user_workouts (the playlist) and user_workout_items
-- (the playlist tracks) tables.
-- Run AFTER init.sql and migration_subgroups.sql.
-- ─────────────────────────────────────────────────────────────

-- ── user_workouts ────────────────────────────────────────────
-- One row per saved routine. Owned by a single user.
CREATE TABLE IF NOT EXISTS user_workouts (
  id          SERIAL PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        VARCHAR(150) NOT NULL,
  description TEXT,
  created_at  TIMESTAMP DEFAULT NOW(),
  updated_at  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_workouts_user_id ON user_workouts(user_id);

-- ── user_workout_items ───────────────────────────────────────
-- Each row is one exercise slot inside a routine.
-- position drives the display order; defaults mirror the
-- app-wide sensible starting point (3×10, 60 s rest).
CREATE TABLE IF NOT EXISTS user_workout_items (
  id          SERIAL PRIMARY KEY,
  workout_id  INTEGER NOT NULL REFERENCES user_workouts(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id)     ON DELETE CASCADE,
  position    INTEGER NOT NULL DEFAULT 0,
  sets        INTEGER NOT NULL DEFAULT 3,
  reps        INTEGER NOT NULL DEFAULT 10,
  weight_kg   DECIMAL(6, 2),            -- NULL = bodyweight / user fills in live
  rest_secs   INTEGER NOT NULL DEFAULT 60,
  notes       TEXT,                     -- e.g. "pause at bottom", "slow eccentric"
  created_at  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_items_workout_id ON user_workout_items(workout_id);
