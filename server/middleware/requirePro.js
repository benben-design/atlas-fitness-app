// server/middleware/requirePro.js
import pool from '../db/pool.js';

// PRO access has two independent sources:
//
//   is_pro              — RevenueCat's entitlement state. Written ONLY by the
//                         RevenueCat webhook (server/routes/webhooks.js).
//   comp_pro_expires_at — a time-limited complimentary grant issued by us
//                         (store reviewers, testers, support goodwill).
//                         Set manually; see database/migration_comp_pro.sql.
//
// Access is the OR of the two. This middleware is the only reader of
// comp_pro_expires_at — nothing else may read or write it, so the paid-access
// model stays exactly as RevenueCat reports it.
//
// The expiry comparison is done in SQL rather than JS so the database clock is
// the single authority: an app server with a skewed clock (or a different
// timezone reading of a naive TIMESTAMP) cannot extend or cut short a grant.
export async function requirePro(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT is_pro,
              (comp_pro_expires_at IS NOT NULL AND comp_pro_expires_at > now())
                AS comp_pro_active
         FROM users
        WHERE id = $1`,
      [req.user.id]
    );
    if (rows[0]?.is_pro || rows[0]?.comp_pro_active) return next();
    res.status(403).json({ error: 'PRO_REQUIRED' });
  } catch (err) {
    console.error('requirePro error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
