// client/src/components/ExerciseDetailSheet.jsx
// ─────────────────────────────────────────────────────────────
// Shared exercise detail modal (slide-up sheet).
// Accepts a full exercise object or a partial routine item.
// If description is missing, fetches full data on mount.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect }        from 'react';
import { fetchExercisesByMuscle }     from '../api/exercises.js';
import styles                         from './ExerciseDetailSheet.module.css';

const DIFFICULTY_COLOR = {
  beginner:     { bg: 'rgba(46,204,113,0.15)',  color: 'var(--color-beginner)' },
  intermediate: { bg: 'rgba(232,255,71,0.15)',  color: 'var(--color-intermediate)' },
  advanced:     { bg: 'rgba(231,76,60,0.15)',   color: 'var(--color-advanced)' },
};

// exercise: may be a full exercise row (has description/difficulty)
//           or a partial routine item (has exercise_id, muscle_group, equipment but no description)
export default function ExerciseDetailSheet({ exercise, onClose }) {
  const exerciseId = exercise.exercise_id ?? exercise.id;
  const isPartial  = exercise.description === undefined;

  const [full,    setFull]    = useState(isPartial ? null : exercise);
  const [loading, setLoading] = useState(isPartial);

  useEffect(() => {
    if (!isPartial) return;
    fetchExercisesByMuscle(exercise.muscle_group)
      .then(list => setFull(list.find(e => e.id === exerciseId) ?? exercise))
      .catch(() => setFull(exercise))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ex   = full ?? exercise;
  const diff = DIFFICULTY_COLOR[ex.difficulty] ?? null;

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.sheet} onClick={e => e.stopPropagation()}>
        <button className={styles.closeBtn} onClick={onClose}>✕</button>

        <p className={styles.muscle}>
          {ex.muscle_group}{ex.muscle_subgroup ? ` · ${ex.muscle_subgroup}` : ''}
        </p>
        <h3 className={styles.name}>{ex.exercise_name}</h3>

        {loading ? (
          <div className={styles.loadingWrap}><div className={styles.spinner} /></div>
        ) : (
          <>
            <div className={styles.badges}>
              {ex.difficulty && diff && (
                <span className={styles.badge} style={{ background: diff.bg, color: diff.color }}>
                  {ex.difficulty}
                </span>
              )}
              {ex.equipment && (
                <span className={styles.badge}>{ex.equipment}</span>
              )}
            </div>
            {ex.description && (
              <p className={styles.desc}>{ex.description}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
