// server/middleware/auth.js
// ─────────────────────────────────────────────────────────────
// JWT authentication middleware.
// Reads the access token from the httpOnly cookie set at login (web), or
// from an `Authorization: Bearer <token>` header (native app, which keeps
// its tokens in secure storage instead of a cookie jar).
// Attaches the decoded payload as req.user so routes can use
// req.user.id without accepting user_id from request bodies.
// ─────────────────────────────────────────────────────────────
import jwt from 'jsonwebtoken';

// Native clients opt in to token auth with `X-Auth-Mode: token`: auth routes
// then return tokens in the body instead of setting cookies (routes/auth.js).
// Browsers never send this header, so the web's cookie flow is unchanged.
export function isTokenMode(req) {
  return req.get('x-auth-mode')?.trim().toLowerCase() === 'token';
}

// Bearer header first, then the cookie. Browsers never send an Authorization
// header to this API, so for the web this is exactly the old cookie read.
export function getAccessToken(req) {
  const bearer = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '');
  return bearer ? bearer[1] : req.cookies?.access_token;
}

export function requireAuth(req, res, next) {
  const token = getAccessToken(req);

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
