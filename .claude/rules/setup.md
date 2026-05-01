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

Initialize the database in order:
1. `database/init.sql` — creates `exercises` table and seeds 12 base exercise rows
2. `database/migration_users_sessions.sql` — creates `users`, `workout_sessions`, `workout_sets`
3. `database/migration_subgroups.sql` — adds `muscle_subgroup` column to `exercises` and inserts ~100 rich exercise rows
4. `database/migration_routines.sql` — adds `user_workouts` and `user_workout_items` tables
5. `database/migration_supersets.sql` — adds `superset_groups` table and `superset_group_id` FK on `user_workout_items`
6. `database/migration_rir.sql` — adds nullable `rir` column to `user_workout_items`
7. `database/migration_progress.sql` — adds `user_goals` and `user_exercise_targets` tables
8. `database/migration_onboarding.sql` — adds `goal`, `experience`, `equipment`, `onboarding_completed` columns to `users`
