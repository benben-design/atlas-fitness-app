# Database

PostgreSQL. All data verified live against the running `fitness_app` database.

## Migration Run Order

1. `database/init.sql` — creates `exercises`, seeds 12 base rows
2. `database/migration_users_sessions.sql` — creates `users`, `workout_sessions`, `workout_sets`
3. `database/migration_subgroups.sql` — adds `muscle_subgroup` to `exercises`, inserts ~100 rich rows
4. `database/migration_routines.sql` — creates `user_workouts`, `user_workout_items`
5. `database/migration_supersets.sql` — creates `superset_groups`, adds `superset_group_id` FK to `user_workout_items`
6. `database/migration_rir.sql` — adds `rir` column to `user_workout_items`
7. `database/migration_progress.sql` — creates `user_goals`, `user_exercise_targets`
8. `database/migration_onboarding.sql` — adds onboarding columns to `users`
9. `database/migration_profile.sql` — adds `gender`, `body_weight_kg`, `height_cm`, `date_of_birth`, `weight_unit`, `avatar_color` to `users`
10. `database/migration_performance.sql` — adds compound/partial indexes for analytics queries (all `CONCURRENTLY`, safe to run on live DB)
11. `database/migration_pro.sql` — adds `is_pro BOOLEAN DEFAULT false` to `users`
12. `database/migration_stripe.sql` — adds Stripe subscription fields to `users` (runs after migration_pro.sql)
13. `database/migration_rep_type.sql` — adds `rep_type VARCHAR(10) DEFAULT 'reps'` to `exercises`; seeds `'duration'` for isometric exercises
14. `database/migration_grips.sql` — adds `grips TEXT[]` to `exercises` and `grip VARCHAR(20)` to `user_workout_items`
15. `database/migration_coach_messages.sql` — creates `coach_messages` table
16. `database/migration_coach_conversations.sql` — creates `coach_conversations`; adds `conversation_id` FK to `coach_messages`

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
| `is_pro` | BOOLEAN | NOT NULL | `false` | PRO feature gate — checked by `requirePro` middleware |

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
Created by `migration_coach_conversations.sql`. One row per named chat thread.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | UUID | NOT NULL | `gen_random_uuid()` | PK |
| `user_id` | UUID | NOT NULL | — | FK → `users.id` ON DELETE CASCADE |
| `title` | TEXT | NOT NULL | `'New chat'` | |
| `created_at` | TIMESTAMP | NOT NULL | `now()` | |
| `last_message_at` | TIMESTAMP | NOT NULL | `now()` | updated on each new message |

**Indexes:** `idx_coach_conversations_user` on `(user_id, last_message_at DESC)`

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
 │    └── coach_messages (conversation_id → CASCADE)
 └── coach_messages     (user_id → CASCADE)

exercises
 ├── workout_sets           (exercise_id → CASCADE)
 ├── user_workout_items     (exercise_id → CASCADE)
 └── user_exercise_targets  (exercise_id → CASCADE)
```
