#!/usr/bin/env node
// database/migrate.js
// ─────────────────────────────────────────────────────────────
// Migration ledger + runner.
//
// Replaces the hand-maintained migration lists that used to live in
// .claude/rules/database.md and setup.md. Those could not answer the question
// that actually matters — "is Neon in sync with local?" — because they
// recorded intent, not what was applied.
//
//   node database/migrate.js status              what's applied / pending (READ-ONLY)
//   node database/migrate.js up                  apply everything pending
//   node database/migrate.js baseline [through]  record migrations as applied
//                                                WITHOUT running them
//
// `baseline` takes the migration to baseline *through* as an argument, because
// different databases are at different points and naming the cut-off is a
// property of the operation, not of the repo:
//
//   node database/migrate.js baseline                                  (manifest default)
//   node database/migrate.js baseline migration_coach_conversations.sql
//   node database/migrate.js baseline migration_pro.sql --url "postgres://..."
//
// It prints exactly what it will record and what it will leave pending, then
// asks for confirmation — baselining past a migration that was never actually
// applied means the runner will never apply it, and there is no undo.
//
// Target database:
//   · default          → server/.env (local dev)
//   · --url <conn>     → an explicit connection string
//   · DATABASE_URL set → that connection string (how Neon/production is reached)
//
// Flags:
//   · --yes            → skip the baseline confirmation (non-interactive/CI only)
//
// Safety:
//   · `status` writes nothing — not even the ledger table. A missing ledger
//     simply reads as "nothing applied yet".
//   · `up` runs each migration and its ledger row in ONE transaction, so a
//     failure can never leave the ledger claiming something that didn't land.
//   · TLS certificates are verified. Neon serves a publicly-trusted cert, so
//     there is no reason to turn verification off here.
// ─────────────────────────────────────────────────────────────
import fs       from 'node:fs';
import path     from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import pg       from 'pg';

import { MIGRATIONS, BASELINE_THROUGH } from './migrations.manifest.js';

const HERE       = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ENV = path.join(HERE, '..', 'server', '.env');

// Postgres error code for "relation does not exist".
const UNDEFINED_TABLE = '42P01';

// Uses CREATE INDEX CONCURRENTLY, which Postgres forbids inside a transaction.
// It is pre-baseline so `up` never reaches it — but if a future migration needs
// CONCURRENTLY, add it here and `up` will refuse rather than fail halfway.
const NON_TRANSACTIONAL = ['migration_performance.sql'];

// ── Config ───────────────────────────────────────────────────
// server/.env is read directly rather than via dotenv, so the runner works
// from anywhere without server/node_modules on the module path.
function loadServerEnv() {
  if (!fs.existsSync(SERVER_ENV)) return {};
  const out = {};
  for (const line of fs.readFileSync(SERVER_ENV, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

function buildPool(urlArg) {
  const env = loadServerEnv();
  const url = urlArg || process.env.DATABASE_URL || env.DATABASE_URL;

  if (url) {
    return {
      pool:  new pg.Pool({
        connectionString: url,
        // Verify the server certificate. If this ever fails against a managed
        // provider, fix the trust chain — do not switch it off.
        ssl: { rejectUnauthorized: true },
        max: 1,
        connectionTimeoutMillis: 15_000,
      }),
      label: describeUrl(url),
    };
  }
  return {
    pool: new pg.Pool({
      host:     process.env.DB_HOST     || env.DB_HOST     || 'localhost',
      port:     parseInt(process.env.DB_PORT || env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME     || env.DB_NAME     || 'fitness_app',
      user:     process.env.DB_USER     || env.DB_USER     || 'postgres',
      password: process.env.DB_PASSWORD || env.DB_PASSWORD || '',
      max: 1,
    }),
    label: `${env.DB_USER || 'postgres'}@${env.DB_HOST || 'localhost'}/${env.DB_NAME || 'fitness_app'} (local)`,
  };
}

// Host + database only — never echo credentials to a terminal or CI log.
function describeUrl(url) {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.pathname}`;
  } catch {
    return '(connection string)';
  }
}

// ── Ledger ───────────────────────────────────────────────────
const LEDGER_DDL = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    filename    TEXT      PRIMARY KEY,
    applied_at  TIMESTAMP NOT NULL DEFAULT now(),
    -- 'run'      : applied by this runner
    -- 'baseline' : recorded as already-applied without executing (pre-ledger)
    applied_via TEXT      NOT NULL DEFAULT 'run'
  )`;

// create:false keeps `status` read-only — a missing ledger means nothing has
// been applied, which is exactly what a fresh database should report.
async function appliedSet(pool, { create }) {
  if (create) await pool.query(LEDGER_DDL);
  try {
    const { rows } = await pool.query('SELECT filename, applied_at, applied_via FROM schema_migrations');
    return new Map(rows.map(r => [r.filename, r]));
  } catch (err) {
    if (err.code === UNDEFINED_TABLE) return new Map();
    throw err;
  }
}

const pendingList = applied => MIGRATIONS.filter(f => !applied.has(f));

function readMigration(filename) {
  const file = path.join(HERE, filename);
  if (!fs.existsSync(file)) {
    throw new Error(`${filename} is in the manifest but not on disk (${file})`);
  }
  return fs.readFileSync(file, 'utf8');
}

// ── Commands ─────────────────────────────────────────────────
async function cmdStatus(pool, label) {
  const applied = await appliedSet(pool, { create: false });
  const pending = pendingList(applied);

  console.log(`\nDatabase: ${label}`);
  console.log(`Manifest: ${MIGRATIONS.length} migrations\n`);

  for (const f of MIGRATIONS) {
    const row = applied.get(f);
    if (row) {
      const when = new Date(row.applied_at).toISOString().replace('T', ' ').slice(0, 19);
      const via  = row.applied_via === 'baseline' ? '  (baseline)' : '';
      console.log(`  [x] ${f.padEnd(38)} ${when}${via}`);
    } else {
      console.log(`  [ ] ${f.padEnd(38)} PENDING`);
    }
  }

  // Ledger rows the manifest doesn't know about — a renamed or deleted
  // migration, or a database ahead of this checkout.
  const unknown = [...applied.keys()].filter(f => !MIGRATIONS.includes(f));
  if (unknown.length) {
    console.log(`\n  ! ${unknown.length} applied migration(s) not in the manifest:`);
    for (const f of unknown) console.log(`      ${f}`);
  }

  console.log(
    pending.length === 0
      ? `\nUP TO DATE — ${applied.size} applied, 0 pending.\n`
      : `\nPENDING (${pending.length}): ${pending.join(', ')}\n`,
  );
}

// Typing the confirmation is the last gate before an irreversible write.
// Anything other than "yes" aborts, and so does a stdin that closes without
// answering — this fails closed by construction.
async function confirm(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    // On a non-TTY stdin (redirect from /dev/null, CI, cron) readline hits EOF
    // and closes without ever settling question(). Racing the close event turns
    // that into a clean abort instead of a process that exits on an unsettled
    // await. Use --yes for deliberate non-interactive runs.
    const answered = rl.question(question).catch(() => null);
    const closed   = new Promise(resolve => rl.once('close', () => resolve(null)));

    const answer = await Promise.race([answered, closed]);
    return typeof answer === 'string' && answer.trim().toLowerCase() === 'yes';
  } catch {
    return false;
  } finally {
    rl.close();
  }
}

async function cmdBaseline(pool, label, through, autoYes) {
  const target = through ?? BASELINE_THROUGH;
  const cutoff = MIGRATIONS.indexOf(target);

  if (cutoff === -1) {
    console.error(`\n"${target}" is not in the manifest. Valid values:\n`);
    for (const f of MIGRATIONS) console.error(`  ${f}`);
    console.error('');
    process.exitCode = 1;
    return;
  }

  const upTo    = MIGRATIONS.slice(0, cutoff + 1);
  const after   = MIGRATIONS.slice(cutoff + 1);
  const applied = await appliedSet(pool, { create: false });

  const toRecord         = upTo.filter(f => !applied.has(f));
  const alreadyRecorded  = upTo.filter(f =>  applied.has(f));

  console.log(`\nDatabase: ${label}`);
  console.log(`Baseline through: ${target}${through ? '' : '   (manifest default)'}\n`);

  console.log(`WILL RECORD as already-applied — no SQL from these files runs (${toRecord.length}):`);
  if (toRecord.length === 0) console.log('  (none — everything up to the cut-off is already recorded)');
  for (const f of toRecord) console.log(`  + ${f}`);

  if (alreadyRecorded.length) {
    console.log(`\nAlready in the ledger, untouched (${alreadyRecorded.length}):`);
    for (const f of alreadyRecorded) console.log(`  = ${f}`);
  }

  console.log(`\nWILL REMAIN PENDING — apply these with 'up' (${after.length}):`);
  if (after.length === 0) console.log('  (none — this baselines the entire manifest)');
  for (const f of after) console.log(`  . ${f}${applied.has(f) ? '   [already applied]' : ''}`);

  if (toRecord.length === 0) {
    console.log('\nNothing to do.\n');
    return;
  }

  console.log(
    '\nThis is irreversible: a migration recorded here will never be run by' +
    "\n'up'. Only confirm if every file listed above is ALREADY applied to this" +
    '\ndatabase.',
  );

  if (autoYes) {
    console.log('\n--yes given — skipping confirmation.');
  } else if (!await confirm('\nType "yes" to record them: ')) {
    console.log('\nAborted. Nothing was written.\n');
    process.exitCode = 1;
    return;
  }

  await pool.query(LEDGER_DDL);
  const { rowCount } = await pool.query(
    `INSERT INTO schema_migrations (filename, applied_via)
     SELECT unnest($1::text[]), 'baseline'
     ON CONFLICT (filename) DO NOTHING`,
    [toRecord],
  );

  console.log(`\nRecorded ${rowCount} migration(s) as applied through ${target}.`);
  console.log('No SQL from those files was executed.\n');
}

async function cmdUp(pool, label) {
  const applied = await appliedSet(pool, { create: true });
  const pending = pendingList(applied);

  console.log(`\nDatabase: ${label}`);

  const blocked = pending.filter(f => NON_TRANSACTIONAL.includes(f));
  if (blocked.length) {
    console.error(`\n${blocked.join(', ')} uses CREATE INDEX CONCURRENTLY and cannot run in a transaction.`);
    console.error('Apply it by hand, then record it with: node database/migrate.js baseline\n');
    process.exitCode = 1;
    return;
  }

  if (pending.length === 0) {
    console.log('Nothing to apply — already up to date.\n');
    return;
  }
  console.log(`Applying ${pending.length} migration(s)...\n`);

  for (const filename of pending) {
    const sql    = readMigration(filename);
    const client = await pool.connect();
    const t0     = Date.now();
    try {
      // Migration + ledger row in ONE transaction.
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        `INSERT INTO schema_migrations (filename, applied_via) VALUES ($1, 'run')`,
        [filename],
      );
      await client.query('COMMIT');
      console.log(`  [x] ${filename.padEnd(38)} ${Date.now() - t0}ms`);
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error(`  [!] ${filename} FAILED — ${err.message}`);
      console.error('\nStopped. Nothing from this migration was applied; earlier ones stand.\n');
      process.exitCode = 1;
      return;
    } finally {
      client.release();
    }
  }
  console.log('\nDone.\n');
}

// ── Entry point ──────────────────────────────────────────────
// Parsed properly rather than by scanning for the first non-flag arg: the
// value of --url is itself flag-less, so a naive scan would mistake a
// connection string for the command.
function parseArgs(argv) {
  const positional = [];
  let url = null, yes = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if      (arg === '--url') url = argv[++i] ?? null;
    else if (arg === '--yes') yes = true;
    else if (arg.startsWith('--')) throw new Error(`Unknown flag "${arg}"`);
    else positional.push(arg);
  }
  return { cmd: positional[0] ?? 'status', target: positional[1] ?? null, url, yes };
}

let opts;
try {
  opts = parseArgs(process.argv.slice(2));
} catch (err) {
  console.error(`\n${err.message}\nUse: status | up | baseline [through] [--url <connection string>] [--yes]\n`);
  process.exit(1);
}

const { pool, label } = buildPool(opts.url);

try {
  if      (opts.cmd === 'status')   await cmdStatus(pool, label);
  else if (opts.cmd === 'up')       await cmdUp(pool, label);
  else if (opts.cmd === 'baseline') await cmdBaseline(pool, label, opts.target, opts.yes);
  else {
    console.error(`Unknown command "${opts.cmd}". Use: status | up | baseline [through] [--url <connection string>] [--yes]`);
    process.exitCode = 1;
  }
} catch (err) {
  console.error('\nmigrate failed:', err.message, '\n');
  process.exitCode = 1;
} finally {
  await pool.end();
}
