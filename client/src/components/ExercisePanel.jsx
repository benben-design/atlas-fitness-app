// client/src/components/ExercisePanel.jsx
import { useState, useEffect, lazy, Suspense } from 'react';
import { createPortal }        from 'react-dom';
import { Info, Plus }          from 'lucide-react';
import styles                  from './ExercisePanel.module.css';
// Lazy — pulls in Three.js; deferred so it's not in the initial bundle.
const MusclePreview = lazy(() => import('./MusclePreview'));
import AddToWorkoutSheet       from './AddToWorkoutSheet.jsx';
import ExerciseDetailSheet     from './ExerciseDetailSheet.jsx';
import { useDragDismiss }      from '../hooks/useDragDismiss.js';

const DIFFICULTY_BADGE = {
  beginner:     { label: 'Beginner',     color: 'var(--color-beginner)' },
  intermediate: { label: 'Intermediate', color: 'var(--color-intermediate)' },
  advanced:     { label: 'Advanced',     color: 'var(--color-advanced)' },
};

const SUBGROUP_LABELS = {
  whole:         'Whole Muscle',
  upper:         'Upper',
  lower:         'Lower',
  lats:          'Lats',
  front:         'Front',
  lateral:       'Lateral',
  rear:          'Rear',
  short_head:    'Short Head',
  long_head:     'Long Head',
  lateral_head:  'Lateral Head',
  gastrocnemius: 'Gastrocnemius',
  soleus:        'Soleus',
  flexors:       'Flexors',
  extensors:     'Extensors',
  obliques:      'Obliques',
  outer:         'Outer',
  inner:         'Inner (VMO)',
  middle:        'Middle',
};

function formatSubgroup(key) {
  return SUBGROUP_LABELS[key]
    || key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function DifficultyBadge({ level }) {
  const badge = DIFFICULTY_BADGE[level] || DIFFICULTY_BADGE.intermediate;
  return (
    <span className={styles.badge} style={{ '--badge-color': badge.color }}>
      {badge.label}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ExerciseCard
// ─────────────────────────────────────────────────────────────────────────────

function ExerciseCard({ exercise, onAddToWorkout, onShowDetail }) {
  return (
    <article className={styles.card}>
      <div className={styles.cardHeader}>
        <div className={styles.nameRow}>
          <h3 className={styles.exerciseName}>{exercise.exercise_name}</h3>
          <button
            className={styles.infoBtn}
            onClick={() => onShowDetail(exercise)}
            aria-label="Exercise details"
            title="View details"
          ><Info size={20} strokeWidth={2} /></button>
        </div>
        <div className={styles.cardHeaderRight}>
          <DifficultyBadge level={exercise.difficulty} />
          <button
            className={styles.addToWorkoutBtn}
            onClick={() => onAddToWorkout(exercise)}
            aria-label="Add to workout"
            title="Add to workout"
          ><Plus size={16} strokeWidth={2.5} /></button>
        </div>
      </div>
      <p className={styles.description}>{exercise.description}</p>
      <div className={styles.meta}>
        <span className={styles.equipment}>🏋️ {exercise.equipment}</span>
      </div>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ExercisePanel
// ─────────────────────────────────────────────────────────────────────────────

export default function ExercisePanel({ muscle, exercises, loading, error, onClose }) {
  const [selectedSubgroup, setSelectedSubgroup] = useState(null);
  const [sheetExercise,    setSheetExercise]    = useState(null);
  const [detailEx,         setDetailEx]         = useState(null);
  const isOpen = Boolean(muscle);

  const { elementRef: panelRef, handleRef: headerRef } = useDragDismiss({ onClose, threshold: 150 });

  useEffect(() => {
    setSelectedSubgroup(null);
    if (muscle && panelRef.current) {
      panelRef.current.style.transform = '';
    }
  }, [muscle]); // eslint-disable-line react-hooks/exhaustive-deps

  const subgroups = [...new Set(
    exercises.map(e => e.muscle_subgroup).filter(Boolean)
  )].sort((a, b) => {
    if (a === 'whole') return 1;
    if (b === 'whole') return -1;
    return a.localeCompare(b);
  });

  const hasSubgroups = subgroups.length > 1;

  const filteredExercises = selectedSubgroup
    ? exercises.filter(e => e.muscle_subgroup === selectedSubgroup)
    : exercises;

  return createPortal(
    <aside
      ref={panelRef}
      className={`${styles.panel} ${isOpen ? styles.panelOpen : ''}`}
    >

      {/* ── Header ──────────────────────────────────────────── */}
      <div ref={headerRef} className={styles.header}>
        <div className={styles.dragPill} />
        <div>
          <p className={styles.subheading}>Exercises for</p>
          <h2 className={styles.muscleTitle}>
            {muscle ? muscle.toUpperCase() : '—'}
          </h2>
        </div>
        <button className={styles.closeBtn} onClick={onClose} aria-label="Close panel">
          ✕
        </button>
      </div>

      {/* ── Muscle preview ──────────────────────────────────── */}
      <Suspense fallback={null}>
        <MusclePreview muscle={muscle} selectedSubgroup={selectedSubgroup} />
      </Suspense>

      {/* ── Subgroup tabs ────────────────────────────────────── */}
      {!loading && !error && hasSubgroups && (
        <div className={styles.subgroupBar}>
          <button
            className={`${styles.subgroupBtn} ${selectedSubgroup === null ? styles.subgroupActive : ''}`}
            onClick={() => setSelectedSubgroup(null)}
          >
            All
          </button>
          {subgroups.map(sg => (
            <button
              key={sg}
              className={`${styles.subgroupBtn} ${selectedSubgroup === sg ? styles.subgroupActive : ''}`}
              onClick={() => setSelectedSubgroup(sg)}
            >
              {formatSubgroup(sg)}
            </button>
          ))}
        </div>
      )}

      {/* ── Content ─────────────────────────────────────────── */}
      <div className={styles.content}>
        {loading && (
          <div className={styles.state}>
            <div className={styles.spinner} />
            <p>Loading exercises…</p>
          </div>
        )}

        {error && !loading && (
          <div className={`${styles.state} ${styles.stateError}`}>
            <span className={styles.stateIcon}>⚠</span>
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && filteredExercises.length === 0 && muscle && (
          <div className={styles.state}>
            <span className={styles.stateIcon}>🤷</span>
            <p>No exercises found for <strong>{selectedSubgroup ? formatSubgroup(selectedSubgroup) : muscle}</strong>.</p>
          </div>
        )}

        {!loading && !error && filteredExercises.map(ex => (
          <ExerciseCard
            key={ex.id}
            exercise={ex}
            onAddToWorkout={setSheetExercise}
            onShowDetail={setDetailEx}
          />
        ))}
      </div>

      {/* ── Add to Workout sheet ────────────────────────────── */}
      {sheetExercise && (
        <AddToWorkoutSheet
          exercise={sheetExercise}
          onClose={() => setSheetExercise(null)}
        />
      )}

      {/* ── Exercise detail sheet ────────────────────────────── */}
      {detailEx && (
        <ExerciseDetailSheet
          exercise={detailEx}
          onClose={() => setDetailEx(null)}
        />
      )}
    </aside>,
    document.body
  );
}
