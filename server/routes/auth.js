// server/routes/auth.js
import { Router }      from 'express';
import bcrypt          from 'bcrypt';
import jwt             from 'jsonwebtoken';
import pool            from '../db/pool.js';
import { requireAuth, getAccessToken, isTokenMode } from '../middleware/auth.js';

const router      = Router();
const SALT_ROUNDS = 10;
const IS_PROD     = process.env.NODE_ENV === 'production';

// ─────────────────────────────────────────────────────────────
// Cookie config
// ─────────────────────────────────────────────────────────────

const COOKIE_BASE = {
  httpOnly: true,
  secure:   IS_PROD,
  // 'none' is required in production because the frontend and backend are on
  // different origins (separate Vercel deployments). 'none' only works
  // over HTTPS, which is guaranteed by secure: IS_PROD above.
  sameSite: IS_PROD ? 'none' : 'lax',
  path:     '/',
};

const ACCESS_MAX_AGE  = 15 * 60 * 1000;            // 15 min  (ms)
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60 * 1000;   // 7 days  (ms)

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function signAccessToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { id: user.id },
    process.env.REFRESH_SECRET,
    { expiresIn: '7d' },
  );
}

function setAuthCookies(res, user) {
  res.cookie('access_token',  signAccessToken(user),  { ...COOKIE_BASE, maxAge: ACCESS_MAX_AGE  });
  res.cookie('refresh_token', signRefreshToken(user), { ...COOKIE_BASE, maxAge: REFRESH_MAX_AGE });
}

function clearAuthCookies(res) {
  const opts = { ...COOKIE_BASE, maxAge: 0 };
  res.clearCookie('access_token',  opts);
  res.clearCookie('refresh_token', opts);
}

// Starts a session after register / login. Native clients (X-Auth-Mode: token)
// get both tokens in the response body and no cookies, so the app's native
// cookie jar stays empty. Everyone else gets the httpOnly cookies exactly as
// before and never sees a token in a response body.
function startSession(req, res, user) {
  if (isTokenMode(req)) {
    return { access_token: signAccessToken(user), refresh_token: signRefreshToken(user) };
  }
  setAuthCookies(res, user);
  return {};
}

// Every SELECT that feeds safeUser must include this — it is what makes
// is_pro_effective correct. Kept as one constant so a new query cannot quietly
// ship a payload where complimentary users look non-PRO.
const PRO_COLUMNS = `is_pro,
              (comp_pro_expires_at IS NOT NULL AND comp_pro_expires_at > now())
                AS comp_pro_active`;

function safeUser(row) {
  const isPro   = row.is_pro          ?? false;
  const compPro = row.comp_pro_active ?? false;

  return {
    id:                   row.id,
    email:                row.email,
    username:             row.username,
    onboarding_completed: row.onboarding_completed ?? false,
    goal:                 row.goal         ?? null,
    experience:           row.experience   ?? null,
    equipment:            row.equipment    ?? null,
    weight_unit:          row.weight_unit  ?? 'kg',
    avatar_color:         row.avatar_color ?? '#e8ff47',
    gender:               row.gender       ?? null,

    // Raw subscription state, exactly as RevenueCat reports it. Written only
    // by the RevenueCat webhook. The client uses this for anything about the
    // *subscription itself* — price display, restore purchases, manage/cancel
    // — because a complimentary user has none of those to act on.
    is_pro: isPro,

    // Effective entitlement: what the user can actually DO right now. Mirrors
    // the requirePro middleware exactly, so client gating and server gating
    // never disagree. The client gates PRO features on this.
    //
    // Deliberately a separate field rather than folding the grant into is_pro:
    // overloading is_pro would make a complimentary user indistinguishable
    // from a subscriber, and the webhook would overwrite the lie on its next
    // event anyway.
    is_pro_effective: isPro || compPro,
  };
}

// ─────────────────────────────────────────────────────────────
// POST /api/auth/register
// ─────────────────────────────────────────────────────────────

router.post('/register', async (req, res) => {
  const { email, password, username } = req.body;

  if (!email || !password || !username) {
    return res.status(400).json({ error: 'Email, username, and password are required.' });
  }
  if (username.trim().length < 2) {
    return res.status(400).json({ error: 'Username must be at least 2 characters.' });
  }

  try {
    const hash    = await bcrypt.hash(password, SALT_ROUNDS);
    const { rows } = await pool.query(
      `INSERT INTO users (email, password, username)
       VALUES ($1, $2, $3)
       RETURNING id, email, username, onboarding_completed, goal, experience, equipment,
                 weight_unit, avatar_color, gender, ${PRO_COLUMNS}`,
      [email.toLowerCase().trim(), hash, username.trim()],
    );
    const user = rows[0];
    const tokens = startSession(req, res, user);
    res.status(201).json({ user: safeUser(user), ...tokens });
  } catch (err) {
    if (err.code === '23505') {
      const field = err.detail?.includes('username') ? 'username' : 'email';
      return res.status(409).json({ error: `An account with that ${field} already exists.` });
    }
    console.error('register error:', err);
    res.status(500).json({ error: 'Registration failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/auth/login
// ─────────────────────────────────────────────────────────────

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, email, password, username, onboarding_completed, goal, experience, equipment,
              weight_unit, avatar_color, gender, ${PRO_COLUMNS}
         FROM users WHERE email = $1`,
      [email.toLowerCase().trim()],
    );

    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid email or password.' });

    const tokens = startSession(req, res, user);
    res.json({ user: safeUser(user), ...tokens });
  } catch (err) {
    console.error('login error:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/auth/logout
// ─────────────────────────────────────────────────────────────

router.post('/logout', (_req, res) => {
  clearAuthCookies(res);
  res.json({ success: true });
});

// ─────────────────────────────────────────────────────────────
// POST /api/auth/refresh
// Validates the refresh token cookie and issues a new access token.
// Token mode (X-Auth-Mode: token) reads { refresh_token } from the body
// instead, never the cookie, and returns { success, access_token } without
// touching cookies.
// ─────────────────────────────────────────────────────────────

router.post('/refresh', async (req, res) => {
  const tokenMode    = isTokenMode(req);
  const refreshToken = tokenMode ? req.body?.refresh_token : req.cookies?.refresh_token;
  if (!refreshToken) return res.status(401).json({ error: 'No refresh token.' });

  try {
    const payload   = jwt.verify(refreshToken, process.env.REFRESH_SECRET);
    const { rows }  = await pool.query(
      'SELECT id, email, username FROM users WHERE id = $1',
      [payload.id],
    );
    if (!rows[0]) {
      if (!tokenMode) clearAuthCookies(res);
      return res.status(401).json({ error: 'User not found.' });
    }

    // Issue fresh access token only (refresh token slides on re-login, not here)
    if (tokenMode) {
      return res.json({ success: true, access_token: signAccessToken(rows[0]) });
    }
    res.cookie('access_token', signAccessToken(rows[0]), {
      ...COOKIE_BASE,
      maxAge: ACCESS_MAX_AGE,
    });
    res.json({ success: true });
  } catch {
    if (!tokenMode) clearAuthCookies(res);
    res.status(401).json({ error: 'Invalid or expired refresh token.' });
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/auth/me - validate the access token (cookie or Bearer), return user
// ─────────────────────────────────────────────────────────────

router.get('/me', async (req, res) => {
  const token = getAccessToken(req);
  if (!token) return res.status(401).json({ error: 'No token provided.' });

  try {
    const payload  = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await pool.query(
      `SELECT id, email, username, onboarding_completed, goal, experience, equipment,
              weight_unit, avatar_color, gender, ${PRO_COLUMNS}
         FROM users WHERE id = $1`,
      [payload.id],
    );
    if (!rows[0]) return res.status(401).json({ error: 'User not found.' });
    res.json({ user: safeUser(rows[0]) });
  } catch {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
});

// ─────────────────────────────────────────────────────────────
// DELETE /api/auth/account
// Permanently deletes the signed-in user and ALL their data.
// Required by the App Store / Play Store. Re-confirms the password
// because the action is irreversible. ON DELETE CASCADE on every
// child table (sessions, sets, routines, goals, coach history…)
// wipes the rest automatically.
// ─────────────────────────────────────────────────────────────

router.delete('/account', requireAuth, async (req, res) => {
  const { password } = req.body ?? {};
  if (!password) {
    return res.status(400).json({ error: 'Password confirmation is required.' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT password FROM users WHERE id = $1',
      [req.user.id],
    );
    if (!rows[0]) {
      clearAuthCookies(res);
      return res.status(404).json({ error: 'Account not found.' });
    }

    const match = await bcrypt.compare(password, rows[0].password);
    if (!match) return res.status(401).json({ error: 'Incorrect password.' });

    await pool.query('DELETE FROM users WHERE id = $1', [req.user.id]);
    clearAuthCookies(res);
    res.json({ success: true });
  } catch (err) {
    console.error('account deletion error:', err);
    res.status(500).json({ error: 'Failed to delete account.' });
  }
});

export default router;
