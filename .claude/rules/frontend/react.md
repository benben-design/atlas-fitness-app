# React Architecture

## Routing

React Router v6. All routes are in `App.jsx`:

- `/signin`, `/signup` — `PublicRoute` (redirects to `/` if already signed in)
- `/`, `/history`, `/workouts`, `/workouts/:id`, `/progress` — `ProtectedRoute` inside `AppLayout` (Navbar + swipe handler)
- `/workout/active` — `ProtectedRoute` but **no** `AppLayout` (full-screen, Navbar hidden)

`AppLayout` handles left/right swipe navigation between the four tab pages in order: `/workouts` → `/` → `/history` → `/progress`. Touches starting on `<canvas>` are ignored.

## Component Tree

```
main.jsx
└── AuthProvider (useAuth.jsx)
    └── App.jsx (React Router)
        ├── AuthPage.jsx              (public routes)
        ├── ActiveWorkoutPage.jsx     (protected, no AppLayout)
        └── AppLayout (Navbar + swipe)
            ├── HomePage.jsx
            │   ├── MuscleModel.jsx
            │   ├── ExercisePanel.jsx
            │   │   └── AddToWorkoutSheet.jsx
            │   └── MusclePreview.jsx
            ├── WorkoutHistory.jsx
            ├── MyWorkoutsPage.jsx
            ├── WorkoutDetailPage.jsx
            │   ├── ExercisePicker.jsx
            │   ├── ExerciseConfigSheet.jsx
            │   └── SupersetConfigSheet.jsx
            └── ProgressPage.jsx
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
- Exposes `{ user, loading, signIn, signUp, signOut }`
- On mount, restores session from `localStorage` token via `GET /api/auth/me`
- JWT stored in `localStorage` under key `"token"`

All auth actions return `{ error }` — `null` means success, otherwise an object with a `message`.

## Authenticated API Calls

`src/lib/api.js` exports `authFetch(path, options)` — a thin fetch wrapper that reads the JWT from `localStorage` and attaches it as `Authorization: Bearer <token>`. Use this for all endpoints that require authentication (workouts, etc.). Exercise fetches don't require auth and use `src/api/exercises.js` directly.

## Workout Tracking

`useWorkout` hook (`src/hooks/useWorkout.js`) manages the active workout session:
- Sessions auto-start on the first `logSet` call if none is active
- Active session is persisted to `sessionStorage` (key `fitcore_active_session`) to survive page refreshes
- Exposes: `activeSession`, `loggedSets`, `isLogging`, `startSession`, `finishSession`, `logSet`, `discardSession`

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

`MuscleModel.jsx` supports two modes:
- **Real model:** `.glb` loaded via `useGLTF` from `public/models/`; mesh names must match keys in `MESH_TO_MUSCLE`
- **Placeholder:** procedurally generated primitives used when no model file is present

To add a real model, map each mesh name → `muscle_group` string in `MESH_TO_MUSCLE`. Discover mesh names via gltf.report, Blender's Outliner, or `console.log` of the Three.js scene graph.