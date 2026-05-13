// server/routes/exercises.js
// ─────────────────────────────────────────────────────────────
//  GET /api/exercises          → all exercises
//  GET /api/exercises/:muscle  → exercises for one muscle group
//
// Exercises are static data — they never change at runtime.
// Responses are cached in memory (1 h TTL) and served with
// ETags so clients get 304 Not Modified on repeat requests.
// ─────────────────────────────────────────────────────────────
import { Router }     from 'express';
import { createHash } from 'crypto';
import pool           from '../db/pool.js';

const router = Router();

// ── In-memory cache ──────────────────────────────────────────
const CACHE_TTL_MS = process.env.NODE_ENV === 'production' ? 60 * 60 * 1000 : 0;

const cache = {
  all:    { data: null, etag: null, ts: 0 },
  muscle: new Map(),   // muscle → { data, etag, ts }
};

function isFresh(entry) {
  return entry.ts > 0 && (Date.now() - entry.ts < CACHE_TTL_MS);
}

function etag(data) {
  return '"' + createHash('sha1').update(JSON.stringify(data)).digest('hex').slice(0, 16) + '"';
}

// ── GET /api/exercises ───────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    if (!isFresh(cache.all)) {
      const { rows } = await pool.query(
        'SELECT * FROM exercises ORDER BY muscle_group, exercise_name'
      );
cache.all = { data: rows, etag: etag(rows), ts: Date.now() };
    }

    if (req.headers['if-none-match'] === cache.all.etag) {
      return res.status(304).end();
    }

    res
      .setHeader('ETag', cache.all.etag)
      .setHeader('Cache-Control', process.env.NODE_ENV === 'production' ? 'public, max-age=3600' : 'no-store')
      .json({ success: true, data: cache.all.data });
  } catch (err) {
    console.error('GET /api/exercises error:', err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// ── GET /api/exercises/:muscle ───────────────────────────────
router.get('/:muscle', async (req, res) => {
  const muscle = req.params.muscle.toLowerCase().trim();

  try {
    let entry = cache.muscle.get(muscle);

    if (!entry || !isFresh(entry)) {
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

      entry = { data: rows, etag: etag(rows), ts: Date.now() };
      cache.muscle.set(muscle, entry);
    }

    if (req.headers['if-none-match'] === entry.etag) {
      return res.status(304).end();
    }

    res
      .setHeader('ETag', entry.etag)
      .setHeader('Cache-Control', process.env.NODE_ENV === 'production' ? 'public, max-age=3600' : 'no-store')
      .json({ success: true, data: entry.data });
  } catch (err) {
    console.error(`GET /api/exercises/${muscle} error:`, err.message);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

export default router;
