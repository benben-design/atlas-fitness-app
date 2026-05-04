-- Multi-conversation coach history
-- Each conversation is a named thread; messages belong to a conversation.

CREATE TABLE IF NOT EXISTS coach_conversations (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title          TEXT        NOT NULL DEFAULT 'New chat',
  created_at     TIMESTAMP   NOT NULL DEFAULT now(),
  last_message_at TIMESTAMP  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coach_conversations_user
  ON coach_conversations(user_id, last_message_at DESC);

-- Add conversation_id to existing messages table
ALTER TABLE coach_messages
  ADD COLUMN IF NOT EXISTS conversation_id UUID REFERENCES coach_conversations(id) ON DELETE CASCADE;

-- Backfill: wrap existing messages into a single legacy conversation per user
DO $$
DECLARE
  u RECORD;
  conv_id UUID;
BEGIN
  FOR u IN SELECT DISTINCT user_id FROM coach_messages WHERE conversation_id IS NULL LOOP
    INSERT INTO coach_conversations (user_id, title, created_at, last_message_at)
    VALUES (
      u.user_id,
      'Previous chat',
      (SELECT MIN(created_at) FROM coach_messages WHERE user_id = u.user_id),
      (SELECT MAX(created_at) FROM coach_messages WHERE user_id = u.user_id)
    )
    RETURNING id INTO conv_id;

    UPDATE coach_messages
    SET conversation_id = conv_id
    WHERE user_id = u.user_id AND conversation_id IS NULL;
  END LOOP;
END $$;
