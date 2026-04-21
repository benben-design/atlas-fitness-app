-- migration_progress.sql
-- Adds tables for user goals (weekly session target + per-exercise weight targets)

CREATE TABLE IF NOT EXISTS user_goals (
  id               SERIAL PRIMARY KEY,
  user_id          UUID REFERENCES users(id) ON DELETE CASCADE,
  sessions_per_week INTEGER NOT NULL DEFAULT 3,
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id)
);

CREATE INDEX IF NOT EXISTS idx_user_goals_user ON user_goals(user_id);

CREATE TABLE IF NOT EXISTS user_exercise_targets (
  id               SERIAL PRIMARY KEY,
  user_id          UUID REFERENCES users(id) ON DELETE CASCADE,
  exercise_id      INTEGER REFERENCES exercises(id) ON DELETE CASCADE,
  target_weight_kg DECIMAL(6,2) NOT NULL,
  created_at       TIMESTAMP DEFAULT NOW(),
  updated_at       TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, exercise_id)
);

CREATE INDEX IF NOT EXISTS idx_user_exercise_targets_user ON user_exercise_targets(user_id);
