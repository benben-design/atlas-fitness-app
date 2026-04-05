// server/index.js
// ─────────────────────────────────────────────────────────────
// Entry point for the Express API server.
// ─────────────────────────────────────────────────────────────
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import exercisesRouter from './routes/exercises.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ───────────────────────────────────────────────
app.use(cors({
  origin: 'http://localhost:5173', // Vite dev server default port
  methods: ['GET'],
}));
app.use(express.json());

// ── Routes ───────────────────────────────────────────────────
app.use('/api/exercises', exercisesRouter);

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
