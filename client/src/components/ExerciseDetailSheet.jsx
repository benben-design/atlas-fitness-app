// client/src/components/ExerciseDetailSheet.jsx
// ─────────────────────────────────────────────────────────────
// Shared exercise detail bottom sheet.
// Accepts a full exercise object or a partial routine item.
// If description is missing, fetches full data on mount.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect }    from 'react';
import { createPortal }           from 'react-dom';
import { fetchExercisesByMuscle } from '../api/exercises.js';
import { useDragDismiss }         from '../hooks/useDragDismiss.js';
import styles                     from './ExerciseDetailSheet.module.css';

const DIFFICULTY_COLOR = {
  beginner:     { bg: 'rgba(46,204,113,0.15)',  color: 'var(--color-beginner)' },
  intermediate: { bg: 'rgba(232,255,71,0.15)',  color: 'var(--color-intermediate)' },
  advanced:     { bg: 'rgba(231,76,60,0.15)',   color: 'var(--color-advanced)' },
};

export default function ExerciseDetailSheet({ exercise, onClose }) {
  const exerciseId = exercise.exercise_id ?? exercise.id;
  const isPartial  = exercise.description === undefined;

  const [full,    setFull]    = useState(isPartial ? null : exercise);
  const [loading, setLoading] = useState(isPartial);
  const [visible, setVisible] = useState(false);

  const { elementRef, handleRef, backdropRef } = useDragDismiss({ onClose });

  // Trigger slide-in on the next frame (no FOUC)
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!isPartial) return;
    fetchExercisesByMuscle(exercise.muscle_group)
      .then(list => setFull(list.find(e => e.id === exerciseId) ?? exercise))
      .catch(() => setFull(exercise))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ex   = full ?? exercise;
  const diff = DIFFICULTY_COLOR[ex.difficulty] ?? null;

  return createPortal(
    <>
      <div className={styles.overlay} ref={backdropRef} onClick={onClose} />

      <div className={`${styles.sheet} ${visible ? styles.sheetVisible : ''}`} ref={elementRef}>
        {/* ── Drag zone: handle + header ───────────────────────── */}
        <div className={styles.dragZone} ref={handleRef}>
          <div className={styles.handle} />
          <div className={styles.header}>
            <div className={styles.headerText}>
              <p className={styles.muscle}>
                {ex.muscle_group}{ex.muscle_subgroup ? ` · ${ex.muscle_subgroup}` : ''}
              </p>
              <h2 className={styles.title}>{ex.exercise_name}</h2>
            </div>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        {/* ── Body ─────────────────────────────────────────────── */}
        <div className={styles.body}>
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
    </>,
    document.body
  );
}
