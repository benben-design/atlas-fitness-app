-- database/migration_users_sessions.sql
-- ─────────────────────────────────────────────────────────────
-- Phase 1 — Core auth + live workout tables.
-- Creates users, workout_sessions, and workout_sets.
-- Run AFTER init.sql (workout_sets references exercises).
-- ─────────────────────────────────────────────────────────────

-- ── users ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  email      VARCHAR(255) NOT NULL UNIQUE,
  password   VARCHAR(255) NOT NULL,
  created_at TIMESTAMP    DEFAULT NOW(),
  username   VARCHAR(50)
);

CREATE INDEX IF NOT EXISTS        idx_users_email    ON users(email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- ── workout_sessions ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS workout_sessions (
  id          UUID      PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at  TIMESTAMP DEFAULT NOW(),
  finished_at TIMESTAMP,
  notes       TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON workout_sessions(user_id);

-- ── workout_sets ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS workout_sets (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    UUID         NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  user_id       UUID         NOT NULL REFERENCES users(id)            ON DELETE CASCADE,
  exercise_id   INTEGER      NOT NULL REFERENCES exercises(id)        ON DELETE CASCADE,
  exercise_name VARCHAR(150) NOT NULL,
  muscle_group  VARCHAR(100) NOT NULL,
  set_number    INTEGER      NOT NULL DEFAULT 1,
  reps          INTEGER,
  weight_kg     DECIMAL(6,2),
  logged_at     TIMESTAMP    DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sets_session_id ON workout_sets(session_id);
CREATE INDEX IF NOT EXISTS idx_sets_user_id    ON workout_sets(user_id);
