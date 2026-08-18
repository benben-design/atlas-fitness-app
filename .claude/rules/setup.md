# Setup & Commands

## Commands

```bash
# Install all dependencies (run from root)
npm run install:all

# Run both servers concurrently (API on :3001, UI on :5173)
npm run dev

# Run servers independently
npm run dev:server   # Express API only (nodemon)
npm run dev:client   # Vite dev server only

# Client production build
cd client && npm run build
cd client && npm run preview
```

## Environment

**Server** — copy `server/.env.example` to `server/.env` and fill in:
`PORT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`

**Client** — copy `client/.env.example` to `client/.env`:
`VITE_API_URL=http://localhost:3001`

Note: `VITE_API_URL` is an absolute URL. Auth and workout API calls use it directly (bypassing the Vite proxy) — CORS on the server allows `http://localhost:5173`.

Initialize the database with the migration runner — there is no hand-maintained
run order any more:

```bash
npm run db:status     # what's applied / pending — read-only
npm run db:migrate    # apply everything pending
```

On a database that was migrated by hand before the runner existed, record the
existing migrations without re-running them first — naming the migration to
baseline through (omit it to use the manifest default, which tracks local):

```bash
npm run db:baseline
node database/migrate.js baseline migration_coach_conversations.sql --url "postgresql://..."
```

It lists what it will record versus leave pending and asks for confirmation;
baselining past a migration that was never applied means it can never be
applied. Anything left pending is then applied with `db:migrate`.

Run order lives in `database/migrations.manifest.js`; applied-state lives in
each database's `schema_migrations` table. Target another database with
`node database/migrate.js status --url "postgresql://..."` (or `DATABASE_URL`).
Details: [database.md](database.md).
