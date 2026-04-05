// client/src/hooks/useExercises.js
// ─────────────────────────────────────────────────────────────
// Custom React hook — encapsulates loading/error state for
// the exercise API so components stay clean.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from 'react';
import { fetchExercisesByMuscle } from '../api/exercises.js';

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
