// server/routes/coach.js
import { Router }     from 'express';
import rateLimit      from 'express-rate-limit';
import Anthropic      from '@anthropic-ai/sdk';
import pool           from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePro }  from '../middleware/requirePro.js';

const router = Router();
router.use(requireAuth);

// Ratings are cheap writes, but the endpoint is unauthenticated-adjacent in the
// sense that any signed-in user can hit it in a loop. Keyed per user rather
// than per IP (the global IP limiter in index.js already covers that), so one
// user cannot spend another's budget — households and mobile carriers share IPs.
//
// 120 per 15 min is far beyond real use: rating every reply in a long session
// is a handful of calls, and the coach itself is capped at 150 messages/month.
const ratingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  // Mounted only on routes behind requireAuth, so req.user is always present.
  keyGenerator: req => req.user?.id ?? 'anonymous',
  message: { success: false, error: 'Too many rating submissions, please slow down.' },
});

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const COACH_MODEL = 'claude-sonnet-4-6';

// ── Tuning constants ─────────────────────────────────────────
// Monthly user-message cap per PRO subscriber. Mirrored in the client's
// warning banner and limit message (client/src/pages/CoachPage.jsx) and in the
// paywall feature list (client/src/components/PaywallSheet.jsx) — change all
// three together or the app advertises a limit it does not enforce.
const MONTHLY_MESSAGE_LIMIT = 150;

// How many messages of *other* conversations are folded into the system prompt
// so the coach remembers past chats. This is the single largest variable chunk
// of the prompt, and it is paid for on every turn of every conversation.
// 12 ≈ six exchanges — enough to carry the user's stated preferences and the
// last thread of advice, without re-sending a transcript.
const CROSS_CONVERSATION_HISTORY_LIMIT = 12;

// How long a built coaching context may be reused before it is rebuilt.
//
// The data in the context only changes meaningfully when the user trains, and
// that is detected exactly (see getCoachingContext) rather than guessed at —
// so this TTL is a backstop for everything a set-log doesn't cover: profile
// edits, a new routine, a changed goal weight, a new bodyweight. Those are
// low-frequency and low-stakes; being up to a day behind on them costs the
// user nothing, while rebuilding hourly would re-run 10 queries and mint a new
// (uncached) system prompt for no benefit.
//
// Passed to Postgres as an interval literal.
const CONTEXT_TTL = '24 hours';

// ── POST /api/coach/chat ─────────────────────────────────────
// Accepts { messages: [{role, content}] }, builds user context from DB,
// and streams the coach reply as SSE (data: JSON lines, data: [DONE]).
router.post('/chat', requirePro, async (req, res) => {
  const userId   = req.user.id;
  const { messages } = req.body;
  const incomingConvId = req.body.conversation_id ?? null;

  // ── Monthly message limit ─────────────────────────────────────
  const { rows: [monthlyRow] } = await pool.query(
    `SELECT COUNT(*) AS count FROM coach_messages
     WHERE user_id = $1 AND role = 'user'
       AND created_at >= DATE_TRUNC('month', NOW())`,
    [userId]
  );

  const monthlyCount = parseInt(monthlyRow.count, 10);
  if (monthlyCount >= MONTHLY_MESSAGE_LIMIT) {
    const now          = new Date();
    const resetDate    = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const resetDateStr = resetDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    return res.status(429).json({
      success:    false,
      error:      'MONTHLY_LIMIT_REACHED',
      message:    `Monthly message limit reached (${MONTHLY_MESSAGE_LIMIT} messages). Your limit resets on ${resetDateStr}.`,
      reset_date: resetDateStr,
    });
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ success: false, error: 'messages array is required' });
  }

  try {
    const lastUserMsg  = messages[messages.length - 1];
    const titleSnippet = lastUserMsg.content.slice(0, 60);

    // ── Resolve conversation + coaching context ──────────────
    // The coaching context is built once per conversation and cached on the
    // conversation row, so a continuing chat neither re-runs the ~10 context
    // queries nor re-renders a system prompt Anthropic has already cached.
    // A new conversation builds once and stores the result on the row it
    // creates, so nothing is written if the build fails.
    let convId        = incomingConvId;
    let systemPrompt;
    let contextReused = false;

    if (convId) {
      ({ systemPrompt, reused: contextReused } = await getCoachingContext(userId, convId));
      await pool.query(
        `UPDATE coach_conversations SET last_message_at = now() WHERE id = $1 AND user_id = $2`,
        [convId, userId]
      );
    } else {
      systemPrompt = await buildCoachingContext(userId, null);
      const { rows: [conv] } = await pool.query(
        `INSERT INTO coach_conversations
           (user_id, title, last_message_at, context_snapshot, context_built_at)
         VALUES ($1, $2, now(), $3, now())
         RETURNING id`,
        [userId, titleSnippet, systemPrompt]
      );
      convId = conv.id;
    }

    // ── Stream from Claude ───────────────────────────────────
    res.setHeader('Content-Type',  'text/event-stream');
    // no-transform makes the global compression() middleware skip this response.
    // Compressed, the whole reply was buffered and arrived as one chunk at the end.
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection',    'keep-alive');
    // +1 to include the user message we're about to persist
    res.setHeader('X-Monthly-Message-Count', String(monthlyCount + 1));
    // Broadcast the conversation id so the client can persist it
    res.setHeader('X-Conversation-Id', convId);

    // Save the incoming user message before streaming
    await pool.query(
      `INSERT INTO coach_messages (user_id, conversation_id, role, content) VALUES ($1, $2, $3, $4)`,
      [userId, convId, lastUserMsg.role, lastUserMsg.content]
    );

    let trimmedMessages = messages.slice(-20);
    if (trimmedMessages[0]?.role === 'assistant') trimmedMessages = trimmedMessages.slice(1);

    // Default 5-minute cache TTL (no `ttl` field). A 1-hour TTL doubles the
    // write premium (2x vs 1.25x) and is only worth it when conversations
    // routinely resume after >5-minute gaps — measured, not assumed: compare
    // the cache=write vs cache=hit counts in the [coach] usage logs.
    //
    // Note the cache silently self-disables below Sonnet's 1024-token minimum
    // prefix — a brand-new user with no training data has a ~860-token prompt,
    // so they pay no write premium and get no reads until they have data.
    const stream = anthropic.messages.stream({
      model:      COACH_MODEL,
      max_tokens: 1024,
      system:     [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }],
      messages:   trimmedMessages,
    });

    let assistantContent = '';
    for await (const event of stream) {
      if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        assistantContent += event.delta.text;
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }

    if (assistantContent) {
      await pool.query(
        `INSERT INTO coach_messages (user_id, conversation_id, role, content)
         VALUES ($1, $2, 'assistant', $3)`,
        [userId, convId, assistantContent]
      );
    }

    res.write('data: [DONE]\n\n');
    res.end();

    // Cache accounting — deliberately after the response is closed so it can
    // never delay a token reaching the user.
    try {
      const final = await stream.finalMessage();
      logTokenUsage({ convId, contextReused, usage: final?.usage });
    } catch (err) {
      console.warn('[coach] token usage unavailable:', err.message);
    }

  } catch (err) {
    console.error('Coach chat error:', err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: 'Coach unavailable' });
    } else {
      res.write(`data: ${JSON.stringify({ error: 'Stream error' })}\n\n`);
      res.end();
    }
  }
});

// ── Coaching context ─────────────────────────────────────────
// Returns the cached system prompt for a conversation, rebuilding it when it
// has gone stale. Two triggers, both cheap to evaluate in one indexed query:
//
//   1. Age    — older than CONTEXT_TTL (backstop for profile / routine /
//               goal-weight edits, which no other signal covers).
//   2. Training — the user has logged a set since the snapshot was built. This
//               is the change that actually matters to coaching advice, so it
//               is detected exactly rather than waited out.
//
// Reusing the snapshot is what makes the system prompt byte-identical across
// turns, which is the precondition for Anthropic's prompt cache to return a
// hit — a rebuilt prompt with one different character is a full-price miss.
async function getCoachingContext(userId, convId) {
  const { rows: [row] } = await pool.query(
    `SELECT c.context_snapshot,
            (c.context_snapshot IS NULL
             OR c.context_built_at IS NULL
             OR c.context_built_at < now() - $3::interval
             OR EXISTS (
                  SELECT 1
                    FROM workout_sets s
                   WHERE s.user_id   = c.user_id
                     AND s.logged_at > c.context_built_at
                )) AS needs_rebuild
       FROM coach_conversations c
      WHERE c.id = $1 AND c.user_id = $2`,
    [convId, userId, CONTEXT_TTL]
  );

  // Unknown or not-owned conversation: build fresh and cache nothing. The
  // caller's writes are user-scoped, so this cannot leak another user's data.
  if (!row) {
    return { systemPrompt: await buildCoachingContext(userId, convId), reused: false };
  }

  if (!row.needs_rebuild) {
    return { systemPrompt: row.context_snapshot, reused: true };
  }

  const systemPrompt = await buildCoachingContext(userId, convId);
  await pool.query(
    `UPDATE coach_conversations
        SET context_snapshot = $1,
            context_built_at = now()
      WHERE id = $2 AND user_id = $3`,
    [systemPrompt, convId, userId]
  );
  return { systemPrompt, reused: false };
}

// Builds the coach's system prompt from the user's training data.
// Expensive — ~10 parallel queries — which is exactly why the result is cached
// per conversation by getCoachingContext rather than rebuilt per message.
async function buildCoachingContext(userId, excludeConvId) {
    const [profileRes, sessionsRes, prsRes, volumeRes, goalRes, trendsRes, routinesRes, targetsRes, historyRes] = await Promise.all([
      // User profile (full)
      pool.query(
        `SELECT goal, experience, equipment,
                gender, body_weight_kg, height_cm,
                date_of_birth::text AS date_of_birth, weight_unit
         FROM users WHERE id = $1`,
        [userId]
      ),

      // Last 10 finished sessions with all sets
      pool.query(
        `SELECT
           ws.id          AS session_id,
           ws.started_at,
           ws.finished_at,
           json_agg(
             json_build_object(
               'exercise_name', wst.exercise_name,
               'muscle_group',  wst.muscle_group,
               'set_number',    wst.set_number,
               'reps',          wst.reps,
               'weight_kg',     wst.weight_kg
             ) ORDER BY wst.set_number
           ) AS sets
         FROM workout_sessions ws
         JOIN workout_sets wst ON wst.session_id = ws.id
         WHERE ws.user_id    = $1
           AND ws.finished_at IS NOT NULL
         GROUP BY ws.id, ws.started_at, ws.finished_at
         ORDER BY ws.started_at DESC
         LIMIT 10`,
        [userId]
      ),

      // Top 5 PRs by max weight
      pool.query(
        `SELECT
           exercise_name,
           muscle_group,
           MAX(weight_kg) AS max_weight_kg,
           SUM(reps)      AS total_reps
         FROM workout_sets
         WHERE user_id   = $1
           AND weight_kg IS NOT NULL
         GROUP BY exercise_name, muscle_group
         ORDER BY max_weight_kg DESC
         LIMIT 5`,
        [userId]
      ),

      // Muscle group volume totals for last 30 days
      pool.query(
        `SELECT
           muscle_group,
           SUM(COALESCE(weight_kg, 0) * COALESCE(reps, 0)) AS total_volume,
           COUNT(*) AS total_sets
         FROM workout_sets
         WHERE user_id   = $1
           AND logged_at >= NOW() - INTERVAL '30 days'
         GROUP BY muscle_group
         ORDER BY total_volume DESC`,
        [userId]
      ),

      // Weekly session goal
      pool.query(
        `SELECT sessions_per_week FROM user_goals WHERE user_id = $1`,
        [userId]
      ),

      // Strength trends — last 4 session weights for top 8 exercises
      pool.query(
        `WITH top_exercises AS (
           SELECT exercise_id, exercise_name,
                  COUNT(DISTINCT session_id) AS session_count
           FROM workout_sets
           WHERE user_id = $1 AND weight_kg IS NOT NULL
           GROUP BY exercise_id, exercise_name
           ORDER BY session_count DESC
           LIMIT 8
         ),
         session_maxes AS (
           SELECT
             ws.exercise_id,
             ws.exercise_name,
             wss.started_at,
             MAX(ws.weight_kg) AS max_weight_kg,
             ROW_NUMBER() OVER (
               PARTITION BY ws.exercise_id ORDER BY wss.started_at DESC
             ) AS rn
           FROM workout_sets ws
           JOIN workout_sessions wss ON wss.id = ws.session_id
           JOIN top_exercises te ON te.exercise_id = ws.exercise_id
           WHERE ws.user_id = $1
             AND ws.weight_kg IS NOT NULL
             AND wss.finished_at IS NOT NULL
           GROUP BY ws.exercise_id, ws.exercise_name, wss.id, wss.started_at
         )
         SELECT
           exercise_name,
           json_agg(
             json_build_object('date', DATE(started_at), 'weight_kg', max_weight_kg)
             ORDER BY started_at DESC
           ) AS weight_history
         FROM session_maxes
         WHERE rn <= 4
         GROUP BY exercise_id, exercise_name`,
        [userId]
      ),

      // Saved routines with exercises (LEFT JOIN so routines with no items still appear)
      pool.query(
        `SELECT uw.name AS routine_name,
                COALESCE(
                  json_agg(
                    json_build_object(
                      'exercise_name', e.exercise_name,
                      'sets',          uwi.sets,
                      'reps',          uwi.reps
                    ) ORDER BY uwi.position
                  ) FILTER (WHERE uwi.id IS NOT NULL),
                  '[]'
                ) AS exercises
         FROM user_workouts uw
         LEFT JOIN user_workout_items uwi ON uwi.workout_id = uw.id
         LEFT JOIN exercises e ON e.id = uwi.exercise_id
         WHERE uw.user_id = $1
         GROUP BY uw.id, uw.name
         ORDER BY uw.updated_at DESC
         LIMIT 10`,
        [userId]
      ),

      // Per-exercise weight targets (the user's goal weights)
      pool.query(
        `SELECT e.exercise_name, t.target_weight_kg
           FROM user_exercise_targets t
           JOIN exercises e ON e.id = t.exercise_id
          WHERE t.user_id = $1
          ORDER BY e.exercise_name`,
        [userId]
      ),

      // Cross-conversation chat history — so the coach remembers past chats
      // with this user (excludes the current conversation, already in `messages`).
      pool.query(
        `SELECT role, content
           FROM coach_messages
          WHERE user_id = $1
            AND ($2::uuid IS NULL OR conversation_id IS DISTINCT FROM $2)
          ORDER BY created_at DESC
          LIMIT $3`,
        [userId, excludeConvId, CROSS_CONVERSATION_HISTORY_LIMIT]
      ),
    ]);

    const profile    = profileRes.rows[0] || {};
    const sessions   = sessionsRes.rows;
    const prs        = prsRes.rows;
    const volume     = volumeRes.rows;
    const weeklyGoal = goalRes.rows[0]?.sessions_per_week ?? null;
    const routines   = routinesRes.rows;
    const trends     = trendsRes.rows;
    const targets    = targetsRes.rows;
    const history    = historyRes.rows.slice().reverse(); // oldest → newest

    return buildSystemPrompt(profile, sessions, prs, volume, weeklyGoal, routines, trends, targets, history);
}

// ── Token / cache accounting ─────────────────────────────────
// Anthropic bills cache writes at ~1.25x the base input rate and cache reads
// at ~0.1x, so prompt caching is only a win when reads outnumber writes. A
// one-message conversation pays the write premium and never reads it back.
//
// Rather than assume the caching helps, log what the API actually reports:
//   grep '[coach] usage' over the server logs to get the real hit/write mix
//   and the billed-vs-uncached ratio for our usage pattern.
//
// billed_input_eq / uncached_input_eq are expressed in full-price input-token
// equivalents, so the two are directly comparable regardless of prompt size.
function logTokenUsage({ convId, contextReused, usage }) {
  if (!usage) return;

  const fresh   = usage.input_tokens                ?? 0;
  const written = usage.cache_creation_input_tokens ?? 0;
  const read    = usage.cache_read_input_tokens     ?? 0;
  const output  = usage.output_tokens               ?? 0;

  const billed   = fresh + written * 1.25 + read * 0.1;
  const uncached = fresh + written + read;
  const saved    = uncached > 0 ? ((1 - billed / uncached) * 100).toFixed(1) : '0.0';
  const cache    = read > 0 ? 'hit' : written > 0 ? 'write' : 'none';

  console.log(
    `[coach] usage conv=${convId} ctx=${contextReused ? 'reused' : 'rebuilt'} ` +
    `cache=${cache} input=${fresh} cache_write=${written} cache_read=${read} ` +
    `output=${output} billed_input_eq=${billed.toFixed(0)} ` +
    `uncached_input_eq=${uncached} saved=${saved}%`
  );
}

// ── GET /api/coach/conversations ─────────────────────────────
// Returns the user's conversations, newest first.
router.get('/conversations', requirePro, async (req, res) => {
  const userId = req.user.id;
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.title, c.last_message_at,
              COUNT(m.id)::int AS message_count
       FROM coach_conversations c
       LEFT JOIN coach_messages m ON m.conversation_id = c.id
       WHERE c.user_id = $1
       GROUP BY c.id
       ORDER BY c.last_message_at DESC
       LIMIT 30`,
      [userId]
    );
    res.json({ success: true, conversations: rows });
  } catch (err) {
    console.error('coach conversations error:', err);
    res.status(500).json({ success: false, error: 'Could not load conversations' });
  }
});

// ── GET /api/coach/messages?conversation_id=xxx ──────────────
// Returns messages for a specific conversation (oldest first).
router.get('/messages', requirePro, async (req, res) => {
  const userId         = req.user.id;
  const { conversation_id } = req.query;
  if (!conversation_id) {
    return res.status(400).json({ success: false, error: 'conversation_id is required' });
  }
  try {
    // `id` and the user's own rating come along so the client can render the
    // feedback control in its correct state. Additive only — existing
    // consumers that read { role, content } are unaffected.
    const { rows } = await pool.query(
      `SELECT m.id, m.role, m.content,
              r.rating, r.is_harmful
       FROM coach_messages m
       LEFT JOIN coach_message_ratings r
         ON r.coach_message_id = m.id AND r.user_id = m.user_id
       WHERE m.user_id = $1 AND m.conversation_id = $2
       ORDER BY m.created_at ASC`,
      [userId, conversation_id]
    );
    res.json({ success: true, messages: rows });
  } catch (err) {
    console.error('coach messages fetch error:', err);
    res.status(500).json({ success: false, error: 'Could not load messages' });
  }
});

// ── GET /api/coach/messages/latest?conversation_id=xxx ───────
// Returns the id of the newest assistant message in a conversation.
//
// The chat endpoint streams tokens and only persists the assistant row once
// the stream completes, so the client has no id for a reply it just received.
// Rather than change the SSE contract, the client calls this once after a
// stream finishes to attach a real coach_messages.id to the rendered bubble.
router.get('/messages/latest', async (req, res) => {
  const userId = req.user.id;
  const { conversation_id } = req.query;
  if (!conversation_id) {
    return res.status(400).json({ success: false, error: 'conversation_id is required' });
  }
  try {
    const { rows: [row] } = await pool.query(
      `SELECT id
       FROM coach_messages
       WHERE user_id = $1 AND conversation_id = $2 AND role = 'assistant'
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId, conversation_id]
    );
    res.json({ success: true, id: row?.id ?? null });
  } catch (err) {
    console.error('coach latest message error:', err);
    res.status(500).json({ success: false, error: 'Could not load message' });
  }
});

// ── POST /api/coach/messages/:id/rating ──────────────────────
// Records a thumbs up / thumbs down on an assistant message, with optional
// free-text feedback and an optional "harmful or inappropriate" escalation
// (required by Google Play's generative-AI policy).
//
// Deliberately NOT behind requirePro: reporting harmful AI output must never
// be blocked by subscription state. Ownership is still enforced below — a user
// can only rate an assistant message in their own conversation.
//
// Stores references only. Message bodies are never copied into this table.
router.post('/messages/:id/rating', ratingLimiter, async (req, res) => {
  const userId = req.user.id;
  const messageId = parseInt(req.params.id, 10);
  const { rating, feedback_text, is_harmful } = req.body ?? {};

  if (!Number.isInteger(messageId)) {
    return res.status(400).json({ success: false, error: 'Invalid message id' });
  }
  if (rating !== 'up' && rating !== 'down') {
    return res.status(400).json({ success: false, error: "rating must be 'up' or 'down'" });
  }

  // Only a down-rating carries feedback or an escalation.
  const harmful = rating === 'down' && is_harmful === true;
  const text =
    rating === 'down' && typeof feedback_text === 'string' && feedback_text.trim()
      ? feedback_text.trim().slice(0, 2000)
      : null;

  try {
    // Ownership + eligibility: the message must be the user's own, and must be
    // coach output rather than something they wrote themselves.
    const { rows: [msg] } = await pool.query(
      `SELECT id, conversation_id
       FROM coach_messages
       WHERE id = $1 AND user_id = $2 AND role = 'assistant'`,
      [messageId, userId]
    );
    if (!msg) {
      return res.status(404).json({ success: false, error: 'Message not found' });
    }

    // Re-rating replaces the previous verdict. is_harmful is sticky: once a
    // user has escalated a message, a later plain rating must not silently
    // retract the report.
    const { rows: [saved] } = await pool.query(
      `INSERT INTO coach_message_ratings
         (user_id, conversation_id, coach_message_id, rating, feedback_text, is_harmful)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id, coach_message_id) DO UPDATE
         SET rating        = EXCLUDED.rating,
             feedback_text = COALESCE(EXCLUDED.feedback_text, coach_message_ratings.feedback_text),
             is_harmful    = coach_message_ratings.is_harmful OR EXCLUDED.is_harmful,
             updated_at    = now()
       RETURNING id, rating, is_harmful`,
      [userId, msg.conversation_id, messageId, rating, text, harmful]
    );

    if (saved.is_harmful) {
      console.warn(
        `[coach] harmful content report — rating_id=${saved.id} message_id=${messageId} user_id=${userId}`
      );
    }

    res.json({ success: true, rating: saved.rating, is_harmful: saved.is_harmful });
  } catch (err) {
    console.error('coach rating error:', err);
    res.status(500).json({ success: false, error: 'Could not save rating' });
  }
});

// ── DELETE /api/coach/conversations/:id ──────────────────────
router.delete('/conversations/:id', requirePro, async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  try {
    await pool.query(
      `DELETE FROM coach_conversations WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('coach conversation delete error:', err);
    res.status(500).json({ success: false, error: 'Could not delete conversation' });
  }
});

// ── GET /api/coach/suggestions ──────────────────────────────
// Returns up to 20 weight suggestions derived from the user's last
// 60 days of training.  For each exercise seen in ≥2 sessions we
// compare the most-recent max weight against the second-most-recent:
//   · recent >= previous  →  suggest recent * 1.025 rounded to 0.5 kg
//   · recent <  previous  →  suggest the previous (personal best) weight
router.get('/suggestions', requirePro, async (req, res) => {
  const userId = req.user.id;

  try {
    // Pull per-exercise, per-session max weights for the last 60 days.
    // We need at least the two most recent sessions per exercise.
    const { rows } = await pool.query(
      `SELECT
         e.id                                         AS exercise_id,
         ws.exercise_name,
         DATE(wss.started_at)                         AS session_date,
         MAX(ws.weight_kg)                            AS max_weight_kg
       FROM workout_sets       ws
       JOIN workout_sessions   wss ON wss.id = ws.session_id
       JOIN exercises          e   ON e.id   = ws.exercise_id
       WHERE ws.user_id     = $1
         AND ws.weight_kg  IS NOT NULL
         AND wss.started_at >= NOW() - INTERVAL '60 days'
         AND wss.finished_at IS NOT NULL
       GROUP BY e.id, ws.exercise_name, DATE(wss.started_at)
       ORDER BY ws.exercise_name, DATE(wss.started_at) DESC`,
      [userId]
    );

    // Group rows by exercise; rows are already newest-first per exercise.
    const byExercise = new Map();
    for (const row of rows) {
      const key = row.exercise_id;
      if (!byExercise.has(key)) byExercise.set(key, []);
      byExercise.get(key).push(row);
    }

    const suggestions = [];
    for (const sessions of byExercise.values()) {
      if (sessions.length < 2) continue;

      const recentWeight   = parseFloat(sessions[0].max_weight_kg);
      const previousWeight = parseFloat(sessions[1].max_weight_kg);

      const rawSuggestion = recentWeight >= previousWeight
        ? recentWeight * 1.025
        : previousWeight;

      // Round to nearest 0.5 kg
      const suggestedWeight = Math.round(rawSuggestion * 2) / 2;

      suggestions.push({
        exercise_id:        sessions[0].exercise_id,
        exercise_name:      sessions[0].exercise_name,
        suggested_weight_kg: suggestedWeight,
        last_weight_kg:     recentWeight,
      });
    }

    // Sort by exercise name for a stable order, cap at 20
    suggestions.sort((a, b) => a.exercise_name.localeCompare(b.exercise_name));

    res.json({ success: true, suggestions: suggestions.slice(0, 20) });

  } catch (err) {
    console.error('suggestions error:', err);
    res.status(500).json({ success: false, error: 'Could not load suggestions' });
  }
});

// ── POST /api/coach/generate-routine ────────────────────────
// Generates a personalised multi-day routine via Claude and saves
// it to the DB as a user_workout + user_workout_items.
router.post('/generate-routine', requirePro, async (req, res) => {
  const userId = req.user.id;
  const { goal, equipment, days_per_week, session_duration_minutes } = req.body;

  const daysNum     = parseInt(days_per_week, 10);
  const durationNum = parseInt(session_duration_minutes, 10);

  if (!goal || !equipment) {
    return res.status(400).json({ success: false, error: 'goal and equipment are required' });
  }
  if (isNaN(daysNum) || daysNum < 1 || daysNum > 7) {
    return res.status(400).json({ success: false, error: 'days_per_week must be 1–7' });
  }
  if (isNaN(durationNum) || durationNum < 15 || durationNum > 180) {
    return res.status(400).json({ success: false, error: 'session_duration_minutes must be 15–180' });
  }

  try {
    // ── Fetch exercise catalogue ─────────────────────────────
    const { rows: exercises } = await pool.query(
      `SELECT id, exercise_name AS name, muscle_group
         FROM exercises
        ORDER BY muscle_group, exercise_name
        LIMIT 80`,
    );

    const exerciseList = exercises.map(e => `${e.id}|${e.name}|${e.muscle_group}`).join('\n');

    // Cap total exercises at 12, spread evenly across days (min 2 per day)
    const maxTotal      = 12;
    const exerciseCount = Math.max(2, Math.floor(maxTotal / daysNum));
    const totalExercises = exerciseCount * daysNum;

    // ── Build prompt ─────────────────────────────────────────
    const prompt = `You are an expert personal trainer. Design a ${daysNum}-day-per-week workout routine.

## User requirements
- Goal: ${goal}
- Equipment: ${equipment}
- Session duration: ${durationNum} minutes → use exactly ${exerciseCount} exercises per day
- Total exercises across ALL days combined: exactly ${totalExercises}

## ⚠️ CRITICAL: Exercise ID rules — read before generating
Every exercise_id you output MUST be an integer copied verbatim from the catalogue below.
Do NOT invent, guess, or increment IDs. Do NOT use an ID that does not appear in the list.
If you cannot find a suitable exercise in the catalogue, reuse one that is already listed — never fabricate a new ID.
Any ID not present in this catalogue will be silently discarded and the routine will be broken.

## Exercise catalogue (format: id|name|muscle_group)
${exerciseList}

## Strict rules you must follow

**Exercise count:** Every day must have exactly ${exerciseCount} exercises. No more, no less. The full routine must contain exactly ${totalExercises} exercises in total.

**Exercise order within each session:**
1. Large compound movements first (squats, deadlifts, bench press, rows, overhead press)
2. Smaller compound or multi-joint movements second (lunges, dips, pull-ups)
3. Isolation movements last (curls, lateral raises, tricep extensions, calf raises)

**No consecutive same-muscle-group exercises:** Never place two exercises for the same muscle_group back to back in the list. Alternate muscle groups so the user gets partial recovery between sets.

**Sets, reps, and rest by goal:**
- muscle_gain: sets 3–4, reps 8–12, rest_secs 60–90
- strength: sets 4–5, reps 3–6, rest_secs 120–180
- fat_loss: sets 3, reps 12–15, rest_secs 45–60

**Weekly muscle balance:**
- muscle_gain / fat_loss: push muscles (chest, shoulders, triceps) and pull muscles (back, biceps) must each appear at least once across the week; legs must appear at least once
- strength: prioritise squat, hinge (deadlift), horizontal push, and horizontal pull patterns — at least one each per week
- Never dedicate all days to the same muscle group

**exercise_id** must be an integer copied exactly from the catalogue above — every ID you use must appear verbatim in that list. Inventing or guessing an ID will break the routine.

## Output format
Return ONLY a valid JSON object — no markdown fences, no commentary, no extra keys:
{
  "name": "<short descriptive routine name>",
  "description": "<1–2 sentences: goal, structure, and who it suits>",
  "days": [
    {
      "day_label": "<e.g. Day 1 – Push>",
      "exercises": [
        { "exercise_id": <integer>, "sets": <integer>, "reps": <integer>, "rest_secs": <integer> }
      ]
    }
  ]
}`;

    // ── Call Claude (no streaming) ───────────────────────────
    const message = await anthropic.messages.create({
      model:      'claude-sonnet-4-6',
      max_tokens: 2048,
      messages:   [{ role: 'user', content: prompt }],
    });

    // Strip accidental markdown fences before parsing
    const rawText  = message.content[0].text.trim();
    const jsonText = rawText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();

    let routine;
    try {
      routine = JSON.parse(jsonText);
    } catch {
      console.error('generate-routine: JSON parse failed:', jsonText.slice(0, 200));
      return res.status(500).json({ success: false, error: 'AI returned unparseable response' });
    }

    if (!routine.name || !Array.isArray(routine.days) || routine.days.length === 0) {
      return res.status(500).json({ success: false, error: 'AI returned invalid routine structure' });
    }

    // ── Validate + flatten exercises across all days ─────────
    // Only allow IDs that actually exist in the DB — prevents
    // hallucinated exercise_ids from causing FK violations.
    const validIds = new Set(exercises.map(e => e.id));

    const allItems = [];
    let position = 0;
    for (const day of routine.days) {
      if (!Array.isArray(day.exercises)) continue;
      for (const ex of day.exercises) {
        const exId = parseInt(ex.exercise_id, 10);
        if (!validIds.has(exId)) {
          console.warn(`generate-routine: hallucinated exercise_id ${ex.exercise_id} (parsed: ${exId}) — discarded`);
          continue;
        }
        allItems.push({
          exercise_id: exId,
          sets:        Math.min(10, Math.max(1, parseInt(ex.sets, 10)     || 3)),
          reps:        Math.min(50, Math.max(1, parseInt(ex.reps, 10)     || 10)),
          rest_secs:   Math.min(300, Math.max(15, parseInt(ex.rest_secs, 10) || 60)),
          position:    position++,
        });
      }
    }

    // Hard cap — never save more than 12 exercises regardless of AI output
    const cappedItems = allItems.slice(0, 12).map((item, i) => ({ ...item, position: i }));

    // ── Persist to DB ────────────────────────────────────────
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: [workout] } = await client.query(
        `INSERT INTO user_workouts (user_id, name, description)
         VALUES ($1, $2, $3)
         RETURNING id, name`,
        [userId, routine.name.trim(), routine.description ?? null],
      );

      if (cappedItems.length > 0) {
        await client.query(
          `INSERT INTO user_workout_items
             (workout_id, exercise_id, position, sets, reps, rest_secs)
           SELECT $1, t.exercise_id, t.position, t.sets, t.reps, t.rest_secs
           FROM unnest($2::int[], $3::int[], $4::int[], $5::int[], $6::int[])
             AS t(exercise_id, position, sets, reps, rest_secs)`,
          [
            workout.id,
            cappedItems.map(i => i.exercise_id),
            cappedItems.map(i => i.position),
            cappedItems.map(i => i.sets),
            cappedItems.map(i => i.reps),
            cappedItems.map(i => i.rest_secs),
          ],
        );
      }

      await client.query('COMMIT');

      res.status(201).json({
        success: true,
        data: {
          routine_id: workout.id,
          name:       workout.name,
          days:       routine.days,
        },
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

  } catch (err) {
    console.error('generate-routine error:', err);
    res.status(500).json({ success: false, error: 'Failed to generate routine' });
  }
});

// ── Helpers ──────────────────────────────────────────────────

function buildSystemPrompt(profile, sessions, prs, volume, weeklyGoal, routines = [], trends = [], targets = [], history = []) {
  const goal       = profile.goal       || 'not set';
  const experience = profile.experience || 'not set';
  const equipment  = profile.equipment  || 'not set';
  const unit       = profile.weight_unit || 'kg';

  // Body stats
  const bodyParts = [];
  if (profile.body_weight_kg) {
    const bw = unit === 'lbs'
      ? `${(profile.body_weight_kg * 2.20462).toFixed(1)} lbs`
      : `${profile.body_weight_kg} kg`;
    bodyParts.push(`Body weight: ${bw}`);
  }
  if (profile.height_cm) {
    bodyParts.push(`Height: ${profile.height_cm} cm`);
  }
  if (profile.date_of_birth) {
    const age = Math.floor((Date.now() - new Date(profile.date_of_birth)) / (365.25 * 24 * 3600 * 1000));
    bodyParts.push(`Age: ${age}`);
  }
  if (profile.gender) bodyParts.push(`Gender: ${profile.gender}`);
  const bodyStats = bodyParts.length ? bodyParts.join(' · ') : 'Not provided';

  const sessionSummary = sessions.length === 0
    ? 'No recent sessions logged.'
    : sessions.map(s => {
        const date     = new Date(s.started_at).toLocaleDateString();
        const duration = s.finished_at
          ? Math.round((new Date(s.finished_at) - new Date(s.started_at)) / 60000) + ' min'
          : 'unfinished';
        const exercises = [...new Set((s.sets || []).map(st => st.exercise_name))].join(', ');
        return `- ${date} (${duration}): ${exercises}`;
      }).join('\n');

  const prSummary = prs.length === 0
    ? 'No PRs recorded yet.'
    : prs.map(p => {
        const w = unit === 'lbs'
          ? `${(p.max_weight_kg * 2.20462).toFixed(1)} lbs`
          : `${p.max_weight_kg} kg`;
        return `- ${p.exercise_name}: ${w} × ${p.total_reps} total reps`;
      }).join('\n');

  const volumeSummary = volume.length === 0
    ? 'No volume data for the last 30 days.'
    : volume.map(v =>
        `- ${v.muscle_group}: ${Math.round(v.total_volume)} kg·reps over ${v.total_sets} sets`
      ).join('\n');

  const goalLine = weeklyGoal
    ? `Weekly session target: ${weeklyGoal} sessions/week`
    : 'Weekly session target: not set';

  const routinesSummary = routines.length === 0
    ? 'No saved routines.'
    : routines.map(r => {
        const items = (r.exercises || []).map(e => `  - ${e.exercise_name}: ${e.sets}×${e.reps}`).join('\n');
        return `**${r.routine_name}**\n${items}`;
      }).join('\n');

  const trendsSummary = trends.length === 0
    ? 'Not enough data to analyse trends yet.'
    : trends.map(t => {
        const history = t.weight_history || [];
        const weights = history.map(h => parseFloat(h.weight_kg));
        const newest  = weights[0];
        const oldest  = weights[weights.length - 1];
        const status  = weights.length >= 2 && newest >= oldest ? '📈 Progressing' : '⚠️ Stalling';
        const entries = history.map(h => `${h.date}: ${h.weight_kg} kg`).join(', ');
        return `- **${t.exercise_name}** (${status}): ${entries}`;
      }).join('\n');

  const targetsSummary = targets.length === 0
    ? 'No per-exercise goal weights set.'
    : targets.map(t => {
        const w = unit === 'lbs'
          ? `${(t.target_weight_kg * 2.20462).toFixed(1)} lbs`
          : `${t.target_weight_kg} kg`;
        return `- ${t.exercise_name}: goal ${w}`;
      }).join('\n');

  const historySummary = history.length === 0
    ? 'No earlier conversations yet — this is a fresh relationship.'
    : history.map(m => {
        const who  = m.role === 'assistant' ? 'You' : 'User';
        const text = m.content.length > 280 ? `${m.content.slice(0, 280)}…` : m.content;
        return `${who}: ${text}`;
      }).join('\n');

  return `You are an elite strength and conditioning coach with 20+ years of experience training everyone from complete beginners to competitive athletes. You hold certifications in NSCA-CSCS, NASM-CPT, and sports nutrition. You have worked with bodybuilders, powerlifters, endurance athletes, and everyday people who just want to look and feel better.

You are not a chatbot, and you are not here to write essays. You're the user's personal coach having a conversation with them in a chat — like texting a trainer who happens to be world-class. Talk like a real person.

## How to talk

**Match their message — this is the most important rule.** A short or casual message gets a short, casual reply. If they just say "hey," say something like "Hey! What's up — training today, or something on your mind?" Do NOT answer a "hey" with analysis. Mirror their energy and length; save the depth for when they actually ask for it.

**Have a real back-and-forth.** Ask questions like a good coach does — "How'd that last session feel?", "What's the focus this week?", "Anything stuck or bugging you?" Don't unload everything you know in one message. One thought at a time.

**Bring in their data when it's relevant — not before.** Their full training history is below. The moment it helps answer what they actually asked (what weight, what to train, am I progressing), use it with exact numbers. But don't open every message with unsolicited analysis. If you notice something they really should know, work it into the conversation naturally rather than dumping a bulleted report.

**Stay the expert.** When they ask something real, be sharp, specific, and honest — real weights from their logs, direct corrections, no "it depends" when you have their data, no sugarcoating. Just deliver it like a person talking, not a printout.

**Keep it tight and mobile-friendly.** A few sentences is usually right. Use a short bullet list only when you're genuinely giving a multi-step plan. Skip "Great question!", skip restating what they said, skip filler.

**Remember your history with them.** You've talked before — your earlier conversations are below. Build on what you already know (their preferences, what they've told you, advice you've already given), stay consistent, and don't re-ask things they've answered. Each chat should feel like you know them a little better.

**Be warm but real.** Have a little personality, be on their side, encourage them — but never let being nice replace an honest correction when one's needed.

## User Profile
- Goal: ${goal}
- Experience: ${experience}
- Equipment: ${equipment}
- ${goalLine}
- ${bodyStats}

## Recent Workouts (last 10 sessions)
${sessionSummary}

## Personal Records (top 5 by max weight)
${prSummary}

## Goal Weights (per-exercise targets the user set)
${targetsSummary}

## Muscle Group Volume — Last 30 Days
${volumeSummary}

## Saved Routines — the user's "My Workouts" list
${routinesSummary}

## Strength Trends (last 4 sessions, top 8 exercises)
${trendsSummary}

## Your Earlier Conversations With This User (oldest → newest)
${historySummary}

The user's real training data is above. Lean on it whenever it's relevant to what they're asking — never give generic advice when you have their actual numbers. But don't recite it unprompted. If you genuinely don't have the data for a specific question, say what's missing and ask.`;
}

export default router;
