// mobile/src/api/routines.js
// ─────────────────────────────────────────────────────────────
// Fetch wrappers for the /api/routines endpoints, ported from client/src/api/routines.js
// (plan section 5, #18-#32). Every call goes through apiFetch, which attaches the token and
// refreshes it on a 401. Each returns the raw Response, as on the web.
// ─────────────────────────────────────────────────────────────
import { apiFetch } from '../lib/apiClient';

const BASE = '/api/routines';

// ── Workouts ─────────────────────────────────────────────────

export async function fetchRoutines() {
  return apiFetch(BASE);
}

export async function createRoutine(name, description = null) {
  return apiFetch(BASE, {
    method: 'POST',
    body:   JSON.stringify({ name, description }),
  });
}

export async function fetchRoutine(id) {
  return apiFetch(`${BASE}/${id}`);
}

export async function updateRoutine(id, fields) {
  return apiFetch(`${BASE}/${id}`, {
    method: 'PUT',
    body:   JSON.stringify(fields),
  });
}

export async function deleteRoutine(id) {
  return apiFetch(`${BASE}/${id}`, { method: 'DELETE' });
}

export async function duplicateRoutine(id) {
  return apiFetch(`${BASE}/${id}/duplicate`, { method: 'POST', body: '{}' });
}

// ── Templates ────────────────────────────────────────────────

export async function fetchTemplates() {
  return apiFetch(`${BASE}/templates`);
}

export async function createFromTemplate(tplId) {
  return apiFetch(`${BASE}/from-template/${tplId}`, { method: 'POST', body: '{}' });
}

// ── Items ────────────────────────────────────────────────────

export async function addItem(workoutId, exerciseId, defaults = {}) {
  return apiFetch(`${BASE}/${workoutId}/items`, {
    method: 'POST',
    body:   JSON.stringify({ exercise_id: exerciseId, ...defaults }),
  });
}

export async function updateItem(workoutId, itemId, fields) {
  return apiFetch(`${BASE}/${workoutId}/items/${itemId}`, {
    method: 'PUT',
    body:   JSON.stringify(fields),
  });
}

export async function deleteItem(workoutId, itemId) {
  return apiFetch(`${BASE}/${workoutId}/items/${itemId}`, { method: 'DELETE' });
}

export async function reorderItems(workoutId, orderedIds) {
  return apiFetch(`${BASE}/${workoutId}/items/reorder`, {
    method: 'PATCH',
    body:   JSON.stringify({ orderedIds }),
  });
}

// ── Superset groups ───────────────────────────────────────────

export async function createSupersetGroup(workoutId, rest_secs = 60) {
  return apiFetch(`${BASE}/${workoutId}/supersets`, {
    method: 'POST',
    body:   JSON.stringify({ rest_secs }),
  });
}

export async function updateSupersetGroup(workoutId, groupId, rest_secs) {
  return apiFetch(`${BASE}/${workoutId}/supersets/${groupId}`, {
    method: 'PUT',
    body:   JSON.stringify({ rest_secs }),
  });
}

export async function deleteSupersetGroup(workoutId, groupId) {
  return apiFetch(`${BASE}/${workoutId}/supersets/${groupId}`, { method: 'DELETE' });
}
