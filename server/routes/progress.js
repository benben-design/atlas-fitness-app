// server/routes/progress.js
import { Router } from 'express';
import pool       from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// ── GET /api/progress/stats ──────────────────────────────────
// All three sub-queries run in parallel — total time = slowest single query.
router.get('/stats', async (req, res) => {
  const userId = req.user.id;
  try {
    const [weeklyRes, thisWeekRes, totalRes, goalRes] = await Promise.all([
      pool.query(`
        SELECT
          to_char(
            (DATE_TRUNC('week', started_at + INTERVAL '1 day') - INTERVAL '1 day')::date,
            'YYYY-MM-DD'
          ) AS week_start,
          COUNT(*)::int AS session_count
        FROM workout_sessions
        WHERE user_id     = $1
          AND finished_at IS NOT NULL
          AND started_at  >= NOW() - INTERVAL '53 weeks'
        GROUP BY week_start
        ORDER BY week_start
      `, [userId]),

      pool.query(`
        SELECT COUNT(*)::int AS count
        FROM workout_sessions
        WHERE user_id     = $1
          AND finished_at IS NOT NULL
          AND started_at  >= (DATE_TRUNC('week', NOW() + INTERVAL '1 day') - INTERVAL '1 day')
      `, [userId]),

      pool.query(`
        SELECT COUNT(*)::int AS count
        FROM workout_sessions
        WHERE user_id = $1 AND finished_at IS NOT NULL
      `, [userId]),

      pool.query(`
        SELECT sessions_per_week FROM user_goals WHERE user_id = $1
      `, [userId]),
    ]);

    const weeklyRows = weeklyRes.rows;
    const sessionsGoal = goalRes.rows[0]?.sessions_per_week ?? 1;

    // Build streak: consecutive weeks where the user met their session goal
    const now = new Date();
    const currentWeekStart = new Date(now);
    currentWeekStart.setDate(now.getDate() - now.getDay()); // Sunday = 0, snaps to Sunday
    currentWeekStart.setHours(0, 0, 0, 0);

    function localKey(d) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    // week_start is already a Sunday-anchored "YYYY-MM-DD" text string — use directly
    const weekMap = {};
    for (const row of weeklyRows) {
      weekMap[row.week_start] = row.session_count;
    }

    let streak = 0;
    for (let i = 0; i < 52; i++) {
      const d = new Date(currentWeekStart);
      d.setDate(d.getDate() - i * 7);
      const key     = localKey(d);
      const count   = weekMap[key] ?? 0;
      const metGoal = count >= sessionsGoal;
      // Current week: skip (don't break) if goal not yet met — week isn't over
      if (i === 0 && !metGoal) continue;
      if (!metGoal) break;
      streak++;
    }

    res.json({
      success: true,
      data: {
        weekly:        weeklyRows,
        thisWeek:      thisWeekRes.rows[0].count,
        totalSessions: totalRes.rows[0].count,
        streak,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ── GET /api/progress/logged-exercises ───────────────────────
router.get('/logged-exercises', async (req, res) => {
  const userId = req.user.id;
  try {
    const result = await pool.query(`
      SELECT
        ws.exercise_id   AS id,
        ws.exercise_name AS name,
        ws.muscle_group,
        COUNT(*)         AS set_count
      FROM workout_sets ws
      JOIN workout_sessions wses ON wses.id = ws.session_id
      WHERE ws.user_id        = $1
        AND wses.finished_at  IS NOT NULL
      GROUP BY ws.exercise_id, ws.exercise_name, ws.muscle_group
      ORDER BY set_count DESC, ws.exercise_name
    `, [userId]);

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ── GET /api/progress/strength/:exerciseId ───────────────────
// History + PR run in parallel — one round-trip instead of two.
router.get('/strength/:exerciseId', async (req, res) => {
  const userId     = req.user.id;
  const exerciseId = parseInt(req.params.exerciseId, 10);
  if (isNaN(exerciseId)) return res.status(400).json({ success: false, error: 'Invalid exercise id' });

  try {
    const [historyRes, prRes] = await Promise.all([
      pool.query(`
        SELECT
          wses.started_at::date    AS date,
          MAX(ws.weight_kg)        AS max_weight_kg,
          SUM(ws.reps)             AS total_reps,
          COUNT(*)::int            AS set_count
        FROM workout_sets ws
        JOIN workout_sessions wses ON wses.id = ws.session_id
        WHERE ws.user_id     = $1
          AND ws.exercise_id  = $2
          AND wses.finished_at IS NOT NULL
        GROUP BY wses.started_at::date, ws.session_id
        ORDER BY wses.started_at::date
      `, [userId, exerciseId]),

      pool.query(`
        SELECT MAX(ws.weight_kg) AS pr_weight_kg
        FROM workout_sets ws
        JOIN workout_sessions wses ON wses.id = ws.session_id
        WHERE ws.user_id     = $1
          AND ws.exercise_id  = $2
          AND wses.finished_at IS NOT NULL
          AND ws.weight_kg IS NOT NULL
      `, [userId, exerciseId]),
    ]);

    res.json({
      success: true,
      data: {
        history: historyRes.rows,
        pr:      prRes.rows[0].pr_weight_kg,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ── GET /api/progress/goals ──────────────────────────────────
// Goals + targets fetched in parallel.
router.get('/goals', async (req, res) => {
  const userId = req.user.id;
  try {
    const [goalsRes, targetsRes] = await Promise.all([
      pool.query(
        'SELECT sessions_per_week FROM user_goals WHERE user_id = $1',
        [userId]
      ),
      pool.query(
        'SELECT exercise_id, target_weight_kg FROM user_exercise_targets WHERE user_id = $1',
        [userId]
      ),
    ]);

    res.json({
      success: true,
      data: {
        sessionsPerWeek: goalsRes.rows[0]?.sessions_per_week ?? 3,
        exerciseTargets: targetsRes.rows,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ── PUT /api/progress/goals/weekly ──────────────────────────
router.put('/goals/weekly', async (req, res) => {
  const userId = req.user.id;
  const { sessions_per_week } = req.body;
  const spw = parseInt(sessions_per_week, 10);
  if (isNaN(spw) || spw < 1 || spw > 14) {
    return res.status(400).json({ success: false, error: 'sessions_per_week must be 1–14' });
  }

  try {
    await pool.query(`
      INSERT INTO user_goals (user_id, sessions_per_week, updated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (user_id) DO UPDATE
        SET sessions_per_week = $2, updated_at = NOW()
    `, [userId, spw]);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ── PUT /api/progress/targets/:exerciseId ────────────────────
router.put('/targets/:exerciseId', async (req, res) => {
  const userId     = req.user.id;
  const exerciseId = parseInt(req.params.exerciseId, 10);
  const { target_weight_kg } = req.body;
  const tw = parseFloat(target_weight_kg);

  if (isNaN(exerciseId)) return res.status(400).json({ success: false, error: 'Invalid exercise id' });
  if (isNaN(tw) || tw <= 0) return res.status(400).json({ success: false, error: 'Invalid target weight' });

  try {
    await pool.query(`
      INSERT INTO user_exercise_targets (user_id, exercise_id, target_weight_kg, updated_at)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (user_id, exercise_id) DO UPDATE
        SET target_weight_kg = $3, updated_at = NOW()
    `, [userId, exerciseId, tw]);

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ── DELETE /api/progress/targets/:exerciseId ─────────────────
router.delete('/targets/:exerciseId', async (req, res) => {
  const userId     = req.user.id;
  const exerciseId = parseInt(req.params.exerciseId, 10);
  if (isNaN(exerciseId)) return res.status(400).json({ success: false, error: 'Invalid exercise id' });

  try {
    await pool.query(
      'DELETE FROM user_exercise_targets WHERE user_id = $1 AND exercise_id = $2',
      [userId, exerciseId]
    );
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ── GET /api/progress/volume ─────────────────────────────────
router.get('/volume', async (req, res) => {
  const userId = req.user.id;
  try {
    const result = await pool.query(`
      SELECT
        to_char(
          (DATE_TRUNC('week', wses.started_at + INTERVAL '1 day') - INTERVAL '1 day')::date,
          'YYYY-MM-DD'
        )                                                                                   AS week_start,
        ROUND(SUM(COALESCE(ws.weight_kg, 0) * ws.reps)::numeric, 0)::int                  AS total_volume
      FROM workout_sets ws
      JOIN workout_sessions wses ON wses.id = ws.session_id
      WHERE ws.user_id      = $1
        AND wses.finished_at IS NOT NULL
        AND wses.started_at  >= NOW() - INTERVAL '16 weeks'
      GROUP BY week_start
      ORDER BY week_start
    `, [userId]);

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

// ── GET /api/progress/heatmap ────────────────────────────────
router.get('/heatmap', async (req, res) => {
  const userId = req.user.id;
  try {
    const result = await pool.query(`
      SELECT
        wses.started_at::date AS workout_date,
        COUNT(*)::int         AS session_count
      FROM workout_sessions wses
      WHERE wses.user_id      = $1
        AND wses.finished_at  IS NOT NULL
        AND wses.started_at   >= NOW() - INTERVAL '13 weeks'
      GROUP BY workout_date
      ORDER BY workout_date
    `, [userId]);

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error' });
  }
});

export default router;
