// mobile/src/api/exercises.js
// ─────────────────────────────────────────────────────────────
// The public exercise endpoints, ported from client/src/api/exercises.js. They need no auth,
// but every call still goes through apiFetch (plan section 5), which only adds a token when
// one is stored. The web's development-only `?t=` cache buster is kept in __DEV__.
// ─────────────────────────────────────────────────────────────
import { apiFetch } from '../lib/apiClient';

const bust = () => (__DEV__ ? `?t=${Date.now()}` : '');

/**
 * Fetch exercises for a specific muscle group.
 * @param {string} muscle - e.g. 'chest', 'biceps'
 * @returns {Promise<Array>} Array of exercise objects
 */
export async function fetchExercisesByMuscle(muscle) {
  const response = await apiFetch(`/api/exercises/${encodeURIComponent(muscle)}${bust()}`);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || `Failed to fetch exercises for "${muscle}"`);
  }
  const json = await response.json();
  return json.data;
}

/**
 * Fetch all exercises (used for a full exercise library view).
 * @returns {Promise<Array>}
 */
export async function fetchAllExercises() {
  const response = await apiFetch('/api/exercises');
  if (!response.ok) throw new Error('Failed to fetch exercises');
  const json = await response.json();
  return json.data;
}

// The exercise picker's own call (ExercisePicker.jsx: authFetch('/api/exercises?t=...') in
// development): the raw Response, read the same way as the routines calls.
export async function fetchExerciseLibrary() {
  return apiFetch(`/api/exercises${bust()}`);
}
