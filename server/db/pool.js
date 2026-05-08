// server/db/pool.js
// ─────────────────────────────────────────────────────────────
// Single shared PostgreSQL connection pool.
// All route handlers import this — never create extra pools.
// ─────────────────────────────────────────────────────────────
import pg     from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

// In serverless (Vercel + Neon) use a single DATABASE_URL connection string.
// Locally fall back to individual DB_* vars.
const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        max: parseInt(process.env.DB_POOL_MAX || '5', 10),
        min: 0,
        idleTimeoutMillis:       10_000,
        connectionTimeoutMillis:  5_000,
        statement_timeout:       30_000,
      }
    : {
        host:     process.env.DB_HOST     || 'localhost',
        port:     parseInt(process.env.DB_PORT || '5432', 10),
        database: process.env.DB_NAME     || 'fitness_app',
        user:     process.env.DB_USER     || 'postgres',
        password: process.env.DB_PASSWORD || '',
        max: parseInt(process.env.DB_POOL_MAX || '50', 10),
        min: parseInt(process.env.DB_POOL_MIN || '2',  10),
        idleTimeoutMillis:       parseInt(process.env.DB_IDLE_TIMEOUT || '30000', 10),
        connectionTimeoutMillis: parseInt(process.env.DB_CONN_TIMEOUT || '5000',  10),
        statement_timeout:       parseInt(process.env.DB_STMT_TIMEOUT || '30000', 10),
      }
);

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
