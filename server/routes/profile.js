// server/routes/profile.js
import { Router }      from 'express';
import pool            from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const ALLOWED_GENDERS = ['male', 'female', 'other'];
const ALLOWED_UNITS   = ['kg', 'lbs'];
const ALLOWED_COLORS  = [
  '#e8ff47', '#00e5ff', '#ff4d94', '#b14dff',
  '#ff7a00', '#00e676', '#ff3d3d', '#4d94ff',
];

// ── GET /api/profile ─────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT gender, body_weight_kg, height_cm,
              date_of_birth::text AS date_of_birth,
              weight_unit, avatar_color
         FROM users WHERE id = $1`,
      [req.user.id],
    );
    if (!rows[0]) return res.status(404).json({ success: false, error: 'User not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('profile GET error:', err);
    res.status(500).json({ success: false, error: 'Failed to load profile' });
  }
});

// ── PUT /api/profile ─────────────────────────────────────────
router.put('/', async (req, res) => {
  const { gender, body_weight_kg, height_cm, date_of_birth, weight_unit, avatar_color } = req.body;

  const sets   = [];
  const values = [];
  let   idx    = 1;

  if (gender !== undefined) {
    if (gender !== null && !ALLOWED_GENDERS.includes(gender))
      return res.status(400).json({ success: false, error: 'Invalid gender' });
    sets.push(`gender = $${idx++}`); values.push(gender);
  }
  if (body_weight_kg !== undefined) {
    const w = parseFloat(body_weight_kg);
    if (isNaN(w) || w < 0 || w > 600)
      return res.status(400).json({ success: false, error: 'Invalid weight' });
    sets.push(`body_weight_kg = $${idx++}`); values.push(w);
  }
  if (height_cm !== undefined) {
    const h = parseFloat(height_cm);
    if (isNaN(h) || h < 50 || h > 300)
      return res.status(400).json({ success: false, error: 'Invalid height' });
    sets.push(`height_cm = $${idx++}`); values.push(h);
  }
  if (date_of_birth !== undefined) {
    sets.push(`date_of_birth = $${idx++}`); values.push(date_of_birth || null);
  }
  if (weight_unit !== undefined) {
    if (!ALLOWED_UNITS.includes(weight_unit))
      return res.status(400).json({ success: false, error: 'Invalid unit' });
    sets.push(`weight_unit = $${idx++}`); values.push(weight_unit);
  }
  if (avatar_color !== undefined) {
    if (!ALLOWED_COLORS.includes(avatar_color))
      return res.status(400).json({ success: false, error: 'Invalid color' });
    sets.push(`avatar_color = $${idx++}`); values.push(avatar_color);
  }

  if (sets.length === 0)
    return res.status(400).json({ success: false, error: 'No fields to update' });

  values.push(req.user.id);
  try {
    const { rows } = await pool.query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $${idx}
       RETURNING gender, body_weight_kg, height_cm,
                 date_of_birth::text AS date_of_birth,
                 weight_unit, avatar_color`,
      values,
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('profile PUT error:', err);
    res.status(500).json({ success: false, error: 'Failed to update profile' });
  }
});

export default router;
