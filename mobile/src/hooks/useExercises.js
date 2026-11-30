// mobile/src/hooks/useExercises.js
// ─────────────────────────────────────────────────────────────
// Loading / error state for one muscle group's exercises, ported line for line from
// client/src/hooks/useExercises.js. Used by the Home exercise panel (step 10).
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useState } from 'react';
import { fetchExercisesByMuscle } from '../api/exercises';

export function useExercises(muscle) {
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);

  const load = useCallback(async (m) => {
    if (!m) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchExercisesByMuscle(m);
      setExercises(data);
    } catch (err) {
      setError(err.message);
      setExercises([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(muscle);
  }, [muscle, load]);

  return { exercises, loading, error, reload: () => load(muscle) };
}
