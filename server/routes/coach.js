// server/routes/coach.js
import { Router }     from 'express';
import Anthropic      from '@anthropic-ai/sdk';
import pool           from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePro }  from '../middleware/requirePro.js';

const router = Router();
router.use(requireAuth);

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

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
  if (monthlyCount >= 350) {
    const now          = new Date();
    const resetDate    = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const resetDateStr = resetDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
    return res.status(429).json({
      success:    false,
      error:      'MONTHLY_LIMIT_REACHED',
      message:    `Monthly message limit reached (350 messages). Your limit resets on ${resetDateStr}.`,
      reset_date: resetDateStr,
    });
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ success: false, error: 'messages array is required' });
  }

  // ── Build context from DB (all queries in parallel) ─────────
  try {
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
          LIMIT 40`,
        [userId, incomingConvId]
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

    // ── System prompt ────────────────────────────────────────
    const systemPrompt = buildSystemPrompt(profile, sessions, prs, volume, weeklyGoal, routines, trends, targets, history);

    // ── Stream from Claude ───────────────────────────────────
    res.setHeader('Content-Type',  'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection',    'keep-alive');
    // +1 to include the user message we're about to persist
    res.setHeader('X-Monthly-Message-Count', String(monthlyCount + 1));

    // Resolve or create conversation
    let convId = incomingConvId;

    const lastUserMsg = messages[messages.length - 1];
    const titleSnippet = lastUserMsg.content.slice(0, 60);

    if (!convId) {
      const { rows: [conv] } = await pool.query(
        `INSERT INTO coach_conversations (user_id, title, last_message_at)
         VALUES ($1, $2, now()) RETURNING id`,
        [userId, titleSnippet]
      );
      convId = conv.id;
    } else {
      await pool.query(
        `UPDATE coach_conversations SET last_message_at = now() WHERE id = $1 AND user_id = $2`,
        [convId, userId]
      );
    }

    // Broadcast the conversation id so the client can persist it
    res.setHeader('X-Conversation-Id', convId);

    // Save the incoming user message before streaming
    await pool.query(
      `INSERT INTO coach_messages (user_id, conversation_id, role, content) VALUES ($1, $2, $3, $4)`,
      [userId, convId, lastUserMsg.role, lastUserMsg.content]
    );

    let trimmedMessages = messages.slice(-20);
    if (trimmedMessages[0]?.role === 'assistant') trimmedMessages = trimmedMessages.slice(1);

    const stream = anthropic.messages.stream({
      model:      'claude-sonnet-4-6',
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
    const { rows } = await pool.query(
      `SELECT role, content
       FROM coach_messages
       WHERE user_id = $1 AND conversation_id = $2
       ORDER BY created_at ASC`,
      [userId, conversation_id]
    );
    res.json({ success: true, messages: rows });
  } catch (err) {
    console.error('coach messages fetch error:', err);
    res.status(500).json({ success: false, error: 'Could not load messages' });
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
