-- Coach message ratings + harmful-content reports
-- One row per (user, assistant message). Backs the thumbs up / thumbs down
-- control on each coach reply, and the "report as harmful" escalation that
-- Google Play's generative-AI policy requires.
--
-- Privacy: this table stores REFERENCES ONLY. Message bodies are never copied
-- here — ratings are voluntary feedback that an admin may read later, while the
-- conversation content itself is not. To investigate a live report, join back
-- to coach_messages via coach_message_id.
--
-- Retention: the message/conversation references are ON DELETE SET NULL, not
-- CASCADE, so a rating survives deletion of the thing it pointed at. The admin
-- dashboard counts how many replies were escalated as harmful; under CASCADE
-- that count would silently shrink every time a user deleted a conversation.
-- An orphaned row keeps only the fact that a rating/escalation happened and
-- when — the free-text feedback is scrubbed by trigger (see below), so nothing
-- describing the message survives it.
--
-- Account deletion is unaffected: user_id remains ON DELETE CASCADE, so
-- deleting an account still removes these rows outright, as promised on
-- client/public/delete-account.html.

CREATE TABLE IF NOT EXISTS coach_message_ratings (
  id               SERIAL      PRIMARY KEY,
  user_id          UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id  UUID        REFERENCES coach_conversations(id) ON DELETE SET NULL,
  coach_message_id INTEGER     REFERENCES coach_messages(id) ON DELETE SET NULL,
  rating           VARCHAR(10) NOT NULL CHECK (rating IN ('up', 'down')),
  feedback_text    TEXT,
  is_harmful       BOOLEAN     NOT NULL DEFAULT false,
  created_at       TIMESTAMP   NOT NULL DEFAULT now(),
  updated_at       TIMESTAMP   NOT NULL DEFAULT now(),

  -- A user gets one rating per message; re-rating updates the existing row.
  -- NULLs compare as distinct in Postgres, so orphaned rows never collide.
  UNIQUE (user_id, coach_message_id)
);

-- ── Fix-up for anyone who applied the first revision of this file ───────────
-- That version had coach_message_id NOT NULL and both references ON DELETE
-- CASCADE. Idempotent: no-ops on a fresh install.
ALTER TABLE coach_message_ratings
  ALTER COLUMN coach_message_id DROP NOT NULL;

ALTER TABLE coach_message_ratings
  DROP CONSTRAINT IF EXISTS coach_message_ratings_coach_message_id_fkey;
ALTER TABLE coach_message_ratings
  ADD  CONSTRAINT coach_message_ratings_coach_message_id_fkey
  FOREIGN KEY (coach_message_id) REFERENCES coach_messages(id) ON DELETE SET NULL;

ALTER TABLE coach_message_ratings
  DROP CONSTRAINT IF EXISTS coach_message_ratings_conversation_id_fkey;
ALTER TABLE coach_message_ratings
  ADD  CONSTRAINT coach_message_ratings_conversation_id_fkey
  FOREIGN KEY (conversation_id) REFERENCES coach_conversations(id) ON DELETE SET NULL;

-- ── Indexes ────────────────────────────────────────────────────────────────
-- Lookup for "has this user already rated this message" on load.
CREATE INDEX IF NOT EXISTS idx_coach_ratings_user
  ON coach_message_ratings(user_id, coach_message_id);

-- Moderation queue: pull open harmful reports newest-first without scanning
-- the whole table. Partial index — the vast majority of rows are not reports.
CREATE INDEX IF NOT EXISTS idx_coach_ratings_harmful
  ON coach_message_ratings(created_at DESC)
  WHERE is_harmful = true;

-- Postgres does not auto-index foreign keys. Without this, both the ON DELETE
-- SET NULL action and the scrub trigger below would seq-scan this table once
-- per deleted message — a conversation delete would be O(messages × ratings).
CREATE INDEX IF NOT EXISTS idx_coach_ratings_message
  ON coach_message_ratings(coach_message_id);

-- Same reason, for the other unindexed foreign key. Deleting a conversation
-- fires ON DELETE SET NULL against this column too, and without an index that
-- action seq-scans the ratings table once per deleted conversation.
CREATE INDEX IF NOT EXISTS idx_coach_ratings_conversation
  ON coach_message_ratings(conversation_id);

-- ── Scrub free text when the rated message goes away ───────────────────────
-- ON DELETE SET NULL drops the reference but would leave feedback_text behind,
-- and that text is the user describing the reply ("it told me to…"). Once the
-- message is gone the row must carry no description of it — only that a rating
-- or escalation occurred, and when. Deleting a conversation cascades to
-- coach_messages, so this covers conversation deletion too.
CREATE OR REPLACE FUNCTION scrub_coach_rating_feedback() RETURNS TRIGGER AS $$
BEGIN
  UPDATE coach_message_ratings
     SET feedback_text = NULL,
         updated_at    = now()
   WHERE coach_message_id = OLD.id
     AND feedback_text IS NOT NULL;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_scrub_coach_rating_feedback ON coach_messages;
CREATE TRIGGER trg_scrub_coach_rating_feedback
  BEFORE DELETE ON coach_messages
  FOR EACH ROW EXECUTE FUNCTION scrub_coach_rating_feedback();
