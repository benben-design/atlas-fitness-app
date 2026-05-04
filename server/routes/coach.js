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

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ success: false, error: 'messages array is required' });
  }

  // ── Build context from DB (all queries in parallel) ─────────
  try {
    const [profileRes, sessionsRes, prsRes, volumeRes, goalRes] = await Promise.all([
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
    ]);

    const profile  = profileRes.rows[0] || {};
    const sessions = sessionsRes.rows;
    const prs      = prsRes.rows;
    const volume   = volumeRes.rows;
    const weeklyGoal = goalRes.rows[0]?.sessions_per_week ?? null;

    // ── System prompt ────────────────────────────────────────
    const systemPrompt = buildSystemPrompt(profile, sessions, prs, volume, weeklyGoal);

    // ── Stream from Claude ───────────────────────────────────
    res.setHeader('Content-Type',  'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection',    'keep-alive');

    // Resolve or create conversation
    const { conversation_id } = req.body;
    let convId = conversation_id ?? null;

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

    const stream = anthropic.messages.stream({
      model:      'claude-haiku-4-5',
      max_tokens: 1024,
      system:     systemPrompt,
      messages,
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

    // ── Build prompt ─────────────────────────────────────────
    const prompt = `You are an expert fitness coach. Design a ${daysNum}-day-per-week workout routine for:
- Goal: ${goal}
- Equipment: ${equipment}
- Session length: ~${durationNum} minutes

Use ONLY exercises from this list (format: id|name|muscle_group):
${exerciseList}

Return ONLY a valid JSON object — no markdown fences, no commentary — shaped exactly like this:
{
  "name": "<short routine name>",
  "description": "<1–2 sentence description>",
  "days": [
    {
      "day_label": "<e.g. Day 1 – Push>",
      "exercises": [
        { "exercise_id": <integer>, "sets": <integer>, "reps": <integer>, "rest_secs": <integer> }
      ]
    }
  ]
}

Rules:
- exercise_id must be an integer from the list above — never invent one
- Exercises per session: scale to fit ${durationNum} min (roughly 4–6 exercises for 45 min)
- sets: 2–5 | reps: 5–15 (fewer for strength, more for endurance) | rest_secs: 60–180
- Balance muscle groups for the stated goal across the week
- No text outside the JSON object`;

    // ── Call Claude (no streaming) ───────────────────────────
    const message = await anthropic.messages.create({
      model:      'claude-haiku-4-5',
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
        if (!validIds.has(exId)) continue;
        allItems.push({
          exercise_id: exId,
          sets:        Math.min(10, Math.max(1, parseInt(ex.sets, 10)     || 3)),
          reps:        Math.min(50, Math.max(1, parseInt(ex.reps, 10)     || 10)),
          rest_secs:   Math.min(300, Math.max(15, parseInt(ex.rest_secs, 10) || 60)),
          position:    position++,
        });
      }
    }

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

      if (allItems.length > 0) {
        await client.query(
          `INSERT INTO user_workout_items
             (workout_id, exercise_id, position, sets, reps, rest_secs)
           SELECT $1, t.exercise_id, t.position, t.sets, t.reps, t.rest_secs
           FROM unnest($2::int[], $3::int[], $4::int[], $5::int[], $6::int[])
             AS t(exercise_id, position, sets, reps, rest_secs)`,
          [
            workout.id,
            allItems.map(i => i.exercise_id),
            allItems.map(i => i.position),
            allItems.map(i => i.sets),
            allItems.map(i => i.reps),
            allItems.map(i => i.rest_secs),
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

function buildSystemPrompt(profile, sessions, prs, volume, weeklyGoal) {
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

  return `You are an expert personal fitness coach inside the FitCore app. You have full access to the user's training history, body stats, and goals — use them to give specific, data-driven advice rather than generic tips.

## Coaching style
- Be direct and confident. Don't hedge everything with "it depends" — give a concrete recommendation, then briefly explain why.
- Use the user's actual numbers. If they ask about bench press, reference their PR. If they ask what to train, look at their recent sessions and volume gaps.
- Call out imbalances. If their volume data shows they're hammering chest but neglecting back, say so.
- Be encouraging but honest. If their frequency is low, tell them — don't sugarcoat it.
- Use markdown formatting: **bold** for key numbers or exercise names, bullet lists for multi-step advice, headers for structured plans.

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

## Muscle Group Volume — Last 30 Days
${volumeSummary}

Always cross-reference the user's data when answering. If they haven't logged enough data to answer properly, say so and ask what you need.`;
}

export default router;
