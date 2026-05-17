# Atlas — Mobile Fitness App

> A mobile-first fitness tracking app built for the App Store and Google Play — a fast, centralized hub for all trainee information, built around a 3D interactive muscle model.

**Current stage:** mobile-first web app (React + Vite) — being developed toward a native React Native release on iOS and Android.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Folder Structure](#folder-structure)
3. [Tech Stack](#tech-stack)
4. [Prerequisites](#prerequisites)
5. [Step-by-Step Setup](#step-by-step-setup)
   - [1. Clone / Download](#1-clone--download)
   - [2. Set Up PostgreSQL](#2-set-up-postgresql)
   - [3. Configure Environment Variables](#3-configure-environment-variables)
   - [4. Install Dependencies](#4-install-dependencies)
   - [5. Attach Your 3D Model](#5-attach-your-3d-model)
   - [6. Run the App](#6-run-the-app)
6. [API Reference](#api-reference)
7. [Adding Exercises to the Database](#adding-exercises-to-the-database)
8. [Mapping 3D Mesh Names to Muscle Groups](#mapping-3d-mesh-names-to-muscle-groups)
9. [Customization Guide](#customization-guide)
10. [Troubleshooting](#troubleshooting)

---

## Project Overview

Atlas is a mobile-first full-stack fitness application targeting the App Store and Google Play. The current foundation is a React web app; the architecture is intentionally kept clean and decoupled for a future React Native migration. Core features:

- **Interactive 3D muscle model** — click any muscle to load targeted exercises
- **PostgreSQL database** — stores exercises by muscle group
- **Express REST API** — serves exercise data to the frontend
- **React + Vite frontend** — fast, modern, mobile-optimized UI with swipe navigation

---

## Folder Structure

```
fitness-app/
├── package.json                 ← Root scripts (runs both servers concurrently)
├── .gitignore
├── README.md
│
├── database/
│   └── init.sql                 ← Run this ONCE to create tables + seed data
│
├── server/                      ← Express.js API
│   ├── package.json
│   ├── .env.example             ← Copy to .env and fill in your DB credentials
│   ├── index.js                 ← Server entry point
│   ├── db/
│   │   └── pool.js              ← PostgreSQL connection pool
│   └── routes/
│       └── exercises.js         ← GET /api/exercises/:muscle
│
└── client/                      ← React + Vite frontend
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx             ← React entry point
        ├── App.jsx
        ├── api/
        │   └── exercises.js     ← Fetch wrappers for the API
        ├── hooks/
        │   └── useExercises.js  ← Custom hook (loading/error state)
        ├── styles/
        │   └── global.css       ← CSS design tokens (colors, fonts, spacing)
        ├── components/
        │   ├── Navbar.jsx / .module.css
        │   ├── MuscleModel.jsx / .module.css   ← 3D model + raycasting
        │   └── ExercisePanel.jsx / .module.css ← Slide-in exercise list
        ├── pages/
        │   ├── HomePage.jsx / .module.css
        └── public/
            └── models/
                └── PLACE_YOUR_MODEL_HERE.md    ← Drop your .glb file here
```

---

## Tech Stack

| Layer     | Technology                          |
|-----------|-------------------------------------|
| Frontend  | React 18, Vite 5 (mobile-first web, migrating to React Native) |
| 3D        | @react-three/fiber, @react-three/drei, Three.js |
| Styling   | CSS Modules + CSS custom properties |
| Backend   | Node.js, Express 4                  |
| Database  | PostgreSQL                          |
| Dev tools | concurrently, nodemon               |

---

## Prerequisites

Make sure you have the following installed:

| Tool       | Version  | Check with         |
|------------|----------|--------------------|
| Node.js    | ≥ 18.x   | `node --version`   |
| npm        | ≥ 9.x    | `npm --version`    |
| PostgreSQL | ≥ 14.x   | `psql --version`   |

**Install PostgreSQL if you don't have it:**

- **macOS:** `brew install postgresql@16 && brew services start postgresql@16`
- **Ubuntu/Debian:** `sudo apt install postgresql postgresql-contrib && sudo systemctl start postgresql`
- **Windows:** Download from https://www.postgresql.org/download/windows/

---

## Step-by-Step Setup

### 1. Clone / Download

```bash
# If using git:
git clone <your-repo-url> fitness-app
cd fitness-app

# Or just navigate into the downloaded folder:
cd fitness-app
```

---

### 2. Set Up PostgreSQL

Open a terminal and run these commands:

```bash
# Connect to PostgreSQL as the default superuser
psql -U postgres

# Inside the psql prompt, create the database:
CREATE DATABASE fitness_app;

# Connect to it:
\c fitness_app

# Exit psql:
\q
```

Now run the initialization script to create the table and seed data:

```bash
psql -U postgres -d fitness_app -f database/init.sql
```

You should see output like:
```
CREATE TABLE
CREATE INDEX
INSERT 0 12
```

**Verify it worked:**
```bash
psql -U postgres -d fitness_app -c "SELECT id, muscle_group, exercise_name FROM exercises;"
```

---

### 3. Configure Environment Variables

```bash
# Copy the example file
cp server/.env.example server/.env
```

Open `server/.env` in your editor and update the values:

```env
PORT=3001

DB_HOST=localhost
DB_PORT=5432
DB_NAME=fitness_app
DB_USER=postgres          # ← your PostgreSQL username
DB_PASSWORD=yourpassword  # ← your PostgreSQL password (empty string if none)
```

> **Note:** If you set up PostgreSQL without a password (common on macOS with Homebrew),
> leave `DB_PASSWORD` as an empty string: `DB_PASSWORD=`

---

### 4. Install Dependencies

From the **root** `fitness-app/` directory:

```bash
# Install the root concurrently tool
npm install

# Install both server and client dependencies in one command
npm run install:all
```

Or install manually:
```bash
cd server && npm install && cd ..
cd client && npm install && cd ..
```

---

### 5. Attach Your 3D Model

1. **Copy your `.glb` file** into:
   ```
   client/public/models/human_muscles.glb
   ```

2. **If your filename is different**, open `client/src/components/MuscleModel.jsx`
   and update line ~35:
   ```js
   // Change this:
   const MODEL_PATH = '/models/human_muscles.glb';
   // To match your filename:
   const MODEL_PATH = '/models/your_actual_filename.glb';
   ```

3. **Map your mesh names** — see [Mapping 3D Mesh Names](#mapping-3d-mesh-names-to-muscle-groups) below.

> **No model yet?** That's fine — a clickable placeholder body made of
> primitive shapes will render automatically until you add the real file.

---

### 6. Run the App

From the **root** `fitness-app/` directory:

```bash
npm run dev
```

This starts both servers concurrently:

| Service  | URL                        |
|----------|----------------------------|
| Frontend | http://localhost:5173       |
| API      | http://localhost:3001       |

Open **http://localhost:5173** in your browser or mobile device on the same network.

---

## API Reference

### `GET /api/exercises/:muscle`

Returns exercises for a specific muscle group.

**Example:**
```
GET http://localhost:3001/api/exercises/chest
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "muscle_group": "chest",
      "exercise_name": "Barbell Bench Press",
      "description": "Lie flat on a bench...",
      "difficulty": "intermediate",
      "equipment": "barbell",
      "created_at": "2025-01-01T00:00:00.000Z"
    }
  ]
}
```

### `GET /api/exercises`

Returns all exercises in the database.

### `GET /api/health`

Health check endpoint.
```json
{ "status": "ok", "timestamp": "2025-01-01T00:00:00.000Z" }
```

---

## Adding Exercises to the Database

Connect to your database and insert rows:

```bash
psql -U postgres -d fitness_app
```

```sql
INSERT INTO exercises (muscle_group, exercise_name, description, difficulty, equipment)
VALUES
  ('chest', 'Incline Dumbbell Press',
   'Set a bench to 30-45°. Press dumbbells from shoulder height to full extension.',
   'intermediate', 'dumbbell'),

  ('chest', 'Cable Fly',
   'Stand between two cable machines, pull handles together in a wide arc.',
   'beginner', 'cable');
```

Valid values for `difficulty`: `'beginner'`, `'intermediate'`, `'advanced'`

The muscle_group value **must exactly match** what's in the `MESH_TO_MUSCLE` map
in `MuscleModel.jsx` (case-insensitive — the API lowercases it automatically).

---

## Mapping 3D Mesh Names to Muscle Groups

This is the most important customization step after adding your model.

### How to find your mesh names

**Option A — Browser (easiest):**
1. Go to https://gltf.report/
2. Drag and drop your `.glb` file
3. In the "Scene" panel on the left, expand the hierarchy
4. Note the exact name of each mesh (e.g. `"Pectoralis_Major_L"`)

**Option B — Blender:**
1. File → Import → glTF 2.0 → select your file
2. In the Outliner panel (top-right), expand the imported object
3. The mesh names are listed there

**Option C — Three.js console dump (in-app):**
Temporarily add this to `MuscleModel.jsx` inside `MuscleScene`:
```js
scene.traverse((child) => {
  if (child.isMesh) console.log('Mesh name:', child.name);
});
```

### Update the map

Open `client/src/components/MuscleModel.jsx` and find `MESH_TO_MUSCLE` (~line 50):

```js
const MESH_TO_MUSCLE = {
  // Replace these example keys with YOUR model's actual mesh names:
  'YourChestMeshName':     'chest',
  'YourBackMeshName':      'back',
  'YourBicepLeftMeshName': 'biceps',
  // ... etc
};
```

The **key** = exact mesh name from your 3D file  
The **value** = `muscle_group` string stored in your PostgreSQL database

---

## Customization Guide

### Colors & Fonts

All design tokens are in `client/src/styles/global.css`.
Change `--color-accent` to any color to reskin the entire app:

```css
:root {
  --color-accent: #e8ff47;   /* ← change this */
}
```

### Muscle highlight colors

In the same file:
```css
--color-muscle-hover:  rgba(232, 255, 71, 0.25);
--color-muscle-active: rgba(232, 255, 71, 0.55);
```

### Default muscle material color

In `MuscleModel.jsx`:
```js
const COLOR_DEFAULT  = new THREE.Color('#c0392b');  // resting — dark red
const COLOR_HOVER    = new THREE.Color('#e8ff47');  // hover — lime
const COLOR_SELECTED = new THREE.Color('#f5c518');  // selected — gold
```

### Camera settings

Also in `MuscleModel.jsx`, find the `<Canvas>` component:
```jsx
<Canvas camera={{ position: [0, 0.5, 3.5], fov: 45 }}>
```
- `position: [x, y, z]` — initial camera position
- `fov` — field of view in degrees (lower = more zoomed in)

---

## Troubleshooting

### "PostgreSQL connection error"
- Confirm PostgreSQL is running: `pg_isready`
- Double-check credentials in `server/.env`
- On macOS with Homebrew: `brew services restart postgresql@16`

### "Failed to fetch exercises" in the browser
- Make sure the Express server is running on port 3001
- Check the browser Network tab for the actual HTTP error
- Confirm `vite.config.js` proxy points to `http://localhost:3001`

### 3D model not loading / blank canvas
- Confirm the file exists at `client/public/models/human_muscles.glb`
- Check the browser console for a 404 error on the model URL
- The placeholder body will render automatically — use it to develop UI first

### Mesh clicks not triggering exercises
- The mesh name must be in `MESH_TO_MUSCLE` in `MuscleModel.jsx`
- Console-dump mesh names (see above) to verify exact spelling
- The muscle_group value must exist in the `exercises` table

### Port conflicts
- API default: `3001` — change in `server/.env` (`PORT=3002`)
- Vite default: `5173` — change in `client/vite.config.js`
- Remember to update the proxy target in `vite.config.js` if you change the API port

---

*Built with ❤️ — Atlas · Mobile-first web app → App Store & Google Play*
