// server/routes/workouts.js
// ─────────────────────────────────────────────────────────────
// REST endpoints for live workout session tracking.
//
//  POST  /api/workouts/sessions                      → start a session
//  PATCH /api/workouts/sessions/:session_id/finish   → finish a session
//  POST  /api/workouts/sets                          → log a single set
//  GET   /api/workouts/history                       → last 30 sessions with sets
//
// All routes are protected by requireAuth — user identity comes
// from the JWT token (req.user.id), never from the request body.
// ─────────────────────────────────────────────────────────────
import { Router }      from 'express';
import pool            from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// ── POST /api/workouts/sessions ──────────────────────────────
// Start a new workout session.
router.post('/sessions', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `INSERT INTO workout_sessions (user_id, started_at)
       VALUES ($1, NOW())
       RETURNING id AS session_id`,
      [req.user.id],
    );
    res.json({ success: true, data: { session_id: rows[0].session_id } });
  } catch (err) {
    console.error('POST /api/workouts/sessions error:', err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ── PATCH /api/workouts/sessions/:session_id/finish ──────────
// Mark a session as finished.
router.patch('/sessions/:session_id/finish', async (req, res) => {
  const { session_id } = req.params;

  try {
    await pool.query(
      `UPDATE workout_sessions
          SET finished_at = NOW()
        WHERE id = $1 AND user_id = $2`,
      [session_id, req.user.id],
    );
    res.json({ success: true });
  } catch (err) {
    console.error(`PATCH /api/workouts/sessions/${session_id}/finish error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ── POST /api/workouts/sets ──────────────────────────────────
// Log a single set within an active session.
router.post('/sets', async (req, res) => {
  const {
    session_id,
    exercise_id,
    exercise_name,
    muscle_group,
    set_number,
    reps,
    weight_kg = null,
  } = req.body;

  if (!session_id || !exercise_id || !exercise_name || !muscle_group) {
    return res.status(400).json({
      success: false,
      error: 'session_id, exercise_id, exercise_name, and muscle_group are required',
    });
  }

  const repsInt = parseInt(reps, 10);
  if (!Number.isInteger(repsInt) || repsInt < 1 || repsInt > 100) {
    return res.status(400).json({ success: false, error: 'Invalid reps value' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO workout_sets
         (session_id, user_id, exercise_id, exercise_name, muscle_group, set_number, reps, weight_kg)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id AS set_id`,
      [session_id, req.user.id, exercise_id, exercise_name, muscle_group, set_number, repsInt, weight_kg],
    );
    res.json({ success: true, data: { set_id: rows[0].set_id } });
  } catch (err) {
    console.error('POST /api/workouts/sets error:', err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ── GET /api/workouts/history ────────────────────────────────
// Returns the last 30 sessions for the authenticated user.
router.get('/history', async (req, res) => {
  try {
    const { rows: sessions } = await pool.query(
      `SELECT id AS session_id, started_at, finished_at
         FROM workout_sessions
        WHERE user_id = $1
        ORDER BY started_at DESC
        LIMIT 30`,
      [req.user.id],
    );

    if (sessions.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const sessionIds = sessions.map(s => s.session_id);
    const { rows: sets } = await pool.query(
      `SELECT session_id, exercise_name, muscle_group, set_number, reps, weight_kg
         FROM workout_sets
        WHERE session_id = ANY($1)
        ORDER BY logged_at ASC`,
      [sessionIds],
    );

    const setsBySession = sets.reduce((acc, set) => {
      const key = set.session_id;
      if (!acc[key]) acc[key] = [];
      acc[key].push({
        exercise_name: set.exercise_name,
        muscle_group:  set.muscle_group,
        set_number:    set.set_number,
        reps:          set.reps,
        weight_kg:     set.weight_kg,
      });
      return acc;
    }, {});

    const data = sessions.map(s => ({
      session_id:  s.session_id,
      started_at:  s.started_at,
      finished_at: s.finished_at,
      sets:        setsBySession[s.session_id] ?? [],
    }));

    res.json({ success: true, data });
  } catch (err) {
    console.error('GET /api/workouts/history error:', err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

export default router;
