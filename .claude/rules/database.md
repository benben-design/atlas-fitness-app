# Database

PostgreSQL. All data verified live against the running `fitness_app` database.

## Migrations

**Run order and applied-state live in code, not in this file.** The ordered list is
`database/migrations.manifest.js`; what is actually applied to a given database is
recorded in that database's `schema_migrations` table. This section used to
duplicate the order by hand, and drifted twice.

```bash
npm run db:status     # what's applied / pending — read-only, writes nothing
npm run db:migrate    # apply everything pending
npm run db:baseline   # record already-applied migrations, without running them
```

Against Neon or any other database, pass a connection string (or set `DATABASE_URL`):

```
node database/migrate.js status --url "postgresql://..."
```

Running `status` against both local and Neon is how you answer "is production in sync?".

### Baselining a database

For a database that was migrated by hand before the ledger existed. **Name the
cut-off** — different databases sit at different points, and that is a property
of the operation, not of the repo:

```
node database/migrate.js baseline migration_coach_conversations.sql --url "postgresql://..."
```

With no argument it uses `BASELINE_THROUGH` from the manifest, which tracks
local. The command prints exactly what it will record and what it will leave
pending, then requires you to type `yes`. **There is no undo:** a migration
recorded as baselined will never be run by `up`, so only confirm once you have
checked that every listed file really is already applied to that database.
Anything the baseline leaves pending is then applied normally with `up`.

`--yes` skips the prompt for non-interactive use (CI, scripted deploys). A
stdin that closes without an answer aborts rather than proceeding.

**Adding a migration:** write the `.sql` file, append its filename to the manifest,
run `npm run db:status` to confirm it shows pending, then `npm run db:migrate`.
Never rename or reorder an already-applied entry — the ledger keys on filename,
so a rename reads as a brand-new migration.

Each migration runs with its ledger row in a single transaction, so a failure
leaves the ledger honest. `migration_performance.sql` uses `CREATE INDEX
CONCURRENTLY` and cannot run inside a transaction; it predates the ledger, and
the runner refuses up front rather than failing halfway if a future migration
needs the same treatment.

---

## Schema

### `users`
Created by `migration_users_sessions.sql`. Extended by multiple migrations.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | NOT NULL | `gen_random_uuid()` | PK |
| `email` | VARCHAR(255) | NOT NULL | — | UNIQUE |
| `password` | VARCHAR(255) | NOT NULL | — | bcrypt hash |
| `created_at` | TIMESTAMP | YES | `now()` | |
| `username` | VARCHAR(50) | YES | — | UNIQUE (via index) |
| `goal` | VARCHAR(50) | YES | — | `'muscle_gain'` \| `'strength'` \| `'fat_loss'` |
| `experience` | VARCHAR(50) | YES | — | `'beginner'` \| `'intermediate'` \| `'advanced'` |
| `equipment` | VARCHAR(50) | YES | — | `'full_gym'` \| `'dumbbells'` \| `'bodyweight'` |
| `onboarding_completed` | BOOLEAN | NOT NULL | `false` | |
| `gender` | VARCHAR(20) | YES | — | `'male'` \| `'female'` \| `'other'` |
| `body_weight_kg` | DECIMAL(5,1) | YES | — | stored in kg regardless of user's display unit |
| `height_cm` | DECIMAL(5,1) | YES | — | stored in cm regardless of user's display unit |
| `date_of_birth` | DATE | YES | — | always return as `::text` to avoid timezone shifting |
| `weight_unit` | VARCHAR(3) | NOT NULL | `'kg'` | `'kg'` \| `'lbs'` — user's preferred display unit |
| `avatar_color` | VARCHAR(7) | NOT NULL | `'#e8ff47'` | hex color for avatar circle background |
| `is_pro` | BOOLEAN | NOT NULL | `false` | PRO feature gate — **written only by the RevenueCat webhook** (`server/routes/webhooks.js`); read by `requirePro` |
| `comp_pro_expires_at` | TIMESTAMP | YES | — | Complimentary PRO grant (reviewers/testers/support). NULL = none. Read **only** by `requirePro`; set manually via SQL. Never write `is_pro` to grant a freebie — the next webhook event overwrites it |

**Constraints:** `users_email_key` UNIQUE on `email`  
**Indexes:** `idx_users_email` on `email`; `idx_users_username` UNIQUE on `username`

---

### `exercises`
Created by `init.sql`. `muscle_subgroup` added by `migration_subgroups.sql`. `rep_type` added by `migration_rep_type.sql`. `grips` added by `migration_grips.sql`. Seeded with 100+ rows.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | SERIAL | NOT NULL | auto | PK |
| `muscle_group` | VARCHAR(100) | NOT NULL | — | e.g. `'chest'`, `'back'`, `'quads'` |
| `exercise_name` | VARCHAR(150) | NOT NULL | — | |
| `description` | TEXT | YES | — | |
| `difficulty` | VARCHAR(20) | YES | `'intermediate'` | `'beginner'` \| `'intermediate'` \| `'advanced'` |
| `equipment` | VARCHAR(100) | YES | `'bodyweight'` | `'barbell'`, `'dumbbell'`, `'cable'`, `'machine'`, `'bodyweight'` |
| `created_at` | TIMESTAMP | YES | `now()` | |
| `muscle_subgroup` | VARCHAR(100) | YES | — | e.g. `'upper'`, `'lats'`, `'whole'` |
| `rep_type` | VARCHAR(10) | NOT NULL | `'reps'` | `'reps'` \| `'duration'`; duration exercises store seconds in the `reps` column |
| `grips` | TEXT[] | YES | NULL | Array of allowed grip options; NULL = no grip picker shown. Values: `'pronation'`, `'supination'`, `'neutral'`, `'mixed'` |

**Indexes:** `idx_exercises_muscle_group` on `muscle_group`

---

### `workout_sessions`
Created by `migration_users_sessions.sql`. One row per live workout.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | NOT NULL | `gen_random_uuid()` | PK |
| `user_id` | UUID | NOT NULL | — | FK → `users.id` ON DELETE CASCADE |
| `started_at` | TIMESTAMP | YES | `now()` | |
| `finished_at` | TIMESTAMP | YES | — | NULL until session is finished |
| `notes` | TEXT | YES | — | |

**Indexes:** `idx_sessions_user_id` on `user_id`

---

### `workout_sets`
Created by `migration_users_sessions.sql`. One row per logged set within a session.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | NOT NULL | `gen_random_uuid()` | PK |
| `session_id` | UUID | NOT NULL | — | FK → `workout_sessions.id` ON DELETE CASCADE |
| `user_id` | UUID | NOT NULL | — | FK → `users.id` ON DELETE CASCADE; denormalized |
| `exercise_id` | INTEGER | NOT NULL | — | FK → `exercises.id` ON DELETE CASCADE |
| `exercise_name` | VARCHAR(150) | NOT NULL | — | denormalized snapshot |
| `muscle_group` | VARCHAR(100) | NOT NULL | — | denormalized snapshot |
| `set_number` | INTEGER | NOT NULL | `1` | |
| `reps` | INTEGER | YES | — | |
| `weight_kg` | DECIMAL(6,2) | YES | — | NULL = bodyweight |
| `logged_at` | TIMESTAMP | YES | `now()` | |

**Indexes:** `idx_sets_session_id` on `session_id`; `idx_sets_user_id` on `user_id`

---

### `user_workouts`
Created by `migration_routines.sql`. Saved routines (playlists).

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | SERIAL | NOT NULL | auto | PK |
| `user_id` | UUID | NOT NULL | — | FK → `users.id` ON DELETE CASCADE |
| `name` | VARCHAR(150) | NOT NULL | — | |
| `description` | TEXT | YES | — | |
| `created_at` | TIMESTAMP | YES | `now()` | |
| `updated_at` | TIMESTAMP | YES | `now()` | touched on any item change |

**Indexes:** `idx_user_workouts_user_id` on `user_id`

---

### `user_workout_items`
Created by `migration_routines.sql`. `superset_group_id` added by `migration_supersets.sql`. `rir` added by `migration_rir.sql`. `grip` added by `migration_grips.sql`.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | SERIAL | NOT NULL | auto | PK |
| `workout_id` | INTEGER | NOT NULL | — | FK → `user_workouts.id` ON DELETE CASCADE |
| `exercise_id` | INTEGER | NOT NULL | — | FK → `exercises.id` ON DELETE CASCADE |
| `position` | INTEGER | NOT NULL | `0` | display order, 0-indexed |
| `sets` | INTEGER | NOT NULL | `3` | |
| `reps` | INTEGER | NOT NULL | `10` | |
| `weight_kg` | DECIMAL(6,2) | YES | — | |
| `rest_secs` | INTEGER | NOT NULL | `60` | |
| `notes` | TEXT | YES | — | |
| `created_at` | TIMESTAMP | YES | `now()` | |
| `superset_group_id` | INTEGER | YES | — | FK → `superset_groups.id` ON DELETE SET NULL; NULL = regular exercise |
| `rir` | INTEGER | YES | — | CHECK (0–20); Reps In Reserve |
| `grip` | VARCHAR(20) | YES | — | User-chosen grip for this item; only set when the exercise has `grips` options |

**Indexes:** `idx_workout_items_workout_id` on `workout_id`

---

### `superset_groups`
Created by `migration_supersets.sql`. One row per superset within a routine.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | SERIAL | NOT NULL | auto | PK |
| `workout_id` | INTEGER | NOT NULL | — | FK → `user_workouts.id` ON DELETE CASCADE |
| `rest_secs` | INTEGER | NOT NULL | `60` | |
| `created_at` | TIMESTAMP | NOT NULL | `now()` | |

**Indexes:** `superset_groups_workout_id_idx` on `workout_id`

---

### `user_goals`
Created by `migration_progress.sql`. One row per user — weekly session target.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | SERIAL | NOT NULL | auto | PK |
| `user_id` | UUID | YES | — | FK → `users.id` ON DELETE CASCADE; UNIQUE |
| `sessions_per_week` | INTEGER | NOT NULL | `3` | |
| `created_at` | TIMESTAMP | YES | `now()` | |
| `updated_at` | TIMESTAMP | YES | `now()` | |

**Constraints:** `user_goals_user_id_key` UNIQUE on `user_id`  
**Indexes:** `idx_user_goals_user` on `user_id`

---

### `user_exercise_targets`
Created by `migration_progress.sql`. Per-user, per-exercise weight targets.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | SERIAL | NOT NULL | auto | PK |
| `user_id` | UUID | YES | — | FK → `users.id` ON DELETE CASCADE |
| `exercise_id` | INTEGER | YES | — | FK → `exercises.id` ON DELETE CASCADE |
| `target_weight_kg` | DECIMAL(6,2) | NOT NULL | — | |
| `created_at` | TIMESTAMP | YES | `now()` | |
| `updated_at` | TIMESTAMP | YES | `now()` | |

**Constraints:** `user_exercise_targets_user_id_exercise_id_key` UNIQUE on `(user_id, exercise_id)`  
**Indexes:** `idx_user_exercise_targets_user` on `user_id`

---

### `coach_messages`
Created by `migration_coach_messages.sql`. One row per message in a coach conversation. `conversation_id` FK added by `migration_coach_conversations.sql`.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | SERIAL | NOT NULL | auto | PK |
| `user_id` | UUID | NOT NULL | — | FK → `users.id` ON DELETE CASCADE |
| `role` | VARCHAR(20) | NOT NULL | — | `'user'` \| `'assistant'` |
| `content` | TEXT | NOT NULL | — | |
| `created_at` | TIMESTAMP | NOT NULL | `now()` | |
| `conversation_id` | UUID | YES | — | FK → `coach_conversations.id` ON DELETE CASCADE |

**Indexes:** `idx_coach_messages_user_id` on `(user_id, created_at DESC)`

---

### `coach_conversations`
Created by `migration_coach_conversations.sql`. One row per named chat thread. Context-cache columns added by `migration_coach_context_cache.sql`.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | NOT NULL | `gen_random_uuid()` | PK |
| `user_id` | UUID | NOT NULL | — | FK → `users.id` ON DELETE CASCADE |
| `title` | TEXT | NOT NULL | `'New chat'` | |
| `created_at` | TIMESTAMP | NOT NULL | `now()` | |
| `last_message_at` | TIMESTAMP | NOT NULL | `now()` | updated on each new message |
| `context_snapshot` | TEXT | YES | — | The coach's rendered system prompt for this thread. Derived cache, not user data — reused verbatim so the prompt stays byte-identical across turns (required for Anthropic's prompt cache to hit) |
| `context_built_at` | TIMESTAMP | YES | — | When the snapshot was built. Rebuilt when older than `CONTEXT_TTL` (24h) or when the user has logged a set since — see `server/routes/coach.js` |

**Indexes:** `idx_coach_conversations_user` on `(user_id, last_message_at DESC)`

---

### `coach_message_ratings`
Created by `migration_coach_ratings.sql`. One row per (user, assistant message) — backs the thumbs up/down control and the "report as harmful" escalation Google Play's generative-AI policy requires. **References only: message bodies are never copied here.**

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | SERIAL | NOT NULL | auto | PK |
| `user_id` | UUID | NOT NULL | — | FK → `users.id` ON DELETE **CASCADE** — account deletion removes ratings outright |
| `conversation_id` | UUID | YES | — | FK → `coach_conversations.id` ON DELETE **SET NULL** |
| `coach_message_id` | INTEGER | YES | — | FK → `coach_messages.id` ON DELETE **SET NULL** |
| `rating` | VARCHAR(10) | NOT NULL | — | CHECK `'up'` \| `'down'` |
| `feedback_text` | TEXT | YES | — | Optional free text on a down-rating; **scrubbed to NULL by trigger** when the rated message is deleted |
| `is_harmful` | BOOLEAN | NOT NULL | `false` | Harmful-content escalation; sticky — a later plain rating never retracts it |
| `created_at` | TIMESTAMP | NOT NULL | `now()` | |
| `updated_at` | TIMESTAMP | NOT NULL | `now()` | |

**Constraints:** UNIQUE `(user_id, coach_message_id)` — re-rating updates in place  
**Indexes:** `idx_coach_ratings_user` on `(user_id, coach_message_id)`; `idx_coach_ratings_harmful` on `(created_at DESC)` WHERE `is_harmful` (moderation queue); `idx_coach_ratings_message` on `coach_message_id` and `idx_coach_ratings_conversation` on `conversation_id` (both back the ON DELETE SET NULL actions — without them a conversation delete seq-scans this table per row)  
**Trigger:** `trg_scrub_coach_rating_feedback` BEFORE DELETE on `coach_messages` — nulls `feedback_text` so an orphaned row records only *that* a rating happened, never anything describing the message

The SET NULL (rather than CASCADE) on both references is deliberate: the harmful-report count must not silently shrink each time a user deletes a conversation.

---

## Relationship Map

```
users
 ├── workout_sessions   (user_id → CASCADE)
 │    └── workout_sets  (session_id → CASCADE)
 ├── workout_sets       (user_id → CASCADE, denormalized)
 ├── user_workouts      (user_id → CASCADE)
 │    ├── user_workout_items  (workout_id → CASCADE)
 │    │    └── superset_groups (superset_group_id → SET NULL)
 │    └── superset_groups     (workout_id → CASCADE)
 ├── user_goals         (user_id → CASCADE)
 ├── user_exercise_targets (user_id → CASCADE)
 ├── coach_conversations (user_id → CASCADE)
 │    ├── coach_messages (conversation_id → CASCADE)
 │    │    └── coach_message_ratings (coach_message_id → SET NULL + scrub trigger)
 │    └── coach_message_ratings (conversation_id → SET NULL)
 ├── coach_messages     (user_id → CASCADE)
 └── coach_message_ratings (user_id → CASCADE)

exercises
 ├── workout_sets           (exercise_id → CASCADE)
 ├── user_workout_items     (exercise_id → CASCADE)
 └── user_exercise_targets  (exercise_id → CASCADE)
```
