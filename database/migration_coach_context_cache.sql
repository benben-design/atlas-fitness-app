-- database/migration_coach_context_cache.sql
-- Caches the coach's built system prompt per conversation.
--
-- Why: every chat turn used to rebuild the coaching context from ~10 parallel
-- queries (profile, last 10 sessions, PRs, 30-day volume, goals, trends,
-- routines, targets, cross-conversation history) and hand the result to
-- Anthropic as a fresh system prompt. Both halves of that were waste — the
-- queries re-ran per message, and a prompt that is rebuilt is a prompt whose
-- bytes can drift, which silently defeats Anthropic's prompt caching (a
-- prefix match: one changed byte invalidates the whole cached prefix).
--
-- Storing the rendered prompt makes it byte-identical for every turn in a
-- conversation, which is the precondition for cache reads at ~0.1x input cost.
--
-- Staleness is handled in server/routes/coach.js, not here: the snapshot is
-- rebuilt when it is older than the TTL defined there, or when the user has
-- logged training since context_built_at. Storing built_at (rather than an
-- expiry) keeps both checks possible from one column.
--
-- Not user data: this is a derived cache of rows that already exist elsewhere.
-- It lives on coach_conversations, so it is removed by the same CASCADE that
-- removes the conversation, and by account deletion.

ALTER TABLE coach_conversations
  ADD COLUMN IF NOT EXISTS context_snapshot TEXT;

ALTER TABLE coach_conversations
  ADD COLUMN IF NOT EXISTS context_built_at TIMESTAMP;
