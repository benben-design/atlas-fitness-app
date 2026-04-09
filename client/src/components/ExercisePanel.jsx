// client/src/components/ExercisePanel.jsx
import { useState, useEffect } from 'react';
import styles from './ExercisePanel.module.css';
import MusclePreview from './MusclePreview';
import { useWorkout } from '../hooks/useWorkout.js';

const DIFFICULTY_BADGE = {
  beginner:     { label: 'Beginner',     color: '#2ecc71' },
  intermediate: { label: 'Intermediate', color: '#f39c12' },
  advanced:     { label: 'Advanced',     color: '#e74c3c' },
};

// Human-readable labels for each subgroup key
const SUBGROUP_LABELS = {
  whole:        'Whole Muscle',
  upper:        'Upper',
  lower:        'Lower',
  lats:         'Lats',
  front:        'Front',
  lateral:      'Lateral',
  rear:         'Rear',
  short_head:   'Short Head',
  long_head:    'Long Head',
  lateral_head: 'Lateral Head',
  gastrocnemius:'Gastrocnemius',
  soleus:       'Soleus',
  flexors:      'Flexors',
  extensors:    'Extensors',
  obliques:     'Obliques',
  outer:        'Outer',
  inner:        'Inner (VMO)',
  middle:       'Middle',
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

function ExerciseCard({ exercise, expandedId, setExpandedId, logSet, isLogging, loggedSets, muscle }) {
  const [reps, setReps]                   = useState('');
  const [weight, setWeight]               = useState('');
  const [showCheck, setShowCheck]         = useState(false);
  const [flashError, setFlashError]       = useState(false);
  const [flashBtnError, setFlashBtnError] = useState(false);

  const isExpanded = expandedId === exercise.id;

  async function handleLog() {
    // 1. Validate reps
    if (!reps || Number(reps) < 1 || Number(reps) > 100) {
      setFlashError(true);
      setTimeout(() => setFlashError(false), 600);
      return;
    }

    // 2. Calculate set number
    const setsForThisExercise = loggedSets.filter(s => s.exercise_id === exercise.id);
    const setNumber = setsForThisExercise.length + 1;

    // 3. Log it
    const { error } = await logSet({
      exercise_id:   exercise.id,
      exercise_name: exercise.exercise_name,
      muscle_group:  muscle,
      set_number:    setNumber,
      reps:          Number(reps),
      weight_kg:     weight ? Number(weight) : null,
    });

    // 4. Handle result
    if (!error) {
      setShowCheck(true);
      setTimeout(() => setShowCheck(false), 800);
      setReps('');
      setWeight('');
    } else {
      setFlashBtnError(true);
      setTimeout(() => setFlashBtnError(false), 600);
    }
  }

  return (
    <article className={styles.card}>
      <div className={styles.cardHeader}>
        <h3 className={styles.exerciseName}>{exercise.exercise_name}</h3>
        <DifficultyBadge level={exercise.difficulty} />
      </div>
      <p className={styles.description}>{exercise.description}</p>
      <div className={styles.meta}>
        <span className={styles.equipment}>🏋️ {exercise.equipment}</span>
      </div>

      {/* ── Log Set toggle ────────────────────────────────────── */}
      <button
        className={styles.logToggleBtn}
        onClick={() => setExpandedId(isExpanded ? null : exercise.id)}
      >
        {isExpanded ? '− Hide' : '+ Log Set'}
      </button>

      {/* ── Inline log form ───────────────────────────────────── */}
      <div className={`${styles.logForm} ${isExpanded ? styles.logFormOpen : ''}`}>
        <div className={styles.logInputRow}>
          <input
            className={`${styles.logInput} ${flashError ? styles.logInputError : ''}`}
            type="number"
            placeholder="Reps"
            min={1}
            max={100}
            value={reps}
            onChange={e => setReps(e.target.value)}
          />
          <input
            className={styles.logInput}
            type="number"
            placeholder="kg (optional)"
            min={0}
            step={0.5}
            value={weight}
            onChange={e => setWeight(e.target.value)}
          />
        </div>
        <button
          className={`${styles.logBtn} ${flashBtnError ? styles.logBtnError : ''}`}
          onClick={handleLog}
          disabled={isLogging}
        >
          {showCheck
            ? <span className={styles.checkMark}>✓</span>
            : isLogging ? 'Saving…' : 'Log'
          }
        </button>
      </div>
    </article>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ExercisePanel
// ─────────────────────────────────────────────────────────────────────────────

export default function ExercisePanel({ muscle, exercises, loading, error, onClose }) {
  const { activeSession, loggedSets, isLogging, logSet, finishSession } = useWorkout();

  const [selectedSubgroup, setSelectedSubgroup] = useState(null);
  const [expandedId, setExpandedId]             = useState(null);
  const isOpen = Boolean(muscle);

  // Reset subgroup selection and expanded card whenever the muscle changes
  useEffect(() => {
    setSelectedSubgroup(null);
    setExpandedId(null);
  }, [muscle]);

  // Derive ordered subgroup list from the loaded exercises
  // 'whole' always goes last so specific parts appear first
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

  return (
    <aside className={`${styles.panel} ${isOpen ? styles.panelOpen : ''}`}>

      {/* ── Header ──────────────────────────────────────────── */}
      <div className={styles.header}>
        <div>
          <p className={styles.subheading}>Exercises for</p>
          <h2 className={styles.muscleTitle}>
            {muscle ? muscle.toUpperCase() : '—'}
          </h2>
          {activeSession && (
            <div className={styles.sessionIndicator}>
              <span className={styles.liveDot} />
              Session active · {loggedSets.length} {loggedSets.length === 1 ? 'set' : 'sets'}
            </div>
          )}
        </div>
        <button className={styles.closeBtn} onClick={onClose} aria-label="Close panel">
          ✕
        </button>
      </div>

      {/* ── Muscle preview ──────────────────────────────────── */}
      <MusclePreview muscle={muscle} selectedSubgroup={selectedSubgroup} />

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

        {!loading && !error && filteredExercises.map((ex) => (
          <ExerciseCard
            key={ex.id}
            exercise={ex}
            expandedId={expandedId}
            setExpandedId={setExpandedId}
            logSet={logSet}
            isLogging={isLogging}
            loggedSets={loggedSets}
            muscle={muscle}
          />
        ))}

        {/* ── Finish Workout ─────────────────────────────────── */}
        {activeSession && (
          <button
            className={styles.finishBtn}
            onClick={finishSession}
            disabled={isLogging}
          >
            {isLogging ? 'Saving…' : 'Finish Workout'}
          </button>
        )}
      </div>
    </aside>
  );
}
