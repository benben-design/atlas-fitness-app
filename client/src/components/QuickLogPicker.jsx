// client/src/components/QuickLogPicker.jsx
// ─────────────────────────────────────────────────────────────
// Full-screen exercise browser for Quick Workout mode.
// Same layout as ExercisePicker (reuses its CSS module).
// Calling onPick(exercise) adds the exercise to the workout
// page as a block — set logging happens there, not here.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from 'react';
import { authFetch } from '../lib/api.js';
import styles        from './ExercisePicker.module.css';

const MUSCLE_ORDER = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'forearms', 'traps',
];

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Props:
//   pickedIds  — Set of exercise ids already added (to show ✓ state)
//   onPick(exercise) — called when user taps ADD
//   onClose    — called when user taps Done / ✕
export default function QuickLogPicker({ pickedIds = new Set(), onPick, onClose }) {
  const [allExercises, setAllExercises] = useState([]);
  const [query,        setQuery]        = useState('');
  const [muscle,       setMuscle]       = useState('all');
  const [loading,      setLoading]      = useState(true);
  const [loadError,    setLoadError]    = useState(false);
  const [flashSet,     setFlashSet]     = useState(new Set());

  const searchRef = useRef(null);

  useEffect(() => {
    authFetch('/api/exercises')
      .then(r => r.json())
      .then(json => { if (json.success) setAllExercises(json.data); else setLoadError(true); })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
    setTimeout(() => searchRef.current?.focus(), 100);
  }, []);

  const muscleGroups = [
    'all',
    ...MUSCLE_ORDER.filter(m => allExercises.some(e => e.muscle_group === m)),
  ];

  const filtered = allExercises.filter(ex => {
    const matchesMuscle = muscle === 'all' || ex.muscle_group === muscle;
    const matchesQuery  = !query || ex.exercise_name.toLowerCase().includes(query.toLowerCase());
    return matchesMuscle && matchesQuery;
  });

  function handlePick(ex) {
    onPick(ex);
    setFlashSet(prev => new Set([...prev, ex.id]));
    setTimeout(() => setFlashSet(prev => { const n = new Set(prev); n.delete(ex.id); return n; }), 1500);
  }

  const picked = pickedIds;

  return (
    <div className={styles.overlay}>

      {/* ── Top bar ───────────────────────────────────────── */}
      <div className={styles.topBar}>
        <button className={styles.closeBtn} onClick={onClose}>✕</button>
        <h2 className={styles.title}>Add Exercise</h2>
        <button className={`${styles.doneBtn} ${styles.doneBtnActive}`} onClick={onClose}>
          Done
        </button>
      </div>

      {/* ── Search ────────────────────────────────────────── */}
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

      {/* ── Muscle filter chips ───────────────────────────── */}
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

      {/* ── Exercise list ─────────────────────────────────── */}
      <div className={styles.list}>
        {loading && <div className={styles.loadingState}><div className={styles.spinner} /></div>}
        {!loading && loadError && <p className={styles.emptyState}>Could not load exercises — please refresh</p>}
        {!loading && !loadError && filtered.length === 0 && <p className={styles.emptyState}>No exercises match your search</p>}

        {!loading && !loadError && filtered.map(ex => {
          const isAdded   = picked.has(ex.id);
          const flashing  = flashSet.has(ex.id);

          return (
            <div key={ex.id} className={styles.row}>
              <div className={styles.rowInfo}>
                <span className={styles.rowName}>{ex.exercise_name}</span>
                <span className={styles.rowMuscle}>{ex.muscle_group}</span>
              </div>

              {isAdded || flashing ? (
                <div className={styles.addedBtn}>✓</div>
              ) : (
                <button className={styles.addBtn} onClick={() => handlePick(ex)}>
                  +
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
