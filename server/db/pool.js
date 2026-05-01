// server/db/pool.js
// ─────────────────────────────────────────────────────────────
// Single shared PostgreSQL connection pool.
// All route handlers import this — never create extra pools.
// ─────────────────────────────────────────────────────────────
import pg     from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME     || 'fitness_app',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',

  // ── Pool sizing ──────────────────────────────────────────
  // 50 connections handles ~10k users comfortably.
  // Raise DB_POOL_MAX if you add more server processes.
  max: parseInt(process.env.DB_POOL_MAX || '50', 10),
  min: parseInt(process.env.DB_POOL_MIN || '2',  10),

  // ── Timeouts ─────────────────────────────────────────────
  idleTimeoutMillis:       parseInt(process.env.DB_IDLE_TIMEOUT || '30000', 10),
  connectionTimeoutMillis: parseInt(process.env.DB_CONN_TIMEOUT || '5000',  10),

  // Kill any query that runs longer than 30 s (protects against runaway queries)
  statement_timeout: parseInt(process.env.DB_STMT_TIMEOUT || '30000', 10),
});

// Surface idle-client errors so they don't crash the process silently
pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

// Confirm connection on startup
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌  PostgreSQL connection error:', err.message);
    return;
  }
  release();
  console.log('✅  PostgreSQL connected');
});

export default pool;
