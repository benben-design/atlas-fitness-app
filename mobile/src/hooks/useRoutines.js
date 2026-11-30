// mobile/src/hooks/useRoutines.js
// ─────────────────────────────────────────────────────────────
// The user's saved workout routines list, ported line for line from
// client/src/hooks/useRoutines.js. Used by My Workouts (and later the add-to-workout and
// start-workout sheets). Loads once on mount. create / remove / duplicate / fromTemplate
// throw on a network error, as on the web (the callers decide; see MyWorkoutsScreen).
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useState } from 'react';
import {
  createFromTemplate,
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  fetchRoutines,
} from '../api/routines';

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

  // Silent reload, RN only: no skeleton, and a failure keeps the list on screen. My Workouts
  // calls it when the routine detail closes (the web never reloads, so a routine's name and
  // exercise count stay stale until the page remounts; see KNOWN_BUGS.md).
  const refresh = useCallback(async () => {
    try {
      const res  = await fetchRoutines();
      const json = await res.json();
      if (json.success) setRoutines(json.data);
    } catch {
      // keep what is shown
    }
  }, []);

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
    refresh,
    create,
    remove,
    duplicate,
    fromTemplate,
  };
}
