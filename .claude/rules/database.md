# Database

PostgreSQL. Run migrations in order:
1. `database/init.sql`
2. `database/migration_subgroups.sql`
3. `database/migration_routines.sql`
4. `database/migration_supersets.sql`
5. `database/migration_rir.sql`
6. `database/migration_progress.sql`

## Schema

### `users`
Created by `init.sql` (implicitly referenced by foreign keys).

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `email` | VARCHAR | unique, lowercased on insert |
| `password` | VARCHAR | bcrypt hash |
| `username` | VARCHAR | unique, min 2 chars |

### `exercises`
Seeded with ~100+ rows across all major muscle groups.

| Column | Type | Notes |
|---|---|---|
| `id` | SERIAL PK | |
| `muscle_group` | VARCHAR(100) | e.g. `'chest'`, `'back'`, `'quads'` |
| `muscle_subgroup` | VARCHAR(100) | e.g. `'upper'`, `'lower'`, `'lats'`, `'whole'` — added by migration_subgroups |
| `exercise_name` | VARCHAR(150) | |
| `description` | TEXT | |
| `difficulty` | VARCHAR(20) | `'beginner'` \| `'intermediate'` \| `'advanced'` |
| `equipment` | VARCHAR(100) | `'barbell'`, `'dumbbell'`, `'cable'`, `'machine'`, `'bodyweight'` |
| `created_at` | TIMESTAMP | |

Index on `muscle_group`.

### `workout_sessions`
One row per live workout session.

| Column | Type | Notes |
|---|---|---|
| `id` | SERIAL PK | |
| `user_id` | UUID FK → users | |
| `started_at` | TIMESTAMP | set on insert |
| `finished_at` | TIMESTAMP | NULL until finished |

### `workout_sets`
One row per set logged within a session.

| Column | Type | Notes |
|---|---|---|
| `id` | SERIAL PK | |
| `session_id` | INTEGER FK → workout_sessions | |
| `user_id` | UUID FK → users | denormalized for fast per-user queries |
| `exercise_id` | INTEGER FK → exercises | |
| `exercise_name` | VARCHAR | denormalized snapshot |
| `muscle_group` | VARCHAR | denormalized snapshot |
| `set_number` | INTEGER | |
| `reps` | INTEGER | 1–100 |
| `weight_kg` | DECIMAL(6,2) | NULL = bodyweight |
| `logged_at` | TIMESTAMP | |

### `user_workouts`
Saved routines (playlists). One per user per routine.

| Column | Type | Notes |
|---|---|---|
| `id` | SERIAL PK | |
| `user_id` | UUID FK → users ON DELETE CASCADE | |
| `name` | VARCHAR(150) | |
| `description` | TEXT | nullable |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | touched on any item change |

Index on `user_id`.

### `superset_groups`
One row per superset within a workout. Added by `migration_supersets.sql`.

| Column | Type | Notes |
|---|---|---|
| `id` | SERIAL PK | |
| `workout_id` | INTEGER FK → user_workouts ON DELETE CASCADE | |
| `rest_secs` | INTEGER | default 60 |
| `created_at` | TIMESTAMP | |

Index on `workout_id`.

### `user_workout_items`
Exercises inside a routine (the "tracks" in the playlist).

| Column | Type | Notes |
|---|---|---|
| `id` | SERIAL PK | |
| `workout_id` | INTEGER FK → user_workouts ON DELETE CASCADE | |
| `exercise_id` | INTEGER FK → exercises ON DELETE CASCADE | |
| `superset_group_id` | INTEGER FK → superset_groups ON DELETE SET NULL | nullable; NULL = regular exercise |
| `position` | INTEGER | display order; 0-indexed |
| `sets` | INTEGER | default 3 |
| `reps` | INTEGER | default 10 |
| `weight_kg` | DECIMAL(6,2) | nullable |
| `rest_secs` | INTEGER | default 60 |
| `rir` | INTEGER | nullable (0–20); Reps In Reserve — added by migration_rir |
| `notes` | TEXT | nullable |
| `created_at` | TIMESTAMP | |

Index on `workout_id`.

### `user_goals`
One row per user — their weekly session target. Added by `migration_progress.sql`.

| Column | Type | Notes |
|---|---|---|
| `id` | SERIAL PK | |
| `user_id` | UUID FK → users ON DELETE CASCADE | unique |
| `sessions_per_week` | INTEGER | default 3 |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

### `user_exercise_targets`
Per-user, per-exercise weight targets. Added by `migration_progress.sql`.

| Column | Type | Notes |
|---|---|---|
| `id` | SERIAL PK | |
| `user_id` | UUID FK → users ON DELETE CASCADE | |
| `exercise_id` | INTEGER FK → exercises ON DELETE CASCADE | |
| `target_weight_kg` | DECIMAL(6,2) | |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

Unique on `(user_id, exercise_id)`.
