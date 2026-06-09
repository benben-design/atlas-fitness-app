// client/src/components/SupersetConfigSheet.jsx
// ─────────────────────────────────────────────────────────────
// Bottom sheet for configuring a superset before it's saved.
// Shows per-exercise reps + weight, plus a shared rest time.
// Pattern mirrors AddToWorkoutSheet.
// ─────────────────────────────────────────────────────────────
import { useState } from 'react';
import styles from './SupersetConfigSheet.module.css';
import { useDragDismiss } from '../hooks/useDragDismiss.js';

const DISMISS_THRESHOLD = 80;

// ── Stepper (same contract as AddToWorkoutSheet) ───────────────
function Stepper({ value, onChange, min = 1, max = 99, step = 1, suffix = '' }) {
  return (
    <div className={styles.stepper}>
      <button
        className={styles.stepBtn}
        onClick={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
        type="button"
      >−</button>
      <span className={styles.stepValue}>
        {value}{suffix && <span className={styles.stepSuffix}>{suffix}</span>}
      </span>
      <button
        className={styles.stepBtn}
        onClick={() => onChange(Math.min(max, value + step))}
        disabled={value >= max}
        type="button"
      >+</button>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────
// Props:
//   exercises  — array of exercise objects (id, exercise_name, …)
//   onConfirm(configs, rest_secs, rounds) — called when user taps Add Superset
//   onClose    — called on back/dismiss
export default function SupersetConfigSheet({ exercises, onConfirm, onClose, weightUnit = 'kg' }) {
  const [configs, setConfigs] = useState(() =>
    Object.fromEntries(exercises.map(ex => [ex.id, { reps: 10, weight: '' }]))
  );
  const [rounds, setRounds] = useState(3);
  const [rest, setRest]     = useState(60);
  const [busy, setBusy]     = useState(false);

  const { elementRef: sheetRef, handleRef: dragZoneRef, backdropRef } = useDragDismiss({ onClose, threshold: DISMISS_THRESHOLD });

  function setCfg(exerciseId, key, val) {
    setConfigs(prev => ({
      ...prev,
      [exerciseId]: { ...prev[exerciseId], [key]: val },
    }));
  }

  async function handleConfirm() {
    setBusy(true);
    await onConfirm(configs, rest, rounds);
    setBusy(false);
  }

  return (
    <>
      <div ref={backdropRef} className={styles.backdrop} onClick={onClose} />

      <div ref={sheetRef} className={styles.sheet}>
        {/* ── Drag zone ────────────────────────────────────────── */}
        <div ref={dragZoneRef} className={styles.dragZone}>
          <div className={styles.handle} />

          <div className={styles.sheetHeader}>
            <div className={styles.headerCenter}>
              <p className={styles.supersetCaption}>Superset</p>
              <h3 className={styles.sheetSubtitle}>
                {exercises.length} exercises
              </h3>
            </div>
            <div className={styles.headerControls}>
              <div className={styles.controlGroup}>
                <span className={styles.controlLabel}>Rounds</span>
                <Stepper value={rounds} onChange={setRounds} min={1} max={20} />
              </div>
              <div className={styles.controlGroup}>
                <span className={styles.controlLabel}>Rest</span>
                <Stepper value={rest} onChange={setRest} min={15} max={300} step={15} suffix="s" />
              </div>
            </div>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        {/* ── Body ─────────────────────────────────────────────── */}
        <div className={styles.sheetBody}>

          {/* ── Per-exercise config ── */}
          {exercises.map((ex) => (
            <div key={ex.id} className={styles.exerciseCard}>
              <p className={styles.exerciseName}>{ex.exercise_name}</p>

              <div className={styles.configGrid}>
                <div className={styles.configRow}>
                  <span className={styles.configLabel}>Reps</span>
                  <Stepper
                    value={configs[ex.id].reps}
                    onChange={v => setCfg(ex.id, 'reps', v)}
                    min={1}
                    max={50}
                  />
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
                      value={configs[ex.id].weight}
                      onChange={e => setCfg(ex.id, 'weight', e.target.value)}
                    />
                    {configs[ex.id].weight !== '' && (
                      <span className={styles.weightUnit}>{weightUnit}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}

          <button
            className={styles.confirmBtn}
            onClick={handleConfirm}
            disabled={busy}
          >
            {busy ? <span className={styles.spinner} /> : 'Add Superset'}
          </button>

        </div>
      </div>
    </>
  );
}
