# React Architecture

## Routing

React Router v6. All routes are in `App.jsx`:

- `/signin`, `/signup` — `PublicRoute` (redirects to `/` if already signed in)
- `/onboarding` — `ProtectedRoute` (shown to new users before they reach the main app)
- `/`, `/history`, `/workouts`, `/workouts/:id`, `/progress`, `/coach` — `ProtectedRoute` inside `AppLayout` (Navbar + swipe handler)
- `/workout/active` — `ProtectedRoute` but **no** `AppLayout` (full-screen, Navbar hidden)
- `/profile` — `ProtectedRoute` but **no** `AppLayout` (standalone page, has its own back button)

`AppLayout` handles left/right swipe navigation between the five tab pages in order: `/workouts` → `/` → `/history` → `/progress` → `/coach`. Touches starting on `<canvas>` are ignored.

## Component Tree

```
main.jsx
└── AuthProvider (useAuth.jsx)
    └── App.jsx (React Router)
        ├── AuthPage.jsx              (public routes)
        ├── OnboardingPage.jsx        (protected, first-time users)
        ├── ActiveWorkoutPage.jsx     (protected, no AppLayout)
        │   ├── ExerciseBlock.jsx
        │   ├── QuickLogPicker.jsx
        │   └── WorkoutSummaryOverlay.jsx
        ├── ProfilePage.jsx           (protected, no AppLayout — standalone page)
        └── AppLayout (Navbar + swipe)
            ├── HomePage.jsx
            │   ├── MuscleModel.jsx
            │   ├── ExercisePanel.jsx
            │   │   └── AddToWorkoutSheet.jsx
            │   ├── MusclePreview.jsx
            │   └── StartWorkoutSheet.jsx
            ├── WorkoutHistory.jsx
            ├── MyWorkoutsPage.jsx
            │   └── GenerateRoutineSheet.jsx  (PRO)
            ├── WorkoutDetailPage.jsx
            │   ├── ExercisePicker.jsx
            │   ├── ExerciseConfigSheet.jsx
            │   └── SupersetConfigSheet.jsx
            ├── ProgressPage.jsx
            └── CoachPage.jsx
                └── PaywallSheet.jsx  (shown to non-PRO users)
```

## State Ownership

| State | Owner |
|---|---|
| `user`, `loading` | `AuthContext` (`useAuth.jsx`) |
| `selectedMuscle` | `HomePage.jsx` |
| `hoveredMesh` / `selectedMesh` | `MuscleModel.jsx` |
| `selectedSubgroup` | `ExercisePanel.jsx` |
| `activeSession`, `loggedSets` | `useWorkout` hook |

## Auth System

`useAuth.jsx` is both a context provider and a hook:
- `AuthProvider` wraps the whole app in `main.jsx`
- Exposes `{ user, loading, signIn, signUp, signOut, markOnboardingComplete, patchUser }`
- On mount, restores session via `GET /api/auth/me` (httpOnly cookie sent automatically)
- Auth uses two httpOnly cookies: access token (15m) and refresh token (7d) — no tokens in `localStorage`
- `markOnboardingComplete` updates the local `user` object after the onboarding flow finishes
- `patchUser(patch)` merges a partial object into `user` — used by ProfilePage after saving to sync avatar/unit changes without a full re-fetch

All auth actions return `{ error }` — `null` means success, otherwise an object with a `message`.

## Authenticated API Calls

`src/lib/api.js` exports `authFetch(path, options)` — sends requests with `credentials: 'include'` so the httpOnly access token cookie is attached automatically. On a 401, it queues a call to `POST /api/auth/refresh`, waits for a new cookie, then retries the original request. If refresh fails, it dispatches an `auth:session-expired` event and clears the user state. Use `authFetch` for all endpoints that require authentication. Exercise fetches don't require auth and use `src/api/exercises.js` directly.

## Workout Tracking

`useWorkout` hook (`src/hooks/useWorkout.js`) manages the active workout session:
- Sessions auto-start on the first `logSet` call if none is active
- Active session is persisted to `localStorage` to survive page refreshes
- Exposes: `activeSession`, `loggedSets`, `isLogging`, `startSession`, `finishSession`, `logSet`, `deleteSet`, `discardSession`

## Exercise Data Flow

1. User clicks a muscle mesh in `MuscleModel.jsx`
2. The mesh name is looked up in the `MESH_TO_MUSCLE` object (in that file) to get a `muscle_group` string
3. `onMuscleClick` callback updates `selectedMuscle` in `HomePage.jsx`
4. `useExercises(muscle)` hook (`src/hooks/useExercises.js`) fires a fetch to `GET /api/exercises/:muscle`
5. Results render in `ExercisePanel.jsx`, filtered by `selectedSubgroup` tab

## API Calls

- Public exercise fetches: `src/api/exercises.js` → `src/hooks/useExercises.js` (loading/error state)
- Authenticated calls: `src/lib/api.js` `authFetch` — uses absolute `VITE_API_URL`, bypasses Vite proxy
- In development, Vite proxies `/api/*` → `http://localhost:3001` for unauthenticated calls using relative paths

## 3D Model Integration

`MuscleModel.jsx` uses `@react-three/fiber` with the Ecorche glTF model (`/models/ecorche.glb`, Draco-compressed, decoder at `/public/draco/`). Raycasting detects mesh clicks; mesh names are mapped to `muscle_group` strings via `MESH_TO_MUSCLE`. Camera supports drag-to-rotate and scroll-to-zoom.

To change which meshes map to which muscle groups, edit `MESH_TO_MUSCLE` in `MuscleModel.jsx`. Discover mesh names via gltf.report, Blender's Outliner, or `console.log` of the Three.js scene graph.
