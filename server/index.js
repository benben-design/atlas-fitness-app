// server/index.js
// ─────────────────────────────────────────────────────────────
// Entry point for the Express API server.
// ─────────────────────────────────────────────────────────────
import express      from 'express';
import cors         from 'cors';
import cookieParser from 'cookie-parser';
import dotenv       from 'dotenv';
import helmet       from 'helmet';
import compression  from 'compression';
import rateLimit    from 'express-rate-limit';
import { randomUUID } from 'crypto';
import pool             from './db/pool.js';
import exercisesRouter  from './routes/exercises.js';
import workoutsRouter   from './routes/workouts.js';
import routinesRouter   from './routes/routines.js';
import authRouter       from './routes/auth.js';
import progressRouter   from './routes/progress.js';
import onboardingRouter from './routes/onboarding.js';
import coachRouter      from './routes/coach.js';
import profileRouter    from './routes/profile.js';
import webhooksRouter   from './routes/webhooks.js';

dotenv.config();

const app  = express();
const PORT = process.env.PORT || 3001;

const IS_PROD        = process.env.NODE_ENV === 'production';

// Capacitor native app origins (the in-app WebView). Android (androidScheme:
// 'https') runs at https://localhost; iOS WKWebView at capacitor://localhost.
// These are fixed, known values — always allowed so the native app can reach
// the API in production.
const NATIVE_ORIGINS = ['https://localhost', 'capacitor://localhost'];

const allowedOrigins = [
  ...(process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(','),
  ...NATIVE_ORIGINS,
];

// ── Trust Vercel / reverse-proxy headers ─────────────────────
// Required so req.ip is the real client IP (rate-limiter, logging)
app.set('trust proxy', 1);

// ── Security headers (XSS, clickjacking, MIME sniffing…) ────
app.use(helmet());

// ── Gzip all responses ───────────────────────────────────────
app.use(compression());

// ── Attach a unique ID to every request ─────────────────────
app.use((req, res, next) => {
  req.id = randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
});

// ── CORS ─────────────────────────────────────────────────────
app.use(cors({
  origin: (origin, cb) => {
    if (IS_PROD) {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error(`Origin ${origin} not allowed by CORS`));
    }
    cb(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  exposedHeaders: ['X-Conversation-Id', 'X-Monthly-Message-Count'],
}));

app.use(cookieParser());

app.use(express.json({ limit: '100kb' }));

// ── Webhooks ─────────────────────────────────────────────────
// Server-to-server provider callbacks (RevenueCat). Mounted BEFORE the global
// rate limiter so provider retries are never throttled into failure. They
// authenticate via a shared secret in the Authorization header (inside the
// router), not requireAuth. The JSON body parser above still applies.
app.use('/api/webhooks', webhooksRouter);

// ── Rate limiting ────────────────────────────────────────────
// Global: 200 req / min per IP
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests, please slow down.' },
});

// Auth endpoints: 20 attempts per 15 min (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many auth attempts, please try again later.' },
});

app.use(globalLimiter);
app.use('/api/auth/login',    authLimiter);
app.use('/api/auth/register', authLimiter);

// ── Routes ───────────────────────────────────────────────────
app.use('/api/auth',       authRouter);
app.use('/api/exercises',  exercisesRouter);
app.use('/api/workouts',   workoutsRouter);
app.use('/api/routines',   routinesRouter);
app.use('/api/progress',   progressRouter);
app.use('/api/onboarding', onboardingRouter);
app.use('/api/coach',     coachRouter);
app.use('/api/profile',   profileRouter);

// ── Health check ─────────────────────────────────────────────
// Pings the DB and reports pool stats — useful for uptime monitors
app.get('/api/health', async (_req, res) => {
  try {
    const t = Date.now();
    await pool.query('SELECT 1');
    res.json({
      status:    'ok',
      timestamp: new Date().toISOString(),
      db:        { status: 'ok', latency_ms: Date.now() - t },
      pool:      { total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount },
    });
  } catch (err) {
    res.status(503).json({ status: 'error', db: { status: 'unreachable', error: err.message } });
  }
});

// ── 404 ──────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// ── Global error handler ─────────────────────────────────────
// Catches anything thrown with next(err) or unhandled route errors.
// Never leaks stack traces in production.
//
// Logging is UNCONDITIONAL — production included. Vercel captures stdout/stderr
// into the function logs, so this is the only diagnostic trail a production 500
// leaves behind; suppressing it made real failures completely silent. What the
// client receives is unchanged (generic message for 5xx in prod): the stack is
// written to the server log only, never to the response.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  const status = err.status || err.statusCode || 500;

  // req.id is set by the request-id middleware above and echoed to the client
  // as X-Request-Id — so a user-reported failure can be traced to this line.
  const context = `[${req.id ?? 'no-request-id'}] ${req.method} ${req.originalUrl} → ${status}`;

  if (status >= 500) {
    console.error(`${context} — ${err.message}`);
    if (err.stack) console.error(err.stack);
  } else {
    // 4xx are caller errors, not server faults: log without the stack noise.
    console.warn(`${context} — ${err.message}`);
  }

  res.status(status).json({
    success: false,
    error: IS_PROD && status >= 500 ? 'Internal server error' : err.message,
  });
});

// ── Local server (skipped in Vercel serverless) ─────────────
if (!process.env.VERCEL) {
  function shutdown(signal) {
    console.log(`${signal} — shutting down gracefully`);
    server.close(async () => {
      console.log('HTTP server closed');
      await pool.end().catch(console.error);
      console.log('PostgreSQL pool closed');
      process.exit(0);
    });
    setTimeout(() => {
      console.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000);
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));

  const server = app.listen(PORT, () => {
    console.log(`🚀  Server running at http://localhost:${PORT}`);
  });
}

export default app;
