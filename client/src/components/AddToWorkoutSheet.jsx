// client/src/components/AddToWorkoutSheet.jsx
import { useState, useEffect } from 'react';
import { fetchRoutines, addItem, createRoutine } from '../api/routines.js';
import styles from './AddToWorkoutSheet.module.css';
import { useDragDismiss } from '../hooks/useDragDismiss.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { toKg } from '../lib/units.js';

const DISMISS_THRESHOLD = 80;

const DEFAULT_CONFIG = { sets: 3, reps: 10, rir: 2, weight: '', rest: 60 };

const GRIP_LABELS = {
  pronation:  'PRO',
  supination: 'SUP',
  neutral:    'HAM',
  mixed:      'MIX',
};

function Stepper({ value, onChange, min = 1, max = 99, step = 1, suffix = '' }) {
  return (
    <div className={styles.stepper}>
      <button
        className={styles.stepBtn}
        onClick={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
        type="button"
      >−</button>
      <span className={styles.stepValue}>{value}{suffix && <span className={styles.stepSuffix}>{suffix}</span>}</span>
      <button
        className={styles.stepBtn}
        onClick={() => onChange(Math.min(max, value + step))}
        disabled={value >= max}
        type="button"
      >+</button>
    </div>
  );
}

export default function AddToWorkoutSheet({ exercise, onClose }) {
  const { user }   = useAuth();
  const weightUnit = user?.weight_unit ?? 'kg';
  const isDuration = exercise.rep_type === 'duration';

  const [routines,        setRoutines]        = useState([]);
  const [loading,         setLoading]         = useState(true);
  const [creating,        setCreating]        = useState(false);
  const [newName,         setNewName]         = useState('');
  const [busy,            setBusy]            = useState(false);
  const [toast,           setToast]           = useState('');
  const [toastErr,        setToastErr]        = useState('');

  // Pending workout = user selected destination, awaiting config
  const [pendingWorkout,  setPendingWorkout]  = useState(null); // { id?, name, tempName? }
  const [config,          setConfig]          = useState({ ...DEFAULT_CONFIG, reps: isDuration ? 30 : DEFAULT_CONFIG.reps });
  const [repMode,         setRepMode]         = useState('reps'); // 'reps' | 'rir'
  const [grip,            setGrip]            = useState(exercise.grips?.[0] ?? null);

  const grips = exercise.grips ?? [];

  const { elementRef: sheetRef, handleRef: dragZoneRef, backdropRef } = useDragDismiss({ onClose, threshold: DISMISS_THRESHOLD });

  useEffect(() => {
    fetchRoutines()
      .then(r => r.json())
      .then(json => { if (json.success) setRoutines(json.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => { setToast(''); onClose(); }, 1400);
  }

  function showError(msg) {
    setToastErr(msg);
    setTimeout(() => setToastErr(''), 2200);
  }

  function cfgSet(key, val) {
    setConfig(prev => ({ ...prev, [key]: val }));
  }

  // Step 1 → select existing workout
  function handlePickWorkout(r) {
    setConfig({ ...DEFAULT_CONFIG, reps: isDuration ? 30 : DEFAULT_CONFIG.reps });
    setRepMode('reps');
    setPendingWorkout({ id: r.id, name: r.name });
  }

  // Step 1 → confirm new workout name → go to config
  function handleCreateNameConfirm() {
    if (!newName.trim()) return;
    setConfig({ ...DEFAULT_CONFIG, reps: isDuration ? 30 : DEFAULT_CONFIG.reps });
    setRepMode('reps');
    setPendingWorkout({ tempName: newName.trim() });
  }

  // Step 2 → back to picker
  function handleBack() {
    setPendingWorkout(null);
    setCreating(false);
    setNewName('');
  }

  // Step 2 → confirm add
  async function handleConfirmAdd() {
    if (!pendingWorkout) return;
    setBusy(true);

    const defaults = {
      sets:      config.sets,
      reps:      repMode === 'rir' ? 10 : config.reps,
      rest_secs: config.rest,
      ...(repMode === 'rir' ? { rir: config.rir } : {}),
      ...(config.weight !== '' ? { weight_kg: toKg(config.weight, weightUnit) } : {}),
      ...(grip ? { grip } : {}),
    };

    let workoutId, workoutName;

    if (pendingWorkout.id) {
      workoutId   = pendingWorkout.id;
      workoutName = pendingWorkout.name;
    } else {
      const cr = await createRoutine(pendingWorkout.tempName);
      const cj = await cr.json();
      if (!cj.success) { setBusy(false); showError('Could not create workout'); return; }
      workoutId   = cj.data.id;
      workoutName = cj.data.name;
    }

    const ar  = await addItem(workoutId, exercise.id, defaults);
    const aj  = await ar.json();
    setBusy(false);
    if (aj.success) showToast(`Added to ${workoutName}`);
    else showError('Could not add exercise');
  }

  const destLabel = pendingWorkout
    ? (pendingWorkout.name || pendingWorkout.tempName)
    : null;

  return (
    <>
      <div ref={backdropRef} className={styles.backdrop} onClick={onClose} />

      <div ref={sheetRef} className={styles.sheet}>
        {/* ── Drag zone ────────────────────────────────────────── */}
        <div ref={dragZoneRef} className={styles.dragZone}>
          <div className={styles.handle} />

          <div className={styles.sheetHeader}>
            {pendingWorkout && (
              <button className={styles.backBtn} onClick={handleBack} aria-label="Back">‹</button>
            )}
            <div className={styles.headerCenter}>
              <p className={styles.sheetLabel}>
                {pendingWorkout ? `Adding to ${destLabel}` : 'Add to workout'}
              </p>
              <h3 className={styles.sheetExName}>{exercise.exercise_name}</h3>
              {grips.length > 0 && pendingWorkout && (
                <div className={styles.headerGrips}>
                  <span className={styles.gripLabel}>Grip</span>
                  {grips.map(g => (
                    <button
                      key={g}
                      type="button"
                      className={styles.headerGripPill}
                      data-active={grip === g}
                      onClick={() => setGrip(g)}
                    >
                      {GRIP_LABELS[g] ?? g}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        {/* ── Body ─────────────────────────────────────────────── */}
        <div className={styles.sheetBody}>

          {/* ── STEP 1 — pick destination ── */}
          {!pendingWorkout && (
            <div className={styles.step} key="pick">
              {loading && (
                <div className={styles.loading}><div className={styles.spinner} /></div>
              )}

              {!loading && (
                <>
                  {creating ? (
                    <div className={styles.createRow}>
                      <input
                        className={styles.createInput}
                        type="text"
                        placeholder="Workout name…"
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleCreateNameConfirm(); }}
                        autoFocus
                        maxLength={150}
                      />
                      <button
                        className={styles.createConfirm}
                        onClick={handleCreateNameConfirm}
                        disabled={!newName.trim()}
                      >→</button>
                      <button
                        className={styles.createCancel}
                        onClick={() => { setCreating(false); setNewName(''); }}
                      >✕</button>
                    </div>
                  ) : (
                    <button
                      className={styles.newWorkoutBtn}
                      onClick={() => setCreating(true)}
                    >
                      + Create new workout
                    </button>
                  )}

                  {routines.length > 0 && (
                    <div className={styles.divider}><span>or add to existing</span></div>
                  )}

                  {routines.map(r => (
                    <button
                      key={r.id}
                      className={styles.workoutRow}
                      onClick={() => handlePickWorkout(r)}
                    >
                      <span className={styles.workoutRowName}>{r.name}</span>
                      <span className={styles.workoutRowCount}>{r.item_count} ex.</span>
                    </button>
                  ))}

                  {routines.length === 0 && !creating && (
                    <p className={styles.noWorkouts}>No workouts yet — create one above</p>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── STEP 2 — configure ── */}
          {pendingWorkout && (
            <div className={styles.configStep} key="config">

              <div className={styles.configGrid}>

                <div className={styles.configRow}>
                  <span className={styles.configLabel}>Sets</span>
                  <Stepper value={config.sets} onChange={v => cfgSet('sets', v)} min={1} max={10} />
                </div>

                <div className={styles.configRow}>
                  {isDuration ? (
                    <span className={styles.configLabel}>Duration (s)</span>
                  ) : (
                    <div className={styles.repModeRow}>
                      <button
                        className={`${styles.repModeBtn} ${repMode === 'reps' ? styles.repModeBtnActive : ''}`}
                        onClick={() => setRepMode('reps')}
                        type="button"
                      >Reps</button>
                      <span className={styles.repModeSep}>/</span>
                      <button
                        className={`${styles.repModeBtn} ${repMode === 'rir' ? styles.repModeBtnActive : ''}`}
                        onClick={() => setRepMode('rir')}
                        type="button"
                      >RIR</button>
                    </div>
                  )}
                  {isDuration
                    ? <Stepper value={config.reps} onChange={v => cfgSet('reps', v)} min={15} max={300} step={15} suffix="s" />
                    : repMode === 'reps'
                      ? <Stepper value={config.reps} onChange={v => cfgSet('reps', v)} min={1} max={50} />
                      : <Stepper value={config.rir}  onChange={v => cfgSet('rir', v)}  min={1} max={4} />
                  }
                </div>

                <div className={styles.configRow}>
                  <span className={styles.configLabel}>Weight</span>
                  <div className={styles.weightRow}>
                    <input
                      className={styles.weightInput}
                      type="number"
                      min="0"
                      max="999"
                      step="2.5"
                      placeholder="bodyweight"
                      value={config.weight}
                      onChange={e => cfgSet('weight', e.target.value)}
                    />
                    {config.weight !== '' && <span className={styles.weightUnit}>{weightUnit}</span>}
                  </div>
                </div>

                <div className={styles.configRow}>
                  <span className={styles.configLabel}>Rest</span>
                  <Stepper
                    value={config.rest}
                    onChange={v => cfgSet('rest', v)}
                    min={15}
                    max={300}
                    step={15}
                    suffix="s"
                  />
                </div>

              </div>

              <button
                className={styles.confirmBtn}
                onClick={handleConfirmAdd}
                disabled={busy}
              >
                {busy ? <span className={styles.spinner} /> : 'Add to workout'}
              </button>

            </div>
          )}
        </div>

        {toast    && <div className={styles.toast}>{toast}</div>}
        {toastErr && <div className={`${styles.toast} ${styles.toastError}`}>{toastErr}</div>}
      </div>
    </>
  );
}
