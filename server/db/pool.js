// server/db/pool.js
// ─────────────────────────────────────────────────────────────
// Creates and exports a single shared PostgreSQL connection pool.
// All route handlers import this pool — never create extra pools.
// ─────────────────────────────────────────────────────────────
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME     || 'fitness_app',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

// Confirm connection on startup
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌  PostgreSQL connection error:', err.message);
    return;
  }
  release();
  console.log('✅  PostgreSQL connected successfully');
});

export default pool;
