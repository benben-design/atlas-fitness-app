// client/src/components/ExercisePicker.jsx
// ─────────────────────────────────────────────────────────────
// Full-screen overlay for adding exercises to a saved workout
// from the WorkoutDetailPage. Fetches all exercises, provides
// search, and adds the selected exercise via the routines API.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from 'react';
import { authFetch }                   from '../lib/api.js';
import { addItem }                     from '../api/routines.js';
import styles                          from './ExercisePicker.module.css';

const MUSCLE_ORDER = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'forearms', 'traps',
];

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function ExercisePicker({ workoutId, onAdd, onClose }) {
  const [allExercises, setAllExercises] = useState([]);
  const [query,        setQuery]        = useState('');
  const [muscle,       setMuscle]       = useState('all');
  const [loading,      setLoading]      = useState(true);
  const [adding,       setAdding]       = useState(null); // exercise id being added
  const [added,        setAdded]        = useState(new Set()); // ids already added this session
  const searchRef = useRef(null);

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
      setAdded(prev => new Set([...prev, exercise.id]));
      onAdd(json.data);
    }
  }

  return (
    <div className={styles.overlay}>

      {/* ── Top bar ─────────────────────────────────────── */}
      <div className={styles.topBar}>
        <button className={styles.closeBtn} onClick={onClose}>✕</button>
        <h2 className={styles.title}>Add Exercise</h2>
        <div style={{ width: 34 }} />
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

          return (
            <div key={ex.id} className={styles.row}>
              <div className={styles.rowInfo}>
                <span className={styles.rowName}>{ex.exercise_name}</span>
                <span className={styles.rowMuscle}>{ex.muscle_group}</span>
              </div>
              <button
                className={`${styles.addBtn} ${isAdded ? styles.addBtnDone : ''}`}
                onClick={() => handleAdd(ex)}
                disabled={isAdding || isAdded}
              >
                {isAdding ? '…' : isAdded ? '✓' : '+'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
