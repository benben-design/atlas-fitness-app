# Project Overview

## What This Is

**FitCore** — a full-stack fitness tracking web app. Users sign in, interact with a 3D muscle model to find exercises, log live workout sets, save reusable workout routines (playlist-style), and review their history.

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React 18, React Router v6, Vite, CSS Modules |
| Backend | Node.js, Express (ES modules) |
| Database | PostgreSQL via `pg` |
| Auth | JWT (7-day), bcrypt, stored in `localStorage` |
| 3D model | Three.js / React Three Fiber + `@react-three/drei` |
| Fonts | Bebas Neue (display), DM Sans (body) — Google Fonts |

## Monorepo Layout

```
fitness-app/
├── client/          Vite + React frontend (port 5173 in dev)
├── server/          Express API (port 3001 in dev)
│   ├── routes/      exercises.js, auth.js, workouts.js, routines.js, progress.js
│   ├── middleware/  auth.js (requireAuth)
│   └── db/pool.js  pg connection pool
├── database/        SQL scripts (run in order — see setup.md)
└── .claude/rules/   ← you are here
```

## Features — What's Been Built

| Feature | Status |
|---|---|
| Auth (sign up / sign in / sign out / session restore) | ✅ Done |
| 3D muscle model — click to browse exercises (beginner→advanced order) | ✅ Done |
| Exercise panel (filterable by subgroup) | ✅ Done |
| Live workout session logging (sets, reps, weight) | ✅ Done |
| Active workout — full-screen page (`/workout/active`) with no Navbar | ✅ Done |
| Workout history page | ✅ Done |
| My Workouts — saved routines (playlist-style) | ✅ Done |
| Workout detail — add/remove/reorder/edit exercises | ✅ Done |
| Superset support — group items, configure rest, display in active workout | ✅ Done |
| RIR (Reps In Reserve) field on routine items | ✅ Done |
| Starter templates (Push/Pull/Legs/Full Body) | ✅ Done |
| Mobile responsiveness + swipe navigation between tab pages | ✅ Done |
| Progress page — frequency chart, strength tracker, volume chart, heatmap | ✅ Done |
| Weekly session goal + per-exercise weight targets | ✅ Done |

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
- `useWorkout` hook persists active session to `sessionStorage` (key `fitcore_active_session`) to survive refreshes
- `authFetch` in `client/src/lib/api.js` is used for all auth-required calls; exercise fetches use `client/src/api/exercises.js` directly
- JWT is in `localStorage` under key `"token"`; session is restored via `GET /api/auth/me` on mount
- All routes under `requireAuth` get `req.user.id` from the JWT — never trust user-supplied IDs for ownership
- `AppLayout` handles horizontal swipe-to-navigate between the four tab pages (`/workouts`, `/`, `/history`, `/progress`) — touches on the canvas are excluded
- `ActiveWorkoutPage` is intentionally rendered outside `AppLayout` (no Navbar, full-screen)
- `requireAuth` in `server/middleware/auth.js` is a **named export** — always import as `{ requireAuth }`
