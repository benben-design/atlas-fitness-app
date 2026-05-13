// client/src/api/exercises.js
// ─────────────────────────────────────────────────────────────
// Thin fetch wrappers around the Express REST API.
// All components import from here — keeps API calls in one place.
// ─────────────────────────────────────────────────────────────

const BASE_URL = import.meta.env.DEV ? '/api' : `${import.meta.env.VITE_API_URL}/api`;

/**
 * Fetch exercises for a specific muscle group.
 * @param {string} muscle - e.g. 'chest', 'biceps'
 * @returns {Promise<Array>} Array of exercise objects
 */
export async function fetchExercisesByMuscle(muscle) {
  const url = import.meta.env.DEV
    ? `${BASE_URL}/exercises/${encodeURIComponent(muscle)}?t=${Date.now()}`
    : `${BASE_URL}/exercises/${encodeURIComponent(muscle)}`;
  const response = await fetch(url);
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
  const response = await fetch(`${BASE_URL}/exercises`);
  if (!response.ok) throw new Error('Failed to fetch exercises');
  const json = await response.json();
  return json.data;
}
