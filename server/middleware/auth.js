// server/middleware/auth.js
// ─────────────────────────────────────────────────────────────
// JWT authentication middleware.
// Attaches the decoded token payload as req.user so routes can
// use req.user.id without accepting user_id from request bodies.
// ─────────────────────────────────────────────────────────────
import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
  const auth = req.headers.authorization;

  if (!auth?.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(auth.slice(7), process.env.JWT_SECRET);
    req.user = { id: payload.id, email: payload.email, username: payload.username };
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
}
