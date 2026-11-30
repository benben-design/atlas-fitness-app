// mobile/src/lib/routineDetail.js
// ─────────────────────────────────────────────────────────────
// Which routine the detail pane shows. On the web /workouts/:id renders inside AppLayout
// (client/src/App.jsx): a pane that slides in from the right over the tab pages, under the top
// bar and the tab bar, while the Workouts tab stays highlighted. Here the same pane lives in
// the tab screen (src/screens/AppShell.js), and this store is its route:
//   openRoutineDetail(id)  - the web's navigate(`/workouts/${id}`)
//   closeRoutineDetail()   - navigate(-1) (Android back) or navigate('/workouts')
// A tab change also closes it (AppShell). Close listeners let My Workouts reload its list,
// on close and again when the detail's last write settles (tracked).
// ─────────────────────────────────────────────────────────────

let current = null;   // { id, seq } or null
let seq = 0;
const listeners = new Set();
const closeListeners = new Set();

function emit() {
  listeners.forEach(listener => listener());
}

export function openRoutineDetail(id) {
  seq += 1;
  current = { id: String(id), seq };
  emit();
}

export function closeRoutineDetail() {
  if (!current) return;
  current = null;
  emit();
  closeListeners.forEach(listener => listener());
}

// ── Writes in flight (KNOWN_BUGS #33, RN only) ──
// Closing the detail reloads My Workouts at once, so a save, add or rename still in flight
// could land after that reload and the card would keep the old name or count. Every write
// the detail and its picker send goes through tracked(); when the last one settles while no
// detail is open, the close listeners run again (the reload is silent).
let pendingWrites = 0;

function writeSettled() {
  pendingWrites -= 1;
  if (pendingWrites === 0 && !current) closeListeners.forEach(listener => listener());
}

export function tracked(fn) {
  return (...args) => {
    pendingWrites += 1;
    const p = fn(...args);
    p.then(writeSettled, writeSettled);
    return p;
  };
}

export function getRoutineDetail() {
  return current;
}

export function subscribeRoutineDetail(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function onRoutineDetailClosed(listener) {
  closeListeners.add(listener);
  return () => closeListeners.delete(listener);
}
