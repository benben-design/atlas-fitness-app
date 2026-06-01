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
9. `database/migration_profile.sql` — adds `gender`, `body_weight_kg`, `height_cm`, `date_of_birth`, `weight_unit`, `avatar_color` to `users`
10. `database/migration_performance.sql` — adds compound/partial indexes for analytics queries (all `CONCURRENTLY`, safe to run on live DB)
11. `database/migration_pro.sql` — adds `is_pro BOOLEAN DEFAULT false` to `users`
12. `database/migration_stripe.sql` — adds Stripe subscription fields to `users` (runs after migration_pro.sql)
13. `database/migration_rep_type.sql` — adds `rep_type` column to `exercises`; seeds `'duration'` for Plank, Side Plank, Dead Hang
14. `database/migration_grips.sql` — adds `grips TEXT[]` to `exercises` and `grip VARCHAR(20)` to `user_workout_items`; seeds grip options for relevant exercises
15. `database/migration_coach_messages.sql` — creates `coach_messages` table for persistent AI coach history
16. `database/migration_coach_conversations.sql` — creates `coach_conversations` table; adds `conversation_id` FK to `coach_messages`
