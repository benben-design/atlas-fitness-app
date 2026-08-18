# Project Overview

## What This Is

**Atlas** — a fitness tracking app targeting the **App Store and Google Play Store as a full commercial product**. The current implementation is a mobile-first web app (React + Vite) wrapped with Capacitor for native iOS/Android deployment. The end goal is a shipped, selling product on both stores.

Core features: 3D muscle model to browse exercises, live workout logging, saved routines, workout history, progress tracking, AI coach, and social sharing (Instagram Stories-format share cards).

Every decision should be made with the native app in mind — App Store quality UX, performance on mid-range phones, commercial viability.

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React 18, React Router v6, Vite, CSS Modules |
| Native wrapper | Capacitor 8 — packages the web app into iOS/Android native shells |
| Backend | Node.js, Express (ES modules) |
| Database | PostgreSQL via `pg` |
| Auth | JWT httpOnly cookies — access token (15m) + refresh token (7d), bcrypt |
| 3D model | Three.js / React Three Fiber + `@react-three/drei` |
| AI Coach | Anthropic SDK (`@anthropic-ai/sdk`) — SSE streaming |
| Native plugins | `@capacitor/share` (OS share sheet), `@capacitor/camera` (photo picker) |
| Fonts | Bebas Neue (display), DM Sans (body) — Google Fonts |

## Monorepo Layout

```
fitness-app/
├── client/          Vite + React frontend (port 5173 in dev)
├── server/          Express API (port 3001 in dev)
│   ├── routes/      exercises.js, auth.js, workouts.js, routines.js, progress.js, onboarding.js, profile.js, coach.js
│   ├── middleware/  auth.js (requireAuth), requirePro.js (is_pro gate)
│   └── db/pool.js  pg connection pool
├── database/        SQL scripts (run in order — see setup.md)
└── .claude/rules/   ← you are here
```

## Features — What's Been Built

| Feature | Status |
|---|---|
| Auth (sign up / sign in / sign out / session restore) | ✅ Done |
| Onboarding flow — goal, experience, equipment, optional plan generation | ✅ Done |
| 3D muscle model — click to browse exercises (beginner→advanced order) | ✅ Done |
| Exercise panel (filterable by subgroup) | ✅ Done |
| Live workout session logging (sets, reps, weight) | ✅ Done |
| Active workout — full-screen page (`/workout/active`) with no Navbar | ✅ Done |
| Quick workout mode — add exercises on-the-fly during a session | ✅ Done |
| Workout history page | ✅ Done |
| My Workouts — saved routines (playlist-style) | ✅ Done |
| Workout detail — add/remove/reorder/edit exercises | ✅ Done |
| Superset support — group items, configure rest, display in active workout | ✅ Done |
| RIR (Reps In Reserve) field on routine items | ✅ Done |
| Starter templates (Push/Pull/Legs/Full Body) | ✅ Done |
| Mobile responsiveness + swipe navigation between tab pages | ✅ Done |
| Progress page — frequency chart, strength tracker, volume chart, heatmap | ✅ Done |
| Weekly session goal + per-exercise weight targets | ✅ Done |
| User profile page — avatar color, gender, DOB, weight, height, sign out | ✅ Done |
| Photo avatars (boy/girl PNG cutouts) — user picks background color | ✅ Done |
| AI Coach page (`/coach`) — streaming chat, PRO-gated via `is_pro` flag | ✅ Done |
| PRO paywall sheet — shown to non-pro users who access coach | ✅ Done |
| Generate routine from AI — PRO feature, sheet in MyWorkoutsPage | ✅ Done |
| Coach conversation history — persistent multi-thread chat (`coach_messages` + `coach_conversations` tables) | ✅ Done |
| Grip selection — per-exercise grip picker on routine items (pronation / supination / neutral / mixed) | ✅ Done |
| Duration / isometric exercise support — `rep_type: 'duration'` stores seconds instead of reps (Plank, Side Plank, Dead Hang) | ✅ Done |
| Log as Done — instantly log a full routine as complete from My Workouts, with confirm or review/edit flow | ✅ Done |
| Workout sharing — post-workout + history share sheet; 4 card types: Summary, Streak, PR, Photo (Instagram Stories 9:16 format) | ✅ Done |
| Share cards — `WorkoutShareCard`, `StreakShareCard`, `PRShareCard`, `PhotoWorkoutCard`; captured via html2canvas; 3-path share: Capacitor native → Web Share API → PNG download | ✅ Done |

## Design System

- **Accent**: electric lime `#e8ff47`
- **Background**: `#0a0a0f` (near black)
- **Surfaces**: `#12121a`, `#1c1c28`
- **Aesthetic**: industrial / utilitarian dark — Bebas Neue headlines, scan-grid overlays, lime glow effects
- All design tokens in `client/src/styles/global.css`
- All component styles in co-located `*.module.css` files

## Key Decisions / Non-Obvious Things

- No state management library — local React state + lifted state only
- The ExercisePanel is a right-side drawer on desktop, bottom sheet on mobile (≤600px) — CSS only, no JS changes
- `useWorkout` hook persists active session to `localStorage` to survive page refreshes
- `authFetch` in `client/src/lib/api.js` is used for all auth-required calls; exercise fetches use `client/src/api/exercises.js` directly
- Auth uses httpOnly cookies — access token 15m, refresh token 7d; `authFetch` auto-refreshes on 401 with a queue to prevent race conditions
- Session is restored on mount via `GET /api/auth/me` (reads the httpOnly cookie automatically)
- All routes under `requireAuth` get `req.user.id` from the JWT — never trust user-supplied IDs for ownership
- `AppLayout` handles horizontal swipe-to-navigate between the five tab pages (`/workouts`, `/`, `/history`, `/progress`, `/coach`) — touches on the canvas are excluded
- `ActiveWorkoutPage` is intentionally rendered outside `AppLayout` (no Navbar, full-screen)
- `requireAuth` in `server/middleware/auth.js` is a **named export** — always import as `{ requireAuth }`
- `requirePro` in `server/middleware/requirePro.js` is a **named export** — grants access on `users.is_pro` **or** an unexpired `users.comp_pro_expires_at`; returns `403 { error: 'PRO_REQUIRED' }` otherwise
- `is_pro` is written by **exactly one** place — the RevenueCat webhook (`server/routes/webhooks.js`). Never set it to grant free access; use `comp_pro_expires_at` (read only by `requirePro`), or the next webhook event silently overwrites the grant. The client still gates PRO **UI** on `user.is_pro` alone, so a complimentary grant unlocks the API but not the in-app buttons
- The AI coach's system prompt is built once per conversation and cached on `coach_conversations.context_snapshot`; reusing it verbatim is what lets Anthropic's prompt cache hit. Rebuilt when >24h old or when the user logs new training
- `useAuth` exposes `markOnboardingComplete` and `patchUser` to update the local user object without a full re-fetch
- Profile data (gender, weight, height, DOB, avatar_color, weight_unit) is stored in the `users` table and fetched/updated via `/api/profile`
- All DB values are stored in metric (kg, cm); `client/src/lib/units.js` handles conversion for display
- Avatar images are static PNGs at `client/public/assets/avatar-male.png` and `avatar-female.png`; null/other gender defaults to male
- `safeUser()` in `server/routes/auth.js` must include every field that components read on mount — if you add a new user field to the profile, add it here too
- `date_of_birth` is always returned as `date_of_birth::text` (SQL cast) to prevent node-postgres timezone conversion from shifting the date
