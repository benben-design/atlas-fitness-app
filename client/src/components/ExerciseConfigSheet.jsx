// client/src/components/ExerciseConfigSheet.jsx
// ─────────────────────────────────────────────────────────────
// Bottom sheet for configuring a single exercise before adding
// it to a routine from the workout detail page.
// Pattern mirrors AddToWorkoutSheet's config step.
// ─────────────────────────────────────────────────────────────
import { useState, useRef } from 'react';
import styles from './ExerciseConfigSheet.module.css';

const DISMISS_THRESHOLD = 80;
const DEFAULT_CONFIG = { sets: 3, reps: 10, rir: 2, weight: '', rest: 60 };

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
  const [config,   setConfig]   = useState({ ...DEFAULT_CONFIG });
  const [repMode,  setRepMode]  = useState('reps'); // 'reps' | 'rir'
  const [busy,     setBusy]     = useState(false);

  // ── Swipe-to-dismiss ─────────────────────────────────────────
  const [dragY,    setDragY]    = useState(0);
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);

  function onDragStart(clientY) { startYRef.current = clientY; setDragging(true); }
  function onDragMove(clientY)  {
    if (!dragging) return;
    const delta = clientY - startYRef.current;
    setDragY(delta > 0 ? delta : 0);
  }
  function onDragEnd() {
    if (dragY >= DISMISS_THRESHOLD) onClose();
    else setDragY(0);
    setDragging(false);
  }

  const handleTouchStart = e => onDragStart(e.touches[0].clientY);
  const handleTouchMove  = e => onDragMove(e.touches[0].clientY);
  const handleTouchEnd   = () => onDragEnd();
  const handleMouseDown  = e => onDragStart(e.clientY);
  const handleMouseMove  = e => { if (dragging) onDragMove(e.clientY); };
  const handleMouseUp    = () => { if (dragging) onDragEnd(); };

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
      ...(config.weight !== '' ? { weight_kg: parseFloat(config.weight) } : {}),
    };
    await onConfirm(built);
    setBusy(false);
  }

  const sheetStyle = {
    transform:  `translateY(${dragY}px)`,
    transition: dragging ? 'none' : 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
  };

  return (
    <>
      <div
        className={styles.backdrop}
        style={{ opacity: Math.max(0, 1 - dragY / 200) }}
        onClick={onClose}
      />

      <div
        className={styles.sheet}
        style={sheetStyle}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* ── Drag zone ────────────────────────────────────────── */}
        <div
          className={styles.dragZone}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
        >
          <div className={styles.handle} />

          <div className={styles.sheetHeader}>
            <div className={styles.headerCenter}>
              <p className={styles.sheetLabel}>Add exercise</p>
              <h3 className={styles.sheetExName}>{exercise.exercise_name}</h3>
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
              {repMode === 'reps'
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
                {config.weight !== '' && <span className={styles.weightUnit}>kg</span>}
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
