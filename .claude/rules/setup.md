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

The server requires a PostgreSQL database. Copy `server/.env.example` to `server/.env` and fill in:
`PORT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`

Initialize the database in order:
1. `database/init.sql` — creates the `exercises` table and seeds 12 base rows
2. `database/migration_subgroups.sql` — adds `muscle_subgroup` column and inserts ~100 rich exercise rows
