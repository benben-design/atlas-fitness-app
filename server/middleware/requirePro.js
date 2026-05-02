// server/middleware/requirePro.js
import pool from '../db/pool.js';

export async function requirePro(req, res, next) {
  try {
    const { rows } = await pool.query(
      'SELECT is_pro FROM users WHERE id = $1',
      [req.user.id]
    );
    if (rows[0]?.is_pro) return next();
    res.status(403).json({ error: 'PRO_REQUIRED' });
  } catch (err) {
    console.error('requirePro error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
