// client/src/hooks/useRoutines.js
// ─────────────────────────────────────────────────────────────
// Manages the user's saved workout routines list.
// Used by MyWorkoutsPage and AddToWorkoutSheet.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from 'react';
import {
  fetchRoutines,
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  createFromTemplate,
} from '../api/routines.js';

export function useRoutines() {
  const [routines, setRoutines] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetchRoutines();
      const json = await res.json();
      if (json.success) setRoutines(json.data);
      else setError('Could not load workouts');
    } catch {
      setError('Could not load workouts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── create ────────────────────────────────────────────────

  async function create(name, description) {
    const res  = await createRoutine(name, description);
    const json = await res.json();
    if (json.success) {
      setRoutines(prev => [json.data, ...prev]);
      return { data: json.data, error: null };
    }
    return { data: null, error: json.error ?? 'Failed to create workout' };
  }

  // ── remove ────────────────────────────────────────────────

  async function remove(id) {
    const res  = await deleteRoutine(id);
    const json = await res.json();
    if (json.success) {
      setRoutines(prev => prev.filter(r => r.id !== id));
      return { error: null };
    }
    return { error: json.error ?? 'Failed to delete workout' };
  }

  // ── duplicate ─────────────────────────────────────────────

  async function duplicate(id) {
    const res  = await duplicateRoutine(id);
    const json = await res.json();
    if (json.success) {
      setRoutines(prev => [json.data, ...prev]);
      return { data: json.data, error: null };
    }
    return { data: null, error: json.error ?? 'Failed to duplicate workout' };
  }

  // ── createFromTemplate ────────────────────────────────────

  async function fromTemplate(tplId) {
    const res  = await createFromTemplate(tplId);
    const json = await res.json();
    if (json.success) {
      setRoutines(prev => [json.data, ...prev]);
      return { data: json.data, error: null };
    }
    return { data: null, error: json.error ?? 'Failed to create from template' };
  }

  return {
    routines,
    loading,
    error,
    reload:       load,
    create,
    remove,
    duplicate,
    fromTemplate,
  };
}
