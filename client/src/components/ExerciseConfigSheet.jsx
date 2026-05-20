// client/src/components/ExerciseConfigSheet.jsx
// ─────────────────────────────────────────────────────────────
// Bottom sheet for configuring a single exercise before adding
// it to a routine from the workout detail page.
// Pattern mirrors AddToWorkoutSheet's config step.
// ─────────────────────────────────────────────────────────────
import { useState } from 'react';
import styles          from './ExerciseConfigSheet.module.css';
import { useDragDismiss } from '../hooks/useDragDismiss.js';
import { useAuth }     from '../hooks/useAuth.jsx';
import { toKg }        from '../lib/units.js';

const DISMISS_THRESHOLD = 80;
const DEFAULT_CONFIG = { sets: 3, reps: 10, rir: 2, weight: '', rest: 60 };

const GRIP_LABELS = {
  pronation:  'PRO',
  supination: 'SUP',
  neutral:    'HAM',
  mixed:      'MIX',
};

// ── Stepper ────────────────────────────────────────────────────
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
//   exercise      — exercise object (exercise_name, …)
//   onConfirm(config) — called with { sets, reps, weight_kg?, rest_secs }
//   onClose       — called on dismiss
//   confirmLabel  — text on the confirm button (default: 'Add to Workout')
export default function ExerciseConfigSheet({ exercise, onConfirm, onClose, confirmLabel = 'Add to Workout' }) {
  const { user }      = useAuth();
  const weightUnit    = user?.weight_unit ?? 'kg';
  const isDuration    = exercise.rep_type === 'duration';

  const [config,   setConfig]   = useState({ ...DEFAULT_CONFIG, reps: isDuration ? 30 : DEFAULT_CONFIG.reps }); // 30s = 2×15 — a sensible isometric default
  const [repMode,  setRepMode]  = useState('reps'); // 'reps' | 'rir'
  const [grip,     setGrip]     = useState(exercise.grips?.[0] ?? null);
  const [busy,     setBusy]     = useState(false);

  const grips = exercise.grips ?? [];

  const { elementRef: sheetRef, handleRef: dragZoneRef, backdropRef } = useDragDismiss({ onClose, threshold: DISMISS_THRESHOLD });

  function cfgSet(key, val) {
    setConfig(prev => ({ ...prev, [key]: val }));
  }

  async function handleConfirm() {
    setBusy(true);
    const built = {
      sets:      config.sets,
      reps:      repMode === 'rir' ? 10 : config.reps,
      rest_secs: config.rest,
      ...(repMode === 'rir' ? { rir: config.rir } : {}),
      ...(config.weight !== '' ? { weight_kg: toKg(config.weight, weightUnit) } : {}),
      ...(grip ? { grip } : {}),
    };
    await onConfirm(built);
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
              <p className={styles.sheetLabel}>Add exercise</p>
              <h3 className={styles.sheetExName}>{exercise.exercise_name}</h3>
              {grips.length > 0 && (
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
            onClick={handleConfirm}
            disabled={busy}
          >
            {busy ? <span className={styles.spinner} /> : confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}
