# API Reference

Base: `http://localhost:3001` in dev. All routes under `/api/`.

Auth-required routes read `req.user.id` from the JWT cookie — never from the request body.

## Auth — `/api/auth`  (no auth required)

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/api/auth/register` | `{ email, password, username }` | `{ user }` — sets httpOnly access + refresh token cookies |
| POST | `/api/auth/login` | `{ email, password }` | `{ user }` — sets httpOnly access + refresh token cookies |
| POST | `/api/auth/logout` | — | `{ success: true }` — clears cookies |
| GET | `/api/auth/me` | — (reads cookie automatically) | `{ user }` |
| POST | `/api/auth/refresh` | — (reads refresh cookie) | `{ success: true }` — issues new access token cookie |
| DELETE | `/api/auth/account` | `{ password }` | **auth required** — re-confirms password, then permanently deletes the user + all their data (CASCADE) and clears cookies |

`user` shape: `{ id, email, username, onboarding_completed, goal, experience, equipment, weight_unit, avatar_color, gender, is_pro }`

## Onboarding — `/api/onboarding`  (auth required)

| Method | Path | Body | Returns |
|---|---|---|---|
| PUT | `/api/onboarding` | `{ goal, experience, equipment, generate_plan? }` | `{ success: true }` — marks onboarding complete; optionally creates a starter routine |

`goal`: `'muscle_gain'` \| `'strength'` \| `'fat_loss'`  
`experience`: `'beginner'` \| `'intermediate'` \| `'advanced'`  
`equipment`: `'full_gym'` \| `'dumbbells'` \| `'bodyweight'`

## Exercises — `/api/exercises`  (no auth required)

| Method | Path | Returns |
|---|---|---|
| GET | `/api/exercises` | All exercises ordered by muscle_group, exercise_name |
| GET | `/api/exercises/:muscle` | Exercises for one muscle group (case-insensitive), ordered by difficulty |

Response shape: `{ success: true, data: [...rows] }`

## Workouts (live sessions) — `/api/workouts`  (auth required)

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/api/workouts/sessions` | — | `{ session_id }` |
| PATCH | `/api/workouts/sessions/:session_id/finish` | — | `{ success: true }` |
| DELETE | `/api/workouts/sessions/:session_id` | — | `{ success: true }` — deletes session + all its sets |
| POST | `/api/workouts/sets` | `{ session_id, exercise_id, exercise_name, muscle_group, set_number, reps, weight_kg? }` | `{ set_id }` |
| PUT | `/api/workouts/sets/:set_id` | `{ reps?, weight_kg? }` | `{ success: true }` |
| DELETE | `/api/workouts/sets/:set_id` | — | `{ success: true }` |
| GET | `/api/workouts/history` | — | Last 30 sessions with sets nested |

History response: `{ success, data: [{ session_id, started_at, finished_at, sets: [...] }] }`

## Routines (saved workouts) — `/api/routines`  (auth required)

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/api/routines` | — | List of user's routines with `item_count` |
| POST | `/api/routines` | `{ name, description? }` | Created routine |
| GET | `/api/routines/templates` | — | 4 static templates (Push/Pull/Legs/Full Body) |
| POST | `/api/routines/from-template/:tplId` | — | New routine pre-filled from template |
| GET | `/api/routines/:id` | — | Routine + `items[]` (each with `superset_group_id`) + `superset_groups[]` |
| PUT | `/api/routines/:id` | `{ name?, description? }` | Updated routine |
| DELETE | `/api/routines/:id` | — | `{ success: true }` |
| POST | `/api/routines/:id/duplicate` | — | Copy of routine + items |
| POST | `/api/routines/:id/items` | `{ exercise_id, sets?, reps?, weight_kg?, rest_secs?, notes? }` | New item enriched with exercise data |
| PUT | `/api/routines/:id/items/:itemId` | `{ sets?, reps?, weight_kg?, rest_secs?, notes?, superset_group_id? }` | Updated item — send `superset_group_id: null` to unassign |
| DELETE | `/api/routines/:id/items/:itemId` | — | `{ success: true }` |
| PATCH | `/api/routines/:id/items/reorder` | `{ orderedIds: [itemId, ...] }` | `{ success: true }` |
| POST | `/api/routines/:id/supersets` | `{ rest_secs? }` | `{ id, rest_secs }` |
| PUT | `/api/routines/:id/supersets/:groupId` | `{ rest_secs }` | `{ success: true }` |
| DELETE | `/api/routines/:id/supersets/:groupId` | — | `{ success: true }` — member items revert to regular |

Template IDs: `'push'`, `'pull'`, `'legs'`, `'full-body'`

## Progress — `/api/progress`  (auth required)

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/api/progress/stats` | — | `{ weekly, thisWeek, totalSessions, streak }` |
| GET | `/api/progress/logged-exercises` | — | All exercises the user has ever logged |
| GET | `/api/progress/strength/:exerciseId` | — | `{ history: [{ date, max_weight_kg, total_reps, set_count }], pr }` |
| GET | `/api/progress/goals` | — | `{ sessionsPerWeek, exerciseTargets: [{ exercise_id, target_weight_kg }] }` |
| PUT | `/api/progress/goals/weekly` | `{ sessions_per_week }` | `{ success: true }` |
| PUT | `/api/progress/targets/:exerciseId` | `{ target_weight_kg }` | `{ success: true }` |
| DELETE | `/api/progress/targets/:exerciseId` | — | `{ success: true }` |
| GET | `/api/progress/volume` | — | Weekly `total_volume` (weight × reps) for last 8+ weeks |
| GET | `/api/progress/heatmap` | — | Daily session counts for last 13 weeks |

`stats.weekly` shape: `[{ week_start: 'YYYY-MM-DD', session_count: number }]`

## Profile — `/api/profile`  (auth required)

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/api/profile` | — | `{ success: true, data: { gender, body_weight_kg, height_cm, date_of_birth, weight_unit, avatar_color } }` |
| PUT | `/api/profile` | `{ gender?, body_weight_kg?, height_cm?, date_of_birth?, weight_unit?, avatar_color? }` | `{ success: true, data: { ...updated fields } }` |

- `date_of_birth` is returned as a plain string (`YYYY-MM-DD`) via `::text` SQL cast — never a JS Date object
- `avatar_color` must be one of the 8 allowed hex values; `weight_unit` must be `'kg'` or `'lbs'`
- Send only the fields you want to update; omitted fields are unchanged

## Coach — `/api/coach`  (auth required + PRO required)

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/api/coach/chat` | `{ messages: [{ role, content }] }` | SSE stream — `data: JSON` lines ending with `data: [DONE]` |

- Non-PRO users receive `403 { error: 'PRO_REQUIRED' }` — client shows `PaywallSheet`
- The server builds context from the DB before calling Claude: user profile, last 10 sessions, top PRs, per-exercise goal weights, 30-day muscle volume, saved routines, strength trends, and recent cross-conversation chat history (so the coach remembers past chats)
- Uses Anthropic SDK with streaming; client reads via `EventSource`-style fetch with `ReadableStream`

## Client-side API helpers

- **`client/src/lib/api.js`** — `authFetch(path, options)`: sends `credentials: 'include'` so httpOnly cookies are attached automatically; handles 401 by queuing a token refresh before retrying. Use for all auth-required calls.
- **`client/src/lib/units.js`** — unit conversion helpers (`displayWeight`, `formatWeight`, `toKg`, `cmToFtIn`, `ftInToCm`); all DB values are metric.
- **`client/src/api/exercises.js`** — raw fetch for exercise endpoints (no auth, uses Vite proxy `/api/*`).
- **`client/src/api/routines.js`** — all routines CRUD calls, wraps `authFetch`.
- **`client/src/api/progress.js`** — all progress API calls, wraps `authFetch`.
