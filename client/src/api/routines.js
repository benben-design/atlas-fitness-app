// client/src/api/routines.js
// ─────────────────────────────────────────────────────────────
// Fetch wrappers for the /api/routines endpoints.
// All calls use authFetch so the JWT is attached automatically.
// ─────────────────────────────────────────────────────────────
import { authFetch } from '../lib/api.js';

const BASE = '/api/routines';

// ── Workouts ─────────────────────────────────────────────────

export async function fetchRoutines() {
  return authFetch(BASE);
}

export async function createRoutine(name, description = null) {
  return authFetch(BASE, {
    method: 'POST',
    body:   JSON.stringify({ name, description }),
  });
}

export async function fetchRoutine(id) {
  return authFetch(`${BASE}/${id}`);
}

export async function updateRoutine(id, fields) {
  return authFetch(`${BASE}/${id}`, {
    method: 'PUT',
    body:   JSON.stringify(fields),
  });
}

export async function deleteRoutine(id) {
  return authFetch(`${BASE}/${id}`, { method: 'DELETE' });
}

export async function duplicateRoutine(id) {
  return authFetch(`${BASE}/${id}/duplicate`, { method: 'POST', body: '{}' });
}

// ── Templates ────────────────────────────────────────────────

export async function fetchTemplates() {
  return authFetch(`${BASE}/templates`);
}

export async function createFromTemplate(tplId) {
  return authFetch(`${BASE}/from-template/${tplId}`, { method: 'POST', body: '{}' });
}

// ── Items ────────────────────────────────────────────────────

export async function addItem(workoutId, exerciseId, defaults = {}) {
  return authFetch(`${BASE}/${workoutId}/items`, {
    method: 'POST',
    body:   JSON.stringify({ exercise_id: exerciseId, ...defaults }),
  });
}

export async function updateItem(workoutId, itemId, fields) {
  return authFetch(`${BASE}/${workoutId}/items/${itemId}`, {
    method: 'PUT',
    body:   JSON.stringify(fields),
  });
}

export async function deleteItem(workoutId, itemId) {
  return authFetch(`${BASE}/${workoutId}/items/${itemId}`, { method: 'DELETE' });
}

export async function reorderItems(workoutId, orderedIds) {
  return authFetch(`${BASE}/${workoutId}/items/reorder`, {
    method: 'PATCH',
    body:   JSON.stringify({ orderedIds }),
  });
}

// ── Superset groups ───────────────────────────────────────────

export async function createSupersetGroup(workoutId, rest_secs = 60) {
  return authFetch(`${BASE}/${workoutId}/supersets`, {
    method: 'POST',
    body:   JSON.stringify({ rest_secs }),
  });
}

export async function updateSupersetGroup(workoutId, groupId, rest_secs) {
  return authFetch(`${BASE}/${workoutId}/supersets/${groupId}`, {
    method: 'PUT',
    body:   JSON.stringify({ rest_secs }),
  });
}

export async function deleteSupersetGroup(workoutId, groupId) {
  return authFetch(`${BASE}/${workoutId}/supersets/${groupId}`, { method: 'DELETE' });
}
