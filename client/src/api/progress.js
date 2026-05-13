// client/src/api/progress.js
import { authFetch } from '../lib/api.js';

export const fetchStats           = ()           => authFetch('/api/progress/stats');
export const fetchLoggedExercises = ()           => authFetch('/api/progress/logged-exercises');
export const fetchStrength        = (id)         => authFetch(`/api/progress/strength/${id}`);
export const fetchGoals           = ()           => authFetch('/api/progress/goals');
export const updateWeeklyGoal     = (spw)        => authFetch('/api/progress/goals/weekly', {
  method: 'PUT',
  body: JSON.stringify({ sessions_per_week: spw }),
});
export const updateExerciseTarget = (id, weight) => authFetch(`/api/progress/targets/${id}`, {
  method: 'PUT',
  body: JSON.stringify({ target_weight_kg: weight }),
});
export const deleteExerciseTarget = (id)         => authFetch(`/api/progress/targets/${id}`, {
  method: 'DELETE',
});
export const fetchVolume          = ()           => authFetch('/api/progress/volume');
export const fetchHeatmap         = ()           => authFetch('/api/progress/heatmap');
