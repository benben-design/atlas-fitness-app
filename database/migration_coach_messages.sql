-- Persistent coach conversation history
-- One row per message (user or assistant) per user.
-- We keep the last 50 rows per user; older rows are pruned on insert.

CREATE TABLE IF NOT EXISTS coach_messages (
  id         SERIAL PRIMARY KEY,
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
  content    TEXT        NOT NULL,
  created_at TIMESTAMP   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coach_messages_user_id
  ON coach_messages(user_id, created_at DESC);
