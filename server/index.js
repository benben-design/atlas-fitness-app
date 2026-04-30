// server/index.js
// ─────────────────────────────────────────────────────────────
// Entry point for the Express API server.
// ─────────────────────────────────────────────────────────────
import express      from 'express';
import cors         from 'cors';
import cookieParser from 'cookie-parser';
import dotenv       from 'dotenv';
import exercisesRouter  from './routes/exercises.js';
import workoutsRouter   from './routes/workouts.js';
import routinesRouter   from './routes/routines.js';
import authRouter       from './routes/auth.js';
import progressRouter   from './routes/progress.js';
import onboardingRouter from './routes/onboarding.js';

dotenv.config();

const app  = express();
const PORT = process.env.PORT || 3001;

const IS_PROD      = process.env.NODE_ENV === 'production';
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',');

// ── Middleware ───────────────────────────────────────────────
app.use(cors({
  origin: (origin, cb) => {
    if (IS_PROD) {
      // Production: enforce explicit allowlist
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error(`Origin ${origin} not allowed by CORS`));
    }
    // Development: reflect any origin so cookies work across ports/IPs
    cb(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
}));
app.use(cookieParser());
app.use(express.json());

// ── Routes ───────────────────────────────────────────────────
app.use('/api/auth',       authRouter);
app.use('/api/exercises',  exercisesRouter);
app.use('/api/workouts',   workoutsRouter);
app.use('/api/routines',   routinesRouter);
app.use('/api/progress',   progressRouter);
app.use('/api/onboarding', onboardingRouter);

// Health-check — useful for docker / CI
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Catch-all 404
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// ── Start ────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀  Server running at http://localhost:${PORT}`);
});
