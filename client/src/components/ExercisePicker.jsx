// client/src/components/ExercisePicker.jsx
// ─────────────────────────────────────────────────────────────
// Full-screen overlay for adding exercises to a saved workout.
// Two modes:
//   Normal mode  — tap + / − to add or remove individual exercises
//   Superset mode — tap exercises to select 2+, then "Add Superset"
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from 'react';
import { authFetch }                   from '../lib/api.js';
import { addItem, deleteItem }         from '../api/routines.js';
import SupersetConfigSheet             from './SupersetConfigSheet.jsx';
import ExerciseConfigSheet             from './ExerciseConfigSheet.jsx';
import styles                          from './ExercisePicker.module.css';

const MUSCLE_ORDER = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'forearms', 'traps',
];

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const DIFFICULTY_COLOR = {
  beginner:     { bg: 'rgba(46,204,113,0.15)',  color: 'var(--color-beginner)' },
  intermediate: { bg: 'rgba(232,255,71,0.15)',  color: 'var(--color-intermediate)' },
  advanced:     { bg: 'rgba(231,76,60,0.15)',   color: 'var(--color-advanced)' },
};

// ── Exercise detail sheet ──────────────────────────────────────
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
            <span className={styles.badge}>{ex.equipment}</span>
          )}
        </div>

        {ex.description && (
          <p className={styles.detailDesc}>{ex.description}</p>
        )}
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────
export default function ExercisePicker({ workoutId, onAdd, onRemove, onAddSuperset, onClose }) {
  const [allExercises, setAllExercises] = useState([]);
  const [query,        setQuery]        = useState('');
  const [muscle,       setMuscle]       = useState('all');
  const [loading,      setLoading]      = useState(true);
  const [loadError,    setLoadError]    = useState(false);

  // Normal mode state
  const [adding,       setAdding]       = useState(null);
  const [removing,     setRemoving]     = useState(null);
  const [added,        setAdded]        = useState(new Map()); // exerciseId → itemId
  const [pendingEx,    setPendingEx]    = useState(null); // exercise awaiting config

  // Superset mode state
  const [supersetMode,    setSupersetMode]    = useState(false);
  const [ssSelected,      setSsSelected]      = useState(new Set()); // selected exercise ids
  const [ssAdding,        setSsAdding]        = useState(false);
  const [supersetAdded,   setSupersetAdded]   = useState(false);
  const [ssConfigExs,     setSsConfigExs]     = useState(null); // exercises pending config

  // UI state
  const [detailEx,     setDetailEx]     = useState(null);
  const [showConfirm,  setShowConfirm]  = useState(false);
  const searchRef = useRef(null);

  const hasChanges = added.size > 0 || supersetAdded;

  function handleClose() {
    if (hasChanges) { setShowConfirm(true); return; }
    onClose();
  }

  function toggleSupersetMode() {
    setSupersetMode(m => !m);
    setSsSelected(new Set());
  }

  function toggleSsSelect(exerciseId) {
    setSsSelected(prev => {
      const next = new Set(prev);
      if (next.has(exerciseId)) next.delete(exerciseId);
      else next.add(exerciseId);
      return next;
    });
  }

  useEffect(() => {
    authFetch('/api/exercises')
      .then(r => r.json())
      .then(json => { if (json.success) setAllExercises(json.data); else setLoadError(true); })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
    setTimeout(() => searchRef.current?.focus(), 100);
  }, []);

  // ── Derived lists ──────────────────────────────────────────
  const muscleGroups = [
    'all',
    ...MUSCLE_ORDER.filter(m => allExercises.some(e => e.muscle_group === m)),
  ];

  const filtered = allExercises.filter(ex => {
    const matchesMuscle = muscle === 'all' || ex.muscle_group === muscle;
    const matchesQuery  = !query || ex.exercise_name.toLowerCase().includes(query.toLowerCase());
    return matchesMuscle && matchesQuery;
  });

  // ── Normal mode handlers ───────────────────────────────────
  function handleAdd(exercise) {
    if (adding || added.has(exercise.id)) return;
    setPendingEx(exercise);
  }

  async function handleExerciseConfirm(config) {
    if (!pendingEx || adding) return;
    setAdding(pendingEx.id);
    const res  = await addItem(workoutId, pendingEx.id, config);
    const json = await res.json();
    setAdding(null);
    setPendingEx(null);
    if (json.success) {
      setAdded(prev => new Map([...prev, [pendingEx.id, json.data.id]]));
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

  // ── Superset mode handler ──────────────────────────────────
  function handleAddAsSuperset() {
    if (ssSelected.size < 2) return;
    const selectedExercises = [...ssSelected]
      .map(id => allExercises.find(e => e.id === id))
      .filter(Boolean);
    setSsConfigExs(selectedExercises);
  }

  async function handleSupersetConfirm(configs, rest_secs) {
    if (ssAdding) return;
    setSsAdding(true);
    await onAddSuperset?.([...ssSelected], configs, rest_secs);
    setSsAdding(false);
    setSsConfigExs(null);
    setSsSelected(new Set());
    setSupersetMode(false);
    setSupersetAdded(true);
  }

  // ── Confirm discard ────────────────────────────────────────
  function ConfirmDiscard() {
    const count = added.size;
    return (
      <div className={styles.detailBackdrop} onClick={() => setShowConfirm(false)}>
        <div className={styles.detailSheet} onClick={e => e.stopPropagation()}>
          <p className={styles.detailMuscle}>Leave picker?</p>
          <h3 className={styles.detailName}>Your changes are saved</h3>
          <p className={styles.detailDesc}>
            {count > 0
              ? `You added ${count} exercise${count !== 1 ? 's' : ''}${supersetAdded ? ' and a superset' : ''} — all saved automatically.`
              : 'Your superset was saved automatically.'}
          </p>
          <div className={styles.confirmActions}>
            <button className={styles.confirmLeave} onClick={onClose}>Leave</button>
            <button className={styles.confirmStay} onClick={() => setShowConfirm(false)}>Keep adding</button>
          </div>
        </div>
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────
  return (
    <div className={styles.overlay}>
      {detailEx    && <ExerciseDetail ex={detailEx} onClose={() => setDetailEx(null)} />}
      {showConfirm && <ConfirmDiscard />}
      {ssConfigExs && (
        <SupersetConfigSheet
          exercises={ssConfigExs}
          onConfirm={handleSupersetConfirm}
          onClose={() => setSsConfigExs(null)}
        />
      )}
      {pendingEx && (
        <ExerciseConfigSheet
          exercise={pendingEx}
          onConfirm={handleExerciseConfirm}
          onClose={() => setPendingEx(null)}
        />
      )}

      {/* ── Top bar ─────────────────────────────────────── */}
      <div className={styles.topBar}>
        <button className={styles.closeBtn} onClick={handleClose}>✕</button>
        <h2 className={styles.title}>
          {supersetMode ? 'Create Superset' : 'Add Exercise'}
        </h2>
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

      {/* ── Superset toggle (below search) ───────────────── */}
      <div className={styles.supersetToggleRow}>
        <button
          className={`${styles.supersetToggle} ${supersetMode ? styles.supersetToggleActive : ''}`}
          onClick={toggleSupersetMode}
          title={supersetMode ? 'Cancel superset' : 'Create a superset'}
        >
          {supersetMode ? '✕ Cancel Superset' : '+ Create Superset'}
        </button>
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
      <div className={`${styles.list} ${supersetMode ? styles.listWithFooter : ''}`}>
        {loading && (
          <div className={styles.loadingState}>
            <div className={styles.spinner} />
          </div>
        )}

        {!loading && loadError && (
          <p className={styles.emptyState}>Could not load exercises — please refresh</p>
        )}

        {!loading && !loadError && filtered.length === 0 && (
          <p className={styles.emptyState}>No exercises match your search</p>
        )}

        {!loading && !loadError && filtered.map(ex => {
          const isAdded    = added.has(ex.id);
          const isAdding   = adding === ex.id;
          const isRemoving = removing === ex.id;
          const isChecked  = ssSelected.has(ex.id);
          // In superset mode, already-individually-added items can't be re-selected
          const ssDisabled = supersetMode && isAdded;

          return (
            <div
              key={ex.id}
              className={`${styles.row} ${supersetMode && isChecked ? styles.rowChecked : ''} ${ssDisabled ? styles.rowDisabled : ''}`}
              onClick={supersetMode && !ssDisabled ? () => toggleSsSelect(ex.id) : undefined}
            >
              {/* Checkbox in superset mode */}
              {supersetMode && (
                <div className={`${styles.checkbox} ${isChecked ? styles.checkboxOn : ''}`}>
                  {isChecked && '✓'}
                </div>
              )}

              <div className={styles.rowInfo}>
                <span className={styles.rowName}>{ex.exercise_name}</span>
                <span className={styles.rowMuscle}>{ex.muscle_group}</span>
              </div>

              {/* Info button — visible in both modes */}
              {!supersetMode && (
                <button
                  className={styles.dotsBtn}
                  onClick={e => { e.stopPropagation(); setDetailEx(ex); }}
                  title="Exercise details"
                >
                  ⓘ
                </button>
              )}

              {/* Add / Remove — normal mode only */}
              {!supersetMode && (
                isAdded ? (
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
                )
              )}
            </div>
          );
        })}
      </div>

      {/* ── Superset footer ──────────────────────────────── */}
      {supersetMode && (
        <div className={styles.ssFooter}>
          <span className={styles.ssCount}>
            {ssSelected.size < 2
              ? `Select at least ${2 - ssSelected.size} more`
              : `${ssSelected.size} exercises selected`}
          </span>
          <button
            className={styles.ssAddBtn}
            disabled={ssSelected.size < 2 || ssAdding}
            onClick={handleAddAsSuperset}
          >
            {ssAdding ? 'Adding…' : 'Add as Superset'}
          </button>
        </div>
      )}
    </div>
  );
}
