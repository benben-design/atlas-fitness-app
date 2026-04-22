// server/routes/exercises.js
// ─────────────────────────────────────────────────────────────
// REST endpoints for exercises.
//
//  GET /api/exercises          → all exercises
//  GET /api/exercises/:muscle  → exercises filtered by muscle_group
//  GET /api/muscles            → distinct list of all muscle groups
// ─────────────────────────────────────────────────────────────
import { Router } from 'express';
import pool from '../db/pool.js';

const router = Router();

// ── GET /api/exercises ──────────────────────────────────────
// Returns every exercise in the database.
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM exercises ORDER BY muscle_group, exercise_name'
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error('GET /api/exercises error:', err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ── GET /api/exercises/:muscle ──────────────────────────────
// Returns exercises whose muscle_group matches the URL param.
// The param is lower-cased so clicks from the 3D model are
// case-insensitive — e.g. /api/exercises/Chest == /api/exercises/chest
router.get('/:muscle', async (req, res) => {
  const muscle = req.params.muscle.toLowerCase().trim();

  try {
    const { rows } = await pool.query(
      `SELECT *
         FROM exercises
        WHERE LOWER(muscle_group) = $1
        ORDER BY
          CASE difficulty
            WHEN 'beginner'     THEN 1
            WHEN 'intermediate' THEN 2
            WHEN 'advanced'     THEN 3
            ELSE 4
          END,
          exercise_name`,
      [muscle]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No exercises found for muscle group: "${muscle}"`,
        data: [],
      });
    }

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(`GET /api/exercises/${muscle} error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

export default router;
