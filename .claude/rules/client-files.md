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
| `client/src/pages/OnboardingPage.jsx` | `/onboarding` | First-time user 4-step wizard — goal, experience, equipment, optional plan generation |
| `client/src/pages/HomePage.jsx` | `/` | 3D model + exercise panel — the main interaction screen |
| `client/src/pages/WorkoutHistory.jsx` | `/history` | Last 30 sessions with expandable sets table |
| `client/src/pages/MyWorkoutsPage.jsx` | `/workouts` | Saved routine list + create modal + templates + AI generate (PRO) |
| `client/src/pages/WorkoutDetailPage.jsx` | `/workouts/:id` | Routine detail — drag-to-reorder items, inline set editor, superset config |
| `client/src/pages/ActiveWorkoutPage.jsx` | `/workout/active` | Full-screen live workout logger — no Navbar, outside AppLayout |
| `client/src/pages/ProgressPage.jsx` | `/progress` | Stats strip, frequency chart, strength tracker, volume chart, heatmap |
| `client/src/pages/CoachPage.jsx` | `/coach` | AI coach chat — PRO-gated; streams replies via SSE from `/api/coach/chat` |
| `client/src/pages/ProfilePage.jsx` | `/profile` | Profile editor — avatar color, gender, DOB, weight, height, sign out |

## Components

| File | What it does |
|---|---|
| `client/src/components/Navbar.jsx` | Fixed top nav + bottom tab bar (mobile) — logo, links, avatar button (navigates to /profile) |
| `client/src/components/AvatarCharacter.jsx` | Circular avatar using photo PNGs (`avatar-male.png` / `avatar-female.png`) with user-chosen background color; null/other gender defaults to male |
| `client/src/components/MuscleModel.jsx` | Three.js 3D model; mesh click → `onMuscleClick(muscle_group)` |
| `client/src/components/MusclePreview.jsx` | Small muscle highlight thumbnail shown in ExercisePanel header |
| `client/src/components/ExercisePanel.jsx` | Right-side drawer (desktop) / bottom sheet (≤600px) showing exercises for selected muscle |
| `client/src/components/ExercisePicker.jsx` | Full-screen exercise browser — add exercises to a routine or active session; supports superset multi-select mode |
| `client/src/components/AddToWorkoutSheet.jsx` | Bottom sheet for adding an exercise to a saved routine; drag-to-dismiss |
| `client/src/components/ExerciseConfigSheet.jsx` | Bottom sheet for editing sets/reps/weight/rest/RIR/notes on a routine item |
| `client/src/components/SupersetConfigSheet.jsx` | Bottom sheet for configuring a superset group's rest time |
| `client/src/components/StartWorkoutSheet.jsx` | Bottom sheet shown when tapping "START WORKOUT" — pick a routine or start a quick/empty session |
| `client/src/components/ExerciseBlock.jsx` | Collapsible exercise card inside ActiveWorkoutPage — per-set logging, rest timer, progress dots |
| `client/src/components/QuickLogPicker.jsx` | Exercise picker modal used in quick workout mode to add exercises on-the-fly |
| `client/src/components/WorkoutSummaryOverlay.jsx` | Post-workout celebration overlay — shows total sets and duration, links to history |
| `client/src/components/GenerateRoutineSheet.jsx` | Bottom sheet for AI-generated routine (PRO) — shown inside MyWorkoutsPage |
| `client/src/components/PaywallSheet.jsx` | Bottom sheet shown to non-PRO users who try to access a PRO feature |
| `client/src/components/ProfileSheet.jsx` | Legacy bottom sheet profile editor — superseded by ProfilePage; kept but no longer linked from Navbar |

## Hooks

| File | What it manages |
|---|---|
| `client/src/hooks/useAuth.jsx` | `AuthContext` + `AuthProvider` — `user`, `loading`, `signIn`, `signUp`, `signOut`, `markOnboardingComplete`, `patchUser` |
| `client/src/hooks/useWorkout.js` | Active session state (`activeSession`, `loggedSets`) — persists to `localStorage` |
| `client/src/hooks/useExercises.js` | Fetches exercises for a muscle group, exposes `{ exercises, loading, error }` |
| `client/src/hooks/useRoutines.js` | Fetches and manages user's saved routines list |
| `client/src/hooks/useDragDismiss.js` | Touch drag-to-dismiss gesture helper for modal sheets |

## API / lib

| File | What it does |
|---|---|
| `client/src/lib/api.js` | `authFetch` — sends requests with credentials (httpOnly cookies); auto-refreshes access token on 401 with a queued retry |
| `client/src/lib/units.js` | Unit conversion helpers: `displayWeight`, `formatWeight`, `toKg`, `cmToFtIn`, `ftInToCm` — all DB values stored in metric |
| `client/src/api/exercises.js` | Public exercise fetches (no auth, relative `/api` path) |
| `client/src/api/routines.js` | All routines CRUD — wraps `authFetch` |
| `client/src/api/progress.js` | All progress API calls — wraps `authFetch` |

## Assets

| Path | What it is |
|---|---|
| `client/src/assets/avatar-male.png` | Transparent-background PNG cutout, male realistic headshot — imported as a module so Vite fingerprints it for cache-busting |
| `client/src/assets/avatar-female.png` | Transparent-background PNG cutout, female realistic headshot — imported as a module so Vite fingerprints it for cache-busting |
| `client/public/models/ecorche.glb` | Draco-compressed 3D muscle model |
| `client/public/draco/` | Draco decoder files for Three.js |

## Styles

| File | What it does |
|---|---|
| `client/src/styles/global.css` | Design tokens (colors, spacing, fonts, shadows, safe-area vars), reset, base styles |
| `*.module.css` (co-located) | Component-scoped styles — one per component/page |

## 3D Model Notes

- Model file goes in `client/public/models/` (default: `ecorche.glb`)
- Draco decoder served from `client/public/draco/`
- `MuscleModel.jsx` contains `MESH_TO_MUSCLE` — maps mesh names → `muscle_group` strings
- Mesh names can be discovered via gltf.report, Blender Outliner, or `console.log` of the Three.js scene graph
