// mobile/src/hooks/useToast.js
// ─────────────────────────────────────────────────────────────
// The web pages' toast state (MyWorkoutsPage, WorkoutDetailPage, ProgressPage):
//   function showToast(msg) { setToast(msg); setTimeout(() => setToast(''), 2500); }
// Every call starts its own 2.5 s timer and none is cleared, so a second toast shown within
// 2.5 s of the first disappears when the first one's timer ends. Ported as is.
// The routine detail uses 2200 ms (WorkoutDetailPage.jsx); pass it as `ms`.
// Render: {toast ? <Toast message={toast} ... /> : null}
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useRef, useState } from 'react';

const TOAST_MS = 2500;

export function useToast(ms = TOAST_MS) {
  const [toast, setToast] = useState('');
  const timers = useRef(new Set());

  // The web leaves its timers running after unmount (React ignores the late setState);
  // here they are cleared so nothing fires on an unmounted page.
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const showToast = useCallback(msg => {
    setToast(msg);
    const id = setTimeout(() => {
      timers.current.delete(id);
      setToast('');
    }, ms);
    timers.current.add(id);
  }, [ms]);

  return [toast, showToast];
}
