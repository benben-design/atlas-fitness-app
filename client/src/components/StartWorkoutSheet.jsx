// client/src/components/StartWorkoutSheet.jsx
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { fetchRoutines, fetchRoutine } from '../api/routines.js';
import { useDragDismiss } from '../hooks/useDragDismiss.js';
import styles from './StartWorkoutSheet.module.css';

const ROUTINE_KEY = 'atlas_active_routine';

export default function StartWorkoutSheet({ onClose, onStartSession, hasActiveSession }) {
  const navigate = useNavigate();
  const { elementRef, handleRef, backdropRef } = useDragDismiss({ onClose });

  const [visible,  setVisible]    = useState(false);
  const [routines, setRoutines]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [starting, setStarting]   = useState(null); // routine id being fetched

  // Trigger the slide-in transition on the next frame, exactly like ExercisePanel.
  // This ensures the sheet starts off-screen (via CSS), then transitions in —
  // no FOUC flash at the final position before the animation begins.
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    fetchRoutines()
      .then(r => r.json())
      .then(j => { if (j.success) setRoutines(j.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function handleContinue() {
    const routine = JSON.parse(localStorage.getItem(ROUTINE_KEY) || 'null');
    onClose();
    navigate('/workout/active', { state: { routine } });
  }

  async function handleEmptyWorkout() {
    const emptyRoutine = { id: null, name: 'Quick Workout', items: [] };
    localStorage.setItem(ROUTINE_KEY, JSON.stringify(emptyRoutine));
    const { error } = await onStartSession();
    if (error) return;
    onClose();
    navigate('/workout/active', { state: { routine: emptyRoutine } });
  }

  async function handleRoutinePick(summary) {
    setStarting(summary.id);
    try {
      const res  = await fetchRoutine(summary.id);
      const json = await res.json();
      if (!json.success) return;
      const routine = json.data;
      localStorage.setItem(ROUTINE_KEY, JSON.stringify(routine));
      const { error } = await onStartSession();
      if (error) { setStarting(null); return; }
      onClose();
      navigate('/workout/active', { state: { routine } });
    } catch {
      setStarting(null);
    }
  }

  return createPortal(
    <>
      <div className={styles.overlay} ref={backdropRef} onClick={onClose} />
      <div className={`${styles.sheet} ${visible ? styles.sheetVisible : ''}`} ref={elementRef}>
        <div className={styles.dragZone} ref={handleRef}>
          <div className={styles.handle} />
          <div className={styles.header}>
            <h2 className={styles.title}>START WORKOUT</h2>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>

        {/* ── Continue last workout ─────────────────────────── */}
        {hasActiveSession && (
          <button className={styles.continueBtn} onClick={handleContinue}>
            <div className={styles.continueDot} />
            <span>Continue Last Workout</span>
            <span className={styles.arrow}>→</span>
          </button>
        )}

        {/* ── Empty / quick start ───────────────────────────── */}
        <button className={styles.emptyBtn} onClick={handleEmptyWorkout}>
          <div className={styles.emptyIcon}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </div>
          <div className={styles.emptyText}>
            <span className={styles.emptyLabel}>EMPTY WORKOUT</span>
            <span className={styles.emptyHint}>Log exercises freely, no plan needed</span>
          </div>
        </button>

        {/* ── Divider ───────────────────────────────────────── */}
        <div className={styles.divider}>
          <span>OR PICK A ROUTINE</span>
        </div>

        {/* ── Routines list ─────────────────────────────────── */}
        <div className={styles.routineList}>
          {loading && (
            <>
              <div className={styles.skeletonCard} />
              <div className={styles.skeletonCard} />
              <div className={styles.skeletonCard} />
            </>
          )}

          {!loading && routines.length === 0 && (
            <p className={styles.empty}>No routines yet — create one in My Workouts.</p>
          )}

          {!loading && routines.map(r => (
            <button
              key={r.id}
              className={styles.routineCard}
              onClick={() => handleRoutinePick(r)}
              disabled={starting !== null}
            >
              <div className={styles.routineInfo}>
                <span className={styles.routineName}>{r.name}</span>
                <span className={styles.routineMeta}>
                  {r.item_count} exercise{r.item_count !== 1 ? 's' : ''}
                </span>
              </div>
              {starting === r.id ? (
                <div className={styles.spinner} />
              ) : (
                <span className={styles.routineArrow}>→</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </>,
    document.body
  );
}
