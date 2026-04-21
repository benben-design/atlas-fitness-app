// client/src/components/SupersetConfigSheet.jsx
// ─────────────────────────────────────────────────────────────
// Bottom sheet for configuring a superset before it's saved.
// Shows per-exercise reps + weight, plus a shared rest time.
// Pattern mirrors AddToWorkoutSheet.
// ─────────────────────────────────────────────────────────────
import { useState, useRef } from 'react';
import styles from './SupersetConfigSheet.module.css';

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
//   onConfirm(configs, rest_secs) — called when user taps Add Superset
//   onClose    — called on back/dismiss
export default function SupersetConfigSheet({ exercises, onConfirm, onClose }) {
  const [configs, setConfigs] = useState(() =>
    Object.fromEntries(exercises.map(ex => [ex.id, { reps: 10, weight: '' }]))
  );
  const [rest, setRest] = useState(60);
  const [busy, setBusy] = useState(false);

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

  function setCfg(exerciseId, key, val) {
    setConfigs(prev => ({
      ...prev,
      [exerciseId]: { ...prev[exerciseId], [key]: val },
    }));
  }

  async function handleConfirm() {
    setBusy(true);
    await onConfirm(configs, rest);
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
              <p className={styles.sheetLabel}>Configure Superset</p>
              <h3 className={styles.sheetSubtitle}>
                {exercises.length} exercises
              </h3>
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
                      <span className={styles.weightUnit}>kg</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* ── Shared rest time ── */}
          <div className={styles.restCard}>
            <div className={styles.configGrid}>
              <div className={styles.configRow}>
                <span className={styles.configLabel}>Rest between sets</span>
                <Stepper
                  value={rest}
                  onChange={setRest}
                  min={15}
                  max={300}
                  step={15}
                  suffix="s"
                />
              </div>
            </div>
          </div>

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
