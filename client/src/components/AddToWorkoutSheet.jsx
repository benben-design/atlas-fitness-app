// client/src/components/AddToWorkoutSheet.jsx
import { useState, useEffect, useRef } from 'react';
import { fetchRoutines, addItem, createRoutine } from '../api/routines.js';
import styles from './AddToWorkoutSheet.module.css';

const DISMISS_THRESHOLD = 80; // px dragged down before auto-close

export default function AddToWorkoutSheet({ exercise, onClose }) {
  const [routines,  setRoutines]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [creating,  setCreating]  = useState(false);
  const [newName,   setNewName]   = useState('');
  const [busy,      setBusy]      = useState(false);
  const [toast,     setToast]     = useState('');

  // ── Swipe-to-dismiss state ───────────────────────────────
  const [dragY,      setDragY]     = useState(0);
  const [dragging,   setDragging]  = useState(false);
  const startYRef = useRef(0);

  function onDragStart(clientY) {
    startYRef.current = clientY;
    setDragging(true);
  }

  function onDragMove(clientY) {
    if (!dragging) return;
    const delta = clientY - startYRef.current;
    setDragY(delta > 0 ? delta : 0); // only allow downward pull
  }

  function onDragEnd() {
    if (dragY >= DISMISS_THRESHOLD) {
      onClose();
    } else {
      setDragY(0);
    }
    setDragging(false);
  }

  // Touch handlers
  const handleTouchStart = e => onDragStart(e.touches[0].clientY);
  const handleTouchMove  = e => onDragMove(e.touches[0].clientY);
  const handleTouchEnd   = () => onDragEnd();

  // Mouse handlers (desktop convenience)
  const handleMouseDown  = e => onDragStart(e.clientY);
  const handleMouseMove  = e => { if (dragging) onDragMove(e.clientY); };
  const handleMouseUp    = () => { if (dragging) onDragEnd(); };

  // Load user's workouts when the sheet opens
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

  async function handleAdd(workoutId, workoutName) {
    setBusy(true);
    const res  = await addItem(workoutId, exercise.id);
    const json = await res.json();
    setBusy(false);
    if (json.success) showToast(`Added to ${workoutName}`);
  }

  async function handleCreateAndAdd() {
    if (!newName.trim()) return;
    setBusy(true);
    const cr = await createRoutine(newName.trim());
    const cj = await cr.json();
    if (!cj.success) { setBusy(false); return; }
    const ar = await addItem(cj.data.id, exercise.id);
    const aj = await ar.json();
    setBusy(false);
    if (aj.success) showToast(`Added to ${cj.data.name}`);
  }

  const sheetStyle = {
    transform:  `translateY(${dragY}px)`,
    transition: dragging ? 'none' : 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className={styles.backdrop}
        style={{ opacity: Math.max(0, 1 - dragY / 200) }}
        onClick={onClose}
      />

      {/* Sheet */}
      <div
        className={styles.sheet}
        style={sheetStyle}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* ── Drag zone (handle + header) ─────────────────── */}
        <div
          className={styles.dragZone}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleMouseDown}
        >
          <div className={styles.handle} />

          <div className={styles.sheetHeader}>
            <div>
              <p className={styles.sheetLabel}>Add to workout</p>
              <h3 className={styles.sheetExName}>{exercise.exercise_name}</h3>
            </div>
            <button
              className={styles.closeBtn}
              onClick={onClose}
              aria-label="Close"
            >✕</button>
          </div>
        </div>

        {/* ── Scrollable body ──────────────────────────────── */}
        <div className={styles.sheetBody}>
          {loading && (
            <div className={styles.loading}>
              <div className={styles.spinner} />
            </div>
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
                    onKeyDown={e => { if (e.key === 'Enter') handleCreateAndAdd(); }}
                    autoFocus
                    maxLength={150}
                  />
                  <button
                    className={styles.createConfirm}
                    onClick={handleCreateAndAdd}
                    disabled={busy || !newName.trim()}
                  >
                    {busy ? '…' : '→'}
                  </button>
                  <button
                    className={styles.createCancel}
                    onClick={() => { setCreating(false); setNewName(''); }}
                  >✕</button>
                </div>
              ) : (
                <button
                  className={styles.newWorkoutBtn}
                  onClick={() => setCreating(true)}
                  disabled={busy}
                >
                  + Create new workout
                </button>
              )}

              {routines.length > 0 && (
                <div className={styles.divider}>
                  <span>or add to existing</span>
                </div>
              )}

              {routines.map(r => (
                <button
                  key={r.id}
                  className={styles.workoutRow}
                  onClick={() => handleAdd(r.id, r.name)}
                  disabled={busy}
                >
                  <span className={styles.workoutRowName}>{r.name}</span>
                  <span className={styles.workoutRowCount}>{r.item_count} ex.</span>
                </button>
              ))}

              {routines.length === 0 && !creating && (
                <p className={styles.noWorkouts}>
                  No workouts yet — create one above
                </p>
              )}
            </>
          )}
        </div>

        {/* Toast */}
        {toast && <div className={styles.toast}>{toast}</div>}
      </div>
    </>
  );
}
