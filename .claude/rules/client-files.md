# Client File Map

Every file that matters — what it owns and when to touch it.

## Entry points

| File | Role |
|---|---|
| `client/src/main.jsx` | Mounts React, wraps in `AuthProvider` |
| `client/src/App.jsx` | All routes (React Router v6) — `PublicRoute`, `ProtectedRoute`, `AppLayout` |

## Pages

| File | Route | What it does |
|---|---|---|
| `client/src/pages/AuthPage.jsx` | `/signin`, `/signup` | Sign in / sign up form with tab toggle |
| `client/src/pages/HomePage.jsx` | `/` | 3D model + exercise panel — the main interaction screen |
| `client/src/pages/WorkoutHistory.jsx` | `/history` | Last 30 sessions with expandable sets table |
| `client/src/pages/MyWorkoutsPage.jsx` | `/workouts` | Saved routine list + create modal + templates |
| `client/src/pages/WorkoutDetailPage.jsx` | `/workouts/:id` | Routine detail — drag-to-reorder items, inline set editor, superset config |
| `client/src/pages/ActiveWorkoutPage.jsx` | `/workout/active` | Full-screen live workout logger — no Navbar, outside AppLayout |
| `client/src/pages/ProgressPage.jsx` | `/progress` | Stats strip, frequency chart, strength tracker, volume chart, heatmap |

## Components

| File | What it does |
|---|---|
| `client/src/components/Navbar.jsx` | Fixed top nav — logo, links, user slot, hamburger (≤705px) |
| `client/src/components/MuscleModel.jsx` | Three.js 3D model; mesh click → `onMuscleClick(muscle_group)` |
| `client/src/components/MusclePreview.jsx` | Small muscle highlight thumbnail shown in ExercisePanel header |
| `client/src/components/ExercisePanel.jsx` | Right-side drawer (desktop) / bottom sheet (≤600px) showing exercises for selected muscle |
| `client/src/components/ExercisePicker.jsx` | Full-screen exercise browser used when adding exercises to a routine |
| `client/src/components/AddToWorkoutSheet.jsx` | Bottom sheet for adding an exercise to a saved routine; drag-to-dismiss |
| `client/src/components/ExerciseConfigSheet.jsx` | Bottom sheet for editing sets/reps/weight/rest/RIR/notes on a routine item |
| `client/src/components/SupersetConfigSheet.jsx` | Bottom sheet for configuring a superset group's rest time |

## Hooks

| File | What it manages |
|---|---|
| `client/src/hooks/useAuth.jsx` | `AuthContext` + `AuthProvider` — `user`, `loading`, `signIn`, `signUp`, `signOut` |
| `client/src/hooks/useWorkout.js` | Active session state (`activeSession`, `loggedSets`) — persists to `sessionStorage` |
| `client/src/hooks/useExercises.js` | Fetches exercises for a muscle group, exposes `{ exercises, loading, error }` |
| `client/src/hooks/useRoutines.js` | Fetches and manages user's saved routines list |

## API / lib

| File | What it does |
|---|---|
| `client/src/lib/api.js` | `authFetch` — adds `Authorization` header, uses `VITE_API_URL` |
| `client/src/api/exercises.js` | Public exercise fetches (no auth, relative `/api` path) |
| `client/src/api/routines.js` | All routines CRUD — wraps `authFetch` |
| `client/src/api/progress.js` | All progress API calls — wraps `authFetch` |

## Styles

| File | What it does |
|---|---|
| `client/src/styles/global.css` | Design tokens (colors, spacing, fonts, shadows, safe-area vars), reset, base styles |
| `*.module.css` (co-located) | Component-scoped styles — one per component/page |

## 3D Model Notes

- Model file goes in `client/public/models/`
- `MuscleModel.jsx` contains `MESH_TO_MUSCLE` — maps mesh names → `muscle_group` strings
- Without a real `.glb`, the component uses procedurally generated placeholder primitives
- Mesh names can be discovered via gltf.report, Blender Outliner, or `console.log` of the Three.js scene graph
