// server/middleware/auth.js
// ─────────────────────────────────────────────────────────────
// JWT authentication middleware.
// Reads the access token from the httpOnly cookie set at login.
// Attaches the decoded payload as req.user so routes can use
// req.user.id without accepting user_id from request bodies.
// ─────────────────────────────────────────────────────────────
import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
  const token = req.cookies?.access_token;

  if (!token) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id, email: payload.email, username: payload.username };
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
}
