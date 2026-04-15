// client/src/components/ExercisePicker.jsx
// ─────────────────────────────────────────────────────────────
// Full-screen overlay for adding exercises to a saved workout
// from the WorkoutDetailPage. Fetches all exercises, provides
// search, and adds the selected exercise via the routines API.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from 'react';
import { authFetch }                   from '../lib/api.js';
import { addItem, deleteItem }         from '../api/routines.js';
import styles                          from './ExercisePicker.module.css';

const MUSCLE_ORDER = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'forearms', 'traps',
];

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const DIFFICULTY_COLOR = {
  beginner:     { bg: 'rgba(46,204,113,0.15)', color: '#2ecc71' },
  intermediate: { bg: 'rgba(232,255,71,0.15)', color: '#e8ff47' },
  advanced:     { bg: 'rgba(231,76,60,0.15)',  color: '#e74c3c' },
};

function ExerciseDetail({ ex, onClose }) {
  const diff = DIFFICULTY_COLOR[ex.difficulty] ?? { bg: 'rgba(255,255,255,0.1)', color: '#fff' };
  return (
    <div className={styles.detailBackdrop} onClick={onClose}>
      <div className={styles.detailSheet} onClick={e => e.stopPropagation()}>
        <button className={styles.detailClose} onClick={onClose}>✕</button>

        <p className={styles.detailMuscle}>
          {ex.muscle_group}{ex.muscle_subgroup ? ` · ${ex.muscle_subgroup}` : ''}
        </p>
        <h3 className={styles.detailName}>{ex.exercise_name}</h3>

        <div className={styles.detailBadges}>
          <span className={styles.badge} style={{ background: diff.bg, color: diff.color }}>
            {ex.difficulty}
          </span>
          {ex.equipment && (
            <span className={styles.badge}>
              {ex.equipment}
            </span>
          )}
        </div>

        {ex.description && (
          <p className={styles.detailDesc}>{ex.description}</p>
        )}
      </div>
    </div>
  );
}

export default function ExercisePicker({ workoutId, onAdd, onRemove, onClose }) {
  const [allExercises, setAllExercises] = useState([]);
  const [query,        setQuery]        = useState('');
  const [muscle,       setMuscle]       = useState('all');
  const [loading,      setLoading]      = useState(true);
  const [adding,       setAdding]       = useState(null); // exercise id being added
  const [removing,     setRemoving]     = useState(null); // exercise id being removed
  const [added,        setAdded]        = useState(new Map()); // exerciseId → itemId
  const [detailEx,     setDetailEx]     = useState(null); // exercise to show details for
  const [showConfirm,  setShowConfirm]  = useState(false); // X-with-changes confirmation
  const hasChanges = added.size > 0;
  const searchRef = useRef(null);

  function handleClose() {
    if (hasChanges) { setShowConfirm(true); return; }
    onClose();
  }

  useEffect(() => {
    authFetch('/api/exercises')
      .then(r => r.json())
      .then(json => { if (json.success) setAllExercises(json.data); })
      .catch(() => {})
      .finally(() => setLoading(false));

    // Auto-focus search on open
    setTimeout(() => searchRef.current?.focus(), 100);
  }, []);

  // Derive muscle group list from loaded exercises
  const muscleGroups = [
    'all',
    ...MUSCLE_ORDER.filter(m => allExercises.some(e => e.muscle_group === m)),
  ];

  // Filter by query + selected muscle
  const filtered = allExercises.filter(ex => {
    const matchesMuscle = muscle === 'all' || ex.muscle_group === muscle;
    const matchesQuery  = !query || ex.exercise_name.toLowerCase().includes(query.toLowerCase());
    return matchesMuscle && matchesQuery;
  });

  async function handleAdd(exercise) {
    if (adding || added.has(exercise.id)) return;
    setAdding(exercise.id);
    const res  = await addItem(workoutId, exercise.id);
    const json = await res.json();
    setAdding(null);
    if (json.success) {
      setAdded(prev => new Map([...prev, [exercise.id, json.data.id]]));
      onAdd(json.data);
    }
  }

  async function handleRemove(exercise) {
    const itemId = added.get(exercise.id);
    if (!itemId || removing) return;
    setRemoving(exercise.id);
    const res  = await deleteItem(workoutId, itemId);
    const json = await res.json();
    setRemoving(null);
    if (json.success) {
      setAdded(prev => { const m = new Map(prev); m.delete(exercise.id); return m; });
      onRemove?.(itemId);
    }
  }

  // ── Confirm discard sheet ──────────────────────────────────
  function ConfirmDiscard() {
    return (
      <div className={styles.detailBackdrop} onClick={() => setShowConfirm(false)}>
        <div className={styles.detailSheet} onClick={e => e.stopPropagation()}>
          <p className={styles.detailMuscle}>Unsaved changes</p>
          <h3 className={styles.detailName}>Leave without finishing?</h3>
          <p className={styles.detailDesc}>
            You added {added.size} exercise{added.size !== 1 ? 's' : ''} to this workout.
            Your changes are already saved — this will just close the picker.
          </p>
          <div className={styles.confirmActions}>
            <button className={styles.confirmLeave} onClick={onClose}>Leave</button>
            <button className={styles.confirmStay}  onClick={() => setShowConfirm(false)}>Keep adding</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.overlay}>
      {detailEx && <ExerciseDetail ex={detailEx} onClose={() => setDetailEx(null)} />}
      {showConfirm && <ConfirmDiscard />}

      {/* ── Top bar ─────────────────────────────────────── */}
      <div className={styles.topBar}>
        <button className={styles.closeBtn} onClick={handleClose}>✕</button>
        <h2 className={styles.title}>Add Exercise</h2>
        <button
          className={`${styles.doneBtn} ${hasChanges ? styles.doneBtnActive : ''}`}
          onClick={onClose}
        >
          Done
        </button>
      </div>

      {/* ── Search ──────────────────────────────────────── */}
      <div className={styles.searchWrap}>
        <input
          ref={searchRef}
          className={styles.search}
          type="text"
          placeholder="Search exercises…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        {query && (
          <button className={styles.clearSearch} onClick={() => setQuery('')}>✕</button>
        )}
      </div>

      {/* ── Muscle filter chips ──────────────────────────── */}
      <div className={styles.chips}>
        {muscleGroups.map(m => (
          <button
            key={m}
            className={`${styles.chip} ${muscle === m ? styles.chipActive : ''}`}
            onClick={() => setMuscle(m)}
          >
            {m === 'all' ? 'All' : capitalize(m)}
          </button>
        ))}
      </div>

      {/* ── Exercise list ────────────────────────────────── */}
      <div className={styles.list}>
        {loading && (
          <div className={styles.loadingState}>
            <div className={styles.spinner} />
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <p className={styles.emptyState}>No exercises match your search</p>
        )}

        {!loading && filtered.map(ex => {
          const isAdded   = added.has(ex.id);
          const isAdding  = adding === ex.id;
          const isRemoving = removing === ex.id;

          return (
            <div key={ex.id} className={styles.row}>
              <div className={styles.rowInfo}>
                <span className={styles.rowName}>{ex.exercise_name}</span>
                <span className={styles.rowMuscle}>{ex.muscle_group}</span>
              </div>
              <button
                className={styles.dotsBtn}
                onClick={() => setDetailEx(ex)}
                title="Exercise details"
              >
                ⓘ
              </button>
              {isAdded ? (
                <button
                  className={styles.removeBtn}
                  onClick={() => handleRemove(ex)}
                  disabled={isRemoving}
                  title="Remove"
                >
                  {isRemoving ? '…' : '−'}
                </button>
              ) : (
                <button
                  className={styles.addBtn}
                  onClick={() => handleAdd(ex)}
                  disabled={isAdding}
                >
                  {isAdding ? '…' : '+'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
