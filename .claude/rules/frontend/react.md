# React Architecture

## Component Tree

`App.jsx` → `HomePage.jsx` → `Navbar.jsx`, `MuscleModel.jsx`, `ExercisePanel.jsx`

## State Ownership

| State | Owner |
|---|---|
| `selectedMuscle` | `HomePage.jsx` |
| `hoveredMesh` / `selectedMesh` | `MuscleModel.jsx` |
| `selectedSubgroup` | `ExercisePanel.jsx` |

## Data Flow

1. User clicks a muscle mesh in `MuscleModel.jsx`
2. The mesh name is looked up in the `MESH_TO_MUSCLE` object (in that file) to get a `muscle_group` string
3. `onMuscleClick` callback updates `selectedMuscle` in `HomePage.jsx`
4. `useExercises(muscle)` hook (`src/hooks/useExercises.js`) fires a fetch to `GET /api/exercises/:muscle`
5. Results render in `ExercisePanel.jsx`, filtered by `selectedSubgroup` tab

## API Calls

- Fetch wrappers live in `src/api/exercises.js`
- The custom hook `src/hooks/useExercises.js` wraps these with `loading` / `error` state via `useEffect`
- In development, Vite proxies `/api/*` → `http://localhost:3001` (`vite.config.js`), so all fetch calls use relative paths

## 3D Model Integration

`MuscleModel.jsx` supports two modes:
- **Real model:** `.glb` loaded via `useGLTF` from `public/models/`; mesh names must match keys in `MESH_TO_MUSCLE`
- **Placeholder:** procedurally generated primitives used when no model file is present

To add a real model, map each mesh name → `muscle_group` string in `MESH_TO_MUSCLE`. Discover mesh names via gltf.report, Blender's Outliner, or `console.log` of the Three.js scene graph.