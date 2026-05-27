// client/src/components/GenerateRoutineSheet.jsx
import { useState, useEffect } from 'react';
import { createPortal }        from 'react-dom';
import { authFetch }           from '../lib/api.js';
import { useDragDismiss }      from '../hooks/useDragDismiss.js';
import styles                  from './GenerateRoutineSheet.module.css';

// ─────────────────────────────────────────────────────────────

const GOALS = [
  { label: 'Muscle Gain', value: 'Muscle Gain' },
  { label: 'Fat Loss',    value: 'Fat Loss'    },
  { label: 'Strength',    value: 'Strength'    },
  { label: 'Endurance',   value: 'Endurance'   },
];

const EQUIPMENT_OPTIONS = [
  { label: 'Full Gym',   value: 'Full Gym'   },
  { label: 'Dumbbells',  value: 'Dumbbells'  },
  { label: 'Bodyweight', value: 'Bodyweight' },
  { label: 'Home Gym',   value: 'Home Gym'   },
];

const DAYS      = [3, 4, 5];
const DURATIONS = [45, 60, 75, 90];

// ─────────────────────────────────────────────────────────────
// GenerateRoutineSheet
// ─────────────────────────────────────────────────────────────

export default function GenerateRoutineSheet({ onClose, onGenerated, onShowPaywall }) {
  const [goal,     setGoal]     = useState('Muscle Gain');
  const [equip,    setEquip]    = useState('Full Gym');
  const [days,     setDays]     = useState(4);
  const [duration, setDuration] = useState(60);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [visible,  setVisible]  = useState(false);

  const { elementRef, handleRef, backdropRef } = useDragDismiss({ onClose });

  // Trigger slide-in on the next frame (no FOUC)
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  async function handleGenerate() {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/coach/generate-routine', {
        method: 'POST',
        body: JSON.stringify({
          goal,
          equipment:                equip,
          days_per_week:            days,
          session_duration_minutes: duration,
        }),
      });
      const json = await res.json();
      if (res.status === 403 && json.error === 'PRO_REQUIRED') {
        onClose();
        onShowPaywall?.('Workout Generator');
        return;
      }
      if (!json.success) throw new Error(json.error || 'Generation failed');
      onGenerated(json.data.routine_id);
      onClose();
    } catch (err) {
      setError(err.message || 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return createPortal(
    <>
      <div className={styles.overlay} ref={backdropRef} onClick={loading ? undefined : onClose} />

      <div className={`${styles.sheet} ${visible ? styles.sheetVisible : ''}`} ref={elementRef}>

        {/* ── Drag zone: handle + header ───────────────────────── */}
        <div className={styles.dragZone} ref={handleRef}>
          <div className={styles.handle} />
          <div className={styles.header}>
            <div>
              <h2 className={styles.title}>GENERATE WORKOUT</h2>
              <p className={styles.subtitle}>AI builds a routine for you</p>
            </div>
            <button
              className={styles.closeBtn}
              onClick={loading ? undefined : onClose}
              aria-label="Close"
            >✕</button>
          </div>
        </div>

        {/* ── Options ──────────────────────────────────────────── */}
        <div className={styles.groups}>

          <div className={styles.group}>
            <span className={styles.groupLabel}>Goal</span>
            <div className={styles.chips}>
              {GOALS.map(g => (
                <button
                  key={g.value}
                  className={`${styles.chip} ${goal === g.value ? styles.chipActive : ''}`}
                  onClick={() => setGoal(g.value)}
                  disabled={loading}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.group}>
            <span className={styles.groupLabel}>Equipment</span>
            <div className={styles.chips}>
              {EQUIPMENT_OPTIONS.map(e => (
                <button
                  key={e.value}
                  className={`${styles.chip} ${equip === e.value ? styles.chipActive : ''}`}
                  onClick={() => setEquip(e.value)}
                  disabled={loading}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.group}>
            <span className={styles.groupLabel}>Days per week</span>
            <div className={styles.chips}>
              {DAYS.map(d => (
                <button
                  key={d}
                  className={`${styles.chip} ${days === d ? styles.chipActive : ''}`}
                  onClick={() => setDays(d)}
                  disabled={loading}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.group}>
            <span className={styles.groupLabel}>Session length</span>
            <div className={styles.chips}>
              {DURATIONS.map(d => (
                <button
                  key={d}
                  className={`${styles.chip} ${duration === d ? styles.chipActive : ''}`}
                  onClick={() => setDuration(d)}
                  disabled={loading}
                >
                  {d} min
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* ── Generate button ───────────────────────────────────── */}
        <button
          className={styles.generateBtn}
          onClick={handleGenerate}
          disabled={loading}
        >
          {loading ? (
            <>
              <div className={styles.spinner} />
              BUILDING YOUR ROUTINE…
            </>
          ) : (
            'GENERATE WITH AI'
          )}
        </button>

        {error && <p className={styles.error}>{error}</p>}
      </div>
    </>,
    document.body
  );
}
