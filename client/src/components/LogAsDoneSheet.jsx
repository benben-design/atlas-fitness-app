// client/src/components/LogAsDoneSheet.jsx
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { authFetch } from '../lib/api.js';
import { displayWeight, toKg } from '../lib/units.js';
import { useDragDismiss } from '../hooks/useDragDismiss.js';
import styles from './LogAsDoneSheet.module.css';

export default function LogAsDoneSheet({ routine, onClose, onSuccess, weightUnit }) {
  const [phase, setPhase] = useState('confirm'); // 'confirm' | 'edit' | 'logging'
  const [error, setError] = useState(null);
  const { elementRef, handleRef, backdropRef } = useDragDismiss({ onClose });

  const [editItems, setEditItems] = useState(
    (routine.items || []).map(item => ({
      exercise_id:   item.exercise_id,
      exercise_name: item.exercise_name,
      muscle_group:  item.muscle_group,
      sets:          item.sets  ?? 3,
      reps:          item.reps  ?? 10,
      weight:        item.weight_kg ? String(displayWeight(item.weight_kg, weightUnit)) : '',
    }))
  );

  // ── Core logging logic ─────────────────────────────────────
  async function logWorkout(items) {
    setPhase('logging');
    setError(null);
    try {
      const sessionRes  = await authFetch('/api/workouts/sessions', { method: 'POST' });
      const sessionJson = await sessionRes.json();
      if (!sessionJson.session_id) throw new Error();
      const { session_id } = sessionJson;

      for (const item of items) {
        const weight_kg = item.weight && parseFloat(item.weight) > 0
          ? toKg(item.weight, weightUnit)
          : null;
        for (let n = 1; n <= item.sets; n++) {
          await authFetch('/api/workouts/sets', {
            method: 'POST',
            body: JSON.stringify({
              session_id,
              exercise_id:   item.exercise_id,
              exercise_name: item.exercise_name,
              muscle_group:  item.muscle_group,
              set_number:    n,
              reps:          item.reps,
              weight_kg,
            }),
          });
        }
      }

      await authFetch(`/api/workouts/sessions/${session_id}/finish`, { method: 'PATCH' });
      onSuccess();
      onClose();
    } catch {
      setError('Something went wrong. Please try again.');
      setPhase('edit');
    }
  }

  function updateItem(idx, field, value) {
    setEditItems(prev => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  }

  const isLogging = phase === 'logging';

  // ── Render ─────────────────────────────────────────────────
  return createPortal(
    <>
      <div className={styles.overlay} ref={backdropRef} onClick={onClose} />
      <div className={styles.sheet} ref={elementRef}>
        <div className={styles.handle} ref={handleRef} />

        {/* ── Phase: Confirm ──────────────────────────────── */}
        {phase === 'confirm' && (
          <div className={styles.confirmBody}>
            <span className={styles.routineTag}>{routine.name}</span>
            <h2 className={styles.title}>LOG AS DONE</h2>
            <p className={styles.subtitle}>Did everything go as planned?</p>

            <div className={styles.confirmBtns}>
              <button
                className={styles.primaryBtn}
                onClick={() => logWorkout(editItems)}
              >
                AS PLANNED
              </button>
              <button
                className={styles.secondaryBtn}
                onClick={() => setPhase('edit')}
              >
                REVIEW & EDIT
              </button>
            </div>
          </div>
        )}

        {/* ── Phase: Edit / Logging ────────────────────────── */}
        {(phase === 'edit' || phase === 'logging') && (
          <div className={styles.editBody}>
            <div className={styles.editTop}>
              <button className={styles.backBtn} onClick={() => setPhase('confirm')}>
                ← Back
              </button>
              <span className={styles.routineTag}>{routine.name}</span>
            </div>
            <h2 className={styles.title}>REVIEW & EDIT</h2>
            <p className={styles.subtitle}>Adjust what you actually did</p>

            {/* Scrollable exercise list */}
            <div className={styles.exerciseList}>
              {editItems.map((item, idx) => (
                <div key={item.exercise_id} className={styles.exCard}>
                  <div className={styles.exInfo}>
                    <span className={styles.exMuscle}>{item.muscle_group?.toUpperCase()}</span>
                    <span className={styles.exName}>{item.exercise_name}</span>
                  </div>

                  <div className={styles.exControls}>
                    {/* Sets stepper */}
                    <div className={styles.controlGroup}>
                      <span className={styles.controlLabel}>SETS</span>
                      <div className={styles.stepper}>
                        <button
                          className={styles.stepperBtn}
                          onClick={() => updateItem(idx, 'sets', Math.max(1, item.sets - 1))}
                        >−</button>
                        <span className={styles.stepperVal}>{item.sets}</span>
                        <button
                          className={styles.stepperBtn}
                          onClick={() => updateItem(idx, 'sets', Math.min(20, item.sets + 1))}
                        >+</button>
                      </div>
                    </div>

                    {/* Reps */}
                    <div className={styles.controlGroup}>
                      <span className={styles.controlLabel}>REPS</span>
                      <input
                        className={styles.controlInput}
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="100"
                        value={item.reps}
                        onChange={e => updateItem(idx, 'reps', parseInt(e.target.value) || 1)}
                        onFocus={e => e.target.select()}
                      />
                    </div>

                    {/* Weight */}
                    <div className={styles.controlGroup}>
                      <span className={styles.controlLabel}>{weightUnit.toUpperCase()}</span>
                      <input
                        className={styles.controlInput}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.5"
                        placeholder="—"
                        value={item.weight}
                        onChange={e => updateItem(idx, 'weight', e.target.value)}
                        onFocus={e => e.target.select()}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Sticky footer */}
            <div className={styles.editFooter}>
              {error && <p className={styles.error}>{error}</p>}
              <button
                className={styles.primaryBtn}
                onClick={() => logWorkout(editItems)}
                disabled={isLogging}
              >
                {isLogging ? 'LOGGING…' : 'LOG WORKOUT'}
              </button>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body
  );
}
